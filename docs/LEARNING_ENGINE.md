# Lern-Engine

Reine Regeln in `web/src/domain/learning`. Die Anbindung an die Datenbank erfolgt in `web/src/server/services/{profile,sessions,reviews,progress}.ts`.

## 1. Lernprofil-Test (Startformat)
- Drei erfundene Wegenetze (`networks.ts`). Jedes hat eine Hauptstrecke aus drei Stationen und einen Abzweig an der mittleren Station. Je ein Netz wird in **Text**, **Skizze** (SVG mit Textalternative) und **interaktiv** (Stationen in Reihenfolge antippen) gelernt.
- Die Zuordnung Format→Netz und die Reihenfolge rotieren pro Durchlauf (lateinisches Quadrat, `assignmentForRun`). So vermischt sich das Format nicht dauerhaft mit einem Netz oder einer Position.
- Ablauf: 45 s Einprägen (pausierbar; die Zeit läuft im verborgenen Tab nicht) → zwei Fragen ohne Vorlage (Station vor dem Ziel, Ziel des Abzweigs) → nach allen drei Netzen 20 s Unterbrechung → **Kurzabruf** (Startstation) je Netz → freiwillige Angaben. Insgesamt dauert das etwa 7 Minuten.
- Die Antwortoptionen sind pro Durchlauf deterministisch (Neuladen ändert nichts). Die Korrektheit berechnet der Server. Eine abweichende zweite Antwort wird abgelehnt.
- **Startformat** (`start-format.ts`): Die meisten direkten Treffer entscheiden. Bei Gleichstand entscheidet die angegebene Vorliebe unter den Gleichstehenden, sonst bleibt der Start offen. Ein unvollständiger Test lässt ihn ebenfalls offen. Der Kurzabruf wird **separat** ausgewiesen und fliesst nicht ein. Nach einem Wechsel aus Gründen der Zugänglichkeit entfällt der Vorschlag. Die eigene Wahl im Profil hat immer Vorrang.
- Die Oberfläche sagt ausdrücklich: Das ist ein Ausgangspunkt, kein fester Lerntyp.

## 2. Lerneinheit
- Nur bestätigte Themen. Aufgaben kommen aus der **geprüften Massstab-Rechenvorlage** (`scale.ts`): Massstab und Zentimeterangabe werden aus der bestätigten Quelle gelesen und auf Widerspruch geprüft (`parseScaleFacts`). Jede erzeugte Aufgabe wird vor der Ausgabe nachgerechnet (`verifyTask`). Alternativ dienen freigegebene KI-Entwürfe als Aufgaben.
- Bis zu 5 Aufgaben: Auswahl (mit typischen Fehlvorstellungen als Distraktoren, z. B. Kommaverschiebung 25 statt 250 m), Zahlenlücke, Zuordnung. Varianten: `base`, `contrast`, `simplify`, `transfer`, `retry_unaided`, `switch_format`, `review`. Der Startwert wechselt pro Einheit, sodass Folgerunden neue Zahlen bekommen.
- Vor der Antwort: Erklärung im gewählten Format (nicht bei Wiederholungen), freiwillige Sicherheit 1–5, Hilfen (Hinweis, Beleg, Lösung, Coach). Jede Hilfe vor der Antwort markiert die Aufgabe als **unterstützt**.
- Der Browser erhält **keine Lösung**, bevor die Antwort abgegeben ist. Die Wertung erfolgt auf dem Server, idempotent über `requestId`. Eine doppelte Abgabe erzeugt genau einen Versuch.
- Die aktive Bearbeitungszeit wird gemessen (Pause im verborgenen Tab) und kostet keine Punkte.

## 3. Entscheidung nach der Runde (`decision.ts`, Regel `ref-2.0`)
Die erste zutreffende Bedingung gewinnt:

| Bedingung | Nächste Aktion |
|---|---|
| Hilfe vor einer Antwort | `retry_unaided` – neue Aufgabe ohne Hilfe |
| Fehler mit Sicherheit ≥ 4 | `contrast` – Rechenwege vergleichen, ähnliche Aufgabe |
| < 50 % richtig | `simplify` – Schritt für Schritt |
| < 80 % richtig | `switch_format` – andere Darstellung (gemessene Daten bevorzugt, sonst die nächste) |
| sonst | `transfer` – Transferaufgabe |

Die Zusammenfassung zeigt die Begründung mit den konkreten Werten («bei Aufgabe 1 «100 m» gewählt, Sicherheit 5/5»), die Regelversion, den Vergleich «Dein Weg / Richtiger Weg» mit Rechenschritten und Quelle sowie den nächsten Termin.

## 4. Wiederholungen (`schedule.ts`)
- Stufen 0/1/2 → 1/3/7 Tage nach Abschluss (24-h-Schritte, UTC).
- Nur eine Wiederholung mit Ergebnis `transfer` erhöht die Stufe. Jedes andere Ergebnis setzt auf Stufe 0 zurück.
- Ein Termin lässt sich manuell verschieben (`override_at`). Die nächste abgeschlossene Runde berechnet ihn neu.
- Eine Wiederholung nutzt das Format der Ursprungseinheit.

## 5. Formatvergleich (gemessen, mit Unsicherheit)
- Eine Beobachtung ist **gültig** nur als erste, freie (ohne Hilfe), reale (nicht simuliert, nicht vorbereitet), formatgleiche (kein Wechsel) Wiederholung 24–48 h nach der eindeutigen Ursprungseinheit (`reviewEligibility`). Sonst wird der Grund gespeichert (`assisted`, `simulated_time`, `too_early`, …).
- Eine Empfehlung gibt es erst bei **≥ 3** gültigen Beobachtungen pro Format und **≥ 15 Prozentpunkten** Abstand (`preferred`). Andernfalls zeigt die App «Noch keine belastbare Empfehlung» mit den Fallzahlen.
- Im Profil sind getrennt dargestellt: Startformat aus dem Test, Kurzabruf, Selbstauskunft und spätere Vergleiche pro Thema. Beispiel- und simulierte Daten sind gekennzeichnet.

## 6. Spielebene (Gamification) und Maskottchen «Neo»
Regeln in `web/src/domain/gamification.ts`, Daten aus `services/gamification.ts`, Endpunkt `GET /api/gamification?tz=<Minuten>`.

**Fairness-Regeln** (Entscheid des Teams am 2026-12-21):
- **Punkte gibt es nur fürs Lernen:** 5 pro beantwortete Aufgabe, 20 pro Lerneinheit, 30 pro Wiederholung. Richtig oder falsch, mit oder ohne Hilfe, schnell oder langsam: gleich viele Punkte. So drängt das Spiel niemanden dazu, Hilfe zu verstecken, und die Messungen für Regeln und Formatvergleich bleiben ehrlich.
- **Keine Punkte für Unterlagen, Themen oder den Profil-Test.** Wer mehr Material hat, ist dadurch nicht besser. Diese Schritte sind nur Abzeichen.
- **Wochenziel statt Tagesserie:** 3 beliebige Lerntage pro Woche (Montag bis Sonntag, in der Zeitzone der lernenden Person). Mehrere Einheiten an einem Tag zählen als ein Tag. Eine verpasste Woche wird nicht bestraft. Das Abzeichen «Dranbleiben» zählt erreichte Wochen insgesamt, nicht in Folge. So werden Kranke, Kinder mit Familienpflichten oder Training an mehreren Tagen nicht benachteiligt.
- **Keine Rangliste**, kein Vergleich mit anderen. Vorbereitete Beispieldaten bringen nichts.
- **Levels:** Schwellen 0, 100, 300, 600, 1000, … Punkte. Namen: Funke, Signal, Synapse, Netzwerk, Geistesblitz, Superhirn.
- **12 Abzeichen** belohnen gutes Lernverhalten, nicht Fehlerfreiheit, zum Beispiel «Neugierig» (Hilfe geholt), «Fehlerforschung» (Vergleichsrunde nach sicherem Fehler) und «Allein geschafft» (Runde ohne Hilfe nach einer Hilfe-Runde).
- **Feiern:** Bei einem neuen Level oder Abzeichen erscheint eine kleine Karte, die nichts verdeckt. Was schon gesehen wurde, merkt sich der Browser pro Modus (`localStorage`).

**Neo** ist eine eigene SVG-Figur (ein Neuron).
- Neo hilft auf Wunsch mit festen Texten pro Seite, öffnet sich nie von selbst, verrät nie Lösungen und ruft kein Modell auf.
- Die Texte sind nüchtern und versprechen nichts Unbelegtes, also nichts wie «dein Gehirn verstärkt gerade eine Verbindung». In der Lerneinheit reagiert Neo kurz und ermutigend auf die Rückmeldung.
- Die Bewegung ist reines CSS und zurückhaltend: Atmen, Blinzeln, Umherschauen, Antennen. Winken und Jubeln laufen nur kurz. Bei `prefers-reduced-motion` ist alles aus.

## Parität zur Referenz
`tests/unit/domain/decision.test.ts` vergleicht `decide` mit `reference/decision.mts` für jede gültige Runde bis 5 Fragen sowie `preferred` an den dokumentierten Fällen. Die Referenzdatei bleibt unverändert (`node --test reference/decision.test.mjs`).
