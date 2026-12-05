/**
 * Trefferprüfung für die Großansicht: Ein Tipp neben einen Vor-/Zurück-Pfeil soll die Großansicht nicht
 * schließen. Darum gilt rund um jeden Pfeil eine Schutzzone.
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
