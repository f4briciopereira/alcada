// Desenhos em SVG. Nenhum dado de usuário entra aqui, então innerHTML é seguro.

const PESSOAS = {
  1001: { fundo: "#ffd9c7", pele: "#c98a62", cabelo: "#3a2219", roupa: "#0f7a5a", estilo: "longo" },
  1002: { fundo: "#cfe3ff", pele: "#8a5638", cabelo: "#1d1512", roupa: "#ff7a45", estilo: "crespo" },
  1003: { fundo: "#ffe9a8", pele: "#f0c4a0", cabelo: "#8c4a24", roupa: "#3d5a9e", estilo: "coque" },
  1004: { fundo: "#d9f0dc", pele: "#e3ae86", cabelo: "#5b5f66", roupa: "#7a3f5d", estilo: "barba" },
  1005: { fundo: "#f6d3de", pele: "#f3cfb3", cabelo: "#d8d4cf", roupa: "#24786f", estilo: "curto" },
};

const ATRAS = {
  longo: (c) => `<path d="M17 32c0-13 6-19 15-19s15 6 15 19v18H17z" fill="${c}"/>`,
  crespo: (c) => `<g fill="${c}"><circle cx="22" cy="23" r="7"/><circle cx="32" cy="18" r="9"/><circle cx="42" cy="23" r="7"/></g>`,
  coque: (c) => `<g fill="${c}"><circle cx="32" cy="11" r="6"/><circle cx="32" cy="26" r="14"/></g>`,
  barba: () => "",
  curto: (c) => `<path d="M17 38V29c0-11 6-16 15-16s15 5 15 16v9z" fill="${c}"/>`,
};
const FRENTE = {
  longo: (c) => `<path d="M21 29c1-9 6-12 11-12s10 3 11 12c-6 0-12-2-15-6-1 3-4 5-7 6z" fill="${c}"/>`,
  crespo: (c) => `<path d="M21 28c1-7 5-10 11-10s10 3 11 10c-4-3-7-4-11-4s-7 1-11 4z" fill="${c}"/>`,
  coque: (c) => `<path d="M21 29c0-8 5-12 11-12s11 4 11 12c-3-5-7-7-11-7s-8 2-11 7z" fill="${c}"/>`,
  barba: (c) => `<path d="M21 32c0 11 5 15 11 15s11-4 11-15c-2 5-5 6-11 6s-9-1-11-6zM22 25c2-5 5-7 10-7s8 2 10 7c-6-3-14-3-20 0z" fill="${c}"/>`,
  curto: (c) => `<path d="M20 31c0-10 5-14 12-14s12 4 12 14c-2-5-5-7-8-8-4 4-10 6-16 8z" fill="${c}"/><g fill="none" stroke="#3a3f47" stroke-width="1.3"><circle cx="27.5" cy="33" r="3.6"/><circle cx="36.5" cy="33" r="3.6"/><path d="M31.1 33h1.8"/></g>`,
};

export function rosto(compraId) {
  const p = PESSOAS[compraId] ?? PESSOAS[1001];
  const boca = p.estilo === "barba" ? "#fff" : "#7b3527";
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${p.fundo}"/>
    ${ATRAS[p.estilo](p.cabelo)}
    <path d="M12 66c0-11 9-16 20-16s20 5 20 16z" fill="${p.roupa}"/>
    <path d="M28 42h8v9c0 2-2 4-4 4s-4-2-4-4z" fill="${p.pele}"/>
    <ellipse cx="32" cy="32" rx="11" ry="13" fill="${p.pele}"/>
    <g fill="#2a1b16"><circle cx="27.5" cy="33" r="1.3"/><circle cx="36.5" cy="33" r="1.3"/></g>
    ${FRENTE[p.estilo](p.cabelo)}
    <path d="M28.5 39c2 2.2 5 2.2 7 0" fill="none" stroke="${boca}" stroke-width="1.5" stroke-linecap="round"/></svg>`;
}

const EXPRESSOES = {
  feliz: `<path d="M24 34q4-6 8 0M40 34q4-6 8 0" /><path d="M30 41q6 6 12 0"/>`,
  atento: `<path d="M28 31v4M44 31v4"/><path d="M31 42h10"/>`,
  firme: `<path d="M25 33h6M41 33h6"/><path d="M31 41h10"/>`,
};

/** humor: "feliz", "atento" ou "firme" */
export function tino(humor = "feliz") {
  const maos = {
    feliz: `<path d="M12 56Q3 50 4 41M60 56q9-6 8-15"/>`,
    atento: `<path d="M12 56q-7 5-5 12M60 56q9-6 8-15"/>`,
    firme: `<path d="M12 56Q3 50 4 41M60 56q9-6 8-15"/>`,
  }[humor];
  return `<svg viewBox="0 0 72 84" aria-hidden="true">
    <g fill="none" stroke="#d9541f" stroke-width="5" stroke-linecap="round">${maos}<path d="M28 72v8M44 72v8"/></g>
    <path d="M36 14V6" stroke="#102f2a" stroke-width="3"/><circle cx="36" cy="5" r="4" fill="#ffc53d"/>
    <rect x="16" y="46" width="40" height="29" rx="12" fill="#e8622b"/>
    <rect x="11" y="13" width="50" height="40" rx="17" fill="#ff7a45"/>
    <rect x="17" y="21" width="38" height="26" rx="12" fill="#102f2a"/>
    <g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${EXPRESSOES[humor]}</g>
    <circle cx="36" cy="63" r="4" fill="#ffd9c7"/></svg>`;
}
