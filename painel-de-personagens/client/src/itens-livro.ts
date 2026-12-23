// Catálogo conferido item a item nas páginas 146–167 do Livro Básico
// Jogo do Ano (descrições e propriedades), com as estatísticas das tabelas
// do capítulo 3 (armas pp. 144–145, munições p. 151, armaduras/escudos
// p. 153, itens gerais pp. 156–157, melhorias e materiais pp. 164–167).
// O Livro Básico vence os conflitos com o lib_Completa.json e com o Guia
// de Armas (edição antiga, preços em PO e peso em kg). Preços em T$
// (1 TO = T$ 10) e carga em espaços, como no livro. As imagens são os
// recortes pixel-art das folhas de sprites do jogador (icones-pixel.tsx),
// um por tipo de item; tipos sem desenho nas folhas (arma de fogo, animal,
// veículo) mantêm o desenho vetorial de icones-itens.tsx.

export type CategoriaItemInventario =
  | "arma" | "armadura" | "escudo" | "consumivel" | "equipamento" | "item" | "tesouro";

export interface ItemLivro {
  nome: string;
  grupo: string;
  categoria: CategoriaItemInventario;
  precoT: number | null;
  precoTexto?: string;
  espacos: number;
  dano?: string;
  critico?: string;
  alcance?: string;
  tipoDano?: string;
  proficiencia?: string;
  empunhadura?: string;
  propriedades?: string;
  defesa?: number;
  penalidade?: number;
  descricao: string;
  pagina: number;
  sprite: string | null;
}

// Os 212 itens conferidos moram em dados/catalogo-itens.json (baixado sob
// demanda com a Wiki/criação); aqui ficam só os tipos, os helpers e o mapa
// nome -> sprite pixel-art, para o Inventário desenhar o ícone certo de
// cada item sem baixar o catálogo inteiro.

// Sprite pixel-art de cada item do Livro Básico (nome normalizado).
const SPRITE_ITEM_LIVRO: Record<string, string> = {"adaga":"adaga","espada curta":"espada-curta","foice":"foice","clava":"clava","lanca":"lanca","maca":"maca","bordao":"bordao","pique":"pique","tacape":"tacape","azagaia":"azagaia","besta leve":"besta-leve","funda":"funda","arco curto":"arco-curto","machadinha":"machadinha","cimitarra":"cimitarra","espada longa":"espada-longa","florete":"florete","machado de batalha":"machado-batalha","mangual":"mangual","martelo de guerra":"martelo-guerra","picareta":"picareta","tridente":"tridente","alabarda":"alabarda","alfange":"alfange","gadanho":"gadanho","lanca montada":"lanca-montada","machado de guerra":"machado-guerra","marreta":"marreta","montante":"montante","arco longo":"arco-longo","besta pesada":"besta-pesada","chicote":"chicote","espada bastarda":"espada-bastarda","katana":"katana","machado anao":"machado-anao","corrente de espinhos":"corrente-espinhos","machado taurico":"machado-taurico","rede":"rede","pistola":"pistola","mosquete":"mosquete","balas (20)":"balas","flechas (20)":"flechas","pedras (20)":"pedras","virotes (20)":"virotes","armadura acolchoada":"armadura-acolchoada","armadura de couro":"armadura-couro","couro batido":"couro-batido","gibao de peles":"gibao-peles","couraca":"couraca","brunea":"brunea","cota de malha":"cota-malha","loriga segmentada":"loriga","meia armadura":"meia-armadura","armadura completa":"armadura-completa","escudo leve":"escudo-leve","escudo pesado":"escudo-pesado","agua benta":"agua-benta","algemas":"algemas","arpeu":"arpeu","bandoleira de pocoes":"bandoleira","barraca":"barraca","corda":"corda","espelho":"espelho","lampiao":"lampiao","mochila":"mochila","mochila de aventureiro":"mochila-aventureiro","oleo":"oleo","organizador de pergaminhos":"organizador-pergaminhos","pe de cabra":"pe-de-cabra","saco de dormir":"saco-dormir","simbolo sagrado":"simbolo-sagrado","tocha":"tocha","vara de madeira (3m)":"vara-madeira","alaude elfico":"alaude","colecao de livros":"livros","equipamento de viagem":"equipamento-viagem","estojo de disfarces":"estojo","flauta mistica":"flauta","gazua":"gazua","instrumentos de oficio":"ferramentas","instrumento musical":"alaude","luneta":"luneta","maleta de medicamentos":"maleta","sela":"sela","tambor das profundezas":"tambor","andrajos de aldeao":"andrajos","bandana":"bandana","botas reforcadas":"botas","camisa bufante":"camisa","capa esvoacante":"capa-azul","capa pesada":"capa","casaco longo":"casaco","chapeu arcano":"chapeu","enfeite de elmo":"elmo","farrapos de ermitao":"farrapos","gorro de ervas":"gorro","luva de pelica":"luva","manopla":"manopla","manto camuflado":"manto-camuflado","manto eclesiastico":"manto","robe mistico":"robe","sapatos de camurca":"sapatos","tabardo":"tabardo","traje da corte":"traje-corte","traje de viajante":"camisa","veste de seda":"veste-seda","bolsa de po":"bolsa-po","cajado arcano":"cajado-arcano","cetro elemental":"cetro","costela de lich":"costela-lich","dedo de ente":"dedo-ente","luva de ferro":"luva-ferro","medalhao de prata":"medalhao","orbe cristalino":"orbe","tomo hermetico":"tomo","varinha arcana":"varinha","acido":"frasco-verde","balsamo restaurador":"pote","bomba":"bomba","cosmetico":"frasco-cristal","elixir do amor":"frasco-vermelho","essencia de mana":"frasco-azul","fogo alquimico":"frasco-ambar","po do desaparecimento":"bolsa-po","baga-de-fogo":"ramo-verdejante","dente-de-dragao":"costela-lich","essencia abissal":"frasco-escuro","liquen lilas":"musgo","musgo purpura":"musgo","ossos de monstro":"costela-lich","po de cristal":"bolsa-po","po de giz":"bloco","ramo verdejante":"ramo-verdejante","saco de sal":"saco","seixo de ambar":"gema","terra de cemiterio":"saco","beladona":"frasco-escuro","bruma sonolenta":"frasco-claro","cicuta":"garrafa","essencia de sombra":"frasco-escuro","nevoa toxica":"frasco-verde","peconha comum":"frasco-ambar","peconha concentrada":"frasco-laranja","peconha potente":"frasco-vermelho","po de lich":"po-sombrio","riso de nimb":"frasco-escuro","batata valkariana":"comida","gorad quente":"caneca","macarrao de yuvalin":"comida","prato do aventureiro":"pote","racao de viagem (por dia)":"comida","refeicao comum":"comida","sopa de peixe":"pote","alforje":"mochila-aventureiro","cao de caca":"cao-caca","cavalo":"cavalo","cavalo de guerra":"cavalo","estabulo (por dia)":"estabulo","ponei":"ponei","ponei de guerra":"ponei","trobo":"trobo","balao goblin":"balao","carroca":"carroca","carruagem":"carruagem","canoa":"canoa","veleiro":"veleiro","estadia comum (por noite)":"estadia","estadia confortavel (por noite)":"estadia","estadia luxuosa (por noite)":"estadia","conducao terrestre (por km)":"carroca","conducao maritima (por km)":"veleiro","conducao aerea (por km)":"balao","curandeiro":"maleta","magia de 1º circulo (servico)":"varinha","magia de 2º circulo (servico)":"orbe","magia de 3º circulo (servico)":"cetro","mensageiro (por km)":"mensageiro","melhoria: certeira":"espada-longa","melhoria: pungente":"espada-dourada","melhoria: cruel":"corrente-espinhos","melhoria: atroz":"machado-guerra","melhoria: equilibrada":"florete","melhoria: harmonizada (arma)":"katana","melhoria: injecao alquimica":"frasco-verde","melhoria: macica":"marreta","melhoria: mira telescopica":"luneta","melhoria: precisa":"florete","melhoria: ajustada":"armadura-couro","melhoria: sob medida":"couraca","melhoria: delicada":"meia-armadura","melhoria: espinhosa (armadura)":"armadura-negra","melhoria: espinhoso (escudo)":"escudo-pesado","melhoria: polida":"escudo-leve","melhoria: reforcada":"armadura-completa","melhoria: selada":"armadura-completa","melhoria: canalizador":"gema","melhoria: energetico":"orbe","melhoria: harmonizado (esoterico)":"varinha","melhoria: poderoso":"cetro","melhoria: vigilante":"medalhao","melhoria: aprimorado":"ferramentas","melhoria: banhado a ouro":"anel","melhoria: cravejado de gemas":"gema","melhoria: discreto":"adaga","melhoria: macabro":"estatua","melhoria: material especial":"pedra","material especial: aco-rubi":"gema","material especial: adamante":"pedra","material especial: gelo eterno":"espelho","material especial: madeira tollon":"bordao","material especial: materia vermelha":"frasco-vermelho","material especial: mitral":"anel-prata"};

// ---- Busca, descrição formatada e imagem condizente ----

export function normalizarNome(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Nome base sem sufixo de saque, para casar com o catálogo. */
export function nomeBaseItem(nome: string): string {
  return nome.replace(/\s*\(loot\)\s*$/i, "").trim();
}

const ALIASES: Record<string, string> = {
  "andrajos": "Andrajos de aldeão",
  "robe de mago": "Robe místico",
  "veste da corte": "Traje da corte",
  "orbe cristalina": "Orbe cristalino",
  "flechas": "Flechas (20)",
  "virotes": "Virotes (20)",
  "balas": "Balas (20)",
  "pedras": "Pedras (20)",
  "pocao de cura": "Poção de cura",
  "gema dos goblins": "Gema",
};

// Índice por nome dos itens do livro, montado uma vez quando o catálogo
// de itens baixa (dados/catalogo-itens.json); sem catálogo, undefined.
let indiceCache: { fonte: ItemLivro[]; mapa: Map<string, ItemLivro> } | null = null;
function indiceItensLivro(itensLivro: ItemLivro[]): Map<string, ItemLivro> {
  if (indiceCache?.fonte !== itensLivro) {
    indiceCache = {
      fonte: itensLivro,
      mapa: new Map(itensLivro.map((i) => [normalizarNome(i.nome), i])),
    };
  }
  return indiceCache.mapa;
}

export function buscarItemLivro(
  nome: string,
  itensLivro: ItemLivro[] | undefined,
): ItemLivro | undefined {
  if (!itensLivro) return undefined;
  const porNome = indiceItensLivro(itensLivro);
  const base = nomeBaseItem(nome);
  const direto = porNome.get(normalizarNome(base));
  if (direto) return direto;
  const alias = ALIASES[normalizarNome(base)];
  return alias ? porNome.get(normalizarNome(alias)) : undefined;
}

export function formatarPrecoT(precoT: number): string {
  return `T$ ${precoT.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
}

/** Ficha resumida do item do livro, para gravar na descrição do inventário. */
export function descricaoItemLivro(i: ItemLivro): string {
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

// Ícone por tipo para itens fora do catálogo do livro (suplementos e
// itens criados à mão): o recorte pixel-art condizente do mesmo tipo.
// Melhoria e material especial partem do ícone base com estrela e brilho
// de variante ("~melhoria" / "~material"). Só item criado à mão sem tipo
// reconhecível fica sem ícone próprio (ícone pixel da categoria na tela).
const REGRAS_IMAGEM: [RegExp, string][] = [
  [/lanca de fogo/, "lanca-de-fogo"], [/pistola/, "pistola"],
  [/mosquete/, "mosquete"], [/arcabuz/, "arcabuz"],
  [/bacamarte/, "bacamarte"], [/traque/, "traque"],
  [/granada/, "granada-santa"], [/bomba/, "bomba"],
  [/espada bastarda/, "espada-bastarda"], [/espada curta|gladio/, "espada-curta"],
  [/montante|espada grande|espada de duas/, "montante"],
  [/katana|wakizashi/, "katana"], [/cimitarra|sabre/, "cimitarra"],
  [/alfange/, "alfange"], [/florete/, "florete"],
  [/espada/, "espada-longa"], [/shuriken/, "shuriken"],
  [/adaga|neko/, "adaga"],
  [/machado taurico|machado grande/, "machado-guerra"],
  [/machado duplo/, "machado-duplo"], [/machado anao/, "machado-anao"],
  [/machadinha/, "machadinha"], [/machado/, "machado-batalha"],
  [/marreta/, "marreta"], [/tetsubo|tacape/, "tacape"],
  [/martelo/, "martelo-guerra"], [/picareta/, "picareta"],
  [/mangual/, "mangual"], [/maca|ferula/, "maca"],
  [/porrete|clava/, "clava"], [/alabarda/, "alabarda"],
  [/tridente|arpao/, "tridente"], [/lanca montada/, "lanca-montada"],
  [/zarabatana/, "zarabatana"],
  [/azagaia/, "azagaia"], [/pique/, "pique"], [/lanca/, "lanca"],
  [/gadanho/, "gadanho"], [/foice/, "foice"],
  [/chicote/, "chicote"], [/corrente/, "corrente-espinhos"],
  [/\brede\b/, "rede"], [/arco longo/, "arco-longo"], [/arco/, "arco-curto"],
  [/besta pesada/, "besta-pesada"], [/besta/, "besta-leve"],
  [/funda/, "funda"], [/flecha/, "flechas"], [/virote/, "virotes"],
  [/balas|municao/, "balas"], [/pedras/, "pedras"],
  [/cajado de pastor/, "cajado-pastor"], [/bordao/, "bordao"],
  [/escudo leve/, "escudo-leve"], [/escudo de madeira/, "escudo-madeira"],
  [/escudo/, "escudo-pesado"],
  [/armadura completa|quitina/, "armadura-completa"],
  [/meia armadura/, "meia-armadura"], [/cota de malha/, "cota-malha"],
  [/loriga/, "loriga"], [/brunea/, "brunea"], [/couraca/, "couraca"],
  [/gibao|carcaca/, "gibao-peles"], [/couro batido/, "couro-batido"],
  [/acolchoada|teia de aranha/, "armadura-acolchoada"],
  [/armadura de couro|armadura de ossos/, "armadura-couro"],
  [/armadura/, "armadura-dourada"],
  [/elmo|capacete|enfeite/, "elmo"], [/chapeu|capuz/, "chapeu"],
  [/gorro|tonsura/, "gorro"], [/bandana|fitilho/, "bandana"],
  [/bota/, "botas"], [/sapato|sandalia/, "sapatos"],
  [/luva de ferro|garras/, "luva-ferro"], [/manopla/, "manopla"],
  [/luva/, "luva"],
  [/capa esvoacante/, "capa-azul"], [/manto camuflado|penas do predador/, "manto-camuflado"],
  [/capa|manto|estola/, "capa"],
  [/robe|habito|tunica|traje|veste|camisa|andrajos|tabardo|casaco/, "robe"],
  [/anel|piercing/, "anel"], [/bracelete|braceleira/, "bracelete"],
  [/ostensorio|simbolo/, "simbolo-sagrado"],
  [/amuleto|medalhao|pingente|patua|emblema/, "medalhao"],
  [/colar|contas de oracao/, "colar"],
  [/cinto|bandoleira/, "bandoleira"],
  [/mochila de aventureiro|alforje/, "mochila-aventureiro"],
  [/mochila|bolsa/, "mochila"], [/saco de dormir/, "saco-dormir"],
  [/barraca/, "barraca"], [/corda/, "corda"], [/arpeu/, "arpeu"],
  [/tocha|vela/, "tocha"],
  [/lampiao|lanterna|turibulo|aspersorio/, "lampiao"],
  [/afiador|pedra de amolar/, "pedra"],
  [/espelho/, "espelho"], [/algema/, "algemas"],
  [/gazua/, "gazua"], [/chave/, "chave"], [/cadeado/, "cadeado"],
  [/bau|caixa|cofre/, "bau"], [/pe de cabra/, "pe-de-cabra"],
  [/colecao de livros/, "livros"],
  [/tomo|livro|texto sagrado/, "tomo"],
  [/organizador/, "organizador-pergaminhos"],
  [/mapa/, "mapa"], [/pergaminho|panfleto/, "pergaminho"],
  [/pocao de cura|balsamo/, "frasco-vermelho"],
  [/essencia de mana|frasco de luz/, "frasco-azul"],
  [/veneno|peconha|cicuta|beladona|nevoa|bruma|riso|essencia de sombra|essencia abissal/, "frasco-verde"],
  [/acido/, "frasco-verde"], [/fogo alquimico|incenso/, "frasco-ambar"],
  [/agua benta/, "agua-benta"], [/oleo/, "oleo"],
  [/elixir|lucidilico/, "frasco-vermelho"],
  [/pocao|frasco|essencia/, "frasco-ambar"],
  [/po de lich|po sombrio/, "po-sombrio"],
  [/po do|po de|bolsa de po|po de cristal/, "bolsa-po"],
  [/liquen|musgo/, "musgo"], [/ramo|baga|flor de/, "ramo-verdejante"],
  [/pena/, "pena"], [/favo de mel/, "pote"],
  [/gema|joia|cristal|pedra de sombras|seixo|lantejoula/, "gema"],
  [/moeda|ouro|tesouro/, "moedas"],
  [/comida|racao|prato|sopa|macarrao|batata|refeicao/, "comida"],
  [/gorad|calice|bebida|caneca/, "caneca"], [/vinho|garrafa/, "garrafa"],
  [/queijo/, "queijo"], [/cantil/, "cantil"],
  [/cao de caca|\bcao\b/, "cao-caca"],
  [/cavalo/, "cavalo"], [/ponei/, "ponei"], [/trobo/, "trobo"],
  [/balao/, "balao"], [/carruagem/, "carruagem"], [/carroca/, "carroca"],
  [/canoa/, "canoa"], [/veleiro|navio/, "veleiro"],
  [/estabulo/, "estabulo"], [/estadia/, "estadia"],
  [/sela/, "sela"], [/estatua/, "estatua"],
  [/varinha/, "varinha"], [/cetro|baculo/, "cetro"], [/orbe/, "orbe"],
  [/cajado/, "cajado-arcano"], [/dedo de ente/, "dedo-ente"],
  [/costela|ossos|dente de dragao/, "costela-lich"],
  [/alaude|lira|harpa|instrumento musical/, "alaude"],
  [/trombeta/, "trombeta"], [/flauta/, "flauta"], [/tambor/, "tambor"],
  [/luneta/, "luneta"], [/lupa/, "lupa"], [/leque|apanhador/, "leque"],
  [/maleta|estojo/, "maleta"], [/ferramenta|instrumento/, "ferramentas"],
  [/equipamento de viagem/, "equipamento-viagem"],
  [/saco/, "saco"],
];

export function imagemDoItem(nome: string): string | null {
  const n = normalizarNome(nomeBaseItem(nome));
  const variante = n.startsWith("melhoria")
    ? "~melhoria"
    : n.startsWith("material especial")
      ? "~material"
      : "";
  const spriteLivro = SPRITE_ITEM_LIVRO[normalizarNome(nomeBaseItem(nome))]
    ?? SPRITE_ITEM_LIVRO[normalizarNome(ALIASES[normalizarNome(nomeBaseItem(nome))] ?? "")];
  if (spriteLivro) return spriteLivro + variante;
  // Serviços e conduções: desenho do que a pessoa recebe na viagem.
  const SERVICOS: [RegExp, string][] = [
    [/conducao terrestre/, "carroca"],
    [/conducao maritima/, "veleiro"],
    [/conducao aerea/, "balao"],
    [/estadia/, "estadia"],
    [/curandeiro/, "maleta"], [/mensageiro/, "mensageiro"],
    [/magia de 1/, "varinha"], [/magia de 2/, "orbe"], [/magia/, "cetro"],
  ];
  for (const [regra, sprite] of SERVICOS) {
    if (regra.test(n)) return sprite + variante;
  }
  for (const [regra, sprite] of REGRAS_IMAGEM) {
    if (regra.test(n)) return sprite + variante;
  }
  return null;
}
