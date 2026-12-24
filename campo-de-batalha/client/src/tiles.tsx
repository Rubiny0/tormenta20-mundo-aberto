// Tileset CraftPix do campo de batalha: recortes reais das folhas enviadas
// pelo jogador (autotiles de penhasco/grama/terra/água, árvores/pinheiros/
// rochas/troncos/cogumelos e árvores frutíferas/arbustos floridos/ruínas/
// pedras, no estilo CraftPix — pixel-art top-down detalhado, cores ricas,
// contorno suave, luz de cima, objetos com base de grama/sombra) reunidos
// num atlas transparente (assets/tileset-craftpix.webp, células de 64×64,
// 16×9), com tiles irmãos originais desenhados na mesma linguagem para tudo
// que as folhas não cobrem: pisos de cada cenário (grama, terra, caminho de
// pedra, areia, lajes, tábuas, neve, lama, águas, gelo, tapete), paredes
// (tijolo, pedra, cripta, templo, rocha, neve, madeira, janela, fachada,
// deserto, musgo, arcos) e objetos próprios de cada lugar (mesa/balcão/
// lareira/prateleira na taverna, sarcófago/tocha/brasero na cripta, mastro/
// amurada/corda/escotilha no navio, banca/poste/poço na rua, palmeira/cacto/
// tenda no deserto e na praia, cristais/estalactites na caverna). Harmoniza
// com as folhas TX anteriores, substituindo onde o CraftPix é mais rico.
// Objetos altos vazam um pouco para a casa acima, como num RPG 2D, sem
// esconder tokens nem destaques. O mestre pode sobrepor um tile por casa
// (mapa.tiles) e enviar retrato/tokenTipo/aparencia por combatente.

import { memo, type ReactNode } from "react";
import { normalizarArteImagem, type Combatente } from "./batalha";
import atlasCraftPix from "./assets/tileset-craftpix.webp";
// Piso de cada cenário recortado do atlas (uma célula só): é o fundo do
// tabuleiro repetido casa a casa. Repetir o atlas inteiro fazia aparecer
// "outra imagem" (árvores, paredes e objetos de outras células) quando as
// casas saíam da janela virtual ou no zoom out máximo.
import pisoVazio from "./assets/piso-vazio.webp";
import pisoTaverna from "./assets/piso-taverna.webp";
import pisoFloresta from "./assets/piso-floresta.webp";
import pisoCripta from "./assets/piso-cripta.webp";
import pisoRua from "./assets/piso-rua.webp";
import pisoEstrada from "./assets/piso-estrada.webp";
import pisoNavio from "./assets/piso-navio.webp";
import pisoCaverna from "./assets/piso-caverna.webp";
import pisoTemplo from "./assets/piso-templo.webp";
import pisoPantano from "./assets/piso-pantano.webp";
import pisoNeve from "./assets/piso-neve.webp";
import pisoCampo from "./assets/piso-campo.webp";
import pisoDeserto from "./assets/piso-deserto.webp";
import pisoPraia from "./assets/piso-praia.webp";
import pisoRuinas from "./assets/piso-ruinas.webp";

const PISO_CENARIO: Record<string, string> = {
  vazio: pisoVazio, taverna: pisoTaverna, floresta: pisoFloresta,
  cripta: pisoCripta, rua: pisoRua, estrada: pisoEstrada, navio: pisoNavio,
  caverna: pisoCaverna, templo: pisoTemplo, pantano: pisoPantano,
  neve: pisoNeve, campo: pisoCampo, deserto: pisoDeserto, praia: pisoPraia,
  ruinas: pisoRuinas,
};

/** Tile de piso do cenário, para repetir no fundo do tabuleiro. */
export function pisoDoCenario(cenario: string): string {
  return PISO_CENARIO[cenario] ?? pisoFloresta;
}

const TINTA = "#4a3a26";
const CP_COLUNAS = 16;
const CP_LINHAS = 9;

/** Ordem das células no atlas CraftPix (recortes + tiles irmãos). */
const CP_NOMES = [
  "grama-1", "grama-2", "grama-3", "grama-flores", "grama-flores-2", "grama-escura",
  "terra", "terra-estrada", "caminho-pedra", "areia", "areia-praia", "pedra-laje",
  "pedra-rua", "pedra-cripta", "pedra-templo", "pedra-caverna",
  "madeira-1", "madeira-2", "madeira-navio", "madeira-escura", "neve-1", "neve-2",
  "lama", "lama-2", "agua", "agua-pantano", "agua-mar", "gelo", "tapete",
  "passarela", "pergaminho", "parede-tijolo",
  "parede-pedra", "parede-cripta", "parede-templo", "parede-rocha", "parede-neve",
  "parede-madeira", "parede-janela", "parede-fachada", "parede-deserto", "parede-musgo",
  "arco", "arco-cripta", "arvore-1", "arvore-2", "arvore-3",
  "arvore-4", "arvore-5", "macieira", "pinheiro-1", "pinheiro-2", "pinheiro-3",
  "pinheiro-neve", "arvore-pantano", "arbusto-1", "arbusto-2", "arbusto-3",
  "arbusto-flores", "arbusto-azul", "planta-vermelha", "arbusto-neve", "arbusto-pantano",
  "pedra-1", "pedra-2", "pedra-bege", "pedras", "pedra-neve", "toco",
  "tronco-caido", "cogumelos", "cogumelos-vermelhos", "juncos", "monticulo",
  "ruina-torre", "ruina-parede", "ruina-coluna", "ruina-entulho", "penhasco",
  "formacao-rocha", "cristal-rosa", "mato", "mesa", "cadeira", "balcao",
  "barril", "caixote", "bau", "saco", "anfora", "lareira", "prateleira",
  "porta", "placa", "cerca", "feno", "carroca", "banca", "poco", "fonte",
  "banco", "altar", "sarcofago", "lapide", "estatua", "pilar", "circulo",
  "tocha", "brasero", "velas", "cristal", "cristal-azul", "estalagmite",
  "mastro", "amurada", "corda", "escotilha", "cabana", "cabana-neve",
  "cabana-palafita", "tenda", "palmeira", "cacto", "poste", "escada-pedra",
  "escada-madeira", "armadilha", "fenda", "movedica", "oleo", "entulho",
  "monticulo-neve", "arvore-morta", "sombra",
] as const;
type NomeCp = (typeof CP_NOMES)[number];
const CP_INDICE = new Map<string, number>(CP_NOMES.map((nome, i) => [nome, i]));

function hash(x: number, y: number, sal = 0): number {
  let h = (x * 73856093) ^ (y * 19349663) ^ (sal * 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function hashTexto(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function variante<T>(x: number, y: number, lista: readonly T[], sal = 0): T {
  return lista[Math.floor(hash(x, y, sal) * lista.length) % lista.length]!;
}

/** Uma camada do atlas CraftPix sobre a casa (44×44, objetos podem vazar). */
function Camada({
  nome, tamanho = 44, esquerda, topo, opacidade = 1, espelho = false, filtro,
}: {
  nome: NomeCp;
  tamanho?: number;
  esquerda?: number;
  topo?: number;
  opacidade?: number;
  espelho?: boolean;
  filtro?: string;
}) {
  const indice = CP_INDICE.get(nome) ?? 0;
  const col = indice % CP_COLUNAS;
  const lin = Math.floor(indice / CP_COLUNAS);
  return (
    <span
      aria-hidden="true"
      style={{
        position: "absolute",
        left: esquerda ?? (44 - tamanho) / 2,
        top: topo ?? 44 - tamanho + 2,
        width: tamanho,
        height: tamanho,
        backgroundImage: `url(${atlasCraftPix})`,
        backgroundSize: `${CP_COLUNAS * tamanho}px ${CP_LINHAS * tamanho}px`,
        backgroundPosition: `${-col * tamanho}px ${-lin * tamanho}px`,
        backgroundRepeat: "no-repeat",
        imageRendering: "pixelated",
        opacity: opacidade,
        transform: espelho ? "scaleX(-1)" : undefined,
        filter: filtro,
        pointerEvents: "none",
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Piso CraftPix de cada cenário (autotile: variação por casa + bordas)
// ---------------------------------------------------------------------------

function pisoCp(cenario: string, tipo: string, rotulo: string, desenho: string, x: number, y: number, masmorra = false): NomeCp {
  const r = norm(rotulo);
  // Terrenos de autotile (água, caminho, tapete, passarela, gelo, areia,
  // terra arada, calçada) NÃO são um tile quadrado: são desenhados como
  // forma orgânica contínua por cima do piso do cenário (ver
  // TerrenoAutotile), então aqui cai no piso-base do lugar — grama sob o
  // rio e a estrada, tábuas sob o tapete, pedra sob a calçada.
  if (r.includes("ponte")) {
    // Sob a ponte corre o rio/mar do cenário.
    if (cenario === "pantano") return "agua-pantano";
    if (cenario === "navio" || cenario === "praia") return "agua-mar";
    return "agua";
  }
  if ((tipo === "agua" || desenho === "agua") && cenario === "navio") return "agua-mar";
  if (r.includes("conves") || r.includes("palco")) return "madeira-1";
  switch (cenario) {
    case "taverna":
      return "madeira-1";
    case "floresta":
      return hash(x, y, 2) > 0.93
        ? variante(x, y, ["grama-flores", "grama-flores-2"], 3)
        : variante(x, y, ["grama-1", "grama-2", "grama-3", "grama-1"], 1);
    case "cripta":
      // Masmorra: laje gasta de vez em quando quebra a repetição do
      // mesmo tile cinza em todas as casas.
      return masmorra && hash(x, y, 2) > 0.82 ? "pedra-laje" : "pedra-cripta";
    case "rua":
      return "pedra-rua";
    case "estrada":
      return hash(x, y, 2) > 0.94
        ? "grama-flores"
        : variante(x, y, ["grama-2", "grama-1", "grama-3"], 1);
    case "navio":
      return "madeira-1";
    case "caverna":
      return masmorra && hash(x, y, 2) > 0.85 ? "pedra-cripta" : "pedra-caverna";
    case "templo":
      return masmorra && hash(x, y, 2) > 0.82 ? "pedra-laje" : "pedra-templo";
    case "pantano":
      return variante(x, y, ["lama", "lama", "lama", "lama-2"], 1);
    case "neve":
      return "neve-1";
    case "deserto":
      return "areia";
    case "praia":
      return "areia-praia";
    case "ruinas":
      // Masmorra de ruínas é interior de pedra, não gramado.
      if (masmorra) return variante(x, y, ["pedra-laje", "pedra-rua", "pedra-laje"], 1);
      return hash(x, y, 2) > 0.9
        ? "pedra-laje"
        : variante(x, y, ["grama-escura", "grama-2", "grama-escura", "grama-1"], 1);
    case "campo":
      return hash(x, y, 2) > 0.93
        ? variante(x, y, ["grama-flores", "grama-flores-2"], 3)
        : variante(x, y, ["grama-1", "grama-2", "grama-1", "grama-3"], 1);
    default:
      return "pergaminho";
  }
}

/** Parede CraftPix do cenário, com janela/fachada quando encara o piso. */
function paredeCp(cenario: string, rotulo: string, x: number, y: number, sulLivre: boolean, masmorra = false): NomeCp {
  const r = norm(rotulo);
  if (r.includes("janela")) return "parede-janela";
  if (r.includes("fachada")) return "parede-fachada";
  if (r.includes("rocha") || cenario === "caverna") return "parede-rocha";
  if (cenario === "neve") return "parede-neve";
  // Masmorra: nada de parede-musgo (lia como grama/vegetação e
  // confundia parede com chão verde); o filtro escuro no TileArte
  // tira o musgo do próprio tile da cripta.
  if (cenario === "cripta") return masmorra ? "parede-cripta" : variante(x, y, ["parede-cripta", "parede-cripta", "parede-musgo"], 4);
  if (cenario === "templo") return !masmorra && sulLivre && hash(x, y, 8) > 0.78 ? "parede-janela" : "parede-templo";
  if (cenario === "navio") return "parede-madeira";
  if (cenario === "deserto" || cenario === "praia") return "parede-deserto";
  if (cenario === "ruinas") return masmorra ? variante(x, y, ["parede-pedra", "parede-pedra", "parede-musgo"], 4) : variante(x, y, ["parede-musgo", "parede-pedra"], 4);
  if (cenario === "floresta" || cenario === "pantano" || cenario === "campo" || cenario === "estrada") {
    return variante(x, y, ["parede-musgo", "parede-pedra"], 4);
  }
  if (sulLivre && hash(x, y, 8) > 0.7) return cenario === "rua" && hash(x, y, 9) > 0.8 ? "parede-fachada" : "parede-janela";
  return variante(x, y, ["parede-tijolo", "parede-tijolo", "parede-pedra"], 4);
}

interface ObjetoCp {
  nome: NomeCp;
  tamanho: number;
  filtro?: string;
}

/** Sprite CraftPix de um desenho (objeto/cobertura/difícil/perigo da casa). */
function objetoCp(desenho: string, cenario: string, rotulo: string, x: number, y: number): ObjetoCp | null {
  const r = norm(rotulo);
  switch (desenho) {
    case "arvore":
      return {
        nome: cenario === "pantano" ? "arvore-pantano"
          : cenario === "neve" ? "pinheiro-neve"
          : r.includes("frutifera") || r.includes("macieira") ? "macieira"
          : variante(x, y, ["arvore-1", "arvore-2", "arvore-3", "arvore-4", "arvore-5"], 7),
        tamanho: 74,
      };
    case "pinheiro":
      return { nome: cenario === "neve" ? "pinheiro-neve" : variante(x, y, ["pinheiro-1", "pinheiro-2", "pinheiro-3"], 7), tamanho: 72 };
    case "palmeira": return { nome: "palmeira", tamanho: 66 };
    case "arvore-morta": return { nome: "arvore-morta", tamanho: 58 };
    case "arbusto":
      return {
        nome: cenario === "neve" ? "arbusto-neve" : cenario === "pantano" ? "arbusto-pantano"
          : r.includes("florid") ? variante(x, y, ["arbusto-flores", "arbusto-azul"], 7)
          : variante(x, y, ["arbusto-1", "arbusto-2", "arbusto-3", "arbusto-flores"], 7),
        tamanho: 52,
      };
    case "planta-vermelha": return { nome: "planta-vermelha", tamanho: 52 };
    case "juncos": return { nome: "juncos", tamanho: 52 };
    case "mato": return { nome: "mato", tamanho: 48 };
    case "cogumelos": return { nome: variante(x, y, ["cogumelos", "cogumelos-vermelhos"], 7), tamanho: 46 };
    case "tronco": return { nome: r.includes("toco") ? "toco" : "tronco-caido", tamanho: 62 };
    case "toco": return { nome: "toco", tamanho: 50 };
    case "lenha": return { nome: "tronco-caido", tamanho: 52 };
    case "mesa": return { nome: "mesa", tamanho: 54 };
    case "cadeira": return { nome: "cadeira", tamanho: 48 };
    case "balcao": return { nome: "balcao", tamanho: 56 };
    case "barril": return { nome: "barril", tamanho: 48 };
    case "caixote": return { nome: "caixote", tamanho: 50 };
    case "bau": return { nome: "bau", tamanho: 50 };
    case "saco": return { nome: "saco", tamanho: 46 };
    case "balde": return { nome: "anfora", tamanho: 42 };
    case "anfora": return { nome: "anfora", tamanho: 48 };
    case "lareira": return { nome: "lareira", tamanho: 56 };
    case "brasero": return { nome: "brasero", tamanho: 50 };
    case "escada":
      return { nome: cenario === "navio" || cenario === "taverna" ? "escada-madeira" : "escada-pedra", tamanho: 56 };
    case "plataforma": return { nome: "escada-pedra", tamanho: 50 };
    case "porta": return { nome: "porta", tamanho: 54 };
    case "placa": return null;
    case "prateleira": return { nome: "prateleira", tamanho: 54 };
    case "sarcofago": return { nome: "sarcofago", tamanho: 56 };
    case "lapide": return { nome: "lapide", tamanho: 52 };
    case "circulo": return { nome: "circulo", tamanho: 58 };
    case "pilar":
      return { nome: cenario === "ruinas" ? variante(x, y, ["ruina-coluna", "pilar"], 7) : "pilar", tamanho: 60 };
    case "estatua": return { nome: "estatua", tamanho: 60 };
    case "monolito": return { nome: "formacao-rocha", tamanho: 58 };
    case "tocha": return { nome: "tocha", tamanho: 50 };
    case "altar": return { nome: "altar", tamanho: 56 };
    case "banco": return { nome: "banco", tamanho: 54 };
    case "fonte": return { nome: "fonte", tamanho: 58 };
    case "poco": return { nome: "poco", tamanho: 58 };
    case "mastro": return { nome: "mastro", tamanho: 68 };
    case "amurada": return { nome: "amurada", tamanho: 48 };
    case "corda": return { nome: "corda", tamanho: 48 };
    case "escotilha": return { nome: "escotilha", tamanho: 50 };
    case "carroca": return { nome: "carroca", tamanho: 58 };
    case "banca": return { nome: "banca", tamanho: 58 };
    case "cerca": return { nome: "cerca", tamanho: 54 };
    case "feno": return { nome: "feno", tamanho: 52 };
    case "poste": return { nome: "poste", tamanho: 56 };
    case "cacto": return { nome: "cacto", tamanho: 54 };
    case "tenda": return { nome: "tenda", tamanho: 58 };
    case "ruina":
      return {
        nome: r.includes("torre") ? "ruina-torre"
          : r.includes("coluna") ? "ruina-coluna"
          : variante(x, y, ["ruina-parede", "ruina-entulho", "ruina-coluna"], 7),
        tamanho: 62,
      };
    case "penhasco": return { nome: "penhasco", tamanho: 64 };
    case "pedra":
      return {
        nome: cenario === "neve" || r.includes("nevada") ? "pedra-neve"
          : cenario === "deserto" || cenario === "ruinas" ? "pedra-bege"
          : r.includes("pedregulho") || r.includes("pedras") ? "pedras"
          : variante(x, y, ["pedra-1", "pedra-2"], 7),
        tamanho: 56,
      };
    case "cristal":
      return { nome: r.includes("rosa") ? "cristal-rosa" : variante(x, y, ["cristal", "cristal-azul"], 7), tamanho: 52 };
    case "estalagmite": return { nome: "estalagmite", tamanho: 56 };
    case "cabana":
      return {
        nome: cenario === "neve" ? "cabana-neve" : cenario === "pantano" ? "cabana-palafita" : "cabana",
        tamanho: 60,
      };
    case "colina": return { nome: cenario === "neve" ? "monticulo-neve" : "monticulo", tamanho: 56 };
    case "armadilha": return { nome: "armadilha", tamanho: 52 };
    case "fenda": return { nome: "fenda", tamanho: 52 };
    case "movedica": return { nome: "movedica", tamanho: 52 };
    case "oleo": return { nome: "oleo", tamanho: 52 };
    case "monticulo": return { nome: cenario === "neve" ? "monticulo-neve" : "monticulo", tamanho: 54 };
    case "entulho": return { nome: cenario === "ruinas" ? "ruina-entulho" : "entulho", tamanho: 52 };
    case "velas": return { nome: "velas", tamanho: 46 };
    case "arco":
      return { nome: cenario === "cripta" || cenario === "caverna" ? "arco-cripta" : "arco", tamanho: 56 };
    case "objeto": return { nome: "bau", tamanho: 44 };
    case "cobertura":
      if (cenario === "floresta" || cenario === "campo" || cenario === "estrada" || cenario === "pantano" || cenario === "ruinas") {
        return objetoCp("arbusto", cenario, rotulo, x, y);
      }
      if (cenario === "neve") return { nome: "monticulo-neve", tamanho: 52 };
      if (cenario === "deserto") return { nome: "cacto", tamanho: 52 };
      if (cenario === "praia") return { nome: "palmeira", tamanho: 60 };
      return { nome: variante(x, y, ["caixote", "barril", "bau"], 7), tamanho: 50 };
    case "dificil":
      if (cenario === "neve") return { nome: "monticulo-neve", tamanho: 50 };
      if (cenario === "cripta" || cenario === "caverna" || cenario === "rua" || cenario === "ruinas") return { nome: "entulho", tamanho: 50 };
      if (cenario === "pantano") return { nome: "juncos", tamanho: 50 };
      if (cenario === "templo") return { nome: "velas", tamanho: 44 };
      if (cenario === "navio") return { nome: "corda", tamanho: 48 };
      if (cenario === "deserto" || cenario === "praia") return { nome: "movedica", tamanho: 50 };
      if (cenario === "taverna") return { nome: "cadeira", tamanho: 46 };
      return { nome: "mato", tamanho: 48 };
    case "perigo": return { nome: "armadilha", tamanho: 52 };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Objetos / paredes / terreno de cada cenário
// ---------------------------------------------------------------------------

function ObjetoTile({ desenho, x, y, cenario }: { desenho: string; x: number; y: number; cenario: string }) {
  const v = hash(x, y, 3);
  const espelho = v > 0.5 ? -1 : 1;
  const g = (filhos: ReactNode) => (
    <g transform={`translate(22 22) scale(${espelho} 1) translate(-22 -22)`}>{filhos}</g>
  );
  const traco = { stroke: TINTA, strokeWidth: 1.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

  switch (desenho) {
    case "arvore":
      return g(<g {...traco}>
        <path d="M20 40 L21 26 H24 L25 40 Z" fill="#7c5a33" />
        <circle cx="22" cy="17" r="12" fill={v > 0.5 ? "#5d7d3c" : "#6b8c46"} />
        <circle cx="13" cy="22" r="8" fill="#54743a" />
        <circle cx="31" cy="22" r="8" fill="#668a44" />
        <path d="M16 12 q3 -3 7 -2 M24 20 q4 -2 7 1" fill="none" stroke="#8fae5f" strokeWidth="2" />
        {v > 0.6 && <><circle cx="17" cy="18" r="1.7" fill="#b84a39" /><circle cx="28" cy="13" r="1.7" fill="#b84a39" /></>}
      </g>);
    case "pinheiro":
      return g(<g {...traco}>
        <path d="M20 41 L21 32 H24 L25 41 Z" fill="#6b4a2a" />
        <path d="M22 3 L33 20 H27 L36 33 H8 L17 20 H11 Z" fill="#3f6248" />
        <path d="M14 24 q8 -4 16 0 M17 15 q5 -3 10 0" fill="none" stroke="#e8f0f0" strokeWidth="2.2" />
      </g>);
    case "arvore-morta":
      return g(<g {...traco} fill="none">
        <path d="M22 42 L21 18 M21 24 L11 13 M21 20 L32 9 M11 13 L8 7 M32 9 L36 5 M21 30 L31 24" stroke="#5c4a36" strokeWidth="3.4" />
        <path d="M14 40 q8 -3 16 0" stroke="#5c663f" strokeWidth="2" />
      </g>);
    case "arbusto":
      return g(<g {...traco}>
        <circle cx="15" cy="28" r="9" fill="#668a44" />
        <circle cx="28" cy="27" r="10" fill="#5d7d3c" />
        <circle cx="22" cy="20" r="8" fill="#73964e" />
        <path d="M14 24 q3 -3 6 -1 M25 18 q3 -2 6 0" fill="none" stroke="#9ab86e" strokeWidth="2" />
        {cenario === "neve" && <path d="M13 21 q9 -6 18 0" fill="none" stroke="#fff" strokeWidth="3" />}
      </g>);
    case "tronco":
      return g(<g {...traco}>
        <rect x="5" y="24" width="34" height="11" rx="5" fill="#8a6238" />
        <ellipse cx="8" cy="29.5" rx="4" ry="5" fill="#d9b57e" />
        <ellipse cx="8" cy="29.5" rx="1.8" ry="2.6" fill="none" stroke="#a97c46" />
        <path d="M14 27 h20 M16 32 h16" stroke="#6b4a2a" fill="none" />
        <path d="M28 24 q1 -6 6 -8" fill="none" stroke="#5d7d3c" strokeWidth="2.4" />
      </g>);
    case "mesa":
      return g(<g {...traco}>
        <rect x="4" y="12" width="36" height="20" rx="3" fill="#a97c46" />
        <path d="M4 19 H40 M4 26 H40" stroke="#8a6238" fill="none" />
        <rect x="7" y="32" width="4" height="7" fill="#7c5a33" /><rect x="33" y="32" width="4" height="7" fill="#7c5a33" />
        <path d="M13 15 h6 v6 h-6 Z M14 15 q2 -3 4 0" fill="#d9c9a8" />
        <circle cx="30" cy="22" r="4" fill="#e8e0cc" /><circle cx="30" cy="22" r="2" fill="#c9a86a" stroke="none" />
        {v > 0.5 && <path d="M22 13 v7 M20 13 h4" stroke="#7a4a5e" strokeWidth="2.4" fill="none" />}
      </g>);
    case "cadeira":
      return g(<g {...traco}>
        <rect x="13" y="8" width="18" height="16" rx="2" fill="#8a6238" />
        <path d="M17 12 v8 M22 12 v8 M27 12 v8" stroke="#6b4a2a" fill="none" />
        <rect x="11" y="24" width="22" height="6" rx="2" fill="#a97c46" />
        <path d="M14 30 v9 M30 30 v9" stroke="#6b4a2a" strokeWidth="3" fill="none" />
      </g>);
    case "balcao":
      return g(<g {...traco}>
        <rect x="2" y="16" width="40" height="18" fill="#8a6238" />
        <rect x="0" y="11" width="44" height="7" rx="2" fill="#c49a5e" />
        <path d="M10 20 v11 M20 20 v11 M30 20 v11" stroke="#6b4a2a" fill="none" />
        <path d="M9 4 v7 M8 11 h3 M21 3 v8 M20 11 h3 M33 5 v6" stroke="#4e6b4a" strokeWidth="3" fill="none" />
        <circle cx="15" cy="9" r="2.6" fill="#d9c9a8" />
      </g>);
    case "barril":
      return g(<g {...traco}>
        <path d="M13 8 q9 -3 18 0 l2 28 q-11 3 -22 0 Z" fill="#a97c46" />
        <path d="M11.5 16 q10.5 3 21 0 M11.5 29 q10.5 3 21 0" fill="none" stroke="#5c4630" strokeWidth="2.6" />
        <path d="M18 7 v30 M26 7 v30" stroke="#8a6238" fill="none" />
        <ellipse cx="22" cy="8" rx="9" ry="2.6" fill="#c49a5e" />
      </g>);
    case "caixote":
      return g(<g {...traco}>
        <rect x="8" y="10" width="28" height="28" fill="#b0824f" />
        <path d="M8 10 L36 38 M36 10 L8 38 M8 24 H36" stroke="#8a6238" fill="none" />
        <rect x="8" y="10" width="28" height="28" fill="none" />
      </g>);
    case "lareira":
      return g(<g {...traco}>
        <path d="M6 40 V16 q16 -11 32 0 V40 Z" fill="#8d7a68" />
        <path d="M13 40 V24 q9 -7 18 0 V40 Z" fill="#3a2a1e" />
        <path d="M16 38 h12" stroke="#6b4a2a" strokeWidth="4" />
        <path d="M22 20 q6 8 2 14 q-2 3 -5 1 q-4 -3 -1 -8 q1 3 3 3 q-1 -6 1 -10Z" fill="#e07b2a" stroke="#b84a39" />
        <path d="M22 27 q3 4 1 7 q-3 1 -4 -2 q0 -3 3 -5Z" fill="#f3c94e" stroke="none" />
      </g>);
    case "escada":
      return g(<g {...traco}>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={5 + i * 3} y={32 - i * 8} width={34 - i * 6} height="8" fill={i % 2 ? "#a97c46" : "#b98d55"} />
        ))}
        <path d="M7 32 L37 8" stroke="#6b4a2a" strokeWidth="2.6" fill="none" />
      </g>);
    case "porta":
      return g(<g {...traco}>
        <path d="M12 42 V14 q10 -9 20 0 V42 Z" fill="#7c5a33" />
        <path d="M17 42 V17 M22 42 V13 M27 42 V17" stroke="#5c4630" fill="none" />
        <path d="M12 24 h20 M12 34 h20" stroke="#3f3a34" strokeWidth="2.6" fill="none" />
        <circle cx="28" cy="29" r="2.4" fill="none" stroke="#d9a441" strokeWidth="2" />
      </g>);
    case "prateleira":
      return g(<g {...traco}>
        <rect x="3" y="8" width="38" height="4" fill="#8a6238" />
        <rect x="3" y="24" width="38" height="4" fill="#8a6238" />
        {[8, 15, 23, 31].map((bx, i) => (
          <path key={bx} d={`M${bx} ${i % 2 ? 14 : 15} v${i % 2 ? 10 : 9} M${bx - 2.4} 24 v-6 q0 -2 2.4 -2 q2.4 0 2.4 2 v6`} fill={["#4e6b4a", "#7a4a5e", "#3c6ea5", "#9a5b13"][i]} />
        ))}
        {[11, 20, 29].map((bx, i) => (
          <rect key={bx} x={bx - 3} y={31} width="6" height="9" fill={["#a83a2a", "#3f7d4e", "#8a6238"][i]} />
        ))}
      </g>);
    case "sarcofago":
      return g(<g {...traco}>
        <path d="M15 4 h14 l4 12 -3 24 H14 L11 16 Z" fill="#9a8f7d" />
        <path d="M17 8 h10 l3 10 -2 18 H16 L14 18 Z" fill="#b3a78f" />
        <path d="M22 13 v14 M17 19 h10" stroke="#6b5d49" strokeWidth="2.4" fill="none" />
        <circle cx="22" cy="10" r="2.4" fill="#d9c9a8" />
        {v > 0.55 && <path d="M15 34 l5 -4 l4 5" fill="none" stroke="#6b5d49" />}
      </g>);
    case "pilar":
      return g(<g {...traco}>
        <rect x="10" y="5" width="24" height="6" fill="#b3a78f" />
        <rect x="14" y="11" width="16" height="24" fill="#c2b59c" />
        <path d="M19 12 v22 M25 12 v22" stroke="#978d7d" fill="none" />
        <rect x="10" y="35" width="24" height="6" fill="#b3a78f" />
        {v > 0.6 && <path d="M16 20 l5 5 l-3 6" fill="none" stroke="#7d7264" />}
      </g>);
    case "estatua":
      return g(<g {...traco}>
        <rect x="12" y="34" width="20" height="7" fill="#978d7d" />
        <circle cx="22" cy="9" r="5" fill="#b3a78f" />
        <path d="M16 34 q0 -14 6 -17 q6 3 6 17 Z" fill="#a99c86" />
        <path d="M17 22 q-6 2 -7 8 M27 22 q6 -3 5 -10" fill="none" stroke="#a99c86" strokeWidth="4" />
        <path d="M32 5 v14" stroke="#d9a441" strokeWidth="2.4" />
      </g>);
    case "tocha":
      return g(<g {...traco}>
        <path d="M22 42 L20 24 h4 Z" fill="#6b4a2a" />
        <path d="M17 24 h10 l-2 -6 h-6 Z" fill="#3f3a34" />
        <path d="M22 3 q7 8 3 14 q-3 4 -7 1 q-4 -4 0 -9 q1 3 3 4 q-1 -6 1 -10Z" fill="#e07b2a" stroke="#b84a39" />
        <circle cx="22" cy="14" r="11" fill="#f3c94e" opacity="0.22" stroke="none" />
      </g>);
    case "altar":
      return g(<g {...traco}>
        <rect x="5" y="20" width="34" height="7" fill="#e8e0cc" />
        <path d="M9 27 v12 M35 27 v12 M9 33 h26" stroke="#b3a78f" strokeWidth="3.4" fill="none" />
        <path d="M13 20 v-7 M31 20 v-7" stroke="#e8e0cc" strokeWidth="3.4" />
        <path d="M13 8 q3 3 0 5 q-3 -2 0 -5Z M31 8 q3 3 0 5 q-3 -2 0 -5Z" fill="#f3c94e" stroke="#d98a16" />
        <path d="M22 12 l3 5 h-6 Z" fill="#d9a441" />
      </g>);
    case "banco":
      return g(<g {...traco}>
        <rect x="4" y="16" width="36" height="7" rx="2" fill="#8a6238" />
        <rect x="4" y="27" width="36" height="6" rx="2" fill="#a97c46" />
        <path d="M9 23 v4 M35 23 v4 M9 33 v7 M35 33 v7" stroke="#6b4a2a" strokeWidth="3" fill="none" />
      </g>);
    case "fonte":
      return g(<g {...traco}>
        <ellipse cx="22" cy="29" rx="16" ry="9" fill="#b3a78f" />
        <ellipse cx="22" cy="27" rx="13" ry="6.4" fill="#7fb3c8" />
        <path d="M22 27 V12 M17 16 q5 -5 10 0" fill="none" stroke="#978d7d" strokeWidth="3.4" />
        <path d="M17 17 q-2 5 0 8 M27 17 q2 5 0 8" fill="none" stroke="#7fb3c8" strokeWidth="2" />
      </g>);
    case "mastro":
      return g(<g {...traco}>
        <path d="M22 42 V4" stroke="#6b4a2a" strokeWidth="5" />
        <path d="M22 7 q15 6 13 20 q-8 -3 -13 -2 Z" fill="#efe3c8" />
        <path d="M22 10 L6 38 M22 6 L38 38" stroke="#8a7a5c" strokeWidth="1.4" fill="none" />
        <path d="M22 4 l9 3 -9 3 Z" fill="#b84a39" />
        <ellipse cx="22" cy="40" rx="9" ry="3" fill="#8a6238" />
      </g>);
    case "amurada":
      return g(<g {...traco}>
        <rect x="0" y="14" width="44" height="6" fill="#8a6238" />
        {[4, 14, 24, 34].map((px) => <rect key={px} x={px} y="20" width="5" height="18" fill="#a97c46" />)}
        <rect x="0" y="36" width="44" height="4" fill="#7c5a33" />
      </g>);
    case "corda":
      return g(<g fill="none" {...traco}>
        <circle cx="22" cy="24" r="13" stroke="#c9a86a" strokeWidth="4" />
        <circle cx="22" cy="24" r="8" stroke="#b08d4f" strokeWidth="3.4" />
        <circle cx="22" cy="24" r="3.6" stroke="#c9a86a" strokeWidth="2.6" />
        <path d="M33 32 q7 3 6 9" stroke="#b08d4f" strokeWidth="3" />
      </g>);
    case "escotilha":
      return g(<g {...traco}>
        <rect x="7" y="9" width="30" height="28" rx="3" fill="#6b4a2a" />
        <path d="M7 18 h30 M7 28 h30" stroke="#4e3520" fill="none" />
        <circle cx="22" cy="23" r="4.4" fill="none" stroke="#d9a441" strokeWidth="2.4" />
      </g>);
    case "barco":
      return g(<g {...traco}>
        <path d="M4 26 L40 26 L34 38 L11 38 Z" fill="#8a6238" />
        <path d="M6 30 H38 M9 34 H35" stroke="#6b4a2a" fill="none" />
        <path d="M22 26 V6" stroke="#6b4a2a" strokeWidth="3.4" />
        <path d="M22 7 q11 5 10 15 q-6 -2 -10 -1 Z" fill="#efe3c8" />
        <path d="M22 6 l8 2.6 -8 2.6 Z" fill="#3c6ea5" />
        <path d="M4 41 q6 -3 12 0 q6 3 12 0 q6 -3 12 0" fill="none" stroke="#7fb3c8" strokeWidth="2.2" />
      </g>);
    case "carroca":
      return g(<g {...traco}>
        <path d="M5 14 h30 l-4 16 H10 Z" fill="#a97c46" />
        <path d="M8 20 h24 M10 26 h20" stroke="#8a6238" fill="none" />
        <path d="M11 14 q4 -8 11 -6 q7 -3 10 6" fill="#d9c9a8" />
        <circle cx="14" cy="35" r="6" fill="none" stroke="#6b4a2a" strokeWidth="3" />
        <circle cx="32" cy="35" r="6" fill="none" stroke="#6b4a2a" strokeWidth="3" />
        <path d="M35 18 L43 26" stroke="#6b4a2a" strokeWidth="3" />
      </g>);
    case "poco":
      return g(<g {...traco}>
        <ellipse cx="22" cy="30" rx="15" ry="9" fill="#978d7d" />
        <ellipse cx="22" cy="28" rx="11" ry="6" fill="#4e7d96" />
        <path d="M9 28 V10 M35 28 V10 M7 10 h30" stroke="#6b4a2a" strokeWidth="3.4" fill="none" />
        <path d="M13 10 L22 3 L31 10 Z" fill="#a83a2a" />
        <path d="M22 10 v9" stroke="#8a7a5c" strokeWidth="1.6" />
        <path d="M18 19 h8 l-1 6 h-6 Z" fill="#8a6238" />
      </g>);
    case "banca":
      return g(<g {...traco}>
        <path d="M4 16 L10 6 h24 l6 10 q-5 4 -9 0 q-4 4 -9 0 q-5 4 -9 0 q-4 4 -9 0Z" fill={v > 0.5 ? "#b84a39" : "#3c6ea5"} />
        <path d="M15 7 L12 17 M22 6 v11 M29 7 l3 10" stroke="#efe3c8" strokeWidth="3" fill="none" />
        <rect x="7" y="26" width="30" height="12" fill="#a97c46" />
        <circle cx="14" cy="23" r="3.4" fill="#d98a16" /><circle cx="22" cy="22" r="3.4" fill="#b84a39" /><circle cx="30" cy="23" r="3.4" fill="#5d7d3c" />
      </g>);
    case "cerca":
      return g(<g {...traco}>
        {[6, 17, 28].map((px) => <path key={px} d={`M${px} 40 V12 l4 -5 l4 5 V40 Z`} fill="#a97c46" />)}
        <path d="M2 20 h40 M2 32 h40" stroke="#8a6238" strokeWidth="4" fill="none" />
      </g>);
    case "feno":
      return g(<g {...traco}>
        <path d="M6 40 q2 -22 16 -26 q14 4 16 26 Z" fill="#d9b84e" />
        <path d="M13 36 q2 -14 8 -20 M22 38 V16 M31 36 q-2 -14 -8 -20" fill="none" stroke="#b08d2f" />
        <path d="M18 14 l-3 -6 M26 14 l3 -6" stroke="#b08d2f" strokeWidth="2.4" fill="none" />
      </g>);
    case "pedra":
      return g(<g {...traco}>
        <path d="M6 38 L11 18 L24 9 L37 20 L39 38 Z" fill={cenario === "neve" ? "#b9c4c6" : "#a49a8c"} />
        <path d="M11 18 L24 24 L37 20 M24 9 L24 24 L20 38" fill="none" stroke="#7d7264" />
        {cenario === "neve" && <path d="M11 18 L24 9 L37 20 q-13 -5 -26 -2Z" fill="#ffffff" stroke="none" />}
        {cenario === "floresta" || cenario === "campo" ? <path d="M8 38 q6 -5 12 -2" fill="none" stroke="#668a44" strokeWidth="3" /> : null}
      </g>);
    case "cristal":
      return g(<g {...traco}>
        <path d="M14 40 L18 16 L24 40 Z" fill="#9a7fd4" />
        <path d="M23 40 L29 10 L35 40 Z" fill="#b79ae8" />
        <path d="M7 40 L11 26 L16 40 Z" fill="#7f63c4" />
        <path d="M29 14 l-2 12 M18 20 l-1 10" stroke="#e6dcff" fill="none" />
        <circle cx="30" cy="12" r="9" fill="#c9b3ff" opacity="0.3" stroke="none" />
      </g>);
    case "estalagmite":
      return g(<g {...traco}>
        <path d="M10 42 L19 10 L27 42 Z" fill="#8d8272" />
        <path d="M24 42 L32 20 L39 42 Z" fill="#7f7465" />
        <path d="M19 14 l-3 20 M32 24 l-2 12" stroke="#5f574c" fill="none" />
      </g>);
    case "cabana":
      return g(<g {...traco}>
        <rect x="10" y="22" width="24" height="18" fill="#a97c46" />
        <path d="M5 24 L22 8 L39 24 Z" fill={cenario === "pantano" ? "#6f7f47" : "#8a5a3a"} />
        <rect x="18" y="29" width="8" height="11" fill="#5c4630" />
        <rect x="28" y="27" width="5" height="5" fill="#f3c94e" />
        {cenario === "neve" && <path d="M5 24 L22 8 L39 24 q-17 -7 -34 0Z" fill="#fff" stroke="none" />}
      </g>);
    case "placa":
    case "marco":
      return g(<g {...traco}>
        <path d="M20 42 V12 h5 v30 Z" fill="#8a6238" />
        <path d="M12 14 h20 l5 4 -5 4 H12 Z" fill="#c49a5e" />
        <path d="M15 18 h13" stroke={TINTA} fill="none" />
        <path d="M10 40 q12 -4 24 0" fill="none" stroke="#7d8a4e" strokeWidth="3" />
      </g>);
    case "colina":
      return g(<g {...traco} fill="none">
        <path d="M3 38 q10 -16 19 -16 q10 0 19 16" stroke="#8a9a58" strokeWidth="3" />
        <path d="M10 34 q6 -9 12 -9 q7 0 12 9" stroke="#a8b878" strokeWidth="2.4" />
        <path d="M19 22 q1 -5 4 -7 M24 22 q2 -4 5 -5" stroke="#668a44" strokeWidth="2" />
      </g>);
    case "armadilha":
      return g(<g {...traco}>
        <ellipse cx="22" cy="34" rx="16" ry="6" fill="#5c4a36" />
        {[12, 18, 24, 30].map((px) => <path key={px} d={`M${px} 36 L${px + 2} 16 L${px + 5} 36 Z`} fill="#c9c2b4" />)}
        <path d="M8 12 h10 M26 12 h10" stroke="#b84a39" strokeWidth="2.6" />
      </g>);
    case "fenda":
      return g(<g {...traco}>
        <path d="M6 6 L18 18 L14 26 L28 40 L34 42 L20 24 L26 16 L12 4 Z" fill="#2e2a26" />
        <path d="M18 18 l-8 2 M26 16 l8 -3 M20 24 l-9 5" stroke="#5f574c" fill="none" />
      </g>);
    case "movedica":
      return g(<g fill="none" {...traco}>
        <ellipse cx="22" cy="24" rx="17" ry="12" fill="#c9b078" />
        <path d="M10 24 q12 -9 24 0 q-12 9 -24 0 M15 24 q7 -5 14 0 q-7 5 -14 0" stroke="#a98a5c" />
        <circle cx="22" cy="24" r="2.4" fill="#8a6f42" stroke="none" />
      </g>);
    case "oleo":
      return g(<g {...traco}>
        <ellipse cx="22" cy="30" rx="16" ry="8" fill="#3a3f4a" />
        <ellipse cx="16" cy="27" rx="6" ry="2.6" fill="#6b7a96" stroke="none" opacity="0.8" />
        <path d="M28 10 q6 8 2 13 q-3 3 -6 0 q-3 -4 1 -8 q1 3 3 3 q-1 -5 0 -8Z" fill="#e07b2a" stroke="#b84a39" />
      </g>);
    case "gelo":
      return g(<g {...traco}>
        <rect width="44" height="44" fill="#cfe4ea" />
        <path d="M4 12 L18 20 L14 32 M18 20 L32 14 L40 26 M18 20 L24 38" fill="none" stroke="#8fb8c4" strokeWidth="1.6" />
        <ellipse cx="30" cy="34" rx="9" ry="3.4" fill="#ffffff" opacity="0.8" stroke="none" />
      </g>);
    case "monticulo":
      return g(<g {...traco}>
        <path d="M4 40 q6 -18 18 -18 q12 0 18 18 Z" fill="#ffffff" />
        <path d="M12 32 q10 -6 20 0" fill="none" stroke="#c4d8de" strokeWidth="2.4" />
      </g>);
    case "agua":
      return g(<g>
        <rect width="44" height="44" fill={cenario === "navio" ? "#4e7d96" : cenario === "pantano" ? "#6f8a72" : "#7fb3c8"} />
        <g fill="none" stroke="#eaf4f6" strokeWidth="2" strokeLinecap="round" opacity="0.9">
          <path d={`M3 ${12 + v * 6} q6 -5 12 0 q6 5 12 0 q6 -5 12 0`} />
          <path d={`M6 ${27 + v * 6} q6 -5 12 0 q6 5 12 0`} opacity="0.7" />
        </g>
        {cenario === "pantano" && <><ellipse cx="14" cy="16" rx="6" ry="3" fill="#5d7d3c" stroke={TINTA} strokeWidth="1" /><circle cx="16" cy="14" r="2" fill="#e8b7c8" /></>}
        {cenario === "navio" && v > 0.6 && <path d="M30 34 q4 -3 8 0" stroke="#fff" fill="none" strokeWidth="2" />}
      </g>);
    case "parede":
      return (
        <g {...traco}>
          <rect width="44" height="44" fill={cenario === "caverna" ? "#6e6257" : cenario === "cripta" || cenario === "templo" ? "#8d8272" : "#c9b48c"} />
          <path d="M0 11 H44 M0 22 H44 M0 33 H44 M11 0 V11 M33 0 V11 M22 11 V22 M11 22 V33 M33 22 V33 M22 33 V44" stroke={cenario === "caverna" ? "#4e463c" : "#8a7a5c"} fill="none" />
          <path d={`M4 ${5 + v * 4} l7 -2 M28 ${27 + v * 5} l8 -2 M8 ${38} l6 -2`} stroke="rgba(74,58,38,.45)" fill="none" />
          {(cenario === "rua" && v > 0.55) && <rect x="14" y="13" width="16" height="16" fill="#f3c94e" opacity="0.85" />}
        </g>
      );
    case "dificil":
      return g(<g {...traco} fill="none">
        {cenario === "neve" ? (
          <><path d="M4 36 q10 -10 20 -8 q10 -2 16 8" stroke="#fff" strokeWidth="5" /><path d="M14 30 q4 3 8 0 M26 28 q4 3 8 0" stroke="#a9c3cc" strokeWidth="2" /></>
        ) : cenario === "cripta" || cenario === "caverna" ? (
          <><path d="M8 36 l6 -10 l7 6 l6 -12 l8 16 Z" fill="#978d7d" /><circle cx="16" cy="30" r="2.4" fill="#e8e0cc" /><path d="M28 34 h9 M32 30 v8" stroke="#e8e0cc" strokeWidth="2.6" /></>
        ) : (
          <g stroke="#5c663f" strokeWidth="2.2" strokeLinecap="round">
            {[10, 17, 24, 31].map((px, i) => (
              <path key={px} d={`M${px} 40 q-2 -12 -6 -16 M${px} 40 q0 -14 2 -19 M${px} 40 q3 -11 7 -14`} opacity={0.75 + i * 0.06} />
            ))}
          </g>
        )}
      </g>);
    case "cobertura":
      return <ObjetoTile desenho={cenario === "floresta" || cenario === "campo" || cenario === "pantano" ? "arbusto" : cenario === "neve" ? "monticulo" : "caixote"} x={x} y={y} cenario={cenario} />;
    case "perigo":
      return <ObjetoTile desenho="armadilha" x={x} y={y} cenario={cenario} />;
    case "objeto":
      return g(<g {...traco}>
        <path d="M22 8 l3.4 9.6 L35 21 l-9.6 3.4 L22 34 l-3.4 -9.6 L9 21 l9.6 -3.4 Z" fill="#d9a441" />
        <circle cx="22" cy="21" r="3" fill="#fff3d6" />
      </g>);
    default:
      return null;
  }
}

/** Qual desenho um rótulo/tile pede. */
export function desenhoDoRotulo(rotulo: string, tipo: string): string {
  const r = norm(rotulo);
  if (r.startsWith("parede") || r.startsWith("muro")) return "parede";
  const mapa: [string, string][] = [
    ["altar funerario", "sarcofago"], ["circulo de pedra", "circulo"], ["circulo", "circulo"],
    ["pinheiro", "pinheiro"], ["palmeira", "palmeira"], ["macieira", "arvore"], ["frutifera", "arvore"],
    ["arvore morta", "arvore-morta"], ["arvore oca", "arvore"], ["arvore", "arvore"],
    ["cacto", "cacto"], ["tenda", "tenda"], ["barco", "barco"], ["duna", "monticulo"],
    ["rede de pesca", "corda"], ["proa", "amurada"], ["poste", "poste"], ["lampiao", "poste"], ["lamparina", "poste"],
    ["cogumelo", "cogumelos"], ["ruina", "ruina"], ["torre", "ruina"], ["penhasco", "penhasco"],
    ["toco", "toco"], ["planta vermelha", "planta-vermelha"], ["cristal rosa", "cristal"],
    ["juncos", "juncos"], ["samambaia", "arbusto"], ["arbusto", "arbusto"],
    ["mato fechado", "mato"], ["capim", "mato"], ["raizes", "mato"],
    ["tronco grosso", "arvore"], ["tronco", "tronco"], ["lenha", "lenha"],
    ["mesa", "mesa"], ["cadeira", "cadeira"], ["balcao", "balcao"], ["barril", "barril"],
    ["bau", "bau"], ["caixote", "caixote"], ["caixa", "caixote"], ["saco", "saco"], ["balde", "balde"],
    ["anfora", "anfora"], ["vaso", "anfora"], ["pote", "anfora"],
    ["lareira", "lareira"], ["brasero", "brasero"], ["escada", "escada"],
    ["palco", "plataforma"], ["plataforma", "plataforma"], ["plato", "plataforma"], ["conves", "plataforma"],
    ["marco", "placa"], ["placa", "placa"], ["porta", "porta"], ["entrada da caverna", "arco"], ["arco", "arco"], ["janela", "parede"],
    ["entrada", "porta"], ["prateleira", "prateleira"], ["garrafa", "prateleira"],
    ["sarcofago", "sarcofago"], ["lapide", "lapide"], ["tumulo", "lapide"],
    ["pilar", "pilar"], ["coluna", "pilar"], ["pedestal", "pilar"], ["estatua", "estatua"],
    ["monolito", "monolito"], ["tocha", "tocha"], ["altar", "altar"], ["banco", "banco"],
    ["fonte", "fonte"], ["poco", "poco"], ["mastro", "mastro"], ["amurada", "amurada"],
    ["corda", "corda"], ["escotilha", "escotilha"], ["carroca", "carroca"], ["banca", "banca"],
    ["cerca", "cerca"], ["feno", "feno"], ["placa", "placa"], ["marco", "placa"],
    ["cristal", "cristal"], ["estalagmite", "estalagmite"], ["cabana", "cabana"], ["tenda", "cabana"],
    ["colina", "colina"], ["encosta", "colina"], ["armadilha", "armadilha"], ["fenda", "fenda"],
    ["movedica", "movedica"], ["oleo", "oleo"], ["monticulo", "monticulo"],
    ["entulho", "entulho"], ["ossos", "entulho"], ["pedregulho", "entulho"], ["velas", "velas"],
    ["pedra", "pedra"], ["rocha", "pedra"], ["congelado", "gelo"], ["gelo", "gelo"],
  ];
  for (const [chave, desenho] of mapa) if (r.includes(chave)) return desenho;
  if (tipo === "parede") return "parede";
  if (tipo === "agua") return "agua";
  if (tipo === "cobertura") return "cobertura";
  if (tipo === "perigo") return "perigo";
  if (tipo === "dificil") return "dificil";
  if (tipo === "objeto") return "objeto";
  return "";
}

/** Categoria das casas vizinhas, para o autotile de 8 vizinhos. */
export interface VizinhosTile {
  norte: string;
  sul: string;
  leste: string;
  oeste: string;
  nordeste: string;
  noroeste: string;
  sudeste: string;
  sudoeste: string;
  nivelNorte: number;
  nivelSul: number;
  nivelLeste: number;
  nivelOeste: number;
  nivelNordeste: number;
  nivelNoroeste: number;
  nivelSudeste: number;
  nivelSudoeste: number;
}

export interface TileProps {
  cenario: string;
  tipo: string;
  rotulo?: string;
  tileCustom?: string;
  x: number;
  y: number;
  nivel?: number;
  escuro?: boolean;
  vizinhos?: VizinhosTile;
  // Masmorra procedural: paleta de pedra escura, corredor de lajes e
  // porta/baú/tocha maiores e legíveis.
  masmorra?: boolean;
}

const ehParede = (categoria: string) => categoria === "parede";

/**
 * Categoria de terreno da casa para o autotile: terrenos que se conectam
 * (água, caminho, calçada, tapete, passarela, ponte, areia, lama, terra
 * arada, neve funda, gelo) viram forma orgânica contínua; o resto é o
 * tipo tático (parede de verdade × obstáculo com sprite, cobertura...).
 */
export function categoriaTerreno(tipo: string, rotulo: string): string {
  const r = norm(rotulo);
  if (r.includes("ponte")) return "ponte";
  if (r.includes("congelad") || r.includes("gelo fino") || r === "gelo") return "gelo";
  if (tipo === "agua" || r === "agua" || r.includes("riacho") || r.includes("rio") || r.includes("poca de mare")) return "agua";
  if (tipo === "livre" || tipo === "dificil") {
    if (r.includes("tapete")) return "tapete";
    if (r.includes("passarela") || r.includes("pier")) return "passarela";
    if (r.includes("calcada") || r.includes("praca") || r.includes("lajes")) return "calcada";
    if (
      r.includes("estrada") || r.includes("caminho") || r.includes("trilha") ||
      r.includes("neve pisada") || r.includes("areia compactada") || r.includes("rua de pedra")
    ) return "caminho";
    if (r.includes("terra arada") || r.includes("plantacao")) return "terra";
    if (r.includes("neve funda")) return "nevefunda";
    if (r.includes("lama") || r.includes("escorregadio") || r.includes("turfa")) return "lama";
    if ((r.includes("areia") || r.includes("margem") || r.includes("duna") || r.includes("conchas")) && !r.includes("movedica")) return "areia";
  }
  if (tipo === "parede") return desenhoDoRotulo(rotulo, tipo) === "parede" ? "parede" : "obstaculo";
  return tipo;
}

const TERRENOS_AUTOTILE = new Set([
  "agua", "caminho", "calcada", "tapete", "passarela", "ponte",
  "areia", "lama", "terra", "nevefunda", "gelo",
]);

interface Mascara {
  n: boolean; s: boolean; e: boolean; w: boolean;
  ne: boolean; nw: boolean; se: boolean; sw: boolean;
}

/** Máscara de vizinhos do mesmo terreno (fora do mapa continua o terreno). */
function mascaraDe(categoria: string, vizinhos?: VizinhosTile): Mascara {
  const mesmo = (c: string) =>
    c === "fora" ||
    c === categoria ||
    (categoria === "agua" && c === "ponte") ||
    (categoria === "caminho" && (c === "ponte" || c === "calcada")) ||
    (categoria === "calcada" && c === "caminho") ||
    (categoria === "ponte" && (c === "caminho" || c === "calcada" || c === "ponte")) ||
    (categoria === "areia" && (c === "agua" || c === "ponte")) ||
    (categoria === "lama" && c === "agua");
  if (!vizinhos) return { n: false, s: false, e: false, w: false, ne: false, nw: false, se: false, sw: false };
  return {
    n: mesmo(vizinhos.norte), s: mesmo(vizinhos.sul),
    e: mesmo(vizinhos.leste), w: mesmo(vizinhos.oeste),
    ne: mesmo(vizinhos.nordeste), nw: mesmo(vizinhos.noroeste),
    se: mesmo(vizinhos.sudeste), sw: mesmo(vizinhos.sudoeste),
  };
}

/**
 * Forma orgânica de uma casa de terreno autotile (casa de 44×44): a borda
 * encosta na casa vizinha do mesmo terreno (conexão sem costura) e recua
 * `inset` onde o terreno acaba, com canto convexo bem arredondado, canto
 * côncavo (entalhe) quando só a diagonal falta e ondulação leve na borda
 * exposta — é o que faz o rio serpentear em vez de virar quadrados.
 */
function caminhoBlob(
  m: Mascara, inset: number, raioConvexo: number,
  ondulacao: [number, number, number, number] = [0, 0, 0, 0],
): string {
  const L = m.w ? 0 : inset;
  const R = m.e ? 44 : 44 - inset;
  const T = m.n ? 0 : inset;
  const B = m.s ? 44 : 44 - inset;
  const limite = Math.min((R - L) / 2, (B - T) / 2);
  const canto = (a: boolean, b: boolean, diag: boolean) => {
    if (!a && !b) return Math.min(diag ? 11 : raioConvexo, limite);
    if (a && b) return diag ? 0 : Math.min(inset, limite);
    return Math.min(Math.max(2, inset * 0.9), limite);
  };
  // Raio e sentido do arco de cada canto (côncavo gira ao contrário).
  const rNE = canto(m.n, m.e, m.ne);
  const rSE = canto(m.s, m.e, m.se);
  const rSW = canto(m.s, m.w, m.sw);
  const rNW = canto(m.n, m.w, m.nw);
  const concavo = (a: boolean, b: boolean, diag: boolean) => (a && b && !diag ? 0 : 1);
  const f = (v: number) => Math.round(v * 10) / 10;
  const arco = (r: number, sweep: number, x: number, y: number) =>
    r <= 0.1 ? `L ${f(x)} ${f(y)}` : `A ${f(r)} ${f(r)} 0 0 ${sweep} ${f(x)} ${f(y)}`;
  // Ligação só pela diagonal (mapas antigos de rio em diagonal de 1 casa):
  // o canto estica um lóbulo até encostar na casa diagonal, sem mudar a
  // mecânica — o rio lê contínuo em vez de poças separadas.
  const lobulo = (a: boolean, b: boolean, diag: boolean, cx: number, cy: number, x: number, y: number) =>
    !a && !b && diag ? `Q ${f(cx)} ${f(cy)} ${f(x)} ${f(y)}` : null;
  // Borda exposta com leve ondulação orgânica (determinística por casa).
  const borda = (
    exposta: boolean, onda: number,
    x0: number, y0: number, x1: number, y1: number, nx: number, ny: number,
  ) => {
    if (!exposta || onda === 0) return `L ${f(x1)} ${f(y1)}`;
    const mx = (x0 + x1) / 2 + nx * onda;
    const my = (y0 + y1) / 2 + ny * onda;
    return `Q ${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}`;
  };
  return [
    `M ${f(L + rNW)} ${f(T)}`,
    borda(!m.n, ondulacao[0], L + rNW, T, R - rNE, T, 0, -1),
    lobulo(m.n, m.e, m.ne, 50, -6, R, T + rNE) ?? arco(rNE, concavo(m.n, m.e, m.ne), R, T + rNE),
    borda(!m.e, ondulacao[1], R, T + rNE, R, B - rSE, 1, 0),
    lobulo(m.s, m.e, m.se, 50, 50, R - rSE, B) ?? arco(rSE, concavo(m.s, m.e, m.se), R - rSE, B),
    borda(!m.s, ondulacao[2], R - rSE, B, L + rSW, B, 0, 1),
    lobulo(m.s, m.w, m.sw, -6, 50, L, B - rSW) ?? arco(rSW, concavo(m.s, m.w, m.sw), L, B - rSW),
    borda(!m.w, ondulacao[3], L, B - rSW, L, T + rNW, -1, 0),
    lobulo(m.n, m.w, m.nw, -6, -6, L + rNW, T) ?? arco(rNW, concavo(m.n, m.w, m.nw), L + rNW, T),
    "Z",
  ].join(" ");
}

/** Ondulação determinística das bordas expostas (norte, leste, sul, oeste). */
function ondulacoes(x: number, y: number, amplitude: number): [number, number, number, number] {
  return [
    (hash(x, y, 21) - 0.5) * 2 * amplitude,
    (hash(x, y, 22) - 0.5) * 2 * amplitude,
    (hash(x, y, 23) - 0.5) * 2 * amplitude,
    (hash(x, y, 24) - 0.5) * 2 * amplitude,
  ];
}

interface PaletaAgua { margem: string; molhada: string; raso: string; fundo: string; profundo: string; espuma: string }

function paletaAgua(cenario: string, rotulo: string): PaletaAgua {
  const mar = norm(rotulo).includes("mar") || cenario === "navio" || cenario === "praia";
  if (cenario === "pantano") {
    return { margem: "#77643c", molhada: "#5c4c2c", raso: "#86a06c", fundo: "#527a58", profundo: "#3d5c46", espuma: "#e2eac6" };
  }
  if (cenario === "caverna" || cenario === "cripta") {
    return { margem: "#7d7568", molhada: "#5f594e", raso: "#6398ae", fundo: "#386a84", profundo: "#285065", espuma: "#d2e6ec" };
  }
  if (mar) {
    return { margem: "#f0d9a0", molhada: "#dcbd7e", raso: "#74c6d6", fundo: "#3192b2", profundo: "#1f6f92", espuma: "#ffffff" };
  }
  if (cenario === "deserto") {
    return { margem: "#f2dda6", molhada: "#e0c184", raso: "#92d2da", fundo: "#47a5ba", profundo: "#2f8296", espuma: "#ffffff" };
  }
  if (cenario === "neve") {
    return { margem: "#eef6fa", molhada: "#cfe2ec", raso: "#8fc0dc", fundo: "#5a9cc4", profundo: "#407ca4", espuma: "#ffffff" };
  }
  return { margem: "#dec48e", molhada: "#b89a5e", raso: "#84c8da", fundo: "#4192b6", profundo: "#2f7396", espuma: "#f4fbfb" };
}

/** Água autotile: margem arenosa/molhada, raso, fundo, espuma e ondas. */
function AguaAutotile({ cenario, rotulo, x, y, vizinhos }: {
  cenario: string; rotulo: string; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  const m = mascaraDe("agua", vizinhos);
  const p = paletaAgua(cenario, rotulo);
  const onda = ondulacoes(x, y, 2.5);
  const exposta = !m.n || !m.s || !m.e || !m.w;
  const vizinhosAgua = [m.n, m.s, m.e, m.w, m.ne, m.nw, m.se, m.sw].filter(Boolean).length;
  const semMargem = cenario === "navio";
  // Retângulo interno seguro para ondas/brilhos não vazarem pra margem.
  const ix0 = (m.w ? 3 : 10) + hash(x, y, 31) * 8;
  const iy0 = (m.n ? 6 : 13) + hash(x, y, 32) * 10;
  const ix1 = Math.min(40, ix0 + 13 + hash(x, y, 33) * 8);
  return (
    <g>
      {!semMargem && <path d={caminhoBlob(m, 0.8, 17, onda)} fill={p.margem} />}
      {!semMargem && <path d={caminhoBlob(m, 2.3, 15, onda)} fill={p.molhada} opacity="0.5" />}
      <path d={caminhoBlob(m, semMargem ? 0.8 : 3.7, 14, onda.map((v) => v * 0.72) as typeof onda)} fill={p.raso} />
      <path d={caminhoBlob(m, semMargem ? 2.6 : 5.8, 12, onda.map((v) => v * 0.45) as typeof onda)} fill={p.fundo} />
      {vizinhosAgua >= 6 && (
        <ellipse
          cx={18 + hash(x, y, 34) * 10} cy={18 + hash(x, y, 35) * 10}
          rx={11 + hash(x, y, 36) * 6} ry={7 + hash(x, y, 37) * 4}
          fill={p.profundo} opacity="0.38"
        />
      )}
      {exposta && (
        <path
          d={caminhoBlob(m, semMargem ? 0.8 : 3.7, 14, onda.map((v) => v * 0.72) as typeof onda)} fill="none"
          stroke={p.espuma} strokeWidth="1.6" strokeDasharray="3.5 6.5" opacity="0.55" strokeLinecap="round"
        />
      )}
      <g fill="none" stroke={p.espuma} strokeWidth="1.7" strokeLinecap="round" opacity="0.55">
        <path d={`M ${ix0} ${iy0} q ${(ix1 - ix0) / 4} -3.4 ${(ix1 - ix0) / 2} 0 q ${(ix1 - ix0) / 4} 3.4 ${(ix1 - ix0) / 2} 0`} />
        {hash(x, y, 38) > 0.45 && (
          <path d={`M ${ix0 + 4} ${iy0 + 11} q 4 -3 8 0 q 4 3 8 0`} opacity="0.65" />
        )}
      </g>
      {hash(x, y, 39) > 0.72 && (
        <path
          d={`M ${14 + hash(x, y, 40) * 16} ${12 + hash(x, y, 41) * 18} l 2.4 0 M ${15.2 + hash(x, y, 40) * 16} ${10.8 + hash(x, y, 41) * 18} l 0 2.4`}
          stroke="#ffffff" strokeWidth="1.3" opacity="0.85" strokeLinecap="round"
        />
      )}
      {cenario === "pantano" && hash(x, y, 42) > 0.55 && (
        <g>
          <ellipse cx={15 + hash(x, y, 43) * 14} cy={15 + hash(x, y, 44) * 14} rx="6.4" ry="4.2" fill="#5d8a4a" opacity="0.92" />
          <circle cx={17 + hash(x, y, 43) * 14} cy={13 + hash(x, y, 44) * 14} r="2" fill="#e8b7c8" />
        </g>
      )}
      {/* Pedrinhas na margem exposta. */}
      {exposta && hash(x, y, 45) > 0.4 && (
        <g fill="#a49a8c" opacity="0.9">
          {!m.s && <ellipse cx={12 + hash(x, y, 46) * 20} cy="40.5" rx="3" ry="2" />}
          {!m.n && <ellipse cx={12 + hash(x, y, 47) * 20} cy="3.5" rx="2.6" ry="1.8" />}
          {!m.e && <ellipse cx="40.5" cy={12 + hash(x, y, 48) * 20} rx="2" ry="3" />}
          {!m.w && <ellipse cx="3.5" cy={12 + hash(x, y, 49) * 20} rx="1.8" ry="2.6" />}
        </g>
      )}
    </g>
  );
}

/** Caminho/estrada/calçada autotile: borda de terra, leito e pedrinhas. */
function CaminhoAutotile({ categoria, cenario, x, y, vizinhos, masmorra = false }: {
  categoria: string; cenario: string; rotulo: string; x: number; y: number; vizinhos?: VizinhosTile;
  masmorra?: boolean;
}) {
  const m = mascaraDe(categoria, vizinhos);
  const onda = ondulacoes(x, y, 2.3);
  // Corredor de masmorra: lajes claras sobre o piso escuro — o caminho
  // entre salas se lê de relance, sem virar trilha de terra.
  const calcada = categoria === "calcada" || (cenario === "rua" && categoria === "caminho") || masmorra;
  const neve = cenario === "neve";
  const deserto = cenario === "deserto" || cenario === "praia";
  const borda = calcada ? "#7d7668" : neve ? "#93bcd6" : deserto ? "#c49a58" : "#8a6a42";
  const leito = calcada ? "#bdb4a2" : neve ? "#cfe4f2" : deserto ? "#e6c88e" : "#cda96e";
  const grao = calcada ? "#9a927e" : neve ? "#c9dfec" : "#a9824f";
  const graoClaro = calcada ? "#d8d0bc" : neve ? "#ffffff" : "#e6cc96";
  const pontos = Array.from({ length: 6 }, (_, i) => ({
    cx: 7 + hash(x, y, 51 + i) * 30,
    cy: 7 + hash(x, y, 61 + i) * 30,
    r: 1.1 + hash(x, y, 71 + i) * 1.5,
    claro: i % 2 === 0,
  }));
  return (
    <g>
      <path d={caminhoBlob(m, 2.4, 16, onda)} fill={borda} opacity="0.8" />
      <path d={caminhoBlob(m, 7, 13, onda.map((v) => v * 0.7) as typeof onda)} fill={leito} />
      <ellipse cx={14 + hash(x, y, 85) * 16} cy={14 + hash(x, y, 86) * 16} rx={8 + hash(x, y, 87) * 7} ry={5 + hash(x, y, 88) * 4} fill={grao} opacity="0.16" />
      <ellipse cx={12 + hash(x, y, 89) * 20} cy={12 + hash(x, y, 90) * 20} rx={6 + hash(x, y, 91) * 6} ry={4 + hash(x, y, 92) * 3} fill={graoClaro} opacity="0.2" />

      {pontos.map((pt, i) => (
        <circle key={i} cx={pt.cx} cy={pt.cy} r={pt.r} fill={pt.claro ? graoClaro : grao} opacity="0.8" />
      ))}
      {hash(x, y, 81) > 0.55 && (
        <ellipse cx={12 + hash(x, y, 82) * 20} cy={12 + hash(x, y, 83) * 20} rx="3.4" ry="2.4" fill={calcada ? "#a49a8c" : "#b8a888"} opacity="0.9" />
      )}
      {neve && hash(x, y, 84) > 0.4 && (
        <g fill="#b8d2e2" opacity="0.85">
          <ellipse cx="16" cy="14" rx="2.6" ry="4" transform="rotate(-14 16 14)" />
          <ellipse cx="27" cy="27" rx="2.6" ry="4" transform="rotate(-14 27 27)" />
        </g>
      )}
      {!calcada && !neve && m.e && m.w && (
        <path d="M 0 15.5 H 44 M 0 28.5 H 44" stroke={grao} strokeWidth="2.6" strokeDasharray="9 7" opacity="0.4" />
      )}
      {!calcada && !neve && m.n && m.s && !m.e && !m.w && (
        <path d="M 15.5 0 V 44 M 28.5 0 V 44" stroke={grao} strokeWidth="2.6" strokeDasharray="9 7" opacity="0.4" />
      )}
    </g>
  );
}

/** Tapete autotile: campo, friso dourado e losango central. */
function TapeteAutotile({ cenario, x, y, vizinhos }: {
  cenario: string; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  const m = mascaraDe("tapete", vizinhos);
  const campo = cenario === "templo" ? "#5e3a7a" : "#8a2f3a";
  const friso = cenario === "templo" ? "#d9a441" : "#e0b45e";
  return (
    <g>
      <path d={caminhoBlob(m, 2.4, 7)} fill={campo} />
      <path d="M 22 15 L 29 22 L 22 29 L 15 22 Z" fill="none" stroke={friso} strokeWidth="1.5" opacity="0.5" />
      <circle cx="22" cy="22" r="2" fill={friso} opacity="0.8" />
      {hash(x, y, 91) > 0.6 && <circle cx={10 + hash(x, y, 92) * 24} cy={10 + hash(x, y, 93) * 24} r="1.3" fill={friso} opacity="0.5" />}
    </g>
  );
}

/** Passarela/píer e ponte: tábuas, postes, corrimão e sombra sobre a água. */
function MadeiraAutotile({ categoria, cenario, rotulo, x, y, vizinhos }: {
  categoria: string; cenario: string; rotulo: string; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  const m = mascaraDe(categoria, vizinhos);
  const vertical = m.n || m.s || (!m.e && !m.w);
  const ponte = categoria === "ponte";
  const deck = caminhoBlob(m, ponte ? 5 : 6.4, 9);
  const pranchas = [8, 15, 22, 29, 36];
  return (
    <g>
      {ponte && <AguaAutotile cenario={cenario} rotulo={rotulo} x={x} y={y} vizinhos={vizinhos} />}
      <path d={deck} fill="rgba(30,24,16,0.34)" transform="translate(2.6 3.4)" />
      <path d={deck} fill="#b98d55" />
      <path d={deck} fill="none" stroke="#6b4a2a" strokeWidth="2.2" />
      <g stroke="#8a6238" strokeWidth="1.7" opacity="0.55">
        {vertical
          ? pranchas.map((py) => <path key={py} d={`M ${ponte ? 7 : 8.4} ${py} H ${ponte ? 37 : 35.6}`} />)
          : pranchas.map((px) => <path key={px} d={`M ${px} ${ponte ? 7 : 8.4} V ${ponte ? 37 : 35.6}`} />)}
      </g>
      <g stroke="#c49a5e" strokeWidth="1.4" opacity="0.8">
        {vertical
          ? <path d={`M ${ponte ? 12 : 13} 2 V 42 M ${ponte ? 32 : 31} 2 V 42`} />
          : <path d={`M 2 ${ponte ? 12 : 13} H 42 M 2 ${ponte ? 32 : 31} H 42`} />}
      </g>
      {/* Postes e corrimão nas bordas expostas. */}
      <g fill="#5c4630">
        {vertical && !m.w && [7, 22, 37].map((py) => <circle key={`w${py}`} cx={ponte ? 6.4 : 7.6} cy={py} r="2.5" />)}
        {vertical && !m.e && [7, 22, 37].map((py) => <circle key={`e${py}`} cx={ponte ? 37.6 : 36.4} cy={py} r="2.5" />)}
        {!vertical && !m.n && [7, 22, 37].map((px) => <circle key={`n${px}`} cx={px} cy={ponte ? 6.4 : 7.6} r="2.5" />)}
        {!vertical && !m.s && [7, 22, 37].map((px) => <circle key={`s${px}`} cx={px} cy={ponte ? 37.6 : 36.4} r="2.5" />)}
      </g>
      <g stroke="#6b4a2a" strokeWidth="2.8" opacity="0.95">
        {vertical && !m.w && <path d={`M ${ponte ? 6.4 : 7.6} 4 V 40`} />}
        {vertical && !m.e && <path d={`M ${ponte ? 37.6 : 36.4} 4 V 40`} />}
        {!vertical && !m.n && <path d={`M 4 ${ponte ? 6.4 : 7.6} H 40`} />}
        {!vertical && !m.s && <path d={`M 4 ${ponte ? 37.6 : 36.4} H 40`} />}
      </g>
    </g>
  );
}

/** Areia/lama/terra arada/neve funda/gelo: mancha orgânica com textura. */
function ManchaAutotile({ categoria, cenario, x, y, vizinhos }: {
  categoria: string; cenario: string; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  const m = mascaraDe(categoria, vizinhos);
  const onda = ondulacoes(x, y, 1.8);
  const estilos: Record<string, { borda: string; centro: string; detalhe: string }> = {
    areia: cenario === "caverna" || cenario === "cripta"
      ? { borda: "#6e665c", centro: "#837a6e", detalhe: "#5f574c" }
      : cenario === "pantano"
        ? { borda: "#5c4c2c", centro: "#77643c", detalhe: "#93a67e" }
        : cenario === "neve"
          ? { borda: "#cfe2ec", centro: "#eef6fa", detalhe: "#ffffff" }
          : { borda: "#dcbd7e", centro: "#eed49e", detalhe: "#c9a86a" },
    lama: cenario === "caverna"
      ? { borda: "#4e463c", centro: "#5f574c", detalhe: "#8fb8c4" }
      : { borda: "#54401f", centro: "#6f5530", detalhe: "#93a67e" },
    terra: { borda: "#7a5636", centro: "#966f42", detalhe: "#6b4a2a" },
    nevefunda: { borda: "#cfe2ec", centro: "#f2f8fb", detalhe: "#ffffff" },
    gelo: { borda: "#eef6fa", centro: "#c4e2ee", detalhe: "#8fb8c4" },
  };
  const e = estilos[categoria] ?? estilos.areia!;
  return (
    <g>
      <path d={caminhoBlob(m, 1.4, 17, onda)} fill={e.borda} opacity={categoria === "areia" ? 0.75 : 0.9} />
      <path d={caminhoBlob(m, 4.4, 14, onda)} fill={e.centro} />
      {categoria === "terra" && (
        <g stroke={e.detalhe} strokeWidth="2" opacity="0.5">
          {[11, 19, 27, 35].map((py) => <path key={py} d={`M 2 ${py} Q 22 ${py - 2} 42 ${py}`} fill="none" />)}
        </g>
      )}
      {categoria === "terra" && hash(x, y, 95) > 0.45 && (
        <g stroke="#6b9a4a" strokeWidth="1.8" strokeLinecap="round">
          {[0, 1].map((i) => {
            const px = 9 + hash(x, y, 160 + i) * 26;
            const py = 14 + hash(x, y, 165 + i) * 20;
            return <path key={i} d={`M ${px} ${py} q -2 -5 -4 -6 M ${px} ${py} q 0 -6 2 -8`} fill="none" />;
          })}
        </g>
      )}
      {categoria === "gelo" && (
        <g stroke={e.detalhe} strokeWidth="1.5" opacity="0.85" fill="none">
          <path d={`M 6 ${12 + hash(x, y, 96) * 8} L 19 21 L 15 33 M 19 21 L 32 ${13 + hash(x, y, 97) * 7} L 39 25 M 19 21 L 25 38`} />
          <ellipse cx={28 + hash(x, y, 98) * 6} cy="33" rx="8" ry="3" fill="#ffffff" opacity="0.75" stroke="none" />
        </g>
      )}
      {categoria === "lama" && hash(x, y, 99) > 0.4 && (
        <ellipse cx={15 + hash(x, y, 100) * 14} cy={15 + hash(x, y, 101) * 14} rx="7" ry="3.6" fill={e.detalhe} opacity="0.5" />
      )}
      {categoria === "areia" && (
        <g stroke={e.detalhe} strokeWidth="1.6" fill="none" opacity="0.65">
          <path d={`M 8 ${16 + hash(x, y, 102) * 10} q 7 -4 14 0 q 7 4 14 0`} />
          {hash(x, y, 103) > 0.5 && <path d={`M 12 ${29 + hash(x, y, 104) * 6} q 6 -3.4 12 0 q 6 3.4 12 0`} />}
        </g>
      )}
      {(categoria === "nevefunda" || categoria === "gelo") && hash(x, y, 105) > 0.5 && (
        <path
          d={`M ${13 + hash(x, y, 106) * 18} ${12 + hash(x, y, 107) * 18} l 2.6 0 M ${14.3 + hash(x, y, 106) * 18} ${10.7 + hash(x, y, 107) * 18} l 0 2.6`}
          stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round"
        />
      )}
    </g>
  );
}

/** Detalhes pequenos do chão: tufos, flores, pedrinhas, juncos na margem. */
function DetalhesChao({ cenario, categoria, rotulo, x, y, vizinhos }: {
  cenario: string; categoria: string; rotulo: string; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  if (TERRENOS_AUTOTILE.has(categoria) || categoria === "parede") return null;
  const grama = ["floresta", "campo", "estrada", "ruinas"].includes(cenario);
  const pedra = ["cripta", "templo", "rua", "caverna"].includes(cenario);
  const madeira = ["taverna", "navio"].includes(cenario);
  const areia = ["deserto", "praia"].includes(cenario);
  const px = 8 + hash(x, y, 111) * 28;
  const py = 10 + hash(x, y, 112) * 26;
  const margemAgua = vizinhos
    ? (["norte", "sul", "leste", "oeste"] as const).filter((lado) => vizinhos[lado] === "agua")
    : [];
  const capimAlto = /capim|mato fechado|raizes/.test(norm(rotulo));
  return (
    <g>
      <ellipse
        cx={10 + hash(x, y, 180) * 24} cy={10 + hash(x, y, 181) * 24}
        rx={13 + hash(x, y, 182) * 10} ry={9 + hash(x, y, 183) * 7}
        fill={hash(x, y, 184) > 0.5 ? "rgba(255,248,220,0.07)" : "rgba(30,36,20,0.07)"}
      />
      {capimAlto && (
        <g stroke="#557d36" strokeWidth="2.1" strokeLinecap="round" opacity="0.95">
          {[0, 1, 2, 3].map((i) => {
            const tx = 8 + hash(x, y, 170 + i) * 28;
            const ty = 16 + hash(x, y, 175 + i) * 22;
            return (
              <path key={i} d={`M ${tx} ${ty} q -3 -9 -6.4 -12 M ${tx} ${ty} q -0.6 -11 1.8 -15 M ${tx} ${ty} q 2.8 -9 6.8 -11`} fill="none" />
            );
          })}
        </g>
      )}
      {grama && hash(x, y, 113) > 0.58 && (
        <g stroke="#4e7d34" strokeWidth="1.9" strokeLinecap="round" opacity="0.85">
          <path d={`M ${px} ${py} q -2.4 -6 -5 -8 M ${px} ${py} q -0.4 -7 1.4 -10 M ${px} ${py} q 2.4 -6 5.4 -7.4`} fill="none" />
        </g>
      )}
      {grama && hash(x, y, 114) > 0.93 && (
        <g>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <circle cx={px + i * 7 - 6} cy={py + (i % 2) * 6 - 8} r="2" fill={["#f3e6f0", "#f6d86e", "#e8a7c3"][i]} />
              <circle cx={px + i * 7 - 6} cy={py + (i % 2) * 6 - 8} r="0.8" fill="#d98a16" />
            </g>
          ))}
        </g>
      )}
      {(grama || pedra || areia) && hash(x, y, 115) > 0.86 && (
        <ellipse cx={px} cy={py + 8} rx={2.6 + hash(x, y, 116) * 2} ry="1.9" fill="#a49a8c" opacity="0.85" />
      )}
      {cenario === "floresta" && hash(x, y, 117) > 0.82 && (
        <g>
          <path d={`M ${px - 3} ${py + 4} q 3 -5 6 0 Z`} fill="#b84a39" />
          <rect x={px - 1.2} y={py + 4} width="2.4" height="3.4" fill="#efe3c8" />
        </g>
      )}
      {pedra && hash(x, y, 118) > 0.74 && (
        <path
          d={`M ${px - 8} ${py} l 7 4 l -3 6 M ${px - 1} ${py + 4} l 8 -2`}
          stroke="rgba(60,50,38,0.5)" strokeWidth="1.4" fill="none"
        />
      )}
      {madeira && hash(x, y, 119) > 0.7 && (
        <g fill="rgba(74,52,30,0.55)">
          <circle cx={px} cy={py} r="1.5" />
          <circle cx={px + 13} cy={py + 9} r="1.2" />
        </g>
      )}
      {areia && hash(x, y, 120) > 0.55 && (
        <path d={`M ${px - 10} ${py} q 7 -4 14 0 q 7 4 14 0`} stroke="rgba(180,145,80,0.6)" strokeWidth="1.7" fill="none" />
      )}
      {cenario === "neve" && hash(x, y, 121) > 0.6 && (
        <path d={`M ${px} ${py} l 3 0 M ${px + 1.5} ${py - 1.5} l 0 3`} stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
      )}
      {cenario === "pantano" && hash(x, y, 122) > 0.6 && (
        <ellipse cx={px} cy={py} rx="6" ry="3" fill="#93a67e" opacity="0.45" />
      )}
      {/* Juncos e pedras na margem: casa de terra encostada na água. */}
      {margemAgua.map((lado) => {
        const base = { norte: [px, 5], sul: [px, 41], leste: [41, py], oeste: [5, py] }[lado];
        const [bx, by] = base as [number, number];
        return (
          <g key={lado}>
            {hash(x, y, 123 + bx) > 0.3 && (
              <g stroke={cenario === "pantano" ? "#7d8a4e" : "#5d8a4a"} strokeWidth="2" strokeLinecap="round">
                <path d={`M ${bx - 3} ${by + 3} q -1 -8 -3.4 -12 M ${bx} ${by + 3} q 0 -9 1.6 -13 M ${bx + 3} ${by + 3} q 1.4 -7 4 -10`} fill="none" />
              </g>
            )}
            <ellipse cx={bx + 6} cy={by + 2} rx="2.8" ry="2" fill="#a49a8c" opacity="0.9" />
          </g>
        );
      })}
    </g>
  );
}

/**
 * Relevo e luz de contato: sombra ao pé da parede, topo/face da parede,
 * penhasco da elevação e sombra de quem está embaixo. Sem quadrados:
 * tudo segue a vizinhança.
 */
function RelevoTile({ categoria, cenario, nivel, x, y, vizinhos }: {
  categoria: string; cenario: string; nivel: number; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  if (!vizinhos) return null;
  const lados = [
    { chave: "norte", cat: vizinhos.norte, nivelVizinho: vizinhos.nivelNorte, x0: 0, y0: 0, x1: 44, y1: 0 },
    { chave: "sul", cat: vizinhos.sul, nivelVizinho: vizinhos.nivelSul, x0: 0, y0: 44, x1: 44, y1: 44 },
    { chave: "leste", cat: vizinhos.leste, nivelVizinho: vizinhos.nivelLeste, x0: 44, y0: 0, x1: 44, y1: 44 },
    { chave: "oeste", cat: vizinhos.oeste, nivelVizinho: vizinhos.nivelOeste, x0: 0, y0: 0, x1: 0, y1: 44 },
  ] as const;
  const penhasco = cenario === "neve" ? "#bcd8e8"
    : cenario === "deserto" || cenario === "praia" ? "#d9b878"
    : cenario === "caverna" || cenario === "cripta" ? "#6e6257"
    : "#8a6f4a";
  const penhascoEscuro = cenario === "neve" ? "#93b8cc"
    : cenario === "deserto" || cenario === "praia" ? "#b8934e"
    : cenario === "caverna" || cenario === "cripta" ? "#4e463c"
    : "#74562f";
  return (
    <g>
      
      {lados.map((lado) => {
        const queda = nivel > lado.nivelVizinho;
        const sombraParede = categoria !== "parede" && ehParede(lado.cat);
        const sombraAltura = nivel < lado.nivelVizinho;
        return (
          <g key={lado.chave}>
            {(sombraParede || sombraAltura) && (
              <>
                <path d={`M ${lado.x0} ${lado.y0} L ${lado.x1} ${lado.y1}`} stroke="rgba(36,28,18,0.13)" strokeWidth="8" />
                <path d={`M ${lado.x0} ${lado.y0} L ${lado.x1} ${lado.y1}`} stroke="rgba(36,28,18,0.16)" strokeWidth="3.6" />
              </>
            )}

            {queda && lado.chave === "sul" && (
              <>
                <path
                  d={`M ${lado.x0 + 4} ${lado.y0} L ${lado.x1 - 4} ${lado.y1}`}
                  stroke={penhasco} strokeWidth="9.5" strokeLinecap="round"
                />
                <path
                  d={`M ${lado.x0} ${lado.y0} L ${lado.x1} ${lado.y1}`}
                  stroke={penhascoEscuro} strokeWidth="3.4" strokeLinecap="round" opacity="0.85"
                  transform="translate(0 -3.6)"
                />
                <path
                  d={`M ${lado.x0} ${lado.y0} L ${lado.x1} ${lado.y1}`}
                  stroke="rgba(255,248,225,0.75)" strokeWidth="2" strokeLinecap="round"
                  transform="translate(0 -6)"
                />
              </>
            )}
          </g>
        );
      })}
      {categoria === "parede" && (
        <g>
          {!ehParede(vizinhos.norte) && vizinhos.norte !== "fora" && (
            <>
              <rect width="44" height="9" fill="rgba(255,246,220,0.34)" />
              <rect y="8" width="44" height="2.4" fill="rgba(74,58,38,0.4)" />
            </>
          )}
          {!ehParede(vizinhos.sul) && vizinhos.sul !== "fora" && (
            <>
              <rect y="29" width="44" height="15" fill="rgba(46,34,22,0.30)" />
              <path d="M 0 34 H 44 M 0 39.5 H 44" stroke="rgba(46,34,22,0.35)" strokeWidth="1.6" />
              <rect y="41.6" width="44" height="2.4" fill="rgba(30,22,14,0.5)" />
            </>
          )}
          {!ehParede(vizinhos.oeste) && vizinhos.oeste !== "fora" && (
            <rect width="6" height="44" fill="rgba(255,246,220,0.16)" />
          )}
          {!ehParede(vizinhos.leste) && vizinhos.leste !== "fora" && (
            <rect x="38" width="6" height="44" fill="rgba(46,34,22,0.22)" />
          )}
          {hash(x, y, 131) > 0.72 && (cenario === "ruinas" || cenario === "cripta" || cenario === "floresta") && (
            <g stroke="#5d7d3c" strokeWidth="2.2" strokeLinecap="round" opacity="0.85">
              <path d={`M ${10 + hash(x, y, 132) * 20} 44 q -1 -9 -4 -13 M ${13 + hash(x, y, 132) * 20} 44 q 1 -8 4 -11`} fill="none" />
            </g>
          )}
        </g>
      )}
    </g>
  );
}


/**
 * Canal de ligação visual: casa de terra entre duas casas de água (ou de
 * caminho) em lados opostos/diagonais — comum em mapas antigos de rio de
 * 1 casa — ganha uma fita de água/caminho por baixo do objeto, para o
 * percurso ler contínuo sem mudar tipo, custo nem estado da batalha.
 */
function CanalLigacao({ cenario, categoria, x, y, vizinhos }: {
  cenario: string; categoria: string; x: number; y: number; vizinhos?: VizinhosTile;
}) {
  if (!vizinhos || cenario === "navio") return null;
  if (!["livre", "cobertura", "dificil"].includes(categoria)) return null;
  const agua = (c: string) => c === "agua" || c === "ponte";
  const caminhoCat = (c: string) => c === "caminho" || c === "calcada" || c === "ponte";
  const desvio = (hash(x, y, 151) - 0.5) * 9;
  const fitas: { d: string; tipo: "agua" | "caminho" }[] = [];
  if (agua(vizinhos.leste) && agua(vizinhos.oeste)) {
    fitas.push({ d: `M -3 22 Q 22 ${22 + desvio} 47 22`, tipo: "agua" });
  } else if (agua(vizinhos.norte) && agua(vizinhos.sul)) {
    fitas.push({ d: `M 22 -3 Q ${22 + desvio} 22 22 47`, tipo: "agua" });
  } else if (agua(vizinhos.nordeste) && agua(vizinhos.sudoeste) && !agua(vizinhos.norte) && !agua(vizinhos.sul)) {
    fitas.push({ d: `M -2 46 Q 22 ${22 + desvio} 46 -2`, tipo: "agua" });
  } else if (agua(vizinhos.noroeste) && agua(vizinhos.sudeste) && !agua(vizinhos.norte) && !agua(vizinhos.sul)) {
    fitas.push({ d: `M -2 -2 Q 22 ${22 + desvio} 46 46`, tipo: "agua" });
  }
  if (fitas.length === 0 && caminhoCat(vizinhos.leste) && caminhoCat(vizinhos.oeste)) {
    fitas.push({ d: `M -3 22 Q 22 ${22 + desvio} 47 22`, tipo: "caminho" });
  } else if (fitas.length === 0 && caminhoCat(vizinhos.norte) && caminhoCat(vizinhos.sul)) {
    fitas.push({ d: `M 22 -3 Q ${22 + desvio} 22 22 47`, tipo: "caminho" });
  }
  if (fitas.length === 0) return null;
  const p = paletaAgua(cenario, "");
  return (
    <g fill="none" strokeLinecap="round">
      {fitas.map((fita, i) =>
        fita.tipo === "agua" ? (
          <g key={i}>
            <path d={fita.d} stroke={p.margem} strokeWidth="31" />
            <path d={fita.d} stroke={p.raso} strokeWidth="25" />
            <path d={fita.d} stroke={p.fundo} strokeWidth="18" />
            <path d={fita.d} stroke={p.espuma} strokeWidth="2" strokeDasharray="5 6" opacity="0.7" />
          </g>
        ) : (
          <g key={i}>
            <path d={fita.d} stroke="#8a6a42" strokeWidth="27" opacity="0.85" />
            <path d={fita.d} stroke="#cda96e" strokeWidth="21" />
          </g>
        ),
      )}
    </g>
  );
}

/**
 * Uma casa do tabuleiro no tileset CraftPix: piso do cenário, terreno
 * autotile contínuo (rio/caminho/margem que se conectam de verdade),
 * detalhes do chão, relevo/iluminação de contato e sprite do objeto
 * (vazando para cima quando alto, com sombra no chão). A grade tática e
 * os destaques são desenhados por cima pelo App.
 */
// Memoizada: a arte de uma casa só muda se o terreno/vizinhança mudar.
// Sem isso, qualquer re-render da casa (ex.: entrar/sair da tela no fim
// do arrasto) redesenhava SVG + camadas do atlas à toa.
export const TileArte = memo(function TileArte({
  cenario, tipo, rotulo = "", tileCustom = "", x, y, nivel = 0, escuro = false, vizinhos,
  masmorra = false,
}: TileProps) {
  const desenho = tileCustom ? desenhoDoRotulo(tileCustom, tipo) || norm(tileCustom) : desenhoDoRotulo(rotulo, tipo);
  const rotuloEfetivo = tileCustom || rotulo;
  const categoria = categoriaTerreno(tipo, rotuloEfetivo);
  const ehParedeCasa = desenho === "parede";
  const suprimeSprite = ["agua", "caminho", "calcada", "tapete", "passarela", "ponte", "areia", "terra", "gelo", "lama", "nevefunda"].includes(categoria) ||
    (tipo === "dificil" && /capim|mato fechado|raizes/.test(norm(rotuloEfetivo)));
  const objeto = ehParedeCasa || suprimeSprite
    ? null
    : objetoCp(desenho, cenario, rotuloEfetivo, x, y);
  const espelho = hash(x, y, 3) > 0.5;
  const natural = ["arvore", "pinheiro", "palmeira", "arbusto", "pedra", "cacto", "arvore-morta", "planta-vermelha"].includes(desenho);
  const escalaObjeto = natural ? 0.93 + hash(x, y, 141) * 0.16 : 1;
  const tamanhoObjeto = objeto
    ? Math.round(objeto.tamanho * escalaObjeto *
        (masmorra && ["porta", "bau", "tocha", "escada"].includes(desenho) ? 1.18 : 1))
    : 0;
  const desvioX = natural ? (hash(x, y, 142) - 0.5) * 5 : 0;
  return (
    <span
      aria-hidden="true"
      style={{ position: "absolute", inset: 0, display: "block", overflow: "visible" }}
    >
      {ehParedeCasa ? (
        <Camada
          nome={paredeCp(cenario, rotuloEfetivo, x, y, !vizinhos || !ehParede(vizinhos.sul), masmorra)}
          tamanho={44}
          esquerda={0}
          topo={0}
          espelho={espelho}
          filtro={masmorra
            ? cenario === "caverna"
              ? "brightness(0.82) saturate(0.8)"
              : "saturate(0.32) brightness(0.68) contrast(1.1)"
            : undefined}
        />
      ) : (
        <Camada
          nome={pisoCp(cenario, tipo, rotuloEfetivo, desenho, x, y, masmorra)}
          tamanho={44}
          esquerda={0}
          topo={0}
          espelho={espelho && categoria !== "agua"}
          filtro={masmorra && cenario !== "ruinas" ? "brightness(0.92) saturate(0.85)" : undefined}
        />
      )}
      <svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        style={{
          position: "absolute", left: 0, top: 0, width: 44, height: 44,
          display: "block", overflow: "visible", pointerEvents: "none",
        }}
      >
        {categoria === "agua" && (
          <AguaAutotile cenario={cenario} rotulo={rotuloEfetivo} x={x} y={y} vizinhos={vizinhos} />
        )}
        {(categoria === "caminho" || categoria === "calcada") && (
          <CaminhoAutotile categoria={categoria} cenario={cenario} rotulo={rotuloEfetivo} x={x} y={y} vizinhos={vizinhos} masmorra={masmorra} />
        )}
        {categoria === "tapete" && (
          <TapeteAutotile cenario={cenario} x={x} y={y} vizinhos={vizinhos} />
        )}
        {(categoria === "passarela" || categoria === "ponte") && (
          <MadeiraAutotile categoria={categoria} cenario={cenario} rotulo={rotuloEfetivo} x={x} y={y} vizinhos={vizinhos} />
        )}
        {["areia", "lama", "terra", "nevefunda", "gelo"].includes(categoria) && (
          <ManchaAutotile categoria={categoria} cenario={cenario} x={x} y={y} vizinhos={vizinhos} />
        )}
        <CanalLigacao cenario={cenario} categoria={categoria} x={x} y={y} vizinhos={vizinhos} />
        <DetalhesChao cenario={cenario} categoria={categoria} rotulo={rotuloEfetivo} x={x} y={y} vizinhos={vizinhos} />
        <RelevoTile categoria={categoria} cenario={cenario} nivel={nivel} x={x} y={y} vizinhos={vizinhos} />
        {objeto && (
          <ellipse
            cx={22 + desvioX + 3} cy="40.5"
            rx={Math.min(21, tamanhoObjeto * 0.34)} ry={tamanhoObjeto > 60 ? 7.4 : 5.6}
            fill="rgba(34,42,24,0.30)"
          />
        )}
      </svg>
      {objeto ? (
        <Camada
          nome={objeto.nome}
          tamanho={tamanhoObjeto}
          esquerda={(44 - tamanhoObjeto) / 2 + desvioX}
          espelho={espelho}
          filtro={objeto.filtro}
        />
      ) : desenho && !ehParedeCasa && !suprimeSprite ? (
        // Desenho sem sprite CraftPix: irmão vetorial na mesma paleta.
        <svg
          viewBox="0 0 44 44"
          aria-hidden="true"
          style={{
            position: "absolute", left: 0, top: 0, width: 44, height: 44,
            display: "block", overflow: "visible", pointerEvents: "none",
          }}
        >
          <ObjetoTile desenho={desenho} x={x} y={y} cenario={cenario} />
        </svg>
      ) : null}
      {tipo === "perigo" && categoria !== "gelo" && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute", inset: 3, borderRadius: 12, pointerEvents: "none",
            boxShadow: "inset 0 0 0 2px rgba(184,74,57,0.45)",
            background: "rgba(184,74,57,0.08)",
          }}
        />
      )}
      {escuro && (
        <span
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, background: "rgba(20,16,30,0.34)", pointerEvents: "none" }}
        />
      )}
    </span>
  );
});

// ---------------------------------------------------------------------------
// Tokens personalizados
// ---------------------------------------------------------------------------

const PELES = ["#f0c8a0", "#e0aa7e", "#c68642", "#8d5524", "#f5d7b8"];
const CABELOS = ["#3a2a1e", "#6b4a2a", "#b08d4f", "#22201e", "#a83a2a", "#d9d9d9", "#5e4a8a"];
const ROUPAS = ["#3c6ea5", "#7a4a8a", "#3f7d4e", "#a83a2a", "#8a6238", "#2e6b6b", "#5e4a8a", "#9a5b13"];

export function tipoToken(c: Combatente): string {
  const texto = norm(`${c.tokenTipo} ${c.classe} ${c.nome} ${c.aparencia}`);
  const regras: [string, string][] = [
    ["goblin", "goblin"], ["ogro", "ogro"], ["orc", "orc"], ["esqueleto", "esqueleto"],
    ["zumbi", "zumbi"], ["dragao", "dragao"], ["lobo", "lobo"], ["aranha", "aranha"],
    ["elf", "elfo"], ["anao", "anao"], ["halfling", "halfling"], ["dahllan", "dahllan"],
    ["mago", "mago"], ["maga", "mago"], ["feiticeir", "mago"], ["arcanista", "mago"],
    ["clerigo", "clerigo"], ["paladino", "paladino"], ["ladino", "ladino"], ["cacador", "arqueiro"],
    ["arqueiro", "arqueiro"], ["barbaro", "barbaro"], ["bardo", "bardo"], ["druida", "druida"],
    ["lutador", "lutador"], ["guerreiro", "guerreiro"], ["cavaleiro", "guerreiro"],
  ];
  for (const [chave, tipo] of regras) if (texto.includes(chave)) return tipo;
  return c.lado === "inimigo" ? "criatura" : "guerreiro";
}

export function armaToken(c: Combatente): string {
  const texto = norm(`${c.tokenTipo} ${c.aparencia} ${c.armas.map((a) => a.nome).join(" ")}`);
  if (texto.includes("arco") || texto.includes("besta")) return "arco";
  if (texto.includes("cajado") || texto.includes("miss") || texto.includes("magia")) return "cajado";
  if (texto.includes("machado")) return "machado";
  if (texto.includes("adaga") || texto.includes("punhal")) return "adaga";
  if (texto.includes("escudo")) return "espada-escudo";
  if (texto.includes("lanca")) return "lanca";
  if (texto.includes("martelo") || texto.includes("maca")) return "martelo";
  if (texto.includes("espada") || texto.includes("lamina")) return "espada";
  return "";
}

/** Token desenhado do participante (ou o retrato enviado pelo mestre). */
export function TokenArte({ combatente }: { combatente: Combatente }) {
  const c = combatente;
  if (c.retrato) {
    return (
      <img
        src={normalizarArteImagem(c.retrato)}
        alt=""
        aria-hidden="true"
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    );
  }
  const tipo = tipoToken(c);
  const arma = armaToken(c);
  const h = hashTexto(c.nome + c.id);
  const h2 = hashTexto(c.aparencia + c.classe);
  const pele =
    tipo === "goblin" ? (h > 0.5 ? "#7fae4c" : "#9ab84e")
    : tipo === "orc" ? "#5d8a4a"
    : tipo === "ogro" ? "#a8b078"
    : tipo === "esqueleto" ? "#e8e0cc"
    : tipo === "zumbi" ? "#9ab08a"
    : PELES[Math.floor(h * PELES.length)]!;
  const cabelo = CABELOS[Math.floor(h2 * CABELOS.length)]!;
  const roupa = ROUPAS[Math.floor(((h + h2) / 2) * ROUPAS.length)]!;
  const fundo =
    c.lado === "inimigo" ? "#f3ddd2" : c.lado === "aliado" ? "#e2efdc" : c.lado === "neutro" ? "#efe8d8" : "#dbe8f5";
  const traco = { stroke: TINTA, strokeWidth: 1.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const grande = tipo === "ogro" || tipo === "dragao";
  const orelhaLonga = tipo === "elfo" || tipo === "goblin" || tipo === "dahllan";

  return (
    <svg viewBox="0 0 44 44" width="100%" height="100%" aria-hidden="true" style={{ display: "block" }}>
      <rect width="44" height="44" fill={fundo} />
      <circle cx="22" cy="20" r="17" fill="#ffffff" opacity="0.35" />
      {/* corpo / roupa / armadura */}
      <path
        d={grande ? "M4 44 q2 -16 18 -16 q16 0 18 16 Z" : "M8 44 q2 -14 14 -14 q12 0 14 14 Z"}
        fill={tipo === "goblin" || tipo === "orc" ? "#6b4a2a" : tipo === "esqueleto" ? "#d9d0ba" : roupa}
        {...traco}
      />
      {(tipo === "guerreiro" || tipo === "paladino") && (
        <g {...traco}>
          <path d="M14 34 q8 4 16 0 M15 39 q7 3 14 0" fill="none" stroke="#c9ccd4" strokeWidth="2.2" />
          <circle cx="22" cy="33" r="2.2" fill="#d9a441" />
        </g>
      )}
      {(tipo === "mago" || tipo === "clerigo" || tipo === "druida") && (
        <path d="M22 31 l-4 13 M22 31 l4 13" stroke="#e8c97a" strokeWidth="2" fill="none" />
      )}
      {tipo === "barbaro" && <path d="M12 36 l20 -6" stroke="#8d5524" strokeWidth="5" />}
      {/* orelhas */}
      {orelhaLonga && (
        <g fill={pele} {...traco}>
          <path d={tipo === "goblin" ? "M13 17 L2 11 L11 23 Z" : "M14 16 L5 9 L12 22 Z"} />
          <path d={tipo === "goblin" ? "M31 17 L42 11 L33 23 Z" : "M30 16 L39 9 L32 22 Z"} />
        </g>
      )}
      {tipo === "dahllan" && (
        <g fill="none" stroke="#8a6238" strokeWidth="2.4" strokeLinecap="round">
          <path d="M15 8 q-5 -6 -9 -6 M14 10 q-6 -2 -9 1 M29 8 q5 -6 9 -6 M30 10 q6 -2 9 1" />
        </g>
      )}
      {(tipo === "ogro" || tipo === "dragao") && (
        <g fill="#e8e0cc" {...traco}>
          <path d="M13 11 q-5 -7 -2 -10 q5 2 6 8 Z" />
          <path d="M31 11 q5 -7 2 -10 q-5 2 -6 8 Z" />
        </g>
      )}
      {/* cabeça */}
      {tipo === "lobo" ? (
        <g {...traco}>
          <path d="M11 12 l3 -7 l5 5 M33 12 l-3 -7 l-5 5" fill="#8d8d96" />
          <ellipse cx="22" cy="19" rx="11" ry="10" fill="#a8a8b2" />
          <path d="M16 24 q6 8 12 0 l-2 7 h-8 Z" fill="#c9c9d2" />
          <circle cx="22" cy="29" r="2.4" fill="#2e2a26" />
          <circle cx="17" cy="17" r="1.7" fill="#d98a16" stroke="none" />
          <circle cx="27" cy="17" r="1.7" fill="#d98a16" stroke="none" />
          <path d="M18 32 l1.6 3 l1.6 -3 M23 32 l1.6 3 l1.6 -3" fill="#fff" />
        </g>
      ) : tipo === "aranha" ? (
        <g {...traco}>
          <path d="M12 22 q-9 -2 -10 -10 M12 27 q-9 2 -10 9 M32 22 q9 -2 10 -10 M32 27 q9 2 10 9" fill="none" stroke="#3a2e3e" strokeWidth="3" />
          <ellipse cx="22" cy="27" rx="11" ry="10" fill="#4a3a52" />
          <circle cx="22" cy="16" r="7" fill="#5e4a6a" />
          <circle cx="19" cy="15" r="1.6" fill="#e04a3a" stroke="none" />
          <circle cx="25" cy="15" r="1.6" fill="#e04a3a" stroke="none" />
          <path d="M18 21 l2 4 M26 21 l-2 4" stroke="#e8e0cc" strokeWidth="2" fill="none" />
        </g>
      ) : (
        <g {...traco}>
          <circle cx="22" cy="18" r={grande ? 11 : 9.5} fill={pele} />
          {/* cabelo / capuz / tiara */}
          {tipo === "ladino" || (tipo === "goblin" && arma === "arco") ? (
            <path d="M12 20 q-1 -13 10 -13 q11 0 10 13 l-4 -3 q-6 -4 -12 0 Z" fill={tipo === "goblin" ? "#5c4630" : "#3f4a3a"} />
          ) : tipo === "mago" ? (
            <path d="M10 15 L22 1 L34 15 q-12 -4 -24 0Z" fill={roupa} />
          ) : tipo === "esqueleto" ? null : (
            <path
              d={tipo === "elfo" || tipo === "dahllan"
                ? "M12.5 19 q-1 -12 9.5 -12 q10.5 0 9.5 12 l-3 8 q-1 -9 -6.5 -10 q-5.5 1 -6.5 10 Z"
                : "M13 16 q1 -9 9 -9 q8 0 9 9 q-4 -5 -9 -5 q-5 0 -9 5Z"}
              fill={tipo === "elfo" ? "#d9d9e2" : cabelo}
            />
          )}
          {tipo === "elfo" && <path d="M15 12 q7 -4 14 0 l-2 3 q-5 -2 -10 0 Z" fill="#d9a441" />}
          {tipo === "anao" && <path d="M14 21 q0 12 8 14 q8 -2 8 -14 q-4 4 -8 4 q-4 0 -8 -4Z" fill={cabelo} />}
          {tipo === "paladino" && <circle cx="22" cy="6" r="3.4" fill="none" stroke="#f3c94e" strokeWidth="2" />}
          {/* olhos */}
          {tipo === "esqueleto" ? (
            <g fill="#2e2a26" stroke="none">
              <circle cx="18" cy="17" r="2.6" /><circle cx="26" cy="17" r="2.6" />
              <path d="M22 20 l-1.6 3 h3.2 Z" />
            </g>
          ) : (
            <g fill="#262119" stroke="none">
              <circle cx="18.4" cy="18" r="1.5" /><circle cx="25.6" cy="18" r="1.5" />
            </g>
          )}
          {(tipo === "goblin" || tipo === "orc" || tipo === "ogro") && (
            <path d="M15 14.5 l5 2 M29 14.5 l-5 2" stroke={TINTA} strokeWidth="1.8" fill="none" />
          )}
          {/* boca / presas */}
          {tipo === "esqueleto" ? (
            <path d="M17 25 h10 M19 25 v3 M22 25 v3 M25 25 v3" stroke={TINTA} fill="none" strokeWidth="1.4" />
          ) : tipo === "goblin" || tipo === "orc" || tipo === "ogro" || tipo === "dragao" ? (
            <g {...traco}>
              <path d="M17 24 q5 3 10 0" fill="none" strokeWidth="1.8" />
              <path d="M18.5 24.6 l1.2 -3 l1.4 3.2 M23.4 24.8 l1.2 -3 l1.4 3" fill="#fff" />
            </g>
          ) : (
            <path d="M19 23.5 q3 2 6 0" fill="none" stroke={TINTA} strokeWidth="1.6" strokeLinecap="round" />
          )}
          {tipo === "goblin" && h > 0.45 && <circle cx="35" cy="20" r="2" fill="none" stroke="#e8e0cc" strokeWidth="1.6" />}
        </g>
      )}
      {/* arma / equipamento */}
      {arma === "espada" || arma === "espada-escudo" ? (
        <g {...traco}>
          <path d="M33 30 L42 12 l1 6 L36 33 Z" fill="#d7dce4" />
          <path d="M31 31 l5 -2" stroke="#d9a441" strokeWidth="3" />
          {arma === "espada-escudo" && (
            <path d="M4 26 h11 v8 q0 7 -5.5 9 q-5.5 -2 -5.5 -9 Z" fill="#3c6ea5" />
          )}
          {arma === "espada-escudo" && <path d="M9.5 28 v11 M6 32 h7" stroke="#e8c97a" strokeWidth="2" fill="none" />}
        </g>
      ) : arma === "arco" ? (
        <g {...traco} fill="none">
          <path d="M36 8 q8 14 0 28" stroke="#7c5a33" strokeWidth="3" />
          <path d="M36 8 L36 36" stroke="#e8e0cc" strokeWidth="1.3" />
          <path d="M24 22 h13 M37 22 l-4 -2.4 M37 22 l-4 2.4" stroke="#8a6238" strokeWidth="2" />
        </g>
      ) : arma === "cajado" ? (
        <g {...traco}>
          <path d="M36 42 L33 14" stroke="#7c5a33" strokeWidth="3.4" fill="none" />
          <path d="M33 3 l4.4 6 L33 15 L28.6 9 Z" fill="#9a7fd4" />
          <circle cx="33" cy="9" r="8" fill="#c9b3ff" opacity="0.35" stroke="none" />
        </g>
      ) : arma === "machado" ? (
        <g {...traco}>
          <path d="M31 40 L38 16" stroke="#7c5a33" strokeWidth="3.4" fill="none" />
          <path d="M38 8 q8 4 5 13 q-6 -1 -8 -6 Z" fill="#c9ccd4" />
        </g>
      ) : arma === "adaga" ? (
        <g {...traco}>
          <path d="M34 32 L42 20 l0 6 L36 34 Z" fill="#d7dce4" />
          <path d="M32 33 l4 -2" stroke="#5c4630" strokeWidth="3" />
        </g>
      ) : arma === "lanca" ? (
        <g {...traco}>
          <path d="M35 42 L37 14" stroke="#7c5a33" strokeWidth="3" fill="none" />
          <path d="M37 3 l3.4 8 h-6.8 Z" fill="#d7dce4" />
        </g>
      ) : arma === "martelo" ? (
        <g {...traco}>
          <path d="M32 41 L37 20" stroke="#7c5a33" strokeWidth="3.4" fill="none" />
          <rect x="29" y="9" width="14" height="9" rx="2" fill="#a8a8b2" transform="rotate(14 36 13)" />
        </g>
      ) : tipo === "lutador" ? (
        <g fill={pele} {...traco}>
          <circle cx="8" cy="32" r="5" /><circle cx="36" cy="32" r="5" />
          <path d="M4 30 h8 M32 30 h8" stroke="#a83a2a" strokeWidth="3" fill="none" />
        </g>
      ) : tipo === "bardo" ? (
        <g {...traco}>
          <ellipse cx="33" cy="33" rx="7" ry="8.6" fill="#b0824f" transform="rotate(-18 33 33)" />
          <circle cx="33" cy="33" r="2.6" fill="#5c4630" stroke="none" />
          <path d="M37 27 L43 15" stroke="#7c5a33" strokeWidth="3" fill="none" />
        </g>
      ) : null}
    </svg>
  );
}
