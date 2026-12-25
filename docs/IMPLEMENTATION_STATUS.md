# NeuroLearn – Implementierungsstand

> Wird nach jedem Arbeitspaket aktualisiert, damit die Arbeit nach einem Kontextwechsel nahtlos weitergehen kann.

## Aktueller Stand
- Datum: 2026-12-25 · Code auf Branch `main`, veröffentlichte Browser-Version auf Branch `gh-pages` (https://4szxvn8d8p-beep.github.io/neurolearn/)
- **Alle Arbeitsaufträge 01–12 umgesetzt.** Lint, Typecheck, Unit-/Integrationstests, E2E und Build sind grün (siehe unten).
- Offen: manueller Test mit einem echten Modell (WebGPU im Browser oder Ollama; beides fehlt in dieser Umgebung) und mit einem Screenreader.

## Bestandsaufnahme (Auftrag 01)
- Node v24.16.0, npm 11, 4 Kerne / 16 GB, Playwright-Chromium vorhanden.
- **Ollama ist nicht installiert** (`127.0.0.1:11434` nicht erreichbar), es gibt also keine lokalen Modelle. Die Modellanbindung wird mit gemocktem HTTP und einem gekennzeichneten Testmodell geprüft. Der echte Ollama-Lauf bleibt ein manueller Schritt.
- Referenzkern: `node --test reference/decision.test.mjs` → **17/17 bestanden**.
- Die Referenzdateien lagen nicht im Repo, sondern unter `/workspaces/reference/NeuroLearn`. Sie wurden unverändert nach `reference/`, `fixtures/` und `docs/` kopiert.
- Vorhandenes Grundgerüst: Next.js 16.5 (App Router, `cacheComponents`), React 19.3, Tailwind 4, shadcn (base-nova), Drizzle + better-sqlite3, Vitest, Playwright – ohne Funktionen.
- `/workspaces/nl-dashboard` enthält eine ältere, angefangene Kopie eines früheren Durchlaufs. Sie wurde nicht verwendet und nicht verändert.

## Technische Entscheidungen
1. **App unter `web/`** (Auftrag 02, Referenz-README, Benutzerauftrag). Das vorhandene Grundgerüst wurde per `git mv` nach `web/` verschoben statt neu erzeugt. Im Projektstamm liegt eine schlanke `package.json`, deren Skripte an `web/` weiterleiten.
2. Struktur: `web/src/domain/learning` (reine Regeln), `web/src/server/{db,ai,evidence,files,import,search,services}`, `web/src/app/api/*` (Route Handler), `web/src/components/*`, `web/src/i18n`.
3. Regeln: `domain/learning/decision.ts` ist eine typisierte Portierung der Referenz. Die Parität wird über alle gültigen Runden bis 5 Fragen getestet. Die Referenzdatei bleibt unverändert.
4. FTS5 mit `trigram`-Tokenizer (deutsche Komposita: «Karte» findet «Wanderkarte»), external content plus Trigger.
5. Zahlen und Einheiten kommen immer aus der **geprüften Massstab-Rechenvorlage** (`domain/learning/scale.ts`), nie aus dem Modell. Bei mehreren Massstäben fragt der Coach nach.
6. Ohne Modell zeigt der Coach wörtliche Fundstellen («ohne KI-Auswertung») oder meldet eine fehlende Grundlage. Eine Ersatz-KI gibt es nicht.
7. Das Testmodell (`AI_PROVIDER=fake`) ist nur bei `NEUROLEARN_MODE=test` aktiv.
8. Datenverzeichnisse: `web/data/app` (normal), `web/data/demo` (Demo), temporär je Test.
9. Zeit in UTC-Millisekunden. Die Demo-Uhr ist nur im Demo-Modus verfügbar und markiert Sitzungen als `simulated`.
10. Schreibende API-Aufrufe prüfen Origin und Host. Der Server bindet an `127.0.0.1`.
11. Sprachen DE (Schweizer Rechtschreibung), EN, FR als typgeprüfte Sprachdateien. Pluralform «Einzahl|Mehrzahl» über `{n}`. Tausendertrennung als schmales Leerzeichen («25 000»), wie im Mockup.
12. Schrift: Geist (SIL OFL) liegt lokal unter `web/src/app/fonts` und wird über `next/font/local` geladen, ohne Netzwerkzugriff. Grund: `system-ui` wurde im Container auf eine Monospace-Schrift abgebildet.
13. Next 16 hält besuchte Seiten verborgen aktiv (React Activity). Deshalb schliessen sich Dialoge beim Ausblenden, und «Heute» leitet nur mit frisch geladenen Daten zum Onboarding um.
14. `pdfjs-dist` ist in `serverExternalPackages` eingetragen. Gebündelt schlug der Import fehl («unreadable»).
15. Diagrammfarben: Text #2452AC, Skizze #00806A, Interaktiv #C26A1B. Mit dem Palettenvalidator auf Weiss geprüft (Helligkeit, Chroma, Farbsehschwäche, Kontrast). Jedes Diagramm hat eine Tabellenansicht.
16. Die erste Einheit eines Themas nutzt Startwert 0 und damit den Aufgabensatz «4 cm», wie im Mockup.
17. «Heute» zeigt nach der ersten Einheit den adaptiven nächsten Schritt aus der letzten Entscheidung (`next_step`).
18. Wiederholungen zeigen vor der Antwort keine Erklärung, damit der Abruf frei bleibt (Grundlage für den Formatvergleich).
19. Die 20-s-Unterbrechung im Profil-Test liefert bereits die erste Abruffrage, aber nie das Wegenetz.
20. Buttons dürfen umbrechen (bei 390 px gab es sonst 35 px Überlauf). Sprachknöpfe haben volle Namen als `aria-label`.
21. E2E-Isolation: eigener Port 3100, eigener Datenordner `web/data/e2e` (vor jedem Lauf geleert), eigener Build-Ordner `.next-e2e`, echter Ollama-Adapter gegen einen geschlossenen Port (echter Offline-Pfad statt Testmodell).
22. Jeder Fehlercode des Servers hat eine Meldung in DE/EN/FR. Ein Unit-Test sammelt die Codes aus `src/server` und prüft das.
23. Codespaces: `npm run setup` trägt genau die weitergeleitete Adresse dieses Codespaces in `ALLOWED_HOSTS` ein. Ohne Codespaces bleibt alles auf Loopback.
24. Portable JetBrains-Run-Konfigurationen (`.idea/runConfigurations`, `$PROJECT_DIR$`) für dev, demo, demo:reset, setup, test, test:e2e, lint, typecheck. `workspace.xml` wurde nicht verändert.
25. Profil-Test Version 2 (Entscheid Owner 2026-12-21: mehr Fragen, abwechslungsreicher, Ergebnis-Seite). Drei erfundene Welten mit gleicher Struktur (4 Stationen + 1 Abzweig, 2 Ablenker): Wanderweg, Paketreise, Neos Signalweg (IDs `m1`–`m3`). Pro Format 4 direkte Fragen (zweite Station, nach der zweiten, Abzweig, «kam nicht vor») und 2 Abruffragen (Start, Ende). Kein Fragetext nennt die Antwort einer späteren Frage. Lernzeit 60 s, Unterbrechung 30 s mit Kopfrechnen als Ablenkung (wird nicht gespeichert). Zwischen den Experimenten kurze Hinweise zu gut belegten Gedächtniseffekten (Abrufen, Arbeitsgedächtnis, Vergessen/Wiederholen). Ergebnis-Seite mit Treffern, Abruf, Median-Zeit, Sicherheit und Hinweis, wie deutlich der Unterschied ist (`domain/learning/test-summary.ts`). Die Startformat-Regel (meiste direkte Treffer) bleibt gleich. Alte Durchläufe (`n1`–`n3`) werden weiter mit 2 Fragen pro Format ausgewertet. Ein unfertiger alter Durchlauf wird beim nächsten Start auf «abandoned» gesetzt. Punkt 19 gilt sinngemäss weiter.
26. Browser-KI (Entscheid Owner 2026-12-21): Standardmodell ist WebLLM `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` auf WebGPU, Ollama bleibt in den Einstellungen wählbar (`settings.ai_provider`, Default über `AI_PROVIDER`, sonst `browser`). Der Server bleibt zuständig für Retrieval, Prompts und Prüfung: `BrowserProvider` legt Aufträge in eine Warteschlange auf `globalThis`, ein Browser-Tab holt sie per Long-Poll (`/api/ai/bridge`), führt sie in einem Web Worker mit JSON-Schema-Grammatik aus und liefert die Rohantwort zurück. Nur ein Tab betreibt das Modell (Web Locks). Der erste Download (ca. 1.6 GB von Hugging Face, keine Nutzerdaten) startet erst nach Klick in den Einstellungen; danach lädt das Modell automatisch aus dem Browser-Cache. Ohne WebGPU meldet der Status `unsupported`; alle Dienste fallen dann wie bisher auf den Offline-Pfad zurück. Im Container ohne GPU wurde Download und Worker-Start geprüft, die Ausführung selbst nur mit Tests der Brücke (keine GPU verfügbar).
27. Browser-KI robuster: Ohne WebGPU-Feature `shader-f16` lädt automatisch `Qwen2.5-1.5B-Instruct-q4f32_1-MLC` (ca. 1.9 GB). Vor dem Download wird freier Browser-Speicher geprüft und `navigator.storage.persist()` angefragt. Ladefehler werden als Speicher/Grafikkarte/Verbindung/sonstiges erklärt, mit technischer Meldung zum Aufklappen. Befund im Container: flüchtige Browserprofile (wie Inkognito) liefern `QuotaExceededError` trotz gemeldeter Quote; mit normalem Profil lädt das f32-Modell vollständig (Status online, Software-WebGPU). Die Antwortgeschwindigkeit liess sich ohne echte GPU nicht prüfen (Coach-Auftrag kam an, Software-GPU nach 90 s zu langsam).
28. Neo erklärt das Testergebnis (Wunsch Owner 2026-12-21: «welcher Lerntyp, wie, warum, womit zusammenhängend»). Umgesetzt als Startformat, nicht als Lerntyp (Produktregel). `domain/learning/test-explanation.ts` wählt aus den gemessenen Werten die Schritte: Messung, Entscheidung (meiste Treffer / Gleichstand + Vorliebe / offen / Zugänglichkeit), mögliche Gründe je Format (Erzählung/Reihenfolge, Doppelkodierung, Generierungseffekt, immer mit «kann/oft»), Zweitabruf, Vorliebe vs. Messung, Sicherheit, Unsicherheit + «kein fester Lerntyp», Ausblick. Anzeige als Sprechblasen Schritt für Schritt oder alles auf einmal (`components/profile/neo-explainer.tsx`).
29. Neo als Chat (Wunsch Owner 2026-12-21: Smalltalk, «selbst überlegen», Chatfenster unten rechts über die lokale KI). `POST /api/neo/chat` → `server/services/neo-chat.ts`: Systemprompt mit App-Wissen und Lernstand (Seite, Lernbereiche, Startformat, Level, Wochenziel), letzte 6 Nachrichten als Verlauf, Antwort-JSON mit `thinking` (kurzes Überlegen, im Chat aufklappbar) und `kind` (smalltalk/app/tip/course). Fachinhalt nur mit geprüften Zitaten aus den ausgewählten Seiten, sonst «nicht gefunden»; auf Lernseiten keine Passagen (keine Lösungen). Ohne Modell: Smalltalk über Regeln (`domain/neo/intent.ts`, DE/EN/FR), Fachfragen zeigen Fundstellen. Die Seitentipps bleiben als Neos erste Nachricht.
30. Neo beantwortet Fragen zum eigenen Lernstand immer aus echten Daten statt über das Modell (Rückmeldung Owner 2026-12-21: «Was steht heute an?» ging nicht): `domain/neo/intent.ts` erkennt today/reviews/progress/week/exams/start_format/upload/date (DE/EN/FR, tolerant gegenüber Umgangssprache; Punkte/Prüfung/Wiederholung nur mit Bezug auf «ich/mein», damit Fachfragen nicht abgefangen werden). `server/services/neo-status.ts` baut die Antwort aus `dashboard()`/`gameState()` mit Link zur passenden Stelle. Das Modell bekommt den Tagesplan zusätzlich als Kontext.
31. Auswertung des Lernprofil-Tests visuell (Wunsch Owner 2026-12-21: «besser aussehen statt Text, 3D, erklären warum visueller Lerner»): Schlagzeile «Bei dir hat Sehen/Lesen/Selber machen am besten geklappt», drehbares CSS-3D-Podest (`components/profile/result-podium.tsx`, flache Farben, ziehen oder Pfeiltasten, Neo auf der Gewinner-Säule, Tabelle für Screenreader, ohne Animation bei reduzierter Bewegung), Warum-Bildfolge pro Format (Wort + Bild → zwei Wege = Doppelkodierung usw.) und Lerntyp-Check («Heisst das, ich bin ein visueller Lerntyp?» → Nein, kein fester Typ / Was stimmt / Einflussfaktoren) in `result-visuals.tsx`. Neos ausführliche Erzählung ist eingeklappt.
32. Altersstufe beim ersten Start (Wunsch Owner 2026-12-21: «auch für Jüngere, beim Öffnen nach Level/Alter fragen, Eintrittstest danach richten»): Willkommen in zwei Schritten, zuerst «Wie alt bist du?» mit 8–11 / 12–14 / 15–18 Jahren. Gespeichert wird nur die Stufe (`profile.age_group`, Migration `0002_age_group`), änderbar in den Einstellungen. Regeln in `domain/learning/age.ts`: junior 3 direkte Fragen (ohne «Was kam nicht vor?»), 3 Antwortoptionen, 75 s Lernzeit, kleine Rechnungen, Gesichter statt Zahlen bei «Wie sicher?»; middle = bisheriger Test; senior 45 s Lernzeit, 40 s Pause mit Plus/Minus. Die Stufe wird pro Lauf gespeichert (`profile_runs.age_group`), alte Läufe gelten als middle. Für 8–11: einfachere Texte (`i18n/junior.ts`, DE/EN/FR), grössere Schrift und rundere Formen (`html[data-age=junior]`), Neo im Chat spricht einfacher.
33. Browser-Version für GitHub Pages (Entscheid Owner 2026-12-21: «als GitHub Page haben», volle App im Browser). Statischer Export (`NEUROLEARN_STATIC=1`, Basis `/neurolearn`, ohne Cache Components) plus Service Worker `web/sw/entry.ts`, der dieselben Route Handler und Dienste ausführt. Ersatzmodule: better-sqlite3 → offizielles SQLite-WASM 3.55 (FTS5/Trigram geprüft; sql.js hat kein FTS5), node:fs → RAM + IndexedDB, node:path/crypto (synchrones SHA-256), next/server. Seiten mit IDs als Hülle `_`, IDs aus der Adresse (`src/lib/route-params.ts`). `BrowserGate` startet den Service Worker und zeigt Lade-/Fehlerzustand (DE/EN/FR). Veröffentlichung per `npm run deploy:pages` auf den Branch `gh-pages`. Die Server-Version bleibt unverändert.
34. US-Version (Entscheid Owner 2026-12-25). Amerikanisches Englisch ist Standardsprache (`DEFAULT_LOCALE` in `i18n/index.ts`), DE/FR bleiben wählbar; eine gespeicherte Sprachwahl gilt weiter. Die drei Stufen heissen Elementary School (Grades 3–5), Middle School (6–8) und High School (9–12); gespeichert werden weiterhin `junior`/`middle`/`senior` (keine Migration), der Test pro Stufe ist unverändert. `scale.ts` rechnet zusätzlich in Inches, Feet und Miles: Das Einheitensystem kommt aus der Quelle, metrische PDFs bleiben metrisch. Eine Angabe wie «1 inch = 2,000 feet» reicht ohne Verhältnis; gerundete US-Angaben bis 3 % gelten nicht als Widerspruch. Zahleneingabe je Sprache (`8,000` = achttausend auf Englisch). Beispielblatt `fixtures/Map-Scale.pdf` (erzeugt mit `scripts/make-map-scale-pdf.mjs`), die Demo nutzt es; `Massstab.pdf` bleibt für die deutschen Tests. Die deutsche E2E-Suite wählt Deutsch vorab, `tests/e2e/us.spec.ts` prüft den US-Start.
35. Produktoptimierung (Auftrag Owner 2026-12-25):
    - **Aufgaben ohne KI:** `domain/practice/cloze.ts` erstellt Lückentexte aus vollständigen Sätzen der Themenseiten (Satz und Antwort wörtlich, falsche Optionen aus demselben Material, deterministisch). Gleicher Ablauf wie KI-Entwürfe: prüfen oder alle übernehmen, unklare Aufgaben beim Üben entfernen. `items.origin` unterscheidet `cloze`/`model` (Migration `0003`). Auswahl der nächsten Karten in `domain/practice/select.ts` (falsch oder mit Hilfe gelöst zuerst, danach neue, danach am längsten nicht gesehene).
    - **Formatvergleich nur, wo es Formate gibt:** Fragekarten sehen in jedem Format gleich aus. Sie haben keine Formatwahl, zählen nicht im Formatvergleich, und statt «andere Darstellung» folgt «offene Aufgaben wiederholen» (`below_80_cards`). Die Referenzregel `decide()` ist unverändert.
    - **Nächster Schritt über alle Themen:** nach einer guten Runde führt «Heute» zum Thema, dessen Fehler am längsten offen sind (`recommend()`), mit Begründung und Datengrundlage.
    - **Speichern im Browser:** fehlgeschlagene Schreibvorgänge werden wiederholt und angezeigt, eine Transaktion pro Speicherung, Daten werden erst nach der Aktivierung eines neuen Service Workers gelesen (vorher konnte ein Update neuere Daten überschreiben). Sicherung als Datei unter Einstellungen (`sw/backup.ts`).
    - **PDF.js 6.5** wegen GHSA-hq66-cqwq-w95j. Sieben ungenutzte Pakete entfernt.
    - US-Prüfungsarten (Quiz, Unit test, Midterm, Final, AP Exam nur High School) und Fächervorschläge.
36. Audio und Video im Lernprofil-Test, Führung durch die App (Auftrag Owner 2026-12-25):
    - **Fünf Formate:** `FORMATS` = text, diagram, audio, video, practice. Zwei neue Lernwelten (m4 Rakete, m5 Schatzpfad), jedes Format bekommt eine eigene Welt (lateinisches Quadrat). Vor dem Start wählt man «Mit Ton» (5 Welten) oder «Ohne Ton» (3 Welten wie bisher, `TEST_MODES`); die Wahl ist bis zur ersten Antwort änderbar. Ausgewertet werden nur die Formate des Durchlaufs, alte Durchläufe bleiben gültig. Keine Migration nötig.
    - **Ton:** 15 vorab erzeugte Aufnahmen (`public/audio/test`, `scripts/make-test-audio.py`, freie Piper-Stimmen, Lizenzen im README dort). Alle hören dieselbe Aufnahme. Bei einer Textänderung in `network.*` müssen Aufnahmen und `audio-cues.ts` neu erzeugt werden.
    - **Video:** animierte Zeichnung, getaktet durch dieselbe Aufnahme (`narrated-material.tsx`), Untertitel zuschaltbar. Vor Beginn und nach Ende ist das Bild abgedeckt, sonst wäre das Standbild einfach die Skizze.
    - **Lerneinheiten:** Massstab-Erklärung auch als Audio (Vorlesestimme des Geräts, nur lokale Stimmen: `lib/speech.ts`) und Video (Abschnitte wachsen). Ohne lokale Stimme wechselt eine Audio-Einheit auf Text, damit der Formatvergleich nichts zählt, was niemand gehört hat.
    - **Führung:** 8 Schritte (`domain/tour.ts`, `components/tour/tour.tsx`) zeigen auf echte Elemente (`data-tour`). Start nach dem Testergebnis, als Angebot auf «Heute» (bis gesehen oder abgelehnt, Einstellung `tour_seen`) und unter Einstellungen.

## Arbeitspakete
- [x] 01 Bestand prüfen
- [x] 02 Oberfläche, Designsystem, i18n
- [x] 03 Bereiche speichern (Drizzle, Migrationen, FTS5-Prüfung)
- [x] 04 Profilversuche (Backend)
- [x] 05 PDF-Import (Backend)
- [x] 06 Suche und Themen
- [x] 07 Modelladapter
- [x] 08 Coach und Materialanalyse (Backend)
- [x] 09 Lernrunde (Backend)
- [x] 10 Regeln und Wiederholungen
- [x] 11 Bedienung und Fehlerfälle
- [x] 12 Demo und Dokumentation

## Bekannte Fehler
- keine bekannt

## Durchgeführte Tests
Letzter vollständiger Lauf am 2026-12-25:
- `node --test reference/decision.test.mjs` → 17/17
- Vitest → 27 Dateien, 213/213
- `npm run test:e2e` → 18/18 (Server-Version, Chromium)
- `npm run test:e2e:static` → 20/20 (Browser-Version: zusätzlich erzwungenes Neuladen, fehlgeschlagenes Speichern, Sicherung)
- `npm run lint`, `npm run typecheck`, `npm run build`, `npm run build:pages` → fehlerfrei
- axe (WCAG A/AA und Best Practices) auf Formular, Bereich, Themen, Aufgabe, Rückmeldung, Zusammenfassung, Heute, Profil, Einstellungen, Nicht-gefunden-Seite
- Nicht geprüft: echtes Sprachmodell (kein WebGPU hier), Firefox und Safari, Screenreader

## Manuelle Schritte
- Aufnahmen des Tests in allen drei Sprachen anhören (bisher nur mit Spracherkennung geprüft).
- Browser-KI in Chrome oder Edge mit Grafikkarte laden und Coach, Themenvorschläge und Aufgabenentwürfe durchspielen.
- Ollama installieren, `ollama pull qwen3:4b` (die App erkennt das Modell ohne Neustart) und Coach, Themenvorschläge und Aufgabenentwürfe einmal mit echtem Modell durchspielen.
- Screenreader-Test (NVDA/VoiceOver).
- `docs/Beitraege.md`: Felder «[selbst ergänzen]» ausfüllen.

## Nächster Arbeitsschritt
**Gamification + Maskottchen «Neo» + visuelle Überarbeitung (Benutzerwunsch, 2026-12-20/21): fertig.**
- Spielregeln, Dienst, API, Tests; Neo als animierte SVG-Figur (6 Stimmungen; atmet, blinzelt, schaut umher, Antennen wippen, winkt/jubelt; Augen folgen dem Zeiger, Klick lässt Neo hüpfen; alles aus bei `prefers-reduced-motion`).
- Neo erscheint im Logo, als Helfer unten rechts, auf «Heute», bei der Begrüssung, im Profil-Test, in Leerzuständen, in der Rückmeldung und in der Zusammenfassung (+XP, Level-Balken).
- Visuell: farbige Hintergrundverläufe, Kopfzeile mit Verlauf, Kopfbereich auf «Heute» mit Neo und nächstem Schritt, farbige Karten für Level/Serie/Tagesziel, Knöpfe mit 3D-Kante, Lernbereich-Karten mit Farbband je Typ, Abzeichen oben im Profil, gestaffelte Einblend-Animationen.
- Fix: Kopfzeile lief auf 390 px 66 px über (Sprachwahl auf dem Handy nur noch unter Einstellungen).
- **Überarbeitung 2026-12-21 («weniger AI-Slop, schöner, gerechter»):** Wochenziel (3 beliebige Tage) statt Tagesserie; Punkte nur fürs Lernen (keine für Unterlagen, Themen, Profil-Test); keine Rangliste. Design entschlackt: keine Verläufe, Glaseffekte, 3D-Knöpfe, Akzentbalken oder Glitzer-Icons; ruhige Karten; Neo bewegt sich zurückhaltend. Texte ohne unbelegte Versprechen.
- Kein offener Agentenschritt. Danach folgen die manuellen Schritte oben.
