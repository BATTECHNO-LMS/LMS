import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const TRAINING_UI_PATH = /^\/(trainer|trainee|admin\/training-courses|admin\/training-admission)(\/|$)/;

/** Enables English rendering for the Arabic-authored institutional training interfaces. */
export function TrainingUiTranslationScope() {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  const active = Boolean(i18n.language?.startsWith('en')) && TRAINING_UI_PATH.test(pathname);

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    let stop = null;
    import('./trainingDomTranslator.js')
      .then(({ startTrainingDomTranslation }) => {
        if (!cancelled) stop = startTrainingDomTranslation(document.body);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [active]);

  return null;
}
