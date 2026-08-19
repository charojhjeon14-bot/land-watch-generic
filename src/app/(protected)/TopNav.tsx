"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "대시보드" },
  { href: "/changes", label: "변동감지" },
  { href: "/parcels", label: "토지목록" },
];

export default function TopNav() {
  const pathname = usePathname();

  return (
    <header className="app-header">
      <div className="app-header-top">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            🗺️
          </span>
          <span>
            <span className="brand-title">랜드워치</span>
            <span className="brand-subtitle">토지 지적변동 감지 도구</span>
          </span>
        </Link>
        <form action="/api/auth/logout" method="POST">
          <button type="submit" className="btn">
            로그아웃
          </button>
        </form>
      </div>

      <nav className="app-tabs">
        {TABS.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`app-tab${active ? " active" : ""}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
