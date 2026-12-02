import { useTranslation } from 'react-i18next';
import { useAuth } from '../../features/auth/index.js';
import { ROLES } from '../../constants/roles.js';
import { UnauthorizedPage } from '../../components/permissions/UnauthorizedPage.jsx';
import { AnalyticsCommandCenterPage } from './analytics/AnalyticsCommandCenterPage.jsx';
import '../../features/analytics/styles/ensureAnalyticsStyles.js';
import { I18nNamespaceGate } from '../../i18n/index.js';

function SuperAdminAnalyticsRouteInner() {
  const { user } = useAuth();
  const { t } = useTranslation('analytics');
  const allowed = user?.role === ROLES.SUPER_ADMIN || user?.role === ROLES.ADMIN || user?.isGlobal;

  if (!allowed) {
    return <UnauthorizedPage title={t('unauthorized.title')} description={t('unauthorized.description')} />;
  }

  return <AnalyticsCommandCenterPage />;
}

/** Command Center for super_admin and organization admin. */
export function SuperAdminAnalyticsRoute() {
  return (
    <I18nNamespaceGate ns={['analytics']}>
      <SuperAdminAnalyticsRouteInner />
    </I18nNamespaceGate>
  );
}
