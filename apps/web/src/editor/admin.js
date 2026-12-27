// Aba "Admin" do editor (ADR-0013), no mesmo esquema da tela admin do PokeRogue:
//   Buscar  -> lista de jogadores (apelido, nome no jogo ou começo do ID) -> painel do jogador
//   Vincular -> link para outro aparelho usar o mesmo perfil (ex.: continuar no celular)
//   Painel  -> apelido, ID, último jogo, cadastro, aparelho + Estatísticas, Pokédex, baixar, restaurar backup, apagar
// O "papel de admin" é estar NESTE computador: a API do editor só atende localhost.
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const fmtTime = (s) => `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
const spriteId = (sp) => String(sp).toLowerCase().replace(/[^a-z0-9]/g, '');
const short = (id) => String(id).slice(0, 8).toUpperCase();
const FORMAT_PT = { gen9anythinggoes: 'AG', gen3ou: 'Gen 3 OU' };

export class AdminTab {
  constructor(ctx) { this.ctx = ctx; this.mode = 'buscar'; this.q = ''; this.cur = null; this.sub = 'painel'; }

  render(view) {
    this.view = view;
    if (this.cur) return this.renderPlayer();
    const { h } = this.ctx;
    const tabs = h('div', { class: 'row', style: 'margin-bottom:12px' },
      ...[['buscar', '🔍 Buscar jogador'], ['vincular', '🔗 Vincular aparelho']].map(([m, l]) => h('button', { class: this.mode === m ? 'on' : '', onclick: () => { this.mode = m; this.render(view); } }, l)),
      h('span', { class: 'hint' }, 'Jogadores = navegadores que jogaram neste servidor. Saves copiados em SavesDosJogadores/.'));
    view.replaceChildren(tabs, this.mode === 'buscar' ? this.searchBox() : this.linkBox());
  }

  searchBox() {
    const { h } = this.ctx;
    const input = h('input', { type: 'search', value: this.q, placeholder: 'apelido, nome no jogo ou começo do ID (vazio = todos)', style: 'width:340px' });
    const list = h('div');
    const go = async () => {
      this.q = input.value.trim();
      list.replaceChildren(h('div', { class: 'hint' }, 'buscando...'));
      try {
        const r = await this.ctx.api('GET', `api/editor/admin/busca?q=${encodeURIComponent(this.q)}`);
        if (!r.jogadores.length) return list.replaceChildren(h('div', { class: 'card' }, this.q ? 'Nenhum jogador encontrado.' : 'Ainda não há jogadores. Eles aparecem aqui depois de salvar o jogo pelo menos uma vez com o servidor rodando.'));
        list.replaceChildren(h('div', { class: 'card' }, h('table', { class: 'tbl' },
          h('tr', {}, ...['Jogador', 'ID', 'Equipe', 'Saves', 'Pokédex', 'Tempo', 'Último jogo', 'Cadastro'].map((t) => h('th', {}, t))),
          ...r.jogadores.map((p) => h('tr', { class: 'click', onclick: () => this.open(p.id) },
            h('td', {}, h('b', {}, p.apelido || p.nomes[0] || '(sem nome)'), p.apelido && p.nomes.length ? h('div', { class: 'hint' }, p.nomes.join(', ')) : null),
            h('td', {}, h('code', {}, short(p.id))),
            h('td', {}, ...p.equipe.slice(0, 6).map((m) => this.sprite(m.especie, 24))),
            h('td', {}, p.saves), h('td', {}, p.pokedex), h('td', {}, fmtTime(p.tempoTotal)),
            h('td', {}, fmtDate(p.atualizadoEm)), h('td', {}, fmtDate(p.criadoEm)))))));
      } catch (e) { list.replaceChildren(h('div', { class: 'bad' }, e.message)); }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    go();
    return h('div', {}, h('div', { class: 'row', style: 'margin-bottom:10px' }, input, h('button', { class: 'primary', onclick: go }, 'Buscar')), list);
  }

  linkBox(presetId = '') {
    const { h } = this.ctx;
    const input = h('input', { type: 'text', value: presetId, placeholder: 'ID do jogador (ou o começo dele)', style: 'width:320px' });
    const out = h('div');
    const go = async () => {
      out.replaceChildren(h('div', { class: 'hint' }, 'procurando...'));
      try {
        const [r, addr] = await Promise.all([this.ctx.api('GET', `api/editor/admin/busca?q=${encodeURIComponent(input.value.trim())}`), this.ctx.api('GET', 'api/editor/admin/enderecos')]);
        if (!input.value.trim() || r.jogadores.length !== 1) return out.replaceChildren(h('div', { class: 'warn' }, r.jogadores.length ? `${r.jogadores.length} jogadores batem com isso: digite mais do ID.` : 'Jogador não encontrado.'));
        out.replaceChildren(this.linkCard(r.jogadores[0], addr));
      } catch (e) { out.replaceChildren(h('div', { class: 'bad' }, e.message)); }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    if (presetId) go();
    return h('div', { class: 'card' }, h('h3', {}, 'Vincular outro aparelho a um jogador'),
      h('p', { class: 'hint' }, 'Gera um link. Abrindo o link em outro aparelho (celular, outro navegador), ele passa a usar ESTE perfil: os saves vêm junto e o progresso continua sincronizado.'),
      h('div', { class: 'row' }, input, h('button', { class: 'primary', onclick: go }, 'Gerar link')), out);
  }

  linkCard(p, addr) {
    const { h } = this.ctx;
    const links = [`${addr.local}/?vincular=${p.id}`, ...addr.rede.map((u) => `${u}/?vincular=${p.id}`)];
    return h('div', { style: 'margin-top:12px' },
      h('div', {}, 'Jogador: ', h('b', {}, p.apelido || p.nomes?.[0] || short(p.id)), ' · ', h('code', {}, p.id)),
      ...links.map((l, i) => h('div', { class: 'row', style: 'margin-top:6px' }, h('input', { type: 'text', value: l, readonly: true, style: 'width:560px' }),
        h('button', { onclick: () => navigator.clipboard?.writeText(l) }, 'Copiar'), h('span', { class: 'hint' }, i === 0 ? 'neste computador' : 'na rede (outro aparelho)'))),
      addr.soLocal ? h('div', { class: 'warn', style: 'margin-top:6px' }, '⚠ O servidor está aceitando só este computador (HOST=127.0.0.1). Para usar o link em outro aparelho, rode com HOST=0.0.0.0.') : null,
      h('div', { class: 'hint', style: 'margin-top:6px' }, 'Atenção: o aparelho que abrir o link troca os saves dele pelos deste perfil.'));
  }

  async open(id) {
    try { this.cur = await this.ctx.api('GET', `api/editor/admin/jogador?id=${encodeURIComponent(id)}`); this.sub = 'painel'; this.renderPlayer(); } catch (e) { alert(e.message); }
  }

  sprite(species, size = 32, gray = false) {
    const { h } = this.ctx;
    const img = h('img', { src: `assets/sprites/gen3/${spriteId(species)}.png`, title: species, width: size, height: size, style: `image-rendering:pixelated;${gray ? 'filter:brightness(0);opacity:.25' : ''}` });
    img.onerror = () => { img.replaceWith(h('span', { class: 'hint', title: species }, species.slice(0, 3))); };
    return img;
  }

  renderPlayer() {
    const { h } = this.ctx;
    const p = this.cur;
    const name = p.apelido || p.nomes[0] || short(p.id);
    const bar = h('div', { class: 'row', style: 'margin-bottom:12px' },
      h('button', { onclick: () => { this.cur = null; this.render(this.view); } }, '← Voltar à busca'),
      ...[['painel', 'Painel'], ['stats', 'Estatísticas'], ['dex', 'Pokédex']].map(([k, l]) => h('button', { class: this.sub === k ? 'on' : '', onclick: () => { this.sub = k; this.renderPlayer(); } }, l)),
      h('span', { class: 'grow' }), h('b', {}, name), h('code', {}, short(p.id)));
    const body = this.sub === 'stats' ? this.stats() : this.sub === 'dex' ? this.dex() : this.panel();
    this.view.replaceChildren(bar, body);
  }

  panel() {
    const { h, field } = this.ctx;
    const p = this.cur;
    const apelido = h('input', { type: 'text', value: p.apelido, placeholder: 'nome para achar na busca', maxlength: 32 });
    const ro = (v) => h('input', { type: 'text', value: v, readonly: true, style: 'width:100%' });
    const act = async (url, body, msg, back) => {
      try { await this.ctx.api('POST', url, body); if (back) { this.cur = null; this.render(this.view); alert(msg); } else { await this.open(p.id); this.ctx.say(msg, 'ok'); } } catch (e) { alert(e.message); }
    };
    return h('div', { class: 'card', style: 'max-width:640px' },
      h('h3', {}, 'Painel do jogador'),
      field('Apelido (só o admin vê; usado na busca)', h('div', { class: 'row' }, apelido, h('button', { onclick: () => act('api/editor/admin/apelido', { id: p.id, apelido: apelido.value }, 'Apelido salvo.') }, 'Salvar apelido'))),
      field('ID do jogador', h('div', { class: 'row' }, ro(p.id), h('button', { onclick: () => navigator.clipboard?.writeText(p.id) }, 'Copiar')), `No jogo aparece como ${short(p.id)} (menu JOGADOR).`),
      field('Nomes nos saves', ro(p.nomes.join(', ') || '—')),
      h('div', { class: 'row' }, field('Último jogo', ro(fmtDate(p.atualizadoEm))), field('Cadastro', ro(fmtDate(p.criadoEm)))),
      field('Aparelho (último)', ro(p.aparelho || '—')),
      h('div', { class: 'row', style: 'margin-top:14px' },
        h('button', { onclick: () => { this.cur = null; this.mode = 'vincular'; this.view.replaceChildren(this.linkBox(p.id)); } }, '🔗 Vincular aparelho'),
        h('button', { onclick: () => this.download() }, '⬇ Baixar perfil (JSON)'),
        h('button', { disabled: !p.temBackup, title: p.temBackup ? 'Troca pelo envio anterior (dá para desfazer)' : 'Ainda não há backup', onclick: () => confirm('Trocar os saves deste jogador pela versão anterior? (a atual vira o backup, dá para desfazer)') && act('api/editor/admin/restaurar', { id: p.id }, 'Backup restaurado. No aparelho do jogador, os saves voltam quando o armazenamento estiver vazio ou ao abrir o link de vínculo.') }, '↶ Restaurar backup'),
        h('button', { class: 'danger', onclick: () => confirm(`Mover o perfil de ${p.apelido || p.nomes[0] || short(p.id)} para a lixeira (SavesDosJogadores/_lixeira)? Os saves no aparelho dele não são apagados.`) && act('api/editor/admin/apagar', { id: p.id }, 'Perfil movido para a lixeira.', true) }, '🗑 Apagar')));
  }

  async download() {
    const p = await this.ctx.api('GET', `api/editor/admin/baixar?id=${encodeURIComponent(this.cur.id)}`);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' }));
    a.download = `jogador-${short(p.id)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  stats() {
    const { h } = this.ctx;
    const p = this.cur;
    if (!p.saves.length) return h('div', { class: 'card' }, 'Este jogador ainda não tem saves.');
    return h('div', {},
      h('div', { class: 'card' }, h('div', { class: 'row', style: 'gap:24px' },
        ...[['Tempo total', fmtTime(p.tempoTotal)], ['Saves', p.saves.length], ['Pokédex', `${p.pokedex.length} espécies`], ['Batalhas gravadas', p.batalhasGravadas], ['Backups no jogo', p.backupsNoJogo]]
          .map(([k, v]) => h('div', {}, h('div', { class: 'hint' }, k), h('div', { style: 'font-size:20px' }, String(v)))))),
      ...p.saves.map((s) => h('div', { class: 'card' },
        h('h3', {}, `${s.slot.toUpperCase()} — ${s.nome}`),
        h('div', { class: 'row', style: 'gap:24px' },
          ...[['Formato', FORMAT_PT[s.formato] || s.formato], ['Tempo', fmtTime(s.tempo)], ['Dinheiro', `$${s.dinheiro}`], ['Local', s.mapa || '—'],
            ['Seed', s.seed ? `${String(s.seed).padStart(8, '0')} (${s.modoSeed === 'fixed' ? 'fixa' : 'sorteada'})` : '—'], ['Salvo em', s.salvoEm ? new Date(s.salvoEm).toLocaleString('pt-BR') : '—']]
            .map(([k, v]) => h('div', {}, h('div', { class: 'hint' }, k), h('div', {}, String(v))))),
        h('h4', {}, 'Equipe'), h('div', { class: 'row' }, ...s.equipe.map((m) => h('div', { style: 'text-align:center' }, this.sprite(m.especie, 48), h('div', { class: 'hint' }, `${m.apelido || m.especie} Nv${m.nivel}`)))),
        h('h4', {}, `Caixa (${s.caixa.length})`), h('div', { class: 'row' }, ...s.caixa.map((m) => h('span', { title: `${m.especie} Nv${m.nivel}` }, this.sprite(m.especie, 32)))),
        h('h4', {}, 'Bolsa'), h('div', { class: 'hint' }, Object.entries(s.bolsa).filter(([, n]) => n > 0).map(([k, n]) => `${this.ctx.data.items[k] || k} x${n}`).join(' · ') || 'vazia'),
        h('h4', {}, `Eventos (${s.flags.length})`), h('div', { class: 'hint' }, s.flags.join(', ') || 'nenhum'))));
  }

  dex() {
    const { h } = this.ctx;
    const owned = new Map(this.cur.pokedex.map((d) => [d.especie, d.saves]));
    const all = [...new Set([...this.ctx.data.species, ...owned.keys()])];
    return h('div', { class: 'card' },
      h('h3', {}, `Pokédex: ${owned.size} de ${all.length}`),
      h('p', { class: 'hint' }, 'Espécies que o jogador tem (equipe + caixa) em qualquer save. As apagadas ainda não foram obtidas.'),
      h('div', { class: 'dexgrid' }, ...all.map((sp) => h('div', { class: owned.has(sp) ? 'dex on' : 'dex' },
        this.sprite(sp, 48, !owned.has(sp)), h('div', {}, owned.has(sp) ? sp : '???'), owned.has(sp) ? h('div', { class: 'hint' }, owned.get(sp).join(' ')) : null))));
  }
}
