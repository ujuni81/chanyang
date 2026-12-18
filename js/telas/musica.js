import { supabase, listar, salvar, apagar, subirArquivo, subirHwaeum, apagarArquivo, urlArquivo } from '../db.js';
import { historicoDaMusica, formatarData } from '../logic.js';
import { esc, ir, ICONES, carregando, falhou, ICONE_YT } from '../ui.js';
import { ETIQUETAS, corDaEtiqueta } from './musicas.js';

export const TONS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
export const listaDeTons = `<datalist id="tons">${TONS.map(t => `<option value="${t}">`).join('')}</datalist>`;

export const PARTES_HWAEUM = ['소프라노', '알토', '테너', '베이스', '멜로디', '전체'];

export async function render(el, { id }) {
  carregando(el);
  let musica = { titulo: '', artista: '', tom_original: '', etiquetas: [], youtube: '' };
  let partituras = [], contis = [], itens = [], harmonias = null; // null = tabela ainda não criada
  try {
    if (id) {
      const r = await supabase.from('musicas').select('*').eq('id', id).single();
      if (r.error) throw r.error;
      musica = r.data;
      const p = await supabase.from('partituras').select('*').eq('musica_id', id).order('criado_em');
      if (p.error) throw p.error;
      partituras = p.data;
      [contis, itens] = await Promise.all([listar('contis'), listar('conti_itens', 'ordem')]);
      const h = await supabase.from('harmonias').select('*').eq('musica_id', id).order('criado_em');
      if (!h.error) harmonias = h.data;
    }
  } catch (e) { return falhou(el, e); }

  const historico = id ? historicoDaMusica(id, contis, itens) : [];
  const escolhidas = new Set(musica.etiquetas ?? []);

  el.innerHTML = `
    <button class="voltar" id="voltar" aria-label="뒤로">${ICONES.voltar}</button>
    <h1>${id ? esc(musica.titulo) : '새 곡'}</h1>
    <p class="sub" style="margin-bottom:${musica.youtube ? '0' : '22px'}">${id ? (historico.length ? `${historico.length}번 불렀어요 · 마지막 ${formatarData(historico[0].data)}` : '아직 안 부른 곡') : '곡 정보를 넣고 저장하면 악보를 올릴 수 있어요'}</p>
    ${musica.youtube ? `<a class="botao" href="${esc(musica.youtube)}" target="_blank" rel="noopener" style="margin:16px 0 22px"><span class="yt-ico">${ICONE_YT}</span>YouTube에서 듣기</a>` : ''}

    ${id ? `
    <h2 style="margin-top:0">부른 날 ${historico.length ? `(${historico.length}회)` : ''}</h2>
    <div class="lista" style="margin-bottom:22px">
      ${historico.length ? historico.map(h => `
        <a class="linha" href="#/conti/${h.contiId}/ver">
          <div class="icone peq s">${esc(h.tom ?? '-')}</div>
          <div><div class="titulo">${formatarData(h.data)}</div><div class="info">${esc(h.inducer ?? '')}</div></div>
        </a>`).join('') : '<p class="vazio">아직 콘티에 넣은 적이 없어요</p>'}
    </div>` : ''}

    <div class="cartao">
      <form id="f">
        <label for="titulo" style="margin-top:0">곡 이름 *</label>
        <input id="titulo" required value="${esc(musica.titulo)}">
        <label for="artista">아티스트</label>
        <input id="artista" value="${esc(musica.artista)}">
        <label for="tom">원키</label>
        <input id="tom" list="tons" value="${esc(musica.tom_original)}" placeholder="예: G">
        <label>주제</label>
        <div class="chips" id="etiquetas">
          ${ETIQUETAS.map(e => `<button type="button" class="chip ${escolhidas.has(e) ? corDaEtiqueta(e) : 'off'}" data-e="${e}">${e}</button>`).join('')}
        </div>
        <label for="youtube">YouTube 링크</label>
        <input id="youtube" type="url" value="${esc(musica.youtube)}" placeholder="https://youtu.be/...">
        <button class="botao verde" type="submit">저장</button>
        <p class="erro" id="erro"></p>
      </form>
    </div>
    ${listaDeTons}

    ${id ? `
    <h2>악보 ${partituras.length ? `(${partituras.length})` : ''}</h2>
    <div class="lista" id="partituras"></div>
    <div class="cartao" style="margin-top:14px">
      <label for="tomArquivo" style="margin-top:0">올릴 악보의 키</label>
      <input id="tomArquivo" list="tons" value="${esc(musica.tom_original)}" placeholder="예: G">
      <label class="botao" style="margin-top:14px;color:var(--texto)">
        📄 악보 올리기 (PDF · 사진)
        <input id="arquivo" type="file" accept="application/pdf,image/*" multiple hidden>
      </label>
      <p class="erro" id="erroArquivo"></p>
    </div>

    ${harmonias ? `
    <h2>화음 ${harmonias.length ? `(${harmonias.length})` : ''}</h2>
    <div class="lista" id="harmonias"></div>
    <div class="cartao" style="margin-top:14px">
      <label style="margin-top:0">파트</label>
      <div class="chips" id="partes">${PARTES_HWAEUM.map((p, k) => `<button type="button" class="chip ${k === 1 ? 's' : 'off'}" data-parte="${p}">${p}</button>`).join('')}</div>
      <label for="obsHwaeum">메모 (선택)</label>
      <input id="obsHwaeum" placeholder="예: 후렴만, 2절부터">
      <div style="display:flex;gap:10px;margin-top:14px">
        <button class="botao coral" type="button" id="gravar" style="margin:0">🎤 녹음</button>
        <label class="botao" style="margin:0;color:var(--texto)">
          ⬆️ 파일 올리기
          <input id="arqHwaeum" type="file" accept="audio/*,video/*,image/*,application/pdf,.m4a,.mp3,.wav" multiple hidden>
        </label>
      </div>
      <p class="info" style="color:var(--suave);font-size:13px;margin:10px 0 0">녹음 파일, 영상, 사진, PDF 모두 돼요</p>
      <p class="erro" id="erroHwaeum"></p>
    </div>` : ''}

    <button class="botao" id="apagar" style="background:var(--cartao);color:#b4553c">곡 삭제</button>
    <p class="erro" id="erroApagar"></p>` : ''}`;

  el.querySelector('#voltar').onclick = () => ir('#/musicas');

  el.querySelectorAll('#etiquetas .chip').forEach(b => b.onclick = () => {
    const e = b.dataset.e;
    escolhidas.has(e) ? escolhidas.delete(e) : escolhidas.add(e);
    b.className = `chip ${escolhidas.has(e) ? corDaEtiqueta(e) : 'off'}`;
  });

  el.querySelector('#f').onsubmit = async ev => {
    ev.preventDefault();
    const botao = ev.target.querySelector('button[type=submit]');
    botao.disabled = true;
    try {
      const v = s => el.querySelector(s).value.trim();
      const salvo = await salvar('musicas', {
        ...(id ? { id } : {}),
        titulo: v('#titulo'), artista: v('#artista') || null, tom_original: v('#tom') || null,
        etiquetas: [...escolhidas], youtube: v('#youtube') || null,
      });
      if (id) render(el, { id }); else ir(`#/musica/${salvo.id}`);
    } catch (e) {
      el.querySelector('#erro').textContent = '저장하지 못했어요: ' + e.message;
      botao.disabled = false;
    }
  };

  if (!id) return;

  // Lista de 악보 com miniatura
  const caixa = el.querySelector('#partituras');
  if (!partituras.length) caixa.innerHTML = '<p class="vazio">아직 악보가 없어요</p>';
  for (const p of partituras) {
    const linha = document.createElement('div');
    linha.className = 'linha';
    linha.innerHTML = `
      <div class="icone ${p.tipo === 'pdf' ? 'p' : 'a'}" style="overflow:hidden;font-size:13px;font-weight:600">${p.tipo === 'pdf' ? 'PDF' : ''}</div>
      <div><div class="titulo">${p.tom ? `${esc(p.tom)} 키` : '키 없음'}</div><div class="info">${p.tipo === 'pdf' ? 'PDF' : '사진'} · 눌러서 보기</div></div>
      <button class="chip off fim" data-apagar>삭제</button>`;
    caixa.append(linha);
    urlArquivo(p.caminho).then(url => {
      if (p.tipo === 'img') linha.querySelector('.icone').innerHTML = `<img src="${url}" alt="" style="width:100%;height:100%;object-fit:cover">`;
      linha.onclick = ev => { if (!ev.target.closest('[data-apagar]')) window.open(url, '_blank'); };
    }).catch(() => {});
    const bApagar = linha.querySelector('[data-apagar]');
    bApagar.onclick = async () => {
      if (bApagar.dataset.ok !== '1') { bApagar.dataset.ok = '1'; bApagar.textContent = '정말 삭제?'; return; }
      try { await apagar('partituras', p.id); await apagarArquivo(p.caminho); render(el, { id }); }
      catch (e) { el.querySelector('#erroArquivo').textContent = '삭제하지 못했어요: ' + e.message; }
    };
  }

  el.querySelector('#arquivo').onchange = async ev => {
    const arquivos = [...ev.target.files];
    const erro = el.querySelector('#erroArquivo');
    const tom = el.querySelector('#tomArquivo').value.trim() || null;
    for (const [i, f] of arquivos.entries()) {
      erro.textContent = `올리는 중... (${i + 1}/${arquivos.length})`;
      try {
        const { caminho, tipo } = await subirArquivo(f);
        await salvar('partituras', { musica_id: id, caminho, tipo, tom });
      } catch (e) { erro.textContent = `“${f.name}” 올리지 못했어요: ${e.message}`; return; }
    }
    render(el, { id });
  };

  if (harmonias) desenharHarmonias(el, id, harmonias);

  const bApagar = el.querySelector('#apagar');
  bApagar.onclick = async () => {
    const msg = el.querySelector('#erroApagar');
    if (itens.some(i => i.musica_id === id)) { msg.textContent = '콘티에 사용된 곡은 삭제할 수 없습니다'; return; }
    if (bApagar.dataset.ok !== '1') { bApagar.dataset.ok = '1'; bApagar.textContent = '정말 삭제할까요? 한 번 더 누르세요'; return; }
    try {
      await apagar('musicas', id);
      await Promise.all([...partituras, ...(harmonias ?? [])].map(p => apagarArquivo(p.caminho).catch(() => {})));
      ir('#/musicas');
    } catch (e) {
      msg.textContent = e.code === '23503' ? '콘티에 사용된 곡은 삭제할 수 없습니다' : '삭제하지 못했어요: ' + e.message;
    }
  };
}

// ---------- 화음 ----------
function desenharHarmonias(el, id, harmonias) {
  const caixa = el.querySelector('#harmonias');
  const erro = el.querySelector('#erroHwaeum');
  let parte = PARTES_HWAEUM[1];
  el.querySelectorAll('#partes .chip').forEach(b => b.onclick = () => {
    parte = b.dataset.parte;
    el.querySelectorAll('#partes .chip').forEach(x => x.className = `chip ${x === b ? 's' : 'off'}`);
  });

  if (!harmonias.length) caixa.innerHTML = '<p class="vazio">아직 화음 파트가 없어요</p>';
  // Agrupa por parte, na ordem da lista de partes
  const ordem = p => { const k = PARTES_HWAEUM.indexOf(p); return k < 0 ? 99 : k; };
  for (const h of [...harmonias].sort((a, b) => ordem(a.parte) - ordem(b.parte))) {
    const linha = document.createElement('div');
    linha.className = 'linha hwaeum';
    const icone = { audio: '🎧', video: '🎬', img: '🖼️', pdf: 'PDF' }[h.tipo];
    linha.innerHTML = `
      <div class="icone peq ${h.tipo === 'audio' ? 's' : h.tipo === 'pdf' ? 'p' : 'a'}" style="font-size:${h.tipo === 'pdf' ? 12 : 18}px;font-weight:700">${icone}</div>
      <div style="min-width:0;flex:1">
        <div class="titulo">${esc(h.parte ?? '파트')}${h.obs ? ` <small style="color:var(--suave);font-weight:400">· ${esc(h.obs)}</small>` : ''}</div>
        <div class="player"></div>
      </div>
      <button class="chip off fim" data-apagar>삭제</button>`;
    caixa.append(linha);
    urlArquivo(h.caminho).then(url => {
      const player = linha.querySelector('.player');
      if (h.tipo === 'audio') player.innerHTML = `<audio controls preload="none" src="${url}"></audio>`;
      else if (h.tipo === 'video') player.innerHTML = `<video controls preload="metadata" playsinline src="${url}"></video>`;
      else {
        player.innerHTML = `<div class="info">${h.tipo === 'pdf' ? 'PDF' : '사진'} · 눌러서 보기</div>`;
        linha.onclick = ev => { if (!ev.target.closest('[data-apagar]')) window.open(url, '_blank'); };
      }
    }).catch(() => {});
    const b = linha.querySelector('[data-apagar]');
    b.onclick = async () => {
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = '정말 삭제?'; return; }
      try { await apagar('harmonias', h.id); await apagarArquivo(h.caminho); render(el, { id }); }
      catch (e) { erro.textContent = '삭제하지 못했어요: ' + e.message; }
    };
  }

  const guardar = async (arquivo, rotulo) => {
    const obs = el.querySelector('#obsHwaeum').value.trim() || null;
    erro.textContent = `${rotulo} 올리는 중...`;
    const { caminho, tipo } = await subirHwaeum(arquivo);
    await salvar('harmonias', { musica_id: id, parte, obs, caminho, tipo });
  };

  el.querySelector('#arqHwaeum').onchange = async ev => {
    const arquivos = [...ev.target.files];
    for (const [i, f] of arquivos.entries()) {
      try { await guardar(f, `(${i + 1}/${arquivos.length})`); }
      catch (e) { erro.textContent = `“${f.name}” 올리지 못했어요: ${e.message}`; return; }
    }
    render(el, { id });
  };

  // Gravar direto no app (MediaRecorder; no iPhone sai em mp4/aac)
  const bGravar = el.querySelector('#gravar');
  let gravador = null, pedacos = [], inicio = 0, relogio = null;
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) { bGravar.hidden = true; return; }
  bGravar.onclick = async () => {
    if (gravador) { gravador.stop(); return; }
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) ?? '';
      gravador = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : {});
      pedacos = [];
      gravador.ondataavailable = e => e.data.size && pedacos.push(e.data);
      gravador.onstop = async () => {
        clearInterval(relogio);
        fluxo.getTracks().forEach(t => t.stop());
        const mime = gravador.mimeType || 'audio/mp4';
        gravador = null;
        bGravar.textContent = '🎤 녹음';
        const ext = mime.includes('webm') ? 'webm' : 'm4a';
        const arquivo = new File(pedacos, `${parte}.${ext}`, { type: mime.split(';')[0] });
        try { await guardar(arquivo, '녹음'); render(el, { id }); }
        catch (e) { erro.textContent = '녹음을 저장하지 못했어요: ' + e.message; }
      };
      gravador.start();
      inicio = Date.now();
      const mostrar = () => {
        const s = Math.floor((Date.now() - inicio) / 1000);
        bGravar.textContent = `⏹ 멈추기 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      };
      mostrar(); relogio = setInterval(mostrar, 500);
      erro.textContent = `${parte} 녹음 중...`;
    } catch (e) {
      erro.textContent = '마이크를 쓸 수 없어요: ' + e.message;
    }
  };
}
