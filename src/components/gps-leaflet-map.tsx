import { useEffect, useRef } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

import { GpsNavigationLinks } from "./gps-navigation-links";
import { getGoogleMapsDirectionsUrl } from "@/lib/gps-map";
import type { GpsMapProps, GpsMapSession } from "./gps-live-map";

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function isLocationStale(receivedAt: string) {
  return Date.now() - new Date(receivedAt).getTime() > 60_000;
}

function MapFocus({
  sessions,
  focusedSessionId,
}: Pick<GpsMapProps, "sessions" | "focusedSessionId">) {
  const map = useMap();
  const initialFitDone = useRef(false);
  const lastFocusedSessionId = useRef<string | null>(null);

  useEffect(() => {
    const focused = sessions.find(
      (session) =>
        session.id === focusedSessionId &&
        getGoogleMapsDirectionsUrl(session.latest_location) !== null,
    );
    const focusChanged = focusedSessionId !== lastFocusedSessionId.current;
    if (focusChanged) {
      lastFocusedSessionId.current = focusedSessionId;
      if (focused?.latest_location) {
        map.setView([focused.latest_location.latitude, focused.latest_location.longitude], 15);
        return;
      }
    }

    if (initialFitDone.current || lastFocusedSessionId.current) return;
    const locations = sessions.flatMap((session) => {
      const location = session.latest_location;
      if (!location || !getGoogleMapsDirectionsUrl(location)) return [];
      return [[location.latitude, location.longitude] as [number, number]];
    });
    const firstLocation = locations.at(0);
    if (locations.length === 1 && firstLocation) {
      map.setView(firstLocation, 13);
      initialFitDone.current = true;
    } else if (locations.length > 1) {
      map.fitBounds(locations, { padding: [32, 32], maxZoom: 13 });
      initialFitDone.current = true;
    }
  }, [focusedSessionId, map, sessions]);

  return null;
}

function GpsLeafletMap({ sessions, focusedSessionId, onMarkerClick }: GpsMapProps) {
  return (
    <MapContainer
      center={[-2.5, 118]}
      zoom={5}
      scrollWheelZoom
      className="h-[32rem] w-full rounded-xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapFocus sessions={sessions} focusedSessionId={focusedSessionId} />
      {sessions.map((session: GpsMapSession) => {
        const location = session.latest_location;
        const mapsUrl = getGoogleMapsDirectionsUrl(location);
        if (!location || !mapsUrl) return null;
        const stale = isLocationStale(location.received_at);

        return (
          <CircleMarker
            key={session.id}
            center={[location.latitude, location.longitude]}
            radius={9}
            pathOptions={{
              color: stale ? "#f59e0b" : "#06b6d4",
              fillColor: stale ? "#f59e0b" : "#06b6d4",
              fillOpacity: 0.8,
            }}
            eventHandlers={{ click: () => onMarkerClick(session.id) }}
          >
            {focusedSessionId === session.id && (
              <Popup>
                <strong>{session.customer_name}</strong>
                <br />
                {session.vehicle_label}
                <br />
                {stale ? "Lokasi lama · " : ""}
                Update {formatDateTime(location.received_at)}
                <GpsNavigationLinks coordinates={location} />
              </Popup>
            )}
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

export default GpsLeafletMap;
