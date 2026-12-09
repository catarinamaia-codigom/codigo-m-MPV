// Carimbo de versão para o GitHub Pages (roda só no deploy, na cópia do CI).
// O Pages manda os arquivos com cache de 10 minutos, então depois de publicar
// o navegador podia continuar com módulos JS antigos. Aqui cada import
// relativo (e o app.js/estilo.css no index.html) ganha "?v=<commit>": a cada
// publicação as URLs mudam e o navegador busca tudo novo.
//
// Uso: node ferramentas/carimbar-versao.mjs <versao>
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const versao = (process.argv[2] || '').slice(0, 12);
if (!/^[\w.-]+$/.test(versao)) {
  console.error('Informe a versão (ex.: o SHA do commit).');
  process.exit(1);
}

const arquivos = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? arquivos(p) : /\.(m?js)$/.test(n) ? [p] : [];
});

// from './x.js' | import('./x.js') | import './x.js'  (só caminhos relativos)
const IMPORT = /((?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"]))(\.{1,2}\/[^'"?]+\.m?js)\2/g;
export const carimbar = (txt, v) => txt.replace(IMPORT, (_, ini, aspas, caminho) => `${ini}${caminho}?v=${v}${aspas}`);

let total = 0;
for (const f of arquivos('js')) {
  const antes = readFileSync(f, 'utf8');
  const depois = carimbar(antes, versao);
  if (depois !== antes) { writeFileSync(f, depois); total++; }
}
const idx = readFileSync('index.html', 'utf8')
  .replace(/(src="js\/app\.js)"/, `$1?v=${versao}"`)
  .replace(/(href="css\/estilo\.css)"/, `$1?v=${versao}"`);
writeFileSync('index.html', idx);
console.log(`Versão ${versao} carimbada em ${total} arquivos JS e no index.html.`);
