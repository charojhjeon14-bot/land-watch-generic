export type ChangeCategory = "지목변경" | "면적변경" | "소유권변경";

export const CHANGE_CATEGORIES: ChangeCategory[] = ["지목변경", "면적변경", "소유권변경"];

// ChangeLog.field 문자열 -> 카테고리. "토지이동(최근 N개월 이내)"는 분할/합병/
// 지목변경/면적정정 등을 뭉뚱그려 담고 있어 세부 사유를 모르므로 지목변경으로
// 분류한다(가장 흔한 케이스).
export function categorizeField(field: string): ChangeCategory | null {
  if (field.startsWith("지목") || field.startsWith("토지이동")) return "지목변경";
  if (field.startsWith("면적")) return "면적변경";
  if (field.startsWith("소유")) return "소유권변경";
  return null;
}
