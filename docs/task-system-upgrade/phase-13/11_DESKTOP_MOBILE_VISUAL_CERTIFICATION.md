# Desktop and Mobile Visual Certification

- **Design Language**: Midnight navy, warm ivory, champagne gold, and approved EPROJECTO V1 typography preserved across all Field Training pages.
- **Visual Remediations Applied**:
  - Replaced raw student/opportunity/team/milestone UUID text inputs with human-readable selector dropdowns in Team Projects, Learning Path Builder, and Task Analytics.
  - Replaced raw JSON public portfolio preview with a structured preview card.
  - Upgraded integrity and portfolio multi-line inputs to `FormTextarea`.
  - Removed stale `TEAM_ASSIGNMENT` incomplete/phase language and cleaned up local QA task titles containing `QA phase`.
- **Viewport Verification**:
  - Desktop `1440x900` (AR RTL & EN LTR): `scrollWidth <= innerWidth` (no horizontal overflow).
  - Mobile `390x844` (EN LTR Admin Task Analytics): `innerWidth: 390`, `scrollWidth: 390`, `overflow: false`.
- **Limitations**:
  - IDE browser screenshot capture (`p13-student-team-workspace-ar.png`) exhibited narrow cropping in the Electron webview; DOM/layout metrics were verified directly via CDP `Runtime.evaluate`.
  - Physical iOS/Android device testing and WebKit engine testing remain pending external device availability.
