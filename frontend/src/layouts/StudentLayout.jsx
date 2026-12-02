import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseDashboardLayout } from './BaseDashboardLayout.jsx';
import { StudentAttendanceWindowPopup } from '../components/fieldTraining/StudentAttendanceWindowPopup.jsx';
import { useAuth } from '../features/auth/index.js';
import { ensureI18nNamespaces } from '../i18n/index.js';
import '../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

export function StudentLayout() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const isStudent = String(user?.role || '').toLowerCase() === 'student';

  useEffect(() => {
    ensureI18nNamespaces(['fieldTraining'], i18n.language);
  }, [i18n.language]);

  return (
    <>
      <BaseDashboardLayout />
      {isStudent ? <StudentAttendanceWindowPopup /> : null}
    </>
  );
}
