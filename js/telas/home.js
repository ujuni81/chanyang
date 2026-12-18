// 홈: boas-vindas com o avatar de quem entrou, números rápidos e o 콘티 do próximo domingo.
import { supabase, listar, usuarioId, lerConfig } from '../db.js';
import { podeEditar, proximoConti, proximoDomingo, diasEntre, formatarData, formatarDataCurta, versiculoDoDia, inducerDoDia, mensagemConti, linkWhatsApp, idYouTube, recomendacoesDaSemana, diaDaSemana, diaSP, mensagemRecomendacao, contarCurtidas, maisCurtida, sugerirMusica, proximosEventos, rotuloEvento, TIPOS_AGENDA } from '../logic.js';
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
      ${c ? '' : `<a class="botao coral" href="#/conti/novo?data=${dom}">＋ 콘티 만들기</a>`}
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

    <section id="recs" class="cartao recs"></section>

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

  quadroRecomendacoes(el.querySelector('#recs'), eu, nome, musicas);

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

// 🎧 이번주 추천 찬양: qualquer logado recomenda (link do YouTube + comentário).
// Apaga quem recomendou ou um admin (a regra de verdade está no banco: migracao-7).
async function quadroRecomendacoes(box, eu, nome, musicas) {
  const [r, ad, cu] = await Promise.all([
    supabase.from('recomendacoes').select('*').order('criado_em', { ascending: false }),
    eu ? supabase.from('admins').select('user_id').eq('user_id', eu) : { data: [] },
    supabase.from('curtidas').select('recomendacao_id, user_id'),
  ]);
  if (r.error) { box.hidden = true; return; } // tabela ainda não existe: o 홈 segue sem o quadro
  const admin = !ad.error && ad.data?.length > 0;
  const { semana, antigas } = recomendacoesDaSemana(r.data, hojeISO());
  let verAntigas = false;
  // ❤️ 공감 (se a tabela curtidas ainda não existir, o quadro segue sem o coração)
  const temCurtidas = !cu.error;
  const curtidas = temCurtidas ? cu.data : [];
  // 곡 que já têm o mesmo vídeo do YouTube
  const musicaDoVideo = vid => musicas.find(m => idYouTube(m.youtube) === vid);
  let adicionando = null; // id da recomendação com o formulário "곡에 추가" aberto

  const acoes = x => {
    const n = curtidas.filter(c => c.recomendacao_id === x.id).length;
    const eu_ = curtidas.some(c => c.recomendacao_id === x.id && c.user_id === eu);
    const m = musicaDoVideo(x.video_id);
    const s = sugerirMusica(x.titulo);
    return `<div class="acoes">
        ${temCurtidas ? `<button class="acao curtir ${eu_ ? 'on' : ''}" data-cur="${x.id}" aria-label="공감">${eu_ ? '❤️' : '🤍'} ${n || ''}</button>` : ''}
        ${m ? `<a class="acao" href="#/musica/${m.id}">🎵 곡 보기</a>` : `<button class="acao" data-add="${x.id}">➕ 곡에 추가</button>`}
        <a class="acao" href="${linkWhatsApp(mensagemRecomendacao(x))}" target="_blank" rel="noopener">💬 단톡방</a>
      </div>
      ${adicionando === x.id && !m ? `<form class="add-musica" data-form="${x.id}">
        <input name="titulo" value="${esc(s.titulo)}" placeholder="곡 제목" required maxlength="100">
        <input name="artista" value="${esc(s.artista)}" placeholder="아티스트 (선택)" maxlength="100">
        <button class="botao verde" type="submit">곡에 저장</button>
      </form>` : ''}`;
  };

  const cartao = x => `
    <div class="rec">
      <a class="thumb" href="${esc(x.link)}" target="_blank" rel="noopener">
        <img src="https://i.ytimg.com/vi/${esc(x.video_id)}/mqdefault.jpg" alt="" loading="lazy"><span>▶</span></a>
      <div class="corpo">
        ${!verAntigas && topo?.id === x.id ? '<div class="topo-semana">🏆 이번주 인기</div>' : ''}
        <a class="t" href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.titulo || '유튜브 영상')}</a>
        <div class="quem">${esc(x.autor_nome || '팀원')} · ${verAntigas ? formatarDataCurta(diaSP(x.criado_em)) : diaDaSemana(x.criado_em)}</div>
        ${x.comentario ? `<div class="com">${esc(x.comentario)}</div>` : ''}
        ${acoes(x)}
      </div>
      ${x.criado_por === eu || admin ? `<button class="apagar" data-id="${x.id}" aria-label="삭제">✕</button>` : ''}
    </div>`;

  let topo = null;
  const desenhar = () => {
    const lista = verAntigas ? antigas : semana;
    topo = maisCurtida(semana, contarCurtidas(curtidas));
    box.innerHTML = `
      <div class="topo"><b>🎧 ${verAntigas ? '지난 추천 찬양' : '이번주 추천 찬양'}</b>
        ${verAntigas ? '' : '<button class="mais" id="recMais" aria-label="추천하기">＋</button>'}</div>
      <form id="recForm" hidden>
        <input id="recLink" inputmode="url" placeholder="유튜브 링크 붙여넣기" required>
        <textarea id="recCom" rows="2" maxlength="300" placeholder="한마디 (선택)"></textarea>
        <p class="erro" id="recErro" hidden></p>
        <button class="botao verde" type="submit">추천하기</button>
      </form>
      ${lista.map(cartao).join('') || `<p class="vazio">${verAntigas ? '지난 추천이 없어요' : '이번 주 첫 추천을 남겨 주세요 🌱'}</p>`}
      ${antigas.length || verAntigas ? `<button class="ver-antigas" id="recAntigas">${verAntigas ? '‹ 이번주로 돌아가기' : `지난 추천 보기 (${antigas.length}) ›`}</button>` : ''}`;

    const form = box.querySelector('#recForm');
    box.querySelector('#recMais')?.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) form.querySelector('#recLink').focus(); });
    box.querySelector('#recAntigas')?.addEventListener('click', () => { verAntigas = !verAntigas; desenhar(); });
    // ❤️ 공감: toca = curte; toca de novo = tira
    box.querySelectorAll('[data-cur]').forEach(b => b.onclick = async () => {
      const id = b.dataset.cur, i = curtidas.findIndex(c => c.recomendacao_id === id && c.user_id === eu);
      b.disabled = true;
      const { error } = i >= 0
        ? await supabase.from('curtidas').delete().eq('recomendacao_id', id).eq('user_id', eu)
        : await supabase.from('curtidas').insert({ recomendacao_id: id });
      if (!error) { if (i >= 0) curtidas.splice(i, 1); else curtidas.push({ recomendacao_id: id, user_id: eu }); }
      desenhar();
    });
    // ➕ 곡에 추가: abre título/artista já sugeridos; salva o 곡 com o link do YouTube
    box.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { adicionando = adicionando === b.dataset.add ? null : b.dataset.add; desenhar(); });
    box.querySelectorAll('[data-form]').forEach(f => f.onsubmit = async ev => {
      ev.preventDefault();
      const rec = [...semana, ...antigas].find(x => x.id === f.dataset.form);
      const botao = f.querySelector('button'); botao.disabled = true; botao.textContent = '저장 중…';
      const { data, error } = await supabase.from('musicas').insert({
        titulo: f.titulo.value.trim(), artista: f.artista.value.trim() || null, youtube: rec.link,
      }).select().single();
      if (error) { botao.disabled = false; botao.textContent = '저장하지 못했어요. 다시 시도'; return; }
      musicas.push(data); adicionando = null; desenhar();
    });
    // Apagar com 2 toques (como no resto do app)
    box.querySelectorAll('.apagar').forEach(b => b.onclick = async () => {
      if (b.dataset.certeza !== '1') { b.dataset.certeza = '1'; b.textContent = '삭제?'; b.classList.add('certeza'); return; }
      const { error } = await supabase.from('recomendacoes').delete().eq('id', b.dataset.id);
      if (error) return;
      [semana, antigas].forEach(l => { const i = l.findIndex(x => x.id === b.dataset.id); if (i >= 0) l.splice(i, 1); });
      desenhar();
    });
    form.onsubmit = async ev => {
      ev.preventDefault();
      const erro = form.querySelector('#recErro');
      const vid = idYouTube(form.querySelector('#recLink').value);
      if (!vid) { erro.textContent = '유튜브 링크만 올릴 수 있어요'; erro.hidden = false; return; }
      const botao = form.querySelector('button[type=submit]');
      botao.disabled = true; botao.textContent = '저장 중…';
      const link = 'https://www.youtube.com/watch?v=' + vid;
      let titulo = null;
      try { // título do vídeo, grátis e sem chave
        const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link)}`);
        if (o.ok) titulo = (await o.json()).title ?? null;
      } catch { /* sem título: mostra "유튜브 영상" */ }
      const { data, error } = await supabase.from('recomendacoes').insert({
        link, video_id: vid, titulo,
        comentario: form.querySelector('#recCom').value.trim() || null, autor_nome: nome ? (nome.endsWith('님') ? nome : nome + '님') : null,
      }).select().single();
      if (error) {
        erro.textContent = '저장하지 못했어요. 다시 시도해 주세요'; erro.hidden = false;
        botao.disabled = false; botao.textContent = '추천하기'; return;
      }
      semana.unshift(data);
      desenhar();
    };
  };
  desenhar();
}
