import { describe, expect, it } from 'vitest';
import {
  clampView,
  IDENTITY,
  MAX_ZOOM,
  panBy,
  pinchView,
  wheelFactor,
  zoomAt,
} from '../../src/lib/zoom';

const W = 400;
const H = 300;

describe('Zoom der Lightbox', () => {
  it('Ausgangsansicht bleibt unverändert, auch bei Größe 0 (Foto nicht geladen)', () => {
    expect(clampView(IDENTITY, W, H)).toEqual(IDENTITY);
    expect(clampView({ scale: 3, x: -50, y: -50 }, 0, 0)).toEqual(IDENTITY);
  });

  it('Zoom endet bei 4-fach, nie darüber', () => {
    expect(MAX_ZOOM).toBe(4);
    expect(zoomAt(IDENTITY, 10, 200, 150, W, H).scale).toBe(4);
    expect(zoomAt(IDENTITY, 4, 200, 150, W, H).scale).toBe(4);
  });

  it('Herauszoomen endet bei 1 und setzt die Verschiebung zurück', () => {
    const zoomed = zoomAt(IDENTITY, 3, 100, 100, W, H);
    expect(zoomed.scale).toBe(3);
    expect(zoomAt(zoomed, 0.2, 100, 100, W, H)).toEqual(IDENTITY);
    // knapp über 1 gilt als 1
    expect(clampView({ scale: 1.005, x: -2, y: -2 }, W, H)).toEqual(IDENTITY);
  });

  it('der Punkt unter dem Finger bleibt beim Zoomen an seiner Stelle', () => {
    const v = zoomAt(IDENTITY, 2, 300, 100, W, H);
    // Punkt (300, 100) liegt nach dem Zoom bei 300·2 + x = 300
    expect(v.x + 300 * v.scale).toBeCloseTo(300);
    expect(v.y + 100 * v.scale).toBeCloseTo(100);
    // weiter hineinzoomen um denselben Punkt ändert seine Bildschirmstelle nicht
    const w = zoomAt(v, 3, 300, 100, W, H);
    expect(w.x + 300 * w.scale).toBeCloseTo(300);
  });

  it('Zoom nahe am Rand lässt das Foto nie vom Rand wegrutschen', () => {
    const v = zoomAt(IDENTITY, 4, 0, 0, W, H);
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
    const u = zoomAt(IDENTITY, 4, W, H, W, H);
    expect(u.x).toBe(W * (1 - 4));
    expect(u.y).toBe(H * (1 - 4));
  });

  it('Verschieben bleibt im Foto', () => {
    const v = zoomAt(IDENTITY, 2, 200, 150, W, H); // Mitte → x = −200, y = −150
    expect(panBy(v, 50, 0, W, H).x).toBe(-150);
    expect(panBy(v, 9999, 9999, W, H)).toMatchObject({ x: 0, y: 0 });
    expect(panBy(v, -9999, -9999, W, H)).toMatchObject({ x: -400, y: -300 });
  });

  it('Pinch: Fingerabstand verdoppelt → doppelter Zoom, Mitte bleibt stehen', () => {
    const mid = { x: 200, y: 150 };
    const v = pinchView(IDENTITY, mid, 100, mid, 200, W, H);
    expect(v.scale).toBe(2);
    expect(v.x + mid.x * v.scale).toBeCloseTo(mid.x);
    // Finger zusammen: wieder heraus
    expect(pinchView(v, mid, 200, mid, 50, W, H)).toEqual(IDENTITY);
    // zu weit gespreizt: bei 4-fach Schluss
    expect(pinchView(IDENTITY, mid, 10, mid, 1000, W, H).scale).toBe(4);
  });

  it('Pinch: wandert die Fingermitte, wandert das Foto mit', () => {
    const start = zoomAt(IDENTITY, 2, 200, 150, W, H);
    const moved = pinchView(start, { x: 200, y: 150 }, 100, { x: 180, y: 150 }, 100, W, H);
    expect(moved.scale).toBe(2);
    expect(moved.x).toBe(start.x - 20);
  });

  it('Mausrad: nach oben vergrößert, nach unten verkleinert, Trackpad-Pinch (Strg) wirkt stärker', () => {
    expect(wheelFactor(-100, 0, false)).toBeGreaterThan(1);
    expect(wheelFactor(100, 0, false)).toBeLessThan(1);
    expect(wheelFactor(-5, 0, true)).toBeGreaterThan(wheelFactor(-5, 0, false));
    // Zeilen und Seiten zählen mehr als Pixel
    expect(wheelFactor(-3, 1, false)).toBeGreaterThan(wheelFactor(-3, 0, false));
  });
});
