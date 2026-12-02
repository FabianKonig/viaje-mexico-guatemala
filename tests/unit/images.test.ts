import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {
  decodeInput,
  inspectImage,
  processAll,
  renderPhoto,
  verifyDir,
  LARGE,
} from '../../scripts/images.mjs';
import { exifHasGps } from '../../scripts/lib/exif.mjs';
import { exifProblems, readCamera } from '../../scripts/lib/camera.mjs';

const tmp = (p: string) => fs.mkdtempSync(path.join(os.tmpdir(), p));

/** Testbild mit EXIF-GPS (Testwert 0°/0°) und Ausrichtung 6. */
async function gpsJpeg(width = 3000, height = 2000) {
  return sharp({ create: { width, height, channels: 3, background: '#c4552d' } })
    .jpeg()
    .withExif({
      IFD0: { Make: 'TestKamera' },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '0/1 0/1 1/1',
        GPSLongitudeRef: 'E',
        GPSLongitude: '0/1 0/1 1/1',
      },
    })
    .withMetadata({ orientation: 6 })
    .toBuffer();
}

describe('Bild-Pipeline', () => {
  it('Testbild enthält wirklich GPS (Gegenprobe)', async () => {
    const m = await sharp(await gpsJpeg()).metadata();
    expect(exifHasGps(m.exif)).toBe(true);
  });

  it('Vorschaubilder ohne Metadaten, große Version ohne Standort, gedreht, 1600 px', async () => {
    const r = await renderPhoto(await gpsJpeg(), { og: true });
    // Ausrichtung 6 = 90° gedreht: aus 3000×2000 wird Hochformat
    expect(r.large.info.width).toBeLessThan(r.large.info.height);
    expect(Math.max(r.large.info.width, r.large.info.height)).toBe(LARGE);
    expect(r.thumbs[400].info.width).toBe(400);
    expect(r.thumbs[800].info.width).toBe(800);
    // Das große Bild behält die erlaubten Angaben (hier: Make), aber nie den Standort
    const largeExif = (await sharp(r.large.data).metadata()).exif;
    expect(exifHasGps(largeExif)).toBe(false);
    expect(exifProblems(largeExif)).toEqual([]);
    expect(readCamera(largeExif)).toEqual(expect.objectContaining({ make: 'TestKamera' }));
    expect(readCamera(largeExif)).not.toHaveProperty('gps');
    for (const buf of [r.thumbs[400].data, r.thumbs[800].data, r.og!]) {
      expect((await sharp(buf).metadata()).exif).toBeUndefined();
    }
    for (const buf of [r.large.data, r.thumbs[400].data, r.thumbs[800].data, r.og!]) {
      const m = await sharp(buf).metadata();
      expect(m.xmp).toBeUndefined();
      expect(m.iptc).toBeUndefined();
      // nie gedreht gespeichert: entweder keine Angabe oder 1 (aufrecht)
      expect([undefined, 1]).toContain(m.orientation);
    }
    const og = await sharp(r.og!).metadata();
    expect([og.format, og.width, og.height]).toEqual(['jpeg', 1200, 630]);
  });

  it('vergrößert kleine Bilder nicht', async () => {
    const small = await sharp({
      create: { width: 300, height: 200, channels: 3, background: '#fff' },
    })
      .jpeg()
      .toBuffer();
    const r = await renderPhoto(small);
    expect(r.large.info.width).toBe(300);
    expect(r.thumbs[800].info.width).toBe(300);
  });

  it('verarbeitet HEIC', async () => {
    const input = await decodeInput('tests/fixtures/images/test-gps.heic');
    const r = await renderPhoto(input);
    expect(r.large.info.width).toBe(640);
    expect((await sharp(r.large.data).metadata()).exif).toBeUndefined();
  });

  it('behält das Farbprofil (Display P3) im großen Bild, nicht in den Vorschaubildern', async () => {
    const p3 = await sharp({
      create: { width: 900, height: 600, channels: 3, background: '#0e7c86' },
    })
      .withIccProfile('p3')
      .jpeg({ quality: 95 })
      .withExif({ IFD0: { Make: 'TestKamera' } })
      .toBuffer();
    const r = await renderPhoto(p3, { og: true });
    expect((await sharp(r.large.data).metadata()).icc?.length).toBeGreaterThan(100);
    // ohne Kameraangaben (kein EXIF) bleibt das Profil ebenfalls
    const noExif = await sharp({
      create: { width: 900, height: 600, channels: 3, background: '#0e7c86' },
    })
      .withIccProfile('p3')
      .jpeg()
      .toBuffer();
    expect((await sharp((await renderPhoto(noExif)).large.data).metadata()).icc).toBeDefined();
    // Vorschaubilder und OG-Bild: sRGB ohne Profil, Farben bleiben richtig
    for (const buf of [r.thumbs[400].data, r.thumbs[800].data, r.og!])
      expect((await sharp(buf).metadata()).icc).toBeUndefined();
    const px = async (buf: Buffer) => [...(await sharp(buf).raw().toBuffer()).subarray(0, 3)];
    const [a, b] = [await px(r.large.data), await px(r.thumbs[400].data)];
    for (const i of [0, 1, 2]) expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(6);
    expect(Math.abs(b[0] - 14) + Math.abs(b[1] - 124) + Math.abs(b[2] - 134)).toBeLessThanOrEqual(
      12,
    );
  });

  it('übernimmt CMYK- oder Graustufenprofile nicht (würde den Farbraum verfälschen)', async () => {
    const gray = await sharp({
      create: { width: 200, height: 100, channels: 3, background: '#888' },
    })
      .toColourspace('b-w')
      .jpeg()
      .toBuffer();
    const r = await renderPhoto(gray);
    expect((await sharp(r.large.data).metadata()).icc).toBeUndefined();
  });

  it('Prüfung: Standort ist überall ein Fehler, auch im großen Bild', async () => {
    const dir = tmp('verify-');
    fs.writeFileSync(
      path.join(dir, 'sauber-1600.webp'),
      (await renderPhoto(await gpsJpeg(400, 300))).large.data,
    );
    await expect(verifyDir(dir)).resolves.toBe(1);
    fs.writeFileSync(path.join(dir, 'mit-gps.jpg'), await gpsJpeg(400, 300));
    // Vorschau und andere Bilder (ohne Kameraerlaubnis): EXIF mit Standort ist ein Fehler
    expect(await inspectImage(path.join(dir, 'mit-gps.jpg'))).toContain('EXIF mit GPS');
    await expect(verifyDir(dir)).rejects.toThrow(/EXIF mit GPS/);
    fs.rmSync(path.join(dir, 'mit-gps.jpg'));
    fs.writeFileSync(path.join(dir, 'original.heic'), 'x');
    await expect(verifyDir(dir)).rejects.toThrow(/Originalformat/);
  });

  it('processAll: nur Fotos aus dem Frontmatter, ohne Metadaten, Manifest mit Maßen', async () => {
    const content = tmp('content-');
    const post = path.join(content, 'posts', '20261124-test');
    fs.mkdirSync(path.join(post, 'photos'), { recursive: true });
    fs.writeFileSync(path.join(post, 'photos', 'a.jpg'), await gpsJpeg(2000, 1500));
    fs.copyFileSync('tests/fixtures/images/test-gps.heic', path.join(post, 'photos', 'b.heic'));
    fs.writeFileSync(path.join(post, 'photos', 'nicht-verwendet.jpg'), await gpsJpeg(500, 400));
    fs.writeFileSync(
      path.join(post, 'index.md'),
      '---\ntitle: T\nphotos:\n  - file: a.jpg\n    alt: A\n  - file: b.heic\n    alt: B\n---\n',
    );
    fs.writeFileSync(path.join(content, 'profile.jpg'), await gpsJpeg(600, 500));
    const out = tmp('out-');
    const cache = tmp('cache-');
    const manifest = await processAll({
      contentDir: content,
      outDir: out,
      cacheDir: cache,
      manifestFile: path.join(cache, 'm.json'),
      log: () => {},
    });
    expect(Object.keys(manifest.photos).sort()).toEqual([
      '20261124-test/a.jpg',
      '20261124-test/b.heic',
    ]);
    const a = manifest.photos['20261124-test/a.jpg'];
    expect(a.og).toMatch(/\.jpg$/);
    expect(Math.max(a.width, a.height)).toBeLessThanOrEqual(LARGE);
    expect(manifest.profile).not.toBeNull();
    const files = fs.readdirSync(path.join(out, '20261124-test'));
    expect(files.some((f) => f.includes('nicht-verwendet'))).toBe(false);
    expect(files.some((f) => /\.(heic|jpe?g)$/.test(f) && !f.endsWith('-og.jpg'))).toBe(false);
    await expect(verifyDir(out)).resolves.toBeGreaterThan(0);
    const prof = await sharp(path.join(out, path.basename(manifest.profile![240]))).metadata();
    expect([prof.width, prof.height]).toEqual([240, 240]);
  });
});

describe('Noch nicht freigegebene Beiträge (hidden)', () => {
  it('processAll erzeugt für hidden: true keine Medien, mit showHidden schon', async () => {
    const content = tmp('content-');
    for (const [slug, extra] of [
      ['20261124-offen', ''],
      ['20261125-zu', 'hidden: true\n'],
    ] as const) {
      const post = path.join(content, 'posts', slug);
      fs.mkdirSync(path.join(post, 'photos'), { recursive: true });
      fs.writeFileSync(path.join(post, 'photos', 'a.jpg'), await gpsJpeg(800, 600));
      fs.writeFileSync(
        path.join(post, 'index.md'),
        `---\ntitle: T\n${extra}photos:\n  - file: a.jpg\n    alt: A\n---\n`,
      );
    }
    const run = async (showHidden: boolean) => {
      const out = tmp('out-');
      const cache = tmp('cache-');
      const manifest = await processAll({
        contentDir: content,
        outDir: out,
        cacheDir: cache,
        manifestFile: path.join(cache, 'm.json'),
        log: () => {},
        showHidden,
      });
      return { manifest, out };
    };
    const hiddenOff = await run(false);
    expect(Object.keys(hiddenOff.manifest.photos)).toEqual(['20261124-offen/a.jpg']);
    expect(fs.existsSync(path.join(hiddenOff.out, '20261125-zu'))).toBe(false);
    const hiddenOn = await run(true);
    expect(Object.keys(hiddenOn.manifest.photos).sort()).toEqual([
      '20261124-offen/a.jpg',
      '20261125-zu/a.jpg',
    ]);
  });
});

describe('Titelbild (cover)', () => {
  it('OG-Bild nur für das cover, sonst für das erste Foto', async () => {
    const content = tmp('content-');
    for (const [slug, cover] of [
      ['20261124-mit', 'cover: b.jpg\n'],
      ['20261125-ohne', ''],
    ]) {
      const post = path.join(content, 'posts', slug);
      fs.mkdirSync(path.join(post, 'photos'), { recursive: true });
      for (const f of ['a.jpg', 'b.jpg'])
        fs.writeFileSync(path.join(post, 'photos', f), await gpsJpeg(900, 700));
      fs.writeFileSync(
        path.join(post, 'index.md'),
        `---\ntitle: T\n${cover}photos:\n  - file: a.jpg\n    alt: A\n  - file: b.jpg\n    alt: B\n---\n`,
      );
    }
    const cache = tmp('cache-');
    const m = await processAll({
      contentDir: content,
      outDir: tmp('out-'),
      cacheDir: cache,
      manifestFile: path.join(cache, 'm.json'),
      log: () => {},
    });
    const og = (k: string) => Boolean(m.photos[k].og);
    expect([og('20261124-mit/a.jpg'), og('20261124-mit/b.jpg')]).toEqual([false, true]);
    expect([og('20261125-ohne/a.jpg'), og('20261125-ohne/b.jpg')]).toEqual([true, false]);
  });
});

describe('Gezeichnetes Titelbild (coverGenerated)', () => {
  it('bekommt das OG-Bild, steht unter covers und nimmt kein Foto als Titelbild', async () => {
    const content = tmp('content-');
    const post = path.join(content, 'posts', '20261124-gemalt');
    fs.mkdirSync(path.join(post, 'photos'), { recursive: true });
    fs.writeFileSync(path.join(post, 'photos', 'a.jpg'), await gpsJpeg(900, 700));
    fs.writeFileSync(path.join(post, 'cover.jpg'), await gpsJpeg(1600, 1200));
    fs.writeFileSync(
      path.join(post, 'index.md'),
      '---\ntitle: T\ncoverGenerated: cover.jpg\nphotos:\n  - file: a.jpg\n    alt: A\n---\n',
    );
    const cache = tmp('cache-');
    const m = await processAll({
      contentDir: content,
      outDir: tmp('out-'),
      cacheDir: cache,
      manifestFile: path.join(cache, 'm.json'),
      log: () => {},
    });
    expect(m.covers['20261124-gemalt'].og).toMatch(/-og\.jpg$/);
    expect(m.covers['20261124-gemalt'].thumb400).toMatch(/-400\.webp$/);
    // das erste Foto bleibt ein normales Galeriefoto ohne OG-Bild
    expect(m.photos['20261124-gemalt/a.jpg'].og).toBeUndefined();
    // das Titelbild steht nicht in der Galerie
    expect(Object.keys(m.photos)).toEqual(['20261124-gemalt/a.jpg']);
  });
});

describe('Videos im Bildskript', () => {
  const mp4 = (extra: Buffer = Buffer.alloc(0)) =>
    Buffer.concat([
      Buffer.from([0, 0, 0, 16]),
      Buffer.from('ftypisom', 'latin1'),
      Buffer.from('mdat....', 'latin1'),
      extra,
    ]);
  const setup = async (video: Buffer) => {
    const content = tmp('content-');
    const out = tmp('out-');
    const dir = path.join(content, 'posts', '20261125-a');
    fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'clips', '01.mp4'), video);
    await sharp({ create: { width: 8, height: 8, channels: 3, background: '#c4552d' } })
      .jpeg()
      .toFile(path.join(dir, 'clips', '01.jpg'));
    fs.writeFileSync(
      path.join(dir, 'index.md'),
      "---\ntitle: 'A'\nclips:\n  - file: 01.mp4\n    title: 'T'\n---\n",
    );
    return { content, out };
  };

  it('kopiert Video und Standbild mit Hash im Namen und trägt sie ins Manifest ein', async () => {
    const { content, out } = await setup(mp4());
    const manifest = await processAll({
      contentDir: content,
      outDir: path.join(out, 'media'),
      cacheDir: path.join(out, 'cache'),
      manifestFile: path.join(out, 'm.json'),
      log: () => undefined,
    });
    const c = manifest.clips['20261125-a/01.mp4'];
    expect(c.src).toMatch(/^media\/20261125-a\/01-[0-9a-f]{10}\.mp4$/);
    expect(c.poster).toMatch(/^media\/20261125-a\/01-[0-9a-f]{10}-poster\.jpg$/);
    expect(fs.existsSync(path.join(out, c.src))).toBe(true);
  });

  it('bricht ab, wenn das Video einen Standort enthält', async () => {
    const { content, out } = await setup(mp4(Buffer.from('+48.1351+011.5820/', 'latin1')));
    await expect(
      processAll({
        contentDir: content,
        outDir: path.join(out, 'media'),
        cacheDir: path.join(out, 'cache'),
        manifestFile: path.join(out, 'm.json'),
        log: () => undefined,
      }),
    ).rejects.toThrow(/GPS/);
  });

  it('verifyDir findet Standort in veröffentlichten MP4-Dateien', async () => {
    const dir = tmp('dist-');
    fs.writeFileSync(path.join(dir, 'gut.mp4'), mp4());
    await expect(verifyDir(dir)).resolves.toBe(0);
    fs.writeFileSync(path.join(dir, 'schlecht.mp4'), mp4(Buffer.from([0xa9, 0x78, 0x79, 0x7a])));
    await expect(verifyDir(dir)).rejects.toThrow(/schlecht\.mp4/);
  });
});

describe('Bewegtfoto im Bildskript', () => {
  it('kopiert die Schleife mit Hash und trägt sie ins Manifest ein, bricht bei Standort ab', async () => {
    const mk = async (extra: Buffer) => {
      const content = tmp('content-');
      const out = tmp('out-');
      const dir = path.join(content, 'posts', '20261125-a');
      fs.mkdirSync(path.join(dir, 'photos'), { recursive: true });
      await sharp({ create: { width: 40, height: 30, channels: 3, background: '#fff' } })
        .jpeg()
        .toFile(path.join(dir, 'photos', '01.jpg'));
      fs.writeFileSync(
        path.join(dir, 'photos', '01.mp4'),
        Buffer.concat([
          Buffer.from([0, 0, 0, 16]),
          Buffer.from('ftypisom', 'latin1'),
          Buffer.from('mdat....', 'latin1'),
          extra,
        ]),
      );
      fs.writeFileSync(
        path.join(dir, 'index.md'),
        "---\ntitle: 'A'\nphotos:\n  - file: 01.jpg\n    alt: 'x'\n    motion: 01.mp4\n---\n",
      );
      return () =>
        processAll({
          contentDir: content,
          outDir: path.join(out, 'media'),
          cacheDir: path.join(out, 'cache'),
          manifestFile: path.join(out, 'm.json'),
          log: () => undefined,
        });
    };
    const manifest = await (await mk(Buffer.alloc(0)))();
    const m = manifest.photos['20261125-a/01.jpg'];
    expect(m.motion).toMatch(/^media\/20261125-a\/01-[0-9a-f]{10}-motion\.mp4$/);
    await expect((await mk(Buffer.from('+48.1351+011.5820/', 'latin1')))()).rejects.toThrow(/GPS/);
  });
});
