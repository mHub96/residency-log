# Residency Log — installable PWA

Live app: https://mhub96.github.io/residency-log/ (GitHub Pages, served from `main`). Any HTTPS static host also works.
Keep all files together. Then open the site on the phone and choose
"Add to Home screen" / "Install app".

Files
- index.html             app shell
- css/                   skins.css (3 designs), base.css (components), motion.css (animations)
- js/                    app.js (screens), pdf.js (report), i18n.js (EN/AR), icons.js, db.js
- v1/                    frozen Design 1
- sw.js                  offline support (caches the app and the PDF libraries)
- manifest.webmanifest   install metadata and icons
- fonts/                 Unicode font, used only when a PDF contains Arabic or other non-Latin text
- icon-*.png             app icons

Data
- Everything is stored on the device (IndexedDB). Nothing is uploaded.
- Photos and files are NOT copied into the app. The app keeps a ~15 KB preview
  of each photo and a link to the original. On browsers with the File System
  Access API (desktop Chrome/Edge; phone support varies by browser version) the link survives
  restarts; elsewhere you re-link the original once per session to view it full size.
- Use Settings > Export backup regularly.

© Ph. Hanan Abdulameer. All rights reserved.

## Design history
- **Playful cats** (4 Dec 2026): optional cats in More → Fun — drawn poses with jointed legs, real recorded CC0 cat sounds (sounds/CREDITS.md), cats join over time, tap to shoo, stroke to purr, any element (even whole cards) can be knocked off; tap the guilty cat for magical smoke that restores it.
- **Design 2** (4 Dec 2026, current): three switchable skins (Clinical Ledger, Midnight Glass, Swiss Clinical), English/Arabic, targets & progress rings, reflections, supervisor signatures, calendar heat-map, animated interactions.
- **Design 1** (3 Dec 2026): branch `design-1`, and a frozen live copy at https://mhub96.github.io/residency-log/v1/

## Releasing an update
Bump the version in **two places** — `VERSION` in `sw.js` and `APP_VERSION` in `js/app.js` — then push.
Open copies of the app detect the new version (on launch, when brought back to the foreground, and every 20 minutes),
show a "A new version of the app is ready — Refresh" banner, and More → About has **Check for updates / Update now**.

## Accounts, sharing and sync
Signing in is required — nothing (including `/v1/`) opens otherwise. Accounts use a custom username (no email needed); a recovery email can be linked later from More, if wanted. The first account is the owner (needs the setup code);
every later sign-up waits for the owner's approval. A phone that has signed in to an account is remembered: on it,
"Forgot password" sets a new password straight away and the owner is notified. The owner can also issue a temporary password.

**Shared activities.** Tag teammates at the top of any activity (only real, approved members can be added). Tagged members
get it in their log and a push notification, and anyone of them can edit it — edits reach everyone. Deleting removes it only
from your own log (and your tag); being tagged again brings it back. Each activity shows its creator at the bottom.
Tags and creators are never printed in the PDF report.

**Attachments** stay on the phone they were added from (on phones, where browsers can't keep a link to a gallery file, the original itself is kept in the app's private storage so it always opens at full resolution); teammates' phones fetch them automatically through a one-hour KV
relay (the next time the holding phone is online with the app open) and keep their own copy.

**Push notifications** (Web Push, VAPID): tags, sign-ups, approvals, password resets, attachment requests.

Backend: Cloudflare Worker `worker/index.js` + D1 (`worker/schema.sql`) + KV. API: `https://residency-log-api.mrjps5-001.workers.dev`.
