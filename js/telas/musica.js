import { supabase, listar, salvar, apagar, subirArquivo, apagarArquivo, urlArquivo } from '../db.js';
import { historicoDaMusica, formatarData } from '../logic.js';
import { esc, ir, ICONES, carregando, falhou, ICONE_YT } from '../ui.js';
import { ETIQUETAS, corDaEtiqueta } from './musicas.js';

export const TONS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
export const listaDeTons = `<datalist id="tons">${TONS.map(t => `<option value="${t}">`).join('')}</datalist>`;

export async function render(el, { id }) {
  carregando(el);
  let musica = { titulo: '', artista: '', tom_original: '', etiquetas: [], youtube: '' };
  let partituras = [], contis = [], itens = [];
  try {
    if (id) {
      const r = await supabase.from('musicas').select('*').eq('id', id).single();
      if (r.error) throw r.error;
      musica = r.data;
      const p = await supabase.from('partituras').select('*').eq('musica_id', id).order('criado_em');
      if (p.error) throw p.error;
      partituras = p.data;
      [contis, itens] = await Promise.all([listar('contis'), listar('conti_itens', 'ordem')]);
    }
  } catch (e) { return falhou(el, e); }

  const historico = id ? historicoDaMusica(id, contis, itens) : [];
  const escolhidas = new Set(musica.etiquetas ?? []);

  el.innerHTML = `
    <button class="voltar" id="voltar" aria-label="뒤로">${ICONES.voltar}</button>
    <h1>${id ? esc(musica.titulo) : '새 곡'}</h1>
    <p class="sub" style="margin-bottom:${musica.youtube ? '0' : '22px'}">${id ? (historico.length ? `${historico.length}번 불렀어요 · 마지막 ${formatarData(historico[0].data)}` : '아직 안 부른 곡') : '곡 정보를 넣고 저장하면 악보를 올릴 수 있어요'}</p>
    ${musica.youtube ? `<a class="botao" href="${esc(musica.youtube)}" target="_blank" rel="noopener" style="margin:16px 0 22px"><span class="yt-ico">${ICONE_YT}</span>YouTube에서 듣기</a>` : ''}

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

    <h2>부른 날 ${historico.length ? `(${historico.length}회)` : ''}</h2>
    <div class="lista">
      ${historico.length ? historico.map(h => `
        <a class="linha" href="#/conti/${h.contiId}/ver">
          <div class="icone peq s">${esc(h.tom ?? '-')}</div>
          <div><div class="titulo">${formatarData(h.data)}</div><div class="info">${esc(h.inducer ?? '')}</div></div>
        </a>`).join('') : '<p class="vazio">아직 콘티에 넣은 적이 없어요</p>'}
    </div>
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

  const bApagar = el.querySelector('#apagar');
  bApagar.onclick = async () => {
    const msg = el.querySelector('#erroApagar');
    if (itens.some(i => i.musica_id === id)) { msg.textContent = '콘티에 사용된 곡은 삭제할 수 없습니다'; return; }
    if (bApagar.dataset.ok !== '1') { bApagar.dataset.ok = '1'; bApagar.textContent = '정말 삭제할까요? 한 번 더 누르세요'; return; }
    try {
      await apagar('musicas', id);
      await Promise.all(partituras.map(p => apagarArquivo(p.caminho).catch(() => {})));
      ir('#/musicas');
    } catch (e) {
      msg.textContent = e.code === '23503' ? '콘티에 사용된 곡은 삭제할 수 없습니다' : '삭제하지 못했어요: ' + e.message;
    }
  };
}
