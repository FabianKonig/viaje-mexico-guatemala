# TODO

Nur Offenes. Erledigtes gehört in die Git-Historie, nicht hierher.

Eingerichtet sind Ruleset `protect-main-branch` (inkl. „Require branches to be up to date“), nur
Squash-Merges, GitHub Pages mit Quelle „GitHub Actions“ und eigener Domain sowie die Domain-Verifizierung
(Details: [SPEC.md › Deployment](SPEC.md#7-deployment)).

## Von Hand zu erledigen (Autor)

- [ ] **Impressum und Datenschutz prüfen lassen** (z. B. mit einem Generator wie dem von eRecht24 oder
      durch eine Fachperson), bevor der Link geteilt wird. Die Texte sind keine Rechtsberatung.
- [ ] **LICENSE-Wortlaut** bei Bedarf rechtlich prüfen lassen.
- [ ] **Manuelle Tests** auf echten Geräten nach [MANUAL-TESTS.md](MANUAL-TESTS.md) (iPhone Safari,
      Android Chrome, **Samsung Internet**, Firefox Android, iPad, Mac Safari, Windows Edge).
- [ ] **Beim Teilen der Seite:** Fotos tragen jetzt ihren Aufnahmeort in der Datei (die Seite zeigt ihn
      nie an). Der Link ist nicht öffentlich auffindbar, aber wer ihn kennt, kann Bilder herunterladen
      und den Ort auslesen. Fotos von zu Hause oder von der Unterkunft verraten die Adresse.
- [ ] **Nach großen Videos:** im Drive-Papierkorb die `tmp-*`-Kopien endgültig löschen (der Agent
      kann das nicht).
- [ ] Mit einem echten Android-Video prüfen, dass es nach dem Import auf Handy und Computer mit Ton
      abgespielt wird.

## Technik

- [ ] HEIC-Fotos: `heic-convert` übernimmt das EXIF nicht, daher entfällt bei HEIC das Kamerafeld
      (und ein vorhandener Standort). Falls nötig, EXIF aus dem HEIC-Container lesen (bisher nur
      JPEG/Handy-Android getestet).
- [ ] Skills `neuer-beitrag` und `beitrag-schreiben` auf Ablauf plus Verweise auf AGENTS.md kürzen
      (sie wiederholen dessen Regeln; `tests/unit/skill*.test.ts` entsprechend anpassen). Eigener PR.
