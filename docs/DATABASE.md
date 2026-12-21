# Datenbank

SQLite über `better-sqlite3` mit Drizzle ORM. Schema: `web/src/server/db/schema.ts`. Migrationen: `web/drizzle/migrations` (`0000_init.sql` erzeugt, `0001_fts.sql` von Hand für FTS5).

- Datei: `web/data/<app|demo|e2e>/neurolearn.sqlite` (nicht in Git), Uploads daneben unter `uploads/`.
- Beim Start: `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout`, Migrationen anwenden, danach Prüfung von Fremdschlüsseln und FTS5 (`/api/health` meldet das Ergebnis). Abgebrochene Importe und temporäre Dateien werden aufgeräumt, unterbrochene Bereichslöschungen fortgesetzt.
- Zeiten sind UTC-Millisekunden. Die Demo-Uhr verschiebt `now()` nur im Demo-Modus, und betroffene Sitzungen sind als `simulated` markiert.

## Tabellen

| Tabelle | Zweck | Wichtige Felder |
|---|---|---|
| `settings` | Schlüssel/Wert | `chosen_start_format`, `clock_offset_ms` (nur Demo) |
| `profile` | eine Zeile | Sprache, Onboarding-Status, freiwillige Angaben (Vorliebe, Motivation, Konzentration, Lernzeit, Methoden, Gewohnheit) |
| `profile_runs` | Testdurchläufe | Reihenfolge und Zuordnung Format→Wegenetz (lateinisches Quadrat), Status, Startformat + Begründung, Zugänglichkeitswechsel |
| `profile_trials` | Antworten im Test | eindeutig je Lauf+Netz+Frage+Phase; `correct` berechnet der Server; Zeit, Sicherheit |
| `areas` | Lernbereiche | Typ (Fach/Thema/Prüfung), Prüfungsdatum, `state` (`active`/`deleting`), `is_example` |
| `documents` | PDFs | Originalname, `storage_key` (UUID), SHA-256 `digest` (eindeutig je Bereich), Status `received→extracting→ready/failed`, Fehlercode |
| `pages` | Seiten | physische Seitennummer ab 1, Zeichenzahl, `selected`, Überschrift, Warnung (`no_text`, `columns`) |
| `chunks` | Fundstellen | Seite, Reihenfolge, Text (≈1600 Zeichen, 150 Überlappung, nie über Seitengrenzen) |
| `chunks_fts` | Volltextindex | FTS5 `trigram remove_diacritics 1`, external content auf `chunks`, Trigger für Insert/Update/Delete |
| `topics`, `topic_sources` | Themen und Lernziele | Status Entwurf/bestätigt, Herkunft (heuristisch/Modell/manuell/vorbereitet), `scale_denominator` für die Rechenvorlage, Belegstellen |
| `items` | KI-Aufgabenentwürfe | erst nach Freigabe (`approved`) nutzbar, mit Belegzitat |
| `sessions` | Lerneinheiten | Format, Art (`now`/`review`), Variante, Ursprung/Vorgänger, Startwert, `format_switched`, `assisted`, `simulated`, `prepared` |
| `questions` | Aufgaben einer Einheit | `public` (an den Browser), `answer` und `solution` (nur serverseitig, erst nach der Antwort sichtbar) |
| `help_events` | Hilfe vor der Antwort | Hinweis, Lösung, Beleg, Coach |
| `attempts` | Antworten | **eindeutig je Frage** und `request_id` (Idempotenz), Wertung, Zeit, Sicherheit, `assisted` |
| `decisions` | Regelentscheidung pro Runde | Aktion, Begründungscode, Regelversion, Stufe, Fälligkeit, Formatvorschlag |
| `reviews` | Wiederholung pro Thema | Stufe 0–2, berechnete Fälligkeit, manuelle Verschiebung `override_at`, Ursprungseinheit |

## Löschen
- **Bereich:** Zuerst wird er gesperrt (`state=deleting`, danach 423 für Zugriffe). Dann werden die Dateien entfernt, die Fundstellen explizit gelöscht (damit auch der FTS-Index) und anschliessend der Bereich per Cascade samt Dokumenten, Seiten, Themen, Einheiten, Antworten und Wiederholungen. Ein unterbrochener Vorgang wird beim nächsten Start fortgesetzt.
- **Alles:** Profil → «Lokale Daten zurücksetzen» zeigt zuerst die Mengen an. Danach werden alle Tabellen und Uploads gelöscht.
- **Demo:** `npm run demo:reset` löscht ausschliesslich `web/data/demo`.

## Migrationen
`npm run db:generate` erzeugt nach Schemaänderungen eine neue Migration. `npm run db:migrate` bzw. jeder App-Start wendet sie an. FTS-Änderungen gehören in eine eigene, von Hand geschriebene SQL-Migration.
