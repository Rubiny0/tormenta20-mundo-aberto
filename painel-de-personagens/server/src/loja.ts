// Loja imersiva do Painel (pedido do jogador): nada de comprar itens
// pela Wiki — a Wiki de Itens é só consulta, sem botão de compra e sem
// adicionar item por ela. Comprar/vender só na aba Loja, bloqueada por
// padrão e desbloqueada apenas na presença de mercadores, lojas,
// feiras, ferreiros, alquimistas etc. na cena (o mestre abre/fecha).
//
// O estoque NÃO é conhecido de antemão pelo jogador: cada mercador/loja
// tem itens próprios e imprevisíveis, sorteados aqui conforme o tipo
// de loja, o tamanho do lugar e a raridade — nem todo item da Wiki
// aparece, quantidades são limitadas, o preço varia do de tabela, pode
// esgotar e muda entre visitas e mercadores. O mestre também pode
// montar o estoque na mão (item da história, mercadoria especial).

import { normalizarTexto, type ItemCatalogoCriacao } from "./criacao-regras";

export type TipoLoja =
  | "geral" | "ferreiro" | "alquimista" | "feira" | "mercado"
  | "magica" | "templo" | "contrabandista" | "viajante";
export type TamanhoLugar = "aldeia" | "vila" | "cidade" | "metropole";
export type RaridadeEstoque = "comum" | "incomum" | "raro" | "muito_raro";

export const ROTULO_TIPO_LOJA: Record<TipoLoja, string> = {
  geral: "Mercador geral",
  ferreiro: "Ferreiro / armeiro",
  alquimista: "Alquimista",
  feira: "Feira",
  mercado: "Mercado",
  magica: "Loja de itens mágicos",
  templo: "Templo",
  contrabandista: "Contrabandista",
  viajante: "Mercador viajante",
};

export interface ItemEstoqueGerado {
  nome: string;
  categoria: ItemCatalogoCriacao["categoria"];
  grupo: string;
  raridade: RaridadeEstoque;
  quantidade: number;
  precoTO: number;
  valorTO: number;
  peso: number;
  dano: string;
  critico: string;
  alcance: string;
  descricao: string;
}

function raridadePorPreco(precoT: number): RaridadeEstoque {
  if (precoT <= 60) return "comum";
  if (precoT <= 400) return "incomum";
  if (precoT <= 2000) return "raro";
  return "muito_raro";
}

// O que cada tipo de mercador costuma ter na prateleira. Grupo/categoria
// vêm do catálogo embutido (o mesmo da Wiki — mas só uma fração dele,
// sorteada, aparece em cada loja; o jogador não sabe qual).
function combinaComTipo(item: ItemCatalogoCriacao, tipo: TipoLoja): boolean {
  const grupo = normalizarTexto(item.grupo);
  const nome = normalizarTexto(item.nome);
  const prof = normalizarTexto(item.proficiencia);
  // Serviço não é mercadoria de prateleira; melhoria/material especial é
  // trabalho encomendado ao mestre, não item pronto para comprar.
  if (grupo.includes("servicos") || grupo.includes("melhorias")
    || grupo.includes("materiais especiais")) return false;
  const alquimico = grupo.includes("alquimic") || grupo.includes("catalizador")
    || grupo.includes("veneno");
  const esoterico = grupo.includes("esoteric");
  const alimentacao = grupo.includes("alimentacao");
  const vestuario = grupo.includes("vestuario") || grupo.includes("vestiveis");
  const ferramenta = grupo.includes("ferramenta");
  const aventura = grupo.includes("equipamento de aventura");
  const municao = grupo.includes("municao");
  const animal = grupo.includes("animais");
  const veiculo = grupo.includes("veiculos");
  const armaSimples = item.categoria === "arma" && prof.includes("simples");
  const armaExotica = grupo.includes("exotica") || grupo.includes("armas de fogo");
  const pocao = /(pocao|oleo|elixir|pergaminho)/.test(nome);

  switch (tipo) {
    case "ferreiro":
      return item.categoria === "arma" || item.categoria === "armadura"
        || item.categoria === "escudo" || municao
        || (ferramenta && /(martelo|tenaz|bigorna|lima|ferro|aco)/.test(nome));
    case "alquimista":
      return alquimico || pocao || (esoterico && Math.random() < 0.5);
    case "feira":
      return vestuario || alimentacao || aventura || ferramenta || animal
        || armaSimples || (item.categoria === "consumivel" && !alquimico);
    case "mercado":
      return vestuario || alimentacao || aventura || ferramenta || animal
        || municao || armaSimples || item.categoria === "escudo"
        || (item.categoria === "consumivel" && !grupo.includes("veneno"));
    case "magica":
      return esoterico || pocao || alquimico
        || /(magic|reliquia|artefato|encantad|anel|amuleto|varinha|cajado|orbe)/.test(nome);
    case "templo":
      return alimentacao || pocao
        || /(simbolo sagrado|agua benta|incenso|vela|rosario|unguento|kit de medicamentos)/.test(nome)
        || (vestuario && /(habito|tunica|manto)/.test(nome));
    case "contrabandista":
      return grupo.includes("veneno") || armaExotica || alquimico
        || item.categoria === "tesouro"
        || (item.precoT ?? 0) >= 300;
    case "viajante":
      return aventura || alimentacao || ferramenta || municao || armaSimples
        || (item.categoria === "consumivel" && !grupo.includes("veneno"))
        || (vestuario && Math.random() < 0.4);
    case "geral":
    default:
      return !veiculo && !animal
        && (aventura || ferramenta || vestuario || alimentacao || municao
          || armaSimples || item.categoria === "escudo"
          || item.categoria === "armadura"
          || (item.categoria === "consumivel" && !grupo.includes("veneno"))
          || item.categoria === "item" || item.categoria === "equipamento");
  }
}

const PERFIL_TAMANHO: Record<TamanhoLugar, {
  itens: [number, number];
  tetoPrecoT: number;
  pesos: Record<RaridadeEstoque, number>;
}> = {
  // Aldeia: pouca coisa, quase tudo comum e barato.
  aldeia: { itens: [6, 9], tetoPrecoT: 150, pesos: { comum: 82, incomum: 16, raro: 2, muito_raro: 0 } },
  vila: { itens: [9, 13], tetoPrecoT: 600, pesos: { comum: 68, incomum: 26, raro: 6, muito_raro: 0 } },
  cidade: { itens: [13, 18], tetoPrecoT: 4000, pesos: { comum: 52, incomum: 32, raro: 13, muito_raro: 3 } },
  metropole: { itens: [18, 26], tetoPrecoT: 30000, pesos: { comum: 40, incomum: 34, raro: 19, muito_raro: 7 } },
};

function inteiroEntre(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copia[i] as T;
    copia[i] = copia[j] as T;
    copia[j] = tmp;
  }
  return copia;
}

function sortearRaridade(pesos: Record<RaridadeEstoque, number>): RaridadeEstoque {
  const total = pesos.comum + pesos.incomum + pesos.raro + pesos.muito_raro;
  let sorteio = Math.random() * total;
  for (const raridade of ["comum", "incomum", "raro", "muito_raro"] as const) {
    sorteio -= pesos[raridade];
    if (sorteio <= 0) return raridade;
  }
  return "comum";
}

function quantidadeEstoque(item: ItemCatalogoCriacao, raridade: RaridadeEstoque): number {
  const grupo = normalizarTexto(item.grupo);
  if (raridade === "muito_raro" || raridade === "raro") return 1;
  if (grupo.includes("municao")) return inteiroEntre(2, 6);
  if (item.categoria === "consumivel") return inteiroEntre(1, 5);
  if (item.categoria === "arma" || item.categoria === "armadura"
    || item.categoria === "escudo") return inteiroEntre(1, 2);
  return inteiroEntre(1, 4);
}

// Preço deste mercador: varia em torno do de tabela (pechincha, escassez,
// lugar caro) e arredonda para um valor "de feira" em T$.
function precoDoMercador(precoT: number, tipo: TipoLoja): number {
  const faixa: Record<TipoLoja, [number, number]> = {
    geral: [0.9, 1.2], ferreiro: [0.95, 1.25], alquimista: [0.95, 1.3],
    feira: [0.8, 1.1], mercado: [0.85, 1.15], magica: [1.1, 1.6],
    templo: [0.8, 1.05], contrabandista: [1.2, 1.9], viajante: [1.0, 1.4],
  };
  const [min, max] = faixa[tipo];
  const bruto = precoT * (min + Math.random() * (max - min));
  const arredondado = bruto < 10
    ? Math.max(1, Math.round(bruto))
    : bruto < 100 ? Math.round(bruto / 5) * 5
    : Math.round(bruto / 10) * 10;
  return Math.round((arredondado / 10) * 100) / 100; // T$ -> TO
}

/**
 * Sorteia o estoque de um mercador/loja. Cada abertura gera um estoque
 * novo e imprevisível: o jogador só descobre o que tem ao entrar.
 */
export function gerarEstoqueLoja(
  catalogo: ItemCatalogoCriacao[], tipo: TipoLoja, tamanho: TamanhoLugar,
): ItemEstoqueGerado[] {
  const perfil = PERFIL_TAMANHO[tamanho];
  const candidatos = catalogo.filter((item) =>
    item.precoT != null && item.precoT > 0 && item.precoT <= perfil.tetoPrecoT
    && combinaComTipo(item, tipo));
  const porRaridade = new Map<RaridadeEstoque, ItemCatalogoCriacao[]>();
  for (const item of embaralhar(candidatos)) {
    const raridade = raridadePorPreco(item.precoT ?? 0);
    const lista = porRaridade.get(raridade) ?? [];
    lista.push(item);
    porRaridade.set(raridade, lista);
  }
  const total = inteiroEntre(perfil.itens[0], perfil.itens[1]);
  const escolhidos: ItemCatalogoCriacao[] = [];
  const jaTem = new Set<string>();
  // Básicos que quase todo mercador do tipo tem (mas nem sempre, e nunca
  // a lista inteira da Wiki): garante utilidade sem previsibilidade.
  for (let tentativa = 0; tentativa < total * 12 && escolhidos.length < total; tentativa++) {
    const raridade = sortearRaridade(perfil.pesos);
    const lista = porRaridade.get(raridade) ?? [];
    const item = lista.find((i) => !jaTem.has(normalizarTexto(i.nome)));
    if (!item) continue;
    jaTem.add(normalizarTexto(item.nome));
    escolhidos.push(item);
  }
  // Se a raridade sorteada esvaziou (loja especializada em lugar pequeno),
  // completa com o que houver do tipo, ainda sorteado.
  if (escolhidos.length < Math.min(total, candidatos.length)) {
    for (const item of embaralhar(candidatos)) {
      if (escolhidos.length >= total) break;
      const chave = normalizarTexto(item.nome);
      if (jaTem.has(chave)) continue;
      jaTem.add(chave);
      escolhidos.push(item);
    }
  }
  return escolhidos
    .map((item) => {
      const precoT = item.precoT ?? 0;
      const raridade = raridadePorPreco(precoT);
      return {
        nome: item.nome,
        categoria: item.categoria,
        grupo: item.grupo,
        raridade,
        quantidade: quantidadeEstoque(item, raridade),
        precoTO: precoDoMercador(precoT, tipo),
        valorTO: Math.round((precoT / 10) * 100) / 100,
        peso: item.espacos,
        dano: item.dano,
        critico: item.critico,
        alcance: item.alcance,
        descricao: [item.descricao, item.propriedades].filter(Boolean).join("\n"),
      };
    })
    .sort((a, b) => a.precoTO - b.precoTO || a.nome.localeCompare(b.nome, "pt-BR"));
}
