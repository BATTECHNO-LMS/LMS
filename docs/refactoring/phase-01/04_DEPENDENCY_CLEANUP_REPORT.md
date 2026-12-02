# 04 — Dependency cleanup report

## Removed

| Package | Where | Evidence | Lockfile |
|---------|-------|----------|----------|
| `resend` ^6.17.1 | `backend/package.json` | No `require('resend')` / import in `backend/src` or scripts; `email.service.js` uses `fetch('https://api.resend.com/emails')` | `npm uninstall resend --save` updated `package-lock.json` |

## Explicitly retained

| Package | Reason |
|---------|--------|
| sass-embedded | Active Vite SCSS compiler |
| tailwindcss | Home `landing-tailwind.css` |
| xlsx, recharts, framer-motion, lucide-react, react-icons | Active runtime |
| pdf-parse, mammoth, exceljs, puppeteer | Active backend |
| sharp (FE dev) | Asset tooling |

## Not run

`npm audit fix --force` — forbidden.

## Note

`npm uninstall` reported lockfile churn (added/removed transitive packages). No intentional upgrades were requested; lockfile consistency is from the package manager’s uninstall resolution.
