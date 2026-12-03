# Picture Scramble — CLAUDE.md

## Important: Read architecture.md First
Before starting any task, read `architecture.md` in the project root. It is the architectural source of truth — containing core data models, essential flows, architectural decisions, and constraints that all code must respect. Update it when making meaningful architectural changes.

## Project Overview
AI-generated word scramble game ("Utu's Wild Words"). Players unscramble words by dragging SVG tiles, with AI-generated art as clues.

## Architecture
- **Framework:** Next.js 15 with App Router, TypeScript strict mode
- **Database:** MongoDB via Mongoose (singleton connection cached on globalThis)
- **AI:** OpenAI gpt-6-luna (words/compliments) + gpt-image-2.5-flare (images)
- **Styling:** Tailwind CSS + custom CSS animations
- **Deployment:** Fly.io via Docker (persistent server for slow image generation calls)

## Key Patterns
- **API:** Route Handlers in `src/app/api/` (GET/POST with Web Request API)
- **Client state:** React hooks (`useGame`, `useSettings`, `useTileDrag`, `useRackDrag`, `usePreloadGames`)
- **Language/topic:** chosen in settings and saved in localStorage; a URL param (`?lang=Spanish`, `?topic=space`) wins for the visit (no server sessions)
- **Settings:** player preferences in localStorage (`src/lib/game/settings.ts`), opened from the gear button
- **Validation:** Zod schemas for env vars, API params, and DB documents
- **Testing:** Vitest + mongodb-memory-server for integration tests

## Commands
- `npm run dev` — Start dev server
- `npm run build` — Production build
- `npm run lint` — ESLint
- `npx vitest run` — Run all tests
- `npx vitest run __tests__/lib/` — Run only lib tests
- `npx vitest run __tests__/api/` — Run only API tests
- `npm run test:e2e` — Run Playwright e2e tests
- `npm run test:e2e:ui` — Run Playwright with interactive UI

## Directory Structure
```
src/
├── app/           — Pages and API route handlers
├── components/    — React components (all 'use client')
├── hooks/         — Custom React hooks
├── lib/
│   ├── db/        — Mongoose connection + models
│   ├── openai/    — OpenAI client + generation functions
│   └── game/      — Pure game logic (scramble, hash, mismatches)
├── data/          — wordlist4to9.txt
└── types/         — TypeScript type declarations
```

## Conventions
- Pure functions in `src/lib/game/` — no side effects, easily testable
- OpenAI functions use dependency injection for DB operations
- All components in `src/components/game/` are client components
- Tests mirror source structure in `__tests__/`
- Integration tests use mongodb-memory-server (no test models/collections)

## Testing Strategy
- **Unit tests:** Pure functions (scramble, hash, mismatches, contact-info, env)
- **Integration tests:** API routes + DB operations against mongodb-memory-server
- **Component tests:** TileRack rendering and mismatch styling
- **E2E tests:** Playwright in `e2e/` — API routes mocked via `page.route()`, tests real browser UI
- No mocking of internal modules — mock only external services (OpenAI, API routes in e2e)

## Manual Testing Checklist
- [ ] New game loads with image and scrambled tiles
- [ ] Tiles drag to reorder (touch + mouse)
- [ ] Auto-submit on correct arrangement (SHA-256 hash match)
- [ ] Pull-to-submit works (drag rack over image)
- [ ] Victory animation (360° spin + glitter)
- [ ] Score increments correctly
- [ ] Click to continue → next game
- [ ] After click to continue, the next picture grows in from a random spot over ~1 s, smoothly on a phone (skip swaps it in at once)
- [ ] Timer starts at 0:00, counts up, and stops on solve
- [ ] Timer pauses while you're on another tab and resumes when you come back
- [ ] Share button appears on solve; share sheet (phone) or "Link copied!" (desktop)
- [ ] Shared link opens that puzzle first, keeps ?lang/?topic for later games, and drops ?puzzle from the URL
- [ ] Picture is sharp by default; with Blocky pictures on, it starts blocky and each tap (or "Tap to sharpen") sharpens it a step and the solve is worth 1 point less; 4 taps reach full resolution
- [ ] Picture is sharp after solving; after click to continue the next one grows in blocky
- [ ] Gear (top right) opens Settings; "Blocky pictures" is off by default, turning it on makes the picture blocky at once and stays on after a reload, turning it off sharpens it for free; the count of rounds played with it off shows on /stats
- [ ] Flag button opens "What's wrong with this puzzle?"; tapped reasons show ✓ and stay sent for that puzzle
- [ ] Reported problems and answer-check stats show on /stats
- [ ] Skip button works
- [ ] No artist contact icon in the footer; skip button is a comfortable tap target on mobile
- [ ] Help (?) button opens "How to play" modal; closes via X or tapping outside
- [ ] Footer doesn't shift when the skip button hides after a solve
- [ ] Preloading works (2nd game loads instantly)
- [ ] Language via URL param works (?lang=Spanish)
- [ ] Choosing a language or topic in settings starts a new puzzle in it on close, updates the URL, and is remembered on a bare visit; a ?lang= link isn't saved
- [ ] Responsive layout on desktop (max-w-lg centered)
