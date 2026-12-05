import { describe, expect, it } from 'vitest';
import { NAV_GUARD, nearBox } from '../../src/lib/hit';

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
