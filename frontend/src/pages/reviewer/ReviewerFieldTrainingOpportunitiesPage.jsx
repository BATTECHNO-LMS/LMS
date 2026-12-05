import { FieldTrainingOpportunitiesReportPage } from '../shared/fieldTrainingReports/FieldTrainingOpportunitiesReportPage.jsx';
import { FieldTrainingOpportunityDetailReportPage } from '../shared/fieldTrainingReports/FieldTrainingOpportunityDetailReportPage.jsx';

const BASE_PATH = '/reviewer/field-training/reports';

export function ReviewerFieldTrainingOpportunitiesPage() {
  return <FieldTrainingOpportunitiesReportPage basePath={BASE_PATH} mode="reviewer" />;
}

export function ReviewerFieldTrainingOpportunityDetailPage() {
  return <FieldTrainingOpportunityDetailReportPage basePath={BASE_PATH} mode="reviewer" />;
}
