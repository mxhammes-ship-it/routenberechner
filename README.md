# Laufrunde

Laufrunde generiert automatisch reale, begehbare Laufstrecken in der Stadt und Region Bern. Startpunkt per Klick auf die Karte wählen, Distanz (5–35 km) und Streckenprofil („Flach“ oder „Wellig“) angeben – die App berechnet über OpenRouteService passende Rundwege und Hin-und-zurück-Strecken und zeigt die drei besten Treffer mit Distanz, Höhenmetern und Höhenprofil. Routen lassen sich lokal im Browser speichern.

Der MVP ist für die persönliche Nutzung auf Desktop oder Laptop bestimmt und läuft nur lokal.

## Voraussetzungen

- Node.js 20 oder neuer
- npm
- ein kostenloser OpenRouteService-API-Key (siehe unten)

## Installation

```bash
npm install
cp .env.example .env.local
npm run dev
```

Danach läuft die App unter <http://localhost:3000>.

## OpenRouteService-Key registrieren

1. Auf <https://openrouteservice.org/dev/#/signup> ein kostenloses Konto erstellen.
2. Im Dashboard einen API-Key (Standard-Token) anlegen.
3. Den Key in `.env.local` eintragen:

```
OPENROUTESERVICE_API_KEY=dein-key
```

Der Key wird ausschliesslich serverseitig gelesen und niemals an den Browser ausgeliefert. `.env.local` ist per `.gitignore` vom Repository ausgeschlossen.

## Tests, Typecheck, Lint, Build

```bash
npm test          # Unit-Tests (Vitest, ohne echte API-Aufrufe)
npm run typecheck # TypeScript im Strict Mode
npm run lint      # ESLint
npm run build     # Produktions-Build
```

## Wie die Routengenerierung funktioniert

1. **Kandidatenpool:** Für jede Suche werden mehrere Kandidaten erzeugt:
   - **Rundwege** über die Round-Trip-Funktion von OpenRouteService mit vier verschiedenen Seeds (unterschiedliche Formen und Richtungen).
   - **Hin-und-zurück-Strecken** in sechs Himmelsrichtungen: Der Wendepunkt wird zunächst anhand der halben Zieldistanz (Luftlinie, mit Faktor 0,8 für den Umwegzuschlag) geschätzt. Weicht die Streckenlänge stark ab, wird der Wendepunkt genau einmal nachkorrigiert. Distanz und Anstieg der Gesamtstrecke ergeben sich aus dem Hinweg: Distanz × 2, Anstieg = Anstieg + Abstieg des Hinwegs.
2. **Routing-Parameter:** Profil `foot-walking`, Präferenz `recommended`, Höhendaten aktiviert, Fähren und Furten werden vermieden. Über die ORS-Gewichtungen werden ruhige (`quiet`) und grüne (`green`) Wege bevorzugt. Kurze Treppen bleiben zulässig.
3. **Höhenmeter:** Bevorzugt werden die ORS-Werte für Anstieg/Abstieg verwendet. Das Höhenprofil wird zusätzlich aus den Höhenkoordinaten berechnet; die Höhen werden mit einem gleitenden Mittel (Fenster 3) geglättet und Höhenänderungen unter 1 m werden als Rauschen ignoriert.
4. **Bewertung:** Jeder Kandidat erhält einen Score aus vier Kriterien:
   - Distanzabweichung: 45 %
   - Einhaltung des Höhenmeterbereichs: 35 % („Flach“: bis 20 hm, „Wellig“: 21–100 hm; ausserhalb linear abnehmend)
   - Ruhe (aus ORS-`noise`-Daten): 12 %
   - Grünanteil (aus ORS-`green`-Daten): 8 %
5. **Duplikatfilter:** Kandidaten, die sich zu mehr als 85 % räumlich mit einer bereits gewählten Route überschneiden (verglichen über gerasterte Koordinaten), werden verworfen. Reicht das nicht für drei Ergebnisse, wird der Grenzwert kontrolliert auf 92 % bzw. 98 % gelockert.
6. **Transparenz:** Die drei besten Treffer werden unabhängig von ihrer Streckenform angezeigt. Abweichungen von Distanz und Höhenprofil werden immer ausgewiesen; fehlende Routen werden nicht erfunden.

## Bekannte Grenzen des MVP

- Die Round-Trip-Länge von OpenRouteService ist nur ein Zielwert – tatsächliche Distanzen können abweichen; die Abweichung wird transparent angezeigt.
- Die Ruhe- und Grünwerte stammen aus OpenStreetMap-Daten und sind nicht überall vollständig gepflegt.
- Höhenmeter basieren auf einem Geländemodell und können von GPS-Uhren abweichen.
- Es gibt keine Adresseingabe, keine Standortabfrage, keinen GPX-Export, keine Navigation und keine Benutzerkonten.
- Gespeicherte Routen liegen nur im localStorage des Browsers; das Löschen der Browserdaten entfernt sie.
- Das kostenlose ORS-Kontingent ist begrenzt (Stand: 2000 Directions-Anfragen/Tag, 40/min). Eine Suche verbraucht rund 10–16 Anfragen.
- Die UI ist für Desktop optimiert; auf kleinen Bildschirmen funktioniert sie, ist aber nicht dafür gestaltet.

## Nutzungs- und Attributionsregeln

- **OpenStreetMap-Kacheln:** Die Karte nutzt die öffentlichen OSM-Tile-Server. Deren [Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) erlaubt nur moderate, persönliche Nutzung – für den lokalen MVP in Ordnung, für eine Veröffentlichung wäre ein eigener Tile-Provider nötig. Die Attribution „© OpenStreetMap-Mitwirkende“ wird jederzeit angezeigt ([Lizenz: ODbL](https://www.openstreetmap.org/copyright)).
- **OpenRouteService:** Die Nutzung unterliegt den [ORS Terms of Service](https://openrouteservice.org/terms-of-service/). Das Routing basiert ebenfalls auf OpenStreetMap-Daten.
