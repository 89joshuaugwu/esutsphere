# AcadeSphere

[![AcadeSphere · Your campus, connected](public/brand/share.jpg)](document.md)

AcadeSphere is an independent community for ESUT students and lecturers. Students can find materials by course code, practise with revision guides, follow classmates and publish campus stories. AcadeGrade remains a separate service for academic records.

[Project findings and deployment guide](document.md) · [Brand guide](docs/brand.md) · [Logo files](public/brand) · [Browser checks](tests/smoke.mjs)

## Run locally

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). You can review the design, search and save example revision guides without Firebase credentials. Member features and shared content require the services in [document.md](document.md). Keep local values in `.env.local`, which Git ignores.

## Verify the production build

```sh
npm run lint
npx tsc --noEmit
npm audit
npm run check:server
npm run build
npx playwright install chromium
npm run smoke
```

Run the smoke suite with the public Firebase settings unset and no local secrets. It starts and stops its own production server on loopback. To use a preinstalled Chromium binary, set `BROWSER_PATH`. Use `SMOKE_PORT` to change the default test port 3178.

## Project map

| Area | Location |
| --- | --- |
| Public pages and themes | [Homepage](app/page.tsx), [landing components](components/landing), [design tokens and layouts](app/sphere.css) |
| Library and study guides | [Library](app/(app)/library), [guide content and interactions](components/library/StudyShelf.tsx) |
| Account access | [Sign-in and onboarding](app/(auth)), [AcadeGrade button and reset dialog](components/auth/AccountShell.tsx) |
| Member and administrator areas | [Campus](app/(app)), [administration](app/(admin)) |
| API access and file handling | [Routes](app/api), [server utilities](lib/server) |
| Brand assets | [Vectors, icons and social card](public/brand), [typefaces and licences](app/fonts), [illustrations](public/images) |

The repository name and original hosting address stay in place for deployment continuity. The ESUT_SPHERE files are historical planning documents. Follow the current code and [handover](document.md) for setup.
