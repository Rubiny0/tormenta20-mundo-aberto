// Desenhos vetoriais de item, hoje usados só para os tipos que não existem
// nas folhas de sprites pixel-art do jogador (arma de fogo, animal,
// veículo, sela e balão goblin — ver icones-pixel.tsx): mesmo
// enquadramento quadrado, item centralizado ocupando a mesma proporção,
// mesma luz (brilho dourado atrás, sombra embaixo), mesmos materiais
// (aço, ouro, madeira, couro, tecido, vidro) e mesmo contorno escuro.
// Desenho vetorial: nítido na grade, no boneco, na lista de seleção e no
// detalhe, em qualquer tela. Cada tipo de item tem o seu desenho
// condizente (espada curta ≠ longa ≠ montante ≠ katana, cada armadura
// com o seu tipo, arma de fogo e veículo incluídos); melhoria e material
// especial partem do item base com um brilho que diferencia.

import { useId, type ReactNode } from "react";

const O = "#2a1608"; // contorno padrão de todos os desenhos

interface C {
  g: (nome: string) => string; // gradiente do material, ex.: c.g("aco")
  uid: string;
}
type Desenho = (c: C) => ReactNode;

interface Op {
  s?: string; // cor do contorno
  sw?: number; // espessura do contorno
  o?: number; // opacidade
  dash?: string;
  rx?: number;
  rot?: number; // rotação em torno do centro do desenho
}

function P(d: string, fill = "none", op: Op = {}): ReactNode {
  return (
    <path d={d} fill={fill} stroke={op.s ?? O} strokeWidth={op.sw ?? 3}
      strokeLinejoin="round" strokeLinecap="round" opacity={op.o}
      strokeDasharray={op.dash}
      transform={op.rot ? `rotate(${op.rot} 60 60)` : undefined} />
  );
}
function Cir(cx: number, cy: number, r: number, fill: string, op: Op = {}): ReactNode {
  return (
    <circle cx={cx} cy={cy} r={r} fill={fill} stroke={op.s ?? O}
      strokeWidth={op.sw ?? 3} opacity={op.o} strokeDasharray={op.dash} />
  );
}
function Eli(cx: number, cy: number, rx: number, ry: number, fill: string, op: Op = {}): ReactNode {
  return (
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} stroke={op.s ?? O}
      strokeWidth={op.sw ?? 3} opacity={op.o}
      transform={op.rot ? `rotate(${op.rot} ${cx} ${cy})` : undefined} />
  );
}
function Ret(x: number, y: number, w: number, h: number, fill: string, op: Op = {}): ReactNode {
  return (
    <rect x={x} y={y} width={w} height={h} rx={op.rx ?? 2} fill={fill}
      stroke={op.s ?? O} strokeWidth={op.sw ?? 3} opacity={op.o}
      transform={op.rot ? `rotate(${op.rot} ${x + w / 2} ${y + h / 2})` : undefined} />
  );
}
function Lin(x1: number, y1: number, x2: number, y2: number, stroke: string, sw = 2.4, op: Op = {}): ReactNode {
  return (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw}
      strokeLinecap="round" opacity={op.o} strokeDasharray={op.dash} />
  );
}
// Brilho de quatro pontas (magia, melhoria, material especial).
function Fagulha(cx: number, cy: number, r: number, fill = "#ffe9a8"): ReactNode {
  const q = r * 0.22;
  return P(
    `M${cx},${cy - r} L${cx + q},${cy - q} L${cx + r},${cy} L${cx + q},${cy + q} ` +
    `L${cx},${cy + r} L${cx - q},${cy + q} L${cx - r},${cy} L${cx - q},${cy - q} Z`,
    fill, { sw: 1.6 },
  );
}
// Reflexo de luz no mesmo canto de todos os itens.
function Reflexo(d: string): ReactNode {
  return P(d, "none", { s: "#ffffff", sw: 3.4, o: 0.38 });
}

// ---------- Armas de lâmina ----------
// Desenhada na vertical (ponta para cima) e girada na diagonal clássica
// de inventário: ponta no canto superior direito, cabo no inferior
// esquerdo. Comprimento/largura/curva diferenciam cada espada.
interface OpEspada {
  comp: number; // comprimento da lâmina
  larg?: number;
  curva?: number; // deslocamento da curva (cimitarra, katana...)
  guarda?: number; // largura da guarda
  cabo?: number; // comprimento do cabo
  lamina?: string; // material da lâmina
  guardaCor?: string;
  caboCor?: string;
  pomo?: string;
  gema?: string; // gema no pomo
  tsuba?: boolean; // guarda redonda de katana
  copo?: boolean; // copo de florete
}
function espada(c: C, op: OpEspada): ReactNode {
  const larg = op.larg ?? 16;
  const curva = op.curva ?? 0;
  const guarda = op.guarda ?? 34;
  const cabo = op.cabo ?? 20;
  const pontaY = 60 - (op.comp + cabo + 14) / 2;
  const guardaY = pontaY + op.comp;
  const x0 = 60 - larg / 2;
  const x1 = 60 + larg / 2;
  const lamina = curva === 0
    ? `M${x0},${guardaY} L${60 - larg * 0.18},${pontaY + op.comp * 0.22} L60,${pontaY} ` +
      `L${60 + larg * 0.18},${pontaY + op.comp * 0.22} L${x1},${guardaY} Z`
    : `M${x0},${guardaY} Q${x0 + curva},${pontaY + op.comp * 0.45} ${60 + curva * 1.7},${pontaY} ` +
      `Q${x1 + curva * 0.7},${pontaY + op.comp * 0.5} ${x1},${guardaY} Z`;
  return (
    <g transform="rotate(38 60 60)">
      {P(lamina, c.g(op.lamina ?? "aco"))}
      {curva === 0
        ? Lin(60, pontaY + 8, 60, guardaY - 3, "#5d6a76", 2, { o: 0.65 })
        : P(`M${60 + curva * 0.4},${guardaY - 3} Q${60 + curva},${pontaY + op.comp * 0.45} ${60 + curva * 1.55},${pontaY + 7}`,
            "none", { s: "#5d6a76", sw: 2, o: 0.6 })}
      {Reflexo(`M${x0 + 3},${guardaY - 6} L${60 - larg * 0.1},${pontaY + op.comp * 0.3}`)}
      {op.tsuba
        ? Eli(60, guardaY + 3, 15, 5.5, c.g("acoEscuro"))
        : op.copo
          ? <>
              {P(`M${60 - 14},${guardaY} A14,14 0 0 0 ${60 + 14},${guardaY} Z`, c.g("ouro"))}
              {P(`M${60 + 12},${guardaY + 2} Q${60 + 17},${guardaY + cabo * 0.7} 60,${guardaY + cabo + 4}`,
                  "none", { s: "#9a6b1c", sw: 3 })}
            </>
          : <>
              {Ret(60 - guarda / 2, guardaY, guarda, 8, c.g(op.guardaCor ?? "ouro"), { rx: 4 })}
              {Cir(60 - guarda / 2, guardaY + 3.5, 4, c.g(op.guardaCor ?? "ouro"))}
              {Cir(60 + guarda / 2, guardaY + 3.5, 4, c.g(op.guardaCor ?? "ouro"))}
            </>}
      {Ret(54.5, guardaY + 6, 11, cabo, op.caboCor ?? "#5b3a1e", { rx: 3.5 })}
      {[0.3, 0.55, 0.8].map((f) => (
        <g key={f}>{Lin(55.5, guardaY + 6 + cabo * f, 64.5, guardaY + 3 + cabo * f, "#2a1608", 1.8, { o: 0.55 })}</g>
      ))}
      {Cir(60, guardaY + cabo + 11, 6.5, c.g(op.pomo ?? "ouro"))}
      {op.gema && Cir(60, guardaY + cabo + 11, 3, c.g(op.gema), { sw: 1.6 })}
    </g>
  );
}

// ---------- Armas de cabo (machado, martelo, maça...) ----------
function caboDiagonal(c: C, cor = "madeira", larg = 9): ReactNode {
  return (
    <g transform="rotate(35 60 60)">
      {Ret(60 - larg / 2, 16, larg, 92, c.g(cor), { rx: 4 })}
      {Lin(60 - larg / 4, 24, 60 - larg / 4, 100, "#3d2410", 1.8, { o: 0.45 })}
    </g>
  );
}
interface OpMachado {
  escala?: number;
  dupla?: boolean;
  lamina?: string;
  runas?: boolean;
  espinho?: boolean;
  geometrico?: boolean;
}
function machado(c: C, op: OpMachado = {}): ReactNode {
  const esc = op.escala ?? 1;
  const laminaDir = op.geometrico
    ? "M62,14 L95,22 L95,57 L62,48 Z"
    : "M62,12 C89,14 101,30 97,59 C84,47 72,43 62,45 Z";
  const laminaEsq = op.geometrico
    ? "M58,14 L25,22 L25,57 L58,48 Z"
    : "M58,12 C31,14 19,30 23,59 C36,47 48,43 58,45 Z";
  return (
    <g transform={`translate(60 60) scale(${esc}) translate(-60 -60)`}>
      {caboDiagonal(c)}
      <g transform="rotate(35 60 60)">
        {op.dupla && P(laminaEsq, c.g(op.lamina ?? "aco"))}
        {P(laminaDir, c.g(op.lamina ?? "aco"))}
        {Reflexo("M72,22 C83,26 90,36 89,48")}
        {Ret(54, 14, 13, 36, c.g("acoEscuro"), { rx: 3 })}
        {op.espinho && P("M60,17 L55,4 L65,4 Z", c.g("aco"))}
        {op.runas && <>
          {Lin(74, 30, 74, 42, "#7fd4ff", 2.4)}
          {Lin(74, 33, 80, 37, "#7fd4ff", 2.4)}
          {Lin(74, 39, 80, 35, "#7fd4ff", 2.4)}
        </>}
      </g>
    </g>
  );
}
function martelo(c: C, grande = false): ReactNode {
  const w = grande ? 52 : 42;
  const h = grande ? 30 : 24;
  return (
    <>
      {caboDiagonal(c, "madeira", grande ? 11 : 9)}
      <g transform="rotate(35 60 60)">
        {Ret(60 - w / 2, 30 - h / 2, w, h, c.g("acoEscuro"), { rx: 4 })}
        {Ret(60 - w / 2, 30 - h / 2, 9, h, c.g("aco"), { rx: 3 })}
        {Ret(60 + w / 2 - 9, 30 - h / 2, 9, h, c.g("aco"), { rx: 3 })}
        {Ret(54, 30 - h / 2 - 3, 12, h + 6, c.g("bronze"), { rx: 3 })}
        {Reflexo(`M${60 - w / 2 + 5},${30 - h / 2 + 5} L${60 + w / 2 - 12},${30 - h / 2 + 5}`)}
      </g>
    </>
  );
}
function picareta(c: C): ReactNode {
  return (
    <>
      {caboDiagonal(c)}
      <g transform="rotate(35 60 60)">
        {P("M60,26 C40,14 24,16 14,30 C28,28 44,32 58,40 Z", c.g("acoEscuro"))}
        {P("M60,26 C80,14 96,16 106,30 C92,28 76,32 62,40 Z", c.g("acoEscuro"))}
        {Ret(53, 22, 14, 20, c.g("bronze"), { rx: 3 })}
      </g>
    </>
  );
}
function maca(c: C): ReactNode {
  return (
    <>
      {caboDiagonal(c, "madeira", 8)}
      <g transform="rotate(35 60 60)">
        {P("M60,6 L68,22 L82,18 L74,32 L86,40 L71,44 L74,58 L60,50 L46,58 L49,44 L34,40 L46,32 L38,18 L52,22 Z",
          c.g("acoEscuro"))}
        {Cir(60, 34, 9, c.g("aco"))}
        {Reflexo("M53,27 A9,9 0 0 1 60,25")}
      </g>
    </>
  );
}
function mangual(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(30 60 60)">
        {Ret(55.5, 52, 9, 56, c.g("madeira"), { rx: 4 })}
        {Cir(60, 50, 5, c.g("acoEscuro"))}
      </g>
      {P("M48,44 Q38,30 46,20", "none", { s: "#7e8b98", sw: 4, dash: "0.1 7" })}
      {P("M62,8 L68,20 L82,16 L74,28 L88,34 L74,40 L80,54 L67,46 L60,60 L53,46 L40,54 L46,40 L32,34 L46,28 L38,16 L52,20 Z",
        c.g("acoEscuro"))}
      {Cir(60, 34, 13, c.g("aco"))}
      {Reflexo("M51,27 A13,13 0 0 1 60,21")}
    </>
  );
}
function clava(c: C, grande = false): ReactNode {
  const w = grande ? 26 : 20;
  return (
    <g transform="rotate(38 60 60)">
      {P(`M${60 - w / 2},14 Q60,6 ${60 + w / 2},14 L${60 + w * 0.28},72 L64,106 Q60,110 56,106 L${60 - w * 0.28},72 Z`,
        c.g("madeira"))}
      {Lin(54, 26, 56, 66, "#3d2410", 2, { o: 0.5 })}
      {Cir(66, 38, 3.4, "#7c4f27", { sw: 2 })}
      {Cir(55, 56, 2.8, "#7c4f27", { sw: 2 })}
      {grande && <>
        {Ret(60 - w / 2 - 1, 30, w + 2, 6, c.g("acoEscuro"), { rx: 3 })}
        {Ret(60 - w * 0.34, 58, w * 0.68, 6, c.g("acoEscuro"), { rx: 3 })}
        {Cir(60, 20, 3, c.g("aco"))}
        {Cir(70, 46, 3, c.g("aco"))}
        {Cir(50, 46, 3, c.g("aco"))}
      </>}
      {Reflexo(`M${60 - w / 2 + 4},20 L${60 - w * 0.2},64`)}
    </g>
  );
}
function bordao(c: C, fino = false): ReactNode {
  return (
    <g transform="rotate(35 60 60)">
      {Ret(60 - (fino ? 3.5 : 5), 8, fino ? 7 : 10, 104, c.g("madeira"), { rx: 4 })}
      {!fino && <>
        {Ret(53, 30, 14, 6, c.g("bronze"), { rx: 3 })}
        {Ret(53, 84, 14, 6, c.g("bronze"), { rx: 3 })}
        {Cir(60, 12, 6, c.g("madeira"))}
      </>}
      {Lin(58, 16, 58, 104, "#3d2410", 1.8, { o: 0.45 })}
    </g>
  );
}
// Lança e parentes: haste diagonal com ponta de folha.
function lanca(c: C, op: { comp?: number; ponta?: number; bandeira?: boolean; cone?: boolean } = {}): ReactNode {
  const comp = op.comp ?? 104;
  const ponta = op.ponta ?? 26;
  const topo = 60 - comp / 2;
  return (
    <g transform="rotate(35 60 60)">
      {Ret(56.5, topo + ponta - 4, 7, comp - ponta + 4, c.g("madeira"), { rx: 3.5 })}
      {P(`M60,${topo} Q${60 + ponta * 0.34},${topo + ponta * 0.55} 60,${topo + ponta} ` +
          `Q${60 - ponta * 0.34},${topo + ponta * 0.55} 60,${topo} Z`, c.g("aco"))}
      {Lin(60, topo + 4, 60, topo + ponta - 2, "#5d6a76", 2, { o: 0.65 })}
      {op.cone && P(`M60,${topo + ponta} L76,${topo + ponta + 20} L44,${topo + ponta + 20} Z`, c.g("ouro"))}
      {op.bandeira && P(`M64,${topo + ponta + 22} L96,${topo + ponta + 30} L64,${topo + ponta + 42} Z`, c.g("vermelho"))}
    </g>
  );
}
function alabarda(c: C): ReactNode {
  return (
    <>
      {caboDiagonal(c, "madeira", 8)}
      <g transform="rotate(35 60 60)">
        {P("M60,4 L66,26 L54,26 Z", c.g("aco"))}
        {P("M62,24 C82,26 90,38 87,56 C78,47 69,44 62,45 Z", c.g("aco"))}
        {P("M58,28 C46,30 40,38 42,48 C48,42 53,40 58,40 Z", c.g("acoEscuro"))}
        {Ret(53, 24, 14, 26, c.g("bronze"), { rx: 3 })}
        {Reflexo("M70,31 C78,34 82,41 81,49")}
      </g>
    </>
  );
}
function tridente(c: C): ReactNode {
  return (
    <g transform="rotate(35 60 60)">
      {Ret(56.5, 44, 7, 68, c.g("madeira"), { rx: 3.5 })}
      {P("M38,12 L44,12 L44,34 Q44,46 56,48 L56,56 L64,56 L64,48 Q76,46 76,34 L76,12 L82,12 L82,36 Q82,54 64,58 L56,58 Q38,54 38,36 Z",
        c.g("aco"))}
      {P("M56,30 L60,6 L64,30 Z", c.g("aco"))}
      {Ret(52, 54, 16, 7, c.g("ouro"), { rx: 3 })}
    </g>
  );
}
function foice(c: C, grande = false): ReactNode {
  if (grande) {
    // Gadanho: cabo longo com lâmina comprida no topo.
    return (
      <>
        <g transform="rotate(24 60 60)">
          {Ret(56, 18, 8, 94, c.g("madeira"), { rx: 4 })}
          {Ret(64, 58, 14, 6, c.g("madeira"), { rx: 3 })}
        </g>
        {P("M52,26 C72,8 98,6 110,18 C94,16 72,22 58,38 Z", c.g("aco"))}
        {Reflexo("M62,24 C78,14 94,12 104,17")}
      </>
    );
  }
  return (
    <>
      <g transform="rotate(32 60 60)">
        {Ret(55.5, 52, 9, 54, c.g("madeira"), { rx: 4 })}
      </g>
      {P("M50,52 C34,34 40,12 64,6 C50,16 46,34 58,48 Z", c.g("aco"))}
      {P("M64,6 C78,4 90,10 94,20 C84,14 74,13 66,16 Z", c.g("aco"))}
      {Reflexo("M48,40 C42,28 46,16 58,11")}
    </>
  );
}
function chicote(c: C): ReactNode {
  return (
    <>
      {P("M34,96 Q20,64 38,44 Q58,22 86,30 Q104,36 98,54 Q93,68 78,64 Q66,60 72,48",
        "none", { s: "#6f4525", sw: 6 })}
      {P("M34,96 Q20,64 38,44 Q58,22 86,30", "none", { s: "#a06a3b", sw: 2.4 })}
      {P("M72,48 L88,34", "none", { s: "#6f4525", sw: 4 })}
      <g transform="rotate(38 34 96)">
        {Ret(29, 88, 10, 24, c.g("couro"), { rx: 4 })}
        {Ret(28, 88, 12, 6, c.g("ouro"), { rx: 3 })}
      </g>
    </>
  );
}
function correnteEspinhos(c: C): ReactNode {
  const elos: [number, number, number][] = [
    [30, 88, 30], [44, 72, -20], [56, 56, 30], [68, 42, -20], [82, 30, 30],
  ];
  return (
    <>
      {elos.map(([x, y, r], i) => (
        <g key={i}>{Eli(x, y, 11, 7, "none", { s: "#7e8b98", sw: 4.5, rot: r })}</g>
      ))}
      {[[38, 80], [62, 49], [88, 22]].map(([x = 0, y = 0], i) => (
        <g key={i}>{P(`M${x},${y - 10} L${x + 5},${y + 2} L${x - 5},${y + 2} Z`, c.g("acoEscuro"))}</g>
      ))}
      {Cir(24, 96, 8, "none", { s: "#7e8b98", sw: 4.5 })}
    </>
  );
}
function rede(c: C): ReactNode {
  const linhas = [-36, -18, 0, 18, 36];
  return (
    <>
      <clipPath id={`${c.uid}-rede`}><circle cx="60" cy="58" r="40" /></clipPath>
      <g clipPath={`url(#${c.uid}-rede)`}>
        {Cir(60, 58, 40, "#8a6b42", { o: 0.25, s: "none", sw: 0 })}
        {linhas.map((d) => (
          <g key={`a${d}`}>{Lin(60 + d - 40, 18, 60 + d + 40, 98, "#c9a45c", 2.6)}</g>
        ))}
        {linhas.map((d) => (
          <g key={`b${d}`}>{Lin(60 + d + 40, 18, 60 + d - 40, 98, "#c9a45c", 2.6)}</g>
        ))}
      </g>
      {Cir(60, 58, 40, "none", { s: "#8a6b42", sw: 4 })}
      {[0, 60, 120, 180, 240, 300].map((a) => {
        const rad = (a * Math.PI) / 180;
        return (
          <g key={a}>
            {Cir(60 + 40 * Math.cos(rad), 58 + 40 * Math.sin(rad), 5, c.g("acoEscuro"), { sw: 2.4 })}
          </g>
        );
      })}
      {P("M60,18 Q66,8 76,10", "none", { s: "#8a6b42", sw: 4 })}
    </>
  );
}

// ---------- Armas à distância e munição ----------
function arco(c: C, longo = false): ReactNode {
  const topo = longo ? 8 : 18;
  const base = longo ? 112 : 102;
  const meio = (topo + base) / 2;
  const curva = longo ? 26 : 34;
  return (
    <>
      {P(`M${60 - curva + 14},${topo} Q${60 - curva - 12},${meio} ${60 - curva + 14},${base}`,
        "none", { s: "#7c4f27", sw: longo ? 6 : 7.5 })}
      {P(`M${60 - curva + 14},${topo} Q${60 - curva - 12},${meio} ${60 - curva + 14},${base}`,
        "none", { s: "#b07a45", sw: 2.2 })}
      {Lin(60 - curva + 14, topo, 60 - curva + 14, base, "#e8dcc0", 2)}
      {Ret(60 - curva - 16, meio - 9, 9, 18, c.g("couro"), { rx: 4 })}
      {/* Flecha encaixada, apontando para a direita */}
      {Lin(34, meio, 102, meio, "#b07a45", 4)}
      {P(`M102,${meio} L88,${meio - 6} L91,${meio} L88,${meio + 6} Z`, c.g("aco"))}
      {P(`M36,${meio} L24,${meio - 9} L30,${meio} L24,${meio + 9} Z`, c.g("vermelho"))}
    </>
  );
}
function besta(c: C, pesada = false): ReactNode {
  const w = pesada ? 96 : 82;
  return (
    <g transform="rotate(-14 60 60)">
      {/* Arco da besta */}
      {P(`M${60 - w / 2},34 Q60,18 ${60 + w / 2},34`, "none", { s: "#7c4f27", sw: pesada ? 8 : 6.5 })}
      {Lin(60 - w / 2, 34, 60, 52, "#e8dcc0", 2)}
      {Lin(60 + w / 2, 34, 60, 52, "#e8dcc0", 2)}
      {/* Coronha */}
      {P("M52,30 L68,30 L66,78 Q66,96 54,100 Q46,102 46,92 L50,66 Z", c.g("madeira"))}
      {Ret(56, 30, 8, 44, c.g("acoEscuro"), { rx: 3 })}
      {/* Virote */}
      {Lin(60, 14, 60, 52, "#b07a45", 4)}
      {P("M60,8 L54,20 L66,20 Z", c.g("aco"))}
      {Cir(60, 66, 5, c.g("ouro"), { sw: 2.4 })}
      {pesada && <>
        {P("M46,92 Q60,108 74,92", "none", { s: "#7e8b98", sw: 4.5 })}
        {Cir(76, 74, 8, "none", { s: "#7e8b98", sw: 4 })}
        {Lin(70, 68, 64, 60, "#7e8b98", 4)}
      </>}
    </g>
  );
}
function funda(c: C): ReactNode {
  return (
    <>
      {P("M44,14 Q30,52 44,84", "none", { s: "#6f4525", sw: 5 })}
      {P("M76,14 Q90,52 76,84", "none", { s: "#6f4525", sw: 5 })}
      {P("M40,80 Q60,66 80,80 Q78,102 60,104 Q42,102 40,80 Z", c.g("couro"))}
      {Cir(60, 78, 13, c.g("acoEscuro"))}
      {Reflexo("M52,70 A13,13 0 0 1 60,65")}
      {Cir(44, 14, 5, c.g("couro"), { sw: 2.4 })}
      {Cir(76, 14, 5, c.g("couro"), { sw: 2.4 })}
    </>
  );
}
function flechas(c: C, virotes = false): ReactNode {
  const alt = virotes ? 52 : 74;
  const topo = 104 - alt;
  return (
    <>
      {[-16, 0, 16].map((dx, i) => (
        <g key={i}>
          {Lin(60 + dx, topo + 14, 60 + dx * 0.7, 78, "#b07a45", 4)}
          {P(`M${60 + dx},${topo} L${60 + dx - 8},${topo + 16} L${60 + dx},${topo + 11} L${60 + dx + 8},${topo + 16} Z`,
            c.g(i === 1 ? "azul" : "vermelho"))}
        </g>
      ))}
      {/* Aljava / feixe */}
      {P("M38,66 L82,66 L76,106 Q60,112 44,106 Z", c.g("couro"))}
      {Ret(36, 62, 48, 10, c.g("madeira"), { rx: 4 })}
      {P("M44,84 L76,84", "none", { s: "#3d2410", sw: 2.4, o: 0.6 })}
      {Cir(60, 93, 5, c.g("ouro"), { sw: 2.2 })}
    </>
  );
}
function balas(c: C): ReactNode {
  return (
    <>
      {P("M38,58 Q34,96 60,102 Q86,96 82,58 Q72,48 60,52 Q48,48 38,58 Z", c.g("couro"))}
      {P("M44,54 Q60,44 76,54", "none", { s: "#6f4525", sw: 6 })}
      {Cir(48, 46, 11, c.g("acoEscuro"))}
      {Cir(68, 42, 12, c.g("acoEscuro"))}
      {Cir(59, 56, 11, c.g("aco"))}
      {Reflexo("M42,40 A11,11 0 0 1 48,35")}
      {Reflexo("M62,35 A12,12 0 0 1 68,30")}
      {P("M48,78 L72,78", "none", { s: "#3d2410", sw: 2.4, o: 0.6 })}
    </>
  );
}
function pedras(c: C, uma = false): ReactNode {
  if (uma) {
    return (
      <>
        {P("M28,84 L38,44 L66,28 L94,48 L90,86 Q60,98 28,84 Z", c.g("acoEscuro"))}
        {P("M38,44 L62,58 L66,28", "none", { s: "#2a1608", sw: 2.4, o: 0.55 })}
        {P("M62,58 L90,86", "none", { s: "#2a1608", sw: 2.4, o: 0.55 })}
        {Reflexo("M42,50 L60,38")}
      </>
    );
  }
  return (
    <>
      {Cir(42, 82, 17, c.g("acoEscuro"))}
      {Cir(74, 84, 19, c.g("acoEscuro"))}
      {Cir(58, 62, 18, c.g("aco"))}
      {Cir(84, 60, 12, c.g("aco"))}
      {Cir(34, 62, 11, c.g("aco"))}
      {Reflexo("M48,54 A18,18 0 0 1 58,44")}
    </>
  );
}

// ---------- Armas de fogo ----------
function pistola(c: C): ReactNode {
  return (
    <g transform="rotate(-8 60 60)">
      {P("M18,44 L88,38 L92,48 L44,54 Q40,76 30,92 Q24,100 16,94 Q10,88 16,76 Q24,60 18,44 Z", c.g("madeira"))}
      {Ret(34, 34, 62, 11, c.g("acoEscuro"), { rx: 4 })}
      {Ret(88, 32, 12, 15, c.g("bronze"), { rx: 3 })}
      {P("M44,34 Q40,20 52,16 Q56,26 52,34 Z", c.g("aco"))}
      {Cir(58, 28, 5, c.g("acoEscuro"), { sw: 2.4 })}
      {P("M44,56 Q52,66 62,58", "none", { s: "#9a6b1c", sw: 3.4 })}
      {Ret(14, 88, 16, 9, c.g("ouro"), { rx: 4, rot: -32 })}
      {Reflexo("M42,38 L84,38")}
    </g>
  );
}
function armaLonga(c: C, tipo: "mosquete" | "arcabuz" | "bacamarte"): ReactNode {
  const boca = tipo === "bacamarte"
    ? P("M92,34 L110,26 L112,46 L94,48 Z", c.g("bronze"))
    : Ret(88, 33, 20, tipo === "arcabuz" ? 14 : 10, c.g("acoEscuro"), { rx: 3 });
  return (
    <g transform="rotate(-16 60 60)">
      {P("M8,52 Q6,70 18,76 L52,60 L96,52 L96,42 L44,44 Q20,44 8,52 Z", c.g("madeira"))}
      {Ret(40, 36, tipo === "arcabuz" ? 54 : 62, tipo === "arcabuz" ? 13 : 10, c.g("acoEscuro"), { rx: 4 })}
      {boca}
      {Lin(44, 54, 94, 54, "#b07a45", 3.4)}
      {P("M52,36 Q48,22 60,18 Q64,28 60,36 Z", c.g("aco"))}
      {Cir(66, 30, 5, c.g("acoEscuro"), { sw: 2.4 })}
      {P("M50,60 Q58,70 68,62", "none", { s: "#9a6b1c", sw: 3.4 })}
      {tipo === "arcabuz" && <>
        {Lin(84, 56, 78, 92, "#7c4f27", 4)}
        {P("M78,92 L70,104 M78,92 L86,104", "none", { s: "#7c4f27", sw: 4 })}
      </>}
      {Reflexo("M48,40 L88,40")}
    </g>
  );
}
function traque(c: C): ReactNode {
  // Pequena arma de fogo de mão, cano curto e grosso.
  return (
    <g transform="rotate(-10 60 60)">
      {P("M24,50 L64,44 L66,58 Q58,80 44,92 Q34,98 28,88 Q24,72 24,50 Z", c.g("madeira"))}
      {Ret(38, 36, 48, 17, c.g("bronze"), { rx: 5 })}
      {Eli(88, 44, 7, 11, "#3d2410")}
      {Eli(88, 44, 3.5, 6, "#170d04", { s: "none", sw: 0 })}
      {P("M46,36 Q42,22 54,18 Q58,28 54,36 Z", c.g("aco"))}
      {P("M48,60 Q56,70 66,62", "none", { s: "#9a6b1c", sw: 3.4 })}
      {Fagulha(100, 30, 8)}
    </g>
  );
}
function lancaDeFogo(c: C): ReactNode {
  return (
    <>
      {lanca(c, { comp: 100, ponta: 24 })}
      {P("M74,26 Q92,18 96,34 Q104,26 102,44 Q96,58 82,52 Q70,44 74,26 Z", c.g("chama"))}
      {P("M82,36 Q90,32 91,42 Q88,50 82,46 Q78,41 82,36 Z", "#ffe9a8", { sw: 2 })}
    </>
  );
}

// ---------- Armaduras e vestuário ----------
const TORSO = "M38,26 Q60,36 82,26 L92,40 L86,66 L82,94 Q60,100 38,94 L34,66 L28,40 Z";
function armadura(c: C, tipo: string): ReactNode {
  const base: Record<string, string> = {
    acolchoada: "pano", couro: "couro", "couro-batido": "couroEscuro",
    gibao: "couro", brunea: "acoEscuro", loriga: "aco", cota: "acoEscuro",
    couraca: "aco", meia: "aco", completa: "aco", dourada: "ouro", negra: "preto",
  };
  const ombreiras = ["meia", "completa", "dourada", "negra", "couraca"].includes(tipo);
  return (
    <>
      {ombreiras && <>
        {P("M28,44 Q18,30 34,22 Q46,24 44,40 Q36,48 28,44 Z", c.g(base[tipo] ?? "aco"))}
        {P("M92,44 Q102,30 86,22 Q74,24 76,40 Q84,48 92,44 Z", c.g(base[tipo] ?? "aco"))}
        {tipo === "negra" && <>
          {P("M26,34 L16,24 L30,24 Z", c.g("acoEscuro"))}
          {P("M94,34 L104,24 L90,24 Z", c.g("acoEscuro"))}
        </>}
      </>}
      {P(TORSO, c.g(base[tipo] ?? "aco"))}
      {P("M46,26 Q60,34 74,26 Q70,40 60,41 Q50,40 46,26 Z",
        tipo === "gibao" ? "#e8dcc0" : "rgba(0,0,0,0.28)", { sw: 2.4 })}
      {tipo === "acolchoada" && <>
        {[-24, -12, 0, 12, 24].map((d) => (
          <g key={d}>{Lin(60 + d - 18, 44, 60 + d + 18, 92, "#a8895a", 2.2, { o: 0.8 })}</g>
        ))}
        {[-24, -12, 0, 12, 24].map((d) => (
          <g key={`b${d}`}>{Lin(60 + d + 18, 44, 60 + d - 18, 92, "#a8895a", 2.2, { o: 0.8 })}</g>
        ))}
        {Ret(38, 84, 44, 8, c.g("couro"), { rx: 3 })}
      </>}
      {(tipo === "couro" || tipo === "couro-batido") && <>
        {P("M60,42 L60,92", "none", { s: "#3d2410", sw: 2.4, o: 0.65 })}
        {P("M38,60 Q60,68 82,60", "none", { s: "#3d2410", sw: 2.4, o: 0.65 })}
        {tipo === "couro-batido" && [48, 60, 72].map((x) =>
          [52, 68, 82].map((y) => (
            <g key={`${x}-${y}`}>{Cir(x, y, 2.8, c.g("aco"), { sw: 1.6 })}</g>
          )))}
        {Ret(38, 86, 44, 8, c.g("madeira"), { rx: 3 })}
        {Ret(54, 87, 12, 6, c.g("ouro"), { rx: 2 })}
      </>}
      {tipo === "gibao" && <>
        {P("M38,44 Q46,54 42,64 Q52,58 50,72 Q60,64 58,78 Q68,68 68,80 Q78,70 76,58 Q84,64 82,44 L82,40 Q60,50 38,40 Z",
          "#e8dcc0", { sw: 2.4 })}
        {Ret(38, 86, 44, 8, c.g("madeira"), { rx: 3 })}
      </>}
      {tipo === "brunea" && [50, 62, 74, 86].map((y) => (
        <g key={y}>
          {[42, 54, 66, 78].map((x) => (
            <g key={x}>{P(`M${x - 8},${y} A8,8 0 0 0 ${x + 8},${y}`, "none", { s: "#d7dee6", sw: 2.6, o: 0.85 })}</g>
          ))}
        </g>
      ))}
      {tipo === "loriga" && [48, 60, 72, 84].map((y, i) => (
        <g key={y}>{P(`M36,${y} Q60,${y + 7} 84,${y} L83,${y + 9} Q60,${y + 16} 37,${y + 9} Z`,
          c.g(i % 2 ? "acoEscuro" : "aco"), { sw: 2.4 })}</g>
      ))}
      {tipo === "cota" && [50, 62, 74, 86].map((y) => (
        <g key={y}>
          {[44, 56, 68, 80].map((x) => (
            <g key={x}>{Cir(x, y, 5.5, "none", { s: "#d7dee6", sw: 2.4, o: 0.9 })}</g>
          ))}
        </g>
      ))}
      {(tipo === "couraca" || tipo === "meia" || tipo === "completa" || tipo === "dourada" || tipo === "negra") && <>
        {P("M60,42 L60,88", "none", { s: "rgba(0,0,0,0.4)", sw: 3 })}
        {P("M42,52 Q52,62 60,62 Q68,62 78,52", "none", { s: "rgba(0,0,0,0.35)", sw: 2.6 })}
        {Reflexo("M44,40 Q48,58 46,76")}
      </>}
      {(tipo === "meia" || tipo === "completa") && [84, 92].map((y) => (
        <g key={y}>{P(`M38,${y} Q60,${y + 6} 82,${y} L82,${y + 7} Q60,${y + 13} 38,${y + 7} Z`,
          c.g("acoEscuro"), { sw: 2.4 })}</g>
      ))}
      {tipo === "dourada" && <>
        {Cir(60, 62, 10, c.g("vermelho"))}
        {Fagulha(60, 62, 7, "#ffe9a8")}
      </>}
      {tipo === "negra" && Cir(60, 62, 7, c.g("gemaVermelha"))}
    </>
  );
}
function roupa(c: C, tipo: string): ReactNode {
  if (tipo === "capa" || tipo === "capa-azul" || tipo === "manto" || tipo === "manto-camuflado") {
    const cor = tipo === "capa-azul" ? "azul" : tipo === "manto" ? "pano"
      : tipo === "manto-camuflado" ? "verde" : "vermelho";
    return (
      <>
        {P("M42,20 Q60,30 78,20 L92,96 Q76,86 60,96 Q44,86 28,96 Z", c.g(cor))}
        {P("M48,28 Q44,60 40,90 M72,28 Q76,60 80,90", "none",
          { s: "rgba(0,0,0,0.32)", sw: 3 })}
        {tipo === "manto-camuflado" && <>
          {Eli(48, 52, 9, 6, "#33502e", { s: "none", sw: 0, o: 0.8 })}
          {Eli(72, 70, 10, 7, "#6d8a4a", { s: "none", sw: 0, o: 0.8 })}
          {Eli(56, 84, 8, 5, "#33502e", { s: "none", sw: 0, o: 0.8 })}
        </>}
        {P("M42,20 Q60,30 78,20 L74,34 Q60,42 46,34 Z",
          tipo === "manto" ? c.g("ouro") : c.g("couroEscuro"))}
        {Cir(60, 32, 6, c.g("ouro"))}
        {tipo === "manto" && Fagulha(60, 62, 10)}
      </>
    );
  }
  const cor: Record<string, string> = {
    camisa: "pano", casaco: "azul", robe: "roxo", "veste-seda": "verde",
    "traje-corte": "vermelho", tabardo: "azul", andrajos: "couro",
    farrapos: "couroEscuro",
  };
  const longa = ["casaco", "robe", "veste-seda", "traje-corte"].includes(tipo);
  return (
    <>
      {P(longa
        ? "M40,24 Q60,34 80,24 L90,38 L84,62 L86,100 Q60,106 34,100 L36,62 L30,38 Z"
        : "M40,24 Q60,34 80,24 L94,42 L82,52 L80,94 Q60,100 40,94 L38,52 L26,42 Z",
        c.g(cor[tipo] ?? "pano"))}
      {P("M48,25 Q60,33 72,25 L66,44 L60,38 L54,44 Z", "rgba(0,0,0,0.25)", { sw: 2.4 })}
      {(tipo === "andrajos" || tipo === "farrapos") && <>
        {Ret(46, 58, 15, 13, "#8a6b42", { rx: 2, rot: -6 })}
        {P("M40,94 L48,84 L56,94 L64,84 L72,94 L80,86 L80,94 Q60,100 40,94 Z",
          "rgba(0,0,0,0.35)", { sw: 2.2 })}
        {Lin(70, 48, 78, 62, "#3d2410", 2.2, { o: 0.7 })}
      </>}
      {tipo === "tabardo" && <>
        {P("M46,44 L74,44 L74,72 Q74,86 60,92 Q46,86 46,72 Z", c.g("pano"))}
        {Fagulha(60, 64, 11, "#e3b34c")}
      </>}
      {(tipo === "casaco" || tipo === "traje-corte") && <>
        {Lin(60, 44, 60, 98, "rgba(0,0,0,0.4)", 3)}
        {[54, 68, 82].map((y) => (
          <g key={y}>{Cir(53, y, 3, c.g("ouro"), { sw: 1.8 })}</g>
        ))}
        {tipo === "traje-corte" && Cir(60, 40, 6, c.g("gemaAzul"))}
      </>}
      {(tipo === "robe" || tipo === "veste-seda") && <>
        {P("M48,26 L60,58 L72,26", "none", { s: "rgba(0,0,0,0.4)", sw: 3 })}
        {Ret(38, 66, 44, 8, c.g("ouro"), { rx: 3 })}
        {Reflexo("M44,44 Q42,70 44,92")}
      </>}
      {tipo === "camisa" && Ret(40, 84, 40, 7, c.g("couro"), { rx: 3 })}
    </>
  );
}
function escudo(c: C, tipo: string): ReactNode {
  if (tipo === "madeira") {
    return (
      <>
        {Cir(60, 60, 42, c.g("madeira"))}
        {[-24, -8, 8, 24].map((d) => (
          <g key={d}>{Lin(60 + d, 22, 60 + d, 98, "#3d2410", 2.4, { o: 0.55 })}</g>
        ))}
        {Cir(60, 60, 42, "none", { s: "#7e8b98", sw: 6 })}
        {Cir(60, 60, 13, c.g("acoEscuro"))}
        {Reflexo("M38,38 A34,34 0 0 1 58,27")}
      </>
    );
  }
  const leve = tipo === "leve";
  const cor = tipo === "verde" ? "verde" : "aco";
  const d = leve
    ? "M60,22 L92,32 L92,60 Q92,86 60,100 Q28,86 28,60 L28,32 Z"
    : "M60,14 L96,26 L96,60 Q96,92 60,108 Q24,92 24,60 L24,26 Z";
  return (
    <>
      {P(d, c.g(cor))}
      {P(leve
        ? "M60,30 L84,38 L84,60 Q84,80 60,92 Q36,80 36,60 L36,38 Z"
        : "M60,23 L87,33 L87,60 Q87,86 60,99 Q33,86 33,60 L33,33 Z",
        tipo === "verde" ? c.g("verdeEscuro") : c.g("acoEscuro"), { sw: 2.6 })}
      {Cir(60, 58, leve ? 10 : 12, c.g("ouro"))}
      {tipo === "verde"
        ? P("M60,40 Q74,52 60,76 Q46,52 60,40 Z", "#a8d08a", { sw: 2.4 })
        : Fagulha(60, 58, leve ? 7 : 8)}
      {Reflexo("M40,34 Q36,54 42,74")}
    </>
  );
}

// ---------- Cabeça, mãos, pés e joias ----------
function elmo(c: C): ReactNode {
  return (
    <>
      {P("M60,16 Q88,16 90,52 L90,76 Q90,86 80,86 L40,86 Q30,86 30,76 L30,52 Q32,16 60,16 Z", c.g("aco"))}
      {P("M60,16 Q74,16 82,30 L38,30 Q46,16 60,16 Z", c.g("acoEscuro"), { sw: 2.4 })}
      {Ret(40, 52, 40, 8, "#170d04", { rx: 4 })}
      {[48, 60, 72].map((x) => (
        <g key={x}>{Lin(x, 66, x, 82, "#5d6a76", 3.4)}</g>
      ))}
      {P("M60,16 Q52,4 38,6 Q50,12 52,20 Z", c.g("vermelho"))}
      {Ret(28, 84, 64, 8, c.g("ouro"), { rx: 4 })}
      {Reflexo("M40,30 Q36,48 38,66")}
    </>
  );
}
function chapeu(c: C, tipo: string): ReactNode {
  if (tipo === "bandana") {
    return (
      <>
        {P("M26,66 Q28,34 60,32 Q92,34 94,66 Q60,54 26,66 Z", c.g("vermelho"))}
        {Ret(24, 62, 72, 13, c.g("vermelho"), { rx: 6 })}
        {P("M88,68 Q102,80 96,98 Q86,88 84,74 Z", c.g("vermelho"))}
        {Cir(60, 68, 6, c.g("ouro"))}
        {[42, 60, 78].map((x) => (
          <g key={x}>{Cir(x, 48, 3.4, "#ffe9a8", { s: "none", sw: 0, o: 0.9 })}</g>
        ))}
      </>
    );
  }
  if (tipo === "gorro") {
    return (
      <>
        {P("M30,78 Q28,40 62,34 Q92,38 90,78 Z", c.g("verde"))}
        {Ret(26, 74, 68, 14, c.g("verdeEscuro"), { rx: 7 })}
        {P("M78,40 Q92,26 102,32 Q94,46 82,48 Z", "#a8d08a")}
        {Lin(80, 44, 98, 34, "#33502e", 2.2)}
        {Reflexo("M42,52 Q44,40 54,38")}
      </>
    );
  }
  // Chapéu arcano de ponta alta.
  return (
    <>
      {P("M60,8 Q74,34 78,66 L42,66 Q48,38 60,8 Z", c.g("roxo"))}
      {P("M60,8 Q70,28 74,48 Q62,40 54,44 Q56,24 60,8 Z", "rgba(255,255,255,0.16)", { s: "none", sw: 0 })}
      {Eli(60, 74, 44, 12, c.g("roxo"))}
      {Ret(40, 60, 40, 9, c.g("ouro"), { rx: 4 })}
      {Fagulha(58, 40, 7)}
      {Cir(70, 54, 3, "#ffe9a8", { s: "none", sw: 0 })}
    </>
  );
}
function botas(c: C, sapatos = false): ReactNode {
  const bota = (x: number, cor: string) => (
    <>
      {P(sapatos
        ? `M${x},58 L${x + 20},58 L${x + 20},78 Q${x + 34},84 ${x + 34},94 L${x},94 Z`
        : `M${x},26 L${x + 22},26 L${x + 22},72 Q${x + 36},80 ${x + 36},94 L${x},94 Z`,
        c.g(cor))}
      {Ret(x - 2, 92, 40, 8, c.g("madeira"), { rx: 3 })}
      {!sapatos && Ret(x - 2, 22, 26, 10, c.g("couroEscuro"), { rx: 4 })}
      {Lin(x + 6, 40, x + 6, 84, "rgba(0,0,0,0.35)", 2.6)}
    </>
  );
  return <>{bota(22, sapatos ? "couro" : "couroEscuro")}{bota(62, sapatos ? "couro" : "couroEscuro")}</>;
}
function luvas(c: C, ferro = false, uma = false): ReactNode {
  const luva = (x: number, y: number, espelho = false) => (
    <g transform={espelho ? `translate(${2 * x + 34} 0) scale(-1 1)` : undefined}>
      {P(`M${x + 6},${y + 66} L${x + 6},${y + 26} Q${x + 6},${y + 14} ${x + 12},${y + 16} ` +
          `L${x + 12},${y + 10} Q${x + 18},${y + 8} ${x + 18},${y + 16} L${x + 18},${y + 8} ` +
          `Q${x + 24},${y + 6} ${x + 24},${y + 16} L${x + 24},${y + 12} Q${x + 30},${y + 12} ${x + 30},${y + 24} ` +
          `Q${x + 40},${y + 30} ${x + 34},${y + 44} L${x + 30},${y + 66} Z`,
        c.g(ferro ? "aco" : "couro"))}
      {Ret(x + 3, y + 62, 30, 12, c.g(ferro ? "acoEscuro" : "couroEscuro"), { rx: 4 })}
      {ferro && <>
        {Lin(x + 8, y + 34, x + 28, y + 34, "#5d6a76", 2.6)}
        {Lin(x + 8, y + 46, x + 28, y + 46, "#5d6a76", 2.6)}
        {Cir(x + 18, y + 54, 4, c.g("ouro"), { sw: 2 })}
      </>}
    </g>
  );
  return uma
    ? <g transform="translate(14 6) scale(1.18)">{luva(30, 16)}</g>
    : <>{luva(16, 22)}{luva(62, 22, true)}</>;
}
function anel(c: C, prata = false): ReactNode {
  return (
    <>
      {Cir(60, 70, 30, "none", { s: prata ? "#c9d4de" : "#e3b34c", sw: 11 })}
      {Cir(60, 70, 30, "none", { s: O, sw: 13, o: 0.18 })}
      {P("M44,44 L60,26 L76,44 L60,56 Z", c.g(prata ? "gemaAzul" : "gemaVermelha"))}
      {P("M44,44 L76,44 M60,26 L60,56", "none", { s: "rgba(255,255,255,0.55)", sw: 2 })}
      {Fagulha(84, 30, 8)}
    </>
  );
}
function colar(c: C, medalhao = false): ReactNode {
  return (
    <>
      {P("M34,18 Q60,66 86,18", "none", { s: "#e3b34c", sw: 4, dash: "0.1 8" })}
      {medalhao ? (
        <>
          {Cir(60, 72, 24, c.g("ouro"))}
          {Cir(60, 72, 17, c.g("bronze"), { sw: 2.4 })}
          {Fagulha(60, 72, 11)}
        </>
      ) : (
        <>
          {P("M60,52 Q76,72 60,94 Q44,72 60,52 Z", c.g("gemaAzul"))}
          {Reflexo("M54,64 Q52,76 56,84")}
          {Cir(60, 50, 6, c.g("ouro"), { sw: 2.4 })}
        </>
      )}
    </>
  );
}
function bracelete(c: C): ReactNode {
  return (
    <>
      {Eli(60, 62, 36, 30, "none", { s: "#e3b34c", sw: 13 })}
      {Eli(60, 62, 36, 30, "none", { s: "#fff3cf", sw: 3, o: 0.5 })}
      {Cir(60, 32, 10, c.g("gemaVerde"))}
      {Cir(30, 76, 6, c.g("ouro"), { sw: 2.2 })}
      {Cir(90, 76, 6, c.g("ouro"), { sw: 2.2 })}
      {Fagulha(88, 34, 7)}
    </>
  );
}
function simboloSagrado(c: C): ReactNode {
  const raios = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <>
      {raios.map((a) => {
        const rad = (a * Math.PI) / 180;
        const x1 = 60 + 26 * Math.cos(rad);
        const y1 = 60 + 26 * Math.sin(rad);
        const x2 = 60 + 42 * Math.cos(rad);
        const y2 = 60 + 42 * Math.sin(rad);
        return <g key={a}>{Lin(x1, y1, x2, y2, "#e3b34c", 6)}</g>;
      })}
      {Cir(60, 60, 27, c.g("ouro"))}
      {Cir(60, 60, 18, c.g("bronze"), { sw: 2.4 })}
      {Fagulha(60, 60, 12, "#fff3cf")}
    </>
  );
}
function leque(c: C): ReactNode {
  const varetas = [-50, -32, -16, 0, 16, 32, 50];
  return (
    <>
      {P("M60,96 L18,44 Q60,16 102,44 Z", c.g("vermelho"))}
      {varetas.map((a) => {
        const rad = ((a - 90) * Math.PI) / 180;
        return (
          <g key={a}>
            {Lin(60, 96, 60 + 56 * Math.cos(rad), 96 + 56 * Math.sin(rad), "#9a6b1c", 3)}
          </g>
        );
      })}
      {Cir(60, 96, 7, c.g("ouro"), { sw: 2.4 })}
      {Fagulha(60, 52, 9, "#ffe9a8")}
    </>
  );
}

// ---------- Frascos e consumíveis ----------
const CORES_FRASCO: Record<string, [string, string]> = {
  vermelho: ["#ff9a8a", "#b3231b"], azul: ["#9fd0ff", "#2456a8"],
  verde: ["#b5e39a", "#3d7a2e"], ambar: ["#ffd98a", "#b96a14"],
  laranja: ["#ffc08a", "#c24e12"], escuro: ["#9a7fd4", "#2c1a4d"],
  claro: ["#eef6ff", "#9fc4e0"], cristal: ["#ffffff", "#b9d9ea"],
};
function frasco(c: C, cor: string): ReactNode {
  const [claro, escuro] = CORES_FRASCO[cor] ?? CORES_FRASCO.ambar ?? ["#ffd98a", "#b96a14"];
  const id = `${c.uid}-liq-${cor}`;
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor={claro} />
          <stop offset="100%" stopColor={escuro} />
        </linearGradient>
      </defs>
      {P("M50,34 L70,34 L70,48 Q88,58 88,80 Q88,104 60,104 Q32,104 32,80 Q32,58 50,48 Z",
        `url(#${id})`)}
      {P("M38,74 Q60,64 82,74 Q84,96 60,98 Q36,96 38,74 Z", "rgba(255,255,255,0.22)", { s: "none", sw: 0 })}
      {Ret(48, 22, 24, 14, c.g("madeira"), { rx: 4 })}
      {Ret(46, 34, 28, 7, c.g("ouro"), { rx: 3 })}
      {Cir(50, 84, 4, "rgba(255,255,255,0.65)", { s: "none", sw: 0 })}
      {Cir(66, 92, 3, "rgba(255,255,255,0.65)", { s: "none", sw: 0 })}
      {Cir(70, 76, 2.6, "rgba(255,255,255,0.65)", { s: "none", sw: 0 })}
      {Reflexo("M42,62 Q38,78 44,92")}
    </>
  );
}
function aguaBenta(c: C): ReactNode {
  return (
    <>
      {P("M50,36 L70,36 L70,50 Q84,60 84,80 Q84,102 60,102 Q36,102 36,80 Q36,60 50,50 Z",
        c.g("azul"))}
      {Ret(48, 24, 24, 14, c.g("madeira"), { rx: 4 })}
      {Cir(60, 78, 15, c.g("pano"), { sw: 2.4 })}
      {Lin(60, 68, 60, 88, "#e3b34c", 5)}
      {Lin(51, 75, 69, 75, "#e3b34c", 5)}
      {Reflexo("M44,62 Q41,78 46,90")}
    </>
  );
}
function oleo(c: C): ReactNode {
  return (
    <>
      {P("M52,30 L68,30 L74,52 Q88,64 86,84 Q84,104 60,104 Q36,104 34,84 Q32,64 46,52 Z",
        c.g("couro"))}
      {Ret(50, 18, 20, 14, c.g("madeira"), { rx: 4 })}
      {P("M60,58 Q72,74 60,88 Q48,74 60,58 Z", "#ffd98a", { sw: 2.4 })}
      {Reflexo("M44,62 Q41,80 46,92")}
    </>
  );
}
function garrafa(c: C): ReactNode {
  return (
    <>
      {P("M54,16 L66,16 L66,44 Q84,56 84,80 L84,98 Q84,104 76,104 L44,104 Q36,104 36,98 L36,80 Q36,56 54,44 Z",
        c.g("verdeEscuro"))}
      {Ret(52, 8, 16, 12, c.g("madeira"), { rx: 3 })}
      {Ret(44, 68, 32, 24, c.g("pano"), { rx: 3 })}
      {Fagulha(60, 80, 8, "#b3231b")}
      {Reflexo("M44,58 Q42,78 44,96")}
    </>
  );
}
function cantil(c: C): ReactNode {
  return (
    <>
      {P("M60,34 Q88,44 88,76 Q88,104 60,104 Q32,104 32,76 Q32,44 60,34 Z", c.g("couro"))}
      {Ret(50, 20, 20, 16, c.g("madeira"), { rx: 4 })}
      {P("M38,58 Q60,70 82,58", "none", { s: "#3d2410", sw: 3, o: 0.6 })}
      {P("M40,86 Q60,96 80,86", "none", { s: "#3d2410", sw: 3, o: 0.6 })}
      {Cir(60, 76, 7, c.g("ouro"), { sw: 2.4 })}
      {Reflexo("M44,54 Q40,74 46,90")}
    </>
  );
}
function bomba(c: C, santa = false): ReactNode {
  return (
    <>
      {Cir(60, 72, 34, santa ? c.g("ouro") : c.g("preto"))}
      {Ret(48, 30, 24, 14, c.g("madeira"), { rx: 4 })}
      {P("M60,30 Q66,16 80,14", "none", { s: "#8a6b42", sw: 4.5 })}
      {Fagulha(86, 14, 10, "#ffb347")}
      {santa && <>
        {Lin(60, 54, 60, 90, "#fff3cf", 7)}
        {Lin(46, 66, 74, 66, "#fff3cf", 7)}
      </>}
      {Reflexo("M40,56 A34,34 0 0 1 56,40")}
    </>
  );
}
function comida(c: C, tipo: string): ReactNode {
  if (tipo === "queijo") {
    return (
      <>
        {P("M18,82 L102,82 L102,58 Q60,30 18,58 Z", "#f2c94c", {})}
        {P("M18,82 L102,82 L96,96 L24,96 Z", "#d9a62e")}
        {Cir(44, 66, 7, "#d9a62e", { sw: 2.2 })}
        {Cir(72, 58, 5.5, "#d9a62e", { sw: 2.2 })}
        {Cir(84, 72, 4.5, "#d9a62e", { sw: 2.2 })}
      </>
    );
  }
  if (tipo === "caneca") {
    return (
      <>
        {P("M34,38 L82,38 L78,100 Q58,106 38,100 Z", c.g("madeira"))}
        {P("M82,52 Q102,56 98,74 Q94,90 79,88", "none", { s: "#7c4f27", sw: 7 })}
        {Eli(58, 38, 25, 9, "#fff6e0")}
        {Cir(44, 32, 8, "#fff6e0", { sw: 2.4 })}
        {Cir(62, 28, 9, "#fff6e0", { sw: 2.4 })}
        {Cir(76, 34, 7, "#fff6e0", { sw: 2.4 })}
        {Lin(40, 58, 76, 58, "#3d2410", 2.6, { o: 0.55 })}
        {Lin(41, 84, 75, 84, "#3d2410", 2.6, { o: 0.55 })}
      </>
    );
  }
  if (tipo === "pote") {
    return (
      <>
        {P("M36,44 L84,44 Q92,70 84,92 Q60,104 36,92 Q28,70 36,44 Z", c.g("couro"))}
        {Eli(60, 44, 26, 8, "#5b3a1e")}
        {Eli(60, 42, 20, 5.5, "#a8d08a", { sw: 2.2 })}
        {P("M84,40 L102,20", "none", { s: "#b07a45", sw: 6 })}
        {Eli(104, 18, 7, 5, c.g("madeira"), { rot: -40 })}
        {Reflexo("M42,58 Q40,76 46,88")}
      </>
    );
  }
  // Ração de viagem: pão, queijo e carne seca no pano.
  return (
    <>
      {P("M24,88 Q60,74 96,88 L92,102 Q60,110 28,102 Z", c.g("pano"))}
      {Eli(46, 72, 24, 15, "#d9a05a")}
      {P("M34,64 Q46,58 58,64", "none", { s: "#a86f2e", sw: 3 })}
      {P("M66,86 L96,62 L100,78 L76,94 Z", "#f2c94c")}
      {Cir(84, 76, 4.5, "#d9a62e", { sw: 2 })}
      {P("M70,52 Q86,44 92,56 Q84,66 72,62 Z", "#a84a3a")}
      {Cir(94, 50, 6, "#e8dcc0", { sw: 2.4 })}
    </>
  );
}

// ---------- Recipientes e equipamento ----------
function mochila(c: C, aventureiro = false): ReactNode {
  return (
    <>
      {P("M36,40 Q36,24 60,24 Q84,24 84,40 L86,96 Q60,104 34,96 Z", c.g("couro"))}
      {P("M36,44 Q60,58 84,44 L84,62 Q60,74 36,62 Z", c.g("couroEscuro"))}
      {Ret(46, 72, 28, 22, c.g("couroEscuro"), { rx: 4 })}
      {Cir(60, 58, 6, c.g("ouro"), { sw: 2.4 })}
      {Lin(42, 34, 42, 92, "#3d2410", 2.6, { o: 0.55 })}
      {Lin(78, 34, 78, 92, "#3d2410", 2.6, { o: 0.55 })}
      {aventureiro && <>
        {Ret(34, 10, 52, 17, c.g("verde"), { rx: 8 })}
        {Lin(48, 10, 48, 27, "#3d2410", 3, { o: 0.6 })}
        {Lin(72, 10, 72, 27, "#3d2410", 3, { o: 0.6 })}
        {Cir(28, 76, 11, c.g("azul"))}
        {Ret(24, 60, 9, 8, c.g("madeira"), { rx: 2 })}
      </>}
    </>
  );
}
function saco(c: C, dormir = false): ReactNode {
  if (dormir) {
    return (
      <>
        {Ret(22, 44, 76, 40, c.g("verde"), { rx: 18 })}
        {Eli(24, 64, 10, 20, c.g("verdeEscuro"))}
        {Eli(24, 64, 5, 11, "#33502e", { sw: 2.2 })}
        {[48, 72].map((x) => (
          <g key={x}>{Ret(x, 42, 8, 44, c.g("couro"), { rx: 3 })}</g>
        ))}
        {Reflexo("M36,54 L88,54")}
      </>
    );
  }
  return (
    <>
      {P("M48,34 Q60,26 72,34 Q90,52 88,80 Q86,104 60,104 Q34,104 32,80 Q30,52 48,34 Z", c.g("pano"))}
      {P("M48,34 Q44,18 54,12 Q60,22 60,30 Q62,18 72,14 Q76,26 72,34 Q60,28 48,34 Z", c.g("pano"))}
      {Ret(44, 32, 32, 9, c.g("couro"), { rx: 4 })}
      {P("M44,66 Q60,74 76,66", "none", { s: "#a8895a", sw: 2.6, o: 0.8 })}
      {Reflexo("M44,56 Q40,78 46,92")}
    </>
  );
}
function barraca(c: C): ReactNode {
  return (
    <>
      {P("M60,18 L106,100 L14,100 Z", c.g("verde"))}
      {P("M60,18 L106,100 L60,100 Z", "rgba(0,0,0,0.18)", { s: "none", sw: 0 })}
      {P("M60,52 L82,100 L38,100 Z", "#241407")}
      {P("M60,52 L82,100 L60,100 Z", c.g("verdeEscuro"))}
      {Lin(60, 18, 60, 8, "#7c4f27", 4)}
      {P("M60,8 L78,13 L60,19 Z", c.g("vermelho"))}
      {Lin(14, 100, 106, 100, "#3d2410", 4)}
    </>
  );
}
function bau(c: C): ReactNode {
  return (
    <>
      {P("M22,52 Q22,28 60,28 Q98,28 98,52 L98,58 L22,58 Z", c.g("madeira"))}
      {Ret(22, 58, 76, 42, c.g("madeira"), { rx: 4 })}
      {[34, 60, 86].map((x) => (
        <g key={x}>{Ret(x - 5, 30, 10, 70, c.g("acoEscuro"), { rx: 3 })}</g>
      ))}
      {Ret(50, 52, 20, 24, c.g("ouro"), { rx: 4 })}
      {Cir(60, 62, 5, "#241407", { s: "none", sw: 0 })}
      {Lin(60, 62, 60, 70, "#241407", 4)}
      {Reflexo("M32,40 Q44,32 58,32")}
    </>
  );
}
function maleta(c: C, estojo = false): ReactNode {
  return (
    <>
      {P("M44,36 Q44,20 60,20 Q76,20 76,36", "none", { s: "#6f4525", sw: 6 })}
      {Ret(24, 36, 72, 60, c.g(estojo ? "roxo" : "couro"), { rx: 8 })}
      {Ret(24, 58, 72, 8, c.g("couroEscuro"), { rx: 3 })}
      {estojo ? (
        <>
          {Eli(60, 78, 15, 12, c.g("pano"), { sw: 2.4 })}
          {Cir(53, 76, 3.4, "#241407", { s: "none", sw: 0 })}
          {Cir(67, 76, 3.4, "#241407", { s: "none", sw: 0 })}
          {P("M52,86 Q60,90 68,86", "none", { s: "#241407", sw: 2.6 })}
        </>
      ) : (
        <>
          {Lin(60, 70, 60, 90, "#e8e0cc", 8)}
          {Lin(50, 80, 70, 80, "#e8e0cc", 8)}
        </>
      )}
      {Cir(36, 62, 4, c.g("ouro"), { sw: 2 })}
      {Cir(84, 62, 4, c.g("ouro"), { sw: 2 })}
    </>
  );
}
function equipamentoViagem(c: C): ReactNode {
  return (
    <>
      {mochila(c)}
      {P("M84,30 Q98,44 92,64", "none", { s: "#c9a45c", sw: 5 })}
      {Cir(90, 72, 12, "none", { s: "#c9a45c", sw: 5 })}
      {Cir(90, 72, 6, "none", { s: "#a8895a", sw: 4 })}
    </>
  );
}
function bandoleira(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(32 60 60)">
        {Ret(44, 12, 32, 96, c.g("couro"), { rx: 8 })}
        {Ret(44, 12, 32, 96, "none", { s: "#3d2410", sw: 2.4, o: 0.6 })}
      </g>
      {[[42, 34, "vermelho"], [60, 58, "azul"], [78, 82, "verde"]].map(([x, y, cor]) => (
        <g key={String(x)}>
          {Cir(Number(x), Number(y), 13, c.g(String(cor)))}
          {Ret(Number(x) - 6, Number(y) - 20, 12, 9, c.g("madeira"), { rx: 3 })}
          {Reflexo(`M${Number(x) - 6},${Number(y) - 4} A13,13 0 0 1 ${Number(x)},${Number(y) - 12}`)}
        </g>
      ))}
    </>
  );
}
function bolsaPo(c: C, sombrio = false): ReactNode {
  return (
    <>
      {P("M48,40 Q60,32 72,40 Q88,56 86,82 Q84,104 60,104 Q36,104 34,82 Q32,56 48,40 Z",
        c.g(sombrio ? "roxo" : "azul"))}
      {Ret(44, 36, 32, 10, c.g("ouro"), { rx: 5 })}
      {P("M48,36 Q46,22 56,18 Q60,28 60,34 Q64,22 72,20 Q74,30 72,36 Q60,30 48,36 Z",
        c.g(sombrio ? "roxo" : "azul"))}
      {Fagulha(60, 72, 12, sombrio ? "#c9a8ff" : "#ffe9a8")}
      {Cir(44, 88, 3, "#fff3cf", { s: "none", sw: 0, o: 0.9 })}
      {Cir(78, 60, 2.6, "#fff3cf", { s: "none", sw: 0, o: 0.9 })}
    </>
  );
}
function corda(_c: C): ReactNode {
  return (
    <>
      {Cir(58, 62, 36, "none", { s: "#a8895a", sw: 9 })}
      {Cir(58, 62, 24, "none", { s: "#c9a45c", sw: 8 })}
      {Cir(58, 62, 13, "none", { s: "#a8895a", sw: 7 })}
      {P("M86,84 Q102,92 98,106", "none", { s: "#a8895a", sw: 7 })}
      {Cir(98, 108, 5, "#c9a45c", { sw: 2.2 })}
    </>
  );
}
function arpeu(_c: C): ReactNode {
  return (
    <>
      {P("M60,14 Q44,44 30,58 Q16,50 20,34 M60,14 Q60,48 60,62 M60,14 Q76,44 90,58 Q104,50 100,34",
        "none", { s: "#7e8b98", sw: 7 })}
      {Cir(60, 14, 7, "none", { s: "#7e8b98", sw: 5 })}
      {Cir(58, 88, 20, "none", { s: "#a8895a", sw: 8 })}
      {Cir(58, 88, 10, "none", { s: "#c9a45c", sw: 6 })}
      {Lin(60, 62, 58, 70, "#a8895a", 6)}
    </>
  );
}
function algemas(c: C): ReactNode {
  return (
    <>
      {Cir(38, 66, 24, "none", { s: "#aeb9c4", sw: 10 })}
      {Cir(84, 66, 24, "none", { s: "#aeb9c4", sw: 10 })}
      {P("M56,50 Q61,40 66,50", "none", { s: "#7e8b98", sw: 5, dash: "0.1 7" })}
      {Ret(28, 38, 20, 12, c.g("acoEscuro"), { rx: 4 })}
      {Ret(74, 38, 20, 12, c.g("acoEscuro"), { rx: 4 })}
      {Cir(38, 44, 3.4, "#241407", { s: "none", sw: 0 })}
      {Cir(84, 44, 3.4, "#241407", { s: "none", sw: 0 })}
    </>
  );
}
function cadeado(c: C): ReactNode {
  return (
    <>
      {P("M40,52 L40,38 Q40,16 60,16 Q80,16 80,38 L80,52", "none", { s: "#aeb9c4", sw: 10 })}
      {Ret(30, 50, 60, 52, c.g("ouro"), { rx: 9 })}
      {Cir(60, 72, 9, "#241407", { s: "none", sw: 0 })}
      {P("M55,76 L65,76 L63,92 L57,92 Z", "#241407", { s: "none", sw: 0 })}
      {Reflexo("M40,60 L40,90")}
    </>
  );
}
function chave(c: C): ReactNode {
  return (
    <g transform="rotate(38 60 60)">
      {Cir(60, 26, 16, "none", { s: "#e3b34c", sw: 9 })}
      {Ret(55, 40, 10, 58, c.g("ouro"), { rx: 4 })}
      {Ret(63, 78, 16, 9, c.g("ouro"), { rx: 3 })}
      {Ret(63, 92, 12, 9, c.g("ouro"), { rx: 3 })}
      {Fagulha(84, 22, 7)}
    </g>
  );
}
function gazua(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(30 60 60)">
        {Ret(50, 62, 9, 42, c.g("madeira"), { rx: 4 })}
        {P("M54,62 L54,24 Q54,12 66,12", "none", { s: "#aeb9c4", sw: 5 })}
      </g>
      <g transform="rotate(-26 60 60)">
        {Ret(62, 62, 9, 42, c.g("couroEscuro"), { rx: 4 })}
        {P("M66,62 L66,20 L78,28", "none", { s: "#aeb9c4", sw: 5 })}
      </g>
      {Cir(60, 104, 6, "none", { s: "#e3b34c", sw: 4 })}
    </>
  );
}
function peDeCabra(c: C): ReactNode {
  return (
    <g transform="rotate(34 60 60)">
      {P("M54,108 L54,34 Q54,14 74,12 L78,24 Q64,26 64,38 L64,108 Z", c.g("acoEscuro"))}
      {P("M54,108 L64,108 L64,94 L54,100 Z", c.g("aco"))}
      {Reflexo("M58,40 L58,92")}
    </g>
  );
}
function ferramentas(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(32 60 60)">
        {Ret(55, 44, 10, 62, c.g("madeira"), { rx: 4 })}
        {P("M34,22 L86,22 L86,42 L64,42 L64,34 L44,34 Q34,34 34,22 Z", c.g("acoEscuro"))}
      </g>
      <g transform="rotate(-34 60 60)">
        {Ret(55, 40, 10, 66, c.g("aco"), { rx: 4 })}
        {P("M44,14 A17,17 0 1 0 76,14 L66,26 L54,26 Z", c.g("aco"))}
      </g>
    </>
  );
}
function espelho(c: C): ReactNode {
  return (
    <>
      {Eli(60, 48, 30, 36, c.g("vidro"))}
      {Eli(60, 48, 30, 36, "none", { s: "#e3b34c", sw: 7 })}
      {P("M44,70 Q52,40 74,26", "none", { s: "#ffffff", sw: 6, o: 0.65 })}
      {P("M52,84 L68,84 L64,106 Q60,110 56,106 Z", c.g("ouro"))}
      {Cir(60, 92, 4.5, c.g("gemaVermelha"), { sw: 2 })}
    </>
  );
}
function lupa(c: C): ReactNode {
  return (
    <>
      {Cir(50, 50, 34, c.g("vidro"))}
      {Cir(50, 50, 34, "none", { s: "#e3b34c", sw: 7 })}
      {P("M32,66 Q40,40 64,28", "none", { s: "#ffffff", sw: 6, o: 0.65 })}
      <g transform="rotate(45 84 84)">
        {Ret(78, 76, 12, 34, c.g("madeira"), { rx: 5 })}
      </g>
    </>
  );
}
function luneta(c: C): ReactNode {
  return (
    <g transform="rotate(-24 60 60)">
      {Ret(14, 50, 34, 20, c.g("bronze"), { rx: 5 })}
      {Ret(46, 53, 30, 14, c.g("couro"), { rx: 4 })}
      {Ret(74, 55, 26, 10, c.g("bronze"), { rx: 4 })}
      {Eli(16, 60, 6, 11, c.g("vidro"))}
      {Eli(100, 60, 4, 6, "#241407")}
      {Reflexo("M22,55 L42,55")}
    </g>
  );
}
function lampiao(c: C): ReactNode {
  return (
    <>
      {P("M44,26 Q60,8 76,26", "none", { s: "#7e8b98", sw: 5 })}
      {Ret(42, 26, 36, 10, c.g("acoEscuro"), { rx: 4 })}
      {P("M40,36 L80,36 L86,92 L34,92 Z", "#ffe9a8", { o: 0.92 })}
      {P("M60,52 Q72,68 60,84 Q48,68 60,52 Z", c.g("chama"), { sw: 2.4 })}
      {Lin(40, 36, 34, 92, "#3d454f", 5)}
      {Lin(80, 36, 86, 92, "#3d454f", 5)}
      {Lin(60, 36, 60, 92, "#3d454f", 3, { o: 0.6 })}
      {Ret(32, 92, 56, 10, c.g("acoEscuro"), { rx: 4 })}
    </>
  );
}
function tocha(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(14 60 70)">
        {Ret(53, 52, 14, 56, c.g("madeira"), { rx: 5 })}
        {Ret(50, 44, 20, 16, c.g("couroEscuro"), { rx: 5 })}
      </g>
      {P("M60,6 Q82,28 74,48 Q68,62 56,58 Q40,52 44,32 Q48,16 60,6 Z", c.g("chama"))}
      {P("M60,24 Q70,36 64,48 Q56,54 52,44 Q52,32 60,24 Z", "#ffe9a8", { sw: 2 })}
    </>
  );
}

// ---------- Livros, pergaminhos e escrita ----------
function tomo(c: C, pilha = false): ReactNode {
  if (pilha) {
    return (
      <>
        {Ret(28, 78, 64, 20, c.g("azul"), { rx: 4 })}
        {Ret(34, 58, 58, 20, c.g("vermelho"), { rx: 4 })}
        {Ret(40, 38, 50, 20, c.g("verde"), { rx: 4 })}
        {[88, 68, 48].map((y) => (
          <g key={y}>{Lin(34, y, 86, y, "#e8dcc0", 3, { o: 0.8 })}</g>
        ))}
        {Fagulha(88, 30, 8)}
      </>
    );
  }
  return (
    <>
      {P("M34,22 Q60,14 86,22 L86,98 Q60,90 34,98 Z", c.g("roxo"))}
      {P("M42,28 Q60,22 78,28 L78,90 Q60,84 42,90 Z", "none", { s: "#e3b34c", sw: 3 })}
      {Cir(60, 56, 13, c.g("gemaAzul"))}
      {Fagulha(60, 56, 8, "#fff3cf")}
      {Ret(80, 48, 12, 10, c.g("ouro"), { rx: 3 })}
      {P("M60,90 L60,104 L52,98 L52,88 Z", c.g("vermelho"))}
    </>
  );
}
function pergaminho(c: C, mapa = false): ReactNode {
  return (
    <>
      {P("M30,30 Q60,22 90,30 L90,88 Q60,96 30,88 Z", c.g("pano"))}
      {Eli(30, 59, 8, 30, "#d9c08a")}
      {Eli(90, 59, 8, 30, "#d9c08a")}
      {mapa ? (
        <>
          {P("M40,76 Q54,58 48,46 Q66,52 78,40", "none",
            { s: "#8c2f2f", sw: 3.4, dash: "1 7" })}
          {Lin(72, 70, 84, 82, "#8c2f2f", 4.5)}
          {Lin(84, 70, 72, 82, "#8c2f2f", 4.5)}
          {P("M38,40 Q46,32 54,40 Q46,46 38,40 Z", "#a8d08a", { sw: 2.2 })}
        </>
      ) : (
        <>
          {[44, 56, 68].map((y) => (
            <g key={y}>{Lin(44, y, 76, y - 3, "#8a6b42", 3, { o: 0.75 })}</g>
          ))}
          {Cir(72, 80, 8, c.g("vermelho"), { sw: 2.4 })}
          {Fagulha(72, 80, 4.5, "#ffe9a8")}
        </>
      )}
    </>
  );
}
function organizador(c: C): ReactNode {
  return (
    <>
      {P("M44,44 L76,44 L72,104 Q60,108 48,104 Z", c.g("couro"))}
      {Ret(42, 40, 36, 10, c.g("couroEscuro"), { rx: 4 })}
      <g transform="rotate(-12 48 40)">
        {Ret(40, 12, 15, 34, c.g("pano"), { rx: 6 })}
        {Eli(47, 13, 7.5, 4, "#d9c08a", { sw: 2.2 })}
      </g>
      <g transform="rotate(10 72 40)">
        {Ret(64, 8, 15, 38, c.g("pano"), { rx: 6 })}
        {Eli(71, 9, 7.5, 4, "#d9c08a", { sw: 2.2 })}
      </g>
      {Cir(60, 76, 8, c.g("ouro"), { sw: 2.4 })}
      {Fagulha(60, 76, 5)}
    </>
  );
}
function pena(c: C): ReactNode {
  return (
    <>
      {P("M84,12 Q52,22 38,62 Q34,76 30,92 Q48,84 64,66 Q88,40 84,12 Z", c.g("pano"))}
      {P("M80,18 Q56,44 34,88", "none", { s: "#a8895a", sw: 3 })}
      {[0.25, 0.45, 0.65].map((f) => (
        <g key={f}>
          {Lin(80 - 46 * f, 18 + 70 * f, 80 - 46 * f + 14, 18 + 70 * f - 8, "#c9b083", 2.2, { o: 0.8 })}
        </g>
      ))}
      {P("M66,84 L94,84 L90,104 Q78,108 70,104 Z", c.g("preto"))}
      {Eli(80, 84, 14, 5, "#2c1a4d", { sw: 2.4 })}
    </>
  );
}
function bloco(c: C): ReactNode {
  // Pó de giz: bastões de giz e montinho de pó.
  return (
    <>
      <g transform="rotate(-18 48 66)">
        {Ret(40, 34, 15, 62, c.g("pano"), { rx: 5 })}
      </g>
      <g transform="rotate(14 74 66)">
        {Ret(66, 40, 15, 56, c.g("pano"), { rx: 5 })}
      </g>
      {P("M28,100 Q60,82 92,100 Q60,108 28,100 Z", "#ffffff", { sw: 2.4 })}
      {Cir(44, 92, 3, "#ffffff", { s: "none", sw: 0 })}
      {Cir(78, 90, 2.6, "#ffffff", { s: "none", sw: 0 })}
    </>
  );
}

// ---------- Instrumentos e itens esotéricos ----------
function alaude(c: C): ReactNode {
  return (
    <g transform="rotate(28 60 60)">
      {P("M60,44 Q88,58 84,84 Q80,108 60,108 Q40,108 36,84 Q32,58 60,44 Z", c.g("madeira"))}
      {Cir(60, 76, 11, "#241407")}
      {Cir(60, 76, 11, "none", { s: "#e3b34c", sw: 3 })}
      {Ret(55, 14, 10, 36, c.g("couroEscuro"), { rx: 3 })}
      {P("M52,16 Q60,4 68,16 L66,24 L54,24 Z", c.g("madeira"))}
      {Lin(57, 20, 57, 96, "#e8dcc0", 1.8, { o: 0.8 })}
      {Lin(63, 20, 63, 96, "#e8dcc0", 1.8, { o: 0.8 })}
      {Ret(48, 94, 24, 6, c.g("couroEscuro"), { rx: 3 })}
    </g>
  );
}
function flauta(c: C): ReactNode {
  return (
    <g transform="rotate(-32 60 60)">
      {Ret(14, 52, 92, 15, c.g("madeira"), { rx: 7 })}
      {Ret(14, 52, 16, 15, c.g("ouro"), { rx: 6 })}
      {[44, 58, 72, 86].map((x) => (
        <g key={x}>{Cir(x, 59.5, 3.6, "#241407", { s: "none", sw: 0 })}</g>
      ))}
      {Reflexo("M36,56 L98,56")}
    </g>
  );
}
function tambor(c: C): ReactNode {
  return (
    <>
      {P("M30,44 L90,44 L86,96 Q60,104 34,96 Z", c.g("vermelho"))}
      {Eli(60, 44, 30, 10, c.g("pano"))}
      {P("M34,58 L56,82 L78,58 L86,72 M34,72 L46,58", "none", { s: "#e8dcc0", sw: 3 })}
      {Lin(36, 36, 14, 12, "#b07a45", 5)}
      {Cir(13, 11, 6, c.g("madeira"), { sw: 2.4 })}
      {Lin(84, 36, 106, 12, "#b07a45", 5)}
      {Cir(107, 11, 6, c.g("madeira"), { sw: 2.4 })}
    </>
  );
}
function cajado(c: C, arcano = true): ReactNode {
  return (
    <g transform="rotate(16 60 60)">
      {Ret(55, 34, 10, 78, c.g("madeira"), { rx: 5 })}
      {arcano ? (
        <>
          {P("M60,4 L74,24 L60,44 L46,24 Z", c.g("gemaAzul"))}
          {P("M46,24 L74,24 M60,4 L60,44", "none", { s: "rgba(255,255,255,0.55)", sw: 2 })}
          {P("M48,40 Q60,50 72,40 L70,52 Q60,58 50,52 Z", c.g("ouro"))}
          {Fagulha(86, 16, 7)}
          {Fagulha(34, 30, 5.5)}
        </>
      ) : (
        <>
          {Cir(60, 24, 13, c.g("madeira"))}
          {P("M50,16 Q60,8 70,16", "none", { s: "#3d2410", sw: 2.6, o: 0.6 })}
          {P("M70,30 Q84,24 88,34 Q78,40 70,36 Z", "#a8d08a")}
        </>
      )}
      {Lin(58, 56, 58, 104, "#3d2410", 2, { o: 0.45 })}
    </g>
  );
}
function cetro(c: C): ReactNode {
  return (
    <g transform="rotate(18 60 60)">
      {Ret(55, 44, 10, 62, c.g("ouro"), { rx: 5 })}
      {Cir(60, 30, 17, c.g("gemaVermelha"))}
      {P("M46,22 A17,17 0 0 1 60,13", "none", { s: "#ffffff", sw: 4, o: 0.6 })}
      {P("M44,44 Q60,54 76,44 L72,56 Q60,62 48,56 Z", c.g("ouro"))}
      {Cir(60, 108, 7, c.g("ouro"))}
      {Fagulha(86, 20, 7)}
    </g>
  );
}
function orbe(c: C): ReactNode {
  return (
    <>
      {Cir(60, 52, 34, c.g("vidro"))}
      {P("M38,66 Q52,44 70,58 Q84,68 78,82 Q58,92 44,80 Q34,74 38,66 Z",
        "#9a7fd4", { s: "none", sw: 0, o: 0.55 })}
      {Fagulha(52, 44, 8, "#ffffff")}
      {Fagulha(74, 64, 5.5, "#ffe9a8")}
      {P("M42,86 Q60,96 78,86 L84,100 L36,100 Z", c.g("ouro"))}
      {Ret(30, 100, 60, 8, c.g("bronze"), { rx: 4 })}
    </>
  );
}
function varinha(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(38 60 60)">
        {P("M56,108 L58,30 Q60,22 62,30 L64,108 Q60,112 56,108 Z", c.g("madeira"))}
        {Ret(54, 84, 12, 8, c.g("ouro"), { rx: 3 })}
      </g>
      {Fagulha(88, 22, 13)}
      {Fagulha(66, 40, 7)}
      {Fagulha(100, 48, 6)}
      {Cir(78, 14, 3, "#ffe9a8", { s: "none", sw: 0 })}
    </>
  );
}
function dedoEnte(c: C): ReactNode {
  return (
    <>
      {P("M52,104 L54,52 Q54,38 62,36 Q70,38 69,52 L70,70 Q82,60 88,68 Q92,78 80,88 L74,104 Z",
        c.g("madeira"))}
      {P("M62,36 Q58,18 44,14 Q46,30 56,38 Z", "#a8d08a")}
      {P("M66,34 Q72,16 86,14 Q84,30 72,38 Z", "#6d8a4a")}
      {Lin(56, 62, 68, 62, "#3d2410", 2.6, { o: 0.6 })}
      {Lin(56, 80, 70, 80, "#3d2410", 2.6, { o: 0.6 })}
      {Cir(62, 92, 6, "none", { s: "#e3b34c", sw: 4 })}
    </>
  );
}
function costelaLich(c: C): ReactNode {
  return (
    <>
      {P("M34,96 Q26,48 62,22 Q92,4 104,18 Q88,20 70,38 Q44,64 48,100 Z", c.g("pano"))}
      {P("M48,84 Q46,52 72,32", "none", { s: "#a8895a", sw: 3, o: 0.7 })}
      {Fagulha(88, 52, 8, "#b5e39a")}
      {Cir(38, 102, 6, c.g("pano"), { sw: 2.4 })}
    </>
  );
}
function estatua(c: C): ReactNode {
  return (
    <>
      {Cir(60, 30, 13, c.g("acoEscuro"))}
      {P("M44,44 Q60,38 76,44 L82,84 L38,84 Z", c.g("acoEscuro"))}
      {P("M44,52 Q28,62 32,78 M76,52 Q92,62 88,78", "none", { s: "#7e8b98", sw: 9 })}
      {Cir(54, 29, 2.6, "#ffd98a", { s: "none", sw: 0 })}
      {Cir(66, 29, 2.6, "#ffd98a", { s: "none", sw: 0 })}
      {Ret(32, 84, 56, 10, c.g("bronze"), { rx: 3 })}
      {Ret(26, 94, 68, 10, c.g("acoEscuro"), { rx: 3 })}
      {Fagulha(60, 62, 8, "#ffd98a")}
    </>
  );
}
function gema(c: C, cor = "gemaAzul"): ReactNode {
  return (
    <>
      {P("M38,34 L82,34 L98,56 L60,102 L22,56 Z", c.g(cor))}
      {P("M22,56 L98,56 M38,34 L48,56 L60,102 M82,34 L72,56 L60,102 M48,56 L72,56",
        "none", { s: "rgba(255,255,255,0.55)", sw: 2.2 })}
      {P("M38,34 L82,34 L72,56 L48,56 Z", "rgba(255,255,255,0.28)", { s: "none", sw: 0 })}
      {Fagulha(88, 28, 9)}
      {Fagulha(28, 44, 6)}
    </>
  );
}
function moedas(c: C): ReactNode {
  const moeda = (x: number, y: number, r: number) => (
    <>
      {Cir(x, y, r, c.g("ouro"))}
      {Cir(x, y, r - 5, "none", { s: "#9a6b1c", sw: 2.4 })}
      {Fagulha(x, y, r * 0.42, "#fff3cf")}
    </>
  );
  return (
    <>
      {moeda(42, 80, 24)}
      {moeda(80, 84, 20)}
      {moeda(60, 52, 26)}
      {Fagulha(94, 34, 8)}
    </>
  );
}
function sela(c: C): ReactNode {
  return (
    <>
      {P("M28,74 Q34,44 58,42 L62,30 Q70,24 76,32 L78,44 Q96,50 94,74 Q78,64 60,66 Q42,64 28,74 Z",
        c.g("couro"))}
      {P("M28,74 Q42,64 60,66 Q78,64 94,74 L92,88 Q60,78 30,88 Z", c.g("vermelho"))}
      {Lin(44, 70, 42, 94, "#6f4525", 5)}
      {P("M34,94 L52,94 L48,104 L38,104 Z", "none", { s: "#aeb9c4", sw: 4.5 })}
      {Cir(60, 52, 6, c.g("ouro"), { sw: 2.4 })}
    </>
  );
}

// ---------- Animais, veículos e serviços ----------
function cao(c: C): ReactNode {
  return (
    <>
      {P("M84,52 Q102,40 100,22 Q92,34 80,42 Z", c.g("couro"))}
      {Eli(58, 62, 34, 22, c.g("couro"))}
      {Cir(30, 44, 17, c.g("couro"))}
      {P("M16,50 Q8,58 16,64 L30,62 Q34,52 28,46 Z", c.g("couroEscuro"))}
      {P("M34,30 Q48,32 44,52 Q34,54 30,42 Z", c.g("couroEscuro"))}
      {Cir(28, 42, 3.4, "#241407", { s: "none", sw: 0 })}
      {Cir(14, 56, 4, "#241407", { s: "none", sw: 0 })}
      {[36, 52, 72, 84].map((x) => (
        <g key={x}>{Ret(x, 76, 9, 24, c.g("couro"), { rx: 4 })}</g>
      ))}
      {P("M40,52 Q48,62 44,74 L34,68 Q34,58 40,52 Z", c.g("vermelho"))}
      {Cir(42, 72, 4.5, c.g("ouro"), { sw: 2 })}
    </>
  );
}
function cavalo(c: C, ponei = false): ReactNode {
  const cabeca = ponei ? 1.25 : 1;
  return (
    <>
      {P("M88,48 Q104,58 100,88 Q92,72 84,64 Z", c.g("couroEscuro"))}
      {Eli(60, 60, 34, 21, c.g("couro"))}
      {P("M36,52 L22,26 Q20,18 30,16 L44,22 L48,48 Z", c.g("couro"))}
      <g transform={`translate(26 24) scale(${cabeca}) translate(-26 -24)`}>
        {P("M14,30 Q10,18 24,14 L40,20 Q44,30 34,36 L20,38 Q14,36 14,30 Z", c.g("couro"))}
        {P("M30,14 L34,4 L40,14 Z", c.g("couro"))}
        {Cir(28, 24, 3.2, "#241407", { s: "none", sw: 0 })}
        {Cir(16, 32, 2.8, "#241407", { s: "none", sw: 0 })}
      </g>
      {P("M44,20 Q54,34 50,54 Q42,40 40,26 Z", c.g("couroEscuro"))}
      {[36, 50, 74, 86].map((x) => (
        <g key={x}>{Ret(x, 74, 9, 28, c.g("couro"), { rx: 4 })}</g>
      ))}
      {[36, 50, 74, 86].map((x) => (
        <g key={`c${x}`}>{Ret(x - 1, 98, 11, 7, c.g("preto"), { rx: 3 })}</g>
      ))}
      {P("M48,44 L76,44 L72,62 L52,62 Z", c.g(ponei ? "azul" : "vermelho"))}
      {P("M54,44 Q62,36 70,44 L68,52 L56,52 Z", c.g("couroEscuro"))}
    </>
  );
}
function trobo(c: C): ReactNode {
  // Ave enorme parecida com avestruz, com chifres e cascos, sem asas.
  return (
    <>
      {Eli(58, 62, 36, 26, c.g("couro"))}
      {P("M34,54 Q26,30 40,18 L52,24 Q44,40 46,56 Z", c.g("couro"))}
      {Cir(48, 20, 12, c.g("couro"))}
      {P("M38,24 L22,30 L38,34 Z", c.g("ouro"))}
      {P("M44,10 Q36,0 26,2 Q34,12 42,16 Z", c.g("pano"))}
      {P("M54,9 Q56,-2 66,0 Q62,12 56,16 Z", c.g("pano"))}
      {Cir(46, 19, 3.2, "#241407", { s: "none", sw: 0 })}
      {P("M52,48 Q76,40 88,58 Q74,76 54,70 Q44,58 52,48 Z", c.g("couroEscuro"))}
      {P("M90,52 Q106,46 108,60 Q98,66 90,62 Z", c.g("couroEscuro"))}
      {[46, 70].map((x) => (
        <g key={x}>
          {Ret(x, 82, 9, 20, c.g("ouro"), { rx: 4 })}
          {P(`M${x - 2},102 L${x + 13},102 L${x + 11},108 L${x},108 Z`, c.g("preto"))}
        </g>
      ))}
      {P("M44,44 L74,40 L72,54 L46,56 Z", c.g("vermelho"))}
    </>
  );
}
function balao(c: C, nuvens = false): ReactNode {
  return (
    <>
      {P("M60,8 Q92,8 94,40 Q95,66 72,78 L48,78 Q25,66 26,40 Q28,8 60,8 Z", c.g("vermelho"))}
      {P("M48,10 Q38,40 48,78 L60,78 Q52,42 58,8 Z", c.g("ouro"), { sw: 2.4 })}
      {P("M72,10 Q82,40 72,78 L60,78 Q68,42 62,8 Z", c.g("ouro"), { sw: 2.4 })}
      {Lin(50, 78, 48, 92, "#6f4525", 3.4)}
      {Lin(70, 78, 72, 92, "#6f4525", 3.4)}
      {P("M44,92 L76,92 L72,108 L48,108 Z", c.g("madeira"))}
      {Lin(46, 100, 74, 100, "#3d2410", 2.6, { o: 0.6 })}
      {nuvens && <>
        {Eli(26, 96, 16, 8, "#eef6ff", { sw: 2.4 })}
        {Eli(96, 88, 15, 8, "#eef6ff", { sw: 2.4 })}
      </>}
      {Reflexo("M40,24 Q34,42 40,60")}
    </>
  );
}
function roda(c: C, x: number, y: number, r: number): ReactNode {
  return (
    <>
      {Cir(x, y, r, "none", { s: "#7c4f27", sw: 6 })}
      {[0, 60, 120].map((a) => {
        const rad = (a * Math.PI) / 180;
        return (
          <g key={a}>
            {Lin(x - r * Math.cos(rad), y - r * Math.sin(rad),
              x + r * Math.cos(rad), y + r * Math.sin(rad), "#96683a", 3.4)}
          </g>
        );
      })}
      {Cir(x, y, 5, c.g("bronze"), { sw: 2.4 })}
    </>
  );
}
function carroca(c: C): ReactNode {
  return (
    <>
      {Ret(24, 52, 68, 26, c.g("madeira"), { rx: 4 })}
      {[36, 52, 68, 84].map((x) => (
        <g key={x}>{Lin(x, 52, x, 78, "#3d2410", 2.6, { o: 0.55 })}</g>
      ))}
      {Ret(34, 32, 26, 22, c.g("couro"), { rx: 3 })}
      {Ret(62, 38, 24, 16, c.g("pano"), { rx: 3 })}
      {Lin(92, 66, 110, 58, "#7c4f27", 5)}
      {roda(c, 40, 90, 17)}
      {roda(c, 80, 90, 17)}
    </>
  );
}
function carruagem(c: C): ReactNode {
  return (
    <>
      {P("M28,78 L28,40 Q28,26 46,24 L78,24 Q94,26 94,42 L94,78 Z", c.g("vermelho"))}
      {Ret(40, 34, 20, 24, c.g("vidro"), { rx: 4 })}
      {Ret(66, 34, 18, 24, c.g("vidro"), { rx: 4 })}
      {P("M24,78 L98,78 L92,88 L30,88 Z", c.g("ouro"))}
      {Cir(60, 68, 5, c.g("ouro"), { sw: 2.2 })}
      {roda(c, 38, 96, 13)}
      {roda(c, 84, 94, 16)}
      {Ret(98, 44, 10, 16, c.g("ouro"), { rx: 3 })}
      {Cir(103, 52, 3.6, "#ffe9a8", { s: "none", sw: 0 })}
    </>
  );
}
function canoa(c: C): ReactNode {
  return (
    <>
      {P("M12,62 Q60,84 108,62 L96,84 Q60,98 24,84 Z", c.g("madeira"))}
      {P("M12,62 Q60,84 108,62 L102,72 Q60,90 18,72 Z", c.g("couroEscuro"))}
      {Lin(72, 30, 88, 66, "#96683a", 5)}
      {Eli(70, 26, 8, 14, c.g("madeira"), { rot: -24 })}
      {P("M18,102 Q34,94 50,102 Q66,110 82,102 Q94,96 104,102", "none",
        { s: "#7fa8d9", sw: 4.5 })}
    </>
  );
}
function veleiro(c: C): ReactNode {
  return (
    <>
      {Lin(48, 14, 48, 78, "#7c4f27", 5)}
      {Lin(78, 26, 78, 78, "#7c4f27", 5)}
      {P("M48,16 L48,58 L22,58 Z", c.g("pano"))}
      {P("M52,20 L52,62 L76,62 Z", c.g("pano"))}
      {P("M82,30 L82,64 L100,64 Z", c.g("pano"))}
      {P("M48,14 L66,19 L48,25 Z", c.g("vermelho"))}
      {P("M16,78 L104,78 L92,98 Q60,106 28,98 Z", c.g("madeira"))}
      {Lin(22, 86, 98, 86, "#3d2410", 2.6, { o: 0.55 })}
      {P("M14,108 Q30,100 46,108 Q62,116 78,108 Q92,102 104,108", "none",
        { s: "#7fa8d9", sw: 4.5 })}
    </>
  );
}
function estabulo(c: C): ReactNode {
  return (
    <>
      {P("M20,44 L60,16 L100,44 L92,44 L92,102 L28,102 L28,44 Z", c.g("madeira"))}
      {P("M14,46 L60,12 L106,46 L96,52 L60,26 L24,52 Z", c.g("vermelho"))}
      {Ret(44, 62, 32, 40, c.g("couroEscuro"), { rx: 3 })}
      {Lin(44, 62, 76, 102, "#e8dcc0", 4)}
      {Lin(76, 62, 44, 102, "#e8dcc0", 4)}
      {P("M48,44 A12,12 0 1 1 72,44 L66,44 A6,6 0 1 0 54,44 Z", c.g("aco"))}
      {P("M84,92 Q96,84 100,96 Q92,104 84,100 Z", "#e3b34c")}
    </>
  );
}
function estadia(c: C): ReactNode {
  return (
    <>
      {Ret(16, 34, 12, 66, c.g("madeira"), { rx: 4 })}
      {Ret(92, 52, 12, 48, c.g("madeira"), { rx: 4 })}
      {Ret(16, 76, 88, 14, c.g("madeira"), { rx: 4 })}
      {Ret(28, 62, 26, 16, c.g("pano"), { rx: 7 })}
      {P("M50,64 L104,64 L104,78 L50,78 Z", c.g("azul"))}
      {P("M50,64 Q76,56 104,64 L104,70 Q76,63 50,70 Z", c.g("vermelho"))}
      {P("M88,14 A14,14 0 1 0 88,42 A11,11 0 1 1 88,14 Z", "#ffe9a8")}
      {Fagulha(58, 26, 7)}
    </>
  );
}
function mensageiro(c: C): ReactNode {
  return (
    <>
      {Ret(20, 36, 80, 54, c.g("pano"), { rx: 6 })}
      {P("M20,40 L60,72 L100,40", "none", { s: "#a8895a", sw: 4 })}
      {Cir(60, 72, 11, c.g("vermelho"))}
      {Fagulha(60, 72, 6, "#ffe9a8")}
      {P("M28,30 Q16,16 28,10 Q36,20 36,30 Z", "#eef6ff", { sw: 2.4 })}
      {P("M92,30 Q104,16 92,10 Q84,20 84,30 Z", "#eef6ff", { sw: 2.4 })}
    </>
  );
}
function musgo(c: C): ReactNode {
  return (
    <>
      {P("M20,96 Q18,66 44,58 Q52,40 74,46 Q100,50 100,78 Q100,98 78,100 L36,100 Q22,100 20,96 Z",
        c.g("verde"))}
      {Cir(44, 66, 12, "#6d8a4a", { s: "none", sw: 0, o: 0.85 })}
      {Cir(74, 60, 14, "#9a7fd4", { s: "none", sw: 0, o: 0.75 })}
      {Cir(62, 84, 11, "#33502e", { s: "none", sw: 0, o: 0.8 })}
      {P("M34,58 Q34,44 44,44 Q52,44 52,58 Z", "#c9a8ff")}
      {Ret(40, 58, 7, 12, c.g("pano"), { rx: 3 })}
      {Cir(40, 52, 2.6, "#ffffff", { s: "none", sw: 0 })}
      {Fagulha(88, 38, 7, "#c9a8ff")}
    </>
  );
}
function ramo(c: C): ReactNode {
  return (
    <>
      {P("M28,102 Q52,64 92,24", "none", { s: "#7c4f27", sw: 7 })}
      {P("M52,66 Q34,66 26,48 Q46,46 54,58 Z", "#6d8a4a")}
      {P("M64,50 Q48,38 50,20 Q66,30 68,44 Z", "#8fbc7f")}
      {P("M76,38 Q76,20 92,14 Q92,32 82,42 Z", "#6d8a4a")}
      {P("M58,58 Q74,58 82,70 Q66,74 58,66 Z", "#8fbc7f")}
      {Cir(44, 84, 6, c.g("gemaVermelha"), { sw: 2.2 })}
      {Cir(58, 90, 5, c.g("gemaVermelha"), { sw: 2.2 })}
      {Fagulha(96, 52, 7, "#b5e39a")}
    </>
  );
}


function trombeta(c: C): ReactNode {
  return (
    <g transform="rotate(-18 60 60)">
      {P("M20,52 L78,52 L104,34 L104,78 L78,62 L20,62 Z", c.g("ouro"))}
      {Eli(104, 56, 7, 22, c.g("bronze"))}
      {Ret(12, 50, 12, 14, c.g("bronze"), { rx: 4 })}
      {[44, 58, 72].map((x) => (
        <g key={x}>
          {Ret(x, 40, 7, 14, c.g("bronze"), { rx: 3 })}
          {Cir(x + 3.5, 38, 5, c.g("ouro"), { sw: 2.2 })}
        </g>
      ))}
      {Reflexo("M28,56 L72,56")}
    </g>
  );
}
function shuriken(c: C): ReactNode {
  const pontas = [0, 90, 180, 270].map((a) => {
    const rad = (a * Math.PI) / 180;
    const x = 60 + 42 * Math.cos(rad);
    const y = 60 + 42 * Math.sin(rad);
    const rad2 = ((a + 38) * Math.PI) / 180;
    const x2 = 60 + 16 * Math.cos(rad2);
    const y2 = 60 + 16 * Math.sin(rad2);
    return `L${x.toFixed(1)},${y.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)}`;
  }).join(" ");
  return (
    <>
      {P(`M${60 + 16},${60} ${pontas} Z`, c.g("aco"))}
      {Cir(60, 60, 10, c.g("acoEscuro"))}
      {Cir(60, 60, 4.5, "#241407", { s: "none", sw: 0 })}
      {Fagulha(92, 28, 7)}
    </>
  );
}
function zarabatana(c: C): ReactNode {
  return (
    <>
      <g transform="rotate(-24 60 60)">
        {Ret(16, 52, 88, 13, c.g("madeira"), { rx: 6 })}
        {Ret(16, 50, 14, 17, c.g("couroEscuro"), { rx: 5 })}
        {Eli(104, 58.5, 5, 7, "#241407")}
        {Reflexo("M36,56 L92,56")}
      </g>
      {Lin(78, 88, 102, 76, "#b07a45", 3.6)}
      {P("M102,76 L92,74 L96,82 Z", c.g("aco"))}
      {P("M78,88 L68,82 L72,92 Z", c.g("vermelho"))}
    </>
  );
}

// ---------- Registro: um desenho por tipo de item ----------
const DESENHOS: Record<string, Desenho> = {
  "adaga": (c) => espada(c, { comp: 56, larg: 14, guarda: 28, cabo: 16 }),
  "agua-benta": aguaBenta,
  "alabarda": alabarda,
  "alaude": alaude,
  "alfange": (c) => espada(c, { comp: 72, larg: 19, curva: 10, guarda: 26, cabo: 18 }),
  "algemas": algemas,
  "andrajos": (c) => roupa(c, "andrajos"),
  "anel": (c) => anel(c),
  "anel-prata": (c) => anel(c, true),
  "arco-curto": (c) => arco(c),
  "arco-longo": (c) => arco(c, true),
  "armadura-acolchoada": (c) => armadura(c, "acolchoada"),
  "armadura-completa": (c) => armadura(c, "completa"),
  "armadura-couro": (c) => armadura(c, "couro"),
  "armadura-dourada": (c) => armadura(c, "dourada"),
  "armadura-negra": (c) => armadura(c, "negra"),
  "arpeu": arpeu,
  "azagaia": (c) => lanca(c, { comp: 88, ponta: 22 }),
  "balas": balas,
  "bandana": (c) => chapeu(c, "bandana"),
  "bandoleira": bandoleira,
  "barraca": barraca,
  "bau": bau,
  "besta-leve": (c) => besta(c),
  "besta-pesada": (c) => besta(c, true),
  "bloco": bloco,
  "bolsa-po": (c) => bolsaPo(c),
  "bomba": (c) => bomba(c),
  "bordao": (c) => bordao(c),
  "botas": (c) => botas(c),
  "bracelete": bracelete,
  "brunea": (c) => armadura(c, "brunea"),
  "cadeado": cadeado,
  "cajado-arcano": (c) => cajado(c, true),
  "camisa": (c) => roupa(c, "camisa"),
  "caneca": (c) => comida(c, "caneca"),
  "cantil": cantil,
  "capa": (c) => roupa(c, "capa"),
  "capa-azul": (c) => roupa(c, "capa-azul"),
  "casaco": (c) => roupa(c, "casaco"),
  "cetro": cetro,
  "chapeu": (c) => chapeu(c, "arcano"),
  "chave": chave,
  "chicote": chicote,
  "cimitarra": (c) => espada(c, { comp: 76, larg: 16, curva: 12, guarda: 26, cabo: 18 }),
  "clava": (c) => clava(c),
  "colar": (c) => colar(c),
  "comida": (c) => comida(c, "racao"),
  "corda": corda,
  "corrente-espinhos": correnteEspinhos,
  "costela-lich": costelaLich,
  "cota-malha": (c) => armadura(c, "cota"),
  "couraca": (c) => armadura(c, "couraca"),
  "couro-batido": (c) => armadura(c, "couro-batido"),
  "dedo-ente": dedoEnte,
  "elmo": elmo,
  "equipamento-viagem": equipamentoViagem,
  "escudo-leve": (c) => escudo(c, "leve"),
  "escudo-madeira": (c) => escudo(c, "madeira"),
  "escudo-pesado": (c) => escudo(c, "pesado"),
  "escudo-verde": (c) => escudo(c, "verde"),
  "espada-bastarda": (c) => espada(c, { comp: 84, larg: 18, guarda: 40, cabo: 26 }),
  "espada-curta": (c) => espada(c, { comp: 62, larg: 15, guarda: 30, cabo: 17 }),
  "espada-dourada": (c) => espada(c, { comp: 78, lamina: "ouro", gema: "gemaVermelha" }),
  "espada-longa": (c) => espada(c, { comp: 78 }),
  "espelho": espelho,
  "estatua": estatua,
  "estojo": (c) => maleta(c, true),
  "farrapos": (c) => roupa(c, "farrapos"),
  "ferramentas": ferramentas,
  "flauta": flauta,
  "flechas": (c) => flechas(c),
  "florete": (c) => espada(c, { comp: 82, larg: 8, copo: true, cabo: 18 }),
  "foice": (c) => foice(c),
  "frasco-ambar": (c) => frasco(c, "ambar"),
  "frasco-azul": (c) => frasco(c, "azul"),
  "frasco-claro": (c) => frasco(c, "claro"),
  "frasco-cristal": (c) => frasco(c, "cristal"),
  "frasco-escuro": (c) => frasco(c, "escuro"),
  "frasco-laranja": (c) => frasco(c, "laranja"),
  "frasco-verde": (c) => frasco(c, "verde"),
  "frasco-vermelho": (c) => frasco(c, "vermelho"),
  "funda": funda,
  "gadanho": (c) => foice(c, true),
  "garrafa": garrafa,
  "gazua": gazua,
  "gema": (c) => gema(c),
  "gibao-peles": (c) => armadura(c, "gibao"),
  "gorro": (c) => chapeu(c, "gorro"),
  "katana": (c) => espada(c, { comp: 80, larg: 13, curva: 7, tsuba: true, cabo: 26, caboCor: "#2c2c38" }),
  "lampiao": lampiao,
  "lanca": (c) => lanca(c),
  "lanca-montada": (c) => lanca(c, { comp: 108, ponta: 28, cone: true, bandeira: true }),
  "leque": leque,
  "livros": (c) => tomo(c, true),
  "loriga": (c) => armadura(c, "loriga"),
  "luneta": luneta,
  "lupa": lupa,
  "luva": (c) => luvas(c),
  "luva-ferro": (c) => luvas(c, true),
  "maca": maca,
  "machadinha": (c) => machado(c, { escala: 0.8 }),
  "machado-anao": (c) => machado(c, { geometrico: true, runas: true, escala: 0.95 }),
  "machado-batalha": (c) => machado(c),
  "machado-duplo": (c) => machado(c, { dupla: true }),
  "machado-guerra": (c) => machado(c, { escala: 1.08, espinho: true }),
  "machado-taurico": (c) => machado(c, { escala: 1.14, lamina: "acoEscuro" }),
  "maleta": (c) => maleta(c),
  "mangual": mangual,
  "manopla": (c) => luvas(c, true, true),
  "manto": (c) => roupa(c, "manto"),
  "manto-camuflado": (c) => roupa(c, "manto-camuflado"),
  "mapa": (c) => pergaminho(c, true),
  "marreta": (c) => martelo(c, true),
  "martelo-guerra": (c) => martelo(c),
  "medalhao": (c) => colar(c, true),
  "meia-armadura": (c) => armadura(c, "meia"),
  "mochila": (c) => mochila(c),
  "mochila-aventureiro": (c) => mochila(c, true),
  "moedas": moedas,
  "montante": (c) => espada(c, { comp: 88, larg: 19, guarda: 42, cabo: 32 }),
  "oleo": oleo,
  "orbe": orbe,
  "organizador-pergaminhos": organizador,
  "pe-de-cabra": peDeCabra,
  "pedra": (c) => pedras(c, true),
  "pedras": (c) => pedras(c),
  "pena": pena,
  "pergaminho": (c) => pergaminho(c),
  "picareta": picareta,
  "pique": (c) => lanca(c, { comp: 112, ponta: 20 }),
  "pote": (c) => comida(c, "pote"),
  "queijo": (c) => comida(c, "queijo"),
  "rede": rede,
  "robe": (c) => roupa(c, "robe"),
  "saco": (c) => saco(c),
  "saco-dormir": (c) => saco(c, true),
  "sapatos": (c) => botas(c, true),
  "sela": sela,
  "simbolo-sagrado": simboloSagrado,
  "tabardo": (c) => roupa(c, "tabardo"),
  "tacape": (c) => clava(c, true),
  "tambor": tambor,
  "tocha": tocha,
  "tomo": (c) => tomo(c),
  "traje-corte": (c) => roupa(c, "traje-corte"),
  "tridente": tridente,
  "vara-madeira": (c) => bordao(c, true),
  "varinha": varinha,
  "veste-seda": (c) => roupa(c, "veste-seda"),
  "virotes": (c) => flechas(c, true),
  // Armas de fogo, animais, veículos e serviços: mesmo design dos demais.
  "pistola": pistola,
  "mosquete": (c) => armaLonga(c, "mosquete"),
  "arcabuz": (c) => armaLonga(c, "arcabuz"),
  "bacamarte": (c) => armaLonga(c, "bacamarte"),
  "traque": traque,
  "lanca-de-fogo": lancaDeFogo,
  "cao-caca": cao,
  "cavalo": (c) => cavalo(c),
  "ponei": (c) => cavalo(c, true),
  "trobo": trobo,
  "balao": (c) => balao(c),
  "carroca": carroca,
  "carruagem": carruagem,
  "canoa": canoa,
  "veleiro": veleiro,
  "estabulo": estabulo,
  "estadia": estadia,
  "mensageiro": mensageiro,
  "musgo": musgo,
  "ramo-verdejante": ramo,
  "granada-santa": (c) => bomba(c, true),
  "po-sombrio": (c) => bolsaPo(c, true),
  "cajado-pastor": (c) => cajado(c, false),
  "trombeta": trombeta,
  "shuriken": shuriken,
  "zarabatana": zarabatana,
};

export const CHAVES_ICONES = Object.keys(DESENHOS);

const MATERIAIS: Record<string, [string, string, string]> = {
  aco: ["#f2f6fa", "#b9c4cf", "#7e8b98"],
  acoEscuro: ["#aeb9c4", "#6b7683", "#3d454f"],
  ouro: ["#ffe9a8", "#e3b34c", "#9a6b1c"],
  bronze: ["#e8b07a", "#b07a45", "#7c4f27"],
  madeira: ["#c98f57", "#96683a", "#66401f"],
  couro: ["#b57e4a", "#855a30", "#5b3a1e"],
  couroEscuro: ["#8a5f36", "#5f3f20", "#3d2612"],
  pano: ["#fdf6e0", "#e8d5a8", "#c9a96b"],
  vermelho: ["#d96a5a", "#a83a2e", "#6e2018"],
  azul: ["#7fa8d9", "#44679c", "#2a4470"],
  verde: ["#8fbc7f", "#557f47", "#33502e"],
  verdeEscuro: ["#5d8a52", "#3a5f34", "#223d1f"],
  roxo: ["#a889d9", "#6d4fa3", "#412a6e"],
  preto: ["#5a5a66", "#2e2e38", "#14141c"],
  vidro: ["#eaf6ff", "#a8d0ea", "#6fa3c9"],
  chama: ["#ffd98a", "#ff8a3d", "#d94f16"],
  gemaVermelha: ["#ff9a8a", "#d93a2e", "#7a1408"],
  gemaAzul: ["#9fd0ff", "#3d7ad9", "#173a7a"],
  gemaVerde: ["#b5e39a", "#4da33d", "#1f5c14"],
};

// `sprite` é a chave do desenho; sufixo "~melhoria" ou "~material" parte
// do item base com um brilho que diferencia a variante.
export function IconeItem({ sprite, size, className }: {
  sprite: string;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [chave = "", variante] = sprite.split("~");
  const desenho = DESENHOS[chave] ?? DESENHOS["saco"];
  const c: C = { g: (nome) => `url(#${uid}-${nome})`, uid };
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={className}
      aria-hidden focusable="false">
      <defs>
        {Object.entries(MATERIAIS).map(([nome, [claro, meio, escuro]]) => (
          <linearGradient key={nome} id={`${uid}-${nome}`} x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0%" stopColor={claro} />
            <stop offset="55%" stopColor={meio} />
            <stop offset="100%" stopColor={escuro} />
          </linearGradient>
        ))}
        <radialGradient id={`${uid}-brilho`} cx="0.5" cy="0.45" r="0.55">
          <stop offset="0%" stopColor="#e3b34c" stopOpacity="0.34" />
          <stop offset="70%" stopColor="#e3b34c" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#e3b34c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="58" r="52" fill={`url(#${uid}-brilho)`} />
      <ellipse cx="60" cy="105" rx="33" ry="6" fill="#000000" opacity="0.32" />
      {desenho ? desenho(c) : null}
      {variante === "melhoria" && <>{Fagulha(97, 23, 11)}{Fagulha(82, 37, 6)}</>}
      {variante === "material" && (
        <>{Fagulha(97, 23, 11, "#bfe3ff")}{Cir(97, 23, 3.2, "#eaf6ff", { sw: 1.4 })}</>
      )}
    </svg>
  );
}
