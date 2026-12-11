# My Dash (Frontend) — Agent Instructions

This repo is the React+TS frontend (`./`); the Express backend is the sibling `../my-dash-backend/`. **Canonical docs live in the backend repo** (single source of truth, do not duplicate):

- `../my-dash-backend/AGENTS.md` — read first, every task (architecture, commands, permanent rules, gotchas)
- `../my-dash-backend/docs/PROJECT_CONTEXT.md` — stack, DB, auth flow, env vars, known issues
- `../my-dash-backend/docs/FRONTEND_REFERENCE.md` — routes, pages, components, hooks, `src/lib/*Api.ts` map
- `../my-dash-backend/docs/BACKEND_API_REFERENCE.md` — every API endpoint, response shapes, middleware

Commands here: `npm run dev` (vite), `npm run build` (`tsc -b && vite build`), `npm run lint`. No test suite.

Key rules: follow existing patterns; reuse `src/lib/*Api.ts`, `src/types/*`, hooks and components — don't create duplicates; never invent routes/APIs/types; check backend compatibility before changing contracts (response shapes differ per module); after a task, update the affected section in the backend docs (not here). If the backend folder is unavailable, treat contracts as unverified and say so.
