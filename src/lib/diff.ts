export interface ComparableSnapshot {
  jimok: string | null;
  area: number | null;
  ownerType: string | null;
  coOwnerCount: number | null;
  ownershipChangeReason: string | null;
  ownershipChangeDate: string | null;
  useZone1: string | null;
  useZone2: string | null;
  exists: boolean;
}

export interface FieldChange {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

const FIELD_LABELS: Record<keyof ComparableSnapshot, string> = {
  jimok: "지목",
  area: "면적",
  ownerType: "소유구분",
  coOwnerCount: "공유인수",
  ownershipChangeReason: "소유권변동원인",
  ownershipChangeDate: "소유권변동일자",
  useZone1: "용도지역1",
  useZone2: "용도지역2",
  exists: "존재여부",
};

// diffSnapshots가 "소유권" 관련으로 취급하는 필드들 - 이 중 하나라도 값이
// 달라지면, 그 판단 기준은 개별 필드가 아니라 소유권변동일자 하나다(세 필드가
// 모두 같은 소유권 이전 이벤트에서 함께 나오는 값이라서).
export const OWNERSHIP_FIELDS = new Set<string>([
  FIELD_LABELS.ownerType,
  FIELD_LABELS.ownershipChangeReason,
  FIELD_LABELS.ownershipChangeDate,
]);
export const LAND_MOVE_FIELDS = new Set<string>([FIELD_LABELS.jimok, FIELD_LABELS.area]);

function toComparable(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

// 날짜 문자열이 "지금부터 monthsBack개월 이내"인지 판단한다. 감지 범위(최근
// N개월) 판단에 공통으로 쓰는 유일한 기준점이다.
export function isWithinMonths(dateStr: string | null, monthsBack: number): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - monthsBack);
  return d >= cutoff;
}

// 이전 스냅샷이 없는(=첫 확인) 필지는 diffSnapshots가 비교 대상이 없어
// 항상 빈 배열을 반환한다. 하지만 V-World가 알려주는 실제 소유권변동일자가
// 최근 N개월 이내라면, 우리가 처음 확인하기 이전에 이미 일어난 변동이라도
// "변동 감지"로 잡아줘야 한다 - 그렇지 않으면 등록 시점 이전의 최근 변동을
// 영영 놓치게 된다.
export function detectRecentOwnershipChange(
  current: ComparableSnapshot,
  monthsBack: number
): FieldChange[] {
  if (!current.exists || !isWithinMonths(current.ownershipChangeDate, monthsBack)) return [];

  return [
    {
      field: `소유권변동(최근 ${monthsBack}개월 이내)`,
      oldValue: null,
      newValue: `${current.ownershipChangeDate} · ${current.ownershipChangeReason ?? "사유 미상"}`,
    },
  ];
}

// detectRecentOwnershipChange와 같은 이유로 존재한다 - 다만 이건 소유권이
// 아니라 지목변경/면적정정/분할/합병/행정구역변경 등 "토지이동" 전반을 다룬다.
// V-World의 토지이동이력 API(getLandMoveAttr)는 소유권변동일자와 달리 이런
// 이동에 날짜를 붙여주므로, 첫 확인이라도 최근 이동을 소급 감지할 수 있다.
export function detectRecentLandMove(
  moveDate: string | null,
  moveReason: string | null,
  monthsBack: number
): FieldChange[] {
  if (!isWithinMonths(moveDate, monthsBack)) return [];

  return [
    {
      field: `토지이동(최근 ${monthsBack}개월 이내)`,
      oldValue: null,
      newValue: `${moveDate} · ${moveReason ?? "사유 미상"}`,
    },
  ];
}

// 이전 스냅샷과 비교해 값이 달라진 필드를 전부 반환한다(날짜 필터링 없음 -
// "최근 N개월" 게이트는 checkRun.ts가 ownershipChangeDate/토지이동일자를 보고
// 별도로 적용한다). 여기서 날짜를 걸지 않는 이유: 공유 필지는 호출마다 대표
// 공유자 레코드가 바뀔 수 있어("최신 변동일자를 가진 레코드"를 대표값으로
// 쓰므로) 두 스냅샷 사이의 값 차이만으로는 실제 변동인지 판단할 수 없고,
// 그 판단에 필요한 신선도 정보(ownershipChangeDate/토지이동일자)는 checkRun
// 쪽에서만 확인 가능하기 때문이다.
export function diffSnapshots(
  previous: ComparableSnapshot | null,
  current: ComparableSnapshot
): FieldChange[] {
  if (!previous) return [];

  if (previous.exists && !current.exists) {
    return [
      {
        field: FIELD_LABELS.exists,
        oldValue: "존재",
        newValue: "소멸 (합병/분할 추정)",
      },
    ];
  }

  if (!current.exists) return [];

  // 감지 대상은 지목변경/면적변경/소유권변경 세 가지로 한정한다.
  // - coOwnerCount(공유인수)는 V-World가 같은 필지를 호출할 때마다 공유자
  //   레코드 수를 다르게 반환하는 경우가 있어(예: 0↔1 반복) 실제 변동 없이도
  //   계속 오탐이 발생해 제외했다.
  // - useZone1/2(용도지역)는 알림이 필요한 변동 범위 밖이라 제외했다.
  const fields: (keyof ComparableSnapshot)[] = [
    "jimok",
    "area",
    "ownerType",
    "ownershipChangeReason",
    "ownershipChangeDate",
  ];

  const changes: FieldChange[] = [];
  for (const field of fields) {
    const oldValue = toComparable(previous[field]);
    const newValue = toComparable(current[field]);
    if (oldValue !== newValue) {
      changes.push({ field: FIELD_LABELS[field], oldValue, newValue });
    }
  }
  return changes;
}
