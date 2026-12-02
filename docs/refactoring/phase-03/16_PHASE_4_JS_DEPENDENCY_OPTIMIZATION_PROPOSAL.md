# 16 — Phase 4 proposal (do not execute)

Post–Phase 3 bundle facts:

- Entry ~543 KB Vite / ~612 KiB FS; still preloads lucide (~63), i18n, query, router  
- Lucide initial modulepreload = primary JS graph win candidate  
- Recharts / framer-motion already lazy  
- FT manage JS shell already small (Phase 2); FT CSS now parallel concern  
- Evaluate barrel imports, translation namespaces, provider cost  

Phase 4 focus: Lucide strategy, entry contributors, tree-shaking, unused packages — **not** CSS.
