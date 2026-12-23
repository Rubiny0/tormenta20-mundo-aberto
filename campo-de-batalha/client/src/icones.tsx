// Ícones pixel-art da HUD, recortados das folhas enviadas pelo jogador
// (Full_Spritesheet: itens/armas/armaduras/habilidades/condições e
// Spritesheet_UI_Flat: check/xis/seta/play), com o fundo branco removido
// e reunidos num atlas transparente (assets/icones-hud.webp, células de
// 32×32, 10 colunas × 12 linhas). Renderização pixel-perfect
// (image-rendering: pixelated), sem fundo branco vazando sobre a HUD
// azul-petróleo. O ícone de cada arma/habilidade/item/armadura/condição
// é escolhido pelo nome (e pelo efeito), para qualquer conteúdo que o
// mestre enviar no encontro já nascer com o desenho condizente; o campo
// opcional `icone` do encontro pode forçar uma chave deste catálogo.

import { memo } from "react";
import atlasIcones from "./assets/icones-hud.webp";

const COLUNAS = 10;
const LINHAS = 12;

/** Catálogo: chave -> [coluna, linha] no atlas. */
export const ICONES = {
  coracao: [0, 0], "cruz-cura": [1, 0], "gota-sangue": [2, 0], estrela: [3, 0],
  escudo: [4, 0], "escudo-verde": [5, 0], "escudo-roxo": [6, 0], "escudo-ciano": [7, 0],
  "escudo-dourado": [8, 0], "escudo-vermelho": [9, 0], livro: [0, 1], "livro-magia": [1, 1],
  varinha: [2, 1], "varinha-azul": [3, 1], "varinha-roxa": [4, 1], coruja: [5, 1],
  trevo: [6, 1], mascara: [7, 1], "portal-azul": [8, 1], "portal-verde": [9, 1],
  fogo: [0, 2], "bola-fogo": [1, 2], raio: [2, 2], "raio-azul": [3, 2],
  gelo: [4, 2], misseis: [5, 2], "magia-azul": [6, 2], veneno: [7, 2],
  sono: [8, 2], confuso: [9, 2], atordoado: [0, 3], medo: [1, 3],
  olho: [2, 3], teia: [3, 3], botas: [4, 3], "botas-azuis": [5, 3],
  "espadas-cruzadas": [6, 3], espada: [7, 3], "espada-longa": [8, 3], "espada-curta": [9, 3],
  adaga: [0, 4], cimitarra: [1, 4], machado: [2, 4], maca: [3, 4],
  lanca: [4, 4], arco: [5, 4], "arco-magico": [6, 4], besta: [7, 4],
  cajado: [8, 4], "cajado-cristal": [9, 4], "cajado-olho": [0, 5], luva: [1, 5],
  garra: [2, 5], "esfera-azul": [3, 5], pocao: [4, 5], "pocao-azul": [5, 5],
  "pocao-verde": [6, 5], "pocao-roxa": [7, 5], "flor-cura": [8, 5], pergaminho: [9, 5],
  chave: [0, 6], chaves: [1, 6], bau: [2, 6], "bau-vermelho": [3, 6],
  saco: [4, 6], moeda: [5, 6], moedas: [6, 6], gema: [7, 6],
  cristal: [8, 6], anel: [9, 6], amuleto: [0, 7], coroa: [1, 7],
  pao: [2, 7], comida: [3, 7], erva: [4, 7], cogumelo: [5, 7],
  osso: [6, 7], pena: [7, 7], dado: [8, 7], lupa: [9, 7],
  "armadura-prata": [0, 8], "armadura-azul": [1, 8], "armadura-couro": [2, 8], "armadura-verde": [3, 8],
  "armadura-dourada": [4, 8], "armadura-roxa": [5, 8], "armadura-vermelha": [6, 8], "manto-roxo": [7, 8],
  "manto-azul": [8, 8], tunica: [9, 8], "tunica-azul": [0, 9], elmo: [1, 9],
  "elmo-chifres": [2, 9], capa: [3, 9], luvas: [4, 9], cinto: [5, 9],
  "coracao-roxo": [6, 9], "coracao-azul": [7, 9], "coracao-verde": [8, 9], "gota-azul": [9, 9],
  "gota-roxa": [0, 10], "estrela-azul": [1, 10], "estrela-verde": [2, 10], pedra: [3, 10],
  plantas: [4, 10], "golpe-poderoso": [5, 10], trespassar: [6, 10], "ataque-duplo": [7, 10],
  guerreiro: [9, 10], "mascara-roxa": [0, 11], silencio: [1, 11], check: [2, 11],
  xis: [3, 11], seta: [4, 11], play: [5, 11], "caixa-check": [6, 11],
  "caixa-seta": [7, 11], "caixa-x": [8, 11],
} as const;

export type NomeIcone = keyof typeof ICONES;

export function ehNomeIcone(valor: string | undefined): valor is NomeIcone {
  return !!valor && valor in ICONES;
}

/** Ícone pixel-art decorativo (o rótulo de texto continua ao lado). */
export const Icone = memo(function Icone({
  nome,
  tamanho = 22,
  className = "",
}: {
  nome: NomeIcone;
  tamanho?: number;
  className?: string;
}) {
  const [col, lin] = ICONES[nome];
  return (
    <span
      aria-hidden="true"
      className={`hud-icone ${className}`}
      style={{
        width: tamanho,
        height: tamanho,
        backgroundImage: `url(${atlasIcones})`,
        backgroundSize: `${COLUNAS * tamanho}px ${LINHAS * tamanho}px`,
        backgroundPosition: `${-col * tamanho}px ${-lin * tamanho}px`,
      }}
    />
  );
});

const normalizar = (texto: string) =>
  texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Primeira regra cuja palavra aparece no texto. */
function porPalavras(texto: string, regras: [RegExp, NomeIcone][], padrao: NomeIcone): NomeIcone {
  const t = normalizar(texto);
  for (const [padraoRegex, icone] of regras) {
    if (padraoRegex.test(t)) return icone;
  }
  return padrao;
}

const REGRAS_ARMA: [RegExp, NomeIcone][] = [
  [/misseis|missil/, "misseis"],
  [/bola de fogo|explosao de fogo/, "bola-fogo"],
  [/relampago|raio/, "raio-azul"],
  [/gelo|congel/, "gelo"],
  [/cajado.*cristal|cristal.*cajado/, "cajado-cristal"],
  [/cajado|bordao/, "cajado"],
  [/varinha/, "varinha-azul"],
  [/arco.*mag|arco.*elf/, "arco-magico"],
  [/arco/, "arco"],
  [/besta|pistola|mosquete|arcabuz/, "besta"],
  [/adaga|punhal|faca/, "adaga"],
  [/cimitarra|alfange/, "cimitarra"],
  [/machado/, "machado"],
  [/martelo|maca|clava|porrete/, "maca"],
  [/lanca|pique|alabarda|tridente|azagaia/, "lanca"],
  [/garra|mordida|presa/, "garra"],
  [/punho|soco|luva|chute/, "luva"],
  [/espada longa|espada bastarda|montante|espada grande/, "espada-longa"],
  [/espada curta/, "espada-curta"],
  [/espada|lamina|sabre|florete|katana/, "espada"],
  [/escudo/, "escudo"],
  [/chama|fogo|incendi/, "fogo"],
  [/veneno|peconha/, "veneno"],
  [/magia|arcana|projetil|energia/, "magia-azul"],
  [/pedra|funda/, "pedra"],
];

export function iconeArma(nome: string, explicito?: string): NomeIcone {
  if (ehNomeIcone(explicito)) return explicito;
  return porPalavras(nome, REGRAS_ARMA, "espada");
}

export function iconeHabilidade(
  h: { id?: string; nome: string; descricao?: string; efeito?: string; icone?: string },
): NomeIcone {
  if (ehNomeIcone(h.icone)) return h.icone;
  const texto = `${h.id ?? ""} ${h.nome} ${h.descricao ?? ""}`;
  const porNome = porPalavras(texto, [
    [/marca.*presa|presa.*marcada|marcar.*alvo/, "olho"],
    [/golpe relampago|punho.*relampago/, "raio"],
    [/controlar plantas|raizes|plantas|vinha/, "plantas"],
    [/armadura de allihanna/, "escudo-verde"],
    [/ataque poderoso|golpe poderoso/, "golpe-poderoso"],
    [/trespassar|atravessar/, "trespassar"],
    [/ataque duplo|golpe duplo|dois ataques|ataque.*duas vezes/, "ataque-duplo"],
    [/misseis|missil/, "misseis"],
    [/bola de fogo/, "bola-fogo"],
    [/relampago|raio|trovao/, "raio-azul"],
    [/gelo|congel|neve|frio/, "gelo"],
    [/chama|fogo|incendi|queimar/, "fogo"],
    [/curar|cura|restabelec|sarar/, "cruz-cura"],
    [/veneno|peconha|toxina/, "veneno"],
    [/medo|terror|pavor|assustar/, "medo"],
    [/sono|dormir|sonolencia/, "sono"],
    [/invisivel|furtiv|esconder|ocultar/, "olho"],
    [/furia|ira|raiva/, "fogo"],
    [/escudo|protecao|defesa|armadura|barreira/, "escudo-ciano"],
    [/bencao|abencoar|sagrad|divin/, "cruz-cura"],
    [/maldicao|amaldi/, "mascara-roxa"],
    [/velocidade|rapidez|passo|corrida|agilidade/, "botas-azuis"],
    [/forca|poderio|musculo/, "luva"],
    [/sabedoria|conhecimento|mente|inteligencia/, "coruja"],
    [/sorte|destino|fortuna/, "trevo"],
    [/teia|enred|prender|amarrar/, "teia"],
    [/magia|arcana|feitico|encantamento/, "portal-azul"],
    [/espada|lamina|golpe|corte/, "golpe-poderoso"],
    [/arco|flecha|tiro/, "arco"],
  ], "estrela");
  if (porNome !== "estrela") return porNome;
  switch (h.efeito) {
    case "ataque": return "espadas-cruzadas";
    case "cura": return "cruz-cura";
    case "buff": return "estrela-azul";
    case "condicao": return "teia";
    default: return "livro-magia";
  }
}

export function iconeItem(
  item: { nome: string; descricao?: string; efeito?: string; icone?: string },
): NomeIcone {
  if (ehNomeIcone(item.icone)) return item.icone;
  const texto = `${item.nome} ${item.descricao ?? ""}`;
  const porNome = porPalavras(texto, [
    [/balsamo/, "flor-cura"],
    [/pocao.*cura|cura.*pocao|elixir.*cura/, "pocao-verde"],
    [/forca do touro|forca/, "pocao-roxa"],
    [/veneno|toxina/, "pocao-roxa"],
    [/bomba|explosivo|granada|fogo alquimico/, "bola-fogo"],
    [/pergaminho|mapa|carta/, "pergaminho"],
    [/chave/, "chave"],
    [/corda/, "cinto"],
    [/tocha|lanterna|vela/, "fogo"],
    [/racao|comida|pao|alimento/, "pao"],
    [/moeda|ouro|tibares|dinheiro/, "moedas"],
    [/gema|rubi|esmeralda|safira|diamante/, "gema"],
    [/cristal/, "cristal"],
    [/anel/, "anel"],
    [/amuleto|colar|talisma|medalhao/, "amuleto"],
    [/coroa|tiara/, "coroa"],
    [/flecha|aljava|virote/, "arco"],
    [/erva|planta|folha/, "erva"],
    [/cogumelo/, "cogumelo"],
    [/osso/, "osso"],
    [/pena/, "pena"],
    [/livro|grimorio|tomo/, "livro-magia"],
    [/bau|cofre/, "bau"],
    [/mochila|saco|bolsa/, "saco"],
    [/escudo/, "escudo"],
    [/elmo|capacete|chapeu/, "elmo"],
    [/capa|manto/, "capa"],
    [/botas|calcado/, "botas"],
    [/luvas|luva/, "luvas"],
    [/armadura|brunea|cota/, "armadura-prata"],
    [/pocao|elixir|frasco|oleo|agua benta/, "pocao-azul"],
  ], "saco");
  if (porNome !== "saco") return porNome;
  // Arma guardada na bolsa ganha o desenho da arma.
  const arma = porPalavras(item.nome, REGRAS_ARMA, "saco");
  if (arma !== "saco") return arma;
  switch (item.efeito) {
    case "cura": return "pocao-verde";
    case "dano": return "bola-fogo";
    case "buff": return "pocao-azul";
    default: return "saco";
  }
}

/** Armadura/roupa do combatente (campo `armadura` ou a aparência). */
export function iconeArmadura(texto: string, explicito?: string): NomeIcone {
  if (ehNomeIcone(explicito)) return explicito;
  return porPalavras(texto, [
    [/manto roxo|robe roxo|tunica roxa/, "manto-roxo"],
    [/manto azul|robe azul/, "manto-azul"],
    [/manto|robe|vestido/, "manto-azul"],
    [/tunica azul/, "tunica-azul"],
    [/tunica|camisa|roupa|farrapos|traje/, "tunica"],
    [/couro|colete|pele/, "armadura-couro"],
    [/dourad|ouro/, "armadura-dourada"],
    [/verde/, "armadura-verde"],
    [/vermelh/, "armadura-vermelha"],
    [/roxa|roxo/, "armadura-roxa"],
    [/azul/, "armadura-azul"],
    [/brunea|escamas|malha|placas|completa|aco|prata|metal/, "armadura-prata"],
    [/escudo/, "escudo"],
    [/elmo|capacete/, "elmo"],
    [/capa/, "capa"],
    [/sem armadura|nenhuma/, "tunica"],
  ], "armadura-prata");
}

export function iconeCondicao(condicao: string): NomeIcone {
  return porPalavras(condicao, [
    [/caido|fora de combate|morto|inconsciente|desmaiado/, "osso"],
    [/enredado|preso|amarrado|imobilizado/, "teia"],
    [/envenenado|veneno|doente|doenca/, "veneno"],
    [/queimando|chamas|fogo/, "fogo"],
    [/congelado|gelo|frio/, "gelo"],
    [/sangrando|sangramento|hemorragia/, "gota-sangue"],
    [/cego|cegueira/, "olho"],
    [/surdo|silencio|mudo/, "silencio"],
    [/atordoado|aturdido|tonto/, "atordoado"],
    [/confuso|confusao/, "confuso"],
    [/medo|abalado|apavorado|assustado/, "medo"],
    [/fascinado|encantado|apaixonado/, "coracao-roxo"],
    [/sono|exausto|fatigado|cansado|sonolento/, "sono"],
    [/lento|lentidao/, "botas"],
    [/paralisado|paralisia/, "raio"],
    [/petrificado|pedra/, "pedra"],
    [/invisivel|oculto|escondido/, "olho"],
    [/marca|presa/, "olho"],
    [/armadura|protecao|escudo|barreira/, "escudo-verde"],
    [/forca do touro/, "elmo-chifres"],
    [/bencao|abencoado|sagrado/, "cruz-cura"],
    [/maldicao|amaldicoado/, "mascara-roxa"],
    [/furia|enfurecido/, "fogo"],
    [/curado|regeneracao/, "coracao-verde"],
    [/voando|voo|levitando/, "pena"],
  ], "estrela");
}
