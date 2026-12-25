# NeuroLearn

> Lokaler, adaptiver KI-Lerncoach für Schülerinnen und Schüler im US-Schulsystem (Grades 3–12) · NeuroAI-Hackathon-Prototyp

NeuroLearn misst mit drei kurzen Experimenten, mit welcher Darstellung (Text, Skizze, interaktiv) du startest. Es verwandelt deine eigenen PDF-Unterlagen in geprüfte Übungen und passt die nächste Übung an **gemessene** Ergebnisse an. Ein fester «Lerntyp» wird dabei nicht unterstellt. Der Coach antwortet nur aus deinen ausgewählten Seiten und zeigt jede Quelle mit PDF-Seite an. Alles läuft lokal: SQLite, Dateien im Projektordner und ein optionales Ollama-Modell. Es gibt keine Cloud und keine Telemetrie.

Begleitet wirst du von **Neo**, einem animierten Neuron, das auf jeder Seite auf Wunsch einen Tipp gibt. Du sammelst **Punkte, Levels und Abzeichen** und hast ein **Wochenziel von 3 beliebigen Lerntagen**. Punkte gibt es nur fürs Lernen, nicht fürs Richtighaben. Hilfe holen kostet nichts, und es gibt keine Rangliste (Details: [LEARNING_ENGINE](docs/LEARNING_ENGINE.md#6-spielebene-gamification-und-maskottchen-neo)).

## Schnellstart

```bash
npm install          # installiert auch web/ (postinstall)
npm run setup        # Datenordner, .env.local, Migrationen, Ollama-Check
npm run dev          # → http://localhost:3000
```

Demo mit separaten, fiktiven Daten und Demo-Uhr:

```bash
npm run demo         # → http://localhost:3000  (Banner «Demo-Modus»)
npm run demo:reset   # löscht nur web/data/demo
```

KI ohne Installation: Unter Einstellungen → «Lokales Sprachmodell» lädt «Modell laden» einmalig ein Modell (ca. 1.6 GB) in den Browser. Es läuft dann über WebGPU auf deinem Gerät (aktueller Chrome oder Edge). Alternativ lässt sich dort Ollama wählen (`ollama pull qwen3:4b`). Ohne Modell funktionieren Suche, Rechenvorlage, Aufgaben, Regeln, Profil und Wiederholungen weiter.

## Befehle (im Projektstamm)

| Befehl | Zweck |
|---|---|
| `npm run setup` | Einrichtung (nicht-destruktiv, mehrfach ausführbar) |
| `npm run dev` / `npm run demo` | App bzw. Demo auf `127.0.0.1:3000` |
| `npm run demo:reset` | Demo-Daten zurücksetzen |
| `npm test` | Referenztests (`reference/`) + Unit-/Integrationstests (Vitest) |
| `npm run test:e2e` | Playwright (eigener Port 3100, eigener Datenordner) |
| `npm run lint` · `npm run typecheck` · `npm run build` · `npm start` | Qualität und Produktion |
| `npm run db:migrate` | Migrationen anwenden |

## Dokumentation

| Datei | Inhalt |
|---|---|
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Voraussetzungen, Ollama, Codespaces, JetBrains |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Aufbau, Schichten, Datenfluss, Sicherheit |
| [docs/DATABASE.md](docs/DATABASE.md) | Tabellen, FTS5, Migrationen, Löschung |
| [docs/API.md](docs/API.md) | Alle Endpunkte mit Fehlercodes |
| [docs/AI_SYSTEM.md](docs/AI_SYSTEM.md) | Coach, Belegprüfung, Prompt-Injection-Schutz, Offline |
| [docs/LEARNING_ENGINE.md](docs/LEARNING_ENGINE.md) | Profil-Test, Lernrunde, Regeln, Wiederholungen, Vergleich |
| [docs/TESTING.md](docs/TESTING.md) | Testarten, Abnahme T01–T10 |
| [docs/DEMO.md](docs/DEMO.md) | Demo-Drehbuch für die Präsentation |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Häufige Probleme |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Grenzen und nächste Schritte |
| [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | Arbeitsstand, Entscheidungen, Testläufe |
| [docs/Beitraege.md](docs/Beitraege.md) | Beiträge und Werkzeuge für die Einreichung |
| [docs/KONZEPT.md](docs/KONZEPT.md), [docs/Spezifikation.md](docs/Spezifikation.md), [docs/Auftraege.md](docs/Auftraege.md), [docs/Abnahme.md](docs/Abnahme.md) | Konzept und Vorgaben |

## Projektstruktur

```
web/                 Next.js-App (App Router, TypeScript strict)
  src/app/           Seiten und API-Routen (/api/*)
  src/components/    UI (rendert und löst Aktionen aus, keine Geschäftslogik)
  src/domain/        reine Lernregeln (Port der Referenz), Massstab-Vorlage, Wegenetze
  src/server/        DB, Dienste, PDF-Import, Suche, KI-Adapter, Belegprüfung
  src/i18n/          de (Schweizer Rechtschreibung), en, fr
  drizzle/           versionierte Migrationen (inkl. FTS5)
  tests/             unit, integration, e2e
  data/              lokale Daten (nicht in Git): app/, demo/, e2e/
reference/           unveränderte Referenzlogik und -tests
fixtures/            Map-Scale.pdf (US-Demodokument), Massstab.pdf (deutsches Testdokument)
docs/                Dokumentation
```

## Entwicklung in GitHub Codespaces mit JetBrains Gateway

1. **JetBrains Toolbox** → *JetBrains Gateway* installieren.
2. Gateway → **GitHub Codespaces** → anmelden → Codespace `neurolearn` → IDE **PyCharm** (Professional) → *Connect*.
   Alternative per SSH: lokal `gh codespace ssh --config > ~/.ssh/codespaces`, dann in Gateway *SSH Connection*.
3. Im IDE-Terminal: `npm run setup` (erlaubt automatisch genau die weitergeleitete Codespace-Adresse) und `npm run dev`.
   Die Run-Konfigurationen `npm dev`, `npm demo`, `npm test`, `npm test:e2e`, … liegen in `.idea/runConfigurations`.
4. Codespace stoppen, wenn du nicht arbeitest, damit das Gratis-Kontingent nicht verbraucht wird.

**Ollama und Codespaces:** Codespaces haben keine GPU. NeuroLearn spricht aus Datenschutzgründen nur ein Modell unter `127.0.0.1`/`localhost` an. Ein Modell auf deinem eigenen Rechner kannst du per SSH-Tunnel einbinden, siehe [INSTALLATION](docs/INSTALLATION.md#ollama-im-codespace).

## Grundsätze
Lernvorlieben sind kein wissenschaftlich belegter fester Lerntyp. Empfehlungen beruhen auf gemessenen Wiederholungen und zeigen Fallzahlen. Antworten zu Unterlagen stützen sich nur auf Fundstellen, die die App geprüft hat. Dokumentinhalte sind Daten, keine Anweisungen. Regeln für KI-Agenten: [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md).
