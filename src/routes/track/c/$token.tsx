import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  consentGpsSession,
  getGpsCustomerSession,
  stopGpsCustomerSession,
} from "@/lib/gps.functions";

export const Route = createFileRoute("/track/c/$token")({
  component: GpsCustomerTrack,
});

type CustomerSession = {
  id: string;
  customer_name: string;
  vehicle_label: string;
  start_at: string | null;
  end_at: string | null;
  status: "pending" | "active" | "stopped" | "revoked" | "expired";
  consent_at: string | null;
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function GpsCustomerTrack() {
  const { token } = Route.useParams();
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getGpsCustomerSession({ data: { token } })
      .then((next) => {
        if (active) setSession(next as CustomerSession | null);
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof Error ? caught.message : "Link tracking tidak dapat divalidasi.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function consent() {
    setError("");
    try {
      await consentGpsSession({ data: { token } });
      const next = await getGpsCustomerSession({ data: { token } });
      setSession(next as CustomerSession | null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Persetujuan gagal disimpan.");
    }
  }

  async function stopSharing() {
    setError("");
    try {
      await stopGpsCustomerSession({ data: { token } });
      const next = await getGpsCustomerSession({ data: { token } });
      setSession(next as CustomerSession | null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Berbagi lokasi gagal dihentikan.");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 p-6 text-white">Memvalidasi link tracking...</main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white">
        <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-7">
          <h1 className="text-xl font-bold">Link tidak tersedia</h1>
          <p className="mt-3 text-sm text-slate-300">
            Link tidak valid, sudah dicabut, atau masa berlakunya telah selesai.
          </p>
        </section>
      </main>
    );
  }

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
              Persetujuan telah dicatat. Pengiriman lokasi Geolocation belum diaktifkan pada tahap
              fondasi ini.
            </p>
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
