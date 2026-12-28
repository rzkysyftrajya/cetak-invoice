import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

import { simplifyGpsRoute, type GpsHistoryPoint } from "@/lib/gps-history";

type GpsHistoryMapProps = {
  points: GpsHistoryPoint[];
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(value));
}

function PointPopup({ point }: { point: GpsHistoryPoint }) {
  return (
    <Popup>
      <strong>
        {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
      </strong>
      <br />
      {formatDateTime(point.received_at)}
    </Popup>
  );
}

function RouteBounds({ points }: GpsHistoryMapProps) {
  const map = useMap();

  useEffect(() => {
    const first = points[0];
    if (!first) return;
    if (points.length === 1) {
      map.setView([first.latitude, first.longitude], 15);
      return;
    }
    map.fitBounds(
      points.map((point) => [point.latitude, point.longitude] as [number, number]),
      { padding: [32, 32], maxZoom: 15 },
    );
  }, [map, points]);

  return null;
}

function GpsHistoryLeafletMap({ points }: GpsHistoryMapProps) {
  const routePoints = useMemo(() => simplifyGpsRoute(points), [points]);
  const firstPoint = routePoints[0];
  const lastPoint = routePoints.at(-1);

  return (
    <MapContainer
      center={firstPoint ? [firstPoint.latitude, firstPoint.longitude] : [-2.5, 118]}
      zoom={firstPoint ? 13 : 5}
      scrollWheelZoom
      className="h-[28rem] w-full rounded-xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RouteBounds points={routePoints} />
      {routePoints.length > 1 && (
        <Polyline
          positions={routePoints.map((point) => [point.latitude, point.longitude])}
          pathOptions={{ color: "#22d3ee", weight: 5, opacity: 0.85 }}
        />
      )}
      {routePoints.map((point, index) => {
        const isStart = index === 0;
        const isEnd = index === routePoints.length - 1;
        return (
          <CircleMarker
            key={point.id}
            center={[point.latitude, point.longitude]}
            radius={isStart || isEnd ? 9 : 5}
            pathOptions={{
              color: isStart ? "#34d399" : isEnd ? "#fb7185" : "#e2e8f0",
              fillColor: isStart ? "#34d399" : isEnd ? "#fb7185" : "#0f172a",
              fillOpacity: 0.95,
              weight: 2,
            }}
          >
            <PointPopup point={point} />
          </CircleMarker>
        );
      })}
      {firstPoint && lastPoint && (
        <>
          <CircleMarker
            center={[firstPoint.latitude, firstPoint.longitude]}
            radius={12}
            pathOptions={{ color: "#34d399", fillColor: "#34d399", fillOpacity: 0.35 }}
            interactive={false}
          />
          {firstPoint.id !== lastPoint.id && (
            <CircleMarker
              center={[lastPoint.latitude, lastPoint.longitude]}
              radius={12}
              pathOptions={{ color: "#fb7185", fillColor: "#fb7185", fillOpacity: 0.35 }}
              interactive={false}
            />
          )}
        </>
      )}
    </MapContainer>
  );
}

export default GpsHistoryLeafletMap;
