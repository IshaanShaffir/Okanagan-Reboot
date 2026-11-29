"use client";

import { useEffect, useState } from "react";

/**
 * True while the component is mounted *and visible*.
 *
 * With cacheComponents, Next keeps pages you've left alive in a hidden React
 * <Activity>. Hiding runs effect cleanups (react-leaflet removes its map), and going
 * back re-runs effects against the same DOM, which Leaflet can't handle ("Map
 * container is being reused by another instance"). Gating a Leaflet map on this hook
 * unmounts it while its page is hidden and builds a fresh one when it's shown again.
 */
export function useIsActive(): boolean {
  const [active, setActive] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tracking visibility is the point
    setActive(true);
    return () => setActive(false);
  }, []);
  return active;
}
