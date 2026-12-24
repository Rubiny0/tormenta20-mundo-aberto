// Vínculos fonte → efeito: habilidades, armas, magias, itens,
// armadilhas do cenário e situações/ambiente APLICAM efeitos do
// catálogo (efeitos.ts) espontaneamente no jogo — o jogador nunca
// ativa efeito na mão (a Wiki de Efeitos é só consulta).
//
// Um vínculo diz: qual efeito, quando dispara (ao acertar, no crítico,
// ao usar, ao pisar/entrar, no início do turno), se o alvo tem teste
// de resistência (Fortitude/Reflexos/Vontade + CD), a duração em
// rodadas, quem recebe (alvo, si mesmo, aliados, inimigos, todos) e
// um dano próprio opcional (o da armadilha, do ácido, da queda).
//
// De onde vem o vínculo, nesta ordem:
//  1. declarado pelo mestre em `efeitos: [...]` da arma/habilidade/
//     item/casa de perigo/situação;
//  2. o campo legado `condicao` da habilidade/item (um efeito só);
//  3. reconhecido pelo NOME da fonte (magia Sono → Inconsciente com
//     Vontade; Bênção → buff nos aliados; flecha de fogo → Queimando;
//     rótulo "Areia movediça" → Agarrado; "Armadilha de espinhos" →
//     dano + Reflexos...);
//  4. reconhecido pela DESCRIÇÃO ("aplica Enredado (Reflexos CD 15,
//     2 rodadas)", "deixa o alvo Fraco", "remove Envenenado").
// Declarado manda sobre reconhecido do mesmo efeito. CD, resistência
// e duração escritos na descrição completam o vínculo reconhecido.

import { definicaoEfeito, TODOS_EFEITOS } from "./efeitos";

export type GatilhoVinculo =
  | "acerto"
  | "critico"
  | "uso"
  | "pisar"
  | "entrar"
  | "inicio-turno";
export type ResistenciaVinculo = "nenhuma" | "fort" | "ref" | "von";
export type AlvoVinculo = "alvo" | "si" | "aliados" | "inimigos" | "todos";

export interface VinculoEfeito {
  /** Nome do efeito no catálogo (com detalhe, ex.: "Envenenado (1d12/rodada)"); "" = só dano. */
  efeito: string;
  gatilho: GatilhoVinculo;
  resistencia: ResistenciaVinculo;
  /** CD da resistência; null = padrão da fonte (habilidade.cd, senão 15). */
  cd: number | null;
  /** Duração em rodadas; null = até o fim da cena. */
  rodadas: number | null;
  alvo: AlvoVinculo;
  /** Dano próprio do vínculo [quantidade, faces, bônus]. */
  dano: [number, number, number] | null;
  tipoDano: string;
  /** true = o vínculo REMOVE o efeito (antídoto, dissipar, curar condição). */
  remover: boolean;
  origem: "declarado" | "legado" | "nome" | "descricao" | "ambiente";
}

/** Vínculo como vem gravado no estado (schema do servidor). */
export interface VinculoDeclarado {
  efeito: string;
  gatilho: GatilhoVinculo;
  resistencia: ResistenciaVinculo;
  cd: number | null;
  rodadas: number | null;
  alvo: AlvoVinculo;
  dano: [number, number, number] | null;
  tipoDano: string;
}

const base = (parcial: Partial<VinculoEfeito> & { efeito: string }): VinculoEfeito => ({
  gatilho: "acerto",
  resistencia: "nenhuma",
  cd: null,
  rodadas: null,
  alvo: "alvo",
  dano: null,
  tipoDano: "",
  remover: false,
  origem: "nome",
  ...parcial,
});

export const semAcento = (s: string): string =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** CD escrito no texto ("CD 15", "CD15"). */
export function cdDoTexto(texto: string): number | null {
  const m = texto.match(/\bCD\s*(\d{1,2})\b/i);
  return m?.[1] ? Number(m[1]) : null;
}

/** Duração escrita no texto ("por 3 rodadas", "· 2 rodadas"). */
export function rodadasDoTexto(texto: string): number | null {
  const m = texto.match(/(\d+)\s*rodadas?\b/i);
  return m?.[1] ? Number(m[1]) : null;
}

/** Resistência citada no texto (Fortitude/Reflexos/Vontade). */
export function resistenciaDoTexto(texto: string): ResistenciaVinculo | null {
  const t = semAcento(texto);
  if (/\bfortitude\b/.test(t)) return "fort";
  if (/reflexos/.test(t)) return "ref";
  if (/\bvontade\b/.test(t)) return "von";
  return null;
}

/** Dados escritos no texto ("2d6", "1d12+2"). */
export function dadosDoTexto(texto: string): [number, number, number] | null {
  const m = texto.match(/(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i);
  if (!m?.[1] || !m[2]) return null;
  return [Number(m[1]), Number(m[2]), m[3] ? Number(m[3].replace(/\s/g, "")) : 0];
}

const RESISTENCIA_NOMES: Record<ResistenciaVinculo, string> = {
  nenhuma: "",
  fort: "Fortitude",
  ref: "Reflexos",
  von: "Vontade",
};

const GATILHO_NOMES: Record<GatilhoVinculo, string> = {
  acerto: "ao acertar",
  critico: "no crítico",
  uso: "ao usar",
  pisar: "ao pisar",
  entrar: "ao entrar",
  "inicio-turno": "no início do turno",
};

const ALVO_NOMES: Record<AlvoVinculo, string> = {
  alvo: "no alvo",
  si: "em si mesmo",
  aliados: "nos aliados",
  inimigos: "nos inimigos",
  todos: "em todos na cena",
};

/** Texto curto do vínculo, para menu, ficha, prévia e wiki. */
export function textoVinculo(v: VinculoEfeito): string {
  const nome = v.efeito
    ? `${v.remover ? "remove " : ""}${v.efeito}`
    : v.dano
      ? `${v.dano[0]}d${v.dano[1]}${v.dano[2] ? `+${v.dano[2]}` : ""} de dano${v.tipoDano ? ` de ${v.tipoDano}` : ""}`
      : "efeito";
  const partes = [GATILHO_NOMES[v.gatilho]];
  if (v.alvo !== "alvo") partes.push(ALVO_NOMES[v.alvo]);
  if (v.dano && v.efeito)
    partes.push(
      `+ ${v.dano[0]}d${v.dano[1]}${v.dano[2] ? `+${v.dano[2]}` : ""} de dano${v.tipoDano ? ` de ${v.tipoDano}` : ""}`,
    );
  if (v.resistencia !== "nenhuma")
    partes.push(`${RESISTENCIA_NOMES[v.resistencia]} CD ${v.cd ?? 15} evita`);
  if (v.efeito && !v.remover)
    partes.push(
      v.rodadas ? `${v.rodadas} rodada${v.rodadas > 1 ? "s" : ""}` : "até o fim da cena",
    );
  return `${nome} — ${partes.join(" · ")}`;
}

export const textoVinculos = (vinculos: VinculoEfeito[]): string =>
  vinculos.map(textoVinculo).join("; ");

// ---------------------------------------------------------------------------
// Reconhecimento pela descrição: "aplica/deixa/causa/fica X", "remove X"
// ---------------------------------------------------------------------------

const VERBOS_APLICA =
  "(?:aplica|aplicando|causa|causando|deixa|deixando|impoe|inflige|fica|ficara|ficando|esta sob efeito de|sob efeito de|condicao|efeito de)";
const VERBOS_REMOVE = "(?:remove|removendo|cura|curando|encerra|encerrando|dissipa|anula)";

/** Efeitos citados na descrição com verbo de aplicar/remover. */
function vinculosDaDescricao(
  descricao: string,
  padrao: Partial<VinculoEfeito>,
): VinculoEfeito[] {
  if (!descricao) return [];
  const texto = semAcento(descricao);
  const achados: VinculoEfeito[] = [];
  // Nome mais longo primeiro: "Escudo da Fé" antes de "Fé" solto, etc.
  const defs = [...TODOS_EFEITOS].sort((a, b) => b.nome.length - a.nome.length);
  for (const def of defs) {
    const nome = semAcento(def.nome);
    const aplica = new RegExp(`${VERBOS_APLICA}\\s+(?:o\\s+|a\\s+)?${nome}\\b`).test(texto);
    const remove = new RegExp(`${VERBOS_REMOVE}\\s+(?:o\\s+|a\\s+)?${nome}\\b`).test(texto);
    if (!aplica && !remove) continue;
    achados.push(
      base({
        ...padrao,
        efeito: def.nome,
        remover: remove && !aplica,
        origem: "descricao",
      }),
    );
  }
  return achados;
}

/** Completa CD/resistência/duração do vínculo com o que a descrição diz. */
function completarComDescricao(
  vinculos: VinculoEfeito[],
  descricao: string,
  cdPadrao: number | null,
): VinculoEfeito[] {
  const cd = cdDoTexto(descricao);
  const resistencia = resistenciaDoTexto(descricao);
  const rodadas = rodadasDoTexto(descricao);
  const critico = /no critico|ao criticar|em critico/.test(semAcento(descricao));
  return vinculos.map((v) => ({
    ...v,
    cd: v.cd ?? cd ?? (v.resistencia !== "nenhuma" ? cdPadrao : null),
    resistencia:
      v.resistencia !== "nenhuma" ? v.resistencia : (resistencia ?? v.resistencia),
    rodadas: v.rodadas ?? rodadas,
    gatilho: critico && v.gatilho === "acerto" ? "critico" : v.gatilho,
  }));
}

/** Junta declarados + legado + reconhecidos; declarado manda no mesmo efeito. */
function juntarVinculos(listas: VinculoEfeito[][]): VinculoEfeito[] {
  const resultado: VinculoEfeito[] = [];
  const vistos = new Set<string>();
  for (const lista of listas) {
    for (const v of lista) {
      const def = v.efeito ? definicaoEfeito(v.efeito) : null;
      const chave = `${def?.id ?? (semAcento(v.efeito) || "dano")}|${v.gatilho}|${v.remover ? "remove" : "aplica"}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      resultado.push(v);
    }
  }
  return resultado.slice(0, 6);
}

function declarados(efeitos: VinculoDeclarado[] | undefined): VinculoEfeito[] {
  return (efeitos ?? [])
    .filter((v) => v.efeito.trim() !== "" || v.dano)
    .map((v) => {
      const bruto = v.efeito.trim();
      const remover = /^[−-]/.test(bruto);
      return base({
        efeito: bruto.replace(/^[−-]\s*/, ""),
        gatilho: v.gatilho,
        resistencia: v.resistencia,
        cd: v.cd,
        rodadas: v.rodadas,
        alvo: v.alvo,
        dano: v.dano,
        tipoDano: v.tipoDano,
        remover,
        origem: "declarado",
      });
    });
}

// ---------------------------------------------------------------------------
// Habilidades e magias: vínculo pelo nome conhecido
// ---------------------------------------------------------------------------

type RegraNome = [RegExp, Partial<VinculoEfeito> & { efeito: string }];

const uso = (efeito: string, extra: Partial<VinculoEfeito> = {}): Partial<VinculoEfeito> & { efeito: string } =>
  ({ efeito, gatilho: "uso", ...extra });
const golpe = (efeito: string, extra: Partial<VinculoEfeito> = {}): Partial<VinculoEfeito> & { efeito: string } =>
  ({ efeito, gatilho: "acerto", ...extra });

// Buffs de magia/classe: ao usar, em si ou nos aliados.
const BUFFS_POR_NOME: RegraNome[] = [
  [/\bbencao\b/, uso("Bênção", { alvo: "aliados" })],
  [/\bperdicao\b/, uso("Perdição", { alvo: "inimigos" })],
  [/escudo da fe/, uso("Escudo da Fé")],
  [/armadura arcana/, uso("Armadura Arcana", { alvo: "si" })],
  [/imagem espelhada/, uso("Imagem Espelhada", { alvo: "si" })],
  [/aura divina/, uso("Aura Divina", { alvo: "aliados" })],
  [/vestimenta da fe/, uso("Vestimenta da Fé")],
  [/protecao divina/, uso("Proteção Divina")],
  [/protecao contra magia/, uso("Proteção contra Magia")],
  [/resistencia a energia/, uso("Resistência a Energia")],
  [/pele de pedra/, uso("Pele de Pedra")],
  [/campo de forca/, uso("Campo de Força", { alvo: "si" })],
  [/vitalidade fantasma/, uso("Vitalidade Fantasma", { alvo: "si" })],
  [/fisico divino/, uso("Físico Divino")],
  [/mente divina/, uso("Mente Divina")],
  [/forca do touro/, uso("Força do Touro")],
  [/primor atletico/, uso("Primor Atlético")],
  [/\bvelocidade\b/, uso("Velocidade")],
  [/\binvisibilidade\b/, uso("Invisibilidade")],
  [/camuflagem ilusoria/, uso("Camuflagem Ilusória")],
  [/concentracao de combate/, uso("Concentração de Combate", { alvo: "si" })],
  [/\borientacao\b/, uso("Orientação", { rodadas: 1 })],
  [/aparencia perfeita/, uso("Aparência Perfeita", { alvo: "si" })],
  [/\bsantuario\b/, uso("Santuário")],
  [/suporte ambiental/, uso("Suporte Ambiental")],
  [/abencoar alimentos/, uso("Abençoar Alimentos", { alvo: "aliados" })],
  [/arma magica/, uso("Arma Mágica", { alvo: "si" })],
  [/\bfuria\b/, uso("Fúria", { alvo: "si" })],
  [/\binspiracao\b/, uso("Inspiração", { alvo: "aliados" })],
  [/marca da presa/, uso("Marca da Presa")],
  [/amarras etereas/, uso("Amarras Etéreas", { resistencia: "ref" })],
  [/\bsilencio\b/, uso("Silêncio")],
  [/selo de mana/, uso("Selo de Mana", { resistencia: "von" })],
  [/marca da obediencia/, uso("Marca da Obediência", { resistencia: "von" })],
  [/rogar maldicao/, uso("Rogar Maldição", { resistencia: "von" })],
];

// Condições por magia/habilidade ofensiva: ao acertar (ou ao usar, nas
// que não são golpe), com a resistência típica da escola.
const CONDICOES_POR_NOME: RegraNome[] = [
  [/\bsono\b|sonolencia|adormec/, uso("Inconsciente", { resistencia: "von" })],
  [/enfeitica|encantar|encanto\b/, uso("Enfeitiçado", { resistencia: "von" })],
  [/confusao|confundir/, uso("Confuso", { resistencia: "von" })],
  [/aterroriza|panico|medo\b/, uso("Apavorado", { resistencia: "von" })],
  [/intimida|abala/, golpe("Abalado", { resistencia: "von" })],
  [/paralisa/, uso("Paralisado", { resistencia: "von" })],
  [/petrifica/, uso("Petrificado", { resistencia: "fort" })],
  [/cegueira|cegar|olhos de trevas/, uso("Cego", { resistencia: "fort" })],
  [/surdez|ensurdece/, uso("Surdo", { resistencia: "fort" })],
  [/enjoo|nausea|enjoa/, uso("Enjoado", { resistencia: "fort" })],
  [/lentidao|retardar|desacelera/, uso("Lento", { resistencia: "von" })],
  [/enfraquece|fraqueza/, golpe("Fraco", { resistencia: "fort" })],
  [/debilita/, golpe("Debilitado", { resistencia: "fort" })],
  [/exaustao|exaure|exaurir/, golpe("Exausto", { resistencia: "fort" })],
  [/fadiga|cansaco|fatiga/, golpe("Fatigado", { resistencia: "fort" })],
  [/frustra/, golpe("Frustrado", { resistencia: "von" })],
  [/esmorece/, golpe("Esmorecido", { resistencia: "von" })],
  [/alquebra/, golpe("Alquebrado", { resistencia: "von" })],
  [/atordoa|atordoamento/, golpe("Atordoado", { resistencia: "fort", rodadas: 1 })],
  [/pasmar|pasmo/, uso("Pasmo", { resistencia: "von", rodadas: 1 })],
  [/fascina/, uso("Fascinado", { resistencia: "von" })],
  [/derruba|rasteira|tropeca/, golpe("Caído", { resistencia: "ref" })],
  [/agarrar|agarrao|abraco esmagador|constri/, golpe("Agarrado", { resistencia: "ref" })],
  [/enredar|teia|controlar plantas|raizes|vinha/, golpe("Enredado", { resistencia: "ref" })],
  [/queimando|em chamas|incinera|pega fogo|bola de fogo|chama|fogo/, golpe("Em Chamas", { resistencia: "ref" })],
  [/congela|gelo|congelante/, golpe("Lento", { resistencia: "fort", rodadas: 2 })],
  [/relampago|raio|eletric|choque/, golpe("Atordoado", { resistencia: "fort", rodadas: 1 })],
  [/veneno|peconha|toxico|envenena/, golpe("Envenenado", { resistencia: "fort" })],
  [/doenca|praga|pestilencia|infeccao/, golpe("Doente", { resistencia: "fort" })],
  [/sangramento|talho|lacer|hemorragia/, golpe("Sangrando", { resistencia: "fort" })],
  [/ofusca|clarao/, golpe("Ofuscado", { resistencia: "ref", rodadas: 2 })],
  [/vulneravel|vulnerabilidade/, golpe("Vulnerável", { resistencia: "von" })],
  [/finta|desprevenido/, golpe("Desprevenido", { rodadas: 1 })],
  [/sufoca|afoga/, uso("Sufocamento", { resistencia: "fort" })],
  [/\bacido\b|corros/, golpe("Ácido", { resistencia: "ref" })],
  [/tormenta/, uso("Tormenta", { resistencia: "von" })],
];

export interface HabilidadeFonte {
  nome: string;
  descricao?: string;
  efeito?: string;
  condicao?: string;
  cd?: number;
  efeitos?: VinculoDeclarado[];
}

/** É magia (pelo nome conhecido ou efeito de buff/condição com PM)? */
export function ehMagia(nome: string): boolean {
  const t = semAcento(nome);
  return (
    BUFFS_POR_NOME.some(([re]) => re.test(t)) ||
    /magia|magico|arcana|divina|bola de fogo|misseis|raio|relampago|chama|gelo|sono|enfeiti|confusao|bencao|perdicao|silencio|invisibilidade/.test(t)
  );
}

export function vinculosDaHabilidade(hab: HabilidadeFonte): VinculoEfeito[] {
  const nome = semAcento(hab.nome);
  const descricao = hab.descricao ?? "";
  const cdPadrao = hab.cd ?? 14;
  const porNome: VinculoEfeito[] = [];
  for (const [re, parcial] of [...BUFFS_POR_NOME, ...CONDICOES_POR_NOME]) {
    if (re.test(nome)) porNome.push(base(parcial));
  }
  // Nome que É o efeito do catálogo ("Fraco", "Escudo da Fé (+2 Def)"):
  // só quando nenhuma regra conhecida já ligou esse mesmo efeito.
  const defDoNome = definicaoEfeito(hab.nome);
  if (
    defDoNome &&
    semAcento(hab.nome).startsWith(semAcento(defDoNome.nome)) &&
    !porNome.some((v) => definicaoEfeito(v.efeito)?.id === defDoNome.id)
  ) {
    porNome.push(
      base({
        efeito: hab.nome.split("·")[0]?.trim() ?? defDoNome.nome,
        gatilho: hab.efeito === "buff" || hab.efeito === "cura" ? "uso" : "acerto",
      }),
    );
  }
  const legado: VinculoEfeito[] = hab.condicao?.trim()
    ? [
        base({
          efeito: hab.condicao.trim(),
          gatilho: hab.efeito === "buff" || hab.efeito === "cura" ? "uso" : "acerto",
          origem: "legado",
        }),
      ]
    : [];
  const daDescricao = vinculosDaDescricao(descricao, {
    gatilho: hab.efeito === "buff" || hab.efeito === "cura" ? "uso" : "acerto",
  });
  return completarComDescricao(
    juntarVinculos([declarados(hab.efeitos), legado, porNome, daDescricao]),
    descricao,
    cdPadrao,
  );
}

// ---------------------------------------------------------------------------
// Armas (inclui magia usada como arma e arma natural da criatura)
// ---------------------------------------------------------------------------

export interface ArmaFonte {
  nome: string;
  descricao?: string;
  efeitos?: VinculoDeclarado[];
}

const ARMAS_POR_NOME: RegraNome[] = [
  [/flecha de fogo|queimando|em chamas|incendiaria|pega fogo/, golpe("Em Chamas")],
  [/envenenad|veneno|peconha|ferrao|presa venenosa|mordida venenosa|toxico/, golpe("Envenenado (1d12/rodada)", { resistencia: "fort", rodadas: 3 })],
  [/sanguinaria|lacerante|hemorragia|sangramento/, golpe("Sangrando", { resistencia: "fort" })],
  [/derrubadora|rasteira/, golpe("Caído", { resistencia: "ref" })],
  [/agarradora|corrente|chicote/, golpe("Agarrado", { resistencia: "ref" })],
  [/\brede\b|laco/, golpe("Enredado", { resistencia: "ref" })],
  [/atordoante|atordoamento/, golpe("Atordoado", { resistencia: "fort", rodadas: 1 })],
  [/paralisante/, golpe("Paralisado", { resistencia: "fort" })],
  [/petrificante/, golpe("Petrificado", { resistencia: "fort" })],
  [/cegante/, golpe("Cego", { resistencia: "ref" })],
  [/ofuscante/, golpe("Ofuscado", { resistencia: "ref", rodadas: 2 })],
  [/enfraquecedora/, golpe("Fraco", { resistencia: "fort" })],
  [/exaustiva/, golpe("Exausto", { resistencia: "fort" })],
  [/doentia|pestilenta/, golpe("Doente", { resistencia: "fort" })],
  [/amaldicoada/, golpe("Rogar Maldição", { resistencia: "von" })],
  [/congela|congelante/, golpe("Lento", { resistencia: "fort", rodadas: 2 })],
  // Magia empunhada como arma (Bola de Fogo, Raio, Toque Sombrio...):
  [/bola de fogo|chama|incinera/, golpe("Em Chamas", { resistencia: "ref" })],
  [/relampago|raio|eletric/, golpe("Atordoado", { resistencia: "fort", rodadas: 1 })],
  [/\bsono\b|sonolencia/, golpe("Inconsciente", { resistencia: "von" })],
  [/enfeitica/, golpe("Enfeitiçado", { resistencia: "von" })],
  [/confusao/, golpe("Confuso", { resistencia: "von" })],
  [/paralisa/, golpe("Paralisado", { resistencia: "von" })],
  [/\bacido\b|corros/, golpe("Ácido", { resistencia: "ref" })],
];

export function vinculosDaArma(arma: ArmaFonte): VinculoEfeito[] {
  const nome = semAcento(arma.nome);
  const descricao = arma.descricao ?? "";
  let porNome = ARMAS_POR_NOME.filter(([re]) => re.test(nome)).map(([, p]) => base(p));
  const daDescricao = vinculosDaDescricao(descricao, { gatilho: "acerto" });
  // Veneno específico citado ("peçonha potente") vira o efeito dele.
  const venenoCitado = TODOS_EFEITOS.filter(
    (d) => d.categoria === "veneno" && semAcento(`${arma.nome} ${descricao}`).includes(semAcento(d.nome)),
  ).map((d) => base({ efeito: d.nome, gatilho: "acerto", resistencia: "fort", rodadas: 3 }));
  if (venenoCitado.length > 0)
    porNome = porNome.filter((v) => definicaoEfeito(v.efeito)?.id !== "envenenado");
  return completarComDescricao(
    juntarVinculos([declarados(arma.efeitos), venenoCitado, porNome, daDescricao]),
    descricao,
    15,
  );
}

// ---------------------------------------------------------------------------
// Itens da bolsa
// ---------------------------------------------------------------------------

export interface ItemFonte {
  nome: string;
  descricao?: string;
  efeito?: string;
  condicao?: string;
  efeitos?: VinculoDeclarado[];
}

export function vinculosDoItem(item: ItemFonte): VinculoEfeito[] {
  const nome = semAcento(item.nome);
  const descricao = item.descricao ?? "";
  const porNome: VinculoEfeito[] = [];
  if (/antidoto|antiveneno/.test(nome))
    porNome.push(base({ efeito: "Envenenado", gatilho: "uso", remover: true }));
  if (/flechas de fogo/.test(nome))
    porNome.push(base({ efeito: "Em Chamas", gatilho: "acerto" }));
  if (item.efeito === "dano" && /veneno|peconha|toxico/.test(nome))
    porNome.push(base({ efeito: "Envenenado (1d12/rodada)", gatilho: "uso", resistencia: "fort", rodadas: 3 }));
  if (item.efeito === "dano" && /fogo|incendi|oleo|alquimico/.test(nome))
    porNome.push(base({ efeito: "Em Chamas", gatilho: "uso", resistencia: "ref" }));
  const legado: VinculoEfeito[] = item.condicao?.trim()
    ? [base({ efeito: item.condicao.trim(), gatilho: "uso", origem: "legado" })]
    : [];
  const daDescricao = vinculosDaDescricao(descricao, { gatilho: "uso" });
  return completarComDescricao(
    juntarVinculos([declarados(item.efeitos), legado, porNome, daDescricao]),
    descricao,
    15,
  );
}

// ---------------------------------------------------------------------------
// Armadilhas e perigos do cenário (casas de perigo) e situações
// ---------------------------------------------------------------------------

export interface CelulaPerigoFonte {
  x: number;
  y: number;
  rotulo?: string;
  efeitos?: VinculoDeclarado[];
}

/** Armadilha de uso único (dispara uma vez e fica desarmada)? */
export function ehArmadilha(rotulo: string): boolean {
  return /armadilha|dardo|fosso|lamina|esmagamento|pedra que cai|rede de|gas\b/.test(
    semAcento(rotulo),
  );
}

const PERIGOS_POR_ROTULO: [RegExp, Partial<VinculoEfeito> & { efeito: string }][] = [
  [/areia movedica/, { efeito: "Areia Movediça", gatilho: "entrar" }],
  [/soterrad|escombros|desmoronamento/, { efeito: "Soterrado", gatilho: "entrar" }],
  [/\blava\b|magma/, { efeito: "Lava", gatilho: "entrar", dano: [2, 6, 0], tipoDano: "fogo" }],
  [/\bacido\b|corros/, { efeito: "Ácido", gatilho: "entrar", dano: [1, 6, 0], tipoDano: "ácido" }],
  [/fumaca/, { efeito: "Fumaça Densa", gatilho: "entrar", resistencia: "fort", cd: 10 }],
  [/escuridao|breu/, { efeito: "Escuridão Total", gatilho: "entrar" }],
  [/tormenta/, { efeito: "Tormenta", gatilho: "entrar" }],
  [/agua profunda|submers|afogando|fundo do rio|fundo do lago/, { efeito: "Sufocamento", gatilho: "entrar", resistencia: "fort" }],
  [/espinhos|ouricos/, { efeito: "", gatilho: "pisar", resistencia: "ref", cd: 15, dano: [1, 6, 0], tipoDano: "perfuração" }],
  [/dardo envenenado|agulha envenenada/, { efeito: "Envenenado", gatilho: "pisar", resistencia: "fort", cd: 15, dano: [1, 4, 0], tipoDano: "perfuração" }],
  [/gas sonolento|bruma sonolenta/, { efeito: "Inconsciente", gatilho: "pisar", resistencia: "fort", cd: 15 }],
  [/gas|nevoa toxica/, { efeito: "Enjoado", gatilho: "pisar", resistencia: "fort", cd: 15 }],
  [/rede|laco|armadilha de caca/, { efeito: "Enredado", gatilho: "pisar", resistencia: "ref", cd: 15 }],
  [/lamina|serra|guilhotina/, { efeito: "Sangrando", gatilho: "pisar", resistencia: "ref", cd: 15, dano: [1, 6, 0], tipoDano: "corte" }],
  [/fosso|buraco|fenda|abismo/, { efeito: "Caído", gatilho: "pisar", resistencia: "ref", cd: 15, dano: [1, 6, 0], tipoDano: "queda" }],
  [/esmagamento|pedra que cai|teto que cai/, { efeito: "Caído", gatilho: "pisar", resistencia: "ref", cd: 15, dano: [2, 6, 0], tipoDano: "impacto" }],
  [/armadilha de fogo|chamas|jato de fogo/, { efeito: "Em Chamas", gatilho: "pisar", resistencia: "ref", cd: 15, dano: [1, 6, 0], tipoDano: "fogo" }],
  [/armadilha/, { efeito: "", gatilho: "pisar", resistencia: "ref", cd: 15, dano: [1, 6, 0], tipoDano: "impacto" }],
  [/lareira|brasero|fogueira|brasa|fogo/, { efeito: "Em Chamas", gatilho: "entrar", resistencia: "ref", cd: 13, dano: [1, 6, 0], tipoDano: "fogo" }],
  [/escorregadio|lago congelado|gelo|oleo derramado|oleo de lamparina/, { efeito: "Caído", gatilho: "entrar", resistencia: "ref", cd: 15 }],
  [/neblina|nevoeiro/, { efeito: "Ofuscado", gatilho: "entrar" }],
  [/frio extremo|nevasca|congelante/, { efeito: "Fatigado", gatilho: "inicio-turno", resistencia: "fort", cd: 15 }],
  [/calor extremo|escaldante/, { efeito: "Fatigado", gatilho: "inicio-turno", resistencia: "fort", cd: 15 }],
];

export function vinculosDaCelulaPerigo(celula: CelulaPerigoFonte): VinculoEfeito[] {
  const rotulo = celula.rotulo ?? "";
  const texto = semAcento(rotulo);
  const porRotulo: VinculoEfeito[] = [];
  for (const [re, parcial] of PERIGOS_POR_ROTULO) {
    if (re.test(texto)) {
      // Dado escrito no rótulo ("Armadilha de espinhos (2d6)") manda.
      const dados = dadosDoTexto(rotulo);
      porRotulo.push(base({ ...parcial, dano: dados ?? parcial.dano ?? null }));
      break; // um perigo por casa: o primeiro padrão que casa
    }
  }
  return completarComDescricao(
    juntarVinculos([declarados(celula.efeitos), porRotulo]),
    rotulo,
    15,
  );
}

export interface SituacaoFonte {
  nome: string;
  descricao: string;
  efeitos?: VinculoDeclarado[];
}

export function vinculosDaSituacao(situacao: SituacaoFonte): VinculoEfeito[] {
  const texto = semAcento(`${situacao.nome} ${situacao.descricao}`);
  const porNome: VinculoEfeito[] = [];
  const regras: [RegExp, Partial<VinculoEfeito> & { efeito: string }][] = [
    [/fumaca/, { efeito: "Fumaça Densa", gatilho: "inicio-turno", resistencia: "fort", cd: 10, alvo: "todos" }],
    [/tormenta/, { efeito: "Tormenta", gatilho: "entrar", alvo: "todos" }],
    [/escuridao|breu/, { efeito: "Escuridão Total", gatilho: "entrar", alvo: "todos" }],
    [/frio extremo|nevasca|congelante/, { efeito: "Fatigado", gatilho: "inicio-turno", resistencia: "fort", cd: 15, alvo: "todos" }],
    [/calor extremo|escaldante/, { efeito: "Fatigado", gatilho: "inicio-turno", resistencia: "fort", cd: 15, alvo: "todos" }],
    [/gas venenoso|nevoa toxica|veneno no ar/, { efeito: "Envenenado", gatilho: "inicio-turno", resistencia: "fort", cd: 15, alvo: "todos" }],
    [/doenca|praga|pestilencia/, { efeito: "Doente", gatilho: "inicio-turno", resistencia: "fort", cd: 15, alvo: "todos" }],
    [/sufocamento|falta de ar|sem ar/, { efeito: "Sufocamento", gatilho: "inicio-turno", resistencia: "fort", cd: 15, alvo: "todos" }],
    [/fome e sede|sem agua|sem comida/, { efeito: "Fome e Sede", gatilho: "entrar", alvo: "todos" }],
    [/sono atrasado|sem dormir/, { efeito: "Sono Atrasado", gatilho: "entrar", alvo: "todos" }],
  ];
  for (const [re, parcial] of regras) {
    if (re.test(texto)) porNome.push(base({ ...parcial, origem: "ambiente" }));
  }
  const daDescricao = vinculosDaDescricao(situacao.descricao, {
    gatilho: "inicio-turno",
    alvo: "todos",
  });
  return completarComDescricao(
    juntarVinculos([declarados(situacao.efeitos), porNome, daDescricao]),
    `${situacao.nome} ${situacao.descricao}`,
    15,
  );
}

/**
 * Situações derivadas do ambiente da cena sem o mestre declarar:
 * luz de escuridão e clima que cite fumaça, Tormenta, frio ou calor
 * extremo. Cenário sozinho (pântano, neve, deserto) não cansa ninguém.
 */
export function situacoesDoAmbiente(estado: {
  luz: string;
  clima: string;
}): SituacaoFonte[] {
  const situacoes: SituacaoFonte[] = [];
  if (estado.luz === "escuridao") {
    situacoes.push({
      nome: "Escuridão total",
      descricao: "Sem luz: quem não enxerga no escuro é considerado cego.",
      efeitos: [
        {
          efeito: "Escuridão Total", gatilho: "entrar", resistencia: "nenhuma",
          cd: null, rodadas: null, alvo: "todos", dano: null, tipoDano: "",
        },
      ],
    });
  }
  const clima = semAcento(estado.clima);
  if (/fumaca/.test(clima))
    situacoes.push({ nome: "Fumaça densa", descricao: "Fumaça densa no ar da cena." });
  if (/tormenta/.test(clima))
    situacoes.push({ nome: "Área de Tormenta", descricao: "Área de Tormenta sobre a cena." });
  if (/frio extremo|nevasca|congelante/.test(clima))
    situacoes.push({ nome: "Frio extremo", descricao: "Frio extremo castigando a cena." });
  if (/calor extremo|escaldante/.test(clima))
    situacoes.push({ nome: "Calor extremo", descricao: "Calor extremo castigando a cena." });
  return situacoes;
}

// ---------------------------------------------------------------------------
// Fontes da cena (para a Wiki mostrar quem aplica o quê)
// ---------------------------------------------------------------------------

export type TipoFonte = "arma" | "habilidade" | "magia" | "item" | "armadilha" | "situacao";

export interface FonteVinculada {
  tipo: TipoFonte;
  nome: string;
  /** Dono da fonte (combatente), quando houver. */
  dono: string;
  vinculos: VinculoEfeito[];
}

export const TIPO_FONTE_NOMES: Record<TipoFonte, string> = {
  arma: "Armas",
  habilidade: "Habilidades",
  magia: "Magias",
  item: "Itens",
  armadilha: "Armadilhas e perigos do cenário",
  situacao: "Situações e ambiente",
};

interface EstadoFontes {
  luz: string;
  clima: string;
  situacoes?: SituacaoFonte[];
  itens: (ItemFonte & { nome: string })[];
  mapa: { perigo: CelulaPerigoFonte[] };
  combatentes: {
    nome: string;
    armas: ArmaFonte[];
    habilidades: HabilidadeFonte[];
  }[];
}

/** Todas as fontes da cena atual que aplicam algum efeito. */
export function fontesDaCena(estado: EstadoFontes): FonteVinculada[] {
  const fontes: FonteVinculada[] = [];
  for (const c of estado.combatentes) {
    for (const arma of c.armas) {
      const vinculos = vinculosDaArma(arma);
      if (vinculos.length > 0)
        fontes.push({
          tipo: ehMagia(arma.nome) ? "magia" : "arma",
          nome: arma.nome, dono: c.nome, vinculos,
        });
    }
    for (const hab of c.habilidades) {
      const vinculos = vinculosDaHabilidade(hab);
      if (vinculos.length > 0)
        fontes.push({
          tipo: ehMagia(hab.nome) ? "magia" : "habilidade",
          nome: hab.nome, dono: c.nome, vinculos,
        });
    }
  }
  for (const item of estado.itens) {
    const vinculos = vinculosDoItem(item);
    if (vinculos.length > 0)
      fontes.push({ tipo: "item", nome: item.nome, dono: "bolsa do grupo", vinculos });
  }
  // Armadilhas/perigos: uma fonte por rótulo (não por casa).
  const perigosVistos = new Set<string>();
  for (const celula of estado.mapa.perigo) {
    const rotulo = celula.rotulo?.trim() || "Perigo";
    if (perigosVistos.has(semAcento(rotulo))) continue;
    const vinculos = vinculosDaCelulaPerigo(celula);
    if (vinculos.length === 0) continue;
    perigosVistos.add(semAcento(rotulo));
    fontes.push({
      tipo: "armadilha",
      nome: rotulo,
      dono: ehArmadilha(rotulo) ? "armadilha do cenário" : "perigo do cenário",
      vinculos,
    });
  }
  for (const situacao of [...(estado.situacoes ?? []), ...situacoesDoAmbiente(estado)]) {
    const vinculos = vinculosDaSituacao(situacao);
    if (vinculos.length > 0)
      fontes.push({ tipo: "situacao", nome: situacao.nome, dono: "ambiente da cena", vinculos });
  }
  return fontes;
}

/** Fontes típicas de um efeito, para a wiki quando a cena não tem nenhuma. */
export function fontesTipicasDoEfeito(nomeEfeito: string): string {
  const def = definicaoEfeito(nomeEfeito);
  if (!def) return "";
  switch (def.categoria) {
    case "buff":
      return "Magia ou habilidade de apoio ao usar (em si ou nos aliados), poção/item de buff.";
    case "debuff":
      return "Magia prejudicial ao usar, com resistência quando a magia pede.";
    case "veneno":
      return "Arma envenenada, ferrão/presa de criatura ou item de veneno ao acertar/usar, com Fortitude para resistir.";
    case "doenca":
      return "Criatura doente, lugar contaminado ou situação de praga, com Fortitude para resistir.";
    case "perigo":
      return "Armadilha ou perigo do cenário ao pisar/entrar, ou situação/ambiente da cena.";
    default:
      return "Habilidade, magia, arma especial, armadilha ou situação que declare o efeito — ao acertar, ao usar ou ao entrar, com a resistência da fonte.";
  }
}
