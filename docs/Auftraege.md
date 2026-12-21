# Agentenaufträge für NeuroLearn

Lies zuerst AGENTS.md, README.md und docs/Spezifikation.md. Bearbeite einen Auftrag pro Durchlauf. Prüfe den Diff und die Testergebnisse vor dem nächsten Auftrag.

## 01    Bestand prüfen

Lies AGENTS.md und README.md. Prüfe den Arbeitsbaum, Node, npm und die vorhandene Projektstruktur. Führe die Referenztests aus. Nenne die Dateien für den nächsten Schritt, die verfügbaren lokalen Modelle und offene Risiken. Ändere in diesem Auftrag keine Dateien.

**Abnahme.** Der Bericht trennt die vorhandene Referenzlogik von der geplanten App. Fehlende lokale Werkzeuge und der Status aller 17 Tests sind sichtbar.

## 02    Webprojekt und Oberfläche anlegen

Erstelle unter web/ ein Next.js-Projekt mit App Router, TypeScript, Tailwind, ESLint und npm, sofern noch keines existiert. Richte Vitest, Playwright sowie die Skripte lint, typecheck, test und test:e2e ein. Baue die drei Hauptansichten mit leeren Zuständen und Sprachschlüsseln für DE, EN und FR.

**Abnahme.** Die Startansicht hat genau eine Hauptaktion. Der Browser-Test wechselt Sprache und Ansicht. Bei 390 px Breite gibt es keinen horizontalen Überlauf.

## 03    Bereiche dauerhaft speichern

Lege Drizzle-Migrationen für SQLite mit better-sqlite3 unter web/ an. Erstelle Bereiche vom Typ subject, topic oder exam. Implementiere die Bereichsrouten mit serverseitiger Validierung. Erzeuge ein separates temporäres Datenverzeichnis je Test. Prüfe Fremdschlüssel und FTS5 beim Start.

**Abnahme.** Anlegen, Lesen, Umbenennen und Löschen funktionieren. Ein Neustart erhält den Namen. Ein leerer Titel erzeugt einen Feldfehler.

## 04    Profilversuche umsetzen

Erstelle die drei Wegenetze aus der Spezifikation mit rotierender Formatzuordnung. Speichere pro Frage den ersten Versuch, die aktive Zeit und die freiwillige Sicherheit. Zeige den Startvorschlag mit Fallzahlen und ermögliche Überspringen, Fortsetzen und freie Formatwahl.

**Abnahme.** Bei einem Gleichstand kommt die eigene Wahl zum Zug. Die Profilversuche fliessen nie als spätere Wiederholungen in den Themenvergleich ein.

## 05    PDF seitenweise importieren

Implementiere den Node-Import mit pdfjs-dist. Prüfe Limit und Lesbarkeit, speichere unter interner ID und extrahiere pro Seite. Erhalte die physische Seitennummer in jedem Abschnitt. Verwende die vier Importzustände und räume abgebrochene Vorgänge auf. Zeige Vorschau und Seitenwahl.

**Abnahme.** Massstab.pdf liefert zwei getrennte Seiten. Ein Scan ohne Text, ein Duplikat und eine zu grosse Datei erzeugen unterscheidbare Meldungen.

## 06    Suche und Themenauswahl verbinden

Indiziere die Abschnitte mit SQLite FTS5. Implementiere retrieveContext für Bereich, aktive Dokumente, bestätigte Seiten und Frage. Liefere maximal fünf Treffer mit Chunk-ID, Datei, Seite und Text. Ergänze einen manuellen Themennamen, falls die automatische Gliederung ausfällt.

**Abnahme.** Lege in einem zweiten Bereich ein abweichendes Material an. Bei Beschränkung auf Seite 1 des ersten Bereichs erscheint weder Seite 2 noch der fremde Text.

## 07    Lokalen Modelladapter erstellen

Kapsle Ollama serverseitig. Prüfe mit /api/tags, ob das konfigurierte lokale Modell vorhanden ist. Sende /api/chat mit JSON-Schema, prüfe mit Zod und begrenze die Laufzeit. Gib bei Ausfall einen klaren Status zurück. Verwende für Tests einen getrennten, gekennzeichneten Modellersatz.

**Abnahme.** Je ein Test deckt fehlendes Modell, Zeitüberschreitung, zwei ungültige Ausgaben und eine gültige Antwort ab. Es findet kein externer Ersatzaufruf statt.

## 08    Coach und Materialanalyse absichern

Erzeuge Themenvorschläge mit Lernziel, Fundstellen und Warnungen. Prüfe jede zurückgegebene ID und jedes Zitat gegen die Treffer dieser Anfrage. Zeige im Coach belegte Ausschnitte und verlinke die Originalseite. Stelle bei zwei möglichen Massstäben eine Rückfrage.

**Abnahme.** Die Frage nach vier Zentimetern auf der Wanderkarte führt zu Seite 1. Eine Frage zu Kartenpreisen ergibt missing. Eine erfundene ID sperrt die Ausgabe.

## 09    Die erste Lernrunde bauen

Erstelle eine Sitzung zu Kartendistanzen. Wähle das Startformat aus dem Profil und biete einen Wechsel an. Nutze Zahlen aus der freigegebenen Stelle und prüfe alle Rechenschritte mit einer festen Vorlage. Zeige die Skizze auch als Text. Bewerte serverseitig und speichere Hilfe vor der Abgabe.

**Abnahme.** Die Nutzdaten vor der Antwort enthalten keinen Lösungsschlüssel. Ein Doppelklick erzeugt einen Versuch. Öffnen der Lösung vorab setzt assisted.

## 10    Regeln und Wiederholungen integrieren

Übertrage die Referenzlogik als typisiertes Modul nach web/src/domain/learning. Halte die Referenz für Vergleichstests unverändert. Berechne confidentError aus den Erstversuchen. Schreibe Abschluss, Grund und Termin atomar. Prüfe die Zulässigkeit der Beobachtungen vor preferred.

**Abnahme.** Vergleiche 4 von 5 mit und ohne sicheren Fehler. Prüfe mit einer Testuhr die Abstände 1, 3 und 7 Tage sowie manuelles Verschieben und Neustart.

## 11    Bedienung und Fehlerfälle prüfen

Prüfe Tastaturbedienung, Fokus, Textalternative und Sprachwechsel in allen Hauptansichten. Simuliere Modellstillstand und leere Quellen. Prüfe die Löschung einschliesslich Index und Originaldatei ausschliesslich in einem temporären Testbestand. Führe die Tests und npm run build aus.

**Abnahme.** Der vollständige Ablauf funktioniert bei 390 und 1 440 px. Bei Modellstillstand bleiben Suche und vorhandene Aufgaben zugänglich. Fehlende Übersetzungen erscheinen im Bericht.

## 12    Vorführung vorbereiten

Erzeuge einen reproduzierbaren Demodurchlauf mit dem Test-PDF und einer separaten Testdatenbank. Prüfe die Startanleitung in einem frischen Arbeitsverzeichnis. Liste implementierte, simulierte und offene Teile sowie eingesetzte Bibliotheken und KI-Hilfen auf. Veröffentliche nichts.

**Abnahme.** Die Demo ist wiederholbar. Drei Bilder dokumentieren Profil, Quellenbezug und Anpassung. Alle benutzten Werkzeuge stehen im Entwurf für den Beitragsnachweis.
