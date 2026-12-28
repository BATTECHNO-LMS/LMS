import { I18nNamespaceGate } from '../../i18n/index.js';
import { AdminFieldTrainingSkillsPage } from '../admin/fieldTraining/AdminFieldTrainingSkillsPage.jsx';

export function InstructorFieldTrainingSkillsPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminFieldTrainingSkillsPage apiScope="instructor" canManageCatalog={false} />
    </I18nNamespaceGate>
  );
}
