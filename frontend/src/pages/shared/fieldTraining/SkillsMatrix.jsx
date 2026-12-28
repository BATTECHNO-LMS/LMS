import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const LEVELS = ['NOT_ASSESSED', 'DEVELOPING', 'DEMONSTRATED', 'PROFICIENT', 'ADVANCED'];

function displayName(skill, isAr) {
  if (!skill) return '—';
  return isAr ? skill.name_ar || skill.name : skill.name_en || skill.name;
}

export function SkillsMatrix({ profile, onInspect, inspectLabel }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const isAr = i18n.language?.startsWith('ar');
  const [scope, setScope] = useState('mandatory');
  const skills = profile?.skills || [];

  const rows = useMemo(
    () =>
      skills.map((row) => ({
        ...row,
        calc: scope === 'optional' ? row.optional : row.mandatory,
      })),
    [skills, scope]
  );

  return (
    <section className="ft-skills-matrix" aria-labelledby="ft-skills-matrix-title">
      <header className="ft-skills-matrix__head">
        <div>
          <h2 id="ft-skills-matrix-title">{t('skills.matrixTitle')}</h2>
          <p>{t('skills.matrixHelp')}</p>
        </div>
        <div className="ft-skills-matrix__scope" role="tablist" aria-label={t('skills.scopeLabel')}>
          <button type="button" role="tab" aria-selected={scope === 'mandatory'} onClick={() => setScope('mandatory')}>
            {t('skills.mandatory')}
          </button>
          <button type="button" role="tab" aria-selected={scope === 'optional'} onClick={() => setScope('optional')}>
            {t('skills.optional')}
          </button>
        </div>
      </header>

      <p className="ft-skills-matrix__disclaimer">{t('skills.disclaimer')}</p>

      {!rows.length ? <p>{t('skills.empty')}</p> : null}

      <div className="ft-skills-matrix__table-wrap">
        <table className="ft-skills-matrix__table">
          <thead>
            <tr>
              <th>{t('skills.skill')}</th>
              <th>{t('skills.category')}</th>
              <th>{t('skills.level')}</th>
              <th>{t('skills.percentage')}</th>
              <th>{t('skills.evidence')}</th>
              {onInspect ? <th>{t('skills.inspect')}</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.skill.id}-${scope}`}>
                <td>{displayName(row.skill, isAr)}</td>
                <td>{row.skill.category}</td>
                <td>
                  <span className={`ft-skills-matrix__level ft-skills-matrix__level--${row.calc.level}`}>
                    {t(`skills.levels.${row.calc.level}`)}
                  </span>
                </td>
                <td>
                  {row.calc.percentage_available && row.calc.percentage != null
                    ? `${row.calc.percentage}%`
                    : t('skills.noPercentage')}
                </td>
                <td>{row.calc.evidence_count || 0}</td>
                {onInspect ? (
                  <td>
                    <button type="button" className="btn btn--outline btn--sm" onClick={() => onInspect(row, scope)}>
                      {inspectLabel || t('skills.inspect')}
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ft-skills-matrix__cards">
        {rows.map((row) => (
          <article key={`${row.skill.id}-${scope}-card`} className="ft-skills-matrix__card">
            <h3>{displayName(row.skill, isAr)}</h3>
            <p>{row.skill.category}</p>
            <p>
              <span className={`ft-skills-matrix__level ft-skills-matrix__level--${row.calc.level}`}>
                {t(`skills.levels.${row.calc.level}`)}
              </span>
            </p>
            <p>
              {row.calc.percentage_available && row.calc.percentage != null
                ? `${row.calc.percentage}%`
                : t('skills.noPercentage')}
            </p>
            <p>
              {t('skills.evidence')}: {row.calc.evidence_count || 0}
            </p>
            {onInspect ? (
              <button type="button" className="btn btn--outline btn--sm" onClick={() => onInspect(row, scope)}>
                {inspectLabel || t('skills.inspect')}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <ul className="ft-skills-matrix__legend">
        {LEVELS.map((level) => (
          <li key={level}>{t(`skills.levels.${level}`)}</li>
        ))}
      </ul>
    </section>
  );
}
