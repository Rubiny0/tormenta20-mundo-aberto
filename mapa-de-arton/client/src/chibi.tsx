// Cabecinhas chibi da party: o ícone que representa o jogador (e cada
// companheiro) no mapa, no design de adesivo pedido pelo jogador — só a
// cabeça, olhos enormes e brilhantes, bochechas rosadas, contorno escuro
// grosso e borda branca de adesivo recortado. Os personagens do Painel de
// Personagens têm arte própria gerada fiel ao retrato de cada
// um nesse design (cabecinha automática ao salvar); os demais usam os estilos prontos
// em SVG no mesmo espírito, ou a arte enviada pelo jogador (headUrl),
// recortada em círculo.

// Artes adesivo chibi prontas por personagem (pacote nasce vazio: a
// cabecinha de cada personagem é gerada automaticamente ao salvar no painel).
const PANEL_HEADS: Record<string, string> = {};
export function panelHeadFor(name: string): string | null {
  const first = name.normalize("NFD").replace(/[̀-ͯ]/g, "")
    .trim().toLowerCase().split(/\s+/)[0] ?? "";
  return PANEL_HEADS[first] ?? null;
}
export const HEAD_STYLES = [
  { id: "guerreiro", label: "Guerreiro" },
  { id: "maga", label: "Maga" },
  { id: "elfa", label: "Elfa" },
  { id: "anao", label: "Anão" },
  { id: "ladino", label: "Ladino" },
  { id: "cleriga", label: "Clériga" },
  { id: "barbaro", label: "Bárbaro" },
  { id: "druida", label: "Druida" },
] as const;
export type HeadStyle = (typeof HEAD_STYLES)[number]["id"];
export const asHeadStyle = (s: string): HeadStyle =>
  (HEAD_STYLES.some((h) => h.id === s) ? s : "guerreiro") as HeadStyle;

export interface PartyMemberLike {
  id: number; name: string; headStyle: string; headUrl: string | null; isMain: boolean;
  // Cabecinha sendo gerada automaticamente a partir do retrato do painel
  headPendente?: boolean;
  // "gerada" (adesivo automático, aparece inteiro) ou "enviada" (arte do jogador, recorte circular)
  headOrigem?: string | null;
}

const SKIN: Record<HeadStyle, string> = {
  guerreiro: "#f2c79b", maga: "#f7d7b5", elfa: "#f9e2c4", anao: "#e8b083",
  ladino: "#d99e6a", cleriga: "#f7d7b5", barbaro: "#c98a5a", druida: "#eec39a",
};
const HAIR: Record<HeadStyle, string> = {
  guerreiro: "#5a3a22", maga: "#5b4a8a", elfa: "#e3c268", anao: "#b85a28",
  ladino: "#2e2a33", cleriga: "#e8ddc4", barbaro: "#241d18", druida: "#4a6b3a",
};
const OUTLINE = "#2b1d12";

// Arte da cabecinha centrada em (0,0), raio r — para usar dentro do SVG do mapa.
export function ChibiHeadArt({ style, r }: { style: string; r: number }) {
  const s = asHeadStyle(style);
  const skin = SKIN[s];
  const hair = HAIR[s];
  const k = r / 50;
  const iris = { guerreiro: "#7a4a21", maga: "#6d51b8", elfa: "#2e9e5b", anao: "#5a3a22", ladino: "#3a3f4a", cleriga: "#c98a1b", barbaro: "#4a2c14", druida: "#3f7a3a" }[s];
  const lashes = s === "maga" || s === "elfa" || s === "cleriga" || s === "druida";
  return (
    <g transform={`scale(${k})`}>
      {/* halo branco de adesivo recortado */}
      <ellipse cx="0" cy="0" rx="57" ry="55" fill="#ffffff" />
      {/* cabelo longo atrás do rosto */}
      {(s === "maga" || s === "elfa" || s === "cleriga" || s === "druida") && (
        <path d="M-40,-18 Q-46,30 -34,48 L34,48 Q46,30 40,-18 Q40,-46 0,-46 Q-40,-46 -40,-18Z"
          fill={hair} stroke={OUTLINE} strokeWidth="2.6" />
      )}
      {/* orelhas de elfa */}
      {s === "elfa" && (<>
        <path d="M-34,-6 L-56,-20 L-38,10Z" fill={skin} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M34,-6 L56,-20 L38,10Z" fill={skin} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
      </>)}
      {/* rosto redondo chibi */}
      <path d="M-36,-14 Q-38,22 -18,37 Q0,49 18,37 Q38,22 36,-14 Q33,-40 0,-40 Q-33,-40 -36,-14Z"
        fill={skin} stroke={OUTLINE} strokeWidth="3.2" strokeLinejoin="round" />
      {/* barba do anão */}
      {s === "anao" && (
        <path d="M-36,8 Q-38,44 0,50 Q38,44 36,8 Q24,26 0,26 Q-24,26 -36,8Z"
          fill={hair} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
      )}
      {/* franja / cabelo do topo */}
      {s !== "anao" && s !== "ladino" && s !== "maga" && (
        <path d={s === "barbaro"
          ? "M-38,-8 Q-44,-42 -18,-40 L-24,-52 L-6,-42 L0,-56 L10,-42 L26,-50 L22,-38 Q42,-34 38,-6 Q28,-24 12,-20 Q0,-30 -14,-20 Q-30,-24 -38,-8Z"
          : "M-38,-10 Q-36,-42 0,-42 Q36,-42 38,-10 Q28,-26 14,-22 Q6,-32 -4,-24 Q-24,-28 -38,-10Z"}
          fill={hair} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
      )}
      {s === "anao" && (
        <path d="M-38,-6 Q-40,-34 -14,-40 Q0,-30 14,-40 Q40,-34 38,-6 Q30,-20 16,-18 L-16,-18 Q-30,-20 -38,-6Z"
          fill={hair} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
      )}
      {/* olhos enormes e brilhantes, com cílios */}
      {[-15, 15].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy="8" rx="8.6" ry="11" fill="#fff" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx={cx} cy="9" rx="6" ry="8.6" fill={iris} />
          <ellipse cx={cx} cy="10" rx="3" ry="4.6" fill="#1d1208" />
          <circle cx={cx - 2.2} cy="5" r="2.3" fill="#fff" />
          <circle cx={cx + 2.6} cy="13.5" r="1.3" fill="#fff" opacity="0.9" />
          <path d={`M${cx - 9},5 Q${cx},-5 ${cx + 9},5`} fill="none" stroke={OUTLINE} strokeWidth="4" strokeLinecap="round" />
          {lashes && (
            <path d={`M${cx + (cx < 0 ? -8.6 : 8.6)},4.6 l${cx < 0 ? -3.6 : 3.6},-2.6`} stroke={OUTLINE} strokeWidth="2.8" strokeLinecap="round" />
          )}
        </g>
      ))}
      {/* bochechas rosadas */}
      {s !== "anao" && (<>
        <ellipse cx="-25" cy="21" rx="7" ry="4.2" fill="#f28bb4" opacity="0.55" />
        <ellipse cx="25" cy="21" rx="7" ry="4.2" fill="#f28bb4" opacity="0.55" />
      </>)}
      {s !== "anao" && (
        <path d="M-1.5,19 Q0.5,21 2.5,19.5" fill="none" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" opacity="0.65" />
      )}
      {s !== "anao" && (
        <path d="M-4.5,28 Q0,32 4.5,28" fill="none" stroke={OUTLINE} strokeWidth="2.8" strokeLinecap="round" />
      )}
      {/* acessórios por estilo */}
      {s === "guerreiro" && (<>
        <path d="M-40,-14 Q-38,-44 0,-44 Q38,-44 40,-14 L40,-8 L-40,-8Z" fill="#b9c6d4" stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M-4,-44 Q0,-62 16,-58 Q6,-50 6,-42Z" fill="#c0392b" stroke={OUTLINE} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="0" cy="-16" r="4.5" fill="#ffb020" stroke={OUTLINE} strokeWidth="2.5" />
      </>)}
      {s === "maga" && (<>
        <ellipse cx="0" cy="-26" rx="46" ry="9" fill="#5b439e" stroke={OUTLINE} strokeWidth="2.6" />
        <path d="M-26,-28 Q-20,-66 14,-74 Q2,-52 24,-28Z" fill="#6d51b8" stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M-24,-34 Q0,-27 24,-34 L25,-27 Q0,-20 -25,-27Z" fill="#ffb020" stroke={OUTLINE} strokeWidth="2.5" />
      </>)}
      {s === "ladino" && (<>
        <path d="M-42,20 Q-48,-30 0,-46 Q48,-30 42,20 Q34,-16 0,-18 Q-34,-16 -42,20Z"
          fill="#2f5d43" stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
      </>)}
      {s === "cleriga" && (<>
        <path d="M-34,-24 Q0,-36 34,-24 L34,-16 Q0,-28 -34,-16Z" fill="#ffb020" stroke={OUTLINE} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="0" cy="-24" r="6" fill="#14b8d4" stroke={OUTLINE} strokeWidth="2.5" />
      </>)}
      {s === "barbaro" && (
        <path d="M-37,-16 Q0,-27 37,-16 L37,-7 Q0,-18 -37,-7Z" fill="#c0392b" stroke={OUTLINE} strokeWidth="3" strokeLinejoin="round" />
      )}
      {s === "druida" && (<>
        <path d="M24,-34 Q44,-44 46,-26 Q34,-18 24,-26Z" fill="#57a047" stroke={OUTLINE} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="26" cy="-28" r="5" fill="#f28bb4" stroke={OUTLINE} strokeWidth="2.5" />
      </>)}
      {s === "elfa" && (
        <circle cx="0" cy="-30" r="4.5" fill="#57c785" stroke={OUTLINE} strokeWidth="2.5" />
      )}
    </g>
  );
}

// Cabecinha em HTML (barras, legenda, listas): arte enviada, arte adesivo
// chibi do personagem do painel ou estilo pronto no mesmo espírito.
export function ChibiHead({ member, size = 36 }: { member: PartyMemberLike; size?: number }) {
  const panel = member.headUrl ? null : panelHeadFor(member.name);
  if (panel) {
    return (
      <img src={panel} alt="" aria-hidden width={size} height={size}
        className="shrink-0 object-contain"
        style={{ width: size, height: size, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))" }} />
    );
  }
  if (member.headUrl && member.headOrigem === "gerada") {
    // Cabecinha gerada automaticamente: adesivo recortado, aparece inteira
    return (
      <img src={member.headUrl} alt="" aria-hidden width={size} height={size}
        className="shrink-0 object-contain"
        style={{ width: size, height: size, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))" }} />
    );
  }
  if (member.headUrl) {
    return (
      <img src={member.headUrl} alt="" aria-hidden width={size} height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size, border: "2px solid #fdf6e3", boxShadow: "0 2px 6px rgba(0,0,0,0.45)" }} />
    );
  }
  return (
    <svg width={size} height={size} viewBox="-58 -62 116 118" aria-hidden className="shrink-0"
      style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45))" }}>
      <ChibiHeadArt style={member.headStyle} r={50} />
    </svg>
  );
}

// Fileira de cabecinhas sobrepostas (principal na frente).
export function PartyHeads({ party, size = 34 }: { party: PartyMemberLike[]; size?: number }) {
  const shown = party.slice(0, 6);
  return (
    <span className="inline-flex items-center" aria-hidden>
      {shown.map((m, i) => (
        <span key={m.id} style={{ marginLeft: i === 0 ? 0 : -size * 0.32, zIndex: shown.length - i }} className="relative inline-flex">
          <ChibiHead member={m} size={size} />
        </span>
      ))}
      {party.length > shown.length && (
        <span className="font-display relative inline-flex items-center justify-center rounded-full bg-[#c0392b] font-bold text-white"
          style={{ width: size * 0.72, height: size * 0.72, marginLeft: -size * 0.25, fontSize: size * 0.34, border: "2px solid #fdf6e3" }}>
          +{party.length - shown.length}
        </span>
      )}
    </span>
  );
}
