# Abnahmeplan für die App

Alle folgenden Tests sind noch auszuführen.

Test|Eingabe oder Handlung|Erwartetes Ergebnis
|---|---|---|
T01|Wegenetze abschliessen, Sprache ändern, neu starten.|Gleicher Fortschritt und gleiche Zuordnung. Der Kurzabruf zählt separat.
T02|Massstab.pdf, nur Seite 1. «Was bedeuten 4 cm auf der Wanderkarte?»|1 000 m mit klickbarem Beleg auf PDF-Seite 1. Die Rückrechnung 500 m ergibt 2 cm.
T03|Nur Seite 2, dann beide Seiten. «Wie weit sind 4 cm?»|Zuerst 2 000 m. Bei beiden Karten Rückfrage, welche gemeint ist.
T04|Kartenpreis erfragen oder eine Antwort mit erfundener Chunk-ID einspeisen.|Keine erfundene Antwort. Die UI meldet die fehlende Grundlage.
T05|4 von 5 richtig. Beim einzigen Fehler Sicherheit 2, dann in einer zweiten Runde 5.|Erst Transferaufgabe, dann Vergleich der Rechenwege. Beide direkten Runden führen zu einem Tag Abstand.
T06|Vorher Hilfe öffnen und anschliessend alles lösen.|Neue Aufgabe ohne Hilfe. Keine Wertung für den Formatvergleich.
T07|Letzte Antwort doppelt senden, Termin verschieben und neu starten.|Ein Versuch, ein Abschluss und genau ein verschobener Termin.
T08|Erste reale Wiederholung nach 25 Stunden. Test zusätzlich mit simulierten 25 Stunden.|Nur der reale freie Abruf qualifiziert sich für den Vergleich. Die Demo-Uhr ist sichtbar gekennzeichnet.
T09|Ollama beenden, Sitzung öffnen und gespeicherte Aufgabe lösen.|Offline-Hinweis. Regeln und Suche funktionieren weiter. Keine stillschweigende Cloud-Nutzung.
T10|Testbereich A löschen und B erneut öffnen.|Keine Datei, Fundstelle oder Wiederholung von A bleibt abrufbar. B bleibt unverändert.
