# Spezifikation: Zugangsschutz und Self-Hosting (Entwurf)

**Status:** Entwurf, nichts davon ist umgesetzt. Stand: 06.12.2026.
Diese Datei steht bewusst allein. Sie ändert keine andere Datei. Erst nach Freigabe durch den Autor
werden SPEC.md, AGENTS.md, README.md, TODO.md, die Workflows und die Datenschutzerklärung angepasst
(Abschnitt 9).

## 1. Ziel und Nicht-Ziele

**Ziel:** Die Seite `https://viaje.fabiankonig.de` ist nur für Freunde und Familie erreichbar, die das
**eine gemeinsame Passwort** kennen. Das Repository wird privat. Die Seite läuft auf dem eigenen VPS des
Autors, nicht mehr auf GitHub Pages.

**Nicht-Ziele (Entscheidung des Autors):**

- Keine Einzelzugänge: Es ist nicht nötig, einen einzelnen Freund zu sperren.
- Keine Login-Seite, kein E-Mail-Code, keine persönlichen Links.
- Keine automatische Aktualisierung (WhatsUp Docker bleibt vorerst manuell).
- Kein GitHub Pro und damit kein Branch-Schutz.
- Keine WhatsApp-Linkvorschau (sie kann sich nicht anmelden).

**Schutzniveau:** Ein Hindernis gegen Fremde und Suchmaschinen, kein Hochsicherheitszugang. Wer das
Passwort hat, kann es weitergeben. Zurückziehen geht nur durch ein **neues Passwort für alle**.

## 2. Entscheidungen

| Thema              | Entscheidung                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------- |
| Zugang             | Basic Auth in Traefik, **ein** Benutzername und **ein** Passwort für alle                    |
| Eingang            | Traefik im Docker-Container des Autors (Zertifikate selbst über Let's Encrypt)               |
| Seite              | Eigener Docker-Container mit schlankem Webserver (nginx), nur `dist/`                        |
| Registry           | GitHub Container Registry (GHCR), **privates** Paket                                         |
| Update auf dem VPS | Manuell per Klick in WhatsUp Docker (WUD), später evtl. automatisch                          |
| Repository         | Privat, ohne GitHub Pro, **ohne Branch-Schutz**                                              |
| Tests              | Laufen wieder im Deploy-Lauf (Ersatz für das Ruleset, siehe 4.3)                             |
| DNS                | A-/AAAA-Eintrag `viaje` bei IONOS auf die VPS-IP                                             |
| Brute-Force-Schutz | Fail2ban auf dem VPS (liest das Traefik-Zugriffsprotokoll)                                   |
| Ausnahmen          | `manifest.webmanifest`, `icons/` und `favicon.svg` ohne Passwort (für die PWA), sonst alles geschützt |

## 3. Architektur

```
Beitrag gemergt in main
  → GitHub Actions: Tests → Build (dist/) → Docker-Image → Push nach GHCR (privat)
  → Autor klickt in WUD „Update“ für den Blog-Container
  → VPS zieht das neue Image und startet den Container neu

Leser (Handy/Computer)
  → https://viaje.fabiankonig.de
  → Traefik (HTTPS, Passwortabfrage, Ratenbegrenzung, Zugriffsprotokoll)
  → Container „viaje“ (nginx, Port 8080, nur statische Dateien)
```

Fail2ban liest das Zugriffsprotokoll von Traefik und sperrt IP-Adressen nach mehreren Fehlversuchen.
Der VPS holt sich Images selbst (Pull). GitHub bekommt **keinen** Zugang zum Server.

## 4. Komponenten

### 4.1 Repository (privat)

- Sichtbarkeit auf **privat** stellen, erst nachdem die Seite auf dem VPS läuft und DNS umgestellt ist
  (sonst geht die Seite auf GitHub Pages sofort offline, siehe Abschnitt 8).
- Ohne GitHub Pro gibt es **keine** geschützten Branches und kein Ruleset. Folgen: Ein Direkt-Push auf
  `main` ist technisch möglich, ein roter PR ließe sich mergen, und „Require branches to be up to date“
  gibt es nicht. Die Regeln in AGENTS.md („nie direkt auf `main`“, „Squash and merge“) bleiben als
  Disziplin bestehen, werden aber nicht mehr von GitHub erzwungen.
- Die Aussage „Das Repository ist öffentlich“ (AGENTS.md, README.md, Hinweis zu `hidden`) entfällt.
  Versteckte Beiträge sind dann nur noch für Menschen mit Repo-Zugriff lesbar. Der Hinweis wird
  entsprechend angepasst.
- Actions-Minuten sind in privaten Repos im Gratis-Tarif begrenzt. **Zu prüfen** (Autor): Reicht das
  Kontingent für die CI und die Deploy-Läufe?

### 4.2 Docker-Image

Neue Dateien im Repository (erst bei Umsetzung): `Dockerfile`, `docker/nginx.conf`, `.dockerignore`.

- **Basis:** `nginxinc/nginx-unprivileged` (läuft ohne Root, Port 8080), Version fest und mit
  Digest gepinnt (wie bei Paketen und Actions: exakt, aktuell stabil).
- **Inhalt:** Nur das Ergebnis von `npm run build` (`dist/`). Kein Quellcode, kein `content/`, keine
  Originale. Gebaut wird in der CI, das Image kopiert nur `dist/`.
- **Keine Zugangsdaten im Image** (kein Passwort, kein Hash, kein Token).
- **Schichten:** Medien (Fotos, Videos) und der Rest (HTML, Skripte, Schriften) liegen in getrennten
  Schichten. So lädt ein neuer Beitrag nur Geändertes hoch und herunter, nicht jedes Mal die ganze
  Seite. Ob das mit der Struktur von `dist/` sauber geht, wird bei der Umsetzung geprüft.
- **Tags:** `latest` (für WUD) und `sha-<Commit>` (für Rollback und Nachvollziehbarkeit).
- **Beschriftung:** OCI-Label `org.opencontainers.image.source` zeigt auf das Repo (so ordnet GHCR das
  Paket zu).
- **Healthcheck:** Anfrage an `/robots.txt` im Container.

**Webserver-Verhalten (`docker/nginx.conf`):**

- Verzeichnisse liefern `index.html`; `/pfad` leitet mit **relativer** Weiterleitung auf `/pfad/`
  (`absolute_redirect off`, sonst falsche Adresse hinter dem Proxy). Wie bisher bei GitHub Pages.
- Unbekannte Adresse → `404.html` mit Status 404.
- Cache: HTML und `sw.js` **nie langlebig** (`no-cache`), `_astro/` (Dateien mit Hash im Namen) und
  Medien lange und `immutable`.
- Videos: Bereichsanfragen (Range, Antwort 206) müssen funktionieren (der Player springt darin).
- Richtige Content-Types, auch `manifest.webmanifest` (`application/manifest+json`) und `.mp4`.
- Antwort-Header: `X-Robots-Tag: noindex, nofollow, noimageindex`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`. Kein Verzeichnislisting, `server_tokens off`.
- Kein HTTPS im Container. HTTPS beendet Traefik.

### 4.3 Deploy-Workflow (`deploy.yml`)

Der Ablauf nach jedem Merge auf `main` (und manuell):

1. **Tests** (`npm test`: Lint, Unit, Build, E2E). Das ersetzt das fehlende Ruleset: Ein roter Stand
   wird nicht veröffentlicht. Damit gilt wieder, was AGENTS.md für den Fall ohne Ruleset vorsieht.
2. **Build** mit `SITE_URL=https://viaje.fabiankonig.de` (Bildskript, Astro, Build-Prüfung). Größenwarnung
   bleibt (Grenzen siehe Abschnitt 10).
3. **Image bauen** und mit `GITHUB_TOKEN` (Recht `packages: write`) nach GHCR pushen
   (`ghcr.io/fabiankonig/viaje-mexico-guatemala`, Name klein geschrieben).
4. **Smoke-Test des Images** in der CI (siehe Abschnitt 7), bevor gepusht wird.

Weitere Regeln: Actions nur mit Commit-Hash pinnen (Tag als Kommentar), `concurrency` damit sich zwei
Deploys nicht überholen, nur minimale Rechte (`contents: read`, `packages: write`). Die Pages-Jobs
(`upload-pages-artifact`, `deploy-pages`) entfallen.

### 4.4 Traefik und Container auf dem VPS

Beispiel für die Compose-Datei des Blogs. Namen von Netzwerk, Entrypoint und Zertifikats-Resolver sind
Platzhalter und müssen zur bestehenden Traefik-Konfiguration passen.

```yaml
services:
  viaje:
    image: ghcr.io/fabiankonig/viaje-mexico-guatemala:latest
    restart: unless-stopped
    networks: [proxy]
    labels:
      - traefik.enable=true
      - traefik.docker.network=proxy
      - traefik.http.services.viaje.loadbalancer.server.port=8080
      # geschützter Router (alles)
      - traefik.http.routers.viaje.rule=Host(`viaje.fabiankonig.de`)
      - traefik.http.routers.viaje.entrypoints=websecure
      - traefik.http.routers.viaje.tls.certresolver=letsencrypt
      - traefik.http.routers.viaje.middlewares=viaje-auth,viaje-rate
      - traefik.http.middlewares.viaje-auth.basicauth.usersfile=/auth/viaje.htpasswd
      - traefik.http.middlewares.viaje-auth.basicauth.realm=Viaje
      - traefik.http.middlewares.viaje-rate.ratelimit.average=20
      - traefik.http.middlewares.viaje-rate.ratelimit.burst=100
      # offener Router (nur PWA-Dateien), höhere Priorität
      - traefik.http.routers.viaje-open.rule=Host(`viaje.fabiankonig.de`) && (Path(`/manifest.webmanifest`) || Path(`/favicon.svg`) || PathPrefix(`/icons/`))
      - traefik.http.routers.viaje-open.priority=100
      - traefik.http.routers.viaje-open.entrypoints=websecure
      - traefik.http.routers.viaje-open.tls.certresolver=letsencrypt
      # WhatsUp Docker
      - wud.watch=true
      - wud.watch.digest=true
networks:
  proxy:
    external: true
```

- **Passwortdatei:** `viaje.htpasswd` liegt **nur auf dem VPS** und wird in den **Traefik-Container**
  gemountet (nicht in den Blog-Container), z. B. nach `/auth/`. Das ist eine einmalige Änderung an der
  Traefik-Compose-Datei. Ob Traefik die Datei bei Änderung selbst neu liest oder neu gestartet werden
  muss, wird bei der Umsetzung geprüft.
- **Ratenbegrenzung** (`ratelimit`) bremst Dauerfeuer, ersetzt aber nicht Fail2ban. Die Werte sind
  Startwerte. Die Seite lädt viele Bilder auf einmal, der `burst` darf deshalb nicht zu klein sein.
- **Zertifikat:** Traefik holt es selbst bei Let's Encrypt (wie bei den anderen Diensten).

### 4.5 Gemeinsames Passwort

- **Ein** Benutzername (z. B. `viaje`) und **ein** Passwort. Beide gibt der Autor an die Freunde weiter
  (der Browser fragt nach beidem).
- Das Passwort ist lang und zufällig (mindestens 16 Zeichen oder 5 Zufallswörter), nie im Repository,
  in Commits, Pull-Requests oder Chats.
- Gespeichert wird nur der **bcrypt-Hash** in `viaje.htpasswd` (erzeugt auf dem Server, z. B. mit
  `htpasswd -nbB`). Ein Klartext-Passwort kommt nirgends in die Dateien.
- **Passwort ändern** (z. B. wenn es in falsche Hände geraten ist): neuen Hash erzeugen, Datei
  ersetzen, allen Freunden das neue Passwort schicken. Zeitweilig sind dann alle ausgesperrt, bis sie
  es neu eingeben.
- Am Handy merkt sich der Browser das Passwort. Es gibt kein „Abmelden“ (Eigenart von Basic Auth).

### 4.6 Fail2ban

Fail2ban ist auf dem VPS schon eingerichtet. Für den Blog muss gelten:

- **Zugriffsprotokoll von Traefik** ist eingeschaltet und liefert die echte Client-IP.
- Ein Filter erkennt fehlgeschlagene Logins (Status **401** auf `viaje.fabiankonig.de`).
- Die Sperre greift auch für Docker-Container (Regeln in der Kette `DOCKER-USER`), sonst wirkt sie
  nicht auf Dienste hinter Docker.
- Werte (Versuche, Zeitraum, Sperrdauer) liest der Autor aus `jail.local` nach. Ein üblicher Startwert
  wäre 5 Fehlversuche in 10 Minuten, 1 Stunde Sperre. **Wichtig für Freunde:** Wer sich mehrmals
  vertippt, sperrt sich selbst für diese Zeit aus.

### 4.7 Ausnahmen ohne Passwort

Nur diese Pfade sind offen, weil Browser sie ohne Zugangsdaten abrufen:

- `/manifest.webmanifest` (Web-App-Manifest wird ohne Zugangsdaten geladen, sonst 401)
- `/icons/*` und `/favicon.svg` (Startbildschirm-Icons, Tab-Icon)

Alles andere ist geschützt, auch `robots.txt` und `og-default.jpg`. Es liegt dort nichts Privates, aber
es gibt keinen Grund, mehr zu öffnen. Die Liste wird bei der Umsetzung gegen die gebaute Seite
abgeglichen (z. B. weitere Icon-Pfade).

### 4.8 Updates mit WhatsUp Docker

- Der Blog-Container trägt die Labels `wud.watch=true` und `wud.watch.digest=true`. WUD erkennt neue
  Images mit demselben Tag `latest` über den Digest.
- **Registry-Zugang:** WUD bekommt ein GitHub-Token mit **nur** Leserecht auf Pakete (`read:packages`)
  für `ghcr.io`. Das Token liegt nur in der WUD-Konfiguration auf dem VPS, nie im Repo. Der erste Pull
  auf dem VPS braucht denselben Zugang (`docker login ghcr.io`). Die genauen Einstellungsnamen werden bei
  der Umsetzung der WUD-Dokumentation entnommen.
- **Aktualisieren:** Der Autor klickt in der WUD-Oberfläche auf „Update“ beim Blog-Container. **Es gibt
  vorerst keinen automatischen Trigger.** Ein späterer Auto-Trigger darf nur den Blog betreffen, nicht
  die anderen Container (Entscheidung vertagt).
- **Rollback:** Image-Tag `sha-<Commit>` des letzten guten Stands in der Compose-Datei eintragen.

## 5. Datenschutz und Impressum

Die Datenschutzerklärung (`/datenschutz/`) muss zur neuen Technik passen (bei Umsetzung ändern):

- **Hoster:** nicht mehr GitHub Pages/GitHub (USA), sondern der **eigene VPS** (Standort und Anbieter
  eintragen).
- **Protokolle:** Traefik schreibt Zugriffsprotokolle (IP-Adresse, Zeit, Adresse, Browserkennung);
  Aufbewahrungsdauer festlegen und per Rotation durchsetzen. Fail2ban speichert gesperrte IP-Adressen
  vorübergehend.
- **Zugangsschutz:** Hinweis auf die Passwortabfrage (technisch notwendig, kein Tracking, keine Cookies:
  der Browser merkt sich die Zugangsdaten selbst).
- **Let's Encrypt:** Zertifikate entstehen auf dem Server, Besucher sind nicht betroffen.
- **GitHub:** nur noch Entwicklungs- und Build-Plattform, Leser kontaktieren GitHub nicht mehr. Der
  Link zur GitHub-Datenschutzerklärung und der Eintrag in `ALLOWED_EXTERNAL` (`scripts/check-dist.mjs`)
  entfallen oder bleiben nur, wenn er noch gebraucht wird.
- Weiterhin keine Cookies, keine Analyse, keine externen Schriften. Keine Rechtsberatung: vor
  Veröffentlichung prüfen lassen. Das Impressum bleibt inhaltlich gleich.

## 6. Betrieb

- **VPS:** ist aktuell offline. Vor dem Einsatz: Betriebssystem-Updates, Firewall (nur 22, 80, 443),
  SSH nur mit Schlüssel, automatische Sicherheitsupdates.
- **Verfügbarkeit:** Der Blog hängt an deinem Server (kein Rückfall auf GitHub Pages möglich, da das
  Repo privat ist). Container `restart: unless-stopped`. Empfohlen: ein externer Erreichbarkeits-Check
  (läuft beim Autor, nicht auf der Seite).
- **Gemeinsamer Server:** Ein Neustart oder Fehler von Traefik trifft alle Dienste auf dem VPS.
- **Sicherung:** Eine eigene Sicherung der Seite ist nicht nötig (Quelle = Repo, Image = GHCR). Zu
  sichern sind nur `viaje.htpasswd`, die Traefik- und Compose-Dateien.
- **Von unterwegs:** Wartung geschieht vom Handy. Deshalb möglichst wenig Handarbeit (siehe 4.8).

## 7. Tests und Abnahme

**Automatisch (CI, Smoke-Test des gebauten Images, ohne Traefik):**

- `/` liefert 200, HTML und `sw.js` mit `Cache-Control: no-cache`, Dateien unter `_astro/` mit
  `immutable`.
- `/<beitrag>` (ohne Schrägstrich) leitet **relativ** auf `/<beitrag>/` weiter.
- Unbekannte Adresse liefert 404 mit der eigenen 404-Seite.
- Ein `.mp4` mit Bereichsanfrage liefert 206.
- `manifest.webmanifest` hat den richtigen Content-Type.
- Die Antwort-Header aus 4.2 sind gesetzt (`X-Robots-Tag` u. a.).
- Im Image liegt kein Quelltext, kein `content/`, kein Passwort.

**Von Hand (Autor, nach jeder Änderung an Traefik oder Passwort), dazu Eintrag in MANUAL-TESTS.md:**

- Aufruf ohne Passwort → 401 mit Passwortfenster; mit richtigem Passwort → Seite.
- Falsches Passwort mehrfach → Fail2ban sperrt (und Sperre läuft ab).
- Manifest und Icons ohne Passwort erreichbar, alles andere nicht.
- Seite am Handy: Passwort speichern, Startbildschirm-Icon, Offline-Modus nach dem Laden.
- Video abspielen und darin springen.
- Zertifikat gültig (HTTPS ohne Warnung), `http://` leitet auf `https://` um.

## 8. Umstellung (Reihenfolge)

1. VPS vorbereiten (Updates, Firewall, Fail2ban-Filter für Traefik).
2. Dockerfile, nginx-Konfiguration und neuen `deploy.yml` bauen, Image nach GHCR pushen. Das Repo ist
   noch öffentlich und GitHub Pages läuft weiter.
3. Blog-Container zunächst unter einer **Test-Adresse** (z. B. `viaje-test.fabiankonig.de`, eigener
   A-Eintrag) mit Passwort starten und die Handprüfung aus Abschnitt 7 durchführen.
4. DNS umstellen: `viaje` von CNAME auf `fabiankonig.github.io.` auf A/AAAA zum VPS. Niedrige TTL
   vorher setzen.
5. In GitHub die eigene Domain bei Pages entfernen und Pages abschalten. **Den TXT-Eintrag
   `_github-pages-challenge-FabianKonig` nicht löschen** (Schutz vor Übernahme der Subdomain).
6. Repository auf **privat** stellen.
7. Dokumente aktualisieren (Abschnitt 9), `public/CNAME` entfernen, Testadresse abbauen.

Reihenfolge ist wichtig: Wer das Repo vor dem DNS-Wechsel privat macht, nimmt die Seite vorübergehend
vom Netz.

## 9. Betroffene Dateien bei der Umsetzung

- **Neu:** `Dockerfile`, `docker/nginx.conf`, `.dockerignore`, Smoke-Test-Skript, Beispiel-Compose-Datei
  (ohne Zugangsdaten).
- **Geändert:** `.github/workflows/deploy.yml`, `SPEC.md` (Abschnitt 7 Deployment, Datenschutz),
  `AGENTS.md` (Deployment, „Repository ist öffentlich“, „NIE tun“: Test-Regel), `README.md`,
  `TODO.md`, `MANUAL-TESTS.md`, Datenschutzseite, ggf. `scripts/check-dist.mjs`.
- **Entfällt:** `public/CNAME`, Pages-Teile des Workflows.

## 10. Offene Punkte

1. **Fail2ban-Werte** (Versuche, Zeitraum, Sperrdauer) aus `jail.local` nachsehen.
2. **Actions-Minuten:** Reicht das Gratis-Kontingent mit Tests im Deploy-Lauf?
3. **Größengrenzen:** Das Pages-Limit (1 GB; Warnung 700 MiB, Abbruch 900 MiB) entfällt. Stattdessen
   zählen Speicherplatz auf dem VPS und die Kontingente in der GHCR. Neue Grenzen festlegen.
4. **Namen auf dem VPS:** Netzwerk, Entrypoint und Zertifikats-Resolver von Traefik.
5. **Benutzername** für das gemeinsame Passwort (Vorschlag: `viaje`).
6. **Aufbewahrungsdauer** der Zugriffsprotokolle (für die Datenschutzerklärung).
7. **Spätere Automatisierung** des WUD-Updates (nur für den Blog), erst nach Erfahrung mit dem
   manuellen Ablauf.
8. **Rechtliche Prüfung** der angepassten Datenschutzerklärung.

## 11. Risiken

- Kein Branch-Schutz: ein Fehler beim Merge kann veröffentlicht werden (gemildert durch Tests im
  Deploy-Lauf).
- Der VPS ist der einzige Ort der Seite: Ausfall = Seite weg, auch unterwegs.
- Ein geteiltes Passwort lässt sich nicht gezielt entziehen; Wechsel trifft alle.
- Fail2ban kann Freunde aussperren, die sich vertippen (gleiche öffentliche IP, z. B. Familie im selben
  WLAN, sperrt alle dort).
- Das Passwortfenster von Basic Auth ist schlicht und lässt sich nicht gestalten.
