// Texto das falas no editor: o usuário escreve livre; o editor quebra em páginas de 2 linhas x 28 letras
// (formato da caixa de diálogo do mundo). Linha em branco = página nova forçada.
export const COLS = 28;
export const LINES = 2;

/** texto livre -> lista de páginas (cada página: 1 ou 2 linhas separadas por \n) */
export function wrapText(text, cols = COLS, lines = LINES) {
  const pages = [];
  for (const block of String(text ?? '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const words = block.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const out = [];
    let cur = '';
    for (let w of words) {
      while ([...w].length > cols) { // palavra maior que a linha: corta
        if (cur) { out.push(cur); cur = ''; }
        out.push([...w].slice(0, cols).join('')); w = [...w].slice(cols).join('');
      }
      if (!cur) cur = w;
      else if ([...`${cur} ${w}`].length <= cols) cur += ` ${w}`;
      else { out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    for (let i = 0; i < out.length; i += lines) pages.push(out.slice(i, i + lines).join('\n'));
  }
  return pages;
}

/** páginas guardadas -> texto para editar (cada página vira um parágrafo) */
export const pagesToText = (pages) => (Array.isArray(pages) ? pages : pages ? [pages] : []).map((p) => String(p).replace(/\n/g, ' ')).join('\n\n');

/** avisos de formato (para mostrar ao lado do campo) */
export function pageWarnings(pages, cols = COLS, lines = LINES) {
  const w = [];
  (pages || []).forEach((p, i) => {
    const ls = String(p).split('\n');
    if (ls.length > lines) w.push(`página ${i + 1}: ${ls.length} linhas (máx. ${lines})`);
    ls.forEach((l) => { if ([...l].length > cols) w.push(`página ${i + 1}: linha com ${[...l].length} letras (máx. ${cols})`); });
  });
  return w;
}
