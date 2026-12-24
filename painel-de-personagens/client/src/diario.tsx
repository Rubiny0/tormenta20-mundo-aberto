// Diário da Campanha: conquistas do personagem + histórico do grupo
// (bestiário, missões com imagem do momento, batalhas e NPCs encontrados).
// Somente leitura na tela — o mestre registra pelas ações do painel.
// Otimizado: o diário só carrega quando a aba abre, as listas são
// paginadas ("mostrar mais"), as imagens são leves com lazy loading e os
// cartões são memoizados, então rolar/buscar não redesenha a tela toda.
// Sem imagem enviada pelo mestre, cada registro ganha arte derivada
// condizente com nome/tipo/lugar (nunca placeholder genérico, emoji ou
// inicial).

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Lock, Maximize2, Search, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { IconePixel } from "./icones-pixel";
import { SeloNovo, useNovidadesVistas } from "./novidades";

type Diario = ApiResponse<typeof api, "listarDiario">;
type Criatura = Diario["criaturas"][number];
type Missao = Diario["missoes"][number];
type Batalha = Diario["batalhas"][number];
type Npc = Diario["npcs"][number];

export interface ConquistaDiario {
  id: number;
  data: string;
  titulo: string;
  descricao: string;
  categoria: string;
  novo: boolean;
  imagemUrl?: string | null;
}

type Secao = "conquistas" | "bestiario" | "missoes" | "batalhas" | "npcs";

const SECOES: { id: Secao; rotulo: string; titulo: string; icone: string }[] = [
  { id: "conquistas", rotulo: "Conquistas", titulo: "🏆 Conquistas", icone: "hud-conquistas" },
  { id: "bestiario", rotulo: "Bestiário", titulo: "🐲 Bestiário", icone: "conq-criatura" },
  { id: "missoes", rotulo: "Missões", titulo: "📜 Missões", icone: "conq-missao" },
  { id: "batalhas", rotulo: "Batalhas", titulo: "⚔️ Histórico de batalhas", icone: "hud-ataque" },
  { id: "npcs", rotulo: "NPCs", titulo: "🧑 NPCs encontrados", icone: "hud-companhia" },
];

const ROTULO_CATEGORIA: Record<string, string> = {
  missao: "Missão concluída", criatura: "Criatura derrotada", nivel: "Nível alcançado",
  item: "Item lendário", reputacao: "Reputação", outro: "Conquista",
};
const ICONE_CATEGORIA: Record<string, string> = {
  missao: "conq-missao", criatura: "conq-criatura", nivel: "conq-nivel",
  item: "conq-item", reputacao: "conq-reputacao", outro: "conq-outro",
};
const ROTULO_STATUS_MISSAO: Record<Missao["status"], string> = {
  completa: "Completa", em_andamento: "Em andamento", falhada: "Falhada",
};
const COR_STATUS_MISSAO: Record<Missao["status"], string> = {
  completa: "#2ee66b", em_andamento: "#fea61e", falhada: "#f96f24",
};
const ROTULO_RESULTADO: Record<Batalha["resultado"], string> = {
  vitoria: "Vitória", derrota: "Derrota", fuga: "Fuga",
  em_andamento: "Em andamento", interrompida: "Interrompida",
};
const COR_RESULTADO: Record<Batalha["resultado"], string> = {
  vitoria: "#2ee66b", derrota: "#f96f24", fuga: "#fea61e",
  em_andamento: "#24ade3", interrompida: "#9dbdc7",
};

function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
function combina(busca: string, ...partes: (string | number)[]): boolean {
  if (!busca) return true;
  return norm(partes.join(" ")).includes(busca);
}

// Numa instalação nova não há arte pré-carregada de criatura, missão,
// batalha ou NPC. Sem imagem enviada pelo mestre, a arte derivada
// abaixo é desenhada a partir do registro.
function artePredefinidaCriatura(_nome: string): string | null { return null; }
function arteBatalha(_nome: string): string | null { return null; }
function artePredefinidaMissao(_titulo: string): string | null { return null; }
function arteNpcConhecido(_nome: string): string | null { return null; }

// ---------- Arte derivada (sem imagem do mestre) ----------

const FUNDOS = [
  ["#0d2b3a", "#071826"], ["#2b1a3a", "#150d24"], ["#12331f", "#081c11"],
  ["#3a2410", "#211207"], ["#33151f", "#1d0a12"], ["#10263d", "#081626"],
] as const;
const PELES = ["#f6d3ae", "#eebd94", "#dda06e", "#c07f4e", "#96603a", "#7fb069", "#9dbdc7"];
const ROUPAS = ["#7c2d12", "#1e3a8a", "#14532d", "#4c1d95", "#831843", "#134e4a", "#713f12"];
const CABELOS = ["#14100e", "#2a1a10", "#6e4423", "#a87b3c", "#d6d3d1", "#7a3b1e", "#374151"];

function FundoArte({ semente, id }: { semente: number; id: string }) {
  const [a, b] = FUNDOS[semente % FUNDOS.length] ?? FUNDOS[0];
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={a} />
          <stop offset="100%" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#${id})`} />
      <circle cx={30 + (semente % 140)} cy={34 + (semente % 26)} r="17" fill="#fde68a" opacity="0.5" />
      <ellipse cx="100" cy="188" rx="86" ry="16" fill="#000" opacity="0.4" />
    </>
  );
}

// Criatura desenhada a partir de nome/tipo: dragão, morto-vivo, besta,
// aranha, serpente, ave, aquática, demônio, gigante, fada, planta, golem
// ou humanoide com a arma que o nome sugere — sempre a criatura certa.
function ArteCriatura({ nome, tipo }: { nome: string; tipo: string }) {
  const texto = norm(`${nome} ${tipo}`);
  const semente = hash(texto);
  const pele = /goblin|orc/.test(texto) ? "#7fb069"
    : /esqueleto|morto|zumbi|vampiro|lich/.test(texto) ? "#e7e5e4"
    : PELES[semente % PELES.length] ?? PELES[0];
  const roupa = /cultista|tenebra|trevas/.test(texto) ? "#3b0764"
    : /salteador|ladino|assassino/.test(texto) ? "#7f1d1d"
    : ROUPAS[semente % ROUPAS.length] ?? ROUPAS[0];
  const id = `dc${semente % 100000}`;
  const olhos = (x1: number, x2: number, y: number, cor = "#fbbf24") => (
    <>
      <circle cx={x1} cy={y} r="4.5" fill={cor} />
      <circle cx={x2} cy={y} r="4.5" fill={cor} />
      <circle cx={x1} cy={y} r="2" fill="#111827" />
      <circle cx={x2} cy={y} r="2" fill="#111827" />
    </>
  );
  let corpo: ReactNode;
  if (/dragao|wyvern|drake/.test(texto)) {
    corpo = (
      <g>
        <path d="M58 92 L8 40 L34 104 L14 92 L44 128 Z" fill={roupa} opacity="0.9" />
        <path d="M142 92 L192 40 L166 104 L186 92 L156 128 Z" fill={roupa} opacity="0.9" />
        <path d="M100 168 C70 150 62 108 78 76 C88 56 112 56 122 76 C138 108 130 150 100 168Z" fill={pele} />
        <path d="M84 66 L72 34 L94 52 M116 66 L128 34 L106 52" stroke={pele} strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M86 122 h28 M88 140 h24" stroke="#00000055" strokeWidth="5" strokeLinecap="round" />
        <path d="M100 168 q34 14 52-4 l-16 2 10-12 q-24 16-46 6Z" fill={pele} />
        {olhos(88, 112, 82, "#f97316")}
        <path d="M88 102 q12 8 24 0 l-5 10 h-4 l-3-7 -3 7 h-4Z" fill="#fff7ed" />
      </g>
    );
  } else if (/esqueleto|morto-vivo|zumbi|lich|fantasma|espectro/.test(texto)) {
    corpo = (
      <g>
        <path d="M64 196 V128 q36-16 72 0 V196Z" fill="#1f2937" />
        {[140, 154, 168].map((y) => (
          <path key={y} d={`M72 ${y} q28 12 56 0`} stroke="#e7e5e4" strokeWidth="6" fill="none" strokeLinecap="round" />
        ))}
        <ellipse cx="100" cy="82" rx="42" ry="48" fill="#e7e5e4" />
        <rect x="82" y="116" width="36" height="22" rx="7" fill="#d6d3d1" />
        <circle cx="82" cy="84" r="11" fill="#111827" />
        <circle cx="118" cy="84" r="11" fill="#111827" />
        <circle cx="82" cy="84" r="4" fill="#22d3ee" />
        <circle cx="118" cy="84" r="4" fill="#22d3ee" />
        <path d="M100 96 l-6 14 h12Z" fill="#111827" />
        {[90, 100, 110].map((x) => <line key={x} x1={x} y1="120" x2={x} y2="134" stroke="#78716c" strokeWidth="3" />)}
      </g>
    );
  } else if (/aranha|escorpiao|inseto|besouro/.test(texto)) {
    corpo = (
      <g stroke={pele} strokeWidth="9" strokeLinecap="round" fill="none">
        <path d="M66 108 L24 76 M62 128 L16 122 M66 148 L28 176 M134 108 L176 76 M138 128 L184 122 M134 148 L172 176" />
        <ellipse cx="100" cy="138" rx="44" ry="40" fill={pele} stroke="none" />
        <circle cx="100" cy="94" r="30" fill={pele} stroke="none" />
        {olhos(88, 112, 90, "#ef4444")}
        <path d="M84 112 l6 14 7-12 M116 112 l-6 14-7-12" fill="#fff7ed" stroke="none" />
      </g>
    );
  } else if (/serpente|cobra|naga|verme|lesma/.test(texto)) {
    corpo = (
      <g>
        <path d="M34 182 q44-30 84-12 q44 18 52-22 q6-34-28-40 q-40-8-44-42" fill="none" stroke={pele} strokeWidth="30" strokeLinecap="round" />
        <path d="M34 182 q44-30 84-12 q44 18 52-22" fill="none" stroke="#00000033" strokeWidth="8" strokeLinecap="round" strokeDasharray="4 16" />
        <ellipse cx="98" cy="58" rx="30" ry="24" fill={pele} />
        {olhos(88, 110, 52, "#ef4444")}
        <path d="M98 76 v14 M98 90 l-9 10 M98 90 l9 10" stroke="#ef4444" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
    );
  } else if (/lobo|cao|cachorro|urso|tigre|leao|pantera|javali|animal|besta|rato|morcego/.test(texto)) {
    const pelo = /lobo|cinzento/.test(texto) ? "#6b7280" : pele;
    corpo = (
      <g>
        <path d="M150 118 q38-16 34-52 l14 38 q-16 30-40 30Z" fill={pelo} />
        <ellipse cx="98" cy="132" rx="58" ry="38" fill={pelo} />
        {[58, 82, 116, 140].map((x) => <rect key={x} x={x - 8} y="156" width="16" height="34" rx="7" fill={pelo} />)}
        <circle cx="52" cy="96" r="34" fill={pelo} />
        <path d="M30 74 L24 40 L52 60 M66 66 L76 34 L88 64" fill={pelo} />
        <ellipse cx="30" cy="112" rx="24" ry="16" fill={pelo} />
        <circle cx="12" cy="108" r="7" fill="#111827" />
        <path d="M22 122 l5 12 6-10 M42 124 l4 11 6-9" fill="#fff7ed" />
        {olhos(44, 66, 92)}
      </g>
    );
  } else if (/ave|aguia|coruja|harpia|grifo|morcego|ptero/.test(texto)) {
    corpo = (
      <g>
        <path d="M72 96 L10 56 L38 122 L18 112 L58 150Z" fill={roupa} />
        <path d="M128 96 L190 56 L162 122 L182 112 L142 150Z" fill={roupa} />
        <ellipse cx="100" cy="128" rx="36" ry="52" fill={pele} />
        <circle cx="100" cy="66" r="30" fill={pele} />
        <path d="M86 84 h28 l-14 22Z" fill="#f59e0b" />
        {olhos(88, 112, 62)}
        <path d="M84 178 l-8 16 M116 178 l8 16" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
      </g>
    );
  } else if (/peixe|tibarao|kraken|polvo|sereia|aquat|marinho|lagarto|jacare|crocodilo|sapo/.test(texto)) {
    corpo = (
      <g>
        <path d="M150 100 L196 58 V142Z" fill={roupa} />
        <ellipse cx="96" cy="104" rx="72" ry="44" fill={pele} />
        <path d="M84 66 q22-26 44-4 q-24 8-44 4Z" fill={roupa} />
        <path d="M86 132 q18 26 42 12 q-22-16-42-12Z" fill={roupa} />
        <circle cx="56" cy="92" r="7" fill="#fbbf24" />
        <circle cx="56" cy="92" r="3" fill="#111827" />
        <path d="M28 116 q22 14 44 4 l-8 12-8-9-8 10-8-10Z" fill="#fff7ed" />
        <path d="M96 66 q14 38 0 76" stroke="#00000044" strokeWidth="6" fill="none" />
      </g>
    );
  } else if (/demonio|infernal|diabo|lefou|tiefling|abissal/.test(texto)) {
    corpo = (
      <g>
        <path d="M62 100 L16 62 L34 126 L20 118 L52 150Z" fill="#450a0a" />
        <path d="M138 100 L184 62 L166 126 L180 118 L148 150Z" fill="#450a0a" />
        <path d="M58 196 V128 q42-20 84 0 V196Z" fill={roupa} />
        <circle cx="100" cy="84" r="40" fill="#b91c1c" />
        <path d="M70 58 Q48 22 76 14 Q66 40 84 50 M130 58 Q152 22 124 14 Q134 40 116 50" fill="#e7e5e4" />
        {olhos(84, 116, 82, "#fde68a")}
        <path d="M82 106 q18 12 36 0 l-7 14-6-9-5 10-5-10-6 9Z" fill="#fff7ed" />
      </g>
    );
  } else if (/golem|construto|estatua|rocha|pedra/.test(texto)) {
    corpo = (
      <g fill="#78716c">
        <rect x="52" y="104" width="96" height="84" rx="14" />
        <rect x="66" y="40" width="68" height="58" rx="12" />
        <rect x="18" y="108" width="34" height="72" rx="14" />
        <rect x="148" y="108" width="34" height="72" rx="14" />
        <path d="M66 130 l26 14-18 18 M134 122 l-22 20 16 16" stroke="#44403c" strokeWidth="5" fill="none" />
        <circle cx="86" cy="68" r="6" fill="#22d3ee" />
        <circle cx="114" cy="68" r="6" fill="#22d3ee" />
        <rect x="86" y="86" width="28" height="6" rx="3" fill="#44403c" />
        <circle cx="100" cy="146" r="13" fill="#22d3ee" opacity="0.85" />
      </g>
    );
  } else if (/planta|treant|arvore|fungo|cogumelo|vinha/.test(texto)) {
    corpo = (
      <g>
        <path d="M84 196 L92 108 h16 L116 196Z" fill="#713f12" />
        <path d="M92 128 L48 92 M108 120 L154 78" stroke="#713f12" strokeWidth="13" strokeLinecap="round" />
        <circle cx="100" cy="66" r="48" fill="#166534" />
        <circle cx="62" cy="86" r="30" fill="#15803d" />
        <circle cx="140" cy="84" r="32" fill="#14532d" />
        {olhos(86, 114, 70, "#fde68a")}
        <path d="M86 94 q14 10 28 0" stroke="#052e16" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
    );
  } else if (/fada|pixie|duende|gnomo/.test(texto)) {
    corpo = (
      <g>
        <ellipse cx="52" cy="92" rx="42" ry="20" fill="#bae6fd" opacity="0.75" transform="rotate(-28 52 92)" />
        <ellipse cx="148" cy="92" rx="42" ry="20" fill="#bae6fd" opacity="0.75" transform="rotate(28 148 92)" />
        <path d="M76 196 L88 122 h24 L124 196Z" fill={roupa} />
        <circle cx="100" cy="88" r="34" fill={pele} />
        <path d="M66 84 q6-40 34-40 q28 0 34 40 q-16-18-34-18 q-18 0-34 18Z" fill={CABELOS[semente % CABELOS.length]} />
        {olhos(88, 112, 90, "#22d3ee")}
        <path d="M90 106 q10 7 20 0" stroke="#7f1d1d" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
    );
  } else {
    // Humanoide (goblin, orc, cultista, salteador, gigante…): orelhas,
    // capuz/barba/chifres e arma conforme o nome e o tipo.
    const gigante = /gigante|ogro|troll|minotauro/.test(texto);
    const capuz = /cultista|salteador|ladino|assassino|necromante|bruxo/.test(texto);
    const orelhaLonga = /goblin|elfo|orc|hobgoblin/.test(texto);
    const barba = /anao|barbaro|gigante|ogro/.test(texto);
    corpo = (
      <g>
        <path d={`M${gigante ? 38 : 56} 196 V132 q44-22 88 0 V196Z`} fill={roupa} />
        <rect x="88" y="150" width="24" height="14" rx="3" fill="#b08954" />
        {orelhaLonga && (
          <>
            <path d="M64 82 L18 58 L52 104Z" fill={pele} />
            <path d="M136 82 L182 58 L148 104Z" fill={pele} />
          </>
        )}
        <circle cx="100" cy="88" r={gigante ? 46 : 40} fill={pele} />
        {capuz ? (
          <path d="M54 96 Q50 34 100 30 Q150 34 146 96 L132 78 Q100 56 68 78Z" fill={roupa} />
        ) : (
          <path d="M60 84 Q62 42 100 42 Q138 42 140 84 Q124 58 100 58 Q76 58 60 84Z"
            fill={CABELOS[semente % CABELOS.length]} />
        )}
        {/minotauro|touro/.test(texto) && (
          <path d="M62 58 Q34 44 40 18 Q62 34 76 44 M138 58 Q166 44 160 18 Q138 34 124 44" fill="#e7e5e4" />
        )}
        {barba && <path d="M70 102 q30 52 60 0 q-6 44-30 52 q-24-8-30-52Z" fill={CABELOS[(semente + 2) % CABELOS.length]} />}
        {olhos(84, 116, 88)}
        <path d={/orc|goblin|ogro|troll/.test(texto)
          ? "M80 112 q20 12 40 0 l-6-14-6 10-8-4-8 4-6-10Z"
          : "M86 112 q14 9 28 0"} fill="#fff7ed" stroke="#7f1d1d" strokeWidth="3" />
        {/machado/.test(texto) && (
          <g><line x1="152" y1="196" x2="138" y2="104" stroke="#713f12" strokeWidth="9" strokeLinecap="round" />
            <path d="M138 104 q44-16 46 22 q-26 14-46-2Z" fill="#cbd5e1" /></g>
        )}
        {/arco|arqueiro/.test(texto) && (
          <g fill="none"><path d="M158 60 Q196 128 158 196" stroke="#713f12" strokeWidth="8" />
            <line x1="158" y1="60" x2="158" y2="196" stroke="#e7e5e4" strokeWidth="3" /></g>
        )}
        {/besta/.test(texto) && (
          <g><rect x="126" y="138" width="58" height="12" rx="5" fill="#713f12" />
            <path d="M176 116 q22 28 0 56" stroke="#cbd5e1" strokeWidth="7" fill="none" /></g>
        )}
        {/cajado|mago|arcanista|feiticeiro|clerigo|druida|cultista/.test(texto) && (
          <g><line x1="156" y1="196" x2="148" y2="66" stroke="#713f12" strokeWidth="8" strokeLinecap="round" />
            <path d="M148 34 l16 24-16 24-16-24Z" fill="#a855f7" /></g>
        )}
        {/espada|guerreiro|paladino|cavaleiro/.test(texto) && (
          <g><line x1="150" y1="196" x2="164" y2="96" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" />
            <line x1="140" y1="168" x2="168" y2="176" stroke="#b08954" strokeWidth="8" strokeLinecap="round" /></g>
        )}
      </g>
    );
  }
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full bg-[#0a1f2e]" role="img" aria-label={`Arte de ${nome}`} preserveAspectRatio="xMidYMid meet">
      <FundoArte semente={semente} id={id} />
      {corpo}
    </svg>
  );
}

// NPC desenhado a partir de quem ele é: ferreiro de martelo, guarda de
// lança, taverneiro de caneca, comerciante de bolsa, nobre de coroa…
function ArteNpc({ nome, quemE }: { nome: string; quemE: string }) {
  const texto = norm(`${nome} ${quemE}`);
  const semente = hash(texto);
  const pele = PELES[semente % 6] ?? PELES[0];
  const roupa = ROUPAS[semente % ROUPAS.length] ?? ROUPAS[0];
  const cabelo = CABELOS[semente % CABELOS.length] ?? CABELOS[0];
  const feminino = /(ela|mulher|garota|senhora|taverneira|ferreira|comerciante|guarda|cleriga|maga|bruxa|nobre|rainha|princesa|barda|ladina)/.test(texto)
    || /a$/.test(norm(nome).split(" ")[0] ?? "");
  const id = `dn${semente % 100000}`;
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full bg-[#0a1f2e]" role="img" aria-label={`Retrato de ${nome}`} preserveAspectRatio="xMidYMid meet">
      <FundoArte semente={semente} id={id} />
      <path d="M52 196 V136 q48-24 96 0 V196Z" fill={roupa} />
      <path d="M86 122 h28 l-14 30Z" fill="#fff3d6" opacity="0.9" />
      <rect x="90" y="158" width="20" height="13" rx="3" fill="#b08954" />
      {/(elfo|elfa)/.test(texto) && (
        <>
          <path d="M64 84 L22 60 L54 106Z" fill={pele} />
          <path d="M136 84 L178 60 L146 106Z" fill={pele} />
        </>
      )}
      <circle cx="100" cy="88" r="40" fill={pele} />
      {feminino ? (
        <path d="M58 150 Q48 44 100 42 Q152 44 142 150 L124 150 Q132 84 100 74 Q68 84 76 150Z" fill={cabelo} />
      ) : (
        <path d="M60 84 Q62 42 100 42 Q138 42 140 84 Q124 58 100 58 Q76 58 60 84Z" fill={cabelo} />
      )}
      {/(anao|ana )/.test(`${texto} `) && !feminino && (
        <path d="M68 102 q32 56 64 0 q-6 48-32 56 q-26-8-32-56Z" fill={cabelo} />
      )}
      <circle cx="84" cy="90" r="4.5" fill="#1f2937" />
      <circle cx="116" cy="90" r="4.5" fill="#1f2937" />
      <path d="M88 112 q12 8 24 0" stroke="#7f1d1d" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/\b(rei|rainha|principe|princesa|nobre|lorde|barao|duque|condessa)\b/.test(texto) && (
        <path d="M72 52 l8-24 12 16 8-26 8 26 12-16 8 24Z" fill="#f59e0b" stroke="#92400e" strokeWidth="3" />
      )}
      {/(ferreiro|ferreira|armeiro)/.test(texto) && (
        <g><line x1="154" y1="196" x2="142" y2="120" stroke="#713f12" strokeWidth="9" strokeLinecap="round" />
          <rect x="122" y="96" width="44" height="26" rx="5" fill="#94a3b8" /></g>
      )}
      {/(guarda|soldado|cavaleiro|paladino|vigia)/.test(texto) && (
        <g><line x1="156" y1="196" x2="156" y2="70" stroke="#713f12" strokeWidth="7" strokeLinecap="round" />
          <path d="M156 34 l13 34 h-26Z" fill="#cbd5e1" /></g>
      )}
      {/(taverneiro|taverneira|estalajadeiro|cozinheir)/.test(texto) && (
        <g><rect x="136" y="146" width="34" height="38" rx="5" fill="#b08954" />
          <path d="M170 154 q20 4 0 22" stroke="#b08954" strokeWidth="7" fill="none" />
          <ellipse cx="153" cy="146" rx="18" ry="7" fill="#fef3c7" /></g>
      )}
      {/(comerciante|mercador|vendedor|lojista)/.test(texto) && (
        <g><path d="M138 196 q-8-38 18-44 q26 6 18 44Z" fill="#713f12" />
          <circle cx="156" cy="172" r="11" fill="#f59e0b" /></g>
      )}
      {/(mago|maga|arcanista|feiticeir|brux|clerig|druida|sacerdot)/.test(texto) && (
        <g><line x1="156" y1="196" x2="148" y2="68" stroke="#713f12" strokeWidth="8" strokeLinecap="round" />
          <path d="M148 36 l16 24-16 24-16-24Z" fill="#38bdf8" /></g>
      )}
      {/(bardo|barda|musico|menestrel)/.test(texto) && (
        <g><ellipse cx="152" cy="164" rx="26" ry="30" fill="#b45309" />
          <circle cx="152" cy="164" r="10" fill="#451a03" />
          <line x1="164" y1="142" x2="188" y2="104" stroke="#713f12" strokeWidth="8" strokeLinecap="round" /></g>
      )}
    </svg>
  );
}

// Cena da missão derivada do lugar, quando o mestre ainda não enviou a
// imagem gerada do momento.
function ArteMissao({ titulo, lugar, status }: { titulo: string; lugar: string; status: Missao["status"] }) {
  const texto = norm(`${titulo} ${lugar}`);
  const semente = hash(texto);
  const id = `dm${semente % 100000}`;
  const bandeira = COR_STATUS_MISSAO[status];
  const cenario = /mar|navio|porto|praia|ilha|rio|ponte|lago/.test(texto) ? "agua"
    : /cripta|tumulo|caverna|masmorra|subterraneo|catacumba/.test(texto) ? "cripta"
    : /cidade|vila|rua|mercado|taverna|castelo|fortaleza|torre/.test(texto) ? "cidade"
    : /deserto|areia|oasis/.test(texto) ? "deserto"
    : /neve|gelo|montanha|pico/.test(texto) ? "neve"
    : /pantano|brejo|lama/.test(texto) ? "pantano"
    : /ruina|templo|altar/.test(texto) ? "ruina"
    : "floresta";
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" role="img"
      aria-label={`Cena de ${titulo}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={cenario === "cripta" ? "#1e1b2e" : "#7dd3fc"} />
          <stop offset="62%" stopColor={cenario === "cripta" ? "#0f0d1a" : "#bae6fd"} />
          <stop offset="100%" stopColor={cenario === "deserto" ? "#fde68a" : cenario === "neve" ? "#f8fafc" : "#166534"} />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${id})`} />
      {cenario !== "cripta" && <circle cx={52 + (semente % 60)} cy="36" r="19" fill="#fde68a" />}
      {cenario === "floresta" || cenario === "pantano" ? (
        <g>
          {[28, 84, 238, 292].map((x, i) => (
            <g key={x}>
              <rect x={x - 5} y="96" width="10" height="62" fill="#713f12" />
              <circle cx={x} cy={72 - (i % 2) * 14} r={34 - (i % 2) * 6} fill={cenario === "pantano" ? "#3f6212" : "#15803d"} />
            </g>
          ))}
          <path d="M118 180 q42-52 84 0Z" fill="#d6c08a" />
          {cenario === "pantano" && <ellipse cx="160" cy="162" rx="96" ry="15" fill="#365314" opacity="0.8" />}
        </g>
      ) : cenario === "agua" ? (
        <g>
          <rect y="112" width="320" height="68" fill="#0369a1" />
          {[24, 96, 188, 262].map((x) => (
            <path key={x} d={`M${x} 132 q16-10 32 0 M${x + 8} 154 q16-10 32 0`} stroke="#bae6fd" strokeWidth="4" fill="none" strokeLinecap="round" />
          ))}
          <path d="M104 118 h112 l-18 26 h-76Z" fill="#713f12" />
          <line x1="160" y1="118" x2="160" y2="42" stroke="#451a03" strokeWidth="6" />
          <path d="M160 44 q52 22 0 58Z" fill="#fff3d6" />
        </g>
      ) : cenario === "cidade" || cenario === "ruina" ? (
        <g>
          {[16, 92, 196, 262].map((x, i) => (
            <g key={x}>
              <rect x={x} y={74 + (i % 2) * 16} width="54" height={106 - (i % 2) * 16} fill={cenario === "ruina" ? "#a8a29e" : "#e7c9a9"} />
              <path d={`M${x - 5} ${74 + (i % 2) * 16} L${x + 27} ${44 + (i % 2) * 16} L${x + 59} ${74 + (i % 2) * 16}Z`}
                fill={cenario === "ruina" ? "#78716c" : "#991b1b"} />
              <rect x={x + 18} y={112 + (i % 2) * 10} width="18" height="30" fill="#451a03" />
            </g>
          ))}
          <path d="M104 180 q56-34 112 0Z" fill="#a8a29e" />
        </g>
      ) : cenario === "cripta" ? (
        <g>
          {[36, 128, 220].map((x) => (
            <g key={x}>
              <rect x={x} y="34" width="26" height="128" fill="#44403c" />
              <rect x={x - 6} y="26" width="38" height="14" fill="#57534e" />
            </g>
          ))}
          <circle cx="160" cy="76" r="30" fill="#f59e0b" opacity="0.35" />
          <path d="M152 108 q8-34 16 0 q-8 10-16 0Z" fill="#fbbf24" />
          <rect x="118" y="140" width="84" height="28" rx="6" fill="#57534e" />
        </g>
      ) : (
        <g>
          <path d="M-10 180 L84 62 L150 180Z" fill={cenario === "deserto" ? "#f59e0b" : "#e2e8f0"} />
          <path d="M110 180 L214 44 L330 180Z" fill={cenario === "deserto" ? "#d97706" : "#cbd5e1"} />
          {cenario === "neve" && <path d="M214 44 l-24 34 h48Z" fill="#ffffff" />}
          {cenario === "deserto" && (
            <g><path d="M262 168 q4-52-14-72 M262 168 q-2-44 22-62" stroke="#166534" strokeWidth="9" fill="none" strokeLinecap="round" />
              <ellipse cx="160" cy="168" rx="58" ry="11" fill="#38bdf8" /></g>
          )}
        </g>
      )}
      <g>
        <line x1="160" y1="180" x2="160" y2="104" stroke="#451a03" strokeWidth="6" strokeLinecap="round" />
        <path d="M160 104 h46 l-12 13 12 13 h-46Z" fill={bandeira} stroke="#07131c" strokeWidth="2" />
      </g>
    </svg>
  );
}

// ---------- Peças da tela ----------

function SeloTeste() {
  return (
    <span className="rounded-full border border-[#07131c] bg-[#fea61e] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#24313a]">
      TESTE
    </span>
  );
}

function Chip({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold"
      style={{ borderColor: cor, color: cor }}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: cor }} />
      {children}
    </span>
  );
}

function LinhaInfo({ icone, rotulo, valor }: { icone: string; rotulo: string; valor: string }) {
  if (!valor) return null;
  return (
    <p className="flex items-start gap-1.5 text-sm leading-snug">
      <IconePixel nome={icone} size={16} className="mt-0.5" />
      <span><span className="text-[var(--dim)]">{rotulo}: </span>{valor}</span>
    </p>
  );
}

function BotaoDetalhes({ aberto, onClick, rotulo }: { aberto: boolean; onClick: () => void; rotulo: string }) {
  return (
    <button type="button" aria-expanded={aberto}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="mt-2 inline-flex min-h-9 items-center gap-1 px-1 text-sm font-semibold text-[#7fe3f2]">
      {aberto ? "Mostrar menos" : rotulo}
      <ChevronDown size={16} aria-hidden className={aberto ? "rotate-180 transition-transform" : "transition-transform"} />
    </button>
  );
}

function VazioDiario({ icone, texto }: { icone: string; texto: string }) {
  return (
    <div className="painel-jrpg flex flex-col items-center gap-2 px-4 py-10 text-center">
      <IconePixel nome={icone} size={44} />
      <p className="max-w-sm leading-relaxed text-[var(--dim)]">{texto}</p>
    </div>
  );
}

// ---------- Visualizador de imagem em tela cheia ----------

interface ImagemAmpliada {
  titulo: string;
  legenda?: string;
  src?: string | null;
  arte?: ReactNode;
}

function SeloAmpliar() {
  return (
    <span aria-hidden
      className="pointer-events-none absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-black/60 text-white">
      <Maximize2 size={15} />
    </span>
  );
}

function VisualizadorImagem({ imagem, onFechar }: { imagem: ImagemAmpliada; onFechar: () => void }) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") onFechar(); };
    document.addEventListener("keydown", aoTeclar);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [onFechar]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/[0.97] pt-safe"
      role="dialog" aria-modal="true" aria-label={`Imagem de ${imagem.titulo}`}
      onClick={onFechar}>
      <div className="flex shrink-0 justify-end px-3 pt-3">
        <button type="button" aria-label="Fechar imagem" onClick={onFechar}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/40 bg-white/10 text-white">
          <X size={22} aria-hidden />
        </button>
      </div>
      <figure className="flex min-h-0 flex-1 items-center justify-center px-3">
        {imagem.src ? (
          <img src={imagem.src} alt={imagem.legenda || imagem.titulo}
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full object-contain" />
        ) : (
          <div onClick={(e) => e.stopPropagation()}
            className="aspect-square w-full max-w-[min(94vw,68dvh)] overflow-hidden rounded-lg">
            {imagem.arte}
          </div>
        )}
      </figure>
      <figcaption className="shrink-0 px-4 pt-3 text-center pb-safe">
        <div className="pb-4">
          <p className="font-grimorio text-xl font-bold leading-snug text-white">{imagem.titulo}</p>
          {imagem.legenda && (
            <p className="mx-auto mt-1 max-w-xl text-sm italic leading-snug text-[#cfe6ec]">{imagem.legenda}</p>
          )}
          <p className="mt-2 text-xs text-[#9dbdc7]">Toque fora da imagem para fechar</p>
        </div>
      </figcaption>
    </div>
  );
}

// Imagem associada a uma conquista: a capa/retrato já cadastrado na missão,
// no NPC ou na criatura que a conquista cita pelo nome; sem citação, a arte
// conhecida do assunto. Sem imagem associada, retorna null.
function imagemDaConquista(c: ConquistaDiario, dados: Diario | undefined): string | null {
  if (c.imagemUrl) return c.imagemUrl;
  const grupos: RegExp[] = [/espada|gorboduc/, /zairon|catedral/, /lena/];
  const citado = (texto: string, nome: string) => {
    const primeiroNome = norm(nome).split(" ")[0] ?? "";
    return primeiroNome.length > 3 && new RegExp(`\\b${primeiroNome}\\b`).test(texto);
  };
  // Primeiro o que o título cita; só depois o que a descrição menciona,
  // para a imagem ser a do assunto da conquista, não de uma citação lateral.
  for (const texto of [norm(c.titulo), norm(`${c.titulo} ${c.descricao}`)]) {
    for (const m of dados?.missoes ?? []) {
      const imagem = m.imagemUrl ?? artePredefinidaMissao(m.titulo);
      if (!imagem) continue;
      if (texto.includes(norm(m.titulo))) return imagem;
      if (grupos.some((g) => g.test(texto) && g.test(norm(m.titulo)))) return imagem;
    }
    for (const criatura of dados?.criaturas ?? []) {
      const imagem = criatura.imagemUrl ?? artePredefinidaCriatura(criatura.nome);
      if (imagem && citado(texto, criatura.nome)) return imagem;
    }
    for (const n of dados?.npcs ?? []) {
      const imagem = n.imagemUrl ?? arteNpcConhecido(n.nome);
      if (imagem && citado(texto, n.nome)) return imagem;
    }
  }
  return artePredefinidaMissao(c.titulo) ?? artePredefinidaCriatura(`${c.titulo} ${c.descricao}`)
    ?? arteNpcConhecido(`${c.titulo} ${c.descricao}`);
}

const CartaoCriatura = memo(function CartaoCriatura({ c, aberto, onAlternar, onAbrirImagem, destaqueNovo = false }: {
  c: Criatura; aberto: boolean; onAlternar: (chave: string) => void;
  onAbrirImagem: (imagem: ImagemAmpliada) => void; destaqueNovo?: boolean;
}) {
  const arte = c.imagemUrl ?? artePredefinidaCriatura(c.nome);
  const abrir = () => onAbrirImagem({
    titulo: c.nome,
    legenda: [c.tipo, c.nd && `ND ${c.nd}`, c.local].filter(Boolean).join(" · "),
    src: arte,
    arte: arte ? undefined : <ArteCriatura nome={c.nome} tipo={c.tipo} />,
  });
  return (
    <li className={`cartao-lista painel-jrpg flex cursor-pointer overflow-hidden ${destaqueNovo ? "quadro-novo" : ""}`} onClick={abrir}>
      <button type="button" aria-label={`Abrir imagem de ${c.nome} em tela cheia`}
        onClick={(e) => { e.stopPropagation(); abrir(); }}
        className="relative w-28 shrink-0 cursor-zoom-in self-stretch sm:w-36">
        {arte ? (
          <img src={arte} alt={`Arte de ${c.nome}`} loading="lazy" decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-top" />
        ) : (
          <div className="absolute inset-0"><ArteCriatura nome={c.nome} tipo={c.tipo} /></div>
        )}
        <SeloAmpliar />
      </button>
      <div className="min-w-0 flex-1 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-grimorio text-lg font-bold leading-tight">{c.nome}</h4>
          {destaqueNovo && <SeloNovo />}
          {c.teste && <SeloTeste />}
          {c.nd && <Chip cor="#fea61e">ND {c.nd}</Chip>}
        </div>
        {c.tipo && <p className="text-sm text-[#7fe3f2]">{c.tipo}</p>}
        <div className="mt-2 space-y-1">
          <LinhaInfo icone="mapa" rotulo="Encontrada em" valor={[c.local, c.dataCampanha].filter(Boolean).join(" · ")} />
          <p className="flex items-center gap-1.5 text-sm">
            <IconePixel nome="hud-ataque" size={16} />
            <span>
              <strong>{c.enfrentadas}</strong> enfrentada{c.enfrentadas === 1 ? "" : "s"}
              {" · "}<strong>{c.derrotadas}</strong> derrotada{c.derrotadas === 1 ? "" : "s"}
            </span>
          </p>
        </div>
        {c.notas && (
          <>
            <p className={`mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#cfe6ec] ${aberto || c.notas.length <= 180 ? "" : "line-clamp-3"}`}>
              {c.notas}
            </p>
            {c.notas.length > 180 && (
              <BotaoDetalhes aberto={aberto} onClick={() => onAlternar(`criatura-${c.id}`)} rotulo="O que o grupo aprendeu" />
            )}
          </>
        )}
      </div>
    </li>
  );
});

const CartaoMissao = memo(function CartaoMissao({ m, aberto, onAlternar, onAbrirImagem, destaqueNovo = false }: {
  m: Missao; aberto: boolean; onAlternar: (chave: string) => void;
  onAbrirImagem: (imagem: ImagemAmpliada) => void; destaqueNovo?: boolean;
}) {
  const arte = m.imagemUrl ?? artePredefinidaMissao(m.titulo);
  const abrir = () => onAbrirImagem({
    titulo: m.titulo,
    legenda: m.momento || [ROTULO_STATUS_MISSAO[m.status], m.lugar].filter(Boolean).join(" · "),
    src: arte,
    arte: arte ? undefined : (
      <div className="h-full w-full"><ArteMissao titulo={m.titulo} lugar={m.lugar} status={m.status} /></div>
    ),
  });
  return (
    <li className={`cartao-lista painel-jrpg cursor-pointer overflow-hidden ${destaqueNovo ? "quadro-novo" : ""}`} onClick={abrir}>
      <figure className="relative aspect-video w-full overflow-hidden bg-[#08141d]">
        {arte ? (
          <img src={arte} alt={m.momento || `Momento da missão ${m.titulo}`}
            loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0"><ArteMissao titulo={m.titulo} lugar={m.lugar} status={m.status} /></div>
        )}
        {m.momento && (
          <figcaption className="texto-sobre-arte pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-2.5 pr-12 pt-8 text-sm italic leading-snug text-[#eafcff]">
            {m.momento}
          </figcaption>
        )}
        <button type="button" aria-label={`Abrir imagem da missão ${m.titulo} em tela cheia`}
          onClick={(e) => { e.stopPropagation(); abrir(); }}
          className="absolute inset-0 h-full w-full cursor-zoom-in">
          <SeloAmpliar />
        </button>
      </figure>
      <div className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-grimorio text-xl font-bold leading-tight">{m.titulo}</h4>
          {destaqueNovo && <SeloNovo />}
          {m.teste && <SeloTeste />}
          <Chip cor={COR_STATUS_MISSAO[m.status]}>{ROTULO_STATUS_MISSAO[m.status]}</Chip>
        </div>
        <div className="mt-2 grid gap-1 sm:grid-cols-2">
          <LinhaInfo icone="hud-companhia" rotulo="Contratante" valor={m.contratante} />
          <LinhaInfo icone="mapa" rotulo="Lugar" valor={m.lugar} />
          <LinhaInfo icone="moedas" rotulo="Recompensa" valor={m.recompensa} />
          <LinhaInfo icone="pergaminho" rotulo="Data" valor={m.dataCampanha} />
        </div>
        {m.resumo && (
          <>
            <p className={`mt-2 whitespace-pre-wrap leading-relaxed text-[#cfe6ec] ${aberto || m.resumo.length <= 220 ? "" : "line-clamp-3"}`}>
              {m.resumo}
            </p>
            {m.resumo.length > 220 && (
              <BotaoDetalhes aberto={aberto} onClick={() => onAlternar(`missao-${m.id}`)} rotulo="Ler o resumo inteiro" />
            )}
          </>
        )}
      </div>
    </li>
  );
});

const CartaoBatalha = memo(function CartaoBatalha({ b, aberto, onAlternar, onAbrirImagem, destaqueNovo = false }: {
  b: Batalha; aberto: boolean; onAlternar: (chave: string) => void;
  onAbrirImagem: (imagem: ImagemAmpliada) => void; destaqueNovo?: boolean;
}) {
  const cor = COR_RESULTADO[b.resultado];
  const temDetalhes = b.resumo.length > 200;
  const arte = b.imagemUrl ?? arteBatalha(b.nome);
  const abrir = () => onAbrirImagem({
    titulo: b.nome,
    legenda: [ROTULO_RESULTADO[b.resultado], b.rodadas != null && `${b.rodadas} rodadas`, b.cenario]
      .filter(Boolean).join(" · "),
    src: arte,
  });
  return (
    <li className={`relative ${temDetalhes ? "cursor-pointer" : ""}`}
      onClick={temDetalhes ? () => onAlternar(`batalha-${b.id}`) : undefined}>
      <span className="losango absolute -left-[38px] top-3 h-7 w-7" aria-hidden
        style={{ borderColor: cor }}>
        <span><IconePixel nome="hud-ataque" size={17} /></span>
      </span>
      <div className={`painel-jrpg overflow-hidden ${destaqueNovo ? "quadro-novo" : ""}`}>
        {arte && (
          <figure className="relative aspect-video w-full overflow-hidden bg-[#08141d]">
            <img src={arte} alt={`Capa da batalha ${b.nome}`}
              loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top" />
            <button type="button" aria-label={`Abrir imagem da batalha ${b.nome} em tela cheia`}
              onClick={(e) => { e.stopPropagation(); abrir(); }}
              className="absolute inset-0 h-full w-full cursor-zoom-in">
              <SeloAmpliar />
            </button>
          </figure>
        )}
        <div className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-grimorio text-lg font-bold leading-tight">{b.nome}</h4>
          {destaqueNovo && <SeloNovo />}
          {b.teste && <SeloTeste />}
          <Chip cor={cor}>{ROTULO_RESULTADO[b.resultado]}</Chip>
          {b.rodadas != null && <Chip cor="#7fe3f2">{b.rodadas} rodada{b.rodadas === 1 ? "" : "s"}</Chip>}
        </div>
        <div className="mt-2 grid gap-1 sm:grid-cols-2">
          <LinhaInfo icone="mapa" rotulo="Cenário" valor={b.cenario} />
          <LinhaInfo icone="hud-companhia" rotulo="Participantes" valor={b.participantes} />
          <LinhaInfo icone="hud-xp" rotulo="XP" valor={b.xp} />
          <LinhaInfo icone="bau" rotulo="Loot" valor={b.loot} />
          <LinhaInfo icone="pergaminho" rotulo="Data" valor={b.dataCampanha} />
        </div>
        {b.resumo && (
          <>
            <p className={`mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#cfe6ec] ${aberto || b.resumo.length <= 200 ? "" : "line-clamp-3"}`}>
              {b.resumo}
            </p>
            {b.resumo.length > 200 && (
              <BotaoDetalhes aberto={aberto} onClick={() => onAlternar(`batalha-${b.id}`)} rotulo="Como foi a batalha" />
            )}
          </>
        )}
        </div>
      </div>
    </li>
  );
});

const CartaoNpc = memo(function CartaoNpc({ n, aberto, onAlternar, onAbrirImagem, destaqueNovo = false }: {
  n: Npc; aberto: boolean; onAlternar: (chave: string) => void;
  onAbrirImagem: (imagem: ImagemAmpliada) => void; destaqueNovo?: boolean;
}) {
  const arte = n.imagemUrl ?? arteNpcConhecido(n.nome);
  const abrir = () => onAbrirImagem({
    titulo: n.nome,
    legenda: [n.quemE, n.onde].filter(Boolean).join(" · "),
    src: arte,
    arte: arte ? undefined : <ArteNpc nome={n.nome} quemE={n.quemE} />,
  });
  return (
    <li className={`cartao-lista painel-jrpg flex cursor-pointer overflow-hidden ${destaqueNovo ? "quadro-novo" : ""}`} onClick={abrir}>
      <button type="button" aria-label={`Abrir retrato de ${n.nome} em tela cheia`}
        onClick={(e) => { e.stopPropagation(); abrir(); }}
        className="relative w-28 shrink-0 cursor-zoom-in self-stretch sm:w-36">
        {arte ? (
          <img src={arte} alt={`Retrato de ${n.nome}`} loading="lazy" decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-top" />
        ) : (
          <div className="absolute inset-0"><ArteNpc nome={n.nome} quemE={n.quemE} /></div>
        )}
        <SeloAmpliar />
      </button>
      <div className="min-w-0 flex-1 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-grimorio text-lg font-bold leading-tight">{n.nome}</h4>
          {destaqueNovo && <SeloNovo />}
          {n.teste && <SeloTeste />}
        </div>
        {n.quemE && <p className="text-sm text-[#7fe3f2]">{n.quemE}</p>}
        <div className="mt-2 space-y-1">
          <LinhaInfo icone="mapa" rotulo="Onde" valor={n.onde} />
          <LinhaInfo icone="conq-reputacao" rotulo="Relação com o grupo" valor={n.relacao} />
          <LinhaInfo icone="hud-historia" rotulo="Última vez visto" valor={n.ultimaVezVisto} />
        </div>
        {n.notas && (
          <>
            <p className={`mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#cfe6ec] ${aberto || n.notas.length <= 180 ? "" : "line-clamp-3"}`}>
              {n.notas}
            </p>
            {n.notas.length > 180 && (
              <BotaoDetalhes aberto={aberto} onClick={() => onAlternar(`npc-${n.id}`)} rotulo="O que o grupo sabe" />
            )}
          </>
        )}
      </div>
    </li>
  );
});

const PAGINA = 12;

export const DiarioTab = memo(function DiarioTab({ nomePersonagem, conquistas }: {
  nomePersonagem: string;
  conquistas: ConquistaDiario[];
}) {
  const [secao, setSecao] = useState<Secao>("conquistas");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [limite, setLimite] = useState(PAGINA);
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(new Set());
  const [imagemAberta, setImagemAberta] = useState<ImagemAmpliada | null>(null);
  const abrirImagem = useCallback((imagem: ImagemAmpliada) => setImagemAberta(imagem), []);
  const fecharImagem = useCallback(() => setImagemAberta(null), []);
  const buscaAdiada = norm(useDeferredValue(busca).trim());

  const diario = useQuery({
    queryKey: ["diario-campanha"],
    queryFn: () => api.listarDiario({}),
    staleTime: 30_000,
  });
  const dados = diario.data;

  // Quadro amarelo de novidade: acende uma vez no que o grupo ganhou de
  // novo e some depois que a secao e vista.
  const destaqueConquistas = useNovidadesVistas("conquista", conquistas, secao === "conquistas");
  const destaqueCriaturas = useNovidadesVistas("criatura", dados?.criaturas ?? [], secao === "bestiario");
  const destaqueMissoes = useNovidadesVistas("missao", dados?.missoes ?? [], secao === "missoes");
  const destaqueBatalhas = useNovidadesVistas("batalha", dados?.batalhas ?? [], secao === "batalhas");
  const destaqueNpcs = useNovidadesVistas("npc", dados?.npcs ?? [], secao === "npcs");
  const novidadesSecao: Record<Secao, number> = {
    conquistas: conquistas.filter((c) => c.novo).length,
    bestiario: (dados?.criaturas ?? []).filter((c) => c.novo).length,
    missoes: (dados?.missoes ?? []).filter((m) => m.novo).length,
    batalhas: (dados?.batalhas ?? []).filter((b) => b.novo).length,
    npcs: (dados?.npcs ?? []).filter((n) => n.novo).length,
  };

  const contagens: Record<Secao, number> = {
    conquistas: conquistas.length,
    bestiario: dados?.criaturas.length ?? 0,
    missoes: dados?.missoes.length ?? 0,
    batalhas: dados?.batalhas.length ?? 0,
    npcs: dados?.npcs.length ?? 0,
  };

  const trocarSecao = (s: Secao) => {
    setSecao(s);
    setBusca("");
    setFiltro("todas");
    setLimite(PAGINA);
  };
  const alternarAberto = useCallback((chave: string) =>
    setAbertos((antes) => {
      const novo = new Set(antes);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    }), []);

  // Filtros da seção atual (categoria, tipo, status, resultado ou relação).
  const filtros = useMemo<{ id: string; rotulo: string }[]>(() => {
    const unicos = (valores: string[], rotulos?: Record<string, string>) =>
      [...new Set(valores.filter(Boolean))].map((v) => ({ id: v, rotulo: rotulos?.[v] ?? v }));
    switch (secao) {
      case "conquistas": return unicos(conquistas.map((c) => c.categoria), ROTULO_CATEGORIA);
      case "bestiario": return unicos((dados?.criaturas ?? []).map((c) => c.tipo));
      case "missoes": return unicos((dados?.missoes ?? []).map((m) => m.status), ROTULO_STATUS_MISSAO);
      case "batalhas": return unicos((dados?.batalhas ?? []).map((b) => b.resultado), ROTULO_RESULTADO);
      case "npcs": return unicos((dados?.npcs ?? []).map((n) => n.relacao));
    }
  }, [secao, conquistas, dados]);

  const conquistasFiltradas = useMemo(() => conquistas.filter((c) =>
    (filtro === "todas" || c.categoria === filtro)
    && combina(buscaAdiada, c.titulo, c.descricao, c.data, ROTULO_CATEGORIA[c.categoria] ?? "")),
  [conquistas, filtro, buscaAdiada]);
  const criaturasFiltradas = useMemo(() => (dados?.criaturas ?? []).filter((c) =>
    (filtro === "todas" || c.tipo === filtro)
    && combina(buscaAdiada, c.nome, c.tipo, c.nd, c.local, c.dataCampanha, c.notas)),
  [dados, filtro, buscaAdiada]);
  const missoesFiltradas = useMemo(() => (dados?.missoes ?? []).filter((m) =>
    (filtro === "todas" || m.status === filtro)
    && combina(buscaAdiada, m.titulo, m.contratante, m.lugar, m.recompensa, m.dataCampanha, m.resumo, m.momento)),
  [dados, filtro, buscaAdiada]);
  const batalhasFiltradas = useMemo(() => (dados?.batalhas ?? []).filter((b) =>
    (filtro === "todas" || b.resultado === filtro)
    && combina(buscaAdiada, b.nome, b.cenario, b.participantes, b.xp, b.loot, b.dataCampanha, b.resumo)),
  [dados, filtro, buscaAdiada]);
  const npcsFiltrados = useMemo(() => (dados?.npcs ?? []).filter((n) =>
    (filtro === "todas" || n.relacao === filtro)
    && combina(buscaAdiada, n.nome, n.quemE, n.onde, n.relacao, n.ultimaVezVisto, n.notas)),
  [dados, filtro, buscaAdiada]);

  const totalSecao = {
    conquistas: conquistasFiltradas.length,
    bestiario: criaturasFiltradas.length,
    missoes: missoesFiltradas.length,
    batalhas: batalhasFiltradas.length,
    npcs: npcsFiltrados.length,
  }[secao];
  const secaoAtual = SECOES.find((s) => s.id === secao) ?? SECOES[0]!;
  const carregandoDiario = secao !== "conquistas" && diario.isLoading;

  const botaoMostrarMais = totalSecao > limite && (
    <button type="button" onClick={() => setLimite((l) => l + PAGINA)}
      className="faixa-menu mx-auto flex min-h-11 items-center gap-2 px-5 font-semibold"
      aria-label={`Mostrar mais registros de ${secaoAtual.rotulo}`}>
      <IconePixel nome="hud-seta" size={16} className="rotate-90" />
      Mostrar mais ({totalSecao - limite} restante{totalSecao - limite === 1 ? "" : "s"})
    </button>
  );
  const vazioBusca = (
    <VazioDiario icone="lupa"
      texto={`Nada encontrado em ${secaoAtual.rotulo} para “${busca.trim()}”${filtro !== "todas" ? " com esse filtro" : ""}.`} />
  );

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-grimorio text-2xl font-bold">Diário da Campanha</h3>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-[var(--dim)]">
          <Lock size={14} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Somente leitura: o mestre registra aqui o que realmente acontecer na
            história. As conquistas são de {nomePersonagem}; bestiário, missões,
            batalhas e NPCs são do grupo inteiro. Toque num cartão com imagem
            para vê-la em tela cheia.
          </span>
        </p>
      </div>

      {/* Resumo clicável das cinco seções */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="tablist" aria-label="Seções do diário">
        {SECOES.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={secao === s.id}
            onClick={() => trocarSecao(s.id)}
            className={`faixa-menu relative flex min-h-[64px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-center${
              // Seção com novidade não vista pisca e brilha em dourado
              // (mesmo efeito da aba Loja); abrir a seção marca como
              // vista e o brilho para.
              novidadesSecao[s.id] > 0 ? " aba-novidade" : ""}`}
            aria-label={`${s.rotulo}, ${contagens[s.id]} registros${novidadesSecao[s.id] > 0 ? `, ${novidadesSecao[s.id]} ${novidadesSecao[s.id] === 1 ? "novidade" : "novidades"}` : ""}`}>
            {novidadesSecao[s.id] > 0 && (
              <span aria-hidden className="absolute -right-1 -top-1 inline-flex items-center rounded-full border-2 border-[#07131c] bg-[#fea61e] px-1.5 py-px text-[11px] font-black leading-tight text-[#24313a] shadow-[0_2px_0_rgba(0,0,0,0.55)]">
                {novidadesSecao[s.id]}
              </span>
            )}
            <IconePixel nome={s.icone} size={22} />
            <span className="text-lg font-bold leading-none tabular-nums">{contagens[s.id]}</span>
            <span className="text-xs leading-tight">{s.rotulo}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-grimorio text-xl font-bold">{secaoAtual.titulo}</h4>
        <label className="relative block w-full sm:w-60">
          <Search size={16} aria-hidden
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input className="campo" style={{ paddingLeft: "2.3rem" }} aria-label={`Buscar em ${secaoAtual.rotulo}`} value={busca}
            onChange={(e) => { setBusca(e.target.value); setLimite(PAGINA); }}
            placeholder={`Buscar em ${secaoAtual.rotulo}…`} />
        </label>
      </div>

      {filtros.length > 1 && (
        <div className="flex flex-wrap gap-1.5" aria-label={`Filtrar ${secaoAtual.rotulo}`}>
          {[{ id: "todas", rotulo: "Todas" }, ...filtros].map((f) => (
            <button key={f.id} type="button" aria-pressed={filtro === f.id}
              onClick={() => { setFiltro(f.id); setLimite(PAGINA); }}
              className="faixa-menu min-h-9 px-3 py-1 text-sm font-semibold">
              {f.rotulo}
            </button>
          ))}
        </div>
      )}

      {carregandoDiario ? (
        <div className="space-y-2" aria-label="Carregando o diário">
          {[0, 1, 2].map((i) => (
            <div key={i} className="painel-jrpg h-28 animate-pulse" aria-hidden />
          ))}
        </div>
      ) : secao !== "conquistas" && diario.isError ? (
        <div className="painel-jrpg px-4 py-8 text-center">
          <p className="leading-relaxed">Não consegui carregar o diário agora.</p>
          <button type="button" onClick={() => void diario.refetch()}
            className="faixa-menu mx-auto mt-3 flex min-h-11 items-center px-5 font-semibold">
            Tentar de novo
          </button>
        </div>
      ) : secao === "conquistas" ? (
        conquistas.length === 0 ? (
          <VazioDiario icone="hud-conquistas"
            texto="Nenhuma conquista registrada — a lenda ainda vai ser escrita na história." />
        ) : conquistasFiltradas.length === 0 ? vazioBusca : (
          <>
            <ol className="relative ml-2 space-y-4 border-l-2 border-[var(--border)] pl-6">
              {conquistasFiltradas.slice(0, limite).map((c) => {
                const imagem = imagemDaConquista(c, dados);
                const abrir = imagem ? () => abrirImagem({
                  titulo: c.titulo,
                  legenda: c.descricao || [ROTULO_CATEGORIA[c.categoria] ?? "Conquista", c.data].filter(Boolean).join(" · "),
                  src: imagem,
                }) : undefined;
                return (
                <li key={c.id} className={`relative rounded-xl ${abrir ? "cursor-pointer" : ""} ${destaqueConquistas.has(c.id) ? "quadro-novo p-2" : ""}`} onClick={abrir}>
                  <span className="losango absolute -left-[38px] top-0.5 h-7 w-7" aria-hidden>
                    <span><IconePixel nome={ICONE_CATEGORIA[c.categoria] ?? "conq-outro"} size={18} /></span>
                  </span>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold uppercase tracking-wide text-[var(--leather)]">
                        {ROTULO_CATEGORIA[c.categoria] ?? "Conquista"}
                        {c.data && <span className="normal-case tracking-normal text-[var(--dim)]"> · {c.data}</span>}
                      </p>
                      <p className="flex flex-wrap items-center gap-1.5 font-grimorio text-lg font-bold leading-snug">
                        {c.titulo}
                        {destaqueConquistas.has(c.id) && <SeloNovo />}
                      </p>
                      {c.descricao && <p className="mt-0.5 whitespace-pre-wrap leading-relaxed">{c.descricao}</p>}
                    </div>
                    {imagem && abrir && (
                      <button type="button" aria-label={`Abrir imagem da conquista ${c.titulo} em tela cheia`}
                        onClick={(e) => { e.stopPropagation(); abrir(); }}
                        className="relative h-20 w-20 shrink-0 cursor-zoom-in overflow-hidden rounded-lg border border-[var(--border)] sm:h-24 sm:w-24">
                        <img src={imagem} alt={`Imagem de ${c.titulo}`} loading="lazy" decoding="async"
                          className="absolute inset-0 h-full w-full object-cover object-top" />
                        <SeloAmpliar />
                      </button>
                    )}
                  </div>
                </li>
                );
              })}
            </ol>
            {botaoMostrarMais}
          </>
        )
      ) : secao === "bestiario" ? (
        (dados?.criaturas.length ?? 0) === 0 ? (
          <VazioDiario icone="conq-criatura"
            texto="Nenhuma criatura encontrada ainda — quando o grupo topar com a primeira, ela entra aqui com arte, ND e o que vocês aprenderem dela." />
        ) : criaturasFiltradas.length === 0 ? vazioBusca : (
          <>
            <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {criaturasFiltradas.slice(0, limite).map((c) => (
                <CartaoCriatura key={c.id} c={c} aberto={abertos.has(`criatura-${c.id}`)}
                  onAlternar={alternarAberto} onAbrirImagem={abrirImagem}
                  destaqueNovo={destaqueCriaturas.has(c.id)} />
              ))}
            </ul>
            {botaoMostrarMais}
          </>
        )
      ) : secao === "missoes" ? (
        (dados?.missoes.length ?? 0) === 0 ? (
          <VazioDiario icone="conq-missao"
            texto="Nenhuma missão registrada ainda — cada missão ganha um cartão com a imagem de um momento marcante dela." />
        ) : missoesFiltradas.length === 0 ? vazioBusca : (
          <>
            <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {missoesFiltradas.slice(0, limite).map((m) => (
                <CartaoMissao key={m.id} m={m} aberto={abertos.has(`missao-${m.id}`)}
                  onAlternar={alternarAberto} onAbrirImagem={abrirImagem}
                  destaqueNovo={destaqueMissoes.has(m.id)} />
              ))}
            </ul>
            {botaoMostrarMais}
          </>
        )
      ) : secao === "batalhas" ? (
        (dados?.batalhas.length ?? 0) === 0 ? (
          <VazioDiario icone="hud-ataque"
            texto="Nenhuma batalha registrada ainda — o histórico de confrontos do grupo vai morar aqui." />
        ) : batalhasFiltradas.length === 0 ? vazioBusca : (
          <>
            <ol className="relative ml-2 space-y-3 border-l-2 border-[var(--border)] pl-6">
              {batalhasFiltradas.slice(0, limite).map((b) => (
                <CartaoBatalha key={b.id} b={b} aberto={abertos.has(`batalha-${b.id}`)}
                  onAlternar={alternarAberto} onAbrirImagem={abrirImagem}
                  destaqueNovo={destaqueBatalhas.has(b.id)} />
              ))}
            </ol>
            {botaoMostrarMais}
          </>
        )
      ) : (
        (dados?.npcs.length ?? 0) === 0 ? (
          <VazioDiario icone="hud-companhia"
            texto="Nenhum NPC encontrado ainda — quem o grupo conhecer pelo caminho entra aqui com retrato, onde foi visto e a relação com vocês." />
        ) : npcsFiltrados.length === 0 ? vazioBusca : (
          <>
            <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {npcsFiltrados.slice(0, limite).map((n) => (
                <CartaoNpc key={n.id} n={n} aberto={abertos.has(`npc-${n.id}`)}
                  onAlternar={alternarAberto} onAbrirImagem={abrirImagem}
                  destaqueNovo={destaqueNpcs.has(n.id)} />
              ))}
            </ul>
            {botaoMostrarMais}
          </>
        )
      )}
      {imagemAberta && <VisualizadorImagem imagem={imagemAberta} onFechar={fecharImagem} />}
    </div>
  );
});
