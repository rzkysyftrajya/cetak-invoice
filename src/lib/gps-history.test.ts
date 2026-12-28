import { describe, expect, it, vi } from "vitest";

import {
  GPS_HISTORY_MAX_OFFSET,
  GPS_HISTORY_PAGE_SIZE,
  gpsHistoryPageSchema,
  readGpsHistoryPage,
  simplifyGpsRoute,
  type GpsHistoryPoint,
  type GpsHistoryReader,
} from "./gps-history";

const sessionId = "60b240fc-a374-4ee4-b279-5836ae94e740";
const organizationId = "vrn-organization";

function createReader(overrides: Partial<GpsHistoryReader> = {}) {
  return {
    sessionBelongsToOrganization: vi.fn(async () => true),
    readPoints: vi.fn(async () => ({ points: [], totalCount: 0 })),
    ...overrides,
  } satisfies GpsHistoryReader;
}

function point(id: string, receivedAt: string): GpsHistoryPoint {
  return {
    id,
    latitude: 3.59,
    longitude: 98.67,
    received_at: receivedAt,
  };
}

describe("GPS history pagination and authorization", () => {
  it("validates session IDs and bounds page size and offset", () => {
    expect(gpsHistoryPageSchema.parse({ sessionId })).toEqual({
      sessionId,
      offset: 0,
      limit: GPS_HISTORY_PAGE_SIZE,
    });
    expect(gpsHistoryPageSchema.safeParse({ sessionId: "not-a-uuid" }).success).toBe(false);
    expect(
      gpsHistoryPageSchema.safeParse({ sessionId, limit: GPS_HISTORY_PAGE_SIZE + 1 }).success,
    ).toBe(false);
    expect(
      gpsHistoryPageSchema.safeParse({ sessionId, offset: GPS_HISTORY_MAX_OFFSET + 1 }).success,
    ).toBe(false);
  });

  it("checks organization ownership before reading only the requested session points", async () => {
    const reader = createReader();
    const result = await readGpsHistoryPage(reader, organizationId, {
      sessionId,
      offset: 0,
      limit: 10,
    });

    expect(reader.sessionBelongsToOrganization).toHaveBeenCalledWith(sessionId, organizationId);
    expect(reader.readPoints).toHaveBeenCalledWith(sessionId, 0, 10);
    expect(result.sessionId).toBe(sessionId);
  });

  it("does not read points when the session is outside the authorized organization", async () => {
    const reader = createReader({
      sessionBelongsToOrganization: vi.fn(async () => false),
    });

    await expect(
      readGpsHistoryPage(reader, organizationId, { sessionId, offset: 0, limit: 10 }),
    ).rejects.toThrow("Sesi GPS tidak ditemukan.");
    expect(reader.readPoints).not.toHaveBeenCalled();
  });

  it("returns points in timestamp order and supports successive bounded pages", async () => {
    const first = point("point-1", "2026-12-29T00:00:00.000Z");
    const second = point("point-2", "2026-12-29T00:00:08.000Z");
    const third = point("point-3", "2026-12-29T00:00:16.000Z");
    const reader = createReader({
      readPoints: vi.fn(async (_id, offset, limit) => ({
        points: offset === 0 ? [second, first] : offset === 2 ? [third] : [],
        totalCount: 3,
      })),
    });

    const firstPage = await readGpsHistoryPage(reader, organizationId, {
      sessionId,
      offset: 0,
      limit: 2,
    });
    const secondPage = await readGpsHistoryPage(reader, organizationId, {
      sessionId,
      offset: 2,
      limit: 2,
    });

    expect(firstPage.points).toEqual([first, second]);
    expect(secondPage.points).toEqual([third]);
    expect(reader.readPoints).toHaveBeenNthCalledWith(1, sessionId, 0, 2);
    expect(reader.readPoints).toHaveBeenNthCalledWith(2, sessionId, 2, 2);
    expect(firstPage.totalCount).toBe(3);
  });

  it("represents an empty history without inventing points", async () => {
    const result = await readGpsHistoryPage(createReader(), organizationId, {
      sessionId,
      offset: 0,
      limit: 10,
    });

    expect(result.points).toEqual([]);
    expect(result.totalCount).toBe(0);
  });
});

describe("GPS route display simplification", () => {
  it("limits only displayed route points and preserves the actual endpoints", () => {
    const points = Array.from({ length: 1_000 }, (_, index) =>
      point(`point-${index}`, new Date(index * 1_000).toISOString()),
    );

    const simplified = simplifyGpsRoute(points, 100);

    expect(simplified).toHaveLength(100);
    expect(simplified[0]).toBe(points[0]);
    expect(simplified.at(-1)).toBe(points.at(-1));
    expect(points).toHaveLength(1_000);
  });

  it("leaves short routes unchanged", () => {
    const points = [point("point-1", "2026-12-29T00:00:00.000Z")];
    expect(simplifyGpsRoute(points)).toBe(points);
  });
});
