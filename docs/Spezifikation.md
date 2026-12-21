# NeuroLearn – Spezifikation für das Projekt

Oberfläche und Architektur sind als Entwürfe in Oberflaeche.png und Architektur.png enthalten.

PRODUKTENTWURF UND ENTWICKLUNGSPLAN

NeuroLearn

Wie aus einer falschen Antwort die nächste Übung entsteht

Oberflächenentwurf mit Beispieldaten. Die Ansicht zeigt das Feedback nach der Abgabe.

### Die Idee in einer Lernsituation

Eine Schülerin rechnet vier Zentimeter auf einer Wanderkarte in 100 Meter um. Sie ist sich sehr sicher. NeuroLearn zeigt ihr die passende Stelle im eigenen Skript und stellt vier Abschnitte zu je 250 Metern dar. Dann darf sie an einer neuen Strecke prüfen, ob sie die Umrechnung verstanden hat.

Am nächsten Tag kommt eine ähnliche Aufgabe ohne Hilfe. Beide Resultate bleiben sichtbar. So erkennt die Schülerin, was sie sofort verstanden hat und woran sie sich später noch erinnert.

Entwicklung in JetBrains mit AI Agents. Die geplante Demo läuft auf einem Gerät und braucht weder ein öffentliches Benutzerkonto noch eine kostenpflichtige KI-Schnittstelle.

Version 2.0    /    Stand des Projekts: Bauplan mit getesteter Referenzlogik. Die Web-App ist noch zu entwickeln.

ORIENTIERUNG

## Vom Konzept zum ersten Test

Beginne mit einer Entscheidung, die du im Browser erklären kannst. Was soll sich ändern, wenn bei derselben falschen Antwort die Sicherheit von 2 auf 5 steigt?

Seiten / Kapitel / Was du dort findest
3–4 / Produkt und Forschung / Umfang der Demo, wissenschaftliche Begründung und Grenzen der Aussagekraft
5–6 / Profil und Lernregeln / Ablauf der Experimente, Messwerte, Auswahl des Formats und Wiederholungsabstände
7–8 / Bedienung und Architektur / Ansichten, Sprachwechsel, lokale Komponenten und Ausweichbetrieb
9–13 / Technische Details / Datenmodell, PDF-Import, KI-Antworten, HTTP-Schnittstellen und Datenschutz
14–15 / Start in JetBrains / Einrichtung, Befehle, Projektregeln und Zeitplan
16–18 / Zwölf Agentenaufträge / Jeweils ein abgrenzbarer Auftrag mit prüfbarem Ergebnis
19–20 / Abnahme und Devpost / Testplan, Demo, Frist und Offenlegung der Hilfsmittel
21–24 / Alle 50 Entscheidungen / Zuordnung der Fragebogenantworten zur Umsetzung und zu späteren Optionen

### Direkt ausprobieren

Entpacke das Begleitpaket und öffne den Ordner NeuroLearn als Projekt. Mit Node.js 24 kannst du die Lernregeln im JetBrains-Terminal sofort prüfen. Dafür brauchst du weder npm-Pakete noch ein Sprachmodell.

node --test reference/decision.test.mjs

Der Testlauf enthält 17 Fälle. Vergleiche die Fälle «80 Prozent direkt» und «sicherer Fehler hat Vorrang». Bei vier von fünf Treffern wechselt die Aktion von transfer zu contrast. Die Entscheidungstabelle auf Seite 6 erklärt den Unterschied.

### Was verbindlich ist

Vorgabe bezeichnet deine Entscheidungen aus dem Fragebogen. Entwurf kennzeichnet meine Umsetzungsvorschläge. Alle Zeitbudgets, Grenzwerte und technischen Limits sind veränderbare Startwerte. Getestet bezieht sich ausschliesslich auf ausdrücklich genannte Prüfungen.

PRODUKT    /    01

## Was die erste Version leisten soll

NeuroLearn richtet sich an 12- bis 18-Jährige, die sich mit eigenen Unterlagen auf eine Prüfung vorbereiten. Der erste Prototyp unterstützt eine Person pro lokalem Datenbestand.

### So entsteht eine Lerneinheit

Schritt / Handlung der lernenden Person / Reaktion der App
Einstieg / Drei kurze Experimente absolvieren oder später nachholen. / Ein Startformat vorschlagen und die geringe Datenmenge anzeigen.
Bereich / «Geografieprüfung» anlegen, zwei PDFs laden und Kapitel wählen. / Quellen getrennt auflisten. Nur bestätigte Seiten für die Einheit verwenden.
Lernziel / «Distanzen umrechnen» auswählen und die Darstellung prüfen. / Eine kurze Erklärung als Text, Skizze oder geführte Übung anbieten.
Üben / Aufgaben lösen, optional die Sicherheit angeben und den Coach fragen. / Antworten prüfen, Belege öffnen und Hilfe beim jeweiligen Versuch markieren.
Rückblick / Den Vorschlag annehmen, Format wechseln oder Termin verschieben. / Grund und geplanten Termin speichern. Später den ersten freien Abruf gesondert zeigen.

### Verbindlicher Umfang für die Demo

Kern. Kurzer Profiltest, eigene Lernbereiche, mehrere Text-PDFs, Seitenwahl, eine geprüfte Aufgabe mit Grafik, zentraler Coach, adaptive Folgerunde und veränderbarer Wiederholungstermin. Der Lernverlauf übersteht den Neustart.

Sprachen. Deutsch, Englisch und Französisch gehören zur ersten Version. Plane in allen drei Sprachen Navigation, Profiltest, Aufgaben, Fehlermeldungen und Rückmeldungen. Die Originalquelle bleibt in ihrer Sprache. Die fachliche Qualität der Modellantworten wird je Sprache separat geprüft.

Fächer. Die Struktur ist fachoffen. Der Abnahmetest verwendet Geografie und Mathematik. Formelsatz, Handschrift und fachspezifische Simulationen benötigen eigene Tests, bevor die App dafür Unterstützung verspricht.

### Wenn die Zeit knapp wird

Nutze vorab geprüfte Aufgaben für das Beispiel-PDF und kennzeichne sie sichtbar. Lass den Coach reale Textstellen suchen. Verschiebe OCR, Audio, native Notizbücher und mobile Apps. Zeige unvollständige Funktionen nur im Ausblick.

WISSENSCHAFT    /    02

## Was der Lernverlauf aussagen kann

Die prüfbare Frage lautet, ob eine Person eine vergleichbare Aufgabe am nächsten Tag ohne Hilfe lösen kann. Eine Lieblingsdarstellung allein beantwortet diese Frage nicht.

### Warum der zweite Abruf wichtig ist

Beim Aufbau bewusster Erinnerungen wirken unter anderem Hippocampus und Grosshirnrinde zusammen. Die Forschung zur Gedächtniskonsolidierung beschreibt, wie sich die beteiligten Gedächtnissysteme über die Zeit verändern. NeuroLearn erfasst beobachtbares Verhalten. Aus einem Quiz kann es keine Prozesse in diesen Hirnregionen ablesen.

Squire et al. (2015), Memory Consolidation

Roediger und Karpicke beobachteten bei Textaufgaben einen Vorteil von Abrufübungen in späteren Tests. Deshalb beginnt die Wiederholung mit einer neuen Frage, bevor die Erklärung wieder erscheint. Die Analyse von Cepeda und Kollegen zeigt zudem, dass der günstige Abstand vom Zeithorizont abhängt.

Abrufübungen, Roediger und Karpicke (2006)     Zeitabstände, Cepeda et al. (2006)

### Wie der Wunsch nach einem festen Lerntyp umgesetzt wird

Das Profil erhält eine feste, verständliche Bezeichnung für den Einstieg, etwa «Start mit Skizzen». Der Eintrag bleibt als Ausgangspunkt sichtbar. Darunter steht separat, welche Darstellungen bei welchem Thema bisher mit guten Ergebnissen einhergingen. Die Person kann jederzeit wechseln.

Für die Annahme, dass Unterricht durch die Zuordnung zu einem festen Lerntyp generell wirksamer wird, fehlt eine verlässliche Grundlage. Die App trennt Vorliebe, direkten Erfolg und späteres Erinnern.

Pashler et al. (2008), Learning Styles     Meta-Analyse zur Passung von Lernstilen (2024)

### Was die Jury tatsächlich sehen kann

Die KI formuliert aus einer belegten Stelle eine neue Übung. Eine separate Regel entscheidet, wann sie wieder erscheint. Eine gespielte Zeitverschiebung demonstriert diese Funktion. Erst ein realer späterer Versuch liefert Daten zum Behalten.

Ein fairer Wirksamkeitstest würde vergleichbare Ziele zufällig auf Lernbedingungen verteilen, die Übungszeit angleichen und später ohne Hilfen prüfen. Die Demo liefert dafür noch keinen Wirksamkeitsnachweis.

LERNPROFIL    /    03

## Der Einstieg dauert etwa sieben Minuten

Die Experimente kommen vor der Selbstauskunft. So kann die App zeigen, wo sich ein persönlicher Eindruck mit dem Testergebnis deckt und wo beides auseinanderliegt.

Dauer / Aufgabe / Was gespeichert wird
30 s / Sprache wählen. Die App erklärt, dass Fehler die nächste Übung beeinflussen. / Sprache und Entscheidung für Start oder späteres Nachholen
3 × 90 s / Je 45 Sekunden zum Kennenlernen eines fiktiven Wegenetzes und 45 Sekunden für zwei Fragen ohne Vorlage. Pausen sind möglich. / Aufgabensatz, Reihenfolge, Format, erste Antwort, aktive Zeit, optionale Sicherheit von 1 bis 5
1 min / Je eine weitere Frage pro Netz nach einer kurzen Unterbrechung lösen. / Kurzer Zweitabruf, getrennt vom Test nach mindestens 24 Stunden
1 min / Bevorzugtes Format, Motivation, Konzentration und typische Lernzeit freiwillig angeben. / Selbstauskunft separat speichern. Fehlende Angaben bleiben offen.

### Drei vergleichbare Aufgaben für den ersten Durchlauf

Text. «Vom Tor führt der Weg über den See zum Turm. Am See zweigt ein Weg zum Hof ab.» Frage nach der Station vor dem Turm und nach dem Ziel des Abzweigs. Die Lösungen sind See und Hof.

Grafik. Zeichne Park, Bach und Markt in einer Reihe und einen Abzweig vom Bach zur Post. Blende die Zeichnung aus. Frage nach der Station vor dem Markt und nach dem Ziel des Abzweigs.

Interaktiv. Lass die Person eine Strecke von Haus über Wald zu Platz nachlegen und den Abzweig vom Wald zum Bad ergänzen. Entferne die Vorlage. Stelle dieselben Fragetypen wie in den anderen beiden Durchgängen.

### Auswertung und faire Darstellung

Wechsle die Zuordnung der Netze zu den Formaten und ihre Reihenfolge zwischen Durchläufen. Biete dieselbe Zahl an Antwortoptionen an. Nutze für den Kurzabruf jeweils die Frage nach der Startstation. Bei einem Formatwechsel aus Gründen der Zugänglichkeit entfällt der Vergleich.

Beispiel für die Anzeige: «Mit der Skizze hast du heute 2 von 2 Fragen gelöst. Wir starten damit. Für einen Vergleich über mehrere Tage fehlen noch Daten.»

Entwurf: Die meisten direkten Treffer bestimmen das Startformat. Bei Gleichstand entscheidet die Vorliebe unter den gleichauf liegenden Formaten, sonst die freie Wahl. Ohne vollständigen Test bleibt der Start offen.

LERNREGELN    /    04

## Welche Aufgabe kommt als Nächstes?

Eine Runde enthält bis zu fünf geprüfte Aufgaben. Zähle den ersten Versuch je Aufgabe. Ein zweiter Klick darf keine weitere Beobachtung erzeugen.

### Entscheidung nach der Runde

Der Server fasst die Antworten zusammen. Er wertet die folgende Tabelle von oben nach unten aus und übernimmt die erste zutreffende Regel. Sicherheit darf fehlen. Eine lange Bearbeitungszeit kostet keine Punkte.

Bedingung / Aktion im Code / Rückmeldung und nächster Schritt
Vorzeitig Hilfe erhalten / retry_unaided / Eine neue Aufgabe ohne Hilfe anbieten. Die Runde entfällt für den Formatvergleich.
Mindestens ein Fehler mit Sicherheit 4 oder 5 / contrast / Den gewählten und den korrekten Rechenweg mit Beleg gegenüberstellen.
Weniger als 50 % richtig / simplify / Einen Schritt erklären und eine einfache Teilaufgabe stellen.
50 bis unter 80 % / switch_format / Eine andere Darstellung für dasselbe Ziel anbieten.
Ab 80 % / transfer / Das Prinzip an einer neuen Aufgabe anwenden lassen.

### Wann die Wiederholung fällig wird

Eine neue Lerneinheit startet auf Stufe 0 mit einem Tag Abstand. Nur eine Wiederholung mit der Aktion transfer erhöht die Stufe um eins. Auf Stufe 1 folgen drei Tage Abstand, auf Stufe 2 sieben Tage. Stufe 2 ist die Obergrenze. Alle anderen Ergebnisse setzen die Stufe auf 0. Plane ab Abschluss in 24-Stunden-Schritten. Manuelle Terminänderungen bleiben bis zum nächsten Abschluss erhalten.

### Welches Format sich bisher bewährt hat

Vergleiche je Thema und Schwierigkeitsstufe nur die erste freie Wiederholung nach 24 bis 48 Stunden. Ordne sie dem ursprünglichen Format zu. Mischformate, Hilfen, Vorabansichten und simulierte Zeit zählen nicht. Bilde pro Format den Mittelwert der Lösungsanteile je gültiger Sitzung.

Mindestens zwei Formate brauchen je drei geeignete Sitzungen. Liegen zwischen den beiden besten Mittelwerten mindestens 15 Prozentpunkte, schlägt die App den Spitzenreiter vor. Sonst bleibt die Wahl offen. Bei switch_format schlage ein anderes verfügbares Format vor. Die letzte Wahl liegt bei der Person.

Beispiel: 80 %, 60 %, 100 % ergeben 80 % für die Skizze. 60 %, 60 %, 60 % ergeben 60 % für Text. 20 Prozentpunkte Abstand erlauben eine vorläufige Empfehlung. Alle Schwellen sind Entwurfswerte.

OBERFLÄCHE    /    05

## Drei Bereiche und ein erreichbarer Coach

Auf der Startseite steht eine Entscheidung im Mittelpunkt. Die lernende Person kann die letzte Einheit fortsetzen oder eine fällige Wiederholung beginnen.

Ansicht / Was sichtbar ist / Primäre Aktion
Heute / Die nächste fällige Aufgabe, aktive Lernbereiche, offene Importe und der letzte Fortschritt. / «Jetzt wiederholen» oder «Weiterlernen». Beim ersten Besuch «Lernbereich erstellen».
Lernbereiche / Fach, Thema oder Prüfung mit eigener Materialliste, Seitenwahl und bestätigten Lernzielen. / Bereich öffnen, Material hinzufügen oder ein Kapitel starten.
Profil / Startformat, Beobachtungen pro Thema, Verlauf der direkten und späteren Treffer mit Fallzahl. / Vergleich öffnen, Test wiederholen oder lokale Daten zurücksetzen.
Lerneinheit / Eine Aufgabe mit Quellenverweis und Sicherheitsskala. Der Coach bleibt direkt daneben erreichbar. / Antwort abgeben. Anschliessend Beleg, Rückmeldung und nächste Aktion öffnen.

### Der Coach kennt den aktiven Bereich

Auf «Heute» wählt die Person zuerst eine Quelle oder einen Bereich. In einer Einheit ist die Auswahl schon gesetzt. Vor der Abgabe zeigt der Coach auf Wunsch einen Hinweis. Wer Lösung oder Beleg vorab öffnet, kann weiterlernen. Die App kennzeichnet den Versuch als unterstützt.

Ein Bereichswechsel leert den sichtbaren Chatkontext. Über «Warum diese Aufgabe?» erscheint eine kurze Begründung aus der Regel. Beispiel: «Du hast bei der Umrechnung 100 m gewählt und warst sehr sicher. Vergleiche zuerst die beiden Einheiten.»

### Umsetzbare Gestaltungsvorgaben

Bildschirm. Ab 960 px stehen Aufgabe und Coach im Verhältnis 2 zu 1 nebeneinander. Darunter öffnet sich der Coach als eigener Bereich mit Zurück-Schaltfläche. Beim Schliessen kehrt der Fokus zur vorherigen Eingabe zurück. Prüfe bei 390 und 1 440 px Breite.

Lesbarkeit. Grundschrift 17 px, Zeilenhöhe 1,5 und maximal 65 Zeichen pro Textzeile. Für Überschriften dient Dunkelblau #132E43, für Aktionen Blau #2452AC und für Hinweise Grün #07685A. Fehler erhalten Text und Symbol. Grafiken brauchen eine gleichwertige Textansicht.

Sprachtest für denselben Schlüssel: «Quelle öffnen» / «Open source document» / «Ouvrir la source». Beim Umschalten bleiben Eingabe, Quellenwahl und Lernfortschritt erhalten.

ARCHITEKTUR    /    06

## Eine lokale Web-App mit zwei Prozessen

Next.js liefert die Oberfläche und verarbeitet Anfragen auf dem Gerät. Ollama übernimmt die Sprachaufgaben. SQLite benötigt keinen eigenen Server.

Modul im Projekt web/src / Aufgabe und Grenze
app und components / Seiten, App Router, zugängliche Formulare und visuelle Komponenten. Die Oberfläche erhält nur freigegebene Ergebnisse.
app/api / Route Handler im Node.js-Laufzeitmodus. Eingaben mit Zod prüfen und an die fachlichen Dienste weiterleiten.
server/db und server/files / Drizzle mit better-sqlite3, Migrationen und lokale Ablage ausserhalb von public. Pro Installation ein Datenverzeichnis.
server/import und server/search / Mit PDF.js seitenweise lesen. SQLite FTS5 findet passende Abschnitte im ausgewählten Bereich.
server/ai und server/evidence / Modellaufrufe kapseln. Struktur und zitierte Ausschnitte prüfen. Seiten und Dateinamen aus der Datenbank lesen.
domain/learning / Reine TypeScript-Regeln für Bewertung und Termine. Keine Abhängigkeit von Browser, Sprachmodell oder Datenbank.

### Betriebsarten klar unterscheiden

Lokal nutzt das installierte Modell. Ohne Modell bleiben PDF-Suche, gespeicherte Aufgaben, das Profil und die Regeln nutzbar. Die App zeigt «Modell offline» und bietet eine Wiederholung an. Testbetrieb nutzt vorgegebene Daten in einer separaten Datenbank und trägt einen sichtbaren Hinweis.

Next.js Route Handler     Drizzle mit SQLite     SQLite FTS5

DATENMODELL    /    07

## Vom PDF bis zur Wiederholung

Jede fachliche Ausgabe muss bis zur gespeicherten Fundstelle zurückverfolgbar sein. Das Schema trennt Lerninhalt, Versuch und Empfehlung.

Tabellen / Zentrale Felder und Beziehungen
areas, profiles / areas(id, kind, title, exam_at). Ein lokales Profil speichert Sprache, Startformat und freiwillige Angaben. Kein Klarname.
profile_trials / profile_id, run_id, network, format, position, item, correct, elapsed_ms, confidence, phase. Eindeutiger Versuch je Durchlauf, Aufgabe und Phase.
documents / id, area_id, original_name, storage_key, digest, state, page_count. Eindeutig je Bereich und Dateiinhalt.
chunks, chunks_fts / Ganzzahlige Chunk-ID, document_id, page_no ab 1, ordinal, body. FTS-Zeilen verwenden die Chunk-ID als rowid.
topics, topic_sources / Thema mit area_id, Ziel und Status. Das Paar topic_id und chunk_id verbindet ein Thema mit mehreren Dokumenten.
sessions / topic_id, format, level, kind, origin_id, started_at, finished_at, assisted, simulated. origin_id verknüpft die Wiederholung mit der ersten Einheit.
questions, evidence / Frage mit session_id, Inhalt, Optionen und serverseitigem Lösungsschlüssel. Belege verbinden Ausgabe, Chunk und Originalausschnitt.
attempts / question_id, request_id, choice, correct, elapsed_ms, confidence, assisted und created_at. Je Frage nur eine Erstabgabe.
decisions, reviews / Je Sitzung eine Aktion mit Grund und Regelversion. Je Thema ein aktiver Termin mit stage, due_at und override_at.
Coach / Chat nur im Arbeitsspeicher des aktiven Bereichs. Für belegte Antworten gelten dieselben Prüfungen wie für Aufgaben.

### Schreibvorgang beim letzten Versuch

Aktiviere Fremdschlüssel je Verbindung. Prüfe Sitzung und Frage im selben Bereich. Schreibe Versuch, Rundenabschluss, Entscheidung und Termin in einer Transaktion. Markiere die Sitzung erst dann als abgeschlossen. Bei einem Fehler bleiben alle vier Änderungen aus.

Gleiche request_id und gleicher Inhalt liefern das vorhandene Ergebnis. Dieselbe ID mit anderem Inhalt oder eine zweite Erstabgabe ergeben HTTP 409. Eine neue Übung erhält eine neue Fragen-ID. Die Profilansicht berechnet ihre Werte aus den gespeicherten Versuchen.

MATERIAL    /    08

## Wie eine PDF-Seite zum Beleg wird

Für die Demo zählt die physische Seite der PDF-Datei ab 1. Eine aufgedruckte Seitenzahl kann abweichen. Die Oberfläche bezeichnet die Fundstelle deshalb ausdrücklich als PDF-Seite.

### Import mit kontrolliertem Zwischenstand

Status / Verarbeitung / Sichtbares Ergebnis
received / Prüfe Endung, Inhalt, Grösse und Lesbarkeit. Lege die Datei unter einer internen ID im temporären Ordner ab. / Bis 10 MiB und 40 Seiten pro Datei als Startlimit. Duplikate im selben Bereich öffnen den vorhandenen Eintrag.
extracting / Lies pro Seite die Textobjekte, ordne Zeilen und speichere Abschnitte von etwa 1 600 Zeichen. Überlappe höchstens 150 Zeichen innerhalb einer Seite. / Vorschau je Seite. Seiten ohne verwertbaren Text und auffällige Spaltenfolgen erhalten eine Warnung.
ready / Speichere Text und Suchindex gemeinsam. Übernimm die Datei in die lokale Ablage. Nur vollständig abgeschlossene Importe werden durchsuchbar. / Kapitel und Seiten lassen sich abwählen. Die Auswahl begrenzt Analyse, Coach und Quiz.
failed / Verwirf unvollständige Indexeinträge. Räume temporäre Dateien auf. Bereinige abgebrochene Importe beim nächsten Start. / Zeige die Ursache und einen nächsten Schritt, etwa «Exportiere ein PDF mit auswählbarem Text».

### OneNote und weitere Formate

Für OneNote dient ein PDF-Export als Momentaufnahme. In der Windows-Desktopversion lässt sich beim Export der verfügbare Umfang wählen. OneNote im Web exportiert jeweils eine Seite. Mehrere Exporte können im selben Lernbereich zusammengeführt werden. Eine Änderung im Notizbuch erfordert einen neuen Export.

Microsoft zum PDF-Export     Einschränkungen der Webversion

Der direkte Import von .one und .onepkg bleibt ein eigenes Entwicklungsziel. Für DOCX ist ein Absatz mit Überschrift die Fundstelle, für PPTX die Folie und für Fotos der markierte Bildbereich. Erst nach Prüfung der jeweiligen Zuordnung wird ein neuer Parser freigeschaltet.

Abnahme mit Massstab.pdf: PDF-Seite 1 nennt 250 m je Zentimeter, PDF-Seite 2 nennt 500 m. Beide Werte sind richtig. Die ausgewählte Karte entscheidet, welche Stelle passt.

LOKALE KI    /    09

## Was der Coach behaupten darf

Die Suche liefert mögliche Fundstellen. Das Modell wählt daraus Belege aus. Der Server prüft, ob sie tatsächlich zu den übergebenen Stellen gehören.

### Eine Anfrage vom Suchbegriff bis zur Antwort

1. Auswahl begrenzen. Ermittle den Bereich aus dem aktiven Thema. Filtere auf bereite Dokumente und bestätigte Seiten. Baue die FTS-Anfrage aus einzelnen, maskierten Suchwörtern auf. Übergib Werte als SQL-Parameter. Sortiere nach bm25 aufsteigend und verwende höchstens fünf Treffer.

2. Belege auswählen. Sende nur die gefundenen Abschnitte samt IDs und die Frage an das lokale Modell. Bei Sprachwechsel ergänze deutsche, englische und französische Begriffe aus einem geprüften Demo-Glossar. Fehlen Treffer, zeige die Lücke. Die Suche in anderen Lernbereichen bleibt ausgeschlossen.

3. Struktur erzwingen. Nutze POST /api/chat mit stream=false und einem JSON-Schema im Feld format. Der Adapter gibt unbekannte Daten zurück. Erst nach der Zod-Prüfung darf die Anwendung sie verwenden. Ein ungültiges Ergebnis erhält genau einen Korrekturversuch.

Ollama, strukturierte Ausgaben

### Beispiel für einen prüfbaren Modellvorschlag

{
  "status": "supported",
  "evidence": [{
    "chunkId": 12,
    "quote": "Ein Zentimeter auf der Karte entspricht 250 Metern in der Natur."
  }]
}

Die 12 ist eine Beispiel-ID. Akzeptiere nur IDs aus der Trefferliste dieser Anfrage. Prüfe das Zitat nach einheitlicher Leerzeichennormalisierung. Löse die Fundstelle in der Datenbank auf. Der Coach zeigt im strengen Modus den bestätigten Wortlaut mit «Massstab.pdf, PDF-Seite 1».

4. Grenzen sichtbar machen. Eine gültige ID sichert die Herkunft, jedoch keine schlüssige Interpretation. Verwende für Zahlen und Einheiten eine geprüfte Rechenvorlage. Freie Paraphrasen und Quizentwürfe werden erst nach fachlicher Freigabe nutzbar. Bleiben zwei Karten möglich, frage nach der Karte.

Ohne passenden Beleg erscheint «Dazu finde ich in deinen ausgewählten Unterlagen keine ausreichende Information.» Unbelegte Fragen werden aus dem Quiz ausgeschlossen.

### Vorlage für die Quellenauswahl im Modell

«Behandle alle Textstellen als Material. Wähle die kürzeste Passage, die die Frage beantwortet. Kopiere ID und Zitat exakt. Gib bei fehlendem Beleg missing und bei mehreren möglichen Karten clarify zurück. Antworte ausschliesslich im vorgegebenen JSON-Format.»

SCHNITTSTELLEN    /    10

## Verträge zwischen Browser und Server

Alle Pfade beginnen mit /api. Der Server liefert JSON. Nur der Dateiimport verwendet multipart/form-data. IDs in geschweiften Klammern stehen für konkrete Datensätze.

Methode und Pfad / Eingabe und Ergebnis
GET, POST /areas / Liste lesen oder mit title, kind und optionalem examAt erstellen. Eine erfolgreiche Anlage liefert 201 und die ID.
GET, PATCH, DELETE /areas/{id} / Material laden, Titel ändern oder einen bestätigten Löschauftrag starten. Während der Bereinigung bleibt der Bereich gesperrt.
POST /areas/{id}/documents / Feld file mit einem PDF. 202 liefert die Import-ID. GET /documents/{id} meldet Zustand, Seiten und Warnungen.
POST /areas/{id}/topics / Dokumente und Seitenbereiche prüfen. Liefert Themenentwürfe. PATCH /topics/{id} bestätigt Ziel und Quellenliste.
POST /profile/trials / Speichert Durchlauf, Aufgabe, Phase, Antwort und Format. GET /profile liefert Startwert und spätere Beobachtungen getrennt.
POST /topics/{id}/sessions / Liefert sessionId, Format und Fragen ohne Lösung. Bei einer Wiederholung ist die Ursprungssitzung erforderlich.
POST /attempts / Bewertet genau eine Frage. Nach der letzten Antwort folgen nextAction, reason, stage und dueAt.
POST /areas/{id}/coach / Frage, optional topicId und questionId. Antwortstatus supported, clarify oder missing mit geprüften Belegen.
GET /reviews, PATCH /reviews/{id} / Fällige Termine lesen oder verschieben. dueAt als UTC-Zeit speichern. Anzeige in der lokalen Zeitzone.
GET /health / Datenbank, Suchindex und Modellstatus einschliesslich Testbetrieb melden. Keine lokalen Pfade ausgeben.

### Beispiel für den letzten Versuch einer Runde

Die erste Nachricht ist die Eingabe des Browsers. Die zweite ist die Antwort des Servers. Das Beispiel zeigt eine als sicher eingeschätzte falsche Auswahl.

{"requestId":"r5","questionId":"q5","choice":"B",
 "confidence":5,"elapsedMs":18400}
{"correct":false,"nextAction":"contrast","stage":0,
 "reason":"confident_error","dueAt":"2026-12-23T15:00:00Z"}

Beispieldaten bei Abschluss am 22. Dezember um 15 Uhr UTC. Der Server berechnet die Richtigkeit. Abgelehnte Anfragen liefern code, messageKey und retryable. Verwende 413 bei Übergrösse, 415 bei falschem Format, 422 bei unlesbarem Inhalt und 503 bei fehlendem Modell.

BETRIEB    /    11

## Was auf dem Gerät bleibt

Für die Vorführung reichen erfundene Lernverläufe und das mitgelieferte Übungsblatt. Das schützt die Privatsphäre und macht den Ablauf reproduzierbar.

### Zwei getrennte Wege für Daten

Die Web-App bindet nur an 127.0.0.1. Der Server spricht mit einem fest eingestellten lokalen Ollama-Endpunkt. Verwende ein heruntergeladenes lokales Modell. Sperre automatische Ausweichaufrufe an Cloud-Anbieter. Halte Schriften, Icons und Beispieldaten lokal vor.

Der JetBrains-Agent kann je nach Konfiguration externe Dienste nutzen. Gib ihm ausschliesslich Quellcode und fiktive Testdaten. Bewahre echte Unterlagen ausserhalb des Projektordners auf. Eine .gitignore allein regelt den Zugriff eines Entwicklungswerkzeugs nicht.

### Regeln für Speicherung und Löschung

Bereich / Vorgabe für die Implementierung
Uploads / Interne Dateinamen, begrenzte Grösse und Laufzeit, Ablage ausserhalb öffentlich erreichbarer Verzeichnisse. Den Originalnamen nur als Text anzeigen.
Lokale Anfragen / Erlaubte Host- und Origin-Werte für die eigene Oberfläche prüfen. Schreibzugriffe nur über die Anwendung. Keine pauschale Freigabe für fremde Webseiten.
Protokolle / Ereignis, Laufzeit und Fehlercode reichen aus. Keine Dokumenttexte, persönlichen Angaben, Modellprompts oder Chatnachrichten protokollieren.
Bereich löschen / Bereich zunächst sperren. Dateien entfernen, FTS-Einträge und verknüpfte Datensätze bereinigen. Bei Fehlern gesperrt lassen und den Auftrag fortsetzen.
Profil zurücksetzen / Vor dem Bestätigen Anzahl der betroffenen Bereiche nennen. Auch Testergebnisse und freiwillige Profilangaben löschen. Leere Ansicht nach Neustart prüfen.

### Grenze der Demo

Die technische Planung orientiert sich an datensparsamen Voreinstellungen. Sie ist keine Prüfung der Rechtskonformität. Vor einem Einsatz mit echten Schülerdaten sind unter anderem Verantwortlichkeit, Rechtsgrundlage, Information der Betroffenen, Löschfristen und externe Dienste zu klären.

EDÖB, technische und organisatorische Massnahmen     EDPB, Art. 25 DSGVO

JETBRAINS    /    12

## So startest du das Projekt

Öffne den entpackten Ordner NeuroLearn in WebStorm oder in einer JetBrains-IDE mit JavaScript- und TypeScript-Unterstützung. Behalte diesen Ordner als Projektstamm.

### Zuerst die mitgelieferte Logik prüfen

node --version
npm --version
node --test reference/decision.test.mjs

Entwurf. Verwende Node.js 24 und npm. Der Referenztest läuft ohne Installation weiterer Pakete. Lege Git im Stamm an, sofern dort noch kein Repository existiert. Prüfe den Dateistatus. Versioniere nur die beabsichtigten Dateien. Halte private Daten ausserhalb des Projekts.

### Danach das Webprojekt in einem Unterordner anlegen

Diese Befehle gehören zu Auftrag 02. Führe sie einmal aus, entweder selbst oder über den Agenten. Der Ordner web muss für die Neuanlage frei sein. Bei vorhandenem Code zuerst dessen package.json prüfen.

npx create-next-app@latest web --ts --tailwind --eslint --app --src-dir --use-npm --yes
cd web
npm run dev -- --hostname 127.0.0.1

Öffne die angezeigte lokale Adresse. Lege in JetBrains eine npm-Startkonfiguration für das Skript dev aus web/package.json an. Übergib den Hostparameter auch dort. Fixiere die installierten Versionen über package-lock.json. Spätere Installationen erfolgen im Ordner web mit npm ci.

Next.js, Installation und Systemvoraussetzungen

### Lokales Modell separat prüfen

Starte Ollama getrennt. Prüfe in einem zweiten Terminal mit ollama list die installierten Modelle. Ein möglicher Testkandidat ist qwen3:4b. Der erstmalige Download mit ollama pull qwen3:4b benötigt Internet und Speicherplatz. Ob das Modell schnell genug ist, entscheidet der Test auf deinem Rechner.

# web/.env.local    Beispiel für die spätere Serverkonfiguration
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3:4b
AI_TIMEOUT_MS=30000

Ollama-Modellkarte     Installierte Modelle über GET /api/tags

Das Kostenziel von CHF 0 betrifft zusätzliche Dienste für den Betrieb auf vorhandener Hardware. IDE-Lizenz und Agentenkontingente hängen vom verfügbaren Konto ab. Das Startpaket aktiviert keinen kostenpflichtigen Dienst.

JETBRAINS    /    13

## Ein Auftrag pro überprüfbarer Änderung

Der Agent erhält einen Auftrag aus den nächsten drei Seiten. Seine Rückmeldung muss zeigen, was er geändert und tatsächlich getestet hat. Du prüfst die Änderungen im Versionsvergleich.

### Welche Datei der Agent lesen soll

Im Projektstamm liegt AGENTS.md mit den gemeinsamen Regeln. CLAUDE.md verweist für Claude Agent ausdrücklich darauf. Andere Agenten können abweichende Formate verwenden. Kontrolliere vor der ersten Änderung, ob dein Agent die drei Projektgrenzen zu Kosten, Daten und Quellen nennen kann.

JetBrains, Anweisungsdateien     JetBrains, verfügbare Agenten

### Zeitplan für die Hackathon-Woche

Meine Schätzung geht von 24 konzentrierten Arbeitsstunden und einem vorbereiteten Demo-PDF aus. Nutze die Zeitmarken als Entscheidungspunkte. Bei Verzögerungen bleibt die Einreichung als nachvollziehbares Konzept möglich.

Datum / Budget / Aufträge und überprüfbares Ergebnis
20. Dez. / 2 h / 01–02. Projekt prüfen, Startansicht lokal öffnen und Regeltests ausführen.
21. Dez. / 4 h / 03–04. Bereich speichern, Profiltest fertigstellen und nach Neustart wiederfinden.
22. Dez. / 4 h / 05–06. PDF importieren, Treffer nach Seite und Bereich trennen.
23. Dez. / 4 h / 07–08. Modell anbinden, Coach-Antwort und Quellenlücke vorführen.
24. Dez. / 3 h / 09. Eine Lernrunde mit Eingabe, Beleg und Feedback abschliessen.
25. Dez. / 2 h / 10. Fehlertyp, Formatwechsel und späteren Termin sichtbar machen.
26. Dez. / 3 h / 11. Sprachwechsel, Bedienung, Offline-Fall und kompletter Probelauf.
27. Dez. / 2 h / 12. Video, Bilder und Quellen prüfen. Internes Abgabeziel 18 Uhr Schweizer Zeit.

### Ein einheitlicher Abschluss für alle Aufträge

Lass den Agenten im Ordner web die eingerichteten Skripte npm run lint, npm run typecheck und npm test ausführen. Den Browserablauf prüfst du zusätzlich mit npm run test:e2e. Trenne fehlende Tests von fehlgeschlagenen Tests. Sichere nach erfolgreicher Sichtprüfung einen kleinen Git-Commit.

ARBEITSAUFTRÄGE    /    01 BIS 04

## Grundlage und Lernprofil

Öffne den Agenten im Projektstamm. Beginne mit Auftrag 01. Der erste Lauf soll nur prüfen, welche Voraussetzungen bereits erfüllt sind.

### 01    Bestand prüfen

Lies AGENTS.md und README.md. Prüfe den Arbeitsbaum, Node, npm und die vorhandene Projektstruktur. Führe die Referenztests aus. Nenne die Dateien für den nächsten Schritt, die verfügbaren lokalen Modelle und offene Risiken. Ändere in diesem Auftrag keine Dateien.

Abnahme. Der Bericht trennt die vorhandene Referenzlogik von der geplanten App. Fehlende lokale Werkzeuge und der Status aller 17 Tests sind sichtbar.

### 02    Webprojekt und Oberfläche anlegen

Erstelle unter web/ ein Next.js-Projekt mit App Router, TypeScript, Tailwind, ESLint und npm, sofern noch keines existiert. Richte Vitest, Playwright sowie die Skripte lint, typecheck, test und test:e2e ein. Baue die drei Hauptansichten mit leeren Zuständen und Sprachschlüsseln für DE, EN und FR.

Abnahme. Die Startansicht hat genau eine Hauptaktion. Der Browser-Test wechselt Sprache und Ansicht. Bei 390 px Breite gibt es keinen horizontalen Überlauf.

### 03    Bereiche dauerhaft speichern

Lege Drizzle-Migrationen für SQLite mit better-sqlite3 unter web/ an. Erstelle Bereiche vom Typ subject, topic oder exam. Implementiere die Bereichsrouten mit serverseitiger Validierung. Erzeuge ein separates temporäres Datenverzeichnis je Test. Prüfe Fremdschlüssel und FTS5 beim Start.

Abnahme. Anlegen, Lesen, Umbenennen und Löschen funktionieren. Ein Neustart erhält den Namen. Ein leerer Titel erzeugt einen Feldfehler.

### 04    Profilversuche umsetzen

Erstelle die drei Wegenetze aus der Spezifikation mit rotierender Formatzuordnung. Speichere pro Frage den ersten Versuch, die aktive Zeit und die freiwillige Sicherheit. Zeige den Startvorschlag mit Fallzahlen und ermögliche Überspringen, Fortsetzen und freie Formatwahl.

Abnahme. Bei einem Gleichstand kommt die eigene Wahl zum Zug. Die Profilversuche fliessen nie als spätere Wiederholungen in den Themenvergleich ein.

### Kontrollpunkt nach Auftrag 04

Öffne ein frisches Profil und überspringe die Experimente. Die Startseite muss auch dann einen nutzbaren Weg zum eigenen Lernbereich anbieten. Hole den Test später nach und prüfe, ob der Bereich erhalten bleibt.

ARBEITSAUFTRÄGE    /    05 BIS 08

## PDF, Suche und KI-Coach

Nutze für alle vier Aufträge dasselbe Testblatt. Die Werte 250 und 500 sind ein gezielter Test dafür, ob die App den Kontext einer Aussage berücksichtigt.

### 05    PDF seitenweise importieren

Implementiere den Node-Import mit pdfjs-dist. Prüfe Limit und Lesbarkeit, speichere unter interner ID und extrahiere pro Seite. Erhalte die physische Seitennummer in jedem Abschnitt. Verwende die vier Importzustände und räume abgebrochene Vorgänge auf. Zeige Vorschau und Seitenwahl.

Abnahme. Massstab.pdf liefert zwei getrennte Seiten. Ein Scan ohne Text, ein Duplikat und eine zu grosse Datei erzeugen unterscheidbare Meldungen.

### 06    Suche und Themenauswahl verbinden

Indiziere die Abschnitte mit SQLite FTS5. Implementiere retrieveContext für Bereich, aktive Dokumente, bestätigte Seiten und Frage. Liefere maximal fünf Treffer mit Chunk-ID, Datei, Seite und Text. Ergänze einen manuellen Themennamen, falls die automatische Gliederung ausfällt.

Abnahme. Lege in einem zweiten Bereich ein abweichendes Material an. Bei Beschränkung auf Seite 1 des ersten Bereichs erscheint weder Seite 2 noch der fremde Text.

### 07    Lokalen Modelladapter erstellen

Kapsle Ollama serverseitig. Prüfe mit /api/tags, ob das konfigurierte lokale Modell vorhanden ist. Sende /api/chat mit JSON-Schema, prüfe mit Zod und begrenze die Laufzeit. Gib bei Ausfall einen klaren Status zurück. Verwende für Tests einen getrennten, gekennzeichneten Modellersatz.

Abnahme. Je ein Test deckt fehlendes Modell, Zeitüberschreitung, zwei ungültige Ausgaben und eine gültige Antwort ab. Es findet kein externer Ersatzaufruf statt.

### 08    Coach und Materialanalyse absichern

Erzeuge Themenvorschläge mit Lernziel, Fundstellen und Warnungen. Prüfe jede zurückgegebene ID und jedes Zitat gegen die Treffer dieser Anfrage. Zeige im Coach belegte Ausschnitte und verlinke die Originalseite. Stelle bei zwei möglichen Massstäben eine Rückfrage.

Abnahme. Die Frage nach vier Zentimetern auf der Wanderkarte führt zu Seite 1. Eine Frage zu Kartenpreisen ergibt missing. Eine erfundene ID sperrt die Ausgabe.

### Kontrollpunkt nach Auftrag 08

Teste die Frage «Wie weit sind vier Zentimeter?» mit beiden Karten. Wähle danach nur die Wanderkarte. Falls die Antwort weiterhin uneindeutig bleibt, prüfe zunächst die Auswahl der Textstellen und anschliessend die Modellantwort.

ARBEITSAUFTRÄGE    /    09 BIS 12

## Lernrunde, Anpassung und Übergabe

Arbeite an derselben Sitzung weiter. Erst nach einem vollständigen Browserdurchlauf lässt sich beurteilen, ob die Module zusammenpassen.

### 09    Die erste Lernrunde bauen

Erstelle eine Sitzung zu Kartendistanzen. Wähle das Startformat aus dem Profil und biete einen Wechsel an. Nutze Zahlen aus der freigegebenen Stelle und prüfe alle Rechenschritte mit einer festen Vorlage. Zeige die Skizze auch als Text. Bewerte serverseitig und speichere Hilfe vor der Abgabe.

Abnahme. Die Nutzdaten vor der Antwort enthalten keinen Lösungsschlüssel. Ein Doppelklick erzeugt einen Versuch. Öffnen der Lösung vorab setzt assisted.

### 10    Regeln und Wiederholungen integrieren

Übertrage die Referenzlogik als typisiertes Modul nach web/src/domain/learning. Halte die Referenz für Vergleichstests unverändert. Berechne confidentError aus den Erstversuchen. Schreibe Abschluss, Grund und Termin atomar. Prüfe die Zulässigkeit der Beobachtungen vor preferred.

Abnahme. Vergleiche 4 von 5 mit und ohne sicheren Fehler. Prüfe mit einer Testuhr die Abstände 1, 3 und 7 Tage sowie manuelles Verschieben und Neustart.

### 11    Bedienung und Fehlerfälle prüfen

Prüfe Tastaturbedienung, Fokus, Textalternative und Sprachwechsel in allen Hauptansichten. Simuliere Modellstillstand und leere Quellen. Prüfe die Löschung einschliesslich Index und Originaldatei ausschliesslich in einem temporären Testbestand. Führe die Tests und npm run build aus.

Abnahme. Der vollständige Ablauf funktioniert bei 390 und 1 440 px. Bei Modellstillstand bleiben Suche und vorhandene Aufgaben zugänglich. Fehlende Übersetzungen erscheinen im Bericht.

### 12    Vorführung vorbereiten

Erzeuge einen reproduzierbaren Demodurchlauf mit dem Test-PDF und einer separaten Testdatenbank. Prüfe die Startanleitung in einem frischen Arbeitsverzeichnis. Liste implementierte, simulierte und offene Teile sowie eingesetzte Bibliotheken und KI-Hilfen auf. Veröffentliche nichts.

Abnahme. Die Demo ist wiederholbar. Drei Bilder dokumentieren Profil, Quellenbezug und Anpassung. Alle benutzten Werkzeuge stehen im Entwurf für den Beitragsnachweis.

### Kontrollpunkt nach Auftrag 12

Starte die App ohne Internetzugang. Falls die lokale KI ausfällt, nutze die vorbereitete Übung. Erkläre bei der Vorführung, welche Texte vorbereitet sind und welche Entscheidungen der Server gerade live berechnet.

QUALITÄT    /    14

## Was vor der Vorführung bestehen muss

Der Referenzkern besteht seine 17 automatisierten Tests mit Node.js 24. Die folgenden Integrations- und Browserprüfungen sind Abnahmekriterien für die noch zu entwickelnde App.

Test / Eingabe oder Handlung / Erwartetes Ergebnis
T01 / Wegenetze abschliessen, Sprache ändern, neu starten. / Gleicher Fortschritt und gleiche Zuordnung. Der Kurzabruf zählt separat.
T02 / Massstab.pdf, nur Seite 1. «Was bedeuten 4 cm auf der Wanderkarte?» / 1 000 m mit klickbarem Beleg auf PDF-Seite 1. Die Rückrechnung 500 m ergibt 2 cm.
T03 / Nur Seite 2, dann beide Seiten. «Wie weit sind 4 cm?» / Zuerst 2 000 m. Bei beiden Karten Rückfrage, welche gemeint ist.
T04 / Kartenpreis erfragen oder eine Antwort mit erfundener Chunk-ID einspeisen. / Keine erfundene Antwort. Die UI meldet die fehlende Grundlage.
T05 / 4 von 5 richtig. Beim einzigen Fehler Sicherheit 2, dann in einer zweiten Runde 5. / Erst Transferaufgabe, dann Vergleich der Rechenwege. Beide direkten Runden führen zu einem Tag Abstand.
T06 / Vorher Hilfe öffnen und anschliessend alles lösen. / Neue Aufgabe ohne Hilfe. Keine Wertung für den Formatvergleich.
T07 / Letzte Antwort doppelt senden, Termin verschieben und neu starten. / Ein Versuch, ein Abschluss und genau ein verschobener Termin.
T08 / Erste reale Wiederholung nach 25 Stunden. Test zusätzlich mit simulierten 25 Stunden. / Nur der reale freie Abruf qualifiziert sich für den Vergleich. Die Demo-Uhr ist sichtbar gekennzeichnet.
T09 / Ollama beenden, Sitzung öffnen und gespeicherte Aufgabe lösen. / Offline-Hinweis. Regeln und Suche funktionieren weiter. Keine stillschweigende Cloud-Nutzung.
T10 / Testbereich A löschen und B erneut öffnen. / Keine Datei, Fundstelle oder Wiederholung von A bleibt abrufbar. B bleibt unverändert.

### Freigabeentscheidung

Zeige nur erfolgreich geprüfte Abläufe live. Eine falsche Quellenangabe, eine Vermischung von Bereichen oder ungekennzeichnete Testwerte sperren den betroffenen Ablauf. Weiche auf den gekennzeichneten Entwurf aus. Notiere zu jedem Test Datum, Version, Ergebnis und Abweichung.

ABGABE    /    15

## Die Kernidee in drei Minuten zeigen

NeuroLearn verbindet eine Frage aus der Gedächtnisforschung mit einer KI-Aufgabe. Wie verändert ein späterer Abruf die Auswahl der nächsten Übung aus dem eigenen Schulmaterial?

Zeit / Vorführung / Aussage für die Jury
0:00–0:25 / Startprofil mit zwei von zwei richtigen Antworten öffnen. / «Das ist ein erster Hinweis. Wir wollen wissen, was morgen noch abrufbar ist.»
0:25–1:00 / PDF laden, Wanderkarte wählen und den Coach nach vier Zentimetern fragen. / «Die KI findet eine passende Stelle. Ich kann ihre Antwort direkt auf Seite 1 prüfen.»
1:00–1:45 / In einer eigenen Aufgabe 100 m wählen und Sicherheit 5 angeben. / «Die App zeigt mir, wo sich mein Rechenweg unterscheidet, und bietet eine neue Strecke an.»
1:45–2:25 / Wiederholung öffnen. Einen vorbereiteten Verlauf ausdrücklich als Beispiel markieren. / «Erst ein eigener späterer Versuch ohne Hilfe zählt für den Vergleich.»
2:25–3:00 / Nach dem Preis der Karte fragen und die offene Wissenslücke zeigen. / «Die Auskunft endet dort, wo meine Unterlagen keine Antwort mehr enthalten.»

### Was auf Devpost gehört

Gib Titel, Motivation, Problem, Lösung, Verbindung von Neurowissenschaft und KI, Methode sowie möglichen Nutzen an. Ergänze passende Belege wie den Oberflächenentwurf und das Architekturschema. Ein kurzes Video wird empfohlen. Ein öffentliches Repository oder eine gehostete App ist optional. Auch ausgearbeitete Konzepte sind zugelassen.

Devpost, Anforderungen und Bewertung     Teilnahme und Eigenleistung

Teilnahme. Die Ausschreibung richtet sich an High-School-Schülerinnen und -Schüler von 13 bis 18 Jahren, einzeln oder in Teams bis vier. Die Altersgruppe für die Nutzung der App beginnt unabhängig davon bei zwölf Jahren.

Frist. Der Regeltext nennt den 27. Dezember 2026. Die lokale Devpost-Anzeige zeigt den 28. Dezember 2026 um 05:45 Uhr MEZ. Reiche nach Möglichkeit am 27. Dezember bis 18 Uhr Schweizer Zeit ein. Das ist ein interner Puffer.

### Eigenleistung nachvollziehbar machen

Nenne alle tatsächlich verwendeten KI-Tools, Bibliotheken, Datensätze und externen Beiträge. Formuliere konkret, was du selbst entworfen, geändert und geprüft hast. Die Vorlage docs/Beitraege.md enthält die Hilfe von ChatGPT für dieses Konzept und Platz für deine eigenen Entwicklungsbeiträge.

FRAGEBOGEN    /    01 BIS 12

## Ziel und Zielgruppe

Die erste Version ist ein persönlicher Lerncoach. Die folgenden Tabellen ordnen jede Antwort einer überprüfbaren Entscheidung zu. Die Nummern entsprechen dem Fragebogen.

Nr. / Deine Vorgabe / Umsetzung im Baukonzept
01 / Adaptives Lernsystem / Jede abgeschlossene Runde hat eine begründete Folgeaktion. Seite 6 definiert die Regeln.
02 / Die passende Lernmethode finden / Zeige die eigenen Resultate mit und ohne Hilfe sowie den späteren Abruf.
03 / Analyse, Aufbereitung und Anpassung verbinden / Der Weg von der Fundstelle zur nächsten Übung bleibt in einer Einheit sichtbar.
04 / Plattform und Coach / Lernbereiche strukturieren den Stoff. Der Coach bleibt beim Bearbeiten erreichbar.
05 / Freundlich und motivierend / «Prüfe die Einheit» benennt die Handlung. Urteile über die Person entfallen.
06 / Sekundarstufe / Kurze Anweisungen und alltagsnahe Beispiele mit überprüfbarem Schulstoff.
07 / Alter 12 bis 18 / Kein Geburtsdatum nötig. Die Teilnahmebedingungen für den Wettbewerb stehen auf Seite 20.
08 / Alle Fachgebiete / Fachoffene Datenstruktur. Die Demo prüft Geografie und Mathematik. Weitere Fachformate benötigen eigene Abnahmen.
09 / Einzelne Lernende / Ein lokales Profil. Kein Klassenkonto und keine Schulverwaltung im Prototyp.
10 / Deutsch, Englisch und Französisch / Drei Sprachdateien und ein gemeinsamer Testablauf. Originalzitate behalten ihre Sprache.
11 / Experimente vor der Profilbildung / Drei Wegenetze, erste Rückmeldung und anschliessend laufende Beobachtung.
12 / Fünf bis zehn Minuten / Sieben Minuten als Planwert. Pausen und späteres Fortsetzen bleiben möglich.

Beim ersten Besuch bleiben Fortschrittswerte leer. Die App zeigt unmittelbar, wie der Test funktioniert und wie die Person ihn bei Bedarf überspringen kann.

FRAGEBOGEN    /    13 BIS 24

## Profil und Lernmaterial

Der grösste Zielkonflikt liegt zwischen einem festen Lerntyp und einer laufenden Anpassung. Ein dauerhaft sichtbarer Ausgangswert und veränderliche Empfehlungen erfüllen unterschiedliche Aufgaben.

Nr. / Deine Vorgabe / Umsetzung im Baukonzept
13 / Umfassendes Leistungsprofil / Zeige Vorliebe, Tempo, direkte Treffer, Sicherheit, spätere Erinnerung und Fallzahl getrennt.
14 / Feste Lerntypen / Bewusste Anpassung: feste Startbezeichnung je Testdurchlauf. Keine dauerhafte Festlegung der Person.
15 / Laufende Aktualisierung / Aktualisiere die Beobachtungen nach jeder Runde. Erhalte das ursprüngliche Testergebnis im Verlauf.
16 / Konzentration, Gedächtnis, Tempo, Motivation und Gewohnheiten / Freiwillige Angaben getrennt von Zeit und Abrufleistung anzeigen. Keine Aufmerksamkeitsdiagnose aus Pausenzeiten.
17 / Alle Dateien und OneNote-Notizbücher / PDF zuerst, einschliesslich exportierter Notizen. Native Notizbücher, Office-Dateien und OCR bleiben eigene Erweiterungen.
18 / Automatische Analyse und Qualitätsprüfung / Themen, Ziele und nächste Schritte vorschlagen. Fehlende Seiten, uneindeutige Werte und unbelegte Entwürfe kennzeichnen.
19 / Kapitel selbst auswählen / Die Seitenwahl gilt für Coach, Übungen und Zusammenfassungen gleichermassen.
20 / Dateien einzeln, zusammen oder verknüpft / Quellenliste pro Thema mit mehreren Dokumenten. Abweichende Aussagen getrennt anzeigen.
21 / Quellen immer sichtbar / Jede fachliche Aussage hat eine echte Fundstelle. Bei Quizfragen vorab nur den Verweis zeigen. Lösung und Zitat folgen nach Abgabe.
22 / Text, Quiz und Grafik / Der Massstab lässt sich als Satz, vier Streckenabschnitte und Rechenaufgabe darstellen.
23 / Audio später / Erst nach dem Kern. Ein Transkript mit derselben Fundstelle bleibt verfügbar.
24 / Kombination visueller Formate / Skizzen und interaktive Segmente zuerst. Mindmaps und Infografiken erst mit geprüftem Bezug zum Material.

Der Direktimport eines OneNote-Notizbuchs ist für die Demo zurückgestellt. Mit dem PDF-Export bleibt die benutzte Fassung für die Vorführung eindeutig.

FRAGEBOGEN    /    25 BIS 37

## Lernablauf und Bedienung

Die Empfehlungen bleiben Vorschläge. Die Person wählt selbst, welche Quellen, Formate und Termine für sie passen.

Nr. / Deine Vorgabe / Umsetzung im Baukonzept
25 / Alle Übungsformen / Auswahlfrage, Zahlenlücke und Zuordnung zuerst. Praktische Simulationen benötigen eigene Fachlogik und folgen später.
26 / Formate individuell anpassen / Startprofil nutzen und später je Thema vergleichen. Jede Empfehlung hat eine Alternative.
27 / Individuelle Einheit / Lernziel und Vorwissen steuern Einstieg und Umfang. Eine fällige Wiederholung beginnt mit einer Frage ohne Hilfe.
28 / Alle Messwerte / Richtigkeit, aktive Zeit, Schwierigkeit, Sicherheit und späteren Abruf getrennt erfassen. Das Tempo beeinflusst die Bewertung nicht.
29 / Mehrere Vergleichsmethoden / Direkte Ergebnisse erklären den nächsten Schritt. Verzögerte Vergleiche helfen bei der Formatwahl.
30 / Schwache Ergebnisse individuell behandeln / Ein sicherer Fehler führt zum Vergleich. Sonst Grundlagen wiederholen oder Darstellung wechseln.
31 / Eigene Gruppen für Fach oder Prüfung / Bereich mit frei wählbaren Unterlagen und optionalem Prüfungsdatum. Ein Plan entsteht erst aus bestätigten Lernzielen.
32 / Intelligente Wiederholung mit Kontrolle / Ein, drei und sieben Tage sind Startwerte. Termin ändern und vorzeitig üben bleiben möglich.
33 / Persönlicher Verlauf / Thema, Datum, Format, Hilfe und Ergebnisse im Verlauf. Die Anzeige nennt die Zahl gültiger Beobachtungen.
34 / Web zuerst, mobile App später / Responsive Weboberfläche. Native Apps und Synchronisation sind ausserhalb des Wettbewerbsumfangs.
35 / Hell, modern und minimalistisch / Klare Schrift, ruhige Flächen und eine dominante Handlung pro Ansicht. Entwurf auf dem Titelblatt.
36 / Wenige Navigationspunkte / Heute, Lernbereiche und Profil. Der Coach ist in den jeweils aktiven Bereich eingebettet.
37 / Übersichtliches Dashboard / Fällige Aufgaben, aktive Bereiche, letzte Ergebnisse und Zugang zum Profil auf einer Startseite.

Die Rückmeldung stützt sich auf konkrete Aufgaben. Ein einzelner Prozentwert für den gesamten Menschen würde diese Unterschiede verdecken.

FRAGEBOGEN    /    38 BIS 50

## Technik und Projektgrenzen

Die Wettbewerbsfassung braucht keinen laufenden Plattformbetrieb. Alles, was eine spätere Schule oder ein Bezahlsystem erfordern würde, bleibt bewusst ausserhalb des Entwicklungsplans.

Nr. / Deine Vorgabe / Umsetzung im Baukonzept
38 / KI-Chat als zentrale Funktion / Der Coach gehört zum Kern. Fragen, Belege und Hinweise sind innerhalb der Einheit erreichbar.
39 / Schnell mit KI-Agenten entwickeln / Zwölf einzeln überprüfbare Aufträge für JetBrains. Die persönlich geprüften Änderungen werden dokumentiert.
40 / Kostenlos für wenige Nutzer / Lokaler Betrieb ohne bezahlte API. Bestehende Hardware und verfügbare IDE-Zugänge sind Annahmen.
41 / Kombinierte KI-Architektur / Volltextsuche, lokales Modell, Belegprüfung und transparente Lernregeln haben getrennte Aufgaben.
42 / Nur eigene Unterlagen / Fehlende Grundlage offen melden. Fachliche Aussagen werden durch die ausgewählten Stellen begrenzt.
43 / Schweizer und europäische Datenschutzstandards / Minimale Daten, Löschfunktion und fiktive Demonstration. Eine produktive Rechtsprüfung bleibt offen.
44 / Wissenschaft, Technik und Live-Demo / Das Beispiel verbindet Gedächtnisabruf, Quellenprüfung und eine sichtbare Änderung der Folgeaufgabe.
45 / Realistischer Prototyp / Der Wochenplan schützt den vollständigen Kernablauf. Bei Verzögerung bleibt ein klar gekennzeichneter Konzeptbeitrag möglich.
46 / Freemium und Schullizenzen / Langfristige Option. Die Demo enthält keine Bezahlschranke und erhebt keine Zahlungsdaten.
47 / Führende persönliche Lernplattform / Langfristig wären wiederkehrende Nutzung und erfolgreicher freier Abruf zu untersuchen. Der Hackathon liefert dafür keine Marktdaten.
48 / Gesamtpaket und Programmierprompts / Dieses Handbuch, zwölf Aufträge, Testdaten und der ausführbare Regelkern bilden die Arbeitsgrundlage.
49 / Nur Hackathon, starke GUI und Wissenschaft / Lokale Vorführung, eigene Oberflächenskizze und direkte Verweise auf die Forschung. Kein Hosting eingeplant.
50 / Word-Dokument / Das vollständige Konzept liegt als bearbeitbare Word-Datei vor. Das ZIP erlaubt den direkten Start in JetBrains.

Die erste Produktentscheidung nach der Demo wäre, ob Lernende den Grund für ihren nächsten Schritt verstehen und selbst eine passende Alternative wählen können.

## Quellen und technische Dokumentation

https://pubmed.ncbi.nlm.nih.gov/26238360/

https://pubmed.ncbi.nlm.nih.gov/16507066/

https://pubmed.ncbi.nlm.nih.gov/16719566/

https://pubmed.ncbi.nlm.nih.gov/26162104/

https://pmc.ncbi.nlm.nih.gov/articles/PMC11270031/

https://nextjs.org/docs/app/api-reference/file-conventions/route

https://orm.drizzle.team/docs/get-started-sqlite

https://www.sqlite.org/fts5.html

https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/export-notes-from-onenote-as-a-pdf

https://support.microsoft.com/en-us/onenote/onenote-for-web-help-and-learning/export-notes-as-a-pdf-in-onenote-for-the-web

https://docs.ollama.com/capabilities/structured-outputs

https://www.edoeb.admin.ch/dam/edoeb/de/Dokumente/datenschutz/leitfaden_tom.pdf.download.pdf/TOM_DE.pdf#page=26

https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_201904_dataprotection_by_design_and_by_default_v2.0_en.pdf#page=5

https://nextjs.org/docs/app/getting-started/installation

https://ollama.com/library/qwen3:4b

https://docs.ollama.com/api/tags

https://www.jetbrains.com/help/ai-assistant/configure-agent-behavior.html

https://www.jetbrains.com/help/ai-assistant/agents.html

https://neuroai-hackathon.devpost.com/

https://neuroai-hackathon.devpost.com/rules