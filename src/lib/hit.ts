/**
 * Trefferprüfung für die Großansicht: Ein Tipp neben einen Vor-/Zurück-Pfeil soll die Großansicht nicht
 * schließen. Darum gilt rund um jeden Pfeil eine Schutzzone. Am Touchgerät blättert ein Tipp in einem
 * unsichtbaren Kreis um die Pfeilmitte wie ein Tipp auf den Pfeil (die Pfeile selbst sind am Handy klein).
 */

/** Abstand (px), um den die Schutzzone über den Rand eines Pfeils hinausreicht. */
export const NAV_GUARD = 64;

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Liegt der Punkt in der Box, nach allen Seiten um `margin` vergrößert? Eine leere Box (Pfeil verborgen) zählt nie. */
export function nearBox(x: number, y: number, box: Box, margin = NAV_GUARD): boolean {
  if (box.right <= box.left || box.bottom <= box.top) return false;
  return (
    x >= box.left - margin &&
    x <= box.right + margin &&
    y >= box.top - margin &&
    y <= box.bottom + margin
  );
}

/** Radius (px) des Tipp-Kreises um die Mitte eines Pfeils (nur Touch): Ein Tipp darin blättert. */
export const NAV_TAP_RADIUS = 50;

/** Liegt der Punkt höchstens `radius` von der Mitte der Box entfernt (Rand zählt mit)? Eine leere Box (Pfeil verborgen) zählt nie. */
export function withinCircle(x: number, y: number, box: Box, radius = NAV_TAP_RADIUS): boolean {
  if (box.right <= box.left || box.bottom <= box.top) return false;
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}
