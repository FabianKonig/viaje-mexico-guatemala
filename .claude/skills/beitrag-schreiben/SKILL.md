---
name: beitrag-schreiben
description: >-
  Aus einem Diktat des Autors (Sprache-zu-Text, meist Deutsch mit einzelnen spanischen Sätzen) einen Reiseblog-Beitrag in seinem Schreibstil glätten, im Chat als Entwurf zeigen und nach seinem Go als Google Doc samt Drive-Unterordner ablegen. Verwenden, wenn der Autor einen Beitrag diktieren oder aus Stichworten schreiben lassen will ("Beitrag schreiben", "ich diktiere dir einen Beitrag", "/beitrag-schreiben"). Nicht für den Import auf die Seite: das macht neuer-beitrag.
---

# Beitrag schreiben (Diktat → Google Doc)

Maßgeblich sind **AGENTS.md** (› „Beitrag aus Diktat schreiben“) und dieser Skill. Der Autor steuert vom
Handy: Rückmeldungen kurz, am Ende nennen, was fertig ist und was er noch tun muss. Bei echter
Unklarheit **gebündelt** fragen (eine Nachricht, kurz, Empfehlung zuerst).

Der Skill endet mit dem Google Doc in Drive. Der Import auf die Seite (Übersetzung, Medien, Pull-Request,
Lern-Datei) ist **nicht** Teil davon; den macht später `neuer-beitrag` in einem anderen Chat, wenn der
Autor „Neuer Beitrag `<slug>`“ sagt.

## Stilleitfaden (liegt nur in Drive, nie im Repository)

Das Repository ist öffentlich. Der Stilleitfaden steht deshalb **nur in Drive**: Google Doc
`Schreibstil-Leitfaden` im Hauptordner `reiseblog-viaje-mexico-guatemala` (ID
`1Qu7wqLXW14XaZgrblZB4PZW2PaHg5b3M`). Den Inhalt **nie** ins Repository, in Commits oder Pull-Requests
kopieren.

1. Konnektor `mcp__Google_Drive__*` per ToolSearch laden.
2. `search_files` (`title contains 'Schreibstil-Leitfaden' and trashed = false`), dann
   `read_file_content` mit `includeComments: true`. **Bei jedem Aufruf neu lesen**, neue Korrekturen des
   Autors gehen vor.
3. Findet sich der Leitfaden nicht: den Autor fragen, nicht aus dem Gedächtnis „im Stil“ schreiben.

## Ablauf

1. **Diktat annehmen** (Text der Spracheingabe, oft mehrere Nachrichten). Zwischendurch nicht glätten und
   nicht nachfragen, nur kurz bestätigen („Weiter, ich höre zu“). Ende: „fertig“ (o. ä.).
2. **Rückfragen, einmal gebündelt,** zu allem, was der Autor **nicht selbst genannt** hat: **Datum des
   Beitrags** (kommt nur in den Ordnernamen, nicht ins Doc), **Ort**, **Titel** (Vorschläge als Auswahl
   erlaubt, er entscheidet) und **Titelbild** (Dateiname, Beschreibung zum Zeichnen oder keins), dazu alle
   Unklarheiten im Text (Namen, mögliche Spracherkennungsfehler, Widersprüche). **Nie raten**, auch den Ort
   nicht aus dem Text ableiten, wenn er ihn nicht nennt.
3. **Glätten** nach dem Leitfaden; Regeln wie in AGENTS.md: Nichts erfinden, Unsicherheit behalten,
   Füllwörter streichen, Sätze ausformulieren, Absätze nach Szenen, Rechtschreibung im **Deutschen**
   korrigieren. **Spanische Sätze und Wörter des Autors wörtlich und unkorrigiert** übernehmen (sie sind das
   spätere Original der Lernhilfe), nichts Spanisches selbst hinzufügen. Fehlt etwas Wichtiges, fragen.
4. **Entwurf im Chat zeigen** (nur den Text) und fragen, ob er passt. Änderungen einarbeiten und erneut
   zeigen. **Ins Drive geschrieben wird erst nach seinem ausdrücklichen Go** („ablegen“, „go“, „passt, ins
   Drive“).
5. **In Drive ablegen** (erst nach dem Go):
   1. Ordnername `JJJJMMTT-slug` bestimmen und im Hauptordner mit `search_files`
      (`parentId = '<hauptordner-id>' and trashed = false`) prüfen, ob es ihn gibt. Existiert er, den
      Autor fragen (neuer Beitrag am selben Tag? dann `-1`, `-2` voranstellen; oder denselben Beitrag
      ersetzen?). Nie ein bestehendes Doc überschreiben.
   2. Unterordner anlegen: `create_file` mit `mimeType: application/vnd.google-apps.folder`,
      `parentId` = Hauptordner.
   3. Das Doc `Beitrag` als HTML-Datei im Scratchpad schreiben (Format unten), `sha256sum` bilden und mit
      `create_file` (`contentMimeType: text/html`, `parentId` = Unterordner,
      `base64Content: sha256:<hash>:<absoluter Pfad>`) anlegen. Vorher den Skill
      `anthropic-skills:google-workspace` lesen.
   4. Mit `read_file_content` (`includeComments: true`) prüfen, dass der Text vollständig ist und die
      spanischen Sätze unverändert dastehen.
   5. Nicht freigeben (gehört dem Autor).
6. **Abschlussmeldung** (kurz): Link zum Doc (als Titel verlinkt), Ordnername. Dann, was er noch tun muss:
   im Doc nachbessern (optional), **Fotos und Videos in den Unterordner laden**, dann in einem neuen Chat
   „Neuer Beitrag `<ordnername>`“ sagen.

## Doc-Format

Titel des Docs: `Beitrag`. Jede Angabe in einem eigenen `<p>`, **genau diese Reihenfolge und
Bezeichnungen**, damit der Import das Doc wie jedes andere liest:

```text
Ort: <Ort, wie vom Autor genannt>
Titel: <Titel, wie vom Autor gewünscht>
Titelbild: <Dateiname, Beschreibung oder „erstes Foto“>
Text:

<Absatz 1>

<Absatz 2>
…
```

- Ein Absatz im Entwurf = ein `<p>`. Keine Überschriften, keine Listen, keine Formatierung im Text.
- **Kopfzeilen einfach, Textabsätze mit Leerzeile (wichtig):** Zwei `<p>` direkt hintereinander
  exportiert Google als Text nur mit **einem** Zeilenumbruch. Für die Kopfzeilen `Ort:`, `Titel:`,
  `Titelbild:`, `Text:` ist das richtig (direkt aufeinanderfolgende `<p>`). Der Import erkennt einen
  neuen Textabsatz aber nur an einer Leerzeile: zwischen `Text:` und dem ersten Absatz sowie zwischen
  **jeden** zwei Textabsätzen einen leeren Absatz **`<p><br></p>`** setzen (nicht `<p>&nbsp;</p>`, das
  ergäbe eine Zeile mit Leerzeichen im Original), am Ende keinen. Beim Prüfen (Schritt 5.4)
  kontrollieren, dass zwischen den Textabsätzen Leerzeilen stehen (`download_file_content` mit
  `exportMimeType: text/plain`).

## Ordnername (Slug)

`JJJJMMTT-slug`: Datum des Beitrags, dann der Titel in Kleinbuchstaben ohne Akzente und Sonderzeichen,
Wörter mit Bindestrich, kurz (höchstens etwa 40 Zeichen; Zahlen wie `-1` nur bei mehreren Beiträgen am
selben Tag und wenn die Reihenfolge feststeht). Beispiel: `20261125-en-las-calles-de-ciudad-de-mexico`.
Der Name wird nicht eigens abgestimmt; er steht in der Abschlussmeldung.

## Änderungen nach dem Ablegen

Ein Doc lässt sich über den Konnektor nicht inhaltlich ändern: Der Autor ändert es am einfachsten selbst.
Sonst ein neues `Beitrag`-Doc im selben Ordner anlegen, das alte mit `trash_file` in den Papierkorb legen
(nur dieses eigene Doc; vorher `canTrash` prüfen) und den neuen Link nennen.

## Nie

Den Stilleitfaden oder Teile davon ins Repository, in Commits oder Pull-Requests schreiben. Etwas
erfinden, ausschmücken oder raten (Datum, Ort, Titel, Titelbild, Namen). Spanische Sätze des Autors
korrigieren. Fotos oder Videos ansehen oder beschreiben (AGENTS.md › Fotoregeln). Etwas ins Drive schreiben,
bevor der Autor sein Go gegeben hat. Ein bestehendes Doc überschreiben oder löschen. Freigaben in Drive
ändern. Direkt auf `main` pushen.
