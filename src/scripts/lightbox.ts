/**
 * Lightbox für Fotos und Videos (Progressive Enhancement):
 * <dialog> mit showModal, Zähler, Schließen, Vor/Zurück, Tastatur (Esc, ←, →), Wischen,
 * Fokus kehrt beim Schließen zur auslösenden Kachel zurück. Große Bilder werden erst bei Bedarf geladen.
 * Die Reihenfolge ist die der Seite: erst alle Fotos, dann alle Videos (eigene Clips), danach wieder das
 * erste Foto. Ein Video zeigt zunächst nur sein Standbild und lädt erst nach dem Abspielen (Play).
 * Ein Bewegtfoto spielt bei jedem Anzeigen seine Bewegung einmal ab und blendet dann weich zum
 * Standbild über; ein Tipp aufs Foto spielt sie erneut (nicht bei „Bewegung reduzieren“).
 * Auf Touchgeräten startet beim Öffnen automatisch der Vollbildmodus des Browsers (Adresszeile weg,
 * mehr Platz fürs Foto); ein Knopf beendet ihn wieder, und diese Wahl gilt für den Rest der Sitzung.
 * Das Foto lässt sich bis 4-fach zoomen (Pinch, Doppeltipp/Doppelklick, Mausrad, Tasten + − 0) und dann
 * mit dem Finger oder der Maus verschieben; solange gezoomt ist, ist das Wischen pausiert (Vor/Zurück bleiben bedienbar).
 * Am Touchgerät blättert ein Tipp in einem unsichtbaren Kreis (50 px Radius) um die Mitte jedes sichtbaren
 * Pfeils wie ein Tipp auf den Pfeil, auch wenn er aufs Foto fällt; das hat Vorrang vor „Bewegtfoto erneut
 * abspielen“ und Doppeltipp-Zoom. Nur ungezoomt (gezoomt blättern nur die Pfeile selbst).
 * Gesten (Wischen, Pinch, Verschieben) bleiben unberührt, die Maus auch.
 */
import { nearBox, withinCircle } from '../lib/hit';
import {
  DOUBLE_TAP_ZOOM,
  IDENTITY,
  KEY_ZOOM_STEP,
  panBy,
  pinchView,
  wheelFactor,
  zoomAt,
  clampView,
  type Point,
  type View,
} from '../lib/zoom';

/** Transparentes 1×1-GIF als Platzhalter, solange die Lightbox geschlossen ist. */
export const EMPTY_IMAGE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Höhe der Bedienleiste des Browser-Players am unteren Rand des Videos (px), dort wird nicht geblättert. */
const CONTROLS_HEIGHT = 56;
/** Zwei Tipps innerhalb dieser Zeit (ms) sind ein Doppeltipp; ebenso lange wartet das erneute Abspielen. */
const DOUBLE_TAP_MS = 350;

export function initLightbox(doc: Document = document) {
  const dialog = doc.querySelector<HTMLDialogElement>('[data-lightbox]');
  const links = [
    ...doc.querySelectorAll<HTMLAnchorElement>('[data-lightbox-item], [data-clip-item]'),
  ];
  const isClip = (l: HTMLAnchorElement) => l.hasAttribute('data-clip-item');
  if (!dialog || links.length === 0 || typeof dialog.showModal !== 'function') return;

  const img = dialog.querySelector<HTMLImageElement>('[data-img]')!;
  const video = dialog.querySelector<HTMLVideoElement>('[data-video]')!;
  const playBtn = dialog.querySelector<HTMLButtonElement>('[data-play]')!;
  const caption = dialog.querySelector<HTMLElement>('[data-caption]')!;
  const info = dialog.querySelector<HTMLElement>('[data-info]')!;
  const count = dialog.querySelector<HTMLElement>('[data-count]')!;
  const prev = dialog.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-next]')!;
  const close = dialog.querySelector<HTMLButtonElement>('[data-close]')!;
  const stage = dialog.querySelector<HTMLElement>('[data-stage]')!;
  const motion = dialog.querySelector<HTMLVideoElement>('[data-lightbox-motion]')!;
  const frame = dialog.querySelector<HTMLElement>('.lightbox__frame')!;
  let index = 0;
  let opener: HTMLElement | null = null;

  // Vollbild: nur wo der Browser es kann (nicht iPhone) und nur auf Touchgeräten (am Computer wäre es störend)
  const fsButton = dialog.querySelector<HTMLButtonElement>('[data-fullscreen]')!;
  const FS_KEY = 'lightbox-fullscreen';
  const fsSupported =
    doc.fullscreenEnabled === true && typeof doc.documentElement.requestFullscreen === 'function';
  const fsTouch = () => doc.defaultView?.matchMedia('(pointer: coarse)').matches === true;
  /** Wahl des Lesers für diese Sitzung: 'off' nach Beenden per Knopf oder Wischgeste, 'on' nach erneutem Einschalten. */
  const fsPreference = () => {
    try {
      return sessionStorage.getItem(FS_KEY) ?? 'on';
    } catch {
      return 'on';
    }
  };
  const fsRemember = (value: 'on' | 'off') => {
    try {
      sessionStorage.setItem(FS_KEY, value);
    } catch {
      /* ohne Speicher gilt weiter der Standard */
    }
  };
  const fsActive = () => doc.fullscreenElement != null;
  /** Umschalter: gleichbleibender Name „Vollbild“, der Zustand steht in aria-pressed (und im Symbol). */
  function fsSync() {
    fsButton.setAttribute('aria-pressed', String(fsActive()));
  }
  function fsEnter() {
    if (!fsSupported || fsActive()) return;
    doc.documentElement.requestFullscreen().catch(() => {});
  }
  function fsExit() {
    if (fsActive()) doc.exitFullscreen().catch(() => {});
  }
  if (fsSupported) {
    fsButton.hidden = false;
    fsSync();
    fsButton.addEventListener('click', () => {
      if (fsActive()) {
        fsRemember('off');
        fsExit();
      } else {
        fsRemember('on');
        fsEnter();
      }
    });
    doc.addEventListener('fullscreenchange', () => {
      fsSync();
      // Beendet der Leser das Vollbild bei offener Großansicht (Wischgeste, Zurück), merken wir uns das
      if (dialog.open && !fsActive()) fsRemember('off');
    });
  }

  const preload = (i: number) => {
    const l = links[(i + links.length) % links.length];
    // Videos laden erst nach dem Abspielen; vorab nur ihr kleines Standbild
    if (l) new Image().src = isClip(l) ? (l.dataset.poster ?? '') : l.href;
  };

  /** Video anhalten und die Datei freigeben (laufenden Abruf abbrechen). */
  function resetVideo() {
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.controls = false;
    video.load();
    playBtn.hidden = true;
  }

  /**
   * Erst jetzt bekommt das Video seine Datei (und die Bedienelemente des Browsers). Vorher steht dort nur
   * das Standbild mit unserem Play-Knopf: Firefox und Safari laden sonst trotz preload="none" schon beim
   * Blättern los.
   */
  function startVideo() {
    video.src = links[index].href;
    video.controls = true;
    playBtn.hidden = true;
    void video.play().catch(() => undefined);
  }

  /**
   * Bewegtfoto: Die stumme Bewegung liegt über dem Foto, läuft einmal (ohne Schleife) und blendet am Ende
   * weich aus (CSS-Übergang auf data-playing), dann steht das Standbild. Sie wird erst geladen, wenn das
   * Foto angezeigt wird. Verweigert der Browser das Abspielen (Stromsparmodus) oder gilt „Bewegung
   * reduzieren“, bleibt es beim Standbild.
   */
  let motionRun = 0;
  let replayTimer: ReturnType<typeof setTimeout> | undefined;
  /** Ein geplantes „noch einmal abspielen“ (nach einem Tipp) abbrechen. */
  function cancelReplay() {
    clearTimeout(replayTimer);
  }
  const reduceMotion = () =>
    doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  const motionSrc = () => {
    const link = links[index];
    return !isClip(link) && !reduceMotion() ? (link.dataset.motionSrc ?? '') : '';
  };
  /** Bewegung sofort weg (beim Blättern ohne Überblenden) und den laufenden Abruf abbrechen. */
  function resetMotion() {
    cancelReplay();
    motionRun++;
    motion.pause();
    delete motion.dataset.playing;
    motion.hidden = true;
    if (motion.hasAttribute('src')) {
      motion.removeAttribute('src');
      motion.load();
    }
    delete frame.dataset.hasMotion;
  }
  function playMotion() {
    const src = motionSrc();
    if (!src) return;
    const run = ++motionRun;
    frame.dataset.hasMotion = '';
    motion.hidden = false;
    if (motion.getAttribute('src') !== src) motion.src = src;
    motion.muted = true;
    motion.currentTime = 0;
    motion.play().then(
      () => {
        if (run === motionRun) motion.dataset.playing = '';
      },
      () => {
        if (run === motionRun) delete motion.dataset.playing;
      },
    );
  }
  // Am Ende (oder bei einem Fehler) weich zum Standbild überblenden
  motion.addEventListener('ended', () => delete motion.dataset.playing);
  motion.addEventListener('error', () => delete motion.dataset.playing);

  /**
   * Kameraangaben in Stücke teilen (Kamera, Blende, Verschlusszeit, ISO, Brennweite), damit ein
   * Zeilenumbruch nur zwischen den Angaben fällt, nie mitten in einer (siehe Gallery.astro).
   * Der Mittelpunkt bleibt am Ende des vorherigen Stücks; der Text ändert sich dadurch nicht.
   */
  function setInfo(text: string) {
    const parts = text.split(' · ').filter(Boolean);
    info.replaceChildren(
      ...parts.flatMap((part, i) => {
        const span = doc.createElement('span');
        span.className = 'lightbox__info-part';
        const last = i === parts.length - 1;
        span.textContent = last ? part : `${part} ·`;
        return last ? [span] : [span, doc.createTextNode(' ')];
      }),
    );
  }

  function show(i: number, play = false) {
    index = (i + links.length) % links.length;
    const link = links[index];
    const clip = isClip(link);
    resetVideo();
    resetMotion();
    resetZoom();
    lastTap = null; // ein Doppeltipp zählt nicht über das Blättern hinweg
    img.hidden = clip;
    video.hidden = !clip;
    if (clip) {
      img.src = EMPTY_IMAGE;
      const w = Number(link.dataset.width) || 16;
      const h = Number(link.dataset.height) || 9;
      video.style.setProperty('--ratio', String(w / h));
      video.setAttribute('aria-label', link.dataset.title ?? '');
      video.poster = link.dataset.poster ?? '';
      // Nur wenn der Leser die Videokachel selbst angetippt hat, startet es gleich (Nutzergeste, mit Ton)
      if (play) startVideo();
      else playBtn.hidden = false;
    } else {
      const thumb = link.querySelector('img');
      img.src = link.href;
      img.width = Number(link.dataset.width) || 0;
      img.height = Number(link.dataset.height) || 0;
      img.alt = thumb?.alt ?? '';
      playMotion();
    }
    const text = link.dataset.caption ?? '';
    caption.textContent = text;
    caption.hidden = text === '';
    caption.scrollTop = 0;
    const camera = link.dataset.info ?? '';
    setInfo(camera);
    info.hidden = camera === '';
    count.textContent = `${index + 1} / ${links.length}`;
    const single = links.length < 2;
    prev.hidden = single;
    next.hidden = single;
    fit();
    if (!single) {
      preload(index + 1);
      preload(index - 1);
    }
  }

  /** Platz für Kamera-Kasten (samt Abstand) und Bildunterschrift, damit das Foto in die Höhe passt (siehe Gallery.astro). */
  const photo = dialog.querySelector<HTMLElement>('.lightbox__photo')!;
  const infoRow = dialog.querySelector<HTMLElement>('[data-info-row]')!;
  function fit() {
    if (!dialog!.open) return;
    // Von der vollen Foto-Größe aus messen: Ein altes --reserve könnte das Foto (und damit den Kasten) schmal halten
    photo.style.removeProperty('--reserve');
    // Handy quer: Bildunterschrift steht neben dem Foto (Bühne als Zeile) und braucht keine Höhe
    const side = getComputedStyle(stage).flexDirection === 'row';
    for (let pass = 0; pass < 3; pass++) {
      // Bildunterschrift so breit wie das Foto (nur Handy hochkant, siehe Gallery.astro); ihre Höhe hängt davon ab
      const photoWidth = frame.getBoundingClientRect().width;
      if (photoWidth > 0) caption.style.setProperty('--photo-w', `${photoWidth}px`);
      else caption.style.removeProperty('--photo-w');
      const gap = caption.hidden || side ? 0 : caption.offsetHeight + 10;
      // die Zeile enthält Kasten und Abstand darüber (leer, wenn das Foto keine Kameraangaben hat)
      photo.style.setProperty('--reserve', `${infoRow.offsetHeight + gap}px`);
    }
    fadeCaption();
    // Pfeile (Vor/Zurück) auf halber Höhe des Fotos, nicht des Bildschirms
    const f = frame.getBoundingClientRect();
    const d = dialog!.getBoundingClientRect();
    dialog!.style.setProperty('--nav-top', `${f.top - d.top + f.height / 2}px`);
  }
  /** Weicher Verlauf oben/unten an der Bildunterschrift, solange dort noch Text verborgen ist (Hinweis: scrollbar). */
  function fadeCaption() {
    const more = caption.scrollHeight - caption.clientHeight > 1;
    const top = more && caption.scrollTop > 1;
    const bottom = more && caption.scrollTop + caption.clientHeight < caption.scrollHeight - 1;
    caption.style.setProperty('--fade-top', top ? '28px' : '0px');
    caption.style.setProperty('--fade-bottom', bottom ? '28px' : '0px');
  }
  caption.addEventListener('scroll', fadeCaption, { passive: true });
  window.addEventListener('resize', () => {
    fit();
    applyView(view); // Bei neuer Größe (Drehen) die Verschiebung wieder in den erlaubten Bereich bringen
  });
  // Solange das Foto lädt, hat es keine Breite; erst danach stimmt die Höhe des Kamera-Kastens
  img.addEventListener('load', fit);

  function open(i: number, from: HTMLElement) {
    opener = from;
    show(i, isClip(links[i]));
    doc.documentElement.classList.add('has-lightbox');
    dialog!.showModal();
    // Muss im Klick selbst geschehen (Nutzergeste); der Browser verlangt sie
    if (fsSupported && fsTouch() && fsPreference() === 'on') fsEnter();
    fit();
    close.focus();
  }

  links.forEach((link, i) => {
    link.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(i, link);
    });
  });

  playBtn.addEventListener('click', startVideo);
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    lastPointerType = 'mouse'; // die Eingabeart gilt nur für eine Sitzung der Großansicht
    doc.documentElement.classList.remove('has-lightbox');
    fsExit();
    img.src = EMPTY_IMAGE;
    resetVideo();
    resetMotion();
    resetZoom();
    opener?.focus();
  });
  dialog.addEventListener('keydown', (e) => {
    // Im Video spulen die Pfeiltasten (Player des Browsers); geblättert wird per Knopf oder außerhalb
    if (e.target === video) return;
    // + − 0 zoomen das Foto (ohne Strg/Cmd: Strg und + bleibt der Zoom des Browsers)
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !img.hidden) {
      const center = { x: img.offsetWidth / 2, y: img.offsetHeight / 2 };
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomBy(KEY_ZOOM_STEP, center);
        return;
      }
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomBy(1 / KEY_ZOOM_STEP, center);
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        resetZoom();
        return;
      }
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (zoomed()) {
        // gezoomt: die Pfeiltasten verschieben das Foto, statt zu blättern
        const step = Math.max(40, img.offsetWidth / 5);
        applyView(
          panBy(view, e.key === 'ArrowLeft' ? step : -step, 0, img.offsetWidth, img.offsetHeight),
        );
      } else show(e.key === 'ArrowLeft' ? index - 1 : index + 1);
    } else if (zoomed() && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const step = Math.max(40, img.offsetHeight / 5);
      applyView(
        panBy(view, 0, e.key === 'ArrowUp' ? step : -step, img.offsetWidth, img.offsetHeight),
      );
    }
  });
  // Klick auf den dunklen Hintergrund (nicht auf Bild, Knöpfe oder in deren Schutzzone) schließt
  let skipClick = false;
  /** Der nächste Klick gehört zu einer Wisch-, Zoom- oder Verschiebegeste und tut nichts weiter. */
  let skipTimer: ReturnType<typeof setTimeout> | undefined;
  function blockNextClick() {
    skipClick = true;
    clearTimeout(skipTimer);
    skipTimer = setTimeout(() => (skipClick = false), 400);
  }
  const nearNav = (x: number, y: number) =>
    [prev, next].some((b) => !b.hidden && nearBox(x, y, b.getBoundingClientRect()));
  /** Richtung (-1 zurück, +1 weiter, 0 keine), wenn ein Touch-Tipp im Kreis um einen sichtbaren Pfeil liegt. Maus nie, gezoomt nie. */
  function navTapDirection(x: number, y: number, pointerType: string): number {
    // Gezoomt gilt der Kreis nicht: ein Tipp am Rand soll den Zoom nicht verwerfen (die Pfeile selbst blättern weiter)
    if (pointerType === 'mouse' || zoomed()) return 0;
    // Bedienleiste des Videos (unten): dort gehört der Tipp dem Player
    // (nur solange der Player Bedienelemente zeigt; ein Standbild mit Play-Knopf hat keine Leiste)
    const v = video.hidden || !video.controls ? null : video.getBoundingClientRect();
    if (v && y > v.bottom - CONTROLS_HEIGHT && y <= v.bottom && x >= v.left && x <= v.right)
      return 0;
    const dist = (b: HTMLElement) => {
      const r = b.getBoundingClientRect();
      return b.hidden || !withinCircle(x, y, r)
        ? Infinity
        : Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
    };
    const p = dist(prev);
    const n = dist(next);
    // Überlappen die Kreise (winziges Fenster), gilt der nähere Pfeil
    return p === Infinity && n === Infinity ? 0 : p <= n ? -1 : 1;
  }
  /** Art des letzten Zeigers (Safari liefert pointerType am click nicht überall). */
  let lastPointerType = 'mouse'; // click.pointerType taugt nicht: WebKit meldet dort auch für Touch „mouse“
  /** Die letzte Berührung hat sich bewegt (Ziehen, auch ein abgebrochenes Wischen): der Kreis blättert dann nicht. */
  let dragged = false;
  dialog.addEventListener(
    'pointerdown',
    (e) => {
      lastPointerType = e.pointerType;
      dragged = false;
      // Ein neuer Tipp beginnt: ein Klick, der nach einer Geste nie kam, darf ihn nicht verschlucken
      skipClick = false;
    },
    true,
  );
  dialog.addEventListener('click', (e) => {
    if (skipClick) {
      skipClick = false;
      return;
    }
    // Tipp im Kreis um einen Pfeil (nur Touch, nicht auf Knöpfen selbst): blättert wie der Pfeil
    // (nicht auf Bildunterschrift und Kamera-Kasten, die im Querformat neben dem Foto im Kreis liegen können)
    const dir =
      dragged || (e.target as Element).closest('button, [data-caption], [data-info-row]')
        ? 0
        : navTapDirection(e.clientX, e.clientY, lastPointerType);
    if (e.detail > 0 && dir !== 0) {
      cancelReplay();
      show(index + dir);
      return;
    }
    // Rund um Vor/Zurück schließt ein Tipp nicht: ein knapp danebengesetzter Tipp soll nichts zumachen
    if ((e.target === dialog || e.target === stage) && !nearNav(e.clientX, e.clientY))
      dialog.close();
    // Tipp aufs Bewegtfoto: Bewegung noch einmal abspielen (nicht, solange sie noch läuft)
    // (gezoomt nicht, und erst nach dem Doppeltipp-Fenster: ein zweiter Tipp zoomt statt neu zu starten)
    else if (e.target === img && !zoomed() && !('playing' in motion.dataset)) {
      cancelReplay();
      replayTimer = setTimeout(playMotion, DOUBLE_TAP_MS);
    }
  });

  // Zoom des Fotos. Der Zoom wirkt über CSS-Variablen am Rahmen (--zs, --zx, --zy, siehe Gallery.astro);
  // solange gezoomt ist, trägt der Dialog data-zoomed.
  let view: View = { ...IDENTITY };
  const zoomed = () => view.scale > 1;
  function applyView(target: View) {
    view = clampView(target, img.offsetWidth, img.offsetHeight);
    frame.style.setProperty('--zs', String(view.scale));
    frame.style.setProperty('--zx', `${view.x}px`);
    frame.style.setProperty('--zy', `${view.y}px`);
    if (zoomed()) {
      dialog!.dataset.zoomed = '';
      cancelReplay(); // ein Doppeltipp ist kein einfacher Tipp
    } else delete dialog!.dataset.zoomed;
  }
  function resetZoom() {
    pointers.clear();
    pinchStart = null;
    pan = null;
    tracking = false;
    applyView(IDENTITY);
  }
  function zoomBy(factor: number, at: Point) {
    applyView(zoomAt(view, view.scale * factor, at.x, at.y, img.offsetWidth, img.offsetHeight));
  }
  /** Bildschirmpunkt → Punkt im (ungezoomten) Foto. */
  function toLocal(clientX: number, clientY: number): Point {
    const r = frame.getBoundingClientRect();
    return {
      x: clientX - r.left - frame.clientLeft - img.offsetLeft,
      y: clientY - r.top - frame.clientTop - img.offsetTop,
    };
  }
  function toggleZoom(at: Point) {
    if (zoomed()) applyView(IDENTITY);
    else applyView(zoomAt(view, DOUBLE_TAP_ZOOM, at.x, at.y, img.offsetWidth, img.offsetHeight));
  }

  // Mausrad (und Trackpad-Pinch mit Strg) über dem Foto zoomt um den Mauszeiger
  stage.addEventListener(
    'wheel',
    (e) => {
      if (e.target !== img) return;
      e.preventDefault();
      zoomBy(wheelFactor(e.deltaY, e.deltaMode, e.ctrlKey), toLocal(e.clientX, e.clientY));
    },
    { passive: false },
  );
  // Firefox startet beim Ziehen am Bild sonst seine Bild-Ziehfunktion (dragstart, dann pointercancel)
  img.addEventListener('dragstart', (e) => e.preventDefault());
  // Safari (iPhone, Mac): eigene Gesten-Ereignisse; ohne dies zoomte der Browser die ganze Seite
  for (const type of ['gesturestart', 'gesturechange']) {
    img.addEventListener(type, (e) => e.preventDefault());
  }

  // Zeiger (Finger, Stift, Maus): Wischen blättert, Pinch zoomt, bei Zoom verschiebt ein Finger/die Maus
  interface Tracked {
    x: number;
    y: number;
    downX: number;
    downY: number;
    downAt: number;
    photo: boolean; // Berührung begann auf dem Foto
    moved: boolean;
  }
  const pointers = new Map<number, Tracked>();
  let pinchStart: { dist: number; mid: Point; view: View } | null = null;
  let pan: Point | null = null;
  let multi = false; // in dieser Berührung lagen zwei Finger auf (kein Tipp, kein Wischen)
  let lastTap: { t: number; x: number; y: number } | null = null;
  let startX = 0;
  let startY = 0;
  let tracking = false;

  const photoPointers = () => [...pointers.values()].filter((p) => p.photo);
  /** Nach jeder Änderung der Finger: Pinch oder Verschieben neu ansetzen. */
  function rebase() {
    pinchStart = null;
    pan = null;
    const touching = photoPointers();
    if (touching.length >= 2) {
      const [a, b] = touching;
      pinchStart = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        mid: toLocal((a.x + b.x) / 2, (a.y + b.y) / 2),
        view,
      };
    } else if (touching.length === 1 && zoomed()) {
      pan = { x: touching[0].x, y: touching[0].y };
    }
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Auf der Bedienleiste des Players (unterer Rand des Videos) gehört das Wischen dem Fortschrittsbalken
    if (e.target === video && e.clientY > video.getBoundingClientRect().bottom - CONTROLS_HEIGHT)
      return;
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      downX: e.clientX,
      downY: e.clientY,
      downAt: e.timeStamp,
      photo: e.target === img,
      moved: false,
    });
    if (pointers.size > 1) multi = true;
    // Wischen zum Blättern: nur mit einem Finger (nicht Maus) und nur ungezoomt
    tracking = e.pointerType !== 'mouse' && pointers.size === 1 && !zoomed();
    startX = e.clientX;
    startY = e.clientY;
    rebase();
    if (e.pointerType === 'mouse' && pan) {
      try {
        img.setPointerCapture(e.pointerId); // Ziehen mit der Maus auch über den Rand hinaus
      } catch {
        /* Zeiger nicht mehr aktiv */
      }
    }
  });
  stage.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const lastX = p.x;
    const lastY = p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (Math.hypot(p.x - p.downX, p.y - p.downY) > 10) p.moved = true;
    if (pinchStart) {
      const [a, b] = photoPointers();
      const mid = toLocal((a.x + b.x) / 2, (a.y + b.y) / 2);
      applyView(
        pinchView(
          pinchStart.view,
          pinchStart.mid,
          pinchStart.dist,
          mid,
          Math.hypot(a.x - b.x, a.y - b.y),
          img.offsetWidth,
          img.offsetHeight,
        ),
      );
    } else if (pan && p.photo) {
      applyView(panBy(view, p.x - lastX, p.y - lastY, img.offsetWidth, img.offsetHeight));
      pan = { x: p.x, y: p.y };
    }
  });
  /** Der Tipp auf das Video hat schon über die Zeiger-Ereignisse geblättert (dann tut die Touch-Rückfalllösung nichts). */
  let videoTapNavigated = false;
  const release = (e: PointerEvent, cancelled: boolean) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    rebase();
    // War es ein Ziehen oder Pinch, löst das Loslassen keinen Klick aus (z. B. „Bewegung erneut abspielen“)
    if (multi || (p.moved && zoomed())) blockNextClick();
    // Ein Ziehen mit dem Finger, das kein Wischen ist, blättert auch im Tipp-Kreis nie (nur dort, sonst bleibt alles wie sonst)
    if (e.pointerType !== 'mouse' && p.moved) dragged = true;
    // Doppeltipp / Doppelklick aufs Foto: ein- und auszoomen
    // (ungezoomt nicht im Tipp-Kreis um einen Pfeil: dort blättert der Tipp, siehe click)
    if (
      !cancelled &&
      p.photo &&
      !multi &&
      !p.moved &&
      e.timeStamp - p.downAt < 400 &&
      navTapDirection(e.clientX, e.clientY, e.pointerType) === 0
    ) {
      if (
        lastTap &&
        e.timeStamp - lastTap.t < DOUBLE_TAP_MS &&
        Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40
      ) {
        lastTap = null;
        toggleZoom(toLocal(e.clientX, e.clientY));
        blockNextClick();
      } else lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    }
    // Tipp im Kreis auf ein Video mit Bedienelementen: Chrome schickt danach keinen click (der Tipp gehört
    // dem Player), darum blättert der Kreis dort schon beim Loslassen; ein folgender click (Safari) tut nichts
    const videoTap = !cancelled && !multi && !p.moved && e.target === video && video.controls;
    if (pointers.size === 0) multi = false;
    if (videoTap) {
      const dir = navTapDirection(e.clientX, e.clientY, e.pointerType);
      if (dir !== 0) {
        tracking = false;
        videoTapNavigated = true;
        blockNextClick();
        show(index + dir);
        return;
      }
    }
    // Wischen zum Blättern
    if (!tracking) return;
    tracking = false;
    if (cancelled || zoomed()) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && links.length > 1) {
      blockNextClick();
      show(dx < 0 ? index + 1 : index - 1);
    }
  };
  // Rückfall für Firefox: Auf einem Video mit Bedienelementen schickt es dem Seitencode nur Touch-Ereignisse
  // (weder Zeiger-Ereignisse noch click), der Kreis um „Zurück/Weiter“ blättert dort darum schon beim Loslassen
  let videoTouch: { x: number; y: number } | null = null;
  stage.addEventListener('touchstart', (e) => {
    videoTapNavigated = false;
    const t = e.touches[0];
    videoTouch =
      e.touches.length === 1 && e.target === video && video.controls
        ? { x: t.clientX, y: t.clientY }
        : null;
  });
  stage.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (videoTouch && Math.hypot(t.clientX - videoTouch.x, t.clientY - videoTouch.y) > 10)
      videoTouch = null;
  });
  stage.addEventListener('touchend', (e) => {
    const start = videoTouch;
    videoTouch = null;
    if (!start || videoTapNavigated || e.touches.length > 0) return;
    const dir = navTapDirection(start.x, start.y, 'touch');
    if (dir === 0) return;
    tracking = false;
    blockNextClick();
    cancelReplay();
    show(index + dir);
  });
  stage.addEventListener('pointerup', (e) => release(e, false));
  stage.addEventListener('pointercancel', (e) => release(e, true));
}
