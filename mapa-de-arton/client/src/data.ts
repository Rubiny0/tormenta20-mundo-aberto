// Lugares de Arton extraídos de "O Mundo de Arton" (livro enviado pelo jogador).
// O mapa de fundo é o da página 119 do livro ("O Reinado e terras próximas
// circa 1410"), e cada lugar está posicionado sobre o seu ponto nesse mapa
// (coordenadas 0–1000 × 0–853). Tamu-ra fica além da borda leste do mapa e
// Lamnor só mostra a costa norte na borda sul; Vectora deriva pelo céu.
// Escala: a escala gráfica impressa no mapa marca 1.000 km em ~189 unidades,
// ou seja ~5,3 km por unidade.
export const KM_PER_UNIT = 5.3;
export const MAP_W = 1000;
export const MAP_H = 853;

export type Region = "Reinado" | "Império de Tauron" | "Liga Independente" | "Além do Reinado";

export interface Place {
  id: string;
  name: string;
  epithet: string;
  region: Region;
  kind: "reino" | "cidade" | "região" | "perigo";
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
    capital: "Ghallistryx", cities: "Khershandallas",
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

  // ── Império de Tauron ──────────────────────────────────────────────────
  { id: "tapista", name: "Tapista", epithet: "Coração do Império de Tauron", region: "Império de Tauron", kind: "reino", x: 238, y: 462, major: true,
    capital: "Tiberus", cities: "Cidades de pedra e arenas de gladiadores",
    terrain: "Planícies e cidades de pedra minotáuricas", climate: "Tropical ao norte e sudoeste",
    ruler: "Imperator Aurakas", gods: "Tauron, Khalmyr",
    description: "Império dos minotauros, nascido da cisão do Reinado após as Guerras Táuricas. Ordem, hierarquia e escravidão: condenados e prisioneiros são vendidos em leilões e lutam nas arenas. A devoção a Tauron move tudo." },
  { id: "fortuna", name: "Fortuna", epithet: "O Reino da Praga Coral", region: "Império de Tauron", kind: "reino", x: 325, y: 605,
    capital: "Altrim", cities: "Malpetrim, Fauchard",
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
