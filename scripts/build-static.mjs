/**
 * build-static.mjs — A réflexion I est une page 100 % statique (HTML/CSS/JS autonomes, chemins relatifs).
 * Aucune dépendance : on copie simplement index.html et ses ressources dans dist/ (hébergement OVH Perso, sans Node côté serveur).
 */
import { cp, mkdir, rm, access } from 'node:fs/promises';
const existe = (p) => access(p).then(() => true, () => false);
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const f of ['index.html', 'favicon.ico', 'metadata.json']) if (await existe(f)) await cp(f, `dist/${f}`);
if (await existe('public')) await cp('public', 'dist', { recursive: true });
console.log('A réflexion I : dist/ prêt (statique, sans dépendance).');
