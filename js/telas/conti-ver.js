// 악보 보기: os 악보 do 콘티 em sequência, tela cheia, passando com o dedo
// (ou setas ← → / PageUp PageDown, que é o que um pedal bluetooth envia).
import { listar, urlArquivo } from '../db.js';
import { montarSequencia, formatarData } from '../logic.js';
import { esc, ir, carregando, falhou } from '../ui.js';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
let pdfjs = null;
async function carregarPdfjs() {
  if (!pdfjs) { pdfjs = await import(PDFJS); pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; }
  return pdfjs;
}

async function desenharPdf(url, caixa) {
  const lib = await carregarPdfjs();
  const doc = await lib.getDocument(url).promise;
  const largura = caixa.clientWidth || window.innerWidth;
  const escalaTela = Math.min(window.devicePixelRatio || 1, 2);
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    const base = pagina.getViewport({ scale: 1 });
    const vp = pagina.getViewport({ scale: (largura / base.width) * escalaTela });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width; canvas.height = vp.height;
    canvas.style.width = '100%';
    caixa.append(canvas);
    await pagina.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  }
}

export async function render(el, { id }) {
  carregando(el);
  let contis, itens, musicas, partituras;
  try {
    [contis, itens, musicas, partituras] = await Promise.all([
      listar('contis', 'data'), listar('conti_itens', 'ordem'), listar('musicas', 'titulo'), listar('partituras')]);
  } catch (e) { return falhou(el, e); }
  const conti = contis.find(c => c.id === id);
  if (!conti) return falhou(el, new Error('콘티를 찾을 수 없어요'));

  const doConti = itens.filter(i => i.conti_id === id);
  const seq = montarSequencia(doConti, musicas, partituras);
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const extras = [...doConti].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)).map(i => porMusica.get(i.musica_id));
  if (!seq.length) {
    el.innerHTML = `<h1>악보 보기</h1><div class="cartao"><p class="vazio">이 콘티에 곡이 없어요</p>
      <a class="botao verde" href="#/conti/${id}/editar">곡 추가하기</a></div>`;
    return;
  }

  const menu = document.getElementById('menu');
  menu.hidden = true;
  document.body.classList.add('tela-cheia');

  el.innerHTML = `
    <div class="leitor">
      <div class="leitor-topo">
        <button class="leitor-x" id="fechar" aria-label="닫기">✕</button>
        <div class="leitor-info" id="info"></div>
      </div>
      <div class="leitor-trilho" id="trilho">
        ${seq.map((s, n) => `
          <section class="leitor-slide" data-n="${n}">
            ${s.partitura ? `<div class="leitor-papel" data-carregar="${n}"><p class="vazio">불러오는 중...</p></div>` : `
            <div class="leitor-sem">
              <div class="icone s" style="width:72px;height:72px;font-size:26px;font-weight:600">${esc(s.tom ?? '-')}</div>
              <h2 style="margin:18px 0 4px">${esc(s.titulo)}</h2>
              <p class="sub">악보 없음</p>
              ${extras[n]?.youtube ? `<a class="botao" href="${esc(extras[n].youtube)}" target="_blank" rel="noopener" style="max-width:280px">▶ YouTube</a>` : ''}
              ${extras[n] ? `<a class="botao verde" href="#/musica/${extras[n].id}" style="max-width:280px">악보 올리기</a>` : ''}
            </div>`}
          </section>`).join('')}
      </div>
      <div class="leitor-base">
        <button class="chip off" id="ant" aria-label="이전">←</button>
        <div class="pontos" id="pontos">${seq.map((_, n) => `<span data-p="${n}"></span>`).join('')}</div>
        <button class="chip off" id="prox" aria-label="다음">→</button>
      </div>
    </div>`;

  const trilho = el.querySelector('#trilho');
  const carregados = new Set();
  let atual = 0;

  async function carregar(n) {
    if (n < 0 || n >= seq.length || carregados.has(n) || !seq[n].partitura) return;
    carregados.add(n);
    const caixa = trilho.querySelector(`[data-carregar="${n}"]`);
    try {
      const p = seq[n].partitura;
      const url = await urlArquivo(p.caminho);
      caixa.innerHTML = '';
      if (p.tipo === 'pdf') await desenharPdf(url, caixa);
      else caixa.innerHTML = `<img src="${url}" alt="${esc(seq[n].titulo)}">`;
    } catch (e) {
      carregados.delete(n);
      caixa.innerHTML = `<p class="erro" style="padding:20px">악보를 열지 못했어요: ${esc(e.message)}</p>`;
    }
  }

  function mostrar(n) {
    atual = Math.max(0, Math.min(seq.length - 1, n));
    const s = seq[atual];
    el.querySelector('#info').innerHTML =
      `<b>${atual + 1}/${seq.length} · ${esc(s.tom ?? '')}</b> ${esc(s.titulo)}<small>${formatarData(conti.data)}</small>`;
    el.querySelectorAll('#pontos span').forEach((p, k) => p.classList.toggle('on', k === atual));
    carregar(atual); carregar(atual + 1); // o próximo já fica pronto
  }
  const ir_ = n => { trilho.scrollTo({ left: Math.max(0, Math.min(seq.length - 1, n)) * trilho.clientWidth, behavior: 'smooth' }); };

  // Arrastar com o dedo = rolagem com "ímã" (scroll-snap); aqui só descobrimos em qual slide parou
  let t;
  trilho.addEventListener('scroll', () => {
    clearTimeout(t);
    t = setTimeout(() => mostrar(Math.round(trilho.scrollLeft / trilho.clientWidth)), 80);
  });
  el.querySelector('#ant').onclick = () => ir_(atual - 1);
  el.querySelector('#prox').onclick = () => ir_(atual + 1);
  el.querySelectorAll('#pontos span').forEach(p => p.onclick = () => ir_(Number(p.dataset.p)));

  const teclas = ev => {
    if (['ArrowRight', 'PageDown', ' '].includes(ev.key)) { ev.preventDefault(); ir_(atual + 1); }
    if (['ArrowLeft', 'PageUp'].includes(ev.key)) { ev.preventDefault(); ir_(atual - 1); }
    if (ev.key === 'Escape') fechar();
  };
  document.addEventListener('keydown', teclas);

  const sair = () => {
    document.removeEventListener('keydown', teclas);
    document.body.classList.remove('tela-cheia');
    window.removeEventListener('hashchange', sair);
  };
  window.addEventListener('hashchange', sair);
  const fechar = () => (history.length > 1 ? history.back() : ir('#/contis'));
  el.querySelector('#fechar').onclick = fechar;

  mostrar(0);
}
