# Residency Log — installable PWA

Live app: https://mhub96.github.io/residency-log/ (GitHub Pages, served from `main`). Any HTTPS static host also works.
Keep all files together. Then open the site on the phone and choose
"Add to Home screen" / "Install app".

Files
- index.html             the app (UI, on-device database, viewer, PDF engine)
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

© Dr. Mohammed Riyadh Jaafar. All rights reserved.

## Design history
- **Design 1** (3 Dec 2026): tag `design-1`, branch `design-1`, and a frozen live copy at https://mhub96.github.io/residency-log/v1/
