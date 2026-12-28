import { I18nNamespaceGate } from '../../i18n/index.js';
import { AdminFieldTrainingSkillsPage } from '../admin/fieldTraining/AdminFieldTrainingSkillsPage.jsx';

export function AcademicFieldTrainingSkillsPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminFieldTrainingSkillsPage apiScope="academic" canManageCatalog={false} />
    </I18nNamespaceGate>
  );
}
