// Catálogo de efeitos, condições e buffs de Tormenta 20, montado a partir
// dos PDFs enviados pelo jogador (Livro Básico — Edição Jogo do Ano:
// Lista de Condições p.394-395, magias cap.4, equipamento/venenos p.161,
// clima e terrenos p.267-269, perigos/doenças p.317-319, situações
// especiais de combate p.238-239). Descrições são resumos mecânicos
// próprios, com os números do livro; o texto integral fica nos PDFs.
//
// Compartilhado entre servidor (validação, escalonamento e sincronização
// do campo `condicoes`) e cliente (Wiki de Efeitos somente leitura/consulta
// e cálculo dos modificadores efetivos exibidos no Status). O jogador não
// ativa efeito pela tela: efeitos acontecem espontaneamente no jogo e só o
// mestre registra, pelas ações dele.

export type CategoriaEfeito =
  | "condicao" | "buff" | "debuff" | "doenca" | "veneno" | "ambiente";

export type DuracaoTipo =
  | "rodadas" | "cena" | "sustentada" | "minutos" | "horas" | "dias"
  | "permanente" | "descanso";

export const ROTULO_CATEGORIA_EFEITO: Record<CategoriaEfeito, string> = {
  condicao: "Condição",
  buff: "Buff",
  debuff: "Debuff",
  doenca: "Doença",
  veneno: "Veneno",
  ambiente: "Ambiente / exploração",
};

export const ROTULO_DURACAO: Record<DuracaoTipo, string> = {
  rodadas: "rodadas",
  cena: "até o fim da cena",
  sustentada: "sustentada",
  minutos: "minutos",
  horas: "horas",
  dias: "dias",
  permanente: "permanente",
  descanso: "até descansar",
};

// Chaves de modificador somáveis na ficha. `deslocamento` é em metros;
// `deslocamentoMetade`/`deslocamentoZero` são marcadores (1 = sim) para
// lento/imóvel; `defesaCorpoACorpo`/`defesaDistancia` valem só contra
// aquele tipo de ataque (ex.: caído).
export const ROTULO_MODIFICADOR: Record<string, string> = {
  defesa: "Defesa",
  defesaCorpoACorpo: "Defesa (corpo a corpo)",
  defesaDistancia: "Defesa (à distância)",
  ataque: "Ataque",
  ataqueDistancia: "Ataque à distância",
  dano: "Dano",
  testes: "Testes",
  pericias: "Perícias",
  fortitude: "Fortitude",
  reflexos: "Reflexos",
  vontade: "Vontade",
  resistencia: "Resistências",
  iniciativa: "Iniciativa",
  percepcao: "Percepção",
  deslocamento: "Deslocamento (m)",
  forca: "Força",
  destreza: "Destreza",
  constituicao: "Constituição",
  inteligencia: "Inteligência",
  sabedoria: "Sabedoria",
  carisma: "Carisma",
  custoPM: "Custo em PM",
  rd: "Redução de dano",
  penalidadeArmadura: "Penalidade de armadura",
};

export interface EfeitoCatalogo {
  id: string;
  nome: string;
  categoria: CategoriaEfeito;
  /** Origem típica: "Magia divina 1º círculo", "Condição — Medo", "Classe"… */
  fonte: string;
  descricao: string;
  modificadores?: Record<string, number>;
  duracaoPadrao: DuracaoTipo;
  /** Quantidade padrão quando a duração é contável (rodadas/dias…). */
  duracaoQuantidade?: number;
  pvTemporarios?: number;
  danoRecorrente?: string;
  /** Como o efeito termina antes da hora. */
  encerramento?: string;
  /** Condições que este efeito também impõe (ex.: exausto → debilitado). */
  implica?: string[];
  /** Reaplicar a mesma condição piora para esta (ex.: abalado → apavorado). */
  escalaPara?: string;
  /** Aplicar este efeito remove o outro (Bênção × Perdição). */
  anula?: string;
  icone: string;
  /** Intensidade ajustável na aplicação (aprimoramentos +1 PM etc.). */
  escalavel?: boolean;
}

const cond = (
  id: string, nome: string, tipo: string, descricao: string,
  extra: Partial<EfeitoCatalogo> = {},
): EfeitoCatalogo => ({
  id, nome, categoria: "condicao",
  fonte: tipo ? `Condição — ${tipo}` : "Condição",
  descricao, duracaoPadrao: "cena", icone: "cond-estrela", ...extra,
});

const buff = (
  id: string, nome: string, fonte: string, descricao: string,
  extra: Partial<EfeitoCatalogo> = {},
): EfeitoCatalogo => ({
  id, nome, categoria: "buff", fonte, descricao,
  duracaoPadrao: "cena", icone: "hab-magia", ...extra,
});

const debuff = (
  id: string, nome: string, fonte: string, descricao: string,
  extra: Partial<EfeitoCatalogo> = {},
): EfeitoCatalogo => ({
  id, nome, categoria: "debuff", fonte, descricao,
  duracaoPadrao: "cena", icone: "hab-trevas", ...extra,
});

// ---------------------------------------------------------------------------
// As 35 condições oficiais (Livro Básico, Lista de Condições). Regra geral:
// condições com os mesmos efeitos não acumulam — vale a mais severa (ex.:
// desprevenido + vulnerável = –5 na Defesa, não –7). Sem duração própria,
// condição termina no fim da cena.
// ---------------------------------------------------------------------------
const CONDICOES: EfeitoCatalogo[] = [
  cond("abalado", "Abalado", "Medo", "–2 em testes de perícia. Se ficar abalado de novo, fica apavorado em vez disso.",
    { modificadores: { pericias: -2 }, escalaPara: "apavorado", icone: "cond-medo" }),
  cond("agarrado", "Agarrado", "Movimento", "Desprevenido e imóvel, –2 em testes de ataque e só ataca com armas leves. Ataques à distância contra quem está no agarrar têm 50% de chance de acertar o alvo errado.",
    { modificadores: { ataque: -2 }, implica: ["desprevenido", "imovel"], encerramento: "Escapar da manobra agarrar." }),
  cond("alquebrado", "Alquebrado", "Mental", "O custo em PM das habilidades aumenta em +1.",
    { modificadores: { custoPM: 1 }, icone: "hab-magia" }),
  cond("apavorado", "Apavorado", "Medo", "–5 em testes de perícia e não pode se aproximar voluntariamente da fonte do medo.",
    { modificadores: { pericias: -5 }, icone: "cond-medo" }),
  cond("atordoado", "Atordoado", "Mental", "Desprevenido e não pode fazer ações.",
    { implica: ["desprevenido"] }),
  cond("caido", "Caído", "", "–5 na Defesa contra corpo a corpo, +5 contra ataques à distância (acumula com outras condições), –5 em ataques corpo a corpo e deslocamento reduzido a 1,5m.",
    { modificadores: { defesaCorpoACorpo: -5, defesaDistancia: 5, ataque: -5 }, encerramento: "Levantar-se (ação de movimento).", icone: "cond-caido" }),
  cond("cego", "Cego", "Sentidos", "Desprevenido e lento, não faz testes de Percepção para observar, –5 em perícias de Força/Destreza e todos os alvos têm camuflagem total contra seus ataques. Escuridão total também cega quem não percebe no escuro.",
    { modificadores: { pericias: -5 }, implica: ["desprevenido", "lento"], icone: "cond-cego" }),
  cond("confuso", "Confuso", "Mental", "Comportamento aleatório: role 1d6 no início do turno — 1) anda em direção aleatória (1d8); 2–3) sem ações, balbuciando; 4–5) ataca a criatura mais próxima (ou a si mesmo, só o dano); 6) a condição termina e age normal."),
  cond("debilitado", "Debilitado", "", "–5 em testes de Força, Destreza e Constituição e perícias desses atributos. Se ficar debilitado de novo, fica inconsciente.",
    { modificadores: { forca: -5, destreza: -5, constituicao: -5 }, escalaPara: "inconsciente" }),
  cond("desprevenido", "Desprevenido", "", "–5 na Defesa e em Reflexos. Você fica desprevenido contra inimigos que não pode perceber.",
    { modificadores: { defesa: -5, reflexos: -5 } }),
  cond("doente", "Doente", "Metabolismo", "Sob efeito de uma doença (veja as doenças no catálogo).",
    { icone: "cond-veneno" }),
  cond("em-chamas", "Em Chamas", "", "Pegando fogo: 1d6 de dano de fogo no início de cada turno. Apaga com uma ação padrão (com as mãos) ou imersão em água.",
    { danoRecorrente: "1d6 fogo no início do turno", encerramento: "Ação padrão para apagar, ou imersão em água.", icone: "cond-fogo" }),
  cond("enfeiticado", "Enfeitiçado", "Mental", "Prestativo com a fonte: interpreta palavras e ações dela da forma mais favorável (sem estar sob controle). A fonte recebe +10 em Diplomacia contra você.",
    { icone: "cond-coracao" }),
  cond("enjoado", "Enjoado", "Metabolismo", "Só uma ação padrão OU de movimento por rodada (não as duas). Investida com ação padrão avança no máximo o deslocamento normal.",
    { icone: "cond-veneno" }),
  cond("enredado", "Enredado", "Movimento", "Lento e vulnerável, –2 em testes de ataque.",
    { modificadores: { ataque: -2 }, implica: ["lento", "vulneravel"] }),
  cond("envenenado", "Envenenado", "Veneno", "Efeito conforme o veneno (perda de PV recorrente ou outra condição). Perda de PV recorrente por venenos é cumulativa; curar esta condição encerra os efeitos do veneno.",
    { icone: "cond-veneno", encerramento: "Curar a condição envenenado encerra o veneno (não recupera PV perdidos)." }),
  cond("esmorecido", "Esmorecido", "Mental", "–5 em testes de Inteligência, Sabedoria e Carisma e perícias desses atributos.",
    { modificadores: { inteligencia: -5, sabedoria: -5, carisma: -5 } }),
  cond("exausto", "Exausto", "Cansaço", "Debilitado, lento e vulnerável. Se ficar exausto de novo, fica inconsciente.",
    { implica: ["debilitado", "lento", "vulneravel"], escalaPara: "inconsciente", icone: "cond-sono" }),
  cond("fascinado", "Fascinado", "Mental", "Atenção presa: –5 em Percepção e nenhuma ação exceto observar o que fascinou. Ações hostis contra você ou perder o foco de vista anulam; balançar a criatura gasta ação padrão.",
    { modificadores: { percepcao: -5 }, encerramento: "Ação hostil contra você, perder o foco de vista ou ser balançado (ação padrão)." }),
  cond("fatigado", "Fatigado", "Cansaço", "Fraco e vulnerável. Se ficar fatigado de novo, fica exausto.",
    { implica: ["fraco", "vulneravel"], escalaPara: "exausto", icone: "cond-sono" }),
  cond("fraco", "Fraco", "", "–2 em testes de Força, Destreza e Constituição e perícias desses atributos. Se ficar fraco de novo, fica debilitado.",
    { modificadores: { forca: -2, destreza: -2, constituicao: -2 }, escalaPara: "debilitado" }),
  cond("frustrado", "Frustrado", "Mental", "–2 em testes de Inteligência, Sabedoria e Carisma e perícias desses atributos. Se ficar frustrado de novo, fica esmorecido.",
    { modificadores: { inteligencia: -2, sabedoria: -2, carisma: -2 }, escalaPara: "esmorecido" }),
  cond("imovel", "Imóvel", "Movimento", "Todos os deslocamentos reduzidos a 0m."),
  cond("inconsciente", "Inconsciente", "", "Indefeso, sem ações nem reações (testes naturais de inconsciente ainda valem, ex.: Constituição para estabilizar sangramento). Balançar para acordar gasta ação padrão.",
    { implica: ["indefeso"], icone: "cond-sono", encerramento: "Acordar (balançar gasta ação padrão) ou curar a causa." }),
  cond("indefeso", "Indefeso", "", "Desprevenido com –10 na Defesa, falha automática em Reflexos e pode sofrer golpe de misericórdia.",
    { modificadores: { defesa: -10 } }),
  cond("lento", "Lento", "Movimento", "Deslocamentos reduzidos à metade (arredonde para baixo ao 1,5m); não pode correr nem fazer investidas."),
  cond("ofuscado", "Ofuscado", "Sentidos", "–2 em testes de ataque e de Percepção.",
    { modificadores: { ataque: -2, percepcao: -2 }, icone: "cond-cego" }),
  cond("paralisado", "Paralisado", "Movimento", "Imóvel e indefeso; só ações puramente mentais.",
    { implica: ["imovel", "indefeso"] }),
  cond("pasmo", "Pasmo", "Mental", "Não pode fazer ações."),
  cond("petrificado", "Petrificado", "Metamorfose", "Inconsciente e com redução de dano 8.",
    { modificadores: { rd: 8 }, implica: ["inconsciente"], icone: "hab-terra" }),
  cond("sangrando", "Sangrando", "Metabolismo", "No início do turno, teste de Constituição CD 15: se falhar, perde 1d6 PV e continua sangrando; se passar, a condição termina.",
    { danoRecorrente: "1d6 PV se falhar em Constituição CD 15 no início do turno", encerramento: "Passar no teste de Constituição CD 15 ou receber cura/estabilização.", icone: "cond-sangue" }),
  cond("sobrecarregado", "Sobrecarregado", "Movimento", "Penalidade de armadura –5 e deslocamento –3m.",
    { modificadores: { penalidadeArmadura: -5, deslocamento: -3 } }),
  cond("surdo", "Surdo", "Sentidos", "Não faz testes de Percepção para ouvir, –5 em Iniciativa e conta como condição ruim para lançar magias.",
    { modificadores: { iniciativa: -5 } }),
  cond("surpreendido", "Surpreendido", "", "Desprevenido e não pode fazer ações (na rodada surpresa).",
    { implica: ["desprevenido"], duracaoPadrao: "rodadas", duracaoQuantidade: 1 }),
  cond("vulneravel", "Vulnerável", "", "–2 na Defesa.",
    { modificadores: { defesa: -2 } }),
];

// ---------------------------------------------------------------------------
// Buffs: magias de suporte do Livro Básico, habilidades de classe que
// concedem bônus temporário, itens/alimentação e situações favoráveis.
// Intensidade ajustável cobre os aprimoramentos (+2 PM aumenta o bônus…).
// ---------------------------------------------------------------------------
const BUFFS: EfeitoCatalogo[] = [
  buff("bencao", "Bênção", "Magia divina 1º círculo", "+1 em testes de ataque e rolagens de dano dos aliados. Anula Perdição. Aprimoramento: +2 PM aumenta os bônus em +1.",
    { modificadores: { ataque: 1, dano: 1 }, anula: "perdicao", icone: "hab-fe", escalavel: true }),
  buff("arma-magica", "Arma Mágica", "Magia universal 1º círculo", "Arma considerada mágica, +1 em ataque e dano (bônus de encanto); quem empunha pode usar o atributo-chave de magias no ataque. +2 PM aumenta o bônus em +1 ou adiciona +1d6 de dano elemental.",
    { modificadores: { ataque: 1, dano: 1 }, icone: "hab-espada", escalavel: true }),
  buff("armadura-arcana", "Armadura Arcana", "Magia arcana 1º círculo", "+5 na Defesa (acumula com outras magias, não com bônus de armadura). +2 PM aumenta em +1 ou dura 1 dia.",
    { modificadores: { defesa: 5 }, icone: "hab-escudo-magico", escalavel: true }),
  buff("escudo-da-fe", "Escudo da Fé", "Magia divina 1º círculo", "+2 na Defesa por 1 turno (reação). Aprimoramentos: duração cena, camuflagem leve contra ataques à distância, +1 na Defesa por +2 PM, ou dividir o dano com o conjurador.",
    { modificadores: { defesa: 2 }, duracaoPadrao: "rodadas", duracaoQuantidade: 1, icone: "hab-fe", escalavel: true }),
  buff("fisico-divino-for", "Físico Divino (Força)", "Magia divina 2º círculo", "+2 em Força (sem PV/PM adicionais). Aprimoramentos: +2 nos três físicos, ou +4 num atributo.",
    { modificadores: { forca: 2 }, icone: "hab-forca", escalavel: true }),
  buff("fisico-divino-des", "Físico Divino (Destreza)", "Magia divina 2º círculo", "+2 em Destreza (sem PV/PM adicionais). Aprimoramentos: +2 nos três físicos, ou +4 num atributo.",
    { modificadores: { destreza: 2 }, icone: "hab-velocidade", escalavel: true }),
  buff("fisico-divino-con", "Físico Divino (Constituição)", "Magia divina 2º círculo", "+2 em Constituição (sem PV/PM adicionais). Aprimoramentos: +2 nos três físicos, ou +4 num atributo.",
    { modificadores: { constituicao: 2 }, icone: "hab-vida", escalavel: true }),
  buff("mente-divina-int", "Mente Divina (Inteligência)", "Magia divina 2º círculo", "+2 em Inteligência (sem PV/PM/perícias adicionais). Aprimoramentos: +2 nos três mentais, ou +4 num atributo.",
    { modificadores: { inteligencia: 2 }, icone: "hab-mente", escalavel: true }),
  buff("mente-divina-sab", "Mente Divina (Sabedoria)", "Magia divina 2º círculo", "+2 em Sabedoria (sem PV/PM/perícias adicionais). Aprimoramentos: +2 nos três mentais, ou +4 num atributo.",
    { modificadores: { sabedoria: 2 }, icone: "hab-sabedoria", escalavel: true }),
  buff("mente-divina-car", "Mente Divina (Carisma)", "Magia divina 2º círculo", "+2 em Carisma (sem PV/PM/perícias adicionais). Aprimoramentos: +2 nos três mentais, ou +4 num atributo.",
    { modificadores: { carisma: 2 }, icone: "hab-carisma", escalavel: true }),
  buff("heroismo", "Heroísmo", "Magia divina 3º círculo", "Imune a medo, 40 PV temporários e +4 em ataque e dano contra o inimigo de maior ND da cena (+2 PM: bônus +6).",
    { modificadores: { ataque: 4, dano: 4 }, pvTemporarios: 40, icone: "hab-combate" }),
  buff("imagem-espelhada", "Imagem Espelhada", "Magia arcana 1º círculo", "Três cópias ilusórias: +6 na Defesa; cada ataque que erra destrói uma imagem e reduz o bônus em 2. Quem não vê as cópias não é confundido.",
    { modificadores: { defesa: 6 }, icone: "hab-ilusao", encerramento: "Quando todas as imagens forem destruídas." }),
  buff("invisibilidade", "Invisibilidade", "Magia arcana 2º círculo", "Invisível (com equipamento): camuflagem total, +10 em Furtividade contra ouvir e quem não pode vê-lo fica desprevenido contra seus ataques. Termina ao fazer ação hostil contra criatura.",
    { duracaoPadrao: "rodadas", duracaoQuantidade: 1, icone: "cond-fantasma", encerramento: "Ação hostil contra uma criatura dissipa." }),
  buff("orientacao", "Orientação", "Magia divina 1º círculo", "No próximo teste de perícia, rola dois dados e fica com o melhor. Aprimoramentos estendem para a cena num atributo (ou físicos/mentais).",
    { duracaoPadrao: "rodadas", duracaoQuantidade: 1, icone: "hab-adivinhacao" }),
  buff("pele-de-pedra", "Pele de Pedra", "Magia universal 3º círculo", "Redução de dano 5. Aprimoramentos: tocar aliado, durar 1 dia ou RD 10 (pele de aço).",
    { modificadores: { rd: 5 }, icone: "hab-terra", escalavel: true }),
  buff("primor-atletico", "Primor Atlético", "Magia arcana 1º círculo", "Deslocamento +9m e +10 em Atletismo. Aprimoramentos: +20 extra para saltar ou escalar paredes/tetos sem teste.",
    { modificadores: { deslocamento: 9 }, icone: "hab-velocidade" }),
  buff("protecao-divina", "Proteção Divina", "Magia divina 1º círculo", "+2 em testes de resistência. Aprimoramentos: +1 por +2 PM, +5 no próximo teste (reação) ou imunidade a efeitos mentais e de medo.",
    { modificadores: { resistencia: 2 }, icone: "hab-fe", escalavel: true }),
  buff("velocidade", "Velocidade", "Magia arcana 2º círculo", "Uma ação padrão ou de movimento adicional por turno (não serve para lançar magias nem ativar engenhocas). Versão cena: só ação de movimento adicional.",
    { duracaoPadrao: "sustentada", icone: "hab-velocidade" }),
  buff("vestimenta-da-fe", "Vestimenta da Fé", "Magia divina 2º círculo", "Armadura/escudo/vestuário com +2 na Defesa por 1 dia (encanto; vestuário não acumula com armadura). Aprimoramentos: mesmo bônus em resistências, +1 ou RD 5.",
    { modificadores: { defesa: 2 }, duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-fe", escalavel: true }),
  buff("vitalidade-fantasma", "Vitalidade Fantasma", "Magia arcana 1º círculo", "2d10 PV temporários até o fim da cena (+1d10 por +2 PM). Ajuste os PV temporários ao aplicar, conforme a rolagem.",
    { pvTemporarios: 11, icone: "hab-necromancia" }),
  buff("voo", "Voo", "Magia arcana 3º círculo", "Deslocamento de voo 12m; ataca e lança magias normalmente voando. Ao terminar, desce como Queda Suave. Aprimoramentos: tocar aliado, 1 dia ou até 10 criaturas.",
    { icone: "hab-ar" }),
  buff("alterar-tamanho", "Alterar Tamanho (crescer)", "Magia arcana 2º círculo", "Aumenta uma categoria de tamanho (equipamento se ajusta) e Força +2, por 1 dia.",
    { modificadores: { forca: 2 }, duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-transmutacao" }),
  buff("aparencia-perfeita", "Aparência Perfeita", "Magia arcana 2º círculo", "Carisma +2 (ou vira 5, se menor) e +5 em Diplomacia e Enganação. Ao acabar, observadores percebem a mudança e desconfiam.",
    { modificadores: { carisma: 2 }, icone: "hab-encantamento" }),
  buff("compreensao", "Compreensão", "Magia universal 1º círculo", "Entende qualquer idioma falado/escrito, comunica-se com criaturas inteligentes e pode ouvir pensamentos de quem tocar (Vontade protege).",
    { icone: "hab-mente" }),
  buff("detectar-ameacas", "Detectar Ameaças", "Magia divina 1º círculo", "Intuição de perigo em esfera de 18m: Percepção para saber origem, direção e distância de criatura hostil ou armadilha que entrar na área.",
    { icone: "hab-adivinhacao" }),
  buff("dificultar-deteccao", "Dificultar Detecção", "Magia arcana 3º círculo", "Oculta contra detecção mágica por 1 dia: quem tentar localizar por adivinhação faz teste de Vontade ou a magia falha.",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-abjuracao" }),
  buff("libertacao", "Libertação", "Magia universal 4º círculo", "Imune a efeitos de movimento; ignora o que impeça/restrinja o deslocamento e usa habilidades que exigem liberdade mesmo de armadura/escudo.",
    { icone: "hab-ar" }),
  buff("premonicao", "Premonição", "Magia divina 4º círculo", "Uma vez por rodada, rola de novo um teste recém-feito (aceita o novo resultado).",
    { icone: "hab-destino" }),
  buff("queda-suave", "Queda Suave", "Magia arcana 1º círculo", "Cai lentamente (18m/rodada, sem dano de queda) até chegar ao solo ou o fim da cena.",
    { icone: "hab-ar", encerramento: "Ao chegar ao solo." }),
  buff("santuario", "Santuário", "Magia divina 1º círculo", "Quem tentar ação hostil contra o alvo faz Vontade: se falhar, perde a ação e não tenta de novo na cena. O alvo também não pode agir hostilmente, ou a magia dissipa (cura/suporte pode).",
    { icone: "hab-fe", encerramento: "Ação hostil do próprio alvo dissipa." }),
  buff("suporte-ambiental", "Suporte Ambiental", "Magia divina 1º círculo", "Por 1 dia: imune a calor/frio extremos, respira na água (ou no ar, se aquático) e não sufoca em fumaça densa.",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-natureza" }),
  buff("manto-de-sombras", "Manto de Sombras", "Magia universal 3º círculo", "Incorpóreo (com equipamento): só armas/habilidades mágicas ou incorpóreos afetam; atravessa sólidos sem manipulá-los; luz direta causa 1 de dano/rodada; teleporta entre sombras em alcance médio (movimento + 1 PM).",
    { duracaoPadrao: "sustentada", icone: "hab-trevas", danoRecorrente: "1 de dano/rodada sob luz direta" }),
  buff("manto-do-cruzado-luz", "Manto do Cruzado (Luz)", "Magia divina 4º círculo", "No início dos seus turnos, você e aliados em alcance curto recuperam 2d8 PV; imune a dano de trevas; ataques corpo a corpo causam +2d8 de luz.",
    { duracaoPadrao: "sustentada", icone: "hab-luz" }),
  buff("manto-do-cruzado-trevas", "Manto do Cruzado (Trevas)", "Magia divina 4º círculo", "No início dos seus turnos, inimigos em alcance curto sofrem 4d8 de trevas; você cura metade do dano causado pela magia.",
    { duracaoPadrao: "sustentada", icone: "hab-trevas" }),
  buff("potencia-divina", "Potência Divina", "Magia divina 3º círculo", "Aumenta uma categoria de tamanho, Força +4 e RD 10; não pode lançar magias sob o efeito.",
    { modificadores: { forca: 4, rd: 10 }, duracaoPadrao: "sustentada", icone: "hab-fe", escalavel: true }),
  buff("invulnerabilidade", "Invulnerabilidade (globo)", "Magia arcana 3º círculo", "Esfera de 3m detém magias de 2º círculo ou menor (nada entra; de dentro para fora pode lançar). Efeitos mágicos dentro são suprimidos, não dissipados.",
    { duracaoPadrao: "sustentada", icone: "hab-abjuracao" }),
  buff("furia", "Fúria", "Classe — Bárbaro (2 PM)", "+2 em ataque e dano corpo a corpo; sem ações de calma/concentração (Furtividade, magias). Termina se, ao fim da rodada, não atacou nem foi alvo de efeito hostil. A cada cinco níveis, +1 PM aumenta os bônus em +1.",
    { modificadores: { ataque: 2, dano: 2 }, icone: "hab-forca", escalavel: true, encerramento: "Rodada sem atacar nem ser alvo de efeito hostil." }),
  buff("inspiracao", "Inspiração", "Classe — Bardo (2 PM)", "Você e aliados em alcance curto ganham +1 em testes de perícia até o fim da cena. A cada quatro níveis, +2 PM aumenta o bônus em +1.",
    { modificadores: { pericias: 1 }, icone: "hab-musica", escalavel: true }),
  buff("marca-da-presa", "Marca da Presa", "Classe — Caçador (1 PM)", "+1d4 nas rolagens de dano contra a criatura analisada, até o fim da cena (aumenta com o nível e PM extra).",
    { icone: "hab-arco" }),
  buff("cobertura-leve", "Cobertura leve", "Situação de combate", "+5 na Defesa contra quem a cobertura bloqueia (árvore, trincheira, esquina…). Cobertura total impede ser alvo direto.",
    { modificadores: { defesa: 5 }, icone: "hab-defesa", encerramento: "Sair da cobertura." }),
  buff("camuflagem-leve", "Camuflagem leve", "Situação de combate", "Ataques contra você têm 20% de chance de falha (escuridão leve, neblina, folhagens…).",
    { icone: "cond-fantasma", encerramento: "Sair da área/efeito." }),
  buff("camuflagem-total", "Camuflagem total", "Situação de combate", "Ataques contra você têm 50% de chance de falha (invisibilidade, escuridão total…).",
    { icone: "cond-fantasma", encerramento: "Sair da área/efeito." }),
  buff("posicao-elevada", "Posição elevada", "Situação de combate", "+2 em testes de ataque contra quem está abaixo.",
    { modificadores: { ataque: 2 }, icone: "hab-arco", encerramento: "Perder a vantagem de altura." }),
  buff("flanqueando", "Flanqueando o alvo", "Situação de combate", "+2 em testes de ataque corpo a corpo contra o alvo flanqueado.",
    { modificadores: { ataque: 2 }, icone: "hab-combate", encerramento: "Sair da posição de flanco." }),
  buff("cosmetico", "Cosmético", "Item alquímico", "+2 em testes de perícias de Carisma até o fim da cena (perfume/maquiagem, ação completa).",
    { modificadores: { carisma: 2 }, icone: "hab-carisma" }),
  buff("macarrao-yuvalin", "Macarrão de Yuvalin", "Alimentação — prato especial", "+5 PV temporários por um dia (só um bônus de alimentação por dia).",
    { pvTemporarios: 5, duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-vida" }),
  buff("prato-aventureiro", "Prato do Aventureiro", "Alimentação — prato especial", "Na próxima noite de sono, recuperação de PV +1 por nível.",
    { duracaoPadrao: "descanso", icone: "hab-cura" }),
  buff("sopa-de-peixe", "Sopa de Peixe", "Alimentação — prato especial", "Na próxima noite de sono, recuperação de PM +1 por nível.",
    { duracaoPadrao: "descanso", icone: "hab-cura" }),
  buff("gorad-quente", "Gorad Quente", "Alimentação — prato especial", "+2 PM temporários por um dia (só um bônus de alimentação por dia).",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-fogo" }),
  buff("batata-valkariana", "Batata Valkariana", "Alimentação — prato especial", "+1d6 em um teste à sua escolha realizado até o fim do dia (só um bônus de alimentação por dia).",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-destino" }),
];

// ---------------------------------------------------------------------------
// Debuffs de magia/armadilha (além das condições que eles impõem).
// ---------------------------------------------------------------------------
const DEBUFFS: EfeitoCatalogo[] = [
  debuff("perdicao", "Perdição", "Magia divina 1º círculo", "–1 em testes de ataque e rolagens de dano. Anula Bênção. +2 PM aumenta a penalidade em –1.",
    { modificadores: { ataque: -1, dano: -1 }, anula: "bencao", escalavel: true }),
  debuff("rogar-maldicao-fraqueza", "Rogar Maldição (Fraqueza)", "Magia divina 2º círculo", "Debilitado e lento enquanto a magia for sustentada (Fortitude anula). Outras opções da magia: doença imediata ou perda de um sentido (cego/surdo…).",
    { implica: ["debilitado", "lento"], duracaoPadrao: "sustentada" }),
  debuff("ferver-sangue", "Ferver Sangue", "Magia arcana 3º círculo", "4d8 de fogo ao lançar e no início de cada turno do alvo, que fica enjoado por 1 rodada (Fortitude reduz à metade e evita a condição). Dois sucessos seguidos dissipam. Não afeta quem não tem sangue.",
    { duracaoPadrao: "sustentada", danoRecorrente: "4d8 fogo no início do turno", icone: "cond-fogo", encerramento: "Dois testes de Fortitude seguidos com sucesso." }),
  debuff("circulo-da-justica", "Círculo da Justiça", "Magia divina 2º círculo", "Na área (1 dia): –10 em Acrobacia, Enganação, Furtividade e Ladinagem e não pode mentir deliberadamente. Passar na Vontade reduz para –5 e permite mentir.",
    { modificadores: { pericias: -10 }, duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-fe" }),
  debuff("escuridao-leve-magia", "Escuridão (leve)", "Magia universal 1º círculo", "Sombras em 6m de raio: camuflagem leve por escuridão leve; luz natural não ilumina. Anula Luz.",
    { icone: "hab-trevas" }),
  debuff("escuridao-total-magia", "Escuridão (total)", "Magia universal 1º círculo", "Camuflagem total por escuridão total: as sombras bloqueiam a visão na área e através dela (aprimoramento da magia).",
    { icone: "hab-trevas" }),
  debuff("simbolo-da-dor", "Símbolo da Dor", "Armadilha mágica", "–5 em todos os testes até o fim da cena (Fortitude CD 25 evita).",
    { modificadores: { testes: -5 } }),
  debuff("consagrar-mortos-vivos", "Consagrar (contra mortos-vivos)", "Magia divina 1º círculo", "Mortos-vivos na área consagrada sofrem –2 em testes e Defesa por 1 dia (aprimoramento da magia). Cura de luz na área é maximizada.",
    { modificadores: { testes: -2, defesa: -2 }, duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-luz", escalavel: true }),
  debuff("teia", "Teia", "Magia arcana 2º círculo", "Criaturas na área ficam enredadas (lentas, vulneráveis, –2 em ataque) enquanto presas nas teias.",
    { implica: ["enredado"], icone: "hab-natureza" }),
  debuff("area-escorregadia", "Área Escorregadia", "Magia arcana 1º círculo", "Chão escorregadio: criaturas na área podem cair (condição caído) ao se mover.",
    { icone: "hab-agua" }),
];

// ---------------------------------------------------------------------------
// Doenças (Perigos, Livro Básico): exposição → Fortitude; contaminado repete
// o teste no início de cada dia; falhar sofre o efeito do dia, passar dois
// dias seguidos cura. Efeitos com barra são progressivos.
// ---------------------------------------------------------------------------
const DOENCAS: EfeitoCatalogo[] = [
  { id: "calafrio-diabolico", nome: "Calafrio Diabólico", categoria: "doenca", fonte: "Doença — contato, Fortitude CD 25", descricao: "Fraqueza e, em casos graves, coma e morte. Progressiva: fraco → debilitado → inconsciente → morte.", duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
  { id: "febre-do-riso", nome: "Febre do Riso", categoria: "doenca", fonte: "Doença — inalação, Fortitude CD 20", descricao: "Surtos de agitação e loucura. Progressiva: frustrado → esmorecido → confuso (ativa no início de cada cena).", duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
  { id: "febre-mental", nome: "Febre Mental", categoria: "doenca", fonte: "Doença — inalação, Fortitude CD 20", descricao: "Enxaquecas e torpor. Progressiva: frustrado → esmorecido → alquebrado.", duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
  { id: "infeccao-do-esgoto", nome: "Infecção do Esgoto", categoria: "doenca", fonte: "Doença — contato, Fortitude CD 15", descricao: "De ratos gigantes, otyughs ou lugares imundos com ferimento aberto. Progressiva: fraco → debilitado.", duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
  { id: "maldicao-pegajosa", nome: "Maldição Pegajosa", categoria: "doenca", fonte: "Doença — contato, Fortitude CD 20", descricao: "Órgãos internos viram massa disforme. Progressiva: perde 1d12 PV → 2d12 PV → 4d12 PV por dia falhado. Cura exige três Fortitudes seguidos com sucesso.", duracaoPadrao: "dias", duracaoQuantidade: 1, danoRecorrente: "1d12/2d12/4d12 PV por dia (progressivo)", icone: "cond-veneno", encerramento: "Três testes de Fortitude seguidos com sucesso." },
  { id: "molestia-demoniaca", nome: "Moléstia Demoníaca", categoria: "doenca", fonte: "Doença — contato, Fortitude CD 20", descricao: "Danos internos, sequelas e morte. Progressiva: perde 1d12 PV → 2d12 PV → perde 1 de Constituição (permanente, máx. 1 por doença) → morte.", duracaoPadrao: "dias", duracaoQuantidade: 1, danoRecorrente: "1d12/2d12 PV por dia (progressivo)", icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
  { id: "tremores", nome: "Tremores", categoria: "doenca", fonte: "Doença — contato, Fortitude CD 15", descricao: "Tremedeira e convulsões: vítima fica vulnerável.", implica: ["vulneravel"], duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
  { id: "variola", nome: "Varíola", categoria: "doenca", fonte: "Doença — inalação, Fortitude CD 20", descricao: "Febre, vômitos, úlceras e cicatrizes. Progressiva: enjoado → debilitado → perde 1 de Carisma (permanente, máx. 1) → morte.", duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-veneno", encerramento: "Passar no Fortitude dois dias seguidos (início de cada dia)." },
];

// ---------------------------------------------------------------------------
// Venenos alquímicos (Equipamento, Livro Básico). Fortitude (CD do aplicador,
// atributo-chave Int); efeito entre parênteses vale se passar. Efeito não
// instantâneo deixa a vítima envenenada — curar isso encerra o veneno.
// ---------------------------------------------------------------------------
const VENENOS: EfeitoCatalogo[] = [
  { id: "beladona", nome: "Beladona", categoria: "veneno", fonte: "Veneno — ingestão (CD +5)", descricao: "Paralisado por 3 rodadas (se passar: lento). CD de fabricar/resistir aumenta em +5.", implica: ["paralisado"], duracaoPadrao: "rodadas", duracaoQuantidade: 3, icone: "cond-veneno" },
  { id: "bruma-sonolenta", nome: "Bruma Sonolenta", categoria: "veneno", fonte: "Veneno — inalação", descricao: "Inconsciente (se passar: enjoado por 1 rodada).", implica: ["inconsciente"], duracaoPadrao: "cena", icone: "cond-sono" },
  { id: "cicuta", nome: "Cicuta", categoria: "veneno", fonte: "Veneno — ingestão", descricao: "Perde 1d12 PV por rodada durante 3 rodadas (se passar: perde 1d12 PV uma vez).", duracaoPadrao: "rodadas", duracaoQuantidade: 3, danoRecorrente: "1d12 PV/rodada", icone: "cond-veneno" },
  { id: "essencia-de-sombra", nome: "Essência de Sombra", categoria: "veneno", fonte: "Veneno — contato", descricao: "Debilitado (se passar: fraco).", implica: ["debilitado"], duracaoPadrao: "cena", icone: "cond-veneno" },
  { id: "nevoa-toxica", nome: "Névoa Tóxica", categoria: "veneno", fonte: "Veneno — inalação", descricao: "Perde 1d12 PV por rodada durante 3 rodadas (se passar: perde 1d12 PV uma vez).", duracaoPadrao: "rodadas", duracaoQuantidade: 3, danoRecorrente: "1d12 PV/rodada", icone: "cond-veneno" },
  { id: "peconha-comum", nome: "Peçonha Comum", categoria: "veneno", fonte: "Veneno — contato", descricao: "Perde 1d12 PV.", duracaoPadrao: "rodadas", duracaoQuantidade: 1, danoRecorrente: "1d12 PV (uma vez)", icone: "cond-veneno" },
  { id: "peconha-concentrada", nome: "Peçonha Concentrada", categoria: "veneno", fonte: "Veneno — contato", descricao: "Perde 1d12 PV por rodada durante 3 rodadas (se passar: perde 1d12 PV uma vez).", duracaoPadrao: "rodadas", duracaoQuantidade: 3, danoRecorrente: "1d12 PV/rodada", icone: "cond-veneno" },
  { id: "peconha-potente", nome: "Peçonha Potente", categoria: "veneno", fonte: "Veneno — contato", descricao: "Perde 2d12 PV por rodada durante 3 rodadas (se passar: perde 2d12 PV uma vez).", duracaoPadrao: "rodadas", duracaoQuantidade: 3, danoRecorrente: "2d12 PV/rodada", icone: "cond-veneno" },
  { id: "po-de-lich", nome: "Pó de Lich", categoria: "veneno", fonte: "Veneno — ingestão (CD +5)", descricao: "Perde 4d12 PV por rodada durante 5 rodadas (se passar: perde 4d12 PV uma vez). CD de fabricar/resistir aumenta em +5.", duracaoPadrao: "rodadas", duracaoQuantidade: 5, danoRecorrente: "4d12 PV/rodada", icone: "cond-veneno" },
  { id: "riso-de-nimb", nome: "Riso de Nimb", categoria: "veneno", fonte: "Veneno — inalação", descricao: "Confuso (se passar: lento por 1 rodada).", implica: ["confuso"], duracaoPadrao: "cena", icone: "cond-veneno" },
];

// ---------------------------------------------------------------------------
// Ambiente e exploração: clima, terrenos, perigos e privações — o que pega
// o grupo fora de combate (e dentro dele também).
// ---------------------------------------------------------------------------
const ambiente = (
  id: string, nome: string, fonte: string, descricao: string,
  extra: Partial<EfeitoCatalogo> = {},
): EfeitoCatalogo => ({
  id, nome, categoria: "ambiente", fonte, descricao,
  duracaoPadrao: "cena", icone: "hab-natureza", ...extra,
});

const AMBIENTE: EfeitoCatalogo[] = [
  ambiente("calor-extremo", "Calor extremo", "Clima (acima de 50°C)", "Fortitude por dia (CD 15 +1 por teste anterior); falhar causa 1d6 de fogo, curável só após sair do clima. Acima de 60°C, o teste é por minuto.",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, danoRecorrente: "1d6 fogo ao falhar no Fortitude diário", icone: "cond-fogo", encerramento: "Sair do clima quente." }),
  ambiente("frio-extremo", "Frio extremo", "Clima (abaixo de –10°C)", "Fortitude por dia (CD 15 +1 por teste anterior); falhar causa 1d6 de frio, curável só após sair do clima. Abaixo de –20°C, o teste é por minuto.",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, danoRecorrente: "1d6 frio ao falhar no Fortitude diário", icone: "cond-gelo", encerramento: "Sair do clima frio." }),
  ambiente("chuva", "Chuva", "Clima", "–5 em Percepção e efeitos de vento forte (–2 em ataque à distância).",
    { modificadores: { percepcao: -5, ataqueDistancia: -2 }, icone: "hab-agua" }),
  ambiente("granizo", "Granizo", "Clima", "Como chuva, e no início de cada rodada todos sofrem 1 de dano de impacto.",
    { modificadores: { percepcao: -5, ataqueDistancia: -2 }, danoRecorrente: "1 impacto no início da rodada", icone: "cond-gelo" }),
  ambiente("neve", "Neve", "Clima", "Como chuva, e cria terreno difícil (deslocamento pela metade).",
    { modificadores: { percepcao: -5, ataqueDistancia: -2 }, icone: "cond-gelo" }),
  ambiente("tempestade", "Tempestade", "Clima", "–10 em Percepção, efeitos de vendaval (–5 em ataque à distância) e 10%/rodada de um raio atingir alguém aleatório (8d10 eletricidade).",
    { modificadores: { percepcao: -10, ataqueDistancia: -5 }, icone: "cond-raio" }),
  ambiente("vento-forte", "Vento forte", "Clima", "–2 em ataque à distância; 50%/rodada de apagar chamas ou dissipar névoas.",
    { modificadores: { ataqueDistancia: -2 }, icone: "hab-ar" }),
  ambiente("vendaval", "Vendaval", "Clima", "–5 em ataque à distância; apaga chamas e dissipa névoas.",
    { modificadores: { ataqueDistancia: -5 }, icone: "hab-ar" }),
  ambiente("neblina", "Neblina", "Clima", "Camuflagem: neblina espessa dá camuflagem leve a 1,5m e total além disso.",
    { icone: "cond-fantasma" }),
  ambiente("terreno-dificil", "Terreno difícil", "Terreno", "Mover-se custa o dobro: metade do deslocamento (3m por quadrado). Sem correr nem investida pelo terreno.",
    { encerramento: "Sair do terreno difícil." }),
  ambiente("lodacal", "Lodaçal", "Terreno — pântano", "Terreno difícil e condição vulnerável (–2 na Defesa) para quem está dentro.",
    { implica: ["vulneravel"], icone: "hab-agua", encerramento: "Sair do lodaçal." }),
  ambiente("escuridao-leve", "Escuridão leve", "Perigo — escuridão", "Penumbra (noite enluarada, cantos longe dos lampiões): camuflagem leve para quem está nela.",
    { icone: "hab-trevas" }),
  ambiente("escuridao-total", "Escuridão total", "Perigo — escuridão", "Breu sem luz: camuflagem total; quem não percebe no escuro conta como cego.",
    { icone: "hab-trevas" }),
  ambiente("fome-e-sede", "Fome e sede", "Perigo — privação", "Um dia sem água/comida é tolerável; depois, Fortitude por dia (CD 15 +1 por teste anterior): falhar → fatigado → exausto → inconsciente → a quarta falha é letal. Só comida e bebida curam.",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-sono", encerramento: "Comer e beber." }),
  ambiente("sem-dormir", "Sem dormir", "Perigo — privação", "Uma noite sem dormir não recupera PV/PM; depois, Fortitude por dia (CD 15 +1 por teste anterior): fatigado → exausto → inconsciente até dormir 8h.",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "cond-sono", encerramento: "Dormir (8h se já caiu inconsciente)." }),
  ambiente("fumaca-densa", "Fumaça densa", "Perigo", "Fortitude no início do turno (CD 10 +1 por teste anterior): falhar perde o turno tossindo; duas falhas seguidas causam 1d6 PV. Também dá camuflagem leve dentro dela.",
    { icone: "cond-fogo", encerramento: "Sair da fumaça." }),
  ambiente("sufocando", "Sufocando", "Perigo", "Prende a respiração por 1 + Constituição rodadas; depois Fortitude por rodada (CD 15 +1 por teste anterior): falhar cai inconsciente e perde 1d6 PV/rodada até respirar ou morrer.",
    { duracaoPadrao: "rodadas", duracaoQuantidade: 3, danoRecorrente: "1d6 PV/rodada após cair inconsciente", icone: "hab-agua", encerramento: "Voltar a respirar." }),
  ambiente("acido-exposicao", "Exposto a ácido", "Perigo", "1d6 de ácido por rodada de exposição; imersão total causa 10d6/rodada e persiste uma rodada após sair.",
    { danoRecorrente: "1d6 ácido/rodada (10d6 se imerso)", icone: "hab-veneno", encerramento: "Sair do ácido (dano persiste 1 rodada se imerso)." }),
  ambiente("lava-exposicao", "Exposto a lava", "Perigo", "2d6 de fogo por rodada de contato direto; imersão total causa 20d6/rodada e persiste uma rodada após sair.",
    { danoRecorrente: "2d6 fogo/rodada (20d6 se imerso)", icone: "cond-fogo", encerramento: "Sair da lava (dano persiste 1 rodada se imerso)." }),
  ambiente("areia-movedica", "Areia movediça", "Perigo", "Agarrado ao entrar; uma rodada inteira agarrado submerge (prender a respiração). Escapar: ação completa + Atletismo CD 25; falhar por 5+ fatiga (ou piora).",
    { implica: ["agarrado"], icone: "hab-terra", encerramento: "Atletismo CD 25 (ação completa) ou ajuda de fora." }),
  ambiente("soterrado", "Soterrado", "Perigo complexo — avalanche", "Imóvel e 1d6 de impacto no início de cada turno. Soltar-se (ou soltar aliado) exige Força CD 25; vários podem ajudar.",
    { implica: ["imovel"], danoRecorrente: "1d6 impacto no início do turno", icone: "hab-terra", encerramento: "Força CD 25 para se soltar/ser solto." }),
  ambiente("altitude", "Altitude extrema", "Terreno — montanha", "Fortitude por dia (CD 15 +1 por teste anterior): falhar fica fatigado até descer (se já fatigado, exausto).",
    { duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-ar", encerramento: "Descer da altitude." }),
  ambiente("area-de-tormenta", "Área de Tormenta", "Perigo — Tormenta", "Frustrado ao entrar; a cada dia, Vontade CD 25 (+2/dia) ou esmorecido → confuso → insanidade (vira NPC maligno). Habilidades custam +2 PM, itens mágicos perdem um encantamento e recuperação por descanso cai à metade. Lefeu/lefou são imunes.",
    { implica: ["frustrado"], modificadores: { custoPM: 2 }, duracaoPadrao: "dias", duracaoQuantidade: 1, icone: "hab-tormenta", encerramento: "Sair da área de Tormenta." }),
];

export const CATALOGO_EFEITOS: EfeitoCatalogo[] = [
  ...CONDICOES, ...BUFFS, ...DEBUFFS, ...DOENCAS, ...VENENOS, ...AMBIENTE,
];

const POR_ID = new Map(CATALOGO_EFEITOS.map((e) => [e.id, e]));
export function efeitoDoCatalogo(id: string): EfeitoCatalogo | undefined {
  return POR_ID.get(id);
}

function normalizarNome(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Acha a entrada do catálogo pelo nome exibido (ex.: texto legado "Caído"). */
export function efeitoPorNome(nome: string): EfeitoCatalogo | undefined {
  const alvo = normalizarNome(nome);
  return CATALOGO_EFEITOS.find((e) => normalizarNome(e.nome) === alvo);
}

/** Efeito ativo já gravado na ficha (forma mínima para o cálculo). */
export interface EfeitoAtivoCalculo {
  catalogoId: string;
  nome: string;
  categoria: CategoriaEfeito;
  modificadores: Record<string, number>;
  pvTemporarios: number;
}

export interface ModificadoresEfetivos {
  /** Total por chave, já com a regra de não acumular condições iguais. */
  totais: Record<string, number>;
  pvTemporarios: number;
  /** Condições implicadas por efeitos ativos (ex.: exausto → debilitado). */
  condicoesImplicadas: string[];
  deslocamentoMetade: boolean;
  deslocamentoZero: boolean;
  /** Deslocamento fixo imposto (caído = 1,5m), se houver. */
  deslocamentoFixo: number | null;
}

/**
 * Soma os modificadores dos efeitos ativos seguindo o livro: condições com
 * os mesmos efeitos não acumulam (vale o mais severo por chave); buffs,
 * debuffs, doenças, venenos e ambiente somam normalmente por cima. As
 * condições implicadas (agarrado → desprevenido + imóvel…) entram no
 * cálculo como condições, sem duplicar quem já está ativo diretamente.
 */
export function calcularModificadores(efeitos: EfeitoAtivoCalculo[]): ModificadoresEfetivos {
  const implicadas = new Set<string>();
  const coletar = (id: string) => {
    const entrada = efeitoDoCatalogo(id);
    for (const sub of entrada?.implica ?? []) {
      if (!implicadas.has(sub)) {
        implicadas.add(sub);
        coletar(sub);
      }
    }
  };
  for (const e of efeitos) if (e.catalogoId) coletar(e.catalogoId);
  const idsAtivos = new Set(efeitos.map((e) => e.catalogoId).filter(Boolean));
  for (const id of idsAtivos) implicadas.delete(id);

  const condicoes: Record<string, number>[] = [];
  const outros: Record<string, number>[] = [];
  for (const e of efeitos) {
    (e.categoria === "condicao" ? condicoes : outros).push(e.modificadores);
  }
  for (const id of implicadas) {
    const entrada = efeitoDoCatalogo(id);
    if (entrada?.modificadores) condicoes.push(entrada.modificadores);
  }

  const totais: Record<string, number> = {};
  // Condições: por chave, o valor mais severo (menor se negativo, maior se
  // positivo) — desprevenido (–5 Defesa) + vulnerável (–2) = –5, não –7.
  const chavesCondicao = new Set(condicoes.flatMap((m) => Object.keys(m)));
  for (const chave of chavesCondicao) {
    const valores = condicoes.map((m) => m[chave]).filter((v): v is number => v !== undefined);
    const negativos = valores.filter((v) => v < 0);
    const positivos = valores.filter((v) => v > 0);
    totais[chave] = (negativos.length ? Math.min(...negativos) : 0)
      + (positivos.length ? Math.max(...positivos) : 0);
  }
  for (const mods of outros) {
    for (const [chave, valor] of Object.entries(mods)) {
      totais[chave] = (totais[chave] ?? 0) + valor;
    }
  }
  for (const chave of Object.keys(totais)) {
    if (totais[chave] === 0) delete totais[chave];
  }

  const todosIds = new Set([...idsAtivos, ...implicadas]);
  return {
    totais,
    pvTemporarios: efeitos.reduce((soma, e) => soma + Math.max(0, e.pvTemporarios), 0),
    condicoesImplicadas: [...implicadas]
      .map((id) => efeitoDoCatalogo(id)?.nome ?? id)
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
    deslocamentoMetade: todosIds.has("lento"),
    deslocamentoZero: todosIds.has("imovel"),
    deslocamentoFixo: todosIds.has("caido") ? 1.5 : null,
  };
}
