# 08 — Browser and API E2E results

**Environment:** local Vite `http://localhost:5173`, local API `http://127.0.0.1:4000`  
**Database:** disposable PostgreSQL `eprojecto_irl_local`  
**YouTube:** live provider calls from the local backend  
**Date:** 2026-12-26

## API workflow

All required checks passed (`failed: 0`):

1. Create institutional training course
2. Open recorded lectures APIs
3. Import single YouTube video
4. Import playlist videos
5. Selective playlist import
6. Reimport existing video
7. Duplicate prevention
8. Playlist order and real durations
9. Link lecture to session
10. Trainee login
11. Start watch session
12. Heartbeat progress save
13. Resume position
14. Completion after verified coverage
15. Attendance `present` on linked session
16. Hours = 2 from session policy
17. Admin roster includes the trainee
18. Individual report generated
19. Unauthorized trainee/university denial
20. Trainer preview allowed

Latest local run IDs:

- program `b50acbd7-cfdc-4d58-b288-f50f0a66c003`
- lecture `dceef4da-869c-43db-9d21-7f06fca94152`
- enrollment `497d4824-90b4-4d36-9526-06e9103441b4`

Screenshot course from the earlier local run remains `ae766303-113f-4821-8d74-5ab2fe7e2082`.

## Browser workflow

Verified in Chrome via Puppeteer against the local UI:

- Institution admin login with MFA
- Course Recorded Lectures tab
- Single-video preview card with real title, duration, thumbnail, description
- Playlist preview of 19 videos, selected count, selected duration
- Lecture list with thumbnails, channel, duration, publish state, management actions
- Student progress roster with KPIs, filters, 100% completed trainee, present attendance
- Embedded player
- Trainee lecture list, progress, resume CTA, mobile layout
- English LTR recorded-lecture labels after locale switch

## Mocked vs live

- Unit tests: mocked YouTube client
- Local E2E and browser preview: live YouTube Data API through the backend

## Not claimed

- Production browser verification
- Production Neon migration
- Pixel-perfect English localization of every institution course tab outside the recorded-lecture module
