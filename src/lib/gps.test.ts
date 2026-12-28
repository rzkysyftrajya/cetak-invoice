import { describe, expect, it } from "vitest";

import {
  assertGpsManagerMembership,
  gpsCreateSessionSchema,
  gpsLocationInputSchema,
  gpsTokenInputSchema,
  GpsAuthorizationError,
  isGpsPublicSessionUsable,
} from "./gps";
import { createGpsToken, hashGpsToken } from "./gps-token.server";

describe("GPS membership authorization", () => {
  it.each(["owner", "admin"] as const)("allows active %s membership", (role) => {
    expect(() => assertGpsManagerMembership({ role, status: "active" })).not.toThrow();
  });

  it.each([
    null,
    { role: "admin", status: "suspended" },
    { role: "owner", status: "suspended" },
    { role: "staff", status: "active" },
  ] as const)("rejects non-manager membership %#", (membership) => {
    expect(() => assertGpsManagerMembership(membership)).toThrow(GpsAuthorizationError);
  });
});

describe("Customer-visible GPS session lifecycle", () => {
  const pending = {
    id: "session-id",
    customer_name: "Customer",
    vehicle_label: "Vehicle",
    start_at: null,
    end_at: null,
    status: "pending",
    consent_at: null,
  };
  const active = {
    ...pending,
    start_at: "2026-12-29T00:00:00.000Z",
    status: "active",
    consent_at: "2026-12-29T00:00:00.000Z",
  };

  it("allows a valid pending token session before consent", () => {
    expect(isGpsPublicSessionUsable(pending)).toBe(true);
  });

  it("allows a valid active session after consent", () => {
    expect(isGpsPublicSessionUsable(active)).toBe(true);
  });

  it.each(["stopped", "revoked", "expired"])("hides %s sessions", (status) => {
    expect(isGpsPublicSessionUsable({ ...active, status })).toBe(false);
  });

  it("hides missing and inconsistent session lifecycle data", () => {
    expect(isGpsPublicSessionUsable(null)).toBe(false);
    expect(isGpsPublicSessionUsable({ ...active, end_at: "2026-12-29T01:00:00.000Z" })).toBe(false);
    expect(isGpsPublicSessionUsable({ ...pending, start_at: "2026-12-29T00:00:00.000Z" })).toBe(
      false,
    );
  });
});

describe("GPS token handling", () => {
  it("generates an opaque 256-bit URL-safe token and stores only its SHA-256 hash", () => {
    const token = createGpsToken();
    const hash = hashGpsToken(token);

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(token);
    expect(hashGpsToken(token)).toBe(hash);
    expect(hashGpsToken(createGpsToken())).not.toBe(hash);
    expect(gpsTokenInputSchema.safeParse({ token }).success).toBe(true);
    expect(gpsTokenInputSchema.safeParse({ token: "short" }).success).toBe(false);
  });
});

describe("GPS request validation", () => {
  it("rejects coordinates and accuracy outside the accepted ranges", () => {
    const valid = { token: createGpsToken(), latitude: 3.59, longitude: 98.67, accuracy: 12 };
    expect(gpsLocationInputSchema.safeParse(valid).success).toBe(true);
    expect(gpsLocationInputSchema.safeParse({ ...valid, latitude: 91 }).success).toBe(false);
    expect(gpsLocationInputSchema.safeParse({ ...valid, longitude: -181 }).success).toBe(false);
    expect(gpsLocationInputSchema.safeParse({ ...valid, accuracy: 1001 }).success).toBe(false);
    expect(gpsLocationInputSchema.safeParse({ ...valid, latitude: Number.NaN }).success).toBe(
      false,
    );
  });

  it("validates standalone session fields without manual time inputs", () => {
    const valid = {
      customerName: "Customer",
      vehicleLabel: "Innova",
    };

    expect(gpsCreateSessionSchema.safeParse(valid).success).toBe(true);
    expect(gpsCreateSessionSchema.safeParse({ ...valid, customerName: " " }).success).toBe(false);
  });
});
