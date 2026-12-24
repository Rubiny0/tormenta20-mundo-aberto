// Mecânicas de masmorra — geração procedural no Campo de Batalha.
//
// Gera um mapa de masmorra de tamanho variável (pequena/média/grande/
// enorme, com jitter por seed) com várias salas ligadas por corredores,
// portas (comuns, trancadas e uma secreta), armadilhas escondidas no
// chão, encontros com monstros da biblioteca genérica do pacote, baús
// de tesouro (alguns trancados/armadilhados) e uma sala do chefão no
// fundo. O conteúdo das salas nasce OCULTO: salas não reveladas, névoa
// de guerra sobre o não explorado e monstros dormentes fora do turno —
// a tela só mostra o que o grupo já viu (ver client/src/masmorra.ts).
//
// Este módulo é puro (sem banco): devolve mapa/masmorra/inimigos em
// objetos simples que server/src/actions.ts valida nos schemas do
// estado antes de gravar. Monstros usam nome/tokenTipo da biblioteca
// genérica (goblin, esqueleto, cultista de Tenebra, orc saqueador,
// salteadora, lobo cinzento, escorpião gigante, saqueadora qareen,
// arqueiro do deserto, cavaleiro) para sprite chibi Lodoss, retrato e
// cut-in conhecidos entrarem sozinhos na tela.

export type TemaMasmorra = "cripta" | "caverna" | "ruinas" | "templo";
export type TamanhoMasmorra = "pequena" | "media" | "grande" | "enorme";
export type TipoSala =
  | "entrada" | "combate" | "armadilha" | "tesouro" | "descanso"
  | "chefao" | "vazia";

export interface SalaGerada {
  id: string; nome: string; tipo: TipoSala;
  x: number; y: number; largura: number; altura: number;
  revelada: boolean; limpa: boolean;
}
export interface PortaGerada {
  id: string; x: number; y: number; salaId: string;
  aberta: boolean; trancada: boolean; cd: number;
  secreta: boolean; descoberta: boolean;
}
export interface BauGerado {
  id: string; x: number; y: number; salaId: string;
  aberto: boolean; trancado: boolean; cd: number;
  armadilha: string; armadilhaDetectada: boolean;
  armadilhaDesarmada: boolean;
  tesouro: string[];
  itens: Record<string, unknown>[];
}
export interface CelulaGerada {
  x: number; y: number; rotulo?: string;
  efeitos?: Record<string, unknown>[];
}
export interface MapaGerado {
  largura: number; altura: number;
  paredes: CelulaGerada[]; cobertura: CelulaGerada[];
  dificil: CelulaGerada[]; elevacao: (CelulaGerada & { nivel: number })[];
  perigo: CelulaGerada[]; agua: CelulaGerada[];
  objetos: CelulaGerada[]; terrenos: CelulaGerada[];
  tiles: { x: number; y: number; tile: string }[];
  rotulos: { x: number; y: number; texto: string }[];
}
export interface MasmorraGerada {
  ativa: boolean; nome: string; tema: TemaMasmorra;
  tamanho: TamanhoMasmorra; nivel: number; seed: number;
  salas: SalaGerada[]; portas: PortaGerada[]; baus: BauGerado[];
  explorado: string[]; detectadas: string[];
  chefaoId: string | null; concluida: boolean;
}
export interface ResultadoGeracao {
  nome: string;
  cenario: TemaMasmorra;
  luz: "clara" | "fraca" | "escuridao";
  descricao: string;
  mapa: MapaGerado;
  masmorra: MasmorraGerada;
  inimigos: Record<string, unknown>[];
  posicoesGrupo: { id: string; x: number; y: number }[];
  salaEntradaId: string;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const chave = (x: number, y: number) => `${x},${y}`;

interface SalaBruta {
  x: number; y: number; w: number; h: number;
  cx: number; cy: number; profundidade: number; grau: number;
}

const NOMES_MASMORRA: Record<TemaMasmorra, string[]> = {
  cripta: [
    "Cripta dos Reis Esquecidos", "Túmulo de Tenebra", "Catacumbas do Luto",
    "Cripta da Última Vela", "Sepulcro dos Ossos Cantantes",
  ],
  caverna: [
    "Caverna do Eco Profundo", "Gruta dos Cristais Negros",
    "Caverna da Presa Oculta", "Abismo dos Cogumelos Azuis",
    "Gruta do Rio Subterrâneo",
  ],
  ruinas: [
    "Ruínas da Torre Caída", "Fortaleza Partida", "Ruínas do Pacto Quebrado",
    "Cidadela em Escombros", "Ruínas do Estandarte Rasgado",
  ],
  templo: [
    "Templo Profanado", "Santuário das Velas Apagadas",
    "Templo do Ídolo Rachado", "Câmara dos Ritos Antigos",
    "Templo Submerso em Silêncio",
  ],
};

const NOMES_SALA: Record<TemaMasmorra, Record<TipoSala, string[]>> = {
  cripta: {
    entrada: ["Escadaria da entrada"],
    combate: ["Câmara dos sarcófagos", "Galeria das lápides", "Sala das urnas", "Câmara dos ossos", "Galeria dos retratos"],
    armadilha: ["Corredor das lâminas", "Câmara dos espinhos"],
    tesouro: ["Cofre funerário", "Câmara das oferendas"],
    descanso: ["Capela lateral segura"],
    chefao: ["Câmara do túmulo maior"],
    vazia: ["Câmara vazia", "Depósito de ossos"],
  },
  caverna: {
    entrada: ["Boca da caverna"],
    combate: ["Gruta dos cristais", "Câmara das estalactites", "Toca úmida", "Galeria dos cogumelos", "Câmara do eco"],
    armadilha: ["Passagem estreita", "Chão de cascalho solto"],
    tesouro: ["Ninho brilhante", "Gruta das gemas"],
    descanso: ["Recanto seco da gruta"],
    chefao: ["Câmara profunda"],
    vazia: ["Gruta vazia", "Bolsão de pedra"],
  },
  ruinas: {
    entrada: ["Portão quebrado"],
    combate: ["Salão dos pilares caídos", "Pátio interno", "Quartel abandonado", "Sala do estandarte", "Galeria rachada"],
    armadilha: ["Piso cedendo", "Arco instável"],
    tesouro: ["Cofre da fortaleza", "Arsenal esquecido"],
    descanso: ["Torre de vigia segura"],
    chefao: ["Salão do trono partido"],
    vazia: ["Sala em escombros", "Depósito vazio"],
  },
  templo: {
    entrada: ["Pórtico do templo"],
    combate: ["Nave das velas", "Sala dos ritos", "Galeria dos ídolos", "Câmara dos incensos", "Claustro interno"],
    armadilha: ["Piso dos símbolos", "Corredor dos sinos"],
    tesouro: ["Sacristia trancada", "Câmara das relíquias"],
    descanso: ["Cela dos monges"],
    chefao: ["Santuário maior"],
    vazia: ["Cela vazia", "Depósito de velas"],
  },
};

// ---------------------------------------------------------------------------
// Monstros da biblioteca genérica, escalados pelo nível do grupo.
// ---------------------------------------------------------------------------
interface ModeloMonstro {
  nome: string; tokenTipo: string; classe: string; aparencia: string;
  icone: string; pvBase: number; pvNivel: number; defesa: number;
  ataque: number; dano: [number, number, number]; alcance: number;
  movimento: number; iniciativa: number; fort: number; ref: number;
  von: number; tamanho: string | null; arma: string;
  habilidade?: Record<string, unknown>;
}

const MODELOS: Record<string, ModeloMonstro> = {
  goblin: {
    nome: "Goblin batedor", tokenTipo: "goblin", classe: "Goblin batedor",
    aparencia: "goblin de colete remendado e brinco de osso, espada curta na mão",
    icone: "👺", pvBase: 8, pvNivel: 3, defesa: 14, ataque: 4,
    dano: [1, 6, 1], alcance: 1, movimento: 6, iniciativa: 3,
    fort: 1, ref: 4, von: 0, tamanho: "pequeno", arma: "Espada curta",
  },
  goblinArqueiro: {
    nome: "Goblin arqueiro", tokenTipo: "goblin arqueiro", classe: "Goblin arqueiro",
    aparencia: "goblin de capuz de couro com arco e aljava nas costas",
    icone: "🏹", pvBase: 7, pvNivel: 3, defesa: 14, ataque: 5,
    dano: [1, 6, 0], alcance: 8, movimento: 6, iniciativa: 4,
    fort: 1, ref: 5, von: 0, tamanho: "pequeno", arma: "Arco curto",
  },
  esqueleto: {
    nome: "Esqueleto guerreiro", tokenTipo: "esqueleto", classe: "Esqueleto guerreiro",
    aparencia: "esqueleto animado com espada enferrujada e escudo rachado",
    icone: "💀", pvBase: 12, pvNivel: 4, defesa: 15, ataque: 5,
    dano: [1, 8, 1], alcance: 1, movimento: 6, iniciativa: 2,
    fort: 3, ref: 2, von: 1, tamanho: "medio", arma: "Espada enferrujada",
  },
  esqueletoArqueiro: {
    nome: "Esqueleto arqueiro", tokenTipo: "esqueleto arqueiro", classe: "Esqueleto arqueiro",
    aparencia: "esqueleto de capuz roto com arco de osso",
    icone: "💀", pvBase: 10, pvNivel: 4, defesa: 14, ataque: 5,
    dano: [1, 6, 1], alcance: 8, movimento: 6, iniciativa: 3,
    fort: 3, ref: 3, von: 1, tamanho: "medio", arma: "Arco de osso",
  },
  cultista: {
    nome: "Cultista de Tenebra", tokenTipo: "cultista", classe: "Cultista de Tenebra",
    aparencia: "cultista de manto roxo com símbolo de Tenebra e adaga ritual",
    icone: "🌑", pvBase: 11, pvNivel: 4, defesa: 14, ataque: 5,
    dano: [1, 6, 2], alcance: 4, movimento: 6, iniciativa: 3,
    fort: 2, ref: 3, von: 5, tamanho: "medio", arma: "Toque Sombrio",
    habilidade: {
      id: "toque-sombrio", nome: "Toque Sombrio",
      descricao: "Energia de Tenebra que enfraquece quem é atingido.",
      custoPm: 2, efeito: "ataque", alcance: 4, ataque: 5,
      dano: [2, 6, 0], especial: true,
      efeitos: [{ efeito: "Fraco", gatilho: "acerto", resistencia: "fort", cd: 14, rodadas: 3 }],
    },
  },
  orc: {
    nome: "Orc saqueador", tokenTipo: "orc", classe: "Orc saqueador",
    aparencia: "orc musculoso de ombreira de couro com machado grande e presa inferior",
    icone: "👹", pvBase: 18, pvNivel: 6, defesa: 15, ataque: 6,
    dano: [1, 10, 2], alcance: 1, movimento: 6, iniciativa: 1,
    fort: 5, ref: 2, von: 1, tamanho: "medio", arma: "Machado grande",
    habilidade: {
      id: "golpe-brutal", nome: "Golpe Brutal",
      descricao: "Golpe pesado que pode derrubar o alvo.",
      custoPm: 1, efeito: "ataque", alcance: 1, ataque: 6,
      dano: [1, 10, 4], especial: true,
      efeitos: [{ efeito: "Caído", gatilho: "acerto", resistencia: "fort", cd: 14 }],
    },
  },
  salteadora: {
    nome: "Salteadora de capuz vermelho", tokenTipo: "salteadora",
    classe: "Salteadora", aparencia: "salteadora de capuz vermelho com adagas gêmeas",
    icone: "🗡️", pvBase: 12, pvNivel: 4, defesa: 16, ataque: 6,
    dano: [1, 6, 2], alcance: 1, movimento: 7, iniciativa: 5,
    fort: 2, ref: 6, von: 2, tamanho: "medio", arma: "Adaga",
  },
  lobo: {
    nome: "Lobo cinzento", tokenTipo: "lobo", classe: "Lobo cinzento",
    aparencia: "lobo cinzento de olhos âmbar e presas à mostra",
    icone: "🐺", pvBase: 13, pvNivel: 4, defesa: 15, ataque: 6,
    dano: [1, 8, 2], alcance: 1, movimento: 8, iniciativa: 4,
    fort: 4, ref: 5, von: 2, tamanho: "medio", arma: "Mordida",
    habilidade: {
      id: "derrubar", nome: "Derrubar",
      descricao: "A mordida puxa a presa para o chão.",
      custoPm: 0, efeito: "ataque", alcance: 1, ataque: 6,
      dano: [1, 8, 2],
      efeitos: [{ efeito: "Caído", gatilho: "acerto", resistencia: "ref", cd: 13 }],
    },
  },
  escorpiao: {
    nome: "Escorpião gigante", tokenTipo: "escorpião gigante",
    classe: "Escorpião gigante", aparencia: "escorpião gigante de carapaça âmbar e ferrão venenoso",
    icone: "🦂", pvBase: 30, pvNivel: 8, defesa: 16, ataque: 7,
    dano: [1, 10, 3], alcance: 1, movimento: 6, iniciativa: 2,
    fort: 6, ref: 3, von: 1, tamanho: "enorme", arma: "Ferrão venenoso",
    habilidade: {
      id: "ferrao", nome: "Ferrão venenoso",
      descricao: "Ferrão que injeta veneno paralisante.",
      custoPm: 1, efeito: "ataque", alcance: 1, ataque: 7,
      dano: [1, 10, 3], especial: true,
      efeitos: [{ efeito: "Envenenado (1d6/rodada)", gatilho: "acerto", resistencia: "fort", cd: 15, rodadas: 3 }],
    },
  },
  qareen: {
    nome: "Saqueadora qareen", tokenTipo: "qareen", classe: "Saqueadora qareen",
    aparencia: "qareen de véu turquesa com cimitarra curva e joias de latão",
    icone: "🔮", pvBase: 14, pvNivel: 5, defesa: 16, ataque: 6,
    dano: [1, 8, 2], alcance: 1, movimento: 7, iniciativa: 5,
    fort: 3, ref: 6, von: 4, tamanho: "medio", arma: "Cimitarra",
    habilidade: {
      id: "lamina-arcana", nome: "Lâmina Arcana",
      descricao: "Cimitarra envolta em energia que ofusca o alvo.",
      custoPm: 2, efeito: "ataque", alcance: 1, ataque: 6,
      dano: [2, 6, 2], especial: true,
      efeitos: [{ efeito: "Ofuscado", gatilho: "acerto", resistencia: "von", cd: 14, rodadas: 2 }],
    },
  },
  arqueiroDeserto: {
    nome: "Arqueiro do deserto", tokenTipo: "arqueiro do deserto",
    classe: "Arqueiro do deserto", aparencia: "arqueiro de turbante e manto claro com arco recurvo",
    icone: "🏹", pvBase: 12, pvNivel: 4, defesa: 15, ataque: 6,
    dano: [1, 8, 1], alcance: 10, movimento: 6, iniciativa: 4,
    fort: 3, ref: 5, von: 2, tamanho: "medio", arma: "Arco recurvo",
  },
  cavaleiro: {
    nome: "Cavaleiro caído", tokenTipo: "cavaleiro", classe: "Cavaleiro caído",
    aparencia: "cavaleiro de armadura prateada riscada e capa azul rasgada",
    icone: "♞", pvBase: 22, pvNivel: 7, defesa: 18, ataque: 7,
    dano: [1, 10, 2], alcance: 1, movimento: 5, iniciativa: 2,
    fort: 6, ref: 3, von: 4, tamanho: "medio", arma: "Espada longa",
    habilidade: {
      id: "investida", nome: "Investida",
      descricao: "Avanço pesado de espada que abala o alvo.",
      custoPm: 1, efeito: "ataque", alcance: 1, ataque: 7,
      dano: [2, 6, 2], especial: true,
      efeitos: [{ efeito: "Abalado", gatilho: "acerto", resistencia: "von", cd: 14, rodadas: 2 }],
    },
  },
};

const ENCONTROS_TEMA: Record<TemaMasmorra, string[][]> = {
  cripta: [
    ["esqueleto", "esqueleto"], ["esqueleto", "esqueletoArqueiro"],
    ["cultista", "esqueleto"], ["esqueleto", "esqueleto", "esqueletoArqueiro"],
    ["cultista", "cultista"], ["lobo", "esqueleto"],
  ],
  caverna: [
    ["goblin", "goblin", "goblinArqueiro"], ["lobo", "lobo"],
    ["goblin", "lobo"], ["escorpiao"], ["goblin", "goblin", "lobo"],
    ["salteadora", "goblinArqueiro"],
  ],
  ruinas: [
    ["orc", "goblin"], ["salteadora", "arqueiroDeserto"],
    ["orc", "orc"], ["cavaleiro"], ["goblin", "goblinArqueiro", "goblin"],
    ["salteadora", "salteadora"],
  ],
  templo: [
    ["cultista", "cultista"], ["cultista", "esqueleto"],
    ["qareen", "cultista"], ["esqueleto", "esqueleto", "cultista"],
    ["cavaleiro", "cultista"], ["qareen", "salteadora"],
  ],
};

const CHEFOES_TEMA: Record<TemaMasmorra, { modelo: string; nome: string; lacaios: string[] }> = {
  cripta: { modelo: "esqueleto", nome: "Esqueleto Guardião do Túmulo", lacaios: ["esqueleto", "esqueletoArqueiro"] },
  caverna: { modelo: "escorpiao", nome: "Escorpião Gigante da Câmara Profunda", lacaios: ["goblin"] },
  ruinas: { modelo: "orc", nome: "Orc Saqueador, Chefe da Fortaleza", lacaios: ["goblin", "goblinArqueiro"] },
  templo: { modelo: "cultista", nome: "Cultista de Tenebra, Sumo Sacerdote", lacaios: ["cultista", "esqueleto"] },
};

// Armadilhas escondidas: perigo com vínculo ao pisar (motor de efeitos
// ligados dispara sozinho, com resistência e dano). A tela esconde a
// casa até disparar ou ser detectada no Procurar.
const ARMADILHAS: {
  rotulo: string; efeito: string; resistencia: string; cdBase: number;
  dano: [number, number, number]; tipoDano: string; rodadas: number | null;
}[] = [
  { rotulo: "Armadilha de espinhos", efeito: "Sangrando", resistencia: "ref", cdBase: 14, dano: [1, 6, 0], tipoDano: "perfuração", rodadas: 2 },
  { rotulo: "Armadilha de dardos envenenados", efeito: "Envenenado (1d6/rodada)", resistencia: "fort", cdBase: 14, dano: [1, 4, 0], tipoDano: "perfuração", rodadas: 3 },
  { rotulo: "Armadilha de lâmina", efeito: "", resistencia: "ref", cdBase: 15, dano: [2, 6, 0], tipoDano: "corte", rodadas: null },
  { rotulo: "Armadilha de fosso", efeito: "Caído", resistencia: "ref", cdBase: 14, dano: [1, 6, 0], tipoDano: "queda", rodadas: null },
  { rotulo: "Armadilha de chamas", efeito: "Queimando", resistencia: "ref", cdBase: 15, dano: [2, 6, 0], tipoDano: "fogo", rodadas: null },
  { rotulo: "Armadilha de rede", efeito: "Enredado", resistencia: "ref", cdBase: 14, dano: [0, 6, 0], tipoDano: "", rodadas: 3 },
  { rotulo: "Armadilha de gás sonífero", efeito: "Pasmo", resistencia: "von", cdBase: 14, dano: [0, 6, 0], tipoDano: "", rodadas: 2 },
];

const DECOR_TEMA: Record<TemaMasmorra, { parede: string[]; cobertura: string[]; objeto: string[]; dificil: string }> = {
  cripta: {
    parede: ["Sarcófago", "Lápide antiga", "Estátua funerária"],
    cobertura: ["Pilar de pedra", "Sarcófago quebrado"],
    objeto: ["Ânfora funerária", "Velas apagadas", "Caixote de ossos"],
    dificil: "Entulho de ossos",
  },
  caverna: {
    parede: ["Estalagmite", "Formação de rocha"],
    cobertura: ["Cristal grande", "Pedra grande"],
    objeto: ["Cogumelos azuis", "Cristais pequenos", "Saco de provisões"],
    dificil: "Cascalho solto",
  },
  ruinas: {
    parede: ["Ruína de parede", "Estátua quebrada"],
    cobertura: ["Pilar caído", "Caixote reforçado"],
    objeto: ["Barril velho", "Caixote de suprimentos", "Estandarte rasgado"],
    dificil: "Entulho de pedra",
  },
  templo: {
    parede: ["Estátua de ídolo", "Altar lateral"],
    cobertura: ["Pilar do templo", "Brasero de pedra"],
    objeto: ["Ânfora de incenso", "Velas de oferenda", "Prateleira de relíquias"],
    dificil: "Cera e cinzas no chão",
  },
};

// Grades mais densas (reforma visual 2026-12-24): a versão anterior
// espalhava salas pequenas numa grade grande demais — corredores
// longos, salões vazios e um mar de névoa ao redor. Agora as salas
// ficam perto umas das outras e a exploração lê como um lugar só.
const TAMANHOS: Record<TamanhoMasmorra, { w: number; h: number; salas: number; armadilhas: number }> = {
  pequena: { w: 34, h: 24, salas: 6, armadilhas: 2 },
  media: { w: 44, h: 30, salas: 8, armadilhas: 3 },
  grande: { w: 58, h: 40, salas: 11, armadilhas: 5 },
  enorme: { w: 76, h: 52, salas: 15, armadilhas: 7 },
};

export function gerarMasmorra(opcoes: {
  tamanho: TamanhoMasmorra;
  tema: TemaMasmorra;
  nivel: number;
  seed: number;
  nome?: string;
  grupo: { id: string; nome: string; lado: string }[];
}): ResultadoGeracao {
  const { tema } = opcoes;
  const nivel = Math.max(1, Math.min(20, Math.round(opcoes.nivel) || 1));
  const seed = opcoes.seed >>> 0;
  const rng = mulberry32(seed || 1);
  const inteiro = (min: number, max: number) =>
    min + Math.floor(rng() * (max - min + 1));
  const escolher = <T,>(lista: readonly T[]): T =>
    lista[Math.floor(rng() * lista.length) % lista.length] as T;
  const embaralhar = <T,>(lista: T[]): T[] => {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copia[i], copia[j]] = [copia[j] as T, copia[i] as T];
    }
    return copia;
  };

  const base = TAMANHOS[opcoes.tamanho];
  const W = Math.min(96, base.w + inteiro(-3, 4));
  const H = Math.min(64, base.h + inteiro(-2, 3));
  const alvoSalas = base.salas + inteiro(0, 1);

  // --- Salas: retângulos sem sobrepor (respiro de 2 casas) ---------------
  const salasBrutas: SalaBruta[] = [];
  const sobrepoe = (x: number, y: number, w: number, h: number) =>
    salasBrutas.some(
      (s) => x - 2 < s.x + s.w && x + w + 2 > s.x && y - 2 < s.y + s.h && y + h + 2 > s.y,
    );
  const tentarSala = (
    wMin: number, wMax: number, hMin: number, hMax: number,
    xMin: number, xMax: number,
  ): SalaBruta | null => {
    for (let tentativa = 0; tentativa < 220; tentativa++) {
      const w = inteiro(wMin, wMax);
      const h = inteiro(hMin, hMax);
      const x = inteiro(Math.max(2, xMin), Math.max(2, Math.min(xMax, W - w - 2)));
      const y = inteiro(2, Math.max(2, H - h - 2));
      if (sobrepoe(x, y, w, h)) continue;
      const sala: SalaBruta = {
        x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2),
        profundidade: 0, grau: 0,
      };
      salasBrutas.push(sala);
      return sala;
    }
    return null;
  };
  // Entrada acolhedora no lado oeste (não um salão vazio); sala grande
  // no leste (candidata a chefão). Salas comuns menores e legíveis:
  // cada uma cabe na tela perto do grupo, sem chão cinza sobrando.
  const entrada = tentarSala(6, 7, 5, 5, 2, 8) ?? tentarSala(5, 7, 4, 5, 2, W - 10);
  const grande = tentarSala(9, 11, 7, 8, Math.floor(W * 0.55), W - 12);
  let encolher = 0;
  while (salasBrutas.length < alvoSalas && encolher < 4) {
    const sala = tentarSala(
      Math.max(4, 5 - encolher), 8 - encolher,
      Math.max(4, 4 - (encolher > 1 ? 1 : 0)), 6 - encolher,
      2, W - 8,
    );
    if (!sala) encolher += 1;
  }
  if (!entrada || salasBrutas.length < 4) {
    // Grade apertada demais para a seed: o chamador tenta outra seed.
    throw new Error("masmorra-sem-espaco");
  }
  void grande;

  // --- Corredores: MST entre centros + 1–3 laços --------------------------
  const distSalas = (a: SalaBruta, b: SalaBruta) =>
    Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy);
  const arestas: [number, number][] = [];
  const ligadas = new Set<number>([salasBrutas.indexOf(entrada)]);
  while (ligadas.size < salasBrutas.length) {
    let melhor: [number, number] | null = null;
    let melhorDist = Infinity;
    for (const i of ligadas) {
      for (let j = 0; j < salasBrutas.length; j++) {
        if (ligadas.has(j)) continue;
        const d = distSalas(salasBrutas[i] as SalaBruta, salasBrutas[j] as SalaBruta);
        if (d < melhorDist) { melhorDist = d; melhor = [i, j]; }
      }
    }
    if (!melhor) break;
    arestas.push(melhor);
    ligadas.add(melhor[1]);
  }
  const paresPossiveis: [number, number, number][] = [];
  for (let i = 0; i < salasBrutas.length; i++) {
    for (let j = i + 1; j < salasBrutas.length; j++) {
      if (arestas.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) continue;
      paresPossiveis.push([distSalas(salasBrutas[i] as SalaBruta, salasBrutas[j] as SalaBruta), i, j]);
    }
  }
  paresPossiveis.sort((a, b) => a[0] - b[0]);
  const lacos = opcoes.tamanho === "pequena" ? 1 : inteiro(1, 3);
  for (const [, i, j] of paresPossiveis.slice(0, lacos)) arestas.push([i, j]);
  for (const [i, j] of arestas) {
    (salasBrutas[i] as SalaBruta).grau += 1;
    (salasBrutas[j] as SalaBruta).grau += 1;
  }
  // Profundidade (BFS) a partir da entrada: chefão fica no fundo.
  const indiceEntrada = salasBrutas.indexOf(entrada);
  const vizinhosSala = new Map<number, number[]>();
  for (const [i, j] of arestas) {
    vizinhosSala.set(i, [...(vizinhosSala.get(i) ?? []), j]);
    vizinhosSala.set(j, [...(vizinhosSala.get(j) ?? []), i]);
  }
  const filaBfs = [indiceEntrada];
  const visitadas = new Set([indiceEntrada]);
  while (filaBfs.length > 0) {
    const atual = filaBfs.shift() as number;
    for (const vizinho of vizinhosSala.get(atual) ?? []) {
      if (visitadas.has(vizinho)) continue;
      visitadas.add(vizinho);
      (salasBrutas[vizinho] as SalaBruta).profundidade =
        (salasBrutas[atual] as SalaBruta).profundidade + 1;
      filaBfs.push(vizinho);
    }
  }
  const indiceChefao = salasBrutas
    .map((sala, i) => ({ sala, i }))
    .filter(({ i }) => i !== indiceEntrada)
    .sort((a, b) =>
      b.sala.profundidade - a.sala.profundidade ||
      distSalas(b.sala, entrada) - distSalas(a.sala, entrada) ||
      b.sala.w * b.sala.h - a.sala.w * a.sala.h,
    )[0]?.i ?? salasBrutas.length - 1;
  const salaChefaoBruta = salasBrutas[indiceChefao] as SalaBruta;
  // Câmara do chefão precisa caber criatura grande/enorme + lacaios:
  // expande escavando para leste/sul se houver parede livre.
  while (salaChefaoBruta.w < 9) {
    const nx = salaChefaoBruta.x + salaChefaoBruta.w;
    if (nx >= W - 2) break;
    if (salasBrutas.some((s) => s !== salaChefaoBruta &&
      nx >= s.x - 1 && nx < s.x + s.w + 1 &&
      salaChefaoBruta.y < s.y + s.h + 1 && salaChefaoBruta.y + salaChefaoBruta.h > s.y - 1)) break;
    salaChefaoBruta.w += 1;
  }
  while (salaChefaoBruta.h < 7) {
    const ny = salaChefaoBruta.y + salaChefaoBruta.h;
    if (ny >= H - 2) break;
    if (salasBrutas.some((s) => s !== salaChefaoBruta &&
      ny >= s.y - 1 && ny < s.y + s.h + 1 &&
      salaChefaoBruta.x < s.x + s.w + 1 && salaChefaoBruta.x + salaChefaoBruta.w > s.x - 1)) break;
    salaChefaoBruta.h += 1;
  }
  salaChefaoBruta.cx = salaChefaoBruta.x + Math.floor(salaChefaoBruta.w / 2);
  salaChefaoBruta.cy = salaChefaoBruta.y + Math.floor(salaChefaoBruta.h / 2);

  // --- Tipos de sala -------------------------------------------------------
  const tipos = new Map<number, TipoSala>();
  tipos.set(indiceEntrada, "entrada");
  tipos.set(indiceChefao, "chefao");
  const candidatas = embaralhar(
    salasBrutas.map((_, i) => i).filter((i) => !tipos.has(i)),
  );
  const folhas = candidatas.filter((i) => (salasBrutas[i] as SalaBruta).grau <= 1);
  const pegarTipo = (tipo: TipoSala, preferirFolha: boolean): number | null => {
    const lista = preferirFolha && folhas.length > 0 ? folhas : candidatas;
    const indice = lista.find((i) => !tipos.has(i));
    if (indice === undefined) return null;
    tipos.set(indice, tipo);
    return indice;
  };
  // Sala secreta de tesouro: SÓ se for folha (grau <= 1) — porta
  // secreta em sala de passagem travaria o progresso. Sem folha, a
  // sala continua tesouro comum e não há porta secreta nesta geração.
  const indiceTesouroSecreto = pegarTipo("tesouro", true);
  const indiceSecreta =
    indiceTesouroSecreto !== null &&
    (salasBrutas[indiceTesouroSecreto] as SalaBruta).grau <= 1
      ? indiceTesouroSecreto
      : -1;
  pegarTipo("tesouro", true);
  if (opcoes.tamanho !== "pequena" || salasBrutas.length >= 7) {
    pegarTipo("descanso", false);
  }
  pegarTipo("armadilha", false);
  for (const i of candidatas) {
    if (!tipos.has(i)) tipos.set(i, rng() < 0.14 ? "vazia" : "combate");
  }

  const salas: SalaGerada[] = salasBrutas.map((sala, i) => {
    const tipo = tipos.get(i) ?? "combate";
    const nomes = NOMES_SALA[tema][tipo];
    return {
      id: `sala-${i + 1}`,
      nome: nomes[i % nomes.length] as string,
      tipo, x: sala.x, y: sala.y, largura: sala.w, altura: sala.h,
      revelada: i === indiceEntrada, limpa: i === indiceEntrada,
    };
  });
  const salaNaCasa = (x: number, y: number): number => {
    for (let i = 0; i < salasBrutas.length; i++) {
      const s = salasBrutas[i] as SalaBruta;
      if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return i;
    }
    return -1;
  };

  // --- Escavação: salas + corredores em L ---------------------------------
  const chao = new Set<string>();
  const corredor = new Set<string>();
  for (const sala of salasBrutas) {
    for (let y = sala.y; y < sala.y + sala.h; y++) {
      for (let x = sala.x; x < sala.x + sala.w; x++) chao.add(chave(x, y));
    }
  }
  interface CaminhoAresta { de: number; para: number; casas: [number, number][] }
  const caminhosArestas: CaminhoAresta[] = [];
  for (const [i, j] of arestas) {
    const a = salasBrutas[i] as SalaBruta;
    const b = salasBrutas[j] as SalaBruta;
    const casas: [number, number][] = [];
    let x = a.cx;
    let y = a.cy;
    casas.push([x, y]);
    const horizontalPrimeiro = rng() < 0.5;
    const andarX = () => {
      while (x !== b.cx) { x += Math.sign(b.cx - x); casas.push([x, y]); }
    };
    const andarY = () => {
      while (y !== b.cy) { y += Math.sign(b.cy - y); casas.push([x, y]); }
    };
    if (horizontalPrimeiro) { andarX(); andarY(); } else { andarY(); andarX(); }
    // Corredor do chefão com 2 de largura (porta dupla no fim).
    const largura2 = i === indiceChefao || j === indiceChefao;
    for (const [cx, cy] of casas) {
      chao.add(chave(cx, cy));
      if (salaNaCasa(cx, cy) < 0) corredor.add(chave(cx, cy));
      if (largura2) {
        for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < W - 1 && ny < H - 1) {
            chao.add(chave(nx, ny));
            if (salaNaCasa(nx, ny) < 0) corredor.add(chave(nx, ny));
          }
        }
      }
    }
    caminhosArestas.push({ de: i, para: j, casas });
  }

  // --- Portas: na boca de cada sala, sobre o corredor ----------------------
  const portas: PortaGerada[] = [];
  const casasPorta = new Set<string>();
  for (const caminho of caminhosArestas) {
    for (let k = 1; k < caminho.casas.length; k++) {
      const [x, y] = caminho.casas[k] as [number, number];
      const [px, py] = caminho.casas[k - 1] as [number, number];
      const salaAtual = salaNaCasa(x, y);
      const salaAnterior = salaNaCasa(px, py);
      if (salaAtual < 0 || salaAtual === salaAnterior) continue;
      // Porta fica na casa do corredor encostada na sala (fora dela).
      if (salaAnterior >= 0) continue;
      const registrarPorta = (dx: number, dy: number) => {
        const chavePorta = chave(dx, dy);
        if (casasPorta.has(chavePorta) || salaNaCasa(dx, dy) >= 0) return;
        casasPorta.add(chavePorta);
        const ehChefao = salaAtual === indiceChefao;
        const ehSecreta = salaAtual === indiceSecreta;
        portas.push({
          id: `porta-${portas.length + 1}`,
          x: dx, y: dy, salaId: (salas[salaAtual] as SalaGerada).id,
          aberta: false,
          trancada: ehChefao ? rng() < 0.8 : !ehSecreta && rng() < 0.16,
          cd: Math.min(30, (ehChefao ? 17 : 14) + Math.floor(nivel / 3)),
          secreta: ehSecreta, descoberta: !ehSecreta,
        });
      };
      registrarPorta(px, py);
      // Porta dupla no corredor largo do chefão: fecha a casa vizinha.
      if (salaAtual === indiceChefao) {
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
          const nx = px + dx;
          const ny = py + dy;
          if (corredor.has(chave(nx, ny)) && salaNaCasa(nx + (x - px), ny + (y - py)) === salaAtual) {
            registrarPorta(nx, ny);
          }
        }
      }
    }
  }

  // --- Ocupação das casas (grupo, monstros, baús, decoração) ---------------
  const ocupadas = new Set<string>(casasPorta);
  const casasLivresSala = (indice: number): [number, number][] => {
    const sala = salasBrutas[indice] as SalaBruta;
    const livres: [number, number][] = [];
    for (let y = sala.y; y < sala.y + sala.h; y++) {
      for (let x = sala.x; x < sala.x + sala.w; x++) {
        if (!ocupadas.has(chave(x, y))) livres.push([x, y]);
      }
    }
    return embaralhar(livres);
  };
  const ocuparPegada = (x: number, y: number, pegada: number) => {
    for (let dy = 0; dy < pegada; dy++) {
      for (let dx = 0; dx < pegada; dx++) ocupadas.add(chave(x + dx, y + dy));
    }
  };
  const pegadaModelo = (modelo: ModeloMonstro) =>
    modelo.tamanho === "enorme" ? 3 : modelo.tamanho === "grande" ? 2 : 1;

  // Grupo na entrada, perto da parede oeste.
  const posicoesGrupo: { id: string; x: number; y: number }[] = [];
  const livresEntrada = casasLivresSala(indiceEntrada)
    .sort((a, b) => a[0] - b[0] || Math.abs(a[1] - entrada.cy) - Math.abs(b[1] - entrada.cy));
  opcoes.grupo.forEach((membro, i) => {
    const casa = livresEntrada[i] ?? [entrada.cx, entrada.cy];
    posicoesGrupo.push({ id: membro.id, x: casa[0], y: casa[1] });
    ocupadas.add(chave(casa[0], casa[1]));
  });

  // --- Baús e tesouro -------------------------------------------------------
  const baus: BauGerado[] = [];
  const itemTesouro = (
    id: string, nome: string, quantidade: number, descricao: string,
    icone: string, efeito: string, dados: [number, number, number],
    efeitos: Record<string, unknown>[] = [],
  ): Record<string, unknown> => ({
    id, nome, quantidade, descricao, icone, efeito, dados,
    alcance: 1, condicao: "", efeitos, area: null,
  });
  const gerarTesouro = (grande: boolean): { tesouro: string[]; itens: Record<string, unknown>[] } => {
    const tesouro: string[] = [];
    const itens: Record<string, unknown>[] = [];
    const moedas = inteiro(2, 6) * nivel * (grande ? 4 : 1) + inteiro(5, 40);
    tesouro.push(`${moedas} moedas de ouro (T$)`);
    itens.push(itemTesouro(
      "moedas-de-ouro", "Moedas de ouro (T$)", Math.min(99, moedas),
      "Tesouro coletado na masmorra — o mestre atualiza o Painel.", "moedas", "texto", [0, 6, 0],
    ));
    if (moedas > 99) {
      itens.push(itemTesouro(
        "saco-de-moedas", "Saco de moedas de ouro",
        Math.ceil((moedas - 99) / 99),
        `Restante do tesouro (${moedas} T$ no total) — o mestre atualiza o Painel.`,
        "saco", "texto", [0, 6, 0],
      ));
    }
    const sorteios = grande ? inteiro(2, 3) : inteiro(1, 2);
    for (let s = 0; s < sorteios; s++) {
      const sorte = rng();
      if (sorte < 0.34) {
        tesouro.push("Poção de cura");
        itens.push(itemTesouro(
          "pocao-de-cura", "Poção de cura", 1,
          "Recupera 2d6+2 PV de quem bebe (ação padrão).", "pocao", "cura", [2, 6, 2],
        ));
      } else if (sorte < 0.5) {
        tesouro.push("Antídoto");
        itens.push(itemTesouro(
          "antidoto", "Antídoto", 1,
          "Remove Envenenado de quem usa.", "pocao-verde", "buff", [0, 6, 0],
          [{ efeito: "−Envenenado", gatilho: "uso" }],
        ));
      } else if (sorte < 0.64) {
        tesouro.push("Flechas de fogo ×5");
        itens.push(itemTesouro(
          "flechas-de-fogo", "Flechas de fogo", 5,
          "Com arco (flecha de fogo): +1d6 de fogo e aplica Queimando 🔥 ao acertar.",
          "fogo", "texto", [0, 6, 0],
        ));
      } else if (sorte < 0.8) {
        const gema = escolher(["Rubi pequeno", "Esmeralda rachada", "Safira antiga", "Âmbar com inseto"]);
        tesouro.push(gema);
        itens.push(itemTesouro(
          `gema-${baus.length}-${s}`, gema, 1,
          "Gema valiosa para vender na cidade — o mestre avalia no Painel.",
          "gema", "texto", [0, 6, 0],
        ));
      } else {
        const reliquia = escolher([
          "Anel de prata antiga", "Amuleto de osso entalhado",
          "Cálice de latão cerimonial", "Mapa parcial da região",
          "Chave de bronze sem fechadura conhecida",
        ]);
        tesouro.push(reliquia);
        itens.push(itemTesouro(
          `reliquia-${baus.length}-${s}`, reliquia, 1,
          "Achado da masmorra — o mestre decide o valor/uso na história.",
          "anel", "texto", [0, 6, 0],
        ));
      }
    }
    return { tesouro, itens };
  };
  const colocarBau = (indiceSala: number, grande: boolean, comChave = false) => {
    const livres = casasLivresSala(indiceSala);
    if (livres.length === 0) return;
    const sala = salasBrutas[indiceSala] as SalaBruta;
    // Baú encostado na parede, longe do centro da sala.
    const casa = livres.sort((a, b) =>
      (Math.min(b[0] - sala.x, sala.x + sala.w - 1 - b[0], b[1] - sala.y, sala.y + sala.h - 1 - b[1])) -
      (Math.min(a[0] - sala.x, sala.x + sala.w - 1 - a[0], a[1] - sala.y, sala.y + sala.h - 1 - a[1])),
    )[0] as [number, number];
    ocupadas.add(chave(casa[0], casa[1]));
    const { tesouro, itens } = gerarTesouro(grande);
    if (comChave) {
      tesouro.push("Chave pesada da câmara do chefão");
      itens.push(itemTesouro(
        "chave-do-chefao", "Chave do chefão", 1,
        "Abre a porta trancada da câmara do chefão.", "chave", "texto", [0, 6, 0],
      ));
    }
    const armadilhado = rng() < (grande ? 0.45 : 0.3);
    baus.push({
      id: `bau-${baus.length + 1}`, x: casa[0], y: casa[1],
      salaId: (salas[indiceSala] as SalaGerada).id,
      aberto: false, trancado: grande || rng() < 0.35,
      cd: Math.min(30, 14 + Math.floor(nivel / 3)),
      armadilha: armadilhado
        ? escolher(["dardo envenenado", "agulha com veneno", "lâmina na tampa", "gás sonífero"])
        : "",
      armadilhaDetectada: false, armadilhaDesarmada: false,
      tesouro, itens,
    });
  };
  const portaChefaoTrancada = portas.some(
    (p) => p.salaId === (salas[indiceChefao] as SalaGerada).id && p.trancada,
  );
  let chaveColocada = false;
  salasBrutas.forEach((_, i) => {
    const tipo = tipos.get(i);
    if (tipo === "tesouro") {
      const comChave = portaChefaoTrancada && !chaveColocada && i !== indiceSecreta;
      colocarBau(i, i === indiceSecreta, comChave);
      if (comChave) chaveColocada = true;
      if (rng() < 0.4) colocarBau(i, false);
    } else if (tipo === "combate" && rng() < 0.32) {
      const comChave = portaChefaoTrancada && !chaveColocada;
      colocarBau(i, false, comChave);
      if (comChave) chaveColocada = true;
    } else if (tipo === "armadilha") {
      colocarBau(i, false);
    } else if (tipo === "chefao") {
      colocarBau(i, true);
    } else if (tipo === "descanso" && rng() < 0.5) {
      colocarBau(i, false);
    }
  });
  if (portaChefaoTrancada && !chaveColocada) {
    // Sem baú antes do chefão: a chave fica numa sala de combate próxima.
    const candidata = salasBrutas
      .map((sala, i) => ({ sala, i }))
      .filter(({ i }) => tipos.get(i) === "combate" || tipos.get(i) === "vazia")
      .sort((a, b) => a.sala.profundidade - b.sala.profundidade)[0];
    if (candidata) colocarBau(candidata.i, false, true);
  }

  // --- Monstros dormentes nas salas ----------------------------------------
  const inimigos: Record<string, unknown>[] = [];
  let chefaoId: string | null = null;
  const montarMonstro = (
    modelo: ModeloMonstro, nome: string, indiceSala: number,
    x: number, y: number, ehChefao: boolean,
  ): Record<string, unknown> => {
    const escala = ehChefao ? 2.2 : 1;
    const pvMax = Math.round((modelo.pvBase + modelo.pvNivel * nivel) * escala);
    const bonusNivel = Math.floor((nivel - 1) / 2);
    const id = `masmorra-${indiceSala + 1}-${inimigos.length + 1}`;
    if (ehChefao) chefaoId = id;
    const habilidade = modelo.habilidade
      ? [{
          ...modelo.habilidade,
          ataque: (modelo.habilidade.ataque as number) + bonusNivel + (ehChefao ? 2 : 0),
          cd: 13 + Math.floor(nivel / 2) + (ehChefao ? 2 : 0),
          custoPm: modelo.habilidade.custoPm ?? 1,
        }]
      : [];
    return {
      id, nome, icone: modelo.icone, lado: "inimigo", x, y,
      pv: pvMax, pvMax, pm: ehChefao ? 10 : 4, pmMax: ehChefao ? 10 : 4,
      defesa: modelo.defesa + bonusNivel + (ehChefao ? 2 : 0),
      movimento: modelo.movimento,
      iniciativa: inteiro(1, 20) + modelo.iniciativa,
      fort: modelo.fort + bonusNivel, ref: modelo.ref + bonusNivel,
      von: modelo.von + bonusNivel,
      classe: ehChefao ? `${modelo.classe} — chefão da masmorra` : modelo.classe,
      armadura: "", nivel: ehChefao ? nivel + 2 : nivel,
      atributos: { for: 2, des: 2, con: 2, int: 0, sab: 1, car: 0 },
      pericias: "", condicoes: [],
      armas: [{
        nome: modelo.arma, descricao: "", icone: "",
        ataque: modelo.ataque + bonusNivel + (ehChefao ? 2 : 0),
        dano: [
          modelo.dano[0] + (ehChefao ? 1 : 0), modelo.dano[1],
          modelo.dano[2] + bonusNivel,
        ],
        alcance: modelo.alcance,
        criticoMargem: 20, criticoMult: 2, efeitos: [], area: null,
      }],
      armaAtual: 0, habilidades: habilidade, comportamento: "normal",
      tamanho: ehChefao && modelo.tamanho === "medio" ? "grande" : modelo.tamanho,
      tokenTipo: modelo.tokenTipo, aparencia: modelo.aparencia,
      retrato: "", spriteFolha: "", cutin: "",
      situacao: "presente", salaId: (salas[indiceSala] as SalaGerada).id,
      direcao: "oeste",
    };
  };
  const posicionarMonstro = (
    modelo: ModeloMonstro, indiceSala: number, ehChefao: boolean,
  ): [number, number] | null => {
    const pegada = ehChefao && modelo.tamanho === "medio" ? 2 : pegadaModelo(modelo);
    const sala = salasBrutas[indiceSala] as SalaBruta;
    const candidatas: [number, number][] = [];
    for (let y = sala.y; y + pegada <= sala.y + sala.h; y++) {
      for (let x = sala.x; x + pegada <= sala.x + sala.w; x++) {
        let livre = true;
        for (let dy = 0; dy < pegada && livre; dy++) {
          for (let dx = 0; dx < pegada && livre; dx++) {
            if (ocupadas.has(chave(x + dx, y + dy))) livre = false;
          }
        }
        if (livre) candidatas.push([x, y]);
      }
    }
    if (candidatas.length === 0) return null;
    const casa = ehChefao
      ? candidatas.sort((a, b) =>
          (Math.abs(a[0] - sala.cx) + Math.abs(a[1] - sala.cy)) -
          (Math.abs(b[0] - sala.cx) + Math.abs(b[1] - sala.cy)))[0] as [number, number]
      : escolher(candidatas);
    ocuparPegada(casa[0], casa[1], pegada);
    return casa;
  };
  salasBrutas.forEach((sala, i) => {
    const tipo = tipos.get(i);
    if (tipo === "chefao") {
      const chefe = CHEFOES_TEMA[tema];
      const modelo = MODELOS[chefe.modelo] as ModeloMonstro;
      const casa = posicionarMonstro(modelo, i, true);
      if (casa) inimigos.push(montarMonstro(modelo, chefe.nome, i, casa[0], casa[1], true));
      for (const lacaio of chefe.lacaios) {
        const modeloLacaio = MODELOS[lacaio] as ModeloMonstro;
        const casaLacaio = posicionarMonstro(modeloLacaio, i, false);
        if (casaLacaio) {
          inimigos.push(montarMonstro(modeloLacaio, modeloLacaio.nome, i, casaLacaio[0], casaLacaio[1], false));
        }
      }
      return;
    }
    if (tipo !== "combate" && tipo !== "tesouro" && tipo !== "armadilha") return;
    // Tesouro/armadilha às vezes têm guardião; combate sempre tem encontro.
    if (tipo !== "combate" && rng() < 0.45) return;
    const encontro = escolher(ENCONTROS_TEMA[tema]);
    const profundidadeExtra = sala.profundidade >= 3 && rng() < 0.4 ? 1 : 0;
    const grupo = [...encontro];
    if (profundidadeExtra > 0) grupo.push(escolher(encontro));
    const contagem = new Map<string, number>();
    for (const chaveModelo of grupo.slice(0, 4)) {
      const modelo = MODELOS[chaveModelo] as ModeloMonstro;
      const casa = posicionarMonstro(modelo, i, false);
      if (!casa) continue;
      const n = (contagem.get(modelo.nome) ?? 0) + 1;
      contagem.set(modelo.nome, n);
      const nome = grupo.filter((g) => g === chaveModelo).length > 1
        ? `${modelo.nome} ${n}` : modelo.nome;
      inimigos.push(montarMonstro(modelo, nome, i, casa[0], casa[1], false));
    }
  });

  // --- Armadilhas escondidas -----------------------------------------------
  const perigo: CelulaGerada[] = [];
  const casasArmadilha = new Set<string>();
  const colocarArmadilha = (x: number, y: number) => {
    const k = chave(x, y);
    if (casasArmadilha.has(k) || ocupadas.has(k) || casasPorta.has(k)) return false;
    casasArmadilha.add(k);
    const armadilha = escolher(ARMADILHAS);
    const escalaDano = nivel >= 7 ? 1 : 0;
    perigo.push({
      x, y, rotulo: armadilha.rotulo,
      efeitos: [{
        efeito: armadilha.efeito, gatilho: "pisar",
        resistencia: armadilha.resistencia,
        cd: Math.min(28, armadilha.cdBase + Math.floor(nivel / 3)),
        rodadas: armadilha.rodadas,
        alvo: "alvo",
        dano: armadilha.dano[0] > 0
          ? [armadilha.dano[0] + escalaDano, armadilha.dano[1], armadilha.dano[2]]
          : null,
        tipoDano: armadilha.tipoDano,
      }],
    });
    return true;
  };
  // Nos corredores, longe da entrada e espaçadas.
  const corredoresLivres = embaralhar([...corredor]
    .map((k) => k.split(",").map(Number) as [number, number])
    .filter(([x, y]) =>
      !ocupadas.has(chave(x, y)) &&
      Math.abs(x - entrada.cx) + Math.abs(y - entrada.cy) > 5));
  let colocadas = 0;
  for (const [x, y] of corredoresLivres) {
    if (colocadas >= base.armadilhas) break;
    const pertoDeOutra = [...casasArmadilha].some((k) => {
      const [ax, ay] = k.split(",").map(Number) as [number, number];
      return Math.abs(ax - x) + Math.abs(ay - y) < 4;
    });
    if (pertoDeOutra) continue;
    if (colocarArmadilha(x, y)) colocadas += 1;
  }
  // Sala de armadilha: 2–3 no chão da sala (baú de isca no fundo).
  salasBrutas.forEach((_, i) => {
    if (tipos.get(i) !== "armadilha") return;
    for (const [x, y] of casasLivresSala(i).slice(0, 6)) {
      if (colocadas >= base.armadilhas + 3) break;
      if (colocarArmadilha(x, y)) colocadas += 1;
      if (perigo.length >= base.armadilhas + 2) break;
    }
  });

  // --- Decoração, cobertura, terreno difícil, água, elevação ---------------
  const decor = DECOR_TEMA[tema];
  const paredes: CelulaGerada[] = [];
  const cobertura: CelulaGerada[] = [];
  const dificil: CelulaGerada[] = [];
  const objetos: CelulaGerada[] = [];
  const agua: CelulaGerada[] = [];
  const elevacao: (CelulaGerada & { nivel: number })[] = [];
  const terrenos: CelulaGerada[] = [];
  const tiles: { x: number; y: number; tile: string }[] = [];
  const rotuloParede = tema === "caverna" ? "Parede de rocha"
    : tema === "templo" ? "Parede do templo"
    : tema === "ruinas" ? "Parede em ruínas" : "Parede de pedra";

  salasBrutas.forEach((sala, i) => {
    const tipo = tipos.get(i);
    const livres = casasLivresSala(i);
    const encostadas = livres.filter(([x, y]) =>
      x === sala.x || y === sala.y || x === sala.x + sala.w - 1 || y === sala.y + sala.h - 1);
    const miolo = livres.filter(([x, y]) =>
      x > sala.x && y > sala.y && x < sala.x + sala.w - 1 && y < sala.y + sala.h - 1);
    // Objetos sólidos encostados na parede (bloqueiam a casa) — poucos
    // e com intenção: a entrada ganha escadaria e um marco do tema em
    // vez de entulho aleatório; o resto, 1–2 peças por sala.
    const solidos = tipo === "entrada" ? inteiro(1, 2) : inteiro(1, 2);
    for (const [x, y] of encostadas.slice(0, solidos)) {
      if (ocupadas.has(chave(x, y))) continue;
      ocupadas.add(chave(x, y));
      paredes.push({ x, y, rotulo: escolher(decor.parede) });
    }
    // Cobertura no miolo (pilar/caixote: +4 Defesa, não bloqueia).
    for (const [x, y] of embaralhar(miolo).slice(0, tipo === "combate" || tipo === "chefao" ? inteiro(1, 2) : inteiro(0, 1))) {
      if (ocupadas.has(chave(x, y))) continue;
      ocupadas.add(chave(x, y));
      cobertura.push({ x, y, rotulo: escolher(decor.cobertura) });
    }
    // Objeto interativo/ambiente encostado (velas, ânfora, caixote...).
    for (const [x, y] of embaralhar(encostadas).slice(0, tipo === "entrada" ? 1 : inteiro(0, 2))) {
      if (ocupadas.has(chave(x, y))) continue;
      ocupadas.add(chave(x, y));
      objetos.push({ x, y, rotulo: escolher(decor.objeto) });
    }
    if (tipo === "entrada") {
      // Escadaria de descida na parede oeste + tapete gasto no centro:
      // a primeira tela já conta "você desceu para a masmorra".
      const escada = ([sala.y, sala.y + sala.h - 1, sala.cy] as number[])
        .map((y): [number, number] => [sala.x, y])
        .find(([x, y]) => !ocupadas.has(chave(x, y)));
      if (escada) {
        ocupadas.add(chave(escada[0], escada[1]));
        objetos.push({ x: escada[0], y: escada[1], rotulo: "Escadaria de pedra" });
        tiles.push({ x: escada[0], y: escada[1], tile: "escada" });
      }
      for (let x = sala.x + 1; x < sala.x + sala.w - 1; x++) {
        if (!casasArmadilha.has(chave(x, sala.cy))) {
          terrenos.push({ x, y: sala.cy, rotulo: "Tapete gasto" });
        }
      }
    }
    if (tipo === "tesouro") {
      // Tapete sob o baú + velas: a sala do tesouro se reconhece.
      for (let y = sala.y + 1; y < sala.y + sala.h - 1; y++) {
        for (let x = sala.x + 1; x < sala.x + sala.w - 1; x++) {
          if (!casasArmadilha.has(chave(x, y))) {
            terrenos.push({ x, y, rotulo: "Tapete cerimonial" });
          }
        }
      }
    }
    if (tipo === "descanso") {
      const fogueira = embaralhar(miolo).find(([x, y]) => !ocupadas.has(chave(x, y)));
      if (fogueira) {
        ocupadas.add(chave(fogueira[0], fogueira[1]));
        objetos.push({ x: fogueira[0], y: fogueira[1], rotulo: "Fogueira do acampamento" });
        tiles.push({ x: fogueira[0], y: fogueira[1], tile: "lareira" });
      }
    }
    if (tipo === "chefao") {
      // Plataforma do chefão (+1) e tapete cerimonial.
      for (let y = sala.y + 1; y < sala.y + sala.h - 1; y++) {
        for (let x = sala.x + 1; x < sala.x + sala.w - 1; x++) {
          if (Math.abs(x - sala.cx) + Math.abs(y - sala.cy) <= 2) {
            elevacao.push({ x, y, rotulo: "Plataforma do chefão", nivel: 1 });
          }
          if (!casasArmadilha.has(chave(x, y))) {
            terrenos.push({ x, y, rotulo: tema === "caverna" ? "Chão de pedra lisa" : "Tapete cerimonial" });
          }
        }
      }
    }
    if ((tema === "caverna" || tema === "ruinas") && (tipo === "vazia" || tipo === "combate") && rng() < 0.3) {
      for (const [x, y] of embaralhar(miolo).slice(0, inteiro(2, 5))) {
        if (ocupadas.has(chave(x, y)) || casasArmadilha.has(chave(x, y))) continue;
        agua.push({ x, y, rotulo: tema === "caverna" ? "Lago subterrâneo" : "Poça de água da chuva" });
      }
    }
    // Terreno difícil é exceção com leitura (entulho/cascalho), nunca
    // poluição: nada na entrada/descanso/tesouro e no máximo 2 casas.
    if (
      tipo !== "entrada" && tipo !== "descanso" && tipo !== "tesouro" &&
      rng() < 0.4
    ) {
      for (const [x, y] of embaralhar(livres).slice(0, inteiro(1, 2))) {
        if (ocupadas.has(chave(x, y)) || casasArmadilha.has(chave(x, y))) continue;
        dificil.push({ x, y, rotulo: decor.dificil });
      }
    }
    // Tochas na parede NORTE da sala, espaçadas (tile sobre a parede
    // vizinha): luz quente legível, sem tocha flutuando em qualquer
    // parede nem duas coladas. Entrada e chefão ganham o par.
    const paredeNorte: [number, number][] = [];
    for (let x = sala.x; x < sala.x + sala.w; x++) {
      if (!chao.has(chave(x, sala.y - 1))) paredeNorte.push([x, sala.y - 1]);
    }
    const quantasTochas = tipo === "entrada" || tipo === "chefao" ? 2 : 1;
    const candidatasTocha = paredeNorte.filter(
      ([x]) => x > sala.x && x < sala.x + sala.w - 1,
    );
    const escolhidasTocha = quantasTochas === 2 && candidatasTocha.length >= 3
      ? [
          candidatasTocha[Math.floor(candidatasTocha.length / 4)] as [number, number],
          candidatasTocha[Math.floor((candidatasTocha.length * 3) / 4)] as [number, number],
        ]
      : candidatasTocha.slice(
          Math.floor(candidatasTocha.length / 2),
          Math.floor(candidatasTocha.length / 2) + 1,
        );
    for (const [tx, ty] of escolhidasTocha) {
      if (!tiles.some((t) => t.x === tx && t.y === ty)) {
        tiles.push({ x: tx, y: ty, tile: "tocha" });
      }
    }
  });
  // Tocha ocasional no corredor (parede vizinha de cruzamento/curva):
  // o caminho entre salas também tem luz e referência visual.
  {
    const casasCorredor = [...corredor]
      .map((k) => k.split(",").map(Number) as [number, number])
      .filter(([x, y]) => !casasPorta.has(chave(x, y)));
    let tochasCorredor = 0;
    for (const [x, y] of embaralhar(casasCorredor)) {
      if (tochasCorredor >= Math.max(2, Math.floor(base.salas / 2))) break;
      const vizinhas: [number, number][] = [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]];
      const paredeVizinha = vizinhas.find(([vx, vy]) =>
        vx >= 0 && vy >= 0 && vx < W && vy < H && !chao.has(chave(vx, vy)) &&
        !tiles.some((t) => t.x === vx && t.y === vy));
      if (!paredeVizinha) continue;
      const pertoDeOutra = tiles.some(
        (t) => t.tile === "tocha" &&
          Math.abs(t.x - paredeVizinha[0]) + Math.abs(t.y - paredeVizinha[1]) < 6,
      );
      if (pertoDeOutra) continue;
      tiles.push({ x: paredeVizinha[0], y: paredeVizinha[1], tile: "tocha" });
      tochasCorredor += 1;
    }
  }
  // Corredor com caminho de pedra (autotile conectado), sem cobrir
  // armadilha/porta.
  for (const k of corredor) {
    if (casasArmadilha.has(k) || casasPorta.has(k)) continue;
    const [x, y] = k.split(",").map(Number) as [number, number];
    terrenos.push({ x, y, rotulo: "Caminho de pedra" });
  }
  // Portas e baús são parede até abrir (bloqueiam movimento e visão).
  for (const porta of portas) {
    paredes.push({
      x: porta.x, y: porta.y,
      rotulo: porta.secreta && !porta.descoberta ? rotuloParede : "Porta",
    });
    if (!porta.secreta) tiles.push({ x: porta.x, y: porta.y, tile: "porta" });
  }
  for (const bau of baus) {
    paredes.push({ x: bau.x, y: bau.y, rotulo: "Baú do tesouro" });
    tiles.push({ x: bau.x, y: bau.y, tile: "bau" });
  }
  // Todo o resto é parede maciça (a névoa esconde o desenho).
  const casasParede = new Set(paredes.map((p) => chave(p.x, p.y)));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = chave(x, y);
      if (!chao.has(k) && !casasParede.has(k)) {
        paredes.push({ x, y, rotulo: rotuloParede });
      }
    }
  }

  const nome = (opcoes.nome ?? "").trim() || escolher(NOMES_MASMORRA[tema]);
  const explorado: string[] = [];
  for (let y = entrada.y; y < entrada.y + entrada.h; y++) {
    for (let x = entrada.x; x < entrada.x + entrada.w; x++) explorado.push(chave(x, y));
  }
  return {
    nome,
    cenario: tema,
    // Luz de tocha (fraca) em vez de breu total: a masmorra é escura e
    // elegante, mas legível — sem a condição Escuridão Total punindo
    // quem só está explorando. Ruínas são a céu aberto.
    luz: tema === "ruinas" ? "clara" : "fraca",
    descricao:
      `Exploração de ${nome}: o grupo desce pela escadaria da entrada, ` +
      "à luz das tochas, e o resto está oculto atrás das portas — salas, " +
      "armadilhas, baús e o chefão só aparecem quando forem descobertos.",
    mapa: {
      largura: W, altura: H, paredes, cobertura, dificil, elevacao,
      perigo, agua, objetos, terrenos, tiles,
      rotulos: [{ x: entrada.x + 1, y: entrada.y, texto: "Entrada" }],
    },
    masmorra: {
      ativa: true, nome, tema, tamanho: opcoes.tamanho, nivel, seed,
      salas, portas, baus, explorado, detectadas: [],
      chefaoId, concluida: false,
    },
    inimigos,
    posicoesGrupo,
    salaEntradaId: (salas[indiceEntrada] as SalaGerada).id,
  };
}
