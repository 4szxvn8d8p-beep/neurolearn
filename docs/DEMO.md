# Demo und Präsentation

## Vorbereitung (einmalig, vor der Präsentation)
```bash
npm run demo:reset     # nur web/data/demo wird gelöscht
npm run demo           # http://localhost:3000, Banner «Demo-Modus»
```
Optional `ollama serve` mit `qwen3:4b`. Die Demo funktioniert vollständig auch **ohne** Modell. Das ist sogar ein Argument: Rechnung, Belege und Regeln kommen nicht aus dem Modell.

Der Demo-Modus legt automatisch an:
- Bereich **«Example history (fictitious)»** mit `fixtures/Map-Scale.pdf`, Seite 1 ausgewählt, Thema bestätigt.
- Vier **vorbereitete** Einheiten über sechs Tage (Skizze, interaktiv, eine Wiederholung, Text mit sicherem Fehler). So zeigen die Diagramme im Profil Inhalt. Sie sind als Beispiel gekennzeichnet und zählen nie für Vergleiche.
- Leiste **Demo-Uhr**: «+25 h» spult die Zeit vor (simulierte Sitzungen sind markiert und gelten nicht als echter Abruf). Ausserdem «Uhr zurücksetzen» und «Demo-Daten zurücksetzen».

## Ablauf (≈ 6 Minuten)
1. **Heute** (30 s): eine einzige Hauptaktion, fällige Wiederholung, letzte Ergebnisse, Empfehlung «Noch keine belastbare Empfehlung» mit Fallzahlen. Botschaft: Die App unterstellt keinen Lerntyp.
2. **Lernprofil-Test** (1 min, nur anspielen): Profil → Test. Ein Wegenetz als Text, eines als Skizze, eines zum Antippen. Erklären: Reihenfolge und Zuordnung rotieren, Kurzabruf nach Pause, das Ergebnis ist nur ein Startpunkt.
3. **Eigene Unterlagen** (1 min): neuen Bereich «Geography» anlegen, `fixtures/Map-Scale.pdf` hineinziehen (Fortschritt), beide Seiten auswählen, Themen vorschlagen. Es entstehen zwei Kartenthemen, jedes mit eigenem Massstab. Eines bestätigen.
4. **Coach mit Quellen** (1 min):
   - «How far is 4 inches in real life?» → Rückfrage «Welche Karte meinst du?», weil beide Seiten ausgewählt sind.
   - «Trail Map» wählen → **8,000 ft**, Rechenweg, Beleg «Map-Scale.pdf, page 1», Klick zeigt die markierte Stelle.
   - «Was kostet die Karte?» → «Dazu steht nichts in deinen Unterlagen.»
5. **Lerneinheit** (1,5 min): Thema starten, eine Aufgabe absichtlich mit Sicherheit 5 falsch beantworten (z. B. 9,600 ft) → Rückmeldung mit typischem Fehler. Zusammenfassung: «Dein Weg / Richtiger Weg», Begründung mit Regel, nächster Schritt «Vergleichen», Termin in 1 Tag (verschiebbar).
6. **Profil** (30 s): Startformat mit Begründung, Kurzabruf separat, Diagramme mit Tabellenansicht, Beispieldaten markiert.
7. **Abschluss** (30 s): Sprache auf EN/FR wechseln (Eingaben bleiben erhalten), mobile Ansicht (390 px), Hinweis «läuft lokal, ohne Cloud, ohne Konto».

## Kernaussagen
- **Messen statt behaupten:** Empfehlungen erst ab 3 gültigen, freien Wiederholungen pro Format und 15 Prozentpunkten Abstand.
- **Quellen statt Halluzination:** Jede Aussage zu Unterlagen ist mit PDF-Seite und wörtlichem Zitat belegt, oder die App sagt, dass nichts dazu steht.
- **Lokal und privat:** SQLite und Dateien im Projektordner, Modell nur über `127.0.0.1`.

## Falls etwas hakt
- Demo-Daten durcheinander: Leiste → «Demo-Daten zurücksetzen» oder `npm run demo:reset`.
- Modell langsam: Ollama beenden. Die App wechselt sichtbar in den Offline-Modus, und alles oben Gezeigte funktioniert weiter.
