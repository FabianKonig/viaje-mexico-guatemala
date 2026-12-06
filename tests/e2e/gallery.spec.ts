import { test, expect, expectNoProblems, PREVIEW_URL } from './fixtures';

const EXAMPLE = PREVIEW_URL + 'entradas/20261123-entrada-de-ejemplo/';
const TWENTY = PREVIEW_URL + 'entradas/20261202-veinte-fotos/';

test('Galerie: Vorschaubilder mit Lazy Loading, festen Maßen und Alt-Text', async ({
  page,
  problems,
}) => {
  await page.goto(TWENTY);
  const imgs = page.locator('.gallery__grid img');
  await expect(imgs).toHaveCount(20);
  for (const img of await imgs.all()) {
    await expect(img).toHaveAttribute('alt', /.+/);
    await expect(img).toHaveAttribute('width', /\d+/);
    await expect(img).toHaveAttribute('height', /\d+/);
  }
  await expect(imgs.nth(19)).toHaveAttribute('loading', 'lazy');
  // große Versionen werden erst bei Bedarf geladen
  const requested: string[] = [];
  page.on('request', (r) => requested.push(r.url()));
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(requested.filter((u) => u.includes('-1600.webp'))).toEqual([]);
  expectNoProblems(problems);
});

test('Lightbox: öffnen, blättern, schließen per Maus', async ({ page }) => {
  await page.goto(EXAMPLE);
  const dialog = page.locator('dialog[data-lightbox]');
  await page.locator('.gallery__link').nth(1).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  await expect(dialog.locator('[data-img]')).toHaveAttribute('src', /-1600\.webp$/);
  await expect(dialog.locator('[data-img]')).toHaveAttribute('alt', /Kaktus/);
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
  await expect(dialog.locator('[data-caption]')).toHaveText('Casas de colores');
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  await dialog.getByRole('button', { name: 'Zurück' }).click();
  await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
  await dialog.getByRole('button', { name: 'Schließen' }).click();
  await expect(dialog).toBeHidden();
  // Fokus kehrt zum auslösenden Foto zurück
  await expect(page.locator('.gallery__link').nth(1)).toBeFocused();
});

test('Lightbox: Tastatur (Enter, Pfeiltasten, Esc), Fokus bleibt im Dialog', async ({ page }) => {
  await page.goto(EXAMPLE);
  const dialog = page.locator('dialog[data-lightbox]');
  await page.locator('.gallery__link').first().focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Schließen' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(
      () =>
        !!document.activeElement?.closest('dialog[data-lightbox]') ||
        document.activeElement === document.body,
    );
    expect(inside).toBe(true);
  }
  // Seite hinter dem Dialog ist inaktiv
  await expect(page.locator('main')).toHaveJSProperty('inert', false);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('.gallery__link').first()).toBeFocused();
});

test('Lightbox: Wischen am Handy', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(EXAMPLE);
  const dialog = page.locator('dialog[data-lightbox]');
  await page.locator('.gallery__link').first().click();
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  const stage = dialog.locator('[data-stage]');
  const swipe = async (from: number, to: number) => {
    await stage.dispatchEvent('pointerdown', {
      pointerType: 'touch',
      clientX: from,
      clientY: 400,
      isPrimary: true,
    });
    await stage.dispatchEvent('pointerup', {
      pointerType: 'touch',
      clientX: to,
      clientY: 410,
      isPrimary: true,
    });
  };
  await swipe(300, 80); // nach links → nächstes
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  await swipe(80, 300); // nach rechts → vorheriges
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  await expect(dialog).toBeVisible();
  // Dialog füllt den sichtbaren Bereich (iPhone: kein 100vh-Problem)
  const box = (await dialog.boundingBox())!;
  expect(Math.round(box.height)).toBe(844);
});

/** Zoom des Fotos in der Großansicht: Faktor und Verschiebung aus der echten CSS-Transformation lesen. */
async function readZoom(page: import('@playwright/test').Page) {
  return page.locator('dialog[data-lightbox] [data-img]').evaluate((el) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return { s: m.a, x: m.e, y: m.f };
  });
}

/** Pixelwerte aus Rundung (Zeigerposition, Doppelklick) dürfen um wenige px abweichen (WebKit rundet). */
function near(actual: number, expected: number, tolerance = 2) {
  expect(Math.abs(actual - expected), `${actual} ≈ ${expected}`).toBeLessThan(tolerance);
}

/** Öffnet das erste Foto und liefert Mitte und Maße des Fotos (Bildschirmkoordinaten). */
async function openFirst(page: import('@playwright/test').Page) {
  await page.goto(EXAMPLE);
  const dialog = page.locator('dialog[data-lightbox]');
  await page.locator('.gallery__link').first().click();
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  const img = dialog.locator('[data-img]');
  await expect(img).toHaveJSProperty('complete', true);
  const box = (await img.boundingBox())!;
  return { dialog, img, box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
}

test('Lightbox-Zoom: Mausrad zoomt bis 4-fach, Vor/Zurück bleiben sichtbar', async ({ page }) => {
  const { dialog, img, cx, cy } = await openFirst(page);
  await expect(dialog.locator('[data-next]')).toBeVisible();
  await img.dispatchEvent('wheel', { deltaY: -100, clientX: cx, clientY: cy });
  const first = await readZoom(page);
  expect(first.s).toBeGreaterThan(1.1);
  expect(first.s).toBeLessThan(2);
  await expect(dialog).toHaveAttribute('data-zoomed', '');
  await expect(dialog.locator('[data-next]')).toBeVisible();
  await expect(dialog.locator('[data-prev]')).toBeVisible();
  // Schließen, Vollbild und Zähler bleiben
  await expect(dialog.locator('[data-close]')).toBeVisible();
  await expect(dialog.locator('[data-count]')).toBeVisible();
  for (let i = 0; i < 20; i++)
    await img.dispatchEvent('wheel', { deltaY: -100, clientX: cx, clientY: cy });
  expect((await readZoom(page)).s).toBeCloseTo(4, 5);
  for (let i = 0; i < 40; i++)
    await img.dispatchEvent('wheel', { deltaY: 100, clientX: cx, clientY: cy });
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  await expect(dialog).not.toHaveAttribute('data-zoomed', /.*/);
  await expect(dialog.locator('[data-next]')).toBeVisible();
});

test('Lightbox-Zoom: Doppelklick zoomt hinein und wieder heraus, Ziehen verschiebt, Schließen und Blättern setzen zurück', async ({
  page,
}) => {
  const { dialog, img, box, cx, cy } = await openFirst(page);
  await img.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  const zoomed = await readZoom(page);
  expect(zoomed.s).toBeCloseTo(2.5, 5);
  // Firefox startete beim Ziehen sonst die Bild-Ziehfunktion (dragstart, dann pointercancel)
  await expect(img).toHaveAttribute('draggable', 'false');
  // Mitte bleibt in der Mitte: das Foto ist rundum gleich weit herausgeschoben
  near(zoomed.x, (box.width * (1 - 2.5)) / 2);
  // Mit der Maus ziehen verschiebt das Foto (und löst keinen Klick/Wisch aus)
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 60, cy - 20, { steps: 4 });
  await page.mouse.up();
  const dragged = await readZoom(page);
  expect(dragged.s).toBeCloseTo(2.5, 5);
  near(dragged.x, zoomed.x - 60);
  near(dragged.y, zoomed.y - 20);
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  // Ziehen weit über den Rand bleibt im Foto (mehrmals, innerhalb des Fensters: Firefox liefert keine
  // Mausbewegung außerhalb des Fensters)
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.15);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.85, { steps: 3 });
    await page.mouse.up();
  }
  expect(await readZoom(page)).toMatchObject({ x: 0, y: 0 });
  // Doppelklick zoomt wieder heraus
  await img.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  // Blättern setzt den Zoom zurück
  await img.dblclick({ position: { x: box.width / 2, y: box.height / 2 } });
  expect((await readZoom(page)).s).toBeGreaterThan(1);
  await dialog.locator('[data-next]').click();
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  expect((await readZoom(page)).s).toBe(1);
  // Schließen setzt den Zoom zurück
  await img.dispatchEvent('wheel', { deltaY: -200, clientX: cx, clientY: cy });
  expect((await readZoom(page)).s).toBeGreaterThan(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.locator('.gallery__link').first().click();
  await expect(dialog).toBeVisible();
  expect((await readZoom(page)).s).toBe(1);
  await expect(dialog).not.toHaveAttribute('data-zoomed', /.*/);
});

test('Lightbox-Zoom: Tasten + − 0, Pfeiltasten verschieben nur gezoomt (ungezoomt blättern sie)', async ({
  page,
}) => {
  const { dialog } = await openFirst(page);
  await page.keyboard.press('+');
  const one = await readZoom(page);
  expect(one.s).toBeCloseTo(1.5, 5);
  await page.keyboard.press('+');
  expect((await readZoom(page)).s).toBeCloseTo(2.25, 5);
  // gezoomt: Pfeil verschiebt, blättert nicht
  const before = await readZoom(page);
  await page.keyboard.press('ArrowRight');
  const after = await readZoom(page);
  expect(after.x).toBeLessThan(before.x);
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  await page.keyboard.press('-');
  await page.keyboard.press('-');
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  await page.keyboard.press('+');
  await page.keyboard.press('0');
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  // ungezoomt blättert der Pfeil wie bisher
  await page.keyboard.press('ArrowRight');
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
});

test('Lightbox-Zoom: Pinch mit zwei Fingern zoomt, ein Finger verschiebt, Wischen blättert dann nicht', async ({
  page,
}) => {
  const { dialog, img, cx, cy } = await openFirst(page);
  const touch = (type: string, id: number, x: number, y: number) =>
    img.dispatchEvent(type, {
      pointerId: id,
      pointerType: 'touch',
      isPrimary: id === 1,
      clientX: x,
      clientY: y,
    });
  await touch('pointerdown', 1, cx - 20, cy);
  await touch('pointerdown', 2, cx + 20, cy);
  await touch('pointermove', 1, cx - 60, cy);
  await touch('pointermove', 2, cx + 60, cy);
  const pinched = await readZoom(page);
  near(pinched.s, 3, 0.15);
  await expect(dialog).toHaveAttribute('data-zoomed', '');
  // ein Finger bleibt liegen und verschiebt das Foto
  await touch('pointerup', 2, cx + 60, cy);
  await touch('pointermove', 1, cx - 120, cy - 10);
  const panned = await readZoom(page);
  expect(panned.s).toBeCloseTo(pinched.s, 5);
  near(panned.x, pinched.x - 60);
  await touch('pointerup', 1, cx - 120, cy - 10);
  // eine Wischgeste über 50 px blättert gezoomt nicht
  await touch('pointerdown', 3, cx + 80, cy);
  await touch('pointermove', 3, cx - 80, cy);
  await touch('pointerup', 3, cx - 80, cy);
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  // Finger wieder zusammen: ungezoomt, Vor/Zurück sind wieder da
  await touch('pointerdown', 4, cx - 80, cy);
  await touch('pointerdown', 5, cx + 80, cy);
  await touch('pointermove', 4, cx - 5, cy);
  await touch('pointermove', 5, cx + 5, cy);
  await touch('pointerup', 4, cx - 5, cy);
  await touch('pointerup', 5, cx + 5, cy);
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  await expect(dialog.locator('[data-next]')).toBeVisible();
  await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
});

test('Lightbox-Zoom: Doppeltipp am Handy zoomt, das Foto fängt die Finger ab (touch-action: none)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { img, cx, cy } = await openFirst(page);
  await expect(img).toHaveCSS('touch-action', 'none');
  // Alle Tipps in einem Durchlauf: so hängt der Test nicht von der Geschwindigkeit der Maschine ab
  const doubleTap = () =>
    img.evaluate(
      (el, [x, y]) => {
        const fire = (type: string) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 7,
              pointerType: 'touch',
              isPrimary: true,
              clientX: x,
              clientY: y,
              bubbles: true,
            }),
          );
        for (let i = 0; i < 2; i++) {
          fire('pointerdown');
          fire('pointerup');
        }
      },
      [cx, cy],
    );
  await doubleTap();
  expect((await readZoom(page)).s).toBeCloseTo(2.5, 5);
  await doubleTap();
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
});

test('Lightbox-Zoom: Weiter und Zurück funktionieren im gezoomten Foto und setzen den Zoom auf 1-fach zurück', async ({
  page,
}) => {
  const { dialog, img, cx, cy } = await openFirst(page);
  const count = dialog.locator('[data-count]');
  await img.dispatchEvent('wheel', { deltaY: -300, clientX: cx, clientY: cy });
  expect((await readZoom(page)).s).toBeGreaterThan(1.5);
  await expect(dialog).toHaveAttribute('data-zoomed', '');
  // Weiter im gezoomten Foto: nächstes Foto, wieder 1-fach
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(count).toHaveText('2 / 3');
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  await expect(dialog).not.toHaveAttribute('data-zoomed', /.*/);
  // Zurück im gezoomten Foto: voriges Foto, wieder 1-fach
  await img.dispatchEvent('wheel', { deltaY: -300, clientX: cx, clientY: cy });
  expect((await readZoom(page)).s).toBeGreaterThan(1.5);
  await dialog.getByRole('button', { name: 'Zurück' }).click();
  await expect(count).toHaveText('1 / 3');
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
});

test('Lightbox-Zoom: der Fokus bleibt auf „Weiter“, die Tasten + − 0 gehen weiter', async ({
  page,
}) => {
  const { dialog, img, cx, cy } = await openFirst(page);
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  await expect(dialog.getByRole('button', { name: 'Weiter' })).toBeFocused();
  await img.dispatchEvent('wheel', { deltaY: -200, clientX: cx, clientY: cy });
  expect((await readZoom(page)).s).toBeGreaterThan(1);
  await expect(dialog.getByRole('button', { name: 'Weiter' })).toBeFocused();
  await page.keyboard.press('+');
  const more = await readZoom(page);
  expect(more.s).toBeGreaterThan(1.5);
  await page.keyboard.press('0');
  expect(await readZoom(page)).toEqual({ s: 1, x: 0, y: 0 });
  await expect(dialog.locator('[data-next]')).toBeVisible();
});

test('Beitragskarte zeigt Foto und Fotoanzahl', async ({ page }) => {
  await page.goto(PREVIEW_URL);
  const card = page.locator('.post-card', { hasText: 'Veinte fotos' });
  await expect(card.locator('.post-card__img')).toBeVisible();
  await expect(card).toContainText('20 Fotos');
});

test('Beitrag ohne Fotos hat keine Galerie', async ({ page }) => {
  await page.goto(PREVIEW_URL + 'entradas/20261126-sin-lugar/');
  await expect(page.locator('.gallery')).toHaveCount(0);
});

test('veröffentlichte Fotos (auch aus GPS- und HEIC-Originalen) haben kein XMP, IPTC und keine Metadaten in den Vorschaubildern', async ({
  page,
  request,
}) => {
  await page.goto(PREVIEW_URL + 'entradas/20261203-gps-y-heic/');
  const links = await page
    .locator('.gallery__link')
    .evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href));
  expect(links).toHaveLength(3); // GPS-Foto, HEIC-Foto, Bewegtfoto
  // große Bilder: EXIF (Kamera) erlaubt, aber nie Standort, XMP oder IPTC
  for (const url of links) {
    const body = await (await request.get(url)).body();
    expect(body.includes(Buffer.from('http://ns.adobe.com/xap', 'latin1')), url).toBe(false);
    expect(body.includes(Buffer.from('Photoshop 3.0', 'latin1')), url).toBe(false);
  }
  // Vorschaubilder: ohne jede Metadaten
  const thumbs = await page
    .locator('.gallery__link img')
    .evaluateAll((els) =>
      els.map((e) => (e as HTMLImageElement).currentSrc || e.getAttribute('src')),
    );
  expect(thumbs.length).toBeGreaterThan(0);
  for (const url of thumbs) {
    const body = await (await request.get(new URL(url!, page.url()).href)).body();
    expect(body.includes(Buffer.from('EXIF', 'latin1')), url!).toBe(false);
    expect(body.includes(Buffer.from('Photoshop 3.0', 'latin1')), url!).toBe(false);
  }
});

test('Lightbox: Kamerafeld hat am Handy eine kleinere Schrift als am Computer', async ({
  page,
}) => {
  await page.goto(EXAMPLE);
  const info = page.locator('dialog[data-lightbox] [data-info]');
  const sizeAt = async (width: number) => {
    await page.setViewportSize({ width, height: 800 });
    await page.locator('.gallery__link').first().click();
    await expect(info).toBeVisible();
    const px = await info.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await page.locator('dialog[data-lightbox] [data-close]').click();
    return px;
  };
  expect(await sizeAt(390)).toBeLessThan(12);
  expect(await sizeAt(1280)).toBeGreaterThan(14);
});

test('Lightbox: Kamera-Kasten (schwarz, weiße Schrift, unter dem Foto, nie breiter), fehlt ohne Angaben', async ({
  page,
  request,
}) => {
  await page.goto(EXAMPLE);
  const dialog = page.locator('dialog[data-lightbox]');
  const info = dialog.locator('[data-info]');
  await page.locator('.gallery__link').first().click();
  await expect(info).toBeVisible();
  // feste Reihenfolge, Mittelpunkt als Trenner, Kleinbild in Klammern
  await expect(info).toHaveText(
    'Apple iPhone 15 Pro · f/1,8 · 1/120 s · ISO 80 · 6,8 mm (24 mm KB)',
  );
  await expect(info).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(info).toHaveCSS('color', 'rgb(255, 255, 255)');
  // eigener Kasten mit schmalem Rand (gleiche weiße Farbe wie der Fotorahmen), außerhalb des Fotorahmens, mit kleinem Abstand darunter,
  // zentriert und nicht breiter als das Foto
  await expect(info).toHaveCSS('border-top-width', '1px');
  await expect(info).toHaveCSS('border-top-color', 'rgb(255, 249, 239)');
  const [frame, box] = await Promise.all([
    dialog.locator('.lightbox__frame').boundingBox(),
    info.boundingBox(),
  ]);
  const gap = box!.y - (frame!.y + frame!.height);
  expect(gap).toBeGreaterThanOrEqual(8);
  expect(gap).toBeLessThanOrEqual(14);
  expect(box!.width).toBeLessThanOrEqual(frame!.width + 1);
  expect(Math.abs(box!.x + box!.width / 2 - (frame!.x + frame!.width / 2))).toBeLessThanOrEqual(2);
  // fehlende Angaben entfallen, die Reihenfolge bleibt
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(info).toHaveText('Google Pixel 8 · f/1,7 · 1/500 s · ISO 50 · 6,9 mm');
  // Foto ohne Kameraangaben: kein leeres schwarzes Feld
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(info).toBeHidden();
  // das große Bild trägt die Kameraangaben, aber weder Seriennummer noch Besitzer
  const large = await page.locator('.gallery__link').first().getAttribute('href');
  const body = await (await request.get(new URL(large!, page.url()).href)).body();
  expect(body.includes(Buffer.from('iPhone 15 Pro', 'latin1'))).toBe(true);
  for (const secret of ['Geheim', 'X1'])
    expect(body.includes(Buffer.from(secret, 'latin1')), secret).toBe(false);
  // Vorschaubilder bleiben ohne Metadaten
  const thumb = await page.locator('.gallery__link img').first().getAttribute('src');
  const thumbBody = await (await request.get(new URL(thumb!, page.url()).href)).body();
  expect(thumbBody.includes(Buffer.from('iPhone', 'latin1'))).toBe(false);
});

test('Lightbox: langer Kamera-Text bricht nur zwischen den Angaben um, Kasten nie breiter als das Foto', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(EXAMPLE);
  // zweites Foto (Hochformat) mit besonders langem Text
  await page.evaluate(() => {
    const link = document.querySelectorAll<HTMLElement>('.gallery__link')[1];
    link.dataset.info =
      'Samsung Galaxy S24 Ultra · f/1,7 · 1/1000 s · ISO 1250 · 6,3 mm (23 mm KB)';
  });
  await page.locator('.gallery__link').nth(1).click();
  const dialog = page.locator('dialog[data-lightbox]');
  const info = dialog.locator('[data-info]');
  await expect(info).toBeVisible();
  const [frame, box] = await Promise.all([
    dialog.locator('.lightbox__frame').boundingBox(),
    info.boundingBox(),
  ]);
  expect(box!.width).toBeLessThanOrEqual(frame!.width + 1);
  // der Text bricht um (mehr als eine Zeile), aber jede Angabe steht ganz in einer Zeile
  const lines = await info.evaluate((el) => {
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
    const parts = [...el.querySelectorAll<HTMLElement>('.lightbox__info-part')];
    return {
      total: Math.round(el.getBoundingClientRect().height / lineHeight),
      parts: parts.map((p) => Math.round(p.getBoundingClientRect().height / lineHeight)),
    };
  });
  expect(lines.total).toBeGreaterThan(1);
  expect(lines.parts).toHaveLength(5);
  expect(lines.parts.every((n) => n === 1)).toBe(true);
  // der Text selbst bleibt unverändert
  await expect(info).toHaveText(
    'Samsung Galaxy S24 Ultra · f/1,7 · 1/1000 s · ISO 1250 · 6,3 mm (23 mm KB)',
  );
});

test('Bildunterschrift: nicht in der Fotoliste, in der Großansicht bei langem Text scrollbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(EXAMPLE);
  // die Fotoliste zeigt keine Bildunterschriften
  await expect(page.locator('.gallery figcaption')).toHaveCount(0);
  const long = Array.from({ length: 200 }, (_, i) => `palabra${i}`).join(' ');
  await page.evaluate((t) => {
    document.querySelectorAll<HTMLElement>('.gallery__link')[0].dataset.caption = t;
  }, long);
  await page.locator('.gallery__link').first().click();
  const dialog = page.locator('dialog[data-lightbox]');
  const caption = dialog.locator('[data-caption]');
  await expect(caption).toBeVisible();
  const stage = (await dialog.locator('[data-stage]').boundingBox())!;
  const m = await caption.evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight }));
  expect(m.scroll).toBeGreaterThan(m.client); // scrollbar
  expect(m.client).toBeLessThanOrEqual(stage.height * 0.3 + 1); // höchstens 30 % der Bühne
  // Scroll-Hinweis: Verlauf unten am Anfang, oben und unten in der Mitte, nur oben am Ende
  const fade = () =>
    caption.evaluate((el) => ({
      top: el.style.getPropertyValue('--fade-top'),
      bottom: el.style.getPropertyValue('--fade-bottom'),
    }));
  expect(await fade()).toEqual({ top: '0px', bottom: '28px' });
  await caption.evaluate((el) => (el.scrollTop = (el.scrollHeight - el.clientHeight) / 2));
  await expect.poll(fade).toEqual({ top: '28px', bottom: '28px' });
  await caption.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(fade).toEqual({ top: '28px', bottom: '0px' });
  await caption.evaluate((el) => (el.scrollTop = 0));
  // das Foto bleibt groß genug und die Kamera-Angaben bleiben sichtbar
  const frame = (await dialog.locator('.lightbox__frame').boundingBox())!;
  expect(frame.height).toBeGreaterThan(200);
  await expect(dialog.locator('[data-info]')).toBeVisible();
  // kurzer Text: kein Scrollen
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  const short = await caption.evaluate((el) => ({
    client: el.clientHeight,
    scroll: el.scrollHeight,
  }));
  expect(short.scroll).toBeLessThanOrEqual(short.client + 1);
  expect(await fade()).toEqual({ top: '0px', bottom: '0px' }); // kurzer Text: kein Verlauf
});

test('Bildunterschrift: Text linksbündig', async ({ page }) => {
  await page.goto(EXAMPLE);
  await page.locator('.gallery__link').nth(2).click();
  const caption = page.locator('dialog[data-lightbox] [data-caption]');
  await expect(caption).toBeVisible();
  await expect(caption).toHaveCSS('text-align', 'left');
});

test('Bildunterschrift: Handy hochkant so breit wie das Foto, kleinere Schrift', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(EXAMPLE);
  await page.locator('.gallery__link').nth(2).click();
  const dialog = page.locator('dialog[data-lightbox]');
  const caption = dialog.locator('[data-caption]');
  await expect(caption).toBeVisible();
  const frame = (await dialog.locator('.lightbox__frame').boundingBox())!;
  const c = (await caption.boundingBox())!;
  expect(Math.abs(c.x - frame.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(c.width - frame.width)).toBeLessThanOrEqual(1);
  await expect(caption).toHaveCSS('font-size', '14.4px');
});

test('Lightbox: Vor-/Zurück-Pfeile stehen auf halber Höhe des Fotos, auch mit langer Bildunterschrift', async ({
  page,
}) => {
  await page.goto(EXAMPLE);
  const long = Array.from({ length: 200 }, (_, i) => `palabra${i}`).join(' ');
  await page.evaluate((t) => {
    document.querySelectorAll<HTMLElement>('.gallery__link')[1].dataset.caption = t;
  }, long);
  const dialog = page.locator('dialog[data-lightbox]');
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(size);
    await page.locator('.gallery__link').first().click();
    // Querformat (kurze Bildunterschrift), dann Hochformat (lange Bildunterschrift), dann ohne Kamera
    for (let i = 0; i < 3; i++) {
      await expect(dialog.locator('[data-count]')).toHaveText(`${i + 1} / 3`);
      await page.waitForTimeout(300);
      const frame = (await dialog.locator('.lightbox__frame').boundingBox())!;
      const prev = (await dialog.locator('[data-prev]').boundingBox())!;
      const next = (await dialog.locator('[data-next]').boundingBox())!;
      const mid = frame.y + frame.height / 2;
      expect(
        Math.abs(prev.y + prev.height / 2 - mid),
        `${size.width} Foto ${i + 1} zurück`,
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs(next.y + next.height / 2 - mid),
        `${size.width} Foto ${i + 1} weiter`,
      ).toBeLessThanOrEqual(2);
      if (i < 2) await dialog.locator('[data-next]').click();
    }
    await dialog.locator('[data-close]').click();
  }
});

test('Lightbox: Vor-/Zurück-Pfeile sind am Handy 32 px, am Computer 48 px (Schließen immer 48 px)', async ({
  page,
}) => {
  await page.goto(EXAMPLE);
  const dialog = page.locator('dialog[data-lightbox]');
  for (const { width, height, nav } of [
    { width: 390, height: 844, nav: 32 },
    { width: 1280, height: 800, nav: 48 },
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('.gallery__link').first().click();
    for (const sel of ['[data-prev]', '[data-next]']) {
      const box = (await dialog.locator(sel).boundingBox())!;
      expect(box.width, `${width} ${sel} Breite`).toBeCloseTo(nav, 0);
      expect(box.height, `${width} ${sel} Höhe`).toBeCloseTo(nav, 0);
    }
    const close = (await dialog.locator('[data-close]').boundingBox())!;
    expect(close.width).toBeCloseTo(48, 0);
    await dialog.locator('[data-close]').click();
  }
});

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('Fotos sind sichtbar und verlinken auf die große Version', async ({ page }) => {
    await page.goto(EXAMPLE);
    await expect(page.locator('.gallery__grid img').first()).toBeVisible();
    await expect(page.locator('.gallery__link').first()).toHaveAttribute('href', /-1600\.webp$/);
  });
});

test.describe('Videos (Clips)', () => {
  const URL = PREVIEW_URL + 'entradas/20261203-gps-y-heic/';

  test('Vorschaukachel mit Laufzeit; Video erst nach dem Antippen, im Fenster, mit Ton', async ({
    page,
  }) => {
    // Nur echte Antworten zählen: Playwright-WebKit meldet für Videoelemente auch Scheinanfragen
    // (Status 0, ohne Header), die den Server nie erreichen.
    const mp4: string[] = [];
    page.on('response', (r) => {
      // Bewegtfotos (-motion.mp4) laden bei Sichtbarkeit von selbst; nur eigene Clips zählen.
      if (/\.mp4(\?|$)/.test(r.url()) && !/-motion\.mp4/.test(r.url()) && r.status() >= 200) {
        mp4.push(r.url());
      }
    });
    await page.goto(URL);
    await page.waitForLoadState('networkidle');
    const tile = page.locator('a[data-clip-item]');
    await expect(tile).toHaveCount(1);
    await expect(tile).toHaveAttribute('href', /\.mp4$/);
    await expect(tile).toHaveAttribute('aria-label', /Testclip.*abspielen, Dauer 0:02/);
    await expect(tile.locator('img')).toHaveAttribute('src', /-poster\.jpg$/);
    await expect(tile.locator('.clip__time')).toHaveText('0:02');
    const dialog = page.locator('dialog[data-lightbox]');
    const video = dialog.locator('video[data-video]');
    await expect(dialog).toBeHidden();
    await expect(video).toHaveAttribute('preload', 'none');
    await expect(video).not.toHaveAttribute('src', /.*/);
    expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
    expect(await video.evaluate((v: HTMLVideoElement) => v.autoplay)).toBe(false);
    // Vor dem Antippen wird die Videodatei nicht geladen.
    expect(mp4).toEqual([]);
    // Nach dem Antippen öffnet sich das Fenster und die Datei wird angefragt
    // (Chromium ohne H.264 kann sie nicht dekodieren, die Anfrage genügt).
    await tile.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-count]')).toHaveText('4 / 4'); // nach den 3 Fotos
    await expect(dialog.locator('[data-img]')).toBeHidden();
    await expect(video).toHaveAttribute('aria-label', /Testclip/);
    await expect(video).toHaveAttribute('src', /\.mp4$/);
    await expect(video).toHaveAttribute('controls', '');
    await expect(dialog.locator('[data-play]')).toBeHidden();
    await expect.poll(() => mp4.length).toBeGreaterThan(0);
    // Schließen gibt die Datei frei und der Fokus kehrt zur Kachel zurück
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(video).not.toHaveAttribute('src', /.*/);
    await expect(tile).toBeFocused();
    // Knopf „Schließen“ funktioniert ebenfalls
    await tile.click();
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await expect(dialog).toBeHidden();
  });

  test('Lightbox blättert nach dem letzten Foto durch alle Videos, dann wieder zum ersten Foto', async ({
    page,
  }) => {
    const mp4: string[] = [];
    page.on('response', (r) => {
      if (/\.mp4(\?|$)/.test(r.url()) && !/-motion\.mp4/.test(r.url()) && r.status() >= 200) {
        mp4.push(r.url());
      }
    });
    await page.goto(TWENTY); // 20 Fotos, 10 Videos
    await page.waitForLoadState('networkidle');
    const dialog = page.locator('dialog[data-lightbox]');
    const count = dialog.locator('[data-count]');
    const video = dialog.locator('video[data-video]');
    await page.locator('.gallery__link').first().click(); // das 20. Foto ist noch verborgen (Mehr anzeigen)
    for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowLeft'); // 1 → 30 → … → 20
    await expect(count).toHaveText('20 / 30');
    await expect(video).toBeHidden();
    // Weiter vom letzten Foto: das erste Video, nur als Standbild (kein Autostart, nichts geladen)
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await expect(count).toHaveText('21 / 30');
    await expect(video).toBeVisible();
    await expect(dialog.locator('[data-img]')).toBeHidden();
    await expect(video).toHaveAttribute('poster', /-poster\.jpg$/);
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await expect(video).not.toHaveAttribute('src', /.*/); // Datei erst nach Play (Firefox/Safari laden sonst vorab)
    await expect(video).not.toHaveAttribute('controls', /.*/);
    await expect(dialog.getByRole('button', { name: 'Video abspielen' })).toBeVisible();
    expect(mp4).toEqual([]);
    // Das Video füllt die Bühne sinnvoll aus und liegt im Fenster
    const box = (await video.boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.width).toBeGreaterThan(100);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    // Nach Play: Datei wird geladen, Bedienelemente erscheinen; Pfeil im Video spult nur (blättert nicht)
    await dialog.getByRole('button', { name: 'Video abspielen' }).click();
    await expect(video).toHaveAttribute('src', /\.mp4$/);
    await expect(video).toHaveAttribute('controls', '');
    await expect.poll(() => mp4.length).toBeGreaterThan(0);
    await video.focus();
    await page.keyboard.press('ArrowRight');
    await expect(count).toHaveText('21 / 30');
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await expect(count).toHaveText('22 / 30');
    for (let i = 23; i <= 30; i++) {
      await dialog.getByRole('button', { name: 'Weiter' }).click();
      await expect(count).toHaveText(`${i} / 30`);
    }
    // Nach dem letzten Video wieder das erste Foto
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await expect(count).toHaveText('1 / 30');
    await expect(dialog.locator('[data-img]')).toBeVisible();
    await expect(video).toBeHidden();
    await expect(video).not.toHaveAttribute('src', /.*/);
    await expect(video).not.toHaveAttribute('controls', /.*/);
    // Zurück vom ersten Foto landet beim letzten Video
    await dialog.getByRole('button', { name: 'Zurück' }).click();
    await expect(count).toHaveText('30 / 30');
    await expect(video).toBeVisible();
  });

  test('Videodatei hat keinen Standort und wird in Teilen abrufbar geliefert', async ({
    page,
    request,
  }) => {
    await page.goto(URL);
    const src = await page.locator('a[data-clip-item]').getAttribute('href');
    const url = new globalThis.URL(src!, page.url()).toString();
    const part = await request.get(url, { headers: { Range: 'bytes=0-99' } });
    expect(part.status()).toBe(206);
    expect((await part.body()).length).toBe(100);
    const body = await (await request.get(url)).body();
    expect(body.includes(Buffer.from([0xa9, 0x78, 0x79, 0x7a]))).toBe(false);
    expect(body.subarray(4, 8).toString('latin1')).toBe('ftyp');
  });

  test.describe('ohne JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('Kachel verlinkt direkt auf das Video, nichts ist gekürzt', async ({ page }) => {
      await page.goto(URL);
      await expect(page.locator('a[data-clip-item][href$=".mp4"]')).toHaveCount(1);
      await page.goto(TWENTY);
      await expect(page.locator('.gallery__grid > li:visible')).toHaveCount(20);
      await expect(page.locator('.videos__grid > li:visible')).toHaveCount(10);
      await expect(page.locator('[data-more-btn]:visible')).toHaveCount(0);
    });
  });
});

test.describe('Videokacheln so groß wie Fotokacheln', () => {
  for (const size of [
    { width: 1280, height: 900 },
    { width: 800, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`${size.width}px: gleiche Breite und Höhe`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(TWENTY);
      const photo = (await page.locator('.gallery__link').first().boundingBox())!;
      const clip = (await page.locator('a[data-clip-item]').first().boundingBox())!;
      expect(Math.abs(photo.width - clip.width)).toBeLessThan(1.5);
      expect(Math.abs(photo.height - clip.height)).toBeLessThan(1.5);
    });
  }
});

test.describe('Mehr anzeigen bei Fotos und Videos', () => {
  const grids = [
    { name: 'Fotos', grid: '.gallery__grid', total: 20, btn: /Mehr anzeigen \(Fotos\)/ },
    { name: 'Videos', grid: '.videos__grid', total: 10, btn: /Mehr anzeigen \(Videos\)/ },
  ];
  // Computer 4 Spalten → 8, mittlere Breite 3 Spalten → 6, Handy 2 Spalten → 4 (immer 2 Reihen)
  const sizes = [
    { width: 1280, height: 900, shown: 8 },
    { width: 800, height: 900, shown: 6 },
    { width: 390, height: 844, shown: 4 },
  ];
  for (const g of grids) {
    for (const size of sizes) {
      test(`${g.name} ${size.width}px: zunächst ${size.shown} sichtbar, Knopf zeigt alle`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.goto(TWENTY);
        const items = page.locator(`${g.grid} > li:visible`);
        const btn = page.getByRole('button', { name: g.btn });
        await expect(items).toHaveCount(size.shown);
        await expect(btn).toHaveAttribute('aria-expanded', 'false');
        await btn.click();
        await expect(items).toHaveCount(g.total);
        const less = page.getByRole('button', { name: /Weniger anzeigen/ }).filter({
          hasText: g.name,
        });
        await expect(less).toHaveAttribute('aria-expanded', 'true');
        await less.click();
        await expect(items).toHaveCount(size.shown);
      });
    }
  }

  test('Fotos und Videos klappen unabhängig voneinander auf', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(TWENTY);
    await page.getByRole('button', { name: /Mehr anzeigen \(Fotos\)/ }).click();
    await expect(page.locator('.gallery__grid > li:visible')).toHaveCount(20);
    await expect(page.locator('.videos__grid > li:visible')).toHaveCount(8);
  });

  test('Kein Knopf, wenn nichts verborgen wäre', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PREVIEW_URL + 'entradas/20261203-gps-y-heic/'); // 3 Fotos, 1 Video
    await expect(page.locator('[data-more-btn]:visible')).toHaveCount(0);
  });

  test('Die Lightbox blättert auch zu verborgenen Fotos', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(TWENTY);
    await page.locator('.gallery__link').first().click();
    await expect(page.locator('[data-count]')).toHaveText('1 / 30');
    await page.keyboard.press('ArrowLeft'); // zurück = letztes (verborgenes) Video
    await expect(page.locator('[data-count]')).toHaveText('30 / 30');
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft'); // über alle Videos zurück
    await expect(page.locator('[data-count]')).toHaveText('20 / 30'); // letztes (verborgenes) Foto
  });
});

test.describe('Bewegtfoto in der Galerie', () => {
  const URL = PREVIEW_URL + 'entradas/20261203-gps-y-heic/';
  // Nur echte Antworten zählen (WebKit meldet Scheinanfragen ohne Status, siehe Clip-Test oben).
  const isMotion = (u: string) => /-motion\.mp4(\?|$)/.test(u);

  test('Schleife ist unsichtbar, stumm und startet erst im Bild; Standbild bleibt Link zur Lightbox', async ({
    page,
  }) => {
    const loaded: string[] = [];
    page.on('response', (r) => {
      if (isMotion(r.url()) && r.status() >= 200) loaded.push(r.url());
    });
    await page.goto(URL);
    const video = page.locator('video[data-motion]');
    await expect(video).toHaveCount(1);
    for (const [attr, value] of [
      ['muted', ''],
      ['loop', ''],
      ['playsinline', ''],
      ['preload', 'none'],
      ['aria-hidden', 'true'],
    ] as const)
      await expect(video, attr).toHaveAttribute(attr, value);
    await expect(video).not.toHaveAttribute('autoplay', /.*/);
    await expect(video).not.toHaveAttribute('controls', /.*/);
    // Standbild ist im selben Link und ist das Bild mit Alt-Text
    await expect(page.locator('a[data-lightbox-item]:has(video[data-motion]) img')).toHaveAttribute(
      'alt',
      /Bewegtfoto/,
    );
    // Beim Hineinscrollen wird die Schleife angefragt (Chromium ohne H.264 kann sie nur nicht abspielen).
    await page.locator('a[data-lightbox-item]:has(video[data-motion])').scrollIntoViewIfNeeded();
    await expect.poll(() => loaded.length).toBeGreaterThan(0);
  });

  test('Großansicht: Bewegung läuft bei jedem Anzeigen einmal, dann Standbild; Tipp aufs Foto spielt erneut', async ({
    page,
  }) => {
    // Abspielen nachbilden (Chromium kann H.264 nicht dekodieren): play() der Lightbox-Bewegung zählt nur
    // mit, das Ende („ended“) löst der Test selbst aus. So prüft der Test die Abfolge in jedem Browser.
    await page.addInitScript(() => {
      const w = window as unknown as { motionPlays: number };
      w.motionPlays = 0;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        if (!this.hasAttribute('data-lightbox-motion')) return play.call(this);
        w.motionPlays++;
        return Promise.resolve();
      };
    });
    const plays = () =>
      page.evaluate(() => (window as unknown as { motionPlays: number }).motionPlays);
    const end = () =>
      page.locator('[data-lightbox-motion]').evaluate((v) => v.dispatchEvent(new Event('ended')));
    await page.goto(URL);
    const motion = page.locator('[data-lightbox-motion]');
    await expect(motion).toBeHidden();
    for (const [attr, value] of [
      ['muted', ''],
      ['playsinline', ''],
      ['preload', 'none'],
      ['aria-hidden', 'true'],
    ] as const)
      await expect(motion, attr).toHaveAttribute(attr, value);
    await expect(motion).not.toHaveAttribute('loop', /.*/);

    await page.locator('a[data-lightbox-item]:has(video[data-motion])').click();
    await expect(page.locator('[data-count]')).toHaveText('3 / 4');
    await expect(motion).toHaveAttribute('src', /-motion\.mp4$/);
    await expect(motion).toHaveAttribute('data-playing', '');
    expect(await plays()).toBe(1);
    // Nach einem Durchlauf: Bewegung blendet aus, das Standbild steht (keine Schleife)
    await end();
    await expect(motion).not.toHaveAttribute('data-playing', /.*/);
    await expect(page.locator('[data-img]')).toBeVisible();
    expect(await plays()).toBe(1);

    // Tipp aufs Foto: noch einmal (schließt die Großansicht nicht)
    await page.locator('[data-img]').click();
    await expect(motion).toHaveAttribute('data-playing', '');
    expect(await plays()).toBe(2);
    await expect(page.locator('[data-lightbox]')).toHaveJSProperty('open', true);

    // Weiterblättern (Video) hält die Bewegung sofort an, zurück spielt sie erneut einmal
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-count]')).toHaveText('4 / 4');
    await expect(motion).toBeHidden();
    await expect(motion).not.toHaveAttribute('data-playing', /.*/);
    await expect(motion).not.toHaveAttribute('src', /.*/);
    await page.keyboard.press('ArrowLeft');
    await expect(motion).toHaveAttribute('data-playing', '');
    expect(await plays()).toBe(3);

    // Ein Foto ohne Bewegung: nichts läuft, ein Tipp spielt nichts
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('[data-count]')).toHaveText('2 / 4');
    await expect(motion).toBeHidden();
    await page.locator('[data-img]').click();
    expect(await plays()).toBe(3);

    // Schließen hält an und gibt die Datei frei
    await page.keyboard.press('Escape');
    await expect(motion).toBeHidden();
    await expect(motion).not.toHaveAttribute('src', /.*/);
  });

  test('Großansicht: Doppeltipp und Tipp auf das gezoomte Foto starten die Bewegung nicht neu, ein einfacher Tipp erst nach kurzer Wartezeit', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { motionPlays: number };
      w.motionPlays = 0;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        if (!this.hasAttribute('data-lightbox-motion')) return play.call(this);
        w.motionPlays++;
        return Promise.resolve();
      };
    });
    const plays = () =>
      page.evaluate(() => (window as unknown as { motionPlays: number }).motionPlays);
    await page.goto(URL);
    await page.locator('a[data-lightbox-item]:has(video[data-motion])').click();
    const motion = page.locator('[data-lightbox-motion]');
    const img = page.locator('[data-img]');
    await expect(motion).toHaveAttribute('data-playing', '');
    expect(await plays()).toBe(1);
    await motion.evaluate((v) => v.dispatchEvent(new Event('ended')));
    await expect(motion).not.toHaveAttribute('data-playing', /.*/);
    // Doppelklick zoomt, die Bewegung startet auch nach der Wartezeit nicht neu
    await img.dblclick();
    await expect(page.locator('[data-lightbox]')).toHaveAttribute('data-zoomed', '');
    await page.waitForTimeout(600);
    expect(await plays()).toBe(1);
    // Ein Tipp auf das gezoomte Foto startet sie ebenfalls nicht
    await img.click();
    await page.waitForTimeout(600);
    expect(await plays()).toBe(1);
    // Zurück auf 1-fach: ein einfacher Tipp spielt sie nach der kurzen Wartezeit erneut
    await page.keyboard.press('0');
    await img.click();
    await expect.poll(plays).toBe(2);
  });

  test.describe('„Bewegung reduzieren“', () => {
    test.use({ reducedMotion: 'reduce' });
    test('lädt und zeigt keine Schleife, nur das Standbild', async ({ page }) => {
      const loaded: string[] = [];
      page.on('response', (r) => {
        if (isMotion(r.url()) && r.status() >= 200) loaded.push(r.url());
      });
      await page.goto(URL);
      await page.locator('a[data-lightbox-item]:has(video[data-motion])').scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      expect(loaded).toEqual([]);
      await expect(page.locator('video[data-motion]')).not.toHaveAttribute('data-playing', /.*/);
    });
    test('Großansicht zeigt nur das Standbild und lädt keine Bewegung', async ({ page }) => {
      const loaded: string[] = [];
      page.on('response', (r) => {
        if (isMotion(r.url()) && r.status() >= 200) loaded.push(r.url());
      });
      await page.goto(URL);
      await page.locator('a[data-lightbox-item]:has(video[data-motion])').click();
      await expect(page.locator('[data-img]')).toBeVisible();
      await page.locator('[data-img]').click();
      await page.waitForTimeout(500);
      expect(loaded).toEqual([]);
      await expect(page.locator('[data-lightbox-motion]')).toBeHidden();
      await expect(page.locator('[data-lightbox-motion]')).not.toHaveAttribute('src', /.*/);
    });
  });

  test.describe('ohne JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('nur das Standbild ist sichtbar', async ({ page }) => {
      await page.goto(URL);
      await expect(page.locator('video[data-motion]')).not.toHaveAttribute('data-playing', /.*/);
      await expect(page.locator('.gallery__grid img').nth(2)).toBeVisible();
    });
  });
});

test('Lightbox: Handy quer – Foto nutzt fast die ganze Höhe, Bildunterschrift steht daneben, kein Schrumpfen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(EXAMPLE);
  await page.evaluate(() => {
    // langer Kamera-Text bei allen Fotos (der Fall, der das Hochformat-Foto früher auf ~120 px schrumpfen ließ)
    document.querySelectorAll<HTMLElement>('.gallery__link').forEach((l) => {
      l.dataset.info = 'Samsung Galaxy S24 Ultra · f/1,7 · 1/1000 s · ISO 1250 · 6,3 mm (23 mm KB)';
    });
  });
  const dialog = page.locator('dialog[data-lightbox]');
  const frame = dialog.locator('.lightbox__frame');
  const info = dialog.locator('[data-info]');
  await page.locator('.gallery__link').nth(1).click(); // Hochformat-Foto
  await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  await page.waitForTimeout(300);
  const portraitUpright = (await frame.boundingBox())!;

  // Handy drehen, während die Großansicht offen ist
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  const f = (await frame.boundingBox())!;
  const i = (await info.boundingBox())!;
  // Foto füllt fast die Höhe (Bildschirm 390 px) und ist nicht auf wenige Pixel geschrumpft
  expect(f.height).toBeGreaterThanOrEqual(300);
  expect(f.width).toBeGreaterThanOrEqual(220);
  // Kasten bricht nicht in Buchstabenhäppchen (alle Angaben jeweils in einer Zeile, höchstens 3 Zeilen)
  const lines = await info.evaluate((el) => {
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
    return {
      total: Math.round(el.getBoundingClientRect().height / lineHeight),
      parts: [...el.querySelectorAll<HTMLElement>('.lightbox__info-part')].map((p) =>
        Math.round(p.getBoundingClientRect().height / lineHeight),
      ),
    };
  });
  expect(lines.total).toBeLessThanOrEqual(3);
  expect(lines.parts.every((n) => n === 1)).toBe(true);
  expect(i.width).toBeLessThanOrEqual(f.width + 1);
  // alles bleibt im Bildschirm
  expect(f.y).toBeGreaterThanOrEqual(0);
  expect(i.y + i.height).toBeLessThanOrEqual(390);
  // Zähler und Schließen-Knopf schweben über dem Foto statt eine eigene Zeile zu belegen
  expect(f.y).toBeLessThanOrEqual(12);
  expect(portraitUpright.width).toBeGreaterThan(f.width); // hochkant ist das Hochformat-Foto breiter (Breite begrenzt)

  // Querformat-Foto mit Bildunterschrift: Unterschrift rechts neben dem Foto, nicht darunter
  await dialog.locator('[data-next]').click();
  await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
  await page.waitForTimeout(300);
  const wide = (await frame.boundingBox())!;
  const caption = (await dialog.locator('[data-caption]').boundingBox())!;
  expect(wide.height).toBeGreaterThanOrEqual(300);
  expect(caption.x).toBeGreaterThanOrEqual(wide.x + wide.width);
  // größer als hochkant (dort ist das Querformat-Foto durch die Breite begrenzt)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const wideUpright = (await frame.boundingBox())!;
  expect(wide.width).toBeGreaterThan(wideUpright.width * 1.15);
  // wieder hochkant: Bildunterschrift steht darunter
  const captionUpright = (await dialog.locator('[data-caption]').boundingBox())!;
  expect(captionUpright.y).toBeGreaterThanOrEqual(wideUpright.y + wideUpright.height);
});

/** Vollbild-API und Zeigergerät nachgebildet: unabhängig vom Browser (WebKit kennt sie am iPhone nicht). */
async function fakeFullscreen(
  page: import('@playwright/test').Page,
  { coarse, supported = true }: { coarse: boolean; supported?: boolean },
) {
  await page.addInitScript(
    ({ coarse, supported }) => {
      const w = window as unknown as { __fs: { el: Element | null; calls: number } };
      w.__fs = { el: null, calls: 0 };
      Object.defineProperty(document, 'fullscreenEnabled', {
        value: supported,
        configurable: true,
      });
      Object.defineProperty(document, 'fullscreenElement', {
        get: () => w.__fs.el,
        configurable: true,
      });
      if (supported) {
        Element.prototype.requestFullscreen = function () {
          w.__fs.el = this;
          w.__fs.calls++;
          document.dispatchEvent(new Event('fullscreenchange'));
          return Promise.resolve();
        };
        document.exitFullscreen = () => {
          w.__fs.el = null;
          document.dispatchEvent(new Event('fullscreenchange'));
          return Promise.resolve();
        };
      }
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q: string) =>
        q.includes('pointer: coarse')
          ? ({
              matches: coarse,
              media: q,
              addEventListener() {},
              removeEventListener() {},
            } as never)
          : real(q);
    },
    { coarse, supported },
  );
}
const fsState = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __fs: { el: Element | null; calls: number } };
    return { active: w.__fs.el != null, calls: w.__fs.calls };
  });

test.describe('Vollbild (nachgebildete API)', () => {
  // WebKit mit iPhone- oder iPad-Emulation hat die Vollbild-API für Elemente nicht (wie ein echtes iPhone)
  // und entfernt auch die nachgebildete wieder; dort gilt nur der Test „ohne Vollbild-Unterstützung“ unten.
  test.use({ autoFullscreen: true });
  test.beforeEach(({}, testInfo) => {
    test.skip(
      ['mobile-safari', 'ipad'].includes(testInfo.project.name),
      'iPhone-/iPad-WebKit: keine Vollbild-API',
    );
  });

  test('Lightbox: am Touchgerät startet das Vollbild automatisch und endet mit dem Schließen', async ({
    page,
  }) => {
    await fakeFullscreen(page, { coarse: true });
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    const button = dialog.locator('[data-fullscreen]');
    await page.locator('.gallery__link').first().click();
    expect(await fsState(page)).toEqual({ active: true, calls: 1 });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    // Blättern startet es nicht erneut
    await dialog.locator('[data-next]').click();
    expect((await fsState(page)).calls).toBe(1);
    await dialog.locator('[data-close]').click();
    await expect.poll(async () => (await fsState(page)).active).toBe(false);
    // nächstes Öffnen: wieder Vollbild
    await page.locator('.gallery__link').first().click();
    expect(await fsState(page)).toEqual({ active: true, calls: 2 });
  });

  test('Lightbox: Vollbild per Knopf beenden gilt für die Sitzung, per Knopf wieder einschalten', async ({
    page,
  }) => {
    await fakeFullscreen(page, { coarse: true });
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    const button = dialog.locator('[data-fullscreen]');
    await page.locator('.gallery__link').first().click();
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    expect((await fsState(page)).active).toBe(false);
    await dialog.locator('[data-close]').click();
    // Wahl bleibt: kein Vollbild beim nächsten Öffnen
    await page.locator('.gallery__link').first().click();
    expect((await fsState(page)).active).toBe(false);
    // und auch nach dem Neuladen derselben Sitzung
    await page.reload();
    await page.locator('.gallery__link').first().click();
    expect((await fsState(page)).active).toBe(false);
    // wieder einschalten: gilt ab jetzt wieder automatisch
    await button.click();
    expect((await fsState(page)).active).toBe(true);
    await dialog.locator('[data-close]').click();
    await page.locator('.gallery__link').first().click();
    expect((await fsState(page)).active).toBe(true);
  });

  test('Lightbox: Vollbild vom Browser beendet (Wischgeste) wird gemerkt, Großansicht bleibt offen', async ({
    page,
  }) => {
    await fakeFullscreen(page, { coarse: true });
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    await page.locator('.gallery__link').first().click();
    expect((await fsState(page)).active).toBe(true);
    await page.evaluate(() => document.exitFullscreen());
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-fullscreen]')).toHaveAttribute('aria-pressed', 'false');
    await dialog.locator('[data-close]').click();
    await page.locator('.gallery__link').first().click();
    expect((await fsState(page)).active).toBe(false);
  });

  test('Lightbox: am Computer kein automatisches Vollbild, aber der Knopf geht', async ({
    page,
  }) => {
    await fakeFullscreen(page, { coarse: false });
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    await page.locator('.gallery__link').first().click();
    expect((await fsState(page)).active).toBe(false);
    await dialog.locator('[data-fullscreen]').click();
    expect((await fsState(page)).active).toBe(true);
  });
});

test('Lightbox: ohne Vollbild-Unterstützung (z. B. iPhone) gibt es den Knopf nicht', async ({
  page,
}) => {
  await fakeFullscreen(page, { coarse: true, supported: false });
  await page.goto(EXAMPLE);
  await page.locator('.gallery__link').first().click();
  await expect(page.locator('dialog[data-lightbox]')).toBeVisible();
  await expect(page.locator('dialog[data-lightbox] [data-fullscreen]')).toBeHidden();
});

test('Lightbox: Tipp knapp neben Vor/Zurück schließt nicht, weiter weg im Dunkeln schon', async ({
  page,
}) => {
  // Handy hochkant und quer: Die Pfeile sitzen am Bildschirmrand, ein Fehltipp daneben darf nichts schließen
  for (const size of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    await page.locator('.gallery__link').nth(1).click();
    await expect(dialog).toBeVisible();
    const next = (await dialog.locator('[data-next]').boundingBox())!;
    const edge = size.width - 3; // Randstreifen rechts, dort liegt kein Foto
    const y = next.y + next.height / 2;
    // knapp unter und über dem Pfeil: nichts passiert
    await page.mouse.click(edge, next.y + next.height + 30);
    await page.mouse.click(edge, next.y - 30);
    await expect(dialog).toBeVisible();
    // weit genug weg vom Pfeil im dunklen Bereich: schließt
    await page.mouse.click(edge, y > size.height / 2 ? 90 : size.height - 20);
    await expect(dialog).toBeHidden();
  }
});

test.describe('Lightbox: Tipp-Kreis (50 px) um Vor/Zurück am Touchgerät', () => {
  test.use({ hasTouch: true });
  const SIZES = [
    { name: 'hochkant', width: 390, height: 844 },
    { name: 'quer', width: 844, height: 390 },
  ];

  /** Öffnet das zweite Foto (2 / 3) und liefert die Mitten der Pfeile. */
  async function openSecond(page: import('@playwright/test').Page, size: (typeof SIZES)[number]) {
    await page.setViewportSize(size);
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    // Öffnen per Klick (auch mit Touch-Kontext löst das den Link aus)
    await page.locator('.gallery__link').nth(1).click();
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
    // Pfeilmitten bei jedem Aufruf neu messen: --nav-top richtet sich nach dem jeweiligen Foto
    const mid = async (sel: string) => {
      const b = (await dialog.locator(sel).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, half: b.width / 2 };
    };
    return {
      dialog,
      prev: () => mid('[data-prev]'),
      next: () => mid('[data-next]'),
    };
  }

  for (const size of SIZES) {
    test(`${size.name}: Tipp 40 px neben der Pfeilmitte blättert, 60 px daneben nicht`, async ({
      page,
    }) => {
      const { dialog, prev, next } = await openSecond(page, size);
      const count = dialog.locator('[data-count]');
      // 40 px zur Bildmitte hin: auf dem Foto, nicht auf dem Pfeil (hochkant 32 px, quer 48 px groß, also halb 16 bzw. 24 px)
      let n = await next();
      expect(n.half).toBeLessThan(40);
      await page.touchscreen.tap(n.x - 40, n.y);
      await expect(count).toHaveText('3 / 3');
      let p = await prev();
      await page.touchscreen.tap(p.x + 40, p.y);
      await expect(count).toHaveText('2 / 3');
      // 60 px daneben: nichts passiert (die Großansicht bleibt offen, die Schutzzone schließt nicht)
      n = await next();
      await page.touchscreen.tap(n.x - 60, n.y);
      p = await prev();
      await page.touchscreen.tap(p.x + 60, p.y);
      await page.waitForTimeout(500);
      await expect(count).toHaveText('2 / 3');
      await expect(dialog).toBeVisible();
    });

    test(`${size.name}: Doppeltipp im Kreis blättert zweimal und zoomt nicht`, async ({ page }) => {
      const { dialog, next } = await openSecond(page, size);
      let n = await next();
      await page.touchscreen.tap(n.x - 40, n.y);
      await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
      n = await next(); // das nächste Foto kann die Pfeile verschieben
      await page.touchscreen.tap(n.x - 40, n.y);
      await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
      expect((await readZoom(page)).s).toBe(1);
    });
  }

  test('Wischen, das im Kreis beginnt, blättert genau einmal', async ({ page }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    const next = await nextAt();
    const img = dialog.locator('[data-img]');
    // Wischen nach links endet im Kreis; der folgende Klick darf nicht noch einmal blättern
    await img.evaluate(
      (el, [x, y]) => {
        const fire = (type: string, cx: number) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 3,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: y,
              bubbles: true,
            }),
          );
        fire('pointerdown', x + 40);
        fire('pointermove', x + 10);
        fire('pointerup', x - 20);
        el.dispatchEvent(
          new MouseEvent('click', { clientX: x - 20, clientY: y, detail: 1, bubbles: true }),
        );
      },
      [next.x, next.y],
    );
    await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
  });

  test('gezoomt verschiebt ein Ziehen im Kreis das Foto und blättert nicht', async ({ page }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    const next = await nextAt();
    const img = dialog.locator('[data-img]');
    const box = (await img.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Doppeltipp in der Fotomitte zoomt
    await page.touchscreen.tap(cx, cy);
    await page.touchscreen.tap(cx, cy);
    await expect.poll(async () => (await readZoom(page)).s).toBeGreaterThan(1);
    const before = await readZoom(page);
    await img.evaluate(
      (el, [x, y]) => {
        const fire = (type: string, cx: number) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 4,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: y,
              bubbles: true,
            }),
          );
        fire('pointerdown', x - 80);
        fire('pointermove', x - 55);
        fire('pointermove', x - 30);
        fire('pointerup', x - 30);
        el.dispatchEvent(
          new MouseEvent('click', { clientX: x - 30, clientY: y, detail: 1, bubbles: true }),
        );
      },
      [next.x, next.y],
    );
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
    expect((await readZoom(page)).x).not.toBe(before.x);
  });

  test('Maus am Computer: Klick 40 px neben dem Pfeil blättert nicht', async ({ browser }) => {
    const context = await browser.newContext({
      hasTouch: false,
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(EXAMPLE);
    const dialog = page.locator('dialog[data-lightbox]');
    await page.locator('.gallery__link').nth(1).click();
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
    const b = (await dialog.locator('[data-next]').boundingBox())!;
    await page.mouse.click(b.x + b.width / 2 - 40, b.y + b.height / 2);
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
    await context.close();
  });

  test('gezoomt: kurzes Verschieben (6 px) im Kreis blättert nicht und behält den Zoom', async ({
    page,
  }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    const next = await nextAt();
    const img = dialog.locator('[data-img]');
    const box = (await img.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(async () => (await readZoom(page)).s).toBeGreaterThan(1);
    await img.evaluate(
      (el, [x, y]) => {
        const fire = (type: string, cx: number) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 5,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: y,
              bubbles: true,
            }),
          );
        fire('pointerdown', x - 30);
        fire('pointermove', x - 36);
        fire('pointerup', x - 36);
        el.dispatchEvent(
          new MouseEvent('click', { clientX: x - 36, clientY: y, detail: 1, bubbles: true }),
        );
      },
      [next.x, next.y],
    );
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
    expect((await readZoom(page)).s).toBeGreaterThan(1);
  });

  test('Wischen ohne nachfolgenden Klick verschluckt den nächsten Kreis-Tipp nicht', async ({
    page,
  }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    const stage = dialog.locator('[data-stage]');
    // Wischen nach links (blättert 2 → 3), der Browser schickt keinen Klick hinterher
    await stage.dispatchEvent('pointerdown', {
      pointerType: 'touch',
      clientX: 300,
      clientY: 400,
      isPrimary: true,
    });
    await stage.dispatchEvent('pointerup', {
      pointerType: 'touch',
      clientX: 80,
      clientY: 410,
      isPrimary: true,
    });
    await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
    const n = await nextAt();
    await page.touchscreen.tap(n.x - 40, n.y); // sofort danach: 3 → 1
    await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  });

  test('Doppeltipp zählt nicht über das Blättern hinweg (Tipp, Kreis-Tipp, Tipp an gleicher Stelle: kein Zoom)', async ({
    page,
  }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    const n = await nextAt();
    // Alles synchron in einem Durchlauf (weit unter 350 ms) und der erste und letzte Tipp an denselben
    // Koordinaten, knapp außerhalb des Kreises (55 px): ohne Zurücksetzen von lastTap zoomte der letzte
    await dialog.locator('[data-img]').evaluate(
      (el, [x, y]) => {
        const fire = (type: string, cx: number) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 8,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: y,
              bubbles: true,
            }),
          );
        const tap = (cx: number) => {
          fire('pointerdown', cx);
          fire('pointerup', cx);
          el.dispatchEvent(
            new MouseEvent('click', { clientX: cx, clientY: y, detail: 1, bubbles: true }),
          );
        };
        tap(x - 55); // einfacher Tipp aufs Foto (merkt sich lastTap)
        tap(x - 40); // Kreis-Tipp: blättert 2 → 3
        tap(x - 55); // Tipp aufs neue Foto an gleicher Stelle
      },
      [n.x, n.y],
    );
    await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
    await page.waitForTimeout(500);
    expect((await readZoom(page)).s).toBe(1);
  });

  test('ungezoomt: Ziehen (30 px), das kein Wischen ist, blättert mit nachfolgendem Klick im Kreis nicht', async ({
    page,
  }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    const n = await nextAt();
    await dialog.locator('[data-img]').evaluate(
      (el, [x, y]) => {
        const fire = (type: string, cx: number) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 9,
              pointerType: 'touch',
              isPrimary: true,
              clientX: cx,
              clientY: y,
              bubbles: true,
            }),
          );
        fire('pointerdown', x - 10);
        fire('pointermove', x - 25);
        fire('pointerup', x - 40);
        el.dispatchEvent(
          new MouseEvent('click', { clientX: x - 40, clientY: y, detail: 1, bubbles: true }),
        );
      },
      [n.x, n.y],
    );
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  });

  test('Handy quer: Tipp auf die Bildunterschrift im Kreis um „Weiter“ blättert nicht', async ({
    page,
  }) => {
    await page.setViewportSize(SIZES[1]);
    await page.goto(EXAMPLE);
    // lange Bildunterschrift, damit sie hoch genug ist und neben dem Foto bis zum Pfeil reicht
    const long = Array.from({ length: 200 }, (_, i) => `palabra${i}`).join(' ');
    await page.evaluate((t) => {
      document.querySelectorAll<HTMLElement>('.gallery__link')[0].dataset.caption = t;
    }, long);
    const dialog = page.locator('dialog[data-lightbox]');
    await page.locator('.gallery__link').first().click();
    await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
    const caption = dialog.locator('[data-caption]');
    await expect(caption).toBeVisible();
    const c = (await caption.boundingBox())!;
    const b = (await dialog.locator('[data-next]').boundingBox())!;
    const px = b.x + b.width / 2 - 40;
    const py = b.y + b.height / 2;
    // der Tippunkt liegt 40 px neben der Pfeilmitte (im Kreis, nicht auf dem Pfeil) und in der Bildunterschrift
    expect(b.width / 2).toBeLessThan(40);
    expect(px).toBeGreaterThanOrEqual(c.x);
    expect(px).toBeLessThanOrEqual(c.x + c.width);
    expect(py).toBeGreaterThanOrEqual(c.y);
    expect(py).toBeLessThanOrEqual(c.y + c.height);
    await page.touchscreen.tap(px, py);
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('1 / 3');
  });

  test('ungezoomt: kurzes Ziehen (20 px) auf dem dunklen Hintergrund schließt wie bisher', async ({
    page,
  }) => {
    const { dialog } = await openSecond(page, SIZES[0]);
    await dialog.locator('[data-stage]').evaluate((el) => {
      const fire = (type: string, x: number) =>
        el.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 11,
            pointerType: 'touch',
            isPrimary: true,
            clientX: x,
            clientY: 20,
            bubbles: true,
          }),
        );
      fire('pointerdown', 200);
      fire('pointermove', 210);
      fire('pointermove', 220);
      fire('pointerup', 220);
      el.dispatchEvent(
        new MouseEvent('click', { clientX: 220, clientY: 20, detail: 1, bubbles: true }),
      );
    });
    await expect(dialog).toBeHidden();
  });

  for (const size of SIZES) {
    test(`${size.name}: gezoomt blättert ein Tipp im Kreis nicht, der Zoom bleibt; Doppeltipp dort zoomt aus`, async ({
      page,
    }) => {
      const { dialog, next: nextAt } = await openSecond(page, size);
      const img = dialog.locator('[data-img]');
      const box = (await img.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(async () => (await readZoom(page)).s).toBeGreaterThan(1);
      const n = await nextAt();
      // Einzelner Tipp 40 px neben der Pfeilmitte (ungezoomt würde er blättern)
      await page.touchscreen.tap(n.x - 40, n.y);
      await page.waitForTimeout(500); // länger als das Doppeltipp-Fenster
      await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
      expect((await readZoom(page)).s).toBeGreaterThan(1);
      // Doppeltipp an derselben Stelle zoomt aus und blättert nicht (Doppeltipp gilt nur auf dem Foto;
      // hochkant liegt der Punkt darauf, quer neben dem Foto, dann in der Fotomitte)
      const onPhoto = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.matches('[data-img]') ?? false,
        [n.x - 40, n.y],
      );
      if (size.name === 'hochkant') expect(onPhoto).toBe(true);
      const dt = onPhoto
        ? { x: n.x - 40, y: n.y }
        : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.touchscreen.tap(dt.x, dt.y);
      await page.touchscreen.tap(dt.x, dt.y);
      await expect.poll(async () => (await readZoom(page)).s).toBe(1);
      await page.waitForTimeout(500);
      await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
      // Der Pfeil selbst blättert gezoomt weiter (und setzt den Zoom zurück)
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(async () => (await readZoom(page)).s).toBeGreaterThan(1);
      await dialog.locator('[data-next]').tap();
      await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
      expect((await readZoom(page)).s).toBe(1);
    });
  }

  test('Eingabeart gilt nur für eine Sitzung: nach Schließen und Öffnen blättert ein Klick ohne Zeiger nicht', async ({
    page,
  }) => {
    const { dialog, next: nextAt } = await openSecond(page, SIZES[0]);
    let n = await nextAt();
    await page.touchscreen.tap(n.x - 40, n.y); // Touch-Tipp im Kreis: 2 → 3
    await expect(dialog.locator('[data-count]')).toHaveText('3 / 3');
    await dialog.evaluate((el: HTMLDialogElement) => el.close());
    await expect(dialog).toBeHidden();
    // Öffnen ohne Zeiger-Ereignis (kein pointerdown)
    await page
      .locator('.gallery__link')
      .nth(1)
      .evaluate((el) => (el as HTMLElement).click());
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
    n = await nextAt();
    await dialog
      .locator('[data-img]')
      .evaluate(
        (el, [x, y]) =>
          el.dispatchEvent(
            new MouseEvent('click', { clientX: x - 40, clientY: y, detail: 1, bubbles: true }),
          ),
        [n.x, n.y],
      );
    await page.waitForTimeout(500);
    await expect(dialog.locator('[data-count]')).toHaveText('2 / 3');
  });

  test.describe('mit Video und Bewegtfoto', () => {
    const URL = PREVIEW_URL + 'entradas/20261203-gps-y-heic/'; // 3 Fotos (das 3. mit Bewegung), 1 Video
    const at = async (page: import('@playwright/test').Page, x: number, y: number, sel: string) =>
      page.evaluate(([px, py, s]) => document.elementFromPoint(px, py)?.matches(s) ?? false, [
        x,
        y,
        sel,
      ] as const);
    const mid = async (page: import('@playwright/test').Page, sel: string) => {
      const b = (await page.locator(`dialog[data-lightbox] ${sel}`).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };

    test('Tipp im Kreis auf ein Bewegtfoto blättert und spielt die Bewegung nicht erneut', async ({
      page,
    }) => {
      // Abspielen zählen statt dekodieren (wie im Bewegtfoto-Test oben)
      await page.addInitScript(() => {
        const w = window as unknown as { motionPlays: number };
        w.motionPlays = 0;
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
          if (!this.hasAttribute('data-lightbox-motion')) return play.call(this);
          w.motionPlays++;
          return Promise.resolve();
        };
      });
      const plays = () =>
        page.evaluate(() => (window as unknown as { motionPlays: number }).motionPlays);
      await page.setViewportSize(SIZES[0]);
      await page.goto(URL);
      const dialog = page.locator('dialog[data-lightbox]');
      await page.locator('a[data-lightbox-item]:has(video[data-motion])').click();
      await expect(dialog.locator('[data-count]')).toHaveText('3 / 4');
      const motion = dialog.locator('[data-lightbox-motion]');
      await expect(motion).toHaveAttribute('data-playing', '');
      await motion.evaluate((v) => v.dispatchEvent(new Event('ended')));
      await expect(motion).not.toHaveAttribute('data-playing', /.*/);
      expect(await plays()).toBe(1);
      // 40 px neben der Mitte von „Zurück“: im Kreis und auf dem Foto (ohne Kreis spielte der Tipp die Bewegung)
      const p = await mid(page, '[data-prev]');
      expect(await at(page, p.x + 40, p.y, '[data-img]')).toBe(true);
      await page.touchscreen.tap(p.x + 40, p.y);
      await expect(dialog.locator('[data-count]')).toHaveText('2 / 4');
      await page.waitForTimeout(600); // länger als die Wartezeit vor dem erneuten Abspielen
      expect(await plays()).toBe(1);
      await expect(motion).toBeHidden();
    });

    test('Tipp im Kreis auf ein Video blättert, als Standbild und bei laufendem Player', async ({
      page,
    }) => {
      await page.setViewportSize(SIZES[0]);
      await page.goto(URL);
      const dialog = page.locator('dialog[data-lightbox]');
      const count = dialog.locator('[data-count]');
      const video = dialog.locator('video[data-video]');
      // Standbild mit Play-Knopf (über Weiter erreicht): ein Tipp im Kreis um „Zurück“ auf dem Video blättert
      await page.locator('.gallery__link').nth(2).click();
      await expect(count).toHaveText('3 / 4');
      await dialog.locator('[data-next]').tap();
      await expect(count).toHaveText('4 / 4');
      await expect(dialog.locator('[data-play]')).toBeVisible();
      let p = await mid(page, '[data-prev]');
      expect(await at(page, p.x + 40, p.y, '[data-video]')).toBe(true);
      await page.touchscreen.tap(p.x + 40, p.y);
      await expect(count).toHaveText('3 / 4');
      await expect(video).toBeHidden();
      // Laufender Player (Kachel angetippt: Bedienelemente an): ebenso, das Video wird angehalten und freigegeben
      await dialog.evaluate((el: HTMLDialogElement) => el.close());
      await page.locator('a[data-clip-item]').click();
      await expect(count).toHaveText('4 / 4');
      await expect(video).toHaveAttribute('controls', '');
      p = await mid(page, '[data-prev]');
      expect(await at(page, p.x + 40, p.y, '[data-video]')).toBe(true);
      await page.touchscreen.tap(p.x + 40, p.y);
      await expect(count).toHaveText('3 / 4');
      await expect(video).not.toHaveAttribute('src', /.*/);
    });
  });
});
