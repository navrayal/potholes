// Turns reports and state outlines into the map's GeoJSON data. No map library in
// here, so it can be tested on its own.
import { countByState, stateShade, type Report } from './stores';

// Fill strength for each shade level, from no reports (0) to the most (SHADE_LEVELS in stores.ts)
export const SHADE_OPACITY = [0, 0.2, 0.36, 0.52, 0.7, 0.88];

type Position = [number, number];
export type Bounds = [Position, Position];

// [[west, south], [east, north]] around a Polygon or MultiPolygon; null when it has no points
export function geometryBounds(geometry: any): Bounds | null {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c: any) => {
    if (typeof c?.[0] === 'number') {
      w = Math.min(w, c[0]); e = Math.max(e, c[0]);
      s = Math.min(s, c[1]); n = Math.max(n, c[1]);
    } else if (Array.isArray(c)) c.forEach(visit);
  };
  visit(geometry?.coordinates);
  return w === Infinity ? null : [[w, s], [e, n]];
}

// The state outlines with each state's report count and fill strength added to its properties
export function shadeStates(shapes: any, list: Report[]) {
  const counts = countByState(list);
  const max = Math.max(0, ...counts.values());
  return {
    type: 'FeatureCollection',
    features: (shapes?.features ?? []).map((f: any) => {
      const count = counts.get(f.properties?.name) ?? 0;
      return { ...f, properties: { ...f.properties, count, opacity: SHADE_OPACITY[stateShade(count, max)] } };
    })
  };
}

// One point per report that has a place on the map; `id` links a point back to its report
export function pinPoints(list: Report[], placeOf: (r: Report) => { lat: number; lng: number } | null) {
  const features = [];
  for (const r of list) {
    const place = placeOf(r);
    if (!place) continue;
    features.push({
      type: 'Feature',
      properties: { id: String(r.id) },
      geometry: { type: 'Point', coordinates: [place.lng, place.lat] }
    });
  }
  return { type: 'FeatureCollection', features };
}
