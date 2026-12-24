// Randomizar a criação de personagem: sorteia TODOS os campos do
// formulário de uma vez (nome, sexo, raça e escolhas raciais, classe e
// caminho, nível, origem e benefícios, devoção e poderes concedidos,
// alinhamento, atributos comprados com exatamente 10 pontos, perícias
// por fonte, poderes/magias iniciais legais, equipamento inicial dentro
// das proficiências e do dinheiro, aparência, personalidade, vínculo,
// objetivo e história), sempre gerando um personagem VÁLIDO pelas
// regras de criacao-regras.ts — o mesmo plano que o servidor valida em
// criarPersonagem. Nada é criado nem salvo aqui: só preenche o
// formulário, e o jogador edita o que quiser antes de concluir.
// Randomizar de novo sorteia outro personagem (reroll).
//
// Coerência mínima: atributos favorecem o atributo principal da classe,
// devoção respeita as exigências da classe (Clérigo/Frade escolhem um
// deus, Druida é de Allihanna, Paladino é bondoso) e combina com o
// alinhamento, magia só entra para conjurador ou pelos slots de
// raça/origem, e nome/textos combinam com raça, sexo, classe e origem.

import {
  ATRIBUTOS_CRIACAO, ESCOLAS_MAGIA_CRIACAO, OFICIOS_CRIACAO, PERICIAS_CRIACAO,
  atributoDaPericia, itemComumInicialCriacao, limiteBeneficiosOrigem,
  limitePericiasRaca, limitePoderesConcedidosCriacao, limitePoderesGeraisRaca,
  magiaElegivelClasse, magiaElegivelSlot, modosPericiaRacaPermitidos,
  montarPlanoCriacao, normalizarPericia, normalizarTexto,
  opcoesItemPacoteOrigemCriacao, proficienciasCriacao, regrasPericiasClasse,
  resumirCriacao, slotsMagiasExtras,
  type AtributosCriacao, type ChaveAtributo, type ClasseCatalogoCriacao,
  type DadosRegrasCriacao, type EntradaCriacaoPersonagem,
  type ItemCatalogoCriacao, type ModoPericiaRaca, type OrigemCatalogoCriacao,
  type PoderGeralCatalogoCriacao, type ProficienciaCriacao,
  type RacaCatalogoCriacao,
} from "../../server/src/criacao-regras";

export interface PersonagemRandomizado {
  /** Campos simples do formulário (f), já no formato dos inputs. */
  f: Record<string, string>;
  escolhasRaca: Record<string, string[]>;
  escolhasClasse: Record<string, string[]>;
  atributosBase: AtributosCriacao;
  atributosRacaEscolhidos: string[];
  periciaFixaClasseEscolhida: string;
  periciasClasse: string[];
  beneficiosOrigem: string[];
  periciasOrigemEspeciais: Record<string, string>;
  poderOrigemEscolhido: string;
  proficienciaOrigemEscolhida: ProficienciaCriacao | "";
  periciasInteligencia: string[];
  modoPericiaRaca: ModoPericiaRaca;
  periciasRaca: string[];
  periciasSubstitutas: string[];
  poderesGeraisRaca: string[];
  poderTormentaRaca: string;
  poderesConcedidos: string[];
  escolasMagia: string[];
  magiasClasse: string[];
  magiasExtras: string[];
  itemClasseInicial: string;
  armaSimplesInicial: string;
  armaProficienciaInicial: string;
  armaduraInicial: string;
  escudoInicial: boolean;
  escolhasPacote: Record<string, string>;
  carrinhoInicial: Record<string, number>;
  dadosDinheiroInicial: number[];
  /** A mesma criação estruturada que o formulário enviaria ao servidor. */
  entrada: EntradaCriacaoPersonagem;
}

export interface OpcoesRandomizar {
  /** Fonte de aleatoriedade (testes usam semente fixa). */
  rng?: () => number;
  /** Força raça/classe/nível (testes de cobertura); o sorteio faz o resto. */
  racaNome?: string;
  classeNome?: string;
  nivel?: number;
}

type Rng = () => number;

function inteiro(rng: Rng, maxExclusivo: number): number {
  return Math.floor(rng() * maxExclusivo);
}
function escolha<T>(rng: Rng, lista: readonly T[]): T {
  const item = lista[inteiro(rng, lista.length)];
  if (item === undefined) throw new Error("Lista vazia ao randomizar.");
  return item;
}
function embaralhar<T>(rng: Rng, lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = inteiro(rng, i + 1);
    const a = copia[i] as T;
    copia[i] = copia[j] as T;
    copia[j] = a;
  }
  return copia;
}
/** Amostra sem reposição, com peso por item (peso <= 0 nunca entra). */
function amostraPonderada<T>(
  rng: Rng, lista: readonly T[], quantidade: number, peso: (item: T) => number,
): T[] {
  const restantes = lista
    .map((item) => ({ item, peso: Math.max(0, peso(item)) }))
    .filter((e) => e.peso > 0);
  const escolhidos: T[] = [];
  while (escolhidos.length < quantidade && restantes.length > 0) {
    const total = restantes.reduce((soma, e) => soma + e.peso, 0);
    let sorteio = rng() * total;
    let indice = restantes.length - 1;
    for (let i = 0; i < restantes.length; i++) {
      sorteio -= restantes[i]?.peso ?? 0;
      if (sorteio <= 0) { indice = i; break; }
    }
    const [retirado] = restantes.splice(indice, 1);
    if (retirado) escolhidos.push(retirado.item);
  }
  return escolhidos;
}
function escolhaPonderada<T>(rng: Rng, lista: readonly T[], peso: (item: T) => number): T {
  const [item] = amostraPonderada(rng, lista, 1, peso);
  if (item === undefined) throw new Error("Nenhuma opção válida ao randomizar.");
  return item;
}

// ---- Coerência classe/atributo e devoção/alinhamento ----

const ATRIBUTO_PRINCIPAL_CLASSE: Record<string, ChaveAtributo> = {
  "Arcanista": "inteligencia", "Feiticeiro": "carisma", "Bárbaro": "forca",
  "Bardo": "carisma", "Bucaneiro": "destreza", "Caçador": "destreza",
  "Cavaleiro": "forca", "Clérigo": "sabedoria", "Druida": "sabedoria",
  "Guerreiro": "forca", "Inventor": "inteligencia", "Ladino": "destreza",
  "Lutador": "forca", "Nobre": "carisma", "Paladino": "forca",
  "Frade": "sabedoria", "Miragem": "destreza", "Samurai": "forca",
  "Mistico": "sabedoria",
};
const ATRIBUTO_SECUNDARIO_CLASSE: Record<string, ChaveAtributo> = {
  "Arcanista": "destreza", "Feiticeiro": "destreza", "Bárbaro": "constituicao",
  "Bardo": "destreza", "Bucaneiro": "carisma", "Caçador": "sabedoria",
  "Cavaleiro": "carisma", "Clérigo": "constituicao", "Druida": "constituicao",
  "Guerreiro": "constituicao", "Inventor": "destreza", "Ladino": "inteligencia",
  "Lutador": "destreza", "Nobre": "destreza", "Paladino": "carisma",
  "Frade": "constituicao", "Miragem": "sabedoria", "Samurai": "sabedoria",
  "Mistico": "destreza",
};

const ALINHAMENTOS_TODOS = [
  "Leal e Bondoso (LB)", "Neutro e Bondoso (NB)", "Caótico e Bondoso (CB)",
  "Leal e Neutro (LN)", "Neutro (N)", "Caótico e Neutro (CN)",
  "Leal e Maligno (LM)", "Neutro e Maligno (NM)", "Caótico e Maligno (CM)",
];
const ALINHAMENTOS_BONDOSOS = ALINHAMENTOS_TODOS.slice(0, 3);
const ALINHAMENTOS_NEUTROS = ["Leal e Neutro (LN)", "Neutro (N)", "Caótico e Neutro (CN)"];

/** Alinhamentos que combinam com cada deus (devoção coerente). */
const ALINHAMENTOS_DEUS: Record<string, string[]> = {
  "Aharadak": ["Caótico e Maligno (CM)", "Neutro e Maligno (NM)", "Caótico e Neutro (CN)"],
  "Allihanna": ["Leal e Neutro (LN)", "Neutro (N)", "Caótico e Neutro (CN)", "Neutro e Bondoso (NB)"],
  "Arsenal": ["Leal e Neutro (LN)", "Leal e Maligno (LM)", "Neutro (N)"],
  "Azgher": ["Leal e Bondoso (LB)", "Leal e Neutro (LN)", "Neutro e Bondoso (NB)"],
  "Hyninn": ["Caótico e Neutro (CN)", "Neutro (N)", "Caótico e Bondoso (CB)"],
  "Kallyadranoch": ["Leal e Maligno (LM)", "Neutro e Maligno (NM)", "Caótico e Maligno (CM)", "Leal e Neutro (LN)"],
  "Khalmyr": ["Leal e Bondoso (LB)", "Leal e Neutro (LN)"],
  "Lena": ["Leal e Bondoso (LB)", "Neutro e Bondoso (NB)"],
  "Lin-Wu": ["Leal e Bondoso (LB)", "Leal e Neutro (LN)"],
  "Marah": ["Neutro e Bondoso (NB)", "Caótico e Bondoso (CB)", "Leal e Bondoso (LB)"],
  "Megalokk": ["Caótico e Maligno (CM)", "Caótico e Neutro (CN)", "Neutro e Maligno (NM)"],
  "Nimb": ["Caótico e Neutro (CN)", "Caótico e Maligno (CM)", "Caótico e Bondoso (CB)", "Neutro (N)"],
  "Oceano": ["Neutro (N)", "Caótico e Neutro (CN)", "Leal e Neutro (LN)", "Neutro e Bondoso (NB)"],
  "Sszzaas": ["Leal e Maligno (LM)", "Neutro e Maligno (NM)", "Caótico e Maligno (CM)"],
  "Tanna-Toh": ["Leal e Neutro (LN)", "Leal e Bondoso (LB)", "Neutro (N)"],
  "Tenebra": ["Leal e Maligno (LM)", "Neutro e Maligno (NM)", "Leal e Neutro (LN)"],
  "Thwor": ["Leal e Maligno (LM)", "Caótico e Maligno (CM)", "Leal e Neutro (LN)"],
  "Thyatis": ["Leal e Bondoso (LB)", "Neutro e Bondoso (NB)", "Leal e Neutro (LN)"],
  "Valkaria": ["Caótico e Bondoso (CB)", "Caótico e Neutro (CN)", "Neutro e Bondoso (NB)"],
  "Wynna": ["Neutro (N)", "Neutro e Bondoso (NB)", "Caótico e Neutro (CN)", "Leal e Neutro (LN)"],
};

function alinhamentoSolto(rng: Rng, classe: ClasseCatalogoCriacao): string {
  if (classe.nome === "Paladino") return escolha(rng, ALINHAMENTOS_BONDOSOS);
  if (classe.nome === "Druida") return escolha(rng, ALINHAMENTOS_NEUTROS);
  // Herói de campanha na maioria das vezes; maligno aparece de vez em quando.
  return escolhaPonderada(rng, ALINHAMENTOS_TODOS, (a) =>
    a.includes("Maligno") ? 0.35 : a.includes("Bondoso") ? 2.2 : 1.6);
}

// ---- Atributos: gabaritos que custam exatamente 10 pontos ----
// Custo da compra: -1 devolve 1, 0 custa 0, +1 custa 1, +2 custa 2,
// +3 custa 4, +4 custa 7. Cada gabarito soma 10.
const GABARITOS_ATRIBUTOS: number[][] = [
  [3, 3, 2, 0, 0, 0], [3, 2, 2, 2, 0, 0], [4, 2, 1, 0, 0, 0],
  [3, 3, 1, 1, 0, 0], [2, 2, 2, 2, 2, 0], [3, 2, 2, 1, 1, 0],
  [4, 1, 1, 1, 0, 0], [4, 3, -1, 0, 0, 0], [3, 3, 2, 1, -1, 0],
  [2, 2, 2, 2, 1, 1], [4, 2, 2, -1, 0, 0], [3, 2, 1, 1, 1, 1],
];

function prioridadesAtributo(
  rng: Rng, classe: ClasseCatalogoCriacao,
): { chave: ChaveAtributo; pontos: number }[] {
  const principal = ATRIBUTO_PRINCIPAL_CLASSE[classe.nome] ?? "forca";
  const secundario = ATRIBUTO_SECUNDARIO_CLASSE[classe.nome] ?? "constituicao";
  const base: Record<ChaveAtributo, number> = {
    forca: classe.habilidadeMagica.ativo ? 6 : 26,
    destreza: 45, constituicao: 55, inteligencia: 16, sabedoria: 30, carisma: 20,
  };
  return ATRIBUTOS_CRIACAO.map((a) => ({
    chave: a.chave,
    pontos: (a.chave === principal ? 110 : a.chave === secundario ? 68 : base[a.chave])
      + rng() * 28,
  })).sort((x, y) => y.pontos - x.pontos);
}

function sortearAtributosBase(rng: Rng, classe: ClasseCatalogoCriacao): AtributosCriacao {
  const gabarito = [...escolha(rng, GABARITOS_ATRIBUTOS)].sort((a, b) => b - a);
  const ordem = prioridadesAtributo(rng, classe);
  // Na maioria das vezes o atributo principal fica com o maior valor;
  // de vez em quando o segundo maior, para não travar a variedade.
  if (rng() < 0.18 && ordem.length > 1) {
    const primeiro = ordem[0] as { chave: ChaveAtributo; pontos: number };
    ordem[0] = ordem[1] as { chave: ChaveAtributo; pontos: number };
    ordem[1] = primeiro;
  }
  const atributos = {
    forca: 0, destreza: 0, constituicao: 0,
    inteligencia: 0, sabedoria: 0, carisma: 0,
  } as AtributosCriacao;
  ordem.forEach((item, indice) => {
    atributos[item.chave] = gabarito[indice] ?? 0;
  });
  return atributos;
}

// ---- Pré-requisitos de poder (mesma leitura da validação) ----

interface ContextoPoder {
  finais: AtributosCriacao;
  nivel: number;
  treinadas: string[];
  conhecidos: string[];
  proficiencias: Set<ProficienciaCriacao>;
  devocao: string;
  raca: string;
  classe: string;
  nomesPoderesCatalogo: Set<string>;
  nomesRacasClasses: Set<string>;
}

function preRequisitoOk(preRequisitos: string, ctx: ContextoPoder): boolean {
  if (!preRequisitos.trim()) return true;
  for (const parteBruta of preRequisitos.split(/[,;]/)) {
    const parte = parteBruta.trim();
    if (!parte) continue;
    const n = normalizarTexto(parte);
    const atributo = parte.match(
      /^(Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma|For|Des|Con|Int|Sab|Car)\s+(-?\d+)$/i,
    );
    if (atributo) {
      const chave = ATRIBUTOS_CRIACAO.find((a) =>
        normalizarTexto(a.nome) === normalizarTexto(atributo[1] ?? "")
        || normalizarTexto(a.sigla) === normalizarTexto(atributo[1] ?? ""))?.chave;
      if (chave && ctx.finais[chave] < Number(atributo[2] ?? 0)) return false;
      continue;
    }
    const nivelMatch = n.match(/(\d+)\s*(?:o|º)?\s*nivel/);
    if (nivelMatch && ctx.nivel < Number(nivelMatch[1])) return false;
    if (n.includes("proficiencia com armaduras pesadas")
      && !ctx.proficiencias.has("armadura-pesada")) return false;
    if (n.includes("proficiencia com armas marciais")
      && !ctx.proficiencias.has("marcial")) return false;
    if (n.includes("proficiencia com escudos")
      && !ctx.proficiencias.has("escudo")) return false;
    const treinado = parte.match(/^treinado em\s+(.+)$/i);
    if (treinado?.[1]
      && !ctx.treinadas.includes(normalizarPericia(treinado[1]))) return false;
    if (n.startsWith("devoto de")) {
      if (!ctx.devocao || !n.includes(normalizarTexto(ctx.devocao))) return false;
      continue;
    }
    // Poder da Tormenta que pede outros poderes da Tormenta: só entra
    // se o personagem já tiver algum (coerência; a validação é branda).
    if (/poder(?:es)? da tormenta/.test(n)
      && !ctx.conhecidos.some((c) => /tormenta/i.test(c))) return false;
    // Pré-requisito que é outro poder do catálogo precisa já estar na ficha.
    if (ctx.nomesPoderesCatalogo.has(n)
      && !ctx.conhecidos.some((c) => normalizarTexto(c) === n)) return false;
    // Pré-requisito de raça/classe nomeada precisa bater com a ficha.
    if (ctx.nomesRacasClasses.has(n)
      && n !== normalizarTexto(ctx.raca) && n !== normalizarTexto(ctx.classe)) return false;
  }
  return true;
}

// ---- Nomes por raça/sexo ----

interface NomesRaca { masculino: string[]; feminino: string[]; neutro: string[]; epitetos: string[] }

const NOMES_GENERICOS: NomesRaca = {
  masculino: ["Alden", "Breno", "Caio", "Dario", "Enzo", "Fabio", "Gael", "Heitor", "Igor", "Jonas", "Kaique", "Leon", "Murilo", "Natan", "Otavio", "Pietro", "Ramon", "Silas", "Tiago", "Vitor"],
  feminino: ["Alice", "Beatriz", "Cecilia", "Dandara", "Elisa", "Fernanda", "Giovana", "Helena", "Iara", "Luiza", "Katia", "Larissa", "Mirela", "Nina", "Olivia", "Paloma", "Renata", "Sofia", "Taina", "Valentina"],
  neutro: ["Alex", "Ari", "Cris", "Dani", "Elis", "Fran", "Gael", "Iris", "Jaci", "Kai", "Luan", "Mika", "Noa", "Ravi", "Sam", "Taua"],
  epitetos: ["das Estradas", "do Rio Claro", "da Ponte Velha", "do Vento Sul", "da Feira Livre", "do Porto", "das Colinas", "do Mercado"],
};

const NOMES_POR_SABOR: Record<string, NomesRaca> = {
  elfo: {
    masculino: ["Aelar", "Caelum", "Elion", "Faelar", "Galadren", "Ithil", "Laeron", "Naeris", "Sylvar", "Thalor", "Vaelis", "Yllan"],
    feminino: ["Aelara", "Caelith", "Elowen", "Faelith", "Galadriel", "Ithilwen", "Laerith", "Naerys", "Sylvara", "Thalora", "Vaelith", "Yllara"],
    neutro: ["Aelis", "Caelis", "Elion", "Ithil", "Laeris", "Naelis", "Sylis", "Thalis"],
    epitetos: ["da Floresta Antiga", "do Luar", "das Folhas Eternas", "do Rio Prateado", "da Torre Serena"],
  },
  anao: {
    masculino: ["Baldur", "Dorin", "Fundin", "Gimli", "Hador", "Kazrik", "Morin", "Nori", "Rurik", "Thorin", "Ulfar", "Vondal"],
    feminino: ["Astrid", "Bera", "Dagmar", "Freya", "Gudrun", "Hilda", "Kara", "Marta", "Runa", "Sigrid", "Thora", "Vera"],
    neutro: ["Borin", "Dara", "Korin", "Mira", "Rurik", "Sanna", "Tora", "Vadin"],
    epitetos: ["Barba-de-Ferro", "do Clã da Montanha", "Martelo Firme", "da Mina Profunda", "Escudo de Pedra", "do Salão de Granito"],
  },
  goblin: {
    masculino: ["Bix", "Drek", "Fizz", "Gob", "Krik", "Mox", "Nix", "Pik", "Rix", "Snik", "Tix", "Zab"],
    feminino: ["Bixa", "Dreka", "Fizza", "Krika", "Moxa", "Nixa", "Pika", "Rixa", "Snika", "Tixa", "Zaba", "Lika"],
    neutro: ["Bix", "Fizz", "Krik", "Mox", "Nix", "Pik", "Rix", "Tix"],
    epitetos: ["Dedo-Leve", "do Beco", "Olho-Vivo", "da Feira", "Pé-Ligeiro", "do Esgoto Dourado"],
  },
  orc: {
    masculino: ["Agrok", "Brakka", "Durgan", "Ghorza", "Karguk", "Morgath", "Nargol", "Rukgar", "Thokk", "Uzgash", "Vorgak", "Zargul"],
    feminino: ["Agra", "Brakka", "Durga", "Ghorza", "Karga", "Morga", "Narga", "Rukka", "Thokka", "Uzga", "Vorga", "Zarga"],
    neutro: ["Brak", "Durg", "Ghor", "Karg", "Morg", "Ruk", "Thok", "Vorg"],
    epitetos: ["Presa Quebrada", "do Clã da Cinza", "Mão de Ferro", "da Estepe", "Grito de Guerra"],
  },
  minotauro: {
    masculino: ["Asterion", "Brasidas", "Damon", "Euristo", "Gorgias", "Kallias", "Leandros", "Menelaos", "Nikias", "Perseu", "Theron", "Xenon"],
    feminino: ["Ariadne", "Berenice", "Cassandra", "Demetra", "Eudora", "Galatea", "Helene", "Ianthe", "Kallisto", "Melina", "Nike", "Theodora"],
    neutro: ["Aster", "Damon", "Euris", "Kallias", "Nike", "Theron"],
    epitetos: ["Chifre de Bronze", "do Labirinto", "do Mar Egeu", "Casco Firme", "da Arena"],
  },
  qareen: {
    masculino: ["Amir", "Basim", "Cem", "Dawud", "Emir", "Farid", "Hakim", "Idris", "Jamil", "Karim", "Nasir", "Rashid"],
    feminino: ["Amira", "Basima", "Cemile", "Dalia", "Emira", "Farida", "Hakima", "Idrisa", "Jamila", "Samira", "Nasira", "Rashida"],
    neutro: ["Amir", "Cem", "Dalia", "Emir", "Jamil", "Karim", "Nasir", "Rashid"],
    epitetos: ["da Lâmpada", "do Deserto", "da Caravana", "do Oásis", "das Dunas"],
  },
  golem: {
    masculino: ["Basalto", "Bronze", "Ferro", "Granito", "Marmore", "Obsidiana", "Pedra", "Quartzo"],
    feminino: ["Argila", "Bronze", "Ferro", "Granito", "Marmore", "Obsidiana", "Pedra", "Quartzo"],
    neutro: ["Basalto", "Bronze", "Ferro", "Granito", "Marmore", "Obsidiana", "Pedra", "Quartzo"],
    epitetos: ["o Desperto", "a Desperta", "do Ateliê", "da Forja Antiga", "o Guardião", "a Guardiã"],
  },
  natureza: {
    masculino: ["Alder", "Briar", "Cedro", "Dario", "Espinho", "Freixo", "Gael", "Hortela", "Ipe", "Jatoba", "Loureiro", "Musgo"],
    feminino: ["Acacia", "Briar", "Cerejeira", "Dalia", "Esmeralda", "Flor", "Gaia", "Hortensia", "Iris", "Jasmim", "Lavanda", "Magnolia"],
    neutro: ["Alder", "Briar", "Cedro", "Flor", "Gael", "Iris", "Musgo", "Salvia"],
    epitetos: ["da Clareira", "do Bosque", "da Nascente", "das Folhas", "do Carvalho Velho"],
  },
  grego: {
    masculino: ["Adonis", "Basilio", "Cirilo", "Damiao", "Elias", "Fotis", "Gregorio", "Hector", "Icaro", "Leandro", "Nestor", "Orfeu"],
    feminino: ["Agata", "Basilia", "Circe", "Dafne", "Electra", "Fotini", "Galatea", "Helena", "Ifigenia", "Leda", "Medusa", "Penelope"],
    neutro: ["Adonis", "Cirilo", "Dafne", "Elias", "Hector", "Leda", "Nestor", "Orfeu"],
    epitetos: ["do Mar Egeu", "das Ilhas", "do Olimpo", "da Costa Serena", "do Vento Norte"],
  },
  oriental: {
    masculino: ["Akira", "Daichi", "Haru", "Itsuki", "Kaito", "Kenji", "Ren", "Ryo", "Sora", "Takeshi", "Yamato", "Yuki"],
    feminino: ["Akari", "Chiyo", "Hana", "Itsuki", "Kaede", "Keiko", "Mei", "Rin", "Sakura", "Tomoe", "Yamato", "Yuki"],
    neutro: ["Akira", "Haru", "Itsuki", "Kaito", "Ren", "Rin", "Sora", "Yuki"],
    epitetos: ["do Rio Sereno", "da Montanha Névoa", "do Bambuzal", "da Lagoa", "do Vento Leste"],
  },
  fera: {
    masculino: ["Argo", "Breno", "Corvo", "Dente", "Fera", "Tigre", "Lobo", "Mordida", "Presa", "Rugido", "Trovão", "Uivo"],
    feminino: ["Arga", "Brena", "Corva", "Dente", "Fera", "Tigresa", "Loba", "Mordida", "Presa", "Rugido", "Tempestade", "Uivo"],
    neutro: ["Argo", "Corvo", "Dente", "Fera", "Lobo", "Presa", "Rugido", "Uivo"],
    epitetos: ["da Alcateia", "da Savana", "do Ermo", "da Mata Fechada", "do Rio Bravo"],
  },
};

function saborNome(raca: RacaCatalogoCriacao): NomesRaca {
  const nome = normalizarTexto(raca.nome);
  if (/elfo/.test(nome)) return NOMES_POR_SABOR.elfo as NomesRaca;
  if (nome === "anao") return NOMES_POR_SABOR.anao as NomesRaca;
  if (/goblin|hobgoblin|bugbear/.test(nome)) return NOMES_POR_SABOR.goblin as NomesRaca;
  if (/orc|ogro|gnoll|finntroll|troglodita|meio-gigante/.test(nome)) return NOMES_POR_SABOR.orc as NomesRaca;
  if (nome === "minotauro") return NOMES_POR_SABOR.minotauro as NomesRaca;
  if (/meio-genio/.test(nome)) return NOMES_POR_SABOR.qareen as NomesRaca;
  if (nome === "golem") return NOMES_POR_SABOR.golem as NomesRaca;
  if (/meio-driade|silfide|duende|satiro|centauro|harpia/.test(nome)) return NOMES_POR_SABOR.natureza as NomesRaca;
  if (/medusa|nagah|sereia|meio-anjo|meio-demonio|meio-dragao|eira/.test(nome)) return NOMES_POR_SABOR.grego as NomesRaca;
  if (/tengu|kappa/.test(nome)) return NOMES_POR_SABOR.oriental as NomesRaca;
  if (/heranca|meio-gnomo/.test(nome)) return NOMES_POR_SABOR.fera as NomesRaca;
  return NOMES_GENERICOS;
}

function sortearNome(
  rng: Rng, raca: RacaCatalogoCriacao, sexo: string,
): string {
  const nomes = saborNome(raca);
  const lista = sexo === "Masculino" ? nomes.masculino
    : sexo === "Feminino" ? nomes.feminino : nomes.neutro;
  let nome = escolha(rng, lista);
  // Sobrenome ou epíteto em parte dos sorteios, para variar a ficha.
  if (rng() < 0.45) {
    const sobrenomes = ["Almeida", "Barros", "Cardoso", "Duarte", "Esteves", "Ferreira", "Gomes", "Henriques", "Macedo", "Nogueira", "Pacheco", "Queiroz", "Ribeiro", "Sales", "Teixeira", "Valente"];
    nome = rng() < 0.5
      ? `${nome} ${escolha(rng, sobrenomes)}`
      : `${nome} ${escolha(rng, nomes.epitetos)}`;
  }
  return nome.slice(0, 80);
}

// ---- Textos de história (aparência, personalidade, vínculo, objetivo) ----

function racaTexto(raca: RacaCatalogoCriacao): string {
  const nome = normalizarTexto(raca.nome);
  if (nome.startsWith("heranca")) {
    return `da linhagem ${raca.nome.replace(/^Herança\s+/i, "").toLowerCase()}`;
  }
  if (nome.startsWith("nagah")) return "nagah";
  if (nome === "sereia/tritao") return "do povo do mar";
  const exibicao = raca.alias || raca.nome;
  return exibicao.toLowerCase();
}

function tracoRaca(rng: Rng, raca: RacaCatalogoCriacao, escolhasRaca: Record<string, string[]>): string {
  const nome = normalizarTexto(raca.nome);
  const chassi = (escolhasRaca["Chassi"] ?? [])[0];
  const tracos: [RegExp, string[]][] = [
    [/anao/, ["barba trançada com anéis de bronze", "ombros largos e mãos de ferreiro", "cabelo preso em tranças grossas"]],
    [/elfo/, ["orelhas longas e pontudas", "traços finos e olhar antigo", "postura elegante e passos silenciosos"]],
    [/goblin/, ["orelhas pontudas e sorriso esperto", "olhos grandes e vivos", "dedos longos e ágeis"]],
    [/corrompido/, ["uma deformidade sutil da Tormenta no corpo", "olhos com um brilho avermelhado incomum", "marcas avermelhadas na pele"]],
    [/minotauro/, ["chifres curvos e focinho bovino", "pescoço musculoso e chifres polidos", "cascos firmes e olhar severo"]],
    [/meio-genio/, ["tatuagens místicas que brilham de leve", "pele com um tom incomum e olhos luminosos", "símbolos arcanos desenhados nos braços"]],
    [/golem/, [`corpo de ${chassi ? chassi.toLowerCase() : "pedra"} com juntas reforçadas`, "olhos que brilham como brasas", "placas do corpo marcadas por runas antigas"]],
    [/pequeninos/, ["estatura baixa e pés descalços e peludos", "rosto jovial e bochechas rosadas", "cabelo cacheado e sorriso fácil"]],
    [/meio-gnomo/, ["óculos de lentes grossas e ferramentas no cinto", "cabelo espetado e olhar curioso", "dedos manchados de pólvora e tinta"]],
    [/medusa/, ["serpentes vivas no lugar do cabelo", "olhos que evitam encarar por muito tempo", "escamas discretas nos ombros"]],
    [/sereia/, ["escamas iridescentes nos braços", "cabelo que parece sempre úmido", "voz melodiosa de canção do mar"]],
    [/esqueleto/, ["ossos limpos e olhos com luz espectral", "mandíbula que estala ao falar", "roupas presas ao esqueleto com fivelas"]],
    [/silfide/, ["asas translúcidas de libélula", "corpo minúsculo e leve como pluma", "brilho feérico ao redor do cabelo"]],
    [/meio-anjo/, ["asas claras nas costas", "halo discreto de luz sobre a cabeça", "olhos dourados e serenos"]],
    [/meio-demonio/, ["chifres curtos e cauda fina", "olhos avermelhados e sorriso afiado", "pele com tom avermelhado"]],
    [/troglodita/, ["escamas grossas e crista nas costas", "focinho reptiliano e garras curtas", "pele áspera de tons terrosos"]],
    [/bugbear|gnoll|finntroll|ogro|orc/, ["presas inferiores aparentes", "pelagem grossa nos antebraços", "cicatrizes de brigas antigas"]],
    [/centauro/, ["corpo inferior de cavalo forte", "crina trançada com fitas", "cascos ferrados e cauda longa"]],
    [/harpia/, ["asas grandes de penas escuras", "garras nos pés e voz cortante", "penas misturadas ao cabelo"]],
    [/hobgoblin/, ["postura militar e olhar disciplinado", "pele avermelhada e mandíbula firme", "cabelo cortado rente"]],
    [/meio-dragao/, ["escamas brilhantes nos braços e no pescoço", "chifres pequenos e olhos reptilianos", "asas dracônicas dobradas nas costas"]],
    [/kappa/, ["casco nas costas e prato d'água na cabeça", "pele esverdeada e bico curto", "mãos com membranas entre os dedos"]],
    [/nagah/, ["cauda longa de serpente no lugar das pernas", "escamas coloridas da cintura para baixo", "língua bifurcada e olhar hipnótico"]],
    [/heranca/, ["traços animais discretos no rosto e nas mãos", "orelhas e sentidos aguçados de fera", "marcas de pelagem/escamas da linhagem"]],
    [/tengu/, ["bico longo e penas negras", "asas escuras dobradas nas costas", "olhos astutos de corvo"]],
    [/duende/, ["orelhas enormes e sorriso travesso", "cabelo espetado de cores vivas", "roupas remendadas com retalhos coloridos"]],
    [/satiro/, ["chifres curvos e pernas de bode", "cascos fendidos e barba rala", "flauta sempre pendurada no pescoço"]],
    [/meio-driade/, ["cabelo com folhas e flores vivas", "pele com tons esverdeados", "olhos da cor da mata"]],
  ];
  for (const [padrao, opcoes] of tracos) {
    if (padrao.test(nome)) return escolha(rng, opcoes);
  }
  return escolha(rng, ["olhar firme e postura de aventureiro", "cicatriz discreta no queixo", "semblante marcado pela estrada"]);
}

const CORES_CABELO = ["castanho", "preto", "loiro", "ruivo", "grisalho", "branco", "azul-escuro", "verde-musgo", "vermelho-vivo", "prateado"];
const CORES_OLHOS = ["castanhos", "verdes", "azuis", "âmbar", "cinzentos", "dourados", "violeta", "negros"];
const TONS_PELE = ["pele morena", "pele clara", "pele negra", "pele bronzeada de estrada", "pele pálida", "pele olivácea"];

function vestimentaClasse(rng: Rng, classe: ClasseCatalogoCriacao): string {
  const porClasse: Record<string, string[]> = {
    "Arcanista": ["manto de conjurador com bolsos de componentes", "túnica bordada com símbolos arcanos"],
    "Feiticeiro": ["roupas chamativas que combinam com a linhagem", "manto leve com detalhes sobrenaturais"],
    "Bárbaro": ["peles e couro reforçado, sem enfeite supérfluo", "cinto largo e braçadeiras de couro"],
    "Bardo": ["roupas coloridas de artista de estrada", "capa curta e instrumento sempre à mão"],
    "Bucaneiro": ["casaco de marinheiro e lenço no pescoço", "botas altas e cinto de fivelas"],
    "Caçador": ["couro camuflado e capa de mata", "roupas de couro gasto e aljava nas costas"],
    "Cavaleiro": ["tabardo com brasão e postura nobre", "armadura bem cuidada e capa curta"],
    "Clérigo": ["vestes sacerdotais e símbolo sagrado no peito", "manto de templo com bordados da fé"],
    "Druida": ["roupas de fibras naturais e capa de folhas", "couro simples e amuletos de madeira"],
    "Guerreiro": ["armadura prática e cinto de armas", "couro e metal sem enfeite, prontos para a luta"],
    "Inventor": ["avental de oficina cheio de bolsos", "luvas de trabalho e ferramentas penduradas"],
    "Ladino": ["roupas escuras e justas, cheias de bolsos escondidos", "capa com capuz e botas silenciosas"],
    "Lutador": ["faixas nas mãos e roupas leves de treino", "cinto de campeão e ombros à mostra"],
    "Nobre": ["roupas finas de corte impecável", "casaco elegante e anel de família"],
    "Paladino": ["armadura polida e símbolo do bem no peito", "capa clara e postura exemplar"],
    "Frade": ["hábito simples e sandálias de estrada", "vestes humildes e contas de oração"],
    "Miragem": ["roupas leves de viajante do deserto", "véus e tecidos que confundem o olhar"],
    "Samurai": ["vestes tradicionais e espada na cintura", "armadura lamelar bem amarrada"],
    "Mistico": ["mantos com símbolos elementais", "roupas que mudam de tom com a luz"],
  };
  return escolha(rng, porClasse[classe.nome] ?? ["roupas de viajante bem cuidadas"]);
}

interface TextosSorteados {
  aparencia: string;
  personalidade: string;
  vinculo: string;
  objetivo: string;
  historia: string;
}

function sortearTextos(
  rng: Rng,
  dados: {
    nome: string; sexo: string; raca: RacaCatalogoCriacao;
    classe: ClasseCatalogoCriacao; origem: OrigemCatalogoCriacao | undefined;
    devocao: string; alinhamento: string; escolhasRaca: Record<string, string[]>;
    arma: string; armadura: string;
  },
): TextosSorteados {
  const { nome, raca, classe, origem, devocao } = dados;
  const origemTexto = origem ? origem.nome.toLowerCase() : "propósito de criação";
  const traco = tracoRaca(rng, raca, dados.escolhasRaca);
  const semCabelo = /golem|esqueleto/.test(normalizarTexto(raca.nome));
  const aparencia = [
    `${nome}, ${racaTexto(raca)} no caminho de ${classe.nome.toLowerCase()}, tem ${traco}.`,
    semCabelo
      ? `Olhos ${escolha(rng, CORES_OLHOS)} e presença impossível de ignorar.`
      : `Tem ${escolha(rng, TONS_PELE)}, cabelo ${escolha(rng, CORES_CABELO)} e olhos ${escolha(rng, CORES_OLHOS)}.`,
    `Veste ${vestimentaClasse(rng, classe)}${dados.armadura ? ` e ${dados.armadura.toLowerCase()}` : ""}, segurando ${dados.arma.toLowerCase()} com naturalidade.`,
  ].join(" ");

  const tracosPersonalidade = [
    "coragem teimosa", "curiosidade sem freio", "lealdade feroz aos companheiros",
    "humor afiado mesmo no perigo", "paciência de pedra", "orgulho difícil de dobrar",
    "compaixão por quem sofre", "desconfiança de autoridades", "ambição de deixar um nome",
    "calma estranha em batalha", "generosidade com estranhos", "teimosia lendária",
  ];
  const defeitos = [
    "fala antes de pensar", "não recusa um desafio", "guarda rancor por anos",
    "se distrai com qualquer mistério", "detesta ficar devendo favor",
    "confia rápido demais em rostos simpáticos", "não sabe pedir ajuda",
    "aposta alto quando está entediado",
  ];
  const [t1, t2] = amostraPonderada(rng, tracosPersonalidade, 2, () => 1);
  const personalidade = `Personalidade marcada por ${t1} e ${t2}. `
    + `Como defeito, ${escolha(rng, defeitos)} — e sabe disso, mesmo que não admita em voz alta.`
    + (devocao ? ` A fé em ${devocao} aparece nas decisões difíceis.` : "");

  const vinculos = origem
    ? [
        `As pessoas ligadas à vida de ${origemTexto} que ficaram para trás; cartas e notícias de lá ainda mexem com ${nome}.`,
        `Um mentor da época de ${origemTexto}, a quem deve o que sabe e uma promessa ainda não cumprida.`,
        `O lugar onde cresceu como ${origemTexto}; jurou voltar um dia em condições de ajudar quem ficou.`,
        `Um companheiro de estrada conhecido nos tempos de ${origemTexto}, desaparecido há meses sem deixar rastro.`,
      ]
    : [
        `Quem deu propósito à sua criação; a última ordem recebida ainda ecoa na memória de ${nome}.`,
        `O ateliê onde despertou e as mãos que o montaram peça por peça.`,
      ];
  const vinculo = escolha(rng, vinculos);

  const objetivos = [
    `Fazer nome como ${classe.nome.toLowerCase()} e provar que o passado de ${origemTexto} não define o futuro.`,
    `Reunir riqueza e influência suficientes para nunca mais depender de ninguém.`,
    `Encontrar respostas sobre um mistério ligado à própria origem e fechar esse capítulo.`,
    devocao
      ? `Servir a ${devocao} com feitos que honrem a fé e protejam quem não pode se defender.`
      : `Proteger as estradas e povoados por onde passa, um trabalho de cada vez.`,
    `Dominar por completo o caminho de ${classe.nome.toLowerCase()} e ser reconhecido por isso em Arton.`,
    `Juntar o bastante para quitar uma dívida antiga e começar a vida do zero.`,
  ];
  const objetivo = escolha(rng, objetivos);

  const eventos = [
    "um ataque de monstros à estrada mudou tudo",
    "uma proposta impossível de recusar apareceu na hora certa",
    "um encontro com aventureiros de passagem acendeu a vontade de partir",
    "uma injustiça presenciada de perto não saiu mais da cabeça",
    "um mapa antigo caiu nas mãos erradas — ou nas certas",
    "a rotina apertou até não caber mais nos sonhos",
  ];
  const historia = [
    origem
      ? `${nome} cresceu na vida de ${origemTexto}, aprendendo na prática o que os livros não ensinam.`
      : `${nome} despertou com um propósito claro e poucas respostas sobre quem o definiu.`,
    `Com o tempo, o talento para o caminho de ${classe.nome.toLowerCase()} ficou evidente para quem convivia de perto.`,
    `Então, ${escolha(rng, eventos)}: ${nome} arrumou a mochila, conferiu o equipamento e partiu.`,
    devocao
      ? `A devoção a ${devocao} virou bússola nas encruzilhadas, sem apagar as dúvidas.`
      : `Sem deus nem senhor, ${nome} confia no próprio julgamento — e nos companheiros de estrada.`,
    `Agora busca ${objetivo.charAt(0).toLowerCase()}${objetivo.slice(1)}`,
  ].join(" ");

  return { aparencia, personalidade, vinculo, objetivo, historia };
}

// ---- Montagem do candidato (validado antes de entregar) ----

function entradaVazia(papel: "principal" | "aliado"): EntradaCriacaoPersonagem {
  return {
    nome: "", papel, sexo: "", raca: "", classe: "", origem: "", devocao: "",
    alinhamento: "", nivel: 1,
    atributosBase: {
      forca: 0, destreza: 0, constituicao: 0,
      inteligencia: 0, sabedoria: 0, carisma: 0,
    },
    atributosRacaEscolhidos: [], escolhasRaca: {}, escolhasClasse: {},
    beneficiosOrigem: [], periciasClasse: [], periciasInteligencia: [],
    periciasRaca: [], periciasSubstitutas: [], poderesGeraisRaca: [],
    poderesConcedidos: [], escolasMagia: [], magiasClasse: [], magiasExtras: [],
    equipamento: {
      armaSimples: "", escudo: false, pacoteEscolhas: {},
      compras: [], dadosDinheiroInicial: [],
    },
    aparencia: "", personalidade: "", vinculo: "", objetivo: "", historia: "",
  };
}

function poolPoderes(
  regras: DadosRegrasCriacao, grupos: string[],
): PoderGeralCatalogoCriacao[] {
  const vistos = new Set<string>();
  return [...regras.poderesGerais, ...regras.poderes].filter((poder) => {
    const grupo = poder.grupo ?? poder.tipo ?? "";
    if (!grupos.some((g) => normalizarTexto(g) === normalizarTexto(grupo))) return false;
    const chave = `${normalizarTexto(poder.nome)}|${normalizarTexto(grupo)}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

function gerarCandidato(
  regras: DadosRegrasCriacao,
  itens: ItemCatalogoCriacao[],
  papel: "principal" | "aliado",
  opcoes: OpcoesRandomizar,
  rng: Rng,
): PersonagemRandomizado {
  const entrada = entradaVazia(papel);
  entrada.nivel = opcoes.nivel != null
    ? Math.max(1, Math.min(20, Math.trunc(opcoes.nivel)))
    : rng() < 0.8 ? 1 : rng() < 0.6 ? 2 : 3;
  const nivel = entrada.nivel;

  const classe = opcoes.classeNome
    ? regras.classes.find((c) => normalizarTexto(c.nome) === normalizarTexto(opcoes.classeNome ?? ""))
    : escolha(rng, regras.classes);
  if (!classe) throw new Error(`Classe “${opcoes.classeNome}” não está no catálogo.`);
  const raca = opcoes.racaNome
    ? regras.racas.find((r) => normalizarTexto(r.nome) === normalizarTexto(opcoes.racaNome ?? "")
      || (r.alias !== "" && normalizarTexto(r.alias) === normalizarTexto(opcoes.racaNome ?? "")))
    : escolha(rng, regras.racas);
  if (!raca) throw new Error(`Raça “${opcoes.racaNome}” não está no catálogo.`);
  entrada.classe = classe.nome;
  entrada.raca = raca.nome;
  const ehGolem = normalizarTexto(raca.nome) === "golem";

  // Origem: golem não escolhe; as demais precisam ter benefícios
  // suficientes para o limite que a validação exige.
  const origensValidas = regras.origens.filter((o) => {
    const limite = limiteBeneficiosOrigem(o);
    return limite === 0 || o.pericias.length + o.poderes.length >= limite;
  });
  const origem: OrigemCatalogoCriacao | undefined = ehGolem
    ? undefined : escolha(rng, origensValidas);
  entrada.origem = origem?.nome ?? "";

  // Sexo coerente com a raça (nagah macho/fêmea; golem pode não ter).
  const nomeRacaNorm = normalizarTexto(raca.nome);
  let sexo = "";
  let sexoOutro = "";
  if (nomeRacaNorm === "nagah (macho)") sexo = "Masculino";
  else if (nomeRacaNorm === "nagah (femea)") sexo = "Feminino";
  else if (ehGolem && rng() < 0.4) { sexo = "__outro"; sexoOutro = "Não se aplica (construto)"; }
  else {
    const sorteio = rng();
    if (sorteio < 0.45) sexo = "Masculino";
    else if (sorteio < 0.9) sexo = "Feminino";
    else {
      sexo = "__outro";
      sexoOutro = escolha(rng, ["Não-binário", "Gênero fluido", "Sem gênero definido"]);
    }
  }
  const sexoFinal = sexo === "__outro" ? sexoOutro : sexo;
  entrada.sexo = sexoFinal;
  entrada.nome = sortearNome(rng, raca, sexoFinal);

  // Escolhas de classe até o nível (caminho, linhagem, afinidade...).
  const escolhasClasse: Record<string, string[]> = {};
  for (const hab of classe.listaHabilidades) {
    if (!hab.escolha) continue;
    if (hab.titulo === "Tipo de ataque" || hab.titulo === "Ofício") continue;
    if (hab.nivel != null && hab.nivel > nivel) continue;
    escolhasClasse[hab.titulo] = amostraPonderada(
      rng, hab.poderes.map((p) => p.nome), hab.nEscolha, () => 1);
  }
  entrada.escolhasClasse = escolhasClasse;

  // Devoção e alinhamento juntos, respeitando a exigência da classe.
  const linhagemAbencoada = classe.nome === "Feiticeiro"
    && (escolhasClasse["Linhagens Sobrenaturais"] ?? []).includes("Linhagem Abençoada");
  const paladinoDevoto = classe.nome === "Paladino"
    && (escolhasClasse["Abençoado"] ?? []).includes("Devoto");
  const devocaoObrigatoria = ["Clérigo", "Frade", "Druida"].includes(classe.nome)
    || paladinoDevoto || linhagemAbencoada;
  let devocao = "";
  let alinhamento = "";
  if (classe.nome === "Druida") {
    devocao = "Allihanna";
    alinhamento = escolha(rng, ALINHAMENTOS_NEUTROS);
  } else if (devocaoObrigatoria) {
    const deuses = paladinoDevoto
      ? regras.divindades.filter((d) =>
          (ALINHAMENTOS_DEUS[d.nome] ?? []).some((a) => a.includes("Bondoso")))
      : regras.divindades;
    devocao = escolha(rng, deuses).nome;
    const compativeis = (ALINHAMENTOS_DEUS[devocao] ?? ALINHAMENTOS_TODOS)
      .filter((a) => classe.nome !== "Paladino" || a.includes("Bondoso"));
    alinhamento = escolha(rng, compativeis.length ? compativeis : ALINHAMENTOS_BONDOSOS);
  } else {
    alinhamento = alinhamentoSolto(rng, classe);
    const chanceSemDeus = classe.nome === "Paladino" ? 0.7 : 0.45;
    if (rng() >= chanceSemDeus) {
      const compativeis = regras.divindades.filter((d) =>
        (ALINHAMENTOS_DEUS[d.nome] ?? []).includes(alinhamento));
      if (compativeis.length) devocao = escolha(rng, compativeis).nome;
    }
  }
  entrada.devocao = devocao;
  entrada.alinhamento = alinhamento;

  // Escolhas raciais (chassi, deformidades, bênção, presentes...).
  // Versátil/Memória Póstuma entram pelo modo de perícia da raça.
  const escolhasRaca: Record<string, string[]> = {};
  for (const hab of raca.habilidades) {
    if (!hab.escolha) continue;
    if (hab.titulo === "Versátil" || hab.titulo === "Memória Póstuma") continue;
    const opcoesHab = hab.poderes.map((p) => p.nome);
    if (hab.titulo === "Deformidades" && rng() < 0.3
      && opcoesHab.includes("Poder da tormenta")) {
      const outra = escolha(rng, opcoesHab.filter((o) => o !== "Poder da tormenta"));
      escolhasRaca[hab.titulo] = embaralhar(rng, ["Poder da tormenta", outra]);
    } else {
      escolhasRaca[hab.titulo] = amostraPonderada(
        rng, opcoesHab, hab.nEscolha, (nome) => (nome === "Mashin" ? 2 : 1));
    }
  }
  entrada.escolhasRaca = escolhasRaca;

  // Atributos comprados (exatamente 10 pontos) + flexíveis da raça.
  entrada.atributosBase = sortearAtributosBase(rng, classe);
  let resumo = resumirCriacao(entrada, regras, itens);
  const prioridades = prioridadesAtributo(rng, classe);
  const atributosRacaEscolhidos = prioridades
    .filter((item) => !resumo.atributosRacaProibidos.includes(item.chave))
    .slice(0, resumo.atributosFlexiveisRaca)
    .map((item) => ATRIBUTOS_CRIACAO.find((a) => a.chave === item.chave)?.nome ?? item.chave);
  entrada.atributosRacaEscolhidos = atributosRacaEscolhidos;
  resumo = resumirCriacao(entrada, regras, itens);
  const finais = resumo.atributosFinais;
  const valorAtributoPericia = (nomePericia: string): number => {
    const sigla = atributoDaPericia(nomePericia);
    const chave = ATRIBUTOS_CRIACAO.find((a) => a.sigla === sigla)?.chave;
    return chave ? finais[chave] : 0;
  };
  const pesoPericia = (nomePericia: string): number =>
    1 + Math.max(0, valorAtributoPericia(nomePericia)) * 0.9;

  // Contexto de pré-requisitos (atualizado conforme os poderes entram).
  const nomesPoderesCatalogo = new Set(
    [...regras.poderesGerais, ...regras.poderes].map((p) => normalizarTexto(p.nome)));
  const nomesRacasClasses = new Set([
    ...regras.racas.flatMap((r) => [normalizarTexto(r.nome), normalizarTexto(r.alias)]),
    ...regras.classes.map((c) => normalizarTexto(c.nome)),
  ].filter(Boolean));
  const conhecidos: string[] = [];
  for (const hab of classe.listaHabilidades) {
    if (hab.nivel != null && hab.nivel > nivel) continue;
    if (hab.escolha) conhecidos.push(...(escolhasClasse[hab.titulo] ?? []));
    else conhecidos.push(...hab.poderes.map((p) => p.nome));
  }
  for (const hab of raca.habilidades) {
    if (hab.escolha) conhecidos.push(...(escolhasRaca[hab.titulo] ?? []));
    else conhecidos.push(...hab.poderes.map((p) => p.nome));
  }
  if (origem) conhecidos.push(origem.poderUnico);
  const contexto = (treinadas: string[]): ContextoPoder => ({
    finais, nivel, treinadas, conhecidos,
    proficiencias: proficienciasCriacao(entrada, regras).categorias,
    devocao, raca: raca.nome, classe: classe.nome,
    nomesPoderesCatalogo, nomesRacasClasses,
  });

  // Benefícios da origem (perícias/poderes da lista, no limite exato).
  const beneficiosUI: string[] = [];
  const periciasOrigemEspeciais: Record<string, string> = {};
  let proficienciaOrigemEscolhida: ProficienciaCriacao | "" = "";
  if (origem) {
    const limite = limiteBeneficiosOrigem(origem);
    if (limite > 0) {
      const ctx = contexto([
        ...resumo.pericias.fixasClasse, ...resumo.pericias.origemFixas,
        ...resumo.pericias.racaFixas,
      ]);
      interface OpcaoBeneficio { chaveUI: string; tipo: "pericia" | "poder"; nome: string }
      const opcoesBeneficio: OpcaoBeneficio[] = [
        ...origem.pericias.map((nome) => ({
          chaveUI: `pericia:${nome}`, tipo: "pericia" as const, nome,
        })),
        ...origem.poderes.map((nome) => ({
          chaveUI: `poder:${nome}`, tipo: "poder" as const, nome,
        })),
      ].filter((opcao) => {
        if (opcao.tipo === "pericia") return true;
        const n = normalizarTexto(opcao.nome);
        if (n === "poder de combate" || n === "poder da tormenta"
          || n.startsWith("proficiencia")) return true;
        const poder = [...regras.poderesGerais, ...regras.poderes]
          .find((p) => normalizarTexto(p.nome) === n);
        return !poder || preRequisitoOk(poder.preRequisitos ?? "", ctx);
      });
      const escolhidos = amostraPonderada(rng, opcoesBeneficio, limite, (opcao) =>
        opcao.tipo === "pericia" ? pesoPericia(opcao.nome) : 1.25);
      if (escolhidos.length < limite) {
        throw new Error(`Origem ${origem.nome} sem benefícios válidos suficientes.`);
      }
      for (const opcao of escolhidos) {
        beneficiosUI.push(opcao.chaveUI);
        if (opcao.tipo === "pericia" && normalizarTexto(opcao.nome) === "oficio") {
          periciasOrigemEspeciais[opcao.chaveUI] = escolha(rng, OFICIOS_CRIACAO);
        }
        if (opcao.tipo === "poder") {
          const n = normalizarTexto(opcao.nome);
          if (n.startsWith("proficiencia")) {
            const profsAtuais = proficienciasCriacao(entrada, regras).categorias;
            proficienciaOrigemEscolhida = escolhaPonderada(
              rng,
              ["marcial", "escudo", "armadura-pesada", "exotica", "fogo"] as ProficienciaCriacao[],
              (prof) => (profsAtuais.has(prof) ? 0.15
                : prof === "marcial" ? 3 : prof === "fogo" ? 0.7 : 1.8),
            );
          } else if (n !== "poder de combate" && n !== "poder da tormenta") {
            conhecidos.push(opcao.nome);
          }
        }
      }
    }
  }
  const beneficiosEntrada = beneficiosUI.map((beneficio) =>
    normalizarTexto(beneficio) === "pericia:oficio" && periciasOrigemEspeciais[beneficio]
      ? `pericia:Ofício (${periciasOrigemEspeciais[beneficio]})`
      : beneficio);
  entrada.beneficiosOrigem = beneficiosEntrada;
  if (proficienciaOrigemEscolhida) {
    entrada.equipamento.proficienciaExtra = proficienciaOrigemEscolhida;
  }
  resumo = resumirCriacao(entrada, regras, itens);

  // Perícias por fonte, sem duplicar entre fontes livres.
  const regrasClasse = regrasPericiasClasse(classe);
  const periciaFixaClasseEscolhida = regrasClasse.opcoesFixa.length
    ? escolhaPonderada(rng, regrasClasse.opcoesFixa, pesoPericia) : "";
  entrada.periciaFixaClasseEscolhida = periciaFixaClasseEscolhida || undefined;
  const obrigatorias = new Set([
    ...resumo.pericias.fixasClasse,
    ...(periciaFixaClasseEscolhida ? [periciaFixaClasseEscolhida] : []),
    ...resumo.pericias.origemPericias,
    ...resumo.pericias.origemFixas,
    ...resumo.pericias.racaFixas,
  ].map((nome) => normalizarTexto(nome)));
  const listaClasseExpandida = regrasClasse.lista.flatMap((nome) =>
    nome === "Ofício" ? OFICIOS_CRIACAO.map((oficio) => `Ofício (${oficio})`) : [nome]);
  const periciasClasse = amostraPonderada(
    rng, listaClasseExpandida, regrasClasse.numeroEscolhas,
    (nome) => pesoPericia(nome) * (obrigatorias.has(normalizarTexto(nome)) ? 0.12 : 1),
  );
  entrada.periciasClasse = periciasClasse;

  const modos = modosPericiaRacaPermitidos(raca, escolhasRaca);
  const modoPericiaRaca = escolha(rng, modos);
  entrada.modoPericiaRaca = modoPericiaRaca;
  resumo = resumirCriacao(entrada, regras, itens);

  const alocadas = new Set([
    ...obrigatorias,
    ...periciasClasse.map((nome) => normalizarTexto(nome)),
  ]);
  const poolLivre = PERICIAS_CRIACAO.map((p) => p.nome)
    .filter((nome) => !alocadas.has(normalizarTexto(nome)));
  const pesoLivre = (nome: string): number =>
    pesoPericia(nome) * (listaClasseExpandida.includes(nome) ? 1.5 : 1);
  const periciasInteligencia = amostraPonderada(
    rng, poolLivre, resumo.pericias.inteligenciaLimite, pesoLivre);
  entrada.periciasInteligencia = periciasInteligencia;
  for (const nome of periciasInteligencia) alocadas.add(normalizarTexto(nome));
  const periciasRaca = amostraPonderada(
    rng,
    poolLivre.filter((nome) => !alocadas.has(normalizarTexto(nome))),
    limitePericiasRaca(modoPericiaRaca),
    pesoLivre,
  );
  entrada.periciasRaca = periciasRaca;
  for (const nome of periciasRaca) alocadas.add(normalizarTexto(nome));
  resumo = resumirCriacao(entrada, regras, itens);
  const periciasSubstitutas = amostraPonderada(
    rng,
    poolLivre.filter((nome) => !alocadas.has(normalizarTexto(nome))),
    resumo.pericias.substitutasLimite,
    pesoLivre,
  );
  entrada.periciasSubstitutas = periciasSubstitutas;
  resumo = resumirCriacao(entrada, regras, itens);
  const treinadas = resumo.pericias.treinadas;

  // Poderes legais da criação: raça, Tormenta do lefou, origem e devoção.
  const ehMashin = ehGolem && (escolhasRaca["Chassi"] ?? []).includes("Mashin");
  const sortearPoder = (grupos: string[]): string => {
    const ctx = contexto(treinadas);
    const pool = poolPoderes(regras, grupos).filter((poder) =>
      !normalizarTexto(poder.nome).startsWith("proficiencia")
      && !conhecidos.some((c) => normalizarTexto(c) === normalizarTexto(poder.nome))
      && preRequisitoOk(poder.preRequisitos ?? "", ctx));
    const poder = escolhaPonderada(rng, pool, (p) => {
      const grupo = normalizarTexto(p.grupo ?? p.tipo ?? "");
      if (grupo.includes("magia")) return classe.habilidadeMagica.ativo ? 2.2 : 0.5;
      if (grupo.includes("combate")) return classe.habilidadeMagica.ativo ? 0.8 : 2.2;
      return 1.3;
    });
    conhecidos.push(poder.nome);
    return poder.nome;
  };

  const poderesGeraisRaca: string[] = [];
  for (let i = 0; i < limitePoderesGeraisRaca(modoPericiaRaca); i++) {
    poderesGeraisRaca.push(sortearPoder(ehMashin
      ? ["Poderes de Mashin"]
      : ["Poderes de Combate", "Poderes de Destino", "Poderes de Magia"]));
  }
  entrada.poderesGeraisRaca = poderesGeraisRaca;

  let poderTormentaRaca = "";
  if ((escolhasRaca["Deformidades"] ?? []).includes("Poder da tormenta")) {
    poderTormentaRaca = sortearPoder(["Poderes da Tormenta"]);
    entrada.poderTormentaRaca = poderTormentaRaca;
  }

  let poderOrigemEscolhido = "";
  const beneficioGenerico = beneficiosEntrada.find((b) => {
    const n = normalizarTexto(b);
    return n === "poder:poder de combate" || n === "poder:poder da tormenta";
  }) ?? (origem?.poderes.some((p) => normalizarTexto(p) === "poder de combate")
    && limiteBeneficiosOrigem(origem) === 0 ? "poder:Poder de combate" : undefined);
  if (beneficioGenerico) {
    poderOrigemEscolhido = sortearPoder(
      normalizarTexto(beneficioGenerico).includes("tormenta")
        ? ["Poderes da Tormenta"] : ["Poderes de Combate"]);
    entrada.poderOrigemEscolhido = poderOrigemEscolhido;
  }

  const limiteConcedidos = limitePoderesConcedidosCriacao(entrada);
  const deusSel = regras.divindades.find((d) => d.nome === devocao);
  const poderesConcedidos = limiteConcedidos > 0 && deusSel
    ? amostraPonderada(
        rng,
        deusSel.poderesConcedidos.filter((nome) =>
          !normalizarTexto(nome).startsWith("proficiencia")
          && !conhecidos.some((c) => normalizarTexto(c) === normalizarTexto(nome))),
        limiteConcedidos,
        () => 1,
      )
    : [];
  entrada.poderesConcedidos = poderesConcedidos;
  conhecidos.push(...poderesConcedidos);
  resumo = resumirCriacao(entrada, regras, itens);

  // Magias: escolas e lista da classe só para conjurador; extras pelos
  // slots de raça/origem, um a um para casar com a validação.
  const escolasMagia = resumo.magias.escolasNecessarias > 0
    ? amostraPonderada(rng, ESCOLAS_MAGIA_CRIACAO, resumo.magias.escolasNecessarias, () => 1)
    : [];
  entrada.escolasMagia = escolasMagia;
  const extras = slotsMagiasExtras(entrada, regras);
  const magiasJaEscolhidas = new Set(extras.fixas.map((nome) => normalizarTexto(nome)));
  const magiasClasse = resumo.magias.classeLimite > 0
    ? amostraPonderada(
        rng,
        regras.magias.filter((magia) =>
          magiaElegivelClasse(magia, classe, nivel, escolasMagia)
          && !magiasJaEscolhidas.has(normalizarTexto(magia.nome))),
        resumo.magias.classeLimite,
        (magia) => (magia.circulo <= 1 ? 3 : magia.circulo === 2 ? 2 : 1),
      ).map((magia) => magia.nome)
    : [];
  entrada.magiasClasse = magiasClasse;
  for (const nome of magiasClasse) magiasJaEscolhidas.add(normalizarTexto(nome));
  const magiasExtras: string[] = [];
  for (const slot of extras.slots) {
    const pool = regras.magias.filter((magia) =>
      magiaElegivelSlot(magia, slot)
      && !magiasJaEscolhidas.has(normalizarTexto(magia.nome)));
    const magia = escolhaPonderada(rng, pool,
      (m) => (m.circulo <= 1 ? 3 : 1.5));
    magiasExtras.push(magia.nome);
    magiasJaEscolhidas.add(normalizarTexto(magia.nome));
  }
  entrada.magiasExtras = magiasExtras;
  resumo = resumirCriacao(entrada, regras, itens);

  // Equipamento inicial dentro das proficiências e do dinheiro.
  const profs = proficienciasCriacao(entrada, regras);
  const pesoArma = (item: ItemCatalogoCriacao): number => {
    const distancia = item.alcance !== "Corpo a corpo";
    let peso = 1;
    if (treinadas.includes("Pontaria") && distancia) peso *= 3;
    if (treinadas.includes("Luta") && !distancia) peso *= 2.5;
    if (classe.habilidadeMagica.ativo
      && ["Bordão", "Adaga", "Espada curta"].includes(item.nome)) peso *= 3;
    if (["Ladino", "Bucaneiro", "Miragem"].includes(classe.nome)
      && item.empunhadura === "Leve") peso *= 2;
    if (item.empunhadura === "Duas mãos" && profs.categorias.has("escudo")) peso *= 0.4;
    if (item.empunhadura === "Duas mãos" && finais.forca >= 3) peso *= 1.8;
    return peso;
  };
  const armaSimples = escolhaPonderada(
    rng,
    itens.filter((item) => item.categoria === "arma"
      && (item.proficiencia === "Simples"
        || profs.armasComoSimples.some(
          (nome) => normalizarTexto(nome) === normalizarTexto(item.nome)))),
    pesoArma,
  );
  const categoriasArmaExtra = [
    ...(profs.categorias.has("marcial") ? ["Marcial"] : []),
    ...(profs.categorias.has("exotica") ? ["Exótica"] : []),
    ...(profs.categorias.has("fogo") ? ["Arma de fogo"] : []),
  ];
  const armaProficiencia = categoriasArmaExtra.length > 0 || profs.especificas.length > 0
    ? escolhaPonderada(
        rng,
        itens.filter((item) => item.categoria === "arma"
          && (categoriasArmaExtra.includes(item.proficiencia)
            || profs.especificas.some(
              (nome) => normalizarTexto(nome) === normalizarTexto(item.nome)))),
        pesoArma,
      )
    : undefined;
  const semArmadura = ["Arcanista", "Feiticeiro"].includes(classe.nome);
  const nomesArmadura = [
    "Armadura de couro", "Couro batido", "Gibão de peles",
    ...(profs.categorias.has("armadura-pesada") ? ["Brunea"] : []),
  ];
  const armadura = semArmadura ? undefined : escolhaPonderada(
    rng,
    nomesArmadura
      .map((nome) => itens.find((item) => normalizarTexto(item.nome) === normalizarTexto(nome)))
      .filter((item): item is ItemCatalogoCriacao => Boolean(item)),
    (item) => item.nome === "Brunea" ? (classe.nome === "Druida" ? 0.05 : 3)
      : item.nome === "Gibão de peles" && classe.nome === "Druida" ? 4
        : item.nome === "Couro batido" ? 2 : 1.4,
  );
  const escudoInicial = profs.categorias.has("escudo")
    && armaSimples.empunhadura !== "Duas mãos"
    && armaProficiencia?.empunhadura !== "Duas mãos"
    && rng() < 0.85;

  let itemClasseInicial = "";
  if (classe.nome === "Inventor" || classe.nome === "Nobre") {
    const limiteT = classe.nome === "Inventor" ? 500 : 2000;
    const item = escolhaPonderada(
      rng,
      itens.filter((i) => i.precoT != null && i.precoT > 0 && i.precoT <= limiteT
        && itemComumInicialCriacao(i, profs.categorias, profs.especificas, profs.armasComoSimples)),
      (i) => 0.5 + ((i.precoT ?? 0) / limiteT) * 2
        + (i.categoria === "consumivel" || i.categoria === "equipamento" ? 0.8 : 0),
    );
    itemClasseInicial = item.nome;
  }

  const escolhasPacote: Record<string, string> = {};
  if (origem) {
    origem.pacote.itens.forEach((itemPacote, indice) => {
      const opcoesPacote = opcoesItemPacoteOrigemCriacao(itemPacote.nome, itens);
      if (!opcoesPacote?.length) return;
      const escolhido = escolhaPonderada(rng, opcoesPacote, (item) =>
        (itemComumInicialCriacao(item, profs.categorias, profs.especificas, profs.armasComoSimples)
          ? 2 : 0.6) * (item.categoria === "arma" ? pesoArma(item) : 1));
      escolhasPacote[String(indice)] = escolhido.nome;
    });
  }

  const dadosDinheiroInicial = Array.from({ length: 4 }, () => 1 + inteiro(rng, 6));
  entrada.equipamento = {
    armaSimples: armaSimples.nome,
    armaProficiencia: armaProficiencia?.nome,
    armadura: armadura?.nome,
    escudo: escudoInicial,
    proficienciaExtra: proficienciaOrigemEscolhida || undefined,
    pacoteEscolhas: escolhasPacote,
    compras: [],
    dadosDinheiroInicial: nivel === 1 ? dadosDinheiroInicial : [],
    itemClasseInicial: itemClasseInicial || undefined,
  };
  resumo = resumirCriacao(entrada, regras, itens);

  // Lojinha inicial: munição da arma e itens úteis dentro do saldo.
  let saldoT = resumo.saldoT;
  const carrinhoInicial: Record<string, number> = {};
  const comprar = (nome: string, quantidade: number) => {
    const item = itens.find((i) => normalizarTexto(i.nome) === normalizarTexto(nome));
    if (!item || item.precoT == null) return;
    if (!itemComumInicialCriacao(item, profs.categorias, profs.especificas, profs.armasComoSimples)) return;
    const custo = item.precoT * quantidade;
    if (custo > saldoT || carrinhoInicial[item.nome]) return;
    carrinhoInicial[item.nome] = quantidade;
    saldoT -= custo;
  };
  const armasEscolhidas = [armaSimples, armaProficiencia].filter(
    (item): item is ItemCatalogoCriacao => Boolean(item));
  for (const arma of armasEscolhidas) {
    const n = normalizarTexto(arma.nome);
    if (n.includes("arco")) comprar("Flechas (20)", 1);
    else if (n.includes("besta")) comprar("Virotes (20)", 1);
    else if (n.includes("funda")) comprar("Pedras (20)", 1);
    else if (/pistola|mosquete|arcabuz|bacamarte|traque/.test(n)) comprar("Balas (20)", 1);
  }
  const uteis = [
    "Ração de viagem (por dia)", "Tocha", "Corda", "Água benta",
    "Bálsamo restaurador", "Fogo alquímico", "Ácido", "Barraca", "Lampião",
    "Espelho", "Pé de cabra", "Algemas", "Gazua", "Símbolo sagrado", "Óleo",
    "Equipamento de viagem", "Bandoleira de poções", "Essência de mana",
    "Capa pesada", "Botas reforçadas", "Instrumentos de ofício",
  ];
  const quantidadeCompras = nivel === 1
    ? escolhaPonderada(rng, [0, 1, 2, 3, 4], (n) => [1, 2.5, 3, 2, 1][n] ?? 1)
    : escolhaPonderada(rng, [2, 3, 4, 5, 6], () => 1);
  for (const nome of embaralhar(rng, uteis).slice(0, quantidadeCompras)) {
    comprar(nome, nome.startsWith("Ração") || nome === "Tocha" ? 1 + inteiro(rng, 4) : 1);
  }
  entrada.equipamento.compras = Object.entries(carrinhoInicial)
    .map(([nome, quantidade]) => ({ nome, quantidade }));

  // Textos coerentes com raça, classe, origem, devoção e equipamento.
  const textos = sortearTextos(rng, {
    nome: entrada.nome, sexo: sexoFinal, raca, classe, origem, devocao,
    alinhamento, escolhasRaca,
    arma: armaProficiencia?.nome ?? armaSimples.nome,
    armadura: armadura?.nome ?? "",
  });
  entrada.aparencia = textos.aparencia;
  entrada.personalidade = textos.personalidade;
  entrada.vinculo = textos.vinculo;
  entrada.objetivo = textos.objetivo;
  entrada.historia = textos.historia;

  // Só entrega candidato que passa na validação completa da criação —
  // a mesma que o servidor roda ao concluir.
  const plano = montarPlanoCriacao(entrada, regras, itens);

  return {
    f: {
      nome: entrada.nome,
      papel,
      sexo,
      sexoOutro,
      raca: raca.nome,
      subtipo: "",
      classe: classe.nome,
      caminho: "",
      origem: entrada.origem,
      devocao,
      alinhamento,
      nivel: String(nivel),
      tamanho: plano.personagem.tamanho,
      aparencia: textos.aparencia,
      personalidade: textos.personalidade,
      vinculo: textos.vinculo,
      objetivo: textos.objetivo,
      historia: textos.historia,
    },
    escolhasRaca,
    escolhasClasse,
    atributosBase: entrada.atributosBase,
    atributosRacaEscolhidos,
    periciaFixaClasseEscolhida,
    periciasClasse,
    beneficiosOrigem: beneficiosUI,
    periciasOrigemEspeciais,
    poderOrigemEscolhido,
    proficienciaOrigemEscolhida,
    periciasInteligencia,
    modoPericiaRaca,
    periciasRaca,
    periciasSubstitutas,
    poderesGeraisRaca,
    poderTormentaRaca,
    poderesConcedidos,
    escolasMagia,
    magiasClasse,
    magiasExtras,
    itemClasseInicial,
    armaSimplesInicial: armaSimples.nome,
    armaProficienciaInicial: armaProficiencia?.nome ?? "",
    armaduraInicial: armadura?.nome ?? "",
    escudoInicial,
    escolhasPacote,
    carrinhoInicial,
    dadosDinheiroInicial,
    entrada,
  };
}

/**
 * Sorteia um personagem completo e válido para preencher o formulário
 * de criação. `regras` segue o formato de DadosRegrasCriacao (poderes
 * com `grupo`), como o `regrasCriacaoDe` da tela já monta.
 */
export function randomizarPersonagem(
  regras: DadosRegrasCriacao,
  itens: ItemCatalogoCriacao[],
  papel: "principal" | "aliado",
  opcoes: OpcoesRandomizar = {},
): PersonagemRandomizado {
  const rng = opcoes.rng ?? Math.random;
  let ultimoErro: unknown;
  for (let tentativa = 0; tentativa < 80; tentativa++) {
    try {
      return gerarCandidato(regras, itens, papel, opcoes, rng);
    } catch (erro) {
      ultimoErro = erro;
    }
  }
  const detalhe = ultimoErro instanceof Error ? ultimoErro.message : String(ultimoErro);
  throw new Error(`Não consegui sortear um personagem válido agora. Tente randomizar de novo. (${detalhe})`);
}
