---
name: neuer-beitrag
description: >-
  Neuen Reiseblog-Beitrag aus einem Google-Drive-Unterordner anlegen (Google Doc mit Text, Fotos, Videos, Bewegtfotos): Text unverändert übernehmen und übersetzen, Medien importieren, Titelbild, Ort und Karte, Tests, Pull-Request. Verwenden, wenn der Autor einen neuen Beitrag meldet ("Neuer Beitrag 2026-…", "Ordner … ist fertig") oder fragt, wie ein Beitrag angelegt wird.
---

# Neuer Beitrag

Kurzfassung. **Maßgeblich ist `AGENTS.md`**, bei Widerspruch gilt AGENTS.md. Lies dort zuerst
„Ablauf: neuen Beitrag anlegen“, „Medien holen“, „Übersetzungsregeln“, „Spanisch-Lernhilfe“,
„Bestehenden Beitrag ändern“, „Fotoregeln“ und „Kartenregeln“ (bei einer Titelbild-Anweisung im Doc auch
„Titelbild“).

Der Autor steuert vom Handy: Rückmeldungen kurz, am Ende nennen, was fertig ist und was er noch tun muss.
**Bei jeder echten Unklarheit den Autor fragen** (gebündelt, kurz, Empfehlung zuerst; AGENTS.md › „Rückfragen“).

## Ablauf

1. **Branch** `post/<JJJJMMTT-slug>` von aktuellem `main`. Der Slug ist der Name des Drive-Unterordners.
2. **Drive lesen:** Ordner `reiseblog-viaje-mexico-guatemala`, Unterordner = Beitrag (Konnektor
   `mcp__Google_Drive__*`, vorher per ToolSearch laden). Doc als Text, Fotos und Videos herunterladen.
   **Über 10 MB** nur über eine Kopie (`copy_file`, `share_file`, `curl`, dann Download sperren und in den
   Papierkorb), nie das Original freigeben. Rezept: „Medien holen“.
3. **Text** unverändert nach `original.md` (nie korrigieren), Hash mit `node scripts/hash-original.mjs`.
   Docs aus dem Skill `beitrag-schreiben` (Diktat) sind genauso zu behandeln. **Das Datum kommt allein aus
   dem Ordnernamen**; eine Zeile `Datum des Beitrags:` in einem älteren Doc ist nie Beitragstext (weicht sie
   ab: fragen). Ein Satz mit der Titelbild-Anweisung ist nie Beitragstext; `Titelbild: erstes Foto` heißt:
   kein `cover:`.
4. **Übersetzen** (Spanisch → natürliches Deutsch, Deutsches 1:1), Segmente in `index.md`.
5. **Medien importieren:** Dateien in einen leeren Ordner **außerhalb** von `content/`, dann
   `node scripts/import-media.mjs <ordner> <slug>`; `photos:` und `clips:` mit den neutralen Texten
   (`Foto N von M`, `Video N`) genau wie vorgeschlagen eintragen. Titelbild: Dateiname → `cover:`,
   Beschreibung → `node scripts/make-cover.mjs <slug> <svg>` (Regeln: AGENTS.md › Titelbild). Unklar oder
   Datei fehlt: fragen. **Medien nicht ansehen und nicht beschreiben.** Originale nie einchecken.
6. **Ort:** nur eintragen, wenn er aus dem **Text** eindeutig ist (nie aus Medien), sonst fragen, nie raten.
   Ein neuer Ort wird **nach `arrived` einsortiert** (`content/places.yaml`, „Kartenregeln“).
7. **Prüfen:** `npm run test:unit`, einmal `npm run build`, Screenshots Handy (390 px) und Computer nur zur
   Layoutprüfung.
8. **Pull-Request** nur, wenn der Autor es verlangt oder „fertig“ sagt (kurze Beschreibung: erkannte
   Sprachen, offene Fragen). Der Autor merged per „Squash and merge“.
9. **Lern-Datei** (nur bei spanischen Passagen, sobald der Autor „fertig“ sagt): `Lernhilfe-<slug>` im
   Drive-Unterordner und `Lernhilfe-Übersicht` im Hauptordner, Inhalt und Kategorien siehe
   „Spanisch-Lernhilfe“. Nur in Drive, nie ins Repository oder in den Pull-Request; im Chat nur Link und
   ein bis zwei Themen. **`¿ ¡` am Anfang** in der korrigierten Fassung still setzen, sonst nie erwähnen,
   zählen oder erklären.
10. **Aufräumen melden:** Wurden Kopien angelegt, den Autor bitten, im Drive-Papierkorb die `tmp-*`-Dateien
    endgültig zu löschen.

## Bestehenden Beitrag ändern

Gilt AGENTS.md › „Bestehenden Beitrag ändern“. Dateien mit `Lernhilfe-` oder `tmp-` am Anfang sind
**nie** Medien oder Text: nicht importieren, nicht als neu oder überzählig melden. Nur neue Medien
importieren (Nummern laufen weiter), `Foto N von M` neu durchzählen. Bei geändertem Text mit spanischen
Passagen `Lernhilfe-<slug>` und `Lernhilfe-Übersicht` neu aufbauen (Zählung ersetzen, nicht addieren).
Bei Mehrdeutigkeit den Autor nach Dateinamen fragen.

## Nie

Fotos, Videos oder Bewegtfotos ansehen, analysieren oder beschreiben, das Spanisch oder Deutsch des Autors
verbessern, Originale ohne den Import einchecken, einen Ort raten, die Lern-Datei ins Repository legen,
Originale in Drive freigeben, YouTube oder andere externe Dienste einbinden, direkt auf `main` pushen.
