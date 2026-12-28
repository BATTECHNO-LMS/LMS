import { AdminFieldTrainingTasksPage } from '../admin/fieldTraining/AdminFieldTrainingTasksPage.jsx';
import { I18nNamespaceGate } from '../../i18n/index.js';

export function InstructorFieldTrainingTasksPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining', 'fieldTrainingEvaluation']}>
      <AdminFieldTrainingTasksPage apiScope="instructor" />
    </I18nNamespaceGate>
  );
}
