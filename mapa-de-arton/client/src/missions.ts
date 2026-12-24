// Missões secundárias do Mural: as 34 do documento do jogador
// "Aventuras Adaptadas para Tormenta RPG" (níveis 1–14), as 6 da série
// gratuita "Aventuras Breves" da Jambô Editora (níveis 1 e 4) e
// "A Voz das Marés", aventura introdutória nível 1 do Kit Introdutório
// gratuito de Tormenta20 da Jambô, "Barganhas Profanas", aventura
// homebrew níveis 5–7 cujo PDF o jogador anexou, e as 10 aventuras da
// campanha seriada "Duelo de Dragões" da Revista Tormenta20 (coleção
// completa, edições 01–20, níveis 1–20; PDFs na biblioteca da
// campanha) — 62 cartazes no total, passadas por
// NPCs ou pegas no mural. As aventuras dos livros Só Aventuras vol. 1–4 NÃO são
// cartazes: são missões principais que acontecem espontaneamente pelo
// mundo, introduzidas pelo mestre (regra da mesa; ver prompt.ts).
// Só entra aqui o que o contratante anunciaria no cartaz: título, nível
// recomendado, dificuldade, duração, gancho, objetivo e recompensa anunciada.
// Encontros, antagonista oculto e reviravolta são segredo do mestre e NÃO
// estão neste arquivo de propósito — o jogador não lê spoiler no mural.
// `placeId` é o mural onde o cartaz aparece (sugestão temática de mesa; o
// mestre pode anunciar o mesmo cartaz em qualquer cidade).
// O Covil da Serpente NÃO é cartaz deste mural: é a campanha principal
// atual do jogador (MAIN_CAMPAIGN abaixo), com destaque próprio no mapa
// e na aba Missões — os 62 cartazes secundários continuam os mesmos.
export type Difficulty = "Fácil" | "Média" | "Difícil" | "Mortal";

export type MissionSource = "adaptadas" | "breves" | "kit" | "homebrew" | "revista";

export interface BoardMission {
  id: string;
  n: number; // número no documento do jogador (adaptadas) ou na série (breves)
  source?: MissionSource; // ausente = aventuras adaptadas
  title: string;
  levelMin: number;
  levelMax: number;
  difficulty: Difficulty;
  sessions: string;
  hook: string;
  objective: string;
  reward: string;
  placeId: string;
  seriesNote?: string; // campanha seriada (Revista Tormenta20): parte/edição
}


// ── Campanha principal atual do jogador: O Covil da Serpente ─────────────
// Campanha diferenciada, imersiva e de mistério colossal, criada pelo
// jogador sobre seis origens contraditórias da Serpente. Não é cartaz do
// Mural (não entra em BOARD_MISSIONS): aparece em destaque no mapa e na
// aba Missões, e ao ativar vira alfinete de missão principal no Covil
// (boardMissionId = MAIN_CAMPAIGN.id, que a aba Missões rotula
// "principal"). A verdade sobre a Serpente é mistério a descobrir
// jogando — nada aqui revela qual origem é a certa.
export const MAIN_CAMPAIGN = {
  id: "campanha-covil-da-serpente",
  title: "O Covil da Serpente",
  placeId: "covil-da-serpente",
  tagline: "Seis verdades, uma fenda colossal — e um coração enterrado batendo sob a mata.",
  objective: "Descer ao Covil, enfrentar os cultos rivais e descobrir jogando qual das seis origens da Serpente é a verdade.",
  truths: [
    "Ela era a deusa original da força e da submissão — e Tauron a derrubou.",
    "Ela é apenas um aspecto de Tauron.",
    "Ela foi Obassa, esposa de Galron (líder dos eiradaan e ex-babá de Lena): virou cobra, acasalou com dinossauros e deu à luz as primeiras dragoas-caçadoras.",
    "Tauron é que é um aspecto dela.",
    "As Divinas Serpentes são uma raça extraplanar do reino de Tauron — e esta, de tão famosa, passou a ser cultuada como deusa menor.",
    "Tauron era o original — e ela tentou usurpar o lugar dele.",
  ],
  hooks: [
    { title: "A aldeia dos sinos", text: "A aldeia próxima acordou com todos os sinos tocando sozinhos e os animais ajoelhados, virados para a fenda." },
    { title: "Os cultos em marcha", text: "Cultistas de Tauron e sacerdotisas da Serpente marcham para o Covil — cada lado jurando que a verdade é a sua, e dispostos a matar por ela." },
    { title: "A escama que pulsa", text: "Uma escama do tamanho de um escudo, ainda quente, com seis símbolos em círculo, pulsa no ritmo do coração enterrado — e a cada batida um símbolo brilha mais forte, como se o Covil estivesse votando." },
  ],
  note: "Campanha principal atual — O Covil da Serpente (mistério colossal; não é cartaz do Mural). Seis origens contraditórias da Serpente: (1) deusa original da força e da submissão derrubada por Tauron; (2) aspecto de Tauron; (3) Obassa, esposa de Galron, virada cobra que acasalou com dinossauros e gerou as primeiras dragoas-caçadoras; (4) Tauron é aspecto dela; (5) Divina Serpente extraplanar do reino de Tauron cultuada como deusa menor; (6) Tauron original, ela tentou usurpar o lugar dele. A verdade se descobre jogando. Ganchos: aldeia dos sinos, cultos de Tauron e da Serpente em marcha, escama com seis símbolos pulsando.",
} as const;

export const BOARD_MISSIONS: BoardMission[] = [
  { id: "cripta-de-khorval", n: 1, title: "A Cripta de Khorval", levelMin: 1, levelMax: 3, difficulty: "Média", sessions: "1 sessão", placeId: "zakharov",
    hook: "Um tremor sacode Pedrasul e uma escada selada surge sob o velho moinho. Os mineiros que desceram não voltaram.",
    objective: "Recuperar o Martelo de Khorval e voltar à superfície.",
    reward: "150 PO, Martelo de Guerra +1 (2.000 PO) e 300 XP." },
  { id: "labirinto-dos-espelhos", n: 2, title: "O Labirinto dos Espelhos Quebrados", levelMin: 2, levelMax: 4, difficulty: "Média", sessions: "1 sessão", placeId: "wynlla",
    hook: "Um mago louco prendeu a si mesmo num labirinto de espelhos sob a vila de Cálix. Seus gritos ecoam toda noite.",
    objective: "Achar o mago Ostrel e tirá-lo do labirinto vivo.",
    reward: "Escudo Leve Polido (5 + 1.500 PO; +2 na CA na primeira rodada) e 250 XP." },
  { id: "minas-do-rei-sem-sombra", n: 3, title: "As Minas do Rei Sem Sombra", levelMin: 3, levelMax: 5, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "doherimm",
    hook: "Os mineiros de Ferrofundo desenterraram um trono e, desde então, ninguém tem sombra. Os que a perdem enlouquecem.",
    objective: "Fechar a mina e devolver as sombras roubadas.",
    reward: "400 PO, Picareta de Adamante (8 + 1.500 PO; dano de uma categoria maior) e 600 XP." },
  { id: "caverna-dos-cogumelos", n: 4, title: "A Caverna dos Cogumelos Cantores", levelMin: 1, levelMax: 2, difficulty: "Fácil", sessions: "1 sessão", placeId: "samburdia",
    hook: "Cogumelos gigantes cantam uma melodia que atrai os aldeões de Brejo Claro para dentro da gruta, um por noite.",
    objective: "Silenciar a melodia e trazer os aldeões de volta.",
    reward: "100 PO, 3 Fogo Alquímico (30 PO) e 200 XP." },
  { id: "coracao-da-montanha", n: 5, title: "O Coração da Montanha", levelMin: 8, levelMax: 10, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "sckharshantallas",
    hook: "O vulcão Karzul treme. No fundo, um dragão antigo desperta, e seu coração bate junto com a terra.",
    objective: "Impedir o despertar do dragão ou roubar seu tesouro.",
    reward: "3.000 PO, Escudo Pesado +1 com Resistência a energia (fogo), equivalente a +3 (9.000 PO), e 2.500 XP." },
  { id: "trilha-dos-galhos", n: 6, title: "A Trilha dos Galhos Sussurrantes", levelMin: 1, levelMax: 3, difficulty: "Fácil", sessions: "1 sessão", placeId: "tollon",
    hook: "Os lenhadores de Verdemar sumiram na Floresta Velha. Os galhos parecem sussurrar nomes enquanto você passa.",
    objective: "Encontrar os lenhadores desaparecidos.",
    reward: "120 PO, Bordão de Madeira Negra (100 PO; conta como arma mágica contra RD) e 250 XP." },
  { id: "pantano-da-nevoa-roxa", n: 7, title: "O Pântano da Névoa Roxa", levelMin: 3, levelMax: 5, difficulty: "Média", sessions: "1 sessão", placeId: "callistia",
    hook: "Uma névoa roxa cobre o pântano de Lodoso e faz as pessoas esquecerem quem são. Um vilarejo inteiro vaga sem nome.",
    objective: "Achar a fonte da névoa e restaurar a memória do vilarejo.",
    reward: "300 PO, 2 Bolsa de Cola (100 PO) e 450 XP." },
  { id: "montanha-do-lobo-branco", n: 8, title: "A Montanha do Lobo Branco", levelMin: 4, levelMax: 6, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "montanhas-uivantes",
    hook: "Uma nevasca eterna cobre o Passo do Corvo. Lobos gigantes guiam a tempestade, e atrás deles, um uivo enorme.",
    objective: "Cruzar o passo e alcançar o forte de Gelomar.",
    reward: "450 PO, Gibão de Peles de Gelo Eterno (15 + 1.000 PO; resistência a frio 5) e 800 XP." },
  { id: "vale-dos-dinossauros", n: 9, title: "O Vale dos Dinossauros Esquecidos", levelMin: 5, levelMax: 7, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "lamnor",
    hook: "Um desfiladeiro escondido guarda um vale onde criaturas antigas ainda vivem. Um naturalista foi lá e nunca voltou.",
    objective: "Resgatar o naturalista Horácio Pena e sair do vale.",
    reward: "700 PO, Tacape Brutal (600 PO; +1 de dano) e 1.000 XP." },
  { id: "covil-da-aranha", n: 10, title: "O Covil da Aranha Tecelã", levelMin: 5, levelMax: 7, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "samburdia",
    hook: "Uma caravana inteira sumiu na Mata Fechada, deixando apenas casulos pendurados nas árvores.",
    objective: "Salvar os sobreviventes antes que sejam devorados.",
    reward: "800 PO, Corselete de Couro Delicado (10 + 1.500 PO; +2 no bônus máximo de Destreza) e 1.100 XP." },
  { id: "fonte-da-eterna-primavera", n: 11, title: "A Fonte da Eterna Primavera", levelMin: 6, levelMax: 8, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "pondsmania",
    hook: "Uma fonte mágica faz flores desabrocharem fora de época e atrai peregrinos, druidas e caçadores de tesouros.",
    objective: "Proteger a fonte de uma guilda e entender sua origem.",
    reward: "900 PO, Escudo Leve de Madeira Negra (5 + 1.000 PO; RD 1) e 1.300 XP." },
  { id: "roubo-da-coroa-de-ambar", n: 12, title: "O Roubo da Coroa de Âmbar", levelMin: 4, levelMax: 6, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "deheon",
    hook: "A Coroa de Âmbar sumiu da torre real. O rei acusa um embaixador estrangeiro, e a guerra pode estourar.",
    objective: "Provar a inocência do embaixador e achar a coroa.",
    reward: "700 PO, Couraça de Bronze (500 PO; +2 em Diplomacia) e 900 XP." },
  { id: "biblioteca-que-respira", n: 13, title: "A Biblioteca Que Respira", levelMin: 4, levelMax: 6, difficulty: "Média", sessions: "1 sessão", placeId: "valkaria",
    hook: "A grande biblioteca de Lúmen devora livros e leitores. Um aprendiz de bibliotecário pediu ajuda em segredo.",
    objective: "Achar o livro que alimenta a biblioteca e destruí-lo.",
    reward: "450 PO, Cajado de Batalha Magistral (10 + 900 PO; +2 nos ataques) e 700 XP." },
  { id: "peste-dourada", n: 14, title: "A Peste Dourada", levelMin: 5, levelMax: 7, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "fortuna",
    hook: "Uma doença transforma moradores em estátuas de ouro. O governador está encantado com a riqueza.",
    objective: "Curar a peste e deter o governador.",
    reward: "800 PO, Escudo Pesado Banhado a Ouro (15 + 1.000 PO; +2 em Diplomacia) e 1.000 XP." },
  { id: "duelo-das-cinco-familias", n: 15, title: "O Duelo das Cinco Famílias", levelMin: 6, levelMax: 8, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "ahlen",
    hook: "Cinco famílias nobres disputam o título de Duque. O vencedor será decidido por um torneio com mortes.",
    objective: "Vencer o torneio ou sabotá-lo sem ser descoberto.",
    reward: "1.500 PO, Espada Longa +2 (8.000 PO) e 1.400 XP." },
  { id: "mare-dos-naufragos", n: 16, title: "A Maré dos Náufragos", levelMin: 2, levelMax: 4, difficulty: "Média", sessions: "1 sessão", placeId: "collen",
    hook: "Navios naufragam na Baía Esmeralda, e os mortos voltam na maré cantando uma canção estranha.",
    objective: "Descobrir a origem da canção e acalmar os mortos.",
    reward: "250 PO, Tridente Obra-Prima (15 + 300 PO) e 400 XP." },
  { id: "ilha-que-flutua", n: 17, title: "A Ilha que Flutua", levelMin: 4, levelMax: 6, difficulty: "Média", sessions: "2–3 sessões", placeId: "vectora",
    hook: "Uma ilha com árvores e um castelo flutua sobre o mar e se aproxima da costa. Dela caem pedras luminosas.",
    objective: "Pousar na ilha, achar o motivo e impedir a queda.",
    reward: "600 PO, Cota de Malha de Mitral (150 + 2.000 PO; conta como armadura leve) e 800 XP." },
  { id: "tesouro-do-capitao", n: 18, title: "O Tesouro do Capitão Barba-Azul", levelMin: 3, levelMax: 5, difficulty: "Média", sessions: "2–3 sessões", placeId: "khubar",
    hook: "Um mapa rasgado leva ao tesouro do pirata mais temido do Mar Cinzento. Três pedaços, três rivais.",
    objective: "Reunir as três partes do mapa e chegar à ilha.",
    reward: "1.200 PO, Cimitarra Magistral (15 + 900 PO; +2 nos ataques) e 750 XP." },
  { id: "navio-dos-mil-fantasmas", n: 19, title: "O Navio dos Mil Fantasmas", levelMin: 6, levelMax: 8, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "hongari",
    hook: "Um galeão negro emerge da bruma toda noite de lua cheia, tripulado por mortos que não aceitam o descanso.",
    objective: "Subir a bordo e libertar a tripulação amaldiçoada.",
    reward: "1.100 PO, Florete +1 com Toque espectral (equivale a +2, 8.000 PO) e 1.600 XP." },
  { id: "ilha-dos-gigantes", n: 20, title: "A Ilha dos Gigantes Dorminhocos", levelMin: 7, levelMax: 9, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "khubar",
    hook: "Colinas que respiram escondem gigantes adormecidos em uma ilha misteriosa. Um navio pirata pretende acordá-los.",
    objective: "Impedir os piratas de acordar os gigantes.",
    reward: "1.600 PO, Maça-Estrela +1 Misericordiosa (equivale a +2, 8.000 PO; dano não-letal opcional) e 2.000 XP." },
  { id: "farol-da-sereia", n: 21, title: "O Farol da Sereia Perdida", levelMin: 3, levelMax: 5, difficulty: "Média", sessions: "1 sessão", placeId: "portsmouth",
    hook: "O farol de Pontalva acende sozinho e atrai navios aos recifes. O faroleiro jura ouvir uma mulher chorando lá dentro.",
    objective: "Apagar a luz maldita e libertar quem a acendeu.",
    reward: "350 PO, Corselete de Couro Obra-Prima (10 + 300 PO) e 500 XP." },
  { id: "mercado-flutuante", n: 22, title: "O Mercado Flutuante de Coralina", levelMin: 2, levelMax: 4, difficulty: "Fácil", sessions: "1 sessão", placeId: "nova-ghondriann",
    hook: "A cidade-jangada de Coralina vende de tudo. Um colar mágico roubado sumiu em meio a centenas de barcos.",
    objective: "Encontrar o ladrão e recuperar o colar.",
    reward: "200 PO, Florete Obra-Prima (20 + 300 PO) e 300 XP." },
  { id: "cemiterio-dos-que-nao-dormem", n: 23, title: "O Cemitério dos Que Não Dormem", levelMin: 4, levelMax: 6, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "hongari",
    hook: "Os mortos do cemitério de Sombrio levantam toda noite e andam em círculos. Os coveiros fugiram.",
    objective: "Parar a ressurreição e descobrir quem a causa.",
    reward: "550 PO, 5 Água Benta (125 PO) e 800 XP." },
  { id: "espelho-do-ultimo-suspiro", n: 24, title: "O Espelho do Último Suspiro", levelMin: 4, levelMax: 6, difficulty: "Média", sessions: "1 sessão", placeId: "wynlla",
    hook: "Um espelho de moldura negra mostra a morte de quem o encara. Três vizinhos morreram exatamente como viram.",
    objective: "Quebrar o espelho ou aprisionar o espírito dentro dele.",
    reward: "400 PO, Adaga Precisa (2 + 1.500 PO; +1 na margem de ameaça) e 700 XP." },
  { id: "templo-afundado", n: 25, title: "O Templo Afundado de Zaranthul", levelMin: 5, levelMax: 7, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "khubar",
    hook: "Uma maré baixa incomum revela um templo afundado. Ao anoitecer, a água volta e o templo desaparece.",
    objective: "Entrar, pegar o Cálice de Zaranthul e sair antes da maré.",
    reward: "900 PO, Tridente +1 (2.000 PO) e 1.200 XP." },
  { id: "piramide-dos-reis", n: 26, title: "A Pirâmide dos Reis Esquecidos", levelMin: 4, levelMax: 6, difficulty: "Média", sessions: "2–3 sessões", placeId: "lamnor",
    hook: "Uma tempestade de areia desenterrou uma pirâmide sem nome. Cada câmara guarda um rei com seu próprio tesouro.",
    objective: "Atravessar as câmaras e escolher o tesouro certo.",
    reward: "1.000 PO, 4 Pó de Azgher (200 PO) e 900 XP." },
  { id: "jardim-dos-deuses-quebrados", n: 27, title: "O Jardim dos Deuses Quebrados", levelMin: 7, levelMax: 9, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "salistick",
    hook: "Estátuas de divindades derrubadas formam um jardim sagrado. Cada uma concede um dom, mas cobra um preço cruel.",
    objective: "Escolher uma bênção e sair vivo do jardim.",
    reward: "1.800 PO, Escudo Pesado +1 Célebre (equivale a +2, 4.000 PO) e 2.000 XP." },
  { id: "mapa-das-cidades-perdidas", n: 28, title: "O Mapa das Cidades Perdidas", levelMin: 5, levelMax: 7, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "petrynia",
    hook: "Um mapa antigo mostra sete cidades desaparecidas. A cada cidade visitada, uma nova aparece no pergaminho.",
    objective: "Visitar as cidades e descobrir quem desenha o mapa.",
    reward: "1.300 PO, Besta Leve de Repetição Obra-Prima (350 + 300 PO) e 1.100 XP." },
  { id: "colosso-enterrado", n: 29, title: "O Colosso Enterrado de Karnak-Dul", levelMin: 6, levelMax: 8, difficulty: "Difícil", sessions: "2–3 sessões", placeId: "lamnor",
    hook: "Uma mão gigante de bronze emerge do deserto. Dentro do colosso, uma cidade de engrenagens pulsa em silêncio.",
    objective: "Entrar no colosso e desligar seu coração.",
    reward: "1.100 PO, Martelo-pistão (500 PO) e 1.500 XP." },
  { id: "rei-sem-herdeiro", n: 30, title: "O Rei Sem Herdeiro", levelMin: 4, levelMax: 6, difficulty: "Média", sessions: "2–3 sessões", placeId: "bielefeld",
    hook: "O rei Alberic morreu sem filhos e três nobres reivindicam o trono. Uma criança de rua tem o anel real.",
    objective: "Proteger o herdeiro oculto até a coroação.",
    reward: "700 PO, Espada Longa Banhada a Ouro (15 + 1.000 PO; +2 em Diplomacia) e 900 XP." },
  { id: "cacada-ao-tita", n: 31, title: "A Caçada ao Titã Adormecido", levelMin: 11, levelMax: 13, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "tamu-ra",
    hook: "Um titã dorme sob o oceano e seus sonhos causam maremotos. Um culto quer despertá-lo para recomeçar o mundo.",
    objective: "Impedir o culto e acalmar os sonhos do titã.",
    reward: "4.500 PO, Meia-armadura de Mitral +2 (cerca de 8.600 PO) e 4.200 XP." },
  { id: "ultima-noite-dos-deuses", n: 32, title: "A Última Noite dos Deuses", levelMin: 12, levelMax: 14, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "deheon",
    hook: "Os deuses envelhecem e uma noite sem estrelas se aproxima. Cada altar fecha uma porta, e o mundo escurece.",
    objective: "Reacender cinco altares e salvar os deuses.",
    reward: "6.000 PO, Espada Longa +1 com Explosão flamejante (equivale a +3, 18.000 PO) e 5.000 XP." },
  { id: "dragao-rei", n: 33, title: "O Dragão-Rei e o Tesouro Maldito", levelMin: 9, levelMax: 11, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "sckharshantallas",
    hook: "Um dragão ancião acumulou o tesouro de uma civilização, que carrega uma maldição de ganância eterna.",
    objective: "Roubar um item do tesouro e fugir sem ser maldito.",
    reward: "8.000 PO, Armadura Completa Cravejada de Joias (1.500 + 3.000 PO; +2 em Enganação) e 3.600 XP." },
  { id: "cidade-alem-do-veu", n: 34, title: "A Cidade Além do Véu", levelMin: 10, levelMax: 12, difficulty: "Mortal", sessions: "2–3 sessões", placeId: "glorienn",
    hook: "Uma cidade espelhada aparece no horizonte ao anoitecer. Quem entra vê a si mesmo vivendo uma vida diferente.",
    objective: "Atravessar a cidade espelhada e encontrar a saída.",
    reward: "3.500 PO, Escudo Pesado +2 (4.000 PO) e 3.800 XP." },

  // ── Aventuras Breves (Jambô Editora) ───────────────────────────────────
  // Ganchos em palavras próprias, só com o que o contratante anunciaria:
  // antagonista e reviravolta continuam segredo do mestre.
  { id: "breves-ataque-dos-goblins", n: 1, source: "breves", title: "O Ataque dos Goblins", levelMin: 1, levelMax: 1, difficulty: "Fácil", sessions: "aventura breve", placeId: "caverna-dos-goblins",
    hook: "Goblins assaltantes vêm atacando viajantes na mata perto de uma vila do Reinado. A autoridade local procura quem siga o rastro deles.",
    objective: "Rastrear os goblins até o esconderijo na mata e acabar com os assaltos.",
    reward: "A combinar com a autoridade local." },
  { id: "breves-capturados-pelos-puristas", n: 2, source: "breves", title: "Capturados pelos Puristas", levelMin: 1, levelMax: 1, difficulty: "Média", sessions: "aventura breve", placeId: "fazenda-abandonada",
    hook: "Uma célula purista infiltrada anda capturando gente no interior. Quem acorda preso na fazenda abandonada precisa escapar por conta própria.",
    objective: "Escapar do cativeiro purista e sair vivo da fazenda.",
    reward: "Sem pagamento em dinheiro: a liberdade — e pistas de uma conspiração." },
  { id: "breves-cripta-da-cavaleira", n: 3, source: "breves", title: "A Cripta da Cavaleira Esquecida", levelMin: 1, levelMax: 1, difficulty: "Média", sessions: "aventura breve", placeId: "vila-de-oricalco",
    hook: "Na Vila de Oricalco, interior de Aslothia, mineiros mortos se ergueram. A vila precisa de quem desça à mina e descubra o que está acontecendo.",
    objective: "Investigar a Mina de Oricalco e pôr fim aos mortos que se erguem.",
    reward: "T$ 30 e 4 bálsamos restauradores." },
  { id: "breves-templo-do-deus-dragao", n: 4, source: "breves", title: "O Templo do Deus Dragão", levelMin: 1, levelMax: 1, difficulty: "Fácil", sessions: "aventura breve", placeId: "templo-deus-dragao",
    hook: "Kobolds pacíficos vizinhos a uma vila saquearam ferramentas de escavação. Por trás disso, um templo antigo enterrado está sendo desenterrado.",
    objective: "Resolver o saque das ferramentas e explorar o templo em escavação.",
    reward: "O tesouro do templo, para quem o alcançar." },
  { id: "breves-grande-roubo-do-cassino", n: 5, source: "breves", title: "O Grande Roubo do Cassino", levelMin: 4, levelMax: 4, difficulty: "Média", sessions: "aventura breve", placeId: "cassino-jatenour",
    hook: "Em Ahlen, um item mágico guardado na sala segura do Cassino Jatenour vai a leilão. Um contato procura quem o tire de lá antes da venda.",
    objective: "Infiltrar o Cassino Jatenour e tirar o item mágico da sala segura antes do leilão.",
    reward: "Parte do valor do item — comissão do contato, negociável." },
  { id: "breves-sussurros-carmesins", n: 6, source: "breves", title: "Sussurros Carmesins", levelMin: 4, levelMax: 4, difficulty: "Média", sessions: "aventura breve", placeId: "vila-de-loydd",
    hook: "Nos feudos de Trebuck, uma fidalga contrata aventureiros para investigar o desaparecimento do filho, visto por último a caminho da distante Vila de Loydd.",
    objective: "Ir à Vila de Loydd e descobrir o que aconteceu com o filho da fidalga.",
    reward: "100 TO por aventureiro." },

  // ── Kit Introdutório de Tormenta20 (Jambô Editora, gratuito) ───────────
  { id: "kit-voz-das-mares", n: 1, source: "kit", title: "A Voz das Marés", levelMin: 1, levelMax: 1, difficulty: "Fácil", sessions: "aventura introdutória", placeId: "nova-malpetrim",
    hook: "Em Nova Malpetrim, uma briga de taverna chama a atenção de um sujeito misterioso, que procura quem recupere um objeto para ele — a jornada leva até a Velha Malpetrim.",
    objective: "Recuperar o objeto pedido pelo contratante, viajando de Nova Malpetrim até a Velha Malpetrim.",
    reward: "A combinar com o contratante." },

  // ── Homebrew (PDF anexado pelo jogador, na biblioteca da campanha) ─────
  { id: "homebrew-barganhas-profanas", n: 1, source: "homebrew", title: "Barganhas Profanas", levelMin: 5, levelMax: 7, difficulty: "Difícil", sessions: "aventura homebrew", placeId: "vilarejo-percyval",
    hook: "Um nobre de Yuvalin procura escolta para viajar até um vilarejo de Ahlen e fechar um acordo comercial de madeira e minérios. No destino, coisas estranhas vêm acontecendo — e ninguém quer falar sobre isso.",
    objective: "Escoltar o nobre de Yuvalin até o Vilarejo de Lorde Percyval, em Ahlen, e garantir que o acordo comercial seja fechado.",
    reward: "A combinar com o contratante." },

  // ── Revista Tormenta20: campanha seriada "Duelo de Dragões" ───────────
  // Coleção completa anexada pelo jogador (edições 01–20, PDFs na
  // biblioteca da campanha), em sequência: parte = número da edição.
  // Gancho/objetivo só com o que o contratante anunciaria, sem spoiler
  // de antagonista ou reviravolta; recompensa a combinar.
  { id: "revista-01-inverno-inesperado", n: 1, source: "revista", title: "Inverno Inesperado", levelMin: 1, levelMax: 1, difficulty: "Fácil", sessions: "campanha seriada", placeId: "selentine",
    seriesNote: "Duelo de Dragões — parte 1 · Revista Tormenta20, edição 01",
    hook: "Em Selentine, Deheon, um inverno chegou cedo e severo demais. Uma caravana de vidreiros procura escolta para atravessar o frio.",
    objective: "Escoltar a caravana de vidreiros de Selentine em meio ao inverno inesperado.",
    reward: "A combinar com o contratante." },
  { id: "revista-02-chama-na-escarcha", n: 2, source: "revista", title: "Uma Chama na Escarcha", levelMin: 2, levelMax: 2, difficulty: "Média", sessions: "campanha seriada", placeId: "acampamento-pesquisa-uivantes",
    seriesNote: "Duelo de Dragões — parte 2 · Revista Tormenta20, edição 02",
    hook: "Na fronteira das Montanhas Uivantes, um acampamento de pesquisa precisa de ajuda — e de quem recupere registros perdidos no frio.",
    objective: "Ajudar o acampamento de pesquisa e recuperar os registros perdidos na escarcha.",
    reward: "A combinar com o contratante." },
  { id: "revista-03-maldicao-algida", n: 3, source: "revista", title: "Maldição Álgida", levelMin: 3, levelMax: 3, difficulty: "Média", sessions: "campanha seriada", placeId: "acampamento-pesquisa-uivantes",
    seriesNote: "Duelo de Dragões — parte 3 · Revista Tormenta20, edição 03",
    hook: "Do acampamento nas Montanhas Uivantes à Terra dos Pequenos: um aliado sofre uma maldição de frio, e a cura passa por ajudar os hynne contra saqueadores.",
    objective: "Buscar a cura para a maldição de frio do aliado, ajudando os hynne da Terra dos Pequenos contra os saqueadores.",
    reward: "A combinar com o contratante." },
  { id: "revista-04-resposta-fria", n: 4, source: "revista", title: "Resposta Fria", levelMin: 4, levelMax: 4, difficulty: "Média", sessions: "campanha seriada", placeId: "vardugg",
    seriesNote: "Duelo de Dragões — parte 4 · Revista Tormenta20, edição 04",
    hook: "Nas Uivantes, perto da vila de Vardugg, procura-se gelo eterno para um experimento — mas há quem também queira o minério.",
    objective: "Buscar gelo eterno perto de Vardugg para o experimento, lidando com quem também quer o minério.",
    reward: "A combinar com o contratante." },
  { id: "revista-05-vibora-enjaulada", n: 5, source: "revista", title: "Víbora Enjaulada", levelMin: 5, levelMax: 5, difficulty: "Média", sessions: "campanha seriada", placeId: "villent",
    seriesNote: "Duelo de Dragões — parte 5 · Revista Tormenta20, edição 05",
    hook: "Em Villent, na fronteira com a Supremacia Purista, uma cavaleira desapareceu em território purista. Procura-se quem a resgate.",
    objective: "Resgatar a cavaleira desaparecida em território purista, a partir de Villent.",
    reward: "A combinar com o contratante." },
  { id: "revista-06-promessas-na-brisa", n: 6, source: "revista", title: "Promessas Sopradas na Brisa", levelMin: 6, levelMax: 6, difficulty: "Média", sessions: "campanha seriada", placeId: "castelo-monteclaro",
    seriesNote: "Duelo de Dragões — parte 6 · Revista Tormenta20, edição 06",
    hook: "No Castelo Monteclaro, em Svalas, sede de uma ordem de cavaleiros voadores, é preciso consertar um item essencial para a jornada.",
    objective: "Visitar o Castelo Monteclaro e conseguir o conserto do item essencial.",
    reward: "A combinar com o contratante." },
  { id: "revista-07-sombra-do-deus-dragao", n: 7, source: "revista", title: "Sombra do Deus Dragão", levelMin: 7, levelMax: 7, difficulty: "Difícil", sessions: "campanha seriada", placeId: "caverna-de-svalas",
    seriesNote: "Duelo de Dragões — parte 7 · Revista Tormenta20, edição 07",
    hook: "Em Svalas, uma caverna perigosa ligada a um culto espera exploradores. Masmorra clássica: entrar é fácil, sair é outra história.",
    objective: "Explorar a caverna de Svalas ligada ao culto e voltar vivo.",
    reward: "A combinar com o contratante." },
  { id: "revista-08-aguas-turvas", n: 8, source: "revista", title: "Águas Turvas", levelMin: 8, levelMax: 8, difficulty: "Difícil", sessions: "campanha seriada", placeId: "ermos-purpuras",
    seriesNote: "Duelo de Dragões — parte 8 · Revista Tormenta20, edição 08",
    hook: "Pelos Ermos Púrpuras e pelo Rio dos Deuses, um navio fluvial ruma a Sckharshantallas — com piratas e tempestades pelo caminho.",
    objective: "Viajar de navio fluvial rumo a Sckharshantallas, enfrentando piratas e tempestades.",
    reward: "A combinar com o contratante." },
  { id: "revista-09-ultimo-sorriso", n: 9, source: "revista", title: "O Último Sorriso", levelMin: 8, levelMax: 8, difficulty: "Difícil", sessions: "campanha seriada", placeId: "fross",
    seriesNote: "Duelo de Dragões — parte 9 · Revista Tormenta20, edição 09 · nível impresso 8, a sequência sugere 9",
    hook: "Em Fross, a Cidade dos Dois Portos, pertences foram confiscados pelo chefão do crime local. Procura-se quem os recupere.",
    objective: "Recuperar os pertences confiscados pelo chefão do crime de Fross.",
    reward: "A combinar com o contratante." },
  { id: "revista-10-castelo-escarlate", n: 10, source: "revista", title: "Castelo Escarlate", levelMin: 10, levelMax: 10, difficulty: "Difícil", sessions: "campanha seriada", placeId: "castelo-escarlate",
    seriesNote: "Duelo de Dragões — parte 10 · Revista Tormenta20, edição 10",
    hook: "No Feudo de Tyros, em Trebuck, na fronteira com Sckharshantallas, a passagem para o Reino do Dragão depende de investigar cultistas e um suposto dragão fantasma no Castelo Escarlate.",
    objective: "Investigar os cultistas e o suposto dragão fantasma do Castelo Escarlate para garantir passagem para Sckharshantallas.",
    reward: "A combinar com o contratante." },
  { id: "revista-11-bruma-ardente", n: 11, source: "revista", title: "Bruma Ardente", levelMin: 11, levelMax: 11, difficulty: "Difícil", sessions: "campanha seriada", placeId: "thenarallan",
    seriesNote: "Duelo de Dragões — parte 11 · Revista Tormenta20, edição 11",
    hook: "Em Thenarallan, já em Sckharshantallas, a chegada ao Reino do Dragão acontece em meio a um movimento revolucionário e à rivalidade entre duas princesas.",
    objective: "Chegar a Sckharshantallas por Thenarallan, lidando com o movimento revolucionário e a rivalidade das princesas.",
    reward: "A combinar com o contratante." },
  { id: "revista-12-casa-oculta", n: 12, source: "revista", title: "A Casa Oculta", levelMin: 12, levelMax: 12, difficulty: "Difícil", sessions: "campanha seriada", placeId: "lago-allinthonarid",
    seriesNote: "Duelo de Dragões — parte 12 · Revista Tormenta20, edição 12",
    hook: "No Lago Allinthonarid, em Sckharshantallas, druidas de uma casa oculta no lago pedem ajuda — e as plantações do reino precisam de proteção.",
    objective: "Ajudar os druidas da casa oculta do Lago Allinthonarid e proteger as plantações do reino.",
    reward: "A combinar com o contratante." },
  { id: "revista-13-ninho-calido", n: 13, source: "revista", title: "Ninho Cálido", levelMin: 13, levelMax: 13, difficulty: "Mortal", sessions: "campanha seriada", placeId: "khershandallas",
    seriesNote: "Duelo de Dragões — parte 13 · Revista Tormenta20, edição 13",
    hook: "Em Khershandallas, Sckharshantallas, uma dragoa foi avistada no reino. As princesas pedem a caçada — com ordens conflitantes.",
    objective: "Caçar a dragoa avistada em Khershandallas a pedido das princesas, lidando com as ordens conflitantes.",
    reward: "A combinar com o contratante." },
  { id: "revista-14-contos-de-durtras", n: 14, source: "revista", title: "Contos de Durtras", levelMin: 14, levelMax: 14, difficulty: "Mortal", sessions: "campanha seriada", placeId: "durtras",
    seriesNote: "Duelo de Dragões — parte 14 · Revista Tormenta20, edição 14",
    hook: "Em Durtras, coração político de Sckharshantallas, a audiência com o Dragão-Rei demora — e casos na capital esperam resolução enquanto isso.",
    objective: "Aguardar a audiência com o Dragão-Rei resolvendo casos em Durtras.",
    reward: "A combinar com o contratante." },
  { id: "revista-15-fortaleza-sanguinaria", n: 15, source: "revista", title: "Fortaleza Sanguinária", levelMin: 15, levelMax: 15, difficulty: "Mortal", sessions: "campanha seriada", placeId: "forte-curanthor",
    seriesNote: "Duelo de Dragões — parte 15 · Revista Tormenta20, edição 15",
    hook: "No Forte Curanthor, junto às Montanhas Sanguinárias, é hora de treinar com a Lança de Sckharshantallas e invadir a fortaleza-covil do culto.",
    objective: "Treinar com a Lança de Sckharshantallas no Forte Curanthor e invadir a fortaleza-covil do culto nas Montanhas Sanguinárias.",
    reward: "A combinar com o contratante." },
  { id: "revista-16-coroa-de-fogo", n: 16, source: "revista", title: "Coroa de Fogo", levelMin: 16, levelMax: 16, difficulty: "Mortal", sessions: "campanha seriada", placeId: "ghallystrix",
    seriesNote: "Duelo de Dragões — parte 16 · Revista Tormenta20, edição 16",
    hook: "Em Ghallystrix, capital de Sckharshantallas, intriga palaciana cerca o Dia do Tributo, quando a pesquisa do inverno será apresentada ao Dragão-Rei.",
    objective: "Atravessar a intriga palaciana de Ghallystrix e apresentar a pesquisa do inverno ao Dragão-Rei no Dia do Tributo.",
    reward: "A combinar com o contratante." },
  { id: "revista-17-rei-rainha-intruso", n: 17, source: "revista", title: "O Rei, A Rainha e O Intruso", levelMin: 17, levelMax: 17, difficulty: "Mortal", sessions: "campanha seriada", placeId: "montanhas-uivantes",
    seriesNote: "Duelo de Dragões — parte 17 · Revista Tormenta20, edição 17",
    hook: "Nas Montanhas Uivantes, refugiados e velhos aliados se reúnem — e o acampamento precisa de defesa enquanto dragões-reais se enfrentam nos céus.",
    objective: "Reunir refugiados e velhos aliados e defender o acampamento nas Montanhas Uivantes.",
    reward: "A combinar com o contratante." },
  { id: "revista-18-das-nuvens-para-o-mar", n: 18, source: "revista", title: "Das Nuvens Para o Mar", levelMin: 18, levelMax: 18, difficulty: "Mortal", sessions: "campanha seriada", placeId: "castelo-monteclaro",
    seriesNote: "Duelo de Dragões — parte 18 · Revista Tormenta20, edição 18",
    hook: "Do Castelo Monteclaro, em Svalas, a Khubar, o Reino Arquipélago: é preciso buscar o sopro de dois Dragões-Reais para carregar um artefato essencial.",
    objective: "Buscar o sopro de dois Dragões-Reais, de Svalas a Khubar, para carregar o artefato essencial.",
    reward: "A combinar com o contratante." },
  { id: "revista-19-trevas-alem-da-floresta", n: 19, source: "revista", title: "As Trevas Jazem Além da Floresta", levelMin: 19, levelMax: 19, difficulty: "Mortal", sessions: "campanha seriada", placeId: "floresta-escamas-verdes",
    seriesNote: "Duelo de Dragões — parte 19 · Revista Tormenta20, edição 19",
    hook: "Na Floresta das Escamas Verdes, em Sambúrdia, e no Pântano dos Vermes, a busca por mais dois sopros atravessa os domínios da Dragoa-Rainha e do Dragão-Rei das Trevas.",
    objective: "Desbravar a Floresta das Escamas Verdes e o Pântano dos Vermes em busca de mais dois sopros.",
    reward: "A combinar com o contratante." },
  { id: "revista-20-duelo-de-dragoes", n: 20, source: "revista", title: "Duelo de Dragões", levelMin: 20, levelMax: 20, difficulty: "Mortal", sessions: "campanha seriada · final", placeId: "montanhas-uivantes",
    seriesNote: "Duelo de Dragões — parte 20, final da campanha · Revista Tormenta20, edição 20",
    hook: "Nas Montanhas Uivantes, chegou a hora de reunir aliados para o ataque derradeiro contra a era glacial que ameaça Arton.",
    objective: "Reunir aliados e partir para o ataque derradeiro nas Montanhas Uivantes.",
    reward: "A combinar com o contratante." },
];
