import { z } from "zod";

export const GPS_HISTORY_PAGE_SIZE = 500;
export const GPS_HISTORY_MAX_OFFSET = 1_000_000;
export const GPS_HISTORY_ROUTE_POINT_LIMIT = 500;

export const gpsHistoryPageSchema = z.object({
  sessionId: z.string().uuid(),
  offset: z.number().int().min(0).max(GPS_HISTORY_MAX_OFFSET).default(0),
  limit: z.number().int().min(1).max(GPS_HISTORY_PAGE_SIZE).default(GPS_HISTORY_PAGE_SIZE),
});

export type GpsHistoryPageInput = z.infer<typeof gpsHistoryPageSchema>;

export type GpsHistoryPoint = {
  id: string;
  latitude: number;
  longitude: number;
  received_at: string;
};

export type GpsHistoryReader = {
  sessionBelongsToOrganization: (sessionId: string, organizationId: string) => Promise<boolean>;
  readPoints: (
    sessionId: string,
    offset: number,
    limit: number,
  ) => Promise<{ points: GpsHistoryPoint[]; totalCount: number }>;
};

export async function readGpsHistoryPage(
  reader: GpsHistoryReader,
  organizationId: string,
  input: GpsHistoryPageInput,
) {
  const authorized = await reader.sessionBelongsToOrganization(input.sessionId, organizationId);
  if (!authorized) throw new Error("Sesi GPS tidak ditemukan.");

  const { points, totalCount } = await reader.readPoints(
    input.sessionId,
    input.offset,
    input.limit,
  );

  return {
    sessionId: input.sessionId,
    points: [...points].sort(
      (first, second) =>
        Date.parse(first.received_at) - Date.parse(second.received_at) ||
        first.id.localeCompare(second.id),
    ),
    totalCount,
    offset: input.offset,
    limit: input.limit,
  };
}

export function simplifyGpsRoute(
  points: GpsHistoryPoint[],
  maxPoints = GPS_HISTORY_ROUTE_POINT_LIMIT,
): GpsHistoryPoint[] {
  const target = Math.max(3, Math.floor(maxPoints));
  if (points.length <= target) return points;

  const firstPoint = points[0];
  const lastPoint = points.at(-1);
  if (!firstPoint || !lastPoint) return [];

  const threshold = Math.min(target, points.length);
  const bucketSize = (points.length - 2) / (threshold - 2);
  const sampled: GpsHistoryPoint[] = [firstPoint];
  let previousIndex = 0;

  for (let bucket = 0; bucket < threshold - 2; bucket += 1) {
    const averageStart = Math.floor((bucket + 1) * bucketSize) + 1;
    const averageEnd = Math.min(Math.floor((bucket + 2) * bucketSize) + 1, points.length);
    const averageCount = Math.max(averageEnd - averageStart, 1);
    let averageLatitude = 0;
    let averageLongitude = 0;

    for (let index = averageStart; index < averageEnd; index += 1) {
      const averagePoint = points[index];
      if (!averagePoint) continue;
      averageLatitude += averagePoint.latitude;
      averageLongitude += averagePoint.longitude;
    }

    averageLatitude /= averageCount;
    averageLongitude /= averageCount;

    const rangeStart = Math.floor(bucket * bucketSize) + 1;
    const rangeEnd = Math.min(Math.floor((bucket + 1) * bucketSize) + 1, points.length - 1);
    const previous = points[previousIndex];
    if (!previous) throw new Error("Indeks titik GPS rute tidak valid.");
    let selectedIndex = rangeStart;
    let largestArea = -1;

    for (let index = rangeStart; index < rangeEnd; index += 1) {
      const candidate = points[index];
      if (!candidate) continue;
      const area = Math.abs(
        (previous.latitude - averageLatitude) * (candidate.longitude - previous.longitude) -
          (previous.latitude - candidate.latitude) * (averageLongitude - previous.longitude),
      );

      if (area > largestArea) {
        largestArea = area;
        selectedIndex = index;
      }
    }

    const selectedPoint = points[selectedIndex];
    if (!selectedPoint) throw new Error("Titik GPS rute tidak ditemukan.");
    sampled.push(selectedPoint);
    previousIndex = selectedIndex;
  }

  sampled.push(lastPoint);
  return sampled;
}

export function getGpsSessionDate(session: {
  start_at: string | null;
  created_at: string;
}): string {
  const value = new Date(session.start_at ?? session.created_at);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
