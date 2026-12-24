// Efeitos na ficha, do jeito que um jogo funciona: o jogador NÃO ativa,
// remove nem avança efeito nenhum pela tela. Efeitos ativos entram e saem
// espontaneamente pelo que acontece na história (o mestre registra pelas
// ações dele) e aparecem no Status com duração e modificadores. O catálogo
// completo vira Wiki de Efeitos: somente leitura/consulta, sem aplicar.

import { useEffect, useMemo, useRef, useState } from "react";
import { Hourglass, Lock, Search } from "lucide-react";
import type { ApiResponse } from "./api";
import { api } from "./api";
import { IconePixel, iconeCondicaoPixel } from "./icones-pixel";
import { SeloNovo, useNovidadesVistas } from "./novidades";
import {
  CATALOGO_EFEITOS, ROTULO_CATEGORIA_EFEITO, ROTULO_DURACAO,
  ROTULO_MODIFICADOR, calcularModificadores, efeitoDoCatalogo,
  type CategoriaEfeito, type DuracaoTipo, type EfeitoCatalogo,
} from "../../server/src/efeitos-catalogo";
import {
  ORDEM_FONTES_EFEITO, ROTULO_FONTE_EFEITO, efeitosDaFonte, vinculosDoEfeito,
  type TipoFonteEfeito, type VinculoEfeito,
} from "../../server/src/efeitos-vinculos";

type Painel = ApiResponse<typeof api, "listarPersonagens">;
type Personagem = Painel["personagens"][number];
type EfeitoAtivo = Personagem["efeitos"][number];

const btnPrimario =
  "btn-flat inline-flex items-center justify-center gap-1.5 rounded-lg border-2 border-[#07131c] bg-[#1b8fd6] px-3 py-2 font-semibold text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_rgba(0,0,0,0.55)] transition hover:bg-[#24ade3] active:translate-y-[2px] disabled:opacity-50";
const btnSecundario =
  "btn-flat inline-flex items-center justify-center gap-1.5 rounded-lg border-2 border-[#07131c] bg-[#fff3d6] px-3 py-2 font-semibold text-[#24313a] shadow-[inset_0_-3px_0_rgba(254,166,30,0.55),0_3px_0_rgba(0,0,0,0.55)] transition hover:bg-[#ffedbe] active:translate-y-[2px] disabled:opacity-50";

const COR_CATEGORIA: Record<CategoriaEfeito, string> = {
  buff: "#2ee66b",
  condicao: "#9d8cff",
  debuff: "#ff7a59",
  doenca: "#c6e64a",
  veneno: "#7fe34a",
  ambiente: "#35d0e6",
};

// Na Wiki, a categoria de exploração se chama pelo que o jogador procura:
// clima, terrenos e perigos (fome, sufocando, lava, areia movediça…).
const ROTULO_CATEGORIA_WIKI: Record<CategoriaEfeito, string> = {
  ...ROTULO_CATEGORIA_EFEITO,
  ambiente: "Ambiente / perigos",
};

const ORDEM_CATEGORIAS: CategoriaEfeito[] = [
  "condicao", "buff", "debuff", "doenca", "veneno", "ambiente",
];

function mod(v: number): string {
  return v >= 0 ? `+${v}` : `${v}`;
}

function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Modificadores efetivos do efeito (legado importado usa os do catálogo). */
function modificadoresDe(e: EfeitoAtivo): Record<string, number> {
  if (Object.keys(e.modificadores).length > 0) return e.modificadores;
  return efeitoDoCatalogo(e.catalogoId)?.modificadores ?? {};
}

function rotuloDuracao(e: EfeitoAtivo): string {
  if (e.duracaoRestante !== null && ["rodadas", "minutos", "horas", "dias"].includes(e.duracaoTipo)) {
    const singular: Partial<Record<DuracaoTipo, string>> = {
      rodadas: "rodada", minutos: "minuto", horas: "hora", dias: "dia",
    };
    const unidade = e.duracaoRestante === 1
      ? (singular[e.duracaoTipo] ?? ROTULO_DURACAO[e.duracaoTipo])
      : ROTULO_DURACAO[e.duracaoTipo];
    return `${e.duracaoRestante} ${unidade} restante${e.duracaoRestante === 1 ? "" : "s"}`;
  }
  return ROTULO_DURACAO[e.duracaoTipo];
}

function duracaoCatalogo(entrada: EfeitoCatalogo): string {
  const contavel = ["rodadas", "minutos", "horas", "dias"].includes(entrada.duracaoPadrao);
  if (!contavel) return ROTULO_DURACAO[entrada.duracaoPadrao];
  const quantidade = entrada.duracaoQuantidade ?? 1;
  const singular: Partial<Record<DuracaoTipo, string>> = {
    rodadas: "rodada", minutos: "minuto", horas: "hora", dias: "dia",
  };
  const unidade = quantidade === 1
    ? (singular[entrada.duracaoPadrao] ?? ROTULO_DURACAO[entrada.duracaoPadrao])
    : ROTULO_DURACAO[entrada.duracaoPadrao];
  return `${quantidade} ${unidade}`;
}

function ChipsModificadores({ modificadores }: { modificadores: Record<string, number> }) {
  const entradas = Object.entries(modificadores).filter(([, v]) => v !== 0);
  if (entradas.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {entradas.map(([chave, valor]) => (
        <span key={chave}
          className={`rounded-md border px-1.5 py-0.5 text-xs font-bold tabular-nums ${
            valor > 0
              ? "border-[#2ee66b]/70 bg-[#2ee66b]/15 text-[#8ff5ae]"
              : "border-[#ff7a59]/70 bg-[#ff7a59]/15 text-[#ffb59f]"
          }`}>
          {ROTULO_MODIFICADOR[chave] ?? chave} {mod(valor)}
        </span>
      ))}
    </span>
  );
}

function SeloCategoria({ categoria }: { categoria: CategoriaEfeito }) {
  return (
    <span className="rounded-md px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#07131c]"
      style={{ background: COR_CATEGORIA[categoria] }}>
      {ROTULO_CATEGORIA_WIKI[categoria]}
    </span>
  );
}


const ICONE_FONTE: Record<TipoFonteEfeito, string> = {
  habilidade: "hud-habilidades",
  item: "hud-inventario",
  magia: "hab-magia",
  armadilha: "cond-estrela",
  situacao: "hab-natureza",
};

function detalheVinculo(gatilho: string, resistencia?: string, duracao?: string): string {
  return [gatilho, resistencia, duracao ? `duração: ${duracao}` : ""]
    .filter(Boolean).join(" · ");
}

/**
 * Efeitos que uma habilidade/arma/item/magia pode aplicar espontaneamente
 * no jogo (vínculos curados + condições citadas na descrição). Consulta e
 * navegação apenas: tocar abre o efeito na Wiki de Efeitos — nada aqui
 * ativa efeito na ficha, quem aplica é o jogo/o mestre quando acontece.
 */
export function EfeitosLigados({ fonteTipo, nome, descricao = "", abrirEfeito, detalhado = false }: {
  fonteTipo: TipoFonteEfeito;
  nome: string;
  descricao?: string;
  abrirEfeito?: (efeitoId: string) => void;
  detalhado?: boolean;
}) {
  const ligados = useMemo(
    () => efeitosDaFonte(fonteTipo, nome, descricao),
    [fonteTipo, nome, descricao],
  );
  if (ligados.length === 0) return null;
  if (!detalhado) {
    return (
      <span className="mt-1.5 flex flex-wrap items-center gap-1">
        <span className="text-xs font-semibold text-[var(--dim)]">Pode aplicar:</span>
        {ligados.map(({ efeito, gatilho, resistencia, duracao }) => (
          <button key={efeito.id} type="button" disabled={!abrirEfeito}
            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-bold disabled:cursor-default"
            style={{
              borderColor: `${COR_CATEGORIA[efeito.categoria]}aa`,
              color: COR_CATEGORIA[efeito.categoria],
              background: "rgba(8,20,29,0.55)",
            }}
            title={detalheVinculo(gatilho, resistencia, duracao)}
            aria-label={`Ver efeito ${efeito.nome} na Wiki de Efeitos (pode ser aplicado por ${nome}: ${detalheVinculo(gatilho, resistencia, duracao)})`}
            onClick={(ev) => { ev.stopPropagation(); abrirEfeito?.(efeito.id); }}>
            <IconePixel nome={efeito.icone} size={14} /> {efeito.nome}
          </button>
        ))}
      </span>
    );
  }
  return (
    <div className="mt-3">
      <h4 className="flex items-center gap-1.5 font-semibold">
        <IconePixel nome="hab-magia" size={18} /> Efeitos que pode aplicar
      </h4>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        Acontecem espontaneamente no jogo quando o gatilho rola — toque num
        efeito para ver na Wiki de Efeitos. Nada se ativa por aqui.
      </p>
      <ul className="mt-2 space-y-1.5">
        {ligados.map(({ efeito, gatilho, resistencia, duracao }) => (
          <li key={efeito.id}>
            <button type="button" disabled={!abrirEfeito}
              className="flex w-full items-start gap-2 rounded-lg border bg-[rgba(8,20,29,0.55)] px-2.5 py-2 text-left disabled:cursor-default"
              style={{ borderColor: `${COR_CATEGORIA[efeito.categoria]}88` }}
              aria-label={`Ver efeito ${efeito.nome} na Wiki de Efeitos (pode ser aplicado por ${nome})`}
              onClick={() => abrirEfeito?.(efeito.id)}>
              <span className="mt-0.5 shrink-0"><IconePixel nome={efeito.icone} size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <strong className="leading-tight">{efeito.nome}</strong>
                  <SeloCategoria categoria={efeito.categoria} />
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-[var(--dim)]">
                  {detalheVinculo(gatilho, resistencia, duracao)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Fontes ligadas a um efeito: quais habilidades, armas/itens, magias,
 * armadilhas e situações podem aplicá-lo, com gatilho, resistência/CD e
 * duração. Tocar numa fonte navega até ela (habilidade/magia na aba
 * Habilidades, item na Wiki de Itens; armadilha/situação filtra a Wiki
 * pelos efeitos daquela fonte).
 */
function FontesDoEfeito({ efeitoId, onAbrirFonte, onFiltrarFonte }: {
  efeitoId: string;
  onAbrirFonte?: (tipo: TipoFonteEfeito, nome: string) => void;
  onFiltrarFonte?: (nome: string) => void;
}) {
  const vinculos = vinculosDoEfeito(efeitoId);
  if (vinculos.length === 0) return null;
  const clicar = (vinculo: VinculoEfeito) => {
    if (onAbrirFonte && vinculo.fonteTipo !== "armadilha" && vinculo.fonteTipo !== "situacao") {
      onAbrirFonte(vinculo.fonteTipo, vinculo.fonteNome);
    } else {
      onFiltrarFonte?.(vinculo.fonteNome);
    }
  };
  return (
    <div className="mt-2">
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
        Quem pode aplicar / de onde vem
      </p>
      {ORDEM_FONTES_EFEITO.map((tipo) => {
        const doTipo = vinculos.filter((vinculo) => vinculo.fonteTipo === tipo);
        if (doTipo.length === 0) return null;
        return (
          <div key={tipo} className="mt-1.5">
            <p className="flex items-center gap-1 text-xs font-semibold text-[var(--dim)]">
              <IconePixel nome={ICONE_FONTE[tipo]} size={14} /> {ROTULO_FONTE_EFEITO[tipo]}
            </p>
            <ul className="mt-1 space-y-1">
              {doTipo.map((vinculo) => (
                <li key={`${vinculo.fonteTipo}-${vinculo.fonteNome}-${vinculo.gatilho}`}>
                  <button type="button"
                    className="w-full rounded-md border border-[var(--border)] bg-[rgba(8,20,29,0.45)] px-2 py-1.5 text-left"
                    aria-label={vinculo.fonteTipo === "item"
                      ? `Ver ${vinculo.fonteNome} na Wiki de Itens`
                      : vinculo.fonteTipo === "habilidade" || vinculo.fonteTipo === "magia"
                        ? `Ver ${vinculo.fonteNome} nas Habilidades`
                        : `Ver os efeitos de ${vinculo.fonteNome} na Wiki de Efeitos`}
                    onClick={() => clicar(vinculo)}>
                    <span className="font-semibold leading-tight">{vinculo.fonteNome}</span>
                    <span className="block text-[13px] leading-snug text-[var(--dim)]">
                      {detalheVinculo(vinculo.gatilho, vinculo.resistencia, vinculo.duracao)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** Cartão somente leitura de um efeito que já está ativo na ficha. */
function CartaoEfeitoAtivo({ e, destaqueNovo = false, abrirEfeito }: {
  e: EfeitoAtivo;
  destaqueNovo?: boolean;
  abrirEfeito?: (efeitoId: string) => void;
}) {
  const entrada = efeitoDoCatalogo(e.catalogoId);
  const descricao = e.descricao || entrada?.descricao || "";
  const fonte = e.fonte || entrada?.fonte || "";
  return (
    <li className={`rounded-xl border-2 bg-[rgba(8,20,29,0.72)] p-3 ${destaqueNovo ? "quadro-novo" : ""}`}
      style={{ borderColor: `${COR_CATEGORIA[e.categoria]}88` }}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0">
          <IconePixel nome={entrada?.icone ?? iconeCondicaoPixel(e.nome)} size={30} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="font-grimorio text-lg leading-tight">{e.nome}</strong>
            {destaqueNovo && <SeloNovo />}
            <SeloCategoria categoria={e.categoria} />
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-1.5 py-0.5 text-xs font-semibold text-[var(--dim)]">
              <Hourglass size={12} aria-hidden /> {rotuloDuracao(e)}
            </span>
            {e.pvTemporarios > 0 && (
              <span className="rounded-md border border-[#2ee66b]/70 bg-[#2ee66b]/15 px-1.5 py-0.5 text-xs font-bold text-[#8ff5ae]">
                {e.pvTemporarios} PV temporários
              </span>
            )}
          </div>
          {fonte && <p className="mt-0.5 text-xs font-medium text-[var(--dim)]">{fonte}</p>}
          <div className="mt-1.5"><ChipsModificadores modificadores={modificadoresDe(e)} /></div>
          {descricao && <p className="mt-1.5 text-sm leading-relaxed text-[#cfe9ef]">{descricao}</p>}
          {e.danoRecorrente && (
            <p className="mt-1 text-sm font-semibold text-[#ffb59f]">⚠ {e.danoRecorrente}</p>
          )}
          {(e.encerramento || entrada?.encerramento) && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Termina: {e.encerramento || entrada?.encerramento}
            </p>
          )}
          {e.notas && <p className="mt-1 text-sm italic text-[var(--dim)]">{e.notas}</p>}
          {entrada && vinculosDoEfeito(entrada.id).length > 0 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-[var(--dim)]">
              <span className="font-semibold">Pode vir de:</span>
              {[...new Set(vinculosDoEfeito(entrada.id).map((vinculo) => vinculo.fonteNome))]
                .slice(0, 6).map((fonteNome) => (
                  <span key={fonteNome}
                    className="rounded-md border border-[var(--border)] px-1.5 py-0.5 font-medium">
                    {fonteNome}
                  </span>
                ))}
              {abrirEfeito && (
                <button type="button"
                  className="rounded-md border border-[#35d0e6]/70 px-1.5 py-0.5 font-bold text-[#7fe3f2]"
                  aria-label={`Ver ${e.nome} e suas fontes na Wiki de Efeitos`}
                  onClick={() => abrirEfeito(entrada.id)}>
                  Ver na Wiki
                </button>
              )}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Efeitos ativos no Status (somente leitura): detalhes, durações e os
 * modificadores somados na ficha. Sem nenhum botão — quem põe, tira e
 * avança o tempo dos efeitos é a história/o mestre.
 */
export function EfeitosAtivosStatus({ p, abrirEfeito }: {
  p: Personagem;
  abrirEfeito?: (efeitoId: string) => void;
}) {
  const destaqueEfeitos = useNovidadesVistas("efeito", p.efeitos);

  const calculo = useMemo(
    () => calcularModificadores(p.efeitos.map((e) => ({
      catalogoId: e.catalogoId,
      nome: e.nome,
      categoria: e.categoria,
      modificadores: modificadoresDe(e),
      pvTemporarios: e.pvTemporarios,
    }))),
    [p.efeitos],
  );

  if (p.efeitos.length === 0) return null;

  const t = calculo.totais;
  const deslocamentoBase = Number.parseFloat(p.deslocamento.replace(",", ".")) || 9;
  const deslocamentoEfetivo = calculo.deslocamentoZero
    ? "0 m (imóvel)"
    : calculo.deslocamentoFixo !== null
      ? `${String(calculo.deslocamentoFixo).replace(".", ",")} m (caído)`
      : `${String(
          Math.floor(((calculo.deslocamentoMetade ? deslocamentoBase / 2 : deslocamentoBase)
            + (t.deslocamento ?? 0)) / 1.5) * 1.5,
        ).replace(".", ",")} m${calculo.deslocamentoMetade ? " (lento: metade)" : ""}`;

  const resumo: { rotulo: string; valor: string; destaque?: boolean }[] = [
    {
      rotulo: "Defesa",
      valor: t.defesa ? `${p.defesa} → ${p.defesa + t.defesa}` : String(p.defesa),
      destaque: Boolean(t.defesa),
    },
    ...(t.defesaCorpoACorpo
      ? [{ rotulo: "Defesa corpo a corpo", valor: `${p.defesa + (t.defesa ?? 0)} → ${p.defesa + (t.defesa ?? 0) + t.defesaCorpoACorpo}`, destaque: true }]
      : []),
    ...(t.defesaDistancia
      ? [{ rotulo: "Defesa à distância", valor: `${p.defesa + (t.defesa ?? 0)} → ${p.defesa + (t.defesa ?? 0) + t.defesaDistancia}`, destaque: true }]
      : []),
    ...(t.ataque ? [{ rotulo: "Ataque", valor: mod(t.ataque), destaque: true }] : []),
    ...(t.ataqueDistancia ? [{ rotulo: "Ataque à distância", valor: mod(t.ataqueDistancia), destaque: true }] : []),
    ...(t.dano ? [{ rotulo: "Dano", valor: mod(t.dano), destaque: true }] : []),
    ...(t.pericias ? [{ rotulo: "Perícias", valor: mod(t.pericias), destaque: true }] : []),
    ...(t.testes ? [{ rotulo: "Testes (geral)", valor: mod(t.testes), destaque: true }] : []),
    ...(t.percepcao ? [{ rotulo: "Percepção", valor: mod(t.percepcao), destaque: true }] : []),
    {
      rotulo: "Fortitude",
      valor: (t.fortitude || t.resistencia)
        ? `${mod(p.fortitude)} → ${mod(p.fortitude + (t.fortitude ?? 0) + (t.resistencia ?? 0))}`
        : mod(p.fortitude),
      destaque: Boolean(t.fortitude || t.resistencia),
    },
    {
      rotulo: "Reflexos",
      valor: (t.reflexos || t.resistencia)
        ? `${mod(p.reflexos)} → ${mod(p.reflexos + (t.reflexos ?? 0) + (t.resistencia ?? 0))}`
        : mod(p.reflexos),
      destaque: Boolean(t.reflexos || t.resistencia),
    },
    {
      rotulo: "Vontade",
      valor: (t.vontade || t.resistencia)
        ? `${mod(p.vontade)} → ${mod(p.vontade + (t.vontade ?? 0) + (t.resistencia ?? 0))}`
        : mod(p.vontade),
      destaque: Boolean(t.vontade || t.resistencia),
    },
    {
      rotulo: "Iniciativa",
      valor: t.iniciativa ? `${mod(p.iniciativa)} → ${mod(p.iniciativa + t.iniciativa)}` : mod(p.iniciativa),
      destaque: Boolean(t.iniciativa),
    },
    { rotulo: "Deslocamento", valor: deslocamentoEfetivo, destaque: deslocamentoEfetivo !== p.deslocamento },
    ...(t.rd ? [{ rotulo: "Redução de dano", valor: String(t.rd), destaque: true }] : []),
    ...(t.custoPM ? [{ rotulo: "Custo em PM", valor: mod(t.custoPM), destaque: true }] : []),
    ...(t.penalidadeArmadura
      ? [{ rotulo: "Penalidade de armadura", valor: mod(t.penalidadeArmadura), destaque: true }]
      : []),
    ...(["forca", "destreza", "constituicao", "inteligencia", "sabedoria", "carisma"] as const)
      .filter((chave) => t[chave])
      .map((chave) => ({
        rotulo: `Testes de ${ROTULO_MODIFICADOR[chave]}`,
        valor: mod(t[chave] ?? 0),
        destaque: true,
      })),
    ...(calculo.pvTemporarios > 0
      ? [{ rotulo: "PV temporários", valor: String(calculo.pvTemporarios), destaque: true }]
      : []),
  ];

  return (
    <section aria-label={`Efeitos ativos de ${p.nome}`} className="space-y-4">
      <div>
        <h3 className="font-grimorio flex items-center gap-2 text-xl font-bold">
          <IconePixel nome="hab-magia" size={24} /> Efeitos ativos
          <span className="text-base font-semibold text-[var(--dim)]">{p.efeitos.length}</span>
        </h3>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-[var(--dim)]">
          <Lock size={14} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Entram e saem espontaneamente pelo que acontece no jogo — magia,
            golpe, veneno, clima, descanso. Aqui é só para ver o que está
            valendo, por quanto tempo e com quais modificadores.
          </span>
        </p>
      </div>

      {ORDEM_CATEGORIAS.map((categoria) => {
        const doGrupo = p.efeitos.filter((e) => e.categoria === categoria);
        if (doGrupo.length === 0) return null;
        return (
          <div key={categoria}>
            <h4 className="mb-2 flex items-center gap-2 font-semibold"
              style={{ color: COR_CATEGORIA[categoria] }}>
              {ROTULO_CATEGORIA_WIKI[categoria]}
              <span className="text-sm text-[var(--dim)]">({doGrupo.length})</span>
            </h4>
            <ul className="grid gap-2 xl:grid-cols-2">
              {doGrupo.map((e) => (
                <CartaoEfeitoAtivo key={e.id} e={e} destaqueNovo={destaqueEfeitos.has(e.id)}
                  abrirEfeito={abrirEfeito} />
              ))}
            </ul>
          </div>
        );
      })}

      {calculo.condicoesImplicadas.length > 0 && (
        <p className="text-sm text-[var(--dim)]">
          Também conta como: <strong className="text-[#cfe9ef]">
            {calculo.condicoesImplicadas.join(", ")}
          </strong> (condições implicadas pelos efeitos ativos, já incluídas no cálculo).
        </p>
      )}

      <div>
        <h4 className="font-grimorio text-lg font-bold">Com os efeitos, a ficha fica</h4>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Valores-base intactos; condições com os mesmos efeitos não acumulam
          (vale a mais severa), buffs e debuffs somam por cima.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {resumo.map((item) => (
            <div key={item.rotulo} className="linha-stat px-2.5 py-2.5 text-center">
              <div className={`font-grimorio text-lg font-bold leading-tight tabular-nums ${
                item.destaque ? "text-[#7fe3f2]" : ""}`}>
                {item.valor}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[var(--dim)]">{item.rotulo}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function nomeDoCatalogo(id: string): string {
  return efeitoDoCatalogo(id)?.nome ?? id;
}

/** Entrada da Wiki: consulta pura, sem botão de aplicar. */
function ItemWikiEfeito({ entrada, ativoEm, focado = false, onAbrirFonte, onFiltrarFonte }: {
  entrada: EfeitoCatalogo;
  ativoEm?: string;
  focado?: boolean;
  onAbrirFonte?: (tipo: TipoFonteEfeito, nome: string) => void;
  onFiltrarFonte?: (nome: string) => void;
}) {
  return (
    <li id={`efeito-${entrada.id}`}
      className={`cartao-lista scroll-mt-4 rounded-xl border bg-[rgba(8,20,29,0.55)] p-3 ${
        focado ? "border-2 border-[#fea61e] shadow-[0_0_0_2px_rgba(254,166,30,0.35)]" : "border-[var(--border)]"
      }`}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0"><IconePixel nome={entrada.icone} size={28} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="leading-tight">{entrada.nome}</strong>
            <SeloCategoria categoria={entrada.categoria} />
            {ativoEm && (
              <span className="rounded-md border border-[#fea61e] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#fea61e]">
                ativo em {ativoEm}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs font-medium text-[var(--dim)]">
            {entrada.fonte} · duração típica: {duracaoCatalogo(entrada)}
            {entrada.pvTemporarios ? ` · ${entrada.pvTemporarios} PV temporários` : ""}
            {entrada.escalavel ? " · intensidade varia com aprimoramento" : ""}
          </p>
          <div className="mt-1"><ChipsModificadores modificadores={entrada.modificadores ?? {}} /></div>
          <p className="mt-1 text-sm leading-relaxed text-[#cfe9ef]">{entrada.descricao}</p>
          {entrada.danoRecorrente && (
            <p className="mt-1 text-sm font-semibold text-[#ffb59f]">⚠ {entrada.danoRecorrente}</p>
          )}
          {entrada.implica && entrada.implica.length > 0 && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Também conta como: {entrada.implica.map(nomeDoCatalogo).join(", ")}.
            </p>
          )}
          {entrada.escalaPara && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Se acontecer de novo enquanto já estiver assim, piora para{" "}
              {nomeDoCatalogo(entrada.escalaPara)}.
            </p>
          )}
          {entrada.anula && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Anula {nomeDoCatalogo(entrada.anula)} (e é anulado por ele).
            </p>
          )}
          {entrada.encerramento && (
            <p className="mt-1 text-sm text-[var(--dim)]">Termina: {entrada.encerramento}</p>
          )}
          <FontesDoEfeito efeitoId={entrada.id}
            onAbrirFonte={onAbrirFonte} onFiltrarFonte={onFiltrarFonte} />
        </div>
      </div>
    </li>
  );
}

/**
 * Wiki de Efeitos: catálogo completo somente para consulta — condições,
 * buffs, debuffs, doenças, venenos e ambiente/perigos, com busca,
 * descrições e as fontes ligadas a cada efeito (habilidades, armas/itens,
 * magias, armadilhas e situações que podem aplicá-lo, com gatilho,
 * resistência/CD e duração). Tocar numa fonte navega até ela; chegar de
 * uma habilidade/arma/magia foca o efeito aqui. Nada aqui aplica efeito
 * na ficha: aplicação só espontânea, pelo jogo/o mestre.
 */
export function WikiEfeitosTab({ p, efeitoFoco, onAbrirFonte }: {
  p?: Personagem;
  efeitoFoco?: string | null;
  onAbrirFonte?: (tipo: TipoFonteEfeito, nome: string) => void;
}) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<CategoriaEfeito | "todos">("todos");
  const [filtroFonte, setFiltroFonte] = useState<TipoFonteEfeito | "todas">("todas");
  const focoRef = useRef<string | null>(null);

  // Chegou tocando num efeito ligado (habilidade/arma/magia/status):
  // limpa os filtros que esconderiam o efeito e rola até ele destacado.
  useEffect(() => {
    if (!efeitoFoco || focoRef.current === efeitoFoco) return;
    focoRef.current = efeitoFoco;
    setBusca("");
    setFiltro("todos");
    setFiltroFonte("todas");
    const timer = window.setTimeout(() => {
      document.getElementById(`efeito-${efeitoFoco}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [efeitoFoco]);

  // Efeito novo pisca na aba Wiki de Efeitos (Status nunca pisca por
  // novidade); abrir esta aba conta como ver a novidade e para o
  // brilho, igual ao quadro amarelo. Ver o efeito no Status também
  // marca como visto (EfeitosAtivosStatus).
  useNovidadesVistas("efeito", p?.efeitos ?? []);

  const idsAtivos = new Set((p?.efeitos ?? []).map((e) => e.catalogoId).filter(Boolean));
  const buscaNorm = normalizar(busca.trim());
  const catalogoFiltrado = CATALOGO_EFEITOS.filter((entrada) => {
    const vinculos = vinculosDoEfeito(entrada.id);
    return (filtro === "todos" || entrada.categoria === filtro)
      && (filtroFonte === "todas" || vinculos.some((vinculo) => vinculo.fonteTipo === filtroFonte))
      && (!buscaNorm || normalizar(
        `${entrada.nome} ${entrada.fonte} ${entrada.descricao} `
        + `${ROTULO_CATEGORIA_WIKI[entrada.categoria]} ${entrada.danoRecorrente ?? ""} `
        + `${entrada.encerramento ?? ""} `
        + vinculos.map((vinculo) =>
          `${vinculo.fonteNome} ${ROTULO_FONTE_EFEITO[vinculo.fonteTipo]} ${vinculo.gatilho}`).join(" "),
      ).includes(buscaNorm));
  });

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-grimorio flex items-center gap-2 text-xl font-bold">
          <IconePixel nome="hab-magia" size={24} /> Wiki de Efeitos
          <span className="text-base font-semibold text-[var(--dim)]">
            {CATALOGO_EFEITOS.length} efeitos
          </span>
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          Consulta somente: as 35 condições do Livro Básico, buffs de magia,
          classe e item, debuffs, doenças, venenos e perigos de exploração dos
          seus PDFs — cada efeito ligado a quem pode aplicá-lo: habilidades,
          armas/itens, magias, armadilhas e situações, com gatilho,
          resistência/CD e duração. Toque numa fonte para ir até ela. Efeito
          nenhum se ativa por aqui — eles acontecem espontaneamente no jogo,
          e o que estiver valendo aparece no{" "}
          <strong className="text-[#7fe3f2]">Status</strong> da ficha, com
          duração e modificadores.
        </p>
      </div>

      <label className="relative block">
        <Search size={16} aria-hidden
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
        <input className="campo pl-8" aria-label="Buscar efeito na Wiki de Efeitos"
          value={busca} onChange={(ev) => setBusca(ev.target.value)}
          placeholder="Buscar efeito ou fonte: abalado, fogo alquímico, armadilha, Sono…" />
      </label>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar Wiki de Efeitos por tipo">
        <button type="button" aria-pressed={filtro === "todos"}
          className={filtro === "todos" ? btnPrimario : btnSecundario}
          onClick={() => setFiltro("todos")}>
          Todos ({CATALOGO_EFEITOS.length})
        </button>
        {ORDEM_CATEGORIAS.map((categoria) => (
          <button key={categoria} type="button" aria-pressed={filtro === categoria}
            className={filtro === categoria ? btnPrimario : btnSecundario}
            onClick={() => setFiltro(categoria)}>
            {ROTULO_CATEGORIA_WIKI[categoria]} (
            {CATALOGO_EFEITOS.filter((e) => e.categoria === categoria).length})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar Wiki de Efeitos por quem aplica">
        <button type="button" aria-pressed={filtroFonte === "todas"}
          className={filtroFonte === "todas" ? btnPrimario : btnSecundario}
          onClick={() => setFiltroFonte("todas")}>
          Quem aplica: tudo
        </button>
        {ORDEM_FONTES_EFEITO.map((tipo) => (
          <button key={tipo} type="button" aria-pressed={filtroFonte === tipo}
            className={filtroFonte === tipo ? btnPrimario : btnSecundario}
            onClick={() => setFiltroFonte(tipo)}>
            <IconePixel nome={ICONE_FONTE[tipo]} size={16} /> {ROTULO_FONTE_EFEITO[tipo]}
          </button>
        ))}
      </div>

      {catalogoFiltrado.length === 0 ? (
        <p className="text-sm text-[var(--dim)]">
          Nenhum efeito encontrado para “{busca}” nesta categoria. Tente outra
          palavra ou limpe o filtro.
        </p>
      ) : (
        ORDEM_CATEGORIAS.map((categoria) => {
          const doGrupo = catalogoFiltrado.filter((e) => e.categoria === categoria);
          if (doGrupo.length === 0) return null;
          return (
            <section key={categoria} aria-label={ROTULO_CATEGORIA_WIKI[categoria]}>
              <h4 className="mb-2 flex items-center gap-2 font-semibold"
                style={{ color: COR_CATEGORIA[categoria] }}>
                {ROTULO_CATEGORIA_WIKI[categoria]}
                <span className="text-sm text-[var(--dim)]">({doGrupo.length})</span>
              </h4>
              <ul className="grid gap-2 xl:grid-cols-2">
                {doGrupo.map((entrada) => (
                  <ItemWikiEfeito key={entrada.id} entrada={entrada}
                    ativoEm={p && idsAtivos.has(entrada.id) ? p.nome : undefined}
                    focado={efeitoFoco === entrada.id}
                    onAbrirFonte={onAbrirFonte}
                    onFiltrarFonte={(nome) => { setBusca(nome); setFiltro("todos"); setFiltroFonte("todas"); }} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
