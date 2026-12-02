// Pequenas ajudas de tela usadas por todas as telas.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ir = caminho => { location.hash = caminho; };

export const ICONES = {
  casa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 3 10.5V21h6.5v-6h5v6H21V10.5z"/></svg>',
  lista: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  nota: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 17.5V6l11-2.5v11.2a3 3 0 1 1-2-2.8V7.1l-7 1.6v8.9a3 3 0 1 1-2-2.8z"/></svg>',
  grafico: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="12" width="4.5" height="9" rx="1.5"/><rect x="9.75" y="7" width="4.5" height="14" rx="1.5"/><rect x="16.5" y="3" width="4.5" height="18" rx="1.5"/></svg>',
  chave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 3 8 21M16 3l-2 18M4 8.5h17M3 15.5h17"/></svg>',
  voltar: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
};

// Ondas do cartão de destaque (como na referência)
export const ONDAS = `<svg viewBox="0 0 400 120" preserveAspectRatio="none" height="110">
  <path d="M0 60 C80 20 150 30 220 55 S340 80 400 45 V120 H0Z" fill="#d6e3e8"/>
  <path d="M0 90 C90 60 170 70 250 85 S350 95 400 75 V120 H0Z" fill="#c4dcc8"/></svg>`;

// Data de hoje no fuso do aparelho, como 'YYYY-MM-DD'
export function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function carregando(el) {
  el.innerHTML = '<p class="vazio">불러오는 중...</p>';
}

export function falhou(el, erro) {
  console.error(erro);
  el.innerHTML = `<p class="erro">문제가 생겼어요: ${esc(erro.message ?? erro)}</p>`;
}
