import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { renderPhoto, inspectImage, verifyDir } from '../../scripts/images.mjs';
import { shrinkPhoto } from '../../scripts/lib/import.mjs';
import {
  cameraLine,
  cameraName,
  cameraToSharpExif,
  exifProblems,
  readCamera,
} from '../../scripts/lib/camera.mjs';
import { exifHasGps } from '../../scripts/lib/exif.mjs';

const tmp = (p: string) => fs.mkdtempSync(path.join(os.tmpdir(), p));

/** Handyfoto mit allen Kameraangaben und allem, was NICHT erhalten bleiben darf (Testwerte). */
async function phoneJpeg(width = 3000, height = 2000) {
  return sharp({ create: { width, height, channels: 3, background: '#0e7c86' } })
    .jpeg()
    .withExif({
      IFD0: {
        Make: 'Apple',
        Model: 'iPhone 15 Pro',
        Artist: 'Test Person',
        Copyright: 'Test',
        Software: '26.1',
        ImageDescription: 'Testbeschreibung',
      },
      IFD2: {
        ExposureTime: '1/120',
        FNumber: '178/100',
        ExposureProgram: '2',
        ISOSpeedRatings: '80',
        DateTimeOriginal: '2026:11:24 19:42:10',
        OffsetTimeOriginal: '-06:00',
        SubSecTimeOriginal: '123',
        ExposureMode: '0',
        SceneCaptureType: '0',
        DigitalZoomRatio: '1/1',
        ExposureBiasValue: '0/1',
        MeteringMode: '5',
        Flash: '16',
        FocalLength: '6765/1000',
        WhiteBalance: '0',
        FocalLengthIn35mmFilm: '24',
        LensMake: 'Apple',
        LensModel: 'iPhone 15 Pro back triple camera 6.765mm f/1.78',
        BodySerialNumber: 'GEHEIM-123',
        CameraOwnerName: 'Test Person',
        UserComment: 'ASCII\0\0\0Kommentar',
      },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '19/1 25/1 5000/100',
        GPSLongitudeRef: 'W',
        GPSLongitude: '99/1 7/1 3000/100',
        GPSAltitudeRef: '0',
        GPSAltitude: '2240/1',
        GPSTimeStamp: '19/1 42/1 10/1',
        GPSDateStamp: '2026:11:24',
        GPSImgDirectionRef: 'T',
        GPSImgDirection: '90/1',
        GPSProcessingMethod: 'ASCII\0\0\0FUSED',
        GPSAreaInformation: 'ASCII\0\0\0Zuhause',
      },
    })
    .withIccProfile('p3')
    .toBuffer();
}

/**
 * Kamerafoto mit eingebettetem EXIF-Vorschaubild (zweites Verzeichnis, IFD1) und GPS: baut den
 * EXIF-Block von Hand, weil Kameras so speichern, sharp es aber nicht erzeugen kann.
 */
async function jpegWithThumbnail() {
  const plain = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: '#0e7c86' },
  })
    .jpeg()
    .toBuffer();
  const thumb = Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xd9]);
  const make = Buffer.from('FUJIFILM\0', 'latin1');
  const tiff = Buffer.alloc(8 + 2 + 12 * 2 + 4 + 2 + 12 * 2 + 4 + make.length + thumb.length);
  let o = 0;
  const w16 = (v: number) => ((o += 2), tiff.writeUInt16LE(v, o - 2));
  const w32 = (v: number) => ((o += 4), tiff.writeUInt32LE(v, o - 4));
  tiff.write('II', 0, 'latin1');
  o = 2;
  w16(42);
  w32(8);
  const ifd1At = 8 + 2 + 24 + 4;
  const makeAt = ifd1At + 2 + 24 + 4;
  const thumbAt = makeAt + make.length;
  w16(2); // IFD0: Make und GPS-Verweis
  (w16(0x010f), w16(2), w32(make.length), w32(makeAt));
  (w16(0x8825), w16(4), w32(1), w32(0)); // GPS-Verweis (Testwert)
  w32(ifd1At);
  w16(2); // IFD1: Vorschaubild
  (w16(0x0201), w16(4), w32(1), w32(thumbAt));
  (w16(0x0202), w16(4), w32(1), w32(thumb.length));
  w32(0);
  make.copy(tiff, makeAt);
  thumb.copy(tiff, thumbAt);
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([plain.subarray(0, 2), app1, payload, plain.subarray(2)]);
}

describe('Kameraangaben lesen und schreiben', () => {
  it('Vorschaubild aus dem Original kommt nie ins Ergebnis, ein ungültiger GPS-Verweis auch nicht', async () => {
    const src = await jpegWithThumbnail();
    const srcExif = (await sharp(src).metadata()).exif!;
    expect(exifProblems(srcExif).join()).toMatch(/Vorschaubild/); // Gegenprobe
    for (const out of [(await shrinkPhoto(src)).data, (await renderPhoto(src)).large.data]) {
      const exif = (await sharp(out).metadata()).exif!;
      expect(exifProblems(exif)).toEqual([]);
      expect(readCamera(exif)).toMatchObject({ make: 'FUJIFILM' });
      expect(exifHasGps(exif)).toBe(false); // der (ungültige) GPS-Verweis des Originals ist weg
      expect(exif.includes(Buffer.from([0xff, 0xd8]))).toBe(false); // kein Mini-JPEG darin
    }
  });

  it('Testfoto enthält wirklich GPS, Seriennummer und Besitzer (Gegenprobe)', async () => {
    const exif = (await sharp(await phoneJpeg()).metadata()).exif!;
    expect(exifHasGps(exif)).toBe(true);
    expect(exif.includes(Buffer.from('GEHEIM-123'))).toBe(true);
    // Seriennummer, Besitzer, Texte und freie GPS-Texte sind Befunde
    expect(exifProblems(exif).join()).toMatch(/EXIF-Tag/);
    expect(exifProblems(exif)).toContain('Standort (GPS)');
  });

  it('Import behält nur die erlaubten Angaben, nichts anderes', async () => {
    const out = await shrinkPhoto(await phoneJpeg());
    const exif = (await sharp(out.data).metadata()).exif!;
    expect(exifProblems(exif)).toEqual([]);
    expect(exifHasGps(exif)).toBe(false);
    for (const secret of [
      'GEHEIM-123',
      'Test Person',
      'Testbeschreibung',
      'Kommentar',
      '26.1',
      'FUSED',
      'Zuhause',
    ])
      expect(out.data.includes(Buffer.from(secret)), secret).toBe(false);
    const c = readCamera(exif);
    expect(c).toMatchObject({
      make: 'Apple',
      model: 'iPhone 15 Pro',
      lensModel: 'iPhone 15 Pro back triple camera 6.765mm f/1.78',
      iso: 80,
      focalLength35: 24,
      exposureProgram: 2,
      meteringMode: 5,
      flash: 16,
      whiteBalance: 0,
      exposureMode: 0,
      sceneCaptureType: 0,
      dateTimeOriginal: '2026:11:24 19:42:10',
      offsetTimeOriginal: '-06:00',
      subSecTimeOriginal: '123',
    });
    expect(c.digitalZoomRatio.n).toBe(1);
    expect(c.exposureTime.n).toBeCloseTo(1 / 120);
    expect(c.fNumber.n).toBeCloseTo(1.78);
    expect(c.focalLength.n).toBeCloseTo(6.765);
    expect(c.exposureBias.n).toBe(0);
  });

  it('Standort wird nie übernommen: nicht im Import, nicht im großen Bild, nicht in Vorschaubildern', async () => {
    const out = await shrinkPhoto(await phoneJpeg());
    const exif = (await sharp(out.data).metadata()).exif!;
    expect(exifHasGps(exif)).toBe(false);
    expect(readCamera(exif)).not.toHaveProperty('gps');
    // Kein Rest davon in den Bytes (GPS-Zeit und -Datum, freie GPS-Texte)
    for (const rest of ['FUSED', 'Zuhause'])
      expect(out.data.includes(Buffer.from(rest))).toBe(false);
    // Das große Bild des Build-Skripts trägt ebenfalls keinen Standort, auch nicht aus dem Original
    const large = await renderPhoto(await phoneJpeg());
    const largeExif = (await sharp(large.large.data).metadata()).exif!;
    expect(exifHasGps(largeExif)).toBe(false);
    expect(exifProblems(largeExif)).toEqual([]);
    expect(readCamera(largeExif)).toEqual(readCamera(exif));
    // Die Kameraangaben bleiben, die Textzeile zeigt nie einen Standort
    expect(large.info).toBe('Apple iPhone 15 Pro · f/1,8 · 1/120 s · ISO 80 · 6,8 mm (24 mm KB)');
    // Vorschaubilder tragen weder Standort noch EXIF
    for (const t of [400, 800])
      expect((await sharp(large.thumbs[t].data).metadata()).exif).toBeUndefined();
    // Farbprofil bleibt im Import-Foto und im großen Bild
    expect((await sharp(out.data).metadata()).icc).toBeDefined();
    expect((await sharp(large.large.data).metadata()).icc).toBeDefined();
  });

  it('Standort entfällt auch bei unvollständigen oder ungültigen GPS-Angaben', async () => {
    const base = {
      GPSLatitudeRef: 'N',
      GPSLatitude: '10/1 0/1 0/1',
      GPSLongitudeRef: 'E',
      GPSLongitude: '10/1 0/1 0/1',
    };
    const variants: object[] = [
      {},
      { GPSLatitudeRef: 'X' },
      { GPSLatitude: '95/1 0/1 0/1' },
      { GPSLongitude: '181/1 0/1 0/1' },
      { GPSLatitude: '10/0 0/1 0/1' },
      { GPSAltitudeRef: '0', GPSAltitude: '5/1', GPSMapDatum: 'WGS-84' },
    ];
    for (const extra of variants) {
      const src = await sharp({
        create: { width: 10, height: 10, channels: 3, background: '#fff' },
      })
        .jpeg()
        .withExif({ IFD0: { Make: 'X' }, IFD3: { ...base, ...extra } })
        .toBuffer();
      expect(exifHasGps((await sharp(src).metadata()).exif)).toBe(true); // Gegenprobe
      for (const out of [(await shrinkPhoto(src)).data, (await renderPhoto(src)).large.data]) {
        const exif = (await sharp(out).metadata()).exif!;
        expect(exifHasGps(exif), JSON.stringify(extra)).toBe(false);
        expect(exifProblems(exif)).toEqual([]);
        expect(readCamera(exif)).toMatchObject({ make: 'X' });
      }
    }
  });

  it('Zeitzone und Sekundenbruchteile gelten nur mit Aufnahmezeit und nur im festen Format', async () => {
    const read = async (ifd2: object) =>
      readCamera(
        (
          await sharp(
            await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } })
              .jpeg()
              .withExif({ IFD0: { Make: 'X' }, IFD2: ifd2 })
              .toBuffer(),
          ).metadata()
        ).exif,
      )!;
    expect(
      await read({ DateTimeOriginal: '2026:11:24 19:42:10', OffsetTimeOriginal: 'Mexiko' }),
    ).not.toHaveProperty('offsetTimeOriginal');
    expect(
      await read({ DateTimeOriginal: '2026:11:24 19:42:10', SubSecTimeOriginal: 'abc' }),
    ).not.toHaveProperty('subSecTimeOriginal');
    expect(
      await read({ OffsetTimeOriginal: '-06:00', SubSecTimeOriginal: '12' }),
    ).not.toHaveProperty('offsetTimeOriginal');
  });

  it('Werte bleiben beim erneuten Verarbeiten (Build) unverändert', async () => {
    const first = await shrinkPhoto(await phoneJpeg());
    const second = await renderPhoto(first.data);
    const a = readCamera((await sharp(first.data).metadata()).exif);
    const b = readCamera((await sharp(second.large.data).metadata()).exif);
    expect(b).toEqual(a);
    expect(second.info).toBe(cameraLine(a));
    // Vorschaubilder bleiben ohne jede Metadaten
    expect((await sharp(second.thumbs[400].data).metadata()).exif).toBeUndefined();
    expect((await sharp(second.thumbs[800].data).metadata()).exif).toBeUndefined();
  });

  it('Foto ohne Kameraangaben bleibt ohne Metadaten, Textzeile leer', async () => {
    const plain = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#fff' },
    })
      .jpeg()
      .toBuffer();
    const out = await shrinkPhoto(plain);
    expect((await sharp(out.data).metadata()).exif).toBeUndefined();
    const r = await renderPhoto(out.data);
    expect(r.info).toBe('');
    expect((await sharp(r.large.data).metadata()).exif).toBeUndefined();
    expect(readCamera(undefined)).toBeNull();
    expect(cameraToSharpExif(null)).toEqual({});
  });

  it('Farbprofil bleibt auch ohne Kameraangaben', async () => {
    const plain = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#0e7c86' },
    })
      .withIccProfile('p3')
      .jpeg()
      .toBuffer();
    const out = await shrinkPhoto(plain);
    const m = await sharp(out.data).metadata();
    expect(m.exif).toBeUndefined();
    expect(m.icc).toBeDefined();
  });

  it('Prüfung: Kameraangaben nur im großen Bild und im Import-Foto erlaubt', async () => {
    const dir = tmp('cam-');
    const r = await renderPhoto(await phoneJpeg(800, 600));
    fs.writeFileSync(path.join(dir, '01-abc-1600.webp'), r.large.data);
    await expect(verifyDir(dir)).resolves.toBe(1);
    // dasselbe Bild als Vorschau: nicht erlaubt
    fs.writeFileSync(path.join(dir, '01-abc-400.webp'), r.large.data);
    await expect(verifyDir(dir)).rejects.toThrow(/EXIF/);
    fs.rmSync(path.join(dir, '01-abc-400.webp'));
    // Seriennummer im großen Bild: nicht erlaubt
    const bad = await sharp(r.large.data)
      .withExifMerge({ IFD2: { BodySerialNumber: 'GEHEIM-123' } })
      .toBuffer();
    fs.writeFileSync(path.join(dir, '02-abc-1600.webp'), bad);
    await expect(verifyDir(dir)).rejects.toThrow(/EXIF-Tag/);
    const file = path.join(dir, 'x.jpg');
    fs.writeFileSync(file, await phoneJpeg(400, 300));
    // Originalfoto mit Seriennummer, Besitzer und Standort: auch mit Erlaubnis ein Fehler
    expect(await inspectImage(file, { camera: true })).toEqual(
      expect.arrayContaining([expect.stringMatching(/EXIF-Tag/), 'Standort (GPS)']),
    );
    // Auch ein sonst sauberes großes Bild mit Standort besteht die Prüfung nicht
    const withGps = await sharp(r.large.data)
      .withExifMerge({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '1/1 0/1 0/1' } })
      .toBuffer();
    fs.writeFileSync(path.join(dir, '03-abc-1600.webp'), withGps);
    await expect(verifyDir(dir)).rejects.toThrow(/Standort \(GPS\)/);
    // ohne Erlaubnis (Vorschau): schon der Standort allein ist ein Fehler
    expect(await inspectImage(file)).toContain('EXIF mit GPS');
  });
});

describe('Textzeile für die Großansicht', () => {
  const c = (o: object) => o as never;
  const full = {
    make: 'Apple',
    model: 'iPhone 15 Pro',
    lensModel: 'iPhone 15 Pro back triple camera 6.765mm f/1.78',
    fNumber: { n: 1.78 },
    exposureTime: { n: 1 / 120 },
    iso: 80,
    focalLength: { n: 6.765 },
    focalLength35: 24,
  };

  it('feste Reihenfolge, Mittelpunkt als Trenner', () => {
    expect(cameraLine(c(full))).toBe(
      'Apple iPhone 15 Pro · f/1,8 · 1/120 s · ISO 80 · 6,8 mm (24 mm KB)',
    );
  });

  it('Objektiv wird nie angezeigt, bleibt aber in den Metadaten', () => {
    expect(cameraLine(c(full))).not.toMatch(/back triple|6\.765mm/);
    expect(cameraLine(c({ lensMake: 'SIGMA', lensModel: 'SIGMA 18-50mm F2.8' }))).toBe('');
  });

  it('fehlende Angaben entfallen, die Reihenfolge bleibt', () => {
    expect(cameraLine(c({ ...full, fNumber: undefined, iso: undefined }))).toBe(
      'Apple iPhone 15 Pro · 1/120 s · 6,8 mm (24 mm KB)',
    );
    expect(cameraLine(c({ model: 'Pixel 8', iso: 200, focalLength: { n: 6.9 } }))).toBe(
      'Pixel 8 · ISO 200 · 6,9 mm',
    );
    expect(cameraLine(c({ fNumber: { n: 2 }, focalLength35: 35 }))).toBe('f/2 · 35 mm KB');
    expect(cameraLine(c({ dateTimeOriginal: '2026:11:24 19:42:10', flash: 1 }))).toBe('');
    expect(cameraLine(null)).toBe('');
  });

  it('Brennweite: Kleinbild nur in Klammern, wenn es sich unterscheidet', () => {
    expect(cameraLine(c({ focalLength: { n: 50 }, focalLength35: 50 }))).toBe('50 mm');
    expect(cameraLine(c({ focalLength: { n: 35 }, focalLength35: 52 }))).toBe('35 mm (52 mm KB)');
  });

  it('Verschlusszeit: Bruchteile und ganze Sekunden', () => {
    expect(cameraLine(c({ exposureTime: { n: 0.004 } }))).toBe('1/250 s');
    expect(cameraLine(c({ exposureTime: { n: 1 } }))).toBe('1 s');
    expect(cameraLine(c({ exposureTime: { n: 2.5 } }))).toBe('2,5 s');
  });

  it('Kameraname: keine Doppelung, saubere Schreibweise', () => {
    expect(cameraName(c({ make: 'Canon', model: 'Canon EOS R5' }))).toBe('Canon EOS R5');
    expect(cameraName(c({ make: 'NIKON CORPORATION', model: 'NIKON Z 6' }))).toBe('NIKON Z 6');
    expect(cameraName(c({ make: 'SONY', model: 'ILCE-7M3' }))).toBe('Sony ILCE-7M3');
    expect(cameraName(c({ make: 'samsung', model: 'SM-S918B' }))).toBe('Samsung SM-S918B');
    expect(cameraName(c({ make: 'Google', model: 'Pixel 8 Pro' }))).toBe('Google Pixel 8 Pro');
    expect(cameraName(c({ model: 'Pixel 8' }))).toBe('Pixel 8');
    expect(cameraName(c({ make: 'Fuji' }))).toBe('Fuji');
  });
});
