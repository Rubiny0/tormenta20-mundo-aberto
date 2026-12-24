// Lugares de Arton extraídos de "O Mundo de Arton" (livro enviado pelo jogador).
// O mapa de fundo é o da página 119 do livro ("O Reinado e terras próximas
// circa 1410"), e cada lugar está posicionado sobre o seu ponto nesse mapa
// (coordenadas 0–1000 × 0–853). Tamu-ra fica além da borda leste do mapa e
// Lamnor só mostra a costa norte na borda sul; Vectora deriva pelo céu.
// Escala: a escala gráfica impressa no mapa marca 1.000 km em ~189 unidades,
// ou seja ~5,3 km por unidade.
// Os locais das Aventuras Breves (série gratuita da Jambô Editora) entram
// como vilas/masmorras/locais de aventura sobre este mesmo mapa, nas regiões
// indicadas por cada aventura (Aslothia, Ahlen, Trebuck e interior do
// Reinado), com ícone pixel-art próprio — sem redesenhar o mapa de fundo.
// Nova Malpetrim e Velha Malpetrim (Kit Introdutório gratuito da Jambô,
// "A Voz das Marés") entram do mesmo jeito, na costa de Fortuna, sobre o
// ponto de Malpetrim impresso no mapa. O Vilarejo de Lorde Percyval
// ("Barganhas Profanas", aventura homebrew cujo PDF o jogador anexou e
// está na biblioteca da campanha) entra do mesmo jeito, em Ahlen. Os
// locais da campanha seriada "Duelo de Dragões" (Revista Tormenta20,
// edições anexadas pelo jogador, PDFs na biblioteca da campanha) entram
// do mesmo jeito nas suas regiões: Selentine e Villent (Deheon),
// fronteira e vila das Uivantes, Castelo Monteclaro e caverna (Svalas),
// Ermos Púrpuras e Rio dos Deuses, Fross (Petrynia), Khershandallas,
// Thenarallan, Lago Allinthonarid, Durtras e Ghallystrix
// (Sckharshantallas), Castelo Escarlate (Tyros, Trebuck), Forte
// Curanthor e Montanhas Sanguinárias, Terra dos Pequenos (Khubar) e
// Floresta das Escamas Verdes (Sambúrdia) com o Pântano dos Vermes.
// O Covil da Serpente é a campanha principal atual criada pelo jogador:
// fica sobre a área impressa "O covil da Divina Serpente" do mapa, na
// ilha de Galrasia (x132, y730), com pino em destaque (featured) e ficha
// com as seis verdades contraditórias da Serpente — a verdade é mistério
// a descobrir jogando.
import type { IconName } from "./sprites";
export const KM_PER_UNIT = 5.3;
export const MAP_W = 1000;
export const MAP_H = 853;

export type Region = "Reinado" | "Império de Tauron" | "Liga Independente" | "Além do Reinado";

export interface Place {
  id: string;
  name: string;
  epithet: string;
  region: Region;
  kind: "reino" | "cidade" | "região" | "perigo" | "vila" | "masmorra" | "local de aventura";
  icon?: IconName; // ícone pixel-art próprio (locais de aventura)
  source?: string; // fonte exibida na ficha (padrão: O Mundo de Arton)
  x: number;
  y: number;
  capital?: string;
  cities?: string;
  terrain: string;
  climate: string;
  ruler?: string;
  gods?: string;
  description: string;
  major?: boolean;
  featured?: boolean; // campanha principal atual: pino e ficha em destaque
}

export const PLACES: Place[] = [
  // ── O Reinado ──────────────────────────────────────────────────────────
  { id: "deheon", name: "Deheon", epithet: "O Reino Capital", region: "Reinado", kind: "reino", x: 442, y: 605, major: true,
    capital: "Valkaria", cities: "Selentine, Gorendill, Pequena Colina, Bek'Ground, Villent, Ridembarr",
    terrain: "Planície entrecortada por rios, florestas, colinas e montanhas", climate: "Subtropical; temperado a oeste",
    ruler: "Rainha-Imperatriz Shivara Sharpblade", gods: "Valkaria, Khalmyr, Tanna-Toh",
    description: "Marco zero da colonização: área circular de cerca de 1.050 km de diâmetro centrada na estátua de Valkaria. O reino mais organizado do Reinado, onde se tomam as decisões políticas mais importantes e ficam prodígios como a Grande Academia Arcana." },
  { id: "valkaria", name: "Valkaria", epithet: "Capital do Reinado", region: "Reinado", kind: "cidade", x: 465, y: 580, major: true,
    terrain: "Planície fluvial no coração de Deheon", climate: "Subtropical",
    ruler: "Rainha-Imperatriz Shivara Sharpblade", gods: "Valkaria, Khalmyr, Tanna-Toh",
    description: "A maior cidade do Reinado, erguida ao redor da estátua colossal de Valkaria. Mercados de todo o continente, guildas, templos de todos os deuses e a Grande Academia Arcana. É onde aventureiros encontram trabalho — e problemas." },
  { id: "ahlen", name: "Ahlen", epithet: "O Reino da Intriga", region: "Reinado", kind: "reino", x: 432, y: 632,
    capital: "Tharthann", cities: "Midron, Nilo",
    terrain: "Vales e planícies entrecortados por morros e colinas", climate: "Subtropical",
    ruler: "Thorngald Vorlat", gods: "Nimb, Hyninn, Marah, Tanna-Toh",
    description: "Fundado por três linhagens de nobres, vive de intrigas e traições veladas. A honestidade é pouco valorizada — armas também: disputas se resolvem com jogos de azar, lábia, dissimulação e veneno. A lei é severa apenas para quem se deixa apanhar." },
  { id: "bielefeld", name: "Bielefeld", epithet: "O Lar da Ordem da Luz", region: "Reinado", kind: "reino", x: 600, y: 558,
    capital: "Roschfallen", cities: "Portfeld, Highter, Norm (sede da Ordem da Luz)",
    terrain: "Planícies entrecortadas por colinas e florestas", climate: "Temperado; subtropical ao sul",
    ruler: "Rei Igor Janz", gods: "Khalmyr, Lena, Tanna-Toh",
    description: "Abriga Norm, sede dos cavaleiros da Ordem da Luz, servos de Khalmyr. Uma família nobre sem um membro na Ordem não é realmente nobre. A Ordem vive dias delicados, entre corrupção interna e a rivalidade eterna com Portsmouth." },
  { id: "collen", name: "Collen", epithet: "O Reino dos Olhos Exóticos", region: "Reinado", kind: "reino", x: 438, y: 690,
    capital: "Havanah", cities: "Vila Alkeran, Cidadela de Khalmyr",
    terrain: "Florestas, vilas florestais e cidades costeiras", climate: "Tropical",
    ruler: "Lorde Godfrey Hogarth", gods: "Allihanna, Grande Oceano, Khalmyr",
    description: "Um dos menores países do Reinado. Todos os collenianos têm olhos de cores diferentes um do outro — às vezes exóticas, como vermelho, ouro ou lilás. Povo simples, de vilas florestais e cidades costeiras, desconfiado de estranhos." },
  { id: "hongari", name: "Hongari", epithet: "Terra dos Cavaleiros Mortos", region: "Reinado", kind: "reino", x: 692, y: 568,
    capital: "Horeen", cities: "Kriegerr, Var Raan, Lardder",
    terrain: "Planícies e campos de batalha antigos", climate: "Subtropical",
    gods: "Grande Oceano, Benthos (deus menor)",
    description: "Reino marcado pela guerra e pela reverência aos mortos: hospitalidade, paciência e preces pelos que partiram fazem parte do dia a dia hongariano." },
  { id: "khubar", name: "Khubar", epithet: "O Reino-Arquipélago", region: "Reinado", kind: "reino", x: 648, y: 612,
    capital: "Giluk", cities: "Terra dos Pequenos, Tundorak",
    terrain: "Arquipélago de ilhas tropicais", climate: "Tropical",
    ruler: "Khulai-Hûk", gods: "Allihanna, Grande Oceano",
    description: "Cultura exótica de ilhas e mar: tatuagens mágicas, pouca roupa, montarias tumarkhân — enormes lagartos herbívoros. O povo de Khubar vive da água e para a água." },
  { id: "montanhas-uivantes", name: "Montanhas Uivantes", epithet: "O Reino Gelado", region: "Reinado", kind: "região", x: 392, y: 508, major: true,
    terrain: "Cordilheira glacial de picos nevados", climate: "Glacial",
    ruler: "Nenhum — tribos bárbaras", gods: "Beluhga (deusa menor, morta), Allihanna, Lena, Khalmyr, Ragnar",
    description: "O teto gelado do Reinado, mantido em frio eterno. Tribos bárbaras de machados duplos sobrevivem entre nevascas, feras e ruínas antigas. Sem rei, sem lei — só o inverno." },
  { id: "namalkah", name: "Namalkah", epithet: "O Reino dos Cavalos", region: "Reinado", kind: "reino", x: 515, y: 430,
    capital: "Palthar", cities: "Yron, Mínua, Suth-Anna",
    terrain: "Planícies e estepes de pasto infinito", climate: "Subtropical",
    ruler: "Borandir Silloherom", gods: "Hippion (deus menor), Khalmyr",
    description: "Toda a cultura é equestre: nascer em Namalkah é nascer sobre uma sela. Dizem que, com cada rei, nasce também um cavalo-rei, montaria extraordinária que só morre quando o rei perece." },
  { id: "pondsmania", name: "Pondsmânia", epithet: "O Reino das Fadas", region: "Reinado", kind: "reino", x: 655, y: 352,
    capital: "Linnanthas-Shaed", cities: "Palácio-Cidade das Fadas",
    terrain: "Florestas encantadas e clareiras feéricas", climate: "Subtropical",
    ruler: "Rainha Thanthalla-Dhaedelin", gods: "Wynna, Allihanna, Lena",
    description: "Reino das fadas e criaturas mágicas, cercado de lendas. Os vizinhos de Sambúrdia e Trebuck evitam suas proximidades: na Pondsmânia, o tempo, os caminhos e as promessas funcionam de outro jeito." },
  { id: "portsmouth", name: "Portsmouth", epithet: "O Reino sem Magia", region: "Reinado", kind: "reino", x: 682, y: 532,
    capital: "Milothiann", cities: "Cambur, Ith, Adoloth",
    terrain: "Costa e planícies vigiadas", climate: "Temperado",
    ruler: "Conde Ferren Asloth", gods: "Keenn, Tanna-Toh",
    description: "Reino que proibiu a magia arcana: magos são tolerados apenas sob vigilância, e a presença de um conjurador atrai olhares — e guardas. Rivalidade eterna e acirrada com Bielefeld e sua Ordem da Luz." },
  { id: "samburdia", name: "Sambúrdia", epithet: "O Reino Verde", region: "Reinado", kind: "reino", x: 665, y: 425,
    capital: "Sambúrdia", cities: "Mehnat, Tallban, Amarid",
    terrain: "Florestas imensas e fazendas", climate: "Tropical a oeste, subtropical a leste",
    ruler: "Beldrad Isontorn", gods: "Allihanna, Khalmyr, Wynna",
    description: "A maior produção agrícola do Reinado: enormes fazendas e uma grande extensão florestal. Allihanna é a deusa mais popular, e clérigos e druidas têm voz forte no reino." },
  { id: "sckharshantallas", name: "Sckharshantallas", epithet: "O Reino do Dragão", region: "Reinado", kind: "reino", x: 758, y: 262,
    capital: "Ghallystrix", cities: "Khershandallas, Durtras, Thenarallan",
    terrain: "Terras quentes sob a sombra de um dragão", climate: "Quente",
    ruler: "Sckhar, o dragão", gods: "Megalokk, Keenn, Khalmyr, Sckhar",
    description: "Governado por Sckhar, um dragão antigo e poderoso, sem Conselho que o limite. O povo vive com conforto — e ninguém ousa imaginar as consequências se Sckhar decidir fazer guerra ao resto do Reinado." },
  { id: "trebuck", name: "Trebuck", epithet: "Sob a Sombra Rubra", region: "Reinado", kind: "reino", x: 668, y: 318,
    capital: "Crovandir", cities: "Prodd, Tyros",
    terrain: "Campos campesinos sob céu avermelhado", climate: "Tropical",
    ruler: "Rainha-Imperatriz Shivara Sharpblade", gods: "Khalmyr, Keenn",
    description: "País pacato de cultura campesina que vive sob a sombra vermelha da tempestade da Tormenta. Shivara Sharpblade assumiu seu trono após a deposição de Mitkov, e daqui partiu para coroar-se em Yuden e Deheon." },
  { id: "tyrondir", name: "Tyrondir", epithet: "O Reino da Fronteira", region: "Reinado", kind: "reino", x: 468, y: 658,
    capital: "Grael", cities: "Galleann, Ghord",
    terrain: "Florestas entrecortadas por colinas e platôs", climate: "Temperado",
    ruler: "Nenhum — fronteira disputada", gods: "Allihanna, Khalmyr, Megalokk, Aharadak",
    description: "Fronteira leste do Reinado, de economia agrícola e exército diminuto, dependente de Deheon. Os jovens tyrondinos têm costume de partir em busca de aventura — e a Aliança Negra ronda além das colinas." },
  { id: "uniao-purpura", name: "União Púrpura", epithet: "A Nação Goblin", region: "Reinado", kind: "reino", x: 612, y: 498,
    capital: "Cosamhir", cities: "Molok, Vila Questor",
    terrain: "Terras goblinoides do norte", climate: "Subtropical ao norte, temperado ao sul",
    ruler: "Balek III", gods: "Khalmyr, Thyatis, Ragnar",
    description: "Nação goblin reconhecida dentro do Reinado — prova viva de que nem todo goblin é monstro de masmorra. Bárbaros de armas duplas e fúria leal defendem suas fronteiras com orgulho." },
  { id: "wynlla", name: "Wynlla", epithet: "O Reino da Magia", region: "Reinado", kind: "reino", x: 555, y: 628,
    capital: "Sophand", cities: "Kresta, Coridrian",
    terrain: "Terras saturadas de magia", climate: "Subtropical no centro e norte, tropical ao sul",
    ruler: "O Conselho de Wynna", gods: "Wynna, Tanna-Toh, Tenebra",
    description: "Caso único no Reinado: um reino governado apenas por magos, onde o povo vê a magia como parte natural da vida. Suas escolas rivalizam com a Academia Arcana — e fenômenos mágicos surgem e desaparecem sem aviso." },
  { id: "yuden", name: "Yuden", epithet: "O Reino das Armas", region: "Reinado", kind: "reino", x: 498, y: 492, major: true,
    capital: "Zakharin", cities: "Yuvalinn, Trokhard",
    terrain: "Planícies fortificadas e campos de treino", climate: "Temperado a noroeste, subtropical no centro e sudeste",
    ruler: "Rainha-Imperatriz Shivara Sharpblade", gods: "Keenn, Khalmyr, Tanna-Toh",
    description: "\"Yuden não é um exército com uma nação — é uma nação que é um exército.\" O melhor e mais disciplinado exército do Reinado, com passado tirânico e sentimento de pureza racial que Shivara tenta enterrar. Perigoso para não humanos." },
  { id: "zakharov", name: "Zakharov", epithet: "O Reino dos Armeiros", region: "Reinado", kind: "reino", x: 460, y: 500,
    capital: "Kannilar", cities: "Gallienn, Warton",
    terrain: "Colinas e forjas", climate: "Temperado",
    ruler: "Walfengarr Roggandin", gods: "Keenn, Khalmyr, Marah, Rhond (deus menor)",
    description: "A cultura gira em torno das armas: para um zakharoviano, uma arma é obra de arte, prova de talento e a única real diferença entre um homem e um animal. Seus segredos de forja não são ensinados a estrangeiros." },
  { id: "vectora", name: "Vectora", epithet: "A Cidade nas Nuvens", region: "Reinado", kind: "cidade", x: 558, y: 585, major: true,
    terrain: "Cidade flutuante que deriva sobre o Reinado", climate: "Ventos altos e céu aberto",
    gods: "Wynna, Tanna-Toh, Valkaria",
    description: "A cidade voadora dos magos, suspensa sobre as nuvens, alcançável por balões e magia. Ela deriva pelo céu do Reinado seguindo sua rota (o mapa da página 119 traz a nota “Rota de Vectora”) — o círculo marca onde ela está agora na sua campanha, e o mestre pode movê-la. Mercados de itens mágicos, guildas arcanas e segredos em cada beco — quem sobe a Vectora raramente volta igual." },

  // ── Locais das Aventuras Breves (Jambô Editora) ────────────────────────
  { id: "caverna-dos-goblins", name: "Caverna dos Goblins", epithet: "Refúgio de assaltantes na mata", region: "Reinado", kind: "masmorra", icon: "dagger", x: 505, y: 645,
    terrain: "Mata fechada perto de uma vila do Reinado", climate: "Temperado",
    source: "Aventuras Breves nº 01 — O Ataque dos Goblins (Jambô Editora).",
    description: "Uma caverna escondida na mata, perto de uma vila do Reinado que vem sofrendo assaltos de goblins nas estradas. A autoridade local procura quem rastreie os saqueadores até o esconderijo deles." },
  { id: "fazenda-abandonada", name: "Fazenda Abandonada", epithet: "Cativeiro purista", region: "Reinado", kind: "local de aventura", icon: "key", x: 545, y: 525,
    terrain: "Terras de fazenda vazias no interior do Reinado", climate: "Temperado",
    source: "Aventuras Breves nº 02 — Capturados pelos Puristas (Jambô Editora).",
    description: "Uma fazenda abandonada no interior, usada em segredo por uma célula purista infiltrada. Quem cai nas mãos deles acorda preso aqui — e precisa achar um jeito de escapar." },
  { id: "vila-de-oricalco", name: "Vila de Oricalco", epithet: "Vila mineira de Aslothia", region: "Reinado", kind: "vila", icon: "house", x: 640, y: 505,
    terrain: "Interior de Aslothia, perto da mina", climate: "Temperado",
    source: "Aventuras Breves nº 03 — A Cripta da Cavaleira Esquecida (Jambô Editora).",
    description: "Vila mineira no interior de Aslothia. Mineiros mortos se ergueram recentemente, e ninguém na vila entende o porquê — a mina precisa ser investigada." },
  { id: "mina-de-oricalco", name: "Mina de Oricalco", epithet: "A mina da vila de Oricalco", region: "Reinado", kind: "masmorra", icon: "pickaxe", x: 626, y: 476,
    terrain: "Galerias de mina em Aslothia", climate: "Frio e úmido nas profundezas",
    source: "Aventuras Breves nº 03 — A Cripta da Cavaleira Esquecida (Jambô Editora).",
    description: "A mina que sustenta a Vila de Oricalco. Desde que mineiros mortos começaram a se erguer, os trabalhos pararam e ninguém quer descer às galerias." },
  { id: "templo-deus-dragao", name: "Templo do Deus Dragão", epithet: "Templo antigo em escavação", region: "Reinado", kind: "masmorra", icon: "gemRed", x: 718, y: 302,
    terrain: "Ruínas enterradas perto de uma vila e de kobolds pacíficos", climate: "Quente",
    source: "Aventuras Breves nº 04 — O Templo do Deus Dragão (Jambô Editora).",
    description: "Um templo antigo enterrado, sendo desenterrado aos poucos. Uma vila vizinha acusa kobolds pacíficos de saquear ferramentas de escavação — e o tesouro do templo atrai todo tipo de interessado." },
  { id: "cassino-jatenour", name: "Cassino Jatenour", epithet: "A casa de jogos de Ahlen", region: "Reinado", kind: "local de aventura", icon: "goblet", x: 416, y: 652,
    terrain: "Salões de jogo e sala segura em Ahlen", climate: "Subtropical",
    gods: "Nimb, Hyninn",
    source: "Aventuras Breves nº 05 — O Grande Roubo do Cassino (Jambô Editora).",
    description: "Cassino de Ahlen, reino da intriga, onde um item mágico guardado na sala segura vai a leilão. Gente poderosa joga — e vigia — cada mesa da casa." },
  { id: "vila-de-loydd", name: "Vila de Loydd", epithet: "Vila distante dos feudos de Trebuck", region: "Reinado", kind: "vila", icon: "house", x: 640, y: 298,
    terrain: "Feudos de Trebuck, sob céu avermelhado", climate: "Tropical",
    source: "Aventuras Breves nº 06 — Sussurros Carmesins (Jambô Editora).",
    description: "Vila distante nos feudos de Trebuck. Uma fidalga procura quem investigue o desaparecimento do filho, visto por último a caminho daqui." },

  // ── Kit Introdutório de Tormenta20 (Jambô Editora, gratuito) ───────────
  { id: "nova-malpetrim", name: "Nova Malpetrim", epithet: "Cidade costeira de Fortuna", region: "Império de Tauron", kind: "cidade", icon: "compassBlue", x: 237, y: 628,
    terrain: "Costa de Fortuna, junto ao Mar Negro", climate: "Temperado",
    source: "Kit Introdutório de Tormenta20 — A Voz das Marés (Jambô Editora, material gratuito).",
    description: "Cidade costeira de Fortuna onde começa A Voz das Marés: uma briga de taverna chama a atenção de um sujeito misterioso, que contrata o grupo para recuperar um objeto — a jornada leva até a Velha Malpetrim." },
  { id: "velha-malpetrim", name: "Velha Malpetrim", epithet: "A antiga Malpetrim", region: "Império de Tauron", kind: "local de aventura", icon: "scroll", x: 226, y: 610,
    terrain: "Interior costeiro de Fortuna", climate: "Temperado",
    source: "Kit Introdutório de Tormenta20 — A Voz das Marés (Jambô Editora, material gratuito).",
    description: "A antiga Malpetrim, destino da jornada de A Voz das Marés a partir de Nova Malpetrim, em busca do objeto pedido pelo contratante misterioso." },

  // ── Homebrew: Barganhas Profanas (PDF na biblioteca da campanha) ──────
  { id: "vilarejo-percyval", name: "Vilarejo de Lorde Percyval (Ahlen)", epithet: "Vilarejo de Ahlen", region: "Reinado", kind: "vila", icon: "house", x: 455, y: 625,
    terrain: "Vales e colinas de Ahlen, em rota de comércio de madeira e minérios", climate: "Subtropical",
    ruler: "Lorde Percyval", gods: "Nimb, Hyninn, Marah, Tanna-Toh",
    source: "Barganhas Profanas — aventura homebrew para Tormenta20 (PDF anexado pelo jogador, na biblioteca da campanha).",
    description: "Vilarejo de Ahlen, destino de uma escolta vinda de Yuvalin: um nobre viaja até aqui para fechar um acordo comercial de madeira e minérios com Lorde Percyval. Coisas estranhas vêm acontecendo por aqui — e os moradores evitam falar sobre isso." },

  // ── Revista Tormenta20: Duelo de Dragões (PDFs na biblioteca) ─────────
  { id: "selentine", name: "Selentine", epithet: "Cidade dos vidreiros de Deheon", region: "Reinado", kind: "cidade", icon: "gemCyan", x: 430, y: 560,
    terrain: "Planície de Deheon, de fornos e oficinas de vidro", climate: "Subtropical; temperado a oeste",
    gods: "Valkaria, Khalmyr, Tanna-Toh",
    source: "Revista Tormenta20, edição 01 — Inverno Inesperado (Duelo de Dragões, parte 1; PDF na biblioteca da campanha).",
    description: "Cidade de Deheon conhecida pelos vidreiros. Um inverno que chegou cedo e severo demais ameaça as caravanas que partem daqui — escoltas são bem-vindas." },
  { id: "acampamento-pesquisa-uivantes", name: "Acampamento de Pesquisa (Uivantes)", epithet: "Acampamento na fronteira das Uivantes", region: "Reinado", kind: "local de aventura", icon: "bookPurple", x: 375, y: 532,
    terrain: "Encostas frias na fronteira das Montanhas Uivantes", climate: "Frio, com escarcha e nevascas",
    source: "Revista Tormenta20, edição 02 — Uma Chama na Escarcha (Duelo de Dragões, parte 2; PDF na biblioteca da campanha).",
    description: "Acampamento de pesquisa na fronteira das Montanhas Uivantes. Registros importantes se perderam no frio, e o acampamento precisa de ajuda para recuperá-los." },
  { id: "vardugg", name: "Vardugg", epithet: "Vila das Montanhas Uivantes", region: "Reinado", kind: "vila", icon: "house", x: 408, y: 482,
    terrain: "Vila entre picos nevados das Uivantes", climate: "Glacial",
    gods: "Beluhga (deusa menor, morta), Allihanna, Lena, Khalmyr, Ragnar",
    source: "Revista Tormenta20, edição 04 — Resposta Fria (Duelo de Dragões, parte 4; PDF na biblioteca da campanha).",
    description: "Vila das Montanhas Uivantes. Nos arredores há gelo eterno, procurado para um experimento — e há quem também queira esse minério." },
  { id: "villent", name: "Villent", epithet: "Fronteira com a Supremacia Purista", region: "Reinado", kind: "cidade", icon: "shieldOrange", x: 488, y: 548,
    terrain: "Planície de Deheon junto à fronteira purista", climate: "Subtropical",
    gods: "Valkaria, Khalmyr, Tanna-Toh",
    source: "Revista Tormenta20, edição 05 — Víbora Enjaulada (Duelo de Dragões, parte 5; PDF na biblioteca da campanha).",
    description: "Cidade de Deheon na fronteira com a Supremacia Purista. Uma cavaleira desapareceu em território purista, e o resgate parte daqui." },
  { id: "castelo-monteclaro", name: "Castelo Monteclaro (Svalas)", epithet: "Sede de cavaleiros voadores", region: "Reinado", kind: "local de aventura", icon: "shieldBlue", x: 468, y: 462,
    terrain: "Castelo em Svalas, entre montanhas e ventos altos", climate: "Temperado, de ventos fortes",
    source: "Revista Tormenta20, edição 06 — Promessas Sopradas na Brisa (Duelo de Dragões, parte 6; PDF na biblioteca da campanha).",
    description: "Castelo Monteclaro, em Svalas, sede de uma ordem de cavaleiros voadores. Quem precisa consertar um item essencial para a jornada vem bater a esta porta." },
  { id: "caverna-de-svalas", name: "Caverna de Svalas", epithet: "Caverna perigosa ligada a um culto", region: "Reinado", kind: "masmorra", icon: "gemRed", x: 478, y: 438,
    terrain: "Galerias escuras sob as terras de Svalas", climate: "Frio e úmido nas profundezas",
    source: "Revista Tormenta20, edição 07 — Sombra do Deus Dragão (Duelo de Dragões, parte 7; PDF na biblioteca da campanha).",
    description: "Uma caverna perigosa em Svalas, ligada a um culto. Masmorra clássica, daquelas em que entrar é fácil — sair é outra história." },
  { id: "ermos-purpuras", name: "Ermos Púrpuras", epithet: "Terras ermas a caminho de Sckharshantallas", region: "Reinado", kind: "região", icon: "starPurple", x: 688, y: 348,
    terrain: "Ermos e margens de rio rumo a Sckharshantallas", climate: "Quente",
    source: "Revista Tormenta20, edição 08 — Águas Turvas (Duelo de Dragões, parte 8; PDF na biblioteca da campanha).",
    description: "Os Ermos Púrpuras, atravessados pela viagem de navio fluvial pelo Rio dos Deuses rumo a Sckharshantallas — com piratas e tempestades pelo caminho." },
  { id: "rio-dos-deuses", name: "Rio dos Deuses", epithet: "Rota fluvial para Sckharshantallas", region: "Reinado", kind: "região", icon: "orbBlue", x: 715, y: 270,
    terrain: "Rio largo de navegação fluvial", climate: "Quente",
    gods: "Grande Oceano",
    source: "Revista Tormenta20, edição 08 — Águas Turvas (Duelo de Dragões, parte 8; PDF na biblioteca da campanha).",
    description: "O Rio dos Deuses, rota de navios fluviais rumo a Sckharshantallas. Piratas e tempestades tornam a viagem tudo, menos tranquila." },
  { id: "fross", name: "Fross", epithet: "A Cidade dos Dois Portos", region: "Império de Tauron", kind: "cidade", icon: "compassRose", x: 248, y: 552,
    capital: "Capital de Petrynia",
    terrain: "Cidade portuária de Petrynia, de dois portos", climate: "Temperado",
    gods: "Tauron, Tanna-Toh, Marah",
    source: "Revista Tormenta20, edição 09 — O Último Sorriso (Duelo de Dragões, parte 9; PDF na biblioteca da campanha).",
    description: "Fross, a Cidade dos Dois Portos, capital de Petrynia. O chefão do crime local confiscou pertences de viajantes — e recuperá-los não vai ser simples." },
  { id: "khershandallas", name: "Khershandallas", epithet: "Cidade de Sckharshantallas", region: "Reinado", kind: "cidade", icon: "gemOrange", x: 748, y: 292,
    terrain: "Terras quentes sob a sombra de um dragão", climate: "Quente",
    ruler: "Sckhar, o dragão", gods: "Megalokk, Keenn, Khalmyr, Sckhar",
    source: "Revista Tormenta20, edição 13 — Ninho Cálido (Duelo de Dragões, parte 13; PDF na biblioteca da campanha).",
    description: "Cidade de Sckharshantallas. Uma dragoa foi avistada no reino, e as princesas pedem a caçada — com ordens conflitantes." },

  { id: "terra-dos-pequenos", name: "Terra dos Pequenos", epithet: "Lar dos hynne em Khubar", region: "Reinado", kind: "vila", icon: "house", x: 622, y: 638,
    terrain: "Ilhas e vilas hynne do arquipélago de Khubar", climate: "Tropical",
    gods: "Allihanna, Grande Oceano",
    source: "Revista Tormenta20, edição 03 — Maldição Álgida (Duelo de Dragões, parte 3; PDF na biblioteca da campanha).",
    description: "A Terra dos Pequenos, lar dos hynne em Khubar. Saqueadores vêm incomodando os pequenos — e ajudar os hynne pode ser o caminho para a cura de uma maldição de frio." },
  { id: "castelo-escarlate", name: "Castelo Escarlate (Tyros)", epithet: "Castelo do Feudo de Tyros, em Trebuck", region: "Reinado", kind: "local de aventura", icon: "shieldBlue", x: 698, y: 292,
    terrain: "Feudo de Tyros, na fronteira de Trebuck com Sckharshantallas", climate: "Tropical",
    gods: "Khalmyr, Keenn",
    source: "Revista Tormenta20, edição 10 — Castelo Escarlate (Duelo de Dragões, parte 10; PDF na biblioteca da campanha).",
    description: "O Castelo Escarlate, no Feudo de Tyros, em Trebuck, na fronteira com Sckharshantallas. Cultistas e um suposto dragão fantasma rondam o castelo — e a passagem para o Reino do Dragão depende de investigar isso." },
  { id: "thenarallan", name: "Thenarallan", epithet: "Cidade de Sckharshantallas", region: "Reinado", kind: "cidade", icon: "gemCyan", x: 732, y: 238,
    terrain: "Terras quentes sob a sombra de um dragão", climate: "Quente",
    ruler: "Sckhar, o dragão", gods: "Megalokk, Keenn, Khalmyr, Sckhar",
    source: "Revista Tormenta20, edição 11 — Bruma Ardente (Duelo de Dragões, parte 11; PDF na biblioteca da campanha).",
    description: "Cidade de Sckharshantallas, porta de chegada ao Reino do Dragão. Um movimento revolucionário e a rivalidade entre duas princesas agitam as ruas." },
  { id: "lago-allinthonarid", name: "Lago Allinthonarid", epithet: "Lago da casa oculta dos druidas", region: "Reinado", kind: "local de aventura", icon: "clover", x: 775, y: 315,
    terrain: "Lago e plantações de Sckharshantallas", climate: "Quente",
    gods: "Allihanna, Megalokk, Sckhar",
    source: "Revista Tormenta20, edição 12 — A Casa Oculta (Duelo de Dragões, parte 12; PDF na biblioteca da campanha).",
    description: "O Lago Allinthonarid, em Sckharshantallas, onde druidas mantêm uma casa oculta. As plantações do reino ao redor do lago precisam de proteção." },
  { id: "durtras", name: "Durtras", epithet: "Coração político de Sckharshantallas", region: "Reinado", kind: "cidade", icon: "crown", x: 765, y: 240,
    terrain: "Cidade política sob a sombra de um dragão", climate: "Quente",
    ruler: "Sckhar, o dragão", gods: "Megalokk, Keenn, Khalmyr, Sckhar",
    source: "Revista Tormenta20, edição 14 — Contos de Durtras (Duelo de Dragões, parte 14; PDF na biblioteca da campanha).",
    description: "Durtras, coração político de Sckharshantallas. Quem aguarda audiência com o Dragão-Rei encontra casos para resolver na capital enquanto espera." },
  { id: "forte-curanthor", name: "Forte Curanthor", epithet: "Forte junto às Montanhas Sanguinárias", region: "Reinado", kind: "local de aventura", icon: "helmet", x: 798, y: 348,
    terrain: "Fortificação ao pé das Montanhas Sanguinárias", climate: "Quente e seco",
    gods: "Keenn, Khalmyr, Sckhar",
    source: "Revista Tormenta20, edição 15 — Fortaleza Sanguinária (Duelo de Dragões, parte 15; PDF na biblioteca da campanha).",
    description: "O Forte Curanthor, junto às Montanhas Sanguinárias, onde treina a Lança de Sckharshantallas. Daqui parte a invasão à fortaleza-covil do culto." },
  { id: "montanhas-sanguinarias", name: "Montanhas Sanguinárias", epithet: "Cordilheira da fortaleza-covil", region: "Reinado", kind: "perigo", icon: "skull", x: 822, y: 382,
    terrain: "Cordilheira áspera e perigosa", climate: "Quente e seco",
    source: "Revista Tormenta20, edição 15 — Fortaleza Sanguinária (Duelo de Dragões, parte 15; PDF na biblioteca da campanha).",
    description: "As Montanhas Sanguinárias, onde se ergue a fortaleza-covil do culto. Terreno de guerra para quem treina com a Lança de Sckharshantallas." },
  { id: "ghallystrix", name: "Ghallystrix", epithet: "Capital de Sckharshantallas", region: "Reinado", kind: "cidade", icon: "gemRed", x: 740, y: 265,
    terrain: "Capital sob a sombra de um dragão", climate: "Quente",
    ruler: "Sckhar, o dragão", gods: "Megalokk, Keenn, Khalmyr, Sckhar",
    source: "Revista Tormenta20, edição 16 — Coroa de Fogo (Duelo de Dragões, parte 16; PDF na biblioteca da campanha).",
    description: "Ghallystrix, capital de Sckharshantallas. No Dia do Tributo, a pesquisa do inverno será apresentada ao Dragão-Rei — em meio a intriga palaciana." },
  { id: "floresta-escamas-verdes", name: "Floresta das Escamas Verdes", epithet: "Floresta da Dragoa-Rainha, em Sambúrdia", region: "Reinado", kind: "região", icon: "clover", x: 695, y: 460,
    terrain: "Floresta imensa de Sambúrdia", climate: "Tropical a oeste, subtropical a leste",
    gods: "Allihanna, Khalmyr, Wynna",
    source: "Revista Tormenta20, edição 19 — As Trevas Jazem Além da Floresta (Duelo de Dragões, parte 19; PDF na biblioteca da campanha).",
    description: "A Floresta das Escamas Verdes, em Sambúrdia, domínio da Dragoa-Rainha. Desbravá-la faz parte da busca por mais dois sopros de Dragões-Reais." },
  { id: "pantano-dos-vermes", name: "Pântano dos Vermes", epithet: "Pântano do Dragão-Rei das Trevas", region: "Reinado", kind: "perigo", icon: "mushroom", x: 725, y: 505,
    terrain: "Pântano escuro além da floresta", climate: "Úmido e sufocante",
    source: "Revista Tormenta20, edição 19 — As Trevas Jazem Além da Floresta (Duelo de Dragões, parte 19; PDF na biblioteca da campanha).",
    description: "O Pântano dos Vermes, domínio do Dragão-Rei das Trevas, além da Floresta das Escamas Verdes. Um dos sopros procurados jaz por aqui." },

  // ── Campanha principal atual do jogador: O Covil da Serpente ──────────
  { id: "covil-da-serpente", name: "Covil da Divina Serpente", epithet: "O Covil da Serpente — seis verdades, um coração enterrado", region: "Além do Reinado", kind: "perigo", icon: "gemRed", x: 132, y: 730, major: true, featured: true,
    terrain: "Ilha selvagem de Galrasia: mata fechada e montanha escura cortada por uma fenda colossal, com trilha de árvores tombadas", climate: "Tropical, quente e úmido; da fenda sobe ar quente com cheiro de enxofre e flores antigas",
    ruler: "Nenhum — cultos rivais marcham para cá", gods: "A Serpente (?) e Tauron — seis origens contraditórias em disputa",
    source: "Campanha principal criada pelo jogador — O Covil da Serpente, sobre a área “O covil da Divina Serpente” impressa no mapa, em Galrasia (mistério colossal; a verdade se descobre jogando).",
    description: "No coração de Galrasia, onde o mapa escreve “O covil da Divina Serpente”, uma fenda colossal se abre na mata sob a montanha escura: a boca do Covil. O chão treme num ritmo lento e pesado, como um coração enterrado batendo sob as árvores, e uma trilha de árvores tombadas aponta para a abertura de onde sobe ar quente com cheiro de enxofre e flores antigas. Perto daqui fica a aldeia dos sinos, onde os sinos tocaram sozinhos ao amanhecer e os animais amanheceram ajoelhados, virados para a fenda. Uma escama do tamanho de um escudo, ainda quente, traz seis símbolos gravados em círculo — e cada um sussurra uma verdade diferente sobre quem é a Serpente. Cultistas de Tauron e sacerdotisas da Serpente marcham para o Covil, cada lado jurando que a verdade é a sua. Qual das seis origens é a certa — se é que alguma é — só se descobre jogando." },

  // ── Império de Tauron ──────────────────────────────────────────────────
  { id: "tapista", name: "Tapista", epithet: "Coração do Império de Tauron", region: "Império de Tauron", kind: "reino", x: 238, y: 462, major: true,
    capital: "Tiberus", cities: "Cidades de pedra e arenas de gladiadores",
    terrain: "Planícies e cidades de pedra minotáuricas", climate: "Tropical ao norte e sudoeste",
    ruler: "Imperator Aurakas", gods: "Tauron, Khalmyr",
    description: "Império dos minotauros, nascido da cisão do Reinado após as Guerras Táuricas. Ordem, hierarquia e escravidão: condenados e prisioneiros são vendidos em leilões e lutam nas arenas. A devoção a Tauron move tudo." },
  { id: "fortuna", name: "Fortuna", epithet: "O Reino da Praga Coral", region: "Império de Tauron", kind: "reino", x: 325, y: 605,
    capital: "Altrim", cities: "Nova Malpetrim, Velha Malpetrim, Fauchard",
    terrain: "Costa e terras marcadas pela doença", climate: "Frio ao norte, temperado ao sul",
    ruler: "Godin Idelphatt, governador Marcus Tiberius", gods: "Tauron, Khalmyr, Allihanna, Grande Oceano",
    description: "Terra assolada pela Praga Coral, doença mágica que petrifica o corpo aos poucos. Muitos tentam fugir; poucos conseguem. Superstição e lendas cercam cada vila." },
  { id: "lomatubar", name: "Lomatubar", epithet: "Terra dos Orcs Livres", region: "Império de Tauron", kind: "reino", x: 368, y: 590,
    capital: "Barud", cities: "Ralandar, Kurikondir",
    terrain: "Floresta entrecortada por planícies e colinas", climate: "Frio ao norte, temperado ao sul",
    gods: "Tauron, Megalokk",
    description: "Orcs que contra-atacaram os minotauros e conquistaram seu lugar sob o Império. Pioneiros resistentes a doenças, de sangue orc e valor provado em batalha." },
  { id: "petrynia", name: "Petrynia", epithet: "Terra de Histórias", region: "Império de Tauron", kind: "reino", x: 268, y: 575,
    capital: "Fross", cities: "Ankhorandir, Tyros, Zuri",
    terrain: "Colinas e estradas de mercadores", climate: "Temperado",
    gods: "Tauron, Tanna-Toh, Marah",
    description: "Povo de comerciantes e contadores de histórias, aventureiros natos que conhecem lendas de todo o continente. Em Petrynia, uma boa história vale quase tanto quanto ouro." },
  { id: "tollon", name: "Tollon", epithet: "O Reino da Madeira", region: "Império de Tauron", kind: "reino", x: 392, y: 625,
    capital: "Vallahim", cities: "Trodaar, Follen",
    terrain: "Florestas de madeira mágica", climate: "Frio ao norte, temperado ao sul",
    gods: "Allihanna, Tauron",
    description: "As armas de madeira de Tollon são melhores que aço comum, e sua mobília, carruagens e embarcações são famosas. Druidas e amigos das árvores guardam os segredos da floresta." },
  { id: "tragematum", name: "Tragematum", epithet: "Porto do Império", region: "Império de Tauron", kind: "reino", x: 212, y: 582,
    capital: "Hockly", cities: "Swonn, Ashven, Arvhoy",
    terrain: "Costa e portos comerciais", climate: "Temperado",
    gods: "Tauron, Grande Oceano, Marah",
    description: "Comerciantes hospitaleiros e pacíficos sob a bandeira do Império, onde a prosperidade vem do mar e das rotas de caravana." },

  // ── Liga Independente e além ───────────────────────────────────────────
  { id: "callistia", name: "Callistia", epithet: "O Reino das Águas", region: "Liga Independente", kind: "reino", x: 552, y: 345,
    capital: "Yukadar", cities: "Crisandir, Norba",
    terrain: "Rios, lagos e terras alagadas", climate: "Tropical",
    gods: "Grande Oceano, Allihanna",
    description: "Povo das águas: pescadores pacientes, de pulmões de aço e histórias de rio. Na Callistia, quem não sabe nadar não sabe viver." },
  { id: "salistick", name: "Salistick", epithet: "O Reino sem Deuses", region: "Liga Independente", kind: "reino", x: 598, y: 462,
    capital: "Yuton", cities: "Ergonia, Qualist",
    terrain: "Terras onde o poder divino é fraco", climate: "Temperado",
    gods: "Nenhum — fenômeno inexplicado",
    description: "Em Salistick, o poder divino é fraco: clérigos perdem força e preces ecoam no vazio. O povo respondeu com autoconfiança, medicina e ateísmo prático." },
  { id: "nova-ghondriann", name: "Nova Ghondriann", epithet: "Cidade Livre dos Mercadores", region: "Liga Independente", kind: "cidade", x: 612, y: 412,
    terrain: "Porto e mercados livres", climate: "Subtropical",
    gods: "Hyninn, Tanna-Toh, Marah",
    description: "Comerciantes independentes e hospitaleiros que prosperam longe das coroas — nem Reinado, nem Império mandam aqui." },
  { id: "doherimm", name: "Doherimm", epithet: "O Reino Subterrâneo dos Anões", region: "Além do Reinado", kind: "reino", x: 848, y: 320, major: true,
    capital: "Doher", cities: "Zuralhim, Dukaz, Thanur",
    terrain: "Cavernas e salões sob as montanhas", climate: "Profundezas da terra",
    gods: "Khalmyr, Tenebra",
    description: "O grande reino anão sob as montanhas: forjas lendárias, armas de família passadas por gerações e uma sociedade fechada a estrangeiros. O caminho para Doherimm é guardado com ciúme." },
  { id: "glorienn", name: "Glórienn", epithet: "Área de Tormenta — a Tempestade Rubra", region: "Além do Reinado", kind: "perigo", x: 905, y: 285, major: true,
    terrain: "Terra corrompida pela Tormenta", climate: "Céu vermelho, chuva de sangue",
    gods: "Nenhum — só a Tormenta",
    description: "O antigo reino dos elfos, tomado pela Tempestade Rubra. Sob o céu vermelho, lefeu e criaturas da Tormenta deformam tudo que tocam. Entrar é loucura; sair, milagre." },
  { id: "tamu-ra", name: "Tamu-ra", epithet: "O Império do Sol Nascente", region: "Além do Reinado", kind: "região", x: 952, y: 368, major: true,
    terrain: "Arquipélago oriental distante", climate: "Temperado oceânico",
    gods: "Lin-Wu e o panteão tamuraniano",
    description: "Império insular a leste, de samurais, honra e disciplina, separado do Reinado por mar e por uma Área de Tormenta. Fica além da borda leste do mapa da página 119 — o círculo marca a direção, pelo Grande Oceano. Poucos artonianos já pisaram lá — e voltaram." },
  { id: "lamnor", name: "Lamnor", epithet: "O Continente Perdido", region: "Além do Reinado", kind: "região", x: 600, y: 788, major: true,
    terrain: "Continente ao sul, além do mar", climate: "Variado e hostil",
    gods: "Deuses antigos dos exilados",
    description: "A terra de origem dos refugiados que fundaram o Reinado, abandonada após a queda. No mapa da página 119 só aparece sua costa norte, o Deserto sem Retorno, na borda sul. Ruínas, monstros e tesouros de um império morto esperam quem ousar cruzar o mar." },
];

export const TRANSPORTS = [
  { id: "pe", label: "A pé", kmDay: 30, note: "ritmo de estrada, com paradas" },
  { id: "cavalo", label: "Cavalo", kmDay: 60, note: "montaria descansada, trocas em estações" },
  { id: "carroca", label: "Carroça / caravana", kmDay: 25, note: "carga e escolta inclusas no ritmo" },
  { id: "navio", label: "Navio", kmDay: 110, note: "vento favorável, rotas costeiras" },
  { id: "balao", label: "Balão", kmDay: 90, note: "depende do vento; ignora terreno" },
  { id: "magia", label: "Magia (teleporte)", kmDay: 0, note: "instantâneo, se houver conjurador e custo em PM" },
] as const;

export function distanceKm(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y) * KM_PER_UNIT;
}
