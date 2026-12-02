# 11 — Assets and dependencies audit

## Frontend runtime deps (`frontend/package.json`)

| Package | Role | Bundle |
|---------|------|--------|
| react 18 / react-dom | core | 142 KB vendor |
| react-router-dom 6 | router | 23 KB |
| @tanstack/react-query 5 | data | 45 KB |
| lucide-react | icons ~200 files | **63 KB initial** |
| i18next / react-i18next | i18n | 49 KB |
| axios | HTTP | in entry |
| framer-motion | landing/auth | 128 KB lazy |
| recharts | charts | 408 KB lazy |
| xlsx | analytics export | lazy (not in top chunks list) |
| react-icons | landing only | 9 KB lazy |
| qrcode | QR | route |
| react-hook-form + zod + resolvers | forms | entry/route |
| @dnd-kit/* | builders | route |

Dev: vite, sass-embedded, tailwind, autoprefixer, sharp.

## Backend runtime

Express, Prisma, bcrypt, jwt, helmet, cors, rate-limit, exceljs, puppeteer, jszip, multer, resend, firebase-admin, AWS S3 SDK, Gemini, otplib, mammoth, pdf-parse, qrcode, zod, morgan, dotenv.

## Assets

- Brand: `frontend/src/assets/images/eprojecto-logo.webp`, `public/eprojecto-logo.png`, backend `assets/eprojecto-logo.png`
- Fonts: Google CSS in `index.html` (Tajawal + IBM Plex Sans Arabic); backend PDF fonts under `backend/assets/fonts`
- Home illustration historically 248 KB — current hashed webp partners from Phase 2A
- Hash-duplicate scan: **not run** (would be Phase 7)

Do not delete stamps, letter templates, or `storage/uploads`.

## Fonts

Four weights × two families from Google — likely over-fetch vs used weights. NOT_MEASURED in network.

## Mobile

Flutter app `mobile/battechno_lms_app`; default API host in source is a Render URL (legacy). Production should pass `--dart-define=API_BASE_URL`.
