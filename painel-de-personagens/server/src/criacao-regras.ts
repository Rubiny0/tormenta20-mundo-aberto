// Regras de criação de personagem de Tormenta 20 compartilhadas pela tela
// e pelo servidor. A tela usa o resumo para mostrar contadores e bloquear
// escolhas ilegais enquanto o jogador monta a ficha; o servidor monta o
// plano completo de novo, a partir dos catálogos, antes de gravar qualquer
// linha. Assim, atributo/perícia/poder/magia/item inicial não entra por um
// caminho e é barrado por outro.
//
// Base conferida no Livro Básico Jogo do Ano, Cap. 1 (criação, pp. 14–17),
// nas regras de classe/origem e no equipamento inicial (p. 140). Os
// catálogos de suplemento continuam vindo de lib_Completa; onde o arquivo
// resume uma escolha do livro de forma ambígua (ex.: perícia fixa “Luta ou
// Pontaria”), a correção fica explícita nas tabelas abaixo.

export const ATRIBUTOS_CRIACAO = [
  { chave: "forca", nome: "Força", sigla: "FOR" },
  { chave: "destreza", nome: "Destreza", sigla: "DES" },
  { chave: "constituicao", nome: "Constituição", sigla: "CON" },
  { chave: "inteligencia", nome: "Inteligência", sigla: "INT" },
  { chave: "sabedoria", nome: "Sabedoria", sigla: "SAB" },
  { chave: "carisma", nome: "Carisma", sigla: "CAR" },
] as const;

export type ChaveAtributo = (typeof ATRIBUTOS_CRIACAO)[number]["chave"];
export type AtributosCriacao = Record<ChaveAtributo, number>;

export const CUSTO_ATRIBUTO_BASE: Record<number, number> = {
  [-1]: -1, 0: 0, 1: 1, 2: 2, 3: 4, 4: 7,
};
export const PONTOS_ATRIBUTOS_CRIACAO = 10;

export function custoAtributoBase(valor: number): number {
  return CUSTO_ATRIBUTO_BASE[valor] ?? Number.POSITIVE_INFINITY;
}
export function pontosGastosAtributos(base: AtributosCriacao): number {
  return ATRIBUTOS_CRIACAO.reduce((soma, a) => soma + custoAtributoBase(base[a.chave]), 0);
}

export const OFICIOS_CRIACAO = [
  "Alfaiate", "Alquimia", "Armeiro", "Artesanato", "Culinária", "Escriba",
  "Engenhoqueiro", "Fazendeiro", "Minerador",
];

const PERICIAS_BASE: { nome: string; atributo: string }[] = [
  { nome: "Acrobacia", atributo: "DES" }, { nome: "Adestramento", atributo: "CAR" },
  { nome: "Atletismo", atributo: "FOR" }, { nome: "Atuação", atributo: "CAR" },
  { nome: "Cavalgar", atributo: "DES" }, { nome: "Conhecimento", atributo: "INT" },
  { nome: "Cura", atributo: "SAB" }, { nome: "Diplomacia", atributo: "CAR" },
  { nome: "Enganação", atributo: "CAR" }, { nome: "Fortitude", atributo: "CON" },
  { nome: "Furtividade", atributo: "DES" }, { nome: "Guerra", atributo: "INT" },
  { nome: "Iniciativa", atributo: "DES" }, { nome: "Intimidação", atributo: "CAR" },
  { nome: "Intuição", atributo: "SAB" }, { nome: "Investigação", atributo: "INT" },
  { nome: "Jogatina", atributo: "CAR" }, { nome: "Ladinagem", atributo: "DES" },
  { nome: "Luta", atributo: "FOR" }, { nome: "Misticismo", atributo: "INT" },
  { nome: "Nobreza", atributo: "INT" },
  ...OFICIOS_CRIACAO.map((oficio) => ({ nome: `Ofício (${oficio})`, atributo: "INT" })),
  { nome: "Percepção", atributo: "SAB" }, { nome: "Pilotagem", atributo: "DES" },
  { nome: "Pontaria", atributo: "DES" }, { nome: "Reflexos", atributo: "DES" },
  { nome: "Religião", atributo: "SAB" }, { nome: "Sobrevivência", atributo: "SAB" },
  { nome: "Vontade", atributo: "SAB" },
];
export const PERICIAS_CRIACAO = PERICIAS_BASE;

export function normalizarTexto(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function normalizarPericia(nome: string): string {
  const limpo = nome.trim().replace(/\s+/g, " ");
  const n = normalizarTexto(limpo);
  if (n === "jogo") return "Jogatina";
  const oficio = limpo.match(/^Ofício\s*(?:\((.+)\)|\s+(.+))$/i);
  if (oficio) {
    const especialidadeBruta = (oficio[1] ?? oficio[2] ?? "").trim();
    const especialidade = OFICIOS_CRIACAO.find(
      (o) => normalizarTexto(o) === normalizarTexto(especialidadeBruta),
    ) ?? especialidadeBruta.replace(/^./, (c) => c.toUpperCase());
    return `Ofício (${especialidade})`;
  }
  return PERICIAS_BASE.find((p) => normalizarTexto(p.nome) === n)?.nome ?? limpo;
}

export function atributoDaPericia(nome: string): string {
  return PERICIAS_BASE.find((p) => p.nome === normalizarPericia(nome))?.atributo ?? "INT";
}

export function periciaValida(nome: string): boolean {
  return PERICIAS_BASE.some((p) => p.nome === normalizarPericia(nome));
}

/** Uma lista com “Ofício” libera qualquer especialização de Ofício. */
export function periciaNaLista(nome: string, lista: string[]): boolean {
  const pericia = normalizarPericia(nome);
  return lista.some((item) => {
    if (normalizarTexto(item) === "oficio") return pericia.startsWith("Ofício (");
    return normalizarPericia(item) === pericia;
  });
}

export interface PoderCatalogoCriacao {
  nome: string;
  texto: string;
  modificadores: string[];
}
export interface HabilidadeCatalogoCriacao {
  nivel?: number;
  titulo: string;
  escolha: boolean;
  nEscolha: number;
  pericias: string[];
  poderes: PoderCatalogoCriacao[];
}
export interface RacaCatalogoCriacao {
  nome: string;
  alias: string;
  publicacao: string;
  deslocamento: string;
  tamanho: string;
  modificadores: { atributo: string; valor: string }[];
  habilidades: HabilidadeCatalogoCriacao[];
  ataques?: { nome: string; dano: string; critico: string; texto: string }[];
}
export interface ClasseCatalogoCriacao {
  nome: string;
  texto: string;
  vidaBase: number;
  manaBase: number;
  numeroPericias: number;
  pericias: string[];
  periciasTreinadas: string[];
  habilidadeMagica: {
    ativo: boolean; atributo: string; lista: string; escolas: number;
    circuloMaximo: number; magiasIniciais: number; porNivel: string;
  };
  listaHabilidades: HabilidadeCatalogoCriacao[];
}
export interface OrigemCatalogoCriacao {
  nome: string;
  publicacao: string;
  pericias: string[];
  poderes: string[];
  poderUnico: string;
  poderUnicoModificadores: string[];
  pacote: {
    titulo: string; tibar: number;
    itens: { nome: string; quantidade: number; volume: number; texto: string }[];
  };
}
export interface DivindadeCatalogoCriacao {
  nome: string; titulo: string; categoria: string; dominios: string;
  obrigacoes: string; poderesConcedidos: string[];
}
export interface PoderGeralCatalogoCriacao {
  nome: string; grupo: string; preRequisitos: string;
  tipo?: string; publicacao?: string; unico?: boolean;
  modificadores?: string[]; texto?: string;
}
export interface MagiaCatalogoCriacao {
  nome: string; grupo: string; circulo: number; escola: string;
  execucao: string; alcance: string; alvo: string; area: string;
  duracao: string; resistencia: string; publicacao: string;
  aprimoramentos: { custo: number; descricao: string }[];
}
export interface DadosRegrasCriacao {
  racas: RacaCatalogoCriacao[];
  classes: ClasseCatalogoCriacao[];
  origens: OrigemCatalogoCriacao[];
  divindades: DivindadeCatalogoCriacao[];
  poderes: PoderGeralCatalogoCriacao[];
  poderesGerais: PoderGeralCatalogoCriacao[];
  magias: MagiaCatalogoCriacao[];
  escolasMagia?: string[];
}

export type CategoriaItemCriacao =
  | "arma" | "armadura" | "escudo" | "consumivel" | "equipamento" | "item" | "tesouro";
export interface ItemCatalogoCriacao {
  chave: string;
  nome: string;
  categoria: CategoriaItemCriacao;
  grupo: string;
  fonte: string;
  proficiencia: string;
  empunhadura: string;
  dano: string;
  critico: string;
  alcance: string;
  tipoDano: string;
  defesa: number | null;
  penalidade: number | null;
  precoT: number | null;
  espacos: number;
  quantidadePadrao: number;
  propriedades: string;
  descricao: string;
}

export type ModoPericiaRaca =
  | "duas-pericias" | "pericia-e-poder" | "uma-pericia" | "poder" | "nenhuma";

export interface EntradaCriacaoPersonagem {
  nome: string;
  papel: "principal" | "aliado";
  // Escolha obrigatória na criação: "Masculino", "Feminino" ou texto
  // livre. Entra na ficha e no molde da arte (retrato e sprite).
  sexo: string;
  raca: string;
  classe: string;
  origem: string;
  devocao: string;
  alinhamento: string;
  nivel: number;
  atributosBase: AtributosCriacao;
  atributosRacaEscolhidos: string[];
  escolhasRaca: Record<string, string[]>;
  escolhasClasse: Record<string, string[]>;
  beneficiosOrigem: string[];
  poderOrigemEscolhido?: string;
  poderesGeraisRaca: string[];
  poderTormentaRaca?: string;
  modoPericiaRaca?: ModoPericiaRaca;
  poderesConcedidos: string[];
  escolasMagia: string[];
  magiasClasse: string[];
  magiasExtras: string[];
  periciaFixaClasseEscolhida?: string;
  periciasClasse: string[];
  periciasInteligencia: string[];
  periciasRaca: string[];
  periciasSubstitutas: string[];
  equipamento: {
    armaSimples: string;
    armaProficiencia?: string;
    armadura?: string;
    escudo: boolean;
    proficienciaExtra?: string;
    pacoteEscolhas: Record<string, string>;
    compras: { nome: string; quantidade: number }[];
    dadosDinheiroInicial: number[];
    itemClasseInicial?: string;
  };
  incluirHabilidadesFuturas?: boolean;
  aparencia: string;
  personalidade?: string;
  vinculo?: string;
  objetivo?: string;
  historia?: string;
}

export interface PericiaPlanoCriacao {
  nome: string; atributo: string; bonus: number; treinada: true; fonte: string;
}
export interface HabilidadePlanoCriacao {
  nome: string;
  tipo: "classe" | "geral" | "raca" | "origem" | "devocao" | "outro";
  descricao: string;
  custoPM: null;
  status: "desbloqueada" | "bloqueada";
  preRequisitos: string;
}
export interface MagiaPlanoCriacao {
  nome: string; circulo: number; escola: string; custoPM: number; descricao: string;
}
export interface ItemPlanoCriacao {
  nome: string; categoria: CategoriaItemCriacao; quantidade: number;
  peso: number; valorTO: number; equipado: boolean; dano: string;
  critico: string; alcance: string; descricao: string;
}
export interface PlanoCriacaoPersonagem {
  personagem: {
    nome: string; papel: "principal" | "aliado"; sexo: string; raca: string; classe: string;
    caminho: string; origem: string; devocao: string; alinhamento: string;
    tamanho: string; nivel: number; escolhasPoderPendentes: number;
    xp: number; xpProximoNivel: null; pvAtual: number; pvMax: number;
    pmAtual: number; pmMax: number; defesa: number; deslocamento: string;
    iniciativa: number; fortitude: number; reflexos: number; vontade: number;
    condicoes: string; dinheiroTO: number;
    forca: number; destreza: number; constituicao: number; inteligencia: number;
    sabedoria: number; carisma: number;
    aparencia: string; personalidade: string; vinculo: string;
    objetivo: string; historia: string;
  };
  pericias: PericiaPlanoCriacao[];
  habilidades: HabilidadePlanoCriacao[];
  magias: MagiaPlanoCriacao[];
  itens: ItemPlanoCriacao[];
  resumo: ResumoCriacao;
}

export interface ResumoCriacao {
  pontosAtributosGastos: number;
  pontosAtributosRestantes: number;
  atributosBase: AtributosCriacao;
  modificadoresRaca: AtributosCriacao;
  modificadoresOutros: AtributosCriacao;
  atributosFinais: AtributosCriacao;
  atributosFlexiveisRaca: number;
  atributosRacaProibidos: ChaveAtributo[];
  pvMax: number;
  pmMax: number;
  defesa: number;
  iniciativa: number;
  fortitude: number;
  reflexos: number;
  vontade: number;
  tamanho: string;
  deslocamento: string;
  proficiencias: string[];
  proficienciasEspecificas: string[];
  armasTratadasComoSimples: string[];
  dinheiroInicialT: number;
  tibarPacoteOrigem: number;
  custoComprasT: number;
  saldoT: number;
  pericias: {
    fixasClasse: string[];
    opcoesFixaClasse: string[];
    fixaClasseEscolhida: string;
    listaClasse: string[];
    classeEscolhidas: string[];
    classeLimite: number;
    beneficiosOrigem: string[];
    beneficiosOrigemLimite: number;
    origemPericias: string[];
    origemFixas: string[];
    inteligenciaEscolhidas: string[];
    inteligenciaLimite: number;
    racaEscolhidas: string[];
    racaLimite: number;
    racaFixas: string[];
    substitutasEscolhidas: string[];
    substitutasLimite: number;
    treinadas: string[];
    totalLimite: number;
  };
  magias: {
    conjura: boolean;
    lista: string;
    escolasNecessarias: number;
    circuloMaximo: number;
    classeLimite: number;
    extrasLimite: number;
    extrasFixas: string[];
  };
  poderesConcedidosLimite: number;
}

// ---- Catálogo de itens normalizado (mesma leitura da Wiki/criação) ----

export interface ItemLivroBruto {
  nome: string; grupo: string; categoria: CategoriaItemCriacao;
  precoT: number | null; precoTexto?: string; espacos: number;
  dano?: string; critico?: string; alcance?: string; tipoDano?: string;
  proficiencia?: string; empunhadura?: string; propriedades?: string;
  defesa?: number; penalidade?: number; descricao: string; pagina: number;
  sprite?: string | null;
}
export interface ItemSuplementoBruto {
  nome: string; grupo: string; tipo: string; categoria: string; preco: number;
  fabricarCD: number; publicacao: string; quantidade: number; volume: number;
  modificadores: string[];
  ataques: { nome: string; ataque: string; dano: string; critico: string; texto: string }[];
}
export interface DadosItensBrutos {
  itens: ItemSuplementoBruto[];
  itensLivro: ItemLivroBruto[];
}

function formatarPrecoT(precoT: number): string {
  return `T$ ${precoT.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
}

export function descricaoItemLivroCriacao(i: ItemLivroBruto): string {
  const linhas: string[] = [];
  const cabeca = [
    i.proficiencia && `Proficiência: ${i.proficiencia}`,
    i.empunhadura && `Empunhadura: ${i.empunhadura}`,
    i.grupo,
  ].filter(Boolean).join(" · ");
  if (cabeca) linhas.push(cabeca);
  const stats = [
    i.dano && `Dano ${i.dano}`,
    i.critico && `crítico ${i.critico}`,
    i.alcance && `alcance ${i.alcance.toLowerCase()}`,
    i.tipoDano && `tipo ${i.tipoDano.toLowerCase()}`,
    i.defesa != null && `Defesa +${i.defesa}`,
    i.penalidade != null && `penalidade de armadura ${i.penalidade}`,
    `espaços ${i.espacos.toLocaleString("pt-BR")}`,
    i.precoT != null ? `preço ${formatarPrecoT(i.precoT)}` : i.precoTexto,
  ].filter(Boolean).join(" · ");
  if (stats) linhas.push(stats);
  if (i.propriedades) linhas.push(i.propriedades);
  linhas.push(i.descricao);
  linhas.push(`Livro Básico Jogo do Ano, p. ${i.pagina}.`);
  return linhas.join("\n");
}

const ALIASES_SUPLEMENTO = new Set([
  "andrajos", "robe de mago", "veste da corte", "orbe cristalina",
  "flechas - arco longo", "virotes - besta pesada", "balas - pistola",
  "balas - mosquete", "balas", "bebida comum",
]);

function categoriaSuplemento(item: ItemSuplementoBruto): CategoriaItemCriacao {
  if (item.categoria === "Escudo") return "escudo";
  if (item.categoria.startsWith("Armadura")) return "armadura";
  if (item.tipo.toLowerCase().startsWith("arma")) return "arma";
  if (item.grupo === "Consumivel") return "consumivel";
  if (item.grupo === "Ferramentas" || item.grupo === "Empunhaveis") return "equipamento";
  return "item";
}
function proficienciaSuplemento(item: ItemSuplementoBruto): string {
  const tipo = normalizarTexto(item.tipo);
  if (tipo.includes("arma simples")) return "Simples";
  if (tipo.includes("arma marcial")) return "Marcial";
  if (tipo.includes("arma exotica")) return "Exótica";
  if (tipo.includes("arma de fogo")) return "Arma de fogo";
  if (item.categoria === "Armadura Leve") return "Armadura leve";
  if (item.categoria === "Armadura Pesada") return "Armadura pesada";
  if (item.categoria === "Escudo") return "Escudo";
  return "";
}
function modificadorNumerico(modificadores: string[], prefixo: string): number | null {
  const achado = modificadores.find((m) => normalizarTexto(m).startsWith(normalizarTexto(prefixo)));
  if (!achado) return null;
  const numero = achado.match(/-?\d+(?:[.,]\d+)?/);
  return numero ? Number(numero[0].replace(",", ".")) : null;
}

export function montarItensCatalogoCriacao(dados: DadosItensBrutos): ItemCatalogoCriacao[] {
  const doLivro: ItemCatalogoCriacao[] = dados.itensLivro.map((i) => ({
    chave: i.nome, nome: i.nome, categoria: i.categoria, grupo: i.grupo,
    fonte: `Livro Básico, p. ${i.pagina}`, proficiencia: i.proficiencia ?? "",
    empunhadura: i.empunhadura ?? "", dano: i.dano ?? "", critico: i.critico ?? "",
    alcance: i.alcance ?? "", tipoDano: i.tipoDano ?? "",
    defesa: i.defesa ?? null, penalidade: i.penalidade ?? null,
    precoT: i.precoT, espacos: i.espacos, quantidadePadrao: 1,
    propriedades: i.propriedades ?? "", descricao: descricaoItemLivroCriacao(i),
  }));
  const nomesLivro = new Set(dados.itensLivro.map((i) => normalizarTexto(i.nome)));
  const vistos = new Set<string>();
  const suplementos: ItemCatalogoCriacao[] = [];
  for (const i of dados.itens) {
    const chaveNome = normalizarTexto(i.nome);
    if (nomesLivro.has(chaveNome) || ALIASES_SUPLEMENTO.has(chaveNome) || vistos.has(chaveNome)) continue;
    vistos.add(chaveNome);
    const ataque = i.ataques[0];
    const alcanceTexto = ataque?.texto.match(/alcance\s+(curto|médio|medio|longo)/i)?.[1];
    const penalidade = modificadorNumerico(i.modificadores, "Penalidade de armadura");
    const preco = chaveNome.startsWith("colecao de livros") ? 75
      : chaveNome.startsWith("instrumento de ") ? 30 : i.preco;
    suplementos.push({
      chave: i.nome, nome: i.nome, categoria: categoriaSuplemento(i),
      grupo: i.categoria || i.grupo, fonte: i.publicacao || "Suplementos",
      proficiencia: proficienciaSuplemento(i), empunhadura: "",
      dano: [...new Set(i.ataques.map((a) => a.dano).filter(Boolean))].join(" / "),
      critico: ataque?.critico ?? "",
      alcance: alcanceTexto
        ? `${alcanceTexto.charAt(0).toUpperCase()}${alcanceTexto.slice(1).toLowerCase()}`
        : i.categoria === "Corpo a Corpo" ? "Corpo a corpo"
        : i.categoria === "Ataque à Distância" ? "À distância" : "",
      tipoDano: ataque?.texto.replace(/,?\s*alcance\s+(curto|médio|medio|longo)/i, "").trim() ?? "",
      defesa: modificadorNumerico(i.modificadores, "Defesa"),
      penalidade: penalidade == null ? null : -Math.abs(penalidade),
      precoT: preco, espacos: i.volume,
      quantidadePadrao: Math.max(1, i.quantidade),
      propriedades: i.modificadores.join("; "),
      descricao: [
        [i.tipo, i.categoria].filter(Boolean).join(" · "),
        i.modificadores.length ? `Modificadores: ${i.modificadores.join("; ")}.` : "",
        `CD para fabricar ${i.fabricarCD}.`,
      ].filter(Boolean).join("\n"),
    });
  }
  return [...doLivro, ...suplementos];
}

export function itemCatalogoPorNomeCriacao(
  nome: string, itens: ItemCatalogoCriacao[],
): ItemCatalogoCriacao | undefined {
  return itens.find((i) => normalizarTexto(i.nome) === normalizarTexto(nome));
}

// ---- Correções e regras por classe/raça ----

export interface RegrasPericiasClasse {
  fixas: string[];
  opcoesFixa: string[];
  numeroEscolhas: number;
  lista: string[];
}

const PERICIAS_CLASSE_CORRIGIDAS: Record<string, Partial<RegrasPericiasClasse>> = {
  "Bucaneiro": { fixas: ["Reflexos"], opcoesFixa: ["Luta", "Pontaria"], numeroEscolhas: 4 },
  "Caçador": { fixas: ["Sobrevivência"], opcoesFixa: ["Luta", "Pontaria"], numeroEscolhas: 4 },
  "Guerreiro": { fixas: ["Fortitude"], opcoesFixa: ["Luta", "Pontaria"], numeroEscolhas: 2 },
  "Nobre": { fixas: ["Vontade"], opcoesFixa: ["Diplomacia", "Intimidação"], numeroEscolhas: 4 },
  "Miragem": { fixas: ["Reflexos"], opcoesFixa: ["Luta", "Pontaria"], numeroEscolhas: 2 },
  "Inventor": {
    fixas: ["Vontade"],
    opcoesFixa: OFICIOS_CRIACAO.map((oficio) => `Ofício (${oficio})`),
    numeroEscolhas: 4,
  },
};

export function regrasPericiasClasse(classe: ClasseCatalogoCriacao | undefined): RegrasPericiasClasse {
  if (!classe) return { fixas: [], opcoesFixa: [], numeroEscolhas: 0, lista: [] };
  const correcao = PERICIAS_CLASSE_CORRIGIDAS[classe.nome] ?? {};
  return {
    fixas: (correcao.fixas ?? classe.periciasTreinadas).map(normalizarPericia),
    opcoesFixa: (correcao.opcoesFixa ?? []).map(normalizarPericia),
    numeroEscolhas: correcao.numeroEscolhas ?? classe.numeroPericias,
    lista: classe.pericias.map((p) => normalizarTexto(p) === "oficio" ? "Ofício" : normalizarPericia(p)),
  };
}

export type ProficienciaCriacao =
  | "marcial" | "exotica" | "fogo" | "armadura-pesada" | "escudo";
export const ROTULO_PROFICIENCIA_CRIACAO: Record<ProficienciaCriacao, string> = {
  "marcial": "armas marciais",
  "exotica": "armas exóticas",
  "fogo": "armas de fogo",
  "armadura-pesada": "armaduras pesadas",
  "escudo": "escudos",
};

const PROFICIENCIAS_CLASSE: Record<string, ProficienciaCriacao[]> = {
  "Arcanista": [],
  "Feiticeiro": [],
  "Bárbaro": ["marcial", "escudo"],
  "Bardo": ["marcial"],
  "Bucaneiro": ["marcial"],
  "Caçador": ["marcial", "escudo"],
  "Cavaleiro": ["marcial", "armadura-pesada", "escudo"],
  "Clérigo": ["armadura-pesada", "escudo"],
  "Druida": ["escudo"],
  "Guerreiro": ["marcial", "armadura-pesada", "escudo"],
  "Inventor": [],
  "Ladino": [],
  "Lutador": [],
  "Nobre": ["marcial", "armadura-pesada", "escudo"],
  "Paladino": ["marcial", "armadura-pesada", "escudo"],
  "Frade": [],
  "Miragem": ["marcial"],
  "Samurai": ["marcial", "armadura-pesada"],
  "Mistico": ["marcial"],
};

export function racaPorNomeCriacao(
  nome: string, regras: DadosRegrasCriacao,
): RacaCatalogoCriacao | undefined {
  if (!nome.trim()) return undefined;
  // Nome completo primeiro: "Nagah (Macho)"/"Nagah (Fêmea)" são raças do
  // catálogo com parêntese no nome, não raça + subtipo de escolha.
  const completa = regras.racas.find(
    (r) => normalizarTexto(r.nome) === normalizarTexto(nome)
      || (r.alias !== "" && normalizarTexto(r.alias) === normalizarTexto(nome)),
  );
  if (completa) return completa;
  const base = nome.split(" (")[0]?.trim() ?? nome;
  if (!base) return undefined;
  return regras.racas.find(
    (r) => normalizarTexto(r.nome) === normalizarTexto(base)
      || (r.alias !== "" && normalizarTexto(r.alias) === normalizarTexto(base)),
  );
}
export function classePorNomeCriacao(
  nome: string, regras: DadosRegrasCriacao,
): ClasseCatalogoCriacao | undefined {
  return regras.classes.find((c) => normalizarTexto(c.nome) === normalizarTexto(nome));
}
export function origemPorNomeCriacao(
  nome: string, regras: DadosRegrasCriacao,
): OrigemCatalogoCriacao | undefined {
  return regras.origens.find((o) => normalizarTexto(o.nome) === normalizarTexto(nome));
}
export function divindadePorNomeCriacao(
  nome: string, regras: DadosRegrasCriacao,
): DivindadeCatalogoCriacao | undefined {
  return regras.divindades.find((d) => normalizarTexto(d.nome) === normalizarTexto(nome));
}

function atributosZerados(): AtributosCriacao {
  return {
    forca: 0, destreza: 0, constituicao: 0,
    inteligencia: 0, sabedoria: 0, carisma: 0,
  };
}
function chavePorNomeAtributo(nome: string): ChaveAtributo | undefined {
  const n = normalizarTexto(nome);
  return ATRIBUTOS_CRIACAO.find(
    (a) => normalizarTexto(a.nome) === n || normalizarTexto(a.sigla) === n,
  )?.chave;
}

function somarModificadoresAtributo(
  destino: AtributosCriacao, modificadores: string[],
): void {
  for (const modificador of modificadores) {
    const m = modificador.trim().match(
      /^(Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma|FOR|DES|CON|INT|SAB|CAR)\s*([+-]?\d+)$/i,
    );
    if (!m) continue;
    const chave = chavePorNomeAtributo(m[1] ?? "");
    if (chave) destino[chave] += Number(m[2] ?? 0);
  }
}

function poderesEscolhidosCatalogo(
  habilidades: HabilidadeCatalogoCriacao[],
  escolhas: Record<string, string[]>,
): PoderCatalogoCriacao[] {
  const poderes: PoderCatalogoCriacao[] = [];
  for (const hab of habilidades) {
    if (!hab.escolha) {
      poderes.push(...hab.poderes);
      continue;
    }
    for (const nome of escolhas[hab.titulo] ?? []) {
      const poder = hab.poderes.find((p) => p.nome === nome);
      if (poder) poderes.push(poder);
    }
  }
  return poderes;
}

export function modificadoresRacaCriacao(
  raca: RacaCatalogoCriacao | undefined,
  atributosEscolhidos: string[],
  escolhasRaca: Record<string, string[]>,
): { modificadores: AtributosCriacao; flexiveis: number; proibidos: ChaveAtributo[] } {
  const modificadores = atributosZerados();
  const proibidos = new Set<ChaveAtributo>();
  let flexiveis = 0;
  if (!raca) return { modificadores, flexiveis, proibidos: [] };
  for (const m of raca.modificadores) {
    if (m.atributo === "Definir") {
      flexiveis += 1;
      continue;
    }
    const chave = chavePorNomeAtributo(m.atributo);
    if (!chave) continue;
    modificadores[chave] += Number(m.valor || 0);
    // “+1 em atributos diferentes” não empilha no atributo que a raça já
    // altera: Lefou não escolhe Carisma, Osteon não escolhe Constituição,
    // Meio-Orc não escolhe Força de novo, heranças não repetem o +1 fixo.
    proibidos.add(chave);
  }
  for (const chaveBruta of atributosEscolhidos) {
    const chave = chavePorNomeAtributo(chaveBruta);
    if (chave) modificadores[chave] += 1;
  }
  // Chassi do golem, tamanho do duende e outras escolhas raciais também
  // alteram atributos depois da compra por pontos.
  for (const poder of poderesEscolhidosCatalogo(raca.habilidades, escolhasRaca)) {
    somarModificadoresAtributo(modificadores, poder.modificadores);
  }
  return { modificadores, flexiveis, proibidos: [...proibidos] };
}

export function limiteBeneficiosOrigem(origem: OrigemCatalogoCriacao | undefined): number {
  if (!origem) return 0;
  return origem.pericias.length > 0 || origem.poderes.length > 0 ? 2 : 0;
}

export function periciasFixasOrigem(origem: OrigemCatalogoCriacao | undefined): string[] {
  if (!origem) return [];
  const fixas: string[] = [];
  for (const modificador of origem.poderUnicoModificadores) {
    const m = modificador.match(/^Pericia\s+(.+?)(?:\s+\+\d+)?$/i);
    if (m?.[1]) fixas.push(normalizarPericia(m[1]));
  }
  return [...new Set(fixas)];
}

export function modosPericiaRacaPermitidos(
  raca: RacaCatalogoCriacao | undefined,
  escolhasRaca: Record<string, string[]>,
): ModoPericiaRaca[] {
  if (!raca) return ["nenhuma"];
  const nome = normalizarTexto(raca.nome);
  if (nome === "humano") return ["duas-pericias", "pericia-e-poder"];
  if (nome === "esqueleto") return ["uma-pericia", "poder"];
  if (nome === "meio-gnomo" || nome === "meio-orc") return ["uma-pericia"];
  if (nome === "meio-elfo" || nome === "golem") {
    const mashin = (escolhasRaca["Chassi"] ?? []).includes("Mashin");
    return mashin ? ["duas-pericias", "pericia-e-poder"] : ["poder"];
  }
  return ["nenhuma"];
}

export function limitePericiasRaca(modo: ModoPericiaRaca): number {
  if (modo === "duas-pericias") return 2;
  if (modo === "pericia-e-poder" || modo === "uma-pericia") return 1;
  return 0;
}
export function limitePoderesGeraisRaca(modo: ModoPericiaRaca): number {
  return modo === "pericia-e-poder" || modo === "poder" ? 1 : 0;
}

export function periciasFixasRacaClasse(
  raca: RacaCatalogoCriacao | undefined,
  classe: ClasseCatalogoCriacao | undefined,
  escolhasClasse: Record<string, string[]>,
): string[] {
  const fixas: string[] = [];
  if (raca && normalizarTexto(raca.nome) === "hobgoblin") fixas.push("Guerra");
  const linhagem = (escolhasClasse["Linhagens Sobrenaturais"] ?? [])[0];
  if (classe?.nome === "Feiticeiro" && linhagem === "Linhagem Feérica") fixas.push("Enganação");
  const afinidade = (escolhasClasse["Afinidade"] ?? [])[0];
  const porAfinidade: Record<string, string> = {
    "Afinidade água": "Diplomacia",
    "Afinidade ar": "Enganação",
    "Afinidade fogo": "Acrobacia",
    "Afinidade luz": "Cura",
    "Afinidade terra": "Investigação",
    "Afinidade trevas": "Intimidação",
  };
  if (afinidade && porAfinidade[afinidade]) fixas.push(porAfinidade[afinidade] ?? "");
  return [...new Set(fixas.filter(Boolean).map(normalizarPericia))];
}

export function limitePoderesConcedidosCriacao(
  entrada: Pick<EntradaCriacaoPersonagem, "classe" | "devocao" | "escolhasClasse">,
): number {
  if (!entrada.devocao.trim()) return 0;
  if (entrada.classe === "Clérigo" || entrada.classe === "Frade") return 2;
  if (entrada.classe === "Paladino") {
    return (entrada.escolhasClasse["Abençoado"] ?? []).includes("Devoto") ? 1 : 0;
  }
  if (entrada.classe === "Feiticeiro"
    && (entrada.escolhasClasse["Linhagens Sobrenaturais"] ?? []).includes("Linhagem Abençoada")) {
    return 0; // o poder concedido da linhagem só vem no 2º nível
  }
  return 1;
}

// ---- Magias iniciais ----

export const ESCOLAS_MAGIA_CRIACAO = [
  "Abjuração", "Adivinhação", "Convocação", "Encantamento",
  "Evocação", "Ilusão", "Necromancia", "Transmutação",
];
export const CUSTO_PM_CIRCULO: Record<number, number> = {
  1: 1, 2: 3, 3: 6, 4: 10, 5: 15,
};

export function quantidadeMagiasClasse(
  classe: ClasseCatalogoCriacao | undefined, nivel: number,
): number {
  if (!classe?.habilidadeMagica.ativo) return 0;
  const iniciais = classe.habilidadeMagica.magiasIniciais;
  const porNivel = normalizarTexto(classe.habilidadeMagica.porNivel);
  if (porNivel.includes("impar")) return iniciais + Math.floor(nivel / 2);
  if (porNivel.includes("par")) return iniciais + Math.floor(nivel / 2);
  if (porNivel.includes("uma por nivel")) return iniciais + Math.max(0, nivel - 1);
  return iniciais;
}

export function circuloMaximoClasse(
  classe: ClasseCatalogoCriacao | undefined, nivel: number,
): number {
  if (!classe?.habilidadeMagica.ativo) return 0;
  let circulo = 1;
  for (const hab of classe.listaHabilidades) {
    if (hab.nivel != null && hab.nivel > nivel) continue;
    for (const poder of hab.poderes) {
      const m = poder.nome.match(/Magias \((\d+)º círculo\)/);
      if (m) circulo = Math.max(circulo, Number(m[1]));
    }
  }
  return Math.min(circulo, classe.habilidadeMagica.circuloMaximo || circulo);
}

export interface SlotMagiaExtra {
  rotulo: string;
  grupo: "Arcana" | "Divina" | "Qualquer";
  circuloMaximo: number;
  escolas?: string[];
}

export function slotsMagiasExtras(
  entrada: EntradaCriacaoPersonagem,
  regras: DadosRegrasCriacao,
): { fixas: string[]; slots: SlotMagiaExtra[] } {
  const raca = racaPorNomeCriacao(entrada.raca, regras);
  const origem = origemPorNomeCriacao(entrada.origem, regras);
  const fixas: string[] = [];
  const slots: SlotMagiaExtra[] = [];
  const nomeRaca = normalizarTexto(raca?.nome ?? "");
  if (nomeRaca === "meio-driade") fixas.push("Controlar Plantas");
  if (nomeRaca === "meio-anjo") fixas.push("Luz");
  if (nomeRaca === "meio-demonio") fixas.push("Escuridão");
  if (nomeRaca === "meio-genio") {
    slots.push({ rotulo: "Tatuagem Mística (qareen)", grupo: "Qualquer", circuloMaximo: 1 });
  }
  if (nomeRaca === "golem" && (entrada.escolhasRaca["Fonte de energia"] ?? []).includes("Sagrada")) {
    slots.push({ rotulo: "Fonte Sagrada (golem)", grupo: "Divina", circuloMaximo: 1 });
  }
  if (nomeRaca === "meio-dragao"
    && (entrada.escolhasRaca["Bênção de Deus dos Dragões"] ?? []).includes("Prática Arcana")) {
    slots.push({ rotulo: "Prática Arcana (meio-dragão)", grupo: "Arcana", circuloMaximo: 1 });
  }
  if (nomeRaca === "silfide") {
    for (const magia of entrada.escolhasRaca["Magia das Fadas"] ?? []) fixas.push(magia);
  }
  if (nomeRaca === "sereia/tritao") {
    for (const magia of entrada.escolhasRaca["Canção dos Mares"] ?? []) fixas.push(magia);
  }
  if (nomeRaca === "duende") {
    for (const presente of entrada.escolhasRaca["Presentes de Magia e de Caos"] ?? []) {
      const poder = raca?.habilidades
        .find((h) => h.titulo === "Presentes de Magia e de Caos")
        ?.poderes.find((p) => p.nome === presente);
      for (const modificador of poder?.modificadores ?? []) {
        if (modificador.startsWith("Magia ")) fixas.push(modificador.slice("Magia ".length));
      }
    }
  }
  const linhagem = (entrada.escolhasClasse["Linhagens Sobrenaturais"] ?? [])[0];
  if (entrada.classe === "Feiticeiro" && linhagem === "Linhagem Feérica") {
    slots.push({
      rotulo: "Linhagem Feérica", grupo: "Qualquer", circuloMaximo: 1,
      escolas: ["Encantamento", "Ilusão"],
    });
  }
  if (entrada.classe === "Feiticeiro" && linhagem === "Linhagem Abençoada") {
    slots.push({ rotulo: "Linhagem Abençoada", grupo: "Divina", circuloMaximo: 1 });
  }
  if (origem?.nome === "De Outro Mundo") {
    slots.push({ rotulo: "Origem De Outro Mundo", grupo: "Qualquer", circuloMaximo: 1 });
  }
  if (origem?.nome === "Estudante da Academia") {
    slots.push({ rotulo: "Origem Estudante da Academia", grupo: "Arcana", circuloMaximo: 1 });
  }
  if (origem?.nome === "Descendente de Magi-Olho") fixas.push("Visão Mística");
  return { fixas: [...new Set(fixas)], slots };
}

export function magiaElegivelClasse(
  magia: MagiaCatalogoCriacao,
  classe: ClasseCatalogoCriacao | undefined,
  nivel: number,
  escolasEscolhidas: string[],
): boolean {
  if (!classe?.habilidadeMagica.ativo) return false;
  if (normalizarTexto(magia.grupo) !== normalizarTexto(classe.habilidadeMagica.lista)) return false;
  if (magia.circulo > circuloMaximoClasse(classe, nivel)) return false;
  if (classe.habilidadeMagica.escolas > 0
    && !escolasEscolhidas.some((e) => normalizarTexto(e) === normalizarTexto(magia.escola))) {
    return false;
  }
  return true;
}

export function magiaElegivelSlot(magia: MagiaCatalogoCriacao, slot: SlotMagiaExtra): boolean {
  if (magia.circulo > slot.circuloMaximo) return false;
  if (slot.grupo !== "Qualquer"
    && normalizarTexto(magia.grupo) !== normalizarTexto(slot.grupo)) return false;
  if (slot.escolas?.length
    && !slot.escolas.some((e) => normalizarTexto(e) === normalizarTexto(magia.escola))) return false;
  return true;
}

// ---- Proficiências e equipamento inicial ----

export function proficienciasCriacao(
  entrada: EntradaCriacaoPersonagem,
  regras: DadosRegrasCriacao,
): {
  categorias: Set<ProficienciaCriacao>;
  especificas: string[];
  armasComoSimples: string[];
} {
  const categorias = new Set<ProficienciaCriacao>(
    PROFICIENCIAS_CLASSE[entrada.classe] ?? [],
  );
  const especificas = new Set<string>();
  const armasComoSimples = new Set<string>();
  const raca = racaPorNomeCriacao(entrada.raca, regras);
  const origem = origemPorNomeCriacao(entrada.origem, regras);
  const nomeRaca = normalizarTexto(raca?.nome ?? "");
  if (nomeRaca === "meio-gnomo") categorias.add("fogo");
  if (nomeRaca === "hobgoblin") categorias.add("marcial");
  if (nomeRaca === "anao") {
    for (const arma of [
      "Machadinha", "Machado de batalha", "Machado de guerra", "Machado anão",
      "Martelo de guerra", "Marreta", "Picareta",
    ]) armasComoSimples.add(arma);
  }
  if (nomeRaca === "sereia/tritao") armasComoSimples.add("Tridente");

  const textos = [
    ...(origem?.poderUnicoModificadores ?? []),
    ...entrada.beneficiosOrigem,
    ...entrada.poderesGeraisRaca,
    ...entrada.poderesConcedidos,
    entrada.poderOrigemEscolhido ?? "",
  ].join(" | ");
  const n = normalizarTexto(textos);
  if (n.includes("proficiencia escudos") || n.includes("proficiencia em escudo")) categorias.add("escudo");
  if (n.includes("proficiencia armas marciais") || n.includes("proficiencia arma marcial")) categorias.add("marcial");
  if (n.includes("proficiencia armas exoticas")) categorias.add("exotica");
  if (n.includes("proficiencia arma de fogo")) categorias.add("fogo");
  if (n.includes("proficiencia em armadura")) categorias.add("armadura-pesada");
  if (n.includes("espada bastarda")) especificas.add("Espada bastarda");
  if (n.includes("katana")) especificas.add("Katana");
  if (n.includes("arco longo")) especificas.add("Arco longo");

  const extra = entrada.equipamento.proficienciaExtra;
  const escolheuProficiencia = entrada.beneficiosOrigem.some(
    (b) => normalizarTexto(b) === "poder:proficiencia",
  ) || [...entrada.poderesGeraisRaca, ...entrada.poderesConcedidos]
    .some((p) => normalizarTexto(p).startsWith("proficiencia"));
  if (escolheuProficiencia && extra
    && (Object.keys(ROTULO_PROFICIENCIA_CRIACAO) as string[]).includes(extra)) {
    categorias.add(extra as ProficienciaCriacao);
  }
  return {
    categorias,
    especificas: [...especificas],
    armasComoSimples: [...armasComoSimples],
  };
}

export function itemComumInicialCriacao(
  item: ItemCatalogoCriacao,
  categorias: Set<ProficienciaCriacao>,
  especificas: string[] = [],
  armasComoSimples: string[] = [],
): boolean {
  if (item.precoT == null) return false;
  if (/^(Melhorias|Materiais|Serviços|Veículos|Animais)/.test(item.grupo)) return false;
  if (normalizarTexto(item.nome).startsWith("melhoria")
    || normalizarTexto(item.nome).startsWith("material especial")) return false;
  if (especificas.some((nome) => normalizarTexto(nome) === normalizarTexto(item.nome))) return true;
  if (armasComoSimples.some((nome) => normalizarTexto(nome) === normalizarTexto(item.nome))) return true;
  if (item.proficiencia === "Marcial") return categorias.has("marcial");
  if (item.proficiencia === "Exótica") return categorias.has("exotica");
  if (item.proficiencia === "Arma de fogo") return categorias.has("fogo");
  if (item.proficiencia === "Armadura pesada") return categorias.has("armadura-pesada");
  if (item.proficiencia === "Escudo") return categorias.has("escudo");
  return true;
}

export function opcoesItemPacoteOrigemCriacao(
  nome: string, itens: ItemCatalogoCriacao[],
): ItemCatalogoCriacao[] | null {
  const n = normalizarTexto(nome);
  const porNome = (nomes: string[]) => nomes
    .map((x) => itemCatalogoPorNomeCriacao(x, itens))
    .filter((x): x is ItemCatalogoCriacao => Boolean(x));
  if (n.includes("instrumentos de oficio ou")) {
    return [
      ...porNome(["Instrumentos de ofício"]),
      ...itens.filter((i) => i.categoria === "arma" && i.proficiencia === "Simples"),
    ];
  }
  if (n.includes("cota de malha ou escudo pesado")) return porNome(["Cota de malha", "Escudo pesado"]);
  if (n.includes("escudo leve ou pesado")) return porNome(["Escudo leve", "Escudo pesado"]);
  if (n === "armadura leve") {
    return itens.filter((i) => i.proficiencia === "Armadura leve" && i.fonte.startsWith("Livro"));
  }
  if (!n.includes("arma")) return null;
  let opcoes = itens.filter((i) => i.categoria === "arma");
  if (n.includes("tradicional ana")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Marcial" || i.nome === "Machado anão");
  } else if (n.includes("simples") && n.includes("marcial")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Simples" || i.proficiencia === "Marcial");
  } else if (n.includes("simples")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Simples");
  } else if (n.includes("marcial")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Marcial");
  } else if (n.includes("exotica")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Exótica");
  }
  if (n.includes("distancia")) opcoes = opcoes.filter((i) => i.alcance !== "Corpo a corpo");
  if (n.includes("corpo a corpo")) {
    opcoes = opcoes.filter((i) => i.grupo.includes("corpo a corpo") || i.alcance === "Corpo a corpo");
  }
  return opcoes.length ? opcoes : null;
}

const DINHEIRO_INICIAL_T_POR_NIVEL = [
  0, 300, 600, 1000, 2000, 3000, 5000, 7000, 10000, 13000,
  19000, 27000, 36000, 49000, 66000, 88000, 110000, 150000, 200000, 260000,
];

function modificadoresOutrosCriacao(
  entrada: EntradaCriacaoPersonagem,
  regras: DadosRegrasCriacao,
): AtributosCriacao {
  const outros = atributosZerados();
  const origem = origemPorNomeCriacao(entrada.origem, regras);
  somarModificadoresAtributo(outros, origem?.poderUnicoModificadores ?? []);
  const nomesPoderes = [
    ...entrada.poderesGeraisRaca,
    ...entrada.poderesConcedidos,
    entrada.poderOrigemEscolhido ?? "",
    entrada.poderTormentaRaca ?? "",
    ...entrada.beneficiosOrigem
      .filter((b) => b.startsWith("poder:"))
      .map((b) => b.slice("poder:".length)),
  ].filter(Boolean);
  for (const nome of nomesPoderes) {
    const poder = [...regras.poderes, ...regras.poderesGerais]
      .find((p) => normalizarTexto(p.nome) === normalizarTexto(nome));
    somarModificadoresAtributo(outros, poder?.modificadores ?? []);
  }
  // Poder da Tormenta custa –1 de Carisma, salvo a deformidade do lefou
  // trocada por ele (sem perda) e a Linhagem Rubra (perda em atributo à
  // escolha, registrada pelo mestre na história se não for Carisma).
  const tormentaOrigem = entrada.beneficiosOrigem.some(
    (b) => normalizarTexto(b) === "poder:poder da tormenta",
  );
  if (tormentaOrigem) outros.carisma -= 1;
  return outros;
}

function bonusDefesaPvPm(
  entrada: EntradaCriacaoPersonagem,
  regras: DadosRegrasCriacao,
  finais: AtributosCriacao,
): { defesa: number; pv: number; pm: number } {
  let defesa = 0;
  let pv = 0;
  let pm = 0;
  const raca = racaPorNomeCriacao(entrada.raca, regras);
  const origem = origemPorNomeCriacao(entrada.origem, regras);
  const classe = classePorNomeCriacao(entrada.classe, regras);
  const nivel = Math.max(1, entrada.nivel || 1);
  const modificadores: string[] = [...(origem?.poderUnicoModificadores ?? [])];
  if (raca) {
    for (const poder of poderesEscolhidosCatalogo(raca.habilidades, entrada.escolhasRaca)) {
      modificadores.push(...poder.modificadores);
    }
  }
  if (classe) {
    for (const hab of classe.listaHabilidades) {
      if (hab.nivel != null && hab.nivel > nivel) continue;
      const escolhidos = hab.escolha
        ? hab.poderes.filter((p) => (entrada.escolhasClasse[hab.titulo] ?? []).includes(p.nome))
        : hab.poderes;
      for (const poder of escolhidos) modificadores.push(...poder.modificadores);
    }
  }
  for (const nome of [...entrada.poderesConcedidos, ...entrada.poderesGeraisRaca]) {
    const poder = regras.poderes.find((p) => normalizarTexto(p.nome) === normalizarTexto(nome));
    modificadores.push(...(poder?.modificadores ?? []));
  }
  for (const modificador of modificadores) {
    const m = modificador.trim();
    const defesaMatch = m.match(/^Defesa\s*\+?(-?\d+)$/i);
    if (defesaMatch) defesa += Number(defesaMatch[1]);
    const vidaMatch = m.match(/^Vida\s+(-?\d+)$/i);
    if (vidaMatch) pv += Number(vidaMatch[1]);
    const vidaNivel = m.match(/^(?:Vida nivel|Vida por nivel|Ponto de Vida \+1 por nível)\s*(-?\d+)?$/i);
    if (vidaNivel) pv += (Number(vidaNivel[1] ?? 1)) * Math.max(0, nivel - 1)
      + (normalizarTexto(m).includes("por nivel") ? Number(vidaNivel[1] ?? 1) : 0);
    const manaMatch = m.match(/^Mana\s+(-?\d+)$/i);
    if (manaMatch) pm += Number(manaMatch[1]);
    if (/^Mana impar\s+1$/i.test(m)) pm += Math.ceil(nivel / 2);
    if (/^Vida CAR$/i.test(m)) pv += finais.carisma;
  }
  if (raca && normalizarTexto(raca.nome) === "anao") pv += 3 + Math.max(0, nivel - 1);
  if (raca && normalizarTexto(raca.nome) === "elfo") pm += nivel;
  if (entrada.poderesConcedidos.some((p) => normalizarTexto(p) === "bencao do mana")) pm += nivel;
  if (entrada.classe === "Bucaneiro") defesa += Math.min(nivel, Math.max(0, finais.carisma));
  return { defesa, pv, pm };
}

function tamanhoDeslocamentoCriacao(
  entrada: EntradaCriacaoPersonagem,
  raca: RacaCatalogoCriacao | undefined,
): { tamanho: string; deslocamento: string } {
  let tamanho = raca?.tamanho ?? "Médio";
  let deslocamento = raca?.deslocamento ?? "9 m";
  const nomeRaca = normalizarTexto(raca?.nome ?? "");
  if (nomeRaca === "golem") {
    const tamanhoEscolhido = (entrada.escolhasRaca["Tamanho"] ?? [])[0];
    if (tamanhoEscolhido) tamanho = tamanhoEscolhido;
    const chassi = (entrada.escolhasRaca["Chassi"] ?? [])[0];
    if (chassi === "Ferro" || chassi === "Sucata") deslocamento = "6 m";
    if (chassi === "Mashin") tamanho = "Médio";
  }
  if (nomeRaca === "duende") {
    const tamanhoEscolhido = (entrada.escolhasRaca["Tamanho"] ?? [])[0];
    if (tamanhoEscolhido) tamanho = tamanhoEscolhido;
  }
  if (nomeRaca === "silfide") {
    tamanho = "Minúsculo";
    deslocamento = "9 m (pairando)";
  }
  return { tamanho, deslocamento };
}

function bonusTreinamento(nivel: number): number {
  return nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;
}

export function resumirCriacao(
  entrada: EntradaCriacaoPersonagem,
  regras: DadosRegrasCriacao,
  itens: ItemCatalogoCriacao[],
): ResumoCriacao {
  const nivel = Math.max(1, Math.min(20, entrada.nivel || 1));
  const raca = racaPorNomeCriacao(entrada.raca, regras);
  const classe = classePorNomeCriacao(entrada.classe, regras);
  const origem = origemPorNomeCriacao(entrada.origem, regras);
  const modsRaca = modificadoresRacaCriacao(
    raca, entrada.atributosRacaEscolhidos, entrada.escolhasRaca,
  );
  const modsOutros = modificadoresOutrosCriacao(entrada, regras);
  const finais = atributosZerados();
  for (const a of ATRIBUTOS_CRIACAO) {
    finais[a.chave] = (entrada.atributosBase[a.chave] ?? 0)
      + modsRaca.modificadores[a.chave] + modsOutros[a.chave];
  }
  const pontosGastos = pontosGastosAtributos(entrada.atributosBase);
  const regrasClasse = regrasPericiasClasse(classe);
  const fixaEscolhida = entrada.periciaFixaClasseEscolhida
    ? normalizarPericia(entrada.periciaFixaClasseEscolhida) : "";
  const beneficios = entrada.beneficiosOrigem;
  const origemPericias = beneficios
    .filter((b) => b.startsWith("pericia:"))
    .map((b) => normalizarPericia(b.slice("pericia:".length)));
  const origemFixas = periciasFixasOrigem(origem);
  const racaFixas = periciasFixasRacaClasse(raca, classe, entrada.escolhasClasse);
  const modo = entrada.modoPericiaRaca
    ?? modosPericiaRacaPermitidos(raca, entrada.escolhasRaca)[0]
    ?? "nenhuma";
  const obrigatorias = [
    ...regrasClasse.fixas,
    ...(fixaEscolhida ? [fixaEscolhida] : []),
    ...entrada.periciasClasse.map(normalizarPericia),
    ...origemPericias,
    ...origemFixas,
    ...racaFixas,
  ];
  const substitutasLimite = obrigatorias.length - new Set(obrigatorias).size;
  const treinadas = [...new Set([
    ...obrigatorias,
    ...entrada.periciasInteligencia.map(normalizarPericia),
    ...entrada.periciasRaca.map(normalizarPericia),
    ...entrada.periciasSubstitutas.map(normalizarPericia),
  ])];
  const inteligenciaLimite = Math.max(0, finais.inteligencia);
  const racaLimite = limitePericiasRaca(modo);
  const totalLimite = obrigatorias.length + inteligenciaLimite + racaLimite;

  const profs = proficienciasCriacao(entrada, regras);
  const armadura = entrada.equipamento.armadura
    ? itemCatalogoPorNomeCriacao(entrada.equipamento.armadura, itens) : undefined;
  const escudo = entrada.equipamento.escudo && profs.categorias.has("escudo")
    ? itemCatalogoPorNomeCriacao("Escudo leve", itens) : undefined;
  const bonus = bonusDefesaPvPm(entrada, regras, finais);
  const atributoDefesa = entrada.classe === "Nobre"
    ? Math.max(finais.destreza, finais.carisma) : finais.destreza;
  const defesa = 10
    + (armadura?.proficiencia === "Armadura pesada" ? 0 : atributoDefesa)
    + (armadura?.defesa ?? 0)
    + (escudo?.defesa ?? 0)
    + bonus.defesa;
  const pvMax = classe
    ? Math.max(1, classe.vidaBase * 4 + finais.constituicao
      + (nivel - 1) * (classe.vidaBase + finais.constituicao) + bonus.pv)
    : Math.max(1, 10 + finais.constituicao);
  const pmMax = classe ? Math.max(0, classe.manaBase * nivel + bonus.pm) : 3 * nivel;

  const bonusPericiaResumo = (nome: string): number => {
    const sigla = atributoDaPericia(nome);
    const chave = ATRIBUTOS_CRIACAO.find((a) => a.sigla === sigla)?.chave;
    const valor = chave ? finais[chave] : 0;
    return valor + Math.floor(nivel / 2)
      + (treinadas.includes(normalizarPericia(nome)) ? bonusTreinamento(nivel) : 0);
  };

  const dinheiroInicialT = nivel === 1
    ? entrada.equipamento.dadosDinheiroInicial.reduce((soma, d) => soma + d, 0)
    : DINHEIRO_INICIAL_T_POR_NIVEL[nivel - 1] ?? 0;
  const tibarPacoteOrigem = origem?.pacote.tibar ?? 0;
  const custoComprasT = entrada.equipamento.compras.reduce((soma, compra) => {
    const item = itemCatalogoPorNomeCriacao(compra.nome, itens);
    return soma + (item?.precoT ?? 0) * Math.max(0, compra.quantidade);
  }, 0);
  const { tamanho, deslocamento } = tamanhoDeslocamentoCriacao(entrada, raca);
  const extras = slotsMagiasExtras(entrada, regras);

  return {
    pontosAtributosGastos: pontosGastos,
    pontosAtributosRestantes: PONTOS_ATRIBUTOS_CRIACAO - pontosGastos,
    atributosBase: { ...entrada.atributosBase },
    modificadoresRaca: modsRaca.modificadores,
    modificadoresOutros: modsOutros,
    atributosFinais: finais,
    atributosFlexiveisRaca: modsRaca.flexiveis,
    atributosRacaProibidos: modsRaca.proibidos,
    pvMax, pmMax, defesa,
    iniciativa: bonusPericiaResumo("Iniciativa"),
    fortitude: bonusPericiaResumo("Fortitude"),
    reflexos: bonusPericiaResumo("Reflexos"),
    vontade: bonusPericiaResumo("Vontade"),
    tamanho, deslocamento,
    proficiencias: [...profs.categorias],
    proficienciasEspecificas: profs.especificas,
    armasTratadasComoSimples: profs.armasComoSimples,
    dinheiroInicialT, tibarPacoteOrigem, custoComprasT,
    saldoT: dinheiroInicialT + tibarPacoteOrigem - custoComprasT,
    pericias: {
      fixasClasse: regrasClasse.fixas,
      opcoesFixaClasse: regrasClasse.opcoesFixa,
      fixaClasseEscolhida: fixaEscolhida,
      listaClasse: regrasClasse.lista,
      classeEscolhidas: entrada.periciasClasse.map(normalizarPericia),
      classeLimite: regrasClasse.numeroEscolhas,
      beneficiosOrigem: beneficios,
      beneficiosOrigemLimite: limiteBeneficiosOrigem(origem),
      origemPericias,
      origemFixas,
      inteligenciaEscolhidas: entrada.periciasInteligencia.map(normalizarPericia),
      inteligenciaLimite,
      racaEscolhidas: entrada.periciasRaca.map(normalizarPericia),
      racaLimite,
      racaFixas,
      substitutasEscolhidas: entrada.periciasSubstitutas.map(normalizarPericia),
      substitutasLimite,
      treinadas,
      totalLimite,
    },
    magias: {
      conjura: Boolean(classe?.habilidadeMagica.ativo),
      lista: classe?.habilidadeMagica.lista ?? "",
      escolasNecessarias: classe?.habilidadeMagica.escolas ?? 0,
      circuloMaximo: circuloMaximoClasse(classe, nivel),
      classeLimite: quantidadeMagiasClasse(classe, nivel),
      extrasLimite: extras.slots.length,
      extrasFixas: extras.fixas,
    },
    poderesConcedidosLimite: limitePoderesConcedidosCriacao(entrada),
  };
}

// ---- Validação completa e plano gravável ----

function erroCriacao(mensagem: string): never {
  throw new Error(mensagem);
}
function exigir(condicao: boolean, mensagem: string): void {
  if (!condicao) erroCriacao(mensagem);
}
function semDuplicados(valores: string[], rotulo: string): void {
  const vistos = new Set<string>();
  for (const valor of valores) {
    const chave = normalizarTexto(valor);
    exigir(!vistos.has(chave), `${rotulo}: “${valor}” foi escolhido mais de uma vez.`);
    vistos.add(chave);
  }
}
function descricaoPoder(poder: PoderCatalogoCriacao): string {
  return [
    poder.texto,
    poder.modificadores.length ? `Modificadores: ${poder.modificadores.join("; ")}.` : "",
  ].filter(Boolean).join("\n");
}
function textoEscolhas(escolhas: Record<string, string[]>): string {
  return Object.entries(escolhas)
    .flatMap(([titulo, valores]) => valores.filter(Boolean).map((v) => `${titulo}: ${v}`))
    .join("; ");
}

const ALINHAMENTOS_CRIACAO = [
  "Leal e Bondoso (LB)", "Neutro e Bondoso (NB)", "Caótico e Bondoso (CB)",
  "Leal e Neutro (LN)", "Neutro (N)", "Caótico e Neutro (CN)",
  "Leal e Maligno (LM)", "Neutro e Maligno (NM)", "Caótico e Maligno (CM)",
];

function validarPreRequisitosPoder(
  nome: string,
  preRequisitos: string,
  contexto: {
    finais: AtributosCriacao; nivel: number; treinadas: string[];
    poderes: string[]; proficiencias: Set<ProficienciaCriacao>;
    classe: string; raca: string; devocao: string;
  },
): void {
  if (!preRequisitos.trim()) return;
  for (const parteBruta of preRequisitos.split(/[,;]/)) {
    const parte = parteBruta.trim();
    if (!parte) continue;
    const n = normalizarTexto(parte);
    const atributo = parte.match(
      /^(Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma|For|Des|Con|Int|Sab|Car)\s+(-?\d+)$/i,
    );
    if (atributo) {
      const chave = chavePorNomeAtributo(atributo[1] ?? "");
      const minimo = Number(atributo[2] ?? 0);
      if (chave && contexto.finais[chave] < minimo) {
        erroCriacao(
          `Poder “${nome}” exige ${parte}, mas o atributo final é ${contexto.finais[chave]}.`,
        );
      }
      continue;
    }
    const nivelMatch = n.match(/(\d+)\s*(?:o|º)?\s*nivel/);
    if (nivelMatch && contexto.nivel < Number(nivelMatch[1])) {
      erroCriacao(`Poder “${nome}” exige ${parte}; o personagem está no nível ${contexto.nivel}.`);
      continue;
    }
    if (n.includes("proficiencia com armaduras pesadas") && !contexto.proficiencias.has("armadura-pesada")) {
      erroCriacao(`Poder “${nome}” exige proficiência com armaduras pesadas.`);
      continue;
    }
    if (n.includes("proficiencia com armas marciais") && !contexto.proficiencias.has("marcial")) {
      erroCriacao(`Poder “${nome}” exige proficiência com armas marciais.`);
      continue;
    }
    if (n.includes("proficiencia com escudos") && !contexto.proficiencias.has("escudo")) {
      erroCriacao(`Poder “${nome}” exige proficiência com escudos.`);
      continue;
    }
    const treinado = parte.match(/^treinado em\s+(.+)$/i);
    if (treinado?.[1] && !contexto.treinadas.includes(normalizarPericia(treinado[1]))) {
      erroCriacao(`Poder “${nome}” exige ser treinado em ${treinado[1]}.`);
      continue;
    }
    // Pré-requisito que é outro poder conhecido precisa já estar na ficha.
    const poderConhecido = contexto.poderes.some(
      (p) => normalizarTexto(p) === n,
    );
    const parecePoder = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(parte)
      && !/^(devoto|raca|classe|origem|tamanho|habilidade|magia|capacidade|ser |ter |possuir)/i.test(parte);
    if (parecePoder && !poderConhecido && parte.split(" ").length <= 5) {
      // Só barra quando o nome bate com um poder do catálogo geral; textos
      // narrativos de suplemento não viram trava inventada.
      // (A conferência do catálogo acontece em validarPoderEscolhido.)
    }
  }
}

function validarPoderEscolhido(
  nome: string,
  categoriasPermitidas: string[],
  regras: DadosRegrasCriacao,
  contexto: Parameters<typeof validarPreRequisitosPoder>[2],
): PoderGeralCatalogoCriacao {
  const candidatos = [...regras.poderesGerais, ...regras.poderes]
    .filter((p) => normalizarTexto(p.nome) === normalizarTexto(nome));
  const poder = candidatos.find((p) => categoriasPermitidas.some(
    (categoria) => normalizarTexto(p.grupo ?? p.tipo ?? "") === normalizarTexto(categoria),
  ));
  exigir(
    Boolean(poder),
    `Poder “${nome}” não é uma escolha legal aqui (${categoriasPermitidas.join(", ")}).`,
  );
  const escolhido = poder as PoderGeralCatalogoCriacao;
  validarPreRequisitosPoder(nome, escolhido.preRequisitos ?? "", contexto);
  // Poder pré-requisito nomeado no catálogo precisa estar entre os poderes
  // automáticos/escolhidos da criação.
  for (const parte of (escolhido.preRequisitos ?? "").split(/[,;]/).map((p) => p.trim()).filter(Boolean)) {
    const ehPoderCatalogo = [...regras.poderesGerais, ...regras.poderes]
      .some((p) => normalizarTexto(p.nome) === normalizarTexto(parte));
    if (ehPoderCatalogo && !contexto.poderes.some(
      (p) => normalizarTexto(p) === normalizarTexto(parte),
    )) {
      erroCriacao(`Poder “${nome}” exige antes o poder “${parte}”.`);
    }
  }
  return escolhido;
}

function dadosItemPlano(
  item: ItemCatalogoCriacao, origem: string, equipado = false, quantidade?: number,
): ItemPlanoCriacao {
  return {
    nome: item.nome,
    categoria: item.categoria,
    quantidade: quantidade ?? item.quantidadePadrao,
    peso: item.espacos,
    valorTO: item.precoT != null ? item.precoT / 10 : 0,
    equipado,
    dano: item.dano,
    critico: item.critico,
    alcance: item.alcance,
    descricao: [origem, item.descricao, `Fonte: ${item.fonte}.`].filter(Boolean).join("\n"),
  };
}

export function montarPlanoCriacao(
  entrada: EntradaCriacaoPersonagem,
  regras: DadosRegrasCriacao,
  itens: ItemCatalogoCriacao[],
): PlanoCriacaoPersonagem {
  const nome = entrada.nome.trim();
  exigir(nome.length > 0, "Dê um nome ao personagem para concluir a criação.");
  exigir(
    entrada.sexo.trim().length > 0,
    "Escolha o sexo do personagem (Masculino, Feminino ou descreva outro): ele entra na ficha e no molde do retrato e do sprite.",
  );
  exigir(
    entrada.aparencia.trim().length > 0,
    "Descreva a aparência do personagem: ela é obrigatória para gerar a arte no molde definido.",
  );
  exigir(
    Number.isInteger(entrada.nivel) && entrada.nivel >= 1 && entrada.nivel <= 20,
    "O nível de criação precisa estar entre 1 e 20.",
  );
  const nivel = entrada.nivel;
  const raca = racaPorNomeCriacao(entrada.raca, regras);
  exigir(Boolean(raca), `Raça “${entrada.raca || "(vazia)"}” não está no catálogo de criação.`);
  const classe = classePorNomeCriacao(entrada.classe, regras);
  exigir(Boolean(classe), `Classe “${entrada.classe || "(vazia)"}” não está no catálogo de criação.`);
  const racaOk = raca as RacaCatalogoCriacao;
  const classeOk = classe as ClasseCatalogoCriacao;
  const ehGolem = normalizarTexto(racaOk.nome) === "golem";
  const origem = entrada.origem.trim()
    ? origemPorNomeCriacao(entrada.origem, regras) : undefined;
  if (ehGolem) {
    exigir(
      !entrada.origem.trim(),
      "Golem não escolhe origem (Propósito de Criação): em vez disso, recebe um poder geral.",
    );
  } else {
    exigir(Boolean(origem), `Origem “${entrada.origem || "(vazia)"}” não está no catálogo de criação.`);
  }
  const devocao = entrada.devocao.trim()
    ? divindadePorNomeCriacao(entrada.devocao, regras) : undefined;
  exigir(
    !entrada.devocao.trim() || Boolean(devocao),
    `Devoção “${entrada.devocao}” não está no catálogo de divindades.`,
  );
  exigir(
    ALINHAMENTOS_CRIACAO.includes(entrada.alinhamento),
    "Escolha um alinhamento válido do Livro Básico para concluir a criação.",
  );
  if (["Clérigo", "Frade"].includes(classeOk.nome)) {
    exigir(Boolean(devocao), `${classeOk.nome} precisa escolher uma divindade na Devoção.`);
  }
  if (classeOk.nome === "Druida") {
    exigir(
      devocao?.nome === "Allihanna",
      "Druida é devoto de Allihanna: escolha Allihanna na Devoção.",
    );
  }
  if (classeOk.nome === "Paladino") {
    const abencoado = (entrada.escolhasClasse["Abençoado"] ?? [])[0];
    if (abencoado === "Devoto") {
      exigir(Boolean(devocao), "Paladino devoto precisa escolher a divindade na Devoção.");
    }
    exigir(
      entrada.alinhamento.includes("Bondoso"),
      "Paladino precisa ter alinhamento bondoso.",
    );
  }
  if (classeOk.nome === "Feiticeiro"
    && (entrada.escolhasClasse["Linhagens Sobrenaturais"] ?? []).includes("Linhagem Abençoada")) {
    exigir(Boolean(devocao), "Linhagem Abençoada precisa escolher um deus maior na Devoção.");
  }

  // Atributos: compra por pontos antes dos modificadores de raça.
  for (const atributo of ATRIBUTOS_CRIACAO) {
    const valor = entrada.atributosBase[atributo.chave];
    exigir(
      Number.isInteger(valor) && valor >= -1 && valor <= 4,
      `${atributo.nome} comprado precisa ficar entre -1 e 4 antes dos modificadores de raça (veio ${valor}).`,
    );
  }
  const pontosGastos = pontosGastosAtributos(entrada.atributosBase);
  exigir(
    pontosGastos === PONTOS_ATRIBUTOS_CRIACAO,
    pontosGastos > PONTOS_ATRIBUTOS_CRIACAO
      ? `Atributos acima dos pontos do livro: foram gastos ${pontosGastos} de ${PONTOS_ATRIBUTOS_CRIACAO} pontos. Reduza algum atributo comprado.`
      : `Ainda faltam gastar ${PONTOS_ATRIBUTOS_CRIACAO - pontosGastos} ponto(s) de atributo: a criação usa exatamente ${PONTOS_ATRIBUTOS_CRIACAO} pontos.`,
  );
  const resumo = resumirCriacao(entrada, regras, itens);
  exigir(
    entrada.atributosRacaEscolhidos.length === resumo.atributosFlexiveisRaca,
    resumo.atributosFlexiveisRaca === 0
      ? `${racaOk.nome} não tem atributo flexível para escolher.`
      : `${racaOk.nome} recebe +1 em ${resumo.atributosFlexiveisRaca} atributo(s) diferente(s): escolha exatamente ${resumo.atributosFlexiveisRaca}.`,
  );
  semDuplicados(entrada.atributosRacaEscolhidos, "Atributos flexíveis da raça");
  for (const escolhido of entrada.atributosRacaEscolhidos) {
    const chave = chavePorNomeAtributo(escolhido);
    exigir(Boolean(chave), `Atributo flexível “${escolhido}” não existe.`);
    exigir(
      !resumo.atributosRacaProibidos.includes(chave as ChaveAtributo),
      `${racaOk.nome} não pode pôr o +1 flexível em ${escolhido}, porque a raça já altera esse atributo.`,
    );
  }

  // Escolhas de raça/classe: quantidade exata, sem repetir, só até o nível.
  for (const hab of racaOk.habilidades) {
    if (!hab.escolha) continue;
    if (hab.titulo === "Versátil" || hab.titulo === "Memória Póstuma") continue;
    const valores = (entrada.escolhasRaca[hab.titulo] ?? []).filter(Boolean);
    exigir(
      valores.length === hab.nEscolha,
      `Escolha racial “${hab.titulo}” pede exatamente ${hab.nEscolha} opção(ões); vieram ${valores.length}.`,
    );
    semDuplicados(valores, `Escolha racial ${hab.titulo}`);
    for (const valor of valores) {
      exigir(
        hab.poderes.some((p) => p.nome === valor),
        `“${valor}” não é uma opção legal de ${hab.titulo} para ${racaOk.nome}.`,
      );
    }
  }
  for (const [titulo, valores] of Object.entries(entrada.escolhasRaca)) {
    const hab = racaOk.habilidades.find((h) => h.titulo === titulo && h.escolha);
    exigir(Boolean(hab), `Escolha racial “${titulo}” não existe para ${racaOk.nome}.`);
    void valores;
  }
  for (const hab of classeOk.listaHabilidades) {
    if (!hab.escolha) continue;
    const valores = (entrada.escolhasClasse[hab.titulo] ?? []).filter(Boolean);
    if (hab.titulo === "Tipo de ataque" || hab.titulo === "Ofício") {
      exigir(
        valores.length === 0,
        `A escolha “${hab.titulo}” entra como perícia fixa da classe, não como poder.`,
      );
      continue;
    }
    if (hab.nivel != null && hab.nivel > nivel) {
      exigir(
        valores.length === 0,
        `A escolha “${hab.titulo}” só acontece no ${hab.nivel}º nível de ${classeOk.nome}; não pode ser pega na criação de nível ${nivel}.`,
      );
      continue;
    }
    exigir(
      valores.length === hab.nEscolha,
      `Escolha de classe “${hab.titulo}” pede exatamente ${hab.nEscolha} opção(ões); vieram ${valores.length}.`,
    );
    semDuplicados(valores, `Escolha de classe ${hab.titulo}`);
    for (const valor of valores) {
      exigir(
        hab.poderes.some((p) => p.nome === valor),
        `“${valor}” não é uma opção legal de ${hab.titulo} para ${classeOk.nome}.`,
      );
    }
  }
  for (const titulo of Object.keys(entrada.escolhasClasse)) {
    exigir(
      classeOk.listaHabilidades.some((h) => h.titulo === titulo && h.escolha),
      `Escolha de classe “${titulo}” não existe para ${classeOk.nome}.`,
    );
  }

  // Origem: 2 benefícios (perícia ou poder) nas origens do Livro Básico;
  // poder único sempre entra. Origens do Atlas dão o poder único (que já
  // traz as perícias dele), sem benefício extra para escolher.
  const limiteBeneficios = limiteBeneficiosOrigem(origem);
  exigir(
    entrada.beneficiosOrigem.length === limiteBeneficios,
    limiteBeneficios === 0
      ? `A origem ${origem?.nome ?? ""} não tem benefício para escolher: o poder único já é o benefício.`
      : `A origem ${origem?.nome ?? ""} pede exatamente ${limiteBeneficios} benefícios (perícias ou poderes da lista); vieram ${entrada.beneficiosOrigem.length}.`,
  );
  semDuplicados(entrada.beneficiosOrigem, "Benefícios da origem");
  for (const beneficio of entrada.beneficiosOrigem) {
    if (beneficio.startsWith("pericia:")) {
      const pericia = beneficio.slice("pericia:".length);
      exigir(
        Boolean(origem) && periciaNaLista(pericia, origem?.pericias ?? []),
        `Perícia “${pericia}” não está entre os benefícios da origem ${origem?.nome ?? ""}.`,
      );
    } else if (beneficio.startsWith("poder:")) {
      const poder = beneficio.slice("poder:".length);
      exigir(
        Boolean(origem) && (origem?.poderes ?? []).some(
          (p) => normalizarTexto(p) === normalizarTexto(poder),
        ),
        `Poder “${poder}” não está entre os benefícios da origem ${origem?.nome ?? ""}.`,
      );
    } else {
      erroCriacao(`Benefício de origem “${beneficio}” não é reconhecido.`);
    }
  }

  // Perícias por fonte, com contador e substituta por repetição.
  const regrasClasse = regrasPericiasClasse(classeOk);
  if (regrasClasse.opcoesFixa.length > 0) {
    exigir(
      Boolean(entrada.periciaFixaClasseEscolhida)
        && regrasClasse.opcoesFixa.includes(
          normalizarPericia(entrada.periciaFixaClasseEscolhida ?? ""),
        ),
      `${classeOk.nome} é treinado em ${regrasClasse.opcoesFixa.join(" ou ")}: escolha uma dessas perícias fixas.`,
    );
  } else {
    exigir(
      !entrada.periciaFixaClasseEscolhida,
      `${classeOk.nome} não tem perícia fixa para escolher entre duas opções.`,
    );
  }
  if (classeOk.nome === "Inventor") {
    const oficio = normalizarPericia(entrada.periciaFixaClasseEscolhida ?? "");
    exigir(
      oficio.startsWith("Ofício ("),
      "Inventor precisa escolher a especialização do Ofício treinado.",
    );
  }
  const conferirFontePericias = (
    valores: string[], limite: number, rotulo: string,
    listaPermitida?: string[],
  ): string[] => {
    const normalizadas = valores.map(normalizarPericia);
    exigir(
      normalizadas.length === limite,
      `${rotulo}: escolha exatamente ${limite} perícia(s); vieram ${normalizadas.length}.`,
    );
    semDuplicados(normalizadas, rotulo);
    for (const pericia of normalizadas) {
      exigir(periciaValida(pericia), `${rotulo}: “${pericia}” não é uma perícia de Tormenta 20.`);
      if (listaPermitida) {
        exigir(
          periciaNaLista(pericia, listaPermitida),
          `${rotulo}: “${pericia}” não está na lista da classe ${classeOk.nome}.`,
        );
      }
    }
    return normalizadas;
  };
  const periciasClasse = conferirFontePericias(
    entrada.periciasClasse, regrasClasse.numeroEscolhas,
    `Perícias da classe ${classeOk.nome}`, regrasClasse.lista,
  );
  const periciasInteligencia = conferirFontePericias(
    entrada.periciasInteligencia, resumo.pericias.inteligenciaLimite,
    "Perícias livres por Inteligência",
  );
  const modosPermitidos = modosPericiaRacaPermitidos(racaOk, entrada.escolhasRaca);
  const modo = entrada.modoPericiaRaca ?? modosPermitidos[0] ?? "nenhuma";
  exigir(
    modosPermitidos.includes(modo),
    `A raça ${racaOk.nome} não concede perícia/poder dessa forma na criação.`,
  );
  const periciasRaca = conferirFontePericias(
    entrada.periciasRaca, limitePericiasRaca(modo),
    `Perícias da raça ${racaOk.nome}`,
  );
  const periciasSubstitutas = conferirFontePericias(
    entrada.periciasSubstitutas, resumo.pericias.substitutasLimite,
    "Perícias substitutas por repetição",
  );
  const treinadas = resumo.pericias.treinadas;
  exigir(
    treinadas.length === resumo.pericias.totalLimite,
    `Perícias treinadas acima ou abaixo do permitido: o total legal é ${resumo.pericias.totalLimite} `
      + `(fixas da classe + ${regrasClasse.numeroEscolhas} da lista + origem + `
      + `${resumo.pericias.inteligenciaLimite} por Inteligência + raça), sem repetir a mesma perícia.`,
  );
  for (const pericia of [...periciasInteligencia, ...periciasRaca, ...periciasSubstitutas]) {
    const ocorrencias = [
      ...resumo.pericias.fixasClasse,
      ...(resumo.pericias.fixaClasseEscolhida ? [resumo.pericias.fixaClasseEscolhida] : []),
      ...periciasClasse,
      ...resumo.pericias.origemPericias,
      ...resumo.pericias.origemFixas,
      ...resumo.pericias.racaFixas,
      ...periciasInteligencia, ...periciasRaca, ...periciasSubstitutas,
    ].filter((p) => p === pericia).length;
    exigir(
      ocorrencias === 1,
      `Perícia “${pericia}” foi contada mais de uma vez. Perícia repetida vira escolha substituta, não treinamento dobrado.`,
    );
  }

  // Poderes escolhidos: só os legais da criação (raça, origem, devoção).
  // Poder da árvore sem escolha pendente continua barrado: na criação de
  // nível 1 não há escolha pendente para gastar.
  const profs = proficienciasCriacao(entrada, regras);
  const poderesAutomaticos: string[] = [];
  for (const hab of classeOk.listaHabilidades) {
    if (hab.nivel != null && hab.nivel > nivel) continue;
    if (hab.escolha) {
      poderesAutomaticos.push(...(entrada.escolhasClasse[hab.titulo] ?? []));
    } else {
      poderesAutomaticos.push(...hab.poderes.map((p) => p.nome));
    }
  }
  for (const poder of poderesEscolhidosCatalogo(racaOk.habilidades, entrada.escolhasRaca)) {
    poderesAutomaticos.push(poder.nome);
  }
  if (origem) poderesAutomaticos.push(origem.poderUnico);
  const contextoPoder = {
    finais: resumo.atributosFinais,
    nivel,
    treinadas,
    poderes: [
      ...poderesAutomaticos,
      ...entrada.poderesGeraisRaca,
      ...entrada.poderesConcedidos,
      entrada.poderOrigemEscolhido ?? "",
      entrada.poderTormentaRaca ?? "",
    ].filter(Boolean),
    proficiencias: profs.categorias,
    classe: classeOk.nome,
    raca: racaOk.nome,
    devocao: devocao?.nome ?? "",
  };

  exigir(
    entrada.poderesGeraisRaca.length === limitePoderesGeraisRaca(modo),
    limitePoderesGeraisRaca(modo) === 0
      ? `A raça ${racaOk.nome} não concede poder geral nessa escolha de criação.`
      : `A raça ${racaOk.nome} concede exatamente 1 poder nessa escolha; vieram ${entrada.poderesGeraisRaca.length}.`,
  );
  semDuplicados(entrada.poderesGeraisRaca, "Poderes da raça");
  const ehMashin = ehGolem && (entrada.escolhasRaca["Chassi"] ?? []).includes("Mashin");
  for (const nomePoder of entrada.poderesGeraisRaca) {
    validarPoderEscolhido(
      nomePoder,
      ehMashin
        ? ["Poderes de Mashin"]
        : ["Poderes de Combate", "Poderes de Destino", "Poderes de Magia"],
      regras, contextoPoder,
    );
  }

  const deformidades = entrada.escolhasRaca["Deformidades"] ?? [];
  if (deformidades.includes("Poder da tormenta")) {
    exigir(
      Boolean(entrada.poderTormentaRaca?.trim()),
      "Lefou que trocou uma deformidade por poder da Tormenta precisa escolher qual poder da Tormenta é.",
    );
    validarPoderEscolhido(
      entrada.poderTormentaRaca ?? "", ["Poderes da Tormenta"], regras, contextoPoder,
    );
  } else {
    exigir(
      !entrada.poderTormentaRaca?.trim(),
      "Poder da Tormenta da raça só entra se uma deformidade do lefou for trocada por ele.",
    );
  }

  const beneficioPoderGenerico = entrada.beneficiosOrigem.find((b) => {
    const n = normalizarTexto(b);
    return n === "poder:poder de combate" || n === "poder:poder da tormenta";
  }) ?? (origem?.poderes.some((p) => normalizarTexto(p) === "poder de combate")
    && limiteBeneficios === 0 ? "poder:Poder de combate" : undefined);
  if (beneficioPoderGenerico) {
    exigir(
      Boolean(entrada.poderOrigemEscolhido?.trim()),
      `O benefício “${beneficioPoderGenerico.slice("poder:".length)}” da origem pede escolher qual poder é.`,
    );
    validarPoderEscolhido(
      entrada.poderOrigemEscolhido ?? "",
      normalizarTexto(beneficioPoderGenerico).includes("tormenta")
        ? ["Poderes da Tormenta"] : ["Poderes de Combate"],
      regras, contextoPoder,
    );
  } else {
    exigir(
      !entrada.poderOrigemEscolhido?.trim(),
      "Poder escolhido da origem só entra quando o benefício é Poder de combate ou Poder da Tormenta.",
    );
  }
  for (const beneficio of entrada.beneficiosOrigem) {
    if (!beneficio.startsWith("poder:")) continue;
    const nomePoder = beneficio.slice("poder:".length);
    if (["poder de combate", "poder da tormenta"].includes(normalizarTexto(nomePoder))) continue;
    const poder = [...regras.poderesGerais, ...regras.poderes]
      .find((p) => normalizarTexto(p.nome) === normalizarTexto(nomePoder));
    if (poder) validarPreRequisitosPoder(nomePoder, poder.preRequisitos ?? "", contextoPoder);
  }

  const limiteConcedidos = limitePoderesConcedidosCriacao(entrada);
  exigir(
    entrada.poderesConcedidos.length === limiteConcedidos,
    limiteConcedidos === 0
      ? "Sem devoção que conceda poder na criação, nenhum poder concedido pode ser pego agora."
      : `A devoção a ${devocao?.nome ?? ""} concede exatamente ${limiteConcedidos} poder(es) concedido(s) na criação; vieram ${entrada.poderesConcedidos.length}.`,
  );
  semDuplicados(entrada.poderesConcedidos, "Poderes concedidos");
  for (const nomePoder of entrada.poderesConcedidos) {
    exigir(
      Boolean(devocao) && (devocao?.poderesConcedidos ?? []).some(
        (p) => normalizarTexto(p) === normalizarTexto(nomePoder),
      ),
      `Poder concedido “${nomePoder}” não está na lista de ${devocao?.nome ?? "nenhuma divindade"}.`,
    );
    const poder = regras.poderes.find(
      (p) => normalizarTexto(p.nome) === normalizarTexto(nomePoder),
    );
    if (poder) validarPreRequisitosPoder(nomePoder, poder.preRequisitos ?? "", contextoPoder);
  }

  // Magias: só conjurador, na quantidade e círculo do nível, nas escolas
  // escolhidas quando a classe pede escolas. Magia de raça/origem entra
  // pelos slots próprios, sem inflar a lista da classe.
  const escolasNecessarias = classeOk.habilidadeMagica.escolas;
  exigir(
    entrada.escolasMagia.length === escolasNecessarias,
    escolasNecessarias === 0
      ? `${classeOk.nome} não escolhe escolas de magia na criação.`
      : `${classeOk.nome} escolhe exatamente ${escolasNecessarias} escolas de magia; vieram ${entrada.escolasMagia.length}.`,
  );
  semDuplicados(entrada.escolasMagia, "Escolas de magia");
  for (const escola of entrada.escolasMagia) {
    exigir(
      ESCOLAS_MAGIA_CRIACAO.some((e) => normalizarTexto(e) === normalizarTexto(escola)),
      `Escola de magia “${escola}” não existe.`,
    );
  }
  const magiaPorNome = (nomeMagia: string) => regras.magias.find(
    (m) => normalizarTexto(m.nome) === normalizarTexto(nomeMagia),
  );
  exigir(
    entrada.magiasClasse.length === resumo.magias.classeLimite,
    resumo.magias.classeLimite === 0
      ? `${classeOk.nome} não conjura magias na criação: nenhuma magia de classe pode ser pega agora.`
      : `${classeOk.nome} começa com exatamente ${resumo.magias.classeLimite} magia(s) conhecida(s) no nível ${nivel}; vieram ${entrada.magiasClasse.length}.`,
  );
  semDuplicados(entrada.magiasClasse, "Magias da classe");
  const magiasPlano: MagiaPlanoCriacao[] = [];
  const adicionarMagiaPlano = (magia: MagiaCatalogoCriacao, fonte: string) => {
    if (magiasPlano.some((m) => normalizarTexto(m.nome) === normalizarTexto(magia.nome))) return;
    magiasPlano.push({
      nome: magia.nome,
      circulo: magia.circulo,
      escola: magia.escola,
      custoPM: CUSTO_PM_CIRCULO[magia.circulo] ?? 1,
      descricao: [
        fonte,
        `${magia.grupo} · ${magia.escola} · ${magia.circulo}º círculo`,
        [
          magia.execucao && `Execução: ${magia.execucao}`,
          magia.alcance && `Alcance: ${magia.alcance}`,
          magia.alvo && `Alvo: ${magia.alvo}`,
          magia.area && `Área: ${magia.area}`,
          magia.duracao && `Duração: ${magia.duracao}`,
          magia.resistencia && `Resistência: ${magia.resistencia}`,
        ].filter(Boolean).join("\n"),
        ...magia.aprimoramentos.map((a) => `Aprimoramento (+${a.custo} PM): ${a.descricao}`),
        `Fonte: ${magia.publicacao}.`,
      ].filter(Boolean).join("\n"),
    });
  };
  for (const nomeMagia of entrada.magiasClasse) {
    const magia = magiaPorNome(nomeMagia);
    exigir(Boolean(magia), `Magia “${nomeMagia}” não está no catálogo.`);
    exigir(
      magiaElegivelClasse(magia as MagiaCatalogoCriacao, classeOk, nivel, entrada.escolasMagia),
      `Magia “${nomeMagia}” não é legal para ${classeOk.nome} no nível ${nivel} `
        + `(lista ${classeOk.habilidadeMagica.lista}, até o ${resumo.magias.circuloMaximo}º círculo`
        + `${escolasNecessarias ? `, escolas ${entrada.escolasMagia.join(", ")}` : ""}).`,
    );
    adicionarMagiaPlano(magia as MagiaCatalogoCriacao, `Magia inicial de ${classeOk.nome}.`);
  }
  const extras = slotsMagiasExtras(entrada, regras);
  exigir(
    entrada.magiasExtras.length === extras.slots.length,
    extras.slots.length === 0
      ? "Nenhuma magia extra de raça/origem foi concedida nesta criação."
      : `Magias extras de raça/origem: escolha exatamente ${extras.slots.length}; vieram ${entrada.magiasExtras.length}.`,
  );
  semDuplicados(entrada.magiasExtras, "Magias extras");
  const slotsRestantes = [...extras.slots];
  for (const nomeMagia of entrada.magiasExtras) {
    const magia = magiaPorNome(nomeMagia);
    exigir(Boolean(magia), `Magia extra “${nomeMagia}” não está no catálogo.`);
    const indiceSlot = slotsRestantes.findIndex(
      (slot) => magiaElegivelSlot(magia as MagiaCatalogoCriacao, slot),
    );
    exigir(
      indiceSlot >= 0,
      `Magia extra “${nomeMagia}” não cabe nos slots concedidos (${extras.slots.map((s) => s.rotulo).join(", ")}).`,
    );
    const [slot] = slotsRestantes.splice(indiceSlot, 1);
    adicionarMagiaPlano(magia as MagiaCatalogoCriacao, `Magia concedida por ${slot?.rotulo ?? "raça/origem"}.`);
  }
  for (const nomeMagia of extras.fixas) {
    const magia = magiaPorNome(nomeMagia);
    if (magia) adicionarMagiaPlano(magia, "Magia concedida por raça/origem.");
  }

  // Equipamento inicial: kit, armas/armadura/escudo dentro das
  // proficiências, pacote da origem e lojinha debitada do dinheiro
  // inicial. Wiki continua só consulta: nada entra grátis por aqui.
  const equipamento = entrada.equipamento;
  if (nivel === 1) {
    exigir(
      equipamento.dadosDinheiroInicial.length === 4
        && equipamento.dadosDinheiroInicial.every((d) => Number.isInteger(d) && d >= 1 && d <= 6),
      "O dinheiro inicial de 1º nível é 4d6: informe os quatro dados, cada um entre 1 e 6.",
    );
  }
  const itemPorNome = (nomeItem: string) => itemCatalogoPorNomeCriacao(nomeItem, itens);
  const armaSimples = itemPorNome(equipamento.armaSimples);
  exigir(Boolean(armaSimples), "Escolha a arma simples inicial do catálogo.");
  exigir(
    (armaSimples as ItemCatalogoCriacao).categoria === "arma"
      && ((armaSimples as ItemCatalogoCriacao).proficiencia === "Simples"
        || profs.armasComoSimples.some(
          (nomeArma) => normalizarTexto(nomeArma) === normalizarTexto(armaSimples?.nome ?? ""),
        )),
    `“${equipamento.armaSimples}” não é uma arma simples para este personagem.`,
  );
  const categoriasArmaExtra: string[] = [
    ...(profs.categorias.has("marcial") ? ["Marcial"] : []),
    ...(profs.categorias.has("exotica") ? ["Exótica"] : []),
    ...(profs.categorias.has("fogo") ? ["Arma de fogo"] : []),
  ];
  let armaProficiencia: ItemCatalogoCriacao | undefined;
  if (categoriasArmaExtra.length > 0 || profs.especificas.length > 0) {
    exigir(
      Boolean(equipamento.armaProficiencia?.trim()),
      "Escolha também a arma inicial da proficiência (marcial, exótica, de fogo ou arma específica concedida).",
    );
    armaProficiencia = itemPorNome(equipamento.armaProficiencia ?? "");
    exigir(Boolean(armaProficiencia), "A arma inicial de proficiência não está no catálogo.");
    exigir(
      armaProficiencia?.categoria === "arma"
        && (categoriasArmaExtra.includes(armaProficiencia.proficiencia)
          || profs.especificas.some(
            (nomeArma) => normalizarTexto(nomeArma) === normalizarTexto(armaProficiencia?.nome ?? ""),
          )),
      `“${equipamento.armaProficiencia}” está fora das proficiências iniciais do personagem.`,
    );
  } else {
    exigir(
      !equipamento.armaProficiencia?.trim(),
      "Sem proficiência com arma marcial, exótica ou de fogo, não há segunda arma inicial gratuita.",
    );
  }
  const semArmaduraInicial = ["Arcanista", "Feiticeiro"].includes(classeOk.nome);
  let armadura: ItemCatalogoCriacao | undefined;
  if (semArmaduraInicial) {
    exigir(
      !equipamento.armadura?.trim(),
      `${classeOk.nome} começa sem armadura inicial.`,
    );
  } else {
    exigir(Boolean(equipamento.armadura?.trim()), "Escolha a armadura inicial permitida para a classe.");
    armadura = itemPorNome(equipamento.armadura ?? "");
    const permitidas = [
      "Armadura de couro", "Couro batido", "Gibão de peles",
      ...(profs.categorias.has("armadura-pesada") ? ["Brunea"] : []),
    ];
    exigir(
      Boolean(armadura) && permitidas.some(
        (nomeArmadura) => normalizarTexto(nomeArmadura) === normalizarTexto(armadura?.nome ?? ""),
      ),
      `Armadura inicial “${equipamento.armadura}” não é permitida: escolha ${permitidas.join(", ")}.`,
    );
  }
  exigir(
    !equipamento.escudo || profs.categorias.has("escudo"),
    "Escudo leve inicial só entra com proficiência com escudos.",
  );
  const escolheuProficiencia = entrada.beneficiosOrigem.some(
    (b) => normalizarTexto(b) === "poder:proficiencia",
  ) || [...entrada.poderesGeraisRaca, ...entrada.poderesConcedidos]
    .some((p) => normalizarTexto(p).startsWith("proficiencia"));
  if (escolheuProficiencia) {
    exigir(
      Boolean(equipamento.proficienciaExtra)
        && (Object.keys(ROTULO_PROFICIENCIA_CRIACAO) as string[])
          .includes(equipamento.proficienciaExtra ?? ""),
      "O poder Proficiência pede escolher qual proficiência ele concede.",
    );
  } else {
    exigir(
      !equipamento.proficienciaExtra,
      "Proficiência extra só entra com o poder Proficiência escolhido na criação.",
    );
  }

  semDuplicados(equipamento.compras.map((c) => c.nome), "Compras da lojinha inicial");
  for (const compra of equipamento.compras) {
    const item = itemPorNome(compra.nome);
    exigir(Boolean(item), `Item “${compra.nome}” da lojinha inicial não está no catálogo.`);
    exigir(
      Number.isInteger(compra.quantidade) && compra.quantidade >= 1 && compra.quantidade <= 99,
      `Quantidade de “${compra.nome}” na lojinha inicial precisa ficar entre 1 e 99.`,
    );
    exigir(
      itemComumInicialCriacao(
        item as ItemCatalogoCriacao, profs.categorias,
        profs.especificas, profs.armasComoSimples,
      ),
      `“${compra.nome}” não pode ser comprado na criação: só item comum dentro das proficiências, sem melhoria/material/serviço/veículo/animal.`,
    );
  }
  exigir(
    resumo.saldoT >= 0,
    `A lojinha inicial passou do dinheiro disponível: compras de T$ ${resumo.custoComprasT} `
      + `para T$ ${resumo.dinheiroInicialT + resumo.tibarPacoteOrigem} disponíveis.`,
  );

  let itemClasseInicial: ItemCatalogoCriacao | undefined;
  if (classeOk.nome === "Inventor" || classeOk.nome === "Nobre") {
    exigir(
      Boolean(equipamento.itemClasseInicial?.trim()),
      classeOk.nome === "Inventor"
        ? "Inventor precisa escolher o protótipo inicial (item comum de até T$ 500)."
        : "Nobre precisa escolher o espólio inicial (item comum de até T$ 2.000).",
    );
  }
  if (equipamento.itemClasseInicial?.trim()) {
    itemClasseInicial = itemPorNome(equipamento.itemClasseInicial);
    exigir(Boolean(itemClasseInicial), "O item inicial de classe não está no catálogo.");
    exigir(
      itemComumInicialCriacao(
        itemClasseInicial as ItemCatalogoCriacao, profs.categorias,
        profs.especificas, profs.armasComoSimples,
      ),
      "O item inicial de classe precisa ser comum e estar dentro das proficiências.",
    );
    if (classeOk.nome === "Inventor") {
      exigir(
        (itemClasseInicial?.precoT ?? Infinity) <= 500,
        "Protótipo do inventor precisa custar até T$ 500.",
      );
    } else if (classeOk.nome === "Nobre") {
      exigir(
        (itemClasseInicial?.precoT ?? Infinity) <= 2000,
        "Espólio do nobre precisa custar até T$ 2.000.",
      );
    } else {
      erroCriacao(`${classeOk.nome} não concede item inicial de classe gratuito.`);
    }
  }

  const itensPlano: ItemPlanoCriacao[] = [];
  for (const nomeKit of ["Mochila", "Saco de dormir", "Traje de viajante"]) {
    const itemKit = itemPorNome(nomeKit);
    if (itemKit) {
      itensPlano.push(dadosItemPlano(itemKit, "Equipamento inicial (Livro Básico, p. 140)."));
    }
  }
  itensPlano.push(dadosItemPlano(
    armaSimples as ItemCatalogoCriacao, "Arma simples inicial escolhida na criação.", true,
  ));
  if (armaProficiencia) {
    itensPlano.push(dadosItemPlano(
      armaProficiencia, "Arma inicial da proficiência, escolhida na criação.", true,
    ));
  }
  if (armadura) {
    itensPlano.push(dadosItemPlano(armadura, "Armadura inicial escolhida na criação.", true));
  }
  if (equipamento.escudo) {
    const escudo = itemPorNome("Escudo leve");
    if (escudo) {
      itensPlano.push(dadosItemPlano(
        escudo, "Escudo leve inicial da proficiência com escudos.", true,
      ));
    }
  }
  if (itemClasseInicial) {
    itensPlano.push(dadosItemPlano(
      itemClasseInicial,
      classeOk.nome === "Inventor" ? "Protótipo do inventor." : "Espólio do nobre.",
    ));
  }
  if (origem) {
    origem.pacote.itens.forEach((itemPacote, indice) => {
      const opcoes = opcoesItemPacoteOrigemCriacao(itemPacote.nome, itens);
      if (opcoes) {
        const escolhidoNome = equipamento.pacoteEscolhas[String(indice)] ?? opcoes[0]?.nome ?? "";
        const escolhido = opcoes.find(
          (i) => normalizarTexto(i.nome) === normalizarTexto(escolhidoNome),
        );
        exigir(
          Boolean(escolhido),
          `Escolha do pacote da origem “${itemPacote.nome}” precisa ser uma das opções do pacote.`,
        );
        itensPlano.push(dadosItemPlano(
          escolhido as ItemCatalogoCriacao,
          [itemPacote.texto, `Pacote da origem ${origem.nome}: ${itemPacote.nome}.`]
            .filter(Boolean).join("\n"),
          false,
          Math.max(1, itemPacote.quantidade),
        ));
        return;
      }
      const doCatalogo = itemPorNome(itemPacote.nome);
      if (doCatalogo) {
        itensPlano.push(dadosItemPlano(
          doCatalogo,
          [itemPacote.texto, `Pacote da origem ${origem.nome}.`].filter(Boolean).join("\n"),
          false,
          Math.max(1, itemPacote.quantidade),
        ));
      } else {
        itensPlano.push({
          nome: itemPacote.nome,
          categoria: "equipamento",
          quantidade: Math.max(1, itemPacote.quantidade),
          peso: itemPacote.volume,
          valorTO: 0,
          equipado: false,
          dano: "", critico: "", alcance: "",
          descricao: [itemPacote.texto, `Pacote da origem ${origem.nome}.`]
            .filter(Boolean).join("\n"),
        });
      }
    });
  }
  for (const compra of equipamento.compras) {
    const item = itemPorNome(compra.nome) as ItemCatalogoCriacao;
    itensPlano.push(dadosItemPlano(
      item,
      "Comprado na lojinha da criação com o dinheiro inicial.",
      false,
      item.quantidadePadrao * compra.quantidade,
    ));
  }

  // Habilidades iniciais: automáticas de raça/classe até o nível, escolhas
  // legais de raça/classe/origem/devoção e poderes gerais concedidos.
  // Habilidade futura entra só como bloqueada na árvore, nunca como posse.
  const habilidadesPlano: HabilidadePlanoCriacao[] = [];
  const vistosHab = new Set<string>();
  const empurrarHab = (hab: HabilidadePlanoCriacao) => {
    const chave = `${hab.tipo}:${normalizarTexto(hab.nome)}:${hab.status}`;
    if (!hab.nome.trim() || vistosHab.has(chave)) return;
    vistosHab.add(chave);
    habilidadesPlano.push(hab);
  };
  for (const hab of classeOk.listaHabilidades) {
    const nivelHab = hab.nivel ?? 1;
    const status: HabilidadePlanoCriacao["status"] = nivelHab <= nivel ? "desbloqueada" : "bloqueada";
    if (status === "bloqueada" && entrada.incluirHabilidadesFuturas === false) continue;
    if (hab.escolha) {
      if (hab.titulo === "Tipo de ataque" || hab.titulo === "Ofício") continue;
      if (status === "bloqueada") continue; // escolha futura ainda não foi feita
      for (const escolha of entrada.escolhasClasse[hab.titulo] ?? []) {
        const poder = hab.poderes.find((p) => p.nome === escolha);
        empurrarHab({
          nome: escolha, tipo: "classe", status,
          descricao: poder ? descricaoPoder(poder) : hab.titulo,
          custoPM: null, preRequisitos: `nível ${nivelHab} de ${classeOk.nome}`,
        });
      }
    } else {
      for (const poder of hab.poderes) {
        empurrarHab({
          nome: poder.nome, tipo: "classe", status,
          descricao: descricaoPoder(poder), custoPM: null,
          preRequisitos: `nível ${nivelHab} de ${classeOk.nome}`,
        });
      }
    }
  }
  for (const hab of racaOk.habilidades) {
    if (hab.titulo === "Versátil" || hab.titulo === "Memória Póstuma") {
      empurrarHab({
        nome: hab.titulo, tipo: "raca", status: "desbloqueada",
        descricao: hab.titulo === "Versátil"
          ? "Treinado em duas perícias à escolha; uma pode ser trocada por um poder geral."
          : "Treinado em uma perícia à escolha ou recebe um poder geral.",
        custoPM: null, preRequisitos: `raça ${racaOk.nome}`,
      });
      continue;
    }
    if (hab.escolha) {
      for (const escolha of entrada.escolhasRaca[hab.titulo] ?? []) {
        if (escolha === "Poder da tormenta" && entrada.poderTormentaRaca) {
          const poder = regras.poderes.find(
            (p) => normalizarTexto(p.nome) === normalizarTexto(entrada.poderTormentaRaca ?? ""),
          );
          empurrarHab({
            nome: entrada.poderTormentaRaca, tipo: "geral", status: "desbloqueada",
            descricao: poder?.texto ?? "Poder da Tormenta escolhido no lugar de uma deformidade.",
            custoPM: null, preRequisitos: `deformidade de ${racaOk.nome}`,
          });
          continue;
        }
        const poder = hab.poderes.find((p) => p.nome === escolha);
        empurrarHab({
          nome: escolha, tipo: "raca", status: "desbloqueada",
          descricao: poder ? descricaoPoder(poder) : hab.titulo,
          custoPM: null, preRequisitos: `raça ${racaOk.nome}`,
        });
      }
    } else {
      for (const poder of hab.poderes) {
        empurrarHab({
          nome: poder.nome, tipo: "raca", status: "desbloqueada",
          descricao: descricaoPoder(poder), custoPM: null,
          preRequisitos: `raça ${racaOk.nome}`,
        });
      }
    }
  }
  if (origem) {
    empurrarHab({
      nome: origem.poderUnico, tipo: "origem", status: "desbloqueada",
      descricao: origem.poderUnicoModificadores.length
        ? `Modificadores: ${origem.poderUnicoModificadores.join("; ")}.`
        : `Poder único da origem ${origem.nome}.`,
      custoPM: null, preRequisitos: `origem ${origem.nome}`,
    });
    for (const beneficio of entrada.beneficiosOrigem) {
      if (!beneficio.startsWith("poder:")) continue;
      const nomeBeneficio = beneficio.slice("poder:".length);
      const nomeFinal = ["poder de combate", "poder da tormenta"]
        .includes(normalizarTexto(nomeBeneficio))
        ? (entrada.poderOrigemEscolhido ?? nomeBeneficio)
        : normalizarTexto(nomeBeneficio) === "proficiencia" && equipamento.proficienciaExtra
          ? `Proficiência (${ROTULO_PROFICIENCIA_CRIACAO[equipamento.proficienciaExtra as ProficienciaCriacao]})`
          : nomeBeneficio;
      const poder = [...regras.poderesGerais, ...regras.poderes]
        .find((p) => normalizarTexto(p.nome) === normalizarTexto(nomeFinal));
      empurrarHab({
        nome: nomeFinal, tipo: "origem", status: "desbloqueada",
        descricao: poder?.texto
          || `Benefício da origem ${origem.nome}: ${nomeBeneficio}.`,
        custoPM: null, preRequisitos: poder?.preRequisitos ?? `origem ${origem.nome}`,
      });
    }
    if (beneficioPoderGenerico && limiteBeneficios === 0 && entrada.poderOrigemEscolhido) {
      const poder = regras.poderes.find(
        (p) => normalizarTexto(p.nome) === normalizarTexto(entrada.poderOrigemEscolhido ?? ""),
      );
      empurrarHab({
        nome: entrada.poderOrigemEscolhido, tipo: "origem", status: "desbloqueada",
        descricao: poder?.texto ?? `Poder de combate da origem ${origem.nome}.`,
        custoPM: null, preRequisitos: poder?.preRequisitos ?? `origem ${origem.nome}`,
      });
    }
  }
  for (const nomePoder of entrada.poderesGeraisRaca) {
    const poder = [...regras.poderesGerais, ...regras.poderes]
      .find((p) => normalizarTexto(p.nome) === normalizarTexto(nomePoder));
    empurrarHab({
      nome: nomePoder, tipo: "geral", status: "desbloqueada",
      descricao: poder?.texto ?? `Poder concedido pela raça ${racaOk.nome}.`,
      custoPM: null, preRequisitos: poder?.preRequisitos ?? `raça ${racaOk.nome}`,
    });
  }
  for (const nomePoder of entrada.poderesConcedidos) {
    const poder = regras.poderes.find(
      (p) => normalizarTexto(p.nome) === normalizarTexto(nomePoder),
    );
    empurrarHab({
      nome: nomePoder, tipo: "devocao", status: "desbloqueada",
      descricao: poder?.texto ?? `Poder concedido por ${devocao?.nome ?? ""}.`,
      custoPM: null,
      preRequisitos: poder?.preRequisitos ?? `devoto de ${devocao?.nome ?? ""}`,
    });
  }

  // Bônus de perícia: atributo final + metade do nível + treinamento,
  // mais bônus fixos concedidos por raça/classe/origem escolhidos.
  const bonusExtrasPericia = new Map<string, number>();
  const somarBonusPericia = (modificadores: string[]) => {
    for (const modificador of modificadores) {
      const m = modificador.trim().match(/^(.+?)\s+([+-]\d+|\d+)$/);
      if (!m?.[1] || !periciaValida(m[1])) continue;
      const pericia = normalizarPericia(m[1]);
      bonusExtrasPericia.set(pericia, (bonusExtrasPericia.get(pericia) ?? 0) + Number(m[2]));
    }
  };
  for (const poder of poderesEscolhidosCatalogo(racaOk.habilidades, entrada.escolhasRaca)) {
    somarBonusPericia(poder.modificadores);
  }
  somarBonusPericia(origem?.poderUnicoModificadores ?? []);
  for (const hab of classeOk.listaHabilidades) {
    if (hab.nivel != null && hab.nivel > nivel) continue;
    const poderes = hab.escolha
      ? hab.poderes.filter((p) => (entrada.escolhasClasse[hab.titulo] ?? []).includes(p.nome))
      : hab.poderes;
    for (const poder of poderes) somarBonusPericia(poder.modificadores);
  }
  const fontePericia = (pericia: string): string => {
    if (resumo.pericias.fixasClasse.includes(pericia)
      || resumo.pericias.fixaClasseEscolhida === pericia) return `fixa de ${classeOk.nome}`;
    if (periciasClasse.includes(pericia)) return `escolha de ${classeOk.nome}`;
    if (resumo.pericias.origemPericias.includes(pericia)) return `benefício da origem ${origem?.nome ?? ""}`;
    if (resumo.pericias.origemFixas.includes(pericia)) return `poder único da origem ${origem?.nome ?? ""}`;
    if (resumo.pericias.racaFixas.includes(pericia)) return `raça/classe`;
    if (periciasInteligencia.includes(pericia)) return "Inteligência";
    if (periciasRaca.includes(pericia)) return `raça ${racaOk.nome}`;
    if (periciasSubstitutas.includes(pericia)) return "substituta por repetição";
    return "criação";
  };
  const periciasPlano: PericiaPlanoCriacao[] = treinadas.map((pericia) => {
    const sigla = atributoDaPericia(pericia);
    const chave = ATRIBUTOS_CRIACAO.find((a) => a.sigla === sigla)?.chave;
    const valorAtributo = chave ? resumo.atributosFinais[chave] : 0;
    return {
      nome: pericia,
      atributo: sigla,
      bonus: valorAtributo + Math.floor(nivel / 2) + bonusTreinamento(nivel)
        + (bonusExtrasPericia.get(pericia) ?? 0),
      treinada: true,
      fonte: fontePericia(pericia),
    };
  });
  const bonusFinalPericia = (pericia: string): number => {
    const treinada = periciasPlano.find((p) => p.nome === pericia);
    if (treinada) return treinada.bonus;
    const sigla = atributoDaPericia(pericia);
    const chave = ATRIBUTOS_CRIACAO.find((a) => a.sigla === sigla)?.chave;
    return (chave ? resumo.atributosFinais[chave] : 0)
      + Math.floor(nivel / 2) + (bonusExtrasPericia.get(pericia) ?? 0);
  };

  const subtipoRaca = textoEscolhas(entrada.escolhasRaca);
  const caminhoClasse = textoEscolhas(entrada.escolhasClasse);
  return {
    personagem: {
      nome,
      papel: entrada.papel,
      sexo: entrada.sexo.trim(),
      raca: subtipoRaca ? `${racaOk.nome} (${subtipoRaca})` : racaOk.nome,
      classe: classeOk.nome,
      caminho: caminhoClasse,
      origem: origem?.nome ?? "",
      devocao: devocao?.nome ?? "",
      alinhamento: entrada.alinhamento,
      tamanho: resumo.tamanho,
      nivel,
      escolhasPoderPendentes: Math.max(0, nivel - 1),
      xp: 500 * nivel * (nivel - 1),
      xpProximoNivel: null,
      pvAtual: resumo.pvMax,
      pvMax: resumo.pvMax,
      pmAtual: resumo.pmMax,
      pmMax: resumo.pmMax,
      defesa: resumo.defesa,
      deslocamento: resumo.deslocamento,
      iniciativa: bonusFinalPericia("Iniciativa"),
      fortitude: bonusFinalPericia("Fortitude"),
      reflexos: bonusFinalPericia("Reflexos"),
      vontade: bonusFinalPericia("Vontade"),
      condicoes: "",
      dinheiroTO: Math.max(0, resumo.saldoT / 10),
      forca: resumo.atributosFinais.forca,
      destreza: resumo.atributosFinais.destreza,
      constituicao: resumo.atributosFinais.constituicao,
      inteligencia: resumo.atributosFinais.inteligencia,
      sabedoria: resumo.atributosFinais.sabedoria,
      carisma: resumo.atributosFinais.carisma,
      aparencia: entrada.aparencia.trim(),
      personalidade: entrada.personalidade ?? "",
      vinculo: entrada.vinculo ?? "",
      objetivo: entrada.objetivo ?? "",
      historia: entrada.historia ?? "",
    },
    pericias: periciasPlano,
    habilidades: habilidadesPlano,
    magias: magiasPlano,
    itens: itensPlano,
    resumo,
  };
}
