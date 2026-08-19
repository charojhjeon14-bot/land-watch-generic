import { db } from "@/lib/db";
import { getCadastralInfo, getParcelCenter, getLatestLandMove } from "@/lib/vworld";
import {
  diffSnapshots,
  detectRecentOwnershipChange,
  detectRecentLandMove,
  isWithinMonths,
  OWNERSHIP_FIELDS,
  LAND_MOVE_FIELDS,
  type ComparableSnapshot,
  type FieldChange,
} from "@/lib/diff";

export interface ParcelChangeSummary {
  parcelLabel: string;
  changes: FieldChange[];
}

// 검증(변동 감지) 범위: 등록 시점 이전이라도 최근 이 개월 이내에 소유권변동/
// 토지이동(지목변경·면적정정·분할·합병 등)이 있었던 필지는 첫 확인에서 바로
// "변동 감지"로 잡아준다.
const RECENT_CHANGE_MONTHS = 6;

function toComparableSnapshot(
  snapshot: ComparableSnapshot | null
): ComparableSnapshot | null {
  return snapshot;
}

type Parcel = Awaited<ReturnType<typeof db.parcel.findMany>>[number];

interface ParcelResult {
  summary: ParcelChangeSummary | null;
  failed: boolean;
  error: string | null;
}

// 서로 다른 필지는 독립적이라 동시에 처리해도 안전하다(같은 행을 쓰지
// 않음). 순차 처리 + 필지당 100ms 대기보다 동시 CONCURRENCY개씩 처리하는
// 쪽이 V-World/DB 왕복 지연시간을 겹쳐서 전체 처리 속도가 몇 배 빨라진다.
// 너무 크게 잡으면 V-World API가 순간적으로 과부하될 수 있어 5로 제한.
const CONCURRENCY = 5;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

// 등록된 필지가 많을 때 서버리스 함수 실행시간 제한에 걸리지 않도록,
// 한 번의 호출은 lastCheckedAt이 오래된 순으로 batchSize개만 처리한다.
// 남은 항목은 remaining으로 반환되고, "지금 확인" 버튼이 반복 호출하며
// 이어서 처리한다 - 자동 스케줄 없이 항상 수동 실행만으로 동작한다.
export async function runCheckBatch(batchSize = 20): Promise<{
  processed: number;
  changedCount: number;
  failedCount: number;
  remaining: number;
  lastError: string | null;
}> {
  const parcels = await db.parcel.findMany({
    where: { status: "resolved", pnu: { not: null } },
    orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } },
    take: batchSize,
  });

  async function processParcel(parcel: Parcel): Promise<ParcelResult> {
    try {
      const previousSnapshot = await db.snapshot.findFirst({
        where: { parcelId: parcel.id },
        orderBy: { fetchedAt: "desc" },
      });

      const cadastral = await getCadastralInfo(parcel.pnu!);

      const current: ComparableSnapshot = {
        jimok: cadastral.jimok,
        area: cadastral.area,
        ownerType: cadastral.ownerType,
        coOwnerCount: cadastral.coOwnerCount,
        ownershipChangeReason: cadastral.ownershipChangeReason,
        ownershipChangeDate: cadastral.ownershipChangeDate,
        useZone1: null,
        useZone2: null,
        exists: cadastral.exists,
      };

      let changes: FieldChange[];
      if (previousSnapshot) {
        const rawChanges = diffSnapshots(toComparableSnapshot(previousSnapshot), current);
        changes = [];
        let landMoveDate: string | null | undefined;
        for (const c of rawChanges) {
          // 값이 달라졌어도 실제 변동일자가 최근 N개월 밖이면 알림에서 뺀다 -
          // 공유 필지는 호출마다 대표 공유자 레코드가 바뀌어 값이 흔들릴 수
          // 있고, 그 경우 새로 뽑힌 값의 날짜도 대개 과거라 이 필터로 걸러진다.
          if (OWNERSHIP_FIELDS.has(c.field)) {
            if (isWithinMonths(current.ownershipChangeDate, RECENT_CHANGE_MONTHS)) changes.push(c);
            continue;
          }
          if (LAND_MOVE_FIELDS.has(c.field)) {
            if (landMoveDate === undefined) {
              landMoveDate = await getLatestLandMove(parcel.pnu!)
                .then((m) => m?.date ?? null)
                .catch(() => null);
            }
            if (isWithinMonths(landMoveDate, RECENT_CHANGE_MONTHS)) changes.push(c);
            continue;
          }
          changes.push(c);
        }
      } else {
        changes = detectRecentOwnershipChange(current, RECENT_CHANGE_MONTHS);
        // 지목변경/면적정정/분할/합병 등은 소유권변동일자에 안 잡히므로 별도
        // API(토지이동이력)로 확인한다. 실패해도 소유권 쪽 감지는 이미 됐으니
        // 전체를 막지 않는다.
        try {
          const landMove = await getLatestLandMove(parcel.pnu!);
          changes = [
            ...changes,
            ...detectRecentLandMove(landMove?.date ?? null, landMove?.reason ?? null, RECENT_CHANGE_MONTHS),
          ];
        } catch {
          // 토지이동이력 조회 실패는 무시 - 소유권변동 감지 결과는 유지한다
        }
      }

      await db.snapshot.create({
        data: {
          parcelId: parcel.id,
          jimok: current.jimok,
          area: current.area,
          ownerType: current.ownerType,
          coOwnerCount: current.coOwnerCount,
          ownershipChangeReason: current.ownershipChangeReason,
          ownershipChangeDate: current.ownershipChangeDate,
          useZone1: current.useZone1,
          useZone2: current.useZone2,
          exists: current.exists,
        },
      });

      await db.parcel.update({
        where: { id: parcel.id },
        data: { lastCheckedAt: new Date() },
      });

      if (changes.length > 0) {
        await db.changeLog.createMany({
          data: changes.map((c) => ({
            parcelId: parcel.id,
            field: c.field,
            oldValue: c.oldValue,
            newValue: c.newValue,
          })),
        });

        // 대시보드 지도에 마커를 찍기 위한 좌표. 이미 있으면 다시 조회하지
        // 않고, 좌표 조회가 실패해도 변동 감지 자체는 이미 기록됐으니 무시한다.
        if (parcel.lat == null || parcel.lng == null) {
          try {
            const center = await getParcelCenter(parcel.pnu!);
            if (center) {
              await db.parcel.update({
                where: { id: parcel.id },
                data: { lat: center.lat, lng: center.lng },
              });
            }
          } catch {
            // 좌표 조회 실패는 무시 - 지도에만 안 뜰 뿐 변동 알림에는 영향 없음
          }
        }

        return { summary: { parcelLabel: parcel.label, changes }, failed: false, error: null };
      }

      return { summary: null, failed: false, error: null };
    } catch (err) {
      // API 오류(인증키 미승인 등)로 실패한 필지는 스냅샷/변동 기록을 남기지
      // 않고 건너뛴다 - 잘못된 데이터를 "변동"으로 오인하면 안 되기 때문.
      // lastCheckedAt만 갱신해 다음 배치에서 같은 필지가 계속 앞자리를
      // 차지하지 않도록 한다.
      await db.parcel.update({
        where: { id: parcel.id },
        data: { lastCheckedAt: new Date() },
      });
      return {
        summary: null,
        failed: true,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  const results = await mapWithConcurrency(parcels, CONCURRENCY, processParcel);

  const summaries = results.map((r) => r.summary).filter((s): s is ParcelChangeSummary => s !== null);
  const failedCount = results.filter((r) => r.failed).length;
  const lastError = results.findLast((r) => r.failed)?.error ?? null;

  await db.settings.upsert({
    where: { id: 1 },
    create: { id: 1, lastCheckedAt: new Date() },
    update: { lastCheckedAt: new Date() },
  });

  const remaining = await db.parcel.count({
    where: {
      status: "resolved",
      pnu: { not: null },
      OR: [
        { lastCheckedAt: null },
        { lastCheckedAt: { lt: new Date(Date.now() - 20 * 60 * 60 * 1000) } },
      ],
    },
  });

  return {
    processed: parcels.length,
    changedCount: summaries.length,
    failedCount,
    lastError,
    remaining,
  };
}
