// Catálogo completo gerado do arquivo de dados do app Tormenta enviado pelo
// jogador (lib_Completa.json, Versao 1.5): 52 raças, 19 classes, 100 origens,
// 20 divindades, 416 poderes, poderes de classe de cada classe (inclui os
// 297 de Herois do Mundo), 248 magias e 244 itens, com suplementos.
// Nomes de raça/divindade seguem o arquivo; o alias guarda o nome do Livro
// Básico quando difere (ex.: Meio-Driade = Dahllan).

export interface HabilidadeCatalogo {
  nivel: number; titulo: string; escolha: boolean; nEscolha: number;
  pericias: string[];
  poderes: { nome: string; texto: string; modificadores: string[] }[];
}
export interface RacaCatalogo {
  nome: string; alias: string; publicacao: string; deslocamento: string; tamanho: string;
  modificadores: { atributo: string; valor: string }[];
  habilidades: HabilidadeCatalogo[];
  ataques: { nome: string; dano: string; critico: string; texto: string }[];
}
export interface PoderCatalogo {
  nome: string; tipo: string; publicacao: string; preRequisitos: string;
  unico: boolean; modificadores: string[]; texto: string;
}
export interface ClasseCatalogo {
  nome: string; texto: string; vidaBase: number; manaBase: number;
  numeroPericias: number; pericias: string[]; periciasTreinadas: string[];
  habilidadeMagica: { ativo: boolean; atributo: string; lista: string; escolas: number; circuloMaximo: number; magiasIniciais: number; porNivel: string };
  listaHabilidades: HabilidadeCatalogo[];
  poderesDeClasse: PoderCatalogo[];
}
export interface OrigemCatalogo {
  nome: string; publicacao: string; pericias: string[]; poderes: string[];
  poderUnico: string; poderUnicoModificadores: string[];
  pacote: { titulo: string; tibar: number; itens: { nome: string; quantidade: number; volume: number; texto: string }[] };
}
export interface DivindadeCatalogo {
  nome: string; titulo: string; categoria: string; dominios: string;
  obrigacoes: string; poderesConcedidos: string[];
}
export interface MagiaCatalogo {
  nome: string; grupo: string; circulo: number; escola: string; execucao: string;
  alcance: string; alvo: string; area: string; duracao: string; resistencia: string;
  publicacao: string; aprimoramentos: { custo: number; descricao: string }[];
}
export interface ItemCatalogo {
  nome: string; grupo: string; tipo: string; categoria: string; preco: number;
  fabricarCD: number; publicacao: string; quantidade: number; volume: number;
  modificadores: string[];
  ataques: { nome: string; ataque: string; dano: string; critico: string; texto: string }[];
}

// Os dados do catálogo NÃO entram no JavaScript inicial: ficam em dois
// arquivos JSON servidos como assets e baixados sob demanda, só quando uma
// tela pesada abre (criação/edição, Árvore de Habilidades, Wiki de Itens).
// A tela do grupo e a ficha abrem só com os personagens. Depois de baixar,
// fica em cache na memória — trocar de aba/personagem não baixa de novo.
//   dados/catalogo-regras.json — raças, classes, origens, divindades,
//     poderes, poderes de classe, magias e resumos do Livro Básico.
//   dados/catalogo-itens.json — itens de suplemento + itens do Livro
//     Básico conferidos (itens-livro.ts guarda só tipos e helpers).

import { useEffect, useState } from "react";
import type { ItemLivro } from "./itens-livro";
import regrasArquivo from "./dados/catalogo-regras.json" with { type: "file" };
import itensArquivo from "./dados/catalogo-itens.json" with { type: "file" };

// Com type:"file" o bundler emite o JSON como asset e o import vale a URL
// dele; o TypeScript enxerga o conteúdo, daí a conversão.
const regrasUrl = regrasArquivo as unknown as string;
const itensUrl = itensArquivo as unknown as string;

export interface DadosRegras {
  racas: RacaCatalogo[];
  classes: ClasseCatalogo[];
  origens: OrigemCatalogo[];
  divindades: DivindadeCatalogo[];
  poderes: PoderCatalogo[];
  poderesClasse: PoderCatalogo[];
  magias: MagiaCatalogo[];
  racasResumo: { nome: string; resumo: string }[];
  classesResumo: { nome: string; resumo: string }[];
  /** Poderes gerais do Livro Básico (complementam o arquivo de dados). */
  poderesGerais: { nome: string; grupo: string; preRequisitos: string }[];
  condicoes: string[];
  escolasMagia: string[];
  custoPmCirculo: Record<string, number>;
}

export interface DadosItens {
  itens: ItemCatalogo[];
  itensLivro: ItemLivro[];
}

async function baixar<T>(url: string): Promise<T> {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return (await resposta.json()) as T;
}

let regrasCache: DadosRegras | null = null;
let regrasPromise: Promise<DadosRegras> | null = null;
export function carregarRegras(): Promise<DadosRegras> {
  if (regrasCache) return Promise.resolve(regrasCache);
  regrasPromise ??= baixar<DadosRegras>(regrasUrl)
    .then((dados) => { regrasCache = dados; return dados; })
    .catch((e: unknown) => { regrasPromise = null; throw e; });
  return regrasPromise;
}

let itensCache: DadosItens | null = null;
let itensPromise: Promise<DadosItens> | null = null;
export function carregarItens(): Promise<DadosItens> {
  if (itensCache) return Promise.resolve(itensCache);
  itensPromise ??= baixar<DadosItens>(itensUrl)
    .then((dados) => { itensCache = dados; return dados; })
    .catch((e: unknown) => { itensPromise = null; throw e; });
  return itensPromise;
}

export interface EstadoCatalogo<T> {
  dados: T | null;
  erro: boolean;
  tentarDeNovo: () => void;
}

function useCatalogo<T>(
  cache: () => T | null,
  carregar: () => Promise<T>,
): EstadoCatalogo<T> {
  const [dados, setDados] = useState<T | null>(cache);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (dados) return;
    let vivo = true;
    carregar()
      .then((d) => { if (vivo) { setDados(d); setErro(false); } })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tentativa]);
  return {
    dados,
    erro,
    tentarDeNovo: () => { setErro(false); setTentativa((n) => n + 1); },
  };
}

/** Regras do catálogo (criação e Árvore de Habilidades), sob demanda. */
export function useRegras(): EstadoCatalogo<DadosRegras> {
  return useCatalogo(() => regrasCache, carregarRegras);
}

/** Itens do catálogo (Wiki e lojinha da criação), sob demanda. */
export function useItensCatalogo(): EstadoCatalogo<DadosItens> {
  return useCatalogo(() => itensCache, carregarItens);
}
