import { getGoogleMapsDirectionsUrl, type GpsCoordinates } from "@/lib/gps-map";

type GpsNavigationLinksProps = {
  coordinates: GpsCoordinates | null | undefined;
};

export function GpsNavigationLinks({ coordinates }: GpsNavigationLinksProps) {
  const mapsUrl = getGoogleMapsDirectionsUrl(coordinates);
  if (!mapsUrl) return null;

  return (
    <div className="mt-2 flex flex-col items-start gap-1">
      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex rounded-md bg-cyan-700 px-2 py-1 text-xs font-semibold text-white"
      >
        Lihat di Google Maps
      </a>
      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex rounded-md bg-cyan-700 px-2 py-1 text-xs font-semibold text-white"
      >
        Navigasi ke lokasi
      </a>
    </div>
  );
}
