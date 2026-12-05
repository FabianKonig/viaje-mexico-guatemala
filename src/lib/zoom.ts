/**
 * Zoom des Fotos in der Lightbox (reine Rechenlogik, getestet in tests/unit/zoom.test.ts).
 * Das Foto wird mit `transform: translate(x, y) scale(scale)` und `transform-origin: 0 0` verschoben und
 * vergrößert. Alle Koordinaten sind Pixel relativ zur linken oberen Ecke des Fotos (Layout-Größe w × h,
 * unabhängig vom Zoom). Der Ausschnitt verlässt nie das Foto: x liegt zwischen w·(1 − scale) und 0, y
 * entsprechend.
 */

/** Stärkster Zoom (Wunsch des Autors: 4-fach genügt; das große Bild hat höchstens 1600 px). */
export const MAX_ZOOM = 4;
/** Doppeltipp/Doppelklick vergrößert auf diesen Faktor. */
export const DOUBLE_TAP_ZOOM = 2.5;
/** Tastatur: ein Tastendruck ändert den Zoom um diesen Faktor. */
export const KEY_ZOOM_STEP = 1.5;

export interface View {
  scale: number;
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

export const IDENTITY: View = { scale: 1, x: 0, y: 0 };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Faktor und Verschiebung in den erlaubten Bereich bringen; knapp über 1 gilt als 1 (kein Hängenbleiben). */
export function clampView(v: View, w: number, h: number): View {
  if (!(w > 0) || !(h > 0) || !Number.isFinite(v.scale) || v.scale <= 1.01) return { ...IDENTITY };
  const scale = Math.min(MAX_ZOOM, v.scale);
  return {
    scale,
    x: clamp(v.x, w * (1 - scale), 0),
    y: clamp(v.y, h * (1 - scale), 0),
  };
}

/** Auf `scale` zoomen, sodass der Punkt (cx, cy) des Fotos an derselben Stelle auf dem Bildschirm bleibt. */
export function zoomAt(v: View, scale: number, cx: number, cy: number, w: number, h: number): View {
  const next = clamp(scale, 1, MAX_ZOOM);
  const k = next / v.scale;
  return clampView({ scale: next, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }, w, h);
}

/** Verschieben (nur sinnvoll, solange gezoomt ist). */
export function panBy(v: View, dx: number, dy: number, w: number, h: number): View {
  return clampView({ ...v, x: v.x + dx, y: v.y + dy }, w, h);
}

/**
 * Zwei-Finger-Zoom: `start` ist die Ansicht beim Auflegen der Finger, `startMid`/`startDist` Mitte und
 * Abstand der Finger damals, `mid`/`dist` jetzt. Der Punkt unter der Fingermitte bleibt unter der Mitte,
 * auch wenn sie wandert (gleichzeitig Verschieben).
 */
export function pinchView(
  start: View,
  startMid: Point,
  startDist: number,
  mid: Point,
  dist: number,
  w: number,
  h: number,
): View {
  const scale = clamp(start.scale * (dist / (startDist || 1)), 1, MAX_ZOOM);
  const k = scale / start.scale;
  return clampView(
    { scale, x: mid.x - (startMid.x - start.x) * k, y: mid.y - (startMid.y - start.y) * k },
    w,
    h,
  );
}

/** Zoomfaktor pro Mausrad-Ereignis. Trackpad-Pinch (mit Strg) liefert kleine Werte und braucht mehr Gewicht. */
export function wheelFactor(deltaY: number, deltaMode: number, ctrlKey: boolean): number {
  // deltaMode 1 = Zeilen, 2 = Seiten, sonst Pixel
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-px * (ctrlKey ? 0.01 : 0.0025));
}
