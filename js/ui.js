// Pequenas ajudas de tela usadas por todas as telas.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ir = caminho => { location.hash = caminho; };

// Ícones "massinha 3D" (como na referência): formas cheias e gordinhas,
// com brilho em cima e sombra embaixo. A cor vem de currentColor.
// Filtro "massinha": a forma é estufada (blur do contorno vira relevo), recebe luz de cima-esquerda
// (sombra suave nas bordas de baixo) e um brilho especular macio.
const MASSA = `<defs><filter id="massa" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="1" result="relevo"/>
  <feDiffuseLighting in="relevo" surfaceScale="2.6" diffuseConstant="1.1" lighting-color="#fff" result="luz"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>
  <feSpecularLighting in="relevo" surfaceScale="2.6" specularConstant=".8" specularExponent="22" lighting-color="#fff" result="brilho"><feDistantLight azimuth="235" elevation="60"/></feSpecularLighting>
  <feComposite in="SourceGraphic" in2="luz" operator="arithmetic" k1=".7" k2=".38" result="sombreado"/>
  <feComposite in="brilho" in2="SourceAlpha" operator="in" result="brilho2"/>
  <feComposite in="sombreado" in2="brilho2" operator="arithmetic" k2="1" k3=".55" result="junto"/>
  <feComposite in="junto" in2="SourceAlpha" operator="in"/>
</filter></defs>`;
const i3d = forma => `<svg class="i3d" viewBox="0 0 24 24" aria-hidden="true">${MASSA}<g fill="currentColor" filter="url(#massa)">${forma}</g></svg>`;

export const ICONES = {
  casa: i3d('<path d="M12 2.6c.5 0 1 .2 1.4.5l7.8 6.6c.9.8.4 2.3-.8 2.3H20v7.4a2.6 2.6 0 0 1-2.6 2.6H15v-5.2a1.4 1.4 0 0 0-1.4-1.4h-3.2A1.4 1.4 0 0 0 9 16.8V22H6.6A2.6 2.6 0 0 1 4 19.4V12h-.4c-1.2 0-1.7-1.5-.8-2.3l7.8-6.6c.4-.3.9-.5 1.4-.5z"/>'),
  lista: i3d('<circle cx="4.6" cy="6" r="2.4"/><circle cx="4.6" cy="12" r="2.4"/><circle cx="4.6" cy="18" r="2.4"/><rect x="8.6" y="4.1" width="13.4" height="3.8" rx="1.9"/><rect x="8.6" y="10.1" width="13.4" height="3.8" rx="1.9"/><rect x="8.6" y="16.1" width="13.4" height="3.8" rx="1.9"/>'),
  mais: i3d('<rect x="9.8" y="3.5" width="4.4" height="17" rx="2.2"/><rect x="3.5" y="9.8" width="17" height="4.4" rx="2.2"/>'),
  nota: i3d('<path d="M9.4 4.9 19.2 2.6A1.6 1.6 0 0 1 21.2 4.2V16a3.4 3.4 0 1 1-2.6-3.3V8.1l-7.4 1.8v8.3a3.4 3.4 0 1 1-2.6-3.3V6.5c0-.8.5-1.4 1.2-1.6z"/>'),
  grafico: i3d('<rect x="2.8" y="11.5" width="5" height="10" rx="2.5"/><rect x="9.5" y="6.5" width="5" height="15" rx="2.5"/><rect x="16.2" y="2.5" width="5" height="19" rx="2.5"/>'),
  chave: i3d('<rect x="7.4" y="2.5" width="3.4" height="19" rx="1.7" transform="rotate(8 9.1 12)"/><rect x="13.6" y="2.5" width="3.4" height="19" rx="1.7" transform="rotate(8 15.3 12)"/><rect x="3" y="7" width="18.5" height="3.4" rx="1.7"/><rect x="2.5" y="13.6" width="18.5" height="3.4" rx="1.7"/>'),
  calendario: i3d('<rect x="6" y="1.8" width="3" height="5.4" rx="1.5"/><rect x="15" y="1.8" width="3" height="5.4" rx="1.5"/><path d="M6.4 4.2h11.2A3.9 3.9 0 0 1 21.5 8.1v10A3.9 3.9 0 0 1 17.6 22H6.4a3.9 3.9 0 0 1-3.9-3.9v-10a3.9 3.9 0 0 1 3.9-3.9zM5.5 10.4v7.4c0 .9.7 1.6 1.6 1.6h9.8c.9 0 1.6-.7 1.6-1.6v-7.4z"/><rect x="7.2" y="12" width="3" height="2.6" rx="1"/><rect x="13.8" y="12" width="3" height="2.6" rx="1"/><rect x="7.2" y="15.6" width="3" height="2.4" rx="1"/>'),
  estrela: i3d('<path d="M12 2.3c.6 0 1 .4 1.2 1l1.6 4.9 4.9 1.6c1.2.4 1.2 2 0 2.4l-4.9 1.6-1.6 4.9c-.4 1.2-2 1.2-2.4 0l-1.6-4.9-4.9-1.6c-1.2-.4-1.2-2 0-2.4l4.9-1.6 1.6-4.9c.2-.6.6-1 1.2-1z"/><circle cx="19" cy="19" r="2.2"/>'),
  play: i3d('<path d="M7.2 4.3v15.4a1.3 1.3 0 0 0 2 1.1l12-7.7a1.3 1.3 0 0 0 0-2.2l-12-7.7a1.3 1.3 0 0 0-2 1.1z"/>'),
  voltar: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
};

// Avatar FIXO de cada pessoa (não tem botão para trocar).
// Para alguém novo: põe a imagem em img/ e acrescenta uma linha em POR_NOME com o nome do cadastro.
// No 1º login com esse nome, o avatar fica gravado no cadastro (user_metadata.avatar_fixo)
// e depois não muda mais, mesmo se a pessoa trocar o nome.
export const AVATARES = { leonardo: '우준', julia: '주연', song: '송집사님', mingon: '김민곤', jiwon: '오지원' };
const ARQUIVOS = { leonardo: 'leonardo.webp', julia: 'julia.webp', song: 'song.webp', mingon: 'mingon.webp', jiwon: 'jiwon.webp' };
const POR_NOME = [[/우준|leonardo/i, 'leonardo'], [/주연|julia|줄리아/i, 'julia'], [/송\s*집사|john/i, 'song'], [/민곤|mingon/i, 'mingon'], [/지원|jiwon|diana/i, 'jiwon']];
// Ao trocar uma imagem de avatar, mude esta versão: o celular baixa a nova em vez de usar a guardada.
const VERSAO_AVATAR = '2026-12-13b';
const peloNome = user => POR_NOME.find(([re]) => re.test(String(user?.user_metadata?.nome ?? '')))?.[1] ?? null;
export function avatarDe(user) {
  const fixo = user?.user_metadata?.avatar_fixo;
  return fixo && ARQUIVOS[fixo] ? fixo : peloNome(user);
}
// Grava o avatar no cadastro na primeira vez que a pessoa entra (depois fica fixo)
export async function fixarAvatar(supabase, user) {
  if (!user || (user.user_metadata?.avatar_fixo && ARQUIVOS[user.user_metadata.avatar_fixo])) return;
  const chave = peloNome(user);
  if (chave) await supabase.auth.updateUser({ data: { avatar_fixo: chave } });
}
// Tema de cores: user_metadata.tema; se não tiver, segue o avatar (Leonardo → azul).
export function temaDe(user) {
  const t = user?.user_metadata?.tema;
  if (t === 'azul' || t === 'creme') return t;
  return ['leonardo', 'song', 'mingon'].includes(avatarDe(user)) ? 'azul' : 'creme';
}
export function aplicarTema(user) {
  const azul = temaDe(user) === 'azul';
  document.body.classList.toggle('tema-azul', azul);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', azul ? '#b8c5d2' : '#f4ebdf');
}
export function imgAvatar(chave, classe = 'avatar') {
  return chave ? `<img class="${classe} av-${chave}" src="img/${ARQUIVOS[chave]}?v=${VERSAO_AVATAR}" alt="${AVATARES[chave]}">`
    : `<span class="${classe} sem">${ICONES.nota}</span>`;
}

// Ondas do cartão de destaque (como na referência)
export const ONDAS = `<svg viewBox="0 0 400 120" preserveAspectRatio="none" height="110">
  <path d="M0 60 C80 20 150 30 220 55 S340 80 400 45 V120 H0Z" fill="#d6e3e8"/>
  <path d="M0 90 C90 60 170 70 250 85 S350 95 400 75 V120 H0Z" fill="#c4dcc8"/></svg>`;

// YouTube de uma música: o link salvo; se não tiver, a busca no YouTube pelo nome + artista
export function linkYouTube(m) {
  if (m?.youtube) return m.youtube;
  return 'https://www.youtube.com/results?search_query=' + encodeURIComponent([m?.titulo, m?.artista].filter(Boolean).join(' '));
}
export const ICONE_YT = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="4.5" width="21" height="15" rx="5" fill="currentColor"/><path d="M10 8.6v6.8l5.8-3.4z" fill="#fff"/></svg>';

// Data de hoje no fuso do aparelho, como 'YYYY-MM-DD'
export function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function carregando(el) {
  el.innerHTML = '<p class="vazio">불러오는 중...</p>';
}

export function falhou(el, erro) {
  console.error(erro);
  el.innerHTML = `<p class="erro">문제가 생겼어요: ${esc(erro.message ?? erro)}</p>`;
}
