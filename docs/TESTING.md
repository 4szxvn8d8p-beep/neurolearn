# Tests

| Befehl | Was |
|---|---|
| `npm test` (Projektstamm) | `node --test reference/decision.test.mjs` + Vitest (Unit und Integration) |
| `npm run test:e2e` | Playwright gegen einen eigenen Dev-Server: Port 3100, Datenordner `web/data/e2e` (vor jedem Lauf geleert), Build-Ordner `.next-e2e`, Ollama-Adapter gegen einen geschlossenen Port (echter Offline-Pfad) |
| `npm run lint` · `npm run typecheck` · `npm run build` | Qualität |

## Aufbau
- `web/tests/unit`: Domain-Regeln (Parität zur Referenz, Zeitplan, Eignung, Startformat, Massstab, Gamification), i18n-Parität, Platzhalter, Pluralformen, Fehlermeldungen für alle Servercodes.
- `web/tests/integration`: Dienste gegen eine echte SQLite-Datei in einem temporären Ordner (`useTempData`), echte PDFs (`Massstab.pdf` und mit `pdf-lib` erzeugte PDFs), Testmodell und Test-Uhr.
- `web/tests/e2e`: Browser-Abläufe auf Deutsch (1440 px, ausserdem 390 px für die Responsivität).

## Abnahme (docs/Abnahme.md)

| Test | Automatisiert in | Abgedeckt |
|---|---|---|
| T01 Wegenetze, Sprache, Neustart | `integration/profile.test.ts` («survives a language change and restart …», «full run … recall counted separately»), `e2e/profile.spec.ts` | gleicher Fortschritt und gleiche Zuordnung nach Sprachwechsel und Neustart, Kurzabruf separat, kompletter Testablauf im Browser |
| T02 Seite 1, 4 cm | `integration/coach.test.ts`, `e2e/app.spec.ts` | 1 000 m, Beleg PDF-Seite 1, klickbar mit markierter Stelle. Rückrechnung 500 m → 2 cm. |
| T03 Seite 2 / beide | `integration/coach.test.ts` | nur Seite 2 → 2 000 m, beide Seiten → Rückfrage |
| T04 Kartenpreis / erfundene Chunk-ID | `integration/coach.test.ts`, `e2e/app.spec.ts` | `missing` (offline und mit Modell), erfundene ID → `blocked`, UI meldet fehlende Grundlage |
| T05 4/5 mit Sicherheit 2, dann 5 | `integration/session.test.ts`, `unit/domain/decision.test.ts`, `e2e/app.spec.ts` | erst `transfer`, dann `contrast`, beide 1 Tag. Im Browser: sicherer Fehler → Vergleich |
| T06 Hilfe vorher | `integration/session.test.ts`, `unit/domain/decision.test.ts` | `retry_unaided`, kein Vergleichswert |
| T07 doppelt senden, verschieben, Neustart | `integration/reviews.test.ts`, `e2e/app.spec.ts` | ein Versuch, ein Abschluss, genau ein verschobener Termin nach Neustart. Im Browser: Doppelabgabe 200/200, andere Antwort 409, Termin verschieben |
| T08 25 h real / simuliert | `integration/reviews.test.ts`, `unit/domain/rules.test.ts` | nur der reale freie Abruf qualifiziert sich. Die Demo-Uhr ist im Banner gekennzeichnet. |
| T09 Ollama aus | `integration/ai.test.ts`, alle E2E-Tests (Modell offline) | Offline-Hinweis, Suche, Rechenvorlage und Regeln funktionieren, nur Loopback-Aufrufe, keine Cloud |
| T10 Bereich A löschen | `integration/delete.test.ts` | keine Datei, Fundstelle oder Wiederholung von A mehr abrufbar. B bleibt unverändert. |

Weitere E2E-Prüfungen: Neo-Helfer (öffnet nur auf Wunsch, Tipp pro Seite, schliesst mit Escape, Fokus zurück), Spielanzeige auf «Heute» mit Wochenziel, «+45 Punkte» nach einer Einheit, Abzeichen «Erster Schritt», Onboarding, Formularvalidierung (Client und Server), Nicht-PDF-Upload, Sprachwechsel behält Eingaben, Lösung nicht im Payload vor der Antwort, fremder Origin → 403, kein horizontales Scrollen bei 390 px auf allen Hauptseiten, Skip-Link und Tastaturbedienung der Tabs.

## Nicht automatisiert / Grenzen
- Mit einem **echten Ollama-Modell** wurde in dieser Umgebung nicht getestet (kein Ollama installiert). Der Modellpfad ist mit einem Testmodell (Schema, Korrekturversuch, Belegprüfung, Zeitlimit) und mit einem simulierten `/api/tags` abgedeckt.
- Screenreader-Test (NVDA/VoiceOver) und Prüfung auf Mobilgeräten: manuell offen.
- Das Ergebnis der letzten Läufe steht in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md#durchgeführte-tests).
