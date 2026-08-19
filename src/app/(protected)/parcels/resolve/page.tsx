import { db } from "@/lib/db";
import ResolveClient from "./ResolveClient";

export const dynamic = "force-dynamic";

export default async function ResolvePnuPage() {
  const pending = await db.parcel.count({ where: { status: "pending" } });

  return (
    <main className="container">
      <h1 style={{ fontSize: 20, marginBottom: 8 }}>PNU 확인 진행</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        업로드된 주소를 V-World에서 검색해 PNU를 확정합니다. 대량일 경우 시간이 걸릴 수 있으니
        이 화면을 열어둔 채로 기다려주세요. 중간에 닫아도 이미 처리된 건은 유지되고, 나중에 다시
        들어와 이어서 진행할 수 있습니다.
      </p>

      <ResolveClient initialPending={pending} />
    </main>
  );
}
