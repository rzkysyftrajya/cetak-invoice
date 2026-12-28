import { useEffect, useState, type ComponentType } from "react";
import type { GpsHistoryPoint } from "@/lib/gps-history";

type GpsHistoryMapProps = {
  points: GpsHistoryPoint[];
};

export function GpsHistoryMap(props: GpsHistoryMapProps) {
  const [Map, setMap] = useState<ComponentType<GpsHistoryMapProps> | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let mounted = true;
    void import("./gps-history-leaflet-map")
      .then(({ default: LeafletMap }) => {
        if (mounted) setMap(() => LeafletMap);
      })
      .catch(() => {
        if (mounted) setLoadError("Peta riwayat gagal dimuat. Silakan muat ulang halaman.");
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loadError) {
    return (
      <div
        role="alert"
        className="flex h-[28rem] items-center justify-center rounded-xl bg-slate-950 p-6 text-center text-sm text-red-200"
      >
        {loadError}
      </div>
    );
  }

  if (!Map) {
    return (
      <div className="flex h-[28rem] items-center justify-center rounded-xl bg-slate-950 text-sm text-slate-400">
        Memuat peta riwayat...
      </div>
    );
  }

  return <Map {...props} />;
}
