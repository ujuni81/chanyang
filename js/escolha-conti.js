// Ao tocar num 콘티: janelinha para escolher entre ver o 악보 ou ouvir no YouTube.
import { listar } from './db.js';
import { formatarData, playlistYouTube } from './logic.js';
import { esc, ICONE_YT } from './ui.js';

export async function abrirEscolhaConti(contiId) {
  const fundo = document.createElement('div');
  fundo.className = 'folha-fundo';
  fundo.innerHTML = '<div class="folha"><p class="vazio">불러오는 중...</p></div>';
  document.body.append(fundo);
  const fechar = () => { fundo.remove(); window.removeEventListener('hashchange', fechar); };
  window.addEventListener('hashchange', fechar);
  fundo.addEventListener('click', e => { if (e.target === fundo || e.target.closest('[data-fechar]')) fechar(); });

  let contis, itens, musicas, partituras;
  try {
    [contis, itens, musicas, partituras] = await Promise.all([listar('contis', 'data'), listar('conti_itens', 'ordem'), listar('musicas', 'titulo'), listar('partituras')]);
  } catch (e) {
    fundo.querySelector('.folha').innerHTML = `<p class="erro">문제가 생겼어요: ${esc(e.message)}</p>`;
    return;
  }
  const c = contis.find(x => String(x.id) === String(contiId));
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const comPartitura = new Set(partituras.map(p => p.musica_id));
  const lista = itens.filter(i => String(i.conti_id) === String(contiId)).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    .map(i => ({ item: i, m: porMusica.get(i.musica_id) }));
  const comLink = lista.filter(x => x.m?.youtube);
  const playlist = playlistYouTube(comLink.map(x => x.m.youtube));
  const qtdPartituras = lista.filter(x => comPartitura.has(x.item.musica_id)).length;

  fundo.querySelector('.folha').innerHTML = `
    <div class="folha-alca" data-fechar></div>
    <h2 style="margin:4px 0 2px">${c ? formatarData(c.data) + ' 주일' : '콘티'}</h2>
    <p class="sub" style="margin:0 0 16px">${esc(c?.inducer ?? '')}${c?.inducer ? ' · ' : ''}곡 ${lista.length}개</p>
    <div class="folha-opcoes">
      <a class="botao coral" href="#/conti/${contiId}/ver" style="margin:0">🎼 악보 보기 <small>${qtdPartituras}/${lista.length}</small></a>
      ${playlist ? `<a class="botao" href="${esc(playlist)}" target="_blank" rel="noopener" style="margin:0"><span class="yt-ico">${ICONE_YT}</span>전체 듣기 <small>${comLink.length}곡</small></a>` : ''}
    </div>
    <div class="lista" style="margin-top:16px">
      ${lista.map((x, n) => `
        <div class="linha" style="cursor:default">
          <div class="icone peq ${['s', 'p', 'y', 'a'][n % 4]}" style="font-weight:800">${n + 1}</div>
          <div style="min-width:0;flex:1"><div class="titulo">${esc(x.m?.titulo ?? '(삭제된 곡)')}</div>
            <div class="info">${esc(x.item.tom ?? '')}${comPartitura.has(x.item.musica_id) ? '' : `${x.item.tom ? ' · ' : ''}악보 없음`}</div></div>
          ${x.m?.youtube ? `<a class="yt-mini" href="${esc(x.m.youtube)}" target="_blank" rel="noopener" aria-label="YouTube에서 듣기">${ICONE_YT}</a>` : ''}
        </div>`).join('') || '<p class="vazio">곡이 없어요</p>'}
    </div>
    <button class="botao" data-fechar style="background:var(--cartao)">닫기</button>`;
}
