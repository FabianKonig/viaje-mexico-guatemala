/**
 * Routenkarte: wird vollständig aus der Ortsliste erzeugt (keine Handarbeit, keine Kartendienste).
 *  - jeder Ort ist ein kleiner, unbeschrifteter Punkt; die Farbe folgt der Reihenfolge der Ortsliste
 *    (feste Farbreihe, wiederholt sich); die Legende ordnet Farbe, Reihenfolge und Name zu
 *  - der letzte Ort ist der aktuelle („Aquí estoy“)
 *  - nur für Guatemala gibt es zusätzlich eine vergrößerte Ausschnittskarte
 */
import type { Place } from './content';
import {
  COUNTRY_NAMES,
  GUATEMALA,
  INSET_LABELS,
  MEXICO,
  OTHER_LAND,
  OVERVIEW_LABELS,
  type LonLat,
} from './geo';

export interface BBox {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export interface Projection {
  width: number;
  height: number;
  project(ll: LonLat): [number, number];
}

export interface NumberedPlace {
  number: number;
  place: Place;
  current: boolean;
  /** Farbe des Punkts in Karte und Legende (feste Farbreihe, wiederholt sich). */
  color: string;
}

export interface Marker {
  number: number;
  name: string;
  x: number;
  y: number;
  current: boolean;
  color: string;
}

export interface MapLabel {
  text: string;
  x: number;
  y: number;
  sea: boolean;
}

export interface MapView {
  width: number;
  height: number;
  markerR: number;
  fontSize: number;
  land: { mexico: string; guatemala: string; other: string[] };
  route: string | null;
  markers: Marker[];
  labels: MapLabel[];
  /** Schild „Aquí estoy“ (Rechteck oben links, Breite, Höhe), ohne Überdeckung platziert. */
  here: { x: number; y: number; width: number; height: number } | null;
}

export interface InsetView extends MapView {
  title: string;
  numbers: number[];
}

export interface RouteMap {
  places: NumberedPlace[];
  current: NumberedPlace | undefined;
  desktop: MapView;
  mobile: MapView;
  /** Ausschnitt Guatemala (ab zwei Orten dort), sonst null. */
  inset: InsetView | null;
}

/**
 * Farbreihe der Punkte: Ort 1 bekommt die erste Farbe, Ort 9 wieder die erste usw. Die Farben
 * unterscheiden sich im Farbton stark, jeder Punkt hat einen dunklen Rand und ist so auf Sand,
 * Gelb (Guatemala) und Meer sichtbar.
 */
export const PLACE_COLORS = [
  '#d7263d', // rot
  '#2563eb', // blau
  '#2e9e4f', // grün
  '#8e44ad', // violett
  '#f58220', // orange
  '#1fb5c9', // türkis
  '#e84393', // pink
  '#ffffff', // weiß
] as const;

export const placeColor = (number: number): string => PLACE_COLORS[(number - 1) % PLACE_COLORS.length];

/** Ab so vielen Orten in Guatemala gibt es die Ausschnittskarte. */
export const MIN_INSET_PLACES = 2;

/** Gesamtkarte am Computer: ganz México und Guatemala. */
export const DESKTOP_BBOX: BBox = { minLon: -117.8, maxLon: -86.2, minLat: 13.2, maxLat: 33.2 };
/** Gesamtkarte am Handy: nur der Süden (Reiseregion); wird erweitert, falls Orte außerhalb liegen. */
export const MOBILE_BBOX: BBox = { minLon: -105.6, maxLon: -86.4, minLat: 13.4, maxLat: 23.6 };

export const VARIANTS = {
  desktop: { width: 800, markerR: 7, fontSize: 15 },
  mobile: { width: 400, markerR: 8.5, fontSize: 21 },
  inset: { width: 400, markerR: 10, fontSize: 17 },
} as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

export function makeProjection(bbox: BBox, width: number): Projection {
  const lat0 = ((bbox.minLat + bbox.maxLat) / 2) * (Math.PI / 180);
  const kx = Math.cos(lat0);
  const k = width / ((bbox.maxLon - bbox.minLon) * kx);
  const height = Math.round((bbox.maxLat - bbox.minLat) * k);
  return {
    width,
    height,
    project: ([lon, lat]) => [r1((lon - bbox.minLon) * kx * k), r1((bbox.maxLat - lat) * k)],
  };
}

export function numberPlaces(places: Place[]): NumberedPlace[] {
  return places.map((place, i) => ({
    number: i + 1,
    place,
    current: i === places.length - 1,
    color: placeColor(i + 1),
  }));
}

function pathOf(outline: LonLat[], p: Projection): string {
  return 'M' + outline.map((ll) => p.project(ll).join(' ')).join('L') + 'Z';
}

function bboxOf(lls: LonLat[]): BBox {
  return {
    minLon: Math.min(...lls.map((l) => l[0])),
    maxLon: Math.max(...lls.map((l) => l[0])),
    minLat: Math.min(...lls.map((l) => l[1])),
    maxLat: Math.max(...lls.map((l) => l[1])),
  };
}

/** Rahmen um eine Gruppe von Orten mit Rand und Mindestgröße (für den Ausschnitt). */
export function insetBBox(lls: LonLat[]): BBox {
  const b = bboxOf(lls);
  const cx = (b.minLon + b.maxLon) / 2;
  const cy = (b.minLat + b.maxLat) / 2;
  const spanLon = Math.max(3.2, (b.maxLon - b.minLon) * 1.35 + 1.2);
  const spanLat = Math.max(2.4, (b.maxLat - b.minLat) * 1.35 + 1.0, spanLon * 0.55);
  const spanLon2 = Math.max(spanLon, spanLat * 1.1);
  return {
    minLon: cx - spanLon2 / 2,
    maxLon: cx + spanLon2 / 2,
    minLat: cy - spanLat / 2,
    maxLat: cy + spanLat / 2,
  };
}

/** Erweitert die Handy-Karte, falls ein Ort außerhalb des Südens liegt. */
export function mobileBBox(places: Place[]): BBox {
  const b = { ...MOBILE_BBOX };
  for (const p of places) {
    b.minLon = Math.min(b.minLon, p.lon - 1.2);
    b.maxLon = Math.max(b.maxLon, p.lon + 1.2);
    b.minLat = Math.min(b.minLat, p.lat - 1);
    b.maxLat = Math.max(b.maxLat, p.lat + 1);
  }
  return b;
}

/** Schiebt überlappende Marker auseinander (nur in Ausschnitten). */
export function spreadMarkers<T extends { x: number; y: number }>(
  items: T[],
  minDist: number,
  width: number,
  height: number,
): T[] {
  const pts = items.map((m) => ({ ...m }));
  for (let iter = 0; iter < 60; iter++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        let dx = pts[j].x - pts[i].x;
        let dy = pts[j].y - pts[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= minDist) continue;
        if (d < 0.01) {
          dx = 0;
          dy = 1;
          d = 1;
        }
        const push = (minDist - d) / 2 + 0.5;
        pts[i].x -= (dx / d) * push;
        pts[i].y -= (dy / d) * push;
        pts[j].x += (dx / d) * push;
        pts[j].y += (dy / d) * push;
        moved = true;
      }
    const pad = minDist / 2;
    for (const p of pts) {
      p.x = r1(Math.min(width - pad, Math.max(pad, p.x)));
      p.y = r1(Math.min(height - pad, Math.max(pad, p.y)));
    }
    if (!moved) break;
  }
  return pts;
}

function land(p: Projection): MapView['land'] {
  return {
    mexico: pathOf(MEXICO, p),
    guatemala: pathOf(GUATEMALA, p),
    other: OTHER_LAND.map((o) => pathOf(o.outline, p)),
  };
}

function inside(p: Projection, xy: [number, number], marginX: number, marginY: number) {
  return (
    xy[0] >= marginX &&
    xy[0] <= p.width - marginX &&
    xy[1] >= marginY &&
    xy[1] <= p.height - marginY
  );
}

export const HERE_TEXT = 'Aquí estoy';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Platziert ein Schild neben `anchor` (Kasten um Marker oder Pille) so, dass es möglichst nichts
 * verdeckt und im Bild bleibt. Kandidaten: rechts/links, oben/unten/mittig.
 */
export function placeLabel(
  anchor: Box,
  width: number,
  height: number,
  obstacles: Box[],
  view: { width: number; height: number },
  gap: number,
): Box {
  const cx = anchor.x + anchor.width / 2;
  const cy = anchor.y + anchor.height / 2;
  const right = anchor.x + anchor.width + gap;
  const left = anchor.x - gap - width;
  const candidates: Box[] = [
    { x: right, y: anchor.y - height * 0.75, width, height },
    { x: left, y: anchor.y - height * 0.75, width, height },
    { x: right, y: cy - height / 2, width, height },
    { x: left, y: cy - height / 2, width, height },
    { x: right, y: anchor.y + anchor.height - height * 0.25, width, height },
    { x: left, y: anchor.y + anchor.height - height * 0.25, width, height },
    { x: cx - width / 2, y: anchor.y - gap - height, width, height },
    { x: cx - width / 2, y: anchor.y + anchor.height + gap, width, height },
  ];
  let best = candidates[0];
  let bestScore = Infinity;
  for (const c of candidates) {
    const outside =
      Math.max(0, -c.x) +
      Math.max(0, c.x + c.width - view.width) +
      Math.max(0, -c.y) +
      Math.max(0, c.y + c.height - view.height);
    const score = obstacles.reduce((sum, o) => sum + overlap(c, o), 0) + outside * c.height * 50;
    if (score < bestScore - 0.01) {
      best = c;
      bestScore = score;
    }
  }
  return { x: r1(best.x), y: r1(best.y), width: r1(best.width), height: r1(best.height) };
}

function hereLabel(
  anchor: Box,
  fs: number,
  r: number,
  obstacles: Box[],
  view: { width: number; height: number },
) {
  const width = HERE_TEXT.length * fs * 0.6 + fs * 0.9;
  return placeLabel(anchor, width, fs * 1.6, obstacles, view, r * 0.45);
}

const markerBox = (m: { x: number; y: number }, r: number): Box => ({
  x: m.x - r,
  y: m.y - r,
  width: 2 * r,
  height: 2 * r,
});
function overview(
  numbered: NumberedPlace[],
  bbox: BBox,
  v: { width: number; markerR: number; fontSize: number },
): MapView {
  const p = makeProjection(bbox, v.width);
  const xy = numbered.map((n) => p.project([n.place.lon, n.place.lat]));
  // Sehr nahe Orte (z. B. Puebla und Cholula) werden minimal auseinandergeschoben, damit kein
  // Punkt ganz unter einem anderen verschwindet; leichtes Berühren ist gewollt.
  const markers = spreadMarkers(
    numbered.map((n, i) => ({
      number: n.number,
      name: n.place.name,
      x: xy[i][0],
      y: xy[i][1],
      current: n.current,
      color: n.color,
    })),
    v.markerR * 1.8,
    p.width,
    p.height,
  );
  const cur = markers.find((m) => m.current);
  const here = cur
    ? hereLabel(
        markerBox(cur, v.markerR * 1.75),
        v.fontSize,
        v.markerR,
        markers.filter((m) => !m.current).map((m) => markerBox(m, v.markerR)),
        p,
      )
    : null;
  return {
    width: p.width,
    height: p.height,
    markerR: v.markerR,
    fontSize: v.fontSize,
    land: land(p),
    route: markers.length > 1 ? 'M' + markers.map((m) => `${m.x} ${m.y}`).join('L') : null,
    markers,
    labels: OVERVIEW_LABELS.map((l) => ({ text: l.text, xy: p.project(l.at), sea: l.sea }))
      .filter((l) => inside(p, l.xy, v.fontSize * 3, v.fontSize))
      .map((l) => ({ text: l.text, x: l.xy[0], y: l.xy[1], sea: l.sea })),
    here,
  };
}

function inset(members: NumberedPlace[]): InsetView {
  const v = VARIANTS.inset;
  const bbox = insetBBox(members.map((n) => [n.place.lon, n.place.lat]));
  const p = makeProjection(bbox, v.width);
  const raw = members.map((n) => {
    const [x, y] = p.project([n.place.lon, n.place.lat]);
    return { number: n.number, name: n.place.name, x, y, current: n.current, color: n.color };
  });
  const markers = spreadMarkers(raw, v.markerR * 2 + 2, p.width, p.height);
  const labels = INSET_LABELS.filter((l) => l.country !== 'GT')
    .map((l) => ({ ...l, xy: p.project(l.at) }))
    .filter((l) => inside(p, l.xy, 6, v.fontSize))
    .map((l) => {
      // Beschriftung am Rand ganz ins Bild schieben
      const half = (l.text.length * v.fontSize * 0.55) / 2 + 4;
      return {
        ...l,
        xy: [r1(Math.min(p.width - half, Math.max(half, l.xy[0]))), l.xy[1]] as [number, number],
      };
    })
    .filter((l) => markers.every((m) => Math.hypot(m.x - l.xy[0], m.y - l.xy[1]) > v.markerR * 2.5))
    .map((l) => ({ text: l.text, x: l.xy[0], y: l.xy[1], sea: !!l.sea }));
  const cur = markers.find((m) => m.current);
  return {
    title: COUNTRY_NAMES.GT,
    numbers: members.map((m) => m.number),
    width: p.width,
    height: p.height,
    markerR: v.markerR,
    fontSize: v.fontSize,
    land: land(p),
    route: markers.length > 1 ? 'M' + markers.map((m) => `${m.x} ${m.y}`).join('L') : null,
    markers,
    labels,
    here: cur
      ? hereLabel(
          markerBox(cur, v.markerR * 1.75),
          v.fontSize,
          v.markerR,
          markers.filter((m) => !m.current).map((m) => markerBox(m, v.markerR)),
          p,
        )
      : null,
  };
}

export function buildRouteMap(places: Place[]): RouteMap {
  const numbered = numberPlaces(places);
  const guatemala = numbered.filter((n) => n.place.country === 'GT');
  return {
    places: numbered,
    current: numbered[numbered.length - 1],
    desktop: overview(numbered, DESKTOP_BBOX, VARIANTS.desktop),
    mobile: overview(numbered, mobileBBox(places), VARIANTS.mobile),
    inset: guatemala.length >= MIN_INSET_PLACES ? inset(guatemala) : null,
  };
}
