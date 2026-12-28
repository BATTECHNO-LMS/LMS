import { getCurrentLocale } from '../../utils/locale.js';

/** Date formatting locale for institutional training interfaces. */
export function trainingDateLocale(arabicLocale = 'ar') {
  return getCurrentLocale() === 'en' ? 'en-GB' : arabicLocale;
}
