"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, TileLayer } from "leaflet";

type ChangeCategory = "지목변경" | "면적변경" | "소유권변경";

interface MapParcel {
  id: string;
  label: string;
  addressText: string;
  lat: number;
  lng: number;
  categories: ChangeCategory[];
}

interface MapStats {
  지목변경: number;
  면적변경: number;
  소유권변경: number;
}

interface ChangeField {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

interface ChangeDetail {
  id: string;
  label: string;
  addressText: string;
  detectedAt: string | null;
  changes: ChangeField[];
}

const CATEGORY_COLOR: Record<ChangeCategory, string> = {
  지목변경: "#d97706", // amber
  면적변경: "#2563eb", // blue
  소유권변경: "#dc2626", // red
};
const MIXED_COLOR = "#7c3aed"; // 두 가지 이상 겹칠 때(보라)

function markerColor(categories: ChangeCategory[]): string {
  if (categories.length === 0) return "#6b7280";
  if (categories.length > 1) return MIXED_COLOR;
  return CATEGORY_COLOR[categories[0]];
}

export default function ChangeMap() {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const vworldLayerRef = useRef<TileLayer | null>(null);
  const fallbackLayerRef = useRef<TileLayer | null>(null);
  const tileErrorCountRef = useRef(0);
  const [parcels, setParcels] = useState<MapParcel[]>([]);
  const [stats, setStats] = useState<MapStats>({ 지목변경: 0, 면적변경: 0, 소유권변경: 0 });
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<ChangeDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    fetch("/api/parcels/map-data")
      .then((r) => r.json())
      .then((data) => {
        setParcels(data.parcels ?? []);
        if (data.stats) setStats(data.stats);
      })
      .finally(() => setLoaded(true));
  }, []);

  const openDetail = useCallback((id: string) => {
    setDetailLoading(true);
    setSelected(null);
    fetch(`/api/parcels/${id}`)
      .then((r) => r.json())
      .then((data) => setSelected(data))
      .finally(() => setDetailLoading(false));
  }, []);

  // 지도 초기화 (한 번만) - 필지가 없어도 지도 자체는 항상 띄워둔다.
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    let cancelled = false;

    import("leaflet").then((L) => {
      if (cancelled || !mapElRef.current) return;
      const map = L.map(mapElRef.current).setView([35.82, 127.15], 10);
      mapRef.current = map;

      const vworldKey = process.env.NEXT_PUBLIC_VWORLD_API_KEY;
      const fallback = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      });
      fallbackLayerRef.current = fallback;

      if (vworldKey) {
        const vworld = L.tileLayer(
          `https://api.vworld.kr/req/wmts/1.0.0/${vworldKey}/Base/{z}/{y}/{x}.png`,
          { attribution: "&copy; VWorld", maxZoom: 19, minZoom: 6 }
        );
        vworldLayerRef.current = vworld;
        vworld.on("tileerror", () => {
          tileErrorCountRef.current += 1;
          // 타일 여러 장이 연달아 실패하면(도메인 미승인 등) OSM으로 자동 전환
          if (tileErrorCountRef.current > 6 && mapRef.current && !usingFallback) {
            mapRef.current.removeLayer(vworld);
            fallback.addTo(mapRef.current);
            setUsingFallback(true);
          }
        });
        vworld.addTo(map);
      } else {
        fallback.addTo(map);
        setUsingFallback(true);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 마커 렌더링
  useEffect(() => {
    const map = mapRef.current;
    if (!map || parcels.length === 0) return;
    let cancelled = false;
    const markers: Marker[] = [];

    import("leaflet").then((L) => {
      if (cancelled) return;
      parcels.forEach((p) => {
        const color = markerColor(p.categories);
        const icon = L.divIcon({
          className: "",
          html: `<span style="display:block;width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        const marker = L.marker([p.lat, p.lng], { icon }).addTo(map);
        marker.on("click", () => openDetail(p.id));
        markers.push(marker);
      });

      const bounds = L.latLngBounds(markers.map((m) => m.getLatLng()));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    });

    return () => {
      cancelled = true;
      markers.forEach((m) => m.remove());
    };
  }, [parcels, openDetail]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <h2 style={{ fontSize: 15, fontWeight: 700 }}>변동 감지 지도</h2>
        <div style={{ display: "flex", gap: 12, fontSize: 12, fontWeight: 600, flexWrap: "wrap" }}>
          <StatChip color={CATEGORY_COLOR.지목변경} label="지목변경" count={stats.지목변경} />
          <StatChip color={CATEGORY_COLOR.면적변경} label="면적변경" count={stats.면적변경} />
          <StatChip color={CATEGORY_COLOR.소유권변경} label="소유권변경" count={stats.소유권변경} />
        </div>
      </div>

      <div style={{ position: "relative" }}>
        <div ref={mapElRef} style={{ height: 380, width: "100%" }} />
        {loaded && parcels.length === 0 && (
          <div
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              background: "rgba(255,255,255,0.92)",
              borderRadius: 8,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 600,
              color: "var(--gray)",
              boxShadow: "0 1px 4px rgba(0,0,0,.15)",
              zIndex: 500,
            }}
          >
            아직 감지된 변동이 없습니다
          </div>
        )}
        {usingFallback && (
          <div
            style={{
              position: "absolute",
              bottom: 8,
              left: 8,
              background: "rgba(255,255,255,0.9)",
              borderRadius: 6,
              padding: "3px 8px",
              fontSize: 10,
              color: "var(--gray)",
              zIndex: 500,
            }}
          >
            V-World 지도를 불러올 수 없어 기본 지도로 표시 중
          </div>
        )}
      </div>

      {(selected || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
          onClick={() => setSelected(null)}
        >
          <div
            className="card"
            style={{ maxWidth: 560, width: "100%", maxHeight: "80vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            {detailLoading && <p className="muted">불러오는 중...</p>}
            {selected && (
              <>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    marginBottom: 4,
                    gap: 12,
                  }}
                >
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>{selected.addressText}</h3>
                  <button className="btn" onClick={() => setSelected(null)}>
                    닫기
                  </button>
                </div>
                {selected.detectedAt && (
                  <p className="muted" style={{ marginBottom: 12 }}>
                    감지 시각: {new Date(selected.detectedAt).toLocaleString("ko-KR")}
                  </p>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    overflow: "hidden",
                  }}
                >
                  <div style={{ padding: "8px 12px", background: "var(--gray-bg)", fontWeight: 700, fontSize: 12 }}>
                    변동 전
                  </div>
                  <div
                    style={{
                      padding: "8px 12px",
                      background: "var(--tomato-100)",
                      fontWeight: 700,
                      fontSize: 12,
                      borderLeft: "1px solid var(--border)",
                    }}
                  >
                    변동 후
                  </div>
                  {selected.changes.map((c) => (
                    <ChangeRow key={c.field} change={c} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatChip({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
      <span style={{ width: 9, height: 9, borderRadius: "50%", background: color, display: "inline-block" }} />
      {label} <span style={{ color: "var(--gray)" }}>{count.toLocaleString()}건</span>
    </span>
  );
}

function ChangeRow({ change }: { change: ChangeField }) {
  return (
    <>
      <div style={{ padding: "8px 12px", borderTop: "1px solid var(--border)" }}>
        <div className="muted" style={{ fontSize: 11 }}>
          {change.field}
        </div>
        <div>{change.oldValue ?? "(없음)"}</div>
      </div>
      <div
        style={{
          padding: "8px 12px",
          borderTop: "1px solid var(--border)",
          borderLeft: "1px solid var(--border)",
        }}
      >
        <div className="muted" style={{ fontSize: 11 }}>
          {change.field}
        </div>
        <div style={{ fontWeight: 600, color: "var(--red-600)" }}>{change.newValue ?? "(없음)"}</div>
      </div>
    </>
  );
}
