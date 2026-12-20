# NeuroLearn

> Your adaptive AI learning coach – Hackathon-Prototyp.

NeuroLearn findet heraus, welche Lernmethoden bei welchem Thema wirklich helfen, wandelt Lernmaterial in Lernaktivitäten um und passt Empfehlungen anhand gemessener Resultate an.

- **Konzept (vollständig):** [`docs/KONZEPT.md`](docs/KONZEPT.md) · Original: `docs/*.docx`
- **Regeln für KI-Agenten:** [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md)

## Stack
Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Lucide · React Hook Form + Zod · SQLite + Drizzle ORM · Ollama (über `AIProvider`-Interface) · Vitest · Playwright

## Entwicklung (Cloud, nichts lokal)
Das Projekt läuft in einem **GitHub Codespace**; der Code liegt nur auf GitHub bzw. in der Cloud-Maschine.

1. **JetBrains Toolbox** → *JetBrains Gateway* installieren.
2. Gateway öffnen → **GitHub Codespaces** → mit GitHub anmelden → Codespace `neurolearn` wählen → IDE **PyCharm** (Professional) → *Connect*.
   - Alternative per SSH: lokal `gh codespace ssh --config > ~/.ssh/codespaces` ausführen, dann in Gateway *SSH Connection* mit diesem Host.
3. Im Terminal der IDE (läuft im Codespace):
   ```bash
   npm run dev          # http://localhost:3000 (Port wird automatisch weitergeleitet)
   ```
4. Codespace **stoppen**, wenn du nicht arbeitest (github.com/codespaces), damit das Gratis-Kontingent nicht verbraucht wird.

## Befehle
| Befehl | Zweck |
|---|---|
| `npm run dev` | Dev-Server starten |
| `npm run build` / `npm start` | Produktions-Build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript prüfen |
| `npm test` | Unit-Tests (Vitest) |
| `npm run test:e2e` | End-to-End-Tests (Playwright) |
| `npm run db:generate` | Drizzle-Migration aus Schema erzeugen |
| `npm run db:migrate` | Migrationen anwenden |
| `npm run db:studio` | Datenbank im Browser ansehen |

## Lokale KI (Ollama)
Codespaces haben keine GPU – ein lokales Modell läuft dort langsam. Optionen:
- Ollama im Codespace: `curl -fsSL https://ollama.com/install.sh | sh && ollama serve & ollama pull llama3.2:3b` (klein, langsam, nur zum Testen).
- Für die Demo: Ollama auf einem Rechner mit GPU / Apple Silicon und `OLLAMA_BASE_URL` in `.env.local` anpassen – oder einen anderen Provider hinter dem `AIProvider`-Interface (Konzept 9.2 / 24.1).

## Konfiguration
`.env.example` → `.env.local` kopieren (macht der Codespace automatisch). Keine Secrets committen.

## Projektstruktur
Siehe Konzept Kapitel 20. Ordner mit `.gitkeep` sind bewusst leer und warten auf die Umsetzung.

## Arbeitsweise
Ein Feature pro Agenten-Auftrag (Konzept Kapitel 15 + 26/27) · nach jedem funktionierenden Meilenstein committen.
