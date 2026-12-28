import { AdminFieldTrainingManagePage } from '../admin/fieldTraining/AdminFieldTrainingManagePage.jsx';
import { I18nNamespaceGate } from '../../i18n/index.js';

export function InstructorFieldTrainingManagePage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining', 'fieldTrainingEvaluation']}>
      <AdminFieldTrainingManagePage apiScope="instructor" />
    </I18nNamespaceGate>
  );
}
