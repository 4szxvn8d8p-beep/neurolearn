# Architektur

Übersicht als Bild: [Architektur.png](Architektur.png) (Vorgabe). Umsetzung:

```
Browser (React 19, Client-Komponenten)
   │  fetch /api/*  (JSON, Origin-geprüft)
   ▼
Next.js 16 Route Handler  ── route()-Wrapper: connection(), Host/Origin-Prüfung, Zod, Fehler → {code, messageKey}
   │
   ▼
Dienste  web/src/server/services/*      ← einzige Stelle mit Geschäftslogik und DB-Zugriff
   ├── domain/learning/*   reine Regeln (decide, schedule, Massstab-Vorlage, Wegenetze, Startformat)
   ├── db/*                Drizzle + better-sqlite3, Migrationen, FTS5
   ├── import/pdf.ts       PDF.js, seitenweise Extraktion, Layout-Warnungen, Chunking
   ├── search/retrieve.ts  FTS5-Suche (bm25), nur ausgewählte Seiten des aktiven Bereichs
   ├── evidence/verify.ts  Belegprüfung (Chunk-ID + wörtliches Zitat)
   ├── ai/*                AIProvider: Browser-Modell (WebLLM über /api/ai/bridge, Standard), Ollama (lokal, wählbar), Testmodell nur im Testmodus
   └── files/storage.ts    Uploads unter data/<modus>/uploads/<uuid>.pdf
```

## Schichten und Regeln
- **UI** (`src/components`, `src/app/**/page.tsx`) rendert und löst Aktionen aus. Sie enthält keine Geschäftslogik und ruft keine KI direkt auf. Typen der Antworten kommen typ-only aus den Diensten (`src/types/api.ts`).
- **Route Handler** (`src/app/api`) validieren Eingaben mit Zod (`src/server/validation.ts`) und rufen genau einen Dienst auf.
- **Dienste** kapseln jeden DB-Zugriff in benannten Funktionen. Zusammengehörige Schreibvorgänge laufen in einer Transaktion: letzter Versuch, Abschluss, Entscheidung und Wiederholung.
- **Domain** ist frei von I/O und vollständig unit-getestet. `decision.ts` ist eine typisierte Portierung von `reference/decision.mts`. Ein Paritätstest vergleicht beide über alle gültigen Runden.

## Seiten
| Route | Inhalt |
|---|---|
| `/` Heute | Genau eine Hauptaktion (Wiederholung → Weiterlernen → erstes Thema → nächster adaptiver Schritt → Themen prüfen → Material → Bereich), fällige Wiederholungen, letzte Ergebnisse, Empfehlung mit Begründung, Profil, Prüfungen, Bereiche, Material, Coach-Zugang |
| `/welcome` | Erststart, Test oder «später» |
| `/profile/test` | Lernprofil-Test: 3 Wegenetze × Format, 45-s-Timer mit Pause, Fragen ohne Vorlage, Unterbrechung, Kurzabruf, freiwillige Angaben |
| `/areas`, `/areas/[id]` | Bereiche (CRUD), Reiter Material/Themen/Wiederholungen, Coach rechts (ab 960 px im Verhältnis 2:1, mobil umschaltbar) |
| `/areas/[id]/documents/[docId]` | Seitenvorschau, Seitenwahl, markierte Fundstelle, Original-PDF |
| `/learn/[sessionId]` | Lerneinheit nach Mockup, Feedback, Zusammenfassung, Vergleich, nächster Schritt, Termin |
| `/profile` | Startformat mit Fallzahlen, Kurzabruf, Selbstauskunft, spätere Vergleiche, 6 Diagramme mit Tabellenansicht, Reset |
| `/settings` | Sprache, Modellstatus, Datenschutz, Systemstatus |

## Next.js-16-Besonderheiten
- `cacheComponents: true`: Jeder Route Handler ruft `await connection()` auf, damit er nicht vorgerendert wird. Seiten mit `params` lesen diese in einer Client-Komponente mit `use()` innerhalb von `<Suspense>`. `usePathname` im Layout liegt ebenfalls in `<Suspense>`.
- Besuchte Seiten bleiben verborgen aktiv (React Activity). Dialoge schliessen sich deshalb beim Ausblenden, und «Heute» leitet nur mit frisch geladenen Daten weiter.
- `better-sqlite3` und `pdfjs-dist` sind `serverExternalPackages`.

## Sicherheit und Datenschutz
- Der Server bindet nur an `127.0.0.1` (Startskript `scripts/next.mjs`). Telemetrie ist mit `NEXT_TELEMETRY_DISABLED=1` abgeschaltet.
- Schreibende Anfragen verlangen einen Loopback-Host (oder einen in `ALLOWED_HOSTS` eingetragenen), und der Origin muss dem Host entsprechen. Das schützt vor fremden Webseiten und DNS-Rebinding.
- Das KI-Backend akzeptiert nur Loopback-URLs. Eine Cloud-Ausweichlösung gibt es nicht.
- Uploads werden nach Typ, Grösse und Seitenzahl geprüft, unter einer UUID abgelegt und nicht öffentlich ausgeliefert. Die Originalansicht `/api/documents/[id]/file` sendet eine `Content-Security-Policy: sandbox`.
- Dokumentinhalte sind Daten: Sie werden im Prompt als `<passage>` markiert, Passage-Tags im Text werden entfernt, und jede Modellantwort durchläuft die Belegprüfung.
- Es gibt keine Konten, kein Tracking und keine externen Schriften (Geist liegt lokal).

## Browser-Version (GitHub Pages)
Entscheid Owner 2026-12-21: Die App soll als GitHub Page laufen. GitHub Pages liefert nur statische Dateien, deshalb übernimmt im Browser ein **Service Worker** die Rolle des lokalen Servers. Die Schichten bleiben gleich, es wird kein Code doppelt geschrieben:

```
Seite (statischer Export, Next.js output: "export", Basis /neurolearn)
   │  fetch /api/*  (unverändert)
   ▼
Service Worker  web/sw/entry.ts  (gebündelt mit esbuild: scripts/build-sw.mjs → sw.js)
   │  dieselben Route Handler aus src/app/api (Tabelle sw/routes.generated.ts)
   ▼
Dienste, Domain, Retrieval, Belegprüfung, AIProvider  (unverändert)
   ├── better-sqlite3 → sw/shims/better-sqlite3.ts  (offizielles SQLite-WASM inkl. FTS5/Trigram, Drizzle unverändert)
   ├── node:fs        → sw/shims/fs.ts              (Speicher im RAM, gespiegelt in IndexedDB)
   ├── node:path/crypto, next/server → kleine Ersatzmodule
   └── PDF.js         läuft im Service Worker ohne eigenen Worker
```

- **Daten** bleiben in IndexedDB dieses Browsers (Datenbank-Abbild + hochgeladene PDFs). Gespeichert wird nach jeder Anfrage, die etwas geändert hat, in einer Transaktion. Schlägt das fehl (z. B. Speicher voll), trägt die Antwort `x-neurolearn-unsaved`, die Seite zeigt eine Warnung, und die nächste Anfrage versucht es erneut. Die Daten liest der Service Worker erst mit der ersten Anfrage nach der Aktivierung. Kein automatischer Austausch zwischen Geräten oder Browsern; «Website-Daten löschen» löscht den Lernstand.
- **Sicherung** (`/api/backup`, nur hier): GET liefert eine Datei mit Datenbank und PDFs, POST ersetzt den Bestand. Pfade, Grössen, Integrität und Migrationsstand werden vorher geprüft (`sw/backup.ts`).
- **KI**: Die Prompts baut weiterhin der «Server» (jetzt der Service Worker), die Seite führt nur WebLLM über `/api/ai/bridge` aus. Ollama ist von der GitHub Page aus nur erreichbar, wenn Ollama diese Herkunft erlaubt (`OLLAMA_ORIGINS`).
- **Seiten mit IDs** (`/areas/[id]` usw.) werden einmal mit dem Platzhalter `_` exportiert. Der Service Worker liefert diese Hülle für jede echte ID aus, die Komponenten lesen die IDs aus der Adresse (`src/lib/route-params.ts`).
- **Erster Besuch**: `BrowserGate` registriert den Service Worker, der die Seite übernimmt. Nur Direktlinks auf Unterseiten werden einmal neu geladen. Nach 60 Sekunden ohne Antwort erscheint eine Fehlermeldung statt endlosem Laden.
- Die Host/Origin-Prüfung bleibt aktiv; der Service Worker setzt den eigenen Host als erlaubt. Fremde Seiten erreichen ihn nicht, weil ein Service Worker nur Anfragen seiner eigenen Seiten sieht.
- Befehle (in `web/`): `npm run build:pages` (Build nach `.next-static`), `npm run preview:pages` (lokal wie GitHub Pages unter `http://127.0.0.1:4100/neurolearn/`), `npm run test:e2e:static` (E2E gegen die Browser-Version), `npm run deploy:pages` (Build und Push auf den Branch `gh-pages`).
- Die lokale Server-Version (`npm run dev`) ist unverändert und bleibt der Standard für die Entwicklung.

## Barrierefreiheit
Skip-Link, sichtbarer Fokus, vollständige Tastaturbedienung (Tabs und Segmente mit Pfeiltasten), `aria-live` für Coach, Feedback und Toasts, Fehler mit Text und Symbol, Skizzen und Diagramme mit Textalternative bzw. Tabelle, Grundschrift 17 px, `prefers-reduced-motion`, Ziele ≥ 36 px.
