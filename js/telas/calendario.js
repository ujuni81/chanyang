// Aba 달력: calendário mês a mês com a escala do 인도자 e as datas especiais.
// Todos veem; só os admins (Leonardo e Julia) mudam. A regra de verdade está no banco (agenda + admins).
import { supabase, listar, salvar, apagar, usuarioId } from '../db.js';
import {
  gradeDoMes, somarMes, nomeDoMes, eventosDoDia, inducerDoDia, estaDeFolga, rotuloEvento,
  TIPOS_AGENDA, formatarData, ehDomingo,
} from '../logic.js';
import { esc, hojeISO, carregando, falhou } from '../ui.js';

let mes = null;        // 'YYYY-MM' (fica guardado enquanto o app está aberto)
let escolhido = null;  // dia aberto embaixo do calendário

const SEMANA = ['일', '월', '화', '수', '목', '금', '토'];

export async function render(el) {
  carregando(el);
  let agenda, contis, admin = false;
  try {
    const eu = await usuarioId();
    const [a, c, ad] = await Promise.all([
      supabase.from('agenda').select('*').order('data'),
      listar('contis', 'data'),
      supabase.from('admins').select('user_id').eq('user_id', eu),
    ]);
    if (a.error) {
      // Tabela ainda não criada no banco
      if (/agenda/.test(a.error.message)) {
        el.innerHTML = `<h1>달력</h1><div class="cartao"><p class="vazio">달력을 준비하고 있어요 🌱<br><small>(관리자: 데이터베이스 업데이트 필요)</small></p></div>`;
        return;
      }
      throw a.error;
    }
    agenda = a.data; contis = c; admin = !ad.error && ad.data.length > 0;
  } catch (e) { return falhou(el, e); }

  const hoje = hojeISO();
  if (!mes) mes = hoje.slice(0, 7);
  if (!escolhido || escolhido.slice(0, 7) !== mes) escolhido = mes === hoje.slice(0, 7) ? hoje : `${mes}-01`;

  const contiDoDia = iso => contis.find(c => String(c.data).slice(0, 10) === iso);
  const nomes = [...new Set([
    ...contis.map(c => (c.inducer ?? '').trim()),
    ...agenda.filter(e => e.tipo === 'inducer' || e.tipo === 'folga').map(e => (e.pessoa ?? '').trim()),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));

  function desenhar() {
    const [ano, m] = mes.split('-').map(Number);
    const grade = gradeDoMes(ano, m);
    el.innerHTML = `
      <h1>달력</h1>
      <p class="sub">인도자 순서와 특별한 날</p>
      <div class="cal-topo">
        <button class="voltar" data-mes="-1" aria-label="이전 달">‹</button>
        <b>${nomeDoMes(mes)}</b>
        <button class="voltar" data-mes="1" aria-label="다음 달">›</button>
      </div>
      <div class="cal cartao">
        ${SEMANA.map((s, i) => `<div class="cal-sem ${i === 0 ? 'dom' : ''}">${s}</div>`).join('')}
        ${grade.flat().map(iso => {
          if (!iso) return '<div></div>';
          const ind = inducerDoDia(iso, agenda, contis);
          const ev = eventosDoDia(iso, agenda);
          const cls = ['cal-dia', ehDomingo(iso) ? 'dom' : '', iso === hoje ? 'hoje' : '', iso === escolhido ? 'on' : ''].join(' ');
          return `<button class="${cls}" data-dia="${iso}">
            <span class="n">${Number(iso.slice(8))}</span>
            ${ind ? `<span class="quem">${esc(ind.nome.split(/\s+/)[0])}</span>` : ''}
            ${ev.length ? `<span class="pontos-ev">${ev.slice(0, 3).map(e => `<i class="${TIPOS_AGENDA[e.tipo]?.cor ?? ''}"></i>`).join('')}</span>` : ''}
            ${contiDoDia(iso) ? '<span class="tem-conti">♪</span>' : ''}
          </button>`;
        }).join('')}
      </div>
      <div class="legenda">${Object.values(TIPOS_AGENDA).map(t => `<span><i class="${t.cor}"></i>${t.nome}</span>`).join('')}<span>♪ 콘티</span></div>
      <div id="painel"></div>`;

    el.querySelectorAll('[data-mes]').forEach(b => b.onclick = () => { mes = somarMes(mes, Number(b.dataset.mes)); escolhido = null; render(el); });
    el.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => { escolhido = b.dataset.dia; desenhar(); });
    desenharPainel(el.querySelector('#painel'));
  }

  function desenharPainel(p) {
    const iso = escolhido;
    const ind = inducerDoDia(iso, agenda, contis);
    const escala = agenda.find(e => e.tipo === 'inducer' && String(e.data).slice(0, 10) === iso);
    const ev = eventosDoDia(iso, agenda);
    const conti = contiDoDia(iso);
    const domingo = ehDomingo(iso);
    const folga = ind && estaDeFolga(ind.nome, iso, agenda);

    p.innerHTML = `
      <h2>${formatarData(iso)} (${SEMANA[new Date(iso + 'T12:00:00Z').getUTCDay()]})</h2>
      <div class="lista">
        ${domingo || ind ? `
        <div class="cartao">
          <div style="display:flex;align-items:center;gap:12px">
            <div class="icone peq s">🎤</div>
            <div style="flex:1;min-width:0"><div class="titulo" style="font-weight:500">인도자: ${ind ? esc(ind.nome) : '<span style="color:var(--suave)">미정</span>'}</div>
              <div class="info" style="color:var(--suave);font-size:13px">${ind?.deConti ? '콘티에 저장됨' : ind ? '순서표' : '아직 안 정했어요'}</div></div>
          </div>
          ${folga ? '<p class="erro" style="margin:10px 0 0">⚠️ 이날 불참으로 표시돼 있어요</p>' : ''}
          ${admin && !ind?.deConti ? `
          <form id="fInd" style="display:flex;gap:8px;margin-top:12px">
            <input id="ind" list="nomes" value="${esc(escala?.pessoa ?? '')}" placeholder="이름" style="flex:1;min-width:0">
            <button class="chip s" type="submit">저장</button>
          </form>` : ''}
          ${admin && ind?.deConti ? '<p class="info" style="color:var(--suave);font-size:13px;margin:10px 0 0">콘티를 만든 사람이 인도자예요</p>' : ''}
        </div>` : ''}
        ${conti ? `<a class="linha" href="#/conti/${conti.id}/ver" data-escolha="${conti.id}"><div class="icone peq a">♪</div>
          <div><div class="titulo">콘티 보기</div><div class="info">${esc(conti.obs ?? '') || '악보 보기'}</div></div></a>`
          : domingo && iso >= hoje ? `<a class="linha" href="#/conti/novo?data=${iso}"><div class="icone peq a">+</div>
          <div><div class="titulo">이날 콘티 만들기</div><div class="info">${ind ? esc(ind.nome) + ' 인도' : ''}</div></div></a>` : ''}
        ${ev.map(e => `
          <div class="linha">
            <div class="icone peq ${TIPOS_AGENDA[e.tipo]?.cor === 'off' ? '' : TIPOS_AGENDA[e.tipo]?.cor ?? ''}">${TIPOS_AGENDA[e.tipo]?.emoji ?? '•'}</div>
            <div style="min-width:0"><div class="titulo">${esc(rotuloEvento(e))}</div>
              <div class="info">${esc(TIPOS_AGENDA[e.tipo]?.nome ?? '')}${e.hora ? ' · ' + esc(e.hora) : ''}${e.obs ? ' · ' + esc(e.obs) : ''}</div></div>
            ${admin ? `<button class="chip off fim" data-apagar="${e.id}" style="color:#b4553c">삭제</button>` : ''}
          </div>`).join('')}
        ${!ev.length && !domingo && !ind ? '<p class="vazio" style="padding:8px">일정이 없어요</p>' : ''}
      </div>
      ${admin ? `
      <button class="botao" id="addBtn" style="background:var(--cartao)">+ 특별한 날 추가</button>
      <form class="cartao" id="fEv" hidden style="margin-top:16px">
        <label for="tipo" style="margin-top:0">종류</label>
        <select id="tipo">${Object.entries(TIPOS_AGENDA).map(([k, t]) => `<option value="${k}">${t.emoji} ${t.nome}</option>`).join('')}</select>
        <div id="campoTitulo"><label for="titulo">제목</label><input id="titulo" placeholder="예: 성찬 예배, 성탄 연습"></div>
        <div id="campoPessoa" hidden><label for="pessoa">이름</label><input id="pessoa" list="nomes"></div>
        <div id="campoHora"><label for="hora">시간 (선택)</label><input id="hora" type="time"></div>
        <label for="obs">메모 (선택)</label><input id="obs">
        <p class="info" id="dicaAniv" hidden style="color:var(--suave);font-size:13px;margin:10px 0 0">🎂 생일은 매년 이날 표시돼요</p>
        <div style="display:flex;gap:10px">
          <button class="botao verde" type="submit">추가</button>
          <button class="botao" type="button" id="cancelar" style="background:var(--cartao)">취소</button>
        </div>
      </form>` : ''}
      <p class="erro" id="erro"></p>
      <datalist id="nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;

    const erro = p.querySelector('#erro');
    const recarregar = () => render(el);

    p.querySelector('#fInd')?.addEventListener('submit', async e => {
      e.preventDefault();
      const nome = p.querySelector('#ind').value.trim();
      try {
        if (!nome && escala) await apagar('agenda', escala.id);
        else if (nome && escala) await salvar('agenda', { id: escala.id, data: iso, tipo: 'inducer', pessoa: nome });
        else if (nome) await salvar('agenda', { data: iso, tipo: 'inducer', pessoa: nome });
        recarregar();
      } catch (err) { erro.textContent = '저장하지 못했어요: ' + err.message; }
    });

    p.querySelectorAll('[data-apagar]').forEach(b => b.onclick = async () => {
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = '정말?'; return; }
      try { await apagar('agenda', b.dataset.apagar); recarregar(); }
      catch (err) { erro.textContent = '삭제하지 못했어요: ' + err.message; }
    });

    const f = p.querySelector('#fEv');
    if (!f) return;
    const ajustar = () => {
      const t = f.querySelector('#tipo').value;
      const comPessoa = t === 'aniversario' || t === 'folga';
      f.querySelector('#campoPessoa').hidden = !comPessoa;
      f.querySelector('#campoTitulo').hidden = comPessoa;
      f.querySelector('#campoHora').hidden = comPessoa;
      f.querySelector('#dicaAniv').hidden = t !== 'aniversario';
    };
    f.querySelector('#tipo').onchange = ajustar;
    p.querySelector('#addBtn').onclick = () => { f.hidden = false; p.querySelector('#addBtn').hidden = true; ajustar(); };
    f.querySelector('#cancelar').onclick = () => { f.hidden = true; p.querySelector('#addBtn').hidden = false; };
    f.onsubmit = async e => {
      e.preventDefault();
      const tipo = f.querySelector('#tipo').value;
      const comPessoa = tipo === 'aniversario' || tipo === 'folga';
      const pessoa = f.querySelector('#pessoa').value.trim();
      const titulo = f.querySelector('#titulo').value.trim();
      if (comPessoa && !pessoa) { erro.textContent = '이름을 넣어 주세요'; return; }
      if (tipo === 'culto' && !titulo) { erro.textContent = '제목을 넣어 주세요'; return; }
      try {
        await salvar('agenda', {
          data: iso, tipo,
          pessoa: comPessoa ? pessoa : null,
          titulo: comPessoa ? null : (titulo || null),
          hora: comPessoa ? null : (f.querySelector('#hora').value || null),
          obs: f.querySelector('#obs').value.trim() || null,
        });
        recarregar();
      } catch (err) { erro.textContent = '저장하지 못했어요: ' + err.message; }
    };
  }

  desenhar();
}
