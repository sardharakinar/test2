# Responsive check

Opens the main storefront and admin pages at 360, 390, 768, 1024 and 1366 px wide, reports any page that scrolls sideways (with the elements causing it), and saves screenshots to `shots/`.

Requirements: API (:4000), storefront (:3000) and admin (:4300) running with demo data.

```bash
cd tools/responsive-check
npm install
npx playwright install chromium
npm run check
```

Expected output: `checked 110 page/width combos, problems: 0`.

Note: it signs in twice per width (10 sign-ins per run). Failed sign-ins are rate-limited, successful ones are not.
