# GitHub and Code Execution Security Certification

- **Verified via**: `backend/tests/fieldTraining.codeAssessment.unit.test.js` and `backend/tests/fieldTraining.codeAssessment.integration.test.js` (PASS), plus live student browser verification.
- **Operational controls**:
  - Repository URL validation, branch/commit SHA freezing (`aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` verified in browser), and private test confidentiality (`publicAssessmentConfig` strips hidden tests/secrets).
  - Student passwords and broad PATs are never requested.
- **Automated Code Execution Status**: **EXTERNAL_DEPENDENCY_BLOCKED (Securely Disabled)**.
  - No hardened isolated execution worker (gVisor / Firecracker / nsjail without Docker socket) is available in this workstation environment.
  - Student code is never executed inside the production Node.js process or unrestricted host.
  - The UI explicitly displays the unavailability notice (`codeTestingIncomplete`) rather than claiming automated grading is operational.
