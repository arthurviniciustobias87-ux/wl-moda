(() => {
  const C = window.WL || {};
  const live = C.repo && !C.repo.startsWith('SEU-');
  const br = C.branch || 'main';
  const photo = (p) => live ? `https://cdn.jsdelivr.net/gh/${C.repo}@${br}/${p}` : p;
  const SING = { ternos: 'terno', gravatas: 'gravata', 'camisas-sociais': 'camisa social' };
  const CATS = [['ternos', 'Ternos'], ['gravatas', 'Gravatas'], ['camisas-sociais', 'Camisas sociais']];
  const money = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const price = (p) => (p.promo != null && p.promo < p.preco ? p.promo : p.preco);
  const $ = (id) => document.getElementById(id);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'class' ? (e.className = v) : e.setAttribute(k, v);
    kids.flat().forEach((c) => c != null && e.append(c));
    return e;
  };
  let all = [];
  const f = { cat: '', size: '', color: '', min: '', max: '', q: '', fav: false };
  const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  async function load() {
    for (const url of [live && `https://raw.githubusercontent.com/${C.repo}/${br}/data/produtos.json`, 'data/produtos.json']) {
      if (!url) continue;
      try { const r = await fetch(url); if (r.ok) return (await r.json()).produtos || []; } catch (e) {}
    }
    return null;
  }
  const wa = (p) => `https://wa.me/${C.whatsapp || '5581991842457'}?text=` + encodeURIComponent(
    `Olá! Tenho interesse no ${SING[p.categoria] || 'produto'} ${p.nome}. Poderia me passar mais informações?`);

  function card(p) {
    const cat = (CATS.find((c) => c[0] === p.categoria) || [, ''])[1];
    const eff = price(p), onSale = eff < p.preco;
    return h('article', { class: 'pc' },
      h('div', { class: 'ph' }, p.fotos && p.fotos[0] ? h('img', { src: photo(p.fotos[0]), alt: p.nome, loading: 'lazy' }) : 'Sem foto'),
      h('div', { class: 'bd' },
        h('span', { class: 'cat' }, cat), h('h3', {}, p.nome),
        h('div', { class: 'pr' }, h('b', {}, money(eff)), onSale ? h('s', {}, money(p.preco)) : null, onSale ? h('span', { class: 'off' }, ' Promoção') : null),
        p.descricao ? h('p', {}, p.descricao) : null,
        p.tamanhos && p.tamanhos.length ? h('div', { class: 'meta' }, 'Tamanhos: ' + p.tamanhos.join(', ')) : null,
        p.cores && p.cores.length ? h('div', { class: 'dots', 'aria-label': 'Cores: ' + p.cores.map((c) => c.nome).join(', ') },
          p.cores.map((c) => h('span', { class: 'dot', style: `background:${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#999'}`, title: c.nome }))) : null,
        p.cores && p.cores.length ? h('div', { class: 'meta' }, p.cores.map((c) => c.nome).join(', ')) : null,
        h('span', { class: 'tag ' + (p.disponivel ? 'ok' : 'no') }, p.disponivel ? 'Disponível' : 'Esgotado'),
        h('a', { class: 'btn btn-gold', href: wa(p), target: '_blank', rel: 'noopener' }, 'Consultar no WhatsApp')));
  }
  function render() {
    const list = all.filter((p) =>
      (!f.cat || p.categoria === f.cat) && (!f.size || (p.tamanhos || []).includes(f.size)) &&
      (!f.color || (p.cores || []).some((c) => c.nome === f.color)) &&
      (f.min === '' || price(p) >= f.min) && (f.max === '' || price(p) <= f.max) &&
      (!f.fav || p.disponivel) && (!f.q || norm(p.nome).includes(norm(f.q))));
    const g = $('grid'); g.replaceChildren(...list.map(card));
    $('count').textContent = all.length ? `${list.length} produto(s) encontrado(s)` : '';
    if (!list.length) g.append(h('p', { class: 'empty' }, all.length ? 'Nenhum produto com esses filtros. Tente limpar os filtros.' : 'O catálogo está sendo preparado. Fale com a loja pelo WhatsApp.'));
  }
  function fill() {
    const uniq = (a) => [...new Set(a)].sort((x, y) => String(x).localeCompare(y, 'pt-BR', { numeric: true }));
    const sizes = uniq(all.flatMap((p) => p.tamanhos || [])), colors = uniq(all.flatMap((p) => (p.cores || []).map((c) => c.nome)));
    sizes.forEach((s) => $('fsize').append(h('option', { value: s }, s)));
    colors.forEach((c) => $('fcolor').append(h('option', { value: c }, c)));
  }
  function chips() {
    const box = $('chips'); box.replaceChildren();
    [['', 'Todas'], ...CATS].forEach(([v, t]) => box.append(h('button', { class: 'chip', type: 'button', 'data-v': v, 'aria-pressed': String(f.cat === v) }, t)));
  }
  function setCat(v) { f.cat = v; chips(); render(); }
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip'); if (chip) return setCat(chip.dataset.v);
    const link = e.target.closest('[data-cat]'); if (link) setCat(link.dataset.cat);
  });
  $('q').oninput = (e) => { f.q = e.target.value; render(); };
  $('fsize').onchange = (e) => { f.size = e.target.value; render(); };
  $('fcolor').onchange = (e) => { f.color = e.target.value; render(); };
  $('pmin').oninput = (e) => { f.min = e.target.value === '' ? '' : Number(e.target.value); render(); };
  $('pmax').oninput = (e) => { f.max = e.target.value === '' ? '' : Number(e.target.value); render(); };
  $('fav').onchange = (e) => { f.fav = e.target.checked; render(); };
  $('clear').onclick = () => { Object.assign(f, { cat: '', size: '', color: '', min: '', max: '', q: '', fav: false });
    ['q', 'pmin', 'pmax'].forEach((i) => ($(i).value = '')); $('fsize').value = $('fcolor').value = ''; $('fav').checked = false; chips(); render(); };
  chips();
  load().then((d) => { if (d === null) { $('grid').append(h('p', { class: 'empty' }, 'Não foi possível carregar o catálogo agora. Tente novamente em instantes.')); return; } all = d; fill(); render(); });
})();
