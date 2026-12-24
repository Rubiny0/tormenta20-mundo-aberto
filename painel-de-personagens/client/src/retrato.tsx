// Retrato do personagem no estilo Record of Lodoss War (OVA clássico de
// 1990, design de Yutaka Izubuchi, pôster de referência do jogador):
// traço fino e detalhado, rostos expressivos, cabelo em mechas bem
// desenhadas, armaduras/roupas medievais detalhadas e verossímeis,
// cel-shading de OVA antigo com cores profundas levemente dessaturadas.
// Personagens originais, sem copiar os de Record of Lodoss War. O desenho
// montado abaixo é só o provisório enquanto a arte gerada não entra.
// Enquadramento de menu de grupo JRPG: personagem grande ocupando quase
// toda a altura da coluna, da cintura pra cima com o cinto visível,
// segurando a arma/ferramenta da classe de forma visível, sobre fundo
// escuro quase limpo (degradê azul-petróleo que se mistura com o painel)
// — sem cenário atrás e sem moldura: a arte sangra até as bordas da
// coluna e a parte de baixo escurece para as informações sobrepostas
// (nível, nome e barras).
//
// Prioridade: foto enviada pelo jogador/mestre (intocada) > arte simples
// gerada e salva para o personagem > retrato
// simples montado na hora a partir de raça, classe/caminho e aparência,
// para aliado criado pelo mestre sem foto nunca aparecer sem retrato nem
// com um retrato genérico sem relação com a ficha (anão continua anão
// barbudo, elfa continua elfa de orelhas longas etc.). Trocar/remover a
// foto volta ao retrato simples gerado.

import { memo } from "react";

export interface DadosRetrato {
  nome: string;
  raca: string;
  classe: string;
  caminho: string;
  sexo?: string;
  aparencia: string;
  retratoUrl: string | null;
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

// Numa instalação nova não há retrato pré-carregado de nenhum
// personagem. Sem foto enviada, o retrato montado a partir da ficha
// (raça, classe/caminho e aparência) é usado.
function arteSimplesGerada(_p: DadosRetrato): { src: string; posicao: string } | null {
  return null;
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

// Roupa de cor chapada e vibrante por grupo de classe, com acabamento
// simples em tom neutro — sem dourado, gema ou brilho exagerado,
// destacando sobre o fundo azul-petróleo do painel.
const ESTILO: Record<GrupoClasse, { roupa: string; detalhe: string; aura: string; olho: string }> = {
  arcano: { roupa: "#4c1d95", detalhe: "#b08954", aura: "#f59e0b", olho: "#9333ea" },
  divino: { roupa: "#7f1d2d", detalhe: "#b08954", aura: "#fbbf24", olho: "#2563eb" },
  marcial: { roupa: "#1e3a8a", detalhe: "#b08954", aura: "#f59e0b", olho: "#2563eb" },
  natureza: { roupa: "#14532d", detalhe: "#b08954", aura: "#84cc16", olho: "#16a34a" },
  furtivo: { roupa: "#312e81", detalhe: "#b08954", aura: "#818cf8", olho: "#6366f1" },
  bardo: { roupa: "#831843", detalhe: "#b08954", aura: "#f472b6", olho: "#db2777" },
  barbaro: { roupa: "#7c2d12", detalhe: "#b08954", aura: "#f97316", olho: "#b45309" },
  monge: { roupa: "#9a3412", detalhe: "#b08954", aura: "#fb923c", olho: "#92400e" },
  inventor: { roupa: "#134e4a", detalhe: "#b08954", aura: "#2dd4bf", olho: "#0f766e" },
};

export function RetratoGerado({ p, className = "" }: { p: DadosRetrato; className?: string }) {
  const raca = norm(p.raca);
  const aparencia = norm(p.aparencia);
  const grupo = grupoDaClasse(p.classe, p.caminho);
  const estilo = ESTILO[grupo];
  const semente = hash(`${p.nome}|${p.raca}|${p.classe}`);
  const id = `ra${semente % 100000}`;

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
  if (/ruiv/.test(aparencia)) cabelo = "#a64a1f";
  if (/loir/.test(aparencia)) cabelo = "#e3c169";
  if (/grisalh|cinza|prateado|prata/.test(aparencia)) cabelo = "#c9c4d8";
  if (/cabelo branco|branco/.test(aparencia)) cabelo = "#f0ecf8";
  if (/cabelo preto|preto/.test(aparencia)) cabelo = "#100d12";
  if (/violeta|roxo|lilas|lavanda/.test(aparencia)) cabelo = "#8b7cc8";
  if (/azul/.test(aparencia)) cabelo = "#33527a";
  if (/verde/.test(aparencia)) cabelo = "#3f6b3a";
  if (/rosa/.test(aparencia)) cabelo = "#e58bb1";

  const careca = /careca/.test(aparencia) || golem;
  const cabeloLongo = !careca && (feminino || elfo || /cabelo longo|longo|tranca|dread/.test(aparencia));
  const barba = !careca && (anao || /barba/.test(aparencia) || (grupo === "barbaro" && !feminino));
  const cicatriz = /cicatriz/.test(aparencia);
  const olho = /olho violeta|olhos violetas|olho roxo/.test(aparencia) ? "#a855f7"
    : /olho verde|olhos verdes/.test(aparencia) ? "#34d399"
    : /olho azul|olhos azuis/.test(aparencia) ? "#38bdf8"
    : /olho vermelho|olhos vermelhos/.test(aparencia) ? "#f43f5e"
    : /olho dourado|olhos dourados|ambar/.test(aparencia) ? "#f59e0b"
    : estilo.olho;

  // Ponto onde a mão segura a arma/ferramenta da classe, ao lado do tronco.
  const maoArma: Record<GrupoClasse, [number, number]> = {
    arcano: [166, 190], divino: [166, 168], marcial: [166, 168],
    natureza: [156, 180], furtivo: [167, 185], bardo: [150, 198],
    barbaro: [166, 185], monge: [160, 150], inventor: [166, 185],
  };
  const [maoX, maoY] = maoArma[grupo];

  const olhoClassico = (cx: number, espelho: boolean) => (
    <g>
      {/* luz quente ao redor do olho grande e vivo */}
      <ellipse cx={cx} cy="97" rx="12" ry="10" fill={olho} opacity="0.35" filter={`url(#${id}b)`} />
      {/* globo e íris grande e viva */}
      <path d={`M${cx - 10} 97 Q${cx} 86 ${cx + 10} 97 Q${cx} 105 ${cx - 10} 97 Z`} fill="#f4f8ff" />
      <ellipse cx={cx} cy="96" rx="6.4" ry="7.8" fill={olho} />
      <ellipse cx={cx} cy="96" rx="6.4" ry="7.8" fill={`url(#${id}o)`} />
      <ellipse cx={cx} cy="97" rx="2.4" ry="3.6" fill="#05070f" />
      <circle cx={cx - 2} cy="92.5" r="1.9" fill="#ffffff" />
      <circle cx={cx + 2.4} cy="99.5" r="1.1" fill="#ffffff" opacity="0.9" />
      {/* linha superior grossa e afiada, com ponta externa */}
      <path d={`M${cx - 11} 97 Q${cx - 2} 85 ${cx + 11} 96 L${cx + (espelho ? -14 : 14)} 91`}
        fill="none" stroke="#0a0a12" strokeWidth="3.4" strokeLinecap="round" />
      <path d={`M${cx - 8} 101 Q${cx} 106 ${cx + 8} 101`}
        fill="none" stroke="#0a0a12" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
    </g>
  );

  // Coluna alta no padrão da referência: cabeça perto do topo, cintura com
  // cinto no terço inferior e base escurecendo para as informações
  // sobrepostas, sem moldura nem cenário.
  return (
    <svg viewBox="0 0 200 300" className={className} role="img"
      aria-label={`Retrato em arte simples clássica de Tormenta gerado de ${p.nome}`}
      preserveAspectRatio="xMidYMin slice">
      <defs>
        <radialGradient id={`${id}f`} cx="50%" cy="34%" r="95%">
          <stop offset="0%" stopColor="#10283c" />
          <stop offset="55%" stopColor="#08141d" />
          <stop offset="100%" stopColor="#050d14" />
        </radialGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={estilo.roupa} />
          <stop offset="100%" stopColor="#0b1026" />
        </linearGradient>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.45" />
        </linearGradient>
        <filter id={`${id}b`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <linearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#050d14" stopOpacity="0" />
          <stop offset="55%" stopColor="#050d14" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#050d14" stopOpacity="0.96" />
        </linearGradient>
      </defs>

      <rect width="200" height="300" fill={`url(#${id}f)`} />
      {/* véu discreto atrás da silhueta — fundo limpo, sem cenário nem aura */}
      <ellipse cx="100" cy="128" rx="80" ry="118" fill={estilo.aura} opacity="0.07" filter={`url(#${id}b)`} />

      {/* arma / instrumento grande ao lado, desenhado com capricho */}
      {grupo === "arcano" && (
        <g>
          <line x1="172" y1="238" x2="158" y2="66" stroke="#1a1030" strokeWidth="6" strokeLinecap="round" />
          <line x1="172" y1="238" x2="158" y2="66" stroke={estilo.detalhe} strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
          <circle cx="157" cy="52" r="17" fill={estilo.aura} opacity="0.45" filter={`url(#${id}b)`} />
          <path d="M157 32 L168 52 L157 72 L146 52 Z" fill="#c4b5fd" stroke="#b08954" strokeWidth="2" />
          <path d="M157 40 L163 52 L157 64 L151 52 Z" fill="#ede9fe" />
        </g>
      )}
      {(grupo === "marcial" || grupo === "divino") && (
        <g>
          <path d="M166 238 L156 104 L163 78 L170 104 L174 238 Z" fill="#2a3444" stroke="#0a0f18" strokeWidth="2" />
          <line x1="163" y1="84" x2="168" y2="232" stroke="#b08954" strokeWidth="2" opacity="0.9" />
          <rect x="146" y="146" width="36" height="7" rx="3" fill="#0f1622" stroke={estilo.detalhe} strokeWidth="1.6" transform="rotate(5 164 149)" />
          <circle cx="164" cy="149" r="4" fill={estilo.detalhe} />
        </g>
      )}
      {grupo === "natureza" && (
        <g fill="none" strokeLinecap="round">
          <path d="M166 238 Q142 152 166 66" stroke="#241407" strokeWidth="6" />
          <path d="M166 238 Q142 152 166 66" stroke={estilo.detalhe} strokeWidth="1.6" opacity="0.85" />
          <line x1="166" y1="66" x2="166" y2="238" stroke="#fef3c7" strokeWidth="1.6" opacity="0.9" />
        </g>
      )}
      {grupo === "furtivo" && (
        <g>
          <path d="M168 238 L158 152 L166 126 L174 152 L176 238 Z" fill="#2a3444" stroke="#0a0f18" strokeWidth="2" />
          <line x1="166" y1="132" x2="170" y2="232" stroke="#e5e7eb" strokeWidth="2" />
        </g>
      )}
      {grupo === "bardo" && (
        <g>
          <ellipse cx="162" cy="188" rx="25" ry="32" fill="#2a0f24" stroke={estilo.detalhe} strokeWidth="2" transform="rotate(-18 162 188)" />
          <circle cx="162" cy="186" r="8" fill="#0a0512" stroke={estilo.detalhe} strokeWidth="1.4" />
          <line x1="172" y1="162" x2="188" y2="112" stroke="#1a0a18" strokeWidth="7" strokeLinecap="round" />
          <line x1="172" y1="162" x2="188" y2="112" stroke={estilo.detalhe} strokeWidth="1.4" opacity="0.8" />
        </g>
      )}
      {grupo === "barbaro" && (
        <g>
          <line x1="170" y1="238" x2="160" y2="96" stroke="#241407" strokeWidth="7" strokeLinecap="round" />
          <path d="M160 80 Q196 90 190 126 Q172 110 158 114 Z" fill="#2a3444" stroke="#0a0f18" strokeWidth="2" />
          <path d="M160 84 Q190 92 186 120" fill="none" stroke="#e5e7eb" strokeWidth="2" />
        </g>
      )}
      {grupo === "monge" && (
        <g fill="none" stroke={estilo.detalhe} strokeWidth="2.4" opacity="0.9">
          <circle cx="164" cy="120" r="13" strokeDasharray="6 5" />
          <circle cx="164" cy="120" r="6" />
        </g>
      )}
      {grupo === "inventor" && (
        <g>
          <line x1="170" y1="238" x2="162" y2="120" stroke="#161a14" strokeWidth="7" strokeLinecap="round" />
          <circle cx="161" cy="108" r="11" fill="none" stroke="#d9a441" strokeWidth="3" />
          <circle cx="161" cy="108" r="4" fill="#fef3c7" />
        </g>
      )}

      {/* cabelo longo e simples atrás dos ombros, poucas mechas */}
      {cabeloLongo && (
        <g>
          <path d="M64 66 Q50 130 58 196 L70 172 L76 214 L86 184 L100 220 L114 184 L124 214 L130 172 L142 196 Q150 130 136 66 Q100 34 64 66 Z" fill={cabelo} />
          <path d="M64 66 Q50 130 58 196 L70 172" fill="none" stroke="#b08954" strokeWidth="2" opacity="0.55" />
          <path d="M136 66 Q150 130 142 196 L130 172" fill="none" stroke="#b08954" strokeWidth="2" opacity="0.55" />
          <g stroke="#ffffff" strokeOpacity="0.22" strokeWidth="2.4" fill="none" strokeLinecap="round">
            <path d="M72 80 Q66 140 72 186" />
            <path d="M128 80 Q134 140 128 186" />
          </g>
        </g>
      )}

      {/* torso: roupa/armadura simples, cor chapada e acabamento discreto */}
      <path d="M100 146 Q54 152 38 192 L34 240 L166 240 L162 192 Q146 152 100 146 Z"
        fill={`url(#${id}r)`} stroke="#b08954" strokeOpacity="0.5" strokeWidth="1.8" />
      {grupo === "marcial" && (
        <g>
          <path d="M66 160 Q100 150 134 160 L130 214 Q100 226 70 214 Z" fill="#1b2434" stroke="#0a0f18" strokeWidth="2" />
          <g fill="none" stroke="#3d4c63" strokeWidth="2">
            {[172, 186, 200].map((y) => (
              <path key={y} d={`M70 ${y} Q82 ${y + 9} 94 ${y} Q106 ${y + 9} 118 ${y} Q126 ${y + 6} 130 ${y}`} />
            ))}
          </g>
          <path d="M66 160 Q100 150 134 160" fill="none" stroke="#b08954" strokeWidth="2.2" opacity="0.9" />
          <circle cx="100" cy="166" r="4.5" fill="#b08954" />
        </g>
      )}
      {(grupo === "arcano" || grupo === "divino" || grupo === "monge") && (
        <g>
          <path d="M82 150 L100 188 L118 150 L109 146 L100 168 L91 146 Z" fill="#05070f" />
          <path d="M82 150 L100 188 L118 150" fill="none" stroke={estilo.detalhe} strokeWidth="2.2" />
          <path d="M100 176 L106 186 L100 196 L94 186 Z" fill={estilo.detalhe} />
        </g>
      )}
      {grupo === "natureza" && (
        <g>
          <path d="M58 158 Q100 180 142 158 L138 180 Q100 200 62 180 Z" fill="#071a12" />
          <path d="M58 158 Q100 180 142 158" fill="none" stroke={estilo.detalhe} strokeWidth="2.2" />
          <path d="M100 168 Q112 178 100 192 Q88 178 100 168 Z" fill={estilo.detalhe} opacity="0.85" />
        </g>
      )}
      {grupo === "furtivo" && (
        <g>
          <path d="M62 166 L138 196 L134 212 L58 182 Z" fill="#05070f" />
          <path d="M62 166 L138 196" stroke={estilo.detalhe} strokeWidth="2" />
        </g>
      )}
      {grupo === "barbaro" && (
        <g>
          <path d="M54 168 Q100 148 146 168 L142 190 Q100 172 58 190 Z" fill="#0d0906" />
          <path d="M54 168 Q100 148 146 168" fill="none" stroke={estilo.detalhe} strokeWidth="2" opacity="0.8" />
          <path d="M84 152 L100 176 L116 152 L108 148 L100 162 L92 148 Z" fill={pele} opacity="0.9" />
        </g>
      )}
      {grupo === "bardo" && (
        <g>
          <path d="M80 150 L100 184 L120 150 L110 146 L100 164 L90 146 Z" fill="#12061a" />
          <path d="M80 150 L100 184 L120 150" fill="none" stroke={estilo.detalhe} strokeWidth="2.2" />
        </g>
      )}
      {grupo === "inventor" && (
        <g fill="none" stroke={estilo.detalhe} strokeWidth="2.4">
          <circle cx="82" cy="190" r="10" /><circle cx="118" cy="190" r="10" />
          <path d="M70 162 L130 162" strokeOpacity="0.7" />
        </g>
      )}
      {/* sombra cel do torso */}
      <path d="M100 146 Q146 152 162 192 L166 240 L100 240 Z" fill="#1e1b4b" opacity="0.30" />

      {/* cintura: cinto simples marcando o fim do enquadramento */}
      <path d="M40 210 Q100 222 160 210 L163 226 Q100 238 37 226 Z"
        fill="#0a0f18" stroke={estilo.detalhe} strokeOpacity="0.75" strokeWidth="1.8" />
      <rect x="91" y="213" width="18" height="13" rx="2.5" fill="#05070f" stroke="#b08954" strokeWidth="2" />
      <path d="M100 215.5 L104 219.5 L100 223.5 L96 219.5 Z" fill={estilo.detalhe} />

      {/* braços: um descansando ao lado do corpo, o outro segurando a arma */}
      <g fill="none" strokeLinecap="round">
        <path d="M66 164 Q46 188 48 214" stroke={estilo.roupa} strokeWidth="17" />
        <path d={`M134 164 Q156 186 ${maoX} ${maoY}`} stroke={estilo.roupa} strokeWidth="17" />
        <path d={`M140 170 Q156 188 ${maoX - 2} ${maoY - 4}`} stroke={estilo.detalhe} strokeOpacity="0.55" strokeWidth="2.2" />
      </g>
      <circle cx="48" cy="219" r="7.5" fill={pele} />
      {/* punho/mão fechada sobre o cabo da arma */}
      <circle cx={maoX} cy={maoY} r="10" fill="#0a0f18" stroke={estilo.detalhe} strokeWidth="1.8" />
      <circle cx={maoX} cy={maoY} r="7.5" fill={pele} />
      <g stroke="#00000044" strokeWidth="1.6" strokeLinecap="round">
        <path d={`M${maoX - 5} ${maoY - 2} L${maoX + 5} ${maoY - 2}`} />
        <path d={`M${maoX - 5} ${maoY + 2.5} L${maoX + 5} ${maoY + 2.5}`} />
      </g>


      {/* pescoço */}
      <path d="M90 126 L90 152 Q100 158 110 152 L110 126 Q100 134 90 126 Z" fill={pele} />
      <path d="M90 126 Q100 134 110 126 L110 138 Q100 144 90 138 Z" fill="#000000" opacity="0.22" />

      {/* orelhas / chifres / galhada */}
      {(elfo || dahllan) && (
        <g fill={pele} stroke="#b08954" strokeOpacity="0.45" strokeWidth="1.4">
          <path d="M70 92 L34 66 L62 112 Z" />
          <path d="M130 92 L166 66 L138 112 Z" />
        </g>
      )}
      {orc && (
        <g fill={pele} stroke="#00000044" strokeWidth="1.4">
          <path d="M70 96 L44 82 L64 116 Z" />
          <path d="M130 96 L156 82 L136 116 Z" />
        </g>
      )}
      {infernal && (
        <g fill="#140a10" stroke="#b91c1c" strokeOpacity="0.6" strokeWidth="1.6">
          <path d="M76 62 Q56 34 64 10 Q84 32 86 56 Z" />
          <path d="M124 62 Q144 34 136 10 Q116 32 114 56 Z" />
        </g>
      )}
      {dahllan && (
        <g fill="none" stroke="#a87b3c" strokeWidth="5" strokeLinecap="round">
          <path d="M80 56 Q64 30 48 24 M68 42 Q58 30 46 30" />
          <path d="M120 56 Q136 30 152 24 M132 42 Q142 30 154 30" />
        </g>
      )}

      {/* rosto clássico: olhos grandes, sombra colorida de um lado */}
      <path d={anao
        ? "M64 78 Q62 118 78 134 Q100 146 122 134 Q138 118 136 78 Q134 48 100 46 Q66 48 64 78 Z"
        : "M68 76 Q66 112 80 128 Q92 140 100 142 Q108 140 120 128 Q134 112 132 76 Q130 46 100 44 Q70 46 68 76 Z"}
        fill={pele} stroke="#b08954" strokeOpacity="0.4" strokeWidth="1.4" />
      <path d="M100 44 Q130 46 132 76 Q134 112 120 128 Q108 140 100 142 Z" fill="#7c2d12" opacity="0.14" />
      {golem && (
        <g stroke="#4a463e" strokeWidth="2" fill="none" opacity="0.8">
          <path d="M72 70 L92 78 L88 96" />
          <path d="M128 84 L112 92 L118 112" />
        </g>
      )}

      {/* cabelo simples, poucas mechas */}
      {!careca && (cabeloLongo ? (
        <g>
          <path d="M64 92 Q56 40 100 36 Q144 40 136 92 Q134 62 118 54 Q126 72 122 84 Q112 58 96 56 Q78 58 72 82 Q68 64 76 52 Q64 62 64 92 Z" fill={cabelo} />
          <path d="M64 92 Q56 40 100 36 Q144 40 136 92" fill="none" stroke="#b08954" strokeWidth="2.2" opacity="0.65" />
          <g stroke="#ffffff" strokeOpacity="0.28" strokeWidth="2.6" fill="none" strokeLinecap="round">
            <path d="M78 48 Q70 62 70 78" />
            <path d="M104 44 Q116 52 122 66" />
          </g>
          {/* mechas laterais emoldurando o rosto */}
          <path d="M66 84 L62 142 L74 128 L76 92 Z" fill={cabelo} />
          <path d="M134 84 L138 142 L126 128 L124 92 Z" fill={cabelo} />
        </g>
      ) : (
        <g>
          <path d="M64 88 L58 58 L72 66 L70 40 L86 54 L92 30 L102 50 L114 28 L118 52 L134 38 L130 62 L144 56 L136 88 Q134 62 118 56 Q124 70 120 80 Q108 60 92 60 Q74 62 70 82 Q66 68 72 56 Q64 66 64 88 Z" fill={cabelo} />
          <path d="M64 88 L58 58 L72 66 L70 40 L86 54 L92 30 L102 50 L114 28 L118 52 L134 38 L130 62 L144 56 L136 88"
            fill="none" stroke="#b08954" strokeWidth="2.2" opacity="0.65" strokeLinejoin="round" />
          <g stroke="#ffffff" strokeOpacity="0.3" strokeWidth="2.6" fill="none" strokeLinecap="round">
            <path d="M84 50 Q78 62 78 74" />
            <path d="M112 48 Q120 58 122 70" />
          </g>
        </g>
      ))}
      {grupo === "furtivo" && (
        <path d="M56 104 Q48 34 100 28 Q152 34 144 104 L130 104 Q136 52 100 46 Q64 52 70 104 Z"
          fill="#0a0f1e" stroke="#818cf8" strokeOpacity="0.7" strokeWidth="1.8" />
      )}
      {grupo === "arcano" && (
        <g>
          <path d="M70 60 Q100 44 130 60 L126 70 Q100 56 74 70 Z" fill="#0f0a1e" stroke="#b08954" strokeWidth="1.8" />
          <path d="M100 48 L107 58 L100 68 L93 58 Z" fill={estilo.detalhe} />
        </g>
      )}
      {grupo === "bardo" && (
        <g>
          <path d="M64 62 Q100 44 136 62 L132 72 Q100 58 68 72 Z" fill="#1c0816" stroke={estilo.detalhe} strokeWidth="1.6" />
          <path d="M128 54 Q148 34 154 14 Q136 24 124 44 Z" fill="#0d9488" stroke="#a3e635" strokeWidth="1.4" />
        </g>
      )}
      {grupo === "inventor" && (
        <g fill="none" stroke="#b08954" strokeWidth="3.4">
          <circle cx="83" cy="58" r="11" fill="#bae6fd" fillOpacity="0.35" />
          <circle cx="117" cy="58" r="11" fill="#bae6fd" fillOpacity="0.35" />
          <line x1="94" y1="58" x2="106" y2="58" />
        </g>
      )}

      {/* sobrancelhas expressivas */}
      <g stroke="#0a0a12" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M72 84 L94 80" />
        <path d="M128 84 L106 80" />
      </g>
      {olhoClassico(83, true)}
      {olhoClassico(117, false)}

      {/* nariz mínimo e boca */}
      <path d="M101 104 Q98 112 102 114" fill="none" stroke="#00000055" strokeWidth="2" strokeLinecap="round" />
      {barba ? (
        <g>
          <path d="M68 106 Q70 156 86 176 L94 158 L100 186 L106 158 L114 176 Q130 156 132 106 Q118 124 100 122 Q82 124 68 106 Z" fill={cabelo} />
          <g stroke="#ffffff" strokeOpacity="0.22" strokeWidth="2.2" fill="none" strokeLinecap="round">
            <path d="M84 128 Q84 150 90 164" />
            <path d="M116 128 Q116 150 110 164" />
          </g>
          <path d="M68 106 Q70 156 86 176" fill="none" stroke="#b08954" strokeWidth="1.8" opacity="0.5" />
          <path d="M132 106 Q130 156 114 176" fill="none" stroke="#b08954" strokeWidth="1.8" opacity="0.5" />
        </g>
      ) : (
        <path d={feminino ? "M92 124 Q100 129 108 124" : "M93 125 L107 125"}
          fill="none" stroke="#8a4a3a" strokeWidth="2.6" strokeLinecap="round" />
      )}
      {orc && (
        <g fill="#f4ead2">
          <path d="M84 128 L88 114 L93 128 Z" />
          <path d="M107 128 L112 114 L116 128 Z" />
        </g>
      )}
      {cicatriz && (
        <path d="M122 80 L130 110" stroke="#e0654a" strokeWidth="2.4" strokeLinecap="round" />
      )}
      {feminino && (
        <g fill="#f9a8c9" opacity="0.3">
          <ellipse cx="74" cy="112" rx="7" ry="4" />
          <ellipse cx="126" cy="112" rx="7" ry="4" />
        </g>
      )}
      {/* base da coluna escurecendo, como na referência, para o nível, o
          nome e as barras sobrepostos ficarem legíveis sobre a arte */}
      <rect x="0" y="218" width="200" height="82" fill={`url(#${id}v)`} />
    </svg>
  );
}

// prioridade: retrato visível de cara (primeira coluna do grupo, ficha
// aberta) carrega já; os demais (colunas fora da tela, miniaturas,
// boneco do inventário) só quando chegam perto da tela.
export const RetratoPersonagem = memo(function RetratoPersonagem({
  p, className = "", prioridade = false,
}: {
  p: DadosRetrato; className?: string; prioridade?: boolean;
}) {
  const carregamento = prioridade
    ? { loading: "eager" as const, fetchPriority: "high" as const }
    : { loading: "lazy" as const };
  // Foto enviada pelo jogador/mestre tem prioridade e fica intocada.
  if (p.retratoUrl) {
    return (
      <img src={p.retratoUrl} alt={`Foto de ${p.nome}`} className={className}
        decoding="async" {...carregamento}
        style={{ objectFit: "cover", objectPosition: "50% 18%" }} />
    );
  }
  const arte = arteSimplesGerada(p);
  if (arte) {
    return (
      <img src={arte.src} alt={`Retrato em arte simples clássica de Tormenta de ${p.nome}`} className={className}
        decoding="async" {...carregamento}
        style={{ objectFit: "cover", objectPosition: arte.posicao }} />
    );
  }
  return <RetratoGerado p={p} className={className} />;
});
