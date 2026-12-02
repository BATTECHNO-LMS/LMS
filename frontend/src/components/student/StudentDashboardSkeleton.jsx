import React from 'react';

/**
 * P8A-CLS-001 — reserve approximate dashboard geometry while summary loads
 * so replacing skeleton with content does not shift the first viewport.
 */
export function StudentDashboardSkeleton() {
  return (
    <div className="student-dash-skeleton" aria-hidden>
      <div className="student-dash-skeleton__header" />
      <div className="student-dash-skeleton__metrics">
        {/* Match StudentDashboardPage KPI count (10) to avoid first-paint grid reflow. */}
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="student-dash-skeleton__block student-dash-skeleton__block--metric" />
        ))}
      </div>
      <div className="student-dash-skeleton__section student-dash-skeleton__section--primary" />
      <div className="student-dash-skeleton__section student-dash-skeleton__section--secondary" />
    </div>
  );
}
