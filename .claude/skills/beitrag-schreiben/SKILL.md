---
name: beitrag-schreiben
description: >-
  Aus einem Diktat des Autors (Sprache-zu-Text, meist Deutsch mit einzelnen spanischen Sätzen) einen Reiseblog-Beitrag in seinem Schreibstil glätten, im Chat als Entwurf zeigen und nach seinem Go als Google Doc samt Drive-Unterordner ablegen. Verwenden, wenn der Autor einen Beitrag diktieren oder aus Stichworten schreiben lassen will ("Beitrag schreiben", "ich diktiere dir einen Beitrag", "/beitrag-schreiben"). Nicht für den Import auf die Seite: das macht neuer-beitrag.
---

# Beitrag schreiben (Diktat → Google Doc)

Maßgeblich sind **AGENTS.md** (› „Beitrag aus Diktat schreiben“) und dieser Skill. Der Autor steuert vom
Handy: Rückmeldungen kurz, am Ende nennen, was fertig ist und was er noch tun muss. Bei echter
Unklarheit **gebündelt** fragen (eine Nachricht, kurz, Empfehlung zuerst).

Dieser Skill endet mit dem Google Doc in Drive. Der Import auf die Seite (Übersetzung, Medien,
Pull-Request, Lern-Datei) ist **nicht** Teil davon; den macht später `neuer-beitrag` in einem anderen
Chat, wenn der Autor „Neuer Beitrag `<slug>`“ sagt.

## Stilleitfaden (liegt nur in Drive, nie im Repository)

Das Repository ist öffentlich. Der Stilleitfaden steht deshalb **nur in Drive**: Google Doc
`Schreibstil-Leitfaden` im Hauptordner `reiseblog-viaje-mexico-guatemala` (ID
`1Qu7wqLXW14XaZgrblZB4PZW2PaHg5b3M`). Den Inhalt **nie** ins Repository, in Commits oder Pull-Requests
kopieren.

1. Konnektor `mcp__Google_Drive__*` per ToolSearch laden.
2. `search_files` (`title contains 'Schreibstil-Leitfaden' and trashed = false`), dann
   `read_file_content` mit `includeComments: true`. **Bei jedem Aufruf neu lesen**, der Autor kann ihn
   ändern; neue Korrekturen des Autors gehen vor.
3. Findet sich der Leitfaden nicht: den Autor fragen, nicht aus dem Gedächtnis „im Stil“ schreiben.

## Ablauf

1. **Diktat annehmen.** Der Autor diktiert per Spracheingabe der App (Text, kein Audio), oft in mehreren
   Nachrichten. Zwischendurch nicht glätten und nicht nachfragen; kurz bestätigen („Weiter, ich höre
   zu“). Das Diktat ist beendet, wenn er „fertig“ (o. ä.) sagt.
2. **Rückfragen, einmal gebündelt:** Frage nach allem, was der Autor **nicht selbst genannt** hat:
   **Datum des Beitrags** (kommt nur in den Ordnernamen, nicht ins Doc), **Ort**, **Titel** (so wie er ihn will; Vorschläge als Auswahl sind
   erlaubt, die Entscheidung trifft er) und **Titelbild** (Dateiname eines Fotos, eine Beschreibung zum
   Zeichnen, oder keins). Dazu alle Unklarheiten im Text (Namen, mögliche Spracherkennungsfehler,
   Widersprüche). **Nie raten**, auch den Ort nicht aus dem Text ableiten, wenn er ihn nicht nennt.
3. **Glätten** nach dem Leitfaden und diesen Regeln:
   - **Nichts erfinden** (keine Ereignisse, Gefühle, Dialoge, Pointen, Details), Unsicherheit behalten.
   - Erlaubt: Füllwörter und Wiederholungen streichen, Sätze ausformulieren und umstellen, Absätze nach
     Szenen bilden, die Reihenfolge ordnen, Rechtschreibung und Zeichensetzung im **Deutschen**
     korrigieren (Spracherkennungsfehler, Tippfehler).
   - **Spanische Sätze und Wörter, die der Autor sagt, wörtlich und unkorrigiert übernehmen** (auch
     fehlende Akzente, Grammatikfehler). Nichts Spanisches selbst hinzufügen oder „verbessern“. Sie
     bilden später das Original, an dem seine Spanisch-Lernhilfe ansetzt.
   - Eigene Ergänzungen, die nach Fakten aussehen, gibt es nicht. Fehlt etwas Wichtiges, fragen.
4. **Entwurf im Chat zeigen** (nur den Text, keine langen Erklärungen) und fragen, ob er so passt oder
   was geändert werden soll. Änderungen einarbeiten und erneut zeigen. **Ins Drive geschrieben wird
   erst nach seinem ausdrücklichen Go** („ablegen“, „go“, „passt, ins Drive“).
5. **In Drive ablegen** (erst nach dem Go), Regeln siehe „Doc-Format“ unten:
   1. Ordnername `JJJJMMTT-slug` bestimmen und im Hauptordner mit `search_files`
      (`parentId = '<hauptordner-id>' and trashed = false`) prüfen, ob es ihn gibt. Existiert er, den
      Autor fragen (neuer Beitrag am selben Tag? dann `-1`, `-2` voranstellen, siehe unten; oder
      denselben Beitrag ersetzen?). Nie ein bestehendes Doc überschreiben.
   2. Unterordner anlegen: `create_file` mit `mimeType: application/vnd.google-apps.folder`,
      `parentId` = Hauptordner.
   3. Das Doc `Beitrag` als HTML-Datei im Scratchpad schreiben, `sha256sum` bilden und mit
      `create_file` (`contentMimeType: text/html`, `parentId` = Unterordner,
      `base64Content: sha256:<hash>:<absoluter Pfad>`) anlegen. Vorher den Skill
      `anthropic-skills:google-workspace` lesen.
   4. Mit `read_file_content` (`includeComments: true`) prüfen, dass der Text vollständig ist und die
      spanischen Sätze unverändert dastehen.
   5. Nicht freigeben (gehört dem Autor).
6. **Abschlussmeldung** (kurz): Link zum Doc (als Titel verlinkt), Ordnername. Dann, was er noch tun
   muss: im Doc nachbessern (optional), **Fotos und Videos in den Unterordner laden**, dann in einem
   neuen Chat „Neuer Beitrag `<ordnername>`“ sagen.

## Doc-Format (wie die bisherigen Beitrags-Docs)

Titel des Docs: `Beitrag`. Inhalt als Absätze (`<p>`), jede Angabe in einer eigenen Zeile mit Leerzeile
dazwischen, **genau diese Reihenfolge und Bezeichnungen**, damit der Import das Doc wie jedes andere
liest:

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
- **Leerzeile zwischen allen Absätzen (wichtig):** Zwei `<p>` direkt hintereinander exportiert Google
  als Text nur mit **einem** Zeilenumbruch; der Import erkennt dann keinen neuen Absatz (nur eine
  Leerzeile trennt Absätze). Darum zwischen **jeden** zwei Zeilen des Docs (`Ort:`, `Titel:`,
  `Titelbild:`, `Text:` und alle Textabsätze) einen leeren Absatz **`<p><br></p>`** setzen. Nicht
  `<p>&nbsp;</p>` (ergibt eine Zeile mit einem Leerzeichen, das im Original stehen bliebe). Der Export
  liefert dann zwei Leerzeilen zwischen den Absätzen, wie in den von Hand geschriebenen Docs; die Seite
  zeigt das als einen kleinen Absatzabstand. Am Ende kein leerer Absatz. Beim Prüfen (Schritt 5.4)
  kontrollieren, dass zwischen den Absätzen Leerzeilen stehen (`download_file_content` mit
  `exportMimeType: text/plain`).
- Ohne Titelbild-Wunsch: `Titelbild: erstes Foto` (Standard der Seite).
- Der Ort steht im Doc so, wie ihn der Autor nennt (er wird beim Import auf die Ortsliste abgebildet).
- Spanische Sätze stehen im Text so, wie der Autor sie diktiert hat.

## Ordnername (Slug)

`JJJJMMTT-slug`: Datum des Beitrags, dann der Titel in Kleinbuchstaben ohne Akzente und Sonderzeichen,
Wörter mit Bindestrich, kurz (höchstens etwa 40 Zeichen; Zahlen wie `-1` nur bei mehreren Beiträgen am
selben Tag und wenn die Reihenfolge feststeht). Beispiel: `20261125-en-las-calles-de-ciudad-de-mexico`.
Der Name wird mit dem Autor nicht eigens abgestimmt; er steht in der Abschlussmeldung.

## Änderungen nach dem Ablegen

Ein Doc lässt sich über den Drive-Konnektor nicht inhaltlich ändern. Will der Autor am Entwurf noch
etwas ändern, **nachdem** das Doc liegt: Er ändert es am einfachsten selbst im Doc. Sonst ein neues
`Beitrag`-Doc im selben Ordner anlegen, das alte mit `trash_file` in den Papierkorb legen (nur dieses
eigene Doc; vorher `canTrash` prüfen) und den neuen Link nennen.

## Nie

Den Stilleitfaden oder Teile davon ins Repository, in Commits oder Pull-Requests schreiben. Etwas
erfinden, ausschmücken oder raten (Datum, Ort, Titel, Titelbild, Namen). Spanische Sätze des Autors
korrigieren. Fotos oder Videos ansehen oder beschreiben (Regel „Medien nicht inhaltlich auswerten“ in
AGENTS.md › Fotoregeln). Etwas ins Drive schreiben, bevor der Autor sein Go gegeben hat. Ein
bestehendes Doc überschreiben oder löschen. Freigaben in Drive ändern. Direkt auf `main` pushen.
