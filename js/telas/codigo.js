// Aba 코드: escolhe um tom e vê as músicas que já foram cantadas nele.
import { listar } from '../db.js';
import { TONS, cantadasNoTom, contagemPorTom, normalizarTom, formatarData } from '../logic.js';
import { esc, carregando, falhou } from '../ui.js';

let escolhido = null; // fica guardado enquanto o app está aberto

const mostrar = t => t.replace('b', '♭').replace('#', '♯');

export async function render(el) {
  carregando(el);
  let musicas, contis, itens;
  try {
    [musicas, contis, itens] = await Promise.all([listar('musicas', 'titulo'), listar('contis'), listar('conti_itens', 'ordem')]);
  } catch (e) { return falhou(el, e); }

  const n = contagemPorTom(musicas, contis, itens);
  if (!escolhido) escolhido = TONS.reduce((a, b) => (n[b] > n[a] ? b : a), TONS[0]); // começa no tom mais usado

  const lista = cantadasNoTom(escolhido, musicas, contis, itens);
  const cantadas = new Set(lista.map(r => r.musica.id));
  const doOriginal = musicas.filter(m => normalizarTom(m.tom_original) === escolhido && !cantadas.has(m.id));

  el.innerHTML = `
    <h1>코드</h1>
    <p class="sub">키를 고르면 그 키로 부른 곡이 나와요</p>
    <div class="tons">
      ${TONS.map(t => `<button data-t="${t}" class="${t === escolhido ? 'on' : ''} ${n[t] ? '' : 'nada'}">
        <b>${mostrar(t)}</b><small>${n[t] || '–'}</small></button>`).join('')}
    </div>

    <h2>${mostrar(escolhido)} 키로 부른 곡 <span class="sub" style="font-weight:400">${lista.length}곡</span></h2>
    <div class="lista">
      ${lista.length ? lista.map(r => `
        <a class="linha" href="#/musica/${r.musica.id}">
          <div class="icone peq ${r.vezes > 1 ? 'p' : 's'}" style="font-weight:600;font-size:15px">${r.vezes}회</div>
          <div><div class="titulo">${esc(r.musica.titulo)}</div>
            <div class="info">${r.datas.slice(0, 4).map(formatarData).join(' · ')}${r.datas.length > 4 ? ' …' : ''}
              ${r.modulacoes.length ? `<br>전조 ${esc(r.modulacoes.map(mostrar).join(', '))}` : ''}</div></div>
        </a>`).join('') : `<p class="vazio">아직 ${mostrar(escolhido)} 키로 부른 곡이 없어요</p>`}
    </div>

    ${doOriginal.length ? `
    <h2>원키가 ${mostrar(escolhido)}인 곡 <span class="sub" style="font-weight:400">이 키로는 아직 안 부름</span></h2>
    <div class="lista">
      ${doOriginal.map(m => `
        <a class="linha" href="#/musica/${m.id}">
          <div class="icone peq a" style="font-weight:600;font-size:15px">${mostrar(escolhido)}</div>
          <div><div class="titulo">${esc(m.titulo)}</div><div class="info">${esc(m.artista ?? '') || '&nbsp;'}</div></div>
        </a>`).join('')}
    </div>` : ''}`;

  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { escolhido = b.dataset.t; render(el); });
}
