# Installation

## Voraussetzungen
- **Node.js 24** (getestet mit 24.16.0) und npm. Nur npm verwenden, nicht pnpm oder yarn.
- Linux, macOS oder Windows. `better-sqlite3` bringt vorkompilierte Binärdateien mit. Fehlt eine passende, braucht es Build-Werkzeuge (siehe [TROUBLESHOOTING](TROUBLESHOOTING.md)).
- Optional **Ollama** für Formulierungen des Coaches und KI-Entwürfe: <https://ollama.com>, empfohlenes Modell `qwen3:4b`.

## Schritte

```bash
git clone <repo> neurolearn && cd neurolearn
npm install        # installiert Projektstamm + web/ (postinstall)
npm run setup      # legt web/data/*, web/.env.local an, migriert, prüft Ollama
npm run dev        # http://localhost:3000
```

`npm run setup` ist nicht destruktiv. Es überschreibt keine vorhandene `.env.local` und löscht keine Daten.

## Konfiguration (`web/.env.local`)

| Variable | Standard | Bedeutung |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Nur `localhost`/`127.0.0.1`/`::1` erlaubt. Andere Adressen gelten als Konfigurationsfehler. |
| `OLLAMA_MODEL` | `qwen3:4b` | Modellname wie in `ollama list` |
| `AI_TIMEOUT_MS` | `30000` | Zeitlimit pro Modellaufruf |
| `MAX_UPLOAD_MB` / `MAX_PAGES` | `10` / `40` | Grenzen pro PDF |
| `NEUROLEARN_DATA_DIR` | `./data/app` (Demo: `./data/demo`) | SQLite-Datei und Uploads |
| `ALLOWED_HOSTS` | leer | Zusätzliche Hostnamen, z. B. für Port-Weiterleitung (Komma-getrennt, `*.` als Präfix erlaubt) |

`NEUROLEARN_MODE` (`normal`, `demo`, `test`) setzen die Skripte selbst.

## Lokales Modell

```bash
ollama serve            # falls nicht als Dienst gestartet
ollama pull qwen3:4b
```

Die App erkennt den Status automatisch. Er erscheint oben rechts («Lokales Modell bereit» oder «Modell offline») und unter Einstellungen → Lokales Sprachmodell. Ein Neustart ist nicht nötig.

## Ollama im Codespace
Codespaces haben keine GPU. NeuroLearn ruft absichtlich nur `127.0.0.1` auf. Es gibt zwei Möglichkeiten:
1. Ollama im Codespace installieren (langsam, zum Ausprobieren): `curl -fsSL https://ollama.com/install.sh | sh`, dann `ollama serve &` und `ollama pull qwen3:4b`.
2. Ollama auf deinem eigenen Rechner nutzen und per SSH-Tunnel in den Codespace holen. Lokal ausführen:
   `gh codespace ssh -c <codespace-name> -- -R 11434:127.0.0.1:11434 -N`
   Im Codespace ist das Modell dann unter `127.0.0.1:11434` erreichbar.

## Codespaces und Port-Weiterleitung
Der Server bindet nur an `127.0.0.1`. Codespaces leitet Port 3000 trotzdem weiter. Damit Schreibzugriffe über die Weiterleitungsadresse erlaubt sind, trägt `npm run setup` genau diese Adresse in `ALLOWED_HOSTS` ein (`<codespace>-3000.app.github.dev`). Die Weiterleitung bleibt privat, also nur mit deinem GitHub-Konto erreichbar.

## JetBrains (PyCharm/WebStorm, auch über Gateway)
Die geteilten Run-Konfigurationen in `.idea/runConfigurations` rufen die Skripte des Projektstamms auf: `npm dev`, `npm demo`, `npm demo:reset`, `npm setup`, `npm test`, `npm test:e2e`, `npm lint`, `npm typecheck`. Sie verwenden `$PROJECT_DIR$` und den Projekt-Node und sind damit portabel. Persönliche IDE-Einstellungen (`workspace.xml`) bleiben in `.gitignore`.

## Produktion (lokal)

```bash
npm run build
npm start          # http://localhost:3000, ebenfalls nur 127.0.0.1
```
