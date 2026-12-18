// 통계: o que a equipe canta, quem lidera, quais tons, o que está esquecido.
import { listar } from '../db.js';
import { filtrarPeriodo, maisTocadas, esquecidas, contarInducers, contarTons, formatarData } from '../logic.js';
import { esc, hojeISO, carregando, falhou } from '../ui.js';

let periodo = 'tudo';
const PERIODOS = [['tudo', '전체'], ['ano', '최근 1년'], ['esteAno', '올해']];
const mostrarTom = t => t.replace('b', '♭').replace('#', '♯');

// Barras horizontais: nome · barra · número (o número garante que não depende só da cor)
function barras(linhas, { href, titulo } = {}) {
  if (!linhas.length) return '<p class="vazio">자료가 없어요</p>';
  const max = Math.max(...linhas.map(l => l.valor));
  return `<div class="barras">${linhas.map(l => {
    const abre = href ? `a href="${href(l)}"` : 'div';
    return `<${abre} class="barra" title="${esc(titulo ? titulo(l) : `${l.nome}: ${l.valor}`)}">
      <span class="nome">${esc(l.nome)}</span>
      <span class="trilho"><span class="valor" style="width:${Math.max(4, (l.valor / max) * 100)}%"></span></span>
      <span class="num">${l.valor}</span>
    </${href ? 'a' : 'div'}>`;
  }).join('')}</div>`;
}

export async function render(el) {
  carregando(el);
  let musicas, todosContis, todosItens;
  try {
    [musicas, todosContis, todosItens] = await Promise.all([listar('musicas', 'titulo'), listar('contis', 'data'), listar('conti_itens', 'ordem')]);
  } catch (e) { return falhou(el, e); }

  const hoje = hojeISO();
  const { contis, itens } = filtrarPeriodo(periodo, todosContis, todosItens, hoje);
  const top = maisTocadas(musicas, contis, itens, 10);
  const lideres = contarInducers(contis);
  const tons = contarTons(itens);
  const comTom = itens.filter(i => i.tom).length;
  // Esquecidas: só as que já foram cantadas alguma vez, há mais de 6 meses
  const velhas = esquecidas(musicas, todosContis.filter(c => c.data <= hoje), todosItens, hoje, 180)
    .filter(x => x.ultimaData).slice(0, 10);
  const diferentes = new Set(itens.map(i => i.musica_id)).size;
  const desde = contis.length ? formatarData(contis.map(c => String(c.data)).sort()[0]) : '-';

  el.innerHTML = `
    <h1>통계</h1>
    <p class="sub">${desde} 부터 · 주일 ${contis.length}번</p>
    <div class="abas">${PERIODOS.map(([k, t]) => `<button data-p="${k}" class="${k === periodo ? 'on' : ''}">${t}</button>`).join('')}</div>

    <div class="kpis">
      <div class="kpi"><b>${contis.length}</b><span>주일</span></div>
      <div class="kpi"><b>${diferentes}</b><span>부른 곡</span></div>
      <div class="kpi"><b>${lideres.filter(l => l.nome !== '미정').length}</b><span>인도자</span></div>
    </div>

    <h2>많이 부른 곡 TOP ${top.length}</h2>
    ${barras(top.map(t => ({ nome: t.musica.titulo, valor: t.vezes, id: t.musica.id })),
      { href: l => `#/musica/${l.id}`, titulo: l => `${l.nome}: ${l.valor}번` })}

    <h2>인도자</h2>
    ${barras(lideres.map(l => ({ nome: l.nome, valor: l.vezes })), { titulo: l => `${l.nome}: 주일 ${l.valor}번` })}

    <h2>많이 쓴 키 <span class="sub" style="font-weight:400">키 적힌 곡 ${comTom}/${itens.length}</span></h2>
    ${barras(tons.map(t => ({ nome: mostrarTom(t.tom), valor: t.vezes })), { href: () => '#/codigo', titulo: l => `${l.nome} 키: ${l.valor}번` })}

    <h2>오래 안 부른 곡 <span class="sub" style="font-weight:400">6개월 넘게</span></h2>
    <div class="lista">
      ${velhas.length ? velhas.map(v => `
        <a class="linha" href="#/musica/${v.musica.id}">
          <div class="icone peq a" style="font-size:12px;font-weight:600">${Math.floor(v.diasSem / 30)}개월</div>
          <div><div class="titulo">${esc(v.musica.titulo)}</div><div class="info">마지막 ${formatarData(v.ultimaData)}</div></div>
        </a>`).join('') : '<p class="vazio">없어요 👍</p>'}
    </div>`;

  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { periodo = b.dataset.p; render(el); });
}
