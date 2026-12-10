import { listar, usuarioId } from '../db.js';
import { formatarData, nomeDoMes, podeEditar } from '../logic.js';
import { esc, carregando, falhou } from '../ui.js';
import { abrirEscolhaConti } from '../escolha-conti.js';

export async function render(el) {
  carregando(el);
  let contis, itens, eu;
  try {
    [contis, itens, eu] = await Promise.all([listar('contis', 'data', false), listar('conti_itens', 'ordem'), usuarioId()]);
  } catch (e) { return falhou(el, e); }

  const qtd = id => new Set(itens.filter(i => i.conti_id === id).map(i => i.musica_id)).size;
  let html = '', mesAtual = '';
  for (const c of contis) {
    const mes = String(c.data).slice(0, 7);
    if (mes !== mesAtual) { mesAtual = mes; html += `<h2>${nomeDoMes(mes)}</h2>`; }
    const [, , dia] = String(c.data).split('-');
    html += `
      <div class="linha" data-ver="${c.id}">
        <div class="icone peq p" style="font-weight:600;font-size:16px">${Number(dia)}</div>
        <div><div class="titulo">${formatarData(c.data)} 주일${c.obs ? ` · ${esc(c.obs)}` : ''}</div>
          <div class="info">${esc(c.inducer ?? '인도자 없음')} · 곡 ${qtd(c.id)}개</div></div>
        ${podeEditar(c, eu) ? `<a class="chip off fim" href="#/conti/${c.id}/editar">편집</a>` : ''}
      </div>`;
  }

  el.innerHTML = `
    <h1>콘티</h1>
    <p class="sub">지금까지 콘티 ${contis.length}개</p>
    <a class="botao verde" href="#/conti/novo" style="margin:0 0 6px">+ 새 콘티</a>
    <div class="lista">${html || '<p class="vazio">아직 콘티가 없어요 🌱</p>'}</div>`;

  el.querySelectorAll('[data-ver]').forEach(l => l.onclick = ev => {
    if (!ev.target.closest('a')) abrirEscolhaConti(l.dataset.ver);
  });
}
