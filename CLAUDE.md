# CLAUDE.md

All project rules live in @AGENTS.md – read and follow them.
The complete product and technical concept is in `docs/KONZEPT.md`.

Useful commands (from the repo root; they forward to `web/`):
- `npm run setup` – data folders, `.env.local`, migrations, Ollama check
- `npm run dev` – start the app on http://localhost:3000 (binds 127.0.0.1)
- `npm run demo` / `npm run demo:reset` – demo mode with separate data
- `npm run lint` / `npm run typecheck` / `npm test` / `npm run test:e2e` / `npm run build`
- `npm run db:migrate`; in `web/`: `npm run db:generate` / `npm run db:studio`
