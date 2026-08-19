// V-World(브이월드) Open API 클라이언트.
// VWORLD_API_KEY가 없으면(로컬 개발 초기 단계) 목 데이터를 반환한다.
//
// 지목/면적/소유구분/소유권변동/공유인수는 국가중점데이터 API의
// "토지소유정보속성조회"(getPossessionAttr) 한 번의 호출로 모두 가져온다.
// 필드명은 운영키 승인 후 실제 응답으로 검증 완료 (posesnSeCodeNm,
// ownshipChgCauseCodeNm, ownshipChgDe, cnrsPsnCo 등 — 이전에 연속지적도
// GetFeature로 추측했던 필드명은 실제로는 존재하지 않았음).
//
// 이 오퍼레이션은 도메인 파라미터가 없으면 INCORRECT_KEY 오류가 나므로
// VWORLD_DOMAIN을 항상 함께 보낸다.

const VWORLD_SEARCH_BASE = "https://api.vworld.kr/req/search";
const VWORLD_NED_BASE = "https://api.vworld.kr/ned/data";
const VWORLD_DATA_BASE = "https://api.vworld.kr/req/data";

export interface ParcelSearchResult {
  pnu: string;
  addressText: string;
}

export interface CadastralInfo {
  pnu: string;
  jimok: string | null;
  area: number | null;
  ownerType: string | null;
  ownershipChangeReason: string | null;
  ownershipChangeDate: string | null;
  coOwnerCount: number | null;
  exists: boolean;
}

function isMockMode(): boolean {
  return !process.env.VWORLD_API_KEY;
}

// 목데이터 모드에서도 서로 다른 주소가 같은 PNU로 충돌하지 않도록,
// 쿼리 문자열 기반으로 19자리 숫자를 만들어 유일성을 흉내낸다.
function mockPnuFor(query: string): string {
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    hash = (hash * 31 + query.charCodeAt(i)) >>> 0;
  }
  return `11110101001${hash.toString().padStart(8, "0").slice(-8)}`;
}

export async function searchParcel(
  query: string
): Promise<ParcelSearchResult[]> {
  if (isMockMode()) {
    return [
      {
        pnu: mockPnuFor(query),
        addressText: `[목데이터] ${query}`,
      },
    ];
  }

  const url = new URL(VWORLD_SEARCH_BASE);
  url.searchParams.set("service", "search");
  url.searchParams.set("request", "search");
  url.searchParams.set("version", "2.0");
  url.searchParams.set("type", "address");
  url.searchParams.set("category", "parcel");
  url.searchParams.set("query", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("key", process.env.VWORLD_API_KEY!);
  if (process.env.VWORLD_DOMAIN) {
    url.searchParams.set("domain", process.env.VWORLD_DOMAIN);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`V-World search API 오류: ${res.status}`);
  }
  const data = await res.json();
  if (data?.response?.status === "ERROR") {
    const err = data.response.error;
    throw new Error(
      `V-World search API 오류: ${err?.code ?? "UNKNOWN"} ${err?.text ?? ""}`
    );
  }
  const items = data?.response?.result?.items ?? [];

  return items
    .map((raw: unknown) => {
      // V-World 응답은 문서/버전에 따라 item이 한 겹 더 감싸져 오는 경우가
      // 있어 두 형태를 모두 방어적으로 처리한다.
      const item = (raw as { item?: unknown })?.item ?? raw;
      const i = item as {
        id?: string;
        address?: { parcel?: string; road?: string };
      };
      if (!i?.id) return null;
      return {
        pnu: i.id,
        addressText: i.address?.parcel ?? i.address?.road ?? query,
      };
    })
    .filter((v: ParcelSearchResult | null): v is ParcelSearchResult => v !== null);
}

export async function getCadastralInfo(pnu: string): Promise<CadastralInfo> {
  if (isMockMode()) {
    return {
      pnu,
      jimok: "답",
      area: 1234,
      ownerType: "개인",
      ownershipChangeReason: "매매",
      ownershipChangeDate: "20251120",
      coOwnerCount: 1,
      exists: true,
    };
  }

  const url = new URL(`${VWORLD_NED_BASE}/getPossessionAttr`);
  url.searchParams.set("key", process.env.VWORLD_API_KEY!);
  url.searchParams.set("pnu", pnu);
  url.searchParams.set("format", "json");
  if (process.env.VWORLD_DOMAIN) {
    url.searchParams.set("domain", process.env.VWORLD_DOMAIN);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`V-World 토지소유정보 API 오류: ${res.status}`);
  }
  const data = await res.json();

  // 정상 조회 시 최상위 키는 "possessions"이고, 필지가 존재하지 않으면
  // "response"로 감싸져 totalCount만 "0"으로 온다. 인증키/권한 오류일 때는
  // "possessions"에 resultCode가 채워져 온다 - 이걸 "필지가 없다"는 것과
  // 혼동하면 API 오류가 전부 "합병/분할로 소멸"이라는 잘못된 변동 알림으로
  // 둔갑하게 되므로 반드시 구분한다.
  const wrapper = data?.possessions ?? data?.response;
  const resultCode: string | undefined = wrapper?.resultCode;
  if (resultCode) {
    throw new Error(
      `V-World 토지소유정보 API 오류: ${resultCode} ${wrapper?.resultMsg ?? ""}`
    );
  }

  const field = wrapper?.field;
  if (!field || field.length === 0) {
    // 필지가 더 이상 조회되지 않음 = 합병/분할 등으로 소멸했을 가능성
    return {
      pnu,
      jimok: null,
      area: null,
      ownerType: null,
      ownershipChangeReason: null,
      ownershipChangeDate: null,
      coOwnerCount: null,
      exists: false,
    };
  }

  // 공유 필지는 공유자 수만큼 레코드가 따로따로 온다(cnrsPsnSn으로 구분).
  // 지목/면적은 레코드마다 동일하지만 소유권변동일자는 공유자별로 다를 수
  // 있어서 - 첫 번째 레코드만 보면 다른 공유자의 더 최근 변동을 놓친다 -
  // 전체 레코드 중 가장 최근 변동일자를 가진 레코드를 대표값으로 쓴다.
  const latest = field.reduce((best: (typeof field)[number], cur: (typeof field)[number]) => {
    const bestDate = best?.ownshipChgDe ? new Date(best.ownshipChgDe) : null;
    const curDate = cur?.ownshipChgDe ? new Date(cur.ownshipChgDe) : null;
    if (!bestDate || Number.isNaN(bestDate.getTime())) return cur;
    if (!curDate || Number.isNaN(curDate.getTime())) return best;
    return curDate > bestDate ? cur : best;
  }, field[0]);

  return {
    pnu,
    jimok: latest.lndcgrCodeNm ?? null,
    area: latest.lndpclAr ? Number(latest.lndpclAr) : null,
    ownerType: latest.posesnSeCodeNm ?? null,
    ownershipChangeReason: latest.ownshipChgCauseCodeNm ?? null,
    ownershipChangeDate: latest.ownshipChgDe ?? null,
    // "cnrsPsnCo" 필드값이 실제 레코드 수와 안 맞는 경우가 있어(예: 레코드
    // 2건인데 cnrsPsnCo="1"), 공유자 수는 응답에 실제로 온 레코드 개수로
    // 판단한다.
    coOwnerCount: field.length,
    exists: true,
  };
}

export interface LandMoveInfo {
  date: string | null;
  reason: string | null;
}

// 토지이동이력(분할/합병/지목변경/면적정정/행정구역변경 등)을 날짜별로 준다
// (getPossessionAttr은 "지금 값"만 주고 언제 바뀌었는지는 안 준다 - 지목/면적
// 변동을 소급 감지하려면 이 API가 필요하다). "말소일자(ladMvmnErsrDe)가
// 9999-12-31이면 최신"이라는 가정은 실제 데이터에서 깨졌다 - 같은 필지에
// 9999-12-31 레코드가 여러 개거나, 진짜 최신 레코드의 말소일자가 빈 문자열인
// 경우가 있었다(예: 짧은 기간 안에 여러 번 이동한 필지). 그래서 이 필드는
// 무시하고 항상 토지이동일자(ladMvmnDe)가 가장 늦은 레코드를 대표값으로 쓴다.
export async function getLatestLandMove(pnu: string): Promise<LandMoveInfo | null> {
  if (isMockMode()) {
    return { date: "20251120", reason: "지목변경" };
  }

  const url = new URL(`${VWORLD_NED_BASE}/getLandMoveAttr`);
  url.searchParams.set("key", process.env.VWORLD_API_KEY!);
  url.searchParams.set("pnu", pnu);
  url.searchParams.set("format", "json");
  if (process.env.VWORLD_DOMAIN) {
    url.searchParams.set("domain", process.env.VWORLD_DOMAIN);
  }

  const res = await fetch(url.toString());
  if (!res.ok) return null;
  const data = await res.json();

  const wrapper = data?.landMoves ?? data?.response;
  if (wrapper?.resultCode) return null;

  const field = wrapper?.field;
  if (!field || field.length === 0) return null;

  const latest = field.reduce((best: (typeof field)[number], cur: (typeof field)[number]) => {
    const bestDate = best?.ladMvmnDe ? new Date(best.ladMvmnDe) : null;
    const curDate = cur?.ladMvmnDe ? new Date(cur.ladMvmnDe) : null;
    if (!bestDate || Number.isNaN(bestDate.getTime())) return cur;
    if (!curDate || Number.isNaN(curDate.getTime())) return best;
    return curDate > bestDate ? cur : best;
  }, field[0]);

  return {
    date: latest.ladMvmnDe ?? null,
    reason: latest.ladMvmnPrvonshCodeNm ?? null,
  };
}

export interface ParcelCenter {
  lat: number;
  lng: number;
}

// 지도 마커용 좌표. 변동이 감지된 필지에 한해서만 호출한다(전체 필지에 대해
// 미리 좌표를 채워두면 API 트래픽이 크게 늘어나므로) - 연속지적도 GetFeature의
// bbox 중심점을 마커 위치로 쓴다.
export async function getParcelCenter(pnu: string): Promise<ParcelCenter | null> {
  if (isMockMode()) {
    return { lat: 37.5665, lng: 126.978 };
  }

  const url = new URL(VWORLD_DATA_BASE);
  url.searchParams.set("service", "data");
  url.searchParams.set("version", "2.0");
  url.searchParams.set("request", "GetFeature");
  url.searchParams.set("format", "json");
  url.searchParams.set("errorformat", "json");
  url.searchParams.set("size", "1");
  url.searchParams.set("page", "1");
  url.searchParams.set("data", "LP_PA_CBND_BUBUN");
  url.searchParams.set("attrFilter", `pnu:=:${pnu}`);
  url.searchParams.set("key", process.env.VWORLD_API_KEY!);
  if (process.env.VWORLD_DOMAIN) {
    url.searchParams.set("domain", process.env.VWORLD_DOMAIN);
  }

  const res = await fetch(url.toString());
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.response?.status === "ERROR") return null;

  const bbox = data?.response?.result?.featureCollection?.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) return null;

  const [minLng, minLat, maxLng, maxLat] = bbox;
  return { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
}
