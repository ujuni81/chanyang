// 홈: o 콘티 do próximo domingo já agendado.
import { supabase, listar, usuarioId } from '../db.js';
import { podeEditar, proximoConti, proximoDomingo, diasEntre, formatarData, versiculoDoDia } from '../logic.js';
import { esc, ONDAS, hojeISO, carregando, falhou } from '../ui.js';

export async function render(el) {
  carregando(el);
  let contis, itens, musicas, nome = '', eu = null;
  try {
    [contis, itens, musicas] = await Promise.all([listar('contis', 'data'), listar('conti_itens', 'ordem'), listar('musicas', 'titulo')]);
    // O nome fica no cadastro de login (user_metadata.nome), não no código
    const { data } = await supabase.auth.getUser();
    nome = data?.user?.user_metadata?.nome ?? '';
    eu = data?.user?.id ?? await usuarioId();
  } catch (e) { return falhou(el, e); }

  const hoje = hojeISO();
  const c = proximoConti(contis, hoje);
  const porMusica = new Map(musicas.map(m => [m.id, m]));

  const quando = d => {
    const n = diasEntre(hoje, d);
    return n === 0 ? '오늘' : n === 1 ? '내일' : `${n}일 후`;
  };

  let html;
  if (c) {
    const doConti = itens.filter(i => i.conti_id === c.id).sort((a, b) => a.ordem - b.ordem);
    html = `
      <div class="destaque" id="abrir">
        <div class="titulo">${formatarData(c.data)} 주일</div>
        <div class="info">${quando(c.data)} · ${esc(c.inducer ?? '인도자 없음')}${c.obs ? ' · ' + esc(c.obs) : ''}</div>
        <div class="sol"></div>
        ${ONDAS}
      </div>
      <h2>찬양 순서</h2>
      <div class="lista">
        ${doConti.map((i, n) => {
          const m = porMusica.get(i.musica_id);
          return `<a class="linha" href="#/musica/${i.musica_id}">
            <div class="icone peq s" style="font-weight:600">${n + 1}</div>
            <div style="min-width:0"><div class="titulo">${esc(m?.titulo ?? '(삭제된 곡)')}</div>
              <div class="info">${esc(m?.artista ?? '') || '&nbsp;'}</div></div>
            <div class="fim" style="font-size:18px;font-weight:600;color:var(--texto)">${esc(i.tom ?? '')}</div>
          </a>`;
        }).join('') || '<p class="vazio">아직 곡이 없어요</p>'}
      </div>
      <div style="display:flex;gap:10px">
        <a class="botao verde" href="#/conti/${c.id}/ver">악보 보기</a>
        ${podeEditar(c, eu) ? `<a class="botao" href="#/conti/${c.id}/editar" style="background:var(--cartao)">편집</a>` : ''}
      </div>`;
  } else {
    html = `
      <div class="cartao">
        <p class="vazio" style="padding:18px 10px 4px">${formatarData(proximoDomingo(hoje))} 주일 콘티가 아직 없어요 🌱</p>
        <a class="botao verde" href="#/conti/novo">+ 콘티 만들기</a>
      </div>`;
  }

  const v = versiculoDoDia(hoje);
  el.innerHTML = `
    <h1>${nome ? `${esc(nome)}, ` : ''}안녕하세요</h1>
    <p class="sub">오늘도 찬양으로 주님의 이름을 높입시다 🙌</p>
    <div class="cartao versiculo">
      <p>“${esc(v.texto)}”</p>
      <span>${esc(v.ref)}</span>
    </div>
    <h2>다음 주일</h2>
    ${html}`;
  el.querySelector('#abrir')?.addEventListener('click', () => { location.hash = `#/conti/${c.id}/ver`; });
}
