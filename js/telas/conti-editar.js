import { supabase, listar, salvar, apagar, usuarioId } from '../db.js';
import { podeEditar, historicoDaMusica, buscarMusicas, ultimaVez, moverItem, formatarData, proximoDomingo, ehDomingo, PARTES, juntarParte, juntarTom, tonsDoItem, ultimaForma, lerRascunhos, guardarRascunho, apagarRascunho, nomeComNim } from '../logic.js';
import { esc, ir, ICONES, hojeISO, carregando, falhou } from '../ui.js';
import { listaDeTons } from './musica.js';

export async function render(el, { id }) {
  carregando(el);
  let musicas, contis, itens, partituras;
  try {
    [musicas, contis, itens, partituras] = await Promise.all([
      listar('musicas', 'titulo'), listar('contis', 'data'), listar('conti_itens', 'ordem'), listar('partituras')]);
  } catch (e) { return falhou(el, e); }

  const atual = id ? contis.find(c => c.id === id) : null;
  if (id && !atual) return falhou(el, new Error('콘티를 찾을 수 없어요'));
  if (id && !podeEditar(atual, await usuarioId())) {
    el.innerHTML = `
      <button class="voltar" id="voltar" aria-label="뒤로">${ICONES.voltar}</button>
      <h1>콘티 편집</h1>
      <div class="cartao"><p class="vazio">이 콘티는 올린 사람만 편집할 수 있어요 🙏</p>
        <a class="botao verde" href="#/conti/${id}/ver">악보 보기</a></div>`;
    el.querySelector('#voltar').onclick = () => ir('#/contis');
    return;
  }

  // "Última vez" sem contar este próprio 콘티
  // A coluna forma (진행순서) só existe depois da migracao-4; antes disso o campo fica escondido
  const temForma = itens.length > 0 && 'forma' in itens[0];
  const outrosContis = contis.filter(c => c.id !== id);
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const partiturasDe = mid => partituras.filter(p => p.musica_id === mid);
  // Veio do 달력 com a data (#/conti/novo?data=AAAA-MM-DD)?
  const dataPedida = (location.hash.split('?')[1] ?? '').match(/data=(\d{4}-\d{2}-\d{2})/)?.[1];
  // 인도자 = quem cria o 콘티 (decisão do Leonardo, 2026-12-06). O nome vem do login:
  // o mesmo nome da saudação (user_metadata.nome: 우준님 / 주연님; decisão do Leonardo, 2026-12-06).
  const { data: login } = await supabase.auth.getUser();
  const meta = login?.user?.user_metadata ?? {};
  const meuNome = nomeComNim(meta.inducer ?? meta.nome);

  // Veio de um 임시저장 (#/conti/novo?r=ID)? Só existe neste aparelho.
  const ridPedido = id ? null : (location.hash.split('?')[1] ?? '').match(/r=([\w]+)/)?.[1];
  const rascunho = ridPedido ? lerRascunhos(localStorage).find(r => r.rid === ridPedido) : null;
  const idsMusicas = new Set(musicas.map(m => m.id));

  const estado = {
    rid: rascunho?.rid ?? null,
    data: atual?.data ?? rascunho?.data ?? dataPedida ?? proximoDomingo(hojeISO()),
    obs: atual?.obs ?? rascunho?.obs ?? '',
    itens: id ? itens.filter(i => i.conti_id === id).sort((a, b) => a.ordem - b.ordem)
      .map(i => ({ musica_id: i.musica_id, tom: i.tom ?? '', partitura_id: i.partitura_id ?? '', forma: i.forma ?? '' }))
      : (rascunho?.itens ?? []).filter(i => idsMusicas.has(i.musica_id)),
  };

  el.innerHTML = `
    <button class="voltar" id="voltar" aria-label="뒤로">${ICONES.voltar}</button>
    <h1>${id ? '콘티 편집' : '새 콘티'}${rascunho ? ' <span class="chip a" style="font-size:13px;vertical-align:middle">임시저장</span>' : ''}</h1>
    <p class="sub">곡을 고르고 키와 순서를 정해요</p>
    <div class="cartao">
      <label for="data" style="margin-top:0">주일 날짜</label>
      <input id="data" type="date" value="${esc(estado.data)}">
      <p class="erro" id="avisoData" style="margin-top:6px"></p>
      <label for="obs">메모</label>
      <input id="obs" value="${esc(estado.obs)}" placeholder="예: 성찬식 있음">
    </div>
    ${listaDeTons}

    <h2>곡 <span id="qtd"></span></h2>
    <div class="lista" id="itens"></div>

    <div class="cartao" style="margin-top:14px">
      <input id="busca" type="search" placeholder="🔍 곡 추가: 이름으로 찾기">
      <div class="lista" id="resultados" style="margin-top:12px"></div>
      <button class="botao" id="novaBtn" type="button" style="margin-top:14px">+ 새 곡</button>
      <form id="nova" hidden style="margin-top:6px">
        <label for="nTitulo">곡 이름 *</label>
        <input id="nTitulo" required>
        <label for="nArtista">아티스트</label>
        <input id="nArtista" placeholder="예: 마커스 / 찬송가 254장">
        <div style="display:flex;gap:8px">
          <div style="width:90px;flex:none"><label for="nTom">원키</label><input id="nTom" list="tons" placeholder="G"></div>
          <div style="flex:1;min-width:0"><label for="nYoutube">YouTube 링크</label><input id="nYoutube" type="url" placeholder="https://youtu.be/..."></div>
        </div>
        <div style="display:flex;gap:8px">
          <button class="botao" type="button" id="nCancelar" style="background:var(--cartao)">취소</button>
          <button class="botao verde" type="submit" id="nSalvar">추가</button>
        </div>
        <p class="erro" id="nErro"></p>
      </form>
    </div>

    ${id ? '' : `<button class="botao" id="rascunho" type="button" style="margin-bottom:0">📝 임시저장 (이 기기에만)</button>
    <p class="info" style="color:var(--suave);font-size:13px;margin:8px 4px 0">임시저장은 달력·홈에 안 나와요. 콘티 목록에서 이어서 편집해요.</p>`}
    <button class="botao verde" id="salvar">저장</button>
    <p class="erro" id="erro"></p>
    ${rascunho ? '<button class="botao" id="apagarRascunho" style="background:var(--cartao);color:#b4553c">임시저장 삭제</button>' : ''}
    ${id ? '<button class="botao" id="apagar" style="background:var(--cartao);color:#b4553c">콘티 삭제</button>' : ''}`;

  el.querySelector('#voltar').onclick = () => ir('#/contis');
  const campo = s => el.querySelector(s);
  const avisarData = () => {
    campo('#avisoData').textContent = estado.data && !ehDomingo(estado.data) ? '주일이 아니에요. 날짜를 확인해 주세요' : '';
  };
  ['data', 'obs'].forEach(k => campo('#' + k).oninput = e => {
    estado[k] = e.target.value;
    if (k === 'data') avisarData();
  });
  avisarData();

  const textoUltima = mid => {
    const u = ultimaVez(mid, outrosContis, itens);
    return u ? `마지막: ${formatarData(u.data)}${u.tom ? ' · ' + esc(u.tom) : ''}` : '처음 부르는 곡';
  };

  function desenharItens() {
    campo('#qtd').textContent = estado.itens.length ? `(${estado.itens.length})` : '';
    const caixa = campo('#itens');
    if (!estado.itens.length) { caixa.innerHTML = '<p class="vazio">아래에서 곡을 찾아 추가해요</p>'; return; }
    caixa.innerHTML = estado.itens.map((it, n) => {
      const m = porMusica.get(it.musica_id);
      const ps = partiturasDe(it.musica_id);
      return `
      <div class="cartao" style="padding:14px 16px">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="icone peq s" style="font-weight:600">${n + 1}</div>
          <div style="flex:1;min-width:0"><div class="titulo" style="font-weight:500">${esc(m?.titulo ?? '(삭제된 곡)')}</div>
            <div class="info" style="color:var(--suave);font-size:13px">${textoUltima(it.musica_id)}</div></div>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px">
          <input data-tom="${n}" list="tons" value="${esc(it.tom)}" placeholder="키" style="width:80px;flex:none">
          <select data-p="${n}" style="flex:1;min-width:0">
            <option value="">${ps.length ? '악보 자동 선택' : '악보 없음'}</option>
            ${ps.map((p, k) => `<option value="${p.id}" ${p.id === it.partitura_id ? 'selected' : ''}>악보 ${k + 1} · ${esc(p.tom ?? '키 없음')} (${p.tipo === 'pdf' ? 'PDF' : '사진'})</option>`).join('')}
          </select>
        </div>
        <div class="forma" ${temForma ? '' : 'hidden'}>
          <label for="f${n}" style="margin:12px 0 6px">진행순서</label>
          <textarea id="f${n}" data-forma="${n}" rows="${Math.max(2, (it.forma.match(/\n/g) ?? []).length + 1)}" placeholder="예: 1절A 2x, 후렴 1x">${esc(it.forma)}</textarea>
          <div class="chips partes">
            ${tonsDoItem(it.tom).length > 1 ? tonsDoItem(it.tom).map((k, j) => `<button type="button" class="chip" data-tomb="${n}" data-v="${esc(k)}">${esc(k)}:${j ? " 전조" : ""}</button>`).join('') : ''}
            ${PARTES.map(p => `<button type="button" class="chip off" data-parte="${n}" data-v="${esc(p)}">${esc(p)}</button>`).join('')}
            <button type="button" class="chip off" data-parte="${n}" data-v="\n" aria-label="줄바꿈">↵</button>
            ${ultimaForma(it.musica_id, contis, itens, id) && !it.forma ? `<button type="button" class="chip p" data-ultima="${n}">지난 순서</button>` : ''}
          </div>
        </div>
        <div class="chips" style="margin-top:10px;justify-content:flex-end">
          <button class="chip off" data-mover="${n}" data-d="-1" aria-label="위로">↑</button>
          <button class="chip off" data-mover="${n}" data-d="1" aria-label="아래로">↓</button>
          <button class="chip off" data-tirar="${n}" style="color:#b4553c">빼기</button>
        </div>
      </div>`;
    }).join('');
    caixa.querySelectorAll('[data-tom]').forEach(i => i.oninput = () => { estado.itens[i.dataset.tom].tom = i.value.trim(); });
    caixa.querySelectorAll('[data-forma]').forEach(t => t.oninput = () => { estado.itens[t.dataset.forma].forma = t.value; });
    caixa.querySelectorAll('[data-parte]').forEach(b => b.onclick = () => {
      const n = Number(b.dataset.parte), t = caixa.querySelector(`[data-forma="${n}"]`);
      estado.itens[n].forma = b.dataset.v === '\n' ? estado.itens[n].forma.replace(/[ ,]+$/, '') + '\n' : juntarParte(estado.itens[n].forma, b.dataset.v);
      t.value = estado.itens[n].forma;
      t.rows = Math.max(2, (t.value.match(/\n/g) ?? []).length + 1);
      t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    });
    caixa.querySelectorAll('[data-tom]').forEach(i => i.onchange = () => desenharItens());
    caixa.querySelectorAll('[data-tomb]').forEach(b => b.onclick = () => {
      const n = Number(b.dataset.tomb), t = caixa.querySelector(`[data-forma="${n}"]`);
      estado.itens[n].forma = juntarTom(estado.itens[n].forma, b.dataset.v);
      t.value = estado.itens[n].forma;
      t.rows = Math.max(2, (t.value.match(/\n/g) ?? []).length + 1);
      t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    });
    caixa.querySelectorAll('[data-ultima]').forEach(b => b.onclick = () => {
      const n = Number(b.dataset.ultima), u = ultimaForma(estado.itens[n].musica_id, contis, itens, id);
      if (!u) return;
      estado.itens[n].forma = u.forma;
      desenharItens();
    });
    caixa.querySelectorAll('[data-p]').forEach(s => s.onchange = () => { estado.itens[s.dataset.p].partitura_id = s.value; });
    caixa.querySelectorAll('[data-mover]').forEach(b => b.onclick = () => {
      estado.itens = moverItem(estado.itens, Number(b.dataset.mover), Number(b.dataset.d)); desenharItens();
    });
    caixa.querySelectorAll('[data-tirar]').forEach(b => b.onclick = () => {
      estado.itens.splice(Number(b.dataset.tirar), 1); desenharItens();
    });
  }

  function desenharBusca() {
    const termo = campo('#busca').value;
    const caixa = campo('#resultados');
    if (!musicas.length) { caixa.innerHTML = '<p class="vazio">먼저 “곡” 메뉴에서 곡을 등록해요</p>'; return; }
    const achadas = buscarMusicas(musicas, termo).slice(0, termo ? 12 : 6);
    caixa.innerHTML = achadas.map(m => `
      <div class="linha" data-abrir="${m.id}" role="button" aria-expanded="${previa === m.id}">
        <div class="icone peq a">${ICONES.mais}</div>
        <div><div class="titulo">${esc(m.titulo)}</div><div class="info">${textoUltima(m.id)}</div></div>
      </div>
      ${previa === m.id ? htmlPrevia(m) : ''}`).join('') || '<p class="vazio" style="padding:12px 10px 0">찾는 곡이 없어요. 아래 “+ 새 곡”으로 추가해요</p>';
    // Tocar na música abre (ou fecha) o quadro com a última vez: dia, 키 e 진행순서
    caixa.querySelectorAll('[data-abrir]').forEach(l => l.onclick = () => {
      previa = previa === l.dataset.abrir ? null : l.dataset.abrir;
      verOutras = false;
      desenharBusca();
    });
    caixa.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
      const mid = b.dataset.add;
      const m = porMusica.get(mid);
      // data-item = escolheu o 순서 de outro dia: usa a 키 e o 진행순서 daquele dia
      const escolhido = b.dataset.item ? itens.find(i => i.id === b.dataset.item) : null;
      const tom = escolhido?.tom || (ultimaVez(mid, outrosContis, itens)?.tom ?? m.tom_original ?? '');
      const p = partiturasDe(mid).find(x => x.tom && x.tom === tom);
      const forma = escolhido ? (escolhido.forma ?? '') : b.dataset.comForma === '1' ? (ultimaForma(mid, contis, itens, id)?.forma ?? '') : '';
      estado.itens.push({ musica_id: mid, tom, partitura_id: p?.id ?? '', forma });
      campo('#busca').value = '';
      previa = null;
      desenharItens(); desenharBusca();
    });
    caixa.querySelectorAll('[data-fechar]').forEach(b => b.onclick = () => { previa = null; desenharBusca(); });
    caixa.querySelectorAll('[data-outras]').forEach(b => b.onclick = () => { verOutras = !verOutras; desenharBusca(); });
  }

  let previa = null; // id da música com o quadro aberto
  let verOutras = false; // lista "다른 날 순서" aberta
  function htmlPrevia(m) {
    const hist = historicoDaMusica(m.id, outrosContis, itens);
    const u = hist[0];
    const ps = partiturasDe(m.id).length;
    // Todas as vezes com 진행순서 (mais nova primeiro). A 1ª aparece em cima; as outras em "다른 날 순서".
    // Cada uma tem o mesmo botão "＋ 이 순서로" (pedido do Leonardo, 2026-12-17).
    const dataDe = new Map(contis.map(c => [c.id, c]));
    const comForma = itens
      .filter(i => i.musica_id === m.id && i.conti_id !== id && (i.forma ?? '').trim() && dataDe.has(i.conti_id))
      .sort((a, b) => (dataDe.get(a.conti_id).data < dataDe.get(b.conti_id).data ? 1 : -1));
    const f = comForma[0];
    const fData = f ? dataDe.get(f.conti_id).data : null;
    const outras = comForma.slice(1);
    const botaoOrdem = i => `<button type="button" class="chip a" data-add="${m.id}" data-item="${i.id}" style="flex:none">＋ 이 순서로</button>`;
    const linha = (rotulo, valor) => `<div style="display:flex;gap:10px;margin:4px 0"><span style="color:var(--suave);width:64px;flex:none">${rotulo}</span><span style="flex:1;min-width:0">${valor}</span></div>`;
    return `
      <div class="cartao" style="margin:2px 0 10px;padding:14px 16px;font-size:14px">
        ${u ? `
          ${linha('마지막', `<b>${formatarData(u.data)}</b>${u.inducer ? ` · ${esc(u.inducer)}` : ''} <span style="color:var(--suave)">(${hist.length}번 불렀어요)</span>`)}
          ${linha('키', `<b>${esc(u.tom || '-')}</b>${m.tom_original ? ` <span style="color:var(--suave)">· 원키 ${esc(m.tom_original)}</span>` : ''}`)}`
        : linha('', `처음 부르는 곡${m.tom_original ? ` · 원키 <b>${esc(m.tom_original)}</b>` : ''}`)}
        ${linha('진행순서', f
          ? `<div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1;min-width:0">${fData !== u?.data ? `<span style="color:var(--suave);font-size:13px">${formatarData(fData)} · 키 ${esc(f.tom || '-')}</span><br>` : ''}<span style="white-space:pre-wrap">${esc(f.forma.trim())}</span></div>${botaoOrdem(f)}</div>`
          : '<span style="color:var(--suave)">기록 없음</span>')}
        ${linha('악보', ps ? `${ps}개` : '<span style="color:var(--suave)">없음</span>')}
        ${outras.length ? `
          <button type="button" class="chip ${verOutras ? 'p' : 'off'}" data-outras style="margin-top:10px">${verOutras ? '▲ 다른 날 순서 닫기' : `▼ 다른 날 순서 보기 (${outras.length})`}</button>
          ${verOutras ? outras.map(i => {
            const c = dataDe.get(i.conti_id);
            return `<div style="border-top:1px solid rgba(0,0,0,.08);margin-top:12px;padding-top:10px">
              <div style="display:flex;align-items:center;gap:8px">
                <div style="flex:1;min-width:0"><b>${formatarData(c.data)}</b> · 키 <b>${esc(i.tom || '-')}</b>${c.inducer ? ` <span style="color:var(--suave)">· ${esc(c.inducer)}</span>` : ''}</div>
                ${botaoOrdem(i)}
              </div>
              <div style="white-space:pre-wrap;margin-top:4px">${esc(i.forma.trim())}</div>
            </div>`;
          }).join('') : ''}` : ''}
        <div style="display:flex;gap:8px;margin-top:12px">
          <button type="button" class="botao" data-fechar style="margin:0;background:var(--cartao);flex:${f ? '1' : 'none'};${f ? '' : 'width:auto;padding:0 18px'}">닫기</button>
          ${f ? '' : `<button type="button" class="botao verde" data-add="${m.id}" style="margin:0;flex:1">＋ 추가</button>`}
        </div>
      </div>`;
  }

  // Música nova direto daqui: cadastra e já coloca no 콘티
  const form = campo('#nova'), btnNova = campo('#novaBtn');
  const abrirNova = (aberto) => {
    form.hidden = !aberto; btnNova.hidden = aberto; campo('#nErro').textContent = '';
    if (aberto) { form.reset(); campo('#nTitulo').value = campo('#busca').value.trim(); campo('#nTitulo').focus(); }
  };
  btnNova.onclick = () => abrirNova(true);
  campo('#nCancelar').onclick = () => abrirNova(false);
  form.onsubmit = async e => {
    e.preventDefault();
    const titulo = campo('#nTitulo').value.trim();
    if (!titulo) return;
    const tom = campo('#nTom').value.trim();
    const igual = musicas.find(m => m.titulo.replace(/\s+/g, '') === titulo.replace(/\s+/g, ''));
    const botao = campo('#nSalvar');
    botao.disabled = true;
    try {
      let m = igual;
      if (!m) {
        m = await salvar('musicas', {
          titulo, artista: campo('#nArtista').value.trim() || null,
          tom_original: tom || null, youtube: campo('#nYoutube').value.trim() || null,
        });
        musicas.push(m); porMusica.set(m.id, m);
      }
      estado.itens.push({ musica_id: m.id, tom: tom || ultimaVez(m.id, outrosContis, itens)?.tom || m.tom_original || '', partitura_id: '', forma: '' });
      campo('#busca').value = '';
      abrirNova(false); desenharItens(); desenharBusca();
    } catch (err) {
      campo('#nErro').textContent = '저장하지 못했어요: ' + err.message;
    } finally { botao.disabled = false; }
  };

  campo('#busca').oninput = desenharBusca;
  desenharItens();
  desenharBusca();

  campo('#salvar').onclick = async () => {
    const botao = campo('#salvar'), erro = campo('#erro');
    if (!estado.data) { erro.textContent = '날짜를 넣어 주세요'; return; }
    if (!estado.itens.length) { erro.textContent = '곡을 하나 이상 추가해 주세요'; return; }
    botao.disabled = true; erro.textContent = '';
    try {
      const conti = await salvar('contis', {
        ...(id ? { id } : {}), data: estado.data,
        inducer: (id ? atual.inducer : meuNome) || null, obs: estado.obs.trim() || null,
      });
      const del = await supabase.from('conti_itens').delete().eq('conti_id', conti.id);
      if (del.error) throw del.error;
      const ins = await supabase.from('conti_itens').insert(estado.itens.map((it, n) => ({
        conti_id: conti.id, musica_id: it.musica_id, ordem: n + 1, tom: it.tom || null, partitura_id: it.partitura_id || null, ...(temForma ? { forma: it.forma.trim() || null } : {}),
      })));
      if (ins.error) throw ins.error;
      if (estado.rid) apagarRascunho(localStorage, estado.rid);
      ir(`#/conti/${conti.id}/ver`);
    } catch (e) {
      erro.textContent = '저장하지 못했어요: ' + e.message;
      botao.disabled = false;
    }
  };

  if (!id) campo('#rascunho').onclick = () => {
    if (!estado.itens.length && !estado.obs.trim()) { campo('#erro').textContent = '곡을 하나 이상 추가해 주세요'; return; }
    estado.rid = guardarRascunho(localStorage, { rid: estado.rid, data: estado.data, obs: estado.obs, itens: estado.itens });
    ir('#/contis');
  };
  if (rascunho) {
    const b = campo('#apagarRascunho');
    b.onclick = () => {
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = '정말 삭제할까요? 한 번 더 누르세요'; return; }
      apagarRascunho(localStorage, rascunho.rid); ir('#/contis');
    };
  }

  if (id) {
    const b = campo('#apagar');
    b.onclick = async () => {
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = '정말 삭제할까요? 한 번 더 누르세요'; return; }
      try { await apagar('contis', id); ir('#/contis'); }
      catch (e) { campo('#erro').textContent = '삭제하지 못했어요: ' + e.message; }
    };
  }
}
