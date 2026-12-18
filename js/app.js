import { supabase } from './db.js';
import { acharRota } from './logic.js';
import { esc, ICONES, avatarDe, imgAvatar, aplicarTema, fixarAvatar } from './ui.js';

const app = document.getElementById('app');
const menu = document.getElementById('menu');

// Veio de um convite ou de "esqueci a senha"? Então precisa criar a senha.
let precisaSenha = /type=(invite|recovery)/.test(location.hash);

const ITENS_MENU = [
  ['#/', 'home', ICONES.casa, '홈'],
  ['#/calendario', 'calendario', ICONES.calendario, '달력'],
  ['#/contis', 'contis', ICONES.lista, '콘티'],
  ['#/conti/novo', 'mais', ICONES.mais, ''],
  ['#/musicas', 'musicas', ICONES.nota, '곡'],
  ['#/codigo', 'codigo', ICONES.chave, '코드'],
  ['#/stats', 'stats', ICONES.grafico, '통계'],
];

function desenharMenu(tela, user) {
  menu.hidden = false;
  const nome = user?.user_metadata?.nome;
  menu.innerHTML = `<div class="menu-topo">${imgAvatar(avatarDe(user), 'avatar grande')}<span>${nome ? esc(nome) + '님' : '헤세드 찬양팀'}</span></div>` + ITENS_MENU.map(([href, nome, icone, texto]) => {
    const classe = nome === 'mais' ? 'mais' : (tela === nome || (nome === 'musicas' && tela === 'musica') ? 'ativo' : '');
    return `<a href="${href}" class="${classe}" aria-label="${texto || '새 콘티'}">${icone}${`<span>${texto || '새 콘티'}</span>`}</a>`;
  }).join('');
}

function telaLogin() {
  menu.hidden = true;
  aplicarTema(null);
  app.innerHTML = `
    <section class="login">
      <div class="marca">${ICONES.nota}</div>
      <h1>헤세드 찬양팀</h1>
      <p class="sub">콘티와 악보를 한 곳에</p>
      <form id="f">
        <label for="email">이메일</label>
        <input id="email" type="email" autocomplete="username" required>
        <label for="senha">비밀번호</label>
        <input id="senha" type="password" autocomplete="current-password" required>
        <button class="botao verde" type="submit">로그인</button>
        <p class="erro" id="erro"></p>
      </form>
      <button class="sair" style="position:static;margin-top:8px" id="esqueci">비밀번호를 잊으셨나요?</button>
    </section>`;
  const erro = app.querySelector('#erro');
  // Link de convite / "esqueci a senha" vencido ou já usado: o Supabase volta com #error=... na URL
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('error') || h.get('error_code')) {
    erro.textContent = h.get('error_code') === 'otp_expired'
      ? '링크가 만료됐거나 이미 사용됐어요. 아래 "비밀번호를 잊으셨나요?"를 다시 눌러 주세요'
      : '링크를 열지 못했어요. "비밀번호를 잊으셨나요?"를 다시 눌러 주세요';
    history.replaceState(null, '', location.pathname);
  }
  app.querySelector('#f').onsubmit = async e => {
    e.preventDefault();
    erro.textContent = '';
    const { error } = await supabase.auth.signInWithPassword({
      email: app.querySelector('#email').value.trim(),
      password: app.querySelector('#senha').value,
    });
    if (error) erro.textContent = '이메일 또는 비밀번호가 틀렸습니다';
  };
  app.querySelector('#esqueci').onclick = async () => {
    const email = app.querySelector('#email').value.trim();
    if (!email) { erro.textContent = '위에 이메일을 먼저 입력해 주세요'; return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    erro.textContent = error ? '보내지 못했어요. 잠시 후 다시 해 주세요' : '비밀번호 설정 메일을 보냈어요';
  };
}

function telaCriarSenha() {
  menu.hidden = true;
  app.innerHTML = `
    <section class="login">
      <div class="marca">${ICONES.nota}</div>
      <h1>비밀번호 만들기</h1>
      <p class="sub">앞으로 이 비밀번호로 로그인해요</p>
      <form id="f">
        <label for="s1">새 비밀번호 (8자 이상)</label>
        <input id="s1" type="password" autocomplete="new-password" minlength="8" required>
        <label for="s2">한 번 더</label>
        <input id="s2" type="password" autocomplete="new-password" minlength="8" required>
        <button class="botao verde" type="submit">저장</button>
        <p class="erro" id="erro"></p>
      </form>
    </section>`;
  app.querySelector('#f').onsubmit = async e => {
    e.preventDefault();
    const s1 = app.querySelector('#s1').value, s2 = app.querySelector('#s2').value;
    const erro = app.querySelector('#erro');
    if (s1 !== s2) { erro.textContent = '두 비밀번호가 달라요'; return; }
    const { error } = await supabase.auth.updateUser({ password: s1 });
    if (error) { erro.textContent = '저장하지 못했어요: ' + esc(error.message); return; }
    precisaSenha = false;
    location.hash = '#/';
    abrir();
  };
}

async function abrir() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return telaLogin();
  if (precisaSenha) return telaCriarSenha();

  const { tela, params } = acharRota(location.hash);
  aplicarTema(session.user);
  fixarAvatar(supabase, session.user);
  desenharMenu(tela, session.user);
  app.innerHTML = `<button class="sair" id="sair">로그아웃</button><div id="tela"></div>`;
  app.querySelector('#sair').onclick = () => supabase.auth.signOut();
  const el = app.querySelector('#tela');
  try {
    const modulo = await import(`./telas/${tela}.js`);
    await modulo.render(el, params);
  } catch (e) {
    console.error(e);
    el.innerHTML = `<p class="erro">화면을 열지 못했어요: ${esc(e.message)}</p>`;
  }
  window.scrollTo(0, 0);
  document.getElementById('rolo')?.scrollTo(0, 0);
}

// Só redesenha quando muda QUEM está logado (não ao renovar a sessão),
// para não apagar um 콘티 que está sendo montado.
let usuarioAtual;
supabase.auth.onAuthStateChange((evento, session) => {
  if (evento === 'PASSWORD_RECOVERY') { precisaSenha = true; setTimeout(abrir, 0); return; }
  const id = session?.user?.id ?? null;
  if (usuarioAtual === undefined) { usuarioAtual = id; return; }
  if (id !== usuarioAtual) { usuarioAtual = id; setTimeout(abrir, 0); }
});
window.addEventListener('hashchange', () => { if (!/access_token=/.test(location.hash)) abrir(); });

// Links com data-escolha="<id do 콘티>": abrem a janelinha 악보 / YouTube em vez de ir direto ao 악보
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-escolha]');
  if (!a) return;
  e.preventDefault();
  const { abrirEscolhaConti } = await import('./escolha-conti.js');
  abrirEscolhaConti(a.dataset.escolha);
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
abrir();
