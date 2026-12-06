import { describe, expect, it } from 'vitest';
import { NAV_GUARD, NAV_TAP_RADIUS, nearBox, withinCircle } from '../../src/lib/hit';

const box = { left: 100, right: 148, top: 300, bottom: 348 };

describe('nearBox (Schutzzone um Vor/Zurück)', () => {
  it('trifft im Knopf selbst und bis zum Schutzabstand daneben', () => {
    expect(nearBox(120, 320, box)).toBe(true);
    expect(nearBox(box.left - NAV_GUARD, box.top, box)).toBe(true);
    expect(nearBox(box.right + NAV_GUARD, box.bottom + NAV_GUARD, box)).toBe(true);
  });
  it('trifft nicht jenseits des Schutzabstands', () => {
    expect(nearBox(box.left - NAV_GUARD - 1, 320, box)).toBe(false);
    expect(nearBox(120, box.top - NAV_GUARD - 1, box)).toBe(false);
    expect(nearBox(120, box.bottom + NAV_GUARD + 1, box)).toBe(false);
  });
  it('ein verborgener (leerer) Knopf schützt nichts', () => {
    expect(nearBox(0, 0, { left: 0, right: 0, top: 0, bottom: 0 })).toBe(false);
  });
});

describe('withinCircle (Tipp-Kreis um die Pfeilmitte)', () => {
  const cx = 124; // Mitte der Box
  const cy = 324;
  it('hat 50 px Radius', () => expect(NAV_TAP_RADIUS).toBe(50));
  it('trifft innerhalb des Radius', () => {
    expect(withinCircle(cx, cy, box)).toBe(true);
    expect(withinCircle(cx + 30, cy + 30, box)).toBe(true);
  });
  it('trifft genau auf dem Rand (vom Mittelpunkt gemessen), nicht außerhalb', () => {
    expect(withinCircle(cx + 50, cy, box)).toBe(true);
    expect(withinCircle(cx, cy - 50, box)).toBe(true);
    expect(withinCircle(cx + 50.1, cy, box)).toBe(false);
    expect(withinCircle(cx + 36, cy + 36, box)).toBe(false); // Ecke des Quadrats, Abstand ≈ 50,9
  });
  it('ein verborgener (leerer) Pfeil zählt nie', () => {
    expect(withinCircle(0, 0, { left: 0, right: 0, top: 0, bottom: 0 })).toBe(false);
  });
});
