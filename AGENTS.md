# AGENTS.md: Anleitung für Agenten

Diese Datei enthält alles, was ein Agent in einer **neuen Sitzung** wissen muss, um sofort einen
neuen Beitrag hinzuzufügen und die Seite zu pflegen. Die vollständige Spezifikation steht in
[SPEC.md](SPEC.md), offene Aufgaben in [TODO.md](TODO.md).

## Projektziel

Zweisprachiges Reisetagebuch „Un viaje a México y Guatemala“ (23.11.2026 bis 3.2.2027), auch als
Erinnerung für den Autor. Er schreibt einige Beiträge auf Spanisch (Anfänger, teils gemischt mit eigenem
Deutsch, zum Üben), andere auf Deutsch. Die Seite zeigt das **Original
unverändert** und daneben eine **deutsche Übersetzung**. Leser: Familie und Freunde (oft wenig
technikaffin), Link geht nur an ausgewählte Freunde. Statische Seite (Astro) auf GitHub Pages unter
<https://viaje.fabiankonig.de>.

Der Autor steuert vom Handy: **Rückmeldungen kurz halten** und am Ende immer nennen, was fertig ist
und was er noch von Hand tun muss.

## Rückfragen (immer erlaubt, ausdrücklich erwünscht)

Der Autor muss nicht jedes Mal dazusagen, dass Rückfragen erwünscht sind: **Wenn eine Anforderung
unklar, mehrdeutig oder widersprüchlich ist, fragst du nach**, bevor du loslegst. Nicht raten und keine
stillen Annahmen treffen.

- **Gebündelt:** alle offenen Fragen in **einer** Nachricht (bzw. einem Fragedialog), nicht
  nacheinander.
- **Kurz und handytauglich:** knappe Fragen, wenn möglich mit Auswahlmöglichkeiten; deine Empfehlung
  steht als erste Option.
- **Echte Unklarheiten:** nur nachfragen, wenn die Antwort ändert, was du tust. Fakten, die sich im
  Code oder in dieser Datei klären lassen, nicht erfragen.
- **Offensichtliche Kleinigkeiten** (z. B. Formulierung, Dateiname): mit dem naheliegenden Standard
  weitermachen und die Annahme im Pull-Request nennen.
- Für Beiträge gelten weiterhin die strengeren Regeln unten (Ort, Titel, Titelbild, unklare
  Übersetzung: immer fragen, nie raten).

## Arbeitsweise (immer)

1. Pro Aufgabe ein Feature-Branch von `main` (z. B. `post/20261125-teotihuacan`, `feat/...`, `fix/...`).
2. Code, Tests **und** Dokumente (SPEC.md, AGENTS.md, TODO.md, README.md) im selben Pull-Request
   aktualisieren. **Spezifikation und Code müssen immer übereinstimmen.**
3. Lokal nur so viel testen, wie die Änderung verlangt (Tabelle unten), Aussehen per Screenshot
   prüfen (Computer **und** Handy). Den vollen Lauf aller Tests und Browser macht die CI im
   Pull-Request.
4. Pull-Request öffnen. Der Autor merged selbst, **immer per „Squash and merge“**.
5. Baut ein Pull-Request auf einem anderen, noch offenen auf: nach dessen Squash-Merge den Branch auf
   den neuen `main` rebasen (`git rebase --onto origin/main <alter-basis-commit>`) und mit
   `--force-with-lease` pushen (nur eigene Feature-Branches).
6. Bei jeder neuen Funktion gehört ein Test dazu.
7. Läuft `main` weiter, während ein Pull-Request offen ist (z. B. weil der Autor einen anderen PR merged),
   verlangt GitHub vor dem Merge einen aktuellen Branch („Require branches to be up to date“). Dann
   `git fetch origin main && git rebase origin/main`, Tests prüfen und mit `--force-with-lease`
   pushen (nur eigene Feature-Branches). Die CI läuft danach neu. Der Autor kann stattdessen auch
   „Update branch“ in GitHub tippen.

### Wie viel lokal testen?

Die CI (`ci.yml`) wählt ihren Umfang selbst nach den geänderten Dateien (`scripts/ci-scope.mjs`):
nur Dokumente im Hauptordner → Lint und Unit-Tests; nur `content/` → zusätzlich Build und Chromium;
alles andere → voller Lauf mit allen Browsern. Ohne grüne CI lässt sich nicht mergen.
Der volle lokale Lauf ist nur eine zweite Absicherung und kostet Zeit. Darum nach Art der Änderung:

| Änderung                                    | Lokal                                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| Nur Dokumente (SPEC, TODO, README, AGENTS)  | `npm run lint`; bei SPEC-Änderungen zusätzlich `npm run test:unit` (SPEC-Abgleich)     |
| Beitrag, noch in Überarbeitung              | nichts; nicht nach jeder Chatnachricht testen, bauen oder pushen                       |
| Beitrag fertig (Autor sagt „fertig“)        | `npm run test:unit`, einmal bauen, je ein Screenshot Handy und Computer, dann PR       |
| Code, Layout, Karte, Skripte                | `npm run lint`, `npm run test:unit`, `npm run test:e2e:local` (nur Chromium)           |
| Abhängigkeiten, Build, Service Worker, Test | voller Lauf `npm test`                                                                 |

- Bei einem Beitrag in Überarbeitung Änderungen sammeln und erst committen und pushen, wenn der
  Autor „fertig“ sagt. Das spart CI-Läufe.
- Wird die CI rot, den Log holen und gezielt beheben, statt auf Verdacht lokal alles zu wiederholen.
- Die Sicherheit bleibt: Branch-Schutz, „Require branches to be up to date“ und der rote Deploy
  bleiben unverändert.

## Versionen und Sicherheit

- Immer die **aktuellen stabilen Versionen** verwenden: Node.js aktuelle LTS (`.nvmrc`), npm aktuelle
  Hauptversion, alle Pakete aktuell. Vor dem Hinzufügen oder Aktualisieren mit `npm view <paket> version`
  prüfen.
- Versionen exakt pinnen (`.npmrc`: `save-exact`), danach die Versionstabelle in SPEC.md anpassen
  (ein Test vergleicht sie mit `package.json`).
- `npm audit` muss sauber sein. Keine Pakete mit bekannten Sicherheitslücken.
- `ignore-scripts=true` bleibt gesetzt. GitHub Actions nur mit Commit-Hash pinnen (Tag als Kommentar).
- Möglichst wenige Abhängigkeiten, möglichst wenig JavaScript im Browser.

## Ordnerstruktur

```
content/places.yaml              Ortsliste für die Karte
content/profile.jpg              Profilfoto (optional)
content/posts/<JJJJMMTT-slug>/
  index.md                       Frontmatter (Titel, Ort, Fotos, Übersetzung)
  original.md                    Originaltext, byte-genau
  cover.jpg, cover.svg           optional: selbst gezeichnetes Titelbild und seine Zeichnung (Quelle)
  photos/                        Fotos dieses Beitrags (vom Import verkleinert, mit Kameraangaben, nie mit Standort, sonst ohne Metadaten)
  clips/                         eigene Videos: NN.mp4 + NN.jpg (Standbild), vom Import erzeugt
src/config.ts                    Name, Adresse, Reisedaten, Links
src/lib/                         testbare Logik
scripts/                         Build, Bilder, Prüfungen, Testserver
tests/unit, tests/e2e            Tests
public/                          Schriften, Icons, CNAME, robots.txt
```

## Beitragsformat

Beispiel (erfundener Ordnername): `content/posts/20261123-hola-mexico/original.md`, der Text **genau so, wie der Autor ihn geschickt
hat** (keine Änderung, auch kein Zeilenende anpassen):

```text
Hoy llege a la Ciudad de Mexico. Es muy grande y hay mucho gente.

Das Essen ist der Wahnsinn, ich habe schon fünf Tacos gegessen.

Mañana voy a visitar el centro.
```

`content/posts/20261123-hola-mexico/index.md`:

```yaml
---
title: '¡Hola, México!'            # Titel, wie der Autor ihn schreibt (nicht korrigieren)
titleDe: 'Hallo, Mexiko!'          # optional: Übersetzung des Titels
place: ciudad-de-mexico            # id aus content/places.yaml (optional, siehe Kartenregeln)
hidden: true                       # optional: noch nicht freigegeben (siehe „Beiträge schrittweise freigeben“)
cover: 01.jpg                      # optional: Titelbild (Datei aus photos/), sonst das erste Foto
# coverGenerated: cover.jpg        # statt cover: selbst gezeichnetes Titelbild (Datei im Beitragsordner)
photos:                            # optional, höchstens 60, chronologisch (älteste zuerst)
  - file: 01.jpg                   # Datei in photos/
    alt: 'Foto 1 von 18'           # Pflicht: kurzer deutscher Alt-Text, Standard „Foto N von M“ (kein Bildinhalt)
    caption: 'El Zócalo'           # optional: Bildunterschrift (nur in der Großansicht)
    motion: 02.mp4                 # optional: Bewegtfoto, stumme Schleife in photos/ (trägt der Import ein)
clips:                             # optional, höchstens 20: eigene Videos (Standard für Handyclips)
  - file: 01.mp4                   # Datei in clips/ (der Import erzeugt sie samt Standbild 01.jpg)
    title: 'Video 1'               # Pflicht: Standard „Video N“ (der Inhalt wird nicht beschrieben)
    width: 1280                    # width, height, duration trägt der Import ein (Vorschlag
    height: 720                    # wird vom Skript gedruckt), nicht von Hand ändern
    duration: 12.4
translation:
  source_sha256: '<sha256 von original.md>'
  segments:                        # Reihenfolge wie im Original, lückenlos
    - lang: es
      text: |-
        Hoy llege a la Ciudad de Mexico. Es muy grande y hay mucho gente.
      de: |-
        Heute bin ich in Mexiko-Stadt angekommen. Sie ist riesig und es sind unglaublich viele Menschen unterwegs.
    - lang: de                     # eigenes Deutsch: nur text, wird 1:1 übernommen
      text: |-
        Das Essen ist der Wahnsinn, ich habe schon fünf Tacos gegessen.
    - lang: es
      text: |-
        Mañana voy a visitar el centro.
      de: |-
        Morgen schaue ich mir die Altstadt an.
---
```

Regeln für `segments`: Jedes `text` ist ein **wörtlicher Ausschnitt** aus `original.md`. Die
Ausschnitte kommen in derselben Reihenfolge vor, zwischen ihnen steht nur Leerraum. Eine Leerzeile
im Original wird ein neuer Absatz in der Übersetzung. Ein Absatz darf in mehrere Segmente geteilt
werden, wenn Spanisch und Deutsch darin wechseln. Der Build prüft das und den Hash.

Hash berechnen: `node scripts/hash-original.mjs content/posts/<ordner>/original.md`

## Beitrag aus Diktat schreiben (Skill `beitrag-schreiben`)

Der Autor kann einen Beitrag **diktieren** (Spracheingabe der App, der Agent bekommt nur Text, kein
Audio), meist deutsch mit einzelnen spanischen Sätzen. Der Skill `beitrag-schreiben`
(`.claude/skills/beitrag-schreiben/`) glättet das Diktat im Stil des Autors und legt es als Google Doc
in Drive ab. Er hört dort auf: der Import auf die Seite läuft später in einem **anderen Chat** mit dem
Skill `neuer-beitrag` („Neuer Beitrag `<slug>`“). Der Autor kann das Doc zwischendurch selbst im Drive
nachbessern.

- **Stilleitfaden nur in Drive:** Google Doc `Schreibstil-Leitfaden` im Hauptordner. Das Repository ist
  öffentlich, der Inhalt (auch Auszüge) kommt **nie** ins Repository, in Commits oder Pull-Requests.
  Der Agent liest ihn bei jedem Aufruf neu (der Autor kann ihn ändern); Korrekturen des Autors gehen vor.
- **Ablauf:** Diktat annehmen (mehrere Nachrichten, bis „fertig“) → **eine** gebündelte Rückfrage nach
  allem, was der Autor nicht genannt hat (Datum, Ort, Titel, Titelbild, unklare Namen,
  Spracherkennungsfehler; nie raten) → glätten → **Entwurf im Chat zeigen** → erst nach dem Go des
  Autors Unterordner `JJJJMMTT-slug` und Doc `Beitrag` in Drive anlegen → Link melden und sagen, dass
  er Fotos und Videos in den Ordner legen und dann „Neuer Beitrag `<slug>`“ sagen soll.
- **Glätten:** nichts erfinden, Unsicherheit behalten, Füllwörter streichen, Sätze ausformulieren,
  Absätze nach Szenen, Rechtschreibfehler im **Deutschen** korrigieren. **Spanische Sätze des Autors
  bleiben wörtlich und unkorrigiert** (sie sind das spätere Original und die Grundlage der
  Lern-Datei). Nichts Spanisches selbst hinzufügen.
- **Doc-Format** (wie die bisherigen Docs, vom Import gelesen): Zeilen `Ort:`, `Titel:`, `Titelbild:` (Dateiname, Beschreibung oder `erstes Foto`), dann `Text:` und die
  Absätze, jeweils durch Leerzeilen getrennt (im HTML ein leerer Absatz `<p><br></p>` zwischen den
  Textabsätzen, sonst exportiert Google nur einen einfachen Zeilenumbruch und der Import erkennt keinen
  Absatz). Die Kopfzeilen `Ort:` bis `Text:` stehen mit einfachem Zeilenumbruch
  untereinander. Doc-Titel `Beitrag`, nicht freigegeben. **Das Datum steht nicht im Doc**, nur im Namen des Drive-Unterordners
  (`JJJJMMTT-slug`); der Import nimmt es von dort. Alte Docs mit einer Zeile `Datum des Beitrags:` bleiben gültig:
  die Zeile ist nie Beitragstext; weicht sie vom Ordnernamen ab, den Autor fragen.
- Das Doc lässt sich über den Konnektor nicht inhaltlich ändern; Änderungen nach dem Ablegen macht der
  Autor selbst im Doc, sonst neues Doc anlegen und das alte in den Papierkorb legen.
- Es entstehen **keine** Dateien im Repository (kein Branch, kein Pull-Request), solange der Beitrag
  nicht importiert wird.

## Ablauf: neuen Beitrag anlegen

1. **Branch** `post/<JJJJMMTT-slug>` von aktuellem `main` anlegen. (Testinhalte liegen in
   `tests/fixtures/content/`. Die E2E-Tests dürfen sich nicht auf einen bestimmten echten Beitrag
   festlegen: sie nehmen `latestRealPost()` aus `tests/e2e/fixtures.ts`.)
2. **Ordner** `content/posts/<JJJJMMTT-slug>/` anlegen (Datum des Beitrags, kurzer Slug ohne
   Sonderzeichen). **Das Datum steht nur im Ordnernamen**; ein Feld `date` im Frontmatter gibt es nicht
   (der Build meldet es als Fehler). Ein falsches Datum korrigiert man durch Umbenennen des Ordners; die
   Adresse des Beitrags ändert sich dann.
   Mehrere Beiträge am selben Tag sind erlaubt: gleiches Datum, verschiedener Slug. Die Reihenfolge
   bei gleichem Datum bestimmt der Slug absteigend (alphabetisch Späteres steht oben); wünscht der Autor
   eine feste Reihenfolge, eine Zahl voranstellen (`20261127-1-morgens`, `20261127-2-abends`).
3. **Originaltext übernehmen:** Text des Autors unverändert in `original.md` schreiben, Zeichen für
   Zeichen. Nichts korrigieren, nicht glätten, keine Akzente ergänzen, keine Leerzeichen ändern.
4. **Sprachen erkennen und übersetzen:** spanische Passagen als `lang: es` mit natürlicher,
   sinngemäßer deutscher Übersetzung (`de`), deutsche Passagen als `lang: de` (nur `text`).
   Hash eintragen. Nur Deutsch? Dann nur `lang: de`-Segmente, die Übersetzungskachel entfällt.
5. **Titel:** vom Autor übernehmen. Hat er keinen, einen kurzen spanischen Titel vorschlagen und im
   Pull-Request nachfragen (`titleDe` optional).
6. **Fotos und Videos importieren:** Die Handy-Originale (Google Drive, Link oder Anhang; Quelle
   siehe „Medien holen“ unten) in einen Ordner **außerhalb von `content/`** legen (z. B. im
   Scratchpad oder `_originals/`) und dann
   `node scripts/import-media.mjs <quellordner> <JJJJMMTT-slug>` ausführen. Das Skript verkleinert
   und entfernt Metadaten (nur die erlaubten Angaben bleiben, **nie der Standort**), schreibt `photos/NN.jpg` bzw. `clips/NN.mp4` + `NN.jpg` und druckt
   einen Frontmatter-Vorschlag. **Originale nie einchecken, nie ohne den Import in `photos/` oder
   `clips/` legen.** Dann `photos:` und `clips:` in `index.md` eintragen, mit den **neutralen
   Standardtexten** des Skripts (`alt: 'Foto N von M'`, `title: 'Video N'`). **Die Mediendateien nicht
   ansehen und nicht inhaltlich beschreiben** (Regel „Medien nicht inhaltlich auswerten“ unten).
   Android-Bewegtfotos (`*.MP.jpg`) werden zum Foto **plus**
   stummer Schleife (`photos/NN.mp4`, Feld `motion`). **Jedes** Foto und Video, das der Autor schickt, wird
   übernommen (Videos mit Ton, nicht stumm). Zu lange Videos (über 180 s) meldet das Skript; dann dem
   Autor sagen, dass er es kürzen soll. Braucht ffmpeg
   (`sudo apt-get install -y ffmpeg`, falls es fehlt).
7. **Titelbild-Anweisung im Google Doc** prüfen (Abschnitt „Titelbild“ unten): Dateiname →
   `cover:`, Beschreibung → Bild zeichnen mit `scripts/make-cover.mjs` und `coverGenerated:`.
8. **Ort klären:** Ist der Ort aus dem **Text** **eindeutig** erkennbar (nie aus den Medien)? Wenn nicht: **den Autor
   fragen, wo er gerade ist. Nie raten.**
9. **Karte und Ortsliste aktualisieren:** Neuer Ort → in `content/places.yaml` **nach `arrived`
   einsortieren** (nicht blind ans Ende: der Autor darf Beiträge außer der Reihe veröffentlichen). Liegt
   der Ort zeitlich nach allen anderen, steht er am Ende und wird „Aquí estoy“; sonst kommt er in die Mitte
   und die Nummern der späteren Orte rücken nach (gewollt). Bekannter Ort → nur `place:` im Beitrag setzen.
10. **Tests:** `npm test`. Screenshots von Startseite und Beitrag (Handy und Computer) nur zur
   **Layoutprüfung** ansehen (Anordnung, Überlauf, Abstände), nicht um Bildinhalte zu beschreiben.
11. **Pull-Request** öffnen: kurze Beschreibung, erkannte Sprachen, offene Fragen (Ort, Titel).
12. **Lern-Datei** (nur bei Beiträgen mit spanischen Passagen): sobald der Autor „fertig“ sagt, das
    Google Doc `Lernhilfe-<slug>` im Drive-Unterordner des Beitrags anlegen und das Sammel-Doc
    `Lernhilfe-Übersicht` aktualisieren (Regeln: Abschnitt „Spanisch-Lernhilfe“). In der
    Abschlussmeldung den Link nennen.

## Beiträge schrittweise freigeben (`hidden`)

Der Autor kann die neuesten Beiträge verstecken und nach und nach freigeben, damit Freunde zuerst
nur die ersten Beiträge sehen. Dafür steht im Frontmatter von `index.md` die Zeile `hidden: true`
(nur `true` ist erlaubt). Ein versteckter Beitrag wird geprüft, aber **nicht gebaut**: keine Seite
(404), keine Medien, kein Eintrag auf der Startseite, in „Vorheriger/Nächster“ oder im Service Worker.
Die **Karte** zeigt weiter alle Orte (Wunsch des Autors).

- **Steuerung von Hand:** Der Autor sagt, welche Beiträge versteckt sein sollen oder jetzt erscheinen
  („Beitrag `<slug>` freigeben“). Ich entferne die Zeile `hidden: true` (bzw. setze sie) in einem kleinen
  Pull-Request; es gibt keinen Zeitplan. Neue Beiträge bekommen `hidden: true` nur, wenn der Autor es sagt.
- **Vorschau:** `SHOW_HIDDEN=1 npm run build` baut auch versteckte Beiträge (nur zum Prüfen per Screenshot,
  nie für die Veröffentlichung).
- **Hinweis:** Das Repository ist öffentlich. Versteckte Beiträge sind dort lesbar, nur nicht auf der
  Seite. Dem Autor einmal sagen, wenn er etwas wirklich Privates verstecken will.

## Titelbild (Anweisung im Google Doc)

Der Autor kann im Text-Doc des Beitrags mit einem **eigenen Satz** (Absatz) sagen, welches Titelbild
gelten soll. Solche Sätze sind **Anweisungen und nie Beitragstext**: sie kommen weder in
`original.md` noch in die Übersetzung noch in die Lern-Datei. Sie stehen irgendwo im Doc, meist
beginnen sie mit „Titelbild“ (z. B. „Titelbild: 07.jpg“ oder „Titelbild: ein Sonnenuntergang über
den Pyramiden, warme Farben“). **Ist unklar, ob ein Satz Anweisung oder Beitragstext ist, oder liegt
ein genannter Dateiname nicht im Ordner: den Autor fragen, nie raten.** Nennt das Doc zwei
verschiedene Titelbilder: ebenfalls nachfragen.

- **Dateiname** (Foto im Drive-Ordner): `cover: <datei>` im Frontmatter (Datei aus `photos/` nach dem
  Import). Das Foto bleibt chronologisch auch in der Medienliste unten, wie bisher.
- **Beschreibung** (ein Bild soll gezeichnet werden): Ich zeichne eine **flache Illustration als SVG**
  (im Scratchpad zeichnen; das Skript legt sie als Quelle ab) in den Seitenfarben (`--sand #f6ebd9`, `--terracotta #c4552d`,
  `--turquoise #0e7c86`, `--turquoise-dark #0b5d66`, `--marigold #f2a900`, `--pink #d4457a`,
  `--ink #2b1d16`; auf Wunsch des Autors auch die Flaggenfarben Grün `#006847`, Weiß `#fbf5e9`, Rot
  `#ce1126`), **ohne `<text>`** (keine `<image>`, keine Skripte oder externen Verweise; das Skript
  lehnt sie ab). Ein Schriftzug im Bild (z. B. „MÉXICO“) nur auf ausdrücklichen Wunsch des Autors und
  dann aus **gezeichneten Formen** (Pfade, Polygone), nie als `<text>`, Seitenverhältnis 4:3 (viewBox `0 0 1600 1200`) und mit dem
  Wichtigen in der **mittleren Bildhälfte** (die WhatsApp-Vorschau 1200×630 beschneidet oben und
  unten). Dann `node scripts/make-cover.mjs <slug> <zeichnung.svg>`: kopiert die Zeichnung nach
  `content/posts/<slug>/cover.svg` (Quelle, eingecheckt, nie veröffentlicht), schreibt daraus
  `content/posts/<slug>/cover.jpg` und trägt `coverGenerated: cover.jpg` ein (ersetzt `cover:`).
  Es gibt **kein** KI-Bildwerkzeug und keinen externen Dienst; das Bild ist immer eine gezeichnete
  Grafik. Dieses selbst gezeichnete Bild **darf ich ansehen** und nachbessern (Ausnahme zur Regel
  „Medien nicht inhaltlich auswerten“, die nur für Medien des Autors gilt). Alt-Text: „Titelbild“.
- Das gezeichnete Titelbild steht **nur als Vorschau** (Startseiten-Kachel, WhatsApp-Bild), nicht in
  `photos` und nicht in der Medienliste. **Alle anderen Medien im Ordner** erscheinen wie immer nur
  in der Liste unten auf der Beitragsseite; oben im Beitrag gibt es kein Titelbild.
- Steht keine Anweisung im Doc, gilt wie bisher das erste Foto. `Titelbild: erstes Foto` (so schreibt
  der Skill `beitrag-schreiben` den Standard ins Doc) heißt dasselbe: kein `cover:` eintragen.
- **Reproduzierbar:** Aus derselben `cover.svg` entsteht immer dasselbe `cover.jpg`
  (`node scripts/make-cover.mjs <slug>` ohne SVG rendert neu aus der Quelle). Ändert der Autor
  **Text, Fotos oder Videos**, bleibt das Titelbild **unberührt** (nicht neu zeichnen, auch nicht
  beim Neuaufbau eines Beitrags: `cover.svg`, `cover.jpg` und `coverGenerated` bleiben stehen).
  Neu gezeichnet wird nur, wenn der Autor die **Beschreibung im Doc ändert** (neue SVG, überschreibt
  Quelle und Bild).

## Bestehenden Beitrag ändern (Medien oder Text)

Der Autor meldet z. B. „Beitrag `<slug>`: ein Foto dazu, zwei weg“ oder „ich habe den Text geändert“.
Eigener Branch (z. B. `fix/<slug>-update`), Änderungen sammeln und erst bei „fertig“ pushen.

**Was im Drive-Unterordner liegt:** Text-Doc, Fotos, Videos, Bewegtfotos **und** `Lernhilfe-<slug>`
(Lern-Datei, siehe „Spanisch-Lernhilfe“); im Hauptordner zusätzlich `Lernhilfe-Übersicht`.
**Dateien, deren Name mit `Lernhilfe-` oder `tmp-` beginnt, sind nie Medien und nie der
Beitragstext.** Nicht herunterladen, nicht importieren, nicht als „neu“, „überzählig“ oder „unbekannt“
melden, nicht löschen (außer beim bewussten Neuaufbau der Lern-Datei). Das **Text-Doc** ist das Google
Doc im Unterordner ohne diese Präfixe. Alles andere Unbekannte: den Autor fragen.

**Medien geändert:**

1. Drive-Unterordner listen (ohne `Lernhilfe-`/`tmp-`). Der Import hat die Dateien nach Aufnahmezeit sortiert
   nummeriert (`photos/NN.jpg`, `clips/NN.mp4`); so lässt sich zuordnen, welche Datei neu ist und
   welche fehlt. Ist es nicht eindeutig (Namen vertauscht, mehrere Änderungen), den Autor nach den
   Dateinamen fragen, nie raten.
2. **Neue Dateien:** nur diese in einen neuen, leeren Ordner außerhalb von `content/` laden und mit
   `node scripts/import-media.mjs <ordner> <slug>` importieren. Die Nummern laufen weiter. Bereits
   vorhandene Dateien nicht erneut importieren.
3. **Entfernte Dateien:** die Dateien in `photos/` bzw. `clips/` löschen (bei Bewegtfotos auch
   `NN.mp4`, bei Videos `NN.jpg`) und die Einträge in `index.md` entfernen.
4. `photos:`/`clips:` in `index.md` ergänzen. Neutrale Texte neu durchzählen (`Foto N von M`,
   `Video N`, M = neue Gesamtzahl). Die Reihenfolge bleibt chronologisch (neue Einträge nach Aufnahmezeit einsortieren); `cover` bleibt, außer der Autor nennt ein neues.
5. Die Lern-Datei bleibt **unverändert** (Medien stehen nicht darin).

**Text geändert:**

1. Neuen Text aus dem Text-Doc byte-genau nach `original.md`, Segmente und Hash in `index.md`
   anpassen (Regeln „Beitragsformat“ und „Übersetzungsregeln“). Nur geänderte Stellen neu übersetzen.
2. **Lern-Datei neu aufbauen:** `Lernhilfe-<slug>` komplett aus dem neuen Text erzeugen (nicht nur
   anhängen, nicht die alte Fassung stehen lassen). Gibt es das Doc schon: neue Datei mit gleichem
   Titel anlegen, die alte mit `trash_file` in den Papierkorb legen, neuen Link nennen (Inhalt lässt sich
   nicht ersetzen, siehe „Spanisch-Lernhilfe“).
3. **Sammel-Doc `Lernhilfe-Übersicht` neu aufbauen:** Die Zählung dieses Beitrags **ersetzen**, nie
   zusätzlich addieren; Summen, Trend und Regelliste neu berechnen.
4. Haben sich nur `lang: de`-Passagen geändert, bleiben Lern-Datei und Übersicht unverändert.
   Kommen erstmals spanische Passagen dazu, die Lern-Datei neu anlegen; fallen alle weg, die Lern-Datei
   in den Papierkorb legen und die Übersicht neu aufbauen.

**Beides geändert:** erst Medien, dann Text. Am Ende melden, was sich geändert hat, und den Link zur
(neuen) Lern-Datei nennen, wenn sie neu aufgebaut wurde.

## Übersetzungsregeln

- Original **niemals** korrigieren, auch nicht in der Übersetzungskachel bei deutschen Passagen.
- Spanisch → gutes, natürliches Deutsch, sinngemäß (was der Autor meint), keine Wort-für-Wort-Übersetzung.
  Bei Fehlern im Spanisch die wahrscheinliche Absicht übersetzen. Ist sie unklar: nachfragen.
- Deutsche Passagen des Autors 1:1 übernehmen (Tippfehler bleiben).
- Reihenfolge wie im Original, keine farbliche Hervorhebung einzelner Passagen.
- Spanische Eigennamen bleiben (z. B. „Zócalo“), bekannte Orte dürfen deutsch heißen (Mexiko-Stadt).

## Spanisch-Lernhilfe (Lern-Datei in Google Drive)

Der Autor lernt Spanisch (Anfänger) und will aus seinen Fehlern lernen. Zu **jedem Beitrag mit
mindestens einem `lang: es`-Segment** entsteht deshalb eine Lern-Datei. Rein deutsche Beiträge: keine.
Die Lern-Datei liegt **nur in Google Drive**, nie im Repository und nie auf der Seite, und sie ändert
**nichts** am Original (`original.md` bleibt byte-genau, die Seite zeigt weiter seinen Text).

**Zeitpunkt:** wenn der Autor „fertig“ sagt (nicht nach jeder Überarbeitung). Ändert er den Text
nach dem Anlegen noch (siehe „Bestehenden Beitrag ändern“), die Lern-Datei **und** die Übersicht
neu aufbauen.

**Wo und wie:**

- **Je Beitrag:** Google Doc `Lernhilfe-<JJJJMMTT-slug>` im Drive-Unterordner des Beitrags (neben dem
  Text-Doc). Nicht freigeben (gehört dem Autor). Ablauf:
  1. Den Inhalt als HTML-Datei im Scratchpad schreiben (`<h1>`, `<h2>`, `<h3>`, `<p>`, `<ul>`,
     `<table border="1">`, `<b>`, `<i>`), nicht in den Chat tippen.
  2. `sha256sum` der Datei bilden und `create_file` mit `contentMimeType: text/html`,
     `parentId` = Unterordner und `base64Content: sha256:<hash>:<absoluter Pfad>` aufrufen. Drive
     wandelt das in ein Google Doc um (Überschriften, Tabellen, Fett, Kursiv und Emoji kommen an).
  3. Mit `read_file_content` (`includeComments: true`) prüfen, dass der Text vollständig ist.
     (`fileSize: "1"` in der Antwort ist normal.)
  Vorher den Skill `anthropic-skills:google-workspace` lesen.
- **Ändern geht nur über eine neue Datei:** Es gibt keinen Docs-Editor-Konnektor, und `update_file` ändert
  nur Metadaten (Titel, Ordner), nie den Inhalt. Also: neues Doc mit **gleichem Titel**
  anlegen, das alte mit `trash_file` in den Papierkorb legen (nur eigene `Lernhilfe-*`-Docs, nie
  andere Dateien), den neuen Link nennen und die Links in der Übersicht aktualisieren. Dem Autor
  sagen, dass im Papierkorb ein altes `Lernhilfe-*` liegt (er kann es dort lassen).
- **Sammel-Doc:** Google Doc `Lernhilfe-Übersicht` im Hauptordner `reiseblog-viaje-mexico-guatemala`.
  Beim ersten Mal anlegen, danach nach jedem neuen Beitrag **neu aufbauen** (neue Datei, altes in den
  Papierkorb) aus dem alten Stand plus dem neuen Beitrag (Einzel-Docs per `search_files`:
  `title contains 'Lernhilfe-'`). Die Beiträge stehen **nach Beitragsdatum sortiert** (älteste zuerst, nicht
  nach Anlegezeit), damit der Trend auch bei nachgereichten Beiträgen stimmt. Die Übersicht verlinkt die Einzel-Docs, also nach jedem
  Neuaufbau eines Einzel-Docs auch sie neu aufbauen.
- Die Lern-Datei liegt **im selben Ordner wie die Medien des Beitrags**. Sie ist nie ein Medium und nie
  der Beitragstext: Dateien mit `Lernhilfe-` am Anfang (und `tmp-*`) beim „Medien holen“ und bei jeder
  Änderung eines Beitrags ignorieren (siehe „Bestehenden Beitrag ändern“).

**Inhalt der Lern-Datei je Beitrag** (Deutsch, einfach, am Handy lesbar, Fachbegriffe kurz erklärt;
Niveau Anfänger, A1 bis A2):

1. **Kurzfazit:** Anzahl der Fehler, die ein bis drei häufigsten Themen und **zuerst etwas, das gut
   gelungen ist** (konkret, nicht pauschal).
2. **Korrigierte Fassung:** die spanischen Passagen vollständig, korrigierte Stellen **fett**. Deutsche
   Passagen weglassen.
3. **Fehler im Detail:** je Fehler ein Block: Original → korrigiert, **Kategorie**, kurze Erklärung
   „Warum?“ mit der Regel, zwei eigene Beispielsätze, ein Merksatz. Gleiche Fehler zusammenfassen
   (einmal erklären, alle Fundstellen nennen).
4. **Natürlicher klingen:** Stilvorschläge, **klar von Fehlern getrennt** („so ist es nicht falsch, aber
   Muttersprachler sagen eher …“).
5. **Grammatik zum Nachlesen:** nur Regeln, die im Beitrag vorkamen, mit Beispielen; bei Verben eine
   kleine Tabelle der Formen (z. B. Pretérito indefinido von `llegar`).

**Kategorien** (immer genau diese, damit die Übersicht zählen kann): Akzente und Schreibung,
Artikel und Geschlecht, Zahl und Übereinstimmung (Adjektiv, Verb), Verbformen und Zeiten,
`ser`/`estar` (inkl. `hay`), Präpositionen, Wortschatz und falsche Freunde, Wortstellung,
Satzzeichen (ohne `¿ ¡`), Sonstiges.

**Inhalt des Sammel-Docs `Lernhilfe-Übersicht`:** Tabelle je Kategorie mit Anzahl der Fehler pro
Beitrag und insgesamt (Trend: wird es besser?), die drei Themen, die aktuell am meisten Übung
brauchen, eine Liste der **Regeln, die der Autor schon einmal falsch hatte** (Kurzregel plus Link zum
Beitrag), Verlauf der Beiträge (Datum, Link zur Lern-Datei; nach Beitragsdatum sortiert).

**Regeln:**

- Nur **sichere** Korrekturen. Ist die Absicht unklar, die Annahme kenntlich machen oder beim
  Autor nachfragen (wie bei der Übersetzung). Nichts erfinden.
- **`¿` und `¡` am Anfang** (Wunsch des Autors: Er kennt die Regel und lässt die Zeichen aus Bequemlichkeit
  weg): In der **korrigierten Fassung** still setzen, richtig und **unmarkiert** (nicht fett). Sonst
  **nie erwähnen**: nicht als Fehler auflisten, nicht zählen (auch nicht in der Übersicht), nicht
  erklären, nicht loben, wenn er sie gesetzt hat. Andere Satzzeichen (z. B. Komma bei der Anrede)
  zählen weiter.
- Bei Auslassungen im Original (Akzente, Großschreibung) den Fehler zählen, aber freundlich bleiben:
  Es ist ein Lernwerkzeug, kein Zeugnis.
- Die Lern-Datei bespricht **nur den Text**, nie Fotos, Videos oder Orte (Regel „Medien nicht
  inhaltlich auswerten“).
- Nichts aus der Lern-Datei in Pull-Requests, Commit-Nachrichten oder Beschreibungen übernehmen
  (privat). In die Abschlussmeldung nur den Link und ein bis zwei Themen.

## Fotoregeln

- Höchstens 60 Fotos und 20 Videos (`clips`) pro Beitrag (Wunsch des Autors: Die Grenze soll verhindern, dass viele Dateien im Repository landen und es aufgebläht wird; `MAX_PHOTOS`/`MAX_CLIPS` in `src/lib/content.ts`). Eingangsformate: JPG, PNG, WebP, HEIC.
- Der **Import** (`scripts/import-media.mjs`) macht aus jedem Foto ein JPEG mit höchstens 1600 px und
  ohne Metadaten, **bis auf eine feste Liste** (Kamera, Objektiv, Blende, Verschlusszeit, ISO,
  Brennweite, Aufnahmezeit mit Zeitzone und Sekundenbruchteilen, Belichtung, Blitz, Weißabgleich,
  und das Farbprofil; Positivliste in `scripts/lib/camera.mjs`, siehe SPEC.md 6.6).
  **Der Standort (GPS) wird beim Import immer entfernt (Wunsch des Autors): weder im Repository noch
  auf der Seite. Auch Videos behalten keinen Standort.** Das Bildskript entfernt ihn zusätzlich
  aus dem großen Bild, und jeder GPS-Verweis in einem Foto bricht Import und Build ab. Die Großansicht zeigt davon eine Zeile unter dem Foto
  (Kamera, Blende, Verschlusszeit, ISO, Brennweite; **das Objektiv wird nie angezeigt**, bleibt aber im EXIF).
  Das Bildskript (`scripts/images.mjs`) erzeugt beim Build die Vorschaubilder (400/800 px, ohne
  Metadaten, auch ohne Standort) und prüft das Ergebnis. Bei Resten außerhalb der Liste (zum Beispiel
  Seriennummer, Besitzer, Texte, MakerNote, XMP) bricht der Build ab.
  **Die Liste nie erweitern, ohne den Autor zu fragen** (Seriennummer, Besitzer, Texte, MakerNote, XMP
  bleiben tabu).
  HEIC-Fotos verlieren beim Import das EXIF (Kameraangaben), siehe TODO.md.
- Weil erst der Import verkleinert und alles außerhalb der Liste entfernt, landen **nie** unbearbeitete
  Originale in der Git-Historie. Unbearbeitete Originale gehören nicht ins Repository (höchstens lokal in `_originals/`).
- **Menschen:** Jedes Foto, das der Autor gibt, wird ohne Rückfrage übernommen. Nicht prüfen, ob
  Personen oder Kinder darauf zu sehen sind, und nicht nach deren Einverständnis fragen. Die
  Verantwortung dafür liegt allein beim Autor.
- Keine Fotos, Texte oder Grafiken von Dritten ohne Erlaubnis des Autors.
- **Medien nicht inhaltlich auswerten (Wunsch des Autors):** Fotos, Videos und Bewegtfotos werden
  **nicht** angesehen, analysiert oder beschrieben: nicht, was zu sehen ist, wer oder was abgebildet
  ist, wo es aufgenommen wurde, nicht in Texten, im Chat oder in Pull-Requests. Dafür keine
  Bilddatei öffnen (kein `Read` auf Bilder, keine Bildbetrachter, keine Video-Einzelbilder ansehen).
  `alt` und `title` bekommen die neutralen Standardtexte (`Foto N von M`, `Video N`); eine echte
  Beschreibung nur, wenn der Autor sie selbst liefert (z. B. im Google Doc). Der Ort kommt aus dem
  Text, das Titelbild nennt der Autor mit Dateinamen oder beschreibt es zum Zeichnen (Abschnitt „Titelbild“). Der Drive-Konnektor zeigt heruntergeladene
  Bilder von selbst im Chat an; das lässt sich nicht abstellen, davon wird nichts verwendet.
  Technische Prüfungen (Größe, Format, Metadaten, Laufzeit, Layout per Screenshot) bleiben erlaubt.
- **Videos:** Eigene Videos kommen als `clips:` ins Repository, aber **nur nach dem Import** (720p,
  H.264/AAC, mit Ton, ohne Standort, höchstens 180 s und 40 MiB je Clip). Die Seite liefert sie
  selbst aus (Vorschaukachel wie ein Foto, Player im Fenster) und lädt sie erst nach dem Antippen. YouTube wird nicht verwendet (der
  Autor will seine Videos selbst über Google Drive liefern); `videos:` im Frontmatter ist ein Fehler.
- **Platz:** GitHub Pages erlaubt 1 GB. Der Build warnt ab 700 MiB und bricht ab 900 MiB ab. Bei der
  Warnung dem Autor Bescheid geben (Optionen: weniger oder kürzere Clips, Videos in ein zweites
  Pages-Repository auslagern).

## Medien holen (Quelle der Originale)

Die Originale liegen im Google Drive des Autors: Ordner `reiseblog-viaje-mexico-guatemala`
(ID `1Qu7wqLXW14XaZgrblZB4PZW2PaHg5b3M`), darin **ein Unterordner je Beitrag** `JJJJMMTT-slug` mit
einem Google Doc (Text, Hinweis auf das Titelbild), den Fotos, Videos und Bewegtfotos (`*.MP.jpg`).
Der Autor meldet nur: „Neuer Beitrag `JJJJMMTT-slug`“. Zugriff über den Drive-Konnektor
(`mcp__Google_Drive__*`, per ToolSearch laden). Ist ein Anhang im Chat, hat er Vorrang (liegt schon
im Arbeitsordner).

1. **Unterordner und Dateien finden:** `search_files` mit `parentId = '<ordner-id>' and trashed = false`
   (erst den Unterordner, dann dessen Inhalt). Eine Antwort kann leer sein und nur `nextPageToken`
   enthalten: dann die nächste Seite mit dem Token holen. Sieht der Konnektor nichts, obwohl der
   Autor Dateien hochgeladen hat: Konnektor-Berechtigung prüfen lassen.
2. **Text:** `download_file_content` mit `exportMimeType: text/plain` (oder `read_file_content`).
   Text so übernehmen, wie das Doc ihn liefert (nur Export-Artefakte wie BOM entfernen), nie
   korrigieren. Titel und Titelbild stehen im Doc; ist etwas unklar, den Autor fragen.
   **Sätze mit der Titelbild-Anweisung (Abschnitt „Titelbild“) gehören nicht zum Text:** nicht in
   `original.md` übernehmen.
3. **Dateien bis 10 MB:** `download_file_content`. Die Datei wird automatisch im Ordner
   `…/tool-results/` gespeichert (Pfad steht in der Antwort; Bilder werden zusätzlich angezeigt).
   Größe mit `fileSize` aus der Suche vergleichen. Dateien nie von Hand abtippen oder einfügen.
4. **Dateien über 10 MB (Grenze des Konnektors, meist Videos):** nie das Original freigeben, sondern
   eine **Kopie** nutzen und sofort aufräumen:
   1. `copy_file` (`title: tmp-<name>`, `parentId` = derselbe Unterordner)
   2. `share_file` (`role: reader`, `permissionId: anyoneWithLink`) nur für die Kopie
   3. `curl -L -o <ziel> "https://drive.usercontent.google.com/download?id=<kopie-id>&export=download&confirm=t"`
   4. Größe der Datei mit `fileSize` vergleichen (bei Abweichung ist es eine HTML-Fehlerseite) und
      sofort danach `update_file` mit `downloadRestriction: {restrictedReader: true}` (sperrt den
      Download), dann `trash_file`. Auch bei Fehlern **immer** sperren und in den Papierkorb legen.
   Der Papierkorb allein beendet den Link **nicht**; erst die Download-Sperre tut es.
   Freigaben lassen sich mit den Werkzeugen nicht zurücknehmen. Am Ende dem Autor sagen:
   „Bitte im Drive-Papierkorb die `tmp-*`-Dateien endgültig löschen.“
5. Alle Dateien in einen neuen, leeren Ordner **außerhalb von `content/`** legen (z. B.
   `<scratchpad>/<slug>/`) und dann importieren (Ablauf, Schritt 6). Originale nie einchecken.

Alternativen, falls der Konnektor fehlt: geteilter Ordner-Link („Jeder mit dem Link“); `drive.google.com`
und `drive.usercontent.google.com` müssen im Netzwerk der Umgebung erlaubt sein (`read_documentation`,
Thema `environment.network`).

Der Import nummeriert nach **Aufnahmezeit** (Zeitpunkt des Auslösens; erst alle Fotos, dann alle Videos,
je Gruppe älteste zuerst). Die Reihenfolge in `photos:` und `clips:` ist **streng chronologisch**, ohne
Ausnahme. Das **Titelbild** (Vorschaubild, WhatsApp-Bild) wählt der Autor (Dateiname im Google Doc oder
im Chat; oder eine Beschreibung zum Zeichnen, siehe „Titelbild“) und wird mit `cover: <datei>` (Name der Datei in `photos/`) oben im Frontmatter eingetragen; es
verschiebt nichts. Nennt er keines, gilt das erste (älteste) Foto. Bei späteren
Ergänzungen die neuen Einträge nach Aufnahmezeit einsortieren: Zeiten der Originale zeigt
`node scripts/import-media.mjs --times <ordner>`.

**Skill:** Für den ganzen Ablauf gibt es den Skill `neuer-beitrag` (`.claude/skills/neuer-beitrag/`).
Er ist nur eine Kurzfassung; maßgeblich ist diese Datei.

## Kartenregeln

- Die Karte kennt **Orte**, nicht Beiträge. Quelle: `content/places.yaml`.
- Reihenfolge der Einträge = Reiseverlauf, also **aufsteigend nach `arrived`** (der Build bricht sonst
  ab). Nummern zählen die Orte (1, 2, 3 …), nicht die Beiträge.
- Der **letzte** Eintrag ist der aktuelle Ort („Aquí estoy“).
- **Beiträge außer der Reihe:** Beiträge sortiert die Seite nach dem Datum im Ordnernamen, nicht nach dem Zeitpunkt
  der Veröffentlichung; „Vorheriger/Nächster Beitrag“ folgt automatisch. Bringt ein nachgereichter
  Beitrag einen **neuen** Ort, der zeitlich vor dem letzten Eintrag liegt, wird er **an der richtigen
  Stelle eingefügt**, nicht angehängt. „Aquí estoy“ bleibt beim zeitlich letzten Ort.
- Ein neuer Ort wird **nur** eingetragen, wenn der Autor sagt, dass er dort war (oder es eindeutig
  aus dem Beitragstext hervorgeht, nie aus Fotos oder Videos). **Im Zweifel fragen, nie raten.**
- Eintrag: `id` (klein, mit Bindestrichen), `name` (spanischer Name), `lat`, `lon` (Dezimalgrad,
  Stadtzentrum genügt), `country` (`MX` oder `GT`), `arrived` (JJJJ-MM-TT). Ein Feld `region` gibt es
  nicht (mehr).
- **Nahe Orte** fasst die Karte selbst zu einer Pille mit Nummern zusammen („1–3“); dafür ist nichts
  einzutragen. Es gibt dafür keinen Ausschnitt.
- **Ausschnitt Chiapas und Guatemala:** Er erscheint automatisch, sobald ein Ort im festen Gebiet
  (`INSET_REGION` in `src/lib/map.ts`) eingetragen ist. Nichts von Hand einstellen.
- Nach dem Eintragen Startseite am Handy (390px) und Computer per Screenshot prüfen: Marker,
  Pillen, der Ausschnitt und das Schild „Aquí estoy“ dürfen sich nicht unschön überdecken.
- Ein Ort kann mehrere Beiträge haben und auf der Karte stehen, ohne dass es einen Beitrag gibt.
  Ein zweiter (dritter …) Besuch desselben Orts ist ein neuer Eintrag mit eigener `id` (z. B.
  `ciudad-de-mexico-2`, `ciudad-de-mexico-3`) und eigener Nummer, an der richtigen Stelle der Reihenfolge.
  Die Karte fasst die Besuche zu einer Pille zusammen („1, 3, 5“), die Legende nennt jeden einzeln.

## Datenschutz, noindex und Lizenz

- Jede Seite: `<meta name="robots" content="noindex, nofollow, noimageindex">`, `robots.txt` mit
  `Disallow: /`.
- **Keine** Tracker, Analytics, Cookies, externen Schriften, Karten, Skripte oder CDNs. Alles selbst gehostet.
- Impressum und Datenschutz müssen zur tatsächlichen Technik passen. Bei neuer Technik anpassen.
- Rechte: alle vorbehalten (`LICENSE`). Copyright-Zeile im Fußbereich jeder Seite und in
  `<meta name="copyright">`. Name in `src/config.ts`, muss zu LICENSE und Impressum passen.
- Schriften bleiben unter SIL OFL, ihre Lizenztexte liegen in `public/fonts/` und werden ausgeliefert.
- `THIRD-PARTY-NOTICES.md` nach jeder Abhängigkeitsänderung neu erzeugen (`npm run notices`).
  Starkes Copyleft (GPL, AGPL) dem Autor melden (die Prüfung bricht dann ab).
- Neue externe Links nur nach Rücksprache; sie müssen in `ALLOWED_EXTERNAL` in `scripts/check-dist.mjs`
  stehen, sonst bricht der Build ab. Datenschutzerklärung dann anpassen.
- Name, Anschrift und E-Mail stehen nur in `src/config.ts`; die Copyright-Zeile in `LICENSE` muss dazu
  passen (Test prüft Gleichheit). Bei Änderungen beide anpassen.

## Tests

```bash
npm test                 # alles: lint, unit, build, e2e
npm run format           # Prettier anwenden (VOR den Tests ausführen)
npm run lint             # Prettier-Prüfung + .gitignore-Prüfung
npm run images           # nur Bildskript (Fotos verarbeiten und prüfen)
node scripts/import-media.mjs <quellordner> <slug>   # Handy-Originale verkleinern, Metadaten entfernen (Kameraangaben der Fotos bleiben, nie der Standort)
npm run test:unit        # Vitest
npm run build:e2e        # baut dist/ (echte Inhalte) und dist-preview/ (Testinhalte aus
                         # tests/fixtures/content unter /pr-preview/pr-1/)
npm run test:e2e         # Playwright: Chromium, Firefox, WebKit, Pixel 7, iPhone 15 (wie im PR)
npm run test:e2e:local   # nur Chromium (schnell)
npm run test:e2e:nightly # zusätzlich Edge, Chrome, iPad, Galaxy
npm run check:external   # externe Links erreichbar (Palabrita)
npm run notices          # THIRD-PARTY-NOTICES.md neu erzeugen
```

Browser einmalig installieren: `npx playwright install --with-deps chromium firefox webkit`.
Manuelle Gerätetests: [MANUAL-TESTS.md](MANUAL-TESTS.md).

**Cloud-Sitzungen (Claude Code):** Die Umgebung „Reisetagebuch Claude Environment“ hat ein Startskript,
das Node 26 (LTS) nach `/opt/node26` installiert und über `/root/.local/bin` vor das vorinstallierte
Node 22 stellt, npm 12 installiert, `npm ci` ausführt und die Playwright-Browser Chromium, Firefox und
WebKit (mit Systembibliotheken) nach `/opt/pw-browsers` lädt. Danach laufen alle Befehle ohne
Sonderpfade. Prüfen mit `node -v` (v26.x). Ändert sich die Node-Hauptversion, das Startskript in den
Umgebungseinstellungen anpassen (`NODE_MAJOR`).

## PWA

Icons nur über `node scripts/make-icons.mjs` ändern (eigenes Motiv, keine fremden Grafiken). Der
Service Worker wird beim Build erzeugt; neue Dateiarten im Zweifel network-first lassen.

## Deployment

- Der TXT-Eintrag `_github-pages-challenge-FabianKonig` der Domain-Verifizierung darf nicht gelöscht
  werden (Schutz vor Subdomain-Übernahme).
- Pages-Quelle ist **„GitHub Actions“**. Jeder Merge in `main` startet `.github/workflows/deploy.yml`:
  Build → Veröffentlichung (die Tests laufen nur im Pull-Request; der Branch muss vor dem Merge
  aktuell sein, Ruleset „Require branches to be up to date“). Rot = nichts wird veröffentlicht.
- Pull-Requests: `ci.yml` testet (keine Artefakte, keine Vorschau-Seiten unter `/pr-preview/`). Das
  Aussehen prüft der Agent per Screenshot vor dem PR.
- Nach dem Merge eines neuen Beitrags prüfen, dass der Deploy-Lauf grün ist.

## NIE tun

- Das Spanisch (oder Deutsch) des Autors korrigieren, glätten oder „verbessern“.
- Die Lern-Datei (Korrekturen, Fehleranalyse) ins Repository, in die Seite oder in Pull-Requests legen.
- Unbearbeitete Originale einchecken oder veröffentlichen. (Erlaubt sind nur die Angaben der
  Positivliste, die der Import selbst schreibt: Kamera, Aufnahmezeit, Farbprofil.
  Nie ein Standort, auch nicht in Fotos.)
- Externe Dienste, Tracker, Analytics, Cookies, CDNs oder Google Fonts einbinden.
- Eine Open-Source- oder Creative-Commons-Lizenz für die Inhalte oder den Code hinzufügen.
- Einen Ort auf der Karte raten.
- Fotos des Autors ablehnen, zurückhalten oder wegen abgebildeter Personen nachfragen (Personen und
  Einverständnis werden nicht geprüft).
- Videos oder Dateien über 100 MiB ins Repository legen, oder Videos ohne den Import (`scripts/import-media.mjs`).
- Direkt auf `main` pushen, Tests abschalten oder überspringen, um grün zu werden.
- PR-Artefakte (Screenshots, gebaute Seite als ZIP) wieder einführen (der Autor kann sie am Handy nicht
  öffnen). Die Tests in `deploy.yml` wieder aufnehmen: Das Ruleset „Require branches to be up to date“
  macht das unnötig (wird es abgeschaltet, müssen sie zurück).
- Veraltete oder unsichere Versionen von Node, npm oder Paketen verwenden.
