import { listar } from '../db.js';
import { buscarMusicas, historicoDaMusica, formatarData, formatarDataCurta, porMes, nomeDoMes } from '../logic.js';
import { esc, ICONES, carregando, falhou, linkYouTube, ICONE_YT } from '../ui.js';

export const ETIQUETAS = ['경배', '선포', '감사', '회개', '부활절', '성탄절', '빠른곡', '느린곡'];
const COR = ['p', 's', 'a'];
export const corDaEtiqueta = e => COR[Math.max(0, ETIQUETAS.indexOf(e)) % 3];

let termo = '';
let etiqueta = null;
let modo = 'abc'; // 'abc' = 가나다순, 'mes' = 월별

function htmlPorMes(musicas, contis, itens) {
  const meses = porMes(musicas, contis, itens);
  if (!meses.length) return '<p class="vazio">콘티를 저장하면 달마다 부른 곡이 여기에 모여요 🌱</p>';
  const curta = formatarDataCurta;
  return meses.map(m => `
    <h2 style="margin-bottom:2px">${nomeDoMes(m.chave)}</h2>
    <p class="sub" style="margin:0 0 12px">콘티 ${m.contis}개 · 곡 ${m.musicas.length}개</p>
    <div class="lista">
      ${m.musicas.map(r => `
        <a class="linha" href="#/musica/${r.musica.id}">
          <div class="icone peq ${r.vezes > 1 ? 'p' : 's'}" style="font-weight:600;font-size:15px">${r.vezes}회</div>
          <div><div class="titulo">${esc(r.musica.titulo)}</div>
            <div class="info">${r.datas.map(curta).join(' · ')}</div></div>
        </a>`).join('')}
    </div>`).join('');
}

export async function render(el) {
  carregando(el);
  let musicas, contis, itens;
  try {
    [musicas, contis, itens] = await Promise.all([listar('musicas', 'titulo'), listar('contis'), listar('conti_itens', 'ordem')]);
  } catch (e) { return falhou(el, e); }

  el.innerHTML = `
    <h1>곡</h1>
    <p class="sub">우리 팀 곡 ${musicas.length}개</p>
    <div class="abas">
      <button data-modo="abc" class="${modo === 'abc' ? 'on' : ''}">가나다순</button>
      <button data-modo="mes" class="${modo === 'mes' ? 'on' : ''}">월별</button>
    </div>
    ${modo === 'mes' ? `<div id="meses">${htmlPorMes(musicas, contis, itens)}</div>` : `
    <input id="busca" type="search" placeholder="🔍 곡 이름이나 아티스트" value="${esc(termo)}">
    <div class="chips" style="margin:16px 0 22px">
      <button class="chip ${etiqueta ? 'off' : ''}" data-e="">전체</button>
      <button class="chip ${etiqueta === '찬송가' ? 'a' : 'off'}" data-e="찬송가">찬송가</button>
      ${ETIQUETAS.map(e => `<button class="chip ${etiqueta === e ? corDaEtiqueta(e) : 'off'}" data-e="${e}">${e}</button>`).join('')}
    </div>
    <div class="lista" id="lista"></div>
    <a class="botao verde" href="#/musica/nova">+ 새 곡</a>`}`;

  el.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { modo = b.dataset.modo; render(el); });
  if (modo === 'mes') return;

  const lista = el.querySelector('#lista');
  const desenhar = () => {
    const achadas = buscarMusicas(musicas, termo, etiqueta);
    if (!achadas.length) {
      lista.innerHTML = `<p class="vazio">${musicas.length ? '찾는 곡이 없어요' : '아직 곡이 없어요. 아래 “새 곡”으로 시작해요 🌱'}</p>`;
      return;
    }
    lista.innerHTML = achadas.map(m => {
      const h = historicoDaMusica(m.id, contis, itens);
      const cor = corDaEtiqueta((m.etiquetas ?? [])[0]);
      return `<a class="linha" href="#/musica/${m.id}">
        <div class="icone peq ${cor}">${ICONES.nota}</div>
        <div><div class="titulo">${esc(m.titulo)}</div>
          <div class="info">${esc([m.artista, m.tom_original && `원키 ${m.tom_original}`].filter(Boolean).join(' · ')) || '&nbsp;'}</div></div>
        <div class="fim">${h.length ? `${h.length}회<br>${formatarData(h[0].data)}` : '안 부름'}</div>
        <span class="yt-mini" role="link" tabindex="0" data-yt="${esc(linkYouTube(m))}" aria-label="YouTube에서 듣기">${ICONE_YT}</span>
      </a>`;
    }).join('');
  };
  desenhar();
  // Botão vermelho da linha: abre o YouTube sem entrar na página da música
  lista.addEventListener('click', e => {
    const yt = e.target.closest('[data-yt]');
    if (!yt) return;
    e.preventDefault(); e.stopPropagation();
    window.open(yt.dataset.yt, '_blank', 'noopener');
  });

  el.querySelector('#busca').oninput = e => { termo = e.target.value; desenhar(); };
  el.querySelectorAll('.chip').forEach(b => b.onclick = () => { etiqueta = b.dataset.e || null; render(el); });
}
