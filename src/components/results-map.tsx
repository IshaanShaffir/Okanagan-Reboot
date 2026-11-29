"use client";

// Leaflet touches `window` on import, so this module must only ever be loaded via
// next/dynamic with { ssr: false } (see search-results-view.tsx).

import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import L from "leaflet";
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import type { LatLng } from "@/lib/geo/distance";
import { MapZoom } from "@/components/map-zoom";
import { mapBounds, OKANAGAN_CENTER, type MapPin } from "@/lib/search/map";
import { MAP_ACCENT, SATELLITE_LAYERS } from "@/lib/search/map-tiles";

export interface ResultsMapProps {
  pins: MapPin[];
  origin: (LatLng & { name: string }) | null;
  radiusKm: number | null;
  /** The pin to emphasise, e.g. the result card under the pointer. */
  highlightedId: string | null;
  onPinHover?: (id: string | null) => void;
}

const PIN_BASE =
  "inline-flex -translate-x-1/2 -translate-y-full items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold shadow-md transition-transform";

// Price-pill pins. Built as divIcons (plain HTML) so there are no marker image assets
// to resolve through the bundler.
function pinIcon(pin: MapPin, highlighted: boolean) {
  const tone = highlighted
    ? "z-10 scale-125 border-primary bg-primary text-primary-foreground shadow-[0_0_14px_var(--primary)]"
    : pin.likelyCompatible
      ? "border-primary/60 bg-background text-primary"
      : "border-ai/50 bg-background text-ai";
  return L.divIcon({
    className: "",
    html: `<span class="${PIN_BASE} ${tone}">${pin.priceLabel}</span>`,
    iconSize: [0, 0],
  });
}

// @types/leaflet doesn't include leaflet.markercluster; this is the one method used.
function clusterIcon(cluster: { getChildCount(): number }) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 34 : count < 50 ? 40 : 46;
  return L.divIcon({
    className: "",
    html: `<span class="flex items-center justify-center rounded-full border-2 border-background bg-primary text-xs font-bold text-primary-foreground shadow-md" style="width:${size}px;height:${size}px">${count}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/**
 * Fits the view to the pins (and radius circle) whenever the result set changes, and
 * again whenever the container is resized. On phones the map starts hidden behind
 * the List/Map toggle, and Leaflet initialised at 0×0 draws broken tiles until it's
 * told its real size.
 */
function FitBounds({ bounds }: { bounds: ReturnType<typeof mapBounds> }) {
  const map = useMap();
  const key = JSON.stringify(bounds);
  useEffect(() => {
    const fit = () => {
      if (!bounds) return;
      const [[s, w], [n, e]] = bounds;
      if (s === n && w === e) map.setView([s, w], 11);
      else map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    };
    fit();
    const container = map.getContainer();
    let wasEmpty = container.clientWidth === 0;
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      const empty = container.clientWidth === 0;
      if (wasEmpty && !empty) fit();
      wasEmpty = empty;
    });
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when the bounds change
  }, [map, key]);
  return null;
}

function PinPopup({ pin }: { pin: MapPin }) {
  return (
    <Popup offset={[0, -24]}>
      <div className="space-y-1">
        <Link href={`/listings/${pin.id}`} className="block font-heading text-sm font-semibold leading-snug !text-foreground hover:!text-primary">
          {pin.title}
        </Link>
        <p className="!my-0 text-sm font-bold text-primary">{pin.price}</p>
        <p className="!my-0 text-xs text-muted-foreground">
          {[pin.cityName, pin.distanceKm != null ? `${pin.distanceKm.toFixed(1)} km away` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <Link href={`/listings/${pin.id}`} className="inline-block pt-0.5 text-xs font-medium !text-primary underline underline-offset-2">
          View listing
        </Link>
      </div>
    </Popup>
  );
}

export default function ResultsMap({ pins, origin, radiusKm, highlightedId, onPinHover }: ResultsMapProps) {
  const bounds = useMemo(
    () => mapBounds(pins.map((pin) => pin.point), origin, radiusKm),
    [pins, origin, radiusKm]
  );
  // The highlighted pin is drawn outside the cluster group so it's visible (and on
  // top) even when its neighbours are clustered.
  const highlighted = pins.find((pin) => pin.id === highlightedId) ?? null;
  const clustered = highlighted ? pins.filter((pin) => pin.id !== highlighted.id) : pins;
  const center = origin ?? OKANAGAN_CENTER;

  const markerEvents = (id: string) => ({
    mouseover: () => onPinHover?.(id),
    mouseout: () => onPinHover?.(null),
  });

  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={10}
      scrollWheelZoom={false}
      zoomControl={false}
      className="map-satellite size-full"
      aria-label="Map of search results"
    >
      {SATELLITE_LAYERS.map((layer) => (
        <TileLayer key={layer.url} url={layer.url} attribution={layer.attribution} opacity={layer.opacity} />
      ))}
      <FitBounds bounds={bounds} />
      <MapZoom />

      {origin && (
        <>
          {radiusKm && (
            <Circle
              center={[origin.lat, origin.lng]}
              radius={radiusKm * 1000}
              pathOptions={{ color: MAP_ACCENT, weight: 1.5, fillColor: MAP_ACCENT, fillOpacity: 0.07 }}
            />
          )}
          <CircleMarker
            center={[origin.lat, origin.lng]}
            radius={7}
            pathOptions={{ color: "#04140b", weight: 2, fillColor: MAP_ACCENT, fillOpacity: 1 }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              {radiusKm ? `${origin.name} · within ${radiusKm} km` : origin.name}
            </Tooltip>
          </CircleMarker>
        </>
      )}

      <MarkerClusterGroup chunkedLoading iconCreateFunction={clusterIcon} showCoverageOnHover={false} maxClusterRadius={45}>
        {clustered.map((pin) => (
          <Marker
            key={pin.id}
            position={[pin.point.lat, pin.point.lng]}
            icon={pinIcon(pin, false)}
            eventHandlers={markerEvents(pin.id)}
            title={`${pin.title}, ${pin.price}`}
          >
            <PinPopup pin={pin} />
          </Marker>
        ))}
      </MarkerClusterGroup>

      {highlighted && (
        <Marker
          key={`highlight-${highlighted.id}`}
          position={[highlighted.point.lat, highlighted.point.lng]}
          icon={pinIcon(highlighted, true)}
          zIndexOffset={1000}
          eventHandlers={markerEvents(highlighted.id)}
          title={`${highlighted.title}, ${highlighted.price}`}
        >
          <PinPopup pin={highlighted} />
        </Marker>
      )}
    </MapContainer>
  );
}
