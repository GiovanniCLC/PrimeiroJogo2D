#!/usr/bin/env node
// Mapa do código (estilo "code graph"): lista cada arquivo JS/TS com descrição, o que exporta,
// funções/métodos (com linha), de quem depende e quem o usa. Serve de referência rápida
// (para pessoas e para o Claude) sem precisar abrir todos os arquivos. Sem dependências.
//
// Uso:  npm run codemap                       -> docs/CODEMAP.md deste projeto (também roda antes de npm test)
//       node tools/codemap.mjs <pasta> [--out arquivo.md] [--exclude a,b] [--title Nome]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CODE = /\.(m?js|cjs|jsx|ts|tsx|html?)$/;
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git', 'vendor', 'coverage', '.vite', '.spannercg']);
const DATA = /\.(json|ya?ml)$/;
const SPLIT_AT = 160 * 1024; // acima disso o mapa é dividido por pasta

export function parseArgs(argv) {
  const o = { root: null, out: null, exclude: [], title: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = argv[++i];
    else if (a === '--exclude') o.exclude.push(...argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '--title') o.title = argv[++i];
    else if (!o.root) o.root = a;
  }
  return o;
}

/** lista arquivos: git ls-files quando é repositório (respeita .gitignore), senão percorre a pasta */
function listFiles(root, exclude) {
  let files;
  try {
    files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n').filter(Boolean);
  } catch {
    files = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
        if (e.name.startsWith('.') && e.isDirectory()) continue;
        const rel = dir ? `${dir}/${e.name}` : e.name;
        if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(rel); } else files.push(rel);
      }
    };
    walk('');
  }
  const ex = exclude.map((e) => e.replace(/\\/g, '/').replace(/\/$/, ''));
  return files
    .map((f) => f.replace(/\\/g, '/'))
    .filter((f) => !f.split('/').some((p) => SKIP_DIRS.has(p)))
    .filter((f) => !ex.some((e) => f === e || f.startsWith(`${e}/`)))
    .filter((f) => fs.existsSync(path.join(root, f)))
    .sort();
}

/** HTML -> só o JS dos <script> inline (resto vira linha vazia, então os números de linha batem) + <script src> como imports */
export function htmlToJs(html) {
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]);
  let js = '';
  let last = 0;
  for (const m of html.matchAll(/<script\b(?![^>]*\bsrc=)(?![^>]*type=["'](?:text\/template|application\/(?:ld\+)?json|importmap)["'])[^>]*>([\s\S]*?)<\/script>/gi)) {
    const start = m.index + m[0].indexOf('>') + 1;
    const ind = Math.min(...m[1].split('\n').filter((l) => l.trim()).map((l) => l.match(/^[ \t]*/)[0].length), 1e9);
    js += html.slice(last, start).replace(/[^\n]/g, '') + (ind < 1e9 ? m[1].split('\n').map((l) => l.slice(Math.min(ind, l.match(/^[ \t]*/)[0].length))).join('\n') : m[1]);
    last = start + m[1].length;
  }
  js += html.slice(last).replace(/[^\n]/g, '');
  const title = html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
  return { js, srcs, title };
}

/** primeira linha útil do comentário de topo do arquivo */
export function describe(src) {
  const lines = src.split(/\r?\n/);
  let i = 0;
  if (lines[0]?.startsWith('#!')) i++;
  const out = [];
  for (; i < lines.length && out.length < 2; i++) {
    const t = lines[i].trim();
    if (!t) { if (out.length) break; continue; }
    const m = t.match(/^(?:\/\/+|\/\*\*?|\*(?!\/))\s?(.*?)(?:\*\/)?$/);
    if (!m) break;
    if (m[1] && !/^(eslint|@ts-|global |prettier)/.test(m[1])) out.push(m[1].trim());
  }
  const d = out.join(' ').replace(/\s+/g, ' ');
  return d.length > 220 ? `${d.slice(0, 217)}...` : d;
}

const RESERVED = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'constructor', 'else', 'with', 'do', 'try']);

/** extrai exports, funções de topo, classes com métodos e imports (por regex, sem AST) */
export function analyze(src) {
  const exports = []; const fns = []; const classes = []; const imports = [];
  const lines = src.split(/\r?\n/);
  let cls = null; let clsIndent = 0;
  const add = (arr, name, line) => { if (name && !arr.some((x) => x.name === name)) arr.push({ name, line }); };
  lines.forEach((raw, idx) => {
    const n = idx + 1;
    const line = raw.replace(/\s+$/, '');
    let m;
    // imports (estáticos, dinâmicos, re-exports)
    for (const r of [/\bfrom\s+['"]([^'"]+)['"]/g, /^\s*import\s+['"]([^'"]+)['"]/g, /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g, /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g]) {
      for (const mm of line.matchAll(r)) if (!imports.includes(mm[1])) imports.push(mm[1]);
    }
    // fim da classe atual
    if (cls && /^\S/.test(line) && line.startsWith('}')) { cls = null; }
    if ((m = line.match(/^export\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/))) add(exports, m[1], n);
    else if ((m = line.match(/^export\s+(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/))) { add(exports, m[1], n); cls = { name: m[1], line: n, methods: [] }; classes.push(cls); clsIndent = 0; }
    else if ((m = line.match(/^export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\{\s*$/))) { add(exports, m[1], n); cls = { name: m[1], line: n, methods: [], object: true }; classes.push(cls); clsIndent = 0; }
    else if ((m = line.match(/^export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/))) add(exports, m[1], n);
    else if ((m = line.match(/^export\s+(?:declare\s+)?(?:const\s+)?(enum|interface|type|namespace)\s+([A-Za-z_$][\w$]*)/))) add(exports, `${m[1]} ${m[2]}`, n);
    else if ((m = line.match(/^export\s+(?:const|let|var)\s+\{([^}]*)\}/))) m[1].split(',').forEach((s) => add(exports, s.split(':').pop().trim(), n));
    else if ((m = line.match(/^export\s+default\s+(?!function|class)([A-Za-z_$][\w$]*)/))) add(exports, `default(${m[1]})`, n);
    else if (/^export\s+default\b/.test(line)) add(exports, 'default', n);
    else if ((m = line.match(/^export\s*\{([^}]*)\}/))) m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => add(exports, s.split(/\s+as\s+/).pop(), n));
    else if ((m = line.match(/^export\s*\*\s*(?:as\s+(\w+)\s+)?from\s+['"]([^'"]+)['"]/))) add(exports, m[1] ? `${m[1]} (* de ${m[2]})` : `* de ${m[2]}`, n);
    else if ((m = line.match(/^module\.exports\s*=\s*(?:\{([^}]*)\}|([A-Za-z_$][\w$]*))/))) (m[1] ? m[1].split(',') : [m[2]]).forEach((s) => s && add(exports, s.split(':')[0].trim(), n));
    else if ((m = line.match(/^(?:exports|module\.exports)\.([A-Za-z_$][\w$]*)\s*=/))) add(exports, m[1], n);
    else if ((m = line.match(/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/))) add(fns, m[1], n);
    else if ((m = line.match(/^(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/))) { cls = { name: m[1], line: n, methods: [] }; classes.push(cls); clsIndent = 0; }
    else if ((m = line.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/))) add(fns, m[1], n);
    else if (cls && (m = line.match(/^(\s+)(?:(?:public|private|protected|override|static|abstract|readonly|declare)\s+)*(?:async\s+)?(?:get\s+|set\s+)?\*?([A-Za-z_$#][\w$]*)\??\s*(?:<[^>]*>)?\s*\([^)]*\)?(?:\s*:\s*[^{=;]+)?\s*(?:\{.*|;)?$/))) {
      const ind = m[1].length;
      if (!clsIndent) clsIndent = ind;
      if (ind === clsIndent && !RESERVED.has(m[2])) add(cls.methods, m[2], n);
    } else if (cls && (m = line.match(/^(\s+)(?:static\s+)?([A-Za-z_$#][\w$]*)\s*[=:]\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/))) {
      const ind = m[1].length;
      if (!clsIndent) clsIndent = ind;
      if (ind === clsIndent) add(cls.methods, m[2], n);
    }
  });
  return { exports, fns, classes, imports, lines: lines.length };
}

/** mapa de nomes de pacotes do workspace -> pasta, com o campo "exports" */
function workspaces(root) {
  const out = [];
  let pkg;
  try { pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); } catch { return out; }
  const globs = Array.isArray(pkg.workspaces) ? pkg.workspaces : pkg.workspaces?.packages || [];
  for (const g of globs) {
    const base = g.replace(/\/\*$/, '');
    const dirs = g.endsWith('/*') && fs.existsSync(path.join(root, base))
      ? fs.readdirSync(path.join(root, base)).map((d) => `${base}/${d}`) : [g];
    for (const d of dirs) {
      try {
        const p = JSON.parse(fs.readFileSync(path.join(root, d, 'package.json'), 'utf8'));
        out.push({ name: p.name, dir: d, exports: p.exports, main: p.main });
      } catch { /* não é pacote */ }
    }
  }
  return out;
}

// remove comentários (// e bloco) de um JSONC sem mexer no que está dentro de strings
function stripJsonComments(t) {
  let o = ''; let str = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (str) { o += c; if (c === '\\') o += t[++i]; else if (c === '"') str = false; continue; }
    if (c === '"') { str = true; o += c; } else if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; o += '\n'; } else if (c === '/' && t[i + 1] === '*') { i = t.indexOf('*/', i + 2); if (i < 0) break; i++; } else o += c;
  }
  return o;
}

/** aliases do tsconfig/jsconfig ("paths") -> [{ prefix, suffix, targets }] */
function tsPaths(root) {
  for (const name of ['tsconfig.json', 'jsconfig.json']) {
    try {
      const txt = stripJsonComments(fs.readFileSync(path.join(root, name), 'utf8')).replace(/,(\s*[}\]])/g, '$1');
      const co = JSON.parse(txt).compilerOptions || {};
      const base = (co.baseUrl || '.').replace(/^\.\/?/, '');
      return Object.entries(co.paths || {}).map(([k, v]) => {
        const [prefix, suffix = ''] = k.split('*');
        return { prefix, suffix, star: k.includes('*'), targets: v.map((t) => path.posix.normalize(path.posix.join(base, t))) };
      });
    } catch { /* sem tsconfig válido */ }
  }
  return [];
}

function resolveImport(spec, fromFile, fileSet, ws, aliases = []) {
  const tryPaths = (p) => {
    const c = [p, `${p}.js`, `${p}.mjs`, `${p}.ts`, `${p}.tsx`, `${p}/index.js`, `${p}/index.ts`, p.replace(/\.js$/, '.ts')];
    return c.find((x) => fileSet.has(x)) || null;
  };
  if (spec.startsWith('.')) return tryPaths(path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), spec)));
  if (spec.startsWith('/')) return tryPaths(spec.slice(1));
  for (const a of aliases) {
    if (a.star ? !(spec.startsWith(a.prefix) && spec.endsWith(a.suffix)) : spec !== a.prefix) continue;
    const mid = a.star ? spec.slice(a.prefix.length, spec.length - a.suffix.length) : '';
    for (const t of a.targets) { const r = tryPaths(a.star ? t.replace('*', mid) : t) || tryPaths((a.star ? t.replace('*', mid) : t).replace(/\.tsx?$/, '')); if (r) return r; }
  }
  const w = ws.find((x) => spec === x.name || spec.startsWith(`${x.name}/`));
  if (!w) return null;
  const sub = spec === w.name ? '.' : `./${spec.slice(w.name.length + 1)}`;
  const ex = w.exports;
  let target = null;
  if (typeof ex === 'string' && sub === '.') target = ex;
  else if (ex && typeof ex === 'object') {
    if (ex[sub]) target = typeof ex[sub] === 'string' ? ex[sub] : ex[sub].import || ex[sub].default;
    else for (const [k, v] of Object.entries(ex)) {
      if (k.endsWith('*') && sub.startsWith(k.slice(0, -1))) { target = String(v).replace('*', sub.slice(k.length - 1)); break; }
    }
  }
  if (!target) target = sub === '.' ? (w.main || 'index.js') : sub;
  return tryPaths(path.posix.normalize(path.posix.join(w.dir, target)));
}

const fmt = (arr) => arr.map((x) => `${x.name}:${x.line}`).join(', ');

export function buildMap(root, opts = {}) {
  const { head, sections } = mapParts(root, opts);
  return [...head, '## Arquivos', '', ...sections.flatMap((x) => x.lines)].join('\n');
}

/** cabeçalho (visão geral) + uma seção por pasta */
export function mapParts(root, { exclude = [], title } = {}) {
  root = path.resolve(root);
  const files = listFiles(root, exclude);
  const code = files.filter((f) => CODE.test(f) && !/\.min\.js$/.test(f) && !/\.d\.ts$/.test(f));
  const fileSet = new Set(code);
  const ws = workspaces(root);
  const aliases = tsPaths(root);
  const info = new Map();
  for (const f of code) {
    const raw = fs.readFileSync(path.join(root, f), 'utf8');
    const html = /\.html?$/.test(f) ? htmlToJs(raw) : null;
    if (html && !html.js.trim() && !html.srcs.length) continue;
    const src = html ? html.js : raw;
    if (src.length > 400_000 || /^.{3000,}$/m.test(src.slice(0, 20000))) { info.set(f, { big: true, lines: src.split('\n').length, desc: '(arquivo gerado/minificado: não analisado)', exports: [], fns: [], classes: [], deps: [], ext: [] }); continue; }
    const a = analyze(src);
    if (html) a.imports.push(...html.srcs.filter((x) => !a.imports.includes(x)));
    const deps = []; const ext = [];
    for (const s of a.imports) {
      const r = resolveImport(s, f, fileSet, ws, aliases);
      if (r) { if (!deps.includes(r)) deps.push(r); } else if (/^https?:\/\//.test(s)) { const u = `cdn ${s.replace(/^https?:\/\//, '').split(/[?#]/)[0]}`; if (!ext.includes(u)) ext.push(u); } else if (!s.startsWith('.') && !s.startsWith('/')) { const pkgName = s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0]; if (!ext.includes(pkgName)) ext.push(pkgName); }
    }
    info.set(f, { ...a, desc: html ? [html.title && `página "${html.title}"`, describe(src.replace(/^\s+/, ''))].filter(Boolean).join(' — ') : describe(src), deps, ext });
  }
  const mapped = code.filter((f) => info.has(f));
  const usedBy = new Map(mapped.map((f) => [f, []]));
  for (const [f, i] of info) for (const d of i.deps) usedBy.get(d)?.push(f);

  let pkg = {};
  try { pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); } catch { /* sem package.json */ }
  const name = title || pkg.name || path.basename(root);
  const out = [];
  const totalLines = [...info.values()].reduce((s, i) => s + i.lines, 0);
  out.push(`# Mapa do código: ${name}`, '');
  out.push(`> Gerado por \`tools/codemap.mjs\`. **Não edite à mão**: rode o gerador de novo depois de criar/renomear/mover arquivos ou funções.`);
  out.push(`> ${mapped.length} arquivos de código, ${totalLines} linhas. Formato: \`nome:linha\`. "usa" = imports internos; "usado por" = quem importa este arquivo.`, '');

  if (pkg.description) out.push(`**Projeto:** ${pkg.description}`, '');
  if (ws.length) {
    out.push('## Pacotes do workspace', '');
    for (const w of ws) out.push(`- \`${w.name}\` → \`${w.dir}/\`${w.exports && typeof w.exports === 'object' ? ` (exports: ${Object.entries(w.exports).map(([k, v]) => `${k}→${typeof v === 'string' ? v : JSON.stringify(v)}`).join(', ')})` : ''}`);
    out.push('');
  }
  if (pkg.scripts) {
    out.push('## Comandos (npm run ...)', '');
    for (const [k, v] of Object.entries(pkg.scripts)) out.push(`- \`${k}\`: \`${v}\``);
    out.push('');
  }

  // resumo por pasta
  const dirOf = (f) => { const p = f.split('/'); return p.length > 2 ? p.slice(0, p.length > 3 ? 3 : 2).join('/') : (p.length === 2 ? p[0] : '.'); };
  const groups = new Map();
  for (const f of mapped) { const d = dirOf(f); if (!groups.has(d)) groups.set(d, []); groups.get(d).push(f); }
  out.push('## Pastas', '', '| pasta | arquivos | linhas |', '|---|---|---|');
  for (const [d, fs2] of groups) out.push(`| \`${d}/\` | ${fs2.length} | ${fs2.reduce((s, f) => s + info.get(f).lines, 0)} |`);
  out.push('');

  // dados (json/yaml) fora de pastas de código pesado
  const data = files.filter((f) => DATA.test(f) && !/package(-lock)?\.json$|pnpm-lock|tsconfig|\.vscode|jsconfig/.test(f));
  if (data.length) {
    out.push('## Arquivos de dados', '');
    const byDir = new Map();
    for (const f of data) { const d = path.posix.dirname(f); if (!byDir.has(d)) byDir.set(d, []); byDir.get(d).push(f); }
    for (const [d, fs2] of byDir) {
      const items = fs2.map((f) => `${path.posix.basename(f)} (${Math.max(1, Math.round(fs.statSync(path.join(root, f)).size / 1024))}KB)`);
      out.push(`- \`${d}/\`: ${items.length > 25 ? `${items.slice(0, 25).join(', ')} … +${items.length - 25}` : items.join(', ')}`);
    }
    out.push('');
  }

  const sections = [];
  for (const [d, fs2] of groups) {
    const sec = [];
    sec.push(`### ${d}/`, '');
    for (const f of fs2) {
      const i = info.get(f);
      sec.push(`- **\`${f}\`** (${i.lines})${i.desc ? ` — ${i.desc}` : ''}`);
      if (i.exports.length) sec.push(`  - exporta: ${fmt(i.exports)}`);
      const exported = new Set(i.exports.map((x) => x.name));
      const priv = i.fns.filter((x) => !exported.has(x.name));
      if (priv.length) sec.push(`  - funções: ${fmt(priv)}`);
      for (const c of i.classes) if (c.methods.length) sec.push(`  - ${c.object ? 'objeto' : 'classe'} ${c.name}:${c.line} — ${fmt(c.methods)}`);
      if (i.deps.length) sec.push(`  - usa: ${i.deps.map((x) => `\`${x}\``).join(', ')}`);
      if (i.ext.length) sec.push(`  - libs: ${i.ext.join(', ')}`);
      const ub = usedBy.get(f) || [];
      if (ub.length) sec.push(`  - usado por: ${ub.length > 12 ? `${ub.slice(0, 12).map((x) => `\`${x}\``).join(', ')} … +${ub.length - 12}` : ub.map((x) => `\`${x}\``).join(', ')}`);
    }
    sec.push('');
    sections.push({ dir: d, files: fs2.length, lines: sec });
  }
  return { head: out, sections };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const o = parseArgs(process.argv.slice(2));
  const root = path.resolve(o.root || here);
  const outFile = path.resolve(o.out || path.join(root, 'docs', 'CODEMAP.md'));
  const { head, sections } = mapParts(root, { exclude: o.exclude, title: o.title });
  const full = [...head, '## Arquivos', '', ...sections.flatMap((x) => x.lines)].join('\n');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const partsDir = path.join(path.dirname(outFile), 'codemap');
  if (full.length <= SPLIT_AT) {
    fs.writeFileSync(outFile, full);
    if (fs.existsSync(partsDir)) fs.rmSync(partsDir, { recursive: true });
    console.log(`mapa gravado em ${outFile} (${Math.round(full.length / 1024)}KB)`);
  } else {
    // projeto grande: índice + um arquivo por pasta (leia só a parte que interessa)
    if (fs.existsSync(partsDir)) fs.rmSync(partsDir, { recursive: true });
    fs.mkdirSync(partsDir, { recursive: true });
    const idx = ['## Arquivos (divididos por pasta)', '', 'Projeto grande: cada pasta tem seu arquivo em `codemap/`. Abra só a parte que interessa (ou procure um nome com Grep em `codemap/`).', ''];
    for (const sct of sections) {
      const fileName = `${sct.dir.replace(/[\/.]+/g, '-').replace(/^-|-$/g, '') || 'raiz'}.md`;
      fs.writeFileSync(path.join(partsDir, fileName), [`# Mapa do código — ${sct.dir}/`, '', '> Parte do mapa; o índice está no CODEMAP.md da pasta acima.', '', ...sct.lines].join('\n'));
      idx.push(`- [\`${sct.dir}/\`](codemap/${fileName}) — ${sct.files} arquivos`);
    }
    fs.writeFileSync(outFile, [...head, ...idx, ''].join('\n'));
    console.log(`mapa grande: índice em ${outFile} + ${sections.length} partes em ${partsDir}`);
  }
}
