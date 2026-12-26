import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader.jsx';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner.jsx';
import { CourseEditForm } from '../../../features/training/components/CourseEditForm.jsx';
import { getProgram } from '../../../features/training/training.service.js';
import { getApiErrorMessage } from '../../../services/apiHelpers.js';
import '../../../features/training/courseManagement/courseManagement.css';

export function AdminTrainingCourseEditPage() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [course, setCourse] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await getProgram(programId);
        if (!cancelled) setCourse(data);
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, 'تعذر تحميل الدورة.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [programId]);

  if (loading) {
    return (
      <div className="page page--dashboard page--admin ccm" dir="rtl">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="page page--dashboard page--admin crud-page course-content-fade ccm" dir="rtl">
      <AdminPageHeader title="تعديل معلومات الدورة" description="حدّث البيانات التشغيلية مع الحفاظ على السجلات التاريخية." />
      <p style={{ marginBottom: '1rem' }}>
        <Link className="link" to={`/admin/training-courses/${programId}`}>
          ← العودة لإدارة الدورة
        </Link>
      </p>
      {error ? (
        <p className="form-field__error" role="alert">
          {error}
        </p>
      ) : null}
      {course ? (
        <CourseEditForm
          course={course}
          programId={programId}
          allowStatus
          onCancel={() => navigate(`/admin/training-courses/${programId}`)}
          onSaved={(updated) => {
            setCourse(updated);
            navigate(`/admin/training-courses/${programId}`, { replace: true });
          }}
        />
      ) : null}
    </div>
  );
}
