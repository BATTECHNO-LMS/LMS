import { Outlet } from 'react-router-dom';
import { I18nNamespaceGate } from '../../../i18n/index.js';

const FT_REPORT_NAMESPACES = ['fieldTraining', 'fieldTrainingEvaluation', 'fieldTrainingReports'];

export function FieldTrainingReportsNsOutlet() {
  return (
    <I18nNamespaceGate ns={FT_REPORT_NAMESPACES}>
      <Outlet />
    </I18nNamespaceGate>
  );
}
