// The satellite look shared by the landing page map and the /search results map.
// Esri World Imagery plus its place-name reference layer. The tile pane is
// darkened in CSS (.map-satellite in globals.css) so pins stay readable.

export const SATELLITE_LAYERS = [
  {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
    opacity: 1,
  },
  {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    attribution: "",
    opacity: 1,
  },
] as const;

/** Caramel: the chocolate accent lightened so pins stand out on satellite tiles. */
export const MAP_ACCENT = "#d39a62";

/** A teardrop pin, drawn as inline SVG so there are no marker images to bundle. */
export function teardropPinHtml(highlighted: boolean): string {
  const size = highlighted ? 34 : 26;
  const glow = highlighted ? `filter: drop-shadow(0 0 8px ${MAP_ACCENT});` : "filter: drop-shadow(0 2px 3px rgb(0 0 0 / 60%));";
  return `<svg width="${size}" height="${size * 1.3}" viewBox="0 0 24 31" style="${glow} transform: translate(-50%, -100%); transition: all 150ms;" aria-hidden="true">
    <path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.4 12 31 12 31s12-10.6 12-19.1C24 5.3 18.6 0 12 0z" fill="${MAP_ACCENT}" stroke="#2a170c" stroke-width="1.2"/>
    <circle cx="12" cy="11.5" r="4.2" fill="#2a170c"/>
  </svg>`;
}
