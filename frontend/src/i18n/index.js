import './config.js';
import { I18N_BOOT_NAMESPACES } from './config.js';
import { markBootNamespacesLoaded } from './loadNamespaces.js';

markBootNamespacesLoaded(I18N_BOOT_NAMESPACES);

export { default } from './config.js';
export {
  I18N_NAMESPACES,
  I18N_BOOT_NAMESPACES,
  I18N_DASHBOARD_NAMESPACES,
} from './config.js';
export { ensureI18nNamespace, ensureI18nNamespaces } from './loadNamespaces.js';
export { I18nNamespaceGate } from './I18nNamespaceGate.jsx';
