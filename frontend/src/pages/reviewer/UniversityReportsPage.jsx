import { useMemo, useState } from 'react';
import { Award, BarChart3, FileSpreadsheet, Users } from 'lucide-react';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader.jsx';
import { AdminFilterBar } from '../../components/admin/AdminFilterBar.jsx';
import { AdminStatsGrid } from '../../components/admin/AdminStatsGrid.jsx';
import { SectionCard } from '../../components/admin/SectionCard.jsx';
import { SearchInput } from '../../components/admin/SearchInput.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { DataTable } from '../../components/tables/DataTable.jsx';
import { useLocale } from '../../features/locale/index.js';
import { tr } from '../../utils/i18n.js';
import { useTenant } from '../../features/tenant/index.js';
import { useReport } from '../../features/reports/index.js';
import { getApiErrorMessage } from '../../services/apiHelpers.js';

function sumOf(rows, key) {
  return rows.reduce((s, r) => s + Number(r[key] || 0), 0);
}

export function UniversityReportsPage() {
  const { locale } = useLocale();
  const isArabic = locale === 'ar';
  const { scopeId, isAllTenantsSelected } = useTenant();
  const [search, setSearch] = useState('');
  const params = useMemo(
    () => ({
      university_id: !isAllTenantsSelected && scopeId ? scopeId : undefined,
    }),
    [scopeId, isAllTenantsSelected]
  );
  const { data, isLoading, isError, error } = useReport('universities', params, { staleTime: 30_000 });
  const rows = data?.rows ?? [];
  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => String(r.university_name || '').toLowerCase().includes(q));
  }, [rows, search]);
  const ready = Boolean(data) && !isError;

  return (
    <div className="page page--dashboard page--reviewer">
      <AdminPageHeader
        title={tr(isArabic, 'تقارير الجامعة', 'University reports')}
        description={tr(
          isArabic,
          'عرض التقارير المؤسسية والمؤشرات المعتمدة للمراجعة الداخلية.',
          'View institutional reports and approved indicators for internal review.'
        )}
      />
      <AdminFilterBar>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tr(isArabic, 'بحث باسم الجامعة', 'Search by university')}
          aria-label={tr(isArabic, 'بحث', 'Search')}
        />
      </AdminFilterBar>
      <AdminStatsGrid>
        <StatCard
          label={tr(isArabic, 'الدفعات', 'Cohorts')}
          value={ready ? String(sumOf(rows, 'cohorts_count')) : '—'}
          icon={FileSpreadsheet}
        />
        <StatCard
          label={tr(isArabic, 'الطلبة المسجلون', 'Enrolled students')}
          value={ready ? String(sumOf(rows, 'enrolled_students_count')) : '—'}
          icon={Users}
        />
        <StatCard
          label={tr(isArabic, 'طلبات الاعتراف', 'Recognition requests')}
          value={ready ? String(sumOf(rows, 'recognition_requests_count')) : '—'}
          icon={BarChart3}
        />
        <StatCard
          label={tr(isArabic, 'الشهادات', 'Certificates')}
          value={ready ? String(sumOf(rows, 'certificates_count')) : '—'}
          icon={Award}
        />
      </AdminStatsGrid>
      <SectionCard title={tr(isArabic, 'التقارير المتاحة', 'Available reports')}>
        {isLoading ? <p className="crud-muted">{tr(isArabic, 'جاري التحميل...', 'Loading...')}</p> : null}
        {isError ? <p className="crud-muted">{getApiErrorMessage(error, tr(isArabic, 'تعذر التحميل', 'Load failed'))}</p> : null}
        <DataTable
          columns={[
            { key: 'university_name', label: tr(isArabic, 'الجامعة', 'University') },
            { key: 'cohorts_count', label: tr(isArabic, 'الدفعات', 'Cohorts') },
            { key: 'enrolled_students_count', label: tr(isArabic, 'الطلبة', 'Students') },
            { key: 'recognition_requests_count', label: tr(isArabic, 'الاعتراف', 'Recognition') },
            { key: 'certificates_count', label: tr(isArabic, 'الشهادات', 'Certificates') },
          ]}
          rows={isError ? [] : visibleRows}
        />
      </SectionCard>
    </div>
  );
}
