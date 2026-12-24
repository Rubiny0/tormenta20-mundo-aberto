// Efeitos, condições e buffs do Tormenta 20 (Livro Básico — Jogo do Ano):
// Lista de Condições (págs. 394–395), magias benéficas/prejudiciais
// (Capítulo Quatro), venenos e preparados (págs. 160–162), doenças e
// perigos (págs. 317–319) e habilidades de classe como Fúria e Inspiração.
//
// Como funciona no campo: o efeito entra espontaneamente pelo jogo —
// ataque, magia, habilidade, item, ambiente ou o mestre gravando o
// NOME em `condicoes` (o jogador não ativa efeito na mão; a Wiki de
// Efeitos é só consulta) — "Fraco", "Bênção",
// "Escudo da Fé (+2 Def)", "Envenenado (1d12/rodada · 3 rodadas)" — e o
// motor daqui reconhece o nome, aplica a mecânica de verdade (Defesa,
// ataque, dano, deslocamento, ações, custo em PM, dano por rodada) e
// mostra a descrição na HUD. Condições com o mesmo efeito não se
// acumulam: vale a penalidade mais severa (desprevenido + vulnerável =
// −5 na Defesa, não −7), como manda o livro. Bônus de buffs diferentes
// somam. Duração em rodadas: "Nome · 3 rodadas" conta no início do turno
// do dono e o efeito sai sozinho ao zerar; sem duração, vale até o fim
// da cena (ou até o jogo/mestre encerrá-lo).

export interface CombatenteEfeitos {
  nome: string;
  pv: number;
  movimento: number;
  condicoes: string[];
}

export type CategoriaEfeito =
  | "condicao"
  | "buff"
  | "debuff"
  | "veneno"
  | "doenca"
  | "perigo";

export const CATEGORIA_NOMES: Record<CategoriaEfeito, string> = {
  condicao: "Condições",
  buff: "Buffs",
  debuff: "Debuffs e maldições",
  veneno: "Venenos",
  doenca: "Doenças",
  perigo: "Perigos contínuos",
};

export interface MecanicaEfeito {
  /** Penalidade/bônus fixo na Defesa (condições: vale a mais severa). */
  defesa?: number;
  /** Defesa só contra corpo a corpo / só contra distância (Caído). */
  defesaCorpo?: number;
  defesaDistancia?: number;
  /** Modificador em testes de ataque (condições: vale o mais severo). */
  ataque?: number;
  ataqueCorpo?: number;
  dano?: number;
  danoCorpo?: number;
  /** zero = imóvel; um = 1 quadro; metade = lento; menos2 = −3 m; mais6 = +9 m. */
  movimento?: "zero" | "um" | "metade" | "menos2" | "mais6";
  /** Não pode fazer ações (atordoado, pasmo, paralisado…). */
  semAcoes?: boolean;
  /** Só uma ação (padrão OU movimento) por rodada (enjoado). */
  umaAcao?: boolean;
  /** Custo extra em PM das habilidades (alquebrado: +1). */
  custoPmExtra?: number;
  /** Redução de dano (petrificado 8, Pele de Pedra 5). */
  reducaoDano?: number;
  /** Dano recorrente no início do turno do dono. */
  danoRodada?: { qtd: number; faces: number; tipoDano: string };
  /** Condições que esta implica (agarrado → desprevenido + imóvel…). */
  implica?: string[];
  /** Reaplicar escalona para esta condição (abalado → apavorado…). */
  escalonaPara?: string;
  /** Ação padrão extra por turno (Velocidade). */
  acaoExtra?: boolean;
}

export interface EfeitoDef {
  id: string;
  nome: string;
  categoria: CategoriaEfeito;
  /** Tipo do efeito no livro (Medo, Mental, Movimento, Sentidos…). */
  tipo: string;
  descricao: string;
  mecanica: MecanicaEfeito;
  /** Outros nomes aceitos no estado (ex.: Queimando = Em Chamas). */
  apelidos?: string[];
}

const cond = (
  nome: string,
  tipo: string,
  descricao: string,
  mecanica: MecanicaEfeito = {},
  apelidos?: string[],
): EfeitoDef => ({
  id: nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"),
  nome, categoria: "condicao", tipo, descricao, mecanica, apelidos,
});

const buff = (
  nome: string,
  tipo: string,
  descricao: string,
  mecanica: MecanicaEfeito = {},
  apelidos?: string[],
): EfeitoDef => ({ ...cond(nome, tipo, descricao, mecanica, apelidos), categoria: "buff" });

const debuff = (
  nome: string,
  tipo: string,
  descricao: string,
  mecanica: MecanicaEfeito = {},
  apelidos?: string[],
): EfeitoDef => ({ ...cond(nome, tipo, descricao, mecanica, apelidos), categoria: "debuff" });

// ---------------------------------------------------------------------------
// As 34 condições oficiais (Livro Básico, págs. 394–395)
// ---------------------------------------------------------------------------
export const CONDICOES_T20: EfeitoDef[] = [
  cond("Abalado", "Medo", "−2 em testes de perícia. Se ficar abalado de novo, fica apavorado.", { escalonaPara: "Apavorado" }),
  cond("Agarrado", "Movimento", "Desprevenido e imóvel, −2 em ataques e só ataca com armas leves. Ataques à distância contra quem está no agarrão têm 50% de acertar o alvo errado.", { ataque: -2, movimento: "zero", implica: ["Desprevenido", "Imóvel"] }),
  cond("Alquebrado", "Mental", "O custo em PM das habilidades aumenta em +1.", { custoPmExtra: 1 }),
  cond("Apavorado", "Medo", "−5 em testes de perícia e não pode se aproximar voluntariamente da fonte do medo."),
  cond("Atordoado", "Mental", "Desprevenido e não pode fazer ações.", { semAcoes: true, implica: ["Desprevenido"] }),
  cond("Caído", "Movimento", "−5 na Defesa contra corpo a corpo, +5 contra ataques à distância, −5 em ataques corpo a corpo e deslocamento reduzido a 1,5 m (1 quadro). Levantar é ação de movimento.", { defesaCorpo: -5, defesaDistancia: 5, ataqueCorpo: -5, movimento: "um" }),
  cond("Cego", "Sentidos", "Desprevenido e lento, sem testes de Percepção para observar, −5 em perícias de Força/Destreza e todos os alvos têm camuflagem total contra seus ataques.", { movimento: "metade", implica: ["Desprevenido", "Lento"] }),
  cond("Confuso", "Mental", "Age ao acaso: no início do turno rola 1d6 — 1) move-se em direção aleatória; 2–3) não age, balbuciando; 4–5) ataca a criatura mais próxima (ou a si mesmo); 6) a condição termina e age normal."),
  cond("Debilitado", "Físico", "−5 em testes de Força, Destreza e Constituição e perícias desses atributos. Se ficar debilitado de novo, fica inconsciente.", { escalonaPara: "Inconsciente" }),
  cond("Desprevenido", "Combate", "−5 na Defesa e em Reflexos. Você fica desprevenido contra inimigos que não pode perceber.", { defesa: -5 }),
  cond("Doente", "Metabolismo", "Sob efeito de uma doença (veja a doença específica no catálogo)."),
  cond("Em Chamas", "Fogo", "Pegando fogo: 1d6 de dano de fogo no início dos turnos. Gastar uma ação padrão apaga com as mãos (no campo: ação de movimento, Reflexos CD 15 — regra do Queimando); imersão em água também apaga.", { danoRodada: { qtd: 1, faces: 6, tipoDano: "fogo" } }, ["Queimando", "Queimando 🔥", "Pegando fogo"]),
  cond("Enfeitiçado", "Mental", "Prestativo com a fonte da condição: interpreta palavras e ações dela da forma mais favorável; a fonte recebe +10 em Diplomacia com você. Não é controle mental."),
  cond("Enjoado", "Metabolismo", "Só pode realizar uma ação padrão OU de movimento por rodada (não ambas). Investida avança no máximo o deslocamento normal.", { umaAcao: true }),
  cond("Enredado", "Movimento", "Lento, vulnerável e −2 em testes de ataque.", { ataque: -2, movimento: "metade", implica: ["Lento", "Vulnerável"] }),
  cond("Envenenado", "Veneno", "Efeito conforme o veneno: perda de PV recorrente (cumulativa) ou outra condição. Curar esta condição encerra os efeitos do veneno. Com dados no nome — ex.: Envenenado (1d12/rodada) — o campo rola o dano no início do turno.", {}),
  cond("Esmorecido", "Mental", "−5 em testes de Inteligência, Sabedoria e Carisma e perícias desses atributos."),
  cond("Exausto", "Cansaço", "Debilitado, lento e vulnerável. Se ficar exausto de novo, fica inconsciente.", { movimento: "metade", implica: ["Debilitado", "Lento", "Vulnerável"], escalonaPara: "Inconsciente" }),
  cond("Fascinado", "Mental", "−5 em Percepção e não pode fazer ações, exceto observar o que o fascinou. Ação hostil contra você ou perder o foco de vista anula; balançar a criatura gasta ação padrão.", { semAcoes: true }),
  cond("Fatigado", "Cansaço", "Fraco e vulnerável. Se ficar fatigado de novo, fica exausto.", { implica: ["Fraco", "Vulnerável"], escalonaPara: "Exausto" }),
  cond("Fraco", "Físico", "−2 em testes de Força, Destreza e Constituição e perícias desses atributos. Se ficar fraco de novo, fica debilitado.", { escalonaPara: "Debilitado" }),
  cond("Frustrado", "Mental", "−2 em testes de Inteligência, Sabedoria e Carisma e perícias desses atributos. Se ficar frustrado de novo, fica esmorecido.", { escalonaPara: "Esmorecido" }),
  cond("Imóvel", "Movimento", "Todas as formas de deslocamento reduzidas a 0 m.", { movimento: "zero" }, ["Imobilizado"]),
  cond("Inconsciente", "Combate", "Indefeso e não pode fazer ações, nem reações (testes naturais de inconsciente, como estabilizar sangramento, continuam). Balançar para acordar gasta ação padrão.", { semAcoes: true, implica: ["Indefeso"] }),
  cond("Indefeso", "Combate", "Desprevenido, mas com −10 na Defesa; falha automaticamente em Reflexos e pode sofrer golpe de misericórdia.", { defesa: -10 }),
  cond("Lento", "Movimento", "Deslocamento reduzido à metade e não pode correr nem fazer investidas.", { movimento: "metade" }),
  cond("Ofuscado", "Sentidos", "−2 em testes de ataque e de Percepção.", { ataque: -2 }),
  cond("Paralisado", "Movimento", "Imóvel e indefeso; só pode realizar ações puramente mentais.", { semAcoes: true, movimento: "zero", implica: ["Imóvel", "Indefeso"] }),
  cond("Pasmo", "Mental", "Não pode fazer ações.", { semAcoes: true }),
  cond("Petrificado", "Metamorfose", "Inconsciente e com redução de dano 8.", { semAcoes: true, movimento: "zero", reducaoDano: 8, implica: ["Inconsciente"] }),
  cond("Sangrando", "Metabolismo", "No início do turno, teste de Constituição CD 15: falhar perde 1d6 PV e continua sangrando; passar remove a condição. (Quem caiu com PV ≤ 0 segue a regra completa de sangramento do campo.)"),
  cond("Sobrecarregado", "Movimento", "Penalidade de armadura −5 e deslocamento reduzido em −3 m (−2 quadros).", { movimento: "menos2" }),
  cond("Surdo", "Sentidos", "Sem testes de Percepção para ouvir, −5 em Iniciativa e condição ruim para lançar magias."),
  cond("Surpreendido", "Combate", "Desprevenido e não pode fazer ações.", { semAcoes: true, implica: ["Desprevenido"] }),
  cond("Vulnerável", "Combate", "−2 na Defesa.", { defesa: -2 }),
];

// ---------------------------------------------------------------------------
// Buffs: magias benéficas, habilidades de classe e efeitos de itens
// ---------------------------------------------------------------------------
export const BUFFS_T20: EfeitoDef[] = [
  buff("Bênção", "Magia divina 1", "Aliados recebem +1 em testes de ataque e rolagens de dano (cena). Anula Perdição.", { ataque: 1, dano: 1 }),
  buff("Arma Mágica", "Magia universal 1", "A arma é mágica e fornece +1 em testes de ataque e rolagens de dano (cena).", { ataque: 1, dano: 1 }),
  buff("Armadura Arcana", "Magia arcana 1", "Película protetora invisível: +5 na Defesa (cena; cumulativo com outras magias, não com bônus de armadura).", { defesa: 5 }),
  buff("Escudo da Fé", "Magia divina 1", "Escudo místico: +2 na Defesa (1 turno; com +1 PM, cena).", { defesa: 2 }),
  buff("Imagem Espelhada", "Magia arcana 1", "Três cópias ilusórias: +6 na Defesa; cada ataque que erra destrói uma imagem e o bônus cai em 2 (cena).", { defesa: 6 }),
  buff("Aura Divina", "Magia divina 5", "Aura da divindade: +5 na Defesa e em testes de resistência para aliados (+10 para devotos da mesma divindade) e imunidade a encantamento (cena).", { defesa: 5 }),
  buff("Vestimenta da Fé", "Magia divina 2", "Traje, armadura ou escudo recebe bônus na Defesa (cena). Anote o bônus no nome, ex.: Vestimenta da Fé (+2 Def)."),
  buff("Proteção Divina", "Magia divina 1", "Barreira mística: +2 em testes de resistência (cena)."),
  buff("Proteção contra Magia", "Magia divina 3", "Bônus em testes de resistência contra magias (cena)."),
  buff("Resistência a Energia", "Magia 1", "Resistência contra um tipo de dano escolhido ao lançar (cena). Anote o tipo no nome, ex.: Resistência a Energia (fogo 10)."),
  buff("Pele de Pedra", "Magia universal 3", "Pele de rocha: redução de dano 5 (cena).", { reducaoDano: 5 }),
  buff("Campo de Força", "Magia arcana 2", "Película protetora que absorve dano (PV temporários da magia; cena)."),
  buff("Vitalidade Fantasma", "Magia arcana 1", "2d10 PV temporários até o fim da cena."),
  buff("Físico Divino", "Magia divina 2", "+2 em Força, Destreza ou Constituição à escolha (cena; não concede PV/PM adicionais). Anote o atributo no nome."),
  buff("Mente Divina", "Magia divina 2", "+2 em Inteligência, Sabedoria ou Carisma à escolha (cena; não concede PV/PM/perícias). Anote o atributo no nome."),
  buff("Força do Touro", "Poção/magia", "+2 em testes de ataque e rolagens de dano corpo a corpo.", { ataqueCorpo: 2, danoCorpo: 2 }),
  buff("Primor Atlético", "Magia arcana 1", "Deslocamento +9 m (+6 quadros) e +10 em testes de Atletismo (cena).", { movimento: "mais6" }),
  buff("Velocidade", "Magia arcana 2", "Uma ação padrão ou de movimento adicional por turno (não pode ser usada para lançar magias; sustentada).", { acaoExtra: true }),
  buff("Invisibilidade", "Magia arcana 2", "Invisível (equipamento incluso): camuflagem total, +10 em Furtividade contra ouvir e quem não pode vê-lo fica desprevenido contra seus ataques. Termina ao fazer ação hostil."),
  buff("Camuflagem Ilusória", "Magia arcana 2", "Imagem distorcida concede camuflagem (ataques contra você têm chance de errar)."),
  buff("Concentração de Combate", "Magia arcana 1", "Ao atacar, role dois dados e fique com o melhor resultado."),
  buff("Orientação", "Magia divina 1", "No próximo teste de perícia, role dois dados e fique com o melhor (1 rodada)."),
  buff("Aparência Perfeita", "Magia arcana 2", "Aumenta o Carisma e concede bônus em perícias sociais (cena)."),
  buff("Santuário", "Magia divina 1", "Inimigos precisam passar em teste de Vontade para atacá-lo."),
  buff("Suporte Ambiental", "Magia divina 1", "Imune a calor e frio extremos, pode respirar na água (ou vice-versa) e não sufoca em fumaça densa (1 dia)."),
  buff("Abençoar Alimentos", "Magia divina 1", "Refeição purificada que fornece bônus temporários a quem come."),
  buff("Fúria", "Bárbaro", "Fúria selvagem: +2 em testes de ataque e rolagens de dano corpo a corpo (sobe com o nível do bárbaro; anote o valor no nome se for maior). Termina se passar uma rodada sem atacar nem ser atacado.", { ataqueCorpo: 2, danoCorpo: 2 }),
  buff("Inspiração", "Bardo", "Aliados em alcance curto ganham +1 em testes de perícia até o fim da cena (sobe a cada quatro níveis)."),
  buff("Marca da Presa", "Caçador", "Presa marcada: +1d4 de dano contra ela até o fim da cena."),
  buff("Tratamento", "Perícia Cura", "+5 no próximo teste de Fortitude contra o veneno/doença tratado."),
  buff("Cosmético", "Preparado alquímico", "+2 em testes de perícias baseadas em Carisma até o fim da cena."),
  buff("Batata Valkariana", "Prato especial", "+1d6 em um teste à escolha até o fim do dia (um bônus de alimentação por dia)."),
  buff("Gorad Quente", "Prato especial", "+2 PM temporários (um bônus de alimentação por dia)."),
  buff("Estabilizado", "Combate", "Inconsciente, mas parou de sangrar. Cura de pelo menos 1 PV ou descanso devolve a consciência quando os PV ficam positivos."),
];

// ---------------------------------------------------------------------------
// Debuffs de magia e maldições
// ---------------------------------------------------------------------------
export const DEBUFFS_T20: EfeitoDef[] = [
  debuff("Perdição", "Magia divina 1", "Alvos amaldiçoados: −1 em testes de ataque e rolagens de dano (cena, sem resistência). Anula Bênção.", { ataque: -1, dano: -1 }),
  debuff("Rogar Maldição", "Magia divina 2", "Efeitos prejudiciais variados conforme a maldição lançada — anote o efeito no nome."),
  debuff("Selo de Mana", "Magia arcana 3", "Energia selada: não pode usar pontos de mana enquanto durar."),
  debuff("Marca da Obediência", "Magia 2", "Símbolo mágico obriga o alvo a cumprir uma ordem."),
  debuff("Amarras Etéreas", "Magia arcana 2", "Laços de energia prendem o alvo (imóvel enquanto durar).", { movimento: "zero", implica: ["Imóvel"] }),
  debuff("Silêncio", "Magia divina 2", "Área em que é impossível ouvir sons ou lançar magias."),
];

// ---------------------------------------------------------------------------
// Venenos (págs. 161–162): Fortitude resiste; efeito entre parênteses
// vale para quem passa. Perda de PV recorrente é cumulativa.
// ---------------------------------------------------------------------------
const veneno = (nome: string, descricao: string, mecanica: MecanicaEfeito = {}): EfeitoDef =>
  ({ ...cond(nome, "Veneno", descricao, mecanica), categoria: "veneno" });

export const VENENOS_T20: EfeitoDef[] = [
  veneno("Beladona", "Ingestão: fica paralisado (lento, se passar) por 3 rodadas. CD para fabricar e resistir +5.", { semAcoes: true, movimento: "zero", implica: ["Paralisado"] }),
  veneno("Bruma Sonolenta", "Inalação: fica inconsciente (enjoado por 1 rodada, se passar).", { semAcoes: true, implica: ["Inconsciente"] }),
  veneno("Cicuta", "Ingestão: perde 1d12 PV por rodada durante 3 rodadas (perde 1d12 PV, se passar).", { danoRodada: { qtd: 1, faces: 12, tipoDano: "veneno" } }),
  veneno("Essência de Sombra", "Contato: fica debilitado (fraco, se passar).", { implica: ["Debilitado"] }),
  veneno("Névoa Tóxica", "Inalação: perde 1d12 PV por rodada durante 3 rodadas (perde 1d12 PV, se passar).", { danoRodada: { qtd: 1, faces: 12, tipoDano: "veneno" } }),
  veneno("Peçonha Comum", "Contato: perde 1d12 PV (instantâneo)."),
  veneno("Peçonha Concentrada", "Contato: perde 1d12 PV por rodada durante 3 rodadas (perde 1d12 PV, se passar).", { danoRodada: { qtd: 1, faces: 12, tipoDano: "veneno" } }),
  veneno("Peçonha Potente", "Contato: perde 2d12 PV por rodada durante 3 rodadas (perde 2d12 PV, se passar).", { danoRodada: { qtd: 2, faces: 12, tipoDano: "veneno" } }),
  veneno("Pó de Lich", "Ingestão: perde 4d12 PV por rodada durante 5 rodadas (perde 4d12 PV, se passar). CD para fabricar e resistir +5.", { danoRodada: { qtd: 4, faces: 12, tipoDano: "veneno" } }),
  veneno("Riso de Nimb", "Inalação: fica confuso (lento por 1 rodada, se passar).", { implica: ["Confuso"] }),
];

// ---------------------------------------------------------------------------
// Doenças (pág. 318): Fortitude no início de cada dia; dois sucessos
// seguidos curam. Efeitos com barra são progressivos por falha seguida.
// ---------------------------------------------------------------------------
const doenca = (nome: string, descricao: string, mecanica: MecanicaEfeito = {}): EfeitoDef =>
  ({ ...cond(nome, "Doença", descricao, mecanica), categoria: "doenca" });

export const DOENCAS_T20: EfeitoDef[] = [
  doenca("Calafrio Diabólico", "Contato, CD 25: fica fraco / debilitado / inconsciente / morre (progressivo).", { implica: ["Fraco"] }),
  doenca("Febre do Riso", "Inalação, CD 20: fica frustrado / esmorecido / confuso (a condição se ativa no início de cada cena).", { implica: ["Frustrado"] }),
  doenca("Febre Mental", "Inalação, CD 20: fica frustrado / esmorecido / alquebrado.", { implica: ["Frustrado"] }),
  doenca("Infecção do Esgoto", "Contato, CD 15: fica fraco / debilitado.", { implica: ["Fraco"] }),
  doenca("Maldição Pegajosa", "Contato, CD 20: perde 1d12 / 2d12 / 4d12 PV (progressivo); exige três sucessos seguidos para curar."),
  doenca("Moléstia Demoníaca", "Contato, CD 20: perde 1d12 / 2d12 PV / perde 1 de Constituição (permanente) / morre."),
  doenca("Tremores", "Contato, CD 15: fica vulnerável.", { implica: ["Vulnerável"] }),
  doenca("Varíola", "Inalação, CD 20: fica enjoado / debilitado / perde 1 de Carisma (permanente) / morre.", { implica: ["Enjoado"] }),
];

// ---------------------------------------------------------------------------
// Perigos contínuos (págs. 317–319) e efeitos de cena
// ---------------------------------------------------------------------------
const perigo = (nome: string, descricao: string, mecanica: MecanicaEfeito = {}, apelidos?: string[]): EfeitoDef =>
  ({ ...cond(nome, "Perigo", descricao, mecanica, apelidos), categoria: "perigo" });

export const PERIGOS_T20: EfeitoDef[] = [
  perigo("Ácido", "Exposição a ácido corrosivo: 1d6 de dano de ácido por rodada (imersão total: 10d6 por rodada e persiste 1 rodada após sair).", { danoRodada: { qtd: 1, faces: 6, tipoDano: "ácido" } }),
  perigo("Lava", "Exposição direta a lava/metal derretido: 2d6 de dano de fogo por rodada (imersão total: 20d6 por rodada e persiste 1 rodada após sair).", { danoRodada: { qtd: 2, faces: 6, tipoDano: "fogo" } }),
  perigo("Fumaça Densa", "Fortitude no início dos turnos (CD 10 +1 por teste anterior): falhar perde o turno engasgando; duas falhas seguidas perdem 1d6 PV. Camuflagem leve dentro da fumaça."),
  perigo("Sufocamento", "Prende a respiração por 1 + Constituição rodadas; depois Fortitude por rodada (CD 15 +1 por teste anterior): falhar cai inconsciente e perde 1d6 PV por rodada até respirar."),
  perigo("Fome e Sede", "Após um dia sem água/comida: Fortitude por dia (CD 15 +1 por teste anterior) — fatigado, depois exausto, depois inconsciente; a quarta falha é letal. Só comida e bebida curam."),
  perigo("Sono Atrasado", "Após uma noite sem dormir: Fortitude por dia (CD 15 +1 por teste anterior) — fatigado, exausto, inconsciente (só acorda após 8h de sono)."),
  perigo("Tormenta", "Área de Tormenta: frustrado ao entrar; Vontade diária (CD 25 +2 por dia) ou esmorecido, depois confuso, depois insano. Habilidades custam +2 PM e a recuperação de descanso cai à metade. Lefeu e lefou são imunes.", { custoPmExtra: 2, implica: ["Frustrado"] }),
  perigo("Areia Movediça", "Agarrado ao entrar; uma rodada agarrado submerge (sufocamento). Escapar: ação completa e Atletismo CD 25; falhar por 5+ deixa fatigado (depois exausto, depois inconsciente).", { movimento: "zero", implica: ["Agarrado"] }),
  perigo("Soterrado", "Imóvel e 1d6 de dano de impacto no início dos turnos. Soltar-se (ou soltar um aliado) exige Força CD 25.", { movimento: "zero", danoRodada: { qtd: 1, faces: 6, tipoDano: "impacto" }, implica: ["Imóvel"] }),
  perigo("Escuridão Total", "Breu total: camuflagem total; quem não percebe no escuro é considerado cego.", { implica: ["Cego"] }),
  perigo("Morto", "Morreu. Só magia poderosa (ou o mestre) traz de volta."),
  perigo("Fora de Combate", "Caiu/foi derrotado e saiu da luta (inimigos e NPCs comuns).", {}, ["Fora de combate"]),
];

export const TODOS_EFEITOS: EfeitoDef[] = [
  ...CONDICOES_T20,
  ...BUFFS_T20,
  ...DEBUFFS_T20,
  ...VENENOS_T20,
  ...DOENCAS_T20,
  ...PERIGOS_T20,
];

export const EFEITOS_POR_CATEGORIA: Record<CategoriaEfeito, EfeitoDef[]> = {
  condicao: CONDICOES_T20,
  buff: BUFFS_T20,
  debuff: DEBUFFS_T20,
  veneno: VENENOS_T20,
  doenca: DOENCAS_T20,
  perigo: PERIGOS_T20,
};

// ---------------------------------------------------------------------------
// Reconhecimento pelo nome gravado no estado
// ---------------------------------------------------------------------------

const semAcento = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Nome base de um efeito gravado: tira emoji, parênteses e duração. */
export function nomeBaseEfeito(gravado: string): string {
  return gravado
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .split("(")[0]
    ?.split("·")[0]
    ?.trim() ?? gravado.trim();
}

/** Duração em rodadas gravada no nome ("Fraco · 3 rodadas"), se houver. */
export function rodadasDoEfeito(gravado: string): number | null {
  const m = gravado.match(/(\d+)\s*rodadas?\b/i);
  return m?.[1] ? Number(m[1]) : null;
}

/** Definição do catálogo para um nome gravado (ou null se for customizado). */
export function definicaoEfeito(gravado: string): EfeitoDef | null {
  const base = semAcento(nomeBaseEfeito(gravado));
  if (!base) return null;
  for (const def of TODOS_EFEITOS) {
    if (semAcento(def.nome) === base) return def;
    if (def.apelidos?.some((a) => semAcento(a) === base)) return def;
  }
  // Nome gravado que começa com o nome do catálogo ("Bênção de Khalmyr").
  for (const def of TODOS_EFEITOS) {
    const nome = semAcento(def.nome);
    if (base.startsWith(`${nome} `) || base.startsWith(`${nome}-`)) return def;
  }
  return null;
}

/** Já tem este efeito (pelo nome do catálogo ou pelo texto exato)? */
export function temEfeito(c: CombatenteEfeitos, nome: string): boolean {
  const def = definicaoEfeito(nome);
  return c.condicoes.some((q) =>
    def ? definicaoEfeito(q)?.id === def.id : semAcento(q) === semAcento(nome),
  );
}

export interface EfeitoAtivo {
  gravado: string;
  def: EfeitoDef | null;
  rodadas: number | null;
}

export function efeitosAtivos(c: CombatenteEfeitos): EfeitoAtivo[] {
  return c.condicoes.map((gravado) => ({
    gravado,
    def: definicaoEfeito(gravado),
    rodadas: rodadasDoEfeito(gravado),
  }));
}

// ---------------------------------------------------------------------------
// Modificadores agregados (a mecânica que o campo aplica de verdade)
// ---------------------------------------------------------------------------

export interface ModificadoresEfeitos {
  /** Penalidade de Defesa das condições (a mais severa, ≤ 0). */
  defesaPenalidade: number;
  /** Bônus de Defesa dos buffs (somam). */
  defesaBonus: number;
  defesaCorpo: number;
  defesaDistancia: number;
  ataque: number;
  ataqueCorpo: number;
  dano: number;
  danoCorpo: number;
  movimento: MecanicaEfeito["movimento"] | null;
  semAcoes: boolean;
  umaAcao: boolean;
  custoPmExtra: number;
  reducaoDano: number;
  acaoExtra: boolean;
  /** Nomes das condições que tiram as ações (para o log/HUD). */
  semAcoesPor: string[];
}

/** Modificadores explícitos anotados no nome: "+2 Def", "−1 ataque"… */
function modificadoresDoNome(gravado: string): MecanicaEfeito {
  const texto = gravado.replace(/−/g, "-");
  const pegar = (padrao: RegExp): number | undefined => {
    const m = texto.match(padrao);
    return m?.[1] ? Number(m[1]) : undefined;
  };
  const ataqueDano = pegar(/([+-]\d+)\s*(?:em\s*)?ataque\s*\/\s*dano/i);
  return {
    defesa: pegar(/([+-]\d+)\s*(?:na\s*)?(?:defesa|def)\b/i),
    ataque: ataqueDano ?? pegar(/([+-]\d+)\s*(?:em\s*)?(?:testes de\s*)?ataque\b/i),
    dano: ataqueDano ?? pegar(/([+-]\d+)\s*(?:em\s*)?(?:rolagens de\s*)?dano\b/i),
  };
}

const ORDEM_MOVIMENTO: Record<NonNullable<MecanicaEfeito["movimento"]>, number> = {
  zero: 0, um: 1, metade: 2, menos2: 3, mais6: 4,
};

/**
 * Agrega a mecânica de todos os efeitos ativos, incluindo os implicados
 * (agarrado conta desprevenido/imóvel etc.). Regra do livro: condições
 * com o mesmo efeito não se acumulam — nas penalidades de Defesa, ataque
 * e dano vale a mais severa; bônus de buffs diferentes somam. Caído
 * (±5) é cumulativo por regra expressa e entra separado.
 */
export function modificadoresEfeitos(c: CombatenteEfeitos): ModificadoresEfeitos {
  const mods: ModificadoresEfeitos = {
    defesaPenalidade: 0, defesaBonus: 0, defesaCorpo: 0, defesaDistancia: 0,
    ataque: 0, ataqueCorpo: 0, dano: 0, danoCorpo: 0,
    movimento: null, semAcoes: false, umaAcao: false,
    custoPmExtra: 0, reducaoDano: 0, acaoExtra: false, semAcoesPor: [],
  };
  let ataquePenalidade = 0;
  let ataqueBonus = 0;
  let danoPenalidade = 0;
  let danoBonus = 0;
  let ataqueCorpoPenalidade = 0;
  let ataqueCorpoBonus = 0;
  let danoCorpoBonus = 0;

  const visitados = new Set<string>();
  const aplicar = (def: EfeitoDef | null, gravado: string | null) => {
    const chave = def?.id ?? (gravado ? semAcento(gravado) : "");
    if (!chave || visitados.has(chave)) return;
    visitados.add(chave);
    const mec: MecanicaEfeito = { ...(def?.mecanica ?? {}) };
    if (gravado) {
      // Valor anotado no nome manda sobre o padrão do catálogo
      // ("Escudo da Fé (+4 Def)", "Fúria +3 (+3 ataque/dano corpo a corpo)").
      const doNome = modificadoresDoNome(gravado);
      if (doNome.defesa !== undefined) mec.defesa = doNome.defesa;
      if (doNome.ataque !== undefined) {
        if (/corpo a corpo/i.test(gravado) && mec.ataqueCorpo !== undefined) mec.ataqueCorpo = doNome.ataque;
        else mec.ataque = doNome.ataque;
      }
      if (doNome.dano !== undefined) {
        if (/corpo a corpo/i.test(gravado) && mec.danoCorpo !== undefined) mec.danoCorpo = doNome.dano;
        else mec.dano = doNome.dano;
      }
    }
    if (mec.defesa !== undefined) {
      if (mec.defesa < 0) mods.defesaPenalidade = Math.min(mods.defesaPenalidade, mec.defesa);
      else mods.defesaBonus += mec.defesa;
    }
    if (mec.defesaCorpo) mods.defesaCorpo += mec.defesaCorpo;
    if (mec.defesaDistancia) mods.defesaDistancia += mec.defesaDistancia;
    if (mec.ataque !== undefined) {
      if (mec.ataque < 0) ataquePenalidade = Math.min(ataquePenalidade, mec.ataque);
      else ataqueBonus += mec.ataque;
    }
    if (mec.ataqueCorpo !== undefined) {
      if (mec.ataqueCorpo < 0) ataqueCorpoPenalidade = Math.min(ataqueCorpoPenalidade, mec.ataqueCorpo);
      else ataqueCorpoBonus += mec.ataqueCorpo;
    }
    if (mec.dano !== undefined) {
      if (mec.dano < 0) danoPenalidade = Math.min(danoPenalidade, mec.dano);
      else danoBonus += mec.dano;
    }
    if (mec.danoCorpo) danoCorpoBonus += mec.danoCorpo;
    if (mec.movimento) {
      if (!mods.movimento || ORDEM_MOVIMENTO[mec.movimento] < ORDEM_MOVIMENTO[mods.movimento])
        mods.movimento = mec.movimento;
    }
    if (mec.semAcoes) {
      mods.semAcoes = true;
      if (def) mods.semAcoesPor.push(def.nome);
    }
    if (mec.umaAcao) mods.umaAcao = true;
    if (mec.custoPmExtra) mods.custoPmExtra += mec.custoPmExtra;
    if (mec.reducaoDano) mods.reducaoDano = Math.max(mods.reducaoDano, mec.reducaoDano);
    if (mec.acaoExtra) mods.acaoExtra = true;
    for (const implicada of mec.implica ?? []) {
      const defImplicada = definicaoEfeito(implicada);
      if (defImplicada) aplicar(defImplicada, null);
    }
  };

  for (const gravado of c.condicoes) aplicar(definicaoEfeito(gravado), gravado);
  mods.ataque = ataquePenalidade + ataqueBonus;
  mods.ataqueCorpo = ataqueCorpoPenalidade + ataqueCorpoBonus;
  mods.dano = danoPenalidade + danoBonus;
  mods.danoCorpo = danoCorpoBonus;
  return mods;
}

/** Deslocamento em quadros já com as condições/buffs de movimento. */
export function movimentoComEfeitos(c: CombatenteEfeitos): number {
  const { movimento } = modificadoresEfeitos(c);
  switch (movimento) {
    case "zero": return 0;
    case "um": return 1;
    case "metade": return Math.max(1, Math.floor(c.movimento / 2));
    case "menos2": return Math.max(1, c.movimento - 2);
    case "mais6": return c.movimento + 6;
    default: return c.movimento;
  }
}

/** Custo em PM de uma habilidade já com alquebrado/Tormenta (+1/+2). */
export function custoPmComEfeitos(c: CombatenteEfeitos, custoBase: number): number {
  if (custoBase <= 0) return custoBase;
  return custoBase + modificadoresEfeitos(c).custoPmExtra;
}

// ---------------------------------------------------------------------------
// Aplicar / remover (com escalonamento do livro)
// ---------------------------------------------------------------------------

export const LIMITE_EFEITOS = 16;

export interface ResultadoAplicarEfeito {
  gravado: string;
  escalonouDe?: string;
  jaEstava: boolean;
}

/**
 * Aplica um efeito pelo nome do catálogo (ou texto livre do mestre).
 * Reaplicar condição com escalonamento sobe o degrau (abalado →
 * apavorado, fraco → debilitado → inconsciente, fatigado → exausto…);
 * reaplicar o resto só renova a duração. Bênção e Perdição se anulam.
 */
export function aplicarEfeito(
  estado: { log: string[] },
  alvo: CombatenteEfeitos,
  nome: string,
  opcoes: { rodadas?: number | null; silencioso?: boolean } = {},
): ResultadoAplicarEfeito | null {
  const def = definicaoEfeito(nome);
  // Detalhe entre parênteses fica gravado ("Escudo da Fé (+4 Def)",
  // "Envenenado (1d12/rodada)"): é dele que o motor lê o valor fora do
  // padrão do catálogo e o dano recorrente do veneno.
  const comDetalhe = nome.split("·")[0]?.trim() ?? nome.trim();
  const rotulo = def
    ? comDetalhe.includes("(")
      ? comDetalhe
      : def.nome
    : nomeBaseEfeito(nome);
  if (!rotulo) return null;
  // Duração declarada na chamada manda; sem ela, vale a que já vem
  // escrita no nome ("Fraco · 3 rodadas" enviado pelo mestre/fonte).
  const rodadas = opcoes.rodadas ?? rodadasDoEfeito(nome);
  const sufixo = rodadas && rodadas > 0 ? ` · ${rodadas} rodada${rodadas > 1 ? "s" : ""}` : "";
  const gravadoNovo = `${rotulo}${sufixo}`;

  // Bênção anula Perdição e vice-versa.
  if (def && (def.id === "bencao" || def.id === "perdicao")) {
    const oposto = def.id === "bencao" ? "perdicao" : "bencao";
    const tinha = alvo.condicoes.some((q) => definicaoEfeito(q)?.id === oposto);
    if (tinha) {
      alvo.condicoes = alvo.condicoes.filter((q) => definicaoEfeito(q)?.id !== oposto);
      if (!opcoes.silencioso)
        estado.log.push(`✨ ${def.nome} anula ${oposto === "perdicao" ? "Perdição" : "Bênção"} em ${alvo.nome}.`);
    }
  }

  const existente = alvo.condicoes.find((q) =>
    def ? definicaoEfeito(q)?.id === def.id : semAcento(q) === semAcento(gravadoNovo),
  );
  if (existente) {
    const escalona = def?.mecanica.escalonaPara;
    if (escalona && !temEfeito(alvo, escalona)) {
      alvo.condicoes = alvo.condicoes.filter((q) => q !== existente);
      const resultado = aplicarEfeito(estado, alvo, escalona, { rodadas, silencioso: true });
      if (!opcoes.silencioso)
        estado.log.push(`⚠️ ${alvo.nome} já estava ${rotulo.toLowerCase()} e piora: agora está ${escalona}!`);
      return resultado ? { ...resultado, escalonouDe: rotulo, jaEstava: true } : null;
    }
    // Renova a duração sem duplicar.
    alvo.condicoes = alvo.condicoes.map((q) => (q === existente ? gravadoNovo : q));
    if (!opcoes.silencioso)
      estado.log.push(`✨ ${alvo.nome} continua sob efeito de ${rotulo}${sufixo ? ` (${rodadas} rodadas)` : ""} — renovado, não acumula.`);
    return { gravado: gravadoNovo, jaEstava: true };
  }
  if (alvo.condicoes.length >= LIMITE_EFEITOS) return null;
  alvo.condicoes.push(gravadoNovo);
  if (!opcoes.silencioso) {
    const icone = def?.categoria === "buff" ? "✨" : def?.categoria === "veneno" || def?.categoria === "doenca" ? "☠️" : "⚠️";
    estado.log.push(
      `${icone} ${alvo.nome} está sob efeito de ${rotulo}${sufixo ? ` por ${rodadas} rodada${(rodadas ?? 0) > 1 ? "s" : ""}` : " até o fim da cena"}${def ? `: ${def.descricao}` : "."}`,
    );
  }
  return { gravado: gravadoNovo, jaEstava: false };
}

/** Remove um efeito pelo nome gravado ou pelo nome do catálogo. */
export function removerEfeito(
  estado: { log: string[] },
  alvo: CombatenteEfeitos,
  nome: string,
  opcoes: { silencioso?: boolean } = {},
): boolean {
  const def = definicaoEfeito(nome);
  const antes = alvo.condicoes.length;
  alvo.condicoes = alvo.condicoes.filter((q) =>
    def ? definicaoEfeito(q)?.id !== def.id : semAcento(q) !== semAcento(nome),
  );
  const removeu = alvo.condicoes.length < antes;
  if (removeu && !opcoes.silencioso)
    estado.log.push(`✚ ${alvo.nome} não está mais sob efeito de ${def?.nome ?? nomeBaseEfeito(nome)}.`);
  return removeu;
}

/**
 * Início do turno do dono: decrementa durações em rodadas e remove o que
 * zerou. Devolve os nomes que expiraram (para o log/apresentação).
 */
export function expirarEfeitosRodada(
  estado: { log: string[] },
  c: CombatenteEfeitos,
): string[] {
  const expirados: string[] = [];
  c.condicoes = c.condicoes.flatMap((gravado) => {
    const rodadas = rodadasDoEfeito(gravado);
    if (rodadas === null) return [gravado];
    if (rodadas <= 1) {
      expirados.push(nomeBaseEfeito(gravado));
      return [];
    }
    return [gravado.replace(/(\d+)(\s*rodadas?\b)/i, `${rodadas - 1}$2`)];
  });
  for (const nome of expirados)
    estado.log.push(`⌛ ${nome} em ${c.nome} chegou ao fim (duração esgotada).`);
  return expirados;
}

/** Dano recorrente dos efeitos ativos (veneno com dados no nome manda). */
export function danosRecorrentes(
  c: CombatenteEfeitos,
): { nome: string; qtd: number; faces: number; tipoDano: string }[] {
  const danos: { nome: string; qtd: number; faces: number; tipoDano: string }[] = [];
  for (const gravado of c.condicoes) {
    const def = definicaoEfeito(gravado);
    // Em Chamas/Queimando já tem apresentação própria no campo.
    if (def?.id === "em-chamas") continue;
    const dadosNoNome = gravado.match(/(\d+)\s*d\s*(\d+)\s*(?:\/\s*rodada|por rodada)/i);
    if (dadosNoNome?.[1] && dadosNoNome[2]) {
      danos.push({
        nome: nomeBaseEfeito(gravado),
        qtd: Number(dadosNoNome[1]),
        faces: Number(dadosNoNome[2]),
        tipoDano: def?.mecanica.danoRodada?.tipoDano ?? "veneno",
      });
    } else if (def?.mecanica.danoRodada) {
      danos.push({ nome: def.nome, ...def.mecanica.danoRodada });
    }
  }
  return danos;
}

/** Resumo curto dos modificadores ativos, para HUD/ficha. */
export function resumoModificadores(c: CombatenteEfeitos): string[] {
  const m = modificadoresEfeitos(c);
  const partes: string[] = [];
  const defesa = m.defesaPenalidade + m.defesaBonus;
  if (defesa !== 0) partes.push(`Defesa ${defesa > 0 ? "+" : "−"}${Math.abs(defesa)}`);
  if (m.defesaCorpo) partes.push(`Defesa corpo a corpo ${m.defesaCorpo}`);
  if (m.defesaDistancia) partes.push(`Defesa à distância +${m.defesaDistancia}`);
  if (m.ataque) partes.push(`ataque ${m.ataque > 0 ? "+" : "−"}${Math.abs(m.ataque)}`);
  if (m.ataqueCorpo) partes.push(`ataque corpo a corpo ${m.ataqueCorpo > 0 ? "+" : "−"}${Math.abs(m.ataqueCorpo)}`);
  if (m.dano) partes.push(`dano ${m.dano > 0 ? "+" : "−"}${Math.abs(m.dano)}`);
  if (m.danoCorpo) partes.push(`dano corpo a corpo +${m.danoCorpo}`);
  if (m.movimento === "zero") partes.push("imóvel");
  else if (m.movimento === "um") partes.push("deslocamento 1 quadro");
  else if (m.movimento === "metade") partes.push("deslocamento pela metade");
  else if (m.movimento === "menos2") partes.push("deslocamento −2 quadros");
  else if (m.movimento === "mais6") partes.push("deslocamento +6 quadros");
  if (m.semAcoes) partes.push(`sem ações (${m.semAcoesPor.join(", ")})`);
  if (m.umaAcao) partes.push("só 1 ação por rodada");
  if (m.custoPmExtra) partes.push(`habilidades +${m.custoPmExtra} PM`);
  if (m.reducaoDano) partes.push(`redução de dano ${m.reducaoDano}`);
  if (m.acaoExtra) partes.push("ação extra por turno");
  return partes;
}
