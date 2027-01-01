# RPL-3.0-web

The web app of RPL, where university students solve programming exercises and get them graded
automatically. Students write code in the browser and see the results. Teachers create activities and
follow how each student is doing. Built with Next.js 15, React 19 and MUI 7.

It needs both APIs of [RPL-3.0](https://github.com/reinvent-fiuba/RPL-3.0).

## Run

You need Node.js 22, and the APIs running on ports 8000 and 8001.

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Open <http://localhost:8088>. The team's workspace repo starts the APIs in Docker, with test users.

To run it as in production:

```bash
npm run build
NODE_ENV=production PORT=8088 node server.js
```

## Settings

They go in `.env.local`, and are fixed when the app is built. Without that file, the build uses
`.env.production`, which has production's settings.

| Setting | What it is |
| --- | --- |
| `NEXT_PUBLIC_USERS_API_BASE_URL` | Users API, such as `http://localhost:8000/api/v3` |
| `NEXT_PUBLIC_ACTIVITIES_API_BASE_URL` | Activities API, such as `http://localhost:8001/api/v3` |
| `NEXT_PUBLIC_CLOUDINARY_URL`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Where course and profile pictures are uploaded. In production the URL is in `.env.production` and the preset is the `CLOUDINARY_UPLOAD_PRESET` secret, which the Dockerfile takes as a build argument |
| `NEXT_PUBLIC_FEEDBACK_FORM_URL` | Pre-filled link to the feedback Google Form, with `{page}` and `{user}` as the answers to replace. Without it, the feedback links are hidden |
| `NEXT_PUBLIC_GA_ID` | Google Analytics. Without it, nothing is measured |

## Test

```bash
npx tsc --noEmit
npm test                                 # unit and component tests
npx playwright install chromium          # once
E2E_REAL_RUNNER=1 npm run test:e2e       # browser tests; need the APIs, the runner and test data
```

## More

[AGENTS.md](AGENTS.md) explains how the code is organized, the conventions, and how to write browser tests
that don't fail for the wrong reason.
