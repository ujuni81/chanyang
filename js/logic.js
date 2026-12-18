// Regras do app (sem banco, sem tela). Datas são sempre texto 'YYYY-MM-DD'.

// Data no formato do Brasil: dd/mm/aaaa (decisão do Leonardo, 2026-12-02)
export function formatarData(iso) {
  const [a, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

// Data curta (dia/mês), para listas com várias datas
export function formatarDataCurta(iso) {
  const [, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}`;
}

function utc(iso) {
  const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

export function diasEntre(isoA, isoB) {
  return Math.round((utc(isoB) - utc(isoA)) / 86400000);
}

// Uma entrada por 콘티 em que a música aparece (a primeira ocorrência na ordem).
export function historicoDaMusica(musicaId, contis, itens) {
  const porConti = new Map(contis.map(c => [c.id, c]));
  const visto = new Map();
  const doMusica = itens
    .filter(i => i.musica_id === musicaId && porConti.has(i.conti_id))
    .sort((x, y) => (x.ordem ?? 0) - (y.ordem ?? 0));
  for (const i of doMusica) {
    if (visto.has(i.conti_id)) continue;
    const c = porConti.get(i.conti_id);
    visto.set(i.conti_id, { contiId: c.id, data: c.data, tom: i.tom ?? null, inducer: c.inducer ?? null });
  }
  return [...visto.values()].sort((x, y) => (x.data < y.data ? 1 : x.data > y.data ? -1 : 0));
}

export function ultimaVez(musicaId, contis, itens) {
  const h = historicoDaMusica(musicaId, contis, itens);
  return h.length ? { data: h[0].data, tom: h[0].tom } : null;
}

export function esquecidas(musicas, contis, itens, hojeISO, dias = 90) {
  const lista = [];
  for (const musica of musicas) {
    const u = ultimaVez(musica.id, contis, itens);
    if (!u) { lista.push({ musica, ultimaData: null, diasSem: null }); continue; }
    const diasSem = diasEntre(u.data, hojeISO);
    if (diasSem > dias) lista.push({ musica, ultimaData: u.data, diasSem });
  }
  return lista.sort((x, y) => {
    if (x.diasSem === null && y.diasSem === null) return 0;
    if (x.diasSem === null) return -1;
    if (y.diasSem === null) return 1;
    return y.diasSem - x.diasSem;
  });
}

export function maisTocadas(musicas, contis, itens, limite = 10) {
  return musicas
    .map(musica => ({ musica, vezes: historicoDaMusica(musica.id, contis, itens).length }))
    .filter(x => x.vezes > 0)
    .sort((x, y) => y.vezes - x.vezes)
    .slice(0, limite);
}

const normalizar = s => String(s ?? '').replace(/\s+/g, '').toLowerCase();

export function buscarMusicas(musicas, termo, etiqueta = null) {
  const t = normalizar(termo);
  return musicas.filter(m =>
    (!t || normalizar(m.titulo).includes(t) || normalizar(m.artista).includes(t)) &&
    (!etiqueta || (etiqueta === '찬송가' ? ehHino(m) : (m.etiquetas ?? []).includes(etiqueta))));
}

// 찬송가 = música com "찬송가 NNN장" no campo artista (filtro automático, não é etiqueta salva)
export function ehHino(m) {
  return /찬송가/.test(m.artista ?? '');
}

export function moverItem(lista, indice, direcao) {
  const novo = [...lista];
  const alvo = indice + direcao;
  if (alvo < 0 || alvo >= novo.length) return novo;
  [novo[indice], novo[alvo]] = [novo[alvo], novo[indice]];
  return novo;
}

export const ehDomingo = iso => new Date(utc(iso)).getUTCDay() === 0;

export function proximoDomingo(hojeISO) {
  const t = utc(hojeISO);
  const falta = (7 - new Date(t).getUTCDay()) % 7;
  return new Date(t + falta * 86400000).toISOString().slice(0, 10);
}

export function nomeDoMes(chave) {
  const [a, m] = chave.split('-');
  return `${a}년 ${Number(m)}월`;
}

// Agrupa por mês/ano (do 콘티) o que foi cantado. Mesma música 2x no mesmo 콘티 conta 1.
export function porMes(musicas, contis, itens) {
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const porConti = new Map(contis.map(c => [c.id, c]));
  const meses = new Map();
  for (const c of contis) {
    const chave = String(c.data).slice(0, 7);
    if (!meses.has(chave)) meses.set(chave, { chave, contis: 0, mapa: new Map() });
    meses.get(chave).contis++;
  }
  const vistos = new Set();
  for (const i of itens) {
    const c = porConti.get(i.conti_id), musica = porMusica.get(i.musica_id);
    if (!c || !musica || vistos.has(`${i.conti_id}|${i.musica_id}`)) continue;
    vistos.add(`${i.conti_id}|${i.musica_id}`);
    const mes = meses.get(String(c.data).slice(0, 7));
    if (!mes.mapa.has(musica.id)) mes.mapa.set(musica.id, { musica, vezes: 0, datas: [] });
    const reg = mes.mapa.get(musica.id);
    reg.vezes++;
    reg.datas.push(c.data);
  }
  return [...meses.values()]
    .sort((x, y) => (x.chave < y.chave ? 1 : -1))
    .map(({ chave, contis, mapa }) => ({
      chave, contis,
      musicas: [...mapa.values()]
        .map(r => ({ ...r, datas: r.datas.sort() }))
        .sort((x, y) => y.vezes - x.vezes || String(x.musica.titulo).localeCompare(String(y.musica.titulo), 'ko')),
    }));
}

const ROTAS = [
  ['/', 'home'],
  ['/contis', 'contis'],
  ['/conti/novo', 'conti-editar'],
  ['/conti/:id/editar', 'conti-editar'],
  ['/conti/:id/ver', 'conti-ver'],
  ['/musicas', 'musicas'],
  ['/musica/nova', 'musica'],
  ['/musica/:id', 'musica'],
  ['/codigo', 'codigo'],
  ['/stats', 'stats'],
  ['/calendario', 'calendario'],
];

export function acharRota(hash) {
  const caminho = (String(hash).replace(/^#/, '') || '/').split('?')[0];
  const partes = caminho.split('/').filter(Boolean);
  for (const [modelo, tela] of ROTAS) {
    const m = modelo.split('/').filter(Boolean);
    if (m.length !== partes.length) continue;
    const params = {};
    const ok = m.every((p, i) => p.startsWith(':') ? (params[p.slice(1)] = decodeURIComponent(partes[i]), true) : p === partes[i]);
    if (ok) return { tela, params };
  }
  return { tela: 'home', params: {} };
}

export function montarSequencia(itens, musicas, partituras) {
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  return [...itens]
    .sort((x, y) => (x.ordem ?? 0) - (y.ordem ?? 0))
    .map(i => {
      const escolhida = i.partitura_id ? partituras.find(p => p.id === i.partitura_id) : null;
      // Sem escolha manual: o 악보 no tom do 콘티 (o tom de entrada, em 'D-E' é o D); senão o primeiro
      const daMusica = partituras.filter(p => p.musica_id === i.musica_id);
      const tomInicial = tonsDoItem(i.tom)[0];
      const noTom = tomInicial ? daMusica.find(p => normalizarTom(p.tom) === tomInicial) : null;
      const partitura = escolhida ?? noTom ?? daMusica[0] ?? null;
      return { titulo: porMusica.get(i.musica_id)?.titulo ?? '(삭제된 곡)', tom: i.tom ?? null, forma: i.forma ?? null, partitura };
    });
}

// ---------- 코드 (tom) ----------
export const TONS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const ENARMONICO = { 'C#': 'Db', 'D#': 'Eb', 'Gb': 'F#', 'G#': 'Ab', 'A#': 'Bb', 'Cb': 'B', 'E#': 'F', 'Fb': 'E', 'B#': 'C' };

// 'a#' → 'Bb', ' D ' → 'D', 'Am' → 'Am', '' → null
export function normalizarTom(t) {
  const m = String(t ?? '').trim().match(/^([A-Ga-g])\s*([#b♯♭]?)\s*(m?)/);
  if (!m) return null;
  const acid = m[2] === '♯' ? '#' : m[2] === '♭' ? 'b' : m[2];
  const raiz = m[1].toUpperCase() + acid;
  return (ENARMONICO[raiz] ?? raiz) + m[3];
}

// 'D-E' → ['D','E'] ; 'Bb–C' → ['Bb','C'] ; 'G' → ['G']
export function tonsDoItem(t) {
  return String(t ?? '').split(/\s*[-–→>\/]\s*/).map(normalizarTom).filter(Boolean);
}

// Músicas cantadas no tom pedido (conta 1 por 콘티). Mais cantadas em cima.
export function cantadasNoTom(tom, musicas, contis, itens) {
  const alvo = normalizarTom(tom);
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const porConti = new Map(contis.map(c => [c.id, c]));
  const mapa = new Map();
  for (const i of itens) {
    const c = porConti.get(i.conti_id), musica = porMusica.get(i.musica_id);
    if (!c || !musica || !tonsDoItem(i.tom).includes(alvo)) continue;
    if (!mapa.has(musica.id)) mapa.set(musica.id, { musica, vezes: 0, datas: [], modulacoes: new Set(), contis: new Set() });
    const r = mapa.get(musica.id);
    if (r.contis.has(c.id)) continue;
    r.contis.add(c.id);
    r.vezes++;
    r.datas.push(c.data);
    if (tonsDoItem(i.tom).length > 1) r.modulacoes.add(tonsDoItem(i.tom).join('→'));
  }
  return [...mapa.values()]
    .map(({ musica, vezes, datas, modulacoes }) => ({
      musica, vezes, datas: datas.sort().reverse(), modulacoes: [...modulacoes],
    }))
    .sort((x, y) => y.vezes - x.vezes || (x.datas[0] < y.datas[0] ? 1 : -1));
}

// Quantas músicas diferentes por tom (para os botões).
export function contagemPorTom(musicas, contis, itens) {
  const r = {};
  for (const t of TONS) r[t] = 0;
  const vistos = new Set();
  const ids = new Set(musicas.map(m => m.id)), cs = new Set(contis.map(c => c.id));
  for (const i of itens) {
    if (!ids.has(i.musica_id) || !cs.has(i.conti_id)) continue;
    for (const t of tonsDoItem(i.tom)) {
      const k = `${t}|${i.musica_id}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      r[t] = (r[t] ?? 0) + 1;
    }
  }
  return r;
}

// O próximo 콘티 a partir de hoje (inclusive). null se nenhum foi agendado.
export function proximoConti(contis, hojeISO) {
  return [...contis].filter(c => String(c.data).slice(0, 10) >= hojeISO)
    .sort((a, b) => (a.data < b.data ? -1 : 1))[0] ?? null;
}

// ---------- 통계 ----------
// Recorta contis/itens por período: 'tudo' | 'ano' (últimos 12 meses) | 'esteAno'
export function filtrarPeriodo(periodo, contis, itens, hojeISO) {
  let de = '0000-00-00';
  if (periodo === 'ano') { const [a, m, d] = hojeISO.split('-'); de = `${Number(a) - 1}-${m}-${d}`; }
  if (periodo === 'esteAno') de = `${hojeISO.slice(0, 4)}-01-01`;
  const cs = contis.filter(c => String(c.data).slice(0, 10) >= de && String(c.data).slice(0, 10) <= hojeISO);
  const ids = new Set(cs.map(c => c.id));
  return { contis: cs, itens: itens.filter(i => ids.has(i.conti_id)) };
}

// Domingos por 인도자 (vazio = '미정'), mais em cima.
export function contarInducers(contis) {
  const n = new Map();
  for (const c of contis) { const k = (c.inducer ?? '').trim() || '미정'; n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].map(([nome, vezes]) => ({ nome, vezes })).sort((a, b) => b.vezes - a.vezes);
}

// Quantas vezes cada tom foi usado (modulação conta nos dois). Só tons que apareceram.
export function contarTons(itens) {
  const n = new Map();
  for (const i of itens) for (const t of tonsDoItem(i.tom)) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].map(([tom, vezes]) => ({ tom, vezes })).sort((a, b) => b.vezes - a.vezes);
}

// ---------- 홈: versículo do dia ----------
export const VERSICULOS = [
  ['호흡이 있는 자마다 여호와를 찬양할지어다 할렐루야', '시편 150:6'],
  ['감사함으로 그의 문에 들어가며 찬송함으로 그의 궁정에 들어가서 그에게 감사하며 그의 이름을 송축할지어다', '시편 100:4'],
  ['내가 여호와를 항상 송축함이여 내 입술로 항상 주를 찬양하리이다', '시편 34:1'],
  ['새 노래로 여호와께 노래하라 온 땅이여 여호와께 노래할지어다', '시편 96:1'],
  ['이 백성은 내가 나를 위하여 지었나니 나를 찬송하게 하려 함이니라', '이사야 43:21'],
  ['이스라엘의 찬송 중에 거하시는 주여 주는 거룩하시니이다', '시편 22:3'],
  ['그러므로 우리는 예수로 말미암아 항상 찬송의 제사를 하나님께 드리자 이는 그 이름을 증언하는 입술의 열매니라', '히브리서 13:15'],
  ['오라 우리가 여호와께 노래하며 우리의 구원의 반석을 향하여 즐거이 외치자', '시편 95:1'],
  ['내 영혼아 여호와를 송축하라 내 속에 있는 것들아 다 그의 거룩한 이름을 송축하라', '시편 103:1'],
  ['할렐루야 우리 하나님을 찬양하는 일이 선함이여 찬송하는 일은 아름답고 마땅하도다', '시편 147:1'],
  ['시와 찬송과 신령한 노래들로 서로 화답하며 너희의 마음으로 주께 노래하며 찬송하며', '에베소서 5:19'],
  ['주의 인자하심이 생명보다 나으므로 내 입술이 주를 찬양할 것이라', '시편 63:3'],
  ['하나님이여 내 마음이 확정되었고 내 마음이 확정되었사오니 내가 노래하고 내가 찬송하리이다', '시편 57:7'],
  ['나의 힘이신 여호와여 내가 주를 사랑하나이다', '시편 18:1'],
];

// Um versículo por dia (muda à meia-noite, igual para todos no mesmo dia)
export function versiculoDoDia(hojeISO) {
  const dias = Math.floor(Date.UTC(...hojeISO.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) / 86400000);
  const [texto, ref] = VERSICULOS[dias % VERSICULOS.length];
  return { texto, ref };
}

// Só quem criou o 콘티 edita (a regra de verdade está no banco; isto só esconde o botão)
export const podeEditar = (conti, usuarioId) => !!conti && !!usuarioId && conti.criado_por === usuarioId;

// ---------- 달력 ----------
export const TIPOS_AGENDA = {
  culto: { nome: '특별예배', cor: 'p', emoji: '⛪' },
  ensaio: { nome: '연습', cor: 'a', emoji: '🎹' },
  aniversario: { nome: '생일', cor: 's', emoji: '🎂' },
  folga: { nome: '불참', cor: 'off', emoji: '🙅' },
};

// Semanas do mês (domingo primeiro). Cada semana tem 7 posições: 'YYYY-MM-DD' ou null.
export function gradeDoMes(ano, mes) {
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1));
  const dias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const celulas = Array(primeiro.getUTCDay()).fill(null);
  for (let d = 1; d <= dias; d++) celulas.push(`${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  while (celulas.length % 7) celulas.push(null);
  const semanas = [];
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));
  return semanas;
}

// Mês anterior/seguinte: ('2026-12', 1) → '2027-01'
export function somarMes(chave, n) {
  const [a, m] = chave.split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
}

// Datas especiais do dia (sem a escala). 생일 repete todo ano pelo dia/mês.
export function eventosDoDia(iso, agenda) {
  const md = iso.slice(5, 10);
  return agenda
    .filter(e => e.tipo !== 'inducer' &&
      (e.tipo === 'aniversario' ? String(e.data).slice(5, 10) === md : String(e.data).slice(0, 10) === iso))
    .sort((a, b) => String(a.hora ?? '').localeCompare(String(b.hora ?? '')));
}

// Quem lidera no dia: o 콘티 manda; sem 콘티, a escala.
export function inducerDoDia(iso, agenda, contis = []) {
  const c = contis.find(x => String(x.data).slice(0, 10) === iso && (x.inducer ?? '').trim());
  if (c) return { nome: c.inducer.trim(), deConti: true };
  const e = agenda.find(x => x.tipo === 'inducer' && String(x.data).slice(0, 10) === iso && (x.pessoa ?? '').trim());
  return e ? { nome: e.pessoa.trim(), deConti: false } : null;
}

// A pessoa marcou 불참 nesse dia?
export function estaDeFolga(nome, iso, agenda) {
  const n = String(nome ?? '').replace(/\s+/g, '');
  return !!n && agenda.some(e => e.tipo === 'folga' && String(e.data).slice(0, 10) === iso &&
    String(e.pessoa ?? '').replace(/\s+/g, '') === n);
}

// Datas especiais de hoje até N dias (생일 do ano corrente/seguinte entram também).
export function proximosEventos(agenda, hojeISO, dias = 14) {
  const lista = [];
  for (let k = 0; k <= dias; k++) {
    const iso = new Date(utc(hojeISO) + k * 86400000).toISOString().slice(0, 10);
    for (const e of eventosDoDia(iso, agenda)) if (e.tipo !== 'folga') lista.push({ ...e, dia: iso });
  }
  return lista;
}

// Rótulo de um evento: título, ou "🎂 이름 생일" etc.
export function rotuloEvento(e) {
  const t = TIPOS_AGENDA[e.tipo];
  if (e.titulo) return e.titulo;
  if (e.tipo === 'aniversario') return `${e.pessoa ?? ''} 생일`.trim();
  if (e.tipo === 'folga') return `${e.pessoa ?? ''} 불참`.trim();
  return t?.nome ?? e.tipo;
}

// ---------- 진행순서 (ordem de cada música no culto) ----------
// Botões rápidos do editor (o líder também digita livre)
export const PARTES = ['1절A', '2절A', '3절A', '4절A', '후렴', '1절 전체', '2절 전체', '3절 전체', 'A파트', 'B파트', '브릿지', '전체', '간주', '엔딩',
  '1x', '2x', '(느리게)', '(잠잠히)', '(솔로)', '(다같이)'];

// Mudança de tom (música "E-F"): "E:" no começo; "F:" sempre em linha nova.
export function juntarTom(texto, tom) {
  const t = String(texto ?? '').replace(/[\s,]+$/, '');
  return t ? `${t}\n${tom}: ` : `${tom}: `;
}

// Junta um pedaço ao texto: depois de "2x"/"1x" separa com vírgula; senão com espaço.
export function juntarParte(texto, parte) {
  const t = String(texto ?? '').replace(/[ \t]+$/, '');
  if (!t || t.endsWith('\n')) return t + parte;
  if (/^\d+x$/.test(parte) || /^\(/.test(parte)) return `${t} ${parte}`;
  return /\dx$|\)$/.test(t) ? `${t}, ${parte}` : `${t} ${parte}`;
}

// O 진행순서 mais recente da música (para "지난번 순서"), sem contar um 콘티.
export function ultimaForma(musicaId, contis, itens, exceto = null) {
  const datas = new Map(contis.map(c => [c.id, c.data]));
  return itens
    .filter(i => i.musica_id === musicaId && i.conti_id !== exceto && (i.forma ?? '').trim() && datas.has(i.conti_id))
    .sort((a, b) => (datas.get(a.conti_id) < datas.get(b.conti_id) ? 1 : -1))
    .map(i => ({ forma: i.forma, data: datas.get(i.conti_id), tom: i.tom ?? null }))[0] ?? null;
}

const ORDINAIS = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
// '2026-12-13' → '12월 둘째 주일 (13/12)'
export function nomeDoDomingo(iso) {
  const [, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return `${m}월 ${ORDINAIS[Math.floor((d - 1) / 7)]} 주일 (${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')})`;
}

// Mensagem no formato que a Julia usa no grupo do WhatsApp.
export function mensagemConti(conti, itens, musicas) {
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const linhas = [`#2부 예배 찬양콘티 진행순서 (${String(conti.data).slice(0, 4)}년)`,
    `• ${nomeDoDomingo(conti.data)}${conti.inducer ? ` - ${conti.inducer} 인도` : ''}`];
  [...itens].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)).forEach((i, n) => {
    const m = porMusica.get(i.musica_id);
    const hino = /찬송가/.test(m?.artista ?? '') ? ` (${m.artista.trim()})` : '';
    linhas.push('', `${n + 1}. ${m?.titulo ?? '(삭제된 곡)'}${hino}${i.tom ? ` (${i.tom})` : ''}`);
    if ((i.forma ?? '').trim()) linhas.push(i.forma.trim());
  });
  return linhas.join('\n');
}

// Link do WhatsApp com a mensagem pronta. Sem número: o WhatsApp pergunta para qual conversa (o grupo).
// Com número: abre direto a conversa da pessoa. Número do Brasil sem 55 ganha o 55.
export function linkWhatsApp(msg, numero = '') {
  let n = String(numero ?? '').replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
}

// YouTube: tira o código do vídeo de um link (youtu.be/X, watch?v=X, shorts/X, embed/X, live/X)
export function idYouTube(link) {
  const s = String(link ?? '').trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Playlist sem login: o YouTube toca os vídeos em sequência (até 50)
export function playlistYouTube(links) {
  const ids = links.map(idYouTube).filter(Boolean).slice(0, 50);
  return ids.length ? `https://www.youtube.com/watch_videos?video_ids=${ids.join(',')}` : null;
}

// 이번주 추천 찬양: semana = segunda a domingo, no horário de São Paulo
export const diaSP = ts => new Date(ts).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export function inicioSemana(hojeISO) {
  const d = new Date(utc(hojeISO));
  const volta = (d.getUTCDay() + 6) % 7; // segunda = 0 ... domingo = 6
  d.setUTCDate(d.getUTCDate() - volta);
  return d.toISOString().slice(0, 10);
}
// Separa as recomendações em desta semana e anteriores (mais novas primeiro)
export function recomendacoesDaSemana(lista, hojeISO) {
  const ini = inicioSemana(hojeISO);
  const ord = [...lista].sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));
  return { semana: ord.filter(r => diaSP(r.criado_em) >= ini), antigas: ord.filter(r => diaSP(r.criado_em) < ini) };
}
export const DIAS_SEMANA = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
export const diaDaSemana = ts => DIAS_SEMANA[new Date(utc(diaSP(ts))).getUTCDay()];

// Mensagem do 단톡방 para uma recomendação
export function mensagemRecomendacao(r) {
  const linhas = ['🎧 이번주 추천 찬양', '', r.titulo || '유튜브 영상', r.link];
  if (r.comentario) linhas.push('', `💬 ${r.comentario}`);
  if (r.autor_nome) linhas.push(`- ${r.autor_nome}`);
  return linhas.join('\n');
}
// ❤️ 공감: conta por recomendação e acha a mais curtida (empate = a mais antiga; 0 curtidas = nenhuma)
export function contarCurtidas(curtidas) {
  const m = new Map();
  for (const c of curtidas) m.set(c.recomendacao_id, (m.get(c.recomendacao_id) ?? 0) + 1);
  return m;
}
export function maisCurtida(lista, contagem) {
  let melhor = null;
  for (const r of [...lista].sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))) {
    const n = contagem.get(r.id) ?? 0;
    if (n > 0 && (!melhor || n > (contagem.get(melhor.id) ?? 0))) melhor = r;
  }
  return melhor;
}
// Título do YouTube costuma vir cheio ("은혜 (Grace) - 손경민 | LIVE"): sugere título e artista
export function sugerirMusica(tituloVideo) {
  let t = String(tituloVideo ?? '').replace(/\s*[|│].*$/, '').replace(/\s*[\[【(](?:official|lyrics?|live|mv|m\/v|가사|라이브|공식)[^\])】]*[\])】]/gi, '').trim();
  const p = t.split(/\s+-\s+/);
  if (p.length >= 2) return { titulo: p[0].trim(), artista: p.slice(1).join(' - ').trim() };
  return { titulo: t, artista: '' };
}

// 임시저장: 콘티 em rascunho fica só neste aparelho (localStorage), não vai pro banco
// (decisão do Leonardo, 2026-12-17). Não aparece no 홈, 달력, 통계 nem para os outros.
const CHAVE_RASCUNHOS = 'chanyang-rascunhos';
export function lerRascunhos(storage) {
  try { return JSON.parse(storage.getItem(CHAVE_RASCUNHOS) ?? '[]'); } catch { return []; }
}
export function guardarRascunho(storage, { rid, data, obs, itens }, agora = new Date().toISOString()) {
  const id = rid || `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const lista = lerRascunhos(storage).filter(r => r.rid !== id);
  lista.push({ rid: id, data, obs, itens, salvoEm: agora });
  lista.sort((a, b) => String(a.data).localeCompare(String(b.data)));
  storage.setItem(CHAVE_RASCUNHOS, JSON.stringify(lista));
  return id;
}
export function apagarRascunho(storage, rid) {
  storage.setItem(CHAVE_RASCUNHOS, JSON.stringify(lerRascunhos(storage).filter(r => r.rid !== rid)));
}

// 인도자 sempre com "님" (os 콘티 antigos são "주연님", "우준님"...). O cadastro pode ter "주연" ou "송집사":
// sem isto o 통계 contava a mesma pessoa duas vezes (achado em 17/12/2026).
export function nomeComNim(nome) {
  const n = String(nome ?? '').trim();
  return !n || n.endsWith('님') ? n : n + '님';
}
