// 홈: boas-vindas com o avatar de quem entrou, números rápidos e o 콘티 do próximo domingo.
import { supabase, listar, usuarioId, lerConfig } from '../db.js';
import { podeEditar, proximoConti, proximoDomingo, diasEntre, formatarData, formatarDataCurta, versiculoDoDia, inducerDoDia, mensagemConti, linkWhatsApp, proximosEventos, rotuloEvento, TIPOS_AGENDA } from '../logic.js';
import { esc, hojeISO, carregando, falhou, ICONES, avatarDe, imgAvatar, temaDe } from '../ui.js';

// Vasinho de planta do banner (desenho simples)
const PLANTA = `<svg class="enfeite" viewBox="0 0 100 115" aria-hidden="true">
  <path d="M50 70 C30 60 18 40 26 22 C40 30 50 48 50 70Z" fill="#8fbf86"/>
  <path d="M50 70 C70 58 84 40 76 18 C62 28 50 46 50 70Z" fill="#7bb174"/>
  <path d="M50 72 C44 50 46 30 52 12 C60 30 58 52 50 72Z" fill="#a3cf96"/>
  <path d="M26 70 H74 L68 108 Q50 114 32 108Z" fill="#f6e6d2"/>
  <rect x="22" y="66" width="56" height="10" rx="5" fill="#fbf1e4"/></svg>`;

const CORES = ['s', 'p', 'y', 'a'];

export async function render(el) {
  carregando(el);
  let contis, itens, musicas, user = null, eu = null;
  try {
    [contis, itens, musicas] = await Promise.all([listar('contis', 'data'), listar('conti_itens', 'ordem'), listar('musicas', 'titulo')]);
    // O nome fica no cadastro de login (user_metadata.nome), não no código
    const { data } = await supabase.auth.getUser();
    user = data?.user ?? null;
    eu = user?.id ?? await usuarioId();
  } catch (e) { return falhou(el, e); }
  // 달력 (se a tabela ainda não existir, o 홈 segue sem ele)
  const ag = await supabase.from('agenda').select('*');
  const agenda = ag.error ? [] : ag.data;
  const config = await lerConfig();

  const nome = user?.user_metadata?.nome ?? '';
  const hoje = hojeISO();
  const c = proximoConti(contis, hoje);
  const porMusica = new Map(musicas.map(m => [m.id, m]));
  const doConti = c ? itens.filter(i => i.conti_id === c.id).sort((a, b) => a.ordem - b.ordem) : [];
  const dom = c?.data ?? proximoDomingo(hoje);
  const prox = proximosEventos(agenda, hoje, 14);

  const quando = d => {
    const n = diasEntre(hoje, d);
    return n === 0 ? '오늘' : n === 1 ? '내일' : `${n}일 후`;
  };
  const dias = diasEntre(hoje, dom);
  const v = versiculoDoDia(hoje);

  // Banner de boas-vindas (avatar fixo no canto; tocar abre nome e tema)
  let html = `
    <section class="boasvindas">
      <button class="trocar-avatar" id="trocar" aria-label="내 설정">${imgAvatar(avatarDe(user))}</button>
      <h1>${nome ? `${esc(nome)}님, ` : ''}안녕하세요 ☀️</h1>
      <p class="sub">오늘도 찬양으로 주님의 이름을 높입시다 🙌</p>
      <div class="verso">“${esc(v.texto)}”<span>${esc(v.ref)}</span></div>
      ${c ? `<a class="botao coral" href="#/conti/${c.id}/ver">${ICONES.play}악보 보기</a>` : `<a class="botao coral" href="#/conti/novo?data=${dom}">＋ 콘티 만들기</a>`}
      ${PLANTA}
    </section>
    <div id="escolha" class="cartao" style="margin-top:14px" hidden>
      <b>내 이름</b>
      <form id="fNome" style="display:flex;gap:10px;align-items:center;margin:8px 0 18px">
        <input id="nome" value="${esc(nome)}" placeholder="예: 우준" maxlength="20" style="flex:1">
        <button class="botao verde" type="submit" style="width:auto;margin:0;padding:12px 18px">저장</button>
      </form>
      <b>테마</b>
      <div class="temas">
        <button class="botao ${temaDe(user) === 'creme' ? 'on' : ''}" data-tema="creme" style="background-color:#f7d6c4">🌸 크림</button>
        <button class="botao ${temaDe(user) === 'azul' ? 'on' : ''}" data-tema="azul" style="background-color:#4b5f7c;color:#fff">🌊 블루</button>
      </div>
    </div>

    <div class="quadros">
      <a class="quadro a" href="#/calendario"><div class="icone">${ICONES.calendario}</div>
        <span>다음 주일</span><b>${dias === 0 ? '오늘' : `D-${dias}`}</b><small>${formatarDataCurta(dom)}</small></a>
      <a class="quadro s" href="${c ? `#/conti/${c.id}/ver` : '#/contis'}" ${c ? `data-escolha="${c.id}"` : ''}><div class="icone">${ICONES.lista}</div>
        <span>이번 콘티</span><b>${doConti.length}곡</b><small>${esc(c?.inducer ?? (inducerDoDia(dom, agenda)?.nome || '인도자 미정'))}</small></a>
      <a class="quadro p" href="#/musicas"><div class="icone">${ICONES.nota}</div>
        <span>등록된 곡</span><b>${musicas.length}</b><small>악보 보관함</small></a>
      <a class="quadro y" href="#/calendario"><div class="icone">${ICONES.estrela}</div>
        <span>다가오는 일정</span><b>${prox.length}</b><small>2주 안</small></a>
    </div>`;

  if (c) {
    html += `
      <h2 class="com-pilula">${formatarDataCurta(c.data)} 찬양 순서 <span class="sub" style="font-weight:600;margin:0">${quando(c.data)}</span><a class="pilula" href="#/contis">전체</a></h2>
      <div class="lista">
        ${doConti.map((i, n) => {
          const m = porMusica.get(i.musica_id);
          return `<a class="linha" href="#/musica/${i.musica_id}">
            <div class="icone peq ${CORES[n % 4]}" style="font-weight:800">${n + 1}</div>
            <div style="min-width:0"><div class="titulo">${esc(m?.titulo ?? '(삭제된 곡)')}</div>
              <div class="info">${esc(m?.artista ?? '') || '&nbsp;'}${i.tom ? `<span class="tom">${esc(i.tom)}</span>` : ''}</div></div>
            <span class="redondo">${ICONES.play}</span>
          </a>`;
        }).join('') || '<p class="vazio">아직 곡이 없어요</p>'}
      </div>
      ${podeEditar(c, eu) ? `<a class="botao" href="#/conti/${c.id}/editar" style="background:var(--cartao)">편집</a>` : ''}
      ${botoesCompartilhar(mensagemConti(c, doConti, musicas), config)}`;
  } else {
    const quem = inducerDoDia(dom, agenda)?.nome;
    html += `
      <h2>다음 주일</h2>
      <div class="cartao"><p class="vazio" style="padding:14px 10px">${formatarData(dom)} 주일 콘티가 아직 없어요 🌱${quem ? `<br><b style="color:var(--texto)">인도: ${esc(quem)}</b>` : ''}</p></div>`;
  }

  // Próximas datas especiais (2 semanas)
  if (prox.length) html += `
    <h2 class="com-pilula">다가오는 일정<a class="pilula" href="#/calendario">달력</a></h2>
    <div class="lista">${prox.slice(0, 5).map(e => `
      <a class="linha" href="#/calendario">
        <div class="icone peq ${TIPOS_AGENDA[e.tipo]?.cor ?? ''}">${TIPOS_AGENDA[e.tipo]?.emoji ?? '•'}</div>
        <div style="min-width:0"><div class="titulo">${esc(rotuloEvento(e))}</div>
          <div class="info">${formatarDataCurta(e.dia)} · ${quando(e.dia)}${e.hora ? ' · ' + esc(e.hora) : ''}</div></div>
      </a>`).join('')}</div>`;

  html += `
    <a class="faixa" href="#/stats"><span class="estrela">⭐</span>
      <div><b>우리 팀이 많이 부른 곡</b>통계에서 확인해 보세요</div><span class="ir">보러 가기</span></a>`;

  el.innerHTML = html;

  // Configurações: nome e tema (o avatar é fixo)
  const caixa = el.querySelector('#escolha');
  el.querySelector('#trocar').onclick = () => { caixa.hidden = !caixa.hidden; };
  caixa.querySelector('#fNome').onsubmit = async ev => {
    ev.preventDefault();
    const novo = caixa.querySelector('#nome').value.trim();
    if (!novo) return;
    const { error } = await supabase.auth.updateUser({ data: { nome: novo } });
    if (!error) location.reload();
  };
  caixa.querySelectorAll('[data-tema]').forEach(b => b.onclick = async () => {
    const { error } = await supabase.auth.updateUser({ data: { tema: b.dataset.tema } });
    if (!error) location.reload();
  });
}

// Dois botões: 단톡방 (o WhatsApp pergunta a conversa → escolher o grupo) e PPT 담당 (abre direto a conversa dele)
function botoesCompartilhar(msg, config) {
  return `<div style="display:flex;gap:10px;margin-top:10px">
    <a class="botao" href="${linkWhatsApp(msg)}" target="_blank" rel="noopener" style="background:var(--salvia)">💬 단톡방에 보내기</a>
    ${config.ppt_whatsapp ? `<a class="botao" href="${linkWhatsApp(msg, config.ppt_whatsapp)}" target="_blank" rel="noopener" style="background:var(--pessego)">📊 PPT 담당에게</a>` : ''}
  </div>`;
}
