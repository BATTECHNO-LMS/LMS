# 02 — Feature parity matrix

Status values: **Parity**, **Adapted**, **Institution policy**, **Gap**.

| Feature | Field Training | Institution Training Courses | Status |
|---|---|---|---|
| Recorded Lectures tab | Opportunity manage tab | Course detail → المحاضرات المسجلة | Parity |
| YouTube playlist import | Preview + paginated fetch | Same FT client, institution APIs | Parity |
| Single YouTube import | Preview then import | Preview then import | Parity |
| Manual lecture create | Existing FT editor | Existing institution manual form preserved | Parity |
| Playlist > 1 page | Yes | Yes, same client | Parity |
| Unavailable videos | Shown, not imported | Shown, not imported | Parity |
| Duplicate prevention | Opportunity + provider video | Course + provider video, unique index | Parity |
| Selective import / select all | Yes | Yes | Parity |
| Lecture list, thumbs, duration | Yes | Yes | Parity |
| Reorder | Drag + persist | Up/Down persist via reorder API | Adapted |
| Publish / hide / draft | Yes | Yes | Parity |
| Link to session | Yes | Yes | Parity |
| Delete / archive | Hide; no hard delete of history | Delete archives/hides when watch progress exists | Adapted |
| Trainee player | Embedded YouTube | Same FT player | Parity |
| Resume position | Yes | Yes | Parity |
| Watch-time tracking | 90% unique coverage | Same engine, institution tables | Parity |
| Seek-to-end completion | Rejected | Rejected | Parity |
| Attendance from completion | FT attendance rules | Mark present-like only if linked session and not already present/late/excused; skip COMPLETED enrollments | Institution policy |
| Training hours | FT hours rules | Session attendance hours only; video duration is not earned hours | Institution policy |
| Admin/trainer roster | FT progress panel | Same panel UI, institution roster API | Parity |
| Zero-progress trainees | Included | Included | Parity |
| Course progress / reports | FT reports | Trainee progress, individual PDF/Excel | Adapted |
| 20/20/40/20 scoring | FT only | Not applied | Institution policy |
| Arabic RTL / English LTR | FT i18n | Recorded-lecture screens reuse FT i18n | Adapted |
| Surrounding course chrome | FT pages | Institution course tabs remain mostly Arabic source strings | Gap |
| YouTube key on backend | Yes | Yes | Parity |

## Remaining visual/i18n gap

Institution course shells (`AdminTrainingCourseDetailPage`, `TraineeCourseDetailPage`) still use Arabic labels for course tabs and several overview fields. The recorded-lecture manager, trainee lecture cards, and player switch with the global language control. Full course-shell localization was outside the recorded-lecture module and was not rewritten.
