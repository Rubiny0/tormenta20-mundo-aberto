// Sprite animado chibi do token (mesmo sprite usado no Campo de Batalha),
// no estilo Record of Lodoss War adaptado para chibi (padrão de todas as
// artes do painel): cabeçudo fofo, olhos grandes e expressivos, traço
// fino, armadura/roupa medieval detalhada em miniatura, cel-shading de
// OVA antigo com cores profundas, contorno escuro, corpo pequeno e
// arma/ferramenta da classe bem visível. O desenho montado abaixo é só o
// provisório enquanto a folha gerada não entra.
//
// Folha de sprite: grade uniforme de 4 colunas x 5 linhas com fundo
// transparente — linha 1 parado (idle), 2 andando, 3 ataque, 4 golpeado,
// 5 caído; 4 quadros por animação, pés alinhados na mesma base.
// Prioridade: folha enviada pelo mestre (definirSprite / campo sprite na
// criação) > folha gerada e salva para o personagem > sprite chibi
// montado na hora a partir de raça, classe e
// aparência, para aliado novo nunca aparecer sem sprite nem com um sprite
// genérico sem relação com a ficha. O retrato grande e a foto do jogador
// continuam intactos e com prioridade na apresentação da ficha.

import { useEffect, useRef, useState } from "react";

export type AnimacaoSprite = "parado" | "andando" | "ataque" | "golpeado" | "caido";

export const ANIMACOES_SPRITE: {
  id: AnimacaoSprite; rotulo: string; linha: number; quadros: number;
  msPorQuadro: number; repete: boolean;
}[] = [
  { id: "parado", rotulo: "Parado", linha: 0, quadros: 4, msPorQuadro: 320, repete: true },
  { id: "andando", rotulo: "Andando", linha: 1, quadros: 4, msPorQuadro: 150, repete: true },
  { id: "ataque", rotulo: "Ataque", linha: 2, quadros: 4, msPorQuadro: 140, repete: false },
  { id: "golpeado", rotulo: "Golpeado", linha: 3, quadros: 4, msPorQuadro: 160, repete: false },
  { id: "caido", rotulo: "Caído", linha: 4, quadros: 4, msPorQuadro: 260, repete: false },
];

export interface DadosSprite {
  nome: string;
  raca: string;
  classe: string;
  caminho: string;
  sexo?: string;
  aparencia: string;
  spriteUrl: string | null;
}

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

// Numa instalação nova não há folha de sprite pré-carregada de nenhum
// personagem. Sem folha enviada pelo mestre, o sprite chibi montado
// a partir da ficha é usado.
function folhaGerada(_p: DadosSprite): string | null {
  return null;
}

// Folha 4x5 no perfil: por padrão UM quadro estático e estável (o
// primeiro do idle) — nada se mexe sozinho. A animação só toca quando o
// jogador toca no botão dela (tocando=true); ataque/golpeado tocam uma
// vez e avisam ao terminar (volta ao quadro estático), caído para no
// último quadro, parado/andando repetem até tocar de novo para parar.
//
// Os quadros das folhas geradas vêm desalinhados (centro e tamanho
// variam de quadro para quadro), então ciclar o recorte cru fazia o
// personagem pular/tremmer — não era animação. Correção: a folha é
// analisada uma vez (cache por URL), cada quadro é medido (centro de
// massa do desenho e base/pés) e desenhado num palco de tamanho fixo
// ancorado pelo centro e pela base, com UMA escala para todos os
// quadros (correção de tamanho por quadro limitada a ±4% quando a
// altura é mensurável) e destino em pixels inteiros — sem deslocamento
// lateral, sem mudança de escala e sem amostragem fracionária entre
// quadros. Fundo sólido (ex.: branco) é removido por inundação a partir
// das bordas, preservando branco interno do desenho (olhos, cabelo)
// cercado pelo contorno; a folha salva não é alterada.
interface QuadroMedido {
  centroX: number; // centro de massa do desenho, em px da célula
  baseY: number; // pés/base do desenho, em px da célula
  ancoraX: number; // âncora da linha (mediana dos centros)
  ancoraBaseY: number; // âncora da linha (mediana das bases)
  deslocX: number; // correção rumo à âncora da linha (limitada)
  deslocY: number;
  escala: number; // correção suave de tamanho (0,96–1,04)
}

interface FolhaProcessada {
  canvas: HTMLCanvasElement;
  celulaLarg: number;
  celulaAlt: number;
  quadros: QuadroMedido[][]; // [linha][coluna]
  // Tamanho mediano do desenho no idle: manda no enquadramento para o
  // personagem ocupar bem o palco mesmo quando a célula da folha tem
  // muita margem vazia (uma escala só para todos os quadros).
  referencia: { altura: number; largura: number };
}

const PALCO = 720; // palco interno fixo do canvas (px)
const cacheFolhas = new Map<string, Promise<FolhaProcessada | null>>();

function mediana(valores: number[]): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2
    ? (ordenados[meio] ?? 0)
    : ((ordenados[meio - 1] ?? 0) + (ordenados[meio] ?? 0)) / 2;
}

function limitar(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function processarFolha(img: HTMLImageElement): FolhaProcessada | null {
  const escalaAnalise = Math.min(1, 1280 / img.naturalWidth);
  const larg = Math.max(4, Math.round(img.naturalWidth * escalaAnalise));
  const alt = Math.max(5, Math.round(img.naturalHeight * escalaAnalise));
  const canvas = document.createElement("canvas");
  canvas.width = larg;
  canvas.height = alt;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, larg, alt);
  const celulaLarg = larg / 4;
  const celulaAlt = alt / 5;
  const quadroPadrao = (): QuadroMedido => ({
    centroX: celulaLarg / 2, baseY: celulaAlt * 0.98,
    ancoraX: celulaLarg / 2, ancoraBaseY: celulaAlt * 0.98,
    deslocX: 0, deslocY: 0, escala: 1,
  });
  const padrao = (): FolhaProcessada => ({
    canvas, celulaLarg, celulaAlt,
    quadros: ANIMACOES_SPRITE.map(() => [0, 1, 2, 3].map(quadroPadrao)),
    referencia: { altura: celulaAlt, largura: celulaLarg },
  });

  let dados: ImageData;
  try {
    dados = ctx.getImageData(0, 0, larg, alt);
  } catch {
    return padrao(); // sem leitura de pixels: recorte simples, sem normalizar
  }
  const px = dados.data;
  const total = larg * alt;

  // Fundo: média dos cantos. Transparente usa só o alfa; sólido é
  // removido por inundação; cena opaca não é mexida.
  const cantos: [number, number][] = [[0, 0], [larg - 8, 0], [0, alt - 8], [larg - 8, alt - 8]];
  const medias = cantos.map(([cx, cy]) => {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let y = Math.max(0, cy); y < Math.min(alt, cy + 8); y++) {
      for (let x = Math.max(0, cx); x < Math.min(larg, cx + 8); x++) {
        const i = (y * larg + x) * 4;
        r += px[i] ?? 0; g += px[i + 1] ?? 0; b += px[i + 2] ?? 0; a += px[i + 3] ?? 0; n++;
      }
    }
    return { r: r / n, g: g / n, b: b / n, a: a / n };
  });
  const alfaMedio = medias.reduce((s, m) => s + m.a, 0) / medias.length;
  const fundoTransparente = alfaMedio < 128;
  const fundo = {
    r: medias.reduce((s, m) => s + m.r, 0) / medias.length,
    g: medias.reduce((s, m) => s + m.g, 0) / medias.length,
    b: medias.reduce((s, m) => s + m.b, 0) / medias.length,
  };
  const distanciaFundo = (i: number) =>
    Math.abs((px[i] ?? 0) - fundo.r) + Math.abs((px[i + 1] ?? 0) - fundo.g)
    + Math.abs((px[i + 2] ?? 0) - fundo.b);
  const fundoSolido = !fundoTransparente && medias.every((m) =>
    Math.abs(m.r - fundo.r) + Math.abs(m.g - fundo.g) + Math.abs(m.b - fundo.b) <= 60);

  if (fundoSolido) {
    // Inundação a partir das bordas pelos pixels próximos do fundo:
    // apaga o fundo e a franja anti-alias sem comer branco interno.
    const visitado = new Uint8Array(total);
    const pilha: number[] = [];
    const empurrar = (p: number) => {
      if (!visitado[p] && distanciaFundo(p * 4) <= 84) {
        visitado[p] = 1;
        pilha.push(p);
      }
    };
    for (let x = 0; x < larg; x++) { empurrar(x); empurrar((alt - 1) * larg + x); }
    for (let y = 0; y < alt; y++) { empurrar(y * larg); empurrar(y * larg + larg - 1); }
    while (pilha.length) {
      const p = pilha.pop()!;
      const i = p * 4;
      const d = distanciaFundo(i);
      px[i + 3] = d <= 36 ? 0 : Math.round((px[i + 3] ?? 255) * limitar((d - 36) / 48, 0, 1));
      const x = p % larg;
      if (x > 0) empurrar(p - 1);
      if (x < larg - 1) empurrar(p + 1);
      if (p >= larg) empurrar(p - larg);
      if (p < total - larg) empurrar(p + larg);
    }
    ctx.putImageData(dados, 0, 0);
  }

  // Medição de cada quadro (ignora 2px de borda: vazamento do vizinho).
  // Depois da remoção do fundo sólido, desenho é o que tem alfa;
  // folha transparente já vem assim e cena opaca mede a célula inteira
  // (centro/base padrão, sem deslocamento).
  const ehDesenho = (i: number) => (px[i + 3] ?? 0) > 40;
  const brutos = ANIMACOES_SPRITE.map((def) => [0, 1, 2, 3].map((coluna) => {
    const x0 = Math.round(coluna * celulaLarg) + 2;
    const x1 = Math.round((coluna + 1) * celulaLarg) - 2;
    const y0 = Math.round(def.linha * celulaAlt) + 2;
    const y1 = Math.round((def.linha + 1) * celulaAlt) - 2;
    let somaX = 0, conta = 0, topo = Infinity, base = -Infinity;
    let esquerda = Infinity, direita = -Infinity;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (ehDesenho((y * larg + x) * 4)) {
          somaX += x - coluna * celulaLarg;
          conta++;
          if (y < topo) topo = y;
          if (y > base) base = y;
          if (x < esquerda) esquerda = x;
          if (x > direita) direita = x;
        }
      }
    }
    if (!conta) return null;
    const baseCelula = base - def.linha * celulaAlt;
    // Altura só é confiável se o desenho não encosta no topo da célula
    // (arma/pés da linha de cima vazando invalidam a medida).
    const altura = topo - def.linha * celulaAlt > 3
      ? baseCelula - (topo - def.linha * celulaAlt) + 1
      : null;
    return {
      centroX: somaX / conta, baseY: baseCelula, altura,
      largura: direita - esquerda + 1,
    };
  }));

  const quadros = brutos.map((linha) => {
    const validos = linha.filter((q) => q !== null);
    if (!validos.length) return linha.map(quadroPadrao);
    const ancoraX = mediana(validos.map((q) => q.centroX));
    const ancoraBase = mediana(validos.map((q) => q.baseY));
    const alturas = validos.map((q) => q.altura).filter((a) => a !== null);
    const alturaMediana = alturas.length ? mediana(alturas) : null;
    return linha.map((q) => {
      if (!q) return quadroPadrao();
      return {
        centroX: q.centroX,
        baseY: q.baseY,
        ancoraX,
        ancoraBaseY: ancoraBase,
        deslocX: limitar(ancoraX - q.centroX, -celulaLarg * 0.08, celulaLarg * 0.08),
        deslocY: limitar(ancoraBase - q.baseY, -celulaAlt * 0.08, celulaAlt * 0.08),
        escala: q.altura && alturaMediana
          ? limitar(alturaMediana / q.altura, 0.96, 1.04)
          : 1,
      };
    });
  });

  const idle = (brutos[0] ?? []).filter((q) => q !== null);
  const alturasIdle = idle.map((q) => q.altura).filter((a) => a !== null);
  const referencia = {
    altura: alturasIdle.length ? mediana(alturasIdle) : celulaAlt,
    largura: idle.length ? mediana(idle.map((q) => q.largura)) : celulaLarg,
  };
  return { canvas, celulaLarg, celulaAlt, quadros, referencia };
}

function carregarFolha(src: string): Promise<FolhaProcessada | null> {
  let promessa = cacheFolhas.get(src);
  if (!promessa) {
    promessa = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try { resolve(processarFolha(img)); } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
    cacheFolhas.set(src, promessa);
  }
  return promessa;
}

function FolhaAnimada({ src, nome, animacao, tocando, reinicio, aoTerminar }: {
  src: string; nome: string; animacao: AnimacaoSprite;
  tocando: boolean; reinicio: number; aoTerminar?: () => void;
}) {
  const def = ANIMACOES_SPRITE.find((a) => a.id === animacao) ?? ANIMACOES_SPRITE[0]!;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [folha, setFolha] = useState<FolhaProcessada | null>(null);
  const [quadro, setQuadro] = useState(0);
  const aoTerminarRef = useRef(aoTerminar);
  aoTerminarRef.current = aoTerminar;

  useEffect(() => {
    let vivo = true;
    void carregarFolha(src).then((f) => { if (vivo) setFolha(f); });
    return () => { vivo = false; };
  }, [src]);

  // Quadro exibido: estático sem tocar (idle quadro 1; caído, o último);
  // animando, avança no ritmo da animação e avisa ao terminar.
  useEffect(() => {
    const ultimo = def.quadros - 1;
    if (!tocando) {
      setQuadro(animacao === "caido" ? ultimo : 0);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setQuadro(animacao === "caido" ? ultimo : 0);
      if (!def.repete) aoTerminarRef.current?.();
      return;
    }
    setQuadro(0);
    let atual = 0;
    let espera: number | undefined;
    const timer = window.setInterval(() => {
      atual += 1;
      if (atual >= def.quadros) {
        if (def.repete) {
          atual = 0;
          setQuadro(0);
        } else {
          window.clearInterval(timer);
          setQuadro(ultimo);
          espera = window.setTimeout(
            () => aoTerminarRef.current?.(),
            def.id === "caido" ? 60 : 420,
          );
        }
        return;
      }
      setQuadro(atual);
    }, def.msPorQuadro);
    return () => {
      window.clearInterval(timer);
      if (espera !== undefined) window.clearTimeout(espera);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animacao, tocando, reinicio]);

  // Desenho no palco fixo: mesma escala para todos os quadros, âncora
  // no centro de massa e na base, destino em pixels inteiros. Parado,
  // desenha uma vez e não mexe mais — zero tremida.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !folha) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const medido = folha.quadros[def.linha]?.[quadro];
    if (!medido) return;
    // Uma escala só para a folha inteira: enquadra pelo tamanho real do
    // desenho no idle (margem vazia da célula não encolhe o personagem),
    // limitada para poses largas (ataque) não estourarem o palco.
    const kCelula = Math.min(PALCO / folha.celulaLarg, PALCO / folha.celulaAlt);
    const kEnquadre = Math.min(
      (PALCO * 0.84) / folha.referencia.altura,
      (PALCO * 0.92) / folha.referencia.largura,
    );
    const k = limitar(kEnquadre, kCelula * 0.9, kCelula * 1.35) * medido.escala;
    const destLarg = Math.round(folha.celulaLarg * k);
    const destAlt = Math.round(folha.celulaAlt * k);
    // Âncora: o centro de massa medido de CADA quadro vai para o centro
    // do palco e a base medida para a linha fixa da base — é isso que
    // cancela o desalinhamento da folha. O deslocamento limitado só
    // suaviza correções extremas (pose muito fora da âncora da linha):
    // ponto ancorado = ancora - deslocamento (= centro/base medidos
    // quando a correção não bate no limite).
    const destX = Math.round(PALCO / 2 - (medido.ancoraX - medido.deslocX) * k);
    const destY = Math.round(PALCO * 0.97 - (medido.ancoraBaseY - medido.deslocY) * k);
    ctx.clearRect(0, 0, PALCO, PALCO);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      folha.canvas,
      Math.round(quadro * folha.celulaLarg), Math.round(def.linha * folha.celulaAlt),
      Math.round(folha.celulaLarg), Math.round(folha.celulaAlt),
      destX, destY, destLarg, destAlt,
    );
  }, [folha, quadro, def.linha]);

  return (
    <canvas ref={canvasRef} width={PALCO} height={PALCO} role="img"
      aria-label={`Sprite de ${nome} — ${def.rotulo.toLowerCase()}${tocando ? " (animando)" : ""}`}
      className="block aspect-square w-full"
      style={{ imageRendering: "pixelated" }} />
  );
}

const PELES = ["#f6d3ae", "#eebd94", "#dda06e", "#c07f4e", "#96603a", "#74452a"];
const CABELOS = ["#14100e", "#2a1a10", "#46281a", "#6e4423", "#a87b3c", "#23262e", "#7a3b1e"];

type GrupoClasse = "arcano" | "divino" | "marcial" | "natureza" | "furtivo" | "bardo" | "barbaro" | "monge" | "inventor";

function grupoDaClasse(classe: string, caminho: string): GrupoClasse {
  const c = norm(`${classe} ${caminho}`);
  if (/(arcanista|mago|feiticeiro|bruxo|necromante|miragem|mistico)/.test(c)) return "arcano";
  if (/(clerigo|paladino|frade)/.test(c)) return "divino";
  if (/(cacador|druida)/.test(c)) return "natureza";
  if (/(ladino|bucaneiro|assassino)/.test(c)) return "furtivo";
  if (/(bardo)/.test(c)) return "bardo";
  if (/(barbaro)/.test(c)) return "barbaro";
  if (/(monge|lutador)/.test(c)) return "monge";
  if (/(inventor|alquimista)/.test(c)) return "inventor";
  return "marcial";
}

// Roupa vibrante por grupo de classe, no espírito chibi da referência.
const ESTILO: Record<GrupoClasse, { roupa: string; detalhe: string; olho: string }> = {
  arcano: { roupa: "#6d28d9", detalhe: "#f59e0b", olho: "#9333ea" },
  divino: { roupa: "#b91c1c", detalhe: "#fbbf24", olho: "#2563eb" },
  marcial: { roupa: "#2563eb", detalhe: "#b08954", olho: "#2563eb" },
  natureza: { roupa: "#16a34a", detalhe: "#a16207", olho: "#16a34a" },
  furtivo: { roupa: "#4338ca", detalhe: "#94a3b8", olho: "#6366f1" },
  bardo: { roupa: "#db2777", detalhe: "#fbbf24", olho: "#db2777" },
  barbaro: { roupa: "#c2410c", detalhe: "#78350f", olho: "#b45309" },
  monge: { roupa: "#ea580c", detalhe: "#fde68a", olho: "#92400e" },
  inventor: { roupa: "#0f766e", detalhe: "#d9a441", olho: "#0f766e" },
};

// Sprite chibi montado na hora (corpo inteiro, cabeçudo) para quem ainda
// não tem folha enviada; as animações são os movimentos do corpo inteiro
// (respirar, passos, avanço do ataque, recuo do golpe, queda), na mesma
// leitura das folhas geradas.
function SpriteMontado({ p, animacao, tocando, reinicio, aoTerminar }: {
  p: DadosSprite; animacao: AnimacaoSprite;
  tocando: boolean; reinicio: number; aoTerminar?: () => void;
}) {
  const aoTerminarRef = useRef(aoTerminar);
  aoTerminarRef.current = aoTerminar;
  useEffect(() => {
    if (!tocando) return;
    if (animacao !== "ataque" && animacao !== "golpeado" && animacao !== "caido") return;
    const t = window.setTimeout(() => aoTerminarRef.current?.(), 980);
    return () => window.clearTimeout(t);
  }, [animacao, tocando, reinicio]);

  const raca = norm(p.raca);
  const aparencia = norm(p.aparencia);
  const grupo = grupoDaClasse(p.classe, p.caminho);
  const estilo = ESTILO[grupo];
  const semente = hash(`${p.nome}|${p.raca}|${p.classe}`);

  const elfo = /(elfo|elfa|meio-elfo)/.test(raca);
  const anao = /(anao|ana )/.test(`${raca} `);
  const orc = /(orc|goblin|hobgoblin|bugbear)/.test(raca);
  const infernal = /(tiefling|lefou|infernal|demonio)/.test(raca);
  const dahllan = /dahllan/.test(raca);
  const golem = /(golem|anao de pedra|construto)/.test(raca);
  const qareen = /qareen/.test(raca);
  // O sexo escolhido na ficha manda na arte montada; sem sexo definido
  // (ficha antiga), vale a leitura antiga da aparência/nome.
  const sexo = norm(p.sexo ?? "");
  const feminino = sexo === "feminino" ? true
    : sexo === "masculino" ? false
    : /(elfa|maga|guerreira|cacadora|ladina|cleriga|druida|barda|barbara|feiticeira|bruxa|paladina|bucaneira|inventora|mulher|garota|menina)/.test(aparencia)
      || /^[a-z]+a$/i.test(norm(p.nome).split(/[\s,]/)[0] ?? "");

  let pele = PELES[semente % PELES.length] ?? PELES[0]!;
  if (orc) pele = "#7d9b5a";
  if (infernal) pele = "#b0563f";
  if (golem) pele = "#8f8a80";
  if (qareen) pele = "#c98a5a";
  if (/moreno|morena|pele escura|negro|negra/.test(aparencia)) pele = "#96603a";
  if (/palido|palida|pele clara/.test(aparencia)) pele = "#f9e2c8";

  let cabelo = CABELOS[(semente >> 3) % CABELOS.length] ?? CABELOS[0]!;
  if (/ruiv/.test(aparencia)) cabelo = "#c2410c";
  if (/loir/.test(aparencia)) cabelo = "#e3c169";
  if (/grisalh|cinza|prateado|prata/.test(aparencia)) cabelo = "#c9c4d8";
  if (/cabelo branco|branco/.test(aparencia)) cabelo = "#f0ecf8";
  if (/cabelo preto|preto/.test(aparencia)) cabelo = "#17131f";
  if (/violeta|roxo|lilas|lavanda/.test(aparencia)) cabelo = "#8b7cc8";
  if (/azul/.test(aparencia)) cabelo = "#33527a";
  if (/verde/.test(aparencia)) cabelo = "#3f6b3a";
  if (/rosa/.test(aparencia)) cabelo = "#e58bb1";

  const careca = /careca/.test(aparencia) || golem;
  const cabeloLongo = !careca && (feminino || elfo || /cabelo longo|longo|tranca|dread/.test(aparencia));
  const barba = !careca && (anao || /barba/.test(aparencia) || (grupo === "barbaro" && !feminino));
  const olho = /olho violeta|olhos violetas|olho roxo/.test(aparencia) ? "#a855f7"
    : /olho verde|olhos verdes/.test(aparencia) ? "#22c55e"
    : /olho azul|olhos azuis/.test(aparencia) ? "#38bdf8"
    : /olho vermelho|olhos vermelhos/.test(aparencia) ? "#f43f5e"
    : /olho dourado|olhos dourados|ambar/.test(aparencia) ? "#f59e0b"
    : estilo.olho;

  const golpeado = animacao === "golpeado";
  const caido = animacao === "caido";
  const olhoGrande = (cx: number) => golpeado || caido ? (
    <path d={`M${cx - 7} 62 L${cx + 7} 74 M${cx + 7} 62 L${cx - 7} 74`}
      stroke="#17131f" strokeWidth="4" strokeLinecap="round" fill="none" />
  ) : (
    <g>
      <ellipse cx={cx} cy="68" rx="8.5" ry="11" fill="#ffffff" />
      <ellipse cx={cx} cy="69" rx="6" ry="9" fill={olho} />
      <ellipse cx={cx} cy="70" rx="2.8" ry="4.6" fill="#0b0b14" />
      <circle cx={cx - 2.2} cy="64.5" r="2.2" fill="#ffffff" />
      <circle cx={cx + 2.6} cy="73" r="1.3" fill="#ffffff" opacity="0.9" />
      <path d={`M${cx - 9} 66 Q${cx} 55 ${cx + 9} 66`} fill="none"
        stroke="#17131f" strokeWidth="4" strokeLinecap="round" />
    </g>
  );

  return (
    <div key={reinicio}
      className={`sprite-montado ${tocando ? `sprite-${animacao}` : animacao === "caido" ? "sprite-caido-parado" : "sprite-estatico"}`}
      role="img"
      aria-label={`Sprite chibi de ${p.nome} — ${animacao}${tocando ? " (animando)" : ""}`}>
      <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden>
        {/* arma / ferramenta grande da classe, atrás e ao lado do corpo */}
        {grupo === "arcano" && (
          <g>
            <line x1="128" y1="146" x2="118" y2="34" stroke="#6b4423" strokeWidth="6" strokeLinecap="round" />
            <path d="M118 14 L129 32 L118 50 L107 32 Z" fill="#c4b5fd" stroke="#7c3aed" strokeWidth="2.5" />
            <path d="M118 22 L124 32 L118 42 L112 32 Z" fill="#ede9fe" />
          </g>
        )}
        {(grupo === "marcial" || grupo === "divino") && (
          <g>
            <path d="M126 146 L112 62 L120 40 L128 62 L134 146 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
            <rect x="104" y="96" width="34" height="7" rx="3" fill="#6b4423" transform="rotate(6 121 99)" />
            <circle cx="121" cy="99" r="4.5" fill={estilo.detalhe} />
          </g>
        )}
        {grupo === "natureza" && (
          <g fill="none" strokeLinecap="round">
            <path d="M128 146 Q104 84 128 26" stroke="#6b4423" strokeWidth="6" />
            <line x1="128" y1="26" x2="128" y2="146" stroke="#fef3c7" strokeWidth="2" />
          </g>
        )}
        {grupo === "furtivo" && (
          <path d="M128 146 L118 88 L126 64 L134 88 L136 146 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
        )}
        {grupo === "bardo" && (
          <g>
            <ellipse cx="124" cy="112" rx="20" ry="26" fill="#92400e" stroke="#451a03" strokeWidth="2.5" transform="rotate(-18 124 112)" />
            <circle cx="124" cy="110" r="7" fill="#290f02" />
            <line x1="134" y1="92" x2="148" y2="50" stroke="#451a03" strokeWidth="7" strokeLinecap="round" />
          </g>
        )}
        {grupo === "barbaro" && (
          <g>
            <line x1="130" y1="146" x2="122" y2="52" stroke="#6b4423" strokeWidth="7" strokeLinecap="round" />
            <path d="M122 34 Q156 44 150 78 Q132 60 120 66 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
          </g>
        )}
        {grupo === "monge" && (
          <g fill="none" stroke={estilo.detalhe} strokeWidth="3">
            <circle cx="126" cy="76" r="13" strokeDasharray="6 5" />
            <circle cx="126" cy="76" r="6" />
          </g>
        )}
        {grupo === "inventor" && (
          <g>
            <line x1="130" y1="146" x2="124" y2="66" stroke="#334155" strokeWidth="7" strokeLinecap="round" />
            <circle cx="123" cy="54" r="11" fill="none" stroke="#d9a441" strokeWidth="4" />
            <circle cx="123" cy="54" r="4" fill="#fef3c7" />
          </g>
        )}

        {/* cabelo longo atrás do corpo */}
        {cabeloLongo && (
          <path d="M34 58 Q24 108 34 140 L46 122 L54 146 L64 126 L80 150 L96 126 L106 146 L114 122 L126 140 Q136 108 126 58 Q80 26 34 58 Z"
            fill={cabelo} stroke="#17131f" strokeWidth="2.5" />
        )}

        {/* perninhas e botas */}
        <g>
          <rect x="58" y="128" width="15" height="18" rx="5" fill="#334155" />
          <rect x="87" y="128" width="15" height="18" rx="5" fill="#334155" />
          <path d="M54 146 L76 146 L76 154 L50 154 Q50 146 54 146 Z" fill="#6b4423" stroke="#17131f" strokeWidth="2" />
          <path d="M84 146 L106 146 Q110 146 110 154 L84 154 Z" fill="#6b4423" stroke="#17131f" strokeWidth="2" />
        </g>

        {/* corpinho: roupa vibrante, cinto e detalhe da classe */}
        <path d="M80 92 Q50 96 44 118 L48 134 L112 134 L116 118 Q110 96 80 92 Z"
          fill={estilo.roupa} stroke="#17131f" strokeWidth="2.5" />
        {grupo === "marcial" && (
          <g fill="none" stroke="#93c5fd" strokeWidth="2.2">
            {[106, 116].map((y) => (
              <path key={y} d={`M54 ${y} Q64 ${y + 7} 74 ${y} Q84 ${y + 7} 94 ${y} Q102 ${y + 5} 106 ${y}`} />
            ))}
          </g>
        )}
        {(grupo === "arcano" || grupo === "divino" || grupo === "monge" || grupo === "bardo") && (
          <path d="M66 94 L80 116 L94 94 L86 92 L80 104 L74 92 Z" fill="#17131f" />
        )}
        <rect x="47" y="124" width="66" height="9" rx="3" fill="#451a03" />
        <rect x="73" y="125" width="14" height="7" rx="2" fill={estilo.detalhe} />

        {/* bracinhos: um ao lado, o outro segurando a arma */}
        <path d="M52 102 Q38 112 40 126" fill="none" stroke={estilo.roupa} strokeWidth="13" strokeLinecap="round" />
        <path d="M108 102 Q120 108 122 118" fill="none" stroke={estilo.roupa} strokeWidth="13" strokeLinecap="round" />
        <circle cx="40" cy="129" r="6.5" fill={pele} stroke="#17131f" strokeWidth="2" />
        <circle cx="123" cy="120" r="7" fill={pele} stroke="#17131f" strokeWidth="2" />

        {/* orelhas / chifres / galhada */}
        {(elfo || dahllan) && (
          <g fill={pele} stroke="#17131f" strokeWidth="2">
            <path d="M42 62 L8 40 L34 82 Z" />
            <path d="M118 62 L152 40 L126 82 Z" />
          </g>
        )}
        {orc && (
          <g fill={pele} stroke="#17131f" strokeWidth="2">
            <path d="M42 66 L16 54 L36 88 Z" />
            <path d="M118 66 L144 54 L124 88 Z" />
          </g>
        )}
        {infernal && (
          <g fill="#2a0f1a" stroke="#b91c1c" strokeWidth="2">
            <path d="M52 34 Q36 12 44 2 Q60 18 62 30 Z" />
            <path d="M108 34 Q124 12 116 2 Q100 18 98 30 Z" />
          </g>
        )}
        {dahllan && (
          <g fill="none" stroke="#a87b3c" strokeWidth="5" strokeLinecap="round">
            <path d="M56 30 Q42 10 28 6 M46 20 Q36 10 26 12" />
            <path d="M104 30 Q118 10 132 6 M114 20 Q124 10 134 12" />
          </g>
        )}

        {/* cabeção chibi */}
        <path d={anao
          ? "M36 52 Q34 88 52 100 Q80 110 108 100 Q126 88 124 52 Q122 24 80 22 Q38 24 36 52 Z"
          : "M40 50 Q38 84 54 97 Q68 106 80 107 Q92 106 106 97 Q122 84 120 50 Q118 22 80 20 Q42 22 40 50 Z"}
          fill={pele} stroke="#17131f" strokeWidth="2.5" />
        {golem && (
          <g stroke="#4a463e" strokeWidth="2" fill="none">
            <path d="M48 44 L66 52 L62 68" />
            <path d="M112 56 L98 64 L104 82" />
          </g>
        )}

        {/* cabelo espetado ou longo, poucas mechas */}
        {!careca && (cabeloLongo ? (
          <g>
            <path d="M38 66 Q30 20 80 16 Q130 20 122 66 Q120 38 104 32 Q112 48 108 58 Q98 36 82 34 Q62 36 54 58 Q50 42 58 30 Q42 40 38 66 Z"
              fill={cabelo} stroke="#17131f" strokeWidth="2.5" />
            <path d="M40 58 L36 104 L48 92 L50 62 Z" fill={cabelo} stroke="#17131f" strokeWidth="2" />
            <path d="M120 58 L124 104 L112 92 L110 62 Z" fill={cabelo} stroke="#17131f" strokeWidth="2" />
          </g>
        ) : (
          <path d="M38 62 L30 34 L46 42 L44 16 L62 30 L68 6 L80 26 L92 4 L96 28 L112 14 L108 38 L124 32 L118 62 Q116 38 100 32 Q106 46 102 54 Q92 36 76 36 Q58 38 52 56 Q48 42 56 32 Q42 40 38 62 Z"
            fill={cabelo} stroke="#17131f" strokeWidth="2.5" strokeLinejoin="round" />
        ))}
        {grupo === "furtivo" && (
          <path d="M30 78 Q22 16 80 10 Q138 16 130 78 L116 78 Q122 30 80 24 Q38 30 44 78 Z"
            fill="#1e1b4b" stroke="#818cf8" strokeWidth="2" />
        )}
        {grupo === "arcano" && (
          <g>
            <path d="M48 36 Q80 22 112 36 L108 45 Q80 32 52 45 Z" fill="#2e1065" stroke="#f59e0b" strokeWidth="2" />
            <path d="M80 26 L87 35 L80 44 L73 35 Z" fill="#f59e0b" />
          </g>
        )}
        {grupo === "inventor" && (
          <g fill="none" stroke="#b08954" strokeWidth="3.4">
            <circle cx="63" cy="36" r="11" fill="#bae6fd" fillOpacity="0.4" />
            <circle cx="97" cy="36" r="11" fill="#bae6fd" fillOpacity="0.4" />
            <line x1="74" y1="36" x2="86" y2="36" />
          </g>
        )}

        {/* sobrancelhas, olhos grandes, bochechas e boca */}
        {!golpeado && !caido && (
          <g stroke="#17131f" strokeWidth="3.4" strokeLinecap="round" fill="none">
            <path d="M52 56 L74 52" />
            <path d="M108 56 L86 52" />
          </g>
        )}
        {olhoGrande(63)}
        {olhoGrande(97)}
        <g fill="#f9a8c9" opacity="0.45">
          <ellipse cx="50" cy="84" rx="8" ry="4.5" />
          <ellipse cx="110" cy="84" rx="8" ry="4.5" />
        </g>
        {barba ? (
          <path d="M44 80 Q46 116 62 128 L72 112 L80 134 L88 112 L98 128 Q114 116 116 80 Q100 94 80 92 Q60 94 44 80 Z"
            fill={cabelo} stroke="#17131f" strokeWidth="2.5" />
        ) : golpeado || caido ? (
          <ellipse cx="80" cy="92" rx="6" ry="7.5" fill="#7f1d1d" stroke="#17131f" strokeWidth="2" />
        ) : (
          <path d={feminino ? "M72 90 Q80 96 88 90" : "M73 91 L87 91"}
            fill="none" stroke="#8a4a3a" strokeWidth="3" strokeLinecap="round" />
        )}
        {orc && (
          <g fill="#f4ead2" stroke="#17131f" strokeWidth="1.4">
            <path d="M62 96 L66 82 L71 96 Z" />
            <path d="M89 96 L94 82 L98 96 Z" />
          </g>
        )}
      </svg>
      {tocando && golpeado && <span className="sprite-impacto" aria-hidden>💥</span>}
      {tocando && animacao === "ataque" && <span className="sprite-corte" aria-hidden />}
    </div>
  );
}

// A ficha já tem a folha pixel-art gerada e enviada pelo mestre?
// Sem folha, o sprite exibido é o chibi provisório
// montado pela ficha até o mestre gerar e salvar a folha.
export function temFolhaSprite(p: DadosSprite): boolean {
  return Boolean(p.spriteUrl ?? folhaGerada(p));
}

// tocando=false (padrão ao abrir a ficha): quadro estático e estável,
// sem nenhuma animação. tocando=true só depois que o jogador toca no
// botão da animação; reinicio muda a cada toque para tocar de novo.
export function SpritePersonagem({ p, animacao, tocando, reinicio, aoTerminar }: {
  p: DadosSprite; animacao: AnimacaoSprite;
  tocando: boolean; reinicio: number; aoTerminar?: () => void;
}) {
  const folha = p.spriteUrl ?? folhaGerada(p);
  if (folha) {
    return <FolhaAnimada src={folha} nome={p.nome} animacao={animacao}
      tocando={tocando} reinicio={reinicio} aoTerminar={aoTerminar} />;
  }
  return <SpriteMontado p={p} animacao={animacao}
    tocando={tocando} reinicio={reinicio} aoTerminar={aoTerminar} />;
}
