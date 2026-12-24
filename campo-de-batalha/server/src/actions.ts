// Campo de Batalha — Mundo Aberto (pacote instalável).
//
// Programa genérico de combate tático para Tormenta 20 em mundo aberto:
// grade variada conforme a cena (até 100×100, 1 quadro = 1,5 m),
// cenários montáveis por local com tilesets, territórios e iluminação,
// trava de controle (o jogador só age com o personagem principal;
// aliados seguem aliadosAutocontrole; inimigos/neutros são do mestre),
// sprites chibi animados, retratos e cut-ins enviados pelo mestre,
// aliado caído/ajuda/descanso, contra-ataque, direção travada em
// 4 sentidos e faixa "⚔️ TURNO N". O banco nasce vazio: nenhum
// personagem, confronto ou histórico acompanha o pacote.
//
// Ações do mestre:
//   batalhaEncontro  — envia/substitui o confronto da cena (batalha/encontro)
//   batalhaEstado    — lê o estado atual (batalha/estado); estado null =
//                      campo vazio, sem confronto
//   batalhaResumo    — lê só o resultado, leve e sem artes/base64
//   batalhaSalvar    — grava o snapshot versionado depois de uma ação
//   batalhaDirecao   — gira um combatente (direção final do Esperar)
//   batalhaTrocarHeroi — troca o principal (ficha/artes do Painel) sem
//                      tocar cena, mapa, masmorra, posição nem vez
//   batalhaReiniciar — volta ao confronto inicial guardado
//   montarCenario    — gera o mapa de um cenário por tipo de local
//   gerarMasmorra    — gera masmorra procedural oculta (salas/portas/
//                      armadilhas/encontros/baús/chefão) com o grupo atual
//   encerrarCombate  — arquiva e limpa o campo
//   historico        — combates encerrados de quem instalou

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { gerarMasmorra as gerarMasmorraProcedural } from "./masmorra";

const inteiro = (min: number, max: number) => z.number().int().min(min).max(max);

/** Texto com teto que CORTA em vez de rejeitar: snapshot do jogador
 *  nunca falha na validação por uma linha/campo longo demais (foi o
 *  que já congelou um salvamento: log passou de 200 linhas e
 *  batalhaSalvar rejeitava antes do corte). */
const textoCortado = (max: number) =>
  z.string().transform((v) => v.slice(0, max));
/** Lista com teto que corta o excesso em vez de rejeitar. */
const listaCortada = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.array(item).transform((a) => a.slice(0, max));
/** Log: ficam só as últimas linhas, nunca rejeita por tamanho. */
const logSchema = z
  .array(textoCortado(600))
  .transform((a) => a.slice(-160))
  .default([]);

/**
 * Arte enviada como arquivo ($file) chega como base64 PURO, sem o
 * prefixo `data:image/...;base64,`. Gravado assim, o cliente usa o
 * texto como endereço relativo e sprite/retrato/cut-in quebram (erro
 * enviadas como arquivo). URL, data URL e caminho passam direto;
 * base64 reconhecido pela assinatura do formato ganha o prefixo na
 * entrada e na leitura do estado salvo — o combate em andamento se
 * corrige sozinho, sem remontar nem tocar em posição/PV/PM/log.
 */
function normalizarArteImagem(valor: string): string {
  const v = valor.trim();
  if (!v || /^(data:|blob:|https?:|\/|\.\/|\.\.\/)/i.test(v)) return v;
  const compacto = v.replace(/\s+/g, "");
  if (compacto.length < 100 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compacto)) return v;
  const mime = compacto.startsWith("UklGR")
    ? "image/webp"
    : compacto.startsWith("iVBOR")
      ? "image/png"
      : compacto.startsWith("/9j/")
        ? "image/jpeg"
        : compacto.startsWith("R0lGOD")
          ? "image/gif"
          : compacto.startsWith("Qk")
            ? "image/bmp"
            : compacto.slice(4, 18).includes("ZnR5cGF2aWY")
              ? "image/avif"
              : compacto.startsWith("PHN2Zy") || compacto.startsWith("PD94bW")
                ? "image/svg+xml"
                : null;
  return mime ? `data:${mime};base64,${compacto}` : v;
}

/** Campo de arte (retrato/spriteFolha/cutin): URL, data URL ou arquivo
 *  em base64 puro — sempre normalizado para algo que o navegador abre. */
const arteImagemSchema = (max: number) =>
  z
    .string()
    .max(max + 64)
    .transform(normalizarArteImagem)
    .default("");

export const cenarioEnum = z.enum([
  "vazio",
  "taverna",
  "floresta",
  "cripta",
  "rua",
  "estrada",
  "navio",
  "caverna",
  "templo",
  "pantano",
  "neve",
  "campo",
  "deserto",
  "praia",
  "ruinas",
]);
export type Cenario = z.infer<typeof cenarioEnum>;

export const CENARIO_NOMES: Record<Cenario, string> = {
  vazio: "Campo vazio",
  taverna: "Taverna",
  floresta: "Floresta",
  cripta: "Cripta / Masmorra",
  rua: "Rua / Cidade",
  estrada: "Estrada",
  navio: "Navio",
  caverna: "Caverna",
  templo: "Templo",
  pantano: "Pântano",
  neve: "Neve / Montanha",
  campo: "Campo aberto",
  deserto: "Deserto",
  praia: "Praia / Porto",
  ruinas: "Ruínas",
};

// Vínculo fonte → efeito: como uma habilidade, arma, magia, item,
// armadilha do cenário ou situação/ambiente APLICA um efeito do catálogo
// espontaneamente no jogo (o jogador nunca ativa efeito na mão; a Wiki
// de Efeitos é só consulta). Ex.: arma envenenada
// { efeito: "Envenenado (1d12/rodada)", gatilho: "acerto",
//   resistencia: "fort", cd: 15, rodadas: 3 }; magia Sono
// { efeito: "Inconsciente", gatilho: "uso", resistencia: "von", cd: 16 };
// armadilha de espinhos { efeito: "Sangrando", gatilho: "pisar",
// resistencia: "ref", cd: 15, dano: [1, 6, 0], tipoDano: "perfuração" }.
// efeito vazio = só o dano do vínculo (armadilha que só machuca);
// efeito começando com "−"/"-" REMOVE o efeito (antídoto, dissipar).
// Sem declarar, o campo também reconhece o vínculo pelo nome/descrição
// da fonte (flecha de fogo → Queimando, "aplica Enredado (Reflexos
// CD 15, 2 rodadas)", rótulo "Areia movediça" → Agarrado etc.).
const vinculoEfeitoSchema = z.object({
  efeito: textoCortado(80).default(""),
  // Quando dispara: ao acertar o golpe, só no crítico, ao usar a
  // habilidade/magia/item, ao pisar/entrar na casa ou no início do
  // turno de quem está na situação.
  gatilho: z
    .enum(["acerto", "critico", "uso", "pisar", "entrar", "inicio-turno"])
    .default("acerto"),
  // Teste de resistência do alvo para evitar (20 natural passa, 1 falha);
  // "nenhuma" = entra direto quando o gatilho cumpre.
  resistencia: z.enum(["nenhuma", "fort", "ref", "von"]).default("nenhuma"),
  // CD da resistência; null = padrão da fonte (habilidade.cd, senão 15).
  cd: inteiro(5, 40).nullable().default(null),
  // Duração em rodadas; null = até o fim da cena.
  rodadas: inteiro(1, 99).nullable().default(null),
  // Quem recebe: o alvo do golpe/uso, quem usa, os aliados de quem usa,
  // os inimigos de quem usa ou todos os presentes (situação/ambiente).
  alvo: z.enum(["alvo", "si", "aliados", "inimigos", "todos"]).default("alvo"),
  // Dano extra do próprio vínculo [quantidade, faces, bônus] — o da
  // armadilha, do ácido, da queda; null = sem dano próprio.
  dano: z
    .tuple([inteiro(0, 10), inteiro(2, 20), inteiro(-5, 30)])
    .nullable()
    .default(null),
  tipoDano: textoCortado(30).default(""),
});
const vinculosSchema = listaCortada(vinculoEfeitoSchema, 4).default([]);

// Ataque/efeito em ÁREA (Livro Básico, Alvos & Áreas, págs. 224–225):
// esfera/cilindro surgem num ponto do alcance e se estendem pelo raio;
// cone/linha surgem adjacentes a quem usa, na direção escolhida;
// quadrado/cubo afeta as casas escolhidas. Quem estiver na área é
// atingido — inclusive aliados e o próprio usuário (exceto cone/linha
// de alcance pessoal, que nascem adjacentes) — e parede interrompe a
// área. `tamanho` é em QUADROS (1 quadro = 1,5 m): raio da
// esfera/cilindro, comprimento do cone/linha, lado do quadrado.
// Ex.: Bola de Fogo { forma: "esfera", tamanho: 4, resistencia: "ref",
// metade: true } (6 m de raio, Reflexos reduz à metade); Relâmpago
// { forma: "linha", tamanho: 20, resistencia: "ref", metade: true }
// (30 m); sopro { forma: "cone", tamanho: 4, resistencia: "ref",
// metade: true }; bomba { forma: "esfera", tamanho: 2, ... } (3 m).
// Sem declarar, o campo reconhece pelo nome/descrição (Bola de Fogo,
// Relâmpago, Explosão de Chamas, sopro, bomba/granada, "esfera com 6m
// de raio", "cone de 6m", "linha de 30m", "quadrado de 9m de lado").
const areaSchema = z
  .object({
    forma: z.enum(["esfera", "cone", "linha", "quadrado", "cilindro"]),
    tamanho: inteiro(1, 30),
    // Teste de resistência de cada criatura na área; "nenhuma" = entra
    // direto. Quem passa sofre metade do dano (metade=true, o padrão
    // das magias de dano) ou nada (metade=false, resistência anula).
    resistencia: z.enum(["nenhuma", "fort", "ref", "von"]).default("ref"),
    // CD da resistência; null = padrão da fonte (habilidade.cd; arma/
    // item = 10 + Destreza de quem usa, como bomba/fogo alquímico).
    cd: inteiro(5, 40).nullable().default(null),
    metade: z.boolean().default(true),
    // Quem a área afeta: todos na área (regra geral do livro),
    // só inimigos ou só aliados (ex.: Sopro da Salvação cura aliados).
    alvos: z.enum(["todos", "inimigos", "aliados"]).default("todos"),
  })
  .nullable()
  .default(null);

const celulaSchema = z.object({
  x: inteiro(0, 99),
  y: inteiro(0, 99),
  rotulo: z.string().max(40).optional(),
  // Vínculos da casa (armadilha/perigo): disparam ao pisar/entrar.
  // Sem declarar, o rótulo manda ("Armadilha de espinhos", "Lava",
  // "Areia movediça", "Fumaça densa" ganham o vínculo conhecido).
  efeitos: vinculosSchema,
});

// Tile personalizado por casa, enviado pelo mestre (tileset do cenário):
// ex.: { x: 4, y: 7, tile: "mesa-redonda" } ou "arvore-grande", "sarcófago".
const tileSchema = z.object({
  x: inteiro(0, 99),
  y: inteiro(0, 99),
  tile: z.string().trim().min(1).max(40),
});

const armaSchema = z.object({
  nome: z.string().trim().min(1).max(60),
  // Descrição/regra especial da arma (ex.: flecha de fogo aplica
  // Queimando 🔥 ao acertar); aparece na ficha do combatente.
  descricao: textoCortado(240).default(""),
  // Chave opcional do catálogo de ícones pixel-art da HUD (ex.: "espada-longa",
  // "arco", "cajado-cristal"); sem ela, o campo escolhe pelo nome da arma.
  icone: z.string().max(40).default(""),
  ataque: inteiro(-10, 40),
  // [quantidade, faces, bônus] — ex.: 1d6+2 = [1, 6, 2]
  dano: z.tuple([inteiro(1, 10), inteiro(2, 20), inteiro(-5, 30)]),
  alcance: inteiro(1, 40),
  criticoMargem: inteiro(15, 20).default(20),
  criticoMult: inteiro(2, 4).default(2),
  // Efeitos que a arma aplica espontaneamente ao acertar/no crítico
  // (envenenada, sanguinária, derrubadora, magia de fogo...). Sem
  // declarar, nome/descrição reconhecidos também ligam (flecha de
  // fogo → Queimando, "aplica Envenenado (Fortitude CD 15)").
  efeitos: vinculosSchema,
  // Arma/magia empunhada em área (Bola de Fogo, Relâmpago, sopro):
  // mirar é escolher o centro/direção; todos na área rolam resistência.
  area: areaSchema,
});

const habilidadeSchema = z.object({
  id: z.string().trim().min(1).max(40),
  nome: z.string().trim().min(1).max(60),
  descricao: textoCortado(240).default(""),
  // Chave opcional do catálogo de ícones pixel-art da HUD (ex.: "misseis",
  // "bola-fogo", "cruz-cura"); sem ela, o campo escolhe pelo nome/efeito.
  icone: z.string().max(40).default(""),
  custoPm: inteiro(0, 20).default(0),
  // Execução genérica no campo (além das habilidades clássicas do original:
  // marca-da-presa, golpe-relampago, controlar-plantas, armadura-allihanna).
  efeito: z.enum(["texto", "ataque", "cura", "buff", "condicao"]).default("texto"),
  alcance: inteiro(0, 40).default(1), // em quadros; 0 = si mesmo
  ataque: inteiro(-10, 40).default(0),
  dano: z.tuple([inteiro(0, 10), inteiro(2, 20), inteiro(-5, 30)]).default([1, 6, 0]),
  condicao: textoCortado(60).default(""),
  // Efeitos que a habilidade/magia aplica espontaneamente ao usar ou
  // ao acertar (buff em si/aliados, condição no alvo com resistência e
  // duração). O campo `condicao` acima continua valendo como vínculo
  // legado de um efeito só; `efeitos` permite vários, cada um com
  // gatilho/resistência/CD/duração/alvo próprios. Sem declarar, nome e
  // descrição reconhecidos também ligam (Sono → Inconsciente com
  // Vontade, Bênção → buff nos aliados, Fúria → buff em si...).
  efeitos: vinculosSchema,
  // Magia/habilidade em área (esfera/cone/linha/quadrado/cilindro):
  // o jogador mira o centro ou a direção e a área pega quem estiver
  // nela, com resistência por criatura. Sem declarar, nome/descrição
  // conhecidos ligam (Bola de Fogo, Relâmpago, Explosão de Chamas,
  // Sopro da Salvação, "cone de 6m"...).
  area: areaSchema,
  bonusDefesa: inteiro(0, 10).default(0),
  cd: inteiro(5, 40).default(14),
  // Habilidade especial: apresentação estilo Grand Chase/Elsword — cut-in
  // do personagem entrando pelo canto da tela + flash ao atacar. Sem
  // marcar, habilidades com custo em PM do principal/aliados já ganham
  // cut-in; marque especial para forçar (inclusive em inimigo especial).
  especial: z.boolean().default(false),
  // Arte de cut-in desta habilidade (URL, data URL ou arquivo/base64): o personagem
  // lançando o ataque. Sem ela, vale o cutin do combatente ou o retrato
  // do painel ampliado com efeito de energia.
  cutin: arteImagemSchema(400000),
  // Referência (hash) da arte já guardada no servidor: quando o cliente
  // reenvia o snapshot sem a arte (cutin vazio + cutinRef), o servidor
  // preserva a arte atual — nada de reenviar base64 a cada ação.
  cutinRef: textoCortado(80).default(""),
});

// Folha de sprites animados do token (chibi em cel clássico estilo Record of Lodoss War): linhas/quadros de
// cada animação. Padrão do campo: 4 colunas × 5 linhas, 4 quadros por
// animação, linhas idle/andando/ataque/golpeado/caído nesta ordem.
const spriteAnimacoesSchema = (
  padrao: [number, number, number, number, number],
  min: number,
  max: number,
) =>
  z
    .object({
      idle: inteiro(min, max).default(padrao[0]),
      andando: inteiro(min, max).default(padrao[1]),
      ataque: inteiro(min, max).default(padrao[2]),
      golpeado: inteiro(min, max).default(padrao[3]),
      caido: inteiro(min, max).default(padrao[4]),
    })
    .default({
      idle: padrao[0],
      andando: padrao[1],
      ataque: padrao[2],
      golpeado: padrao[3],
      caido: padrao[4],
    });

// Pegada em quadros por categoria de tamanho (Tabela 1-21 do Livro
// Básico): grande 3 m = 2×2, enorme 4,5 m = 3×3, colossal 9 m = 6×6.
const PEGADA_TAMANHO = {
  minusculo: 1, pequeno: 1, medio: 1, grande: 2, enorme: 3, colossal: 6,
} as const;

const combatenteBase = {
  nome: z.string().trim().min(1).max(60),
  icone: z.string().max(8).default("👹"),
  // TRAVA DE CONTROLE: "heroi" é SOMENTE o personagem principal do jogador
  // (único controlável na tela). Aliados, neutros e inimigos são do mestre:
  // o jogador só inspeciona, e eles agem sozinhos na vez deles.
  lado: z.enum(["heroi", "inimigo", "aliado", "neutro"]),
  // Posições valem em qualquer grade até 100×100.
  x: inteiro(0, 99),
  y: inteiro(0, 99),
  // PV pode ficar NEGATIVO (Livro Básico, Ferimentos & Morte): 0 ou menos
  // = inconsciente e sangrando; morre em –10 ou –metade dos PV máximos
  // (o mais baixo). O selo/cartão mostram o valor negativo.
  pv: inteiro(-500, 999),
  pvMax: inteiro(1, 999).optional(),
  pm: inteiro(0, 99).default(0),
  pmMax: inteiro(0, 99).optional(),
  defesa: inteiro(0, 50),
  movimento: inteiro(1, 20).default(6),
  iniciativa: inteiro(-10, 60).default(0),
  fort: inteiro(-10, 40).default(0),
  ref: inteiro(-10, 40).default(0),
  von: inteiro(-10, 40).default(0),
  classe: textoCortado(120).default(""),
  // Armadura/roupa vestida (ex.: "Brunea de escamas", "Manto roxo",
  // "Colete de couro"): aparece na ficha com ícone pixel-art condizente.
  armadura: textoCortado(80).default(""),
  nivel: inteiro(1, 30).default(1),
  atributos: z
    .object({
      for: inteiro(-10, 20).default(0),
      des: inteiro(-10, 20).default(0),
      con: inteiro(-10, 20).default(0),
      int: inteiro(-10, 20).default(0),
      sab: inteiro(-10, 20).default(0),
      car: inteiro(-10, 20).default(0),
    })
    .default({ for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 }),
  pericias: textoCortado(600).default(""),
  // Efeitos ativos pelo NOME do catálogo do Livro Básico (condições
  // págs. 394–395, buffs/debuffs de magia, venenos, doenças, perigos):
  // "Fraco", "Bênção", "Escudo da Fé (+2 Def)", "Envenenado (1d12/rodada
  // · 3 rodadas)". O campo aplica a mecânica sozinho (Defesa, ataque,
  // dano, deslocamento, ações, custo em PM, dano por rodada,
  // escalonamento abalado→apavorado etc.). O jogador NÃO ativa efeito
  // na mão: entra espontaneamente pelo jogo/mestre, em combate ou fora
  // dele; na tela há só a Wiki de Efeitos, de consulta.
  condicoes: listaCortada(textoCortado(80), 16).default([]),
  armas: z.array(armaSchema).min(1).transform((a) => a.slice(0, 4)),
  armaAtual: inteiro(0, 3).default(0),
  habilidades: listaCortada(habilidadeSchema, 12).default([]),
  comportamento: z.enum(["normal", "fugir"]).default("normal"),
  // Token personalizado: tipo de desenho (guerreiro, mago, arqueiro, ladino,
  // clerigo, elfo, anao, goblin, ogro, orc, esqueleto, lobo, dragao...) e
  // aparência condizente com raça/classe/equipamento. O token sobre a grade
  // é um sprite animado chibi em cel clássico estilo Record of Lodoss War (idle, andando, ataque, golpeado e
  // caído): envie spriteFolha (URL, data URL ou arquivo/base64 de PNG/WebP; fundo sólido é removido na tela)
  // com a folha do participante; sem ela, o campo usa a folha conhecida
  // (biblioteca genérica: goblins/esqueletos/cultista de Tenebra) ou deriva um chibi de tipo/raça/classe/aparência.
  // O retrato (URL, data URL ou arquivo/base64) continua sendo a arte grande da HUD, da
  // linha do tempo e do cut-in — não é mais o token.
  // Categoria de tamanho (Livro Básico, Tabela 1-21): minusculo/
  // pequeno/medio ocupam 1×1 quadro, grande 2×2 (3 m), enorme 3×3
  // (4,5 m) e colossal 6×6 (9 m). A pegada inteira conta para
  // colisão, movimento, alcance (alcance natural = espaço ocupado),
  // ataques em área e o sprite preenche a área ocupada. x/y é o
  // canto superior esquerdo da pegada. null = médio, salvo
  // reconhecimento pelo nome/classe (ogro=grande, gigante=enorme,
  // dragão/colosso=colossal...); declare para mandar na categoria.
  tamanho: z
    .enum(["minusculo", "pequeno", "medio", "grande", "enorme", "colossal"])
    .nullable()
    .default(null),
  tokenTipo: textoCortado(40).default(""),
  aparencia: textoCortado(240).default(""),
  retrato: arteImagemSchema(400000),
  spriteFolha: arteImagemSchema(2500000),
  // Referências (hash) das artes já guardadas: snapshot do jogador vem
  // com retrato/spriteFolha/cutin vazios + *Ref e o servidor preserva as
  // artes atuais do mesmo combatente (payload leve a cada ação).
  retratoRef: textoCortado(80).default(""),
  spriteFolhaRef: textoCortado(80).default(""),
  cutinRef: textoCortado(80).default(""),
  spriteColunas: inteiro(1, 16).default(4),
  spriteLinhas: inteiro(1, 16).default(5),
  spriteQuadros: spriteAnimacoesSchema([4, 4, 4, 4, 4], 1, 16),
  spriteLinhasAnimacao: spriteAnimacoesSchema([0, 1, 2, 3, 4], 0, 15),
  spriteDirecaoPadrao: z.enum(["direita", "esquerda"]).default("direita"),
  // Arte de cut-in de habilidade especial (URL, data URL ou arquivo/base64): o personagem
  // lançando o ataque, exibida grande no canto da tela com flash. Uma
  // habilidade pode trazer a sua própria em habilidade.cutin (prioridade).
  cutin: arteImagemSchema(400000),
  // Presença na cena: presente, escondido ou fora (fugiu/caiu/teleportou).
  situacao: z.enum(["presente", "escondido", "fora"]).default("presente"),
  // Sala da masmorra onde o participante nasceu ("" fora de masmorra):
  // inimigo/neutro de sala ainda não revelada fica DORMENTE — fora do
  // turno, sem token na tela e sem ser alvo — até a porta abrir ou o
  // grupo entrar na sala.
  salaId: textoCortado(40).default(""),
  moveu: z.boolean().default(false),
  agiu: z.boolean().default(false),
  // Legado do contador antigo de caído (3 turnos): mantido só para estado
  // salvo antigo continuar legível; a regra atual é vital/sangrando.
  caidoTurnos: inteiro(0, 9).default(0),
  marcaAlvoId: z.string().max(60).nullable().default(null),
  // --- Aliados caídos / ajuda / descanso (Livro Básico Jogo do Ano) ---
  // Estado vital: consciente (PV ≥ 1, pode estar com a condição Caído, no
  // chão), sangrando (PV ≤ 0, inconsciente, teste de Constituição CD 15 no
  // início do turno dele), estabilizado (PV ≤ 0, inconsciente, sem sangrar),
  // morto (PV no limiar de morte) ou fora (inimigo/NPC fora de combate,
  // como antes). Padrão "consciente" mantém estado salvo antigo válido; o
  // cliente normaliza quem já estiver com PV ≤ 0.
  vital: z
    .enum(["consciente", "sangrando", "estabilizado", "morto", "fora"])
    .default("consciente"),
  // Sangramento completo (PV negativo, testes, Primeiros Socorros): padrão
  // null = automático (principal/aliados sim; inimigos/neutros não, seguem
  // fora de combate). O mestre marca true num NPC/inimigo importante que
  // deva sangrar igual, ou false num aliado que só deva sair de combate.
  sangraCompleto: z.boolean().nullable().default(null),
  // Perícia Cura para Primeiros Socorros / Tratamento / Cuidados
  // Prolongados: bônus total da ficha quando o mestre o envia; sem ele, o
  // campo calcula metade do nível + Sabedoria (+ treinamento se treinado)
  // ou lê "Cura +N" do texto de perícias. Sem maleta de medicamentos, −5.
  curaBonus: inteiro(-10, 40).nullable().default(null),
  curaTreinada: z.boolean().default(false),
  maletaMedicamentos: z.boolean().default(false),
  // Efeito contínuo tratável (veneno/doença): nome e CD do efeito para o
  // Tratamento (ação completa, Cura contra a CD, +5 no próximo Fortitude).
  efeitoContinuoNome: textoCortado(80).default(""),
  efeitoContinuoCd: inteiro(5, 40).nullable().default(null),
  tratamentoBonusFort: inteiro(0, 10).default(0),
  // Quem está carregando/protegendo este aliado inconsciente (arrastar).
  carregadoPorId: z.string().max(60).nullable().default(null),
  // --- Direção do sprite + contra-ataque (reação) ---
  // Para onde o sprite está olhando (SÓ 4 sentidos: norte, sul, leste,
  // oeste), salvo no estado: só vira com ação de verdade (a cada passo
  // do movimento, ao atacar/ajudar/interagir/ser atacado e na
  // direção final do Esperar — e TRAVA assim nos turnos seguintes, até
  // o próprio personagem agir de novo, inclusive ao reabrir o campo.
  // null só nasce em quem nunca teve direção e vira o padrão do lado
  // (herói/aliado leste, inimigo oeste) ao ler/gravar; snapshot ou
  // reenvio com null nunca apaga uma direção já travada. O mestre pode
  // enviar a
  // direção inicial de cada participante no encontro. Diagonais antigas
  // (nordeste etc.) ainda são aceitas na entrada e migram para o
  // cardinal ao ler/gravar (normalizarDirecoes).
  direcao: z
    .enum(["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"])
    .nullable()
    .default(null),
  // Contra-ataque como reação (regra da casa): oponente adjacente que erra
  // ataque corpo a corpo, ou sai da adjacência se movendo, pode levar um
  // ataque básico corpo a corpo de quem gasta a reação — 1× por rodada,
  // renova no início do turno de quem reage. reacoesUsadas é o gasto na
  // rodada atual; reacoesExtras soma ao limite quando um poder/magia
  // concede contra-ataques extras (envie o total; habilidade/condição que
  // declare "contra-ataque extra"/"+1 reação" também é reconhecida).
  reacoesUsadas: inteiro(0, 9).default(0),
  reacoesExtras: inteiro(0, 9).default(0),
};

const combatenteSchema = z.object({
  id: z.string().trim().min(1).max(60),
  ...combatenteBase,
  pvMax: inteiro(1, 999),
  pmMax: inteiro(0, 99),
});
const combatenteEntradaSchema = z.object({
  id: z.string().trim().min(1).max(60).optional(),
  ...combatenteBase,
});

const mapaSchema = z.object({
  // Grade tática configurável por confronto: ATÉ 100×100 quadros
  // (1 quadro = 1,5 m), com tamanho VARIADO conforme a cena — nunca
  // sempre 100×100 nem sempre o mesmo tamanho. Os defaults aqui são só
  // reserva para estado salvo antigo; encontro/cenário novo sem
  // largura/altura passa pela escolha automática (escolherTamanhoGrade).
  largura: inteiro(8, 100).default(30),
  altura: inteiro(6, 100).default(20),
  paredes: listaCortada(celulaSchema, 10000).default([]),
  cobertura: listaCortada(celulaSchema, 6000).default([]),
  dificil: listaCortada(celulaSchema, 10000).default([]),
  elevacao: listaCortada(
    celulaSchema.extend({ nivel: inteiro(1, 3) }),
    10000,
  ).default([]),
  perigo: listaCortada(celulaSchema, 4000).default([]),
  agua: listaCortada(celulaSchema, 6000).default([]),
  objetos: listaCortada(celulaSchema, 6000).default([]),
  // Terrenos livres rotulados que o autotile conecta casa a casa:
  // caminho/estrada/trilha, calçada/praça, tapete, passarela/píer,
  // ponte sobre o rio, margem arenosa, areia molhada, neve pisada.
  // Sem esta lista o rótulo se perdia e rio/estrada viravam quadrados.
  terrenos: listaCortada(celulaSchema, 10000).default([]),
  // Tiles personalizados por casa (sobrepõem o tileset do cenário).
  tiles: listaCortada(tileSchema, 10000).default([]),
  rotulos: listaCortada(
    z.object({ x: inteiro(0, 99), y: inteiro(0, 99), texto: textoCortado(40) }),
    200,
  ).default([]),
});
export type Mapa = z.infer<typeof mapaSchema>;

// Mapa próprio enviado pelo mestre: largura/altura OPCIONAIS. Sem elas, o
// campo escolhe o tamanho pela cena (variado, até 100×100) garantindo
// cobrir todas as casas e posições enviadas; com elas, respeita o tamanho
// explícito até 100×100.
const mapaEntradaSchema = mapaSchema.extend({
  largura: inteiro(8, 100).optional(),
  altura: inteiro(6, 100).optional(),
});

const itemSchema = z.object({
  id: z.string().trim().min(1).max(40),
  nome: z.string().trim().min(1).max(60),
  quantidade: inteiro(0, 99),
  descricao: textoCortado(240).default(""),
  // Chave opcional do catálogo de ícones pixel-art da HUD (ex.: "flor-cura",
  // "pocao-azul", "chave"); sem ela, o campo escolhe pelo nome/efeito.
  icone: z.string().max(40).default(""),
  efeito: z.enum(["cura", "dano", "buff", "texto"]).default("texto"),
  dados: z.tuple([inteiro(0, 10), inteiro(2, 20), inteiro(-5, 30)]).default([2, 6, 0]),
  alcance: inteiro(0, 40).default(1),
  condicao: textoCortado(80).default(""),
  // Efeitos que o item aplica ao usar (poção de buff, frasco de veneno,
  // antídoto que remove Envenenado com efeito "−Envenenado"...).
  // `condicao` continua valendo como vínculo legado de um efeito só.
  efeitos: vinculosSchema,
  // Item em área (bomba/granada: esfera de 3 m de raio, Reflexos
  // CD 10+Des reduz à metade). Sem declarar, bomba/granada ligam.
  area: areaSchema,
});

// Situação/ambiente da cena que aplica efeito espontaneamente em quem
// está nela: fumaça densa, área de Tormenta, frio/calor extremo,
// escuridão total, gás venenoso, doença no ar... O campo também deriva
// situação de luz="escuridao" e de clima que cite fumaça/tormenta/frio
// ou calor extremo; declare aqui o que for próprio da cena.
const situacaoSchema = z.object({
  nome: z.string().trim().min(1).max(60),
  descricao: textoCortado(240).default(""),
  efeitos: vinculosSchema,
});

// Tela de descanso: quando o grupo para para descansar (fora de
// combate ou após encerrar), o campo abre uma cena animada pequena em
// cel clássico estilo Record of Lodoss War — só os personagens
// PRESENTES na cena, descansando/cozinhando/conversando/dormindo ao
// redor da fogueira, da mesa ou das camas, conforme local, hora,
// clima e estado de cada um. O mestre declara aqui o que está
// rolando no chat (local/tipo/hora/clima e a atividade de cada um);
// sem declarar atividade, a tela deduz do estado (ferido deitado,
// cuidador ao lado, guarda acordado à noite, cozinheiro na fogueira
// ou na mesa...). ativa=false = descanso encerrado pelo jogador na
// tela (o mestre lê em batalhaResumo e segue a história no chat).
const atividadeDescansoSchema = z.object({
  // id do combatente presente (ou nome, se o id não for conhecido).
  combatenteId: textoCortado(60).default(""),
  nome: textoCortado(60).default(""),
  atividade: z
    .enum([
      "descansando", "dormindo", "cozinhando", "conversando", "guarda",
      "cuidando", "comendo", "lendo", "meditando", "afiando", "tocando",
      "ferido",
    ])
    .default("descansando"),
  // Detalhe do chat exibido no rótulo (ex.: "mexendo o ensopado",
  // "contando do dragão", "primeiro turno da guarda").
  detalhe: textoCortado(80).default(""),
});
const descansoCenaSchema = z.object({
  ativa: z.boolean().default(true),
  // Onde estão parando (acampamento na clareira, quarto da estalagem,
  // mesa da taverna, convés...). Vazio = vale descansoLocal/cena.
  local: textoCortado(120).default(""),
  // Tipo do lugar da cena animada; "auto" deduz de local/cenário.
  tipo: z
    .enum([
      "auto", "acampamento", "estalagem", "quarto", "taverna", "navio",
      "templo", "caverna", "ruinas", "outro",
    ])
    .default("auto"),
  // Hora do descanso; "auto" deduz de cena/descrição/clima/luz.
  hora: z
    .enum(["auto", "amanhecer", "dia", "tarde", "entardecer", "noite", "madrugada"])
    .default("auto"),
  // Clima do momento (chuva, neve, vento, céu limpo...); vazio = clima
  // da cena. A animação mostra chuva/neve/vento/Tormenta conforme o texto.
  clima: textoCortado(80).default(""),
  // O que está rolando no chat, em uma frase (ex.: "param para comer e
  // conversar depois da fuga; o ferido dorme perto do fogo").
  descricao: textoCortado(300).default(""),
  atividades: listaCortada(atividadeDescansoSchema, 30).default([]),
});

// Masmorra procedural (mecânica de exploração): mapa de tamanho
// variável com várias salas ligadas por corredores, portas comuns/
// trancadas/secretas, armadilhas escondidas (casas de perigo com
// vínculo ao pisar), encontros dormentes por sala, baús de tesouro e
// chefão na sala do fundo. O conteúdo nasce OCULTO: névoa de guerra
// sobre o não explorado (explorado), sala só revela ao abrir a porta
// ou entrar, armadilha só aparece ao disparar ou ser detectada no
// Procurar (detectadas) e monstro de sala não revelada não entra no
// turno nem aparece na tela. Vitória = chefão derrotado sem inimigo
// revelado de pé; entre combates vale exploração livre (grupo segue o
// principal). Gerada por gerarMasmorra ou batalhaEncontro com
// masmorra: { tamanho, tema, nivel }.
const salaMasmorraSchema = z.object({
  id: textoCortado(40),
  nome: textoCortado(60).default("Sala"),
  tipo: z
    .enum(["entrada", "combate", "armadilha", "tesouro", "descanso", "chefao", "vazia"])
    .default("combate"),
  x: inteiro(0, 99), y: inteiro(0, 99),
  largura: inteiro(1, 40), altura: inteiro(1, 40),
  revelada: z.boolean().default(false),
  limpa: z.boolean().default(false),
});
const portaMasmorraSchema = z.object({
  id: textoCortado(40),
  x: inteiro(0, 99), y: inteiro(0, 99),
  // Sala além da porta: abrir revela a sala e acorda os monstros dela.
  salaId: textoCortado(40).default(""),
  aberta: z.boolean().default(false),
  trancada: z.boolean().default(false),
  // CD de Ladinagem para destrancar (arrombar com Força é CD + 2).
  cd: inteiro(5, 40).default(15),
  // Porta secreta: parede comum até o Procurar descobrir.
  secreta: z.boolean().default(false),
  descoberta: z.boolean().default(false),
});
const bauMasmorraSchema = z.object({
  id: textoCortado(40),
  x: inteiro(0, 99), y: inteiro(0, 99),
  salaId: textoCortado(40).default(""),
  aberto: z.boolean().default(false),
  trancado: z.boolean().default(false),
  cd: inteiro(5, 40).default(15),
  // Armadilha da tampa ("" = sem): dispara ao abrir sem desarmar.
  armadilha: textoCortado(60).default(""),
  armadilhaDetectada: z.boolean().default(false),
  armadilhaDesarmada: z.boolean().default(false),
  // Tesouro em texto (o mestre lê no resumo e atualiza o Painel) e os
  // itens que entram na bolsa do grupo ao abrir.
  tesouro: listaCortada(textoCortado(80), 8).default([]),
  itens: listaCortada(itemSchema, 6).default([]),
});
const masmorraSchema = z.object({
  ativa: z.boolean().default(true),
  nome: textoCortado(80).default("Masmorra"),
  tema: z.enum(["cripta", "caverna", "ruinas", "templo"]).default("cripta"),
  tamanho: z.enum(["pequena", "media", "grande", "enorme"]).default("media"),
  nivel: inteiro(1, 20).default(1),
  seed: inteiro(0, 999999999).default(0),
  salas: listaCortada(salaMasmorraSchema, 40).default([]),
  portas: listaCortada(portaMasmorraSchema, 60).default([]),
  baus: listaCortada(bauMasmorraSchema, 30).default([]),
  // Casas já vistas pelo grupo ("x,y"): névoa de guerra fora daqui;
  // casa explorada fora da vista atual fica em memória escurecida.
  explorado: listaCortada(textoCortado(10), 10000).default([]),
  // Armadilhas detectadas no Procurar ("x,y"): passam a aparecer.
  detectadas: listaCortada(textoCortado(10), 200).default([]),
  chefaoId: textoCortado(60).nullable().default(null),
  concluida: z.boolean().default(false),
});
export type Masmorra = z.infer<typeof masmorraSchema>;

const estadoSchema = z.object({
  cena: z.string().trim().min(1).max(120),
  descricao: textoCortado(1200).default(""),
  cenario: cenarioEnum.default("vazio"),
  luz: z.enum(["clara", "fraca", "escuridao"]).default("clara"),
  rodada: inteiro(1, 999),
  turnoIndice: inteiro(0, 99),
  ordem: z.array(textoCortado(60)).min(1).transform((a) => a.slice(0, 30)),
  combatentes: z.array(combatenteSchema).min(1).transform((a) => a.slice(0, 30)),
  mapa: mapaSchema,
  itens: listaCortada(itemSchema, 20).default([]),
  log: logSchema,
  naoLetal: z.boolean().default(false),
  // Configuração persistida: aliados em autocontrole (mestre, com cadeado)
  // ou controlados pelo jogador na tela nos turnos deles.
  aliadosAutocontrole: z.boolean().default(true),
  clima: textoCortado(80).default(""),
  // Situações/ambiente da cena com efeitos ligados (fumaça, Tormenta,
  // frio extremo...): entram espontaneamente em quem está na cena e
  // cobram resistência no início do turno quando o vínculo pede.
  situacoes: listaCortada(situacaoSchema, 8).default([]),
  // Casas de armadilha já disparadas ("x,y"): armadilha de uso único
  // não dispara de novo ao pisar outra vez; perigo contínuo (lava,
  // areia movediça, fumaça) não entra aqui e segue valendo.
  armadilhasDisparadas: listaCortada(textoCortado(10), 400).default([]),
  encerrado: textoCortado(200).nullable().default(null),
  // Descanso (noite de 8h, só fora de combate): condição que o mestre
  // define para o lugar (a tela pode trocar ao descansar) e o resultado do
  // último descanso, para o mestre ler em batalhaEstado e atualizar o
  // Painel de Personagens (PV/PM antes → depois de cada um).
  descansoCondicao: z
    .enum(["ruim", "normal", "confortavel", "luxuosa"])
    .default("normal"),
  // Local onde a cena permite dormir, definido pelo mestre (estalagem,
  // quarto, acampamento seguro...). Vazio = sem local: fora de combate o
  // descanso só libera com item de dormir na bolsa (saco de dormir,
  // barraca, rede — reutilizável, não consome). Em combate nunca há
  // opção de descansar: descanso é noite de pelo menos 8h.
  descansoLocal: textoCortado(120).default(""),
  // Cena de descanso declarada pelo mestre (tela animada Lodoss com os
  // presentes ao redor da fogueira/mesa/camas). ativa=true abre a tela
  // e conta como fora de combate para o descanso de 8h; o jogador
  // encerra na tela (ativa=false) e o mestre lê em batalhaResumo.
  // null = sem cena de descanso declarada (estado antigo continua
  // válido; após encerrar o combate o botão Descanso abre a mesma
  // tela deduzida de cenário/local/hora/clima/estado do grupo).
  descansoCena: descansoCenaSchema.nullable().default(null),
  // Masmorra procedural ativa (salas ocultas, portas, baús, chefão,
  // névoa de guerra). null = cena comum, sem mecânica de masmorra;
  // estado salvo antigo continua válido.
  masmorra: masmorraSchema.nullable().default(null),
  ultimoDescanso: z
    .object({
      condicao: z.enum(["ruim", "normal", "confortavel", "luxuosa"]),
      interrompido: z.boolean().default(false),
      cuidadosProlongados: z.boolean().default(false),
      cuidadorNome: z.string().max(60).default(""),
      // Onde dormiram: local do mestre e/ou item de dormir usado.
      local: z.string().max(120).default(""),
      item: z.string().max(60).default(""),
      quando: z.string().max(40).default(""),
      resultados: z
        .array(
          z.object({
            id: z.string().max(60),
            nome: z.string().max(60),
            pvAntes: inteiro(-500, 999),
            pvDepois: inteiro(-500, 999),
            pmAntes: inteiro(0, 99),
            pmDepois: inteiro(0, 99),
            recuperacao: inteiro(0, 999),
            cuidadosExtra: inteiro(0, 999).default(0),
          }),
        )
        .transform((a) => a.slice(0, 30))
        .default([]),
    })
    .nullable()
    .default(null),
  versao: inteiro(0, 999999999),
  atualizadoEm: textoCortado(40),
  // Geração do confronto: sobe a cada encontro/reinício do mestre.
  // Snapshot do jogador da MESMA geração é sempre aceito (rebased na
  // versão atual), mesmo se ações do mestre subiram a versão no meio —
  // o progresso jogado na tela nunca é descartado por versão atrasada.
  // Geração antiga = confronto substituído: aí sim nada é gravado.
  geracao: inteiro(0, 999999999).default(0),
  // Sequência do cliente: sobe a cada salvar da tela; permite saber se
  // um backup local é mais novo que o estado do servidor.
  clienteSeq: inteiro(0, 999999999).default(0),
});

type Estado = z.infer<typeof estadoSchema>;
type Combatente = z.infer<typeof combatenteSchema>;

// ---------------------------------------------------------------------------
// Cenários montáveis por local (acréscimo do mundo aberto sobre a cópia):
// gera o mapa no tamanho da cena (variado, até 100×100) no mesmo formato
// do original — paredes/obstáculos que bloqueiam movimento e visão,
// cobertura +4, terreno difícil custa 2, elevação +1 ataque/+2 dano/+1
// alcance à distância, perigo, água e objetos interativos próprios de
// cada lugar — com a iluminação do local.
// ---------------------------------------------------------------------------

// Referência de densidade dos layouts (30×20 = 1×), NÃO tamanho padrão:
// a grade de cada confronto varia conforme a cena (escolherTamanhoGrade),
// de ambiente fechado pequeno até 100×100 só em batalha enorme. Os layouts
// são montados por fração do tamanho, com densidade proporcional à área,
// para o cenário continuar legível em qualquer grade.
const W_PADRAO = 30;
const H_PADRAO = 20;

const CENARIO_LUZ: Partial<Record<Cenario, Estado["luz"]>> = {
  cripta: "escuridao",
  caverna: "escuridao",
  pantano: "fraca",
  taverna: "fraca",
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Tamanho VARIADO do mapa (regra do jogador): a grade é ATÉ 100×100, nunca
// sempre 100×100 nem sempre o mesmo tamanho. Sem largura/altura explícitas,
// o tamanho nasce da situação — tipo de lugar, palavras da cena, nº de
// participantes, alcance das armas/magias e deslocamento — pequeno o
// bastante para abrir rápido e ler no celular, grande o bastante para
// manobra, cobertura e fuga:
//   ambiente fechado pequeno (quarto, cela, beco, convés pequeno)
//     ~16×12 a 20×14
//   taverna/casa/câmara/cripta ~24×16 a 30×20
//   rua/estrada/floresta/ruínas/praia ~30×20 a 40×26
//   campo aberto/pântano/neve/deserto (ainda mais com atiradores ou
//     muitos participantes) ~36×24 até 60×40
//   batalha enorme (cerco, exército, criatura colossal, perseguição
//     longa) 70×50 até 100×100, só quando a cena pede
// Tamanho explícito do mestre/jogador é respeitado até 100×100.
// ---------------------------------------------------------------------------

const ESCADA_GRADE: readonly (readonly [number, number])[] = [
  [16, 12], [18, 13], [20, 14], [24, 16], [26, 18], [28, 18], [30, 20],
  [34, 22], [36, 24], [40, 26], [44, 30], [48, 32], [52, 36], [60, 40],
  [70, 50], [80, 60], [90, 72], [100, 100],
];

// Faixa [mín, máx] na escada por cenário, antes dos ajustes da cena.
const FAIXA_CENARIO: Record<Cenario, readonly [number, number]> = {
  vazio: [3, 6],
  taverna: [3, 6],
  cripta: [3, 6],
  navio: [2, 5],
  templo: [5, 8],
  caverna: [5, 8],
  rua: [6, 9],
  estrada: [6, 9],
  floresta: [6, 9],
  ruinas: [6, 9],
  praia: [6, 9],
  campo: [8, 11],
  pantano: [8, 11],
  neve: [8, 11],
  deserto: [8, 11],
};

const CENARIOS_FECHADOS: ReadonlySet<Cenario> = new Set([
  "vazio", "taverna", "cripta", "navio", "templo",
]);
const CENARIOS_ABERTOS: ReadonlySet<Cenario> = new Set([
  "campo", "pantano", "neve", "deserto",
]);

export interface TamanhoGrade {
  largura: number;
  altura: number;
  automatico: boolean;
  rotulo: "Pequeno" | "Médio" | "Grande" | "Enorme";
  motivo: string;
}

function rotuloGrade(largura: number, altura: number): TamanhoGrade["rotulo"] {
  if (largura <= 20 && altura <= 14) return "Pequeno";
  if (largura <= 40 && altura <= 26) return "Médio";
  if (largura <= 60 && altura <= 40) return "Grande";
  return "Enorme";
}

const tamanhoGradeSchema = z.object({
  largura: z.number().int(),
  altura: z.number().int(),
  automatico: z.boolean(),
  rotulo: z.enum(["Pequeno", "Médio", "Grande", "Enorme"]),
  motivo: z.string(),
});

function escolherTamanhoGrade(opcoes: {
  cenario: Cenario;
  contexto?: string;
  participantes?: number;
  alcanceMaximo?: number;
  movimentoMaximo?: number;
  seed?: number;
  larguraExplicita?: number;
  alturaExplicita?: number;
  // Piso para cobrir posições/casas já enviadas pelo mestre.
  minimoLargura?: number;
  minimoAltura?: number;
}): TamanhoGrade {
  const minimoL = Math.min(100, Math.max(8, opcoes.minimoLargura ?? 8));
  const minimoA = Math.min(100, Math.max(6, opcoes.minimoAltura ?? 6));
  const fechar = (
    largura: number, altura: number, automatico: boolean, motivo: string,
    pisoL: number = minimoL, pisoA: number = minimoA,
  ): TamanhoGrade => {
    const w = Math.min(100, Math.max(pisoL, Math.round(largura)));
    const h = Math.min(100, Math.max(pisoA, Math.round(altura)));
    return { largura: w, altura: h, automatico, rotulo: rotuloGrade(w, h), motivo };
  };

  const texto = (opcoes.contexto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  const participantes = opcoes.participantes ?? 0;
  const alcance = opcoes.alcanceMaximo ?? 0;
  const movimento = opcoes.movimentoMaximo ?? 0;

  const enorme =
    /\b(cerco|exercito|legiao|batalha campal|invasao|colossal|perseguicao longa|guerra aberta|muralha da cidade)\b/.test(texto);
  const fechadoPequeno =
    /\b(quarto|cela|beco|conves pequeno|cabana|barraca|corredor|porao|despensa|escadaria|torre estreita|cozinha|adega)\b/.test(texto);
  const casaOuCamara =
    /\b(casa|camara|salao|estalagem|armazem|biblioteca|oficina|capela|masmorra)\b/.test(texto);

  let [faixaMin, faixaMax] = FAIXA_CENARIO[opcoes.cenario];
  let base = CENARIO_NOMES[opcoes.cenario].toLowerCase();
  if (enorme) {
    [faixaMin, faixaMax] = [14, 17];
    base = "batalha enorme";
  } else if (fechadoPequeno) {
    [faixaMin, faixaMax] = [0, 2];
    base = "ambiente fechado pequeno";
  } else if (casaOuCamara && faixaMax > 6) {
    [faixaMin, faixaMax] = [3, 6];
    base = "casa/câmara";
  }

  // Variação dentro da faixa pela seed: montar o mesmo cenário de novo não
  // nasce sempre no mesmo tamanho.
  const rnd = mulberry32((opcoes.seed ?? 1) ^ (opcoes.cenario.length * 2654435761));
  let indice = faixaMin + Math.floor(rnd() * (faixaMax - faixaMin + 1));
  const razoes: string[] = [base];

  if (enorme) {
    // 100×100 só no extremo: exército/cerco/colossal com muita gente.
    indice = 14;
    if (participantes >= 14 || alcance >= 20) indice++;
    if (participantes >= 22 || /\b(exercito|cerco|colossal)\b/.test(texto)) indice++;
    if (participantes >= 26) indice = 17;
    razoes.push("só aqui a grade passa de 60×40");
  } else {
    if (participantes >= 9) { indice++; razoes.push(`${participantes} participantes`); }
    if (participantes >= 14) indice++;
    if (alcance >= 12 && !CENARIOS_FECHADOS.has(opcoes.cenario)) {
      indice++;
      razoes.push(`alcance até ${alcance} quadros`);
    }
    if (alcance >= 20 && CENARIOS_ABERTOS.has(opcoes.cenario)) indice++;
    if (movimento >= 10) { indice++; razoes.push(`deslocamento até ${movimento}`); }
    if (participantes > 0 && participantes <= 3 && alcance <= 2 && faixaMax <= 6) {
      indice--;
      razoes.push("pouca gente, só corpo a corpo");
    }
    // Teto por tipo de lugar: fechado não vira campo; aberto com
    // atiradores/muita gente chega a 60×40, nunca além sem cena enorme.
    const teto = CENARIOS_FECHADOS.has(opcoes.cenario)
      ? 7
      : CENARIOS_ABERTOS.has(opcoes.cenario)
        ? 13
        : 11;
    indice = Math.min(indice, teto);
    indice = Math.max(indice, Math.max(0, faixaMin - 1));
  }

  const [autoW = 30, autoH = 20] = ESCADA_GRADE[Math.min(17, Math.max(0, indice))] ?? [];
  const { larguraExplicita: expW, alturaExplicita: expH } = opcoes;
  if (expW !== undefined && expH !== undefined) {
    // Explícito manda: posições fora da grade são trazidas para dentro.
    return fechar(expW, expH, false,
      "tamanho explícito do mestre/jogador (até 100×100)", 8, 6);
  }
  if (expW !== undefined) {
    return fechar(expW, (expW * autoH) / autoW, false,
      "largura explícita; altura proporcional à cena", 8, minimoA);
  }
  if (expH !== undefined) {
    return fechar((expH * autoW) / autoH, expH, false,
      "altura explícita; largura proporcional à cena", minimoL, 6);
  }
  return fechar(autoW, autoH, true, `automático pela cena: ${razoes.join(", ")}`);
}

type TipoCelula = "livre" | "parede" | "obstaculo" | "cobertura" | "dificil" | "perigo" | "agua" | "objeto";
interface CelulaCenario { t: TipoCelula; alt: number; rotulo: string }

function gerarCelulas(cenario: Cenario, seed: number, W: number, H: number): CelulaCenario[] {
  const rnd = mulberry32(seed || 1);
  const cells: CelulaCenario[] = Array.from({ length: W * H }, () => ({ t: "livre" as const, alt: 0, rotulo: "" }));
  const at = (x: number, y: number) => cells[y * W + x]!;
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const set = (x: number, y: number, t: TipoCelula, rotulo = "", alt?: number) => {
    if (!dentro(x, y)) return;
    const c = at(x, y);
    c.t = t; c.rotulo = rotulo;
    if (alt !== undefined) c.alt = alt;
  };
  // Posição por fração da grade (0..1), para escalar o layout.
  const fx = (f: number) => Math.min(W - 1, Math.max(0, Math.round(f * (W - 1))));
  const fy = (f: number) => Math.min(H - 1, Math.max(0, Math.round(f * (H - 1))));
  // Densidade proporcional à área (30×20 = 1×).
  const area = (W * H) / (W_PADRAO * H_PADRAO);
  const dens = (n: number) => Math.max(1, Math.round(n * area));
  const escala = Math.sqrt(area);
  // Clareiras e arena: o espalhamento natural não entra aqui.
  const reservado = new Set<string>();
  const clareira = (cfx: number, cfy: number, r: number) => {
    const cx = fx(cfx), cy = fy(cfy), raio = Math.max(2, r * escala);
    for (let y = Math.floor(cy - raio); y <= cy + raio; y++)
      for (let x = Math.floor(cx - raio); x <= cx + raio; x++)
        if (dentro(x, y) && Math.hypot(x - cx, y - cy) <= raio) reservado.add(`${x},${y}`);
  };
  const livreLimpo = (x: number, y: number) =>
    dentro(x, y) && at(x, y).t === "livre" && at(x, y).rotulo === "" && !reservado.has(`${x},${y}`);
  const rect = (x0: number, y0: number, x1: number, y1: number, t: TipoCelula, rotulo = "", alt?: number) => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) set(x, y, t, rotulo, alt);
  };
  const scatter = (n: number, t: TipoCelula, rotulos: string[], regiao?: [number, number, number, number]) => {
    const [x0, y0, x1, y1] = regiao
      ? [fx(regiao[0]), fy(regiao[1]), fx(regiao[2]), fy(regiao[3])]
      : [1, 1, W - 2, H - 2];
    let placed = 0, guard = 0;
    const alvo = dens(n);
    while (placed < alvo && guard++ < alvo * 40) {
      const x = x0 + Math.floor(rnd() * (x1 - x0 + 1));
      const y = y0 + Math.floor(rnd() * (y1 - y0 + 1));
      if (!livreLimpo(x, y)) continue;
      set(x, y, t, rotulos[Math.floor(rnd() * rotulos.length)] ?? "");
      placed++;
    }
  };
  // Mancha orgânica irregular (lago, mato, lama, entulho, neve funda).
  const blob = (cfx: number, cfy: number, r: number, t: TipoCelula, rotulo = "") => {
    const cx = fx(cfx), cy = fy(cfy);
    const raio = Math.max(1.4, r * escala);
    const fase = rnd() * Math.PI * 2;
    for (let y = Math.floor(cy - raio - 1); y <= cy + raio + 1; y++)
      for (let x = Math.floor(cx - raio - 1); x <= cx + raio + 1; x++) {
        if (!dentro(x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        const ondulacao = 1 + 0.34 * Math.sin(Math.atan2(y - cy, x - cx) * 4 + fase);
        if (d <= raio * ondulacao && at(x, y).t === "livre" && at(x, y).rotulo === "") set(x, y, t, rotulo);
      }
  };
  const mancha = blob;
  // Curva suave (Chaikin) com pincel redondo: rio e caminho serpenteiam
  // de verdade, sempre conectados casa a casa — nunca quadrados soltos.
  const curva = (
    pontos: [number, number][],
    largura: number,
    aplicar: (x: number, y: number) => void,
  ): Set<string> => {
    let pts = pontos.map(([px, py]) => [px * (W - 1), py * (H - 1)] as [number, number]);
    for (let i = 0; i < 3; i++) {
      const novos: [number, number][] = [pts[0]!];
      for (let j = 0; j < pts.length - 1; j++) {
        const [ax, ay] = pts[j]!;
        const [bx, by] = pts[j + 1]!;
        novos.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
        novos.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      novos.push(pts[pts.length - 1]!);
      pts = novos;
    }
    const raio = Math.max(0.5, (largura * Math.min(1.6, escala)) / 2 - 0.3);
    const aplicadas = new Set<string>();
    for (let j = 0; j < pts.length - 1; j++) {
      const [ax, ay] = pts[j]!;
      const [bx, by] = pts[j + 1]!;
      const passos = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.35));
      for (let k = 0; k <= passos; k++) {
        const cx = ax + ((bx - ax) * k) / passos;
        const cy = ay + ((by - ay) * k) / passos;
        for (let y = Math.floor(cy - raio - 0.5); y <= cy + raio + 0.5; y++)
          for (let x = Math.floor(cx - raio - 0.5); x <= cx + raio + 0.5; x++) {
            if (!dentro(x, y) || Math.hypot(x - cx, y - cy) > raio + 0.28) continue;
            const chaveCel = `${x},${y}`;
            if (aplicadas.has(chaveCel)) continue;
            aplicadas.add(chaveCel);
            aplicar(x, y);
          }
      }
    }
    return aplicadas;
  };
  // Rio/canal contínuo com margem: areia molhada, juncos e pedras nas bordas.
  const rio = (
    pontos: [number, number][], largura: number, rotulo: string,
    margemRotulo = "Margem arenosa", juncos = 0.14,
  ) => {
    const agua = curva(pontos, largura, (x, y) => {
      if (at(x, y).t === "livre") set(x, y, "agua", rotulo);
    });
    for (const chaveCel of agua) {
      const [x, y] = chaveCel.split(",").map(Number) as [number, number];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (!dentro(nx, ny) || at(nx, ny).t !== "livre" || at(nx, ny).rotulo !== "") continue;
        const r = rnd();
        if (r < juncos) set(nx, ny, "cobertura", "Juncos");
        else if (r < juncos + 0.07) set(nx, ny, "cobertura", "Pedras da margem");
        else if (r < 0.72) set(nx, ny, "livre", margemRotulo);
      }
    }
    return agua;
  };
  // Caminho/estrada que leva a algum lugar; sobre a água vira ponte.
  const caminho = (pontos: [number, number][], largura: number, rotulo: string) =>
    curva(pontos, largura, (x, y) => {
      const c = at(x, y);
      if (c.t === "agua") set(x, y, "livre", "Ponte de madeira");
      else if (c.t === "livre") set(x, y, "livre", rotulo);
    });
  // Bosque agrupado (densidade cai do centro pra borda), não ruído uniforme.
  const bosque = (
    cfx: number, cfy: number, raio: number, n: number,
    obstaculos: string[], coberturas: string[],
  ) => {
    const cx = fx(cfx), cy = fy(cfy);
    const alvo = dens(n);
    let placed = 0, guard = 0;
    while (placed < alvo && guard++ < alvo * 60) {
      const angulo = rnd() * Math.PI * 2;
      const dist = Math.abs((rnd() + rnd() - 1)) * raio * escala;
      const x = Math.round(cx + Math.cos(angulo) * dist);
      const y = Math.round(cy + Math.sin(angulo) * dist * 0.78);
      if (!livreLimpo(x, y)) continue;
      if (rnd() < 0.68) set(x, y, "obstaculo", obstaculos[Math.floor(rnd() * obstaculos.length)] ?? "");
      else set(x, y, "cobertura", coberturas[Math.floor(rnd() * coberturas.length)] ?? "");
      placed++;
    }
  };
  // Elevação suave (colina, duna, platô, palco) com objeto no topo.
  const elevacao = (cfx: number, cfy: number, r: number, nivel: number, objetoTopo = "") => {
    const cx = fx(cfx), cy = fy(cfy);
    const raio = Math.max(1.6, r * escala);
    for (let y = Math.floor(cy - raio); y <= cy + raio; y++)
      for (let x = Math.floor(cx - raio); x <= cx + raio; x++) {
        if (!dentro(x, y) || at(x, y).t === "parede" || at(x, y).t === "agua") continue;
        if (Math.hypot(x - cx, y - cy) <= raio) at(x, y).alt = Math.max(at(x, y).alt, nivel);
      }
    if (objetoTopo && dentro(cx, cy)) set(cx, cy, "objeto", objetoTopo, nivel);
  };
  const borderWalls = (doors: [number, number][], rotuloParede = "") => {
    for (let x = 0; x < W; x++) { set(x, 0, "parede", rotuloParede); set(x, H - 1, "parede", rotuloParede); }
    for (let y = 0; y < H; y++) { set(0, y, "parede", rotuloParede); set(W - 1, y, "parede", rotuloParede); }
    for (const [x, y] of doors) set(x, y, "objeto", "Porta");
  };

  switch (cenario) {
    case "vazio":
      break;
    case "taverna": {
      borderWalls([[fx(0.5), H - 1], [0, fy(0.55)], [W - 1, fy(0.2)]]);
      for (const jfx of [0.24, 0.5, 0.76]) set(fx(jfx), 0, "parede", "Janela");
      // Balcão em L no canto noroeste, prateleiras atrás dele.
      rect(2, 2, fx(0.34), 2, "obstaculo", "Balcão");
      rect(2, 3, 2, fy(0.3), "obstaculo", "Balcão");
      rect(2, 1, fx(0.34), 1, "objeto", "Prateleiras de garrafas");
      set(1, 3, "cobertura", "Barril"); set(1, fy(0.36), "cobertura", "Caixote");
      // Tapete central e mesas agrupadas ao redor, cadeiras encostadas.
      rect(fx(0.4), fy(0.42), fx(0.6), fy(0.62), "livre", "Tapete da taverna");
      const mesas: [number, number][] = [[0.2, 0.42], [0.44, 0.3], [0.68, 0.4], [0.26, 0.72], [0.52, 0.78], [0.76, 0.66]];
      for (const [mfx, mfy] of mesas) {
        const mx = fx(mfx), my = fy(mfy);
        if (at(mx, my).t !== "livre") continue;
        set(mx, my, "obstaculo", "Mesa"); set(mx + 1, my, "obstaculo", "Mesa");
        set(mx, my - 1, "cobertura", "Cadeira"); set(mx + 1, my + 1, "cobertura", "Cadeira");
        if (rnd() < 0.7) set(mx - 1, my, "cobertura", "Cadeira");
      }
      // Lareira na parede leste com lenha ao lado; palco elevado no sudeste.
      set(W - 2, fy(0.42), "perigo", "Lareira");
      set(W - 2, fy(0.42) - 1, "cobertura", "Lenha"); set(W - 3, fy(0.42), "cobertura", "Lenha");
      rect(fx(0.76), fy(0.8), W - 2, H - 2, "livre", "", 1);
      set(fx(0.84), fy(0.86), "objeto", "Palco dos bardos", 1);
      set(fx(0.1), fy(0.86), "objeto", "Escada para os quartos");
      scatter(5, "cobertura", ["Barril", "Caixote", "Baú", "Ânfora"], [0.06, 0.6, 0.3, 0.9]);
      scatter(4, "dificil", ["Velas e canecas"], [0.35, 0.25, 0.85, 0.85]);
      break;
    }
    case "floresta": {
      clareira(0.43, 0.53, 4.6);
      // Riacho serpenteando pelo norte, com margem, juncos e pedras.
      rio([[0, 0.14], [0.22, 0.26], [0.45, 0.1], [0.68, 0.28], [0.86, 0.14], [1, 0.26]], 1.9, "Riacho");
      // Trilha que cruza a clareira até a árvore oca, no leste.
      caminho([[0, 0.66], [0.24, 0.58], [0.45, 0.62], [0.68, 0.54], [0.86, 0.6], [1, 0.56]], 2, "Trilha da floresta");
      // Bosques densos nos cantos e bordas; centro aberto pra lutar.
      bosque(0.1, 0.42, 4.4, 11, ["Árvore", "Tronco grosso"], ["Arbusto", "Samambaia"]);
      bosque(0.9, 0.42, 4.2, 10, ["Árvore", "Pinheiro"], ["Arbusto florido", "Arbusto"]);
      bosque(0.16, 0.92, 4.6, 9, ["Árvore"], ["Arbusto", "Tronco caído"]);
      bosque(0.62, 0.9, 4.2, 8, ["Árvore", "Tronco grosso"], ["Samambaia", "Arbusto"]);
      bosque(0.5, 0.04, 5, 6, ["Pinheiro", "Árvore"], ["Arbusto"]);
      mancha(0.3, 0.82, 2.2, "dificil", "Mato fechado");
      mancha(0.72, 0.34, 2, "dificil", "Raízes");
      mancha(0.12, 0.62, 1.7, "dificil", "Cogumelos");
      scatter(5, "cobertura", ["Arbusto", "Tronco caído", "Pedra grande"]);
      scatter(5, "dificil", ["Mato fechado", "Cogumelos"]);
      elevacao(0.84, 0.82, 2.2, 1, "Pedra alta");
      set(fx(0.88), fy(0.58), "objeto", "Árvore oca");
      set(fx(0.3), fy(0.42), "objeto", "Círculo de cogumelos");
      break;
    }
    case "cripta": {
      borderWalls([[fx(0.5), H - 1]]);
      // Salas laterais e câmara do altar, ligadas por vãos com porta.
      for (let y = 1; y < fy(0.62); y++) if (y !== fy(0.32)) set(fx(0.3), y, "parede");
      for (let y = fy(0.38); y < H - 1; y++) if (y !== fy(0.68)) set(fx(0.7), y, "parede");
      for (let x = fx(0.3); x <= fx(0.7); x++) if (x !== fx(0.5)) set(x, fy(0.3), "parede");
      set(fx(0.3), fy(0.32), "objeto", "Porta de pedra");
      set(fx(0.7), fy(0.68), "objeto", "Porta de pedra");
      set(fx(0.5), fy(0.3), "objeto", "Arco da câmara");
      // Altar funerário elevado ao norte, braseros dos lados.
      rect(fx(0.42), 1, fx(0.58), fy(0.18), "livre", "", 1);
      set(fx(0.5), fy(0.1), "objeto", "Altar funerário", 1);
      set(fx(0.42), fy(0.1), "perigo", "Brasero", 1);
      set(fx(0.58), fy(0.1), "perigo", "Brasero", 1);
      // Sarcófagos alinhados em fileiras nas câmaras laterais.
      for (const [sfx, sfy] of [[0.1, 0.16], [0.1, 0.36], [0.1, 0.56], [0.18, 0.8], [0.84, 0.16], [0.84, 0.36], [0.84, 0.84]] as [number, number][]) {
        const sx = fx(sfx), sy = fy(sfy);
        if (at(sx, sy).t !== "livre") continue;
        set(sx, sy, "objeto", "Sarcófago"); set(sx + 1, sy, "objeto", "Sarcófago");
      }
      // Pilares simétricos no salão central e círculo ritual no meio.
      for (const [pfx, pfy] of [[0.4, 0.48], [0.6, 0.48], [0.4, 0.74], [0.6, 0.74]] as [number, number][]) {
        set(fx(pfx), fy(pfy), "obstaculo", "Pilar");
      }
      set(fx(0.5), fy(0.6), "objeto", "Círculo de pedra");
      set(fx(0.5), fy(0.44), "perigo", "Armadilha de espinhos");
      caminho([[0.5, 1], [0.5, 0.78], [0.5, 0.62]], 2, "Calçada de pedra");
      mancha(0.16, 0.92, 2, "dificil", "Entulho");
      mancha(0.86, 0.6, 1.8, "dificil", "Ossos");
      scatter(6, "dificil", ["Entulho", "Ossos", "Poeira e teias"]);
      scatter(4, "obstaculo", ["Estátua quebrada", "Lápide", "Monólito"]);
      set(1, 1, "objeto", "Tocha de parede"); set(W - 2, 1, "objeto", "Tocha de parede");
      set(1, H - 2, "objeto", "Tocha de parede"); set(W - 2, H - 2, "objeto", "Tocha de parede");
      set(fx(0.2), fy(0.68), "objeto", "Ânfora funerária");
      set(fx(0.82), fy(0.72), "objeto", "Lápide");
      break;
    }
    case "rua": {
      clareira(0.5, 0.5, 3.4);
      // Praça central de calçada com fonte; rua principal e travessa.
      blob(0.5, 0.5, 4.4, "livre", "Praça de calçada");
      caminho([[0, 0.5], [0.3, 0.48], [0.55, 0.52], [1, 0.48]], 2.2, "Rua de pedra");
      caminho([[0.5, 0], [0.48, 0.3], [0.52, 0.7], [0.5, 1]], 2, "Rua de pedra");
      set(fx(0.5), fy(0.5), "objeto", "Fonte da praça");
      // Casas nos quatro quadrantes, fachada e porta voltadas pra rua.
      const casa = (x0: number, y0: number, x1: number, y1: number, portaSul: boolean) => {
        rect(x0, y0, x1, y1, "parede", "Parede de tijolo");
        const frente = portaSul ? y1 : y0;
        for (let x = x0 + 1; x < x1; x += 3) set(x, frente, "parede", rnd() < 0.5 ? "Fachada" : "Janela");
        const portaX = Math.floor((x0 + x1) / 2);
        set(portaX, frente, "parede", "Fachada");
        set(portaX, portaSul ? y1 + 1 : y0 - 1, "objeto", "Porta da loja");
      };
      casa(0, 0, fx(0.26), fy(0.3), true);
      casa(fx(0.62), 0, W - 1, fy(0.26), true);
      casa(0, fy(0.72), fx(0.3), H - 1, false);
      casa(fx(0.7), fy(0.74), W - 1, H - 1, false);
      casa(fx(0.3), 0, fx(0.44), fy(0.16), true);
      // Bancas alinhadas na borda da praça, postes nos cantos.
      for (const [bfx, bfy] of [[0.4, 0.36], [0.6, 0.36], [0.4, 0.64], [0.6, 0.64]] as [number, number][]) {
        set(fx(bfx), fy(bfy), "cobertura", "Banca de feira");
      }
      for (const [pfx, pfy] of [[0.34, 0.3], [0.66, 0.3], [0.34, 0.7], [0.66, 0.7]] as [number, number][]) {
        set(fx(pfx), fy(pfy), "objeto", "Poste de luz");
      }
      set(fx(0.24), fy(0.52), "obstaculo", "Carroça");
      set(fx(0.24) + 1, fy(0.52), "obstaculo", "Carroça");
      set(fx(0.24), fy(0.58), "cobertura", "Sacos de grão");
      set(fx(0.78), fy(0.56), "objeto", "Poço");
      set(fx(0.78), fy(0.62), "cobertura", "Baldes");
      scatter(7, "cobertura", ["Caixote", "Barril", "Baú", "Sacos de grão"], [0.04, 0.34, 0.94, 0.68]);
      mancha(0.16, 0.42, 1.6, "dificil", "Calha e lama");
      mancha(0.86, 0.42, 1.6, "dificil", "Calha e lama");
      set(fx(0.9), fy(0.34), "objeto", "Escada para o telhado");
      elevacao(0.92, 0.3, 1.6, 1);
      break;
    }
    case "estrada": {
      clareira(0.5, 0.5, 3.2);
      // Rio descendo do norte; estrada larga em curva cruzando por ponte.
      rio([[0.74, 0], [0.6, 0.2], [0.73, 0.44], [0.59, 0.7], [0.71, 1]], 1.9, "Rio");
      caminho([[0, 0.4], [0.24, 0.57], [0.48, 0.42], [0.72, 0.59], [1, 0.45]], 2.1, "Estrada de terra");
      // Plantações em faixas dos dois lados, cerca acompanhando a estrada.
      rect(fx(0.04), fy(0.06), fx(0.34), fy(0.26), "dificil", "Plantação");
      rect(fx(0.1), fy(0.76), fx(0.42), fy(0.94), "dificil", "Terra arada");
      for (let x = fx(0.06); x <= fx(0.4); x += 2) {
        if (livreLimpo(x, fy(0.68))) set(x, fy(0.68), "cobertura", "Cerca");
      }
      bosque(0.14, 0.36, 3.4, 6, ["Árvore"], ["Arbusto"]);
      bosque(0.88, 0.82, 3.6, 6, ["Árvore", "Pedra grande"], ["Arbusto florido"]);
      mancha(0.46, 0.16, 2.2, "dificil", "Capim alto");
      mancha(0.3, 0.9, 2, "dificil", "Capim alto");
      scatter(5, "cobertura", ["Arbusto", "Fardo de feno"]);
      set(fx(0.4), fy(0.58), "obstaculo", "Carroça quebrada");
      set(fx(0.4) + 1, fy(0.58), "obstaculo", "Carroça quebrada");
      set(fx(0.4), fy(0.64), "cobertura", "Caixas caídas");
      set(fx(0.56), fy(0.34), "objeto", "Marco de estrada");
      elevacao(0.88, 0.16, 2.4, 1, "Colina");
      break;
    }
    case "navio": {
      // Casco em forma de barco: proa afunilada a leste, popa larga e
      // elevada a oeste, amurada contínua e mar em volta com espuma.
      const cy = (H - 1) / 2;
      for (let x = 0; x < W; x++) {
        const t = x / (W - 1);
        const perfil = t < 0.72
          ? 0.8 + 0.2 * Math.sin((t / 0.72) * Math.PI * 0.5)
          : 0.16 + 0.84 * Math.cos(((t - 0.72) / 0.28) * Math.PI * 0.5);
        const meia = Math.max(1.2, (H / 2 - 1.6) * perfil);
        for (let y = 0; y < H; y++) {
          const d = Math.abs(y - cy);
          if (d > meia) set(x, y, "agua", "Mar");
          else if (d > meia - 1.05) set(x, y, "obstaculo", "Amurada");
          else set(x, y, "livre", "Convés");
        }
      }
      rect(1, fy(0.3), fx(0.2), fy(0.7), "livre", "Convés de popa", 1);
      set(fx(0.22), fy(0.5), "objeto", "Escada da popa");
      set(fx(0.42), fy(0.5), "obstaculo", "Mastro");
      set(fx(0.68), fy(0.5), "obstaculo", "Mastro da proa");
      if (W >= 56) set(fx(0.24), fy(0.5), "obstaculo", "Mastro da popa", 1);
      // Carga agrupada junto aos mastros e bordas, não espalhada no convés.
      for (const [cfx, cfy, rotulo] of [
        [0.38, 0.32, "Caixote"], [0.46, 0.34, "Barril"], [0.4, 0.68, "Barril"],
        [0.64, 0.34, "Caixote"], [0.72, 0.66, "Baú"], [0.56, 0.7, "Cordas enroladas"],
        [0.3, 0.66, "Caixote"], [0.8, 0.44, "Barril"],
      ] as [number, number, string][]) {
        const cx2 = fx(cfx), cy2 = fy(cfy);
        if (at(cx2, cy2).t === "livre") set(cx2, cy2, "cobertura", rotulo);
      }
      set(fx(0.54), fy(0.5), "objeto", "Escotilha");
      set(fx(0.42), fy(0.36), "objeto", "Corda do cordame");
      set(fx(0.68), fy(0.64), "objeto", "Corda do cordame");
      set(fx(0.6), fy(0.42), "perigo", "Óleo de lamparina derramado");
      set(fx(0.88), fy(0.5), "objeto", "Proa");
      break;
    }
    case "caverna": {
      // Borda de rocha irregular, lago subterrâneo com riacho saindo dele.
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
        const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
        if (edge === 0 || (edge === 1 && rnd() < 0.5) || (edge === 2 && rnd() < 0.16)) {
          set(x, y, "parede", "Parede de rocha");
        }
      }
      set(fx(0.5), H - 1, "objeto", "Entrada da caverna");
      set(fx(0.5), H - 2, "livre", "Calçada de pedra");
      blob(0.24, 0.3, 2.7, "agua", "Lago subterrâneo");
      rio([[0.3, 0.36], [0.46, 0.48], [0.62, 0.42], [0.8, 0.54], [0.96, 0.48]], 2, "Riacho subterrâneo", "Margem de pedra", 0.04);
      caminho([[0.5, 1], [0.48, 0.78], [0.52, 0.6], [0.5, 0.46]], 2, "Calçada de pedra");
      bosque(0.14, 0.78, 3.6, 8, ["Estalagmite", "Coluna de pedra"], ["Pedra", "Cristal baixo"]);
      bosque(0.86, 0.16, 3.4, 7, ["Estalagmite"], ["Cristal baixo", "Monólito"]);
      mancha(0.38, 0.24, 2, "dificil", "Chão escorregadio");
      mancha(0.7, 0.82, 2.2, "dificil", "Pedregulhos");
      scatter(6, "dificil", ["Pedregulhos", "Guano"]);
      elevacao(0.82, 0.74, 2.4, 1, "Platô de pedra");
      set(fx(0.74), fy(0.68), "objeto", "Escada de pedra");
      set(fx(0.36), fy(0.18), "objeto", "Cristais luminosos");
      set(fx(0.16), fy(0.52), "objeto", "Cristais luminosos");
      set(fx(0.62), fy(0.72), "perigo", "Fenda profunda");
      break;
    }
    case "templo": {
      borderWalls([[fx(0.5), H - 1], [fx(0.5), 0]]);
      for (const jfx of [0.2, 0.8]) set(fx(jfx), 0, "parede", "Janela");
      // Altar elevado ao norte, tapete central levando até ele.
      rect(fx(0.4), 1, fx(0.6), fy(0.2), "livre", "", 1);
      set(fx(0.5), fy(0.12), "objeto", "Altar", 1);
      set(fx(0.42), fy(0.12), "perigo", "Brasero sagrado", 1);
      set(fx(0.58), fy(0.12), "perigo", "Brasero sagrado", 1);
      rect(fx(0.5) - 1, fy(0.22), fx(0.5) + 1, H - 2, "livre", "Tapete central");
      // Colunas em duas fileiras simétricas, bancos alinhados dos lados.
      for (const cfx of [0.3, 0.7]) for (const cfy of [0.3, 0.52, 0.74]) {
        set(fx(cfx), fy(cfy), "obstaculo", "Coluna");
      }
      for (const bfx of [0.14, 0.19, 0.81, 0.86]) for (const bfy of [0.36, 0.5, 0.64, 0.78]) {
        set(fx(bfx), fy(bfy), "cobertura", "Banco de oração");
      }
      set(fx(0.5), fy(0.62), "objeto", "Círculo de pedra");
      set(fx(0.12), fy(0.88), "objeto", "Fonte de água benta");
      set(fx(0.88), fy(0.88), "objeto", "Estátua do deus");
      set(fx(0.12), fy(0.2), "objeto", "Ânfora de oferendas");
      set(fx(0.88), fy(0.2), "objeto", "Ânfora de oferendas");
      scatter(5, "dificil", ["Velas e oferendas"], [0.06, 0.78, 0.94, 0.94]);
      break;
    }
    case "pantano": {
      clareira(0.48, 0.5, 3);
      // Lagoas ligadas por um canal serpenteante, passarela cruzando.
      blob(0.18, 0.24, 3.2, "agua", "Água parada");
      blob(0.8, 0.72, 3.8, "agua", "Água parada");
      rio([[0.24, 0.3], [0.42, 0.44], [0.6, 0.56], [0.74, 0.66]], 2, "Canal do pântano", "Margem de lama", 0.3);
      caminho([[0, 0.72], [0.24, 0.62], [0.46, 0.5], [0.68, 0.38], [0.86, 0.3], [1, 0.26]], 2, "Passarela de tábuas");
      bosque(0.14, 0.86, 3.8, 7, ["Árvore morta", "Tronco podre"], ["Juncos", "Arbusto retorcido"]);
      bosque(0.9, 0.14, 3.4, 6, ["Árvore morta"], ["Arbusto retorcido", "Juncos"]);
      mancha(0.34, 0.16, 2.6, "dificil", "Lama funda");
      mancha(0.62, 0.86, 2.6, "dificil", "Turfa mole");
      mancha(0.08, 0.5, 2, "dificil", "Raízes submersas");
      scatter(8, "dificil", ["Lama funda", "Turfa mole"]);
      scatter(5, "cobertura", ["Juncos", "Arbusto retorcido"]);
      elevacao(0.86, 0.3, 2, 1, "Cabana sobre palafitas");
      set(fx(0.2), fy(0.56), "perigo", "Areia movediça");
      set(fx(0.56), fy(0.2), "objeto", "Cogumelos");
      break;
    }
    case "neve": {
      clareira(0.44, 0.52, 3.4);
      // Trilha de neve pisada cruzando, lago congelado ao norte.
      caminho([[0, 0.58], [0.26, 0.48], [0.5, 0.56], [0.74, 0.46], [1, 0.54]], 2, "Neve pisada");
      blob(0.72, 0.24, 3.2, "perigo", "Lago congelado (escorregadio)");
      bosque(0.12, 0.18, 4.2, 10, ["Pinheiro", "Rocha nevada"], ["Montículo de neve", "Arbusto gelado"]);
      bosque(0.9, 0.86, 3.8, 8, ["Pinheiro"], ["Montículo de neve"]);
      bosque(0.34, 0.9, 3.6, 7, ["Pinheiro", "Rocha nevada"], ["Arbusto gelado"]);
      mancha(0.3, 0.34, 2.6, "dificil", "Neve funda");
      mancha(0.6, 0.78, 2.4, "dificil", "Neve funda");
      scatter(6, "dificil", ["Neve funda", "Gelo fino"]);
      scatter(5, "cobertura", ["Montículo de neve", "Arbusto gelado"]);
      elevacao(0.14, 0.78, 2.4, 1, "Encosta");
      set(fx(0.84), fy(0.62), "objeto", "Cabana de caçador");
      set(fx(0.84) + 1, fy(0.62), "cobertura", "Lenha");
      for (let x = fx(0.76); x <= fx(0.92); x += 2) {
        if (livreLimpo(x, fy(0.72))) set(x, fy(0.72), "cobertura", "Cerca");
      }
      set(fx(0.64), fy(0.36), "perigo", "Fenda no gelo");
      break;
    }
    case "campo": {
      clareira(0.5, 0.46, 3.6);
      // Caminho diagonal, lago com margem, curral cercado e plantação.
      caminho([[0, 0.82], [0.26, 0.64], [0.5, 0.5], [0.74, 0.34], [1, 0.2]], 2, "Caminho de terra");
      blob(0.22, 0.74, 2.6, "agua", "Lago do campo");
      rio([[0.26, 0.68], [0.38, 0.56], [0.46, 0.48]], 1.6, "Córrego");
      rect(fx(0.04), fy(0.06), fx(0.3), fy(0.24), "dificil", "Plantação");
      // Curral: cerca em retângulo com vão, feno dentro.
      const cx0 = fx(0.68), cx1 = fx(0.94), cy0 = fy(0.62), cy1 = fy(0.92);
      for (let x = cx0; x <= cx1; x++) {
        if (x !== fx(0.8)) { set(x, cy0, "cobertura", "Cerca"); set(x, cy1, "cobertura", "Cerca"); }
      }
      for (let y = cy0; y <= cy1; y++) { set(cx0, y, "cobertura", "Cerca"); set(cx1, y, "cobertura", "Cerca"); }
      set(fx(0.76), fy(0.76), "cobertura", "Fardo de feno");
      set(fx(0.88), fy(0.84), "cobertura", "Fardo de feno");
      bosque(0.52, 0.12, 4, 7, ["Árvore", "Pedra grande"], ["Arbusto florido", "Arbusto"]);
      bosque(0.1, 0.44, 3.4, 6, ["Árvore"], ["Arbusto"]);
      mancha(0.4, 0.86, 2.4, "dificil", "Capim alto");
      scatter(5, "cobertura", ["Arbusto", "Pedra grande"]);
      scatter(5, "dificil", ["Capim alto"]);
      elevacao(0.86, 0.18, 2.4, 1, "Colina");
      set(fx(0.34), fy(0.34), "obstaculo", "Macieira");
      set(fx(0.56), fy(0.58), "objeto", "Placa de caminho");
      break;
    }
    case "deserto": {
      clareira(0.44, 0.5, 3.2);
      // Oásis com margem molhada e palmeiras em volta; trilha até ele.
      blob(0.8, 0.26, 2.8, "agua", "Oásis");
      caminho([[0, 0.62], [0.28, 0.52], [0.52, 0.44], [0.7, 0.34], [0.78, 0.3]], 2, "Areia compactada");
      for (const [pfx, pfy] of [[0.7, 0.14], [0.9, 0.16], [0.68, 0.36], [0.92, 0.38], [0.8, 0.44]] as [number, number][]) {
        const px2 = fx(pfx), py2 = fy(pfy);
        if (at(px2, py2).t === "livre") set(px2, py2, "obstaculo", "Palmeira");
      }
      scatter(6, "cobertura", ["Juncos"], [0.66, 0.08, 0.94, 0.46]);
      // Dunas elevadas suaves e ruína soterrada.
      elevacao(0.16, 0.82, 3, 1);
      elevacao(0.52, 0.84, 2.6, 1);
      elevacao(0.3, 0.14, 2.4, 1);
      set(fx(0.14), fy(0.24), "objeto", "Ruína soterrada");
      mancha(0.2, 0.36, 2, "dificil", "Entulho");
      bosque(0.58, 0.14, 3.2, 6, ["Cacto", "Pedra do deserto"], ["Arbusto seco", "Pedras"]);
      bosque(0.9, 0.78, 3.2, 5, ["Cacto", "Formação rochosa"], ["Pedras", "Arbusto seco"]);
      mancha(0.4, 0.68, 2.6, "dificil", "Areia fofa");
      scatter(8, "dificil", ["Areia fofa", "Duna íngreme"]);
      set(fx(0.44), fy(0.36), "objeto", "Tenda de nômades");
      set(fx(0.44) + 1, fy(0.42), "cobertura", "Sacos de provisões");
      set(fx(0.62), fy(0.66), "perigo", "Areia movediça");
      break;
    }
    case "praia": {
      clareira(0.46, 0.62, 3.4);
      // Costa ondulada: mar ao norte, faixa de areia molhada na maré.
      const marBase = Math.max(3, Math.round(H * 0.24));
      for (let x = 0; x < W; x++) {
        const costa = marBase + Math.round(Math.sin((x / W) * Math.PI * 2.6 + 0.6) * 2.4);
        for (let y = 0; y < costa; y++) set(x, y, "agua", "Mar");
        set(x, costa, "dificil", "Areia molhada");
        if (rnd() < 0.75) set(x, costa + 1, "livre", "Areia molhada");
        if (rnd() < 0.3) set(x, costa + 2, "livre", "Areia molhada");
      }
      // Píer de tábuas entrando no mar, caminho de areia até a cabana.
      caminho([[0.44, 0.02], [0.44, 0.24], [0.46, 0.44]], 2, "Passarela do píer");
      caminho([[0.46, 0.44], [0.58, 0.58], [0.76, 0.7], [0.84, 0.76]], 2, "Areia compactada");
      bosque(0.12, 0.72, 3.8, 7, ["Palmeira", "Pedra da praia"], ["Arbusto florido"]);
      bosque(0.92, 0.5, 3, 5, ["Palmeira"], ["Caixote do porto", "Barril"]);
      mancha(0.3, 0.88, 2.4, "dificil", "Areia fofa");
      scatter(6, "dificil", ["Areia fofa", "Conchas e pedras"], [0, 0.42, 1, 1]);
      scatter(6, "cobertura", ["Caixote do porto", "Barril", "Cordas enroladas", "Rede de pesca"], [0.3, 0.4, 0.7, 0.8]);
      set(fx(0.44), fy(0.08), "objeto", "Poste do píer");
      set(fx(0.18), fy(0.52), "objeto", "Barco encalhado");
      set(fx(0.84), fy(0.8), "objeto", "Cabana de pescador");
      set(fx(0.64), fy(0.44), "perigo", "Poça de maré com ouriços");
      break;
    }
    case "ruinas": {
      clareira(0.5, 0.52, 3.6);
      // Praça de lajes no centro, trilha vindo do sul até a torre.
      blob(0.5, 0.52, 4.2, "livre", "Praça de calçada");
      caminho([[0.5, 1], [0.48, 0.8], [0.5, 0.66]], 2, "Trilha entre as ruínas");
      caminho([[0.42, 0.4], [0.3, 0.3], [0.2, 0.22]], 2, "Trilha entre as ruínas");
      // Paredes quebradas com vãos nos cantos, torre como marco.
      rect(0, 0, fx(0.2), fy(0.16), "parede", "Parede antiga");
      rect(fx(0.8), 0, W - 1, fy(0.2), "parede", "Parede antiga");
      rect(0, fy(0.82), fx(0.16), H - 1, "parede", "Parede antiga");
      set(fx(0.1), fy(0.16), "livre", "Trilha entre as ruínas");
      set(fx(0.9), fy(0.2), "livre", "Trilha entre as ruínas");
      set(fx(0.18), fy(0.24), "objeto", "Torre em ruínas");
      // Colunas em fileira dos dois lados da praça, algumas caídas.
      for (const cfx of [0.32, 0.68]) for (const cfy of [0.36, 0.52, 0.68]) {
        set(fx(cfx), fy(cfy), "obstaculo", rnd() < 0.3 ? "Coluna quebrada" : "Coluna");
      }
      set(fx(0.5), fy(0.52), "objeto", "Círculo de pedra");
      elevacao(0.5, 0.82, 2.2, 1, "Altar antigo");
      blob(0.82, 0.72, 2.2, "agua", "Poça entre as pedras");
      bosque(0.12, 0.56, 3.6, 7, ["Árvore", "Estátua quebrada"], ["Arbusto florido", "Entulho"]);
      bosque(0.88, 0.4, 3.4, 6, ["Árvore"], ["Arbusto florido", "Pedras caídas"]);
      mancha(0.26, 0.86, 2.2, "dificil", "Entulho");
      mancha(0.74, 0.14, 2, "dificil", "Lajes quebradas");
      scatter(7, "dificil", ["Entulho", "Mato fechado", "Lajes quebradas"]);
      set(fx(0.24), fy(0.44), "perigo", "Armadilha antiga");
      set(fx(0.14), fy(0.36), "objeto", "Cristal rosa");
      break;
    }
  }
  return cells;
}

function montarMapaCenario(
  cenario: Cenario,
  seed: number,
  largura: number = W_PADRAO,
  altura: number = H_PADRAO,
  tilesCustom: z.infer<typeof tileSchema>[] = [],
): Mapa {
  const W = Math.min(100, Math.max(8, largura));
  const H = Math.min(100, Math.max(6, altura));
  const cells = gerarCelulas(cenario, seed, W, H);
  const mapa: Mapa = {
    largura: W, altura: H,
    paredes: [], cobertura: [], dificil: [], elevacao: [],
    perigo: [], agua: [], objetos: [], terrenos: [], tiles: tilesCustom, rotulos: [],
  };
  const rotulosUsados: { x: number; y: number; texto: string }[] = [];
  cells.forEach((c, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    // efeitos vazio: casa de perigo gerada liga o efeito pelo rótulo
    // ("Armadilha de espinhos", "Areia movediça"...) na leitura do campo.
    const cel = c.rotulo
      ? { x, y, rotulo: c.rotulo, efeitos: [] }
      : { x, y, efeitos: [] };
    if (c.t === "parede" || c.t === "obstaculo") mapa.paredes.push(cel);
    else if (c.t === "cobertura") mapa.cobertura.push(cel);
    else if (c.t === "dificil") mapa.dificil.push(cel);
    else if (c.t === "perigo") mapa.perigo.push(cel);
    else if (c.t === "agua") mapa.agua.push(cel);
    else if (c.t === "objeto") mapa.objetos.push(cel);
    // Terreno livre rotulado (caminho, tapete, ponte, margem...) vai na
    // lista própria para o autotile conectar rio/estrada casa a casa.
    else if (c.t === "livre" && c.rotulo) mapa.terrenos.push(cel);
    if (c.alt > 0) mapa.elevacao.push({ ...cel, nivel: Math.min(3, c.alt) });
    // Rótulos escritos no mapa, sem repetir o mesmo nome colado.
    if (c.rotulo && (c.t === "objeto" || c.t === "perigo" || c.rotulo === "Ponte de madeira") && rotulosUsados.length < 60) {
      const perto = rotulosUsados.some(
        (r) => r.texto === c.rotulo && Math.abs(r.x - x) <= 3 && Math.abs(r.y - y) <= 2,
      );
      if (!perto) rotulosUsados.push({ x, y, texto: c.rotulo });
    }
  });
  mapa.rotulos = rotulosUsados;
  return mapa;
}

function luzDoCenario(cenario: Cenario): Estado["luz"] {
  return CENARIO_LUZ[cenario] ?? "clara";
}

// ---------------------------------------------------------------------------
// Persistência (mesma da cópia: uma linha, estado + encontro, versionado)
// ---------------------------------------------------------------------------

async function lerLinha(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.batalha).where(eq(schema.batalha.id, 1));
  return rows[0] ?? null;
}

/** Direções são só 4 cardinais: diagonal salva/enviada migra para o
 *  cardinal do lado horizontal (nordeste/sudeste → leste,
 *  noroeste/sudoeste → oeste), sem tocar em mais nada do estado. */
function normalizarDirecoes(estado: Estado): Estado {
  for (const c of estado.combatentes) {
    if (c.direcao === "nordeste" || c.direcao === "sudeste") c.direcao = "leste";
    else if (c.direcao === "noroeste" || c.direcao === "sudoeste") c.direcao = "oeste";
    // Quem nunca teve direção nasce no padrão do lado e a partir daí a
    // direção salva é a única fonte: idle, fim de turno/rodada, salvar e
    // reabrir nunca voltam para a direção inicial.
    else if (!c.direcao) c.direcao = c.lado === "inimigo" ? "oeste" : "leste";
  }
  return estado;
}

function parseEstado(texto: string): Estado | null {
  if (texto === "null") return null;
  const parsed = estadoSchema.safeParse(JSON.parse(texto));
  return parsed.success ? normalizarDirecoes(parsed.data) : null;
}

/** Estado atual, ou null quando o campo está vazio (sem confronto).
 *  Nenhum confronto é semeado na abertura — o campo aguarda o mestre
 *  montar, via batalhaEncontro, só quem estiver na cena atual da
 *  história de quem instalou o programa. */
async function garantirEstado(ctx: Ctx): Promise<Estado | null> {
  const linha = await lerLinha(ctx);
  if (!linha) return null;
  return parseEstado(linha.estado);
}

async function gravar(ctx: Ctx, estado: Estado | null, encontro?: Estado | null) {
  if (estado) normalizarDirecoes(estado);
  if (encontro) normalizarDirecoes(encontro);
  const db = ctx.db<typeof schema>();
  const valores = {
    estado: JSON.stringify(estado),
    versao: estado?.versao ?? 0,
    updatedAt: new Date(),
    ...(encontro !== undefined ? { encontro: JSON.stringify(encontro) } : {}),
  };
  const linha = await lerLinha(ctx);
  if (linha) {
    await db.update(schema.batalha).set(valores).where(eq(schema.batalha.id, 1));
  } else {
    await db.insert(schema.batalha).values({ id: 1, encontro: JSON.stringify(encontro ?? estado), ...valores });
  }
  ctx.invalidateQueries();
}

function slug(nome: string, usados: Set<string>): string {
  const base =
    nome
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "combatente";
  let id = base;
  let n = 2;
  while (usados.has(id)) id = `${base}-${n++}`;
  usados.add(id);
  return id;
}

// ---------------------------------------------------------------------------
// Masmorra procedural: monta o estado completo a partir do grupo
// (principal + aliados + neutros presentes, com PV/PM/itens/artes
// preservados) e da geração oculta (salas/portas/armadilhas/baús/
// encontros dormentes/chefão). O grupo nasce na sala de entrada, a
// vez é do principal e a exploração começa sem nenhum monstro visível.
// ---------------------------------------------------------------------------
const configMasmorraSchema = z.object({
  // Tamanho variável da masmorra: pequena ~6 salas, média ~8,
  // grande ~11, enorme ~15 (grade e salas variam com a seed).
  tamanho: z.enum(["pequena", "media", "grande", "enorme"]).default("media"),
  // Tema/local: cripta, caverna, ruinas ou templo (cenário e monstros).
  tema: z.enum(["cripta", "caverna", "ruinas", "templo"]).default("cripta"),
  // Nível do grupo para escalar monstros/armadilhas/tesouro;
  // omitido = nível médio do grupo.
  nivel: inteiro(1, 20).optional(),
  seed: z.number().int().optional(),
  // Nome próprio da masmorra; omitido = nome gerado pelo tema.
  nome: textoCortado(80).default(""),
});

function montarEstadoMasmorra(opcoes: {
  atual: Estado | null;
  grupo: Combatente[];
  itens: Estado["itens"];
  config: z.infer<typeof configMasmorraSchema>;
  cena?: string;
  descricao?: string;
  aliadosAutocontrole?: boolean;
}): Estado {
  const { atual, grupo, config } = opcoes;
  const nivel =
    config.nivel ??
    Math.max(
      1,
      Math.round(
        grupo.reduce((soma, c) => soma + c.nivel, 0) / Math.max(1, grupo.length),
      ),
    );
  let seed = (config.seed ?? Math.floor(Math.random() * 1_000_000)) >>> 0;
  let geracao = null as ReturnType<typeof gerarMasmorraProcedural> | null;
  for (let tentativa = 0; tentativa < 12 && !geracao; tentativa++) {
    try {
      geracao = gerarMasmorraProcedural({
        tamanho: config.tamanho, tema: config.tema, nivel,
        seed, nome: config.nome,
        grupo: grupo.map((c) => ({ id: c.id, nome: c.nome, lado: c.lado })),
      });
    } catch {
      seed = (seed + 7919) >>> 0;
    }
  }
  if (!geracao) throw new Error("Não consegui gerar a masmorra — tente de novo.");
  const posicaoPorId = new Map(geracao.posicoesGrupo.map((p) => [p.id, p]));
  const grupoNaEntrada: Combatente[] = grupo.map((c) => {
    const posicao = posicaoPorId.get(c.id);
    return {
      ...c,
      x: posicao?.x ?? c.x, y: posicao?.y ?? c.y,
      salaId: geracao.salaEntradaId,
      moveu: false, agiu: false, reacoesUsadas: 0,
      // Breu da cena anterior não acompanha: a masmorra nova tem luz
      // de tocha. O resto da ficha (PV/PM/condições/itens) é preservado.
      condicoes: c.condicoes.filter(
        (cond) => !/^escurid/i.test(cond.normalize("NFD").replace(/[̀-ͯ]/g, "")),
      ),
      situacao: c.situacao === "fora" ? "presente" : c.situacao,
    };
  });
  const inimigos: Combatente[] = geracao.inimigos.map((bruto) =>
    combatenteSchema.parse(bruto),
  );
  // Teto de 30 combatentes: chefão e lacaios da câmara entram antes
  // dos monstros das outras salas — o boss nunca é cortado.
  const chefaoGerado = inimigos.find((c) => c.id === geracao.masmorra.chefaoId);
  const inimigosPriorizados = [...inimigos].sort((a, b) => {
    const peso = (c: Combatente) =>
      c.id === geracao.masmorra.chefaoId
        ? 0
        : chefaoGerado && c.salaId === chefaoGerado.salaId
          ? 1
          : 2;
    return peso(a) - peso(b);
  });
  const combatentes = [...grupoNaEntrada, ...inimigosPriorizados].slice(0, 30);
  const ordem = [...combatentes]
    .sort((a, b) => b.iniciativa - a.iniciativa)
    .map((c) => c.id);
  const heroi = combatentes.find((c) => c.lado === "heroi");
  const masmorra = masmorraSchema.parse(geracao.masmorra);
  const tamanhoNome = {
    pequena: "pequena", media: "média", grande: "grande", enorme: "enorme",
  }[config.tamanho];
  return {
    cena: opcoes.cena?.trim() || geracao.nome,
    descricao: opcoes.descricao?.trim() || geracao.descricao,
    cenario: geracao.cenario,
    luz: geracao.luz,
    rodada: 1,
    // Exploração: a vez começa (e volta) no personagem principal.
    turnoIndice: Math.max(0, ordem.indexOf(heroi?.id ?? ordem[0] ?? "")),
    ordem,
    combatentes,
    mapa: mapaSchema.parse(geracao.mapa),
    itens: opcoes.itens,
    log: [
      `🗝️ ${geracao.nome} (masmorra ${tamanhoNome}): o grupo desce pela escadaria da entrada, à luz das tochas. O resto está oculto atrás das portas.`,
      "🧭 Toque numa casa azul para mover. Porta ou baú ao lado: toque para interagir. Procurar acha armadilhas e portas secretas. Ache o chefão no fundo.",
      "⚔️ TURNO 1",
    ],
    naoLetal: atual?.naoLetal ?? false,
    aliadosAutocontrole:
      opcoes.aliadosAutocontrole ?? atual?.aliadosAutocontrole ?? true,
    clima: "",
    situacoes: [],
    armadilhasDisparadas: [],
    encerrado: null,
    descansoCondicao: "ruim",
    descansoLocal: "",
    descansoCena: null,
    masmorra,
    ultimoDescanso: atual?.ultimoDescanso ?? null,
    versao: (atual?.versao ?? 0) + 1,
    atualizadoEm: new Date().toISOString(),
    geracao: (atual?.geracao ?? 0) + 1,
    clienteSeq: 0,
  };
}

/** Resumo leve do combate, SEM artes/base64: é o que o mestre lê para
 *  ver o resultado (rodada, vez, encerrado, PV/PM de cada um, itens e
 *  log recente) sem truncamento pelo tamanho do estado completo. */
const resumoSchema = z.object({
  cena: z.string(),
  cenario: cenarioEnum,
  rodada: z.number(),
  turnoIndice: z.number(),
  turnoDeId: z.string().nullable(),
  turnoDe: z.string().nullable(),
  ordem: z.array(z.string()),
  encerrado: z.string().nullable(),
  versao: z.number(),
  geracao: z.number(),
  clienteSeq: z.number(),
  atualizadoEm: z.string(),
  combatentes: z.array(
    z.object({
      id: z.string(),
      nome: z.string(),
      lado: z.string(),
      x: z.number(),
      y: z.number(),
      pv: z.number(),
      pvMax: z.number(),
      pm: z.number(),
      pmMax: z.number(),
      defesa: z.number(),
      iniciativa: z.number(),
      situacao: z.string(),
      vital: z.string(),
      condicoes: z.array(z.string()),
      moveu: z.boolean(),
      agiu: z.boolean(),
      direcao: z.string().nullable(),
      tamanho: z.string().nullable(),
    }),
  ),
  itens: z.array(
    z.object({ id: z.string(), nome: z.string(), quantidade: z.number() }),
  ),
  logRecente: z.array(z.string()),
  situacoes: z.array(
    z.object({
      nome: z.string(),
      efeitos: z.array(z.string()),
    }),
  ),
  descansoLocal: z.string(),
  descansoCondicao: z.string(),
  // Cena de descanso (tela animada): ativa/local/tipo/hora/clima e a
  // atividade declarada de cada presente; ativa=false = jogador
  // encerrou o descanso na tela. null = sem cena declarada.
  descansoCena: descansoCenaSchema.nullable(),
  ultimoDescanso: estadoSchema.shape.ultimoDescanso,
  // Progresso da masmorra para o mestre narrar (o jogador não vê o
  // total nem o conteúdo oculto): salas descobertas/total com tipo,
  // portas abertas/trancadas/secretas, baús abertos com o tesouro
  // coletado, armadilhas disparadas/detectadas e o chefão.
  masmorra: z
    .object({
      nome: z.string(), tema: z.string(), tamanho: z.string(),
      nivel: z.number(), concluida: z.boolean(),
      salasDescobertas: z.number(), salasTotal: z.number(),
      salas: z.array(
        z.object({
          nome: z.string(), tipo: z.string(),
          revelada: z.boolean(), limpa: z.boolean(),
        }),
      ),
      portasAbertas: z.number(), portasTotal: z.number(),
      portasTrancadas: z.number(), portasSecretasDescobertas: z.number(),
      bausAbertos: z.number(), bausTotal: z.number(),
      tesourosColetados: z.array(z.string()),
      armadilhasDisparadas: z.number(), armadilhasDetectadas: z.number(),
      casasExploradas: z.number(),
      chefao: z
        .object({
          nome: z.string(), pv: z.number(), pvMax: z.number(),
          revelado: z.boolean(), derrotado: z.boolean(),
        })
        .nullable(),
    })
    .nullable(),
});
type Resumo = z.infer<typeof resumoSchema>;

function montarResumo(estado: Estado | null): Resumo | null {
  if (!estado) return null;
  const turnoDeId = estado.ordem[estado.turnoIndice] ?? null;
  return {
    cena: estado.cena,
    cenario: estado.cenario,
    rodada: estado.rodada,
    turnoIndice: estado.turnoIndice,
    turnoDeId,
    turnoDe:
      estado.combatentes.find((c) => c.id === turnoDeId)?.nome ?? null,
    ordem: estado.ordem,
    encerrado: estado.encerrado,
    versao: estado.versao,
    geracao: estado.geracao,
    clienteSeq: estado.clienteSeq,
    atualizadoEm: estado.atualizadoEm,
    combatentes: estado.combatentes.map((c) => ({
      id: c.id,
      nome: c.nome,
      lado: c.lado,
      x: c.x,
      y: c.y,
      pv: c.pv,
      pvMax: c.pvMax,
      pm: c.pm,
      pmMax: c.pmMax,
      defesa: c.defesa,
      iniciativa: c.iniciativa,
      situacao: c.situacao,
      vital: c.vital,
      condicoes: c.condicoes,
      moveu: c.moveu,
      agiu: c.agiu,
      direcao: c.direcao,
      tamanho: c.tamanho,
    })),
    itens: estado.itens.map((i) => ({
      id: i.id,
      nome: i.nome,
      quantidade: i.quantidade,
    })),
    logRecente: estado.log.slice(-25),
    situacoes: estado.situacoes.map((s) => ({
      nome: s.nome,
      efeitos: s.efeitos.map(
        (v) =>
          `${v.efeito || "dano"} (${v.gatilho}${v.resistencia !== "nenhuma" ? `, ${v.resistencia} CD ${v.cd ?? 15}` : ""}${v.rodadas ? `, ${v.rodadas} rodadas` : ""})`,
      ),
    })),
    descansoLocal: estado.descansoLocal,
    descansoCondicao: estado.descansoCondicao,
    descansoCena: estado.descansoCena,
    ultimoDescanso: estado.ultimoDescanso,
    masmorra: estado.masmorra
      ? (() => {
          const m = estado.masmorra;
          const chefao = estado.combatentes.find((c) => c.id === m.chefaoId);
          const salaChefao = m.salas.find((sala) => sala.id === chefao?.salaId);
          return {
            nome: m.nome, tema: m.tema, tamanho: m.tamanho,
            nivel: m.nivel, concluida: m.concluida,
            salasDescobertas: m.salas.filter((sala) => sala.revelada).length,
            salasTotal: m.salas.length,
            salas: m.salas.map((sala) => ({
              nome: sala.nome, tipo: sala.tipo,
              revelada: sala.revelada, limpa: sala.limpa,
            })),
            portasAbertas: m.portas.filter((porta) => porta.aberta).length,
            portasTotal: m.portas.length,
            portasTrancadas: m.portas.filter(
              (porta) => porta.trancada && !porta.aberta,
            ).length,
            portasSecretasDescobertas: m.portas.filter(
              (porta) => porta.secreta && porta.descoberta,
            ).length,
            bausAbertos: m.baus.filter((bau) => bau.aberto).length,
            bausTotal: m.baus.length,
            tesourosColetados: m.baus
              .filter((bau) => bau.aberto)
              .flatMap((bau) => bau.tesouro),
            armadilhasDisparadas: estado.armadilhasDisparadas.length,
            armadilhasDetectadas: m.detectadas.length,
            casasExploradas: m.explorado.length,
            chefao: chefao
              ? {
                  nome: chefao.nome, pv: chefao.pv, pvMax: chefao.pvMax,
                  revelado: !!salaChefao?.revelada,
                  derrotado: chefao.pv <= 0,
                }
              : null,
          };
        })()
      : null,
  };
}

/** Troca SOMENTE o personagem principal do estado (principal mudou no
 *  Painel, ou a cena/masmorra foi gerada com um herói antigo): o novo
 *  herói entra com a ficha e as artes enviadas pelo mestre, mas na
 *  mesma casa, direção, sala, movimento/ação já gastos e lugar na
 *  ordem de turno do antigo — cena, mapa, masmorra (salas ocultas,
 *  portas, baús, armadilhas, chefão), aliados, inimigos e rodada não
 *  mudam. Geração nova invalida snapshot da tela com o herói antigo. */
function trocarHeroiNoEstado(
  estado: Estado,
  novo: Combatente,
  itens?: Estado["itens"],
): Estado | null {
  const indice = estado.combatentes.findIndex((c) => c.lado === "heroi");
  const antigo = estado.combatentes[indice];
  if (indice < 0 || !antigo) return null;
  const combatente: Combatente = {
    ...novo,
    lado: "heroi",
    x: antigo.x,
    y: antigo.y,
    direcao: antigo.direcao,
    salaId: antigo.salaId,
    moveu: antigo.moveu,
    agiu: antigo.agiu,
    situacao: "presente",
    marcaAlvoId: null,
    carregadoPorId: null,
  };
  const combatentes = [...estado.combatentes];
  combatentes[indice] = combatente;
  const ordem = estado.ordem.map((id) =>
    id === antigo.id ? combatente.id : id,
  );
  if (!ordem.includes(combatente.id)) {
    ordem.splice(Math.min(estado.turnoIndice, ordem.length), 0, combatente.id);
  }
  const descansoCena = estado.descansoCena
    ? {
        ...estado.descansoCena,
        atividades: estado.descansoCena.atividades.map((a) =>
          a.combatenteId === antigo.id
            ? { ...a, combatenteId: combatente.id, nome: combatente.nome }
            : a,
        ),
      }
    : null;
  return {
    ...estado,
    combatentes,
    ordem,
    itens: itens ?? estado.itens,
    descansoCena,
    log: [
      ...estado.log,
      `🦸 ${combatente.nome} entrou no lugar de ${antigo.nome} — mesma cena, mesma posição e mesma vez.`,
    ].slice(-160),
    versao: estado.versao + 1,
    geracao: estado.geracao + 1,
    clienteSeq: 0,
    atualizadoEm: new Date().toISOString(),
  };
}

const estadoResponse = z.object({
  estado: estadoSchema.nullable(),
  // Versão e horário em destaque + resumo leve sem artes, para o mestre
  // conferir de relance se o estado está fresco e qual foi o resultado.
  versao: z.number(),
  atualizadoEm: z.string().nullable(),
  resumo: resumoSchema.nullable(),
});

export const Actions = {
  batalhaEstado: defineAction({
    description:
      "Lê o estado atual do Campo de Batalha (equivalente a batalha/estado) — para ver só o RESULTADO sem artes use batalhaResumo (aqui o campo resumo traz o mesmo, com versao/atualizadoEm em destaque): cena, cenário e iluminação, rodada, de quem é a vez, posições, PV/PM (PV pode estar negativo em aliado caído), estado vital (consciente/sangrando/estabilizado/morto/fora), Defesa, condições, direção para onde cada sprite está olhando (direcao, só 4 sentidos: norte, sul, leste, oeste), reação de contra-ataque (reacoesUsadas/reacoesExtras: 1× por rodada + extras de poder/magia, renova no turno dele), local de descanso da cena (descansoLocal; vazio = só com item de dormir na bolsa, fora de combate), cena de descanso (descansoCena: ativa/local/tipo/hora/clima/atividades da tela animada; ativa=false = jogador encerrou o descanso na tela), último descanso (ultimoDescanso, com local/item e PV/PM antes → depois de cada um, para atualizar o Painel) e log com os dados. estado null = campo vazio, sem confronto. Use depois que o jogador agir no mapa para narrar o resultado.",
    request: z.object({}),
    response: estadoResponse,
    async handler(ctx) {
      const estado = await garantirEstado(ctx);
      return {
        estado,
        versao: estado?.versao ?? 0,
        atualizadoEm: estado?.atualizadoEm ?? null,
        resumo: montarResumo(estado),
      };
    },
  }),

  batalhaResumo: defineAction({
    description:
      "Lê SÓ o resultado atual do Campo de Batalha, leve e sem artes/base64: cena, rodada, de quem é a vez (turnoDe), encerrado (texto do fim, se acabou), versão/geração/atualizadoEm em destaque, PV/PM (negativo = caído sangrando), Defesa, posição, situação/vital e condições de cada combatente, itens da bolsa com quantidades, cena de descanso (descansoCena — ativa=false quer dizer que o jogador encerrou o descanso na tela; ultimoDescanso traz a recuperação), progresso da masmorra quando houver (masmorra: salas descobertas/total e tipos, portas/baús abertos, tesourosColetados para atualizar o Painel, armadilhas disparadas/detectadas, chefão revelado/derrotado e concluida — narre sem revelar sala que o grupo ainda não descobriu) e as últimas 25 linhas do log. Use ESTA ação depois que o jogador agir no mapa para narrar o resultado — batalhaEstado traz o estado completo com artes e pode truncar. resumo null = campo vazio, sem confronto.",
    request: z.object({}),
    response: z.object({
      versao: z.number(),
      atualizadoEm: z.string().nullable(),
      resumo: resumoSchema.nullable(),
    }),
    async handler(ctx) {
      const estado = await garantirEstado(ctx);
      return {
        versao: estado?.versao ?? 0,
        atualizadoEm: estado?.atualizadoEm ?? null,
        resumo: montarResumo(estado),
      };
    },
  }),

  batalhaEncontro: defineAction({
    description:
      "O mestre envia/substitui o confronto da cena atual (equivalente a batalha/encontro): cena, descrição, cenário condizente com o local (taverna, floresta, cripta, rua, estrada, navio, caverna, templo, pantano, neve, campo, deserto, praia, ruinas ou vazio — cada um com tileset CraftPix desenhado casa a casa a partir das folhas do pacote (árvores/pinheiros/macieiras, arbustos floridos, rochas, troncos, cogumelos, ruínas e penhascos reais das folhas) e tiles irmãos originais no mesmo estilo para tudo que elas não cobrem (pisos autotile com bordas/transições, paredes/elevação, mesas/balcão/lareira na taverna, sarcófagos/tochas na cripta, mastros/amurada/cordas no navio, casas/postes/bancas na rua, pinheiros/lago gelado na neve, junco/lama no pântano, cristais/estalactites na caverna, palmeiras/cactos/tendas no deserto e na praia), com autotile de 8 vizinhos de verdade (rio serpenteando conectado com curvas, margem arenosa, espuma, juncos e pedras; caminho/estrada contínuos com ponte de madeira onde cruzam a água; calçada, tapete, passarela, lama, gelo e penhasco de elevação sem quadrados soltos), composição desenhada por cenário (landmark, caminho que leva a algum lugar, clareiras, bosques agrupados) e iluminação do lugar; em mapa próprio, use mapa.terrenos para casas livres rotuladas de caminho/estrada/trilha, calçada/praça, tapete, passarela/píer, ponte, margem arenosa, areia molhada ou neve pisada, e desenhe rios/caminhos sempre conectados casa a casa (largura 2+); nos tiles personalizados por casa use nomes como arvore, pinheiro, palmeira, cacto, arbusto, parede, janela, arco, escada, porta, placa, poste, bau, caixote, barril, anfora, lapide, sarcofago, estatua, pilar, circulo, pedra, mesa, banco, fonte, poco, mastro, cabana, tenda, ruina, cogumelos, cristal ou tapete; ou envie mapa próprio com paredes, cobertura, terreno difícil, elevação, perigo, água, objetos e tiles personalizados por casa) numa grade de tamanho VARIADO conforme a situação, ATÉ 100×100 quadros (1 quadro = 1,5 m) — NUNCA sempre 100×100 nem sempre o mesmo tamanho: omita largura/altura e o campo escolhe pela cena (ambiente fechado pequeno como quarto/cela/beco/convés pequeno ~16×12 a 20×14; taverna/casa/câmara/cripta ~24×16 a 30×20; rua/estrada/floresta/ruínas/praia ~30×20 a 40×26; campo aberto/pântano/neve/deserto, ainda mais com atiradores ou muitos participantes, ~36×24 até 60×40; batalha enorme de cerco/exército/criatura colossal/perseguição longa 70×50 até 100×100 só quando a cena pedir), considerando nº de participantes, alcance das armas/magias, deslocamento e obstáculos — pequeno o bastante para abrir rápido e ler no celular, grande o bastante para manobra/cobertura/fuga; ou envie largura/altura explícitas (até 100×100) quando o lugar tiver tamanho próprio, que são respeitadas, e SOMENTE os personagens, aliados, NPCs e criaturas presentes nesta cena — nunca personagens de outra história; confira quem está presente, escondido (situacao escondido), fugiu/caiu/saiu (situacao fora) e quem ainda não chegou (não entra). TRAVA DE CONTROLE: lado heroi é SOMENTE o personagem principal do jogador; inimigos e neutros são sempre do mestre; aliados seguem a configuração aliadosAutocontrole (ligado = mestre, com cadeado, conforme as ordens do chat; desligado = jogador controla na tela nos turnos deles) — ninguém age fora da própria vez. Envie de cada participante posição, PV/PM, Defesa, iniciativa, armas, habilidades com custo em PM, condições e token personalizado (tokenTipo + aparencia condizentes com raça/classe/equipamento ou desenho da criatura). PADRÃO VISUAL, SEM EXCEÇÃO: TODOS os personagens e criaturas que aparecem seguem o padrão visual dele — TODAS as artes (sprite, retrato e cut-in) no estilo Record of Lodoss War: animação cel clássica de fantasia dos anos 90, cores chapadas com sombra em dois tons, contorno de tinta limpo, paleta terrosa, armaduras e tecidos detalhados — nunca pintura digital moderna, 3D ou pixel-art. (1) token = sprite chibi em cel clássico estilo Record of Lodoss War (cabeçudo, olhos grandes, cores chapadas de celuloide anos 90, contorno de tinta, arma visível; idle/andando/ataque/golpeado/caído), (2) retrato gerado fiel ao sprite/aparência para linha de turno/HUD (principal/aliados: arte do Painel, cintura para cima segurando a arma, fundo escuro mínimo; inimigos/NPCs: retrato gerado distinto de cada um), (3) habilidade especial com cut-in gerado fiel. Participante novo SÓ entra com spriteFolha + retrato (+ cutin se tiver especial) gerados nesse padrão e enviados neste encontro; derivação automática é apenas provisório visualmente no mesmo padrão chibi, nunca ícone, emoji, inicial ou genérico. TOKENS SÃO SPRITES ANIMADOS chibi em cel clássico estilo Record of Lodoss War (personagem cabeçudo, olhos grandes, contorno de tinta, cores chapadas, corpo pequeno com arma visível, de pé sobre a casa com sombra no chão), com animações de idle (respirando parado), andando (ao mover pelo caminho, virando para a direção do movimento), ataque (sincronizado com dado/dano/cut-in), golpeado (ao receber dano; no miss o alvo desvia) e caído (PV 0, deitado). Envie a folha de cada participante em spriteFolha (URL, data URL ou arquivo/base64 de PNG/WebP; fundo transparente ou sólido — sólido é removido na tela): padrão 4 colunas × 5 linhas, 4 quadros por animação, linhas idle/andando/ataque/golpeado/caído nesta ordem, personagem olhando para a direita (ajuste com spriteColunas, spriteLinhas, spriteQuadros, spriteLinhasAnimacao e spriteDirecaoPadrao se a folha for outra). Para o principal e os aliados, use EXATAMENTE a mesma folha salva no Painel de Personagens para visualização do design deles; sem folha, o campo usa a folha conhecida da biblioteca genérica do pacote ( goblins/esqueletos/cultista de Tenebra/orc saqueador/salteadora de capuz vermelho/lobo cinzento/escorpião gigante/saqueadora qareen/arqueiro do deserto/cavaleiro de armadura prateada e capa azul) ou deriva um chibi de tokenTipo/raça/classe/aparência/arma nesse design. Envie também em retrato EXATAMENTE a arte/foto do perfil do principal e dos aliados no Painel — ela aparece nos tokens da ordem de turnos, nos cartões da HUD e no cut-in (o token na grade é o sprite). Para inimigos e NPCs, envie em retrato uma imagem GERADA deles, condizente com tipo/raça/aparência/equipamento (busto, fundo limpo, mesmo design simples do painel), distinta para cada um — nunca deixe inimigo sem imagem nem use inicial/placeholder; sem retrato, o campo usa a arte gerada conhecida do tipo (ex.: goblins batedor/arqueiro, esqueletos guerreiro/arqueiro, cultista de Tenebra com cut-in do Toque Sombrio, orc saqueador com cut-in do Golpe Brutal, salteadora de capuz vermelho, lobo cinzento). APRESENTAÇÃO CINEMATOGRÁFICA: toda ação com rolagem (ataque, habilidade, magia, item com teste, resistência — do jogador, aliados e inimigos) ganha zoom centralizando atacante e alvo com o resto da tela escurecido, dado rolando sobre quem rola com o número real e a conta, e animação de dano/esquiva/defesa/cura sobre o alvo; PV/PM atualizam depois. HABILIDADE ESPECIAL estilo Grand Chase/Elsword: cut-in do personagem entrando pelo canto da tela com o nome da habilidade em faixa estilizada e flash ao atacar — vale para habilidades com custo em PM do principal e dos aliados e para magias; marque habilidade.especial=true para forçar (inclusive inimigo especial). Envie a arte do personagem lançando o ataque em combatente.cutin ou habilidade.cutin (URL, data URL ou arquivo/base64; a da habilidade tem prioridade); sem imagem, o campo usa o retrato do painel ampliado com efeito de energia. ÍCONES PIXEL-ART DA HUD: ações, condições, armas, habilidades, itens da bolsa e armaduras aparecem com desenhos pixel-art das folhas de sprites; envie combatente.armadura com a armadura/roupa vestida (ex.: Brunea de escamas, Manto roxo, Colete de couro) e, se quiser forçar um desenho, a chave do catálogo em arma.icone/habilidade.icone/item.icone (ex.: espada-longa, arco, cajado-cristal, misseis, bola-fogo, cruz-cura, flor-cura, pocao-azul, chave, armadura-prata, manto-roxo) — sem chave, o campo escolhe o ícone condizente pelo nome e efeito. ALIADOS CAÍDOS, AJUDA E DESCANSO (regras do Livro Básico): principal/aliados com PV ≤ 0 ficam inconscientes e sangrando — PV negativo visível, teste de Constituição CD 15 no início do turno deles (atributos.con é o bônus; passe estabiliza, falhe perde 1d6 PV), morte em –10 ou –metade dos PV máximos (o mais baixo), cura de pelo menos 1 PV estabiliza e PV positivo devolve a consciência; inimigos caídos seguem fora de combate, salvo sangraCompleto=true num NPC/inimigo importante. Envie de cada personagem atributos (principalmente con e sab), curaBonus/curaTreinada/maletaMedicamentos (Primeiros Socorros Cura CD 15 em aliado adjacente sangrando, ação padrão, −5 sem maleta; Tratamento de veneno/doença só treinado, ação completa contra efeitoContinuoCd, +5 no próximo Fortitude — envie efeitoContinuoNome/Cd quando houver) descansoCondicao do lugar (ruim/normal/confortavel/luxuosa: noite de 8h fora de combate recupera metade do nível/nível/dobro/triplo em PV e PM, com Cuidados Prolongados opcionais) e descansoLocal quando a cena permitir dormir (estalagem, quarto, acampamento seguro — nome do local; sem ele, fora de combate o descanso só libera se a bolsa tiver item de dormir reutilizável como saco de dormir, barraca ou rede, reconhecido pelo nome em itens; em combate não existe opção de descansar). O menu Ajuda do principal (e os aliados pelo mestre) cobre Primeiros Socorros, item de cura no aliado adjacente, levantar aliado caído consciente, arrastar inconsciente e tratamento; o resultado do descanso fica em ultimoDescanso para atualizar o Painel. CONTRA-ATAQUE E DIREÇÃO: vale a regra da casa do projeto — oponente adjacente que erra ataque corpo a corpo, ou sai da adjacência se movendo, pode levar um ataque básico corpo a corpo de quem gastar a reação (1× por rodada, renova no início do turno de quem reage; principal escolhe na tela em folha inferior, aliados/inimigos decidem pela IA; ataque à distância não gera, caído/inconsciente/desprevenido não reage e SÓ contra-ataca quem tem arma corpo a corpo pronta cadastrada na ficha (arma secundária, ex.: adaga do arqueiro; arma natural como mordida/ferrão/garra; ou punhos de lutador/ataque desarmado treinado cadastrados como arma de alcance 1) — sem isso, sem oferta de reação e sem contra-ataque desarmado genérico). Poder/magia que concede contra-ataques extras soma ao limite: envie reacoesExtras com o total extra (ou declare na habilidade/condição). Cada participante guarda direcao (só 4 sentidos: norte, sul, leste, oeste) no estado: o sprite SÓ vira quando o personagem age de verdade — a cada passo do movimento (travando na direção do último passo), ao atacar/usar habilidade (virado para o alvo), curar/ajudar (virado para quem recebe), interagir (virado para o objeto/casa), ser atacado (virado para o atacante) e na direção final do Esperar (4 setas) — e TRAVA assim nos turnos seguintes, na rodada nova e ao reabrir, até ele agir de novo; selecionar/tocar casa, alvo ou aliado para inspecionar ou mirar NÃO vira o sprite — envie a direção inicial cardinal quando a cena tiver uma (senão herói/aliado leste, inimigo oeste); diagonal enviada migra para o cardinal. A ordem de iniciativa é calculada se não for enviada e turnoIndice aponta quem age primeiro. EFEITOS, CONDIÇÕES E BUFFS (Livro Básico completo no campo): envie em condicoes os efeitos ativos de cada participante pelo nome oficial e o campo aplica a mecânica de verdade — as 34 condições oficiais + Em Chamas/Queimando (abalado, agarrado, alquebrado +1 PM, apavorado, atordoado, caído, cego, confuso com 1d6 no início do turno, debilitado, desprevenido −5 Def, doente, em chamas/queimando 1d6/rodada, enfeitiçado, enjoado 1 ação só, enredado, envenenado, esmorecido, exausto, fascinado, fatigado, fraco, frustrado, imóvel, inconsciente, indefeso −10 Def, lento, ofuscado, paralisado, pasmo, petrificado RD 8, sangrando com teste de Constituição CD 15, sobrecarregado, surdo, surpreendido, vulnerável −2 Def), buffs de magia/classe (Bênção +1 ataque/dano, Arma Mágica +1/+1, Armadura Arcana +5 Def, Escudo da Fé +2 Def, Imagem Espelhada +6 Def, Aura Divina, Proteção Divina, Resistência a Energia, Pele de Pedra RD 5, Vitalidade Fantasma, Físico/Mente Divina, Força do Touro, Primor Atlético +6 quadros, Velocidade ação extra, Invisibilidade, Camuflagem Ilusória, Concentração de Combate, Orientação, Aparência Perfeita, Santuário, Suporte Ambiental, Abençoar Alimentos, Vestimenta da Fé, Proteção contra Magia, Campo de Força, Fúria, Inspiração, Marca da Presa, Tratamento, Cosmético, comidas com buff como Batata Valkariana e Gorad Quente, Estabilizado), debuffs (Perdição −1 ataque/dano, Rogar Maldição, Selo de Mana, Marca da Obediência, Amarras Etéreas, Silêncio), os 10 venenos (beladona, bruma sonolenta, cicuta, essência de sombra, névoa tóxica, peçonha comum/concentrada/potente, pó de lich, riso de Nimb), as 8 doenças (calafrio diabólico, febre do riso/mental, infecção do esgoto, maldição pegajosa, moléstia demoníaca, tremores, varíola) e perigos contínuos (ácido 1d6/rodada, lava 2d6/rodada, fumaça densa, sufocamento, fome e sede, sono atrasado, Tormenta +2 PM, areia movediça, soterrado, escuridão total). Penalidades de condição com o mesmo efeito não se acumulam (vale a mais severa: desprevenido+vulnerável = −5 Def); bônus de buffs somam; caído ±5 é cumulativo. Reaplicar pelo jogo/habilidade escalona (abalado→apavorado, fraco→debilitado→inconsciente, fatigado→exausto, frustrado→esmorecido) e Bênção/Perdição se anulam. Duração: acrescente «· N rodadas» ao nome («Fraco · 3 rodadas») e o efeito expira sozinho no início do turno do dono; sem duração vale até o fim da cena. Valor fora do padrão vai anotado no nome («Escudo da Fé (+4 Def)», «Fúria (+3 ataque/dano corpo a corpo)», «Envenenado (2d12/rodada)») e o campo lê o número. O jogador não ativa efeito na mão (na tela há só a Wiki de Efeitos, de consulta): doença, veneno, buff de comida/magia etc. persistem entre cenas se você reenviar nas condicoes do próximo encontro — confira batalhaResumo antes de montar a cena nova e carregue os efeitos que continuam. EFEITOS LIGADOS ÀS FONTES (espontâneo, como um jogo): habilidade, arma, magia, item, armadilha do cenário e situação/ambiente APLICAM o efeito sozinhos quando o gatilho cumpre — o jogador nunca ativa efeito na mão e a Wiki de Efeitos mostra as fontes ligadas de cada efeito e cada fonte mostra o que aplica, com gatilho/CD/duração. Declare o vínculo em efeitos: [{ efeito, gatilho, resistencia, cd, rodadas, alvo, dano, tipoDano }] na arma, na habilidade, no item, na casa de perigo (mapa.perigo[].efeitos) ou na situação da cena (situacoes: [{ nome, descricao, efeitos }]): gatilho acerto/critico/uso/pisar/entrar/inicio-turno; resistencia nenhuma/fort/ref/von com cd (20 natural passa, 1 falha; Tratamento soma +5 no Fortitude); rodadas = duração (sem = até o fim da cena); alvo = alvo/si/aliados/inimigos/todos; dano [qtd, faces, bônus] + tipoDano é o dano próprio da fonte (armadilha, ácido, queda); efeito começando com «−» REMOVE o efeito (antídoto «−Envenenado», dissipar). Exemplos: arma envenenada efeitos [{efeito:'Envenenado (1d12/rodada)',gatilho:'acerto',resistencia:'fort',cd:15,rodadas:3}]; magia Sono habilidade efeito condicao com efeitos [{efeito:'Inconsciente',gatilho:'uso',resistencia:'von',cd:16}]; Bênção [{efeito:'Bênção',gatilho:'uso',alvo:'aliados'}]; armadilha de espinhos na casa de perigo [{efeito:'Sangrando',gatilho:'pisar',resistencia:'ref',cd:15,dano:[1,6,0],tipoDano:'perfuração'}] (armadilha dispara uma vez e fica desarmada); situação de fumaça situacoes [{nome:'Fumaça densa',descricao:'...',efeitos:[{efeito:'Fumaça Densa',gatilho:'inicio-turno',resistencia:'fort',cd:10,alvo:'todos'}]}]. Sem declarar, o campo reconhece pelo nome/descrição/rótulo: magia conhecida (Sono→Inconsciente com Vontade, Bênção→buff nos aliados, Fúria→buff em si, Escudo da Fé/Armadura Arcana/Velocidade e os demais buffs, Amarras Etéreas, Silêncio, Perdição nos inimigos), arma especial (envenenada/ferrão→Envenenado com Fortitude, sanguinária→Sangrando, derrubadora→Caído, rede→Enredado, flecha de fogo→Queimando), descrição que diga «aplica/deixa/causa X (Fortitude/Reflexos/Vontade CD N, N rodadas)» ou «remove X», o campo legado habilidade.condicao/item.condicao, casa de perigo pelo rótulo (Armadilha de espinhos→dano+Reflexos, Areia movediça→Agarrado, Lava/Ácido→dano por rodada, Lareira/Brasero→Em Chamas, Lago congelado/Óleo derramado→Caído, Fenda→Caído+queda, Fumaça→engasgar no início do turno) e ambiente (luz escuridao→Escuridão Total em quem não enxerga no escuro; clima com fumaça/Tormenta/frio ou calor extremo→situação correspondente). Ao acertar com a fonte, ao usar a habilidade/magia/item, ao pisar/entrar na casa e no início do turno de quem está na situação, o campo rola a resistência, aplica dano/efeito com a duração, avisa na apresentação e no log, e a mecânica roda nas contas (Defesa, ataque, dano, deslocamento, ações, PM, dano por rodada). FLECHAS DE FOGO E QUEIMANDO: arma com '(flecha de fogo)' no nome consumindo o item Flechas de fogo da bolsa causa +1d6 de fogo ao acertar E aplica a condição 'Queimando 🔥' no alvo — no início do turno dele sofre 1d6 de dano de fogo (log e apresentação sobre o alvo, condição visível no cartão/HUD/token); ele pode gastar uma ação de movimento para apagar as chamas (Reflexos CD 15; sucesso encerra, falha continua queimando; jogador pelo botão Apagar chamas, aliados/inimigos pela IA). Queimando não acumula — reacertar só renova. Vale para qualquer flecha de fogo do grupo. ATAQUES EM ÁREA (Livro Básico, Alvos & Áreas): magia, habilidade, arma empunhada (sopro, Bola de Fogo) e item (bomba/granada) em área declaram area: { forma: 'esfera'|'cone'|'linha'|'quadrado'|'cilindro', tamanho (quadros: raio da esfera/cilindro, comprimento do cone/linha, lado do quadrado; 1 quadro = 1,5 m), resistencia: 'nenhuma'|'fort'|'ref'|'von', cd (null = habilidade.cd, ou 10+Des em arma/item), metade (true = quem passa na resistência sofre metade do dano, o padrão; false = resistência anula), alvos: 'todos'|'inimigos'|'aliados' } na arma/habilidade/item — ex.: Bola de Fogo area {forma:'esfera',tamanho:4,resistencia:'ref',metade:true} com dano [6,6,0]; Relâmpago {forma:'linha',tamanho:20,resistencia:'ref',metade:true}; Explosão de Chamas/sopro {forma:'cone',tamanho:4,resistencia:'ref',metade:true}; bomba (item) {forma:'esfera',tamanho:2,resistencia:'ref',metade:true} com dados [6,6,0] e alcance curto. Na tela o jogador mira o centro (esfera/quadrado) ou a direção (cone/linha), vê as casas da área e quem está nela — inclusive aliados e ele mesmo, que também são atingidos (regra do livro; cone/linha nascem adjacentes e não pegam quem usa) —, confirma e cada criatura na área rola a resistência (dano rolado uma vez; parede interrompe a área; efeitos ligados à fonte entram em quem falhar). Sem declarar, o campo reconhece pelo nome/descrição (Bola de Fogo, Relâmpago, Explosão de Chamas, Sopro da Salvação cura aliados em cone, Desespero Esmagador, bomba/granada, 'esfera com 6m de raio', 'cone de 6m', 'linha de 30m', 'quadrado de 9m de lado', 'raio de 2 quadros'). Inimigo/aliado do mestre com arma em área também mira a área na vez dele, procurando pegar mais oponentes e poupar os dele. TAMANHO DA CRIATURA: declare tamanho: 'minusculo'|'pequeno'|'medio'|'grande'|'enorme'|'colossal' em cada participante (Tabela 1-21: até médio 1×1 quadro, grande 2×2, enorme 3×3, colossal 6×6; x/y é o canto superior esquerdo da pegada) — a pegada inteira conta para colisão, movimento, alcance natural corpo a corpo (= espaço ocupado: grande alcança 2, enorme 3, colossal 6), ser atingido por área (basta uma casa da pegada na área) e o sprite preenche a área ocupada sem vazar, com seleção/foco/zoom no centro da criatura. Sem declarar vale médio, salvo reconhecimento pelo nome/classe/aparência (ogro/cavalo/minotauro = grande; gigante/ente/hidra/escorpião gigante = enorme; dragão/colosso/kraken = colossal; goblin/hynne = pequeno) — declare sempre que a criatura for maior que média para a pegada nascer certa. TELA DE DESCANSO (grupo parou para descansar): quando a cena do chat for parar para descansar/comer/dormir — acampamento, estalagem, quarto, mesa de taverna, convés, templo, caverna segura — envie SOMENTE quem está presente (principal, aliados e NPCs da cena, nunca ausente de outra história) com descansoLocal (nome do lugar) + descansoCondicao do lugar + descansoCena: { ativa: true, local: 'acampamento na clareira', tipo: 'acampamento'|'estalagem'|'quarto'|'taverna'|'navio'|'templo'|'caverna'|'ruinas'|'auto', hora: 'amanhecer'|'dia'|'tarde'|'entardecer'|'noite'|'madrugada'|'auto', clima: 'chuva fina'|'neve'|'vento'|'céu limpo'..., descricao: 'o que está rolando no chat em uma frase', atividades: [{ combatenteId, atividade: 'descansando'|'dormindo'|'cozinhando'|'conversando'|'guarda'|'cuidando'|'comendo'|'lendo'|'meditando'|'afiando'|'tocando'|'ferido', detalhe: 'mexendo o ensopado' }] } — o campo abre sozinho uma cena animada pequena em cel estilo Record of Lodoss War com os sprites dos presentes ao redor da fogueira/mesa/camas conforme local, hora/iluminação, clima e estado (ferido deitado, guarda acordado, cozinheiro na panela, conversa com balões), HUD mínima com a recuperação do descanso conforme a condição e botão Encerrar descanso; ativa conta como fora de combate para dormir 8h (recuperação em ultimoDescanso). Declare as atividades conforme o chat; sem declarar, a tela deduz do estado (PV baixo/caído deitado, treinado em Cura cuidando, um de guarda à noite, um cozinhando). Reenvio da mesma cena sem descansoCena mantém a tela; para fechar pelo mestre envie descansoCena { ativa: false }; quando o jogador encerrar na tela, batalhaResumo mostra descansoCena.ativa=false — aí siga a história no chat. Após combate encerrado, o botão Descanso abre a mesma tela deduzida da cena, mesmo sem declarar. MASMORRA PROCEDURAL (exploração com salas ocultas): quando a história entrar numa masmorra/cripta/caverna/ruína/templo para explorar, envie SÓ o grupo presente (principal, aliados e NPCs que acompanham, com artes do Painel) + masmorra: { tamanho: 'pequena'|'media'|'grande'|'enorme', tema: 'cripta'|'caverna'|'ruinas'|'templo', nivel (omitido = nível médio do grupo), nome opcional } — o campo gera mapa de tamanho variável com várias salas ligadas por corredores, portas comuns/trancadas e uma secreta, armadilhas escondidas no chão, encontros com monstros dormentes por sala, baús de tesouro (trancados/armadilhados, chave do chefão escondida antes dele), sala segura de descanso e chefão na sala do fundo, TUDO OCULTO: névoa de guerra sobre o não explorado, sala só revela ao abrir a porta ou entrar, armadilha só aparece ao disparar ou ser detectada no Procurar (Percepção), baú abre com Ladinagem/Força/chave e o tesouro entra na bolsa; entre combates vale exploração livre (aliados seguem o principal), sala revelada com monstros vira combate normal e vitória é derrotar o chefão sem inimigo revelado de pé. Não envie inimigos nem mapa junto — a geração cuida disso; PV/PM/itens do grupo são preservados. A mesma geração existe na ação gerarMasmorra (grupo atual do campo ou combatentes enviados) e no botão Masmorra da tela. Acompanhe o progresso em batalhaResumo.masmorra (salas descobertas/total, baús abertos e tesouros coletados para atualizar o Painel, chefão revelado/derrotado) e narre sem revelar o que o grupo ainda não descobriu.",
    request: z.object({
      cena: z.string().trim().min(1).max(120),
      descricao: textoCortado(1200).default(""),
      cenario: cenarioEnum.default("campo"),
      seed: z.number().int().optional(),
      // Grade tática VARIADA conforme a cena, até 100×100: omita para o
      // campo escolher (fechado pequeno ~16×12–20×14, taverna/cripta
      // ~24×16–30×20, rua/floresta ~30×20–40×26, campo aberto com
      // atiradores até 60×40, batalha enorme 70×50–100×100); envie para
      // respeitar um tamanho explícito até 100×100.
      largura: inteiro(8, 100).optional(),
      altura: inteiro(6, 100).optional(),
      // Tiles personalizados por casa sobre o tileset do cenário.
      tiles: listaCortada(tileSchema, 10000).default([]),
      clima: textoCortado(80).default(""),
      // Situações/ambiente da cena com efeitos ligados (fumaça densa,
      // área de Tormenta, frio extremo, gás venenoso...). Luz
      // "escuridao" e clima com fumaça/tormenta/frio ou calor extremo
      // também ligam sozinhos, sem declarar.
      situacoes: listaCortada(situacaoSchema, 8).default([]),
      aliadosAutocontrole: z.boolean().optional(),
      luz: z.enum(["clara", "fraca", "escuridao"]).optional(),
      rodada: inteiro(1, 999).default(1),
      turnoIndice: inteiro(0, 99).default(0),
      ordem: listaCortada(textoCortado(60), 30).optional(),
      combatentes: z.array(combatenteEntradaSchema).min(1).transform((a) => a.slice(0, 30)),
      mapa: mapaEntradaSchema.optional(),
      itens: listaCortada(itemSchema, 20).default([]),
      log: logSchema,
      naoLetal: z.boolean().default(false),
      // Condição de descanso do lugar (noite de 8h fora de combate): ruim
      // (relento, metade do nível), normal (estalagem, nível), confortável
      // (dobro) ou luxuosa (triplo) de PV e PM. Omita para manter a atual.
      descansoCondicao: z
        .enum(["ruim", "normal", "confortavel", "luxuosa"])
        .optional(),
      // Local onde esta cena permite dormir (estalagem, quarto,
      // acampamento seguro...): só com ele — ou com item de dormir na
      // bolsa (saco de dormir/barraca/rede, reutilizável) — o descanso
      // de 8h libera FORA de combate. Omita/vazio = sem local nesta cena.
      descansoLocal: textoCortado(120).optional(),
      // Cena de descanso (grupo parou para descansar): ativa=true abre
      // a tela animada Lodoss com os presentes ao redor da fogueira/
      // mesa/camas e libera o descanso de 8h fora de combate. Declare
      // local/tipo/hora/clima/descricao e atividades por combatente
      // conforme o chat; omita para manter a da mesma cena, ou envie
      // ativa=false para encerrar. Cena nova sem declarar = sem tela.
      descansoCena: descansoCenaSchema.optional(),
      // Masmorra procedural oculta: com masmorra declarada, envie só o
      // grupo presente em combatentes (principal/aliados/NPCs) — mapa,
      // salas, portas, armadilhas, encontros, baús e chefão são gerados.
      masmorra: configMasmorraSchema.optional(),
    }),
    response: z.object({
      ok: z.literal(true), versao: z.number(), estado: estadoSchema,
      tamanho: tamanhoGradeSchema,
    }),
    async handler(ctx, args): Promise<{
      ok: true; versao: number; estado: Estado; tamanho: TamanhoGrade;
    }> {
      const atual = await garantirEstado(ctx);
      if (args.masmorra) {
        const usadosGrupo = new Set<string>();
        const grupo: Combatente[] = args.combatentes
          .filter((c) => c.lado !== "inimigo" && c.situacao !== "fora")
          .map((c) =>
            combatenteSchema.parse({
              ...c,
              id:
                c.id && !usadosGrupo.has(c.id)
                  ? (usadosGrupo.add(c.id), c.id)
                  : slug(c.nome, usadosGrupo),
              pvMax: c.pvMax ?? Math.max(c.pv, 1),
              pmMax: c.pmMax ?? c.pm,
            }),
          );
        if (!grupo.some((c) => c.lado === "heroi")) {
          throw new Error(
            "Masmorra precisa do personagem principal (lado heroi) em combatentes — envie só o grupo presente, sem inimigos nem mapa.",
          );
        }
        const estadoMasmorra = montarEstadoMasmorra({
          atual, grupo, itens: args.itens, config: args.masmorra,
          cena: args.cena, descricao: args.descricao,
          aliadosAutocontrole: args.aliadosAutocontrole,
        });
        await gravar(ctx, estadoMasmorra, estadoMasmorra);
        return {
          ok: true, versao: estadoMasmorra.versao, estado: estadoMasmorra,
          tamanho: {
            largura: estadoMasmorra.mapa.largura,
            altura: estadoMasmorra.mapa.altura,
            automatico: false,
            rotulo: rotuloGrade(
              estadoMasmorra.mapa.largura, estadoMasmorra.mapa.altura,
            ),
            motivo: "masmorra procedural de tamanho variável",
          },
        };
      }
      const usados = new Set<string>();
      const seed = args.seed ?? Math.floor(Math.random() * 1_000_000);
      // Tamanho variado pela situação quando o mestre não fixa a grade:
      // cenário + palavras da cena + participantes + alcance + deslocamento,
      // cobrindo as posições/casas enviadas. Explícito é respeitado.
      const presentes = args.combatentes.filter((c) => c.situacao !== "fora");
      const casasMapa = args.mapa
        ? [
            ...args.mapa.paredes, ...args.mapa.cobertura, ...args.mapa.dificil,
            ...args.mapa.elevacao, ...args.mapa.perigo, ...args.mapa.agua,
            ...args.mapa.objetos, ...args.mapa.terrenos, ...args.mapa.tiles,
            ...args.tiles,
          ]
        : args.tiles;
      const tamanho = escolherTamanhoGrade({
        cenario: args.cenario,
        contexto: `${args.cena} ${args.descricao}`,
        participantes: presentes.length,
        alcanceMaximo: Math.max(
          0,
          ...presentes.flatMap((c) => [
            ...c.armas.map((a) => a.alcance),
            ...c.habilidades.map((h) => h.alcance),
          ]),
        ),
        movimentoMaximo: Math.max(0, ...presentes.map((c) => c.movimento)),
        seed,
        larguraExplicita: args.mapa?.largura ?? args.largura,
        alturaExplicita: args.mapa?.altura ?? args.altura,
        minimoLargura: Math.max(
          8,
          ...presentes.map((c) => c.x + 3),
          ...casasMapa.map((c) => c.x + 1),
        ),
        minimoAltura: Math.max(
          6,
          ...presentes.map((c) => c.y + 3),
          ...casasMapa.map((c) => c.y + 1),
        ),
      });
      const larguraGrade = tamanho.largura;
      const alturaGrade = tamanho.altura;
      const combatentes: Combatente[] = args.combatentes.map((c) => {
        const pvMax = c.pvMax ?? Math.max(c.pv, 1);
        // Quem já entra com PV ≤ 0 nasce no estado vital certo: principal/
        // aliado sangrando (ou morto no limiar), inimigo fora de combate —
        // salvo vital/sangraCompleto explícitos do mestre.
        const sangra =
          c.sangraCompleto ?? (c.lado === "heroi" || c.lado === "aliado");
        const limiar = -Math.max(10, Math.floor(pvMax / 2));
        const vital =
          c.pv > 0
            ? "consciente"
            : c.vital !== "consciente"
              ? c.vital
              : !sangra
                ? "fora"
                : c.pv <= limiar
                  ? "morto"
                  : "sangrando";
        const condicoes = [...c.condicoes];
        const garantir = (nome: string) => {
          if (!condicoes.includes(nome)) condicoes.push(nome);
        };
        if (vital === "sangrando") { garantir("Inconsciente"); garantir("Sangrando"); }
        if (vital === "estabilizado") garantir("Inconsciente");
        if (vital === "morto") garantir("Morto");
        if (vital === "fora") garantir("Fora de combate");
        return {
          ...c,
          // Reenvio da mesma cena sem direção não reseta o sprite: a
          // direção travada atual vence; cena nova sem direção nasce no
          // padrão do lado (normalizarDirecoes ao gravar).
          direcao:
            c.direcao ??
            (atual && atual.cena === args.cena
              ? atual.combatentes.find((o) => o.id === c.id)?.direcao ?? null
              : null),
          // x/y é o canto superior esquerdo da pegada (grande 2×2,
          // enorme 3×3, colossal 6×6): a criatura inteira fica na grade.
          x: Math.min(
            Math.max(0, c.x),
            Math.max(0, larguraGrade - PEGADA_TAMANHO[c.tamanho ?? "medio"]),
          ),
          y: Math.min(
            Math.max(0, c.y),
            Math.max(0, alturaGrade - PEGADA_TAMANHO[c.tamanho ?? "medio"]),
          ),
          id: c.id && !usados.has(c.id) ? (usados.add(c.id), c.id) : slug(c.nome, usados),
          pvMax,
          pmMax: c.pmMax ?? c.pm,
          armaAtual: Math.min(c.armaAtual, c.armas.length - 1),
          vital,
          condicoes: condicoes.slice(0, 16),
          caidoTurnos: 0,
        };
      });
      const ids = new Set(combatentes.map((c) => c.id));
      const ordem =
        args.ordem && args.ordem.length > 0 && args.ordem.every((id) => ids.has(id))
          ? args.ordem
          : [...combatentes].sort((a, b) => b.iniciativa - a.iniciativa).map((c) => c.id);
      const estado: Estado = {
        cena: args.cena,
        descricao: args.descricao,
        cenario: args.cenario,
        luz: args.luz ?? luzDoCenario(args.cenario),
        rodada: args.rodada,
        turnoIndice: Math.min(args.turnoIndice, ordem.length - 1),
        ordem,
        combatentes,
        mapa: args.mapa
          ? {
              ...args.mapa,
              largura: tamanho.largura,
              altura: tamanho.altura,
              tiles: args.tiles.length > 0 ? args.tiles : args.mapa.tiles,
            }
          : montarMapaCenario(
              args.cenario, seed, tamanho.largura, tamanho.altura, args.tiles,
            ),
        itens: args.itens,
        log: [
          ...(args.log.length > 0
            ? args.log
            : [
                `⚔️ Novo confronto: ${args.cena}${args.descricao ? ` — ${args.descricao}` : ""}`,
                `⚔️ TURNO ${args.rodada}`,
              ]),
          `🗺️ Mapa ${tamanho.largura}×${tamanho.altura} (${tamanho.rotulo.toLowerCase()}${tamanho.automatico ? ", automático pela cena" : ""}) — tamanho variado, até 100×100.`,
        ],
        naoLetal: args.naoLetal,
        aliadosAutocontrole: args.aliadosAutocontrole ?? atual?.aliadosAutocontrole ?? true,
        clima: args.clima,
        situacoes: args.situacoes,
        armadilhasDisparadas: [],
        encerrado: null,
        descansoCondicao: args.descansoCondicao ?? atual?.descansoCondicao ?? "normal",
        descansoLocal: args.descansoLocal ?? "",
        // Cena de descanso declarada manda; reenvio da MESMA cena sem
        // declarar mantém a tela como estava (não some no meio do
        // descanso); cena nova sem declarar nasce sem tela.
        descansoCena:
          args.descansoCena ??
          (atual && atual.cena === args.cena ? atual.descansoCena : null),
        // Reenvio da mesma cena sem mapa próprio mantém a masmorra em
        // exploração; cena nova/mapa novo nasce sem mecânica de masmorra.
        masmorra:
          atual && atual.cena === args.cena && !args.mapa
            ? atual.masmorra
            : null,
        ultimoDescanso: atual?.ultimoDescanso ?? null,
        versao: (atual?.versao ?? 0) + 1,
        atualizadoEm: new Date().toISOString(),
        geracao: (atual?.geracao ?? 0) + 1,
        clienteSeq: 0,
      };
      await gravar(ctx, estado, estado);
      return { ok: true, versao: estado.versao, estado, tamanho };
    },
  }),

  batalhaSalvar: defineAction({
    description:
      "Grava o snapshot da batalha depois de uma ação no mapa (posições, PV/PM, rodada, turno e log), para o mestre ler o resultado em batalhaResumo/batalhaEstado. Nunca rejeita por tamanho: log e listas são cortados (últimas 160 linhas). Artes podem vir vazias com retratoRef/spriteFolhaRef/cutinRef — o servidor preserva as artes atuais de cada combatente. Snapshot da mesma geração do confronto é sempre aceito, mesmo com versão atrasada por registros do mestre no meio (rebased: itens/combatentes/linhas de log que o mestre acrescentou são mesclados, o progresso jogado na tela vence); só confronto substituído (geração/cena diferentes) não grava e devolve o estado atual.",
    request: z.object({ estado: estadoSchema }),
    response: z.object({
      ok: z.boolean(),
      versao: z.number(),
      estado: estadoSchema.nullable(),
      rebased: z.boolean(),
    }),
    async handler(ctx, args) {
      const atual = await garantirEstado(ctx);
      if (
        !atual ||
        args.estado.geracao !== atual.geracao ||
        args.estado.cena !== atual.cena
      ) {
        return {
          ok: false,
          versao: atual?.versao ?? 0,
          estado: atual,
          rebased: false,
        };
      }
      const rebased = args.estado.versao !== atual.versao;
      const estado: Estado = {
        ...args.estado,
        log: args.estado.log.slice(-160),
        versao: atual.versao + 1,
        atualizadoEm: new Date().toISOString(),
        geracao: atual.geracao,
        clienteSeq: Math.max(args.estado.clienteSeq, atual.clienteSeq),
      };
      const ehRef = (v: string) => !v || v.startsWith("arte-ref:");
      for (const c of estado.combatentes) {
        const o = atual.combatentes.find((x) => x.id === c.id);
        if (!o) continue;
        // Arte vazia/referência = preserva a arte guardada no servidor.
        if (ehRef(c.retrato)) c.retrato = o.retrato;
        if (ehRef(c.spriteFolha)) c.spriteFolha = o.spriteFolha;
        if (ehRef(c.cutin)) c.cutin = o.cutin;
        for (const h of c.habilidades) {
          const oh = o.habilidades.find((x) => x.id === h.id);
          if (oh && ehRef(h.cutin)) h.cutin = oh.cutin;
        }
        // Snapshot sem direção não reseta o sprite para o estado zero.
        if (!c.direcao) c.direcao = o.direcao;
        // Snapshot sem sala da masmorra não acorda monstro dormente.
        if (!c.salaId && o.salaId) c.salaId = o.salaId;
      }
      // Masmorra: snapshot sem ela não apaga a exploração; no rebase,
      // o descoberto dos dois lados se soma (explorado/detectadas e
      // salas/portas/baús já revelados/abertos nunca voltam a ocultar).
      if (!estado.masmorra && atual.masmorra) {
        estado.masmorra = atual.masmorra;
      } else if (estado.masmorra && atual.masmorra) {
        const m = estado.masmorra;
        const o = atual.masmorra;
        m.explorado = [...new Set([...m.explorado, ...o.explorado])].slice(0, 10000);
        m.detectadas = [...new Set([...m.detectadas, ...o.detectadas])].slice(0, 200);
        for (const sala of m.salas) {
          const outra = o.salas.find((x) => x.id === sala.id);
          if (outra?.revelada) sala.revelada = true;
          if (outra?.limpa) sala.limpa = true;
        }
        for (const porta of m.portas) {
          const outra = o.portas.find((x) => x.id === porta.id);
          if (outra?.aberta) { porta.aberta = true; porta.trancada = false; }
          if (outra?.descoberta) porta.descoberta = true;
        }
        for (const bau of m.baus) {
          const outro = o.baus.find((x) => x.id === bau.id);
          if (outro?.aberto) { bau.aberto = true; bau.trancado = false; }
          if (outro?.armadilhaDetectada) bau.armadilhaDetectada = true;
          if (outro?.armadilhaDesarmada) bau.armadilhaDesarmada = true;
        }
        if (o.concluida) m.concluida = true;
      }
      if (rebased) {
        // Registros do mestre feitos enquanto o jogador jogava (item na
        // bolsa, aliado chamado, linha no log) não se perdem no rebase.
        for (const o of atual.combatentes) {
          if (!estado.combatentes.some((c) => c.id === o.id)) {
            estado.combatentes.push(o);
            if (!estado.ordem.includes(o.id)) estado.ordem.push(o.id);
          }
        }
        for (const item of atual.itens) {
          if (!estado.itens.some((i) => i.id === item.id)) {
            estado.itens.push(item);
          }
        }
        estado.itens = estado.itens.slice(0, 20);
        // Só linhas do mestre posteriores à última linha comum: linha
        // antiga que o corte de 160 já tirou do snapshot não ressuscita
        // no fim do registro.
        let ultimaComum = -1;
        for (let i = atual.log.length - 1; i >= 0; i--) {
          const linha = atual.log[i];
          if (linha && estado.log.includes(linha)) {
            ultimaComum = i;
            break;
          }
        }
        const faltantes = atual.log
          .slice(ultimaComum + 1)
          .filter((l) => !estado.log.includes(l))
          .slice(-25);
        if (faltantes.length > 0) {
          estado.log = [...estado.log, ...faltantes].slice(-160);
        }
        if (!estado.descansoLocal && atual.descansoLocal) {
          estado.descansoLocal = atual.descansoLocal;
        }
        // Snapshot sem cena de descanso não apaga a declarada pelo
        // mestre no meio do descanso (encerrar na tela grava o objeto
        // com ativa=false, que é preservado como está).
        if (!estado.descansoCena && atual.descansoCena) {
          estado.descansoCena = atual.descansoCena;
        }
        if (!estado.ultimoDescanso && atual.ultimoDescanso) {
          estado.ultimoDescanso = atual.ultimoDescanso;
        }
      }
      await gravar(ctx, estado);
      return { ok: true, versao: estado.versao, estado: null, rebased };
    },
  }),

  batalhaDirecao: defineAction({
    description:
      "Grava só a direção travada para onde os sprites estão olhando (4 sentidos: norte, sul, leste, oeste), sem reenviar o estado inteiro — uso do mestre para corrigir a posição de olhar de alguém; na tela, a direção só muda com ação de verdade (andar/atacar/habilidade/curar/ajudar/interagir/ser atacado/Esperar), nunca ao selecionar ou mirar, e trava nos turnos seguintes até o personagem agir de novo. Versão atrasada (confronto novo do mestre) não grava e devolve o estado atual.",
    request: z.object({
      versao: inteiro(0, 999999999),
      direcoes: z
        .array(
          z.object({
            id: z.string().trim().min(1).max(60),
            direcao: z.enum(["norte", "sul", "leste", "oeste"]),
          }),
        )
        .min(1)
        .transform((a) => a.slice(0, 30)),
    }),
    response: z.object({
      ok: z.boolean(),
      versao: z.number(),
      estado: estadoSchema.nullable(),
    }),
    async handler(ctx, args) {
      const atual = await garantirEstado(ctx);
      if (!atual || args.versao !== atual.versao) {
        return { ok: false, versao: atual?.versao ?? 0, estado: atual };
      }
      const porId = new Map(args.direcoes.map((d) => [d.id, d.direcao]));
      let mudou = false;
      for (const c of atual.combatentes) {
        const nova = porId.get(c.id);
        if (nova && c.direcao !== nova) {
          c.direcao = nova;
          mudou = true;
        }
      }
      if (!mudou) return { ok: true, versao: atual.versao, estado: null };
      const estado: Estado = {
        ...atual,
        versao: atual.versao + 1,
        atualizadoEm: new Date().toISOString(),
      };
      await gravar(ctx, estado);
      return { ok: true, versao: estado.versao, estado: null };
    },
  }),

  batalhaTrocarHeroi: defineAction({
    description:
      "Troca SOMENTE o personagem principal da cena atual pelo principal atual do Painel de Personagens — use quando o jogador trocar de personagem no Painel ou quando a cena/masmorra tiver sido gerada com um herói antigo. Envie em combatente a ficha completa do novo principal (PV/PM, Defesa, iniciativa, resistências, atributos, perícias, armas, habilidades e as artes do Painel em retrato/spriteFolha/cutin e habilidade.cutin, no estilo Record of Lodoss War) e, se a bolsa mudar junto, os itens atuais do grupo em itens. O novo herói entra na mesma casa, direção, sala da masmorra e lugar na ordem de turno do antigo (a vez continua sendo dele se era dele): cena, mapa, masmorra com salas ocultas/portas/baús/armadilhas/chefão, aliados, inimigos, rodada e log ficam intactos, e o confronto guardado (batalhaReiniciar) troca junto. Sem cena ou sem principal no campo, retorna ok=false com o motivo e nada muda. Confira o resultado em batalhaResumo.",
    request: z.object({
      combatente: combatenteEntradaSchema,
      // Bolsa atual do grupo; omitida = itens atuais do campo.
      itens: listaCortada(itemSchema, 20).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      motivo: z.string(),
      versao: z.number(),
      resumo: resumoSchema.nullable(),
    }),
    async handler(ctx, args) {
      const atual = await garantirEstado(ctx);
      if (!atual) {
        return {
          ok: false,
          motivo:
            "Campo vazio, sem cena para trocar o herói: monte o confronto primeiro (batalhaEncontro ou gerarMasmorra).",
          versao: 0,
          resumo: null,
        };
      }
      const antigo = atual.combatentes.find((c) => c.lado === "heroi");
      if (!antigo) {
        return {
          ok: false,
          motivo:
            "A cena atual não tem personagem principal (lado heroi) para trocar.",
          versao: atual.versao,
          resumo: montarResumo(atual),
        };
      }
      const usados = new Set(
        atual.combatentes.filter((c) => c.id !== antigo.id).map((c) => c.id),
      );
      const novo: Combatente = combatenteSchema.parse({
        ...args.combatente,
        lado: "heroi",
        id:
          args.combatente.id && !usados.has(args.combatente.id)
            ? args.combatente.id
            : slug(args.combatente.nome, usados),
        pvMax: args.combatente.pvMax ?? Math.max(args.combatente.pv, 1),
        pmMax: args.combatente.pmMax ?? args.combatente.pm,
      });
      const estado = trocarHeroiNoEstado(atual, novo, args.itens);
      if (!estado) {
        return {
          ok: false,
          motivo: "Não consegui trocar o herói da cena atual.",
          versao: atual.versao,
          resumo: montarResumo(atual),
        };
      }
      // O confronto guardado troca junto: reiniciar não traz o herói
      // antigo de volta.
      const linha = await lerLinha(ctx);
      const guardado = linha ? parseEstado(linha.encontro) : null;
      const encontroTrocado =
        guardado && guardado.cena === atual.cena
          ? trocarHeroiNoEstado(guardado, novo, args.itens)
          : null;
      const encontro: Estado = encontroTrocado
        ? {
            ...encontroTrocado,
            versao: estado.versao,
            geracao: estado.geracao,
            atualizadoEm: estado.atualizadoEm,
          }
        : estado;
      await gravar(ctx, estado, encontro);
      return {
        ok: true,
        motivo: "",
        versao: estado.versao,
        resumo: montarResumo(estado),
      };
    },
  }),

  batalhaReiniciar: defineAction({
    description:
      "Reinicia a batalha para o confronto inicial guardado (o último enviado pelo mestre via batalhaEncontro), desfazendo as ações já feitas no mapa. Sem confronto guardado — campo zerado, aguardando a próxima cena — o campo continua vazio (estado null): nenhum confronto de teste é remontado.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), estado: estadoSchema.nullable() }),
    async handler(ctx): Promise<{ ok: true; estado: Estado | null }> {
      const atual = await garantirEstado(ctx);
      const linha = await lerLinha(ctx);
      const guardado = linha ? parseEstado(linha.encontro) : null;
      if (!guardado) {
        await gravar(ctx, null, null);
        return { ok: true, estado: null };
      }
      const estado: Estado = {
        ...guardado,
        versao: (atual?.versao ?? guardado.versao) + 1,
        atualizadoEm: new Date().toISOString(),
        geracao: (atual?.geracao ?? guardado.geracao) + 1,
        clienteSeq: 0,
      };
      await gravar(ctx, estado, estado);
      return { ok: true, estado };
    },
  }),

  gerarMasmorra: defineAction({
    description:
      "Gera uma MASMORRA procedural de tamanho variável no Campo de Batalha, com o conteúdo das salas OCULTO: várias salas ligadas por corredores (pequena ~6 salas, media ~8, grande ~11, enorme ~15; grade varia com a seed), portas comuns/trancadas e uma secreta, armadilhas escondidas no chão que disparam ao pisar (espinhos, dardos envenenados, lâmina, fosso, chamas, rede, gás sonífero — com resistência/CD/dano/efeito do motor de vínculos), encontros com monstros dormentes por sala (goblins, esqueletos, cultistas de Tenebra, orcs, salteadoras, lobos, escorpião gigante, qareen, arqueiros, cavaleiro — sprite chibi Lodoss/retrato/cut-in da biblioteca genérica), baús de tesouro trancados/armadilhados (moedas, poções, antídoto, flechas de fogo, gemas, relíquias e a chave do chefão escondida antes dele), sala segura de descanso e CHEFÃO na sala do fundo. Névoa de guerra cobre o não explorado: sala só revela ao abrir a porta ou entrar, armadilha só aparece ao disparar ou ser detectada no Procurar, monstro dormente não entra no turno nem aparece; entre combates vale exploração livre com aliados seguindo o principal, e vitória é derrotar o chefão sem inimigo revelado de pé. Tema cripta/caverna/ruinas/templo define cenário, luz e monstros; nivel escala monstros/armadilhas/tesouro (omitido = nível médio do grupo). O grupo entra pela sala de entrada com PV/PM/itens/artes preservados: sem combatentes, usa o grupo atual do campo (principal/aliados/neutros presentes); com combatentes, usa só quem for heroi/aliado/neutro enviado (artes do Painel) — nunca envie inimigos nem mapa. Sem personagem principal, retorna ok=false com o motivo e nada muda. Substitui a cena atual (geração nova; batalhaReiniciar volta à entrada da mesma masmorra). Acompanhe em batalhaResumo.masmorra e narre sem revelar o que o grupo ainda não descobriu; tesouro coletado entra na bolsa e aparece em tesourosColetados para atualizar o Painel.",
    request: z.object({
      tamanho: z.enum(["pequena", "media", "grande", "enorme"]).default("media"),
      tema: z.enum(["cripta", "caverna", "ruinas", "templo"]).default("cripta"),
      nivel: inteiro(1, 20).optional(),
      seed: z.number().int().optional(),
      nome: textoCortado(80).default(""),
      // Grupo presente (principal/aliados/NPCs com artes do Painel).
      // Omitido/vazio = grupo atual do campo.
      combatentes: listaCortada(combatenteEntradaSchema, 30).default([]),
      // Bolsa do grupo; omitida = itens atuais do campo.
      itens: listaCortada(itemSchema, 20).optional(),
      aliadosAutocontrole: z.boolean().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      motivo: z.string(),
      versao: z.number(),
      estado: estadoSchema.nullable(),
      resumo: resumoSchema.nullable(),
    }),
    async handler(ctx, args) {
      const atual = await garantirEstado(ctx);
      const usadosGrupo = new Set<string>();
      const grupoEnviado: Combatente[] = args.combatentes
        .filter((c) => c.lado !== "inimigo" && c.situacao !== "fora")
        .map((c) =>
          combatenteSchema.parse({
            ...c,
            id:
              c.id && !usadosGrupo.has(c.id)
                ? (usadosGrupo.add(c.id), c.id)
                : slug(c.nome, usadosGrupo),
            pvMax: c.pvMax ?? Math.max(c.pv, 1),
            pmMax: c.pmMax ?? c.pm,
          }),
        );
      const grupo =
        grupoEnviado.length > 0
          ? grupoEnviado
          : (atual?.combatentes.filter(
              (c) => c.lado !== "inimigo" && c.situacao !== "fora",
            ) ?? []);
      if (!grupo.some((c) => c.lado === "heroi")) {
        return {
          ok: false,
          motivo:
            "A masmorra precisa do personagem principal no campo: monte o grupo primeiro (batalhaEncontro com principal e aliados) ou envie combatentes com lado heroi.",
          versao: atual?.versao ?? 0,
          estado: atual,
          resumo: montarResumo(atual),
        };
      }
      const estado = montarEstadoMasmorra({
        atual,
        grupo,
        itens: args.itens ?? atual?.itens ?? [],
        config: {
          tamanho: args.tamanho, tema: args.tema, nivel: args.nivel,
          seed: args.seed, nome: args.nome,
        },
        aliadosAutocontrole: args.aliadosAutocontrole,
      });
      await gravar(ctx, estado, estado);
      return {
        ok: true, motivo: "", versao: estado.versao, estado,
        resumo: montarResumo(estado),
      };
    },
  }),

  montarCenario: defineAction({
    description:
      "Gera o mapa de um cenário por tipo de local (taverna, floresta, cripta, rua, estrada, navio, caverna, templo, pantano, neve, campo, deserto, praia, ruinas, vazio) com tileset CraftPix daquele lugar (recortes das folhas do pacote + tiles irmãos no mesmo estilo) e autotile de 8 vizinhos: rio serpenteando conectado com curvas, margem, espuma e juncos, caminho/estrada contínuos com ponte sobre a água, calçada/tapete/passarela/lama/gelo/penhasco sem quadrados soltos, composição com landmark, clareiras e bosques agrupados, paredes/obstáculos, cobertura, terreno difícil, elevação, perigos, água e objetos, junto da iluminação do local, numa grade de tamanho VARIADO conforme a situação, ATÉ 100×100 — nunca sempre 100×100 nem sempre o mesmo tamanho: omita largura/altura e o campo escolhe pelo cenário/contexto (ambiente fechado pequeno ~16×12 a 20×14; taverna/casa/câmara/cripta ~24×16 a 30×20; rua/estrada/floresta/ruínas/praia ~30×20 a 40×26; campo aberto/pântano/neve/deserto com atiradores ou muitos participantes até 60×40; batalha enorme de cerco/exército/colossal/perseguição longa 70×50 até 100×100 só quando a cena pedir), considerando participantes, alcance e deslocamento quando informados; largura/altura explícitas são respeitadas até 100×100. Tiles personalizados por casa opcionais. As casas de perigo geradas (armadilha de espinhos, areia movediça, lareira, brasero, lago congelado, fenda...) têm efeito ligado pelo rótulo e disparam ao pisar/entrar. Usado pela tela (menu Mapa, fora de combate) para trocar o cenário; durante o combate o cenário é travado e só o mestre muda via batalhaEncontro.",
    request: z.object({
      cenario: cenarioEnum,
      seed: z.number().int().optional(),
      // Omita para tamanho automático variado pela cena (até 100×100);
      // envie para respeitar um tamanho explícito até 100×100.
      largura: inteiro(8, 100).optional(),
      altura: inteiro(6, 100).optional(),
      // Contexto da cena para a escolha automática (ex.: "quarto da
      // estalagem", "beco", "cerco à muralha") e escala do confronto.
      contexto: z.string().max(240).default(""),
      participantes: inteiro(0, 30).default(0),
      alcanceMaximo: inteiro(0, 40).default(0),
      movimentoMaximo: inteiro(0, 20).default(0),
      tiles: listaCortada(tileSchema, 10000).default([]),
    }),
    response: z.object({
      cenario: cenarioEnum,
      nome: z.string(),
      seed: z.number().int(),
      luz: z.enum(["clara", "fraca", "escuridao"]),
      mapa: mapaSchema,
      tamanho: tamanhoGradeSchema,
    }),
    async handler(_ctx, args) {
      const seed = args.seed ?? Math.floor(Math.random() * 1_000_000);
      const tamanho = escolherTamanhoGrade({
        cenario: args.cenario,
        contexto: args.contexto,
        participantes: args.participantes,
        alcanceMaximo: args.alcanceMaximo,
        movimentoMaximo: args.movimentoMaximo,
        seed,
        larguraExplicita: args.largura,
        alturaExplicita: args.altura,
        minimoLargura: Math.max(8, ...args.tiles.map((t) => t.x + 1)),
        minimoAltura: Math.max(6, ...args.tiles.map((t) => t.y + 1)),
      });
      return {
        cenario: args.cenario,
        nome: CENARIO_NOMES[args.cenario],
        seed,
        luz: luzDoCenario(args.cenario),
        mapa: montarMapaCenario(
          args.cenario, seed, tamanho.largura, tamanho.altura, args.tiles,
        ),
        tamanho,
      };
    },
  }),

  encerrarCombate: defineAction({
    description:
      "Encerra o combate atual: arquiva cena, cenário, resultado, rodadas e log no histórico e LIMPA o campo (batalhaEstado passa a retornar estado null), para o próximo confronto começar do zero, só com quem estiver na próxima cena.",
    request: z.object({ resultado: z.string().max(200).default("") }),
    response: z.object({ ok: z.literal(true), arquivado: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; arquivado: boolean }> {
      const atual = await garantirEstado(ctx);
      let arquivado = false;
      if (atual) {
        const db = ctx.db<typeof schema>();
        await db.insert(schema.battleHistory).values({
          name: atual.cena,
          scene: atual.descricao,
          scenario: atual.cenario,
          result: args.resultado || atual.encerrado || "",
          rounds: atual.rodada,
          logJson: JSON.stringify(atual.log.slice(-120)),
        });
        arquivado = true;
      }
      await gravar(ctx, null, null);
      return { ok: true, arquivado };
    },
  }),

  historico: defineAction({
    description:
      "Lista os combates já encerrados nesta instalação do mundo aberto (cena, cenário, resultado, rodadas e log), do mais recente ao mais antigo.",
    request: z.object({ limit: inteiro(1, 50).default(20) }),
    response: z.object({
      combates: z.array(
        z.object({
          id: z.number(),
          nome: z.string(),
          cena: z.string(),
          cenario: z.string(),
          resultado: z.string(),
          rodadas: z.number(),
          registro: z.array(z.string()),
          quando: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.battleHistory)
        .orderBy(desc(schema.battleHistory.id))
        .limit(args.limit);
      return {
        combates: rows.map((r) => {
          let registro: string[] = [];
          try {
            const parsed = z.array(z.string()).safeParse(JSON.parse(r.logJson));
            if (parsed.success) registro = parsed.data;
          } catch { /* registro ilegível vira lista vazia */ }
          return {
            id: r.id,
            nome: r.name,
            cena: r.scene,
            cenario: r.scenario,
            resultado: r.result,
            rodadas: r.rounds,
            registro,
            quando: r.createdAt.toISOString(),
          };
        }),
      };
    },
  }),
} satisfies ActionsModule;
