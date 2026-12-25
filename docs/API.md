# API

Alle Endpunkte liegen unter `/api` und sprechen JSON (Upload: `multipart/form-data`). Eingaben werden serverseitig mit Zod geprüft (`web/src/server/validation.ts`).

**Fehlerformat:** `{ code, messageKey, retryable, fieldErrors?, ... }`. `messageKey` ist ein i18n-Schlüssel (`error.<code>`), den die Oberfläche übersetzt. Ein Test stellt sicher, dass jeder Code in DE, EN und FR übersetzt ist.

**Zugriffsschutz:** Der Host muss Loopback oder in `ALLOWED_HOSTS` eingetragen sein (`403 forbidden_host`). Schreibende Anfragen aus dem Browser brauchen einen Origin, der zum Host passt (`403 forbidden_origin`).

## System
| Methode | Pfad | Beschreibung |
|---|---|---|
| GET | `/health` | DB, FTS5, Fremdschlüssel, Modellstatus (`online`/`offline`/`missing_model`/`config_error`/`needs_download`/`loading`/`unsupported`, Anbieter `browser`/`ollama`, bei `loading` `progress` 0–1), Modus, Demo-Uhr, Grenzen. Enthält keine Dateipfade. |
| GET/PUT | `/settings/ai` | Gewähltes Modell `{ provider: "browser" \| "ollama" }` |
| POST | `/ai/bridge` | Nur für den Browser-Tab, der das Modell betreibt: meldet `{ state, progress }` und wartet bis 25 s auf einen Auftrag `{ job: { id, messages, jsonSchema } \| null }`. Aufträge gibt es nur bei `state: "ready"`. |
| POST | `/ai/bridge/result` | Rohantwort `{ id, content }` oder `{ id, error }` des Browser-Modells. Der wartende Dienst prüft sie wie jede Modellantwort mit Zod. |
| GET | `/dashboard` | Daten für «Heute» inklusive genau einer Hauptaktion |
| GET | `/progress` | Zeitreihe, Formate, Vergleiche mit Fallzahlen, Hilfen, Kalibrierung, Verlauf |
| GET | `/gamification?tz=<Minuten östlich von UTC>` | Punkte mit Aufschlüsselung, Level, Woche (7 Tage, Anzahl, Ziel, erreichte Wochen), Abzeichen mit Fortschritt (ohne Beispieldaten) |

## Lernbereiche und Material
| Methode | Pfad | Beschreibung |
|---|---|---|
| GET / POST | `/areas` | Liste / anlegen `{title, kind, description?, examAt?, examType?}` → 201 |
| GET / PATCH / DELETE | `/areas/{id}` | Detail mit Dokumenten, Themen, Wiederholungen / ändern / löschen `{confirm:true}` |
| GET / POST | `/areas/{id}/documents` | Liste / PDF hochladen (Feld `file`) → 202, Duplikat → 200 `{duplicate:true}` |
| GET / PATCH / DELETE | `/documents/{id}` | Seiten mit Text / Seitenwahl `{selected:number[]}` / löschen |
| GET | `/documents/{id}/file` | Original-PDF (inline, `CSP: sandbox`) |
| POST | `/areas/{id}/coach` | `{question, mode: ask|explain|summarize|goals, topicId?, questionId?, documentIds?, chunkId?, locale}` → `CoachAnswer` |

`CoachAnswer.status`: `supported` (mit `evidence[]` und optional `calculation`), `clarify` (Rückfrage mit Optionen), `missing` (keine Grundlage), `blocked` (Modellantwort verworfen), `excerpts` (ohne Modell: wörtliche Stellen). `assistedMarked` wird gesetzt, wenn die Frage während einer offenen Aufgabe gestellt wurde.

## Themen und Aufgaben
| Methode | Pfad | Beschreibung |
|---|---|---|
| GET / POST | `/areas/{id}/topics` | Liste / Vorschläge erzeugen `{locale, documentIds?}` → `{created, warnings, modelNotice, topics}` |
| POST | `/areas/{id}/topics/manual` | `{title, goal, pages:[{documentId,pageNo}]}` |
| PATCH / DELETE | `/topics/{id}` | Titel, Ziel, Status `confirmed`, Seiten / löschen |
| GET / POST | `/topics/{id}/items` | Aufgabenentwürfe auflisten / erzeugen: `{method: "cloze"}` Lückentexte ohne Modell, `{method: "model"}` (Standard) mit Modell; Belege geprüft |
| PATCH | `/topics/{id}/items` | `{status: "approved"}` gibt alle offenen Entwürfe frei |
| PATCH | `/items/{id}` | `{status: approved|rejected}` |

## Lernen
| Methode | Pfad | Beschreibung |
|---|---|---|
| POST | `/topics/{id}/sessions` | Einheit starten `{kind: now|review, format?, variant?, previousId?}`. Nur für bestätigte Themen. Die Antwort enthält **keine Lösung**. |
| GET | `/sessions/{id}` | Einheit. Rückmeldung und Lösung gibt es nur für beantwortete Aufgaben, die Rundenauswertung erst nach der letzten Antwort. |
| POST | `/sessions/{id}/format` | Format wechseln. Nach einer Antwort wird die Runde als gemischt markiert. |
| POST | `/questions/{id}/help` | `{kind: hint|solution|evidence}`. Vor der Antwort gilt die Aufgabe als unterstützt. In der Variante `retry_unaided` → 409. |
| POST | `/attempts` | `{requestId, questionId, answer, confidence?, elapsedMs}`. Die Wertung erfolgt auf dem Server. Gleiche `requestId` mit gleicher Antwort liefert dasselbe Ergebnis, alles andere 409. Mit der letzten Antwort werden Abschluss, Entscheidung und Wiederholung atomar geschrieben. |
| GET | `/reviews` | Alle Wiederholungen mit effektiver Fälligkeit |
| PATCH | `/reviews/{id}` | `{dueAt: ISO-Datum}`. Nicht in der Vergangenheit und höchstens 365 Tage voraus. Gilt bis zur nächsten abgeschlossenen Runde. |

## Profil
| Methode | Pfad | Beschreibung |
|---|---|---|
| GET / PATCH | `/profile` | Profilansicht / Sprache, Onboarding, Altersstufe `ageGroup` (`junior` Elementary School, `middle` Middle School, `senior` High School, oder `null`), freiwillige Angaben, `tourSeen` (Führung gesehen) |
| POST | `/profile/run` | `{mode?: sound|silent}` Testdurchlauf starten oder fortsetzen (`sound` = 5 Formate mit Audio und Video, `silent` = 3; bis zur ersten Antwort änderbar) → Zustand mit aktuellem Schritt und `plan` (Fragen, Optionen, Lern- und Pausenzeit der Altersstufe, beim Start des Laufs festgelegt) |
| GET | `/profile/run/{id}` | Zustand (Netz nur während seines Lernschritts) |
| POST | `/profile/trials` | Antwort im Test. Korrektheit berechnet der Server. Eine andere zweite Antwort → 409. |
| POST | `/profile/run/{id}/accessibility` | Wechsel zur Textfassung. Der Lauf zählt dann nicht für den Vergleich. |
| POST | `/profile/run/{id}/finish` | Abschluss und Startformat |
| PUT | `/profile/start-format` | `{format | null}`. Die eigene Wahl hat Vorrang. |
| GET / POST | `/profile/reset` | Vorschau der Mengen / alles löschen `{confirm:true}` |

## Demo (nur `NEUROLEARN_MODE=demo`, sonst 403 `demo_only`)
| Methode | Pfad | Beschreibung |
|---|---|---|
| POST | `/demo/clock` | `{offsetHours}`, 0–720 |
| POST | `/demo/reset` | löscht nur den Demo-Ordner und legt ihn neu an |

## Fehlercodes (Auswahl)
`400` `invalid_json`, `answer_shape`, Feldfehler (`title_required`, `source_required`, `date_in_past`, …) · `404` `*_not_found` · `409` `already_answered`, `request_reused`, `session_finished`, `topic_not_confirmed`, `template_unverified`, `help_disabled`, `no_review` · `413` `too_large` · `415` `unsupported_type` · `422` `no_text`, `too_many_pages`, `encrypted`, `unreadable` · `423` `area_locked` · `503` `model_unavailable`

## POST /api/neo/chat

Neo's chat (mascot). Body: `{ messages: [{ role: "user"|"neo", content }] (1–12, last from the learner), path: "/…", locale: "de"|"en"|"fr" }`.
Body may include `tz` (minutes east of UTC) for the weekly goal and the date.
Reply: `{ kind: "smalltalk"|"app"|"status"|"tip"|"course"|"missing"|"offline", text?, thinking?, intent?, link?: { href, label }, evidence: [{ chunkId, quote, documentId, documentName, pageNo }], source: "model"|"rules"|"search"|"data", model }`. Questions about the own state (today, reviews, points, weekly goal, exams, start format, upload, date) are answered from app data (`source: "data"`), never by the model.
Course content is only returned with verified quotes; otherwise `missing`. Without a ready model small talk is answered by rules (`intent`, text from i18n) and course questions return found excerpts (`source: "search"`).
