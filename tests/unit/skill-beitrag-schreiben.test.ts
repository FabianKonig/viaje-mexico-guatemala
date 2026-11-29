import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import YAML from 'yaml';

const skill = fs.readFileSync('.claude/skills/beitrag-schreiben/SKILL.md', 'utf8');
const agents = fs.readFileSync('AGENTS.md', 'utf8');
const spec = fs.readFileSync('SPEC.md', 'utf8');

describe('Skill beitrag-schreiben', () => {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(skill)!;
  const meta = YAML.parse(front[1]);

  it('hat Name (wie der Ordner) und eine Beschreibung', () => {
    expect(meta.name).toBe('beitrag-schreiben');
    expect(String(meta.description).length).toBeGreaterThan(60);
  });

  it('AGENTS.md und SPEC.md beschreiben den Ablauf, der Skill verweist auf die echte Überschrift', () => {
    expect(agents).toContain('## Beitrag aus Diktat schreiben (Skill `beitrag-schreiben`)');
    expect(skill).toContain('Beitrag aus Diktat schreiben');
    expect(spec).toContain('### 6.4 Beitrag aus Diktat');
    expect(spec).toContain('#beitrag-aus-diktat-schreiben-skill-beitrag-schreiben');
  });

  it('der Stilleitfaden liegt nur in Drive und steht nicht im Repository (öffentlich)', () => {
    for (const text of [skill, agents, spec]) expect(text).toContain('Schreibstil-Leitfaden');
    expect(skill).toMatch(/öffentlich/);
    expect(skill).toMatch(/nur in Drive/);
    expect(agents).toMatch(/nur in Drive/);
    // keine Kopie des Leitfadens im Repository
    expect(fs.existsSync('.claude/skills/beitrag-schreiben/schreibstil.md')).toBe(false);
    expect(skill).not.toContain('Nichts erfinden:');
  });

  it('Rückfragen statt Raten, Entwurf im Chat, Drive erst nach dem Go', () => {
    for (const term of ['Datum des Beitrags', 'Ort', 'Titel', 'Titelbild'])
      expect(skill, term).toContain(term);
    expect(skill).toMatch(/Nie raten/);
    expect(skill).toMatch(/Entwurf im Chat/);
    expect(skill).toMatch(/erst nach seinem ausdrücklichen Go/);
  });

  it('spanische Sätze bleiben wörtlich und unkorrigiert; nichts wird erfunden', () => {
    expect(skill).toMatch(/wörtlich und unkorrigiert/);
    expect(skill).toMatch(/Nichts erfinden/);
    expect(agents).toMatch(/wörtlich und unkorrigiert/);
  });

  it('Doc-Format entspricht den bisherigen Beitrags-Docs', () => {
    for (const term of ['Ort:', 'Titel:', 'Titelbild:', 'Text:'])
      expect(skill, term).toContain(term);
    // das Datum steht nur im Ordnernamen, nicht im Doc
    expect(skill).not.toContain('\nDatum des Beitrags:');
    // Reihenfolge der Kopfzeilen
    const order = ['Ort:', 'Titel:', 'Titelbild:', 'Text:'].map((t) => skill.indexOf(`\n${t}`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i > 0)).toBe(true);
  });

  it('der Import (neuer-beitrag) kennt Docs aus dem Diktat und „Titelbild: erstes Foto“', () => {
    const importSkill = fs.readFileSync('.claude/skills/neuer-beitrag/SKILL.md', 'utf8');
    expect(importSkill).toContain('beitrag-schreiben');
    expect(importSkill).toContain('Titelbild: erstes Foto');
    expect(agents).toContain('`Titelbild: erstes Foto`');
  });
});
