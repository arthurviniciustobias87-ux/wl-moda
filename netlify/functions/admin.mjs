// Servidor do painel: confere a senha e grava no GitHub. Segredos ficam só nas variáveis da Netlify.
import crypto from 'node:crypto';

const E = process.env;
const json = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const sha = (x) => crypto.createHash('sha256').update(String(x)).digest();
const sign = (d) => crypto.createHmac('sha256', E.SESSION_SECRET || '').update(d).digest('base64url');
const mkToken = () => { const p = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 3600e3 })).toString('base64url'); return p + '.' + sign(p); };
const okToken = (t) => {
  const [p, s] = String(t || '').split('.'); if (!p || !s) return false;
  const e = sign(p); if (e.length !== s.length || !crypto.timingSafeEqual(Buffer.from(e), Buffer.from(s))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch { return false; }
};
const CATS = ['ternos', 'gravatas', 'camisas-sociais'];
const IMG = /^images\/[a-z0-9-]{3,80}\.jpg$/;
const str = (v, n) => typeof v === 'string' && v.length <= n;

export function validate(d) {
  if (!d || !Array.isArray(d.produtos) || !Array.isArray(d.tecidos)) return 'Formato inválido.';
  if (d.produtos.length > 500) return 'Produtos demais.';
  for (const p of d.produtos) {
    if (!str(p.id, 80) || !str(p.nome, 120) || p.nome.trim().length < 2) return 'Nome inválido.';
    if (!CATS.includes(p.categoria)) return 'Categoria inválida.';
    if (typeof p.preco !== 'number' || !(p.preco >= 0)) return `Preço inválido em "${p.nome}".`;
    if (p.promo != null && !(typeof p.promo === 'number' && p.promo >= 0 && p.promo < p.preco)) return `A promoção de "${p.nome}" deve ser menor que o preço.`;
    if (!str(p.descricao || '', 3000) || !Array.isArray(p.tamanhos) || !Array.isArray(p.cores) || !Array.isArray(p.fotos)) return `Dados incompletos em "${p.nome}".`;
    if (!p.fotos.every((x) => IMG.test(x)) || p.fotos.length > 12) return `Fotos inválidas em "${p.nome}".`;
    if (!p.tamanhos.every((x) => str(x, 20)) || !p.cores.every((c) => str(c.nome, 40) && str(c.hex, 7))) return `Tamanhos/cores inválidos em "${p.nome}".`;
  }
  return null;
}

const R = () => E.GITHUB_REPO, B = () => E.GITHUB_BRANCH || 'main';
const gh = (path, init = {}) => fetch(`https://api.github.com/repos/${R()}/contents/${path}`, {
  ...init, headers: { Authorization: `Bearer ${E.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'wl-moda', ...(init.headers || {}) } });
async function put(path, b64, msg) {
  const cur = await gh(`${path}?ref=${B()}`); const sh = cur.ok ? (await cur.json()).sha : undefined;
  const r = await gh(path, { method: 'PUT', body: JSON.stringify({ message: msg, content: b64, branch: B(), sha: sh }) });
  if (!r.ok) throw new Error('GitHub recusou a gravação (' + r.status + ').');
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Método não permitido.' });
  if (!E.ADMIN_PASSWORD || !E.SESSION_SECRET || !E.GITHUB_TOKEN || !E.GITHUB_REPO) return json(500, { error: 'Servidor ainda não configurado.' });
  let b; try { b = await req.json(); } catch { return json(400, { error: 'Pedido inválido.' }); }

  if (b.action === 'login') {
    const ok = crypto.timingSafeEqual(sha(b.password), sha(E.ADMIN_PASSWORD));
    if (!ok) { await new Promise((r) => setTimeout(r, 1500)); return json(401, { error: 'Senha incorreta.' }); }
    return json(200, { token: mkToken() });
  }
  if (!okToken(b.token)) return json(401, { error: 'Sessão expirada. Entre novamente.' });

  try {
    if (b.action === 'load') {
      const r = await gh(`data/produtos.json?ref=${B()}`);
      if (!r.ok) return json(502, { error: 'Não consegui ler o catálogo.' });
      return json(200, JSON.parse(Buffer.from((await r.json()).content, 'base64').toString('utf8')));
    }
    if (b.action === 'upload') {
      if (!IMG.test(b.path || '') || typeof b.data !== 'string' || b.data.length > 1_400_000) return json(400, { error: 'Foto inválida ou muito grande.' });
      const buf = Buffer.from(b.data, 'base64');
      if (buf[0] !== 0xff || buf[1] !== 0xd8) return json(400, { error: 'A foto precisa ser JPEG.' });
      await put(b.path, b.data, 'Foto enviada pelo painel'); return json(200, { ok: true });
    }
    if (b.action === 'save') {
      const err = validate(b.catalogo); if (err) return json(400, { error: err });
      await put('data/produtos.json', Buffer.from(JSON.stringify(b.catalogo, null, 2)).toString('base64'), 'Catálogo atualizado pelo painel');
      return json(200, { ok: true });
    }
  } catch (e) { return json(502, { error: e.message }); }
  return json(400, { error: 'Ação desconhecida.' });
};
export const config = { path: '/api/admin' };
