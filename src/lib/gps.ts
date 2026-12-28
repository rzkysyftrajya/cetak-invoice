import { z } from "zod";

export const GPS_ORGANIZATION_SLUG = "vrn";
export const GPS_CONSENT_VERSION = "vrn-gps-consent-v1";

export type GpsPublicSession = {
  id: string;
  customer_name: string;
  vehicle_label: string;
  start_at: string | null;
  end_at: string | null;
  status: string;
  consent_at: string | null;
};

export function isGpsPublicSessionUsable(
  session: GpsPublicSession | null | undefined,
): session is GpsPublicSession {
  if (!session || session.end_at !== null) return false;

  if (session.status === "pending") {
    return session.start_at === null && session.consent_at === null;
  }

  return session.status === "active" && session.start_at !== null && session.consent_at !== null;
}

const gpsTokenSchema = z
  .string()
  .min(40)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

export const gpsTokenInputSchema = z.object({
  token: gpsTokenSchema,
});

export const gpsCreateSessionSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  vehicleLabel: z.string().trim().min(1).max(100),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const gpsLocationInputSchema = z.object({
  token: gpsTokenSchema,
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().min(0).max(1000),
});

export const gpsSessionIdSchema = z.object({
  sessionId: z.string().uuid(),
});

export type GpsManagerMembership = {
  role: "owner" | "admin" | "staff";
  status: "active" | "suspended";
};

export class GpsAuthorizationError extends Error {
  constructor() {
    super("Akses GPS tidak diizinkan.");
    this.name = "GpsAuthorizationError";
  }
}

export function assertGpsManagerMembership(
  membership: GpsManagerMembership | null | undefined,
): asserts membership is GpsManagerMembership {
  if (
    !membership ||
    membership.status !== "active" ||
    (membership.role !== "owner" && membership.role !== "admin")
  ) {
    throw new GpsAuthorizationError();
  }
}
