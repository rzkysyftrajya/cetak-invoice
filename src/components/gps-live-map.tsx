import { useEffect, useState, type ComponentType } from "react";

export type GpsMapSession = {
  id: string;
  customer_name: string;
  vehicle_label: string;
  latest_location: {
    latitude: number;
    longitude: number;
    received_at: string;
  } | null;
};

export type GpsMapProps = {
  sessions: GpsMapSession[];
  focusedSessionId: string | null;
  onMarkerClick: (sessionId: string) => void;
};

export function GpsLiveMap(props: GpsMapProps) {
  const [Map, setMap] = useState<ComponentType<GpsMapProps> | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let mounted = true;
    void import("./gps-leaflet-map")
      .then(({ default: LeafletMap }) => {
        if (mounted) setMap(() => LeafletMap);
      })
      .catch(() => {
        if (mounted) setLoadError("Peta gagal dimuat. Silakan muat ulang halaman.");
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loadError) {
    return (
      <div
        role="alert"
        className="flex h-[32rem] items-center justify-center rounded-xl bg-slate-950 p-6 text-center text-sm text-red-200"
      >
        {loadError}
      </div>
    );
  }

  if (!Map) {
    return (
      <div className="flex h-[32rem] items-center justify-center rounded-xl bg-slate-950 text-sm text-slate-400">
        Memuat peta...
      </div>
    );
  }

  return <Map {...props} />;
}
