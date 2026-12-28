# 16 — Performance Benchmarks

Local isolated measurements only. No production performance claim.

Observed local API timings on disposable data after restart:

- course list ~222 ms
- management overview ~331 ms
- roster ~23 ms
- sessions ~18 ms
- activity ~22 ms
- search ~27 ms

Frontend production build succeeded. Admin course detail chunk ~123 kB / 17 kB gzip.

Tab data is loaded when the tab opens, except overview/header bootstrap. Roster is paginated server-side.

No before/after production benchmark was collected.
