"use client";

// Leaflet touches `window` on import, so this module is only ever loaded through
// next/dynamic with { ssr: false } (see local-search.tsx).

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { LatLng } from "@/lib/geo/distance";
import { MapZoom } from "@/components/map-zoom";
import { MAP_ACCENT, SATELLITE_LAYERS, teardropPinHtml } from "@/lib/search/map-tiles";

export interface LocalMapPin {
  id: string;
  point: LatLng;
  label: string;
}

export interface LocalMapProps {
  origin: LatLng & { name: string };
  radiusKm: number;
  pins: LocalMapPin[];
  highlightedId: string | null;
  onPinHover: (id: string | null) => void;
  onPinClick: (id: string) => void;
}

const originIcon = L.divIcon({
  className: "",
  html: `<span class="relative block size-3.5 -translate-x-1/2 -translate-y-1/2">
    <span class="absolute inset-0 animate-ping rounded-full bg-primary/70"></span>
    <span class="absolute inset-0 rounded-full border-2 border-background bg-primary"></span>
  </span>`,
  iconSize: [0, 0],
});

const pinIcons = {
  normal: L.divIcon({ className: "", html: teardropPinHtml(false), iconSize: [0, 0] }),
  highlighted: L.divIcon({ className: "", html: teardropPinHtml(true), iconSize: [0, 0] }),
};

/** Frames the radius around the chosen city: instantly at first, then gliding on changes. */
function FlyToRadius({ origin, radiusKm }: { origin: LatLng; radiusKm: number }) {
  const map = useMap();
  const placed = useRef(false);
  useEffect(() => {
    // The closest whole zoom whose view fits inside the ring's box, so the ring fills
    // the panel and runs off its edges. (Fractional zooms leave seams between tiles.)
    const bounds = L.latLng(origin.lat, origin.lng).toBounds(radiusKm * 2 * 1000);
    const center = L.latLng(origin.lat, origin.lng);
    const zoom = () => map.getBoundsZoom(bounds, true);
    if (placed.current) {
      map.flyTo(center, zoom(), { duration: 0.9 });
    } else {
      map.setView(center, zoom(), { animate: false });
      placed.current = true;
    }
    // The map can mount while its column is still laying out; refit once it has a size.
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      map.setView(center, zoom(), { animate: false });
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, origin.lat, origin.lng, radiusKm]);
  return null;
}

export default function LocalMap({ origin, radiusKm, pins, highlightedId, onPinHover, onPinClick }: LocalMapProps) {
  return (
    <MapContainer
      center={[origin.lat, origin.lng]}
      zoom={10}
      scrollWheelZoom={false}
      zoomControl={false}
      attributionControl
      className="map-satellite size-full"
      aria-label={`Map of parts within ${radiusKm} km of ${origin.name}`}
    >
      {SATELLITE_LAYERS.map((layer) => (
        <TileLayer key={layer.url} url={layer.url} attribution={layer.attribution} opacity={layer.opacity} />
      ))}
      <FlyToRadius origin={origin} radiusKm={radiusKm} />
      <MapZoom />

      <Circle
        center={[origin.lat, origin.lng]}
        radius={radiusKm * 1000}
        pathOptions={{ color: MAP_ACCENT, weight: 1.5, opacity: 0.9, fillColor: MAP_ACCENT, fillOpacity: 0.07 }}
      />
      <Marker position={[origin.lat, origin.lng]} icon={originIcon} interactive={false} />

      {pins.map((pin) => (
        <Marker
          key={pin.id}
          position={[pin.point.lat, pin.point.lng]}
          icon={pin.id === highlightedId ? pinIcons.highlighted : pinIcons.normal}
          zIndexOffset={pin.id === highlightedId ? 1000 : 0}
          title={pin.label}
          eventHandlers={{
            mouseover: () => onPinHover(pin.id),
            mouseout: () => onPinHover(null),
            click: () => onPinClick(pin.id),
          }}
        >
          <Tooltip direction="top" offset={[0, -34]}>
            {pin.label}
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
