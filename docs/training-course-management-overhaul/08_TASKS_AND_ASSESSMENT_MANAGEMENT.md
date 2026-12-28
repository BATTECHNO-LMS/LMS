# 08 — Tasks and Assessment Management

Tasks reuse `CourseTasksManager` and the existing task system. The create form is hidden until **إنشاء مهمة**. Submission review and grading remain on the existing engine.

PRE/POST reuse `TrainingAssessmentEditor`. The editor now loads the `fieldTraining` i18n namespace and assessment-builder styles so question-type labels render in Arabic instead of raw keys. PRE vs POST comparison remains available.

Final evaluation reuses `EvaluationAnalyticsPanel`. No automatic certificate issuance was added.
