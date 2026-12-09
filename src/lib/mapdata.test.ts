import { describe, it, expect } from 'vitest';
import { geometryBounds, shadeStates, pinPoints, SHADE_OPACITY } from './mapdata';
import { SHADE_LEVELS, type Report } from './stores';

function report(overrides: Partial<Report> = {}): Report {
  return { id: '1', location: 'Goregaon, Mumbai, Maharashtra', votes: 1, image_url: '', created_at: '', severity: 3, ...overrides } as Report;
}

const square = (x: number, y: number) => [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]]];
const shapes = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Maharashtra', lx: 75, ly: 19 }, geometry: { type: 'Polygon', coordinates: square(73, 16) } },
    { type: 'Feature', properties: { name: 'Goa', lx: 74, ly: 15 }, geometry: { type: 'Polygon', coordinates: square(74, 15) } }
  ]
};

describe('geometryBounds', () => {
  it('boxes a polygon', () => {
    expect(geometryBounds({ type: 'Polygon', coordinates: square(73, 16) })).toEqual([[73, 16], [74, 17]]);
  });

  it('boxes every part of a multipolygon', () => {
    expect(geometryBounds({ type: 'MultiPolygon', coordinates: [square(70, 10), square(90, 30)] })).toEqual([[70, 10], [91, 31]]);
  });

  it('is null with no points, no coordinates or no geometry', () => {
    for (const g of [{ type: 'Polygon', coordinates: [] }, { type: 'Polygon' }, null, undefined]) expect(geometryBounds(g)).toBeNull();
  });
});

describe('shadeStates', () => {
  it('adds each state\'s count and fill, keeping its other properties', () => {
    const out = shadeStates(shapes, [report({ id: '1' }), report({ id: '2', location: 'Panaji, Goa' }), report({ id: '3' })]);
    const [mh, goa] = out.features;
    expect(mh.properties).toEqual({ name: 'Maharashtra', lx: 75, ly: 19, count: 2, opacity: SHADE_OPACITY[SHADE_LEVELS] });
    expect(goa.properties.count).toBe(1);
    expect(goa.properties.opacity).toBeGreaterThan(0);
    expect(goa.properties.opacity).toBeLessThan(mh.properties.opacity);
  });

  it('leaves states with no reports unfilled', () => {
    const out = shadeStates(shapes, [report()]);
    expect(out.features[1].properties).toMatchObject({ name: 'Goa', count: 0, opacity: 0 });
  });

  it('works with no reports and with missing outlines', () => {
    expect(shadeStates(shapes, []).features.every((f: any) => f.properties.opacity === 0)).toBe(true);
    expect(shadeStates(null, [report()]).features).toEqual([]);
  });

  it('has one fill strength per shade level, getting stronger', () => {
    expect(SHADE_OPACITY).toHaveLength(SHADE_LEVELS + 1);
    expect(SHADE_OPACITY[0]).toBe(0);
    for (let i = 1; i < SHADE_OPACITY.length; i++) expect(SHADE_OPACITY[i]).toBeGreaterThan(SHADE_OPACITY[i - 1]);
  });
});

describe('pinPoints', () => {
  it('makes a point per placed report, longitude first, with the report id', () => {
    const out = pinPoints([report({ id: '7' })], () => ({ lat: 19, lng: 72.8 }));
    expect(out.features).toEqual([
      { type: 'Feature', properties: { id: '7' }, geometry: { type: 'Point', coordinates: [72.8, 19] } }
    ]);
  });

  it('skips reports with no place', () => {
    const out = pinPoints([report({ id: '1' }), report({ id: '2' })], r => (r.id === '2' ? { lat: 1, lng: 2 } : null));
    expect(out.features.map((f: any) => f.properties.id)).toEqual(['2']);
  });

  it('is empty for no reports', () => {
    expect(pinPoints([], () => ({ lat: 0, lng: 0 })).features).toEqual([]);
  });
});
