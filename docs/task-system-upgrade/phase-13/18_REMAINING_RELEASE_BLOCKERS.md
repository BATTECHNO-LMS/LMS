# Remaining Release Blockers and External Dependencies

1. **Automated Code Execution Isolation (`EXTERNAL_DEPENDENCY_BLOCKED`)**: No hardened isolated execution worker (gVisor / Firecracker / nsjail without Docker socket) is available. Code execution remains securely disabled.
2. **Live AI Grading Provider (`EXTERNAL_DEPENDENCY_BLOCKED`)**: Paid external AI provider is not activated without owner authorization; local verification used the simulated provider.
3. **Production Database Migration (`OWNER_AUTHORIZATION_REQUIRED`)**: Migrations `20261221180000` through `20261221310000` have not been applied to production Neon.
4. **Physical Device & WebKit Testing (`ENVIRONMENT_LIMITATION`)**: Chromium desktop (`1440px`) and mobile (`390px`) were verified; WebKit and physical iOS/Android devices were not available in this workstation environment.
5. **IDE Webview Screenshot Cropping (`ENVIRONMENT_LIMITATION`)**: Full-page screenshots in the Electron webview cropped to a narrow header strip; DOM/layout and overflow were verified via CDP `Runtime.evaluate`.
