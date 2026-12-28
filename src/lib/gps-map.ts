export type GpsCoordinates = {
  latitude: number;
  longitude: number;
};

export function getGoogleMapsDirectionsUrl(
  coordinates: GpsCoordinates | null | undefined,
): string | null {
  if (
    !coordinates ||
    !Number.isFinite(coordinates.latitude) ||
    !Number.isFinite(coordinates.longitude) ||
    coordinates.latitude < -90 ||
    coordinates.latitude > 90 ||
    coordinates.longitude < -180 ||
    coordinates.longitude > 180
  ) {
    return null;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${coordinates.latitude},${coordinates.longitude}`;
}
