# 11 — i18n optimization

## Boot namespaces

`common`, `auth`, `navigation`, `validation`, `emptyStates`, `landing`, `legal`

## Deferred

All others via `import.meta.glob` + `ensureI18nNamespaces` / `I18nNamespaceGate`.

## Loaders

- `BaseDashboardLayout` → dashboard chrome set
- `StudentLayout` → `fieldTraining`
- FT / analytics routes → gates

Language switch reloads deferred namespaces through gates/effects.
