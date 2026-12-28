import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import {
  assertGpsManagerMembership,
  GPS_CONSENT_VERSION,
  GPS_ORGANIZATION_SLUG,
  gpsCreateSessionSchema,
  gpsLocationInputSchema,
  gpsSessionIdSchema,
  gpsTokenInputSchema,
  isGpsPublicSessionUsable,
} from "./gps";
import { readGpsHistoryPage, gpsHistoryPageSchema, type GpsHistoryReader } from "./gps-history";

type AuthenticatedContext = {
  supabase: SupabaseClient<Database>;
  userId: string;
};

type BackendError = {
  code?: string;
  message?: string;
};

function throwGpsBackendError(operation: string, error: BackendError): never {
  console.error(`[GPS] ${operation} gagal`, { code: error.code ?? "unknown" });

  if (error.code === "42501" || error.message === "GPS_FORBIDDEN") {
    throw new Error("Akses GPS tidak diizinkan.");
  }
  if (error.message === "GPS_RATE_LIMITED") {
    throw new Error("Lokasi baru dapat dikirim setelah jeda singkat.");
  }
  if (error.message === "GPS_SESSION_UNAVAILABLE") {
    throw new Error("Sesi GPS tidak tersedia atau sudah berakhir.");
  }
  if (error.message === "GPS_INVALID_PAYLOAD") {
    throw new Error("Data lokasi tidak valid.");
  }

  throw new Error("Operasi GPS gagal. Silakan coba lagi.");
}

function throwIfGpsError(operation: string, error: BackendError | null): void {
  if (error) throwGpsBackendError(operation, error);
}

async function getGpsOrganizationId(context: AuthenticatedContext): Promise<string> {
  const { data: organization, error: organizationError } = await context.supabase
    .from("organizations")
    .select("id")
    .eq("slug", GPS_ORGANIZATION_SLUG)
    .maybeSingle();
  throwIfGpsError("membaca organisasi", organizationError);
  if (!organization) throw new Error("Akses GPS tidak diizinkan.");

  const { data: membership, error: membershipError } = await context.supabase
    .from("organization_memberships")
    .select("role,status")
    .eq("organization_id", organization.id)
    .eq("user_id", context.userId)
    .maybeSingle();
  throwIfGpsError("memeriksa membership", membershipError);
  assertGpsManagerMembership(membership);

  return organization.id;
}

export const createGpsSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(gpsCreateSessionSchema)
  .handler(async ({ data, context }) => {
    const organizationId = await getGpsOrganizationId(context);
    const { createGpsToken, hashGpsToken } = await import("./gps-token.server");
    const token = createGpsToken();
    const tokenHash = hashGpsToken(token);

    const { data: sessionId, error } = await context.supabase.rpc("gps_create_session", {
      p_organization_id: organizationId,
      p_customer_name: data.customerName,
      p_vehicle_label: data.vehicleLabel,
      p_notes: data.notes ?? null,
      p_token_hash: tokenHash,
    });
    throwIfGpsError("membuat sesi", error);
    if (!sessionId) throw new Error("Sesi GPS gagal dibuat.");

    return { sessionId, token };
  });

export const listGpsSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const organizationId = await getGpsOrganizationId(context);
    const { data, error } = await context.supabase
      .from("gps_tracking_sessions")
      .select(
        "id,customer_name,vehicle_label,start_at,end_at,notes,status,consent_at,consent_version,created_by,created_at,updated_at",
      )
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });
    throwIfGpsError("memuat sesi", error);
    return data ?? [];
  });

export const listActiveGpsSessionsForMap = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const organizationId = await getGpsOrganizationId(context);
    const { data, error } = await context.supabase
      .from("gps_tracking_sessions")
      .select("id,customer_name,vehicle_label,gps_location_points(latitude,longitude,received_at)")
      .eq("organization_id", organizationId)
      .eq("status", "active")
      .is("end_at", null)
      .order("received_at", { referencedTable: "gps_location_points", ascending: false })
      .limit(1, { referencedTable: "gps_location_points" });
    throwIfGpsError("memuat lokasi sesi aktif", error);

    return (data ?? []).map(({ gps_location_points, ...session }) => ({
      ...session,
      latest_location: gps_location_points[0] ?? null,
    }));
  });

export const getGpsSessionHistoryPage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(gpsHistoryPageSchema)
  .handler(async ({ data, context }) => {
    const organizationId = await getGpsOrganizationId(context);
    const reader: GpsHistoryReader = {
      sessionBelongsToOrganization: async (sessionId, authorizedOrganizationId) => {
        const { data: session, error } = await context.supabase
          .from("gps_tracking_sessions")
          .select("id")
          .eq("id", sessionId)
          .eq("organization_id", authorizedOrganizationId)
          .maybeSingle();
        throwIfGpsError("memeriksa sesi riwayat", error);
        return session !== null;
      },
      readPoints: async (sessionId, offset, limit) => {
        const {
          data: points,
          count,
          error,
        } = await context.supabase
          .from("gps_location_points")
          .select("id,latitude,longitude,received_at", { count: "exact" })
          .eq("session_id", sessionId)
          .order("received_at", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + limit - 1);
        throwIfGpsError("memuat riwayat titik GPS", error);
        if (count === null) throw new Error("Jumlah titik riwayat GPS tidak tersedia.");
        return { points: points ?? [], totalCount: count };
      },
    };

    return readGpsHistoryPage(reader, organizationId, data);
  });

export const getGpsCustomerSession = createServerFn({ method: "POST" })
  .validator(gpsTokenInputSchema)
  .handler(async ({ data }) => {
    const [{ supabaseAdmin }, { hashGpsToken }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./gps-token.server"),
    ]);
    const { data: sessions, error } = await supabaseAdmin.rpc("gps_get_public_session", {
      p_token_hash: hashGpsToken(data.token),
    });
    throwIfGpsError("memvalidasi token", error);
    const session = sessions?.[0];
    return isGpsPublicSessionUsable(session) ? session : null;
  });

export const consentGpsSession = createServerFn({ method: "POST" })
  .validator(gpsTokenInputSchema)
  .handler(async ({ data }) => {
    const [{ supabaseAdmin }, { hashGpsToken }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./gps-token.server"),
    ]);
    const { data: accepted, error } = await supabaseAdmin.rpc("gps_accept_consent", {
      p_token_hash: hashGpsToken(data.token),
      p_consent_version: GPS_CONSENT_VERSION,
    });
    throwIfGpsError("mencatat persetujuan", error);
    if (!accepted) throw new Error("Sesi GPS tidak tersedia atau sudah berakhir.");
    return { accepted };
  });

export const recordGpsLocation = createServerFn({ method: "POST" })
  .validator(gpsLocationInputSchema)
  .handler(async ({ data }) => {
    const [{ supabaseAdmin }, { hashGpsToken }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./gps-token.server"),
    ]);
    const { data: receivedAt, error } = await supabaseAdmin.rpc("gps_record_location", {
      p_token_hash: hashGpsToken(data.token),
      p_latitude: data.latitude,
      p_longitude: data.longitude,
      p_accuracy: data.accuracy,
    });
    throwIfGpsError("menerima lokasi", error);
    if (!receivedAt) throw new Error("Lokasi tidak berhasil disimpan.");
    return { receivedAt };
  });

export const stopGpsCustomerSession = createServerFn({ method: "POST" })
  .validator(gpsTokenInputSchema)
  .handler(async ({ data }) => {
    const [{ supabaseAdmin }, { hashGpsToken }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./gps-token.server"),
    ]);
    const { data: stopped, error } = await supabaseAdmin.rpc("gps_stop_session", {
      p_token_hash: hashGpsToken(data.token),
    });
    throwIfGpsError("menghentikan sesi", error);
    if (!stopped) throw new Error("Sesi GPS tidak tersedia atau sudah berakhir.");
    return { stopped };
  });

export const revokeGpsSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(gpsSessionIdSchema)
  .handler(async ({ data, context }) => {
    await getGpsOrganizationId(context);
    const { data: revoked, error } = await context.supabase.rpc("gps_revoke_session", {
      p_session_id: data.sessionId,
    });
    throwIfGpsError("mencabut sesi", error);
    if (!revoked) throw new Error("Sesi GPS tidak tersedia atau sudah berakhir.");
    return { revoked };
  });

export const finishGpsSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(gpsSessionIdSchema)
  .handler(async ({ data, context }) => {
    await getGpsOrganizationId(context);
    const { data: finished, error } = await context.supabase.rpc("gps_finish_session", {
      p_session_id: data.sessionId,
    });
    throwIfGpsError("menyelesaikan sesi", error);
    if (!finished) throw new Error("Sesi GPS tidak tersedia atau sudah berakhir.");
    return { finished };
  });
