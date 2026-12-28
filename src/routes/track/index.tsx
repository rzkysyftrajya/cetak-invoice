import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  createGpsSession,
  finishGpsSession,
  listGpsSessions,
  revokeGpsSession,
} from "@/lib/gps.functions";

export const Route = createFileRoute("/track/")({
  component: GpsAdminTrack,
});

type SessionRow = {
  id: string;
  customer_name: string;
  vehicle_label: string;
  start_at: string | null;
  end_at: string | null;
  notes: string | null;
  status: "pending" | "active" | "stopped" | "revoked" | "expired";
  consent_at: string | null;
  created_at: string;
  updated_at: string;
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function GpsAdminTrack() {
  const [authState, setAuthState] = useState<"loading" | "signed-out" | "signed-in">("loading");
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdLink, setCreatedLink] = useState("");
  const [form, setForm] = useState({
    customerName: "",
    vehicleLabel: "",
    notes: "",
  });

  async function loadSessions() {
    setLoading(true);
    setError("");
    try {
      const rows = await listGpsSessions();
      setSessions(rows as SessionRow[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi GPS gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        setAuthState("signed-out");
        return;
      }
      setAuthState("signed-in");
      void loadSessions();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthState(session ? "signed-in" : "signed-out");
      if (session) void loadSessions();
      else setSessions([]);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const activeSessions = useMemo(
    () => sessions.filter((session) => session.status === "pending" || session.status === "active"),
    [sessions],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCreatedLink("");
    try {
      const result = await createGpsSession({
        data: {
          customerName: form.customerName,
          vehicleLabel: form.vehicleLabel,
          notes: form.notes || null,
        },
      });
      setCreatedLink(`${window.location.origin}/track/c/${result.token}`);
      setForm({ customerName: "", vehicleLabel: "", notes: "" });
      await loadSessions();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi GPS gagal dibuat.");
    }
  }

  async function copyLink() {
    if (!createdLink) return;
    await navigator.clipboard.writeText(createdLink);
  }

  async function revoke(sessionId: string) {
    setError("");
    try {
      await revokeGpsSession({ data: { sessionId } });
      await loadSessions();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi gagal dicabut.");
    }
  }

  async function finish(sessionId: string) {
    setError("");
    try {
      await finishGpsSession({ data: { sessionId } });
      await loadSessions();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi gagal diselesaikan.");
    }
  }

  if (authState === "loading") {
    return <main className="min-h-screen bg-slate-950 text-white p-8">Memuat...</main>;
  }

  if (authState === "signed-out") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
        <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-7">
          <h1 className="text-2xl font-bold">GPS Tracking VRN</h1>
          <p className="mt-3 text-slate-300">Masuk dengan akun admin VRN untuk mengelola sesi.</p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-xl bg-white px-5 py-3 font-semibold text-slate-950"
          >
            Kembali ke halaman masuk
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-white/10 p-6 lg:flex lg:flex-col">
        <div className="font-bold">VRN GPS</div>
        <nav className="mt-8 space-y-2 text-sm">
          <Link to="/track" className="block rounded-xl bg-white/10 px-4 py-3">
            Tracking
          </Link>
          <Link to="/" className="block rounded-xl px-4 py-3 text-slate-400">
            Dashboard utama
          </Link>
        </nav>
      </aside>
      <div className="p-4 sm:p-6 lg:p-8">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">VRN DataBiz</p>
            <h1 className="mt-1 text-2xl font-bold">GPS Tracking</h1>
          </div>
          <Link to="/" className="rounded-xl border border-white/15 px-4 py-2 text-sm">
            Dashboard utama
          </Link>
        </header>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200"
          >
            {error}
          </p>
        )}

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Sesi aktif</p>
            <p className="mt-2 text-3xl font-bold">{activeSessions.length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Menunggu persetujuan</p>
            <p className="mt-2 text-3xl font-bold">
              {sessions.filter((s) => s.status === "pending").length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Sedang berbagi</p>
            <p className="mt-2 text-3xl font-bold">
              {sessions.filter((s) => s.status === "active").length}
            </p>
          </div>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[380px_1fr]">
          <form onSubmit={submit} className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <h2 className="font-bold">Buat sesi tracking</h2>
            <div className="mt-4 space-y-3">
              <label className="block text-sm text-slate-300">
                Nama customer
                <input
                  required
                  maxLength={120}
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-white"
                />
              </label>
              <label className="block text-sm text-slate-300">
                Label kendaraan
                <input
                  required
                  maxLength={100}
                  value={form.vehicleLabel}
                  onChange={(e) => setForm({ ...form, vehicleLabel: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-white"
                />
              </label>
              <p className="rounded-xl border border-white/10 bg-slate-950 p-3 text-xs leading-5 text-slate-400">
                Sesi dimulai setelah customer menyetujui berbagi lokasi. Sesi berjalan sampai
                customer berhenti atau Anda menekan “Selesaikan sesi”.
              </p>
              <label className="block text-sm text-slate-300">
                Catatan
                <textarea
                  maxLength={1000}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-white"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950"
              >
                Buat link tracking
              </button>
            </div>
          </form>

          <section className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            {createdLink && (
              <div className="mb-5 rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-4">
                <p className="text-sm font-semibold">Link customer</p>
                <p className="mt-1 break-all text-xs text-slate-300">{createdLink}</p>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-950"
                >
                  Salin link
                </button>
              </div>
            )}
            <h2 className="font-bold">Sesi tracking</h2>
            {loading ? <p className="mt-4 text-sm text-slate-400">Memuat sesi...</p> : null}
            <div className="mt-4 space-y-3">
              {sessions.map((session) => (
                <article key={session.id} className="rounded-xl border border-white/10 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{session.customer_name}</h3>
                      <p className="text-sm text-slate-400">{session.vehicle_label}</p>
                    </div>
                    <span className="rounded-full border border-white/10 px-2 py-1 text-xs">
                      {session.status}
                    </span>
                  </div>
                  {session.start_at && (
                    <p className="mt-3 text-xs text-slate-400">
                      Mulai berbagi {formatDateTime(session.start_at)}
                    </p>
                  )}
                  {session.end_at && (
                    <p className="mt-1 text-xs text-slate-400">
                      Sesi berakhir {formatDateTime(session.end_at)}
                    </p>
                  )}
                  {(session.status === "pending" || session.status === "active") && (
                    <div className="mt-3 flex flex-wrap gap-4">
                      <button
                        type="button"
                        onClick={() => void finish(session.id)}
                        className="text-sm font-semibold text-emerald-300 underline"
                      >
                        Selesaikan sesi
                      </button>
                      <button
                        type="button"
                        onClick={() => void revoke(session.id)}
                        className="text-sm text-red-300 underline"
                      >
                        Cabut akses
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {!loading && sessions.length === 0 && (
                <p className="text-sm text-slate-400">Belum ada sesi tracking.</p>
              )}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
