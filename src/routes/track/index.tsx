import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  createGpsSession,
  finishGpsSession,
  getGpsSessionHistoryPage,
  listActiveGpsSessionsForMap,
  listGpsSessions,
  revokeGpsSession,
} from "@/lib/gps.functions";
import { GpsLiveMap, type GpsMapSession } from "@/components/gps-live-map";
import { GpsHistoryMap } from "@/components/gps-history-map";
import { GpsNavigationLinks } from "@/components/gps-navigation-links";
import { GPS_HISTORY_PAGE_SIZE, getGpsSessionDate, type GpsHistoryPoint } from "@/lib/gps-history";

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

function isLocationStale(receivedAt: string) {
  return Date.now() - new Date(receivedAt).getTime() > 60_000;
}

function GpsAdminTrack() {
  const [authState, setAuthState] = useState<"loading" | "signed-out" | "signed-in">("loading");
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [mapSessions, setMapSessions] = useState<GpsMapSession[]>([]);
  const [focusedSessionId, setFocusedSessionId] = useState<string | null>(null);
  const [selectedHistorySessionId, setSelectedHistorySessionId] = useState<string | null>(null);
  const [historyPoints, setHistoryPoints] = useState<GpsHistoryPoint[]>([]);
  const [historyTotalCount, setHistoryTotalCount] = useState<number | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [sessionDateFilter, setSessionDateFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState("");
  const [error, setError] = useState("");
  const [createdLink, setCreatedLink] = useState("");
  const mapLoadedRef = useRef(false);
  const historyRequestRef = useRef(0);
  const [form, setForm] = useState({
    customerName: "",
    vehicleLabel: "",
    notes: "",
  });

  const loadSessions = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const rows = await listGpsSessions();
      setSessions(rows);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi GPS gagal dimuat.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  const loadMapSessions = useCallback(async () => {
    if (!mapLoadedRef.current) setMapLoading(true);
    setMapError("");
    try {
      setMapSessions(await listActiveGpsSessionsForMap());
      mapLoadedRef.current = true;
    } catch (caught) {
      setMapError(caught instanceof Error ? caught.message : "Lokasi sesi aktif gagal dimuat.");
    } finally {
      setMapLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (sessionId: string) => {
    const requestId = ++historyRequestRef.current;
    setHistoryError("");
    setHistoryLoading(true);

    try {
      const firstPage = await getGpsSessionHistoryPage({
        data: { sessionId, offset: 0, limit: GPS_HISTORY_PAGE_SIZE },
      });
      const points = [...firstPage.points];
      let totalCount = firstPage.totalCount;

      while (points.length < totalCount) {
        const page = await getGpsSessionHistoryPage({
          data: { sessionId, offset: points.length, limit: GPS_HISTORY_PAGE_SIZE },
        });
        if (page.points.length === 0) break;
        points.push(...page.points);
        totalCount = Math.max(totalCount, page.totalCount, points.length);
      }

      if (requestId === historyRequestRef.current) {
        setHistoryPoints(points);
        setHistoryTotalCount(totalCount);
      }
    } catch (caught) {
      if (requestId === historyRequestRef.current) {
        setHistoryError(caught instanceof Error ? caught.message : "Riwayat GPS gagal dimuat.");
      }
    } finally {
      if (requestId === historyRequestRef.current) {
        setHistoryLoading(false);
      }
    }
  }, []);

  const refreshTrackingData = useCallback(
    async (showLoading = false) => {
      await Promise.all([loadSessions(showLoading), loadMapSessions()]);
    },
    [loadMapSessions, loadSessions],
  );
  const selectedHistorySession = useMemo(
    () => sessions.find((session) => session.id === selectedHistorySessionId) ?? null,
    [selectedHistorySessionId, sessions],
  );
  const filteredSessions = useMemo(() => {
    const search = customerFilter.trim().toLocaleLowerCase("id-ID");
    return sessions.filter((session) => {
      const matchesCustomer =
        search.length === 0 || session.customer_name.toLocaleLowerCase("id-ID").includes(search);
      const matchesDate =
        sessionDateFilter.length === 0 || getGpsSessionDate(session) === sessionDateFilter;
      return matchesCustomer && matchesDate;
    });
  }, [customerFilter, sessionDateFilter, sessions]);
  const firstHistoryPoint = historyPoints[0];
  const lastHistoryPoint = historyPoints.at(-1);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        setAuthState("signed-out");
        return;
      }
      setAuthState("signed-in");
      void refreshTrackingData(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthState(session ? "signed-in" : "signed-out");
      if (session) void refreshTrackingData(true);
      else {
        setSessions([]);
        setMapSessions([]);
        historyRequestRef.current += 1;
        setSelectedHistorySessionId(null);
        setHistoryPoints([]);
        setHistoryTotalCount(null);
        setHistoryError("");
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [refreshTrackingData]);

  useEffect(() => {
    if (authState !== "signed-in") return;
    const intervalId = window.setInterval(() => {
      void refreshTrackingData();
    }, 12_000);
    return () => window.clearInterval(intervalId);
  }, [authState, refreshTrackingData]);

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
      await refreshTrackingData(true);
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
      await refreshTrackingData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi gagal dicabut.");
    }
  }

  async function finish(sessionId: string) {
    setError("");
    try {
      await finishGpsSession({ data: { sessionId } });
      await refreshTrackingData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sesi gagal diselesaikan.");
    }
  }

  function selectHistory(session: SessionRow) {
    setSelectedHistorySessionId(session.id);
    setHistoryPoints([]);
    setHistoryTotalCount(null);
    void loadHistory(session.id);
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

        <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 rounded-2xl border border-white/10 bg-slate-900 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold">Peta live</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Lokasi diperbarui otomatis tiap 12 detik.
                </p>
              </div>
              {mapLoading && <span className="text-xs text-slate-400">Memuat lokasi...</span>}
            </div>
            {mapError && (
              <p
                role="alert"
                className="mb-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200"
              >
                {mapError}
              </p>
            )}
            <GpsLiveMap
              sessions={mapSessions}
              focusedSessionId={focusedSessionId}
              onMarkerClick={setFocusedSessionId}
            />
          </div>

          <aside className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <h2 className="font-bold">Sesi aktif</h2>
            {mapLoading && mapSessions.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">Memuat sesi aktif...</p>
            ) : mapError && mapSessions.length === 0 ? (
              <p role="alert" className="mt-4 text-sm text-red-200">
                Sesi aktif gagal dimuat.
              </p>
            ) : mapSessions.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 p-4 text-sm text-slate-400">
                Belum ada sesi GPS aktif.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {mapSessions.map((session) => {
                  const location = session.latest_location;
                  const stale = location ? isLocationStale(location.received_at) : false;
                  return (
                    <article
                      key={session.id}
                      className={`rounded-xl border p-4 ${
                        focusedSessionId === session.id
                          ? "border-cyan-300/60 bg-cyan-300/5"
                          : "border-white/10"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setFocusedSessionId(session.id)}
                        className="w-full text-left"
                      >
                        <span className="block font-semibold">{session.customer_name}</span>
                        <span className="mt-1 block text-sm text-slate-400">
                          {session.vehicle_label}
                        </span>
                        {location ? (
                          <>
                            <span
                              className={`mt-3 block text-xs ${
                                stale ? "text-amber-300" : "text-emerald-300"
                              }`}
                            >
                              {stale ? "Lokasi lama" : "Lokasi diterima"}
                            </span>
                            <span className="mt-1 block text-xs text-slate-400">
                              Update {formatDateTime(location.received_at)}
                            </span>
                          </>
                        ) : (
                          <span className="mt-3 block text-xs text-amber-300">Menunggu GPS</span>
                        )}
                      </button>
                      <GpsNavigationLinks coordinates={location} />
                      <button
                        type="button"
                        onClick={() => void finish(session.id)}
                        className="mt-3 text-sm font-semibold text-red-300 underline"
                      >
                        Hentikan sesi
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </aside>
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
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm text-slate-300">
                Filter customer
                <input
                  type="search"
                  value={customerFilter}
                  onChange={(event) => setCustomerFilter(event.target.value)}
                  placeholder="Cari nama customer"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-white placeholder:text-slate-500"
                />
              </label>
              <label className="block text-sm text-slate-300">
                Tanggal sesi
                <input
                  type="date"
                  value={sessionDateFilter}
                  onChange={(event) => setSessionDateFilter(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-white"
                />
              </label>
            </div>
            {loading ? <p className="mt-4 text-sm text-slate-400">Memuat sesi...</p> : null}
            <div className="mt-4 space-y-3">
              {filteredSessions.map((session) => (
                <article key={session.id} className="rounded-xl border border-white/10 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{session.customer_name}</h3>
                      <p className="text-sm text-slate-400">{session.vehicle_label}</p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-1 text-xs ${
                        session.status === "active" || session.status === "pending"
                          ? "border-emerald-300/30 text-emerald-200"
                          : "border-slate-400/30 text-slate-300"
                      }`}
                    >
                      {session.status === "active"
                        ? "Aktif"
                        : session.status === "pending"
                          ? "Menunggu"
                          : "Selesai"}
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
                  <button
                    type="button"
                    onClick={() => selectHistory(session)}
                    className="mt-3 rounded-lg border border-cyan-300/40 px-3 py-2 text-sm font-semibold text-cyan-200"
                  >
                    Lihat riwayat perjalanan
                  </button>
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
              {!loading && filteredSessions.length === 0 && (
                <p className="text-sm text-slate-400">
                  {sessions.length === 0
                    ? "Belum ada sesi tracking."
                    : "Tidak ada sesi yang cocok dengan filter."}
                </p>
              )}
            </div>
            {selectedHistorySession && (
              <section className="mt-6 rounded-xl border border-white/10 bg-slate-950/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold">Riwayat perjalanan</h3>
                    <p className="mt-1 text-sm text-slate-300">
                      {selectedHistorySession.customer_name} ·{" "}
                      {selectedHistorySession.vehicle_label}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadHistory(selectedHistorySession.id)}
                    disabled={historyLoading}
                    className="rounded-lg border border-white/15 px-3 py-2 text-sm disabled:opacity-50"
                  >
                    {historyLoading ? "Memuat..." : "Perbarui riwayat"}
                  </button>
                </div>
                {historyError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200"
                  >
                    {historyError}
                  </p>
                )}
                {historyLoading ? (
                  <p className="mt-4 rounded-xl border border-white/10 p-4 text-sm text-slate-400">
                    Memuat titik perjalanan...
                  </p>
                ) : historyTotalCount === 0 ? (
                  <p className="mt-4 rounded-xl border border-white/10 p-4 text-sm text-slate-300">
                    Belum ada titik GPS yang tersimpan untuk sesi ini.
                  </p>
                ) : historyTotalCount !== null ? (
                  <>
                    {firstHistoryPoint && lastHistoryPoint && (
                      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                        <p className="rounded-lg border border-white/10 p-3">
                          Total titik <strong className="block">{historyTotalCount}</strong>
                        </p>
                        <p className="rounded-lg border border-white/10 p-3">
                          Pertama
                          <strong className="mt-1 block text-xs">
                            {formatDateTime(firstHistoryPoint.received_at)}
                          </strong>
                        </p>
                        <p className="rounded-lg border border-white/10 p-3">
                          Terakhir
                          <strong className="mt-1 block text-xs">
                            {formatDateTime(lastHistoryPoint.received_at)}
                          </strong>
                        </p>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-300">
                      <span>
                        <span className="text-emerald-300">●</span> Titik awal
                      </span>
                      <span>
                        <span className="text-rose-300">●</span> Titik akhir
                      </span>
                      <span>
                        Peta menyederhanakan titik untuk tampilan; data GPS asli tidak diubah.
                      </span>
                    </div>
                    <div className="mt-3 overflow-hidden rounded-xl">
                      <GpsHistoryMap key={selectedHistorySession.id} points={historyPoints} />
                    </div>
                  </>
                ) : null}
              </section>
            )}
          </section>
        </section>
      </div>
    </main>
  );
}
