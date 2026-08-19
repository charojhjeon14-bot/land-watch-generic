import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "랜드워치",
  description: "엑셀로 등록한 지번의 지목/면적/소유권 변동을 감지해 알려주는 토지정보 관리 도구",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
