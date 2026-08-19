import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";

function findColumn(headerRow: string[], keywords: string[]): number {
  return headerRow.findIndex((cell) =>
    keywords.some((k) => cell?.toLowerCase().includes(k))
  );
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: "file이 필요합니다" }, { status: 400 });
  }

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return NextResponse.json({ error: "시트를 찾을 수 없습니다" }, { status: 400 });
  }

  const headerRow = (sheet.getRow(1).values as (string | undefined)[]).map(
    (v) => (v ?? "").toString().trim()
  );
  let addressCol = findColumn(headerRow, ["지번", "주소"]);
  let labelCol = findColumn(headerRow, ["별칭", "이름", "명칭"]);
  if (addressCol === -1) addressCol = 1;
  if (labelCol === -1) labelCol = -1;

  const seen = new Set<string>();
  const rows: { label: string; addressText: string; status: string }[] = [];

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const addressText = row.getCell(addressCol).value?.toString().trim();
    if (!addressText || seen.has(addressText)) return;
    seen.add(addressText);

    const label =
      (labelCol !== -1 ? row.getCell(labelCol).value?.toString().trim() : "") ||
      addressText;

    rows.push({ label, addressText, status: "pending" });
  });

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "가져올 수 있는 행이 없습니다. '지번' 또는 '주소' 열이 있는지 확인해주세요." },
      { status: 400 }
    );
  }

  const result = await db.parcel.createMany({ data: rows });

  return NextResponse.json({ imported: result.count, totalRows: rows.length });
}
