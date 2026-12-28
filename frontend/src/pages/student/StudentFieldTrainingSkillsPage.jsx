import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../i18n/index.js';
import { SkillsMatrix } from '../shared/fieldTraining/SkillsMatrix.jsx';

function StudentSkillsBody() {
  const { t, i18n } = useTranslation('fieldTraining');
  const isAr = i18n.language?.startsWith('ar');
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .get('/api/v1/student/field-training/competencies')
      .then((res) => setProfile(unwrapApiData(res)))
      .catch((err) => setError(getApiErrorMessage(err)));
  }, []);

  return (
    <div className="ft-skills-page">
      <header className="ft-skills-page__head">
        <h1>{t('skills.studentTitle')}</h1>
        <p>{t('skills.studentHelp')}</p>
        <Link to="/student/field-training">{t('skills.backToTraining')}</Link>
        <Link to="/student/field-training/team-projects">{t('teamProjects.studentTitle')}</Link>
      </header>
      {error ? <p className="form-error">{error}</p> : null}
      {profile ? <SkillsMatrix profile={profile} /> : null}

      {profile ? (
        <div className="ft-skills-page__panels">
          <section>
            <h2>{t('skills.demonstrated')}</h2>
            <ul>
              {(profile.demonstrated || []).map((row) => (
                <li key={row.skill.id}>{isAr ? row.skill.name_ar : row.skill.name_en}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{t('skills.missing')}</h2>
            <ul>
              {(profile.missing_evidence || []).map((row) => (
                <li key={row.skill.id}>{isAr ? row.skill.name_ar : row.skill.name_en}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{t('skills.development')}</h2>
            <ul>
              {(profile.development_areas || []).map((row) => (
                <li key={row.skill.id}>{isAr ? row.skill.name_ar : row.skill.name_en}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{t('skills.completedTasks')}</h2>
            <ul>
              {(profile.completed_tasks || []).map((row) => (
                <li key={row.task_id}>
                  {row.title} {row.is_required ? '' : `(${t('skills.optional')})`}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{t('skills.recommended')}</h2>
            <ul>
              {(profile.recommended_next || []).map((row) => (
                <li key={`${row.task_id}-${row.skill_id}`}>
                  {row.title} · {isAr ? row.skill_name_ar : row.skill_name_en}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{t('skills.optionalAchievements')}</h2>
            <ul>
              {(profile.optional_achievements || []).map((row) => (
                <li key={row.skill.id}>
                  {isAr ? row.skill.name_ar : row.skill.name_en} · {t(`skills.levels.${row.optional.level}`)}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export function StudentFieldTrainingSkillsPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <StudentSkillsBody />
    </I18nNamespaceGate>
  );
}
