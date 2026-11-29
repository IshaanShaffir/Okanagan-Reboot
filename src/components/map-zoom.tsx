"use client";

// Only imported by the Leaflet map modules, which are loaded client-only.

import { useEffect } from "react";
import { ZoomControl, useMap } from "react-leaflet";

/**
 * +/- buttons, plus scroll-wheel zoom that switches on once you click into the map and
 * off again when the pointer leaves, so scrolling the page never gets hijacked.
 */
export function MapZoom() {
  const map = useMap();
  useEffect(() => {
    const on = () => map.scrollWheelZoom.enable();
    const off = () => map.scrollWheelZoom.disable();
    map.on("click focus", on);
    map.on("mouseout blur", off);
    return () => {
      map.off("click focus", on);
      map.off("mouseout blur", off);
    };
  }, [map]);
  return <ZoomControl position="bottomright" />;
}
