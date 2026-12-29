# AcadeSphere project review and handover

29 December 2026 · [Repository](https://github.com/89joshuaugwu/esutsphere) · [Existing address](https://esutsphere.vercel.app/) · [Brand kit](docs/brand.md)

## What changed

**AcadeSphere** is the community companion to [AcadeGrade](https://acadegrade.vercel.app/). The name keeps the familiar Acade prefix, reads cleanly in a small phone header and leaves room for other campuses. The original registration and department model still serve ESUT. Expanding to another university requires campus-specific roles, queries and access rules. The name has not been cleared for trademarks or domain availability.

I matched the site to **89joshuaugwu/esutsphere**, starting at `86be4b9` on `main`. The repository homepage and deployed page metadata matched. I kept the repository name and hosting address to preserve existing links. The separate `esutsphere2` and AcadeGrade projects were untouched.

| Area | Finding | Work in this release |
| --- | --- | --- |
| First visit | The old landing page relied on fallback counts and hard-coded testimonials. | The first two actions are joining and browsing. Four illustrated links lead to the library, feed, discovery and blog. The FAQ covers eligibility and verification. |
| Study value | New visitors depended on a populated database. | Four original revision guides include worked examples, answers, local bookmarks and text downloads. These are independent practice materials. |
| Identity | The old brand appeared separately in screens, metadata, email and app icons. | A speech bubble, graduation cap and gold dot build on the original AcadeGrade palette. The kit covers light, dark, print, phone, favicon and sharing surfaces. |
| Navigation | Some informational pages redirected to sign-in. Several phone layouts were tight. | Public pages work while signed out. Mobile navigation closes with Escape and restores focus. Theme choice persists. The library searches course codes with or without spaces. |
| Accounts and administration | Roles, verification, password recovery, badge counts and admin approvals had inconsistent behaviour. | Student and lecturer choices are visible, staff review keeps the lecturer role, bulk approvals count successes, and private screens wait for the session. The member and admin shells share the new identity. |
| Security | The old server allowed unsafe password changes and exposed diagnostic and notification routes. Admission files were sent through a public media upload flow. | Firebase now sends reset links. Privileged routes verify ID tokens. Sensitive uploads use a server-only review flow. Rendered articles are sanitised. The service worker caches only an offline page and icon. |
| Dependencies | The initial npm audit reported 47 affected dependencies including one critical and 35 high. | Updated Next.js, React, Firebase, Firebase Admin, Nodemailer and the lockfile. The new audit reported zero known vulnerabilities at test time. |

## Restore verification email

**The live sign-in check returned M02 on 29 December 2026.** The account password was accepted. Gmail then rejected authentication by the outgoing mail service. This result does not identify which sender setting is wrong. No verification code was delivered on that attempt. The challenge remains required. Until this is resolved, treat email-based sign-in checks, email verification, contact messages and outgoing application or notification emails as unavailable. Firebase password reset links are a separate path.

1. Sign in to the [Vercel project that owns the domain](https://vercel.com/joshuaugwu89-gmailcoms-projects/esutsphere). Open **Settings → Environment Variables**. Check that the **Production** value of `EMAIL_USER` is the intended sending mailbox. It can differ from the user signing in.
2. In that sender's Google account, check [2-Step Verification and app password availability](https://support.google.com/accounts/answer/185833). Changing a Google password revokes existing app passwords. If the account supports them, generate a dedicated [app password](https://myaccount.google.com/apppasswords) for AcadeSphere. If app passwords are unavailable under the organisation’s policy, keep that policy in place and arrange an approved sender.
3. Save the new value directly in Vercel as sensitive `EMAIL_PASS` for Production. Keep it out of Git, screenshots, messages and public environment variables. Never put a normal Google account password here.
4. Deploy the latest `main` commit to Production. [Changes to environment variables require a new deployment](https://vercel.com/docs/environment-variables/managing-environment-variables). Confirm the domain points to the updated deployment.
5. Open [sign-in](https://esutsphere.vercel.app/login) in a fresh browser session. Request one verification code. The countdown starts only after the mail provider accepts the message. Check the inbox and spam folder, enter the latest six digits on AcadeSphere and confirm the correct dashboard opens. Allow ten minutes for the request limit to reset after multiple attempts. After signing in as a super administrator, run **Settings → Email → Test Email** and confirm receipt. Revoke the superseded app password once the replacement works.
6. Rotate both test account passwords after the checks. Review signed-in sessions. Keep verification enabled.

| Signal | What to check |
| --- | --- |
| M01 | Missing sender configuration or an invalid sender address. Check both production variables. |
| M02 | Gmail rejected authentication. Verify the mailbox and its app password together. |
| 502 or 504 | Mail was rejected for another reason or the connection failed. Review server logs and sender limits. |
| 429 | Pause and let the rate limit reset. |
| Empty 500 on multiple account routes | Check the deployed package lock and server imports using `npm run check:server`, then inspect the deployment logs. |

The routing and database problem was reproduced and fixed separately. The public contributors route returned HTTP 200 after the Firebase Admin compatibility change. The scoped `jwks-rsa` dependency override addresses [an upstream module loading issue](https://github.com/auth0/node-jwks-rsa/issues/507). Retest the server imports, protected endpoints and production build before removing the override. The [mail sender](lib/server/mail.ts) centralises SMTP settings. The code display has delivery, retry, expiry and invalid-code states. Treat these owner instructions as an operational checklist. No credential values belong in this repository.

## Mobile and administration follow-up

| Screen | What changed | How to verify |
| --- | --- | --- |
| Member navigation | The bell stays in the header. **Me** opens the dashboard. The account menu uses a scrollable dialog with direct links to posting, saved materials, settings and any permitted admin area. | Turn the phone sideways and check that sign-out remains reachable. Close with Escape or the close control. |
| Feed and dashboard | A campus promotion opens only on request. The summary and counts stay on Overview. Profile and cover photo actions work without hover. | Dismiss a promotion and reopen the feed. Open **Me → Settings**, check profile photo controls, then open **Bookmarks**. The summary should be absent from these tabs. |
| Profiles and articles | Missing photos use initials. The article editor places the title and body near the top on phones. Article settings and extended formatting can be expanded. Word count recognises whitespace. | Write three words, open the formatting menu and restore a draft. Review audience and category before publishing. |
| Library | The PDF renderer starts only in the browser. The matching worker ships with the site. File extension detection handles URLs with query parameters. | Open a direct file link, move to page two of a PDF, zoom and reset. Check image previews separately. |
| Class administrators | Overview links to the actual queue and recent members. Roster cards support name, username and matric search, three sort orders and CSV export. | Filter the list by username. Check that only matching rows appear in the export using test records. The roster reads the assigned class for consistent sorting and export. Revisit pagination for exceptionally large classes. |
| Campus administrators | Phone shortcuts, a directory that can show selected records, additional member and application pages, clearer load failures, focused application links and confirmation before approving. | Use **Load more** before searching for older records. Filter by role and clear filters. In a staging project, test approving, rejecting and cancellation with eligible test applicants. |

Existing posts, account names and uploaded images may still contain ESUTSphere branding. Review those records with their owners. No live historical content was rewritten as part of this interface change.

## Interface coverage

This redesign covers all 32 page entries in the application. The existing Firebase project, record IDs, role model and route names remain in use. The old address, cache cleanup and storage keys preserve links and remembered preferences. New styles live in [sphere.css](app/sphere.css) and [workspace.css](app/workspace.css). Shared [dialogs and interface components](components/ui/Workspace.tsx) support the member and administration screens.

| Area | What to try |
| --- | --- |
| Member navigation | Open search with Ctrl or Command + K. Use the desktop sidebar, phone tabs and account menu to move between the dashboard, activity, saved items and settings. Check the same pages in light and dark modes. |
| Campus conversations | Switch between the feed, people you follow and your department. Choose an audience, filter departments, open comments and bookmark an update. Alerts include unread and category filters. Verify audience enforcement separately in Firestore. |
| Publishing | Save a draft and reload the editor. Restore or remove the copy on the same device. The draft is browser-local and scoped by account. Image files must be selected again. Clear local drafts before leaving a shared computer. |
| Library and profiles | Find course codes, open bookmarked material, zoom the document reader and check profile contributions. Short posts still appear on the blog. The lead story now needs a suitable title, excerpt and cover. |
| Class administration | Check the class overview, roster, proof review and approval queue. On small screens, table rows change into labelled records. |
| Super administration | Check the directory, role changes, moderation, reports, announcements and maintenance controls. Destructive decisions use confirmation dialogs. Contribution points are displayed as read-only rules from [gamification.ts](lib/gamification.ts). |
| Account controls | Check the student and lecturer paths, pending screen, social profiles, notification preferences and account recovery. Account deletion goes through support. It does not automatically delete Firebase or stored files. |

Review older sample posts, cover images and uploaded materials in the live collections. The redesign preserves the original content, including test records, so the owner can decide what to keep.

## Before opening registration

**Verify the data controls first.** This repository excludes the deployed Firestore rules, Firebase credentials and live environment configuration. The sandbox could verify the public experience and denial cases. It could not establish whether the deployed database or storage bucket enforces private access.

1. Locate the existing project in the Vercel account that owns `esutsphere.vercel.app`. GitHub reported successful automatic Vercel deployments for `a84afa2` and `08505e4` at the existing address. The connected Vercel project list I could inspect did not include the owner’s project. If automatic deployment stalls, check **Settings → Git**, reconnect `89joshuaugwu/esutsphere`, grant the Vercel GitHub App access to that repository, select `main` as the production branch and deploy the latest commit. Compare the deployment commit ID with GitHub, then verify the domain shows “Your campus, connected.” See [Vercel’s GitHub guide](https://vercel.com/docs/git/vercel-for-github). Keep the old domain until a replacement is verified.
2. Check the environment values below, then rebuild. Use separate staging credentials for testing. Keep service keys out of public variables, browser code, screenshots and Git.
3. In Firebase, verify email/password and Google sign-in, authorised domains and password reset templates. Confirm that the service account and client point to the same project. Test using the Firebase emulator or dedicated staging accounts.
4. **Protect student records.** Deny all browser reads and writes to `otp_codes` and `_requestLimits`. Enable Firestore TTL on `deleteAt` for each. Prevent clients from assigning themselves approval, roles, class scope, points or admin settings. An applicant may initialise a pending record only for their own UID. Protect email addresses, devices, tokens, matric numbers and staff IDs. A user should never be able to read another user’s private document merely to find a name. Several legacy client queries for moderation, points and mention recipients still need checks against the actual rules. Separate public fields or move those operations to verified server routes where needed.
5. **Protect admission letters and staff proof.** Use a private bucket with no public ACLs. Deny all direct client access under `verification/`, including overlapping wildcard grants. Give the server identity the necessary object permissions only. The server stores one object at `verification/{uid}` and saves a `private:` reference in the profile. Confirm only an approved, assigned class administrator or super administrator can review a student file. Staff files require a super administrator. Test access denial from another class. Inventory older Cloudinary files, migrate to private storage, verify every reference and revoke old public delivery links. This release did not delete or migrate production data. Define a retention period and deletion process.
6. **Validate content privacy.** Firestore reads and writes need server-enforced visibility for drafts, moderated content, restricted materials, notifications, subscriptions and feed posts. Client-side filtering only controls display. Ordinary Cloudinary URLs may be shared outside the app. Use authenticated delivery for genuinely private classroom material. Replace the old unsigned preset with signed upload credentials, test the signed path, then disable the preset in Cloudinary. The route keeps the earlier unsigned fallback for installations without keys. Files are capped at 4 MiB and checked by type and file signature. Add malware scanning and document inspection before expanding upload access.
7. Test receipt of reset links, verification codes, support messages and notifications. Check class and admin access using synthetic data. Test pending, suspended and rejected states. Validate anti-spam controls, recipient eligibility and large notification groups. The current notification route caps a batch at 100. Use server-side event processing for larger audiences. The existing email challenge at login is a client flow. Use provider-enforced MFA before treating it as a security guarantee.
8. Review campus eligibility, privacy text, contact details and any older footer links stored in `settings/global`. Confirm registration, maintenance and moderation settings in the deployed environment. Finish with mobile Safari, Android Chrome, keyboard and screen reader checks.

## Environment reference

| Where | Names | Purpose |
| --- | --- | --- |
| Public, build time | `NEXT_PUBLIC_APP_URL` | Canonical HTTPS origin for social links, sitemap, email and push. Defaults to the existing Vercel address. |
| Public, build time | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase web configuration. Without it, public guides still work and online features show their availability. |
| Public, build time | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_VAPID_KEY`, optional `NEXT_PUBLIC_FIREBASE_DATABASE_URL` | Storage name, web messaging and optional database URL. |
| Server only | `FIREBASE_SERVICE_ACCOUNT_KEY` | Firebase Admin service-account JSON. Use a protected secret and preserve escaped newlines. |
| Server only | `VERIFICATION_BUCKET` | Private bucket name, without the gs prefix. Defaults to the configured Firebase bucket. Verify access rules before use. |
| Server only | `EMAIL_USER`, `EMAIL_PASS` | Gmail sender and app password. The contact form uses configured administrator recipients or the sender address. |
| Server only | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Signed uploads for ordinary images and library materials. Legacy settings are `CLOUDINARY_UPLOAD_PRESET` and `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`. |

## Continue with AcadeGrade

The [account button](components/auth/AccountShell.tsx) appears on sign-in and registration with the [original mark](public/brand/acadegrade.svg). It is disabled and labelled **Soon**. It sends no sign-in request and shares no grades.

When AcadeGrade is ready, register a dedicated client with its identity provider. Use an authorisation code flow with PKCE, state, nonce and exact callback URLs. Validate the identity on the server. Link by issuer and subject, require reauthentication for an existing account, and preserve local approval and campus rules. Request minimal profile scopes. Test cancellation, expired callbacks, duplicate accounts, account unlinking and sign-out before enabling the button.

## Tools and design research

The following choices are specific to this project. The review did not install every tool or send the repository to an external indexing service.

| Task | Resource and decision |
| --- | --- |
| Planning and review | [Superpowers](https://github.com/obra/superpowers) is useful for breaking changes into testable steps. Keep the browser suite as the repeatable release check. |
| Code relationships | [Graphify MCP](https://github.com/Graphify-Labs/graphify-mcp) can help trace dependencies ahead of a multi-campus migration. I traced routes and consumers locally for this release. |
| Direction and templates | [Taste](https://buildwithtaste.com/product/mcp) had no saved direction to apply. The existing AcadeGrade mark guided the colours. [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) is useful for comparing palettes, typography and interaction patterns. |
| Header and navigation | [W3C disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/) guided the native links, expanded state and Escape interaction. |
| Components and sections | [shadcn MCP](https://ui.shadcn.com/docs/mcp) and [Radix](https://www.radix-ui.com/primitives/docs/overview/accessibility) are useful for future admin components. The public sections use local components and [native modal dialogs](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal). |
| Colour, text and icons | [Tailwind theme variables](https://tailwindcss.com/docs/theme), [Fontsource](https://fontsource.org/fonts/plus-jakarta-sans/about) and [Lucide](https://lucide.dev/guide/lucide/advanced/accessibility) support shared tokens, locally served fonts and consistent controls. |
| Motion and testing | [Motion](https://motion.dev/docs/react-accessibility) remains available for existing overlays. CSS handles the hero and hover transitions. [Playwright and axe](https://playwright.dev/docs/accessibility-testing) check public states in Chromium. |
| Security and deployment | [Next.js update](https://nextjs.org/blog/december-2026-security-release), [headers](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers), [DOMPurify](https://github.com/cure53/DOMPurify), [Firebase token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [Firestore rules](https://firebase.google.com/docs/firestore/security/rules-conditions), [private storage](https://firebase.google.com/docs/storage/admin/start), [password recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Cloudinary uploads](https://cloudinary.com/documentation/node_image_and_video_upload) and [function limits](https://vercel.com/docs/functions/limitations) informed the server changes. |

## Sandbox results

The [local instructions](README.md) reproduce the public checks. The [automated suite](tests/smoke.mjs) runs against a production build on loopback with no live service credentials.

- A clean npm install, TypeScript check and Next.js production build passed on Node.js 24. ESLint reported zero errors and 41 image optimisation warnings for HTML image elements. Review externally hosted and user-uploaded media before introducing an image proxy or new remote host permissions.
- Eleven pages across 320, 360, 390, 768, 1024, 1280 and 1440 px in light and dark modes passed 154 horizontal overflow checks. The 22 automated accessibility scans covered desktop light and phone dark states. Manual checks are still needed for full accessibility coverage.
- The suite checks the menu and Escape key, theme persistence, FAQ, saved guides, answer reveal, downloads, course search, filter clearing, discovery tabs, account roles, password reset interface, disabled AcadeGrade button, seven protected route redirects, API rejections, removed routes and offline cache.
- A separate disposable sandbox copy used synthetic profiles, sample records and local substitutes for Firebase calls. External requests were blocked. No mock login route or test access was added to the application. This run covered 28 member, onboarding and administration views at 320, 390, 768, 844 (landscape), 1024 and 1280 px in both themes. All 336 layout checks and 56 automated accessibility scans passed after the fixes. The scans use a subset of axe rules and do not establish full WCAG conformance.
- Interaction checks covered the feed and audience validation, article word counts and draft recovery, upload forms, PDF paging and zoom, settings, search, admin review dialogs, onboarding, phone navigation, directory filters and class lists. A separate local test simulated a failed delivery followed by a successful verification on a 320 px viewport. To repeat the checks against a real service, use the table above with separate staging accounts and synthetic files. Do not test destructive decisions on real users.
- The live check reached the member interface and class administration using an existing class administrator account. A separate account reached the email challenge. Its final role could not be confirmed. Super administrator checks used synthetic records. No real application was approved or rejected and no account was created or suspended. Live email delivery, private uploads, database rules, push delivery and consequential admin actions still need the checks above.

If a release needs to be rolled back, first consider disabling registration and the affected integration. A full rollback to the old code would restore the earlier sensitive routes. Keep the security fixes when reverting visual changes.
