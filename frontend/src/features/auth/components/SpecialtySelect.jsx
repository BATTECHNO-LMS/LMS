import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchableAuthSelect } from './SearchableAuthSelect.jsx';

/**
 * @param {{
 *   id?: string,
 *   label: string,
 *   value: string,
 *   onChange: (e: { target: { name?: string, value: string } }) => void,
 *   onBlur?: () => void,
 *   name?: string,
 *   error?: string,
 *   disabled?: boolean,
 *   options: { id: string, label: string, keywords?: string }[],
 *   loading?: boolean,
 *   placeholder?: string,
 *   loadingLabel?: string,
 *   emptyLabel?: string,
 *   searchPlaceholder?: string,
 *   noResultsLabel?: string,
 *   showEmptyHelper?: boolean,
 *   controlClassName?: string,
 * }} props
 */
export const SpecialtySelect = forwardRef(function SpecialtySelect({
  id,
  label,
  value,
  onChange,
  onBlur,
  name,
  error,
  disabled,
  options,
  loading,
  placeholder,
  loadingLabel,
  emptyLabel,
  searchPlaceholder,
  noResultsLabel,
  showEmptyHelper = true,
  controlClassName = '',
}, ref) {
  const { t } = useTranslation('auth');

  const placeholderText =
    placeholder ?? t('register.specialtyPlaceholder', { defaultValue: 'اختر التخصص' });
  const loadingText =
    loadingLabel ?? t('register.specialtiesLoading', { defaultValue: 'جاري تحميل التخصصات…' });
  const emptyText =
    emptyLabel ?? t('register.specialtiesEmpty', { defaultValue: 'لا توجد تخصصات متاحة لهذه الجامعة' });

  const mapped = options.map((item) => ({
    id: item.id,
    name: item.label,
    keywords: item.keywords || item.label,
  }));

  return (
    <>
      <SearchableAuthSelect
        ref={ref}
        id={id}
        label={label}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        name={name}
        error={error}
        disabled={disabled}
        options={mapped}
        loading={loading}
        placeholder={placeholderText}
        loadingLabel={loadingText}
        searchPlaceholder={searchPlaceholder ?? t('register.specialtySearchPlaceholder')}
        emptyLabel={emptyText}
        noResultsLabel={noResultsLabel ?? t('register.specialtySearchEmpty')}
        controlClassName={controlClassName}
      />
      {showEmptyHelper && !loading && !options.length ? (
        <p className="auth-register__helper" role="status">
          {emptyText}
        </p>
      ) : null}
    </>
  );
});
