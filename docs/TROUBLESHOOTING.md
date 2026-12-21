# Fehlerbehebung

| Problem | Ursache / Lösung |
|---|---|
| Oben steht «Modell offline» | Ollama läuft nicht oder ist nicht unter `127.0.0.1:11434` erreichbar. `ollama serve` starten. Die App funktioniert ohne Modell weiter, der Coach zeigt dann wörtliche Fundstellen und Rechenvorlagen. |
| «Modell nicht installiert» | `ollama pull qwen3:4b` oder `OLLAMA_MODEL` in `web/.env.local` auf ein vorhandenes Modell (`ollama list`) setzen. |
| «Modellkonfiguration ungültig» | `OLLAMA_BASE_URL` zeigt nicht auf `localhost`/`127.0.0.1`. Externe Adressen sind absichtlich gesperrt. Für ein entferntes Gerät einen SSH-Tunnel verwenden (siehe INSTALLATION). |
| Schreibaktionen schlagen mit «Zugriff verweigert» fehl (403) | Aufruf über eine weitergeleitete Adresse (Codespaces, Tunnel). `npm run setup` erneut ausführen oder den Hostnamen in `ALLOWED_HOSTS` eintragen. |
| PDF: «enthält keinen auswählbaren Text» | Gescanntes Dokument ohne Textebene. Eine Texterkennung (OCR) ist nicht eingebaut. PDF mit Text exportieren. |
| PDF: «zu gross» / «zu viele Seiten» | Grenzen `MAX_UPLOAD_MB` / `MAX_PAGES` in `web/.env.local` anpassen oder das PDF aufteilen. |
| PDF ist verschlüsselt | Passwortschutz entfernen und neu exportieren. |
| OneNote-Notizen | Seite oder Abschnitt als PDF exportieren und hochladen. Nach Änderungen im Notizbuch neu exportieren. |
| `npm install` scheitert bei `better-sqlite3` | Node 24 verwenden. Unter Linux `build-essential` und `python3` installieren, unter Windows die «Desktop development with C++»-Tools. |
| Port 3000 belegt | `PORT=3001 npm run dev` |
| Demo zeigt alte Daten | `npm run demo:reset` und danach `npm run demo`. Das löscht nur `web/data/demo`. |
| Alle eigenen Daten löschen | In der App: Profil → «Lokale Daten zurücksetzen». Vorher werden die betroffenen Mengen angezeigt. |
| E2E-Tests starten nicht | `cd web && npx playwright install chromium`. Die Tests nutzen Port 3100 und `web/data/e2e`. |
| Schrift sieht anders aus | Die App bringt Geist lokal mit (`web/src/app/fonts`). Ein Browser-Cache-Neuladen hilft. |
