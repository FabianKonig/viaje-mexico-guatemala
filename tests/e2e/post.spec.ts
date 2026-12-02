import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { test, expect, expectNoProblems, PREVIEW_URL, ROOT_URL } from './fixtures';

interface Seg {
  lang: 'es' | 'de';
  text: string;
  de?: string;
}

function postsIn(contentDir: string, baseUrl: string) {
  const dir = path.join(contentDir, 'posts');
  const all = fs.readdirSync(dir).map((slug) => {
    const index = fs.readFileSync(path.join(dir, slug, 'index.md'), 'utf8');
    const fm = YAML.parse(index.split(/^---$/m)[1]);
    return { slug, fm };
  });
  // Noch nicht freigegebene Beiträge (`hidden: true`) gibt es auf der Seite nicht.
  return all
    .filter(({ fm }) => fm.hidden !== true)
    .map(({ slug, fm }) => {
      return {
        slug,
        url: `${baseUrl}entradas/${slug}/`,
        original: fs.readFileSync(path.join(dir, slug, 'original.md'), 'utf8'),
        segments: fm.translation.segments as Seg[],
        title: fm.title as string,
      };
    });
}

const ALL = [...postsIn('content', ROOT_URL), ...postsIn('tests/fixtures/content', PREVIEW_URL)];

for (const post of ALL) {
  test(`Originaltreue: ${post.slug}`, async ({ page }) => {
    await page.goto(post.url);
    // Kachel „Original“ ist byte-gleich zur Quelldatei
    const shown = await page.locator('[data-original]').evaluate((el) => el.textContent);
    // Der Browser normalisiert beim Einlesen des HTML Zeilenenden (CRLF → LF).
    expect(shown).toBe(post.original.replace(/\r\n?/g, '\n'));
    const hasSpanish = post.segments.some((s) => s.lang === 'es');
    const translation = page.locator('[data-translation]');
    if (hasSpanish) {
      // Etikett und Überschrift der Original-Kachel
      await expect(page.getByText('Mi español, sin corregir')).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: 'Original' })).toBeVisible();
    } else {
      // rein deutsch: nur eine Kachel, ohne Etikett, Überschrift und Übersetzung
      await expect(page.getByText('Mi español, sin corregir')).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 2, name: 'Original' })).toHaveCount(0);
      await expect(translation).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Übersetzung/ })).toHaveCount(0);
      return;
    }
    // deutsche Passagen stehen unverändert in der Übersetzung, spanische sind übersetzt
    const kept = await translation.locator('[data-lang="de"]').allTextContents();
    const translated = await translation.locator('[data-lang="es"]').allTextContents();
    expect(kept).toEqual(post.segments.filter((s) => s.lang === 'de').map((s) => s.text));
    expect(translated).toEqual(post.segments.filter((s) => s.lang === 'es').map((s) => s.de));
    // spanischer Originaltext taucht nicht in der Übersetzung auf
    const translationText = (await translation.textContent()) ?? '';
    for (const s of post.segments.filter((s) => s.lang === 'es'))
      expect(translationText).not.toContain(s.text);
  });
}

test('Beitragsseite: Titel, Ort und Tag, Zurück-Link, keine Fehler', async ({ page, problems }) => {
  await page.goto('./');
  await page.locator('.post-card h3 a').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.post__meta')).toContainText(/Tag \d+/);
  await expect(page.locator('.avatar')).toBeVisible();
  const back = page.getByRole('link', { name: 'Alle Beiträge' });
  await expect(back).toBeVisible();
  await page.waitForLoadState('networkidle');
  expectNoProblems(problems);
  await back.click();
  await expect(page).toHaveURL(/#entradas$/);
});

test('Übersetzungsschalter blendet aus und ein (Maus und Tastatur)', async ({ page }) => {
  await page.goto(ALL[0].url);
  const btn = page.getByRole('button', { name: 'Übersetzung ausblenden' });
  const panel = page.locator('[data-translation]');
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  await btn.click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Übersetzung einblenden' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await page.getByRole('button', { name: 'Übersetzung einblenden' }).focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Space');
  await expect(panel).toBeHidden();
});

test('Original links, Übersetzung rechts am Computer; untereinander am Handy', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(ALL[0].url);
  let o = (await page.locator('.tile').first().boundingBox())!;
  let t = (await page.locator('[data-translation]').boundingBox())!;
  expect(o.x).toBeLessThan(t.x);
  await page.setViewportSize({ width: 390, height: 844 });
  o = (await page.locator('.tile').first().boundingBox())!;
  t = (await page.locator('[data-translation]').boundingBox())!;
  expect(t.y).toBeGreaterThan(o.y + o.height - 1);
});

test('Leerzeilen im Original ergeben nur einen kleinen Absatzabstand (Text bleibt byte-gleich)', async ({
  page,
}) => {
  await page.goto(PREVIEW_URL + 'entradas/20261128-leerzeilen/');
  const gaps = page.locator('[data-original] .para-gap');
  expect(await gaps.count()).toBeGreaterThanOrEqual(2);
  const lineHeight = await page
    .locator('[data-original]')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) * 1.65);
  for (const box of await gaps.evaluateAll((els) =>
    els.map((e) => e.getBoundingClientRect().height),
  )) {
    expect(box).toBeGreaterThan(4);
    expect(box).toBeLessThan(lineHeight * 0.6); // deutlich kleiner als eine ganze Leerzeile
  }
  // Gesamthöhe: 4 Textzeilen plus 2 kleine Abstände, keine zusätzlichen Leerzeilen
  const total = (await page.locator('[data-original]').boundingBox())!.height;
  expect(total).toBeLessThan(4 * lineHeight + 2 * lineHeight * 0.6 + 4);
  const expected = fs.readFileSync(
    path.join('tests', 'fixtures', 'content', 'posts', '20261128-leerzeilen', 'original.md'),
    'utf8',
  );
  expect(await page.locator('[data-original]').evaluate((el) => el.textContent)).toBe(
    expected.replace(/\r\n?/g, '\n'),
  );
});

const LONG = PREVIEW_URL + 'entradas/20261125-texto-largo/';

test('Handy: lange Texte gekürzt, Original und Übersetzung klappen einzeln auf', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(LONG);
  const orig = page.locator('[data-clamp]').first();
  const trans = page.locator('[data-clamp]').nth(1);
  const origBtn = page.getByRole('button', { name: /Weiterlesen.*Original/ });
  const transBtn = page.getByRole('button', { name: /Weiterlesen.*Übersetzung/ });
  const collapsed = (await orig.boundingBox())!.height;
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  await expect(trans).toHaveAttribute('data-state', 'collapsed');
  expect(collapsed).toBeLessThan(300); // 10 Zeilen à ca. 28 px
  expect(collapsed).toBeGreaterThan(240);
  // Der ganze Text bleibt im DOM
  expect((await page.locator('[data-original]').textContent())!.length).toBeGreaterThan(2000);
  await origBtn.click();
  await expect(orig).toHaveAttribute('data-state', 'open');
  await expect(trans).toHaveAttribute('data-state', 'collapsed'); // unabhängig
  expect((await orig.boundingBox())!.height).toBeGreaterThan(collapsed * 2);
  await expect(page.getByRole('button', { name: /Weniger anzeigen.*Original/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await transBtn.click();
  await expect(trans).toHaveAttribute('data-state', 'open');
  await page.getByRole('button', { name: /Weniger anzeigen.*Original/ }).click();
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  await expect(trans).toHaveAttribute('data-state', 'open');
  // Auch ein Klick auf den gekürzten Text klappt auf
  await orig.click({ position: { x: 20, y: 20 } });
  await expect(orig).toHaveAttribute('data-state', 'open');
});

test('Computer: nebeneinander klappen Original und Übersetzung immer gemeinsam', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(LONG);
  const orig = page.locator('[data-clamp]').first();
  const trans = page.locator('[data-clamp]').nth(1);
  const [b1, b2] = [page.locator('[data-more]').first(), page.locator('[data-more]').nth(1)];
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  await expect(trans).toHaveAttribute('data-state', 'collapsed');
  // Knopf der Übersetzung schaltet beide
  await b2.click();
  await expect(orig).toHaveAttribute('data-state', 'open');
  await expect(trans).toHaveAttribute('data-state', 'open');
  await expect(b1).toHaveAttribute('aria-expanded', 'true');
  await expect(b2).toHaveAttribute('aria-expanded', 'true');
  await expect(b1).toContainText('Weniger anzeigen');
  // Knopf des Originals schaltet beide wieder zu
  await b1.click();
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  await expect(trans).toHaveAttribute('data-state', 'collapsed');
  await expect(b2).toContainText('Weiterlesen');
  // Auch ein Klick auf den gekürzten Text schaltet beide
  await trans.click({ position: { x: 20, y: 20 } });
  await expect(orig).toHaveAttribute('data-state', 'open');
  await expect(trans).toHaveAttribute('data-state', 'open');
  // Weg vom Computer-Layout: wieder einzeln (Handybreite), Zustand bleibt erhalten
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(b1).toBeVisible();
  await b1.click();
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  await expect(trans).toHaveAttribute('data-state', 'open');
});

test('Computer: gekürzt wird nur, wenn beide Texte lang sind', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(LONG);
  const orig = page.locator('[data-clamp]').first();
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  // Übersetzung künstlich kurz machen und neu berechnen lassen
  await page.locator('[data-translation] [data-clamp]').evaluate((el) => {
    el.innerHTML = '<p>Kurz.</p>';
    window.dispatchEvent(new Event('resize'));
  });
  await expect(orig).toHaveAttribute('data-state', 'off');
  await expect(page.locator('[data-more]:visible')).toHaveCount(0);
  // Am Handy (untereinander) ist das Original dagegen allein lang genug zum Kürzen
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(orig).toHaveAttribute('data-state', 'collapsed');
  await expect(page.locator('[data-more]:visible')).toHaveCount(1);
});

test('Kurze Texte haben keinen „Weiterlesen“-Knopf', async ({ page }) => {
  await page.goto(PREVIEW_URL + 'entradas/20261123-entrada-de-ejemplo/');
  await expect(page.locator('[data-more]:visible')).toHaveCount(0);
  await expect(page.locator('[data-clamp][data-state="collapsed"]')).toHaveCount(0);
});

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('Beitrag mit Original und Übersetzung lesbar, Schalter verborgen', async ({ page }) => {
    await page.goto(ALL[0].url);
    await expect(page.locator('[data-original]')).toBeVisible();
    await expect(page.locator('[data-translation]')).toBeVisible();
    await expect(page.getByRole('button', { name: /Übersetzung/ })).toBeHidden();
    await expect(page.locator('[data-more]:visible')).toHaveCount(0); // ohne JS nichts gekürzt
  });
});

test('Sonderzeichen werden als Text angezeigt, nicht als HTML', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.goto(PREVIEW_URL + 'entradas/20261127-caracteres/');
  await expect(page.locator('[data-original] b')).toHaveCount(0);
  await expect(page.locator('[data-original] script')).toHaveCount(0);
  await expect(page.locator('[data-original]')).toContainText('<b>no negrita</b>');
  expect(dialogs).toEqual([]);
});
