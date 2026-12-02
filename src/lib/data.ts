/** Einmal geladene Inhalte für alle Seiten eines Builds. */
import { contentDir, loadPlaces, loadPosts, type Place, type Post } from './content';

let cache: { places: Place[]; posts: Post[] } | undefined;

/** `SHOW_HIDDEN=1`: auch noch nicht freigegebene Beiträge bauen (nur lokale Vorschau, nie die Veröffentlichung). */
export function showHidden(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SHOW_HIDDEN === '1' || env.SHOW_HIDDEN === 'true';
}

/** Entfernt Beiträge mit `hidden: true` (außer bei `SHOW_HIDDEN`). Die Reihenfolge bleibt erhalten. */
export function visiblePosts(posts: Post[], show = showHidden()): Post[] {
  return show ? posts : posts.filter((p) => !p.hidden);
}

export function getContent() {
  if (!cache) {
    const dir = contentDir();
    const places = loadPlaces(dir);
    // Alle Beiträge werden geprüft (auch versteckte), gebaut werden nur die freigegebenen.
    cache = { places, posts: visiblePosts(loadPosts(dir, places)) };
  }
  return cache;
}
