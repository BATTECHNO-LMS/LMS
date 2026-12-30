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
 *   options: { id: string, name: string, keywords?: string }[],
 *   loading?: boolean,
 *   controlClassName?: string,
 * }} props
 */
export const UniversitySelect = forwardRef(function UniversitySelect({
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
  controlClassName = '',
}, ref) {
  const { t } = useTranslation('auth');

  return (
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
      options={options}
      loading={loading}
      placeholder={t('register.universityPlaceholder')}
      loadingLabel={t('register.universitiesLoading')}
      searchPlaceholder={t('register.universitySearchPlaceholder')}
      emptyLabel={t('register.universitiesEmpty')}
      noResultsLabel={t('register.universitySearchEmpty')}
      controlClassName={controlClassName}
    />
  );
});
