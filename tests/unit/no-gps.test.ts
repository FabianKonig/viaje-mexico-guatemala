import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { exifHasGps } from '../../scripts/lib/exif.mjs';

/** Alle Bilddateien unter content/ (Beiträge, Titelbilder, Profilfoto), rekursiv. */
function images(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return images(p);
    return /\.(jpe?g|png|webp)$/i.test(e.name) ? [p] : [];
  });
}

describe('Standort im Repository', () => {
  it('keine Bilddatei unter content/ enthält einen Standort (GPS)', async () => {
    const files = images('content');
    expect(files.length).toBeGreaterThan(0);
    const withGps: string[] = [];
    for (const f of files) {
      const m = await sharp(f).metadata();
      if (m.exif && exifHasGps(m.exif)) withGps.push(f);
    }
    expect(withGps).toEqual([]);
  });
});
