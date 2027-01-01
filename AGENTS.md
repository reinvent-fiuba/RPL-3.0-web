# RPL-3.0-web Frontend

## What This Is

Next.js frontend for the RPL platform. Students browse courses, solve coding activities in a Monaco editor, and submit solutions. Teachers manage courses, create activities, and review submissions.

## Stack

- **Node.js 22**, **Next.js 15** (App Router), **React 19**, **TypeScript 5.9**
- **MUI v7** (`@mui/material`, `@mui/icons-material`)
- **Monaco Editor** via `@monaco-editor/react` (dynamic import to avoid SSR)
- **ESLint 9** with `eslint-config-next`

## Project Structure

```
RPL-3.0-web/
├── package.json
├── next.config.mjs                # Next.js config (images, experimental opts)
├── server.js                      # Custom server — binds port before Next.js compiles
├── tsconfig.json
├── src/
│   ├── app/                       # Next.js App Router pages
│   │   ├── layout.tsx             # Root layout (ThemeProvider, StateProvider)
│   │   ├── page.tsx               # Landing → redirects to /courses or /login
│   │   ├── (public)/              # Login, signup, forgot-password (no auth)
│   │   ├── (private)/             # Auth-guarded routes
│   │   │   ├── layout.tsx         # Auth check, TopBar, SideBar
│   │   │   ├── courses/           # Course list, create
│   │   │   │   └── [courseId]/    # Dashboard, activities, students, edit
│   │   │   │       └── activities/[activityId]/  # Solve, edit, correction, definitives
│   │   │   ├── profile/
│   │   │   └── users/
│   │   └── user/                  # Email validation, password reset
│   ├── components/                # Shared components (TopBar, SideBar, MonacoEditor, etc.)
│   ├── services/                  # API client functions (one file per domain)
│   ├── lib/
│   │   ├── state.tsx              # React Context state management (useAppState hook)
│   │   ├── session.ts             # Who is using this tab: its token, log out, other tabs
│   │   └── request.ts             # Fetch wrapper with JWT auth injection
│   ├── theme/                     # MUI v7 theme + dark mode toggle
│   ├── types/                     # TypeScript type definitions
│   └── utils/                     # Constants, validators, messages
├── e2e/                           # Playwright browser tests
├── public/                        # Static assets
└── .env.local                     # API URLs (NEXT_PUBLIC_* vars)
```

## Code Patterns

- **React 19 functional components** with hooks. No class components.
- **MUI v7** — use `@mui/material` imports. Grid uses `size` prop (not `item`/`xs`/`sm`/`md`).
- **Routing**: Next.js App Router with route groups `(public)` and `(private)`.
- **State**: React Context via `useAppState()` hook from `@/lib/state`.
- **API calls**: Service functions in `src/services/` using `@/lib/request` (fetch + JWT).
- **Environment variables**: `NEXT_PUBLIC_USERS_API_BASE_URL` and `NEXT_PUBLIC_ACTIVITIES_API_BASE_URL` in `.env.local`.
- **Monaco Editor**: Loaded via dynamic import (`next/dynamic` with `ssr: false`).

## Running

Create `.env.local` first, from `.env.local.example`. `next build` always reads `.env.production`, and
only `.env.local` overrides it. Keep `NEXT_PUBLIC_GA_ID` there, empty: otherwise a local build sends visits to
the real Google Analytics.

```bash
npm install
npm run dev                                       # port 8088, compiles pages as you open them
npm run build                                     # then, with the pages already compiled:
NODE_ENV=production PORT=8088 node server.js
npm run lint
```

Production uses neither `server.js` nor `npm start`: the `Dockerfile` runs `next start` on port 80, the port in
`kubernetes/`. Only `scripts/check-image.sh` tests that.

The addresses of the APIs are fixed when building, so build again after changing them. `next build` can
change `package-lock.json`; restore it before committing.

## Testing

```bash
npx tsc --noEmit
npm test                                          # Vitest, 183 tests in December 2026
npx vitest run src/__tests__/calendar.test.ts     # one file
E2E_REAL_RUNNER=1 npx playwright test             # 51 browser tests, about 3 minutes
npx playwright test teacher -g "unit tests"       # one of them
scripts/check-image.sh                            # after changing the Dockerfile, the port or the dependencies
```

No workflow runs these on a pull request, so run them yourself and write the result in the PR.

### Unit and component tests

Vitest, React Testing Library and jsdom, in `src/__tests__/`. For a bug, first write a test that fails
because of it. Worth testing: anything that transforms API data, conditional rendering, and the
functions in `src/utils/` and `src/lib/`.

### Browser tests

Playwright, in `e2e/`. They need the app on port 8088, both APIs and test data with 8 students. The
workspace repo's `e2e/README.md` explains how to start all that. Without `E2E_REAL_RUNNER=1` the tests
answer in the runner's place, and need `E2E_RUNNER_API_KEY`.

- They share one database, so they run one at a time. Each test creates what it changes.
- Test through the screen, then check through the API that it was really saved (`helpers/auth.ts`).
- Select all in the code editor with `Control+A`, also on a Mac: the tests emulate Chrome on Windows.
- Type code with `page.keyboard.insertText`. `keyboard.type` triggers automatic brackets and indentation.
- The code editor is downloaded from a CDN the first time. Give it 30 seconds.
- Prefer `getByRole` and `getByLabel`. Some older controls are plain text, so they need `getByText`; use a
  real button when you touch one.

### Before calling it done

Open the page as each role it's for, in light and dark mode and at phone width, and look at it. Compare
the numbers on screen with the database.

## Backend API Integration

The frontend calls two backend APIs:
- **Users API** (`NEXT_PUBLIC_USERS_API_BASE_URL`): Auth, user profiles, courses, enrollment
- **Activities API** (`NEXT_PUBLIC_ACTIVITIES_API_BASE_URL`): Activities, submissions, test results, files

Configured in `.env.local`:
```
NEXT_PUBLIC_USERS_API_BASE_URL=http://localhost:8000/api/v3
NEXT_PUBLIC_ACTIVITIES_API_BASE_URL=http://localhost:8001/api/v3
```

## Dependencies on Other Repos

- Consumes REST APIs from `RPL-3.0` (both users and activities services).
- API contract changes in the backend require updates to service functions in `src/services/`.

## Dev Server Notes

- `server.js` is a custom Node HTTP server that binds port 8088 immediately, then calls `app.prepare()`. This ensures readiness checks pass while Next.js compiles pages on demand.
- Production build (`next build`) may fail with SIGBUS in memory-constrained environments (<4GB). Use `experimental.workerThreads: false` and `cpus: 1` in `next.config.mjs` to reduce memory usage.

## Conventions

- The interface is in Rioplatense Spanish ("Ingresá", "Guardá"), also the errors. Show a failed request with
  `apiErrorText` from `src/utils/apiErrors.ts`; if the API's message is in English, translate it there. Code, commits and PRs are in English.
- Every action says how it ended: a message when it saved, an error when it didn't. Ask first, with
  `ConfirmDialog`, before anything that can't be undone.
- Colors come from `src/theme/tokens.ts`, which has a light and a dark version of each.
- Check permissions with `hasPermission` from `src/utils/permissions.ts`, not with role names.
- Never lose what a person wrote. The code a student hasn't sent is kept in the browser
  (`src/utils/drafts.ts`). A form with unsaved changes calls `useUnsavedChanges` (`src/lib/unsavedChanges.ts`),
  and what is next to it on screen navigates with `useGuardedPush`.
- Several people use the same browser in the labs. Get the token with `currentToken` from `src/lib/session.ts`,
  never from `localStorage`: another tab may have changed it to someone else's. Log out with `endSession`,
  which loads the page again so that nothing of the previous person stays in memory.
- Google Analytics receives the address of every page and of every link to another site that is clicked. Don't
  put tokens, usernames or anything personal in them (`src/components/GoogleAnalytics.tsx`).
- A page or list that couldn't load its data shows `LoadError`, never an empty form or list.
- The live result's connection can close at any moment. `watchStatus` connects again until the result
  arrives; don't treat a closed connection as an answer.
- The code for a submission's status is in `src/utils/submissionStatus.ts`. Use it, so every page says the
  same.

## Merging

Merging into `main` of `reinvent-fiuba/RPL-3.0-web` deploys to production at once. Never merge without a
maintainer's explicit OK. If a change needs a new API, the API goes first.
