import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  consentGpsSession,
  getGpsCustomerSession,
  recordGpsLocation,
  stopGpsCustomerSession,
} from "@/lib/gps.functions";
import { useGpsCustomerSession } from "@/lib/gps-customer-session";

export const Route = createFileRoute("/track/c/$token")({
  component: GpsCustomerTrack,
});

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function GpsCustomerTrack() {
  const { token } = Route.useParams();
  const { lookup, retry, updateSession } = useGpsCustomerSession(token);
  const sessionForTracking = lookup.status === "ready" ? lookup.session : null;
  const [error, setError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [locationStatus, setLocationStatus] = useState("");
  const [sharingStopped, setSharingStopped] = useState(false);
  const [geolocationRetry, setGeolocationRetry] = useState(0);
  const watchIdRef = useRef<number | null>(null);
  const intervalIdRef = useRef<number | null>(null);
  const latestPositionRef = useRef<GeolocationPosition | null>(null);
  const trackingRef = useRef(false);
  const sendingRef = useRef(false);

  const clearGeolocation = useCallback(() => {
    trackingRef.current = false;
    latestPositionRef.current = null;
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalIdRef.current !== null) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (sessionForTracking?.status !== "active") return;
    if (!navigator.geolocation) {
      setLocationError("Browser ini tidak mendukung Geolocation API.");
      setLocationStatus("");
      return;
    }

    let mounted = true;
    let gotInitialPosition = false;
    trackingRef.current = true;
    setLocationError("");
    setLocationStatus("Meminta lokasi perangkat...");

    async function verifyActiveSession() {
      const currentSession = await getGpsCustomerSession({ data: { token } });
      if (!trackingRef.current || !mounted) return false;
      if (!currentSession || currentSession.status !== "active" || currentSession.end_at !== null) {
        clearGeolocation();
        setLocationStatus("Sesi tracking telah dihentikan.");
        updateSession(null);
        return false;
      }
      return true;
    }

    async function sendPosition(position: GeolocationPosition) {
      if (!trackingRef.current || sendingRef.current) return;
      const { latitude, longitude, accuracy } = position.coords;
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        !Number.isFinite(accuracy) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180 ||
        accuracy < 0 ||
        accuracy > 1000
      ) {
        setLocationError("Koordinat atau akurasi GPS tidak valid. Menunggu pembaruan GPS.");
        return;
      }

      sendingRef.current = true;
      try {
        if (!(await verifyActiveSession())) return;

        const result = await recordGpsLocation({
          data: {
            token,
            latitude,
            longitude,
            accuracy,
          },
        });
        if (mounted) {
          setLocationError("");
          setLocationStatus(`Lokasi terkirim ${formatDateTime(result.receivedAt)}`);
        }
      } catch (caught) {
        if (mounted) {
          setLocationError(
            caught instanceof Error ? caught.message : "Lokasi gagal dikirim ke server.",
          );
        }
      } finally {
        sendingRef.current = false;
      }
    }

    function handlePosition(position: GeolocationPosition) {
      latestPositionRef.current = position;
      if (!gotInitialPosition) {
        gotInitialPosition = true;
        setLocationStatus("Lokasi diperoleh. Mengirim pembaruan sekitar 10 detik sekali.");
        void sendPosition(position);
      }
    }

    function handleGeolocationError(geoError: GeolocationPositionError) {
      const message =
        geoError.code === geoError.PERMISSION_DENIED
          ? "Izin lokasi ditolak. Aktifkan izin lokasi browser, lalu coba lagi."
          : geoError.code === geoError.POSITION_UNAVAILABLE
            ? "Lokasi tidak tersedia. Pastikan GPS aktif dan perangkat mendapat sinyal."
            : geoError.code === geoError.TIMEOUT
              ? "Permintaan lokasi timeout. Periksa sinyal GPS lalu coba lagi."
              : "Lokasi perangkat gagal diperoleh.";
      setLocationError(message);
      if (geoError.code === geoError.PERMISSION_DENIED) {
        clearGeolocation();
        setLocationStatus("");
      }
    }

    try {
      watchIdRef.current = navigator.geolocation.watchPosition(
        handlePosition,
        handleGeolocationError,
        { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
      );
      intervalIdRef.current = window.setInterval(() => {
        const latestPosition = latestPositionRef.current;
        if (latestPosition) void sendPosition(latestPosition);
        else {
          void verifyActiveSession().catch((caught) => {
            if (mounted) {
              setLocationError(
                caught instanceof Error ? caught.message : "Status sesi GPS gagal diperiksa.",
              );
            }
          });
        }
      }, 10_000);
    } catch {
      clearGeolocation();
      setLocationError(
        "Geolocation tidak dapat dijalankan. Pastikan halaman dibuka melalui HTTPS atau localhost.",
      );
      setLocationStatus("");
    }

    return () => {
      mounted = false;
      clearGeolocation();
    };
  }, [
    clearGeolocation,
    geolocationRetry,
    sessionForTracking?.id,
    sessionForTracking?.status,
    token,
    updateSession,
  ]);

  async function consent() {
    setError("");
    try {
      await consentGpsSession({ data: { token } });
      const next = await getGpsCustomerSession({ data: { token } });
      updateSession(next);
      setLocationError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Persetujuan gagal disimpan.");
    }
  }

  async function stopSharing() {
    setError("");
    clearGeolocation();
    try {
      await stopGpsCustomerSession({ data: { token } });
      updateSession(null);
      setSharingStopped(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Berbagi lokasi gagal dihentikan.");
    }
  }

  if (lookup.status === "loading") {
    return (
      <main className="min-h-screen bg-slate-950 p-6 text-white">Memvalidasi link tracking...</main>
    );
  }

  if (sharingStopped) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white">
        <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-7">
          <h1 className="text-xl font-bold">Berbagi lokasi dihentikan</h1>
          <p className="mt-3 text-sm text-slate-300">
            Perangkat ini tidak lagi membagikan lokasi kepada tim VRN.
          </p>
        </section>
      </main>
    );
  }

  if (lookup.status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white">
        <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-7">
          <h1 className="text-xl font-bold">Link belum dapat diperiksa</h1>
          <p className="mt-3 text-sm text-slate-300">
            Terjadi gangguan saat memeriksa link. Silakan coba kembali.
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-5 w-full rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950"
          >
            Coba Lagi
          </button>
        </section>
      </main>
    );
  }

  if (lookup.status === "invalid") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white">
        <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-7">
          <h1 className="text-xl font-bold">Link tidak tersedia</h1>
          <p className="mt-3 text-sm text-slate-300">
            Link tidak valid, sudah dicabut, atau tidak tersedia.
          </p>
        </section>
      </main>
    );
  }

  const session = lookup.session;

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-white">
      <section className="mx-auto max-w-md rounded-[28px] border border-white/10 bg-slate-900 p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
          VRN GPS Tracking
        </p>
        <h1 className="mt-2 text-2xl font-bold">Bagikan lokasi perangkat</h1>
        <div className="mt-5 rounded-2xl bg-slate-950 p-4">
          <p className="font-semibold">{session.customer_name}</p>
          <p className="mt-1 text-sm text-slate-400">{session.vehicle_label}</p>
          {session.start_at && (
            <p className="mt-3 text-xs text-slate-400">
              Mulai berbagi {formatDateTime(session.start_at)}
            </p>
          )}
        </div>

        <p className="mt-5 text-sm leading-6 text-slate-300">
          Dengan menyetujui, Anda mengizinkan tim VRN menerima koordinat lokasi perangkat sampai
          Anda berhenti berbagi atau admin menyelesaikan sesi. Izin browser akan diminta hanya
          setelah persetujuan ini.
        </p>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200"
          >
            {error}
          </p>
        )}

        {session.status === "pending" && (
          <button
            type="button"
            onClick={() => void consent()}
            className="mt-5 w-full rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950"
          >
            Saya setuju berbagi lokasi
          </button>
        )}
        {session.status === "active" && (
          <div className="mt-5">
            <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">
              Persetujuan telah dicatat. Browser akan mencoba mengirim lokasi sekitar 10 detik
              sekali selama halaman tetap aktif. Aktivitas background tidak dijamin.
            </p>
            {locationStatus && (
              <p className="mt-3 text-xs text-slate-400" aria-live="polite">
                {locationStatus}
              </p>
            )}
            {locationError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100"
              >
                {locationError}
                <button
                  type="button"
                  onClick={() => setGeolocationRetry((attempt) => attempt + 1)}
                  className="ml-2 font-semibold underline"
                >
                  Coba lagi
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => void stopSharing()}
              className="mt-3 w-full rounded-xl border border-red-400/30 px-4 py-3 font-bold text-red-200"
            >
              Berhenti berbagi lokasi
            </button>
          </div>
        )}
        {(session.status === "stopped" ||
          session.status === "revoked" ||
          session.status === "expired") && (
          <p className="mt-5 rounded-xl border border-white/10 p-3 text-sm text-slate-300">
            Sesi tracking berstatus {session.status}. Pembaruan lokasi tidak diterima.
          </p>
        )}
      </section>
    </main>
  );
}
