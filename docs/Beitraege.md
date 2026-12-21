# Beiträge für die Einreichung
Vor der Abgabe ausfüllen. Nur tatsächliche Beiträge und geprüfte Resultate nennen.

> Hinweis: Die mit **[selbst ergänzen]** markierten Felder kann nur das Team selbst wahrheitsgemäss ausfüllen. Der Agent hat dort nichts eingetragen.

| Beitrag oder Werkzeug | Konkrete Hilfe | Eigene Entscheidung und Prüfung |
| --- | --- | --- |
| Eigene Projektidee | Kombination aus Experimenten, Lernmaterial und laufender Anpassung. Konzept (`docs/KONZEPT.md`), Projektgrundlage, Devcontainer und Grundgerüst (Commits `c0d3025`, `ae4510b`, `096226f`, `9700a18`). | **[selbst ergänzen]** Beschreibe deine Entscheidungen und Änderungen. |
| ChatGPT | Laut Vorgabe: Konzeptüberarbeitung, Oberflächenentwurf (`docs/Oberflaeche.png`), Demomaterial (`fixtures/Massstab.pdf`), Referenzcode und Tests (`reference/`). | **[selbst ergänzen]** Dokumentiere, was du davon übernommen und selbst geprüft hast. |
| JetBrains und verwendeter Agent | **Claude Code** (Anthropic, Modell Claude Opus 5.5) als Coding-Agent im Codespace. Umgesetzt wurden die Arbeitsaufträge 01–12 aus `docs/Auftraege.md`: App unter `web/` (Datenmodell, PDF-Import, Suche, Coach mit Belegprüfung, Profil-Test, Lerneinheit, Regeln als Port von `reference/decision.mts`, Wiederholungen, Diagramme, i18n, Demo-Modus, Tests, Doku). Entscheidungen und Abweichungen sind in `docs/IMPLEMENTATION_STATUS.md` protokolliert. Die Referenzdateien blieben unverändert (Byte-Vergleich mit dem Original). | **[selbst ergänzen]** Diff durchsehen (`git diff`, noch nicht committet) und eigene Tests beschreiben. |
| Modell und Bibliotheken | Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.3, Drizzle ORM 0.45.4 / drizzle-kit 0.31.11, better-sqlite3 13.2.0 (SQLite 3.54.1, FTS5), pdfjs-dist 5.7.284, Recharts 3.11.3, Zod 4.6.7, React Hook Form 7.94.0, Lucide 1.94.0, Vitest 5.1.2, Playwright 1.66.1, Node.js 24.16.0. Schrift Geist (SIL OFL, lokal eingebunden). Sprachmodell: Ollama, konfiguriert `qwen3:4b`. **Nicht getestet:** In der Entwicklungsumgebung war kein Ollama installiert. | Nur eingesetzte Werkzeuge aufgeführt (Versionen aus `node_modules` ausgelesen). |
| Fachliteratur und Fremdmaterial | **[selbst ergänzen]** Verwendete Quellen aus dem Baukonzept verlinken. Die App selbst behauptet keine Lerntypen. Die Grenzen sind in `docs/LEARNING_ENGINE.md` und `docs/ROADMAP.md` beschrieben. | **[selbst ergänzen]** Aussage und Grenzen erläutern. |

## Prüflauf
| Angabe | Wert |
| --- | --- |
| Datum | 20.12.2026 |
| Plattform | GitHub Codespace, Linux 6.8 (Debian bookworm), Node.js 24.16.0, Chromium (Playwright 1.66.1) |
| Version | Arbeitsstand auf `main` nach Commit `9700a18`, Änderungen noch nicht committet |
| Testdaten | `fixtures/Massstab.pdf`, mit `pdf-lib` erzeugte Test-PDFs, temporäre SQLite-Dateien, `web/data/e2e` |
| Ergebnis | Stand 21.12.2026: `node --test reference/decision.test.mjs`: 17/17 bestanden · Vitest: 14 Dateien, 81/81 bestanden · Playwright: 13/13 bestanden · `npm run lint`, `npm run typecheck`: fehlerfrei · `npm run build`: zuletzt am 20.12.2026 fehlerfrei (seit Gamification/Neo nicht erneut ausgeführt) |
| Bekannte Einschränkung | Kein Test mit echtem Sprachmodell (Ollama nicht installiert). Der Modellpfad ist mit Testmodell und geschlossenem Port geprüft. Kein Screenreader-Test. |
| Verweis je Arbeitspaket | `docs/IMPLEMENTATION_STATUS.md` (Abschnitt je Auftrag 01–12) und `docs/TESTING.md` (Abnahme T01–T10) |
