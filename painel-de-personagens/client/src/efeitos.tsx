// Aba Efeitos: condições, buffs, debuffs, doenças, venenos e ambiente
// ativos na ficha, com duração, modificadores somados (regra do livro:
// condições com os mesmos efeitos não acumulam) e o catálogo completo dos
// PDFs do jogador para aplicar em combate e fora dele.

import { useMemo, useState } from "react";
import { Clock, Hourglass, Moon, Plus, Search, Sun, Trash2, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { IconePixel, iconeCondicaoPixel } from "./icones-pixel";
import { SeloNovo, useNovidadesVistas } from "./novidades";
import {
  CATALOGO_EFEITOS, ROTULO_CATEGORIA_EFEITO, ROTULO_DURACAO,
  ROTULO_MODIFICADOR, calcularModificadores, efeitoDoCatalogo,
  type CategoriaEfeito, type DuracaoTipo, type EfeitoCatalogo,
} from "../../server/src/efeitos-catalogo";

type Painel = ApiResponse<typeof api, "listarPersonagens">;
type Personagem = Painel["personagens"][number];
type EfeitoAtivo = Personagem["efeitos"][number];
type Acao = (fn: () => Promise<unknown>) => void;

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

const ORDEM_CATEGORIAS: CategoriaEfeito[] = [
  "buff", "condicao", "debuff", "doenca", "veneno", "ambiente",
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

function CartaoEfeitoAtivo({ e, acao, destaqueNovo = false }: { e: EfeitoAtivo; acao: Acao; destaqueNovo?: boolean }) {
  const entrada = efeitoDoCatalogo(e.catalogoId);
  const descricao = e.descricao || entrada?.descricao || "";
  const fonte = e.fonte || entrada?.fonte || "";
  const contavel = e.duracaoRestante !== null;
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
            <span className="rounded-md px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#07131c]"
              style={{ background: COR_CATEGORIA[e.categoria] }}>
              {ROTULO_CATEGORIA_EFEITO[e.categoria]}
            </span>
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
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {contavel && (
          <button type="button" className={btnSecundario}
            aria-label={`Descontar 1 da duração de ${e.nome}`}
            onClick={() => acao(async () => {
              const restante = (e.duracaoRestante ?? 1) - 1;
              if (restante <= 0) await api.removerEfeito({ id: e.id });
              else await api.atualizarEfeito({ id: e.id, duracaoRestante: restante });
            })}>
            <Clock size={15} aria-hidden /> −1 {e.duracaoTipo === "dias" ? "dia" : "rodada"}
          </button>
        )}
        <button type="button" className={btnSecundario}
          aria-label={`Remover ${e.nome} da ficha`}
          onClick={() => acao(async () => { await api.removerEfeito({ id: e.id }); })}>
          <Trash2 size={15} aria-hidden /> Remover
        </button>
      </div>
    </li>
  );
}

function ItemCatalogo({ entrada, ativo, personagemId, acao }: {
  entrada: EfeitoCatalogo;
  ativo: boolean;
  personagemId: number;
  acao: Acao;
}) {
  const [aberto, setAberto] = useState(false);
  const [intensidade, setIntensidade] = useState(1);
  const [quantidade, setQuantidade] = useState(entrada.duracaoQuantidade ?? 1);
  const contavel = ["rodadas", "minutos", "horas", "dias"].includes(entrada.duracaoPadrao);
  return (
    <li className="cartao-lista rounded-xl border border-[var(--border)] bg-[rgba(8,20,29,0.55)] p-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0"><IconePixel nome={entrada.icone} size={28} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="leading-tight">{entrada.nome}</strong>
            <span className="rounded-md px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#07131c]"
              style={{ background: COR_CATEGORIA[entrada.categoria] }}>
              {ROTULO_CATEGORIA_EFEITO[entrada.categoria]}
            </span>
            {ativo && (
              <span className="rounded-md border border-[#fea61e] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#fea61e]">
                ativo{entrada.escalaPara ? " · reaplicar piora" : " · reaplicar renova"}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs font-medium text-[var(--dim)]">
            {entrada.fonte} · {contavel
              ? `${entrada.duracaoQuantidade ?? 1} ${ROTULO_DURACAO[entrada.duracaoPadrao]}`
              : ROTULO_DURACAO[entrada.duracaoPadrao]}
            {entrada.pvTemporarios ? ` · ${entrada.pvTemporarios} PV temporários` : ""}
          </p>
          <div className="mt-1"><ChipsModificadores modificadores={entrada.modificadores ?? {}} /></div>
          <p className="mt-1 text-sm leading-relaxed text-[#cfe9ef]">{entrada.descricao}</p>
          {entrada.danoRecorrente && (
            <p className="mt-1 text-sm font-semibold text-[#ffb59f]">⚠ {entrada.danoRecorrente}</p>
          )}
        </div>
      </div>
      {aberto ? (
        <div className="mt-2.5 flex flex-wrap items-end gap-2">
          {entrada.escalavel && (
            <label className="block">
              <span className="rotulo">Intensidade (aprimoramento)</span>
              <select className="campo w-24" aria-label={`Intensidade de ${entrada.nome}`}
                value={intensidade} onChange={(ev) => setIntensidade(Number(ev.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>×{n}</option>)}
              </select>
            </label>
          )}
          {contavel && (
            <label className="block">
              <span className="rotulo">Duração ({ROTULO_DURACAO[entrada.duracaoPadrao]})</span>
              <input className="campo w-24" {...FIELDS.aplicarEfeito.duracaoQuantidade}
                aria-label={`Duração de ${entrada.nome} em ${ROTULO_DURACAO[entrada.duracaoPadrao]}`}
                value={quantidade}
                onChange={(ev) => setQuantidade(Math.max(1, Math.trunc(Number(ev.target.value) || 1)))} />
            </label>
          )}
          <button type="button" className={btnPrimario}
            aria-label={`Aplicar ${entrada.nome} na ficha`}
            onClick={() => {
              setAberto(false);
              acao(async () => {
                await api.aplicarEfeito({
                  personagemId,
                  catalogoId: entrada.id,
                  intensidade: entrada.escalavel ? intensidade : undefined,
                  duracaoQuantidade: contavel ? quantidade : undefined,
                });
              });
            }}>
            <Plus size={16} aria-hidden /> Aplicar
          </button>
          <button type="button" className={btnSecundario}
            aria-label={`Cancelar aplicação de ${entrada.nome}`}
            onClick={() => setAberto(false)}>
            <X size={15} aria-hidden /> Cancelar
          </button>
        </div>
      ) : (
        <button type="button" className={`${btnSecundario} mt-2.5`}
          aria-label={`Aplicar ${entrada.nome}`}
          onClick={() => setAberto(true)}>
          <Plus size={15} aria-hidden /> Aplicar
        </button>
      )}
    </li>
  );
}

const MODS_PERSONALIZADO: { chave: string; rotulo: string }[] = [
  { chave: "defesa", rotulo: "Defesa" },
  { chave: "ataque", rotulo: "Ataque" },
  { chave: "dano", rotulo: "Dano" },
  { chave: "pericias", rotulo: "Perícias" },
  { chave: "testes", rotulo: "Testes" },
  { chave: "resistencia", rotulo: "Resistências" },
];

function FormEfeitoPersonalizado({ personagemId, acao }: { personagemId: number; acao: Acao }) {
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<CategoriaEfeito>("buff");
  const [fonte, setFonte] = useState("");
  const [descricao, setDescricao] = useState("");
  const [duracaoTipo, setDuracaoTipo] = useState<DuracaoTipo>("cena");
  const [quantidade, setQuantidade] = useState(1);
  const [pvTemporarios, setPvTemporarios] = useState(0);
  const [mods, setMods] = useState<Record<string, number>>({});
  const [erro, setErro] = useState("");
  const contavel = ["rodadas", "minutos", "horas", "dias"].includes(duracaoTipo);

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!nome.trim()) {
          setErro("Dê um nome ao efeito para aplicar.");
          return;
        }
        setErro("");
        const modificadores = Object.fromEntries(
          Object.entries(mods).filter(([, v]) => v !== 0),
        );
        acao(async () => {
          await api.aplicarEfeito({
            personagemId,
            nome: nome.trim(),
            categoria,
            fonte: fonte.trim() || undefined,
            descricao: descricao.trim() || undefined,
            modificadores,
            duracaoTipo,
            duracaoQuantidade: contavel ? quantidade : undefined,
            pvTemporarios: pvTemporarios || undefined,
          });
        });
        setNome("");
        setDescricao("");
        setMods({});
        setPvTemporarios(0);
      }}
      className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="rotulo">Nome do efeito</span>
          <input className="campo" {...FIELDS.aplicarEfeito.nome} value={nome}
            onChange={(ev) => setNome(ev.target.value)}
            placeholder="Ex.: Bênção do templo, Maldição da bruxa…" />
        </label>
        <label className="block">
          <span className="rotulo">Tipo</span>
          <select className="campo" aria-label="Tipo do efeito personalizado"
            value={categoria} onChange={(ev) => setCategoria(ev.target.value as CategoriaEfeito)}>
            {ORDEM_CATEGORIAS.map((c) => (
              <option key={c} value={c}>{ROTULO_CATEGORIA_EFEITO[c]}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Fonte (opcional)</span>
          <input className="campo" {...FIELDS.aplicarEfeito.fonte} value={fonte}
            onChange={(ev) => setFonte(ev.target.value)}
            placeholder="Magia, poder, item, armadilha…" />
        </label>
        <div className="flex gap-2">
          <label className="block flex-1">
            <span className="rotulo">Duração</span>
            <select className="campo" aria-label="Duração do efeito personalizado"
              value={duracaoTipo} onChange={(ev) => setDuracaoTipo(ev.target.value as DuracaoTipo)}>
              {(Object.keys(ROTULO_DURACAO) as DuracaoTipo[]).map((d) => (
                <option key={d} value={d}>{ROTULO_DURACAO[d]}</option>
              ))}
            </select>
          </label>
          {contavel && (
            <label className="block w-24">
              <span className="rotulo">Quantidade</span>
              <input className="campo" {...FIELDS.aplicarEfeito.duracaoQuantidade}
                aria-label="Quantidade da duração"
                value={quantidade}
                onChange={(ev) => setQuantidade(Math.max(1, Math.trunc(Number(ev.target.value) || 1)))} />
            </label>
          )}
        </div>
      </div>
      <label className="block">
        <span className="rotulo">O que faz (opcional)</span>
        <textarea className="campo" rows={2} {...FIELDS.aplicarEfeito.descricao} value={descricao}
          onChange={(ev) => setDescricao(ev.target.value)}
          placeholder="Descreva o efeito como ele vale na mesa…" />
      </label>
      <fieldset>
        <legend className="rotulo">Modificadores (0 = nenhum)</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {MODS_PERSONALIZADO.map((m) => (
            <label key={m.chave} className="block">
              <span className="rotulo">{m.rotulo}</span>
              <input className="campo" type="number"
                aria-label={`Modificador de ${m.rotulo}`}
                value={mods[m.chave] ?? 0}
                onChange={(ev) => setMods((atual) => ({
                  ...atual, [m.chave]: Math.trunc(Number(ev.target.value) || 0),
                }))} />
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-2">
        <label className="block w-36">
          <span className="rotulo">PV temporários</span>
          <input className="campo" {...FIELDS.aplicarEfeito.pvTemporarios}
            aria-label="PV temporários do efeito"
            value={pvTemporarios}
            onChange={(ev) => setPvTemporarios(Math.max(0, Math.trunc(Number(ev.target.value) || 0)))} />
        </label>
        <button type="submit" className={btnPrimario}>
          <Plus size={16} aria-hidden /> Aplicar efeito personalizado
        </button>
      </div>
      {erro && <p role="alert" className="font-medium text-[#ffb3ab]">{erro}</p>}
    </form>
  );
}

export function EfeitosTab({ p, acao }: { p: Personagem; acao: Acao }) {
  const destaqueEfeitos = useNovidadesVistas("efeito", p.efeitos);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<CategoriaEfeito | "todos">("todos");
  const [avisoTempo, setAvisoTempo] = useState("");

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

  const idsAtivos = new Set(p.efeitos.map((e) => e.catalogoId).filter(Boolean));
  const buscaNorm = normalizar(busca.trim());
  const catalogoFiltrado = CATALOGO_EFEITOS.filter((entrada) =>
    (filtro === "todos" || entrada.categoria === filtro)
    && (!buscaNorm || normalizar(
      `${entrada.nome} ${entrada.fonte} ${entrada.descricao} ${ROTULO_CATEGORIA_EFEITO[entrada.categoria]}`,
    ).includes(buscaNorm)));

  const avancar = (unidade: "rodada" | "cena" | "dia" | "descanso", rotulo: string) => {
    acao(async () => {
      const r = await api.avancarEfeitos({ personagemId: p.id, unidade });
      setAvisoTempo(r.removidos.length > 0
        ? `${rotulo}: terminaram ${r.removidos.join(", ")}.`
        : `${rotulo}: nenhum efeito terminou.`);
    });
  };

  return (
    <div className="space-y-6">
      <section aria-label="Efeitos ativos">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-grimorio flex items-center gap-2 text-xl font-bold">
            <IconePixel nome="hab-magia" size={24} /> Efeitos ativos
            <span className="text-base font-semibold text-[var(--dim)]">
              {p.efeitos.length === 0 ? "nenhum" : p.efeitos.length}
            </span>
          </h3>
          {p.efeitos.length > 0 && (
            <button type="button" className={btnSecundario}
              aria-label={`Remover todos os efeitos de ${p.nome}`}
              onClick={() => acao(async () => { await api.limparEfeitos({ personagemId: p.id }); })}>
              <Trash2 size={15} aria-hidden /> Limpar todos
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Avançar o tempo dos efeitos">
          <button type="button" className={btnSecundario} onClick={() => avancar("rodada", "Passou 1 rodada")}>
            <Clock size={15} aria-hidden /> Passar rodada
          </button>
          <button type="button" className={btnSecundario} onClick={() => avancar("cena", "Fim da cena")}>
            <Hourglass size={15} aria-hidden /> Fim da cena
          </button>
          <button type="button" className={btnSecundario} onClick={() => avancar("descanso", "Descanso")}>
            <Moon size={15} aria-hidden /> Descansar
          </button>
          <button type="button" className={btnSecundario} onClick={() => avancar("dia", "Passou 1 dia")}>
            <Sun size={15} aria-hidden /> Passar dia
          </button>
        </div>
        {avisoTempo && <p className="mt-2 text-sm font-medium text-[#7fe3f2]" role="status">{avisoTempo}</p>}

        {p.efeitos.length === 0 ? (
          <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm text-[var(--dim)]">
            Nenhum efeito ativo — sem condições, buffs ou debuffs. Aplique pelo
            catálogo abaixo quando a cena impuser ou conceder algo, em combate
            ou na exploração.
          </p>
        ) : (
          ORDEM_CATEGORIAS.map((categoria) => {
            const doGrupo = p.efeitos.filter((e) => e.categoria === categoria);
            if (doGrupo.length === 0) return null;
            return (
              <div key={categoria} className="mt-4">
                <h4 className="mb-2 flex items-center gap-2 font-semibold"
                  style={{ color: COR_CATEGORIA[categoria] }}>
                  {ROTULO_CATEGORIA_EFEITO[categoria]}
                  <span className="text-sm text-[var(--dim)]">({doGrupo.length})</span>
                </h4>
                <ul className="grid gap-2 xl:grid-cols-2">
                  {doGrupo.map((e) => <CartaoEfeitoAtivo key={e.id} e={e} acao={acao} destaqueNovo={destaqueEfeitos.has(e.id)} />)}
                </ul>
              </div>
            );
          })
        )}

        {calculo.condicoesImplicadas.length > 0 && (
          <p className="mt-3 text-sm text-[var(--dim)]">
            Também conta como: <strong className="text-[#cfe9ef]">
              {calculo.condicoesImplicadas.join(", ")}
            </strong> (condições implicadas pelos efeitos ativos, já incluídas no cálculo).
          </p>
        )}
      </section>

      <section aria-label="Modificadores efetivos">
        <h3 className="font-grimorio text-xl font-bold">Com os efeitos, a ficha fica</h3>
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
      </section>

      <section aria-label="Catálogo de efeitos">
        <h3 className="font-grimorio text-xl font-bold">
          Catálogo — condições, buffs e o resto
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Tudo dos seus PDFs: as 35 condições do Livro Básico, buffs de magia,
          classe e item, debuffs, doenças, venenos e perigos de exploração.
        </p>
        <label className="relative mt-3 block">
          <Search size={16} aria-hidden
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input className="campo pl-8" aria-label="Buscar efeito no catálogo"
            value={busca} onChange={(ev) => setBusca(ev.target.value)}
            placeholder="Buscar: abalado, bênção, veneno, fome…" />
        </label>
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar catálogo por tipo">
          <button type="button" aria-pressed={filtro === "todos"}
            className={filtro === "todos" ? btnPrimario : btnSecundario}
            onClick={() => setFiltro("todos")}>
            Todos ({CATALOGO_EFEITOS.length})
          </button>
          {ORDEM_CATEGORIAS.map((categoria) => (
            <button key={categoria} type="button" aria-pressed={filtro === categoria}
              className={filtro === categoria ? btnPrimario : btnSecundario}
              onClick={() => setFiltro(categoria)}>
              {ROTULO_CATEGORIA_EFEITO[categoria]} (
              {CATALOGO_EFEITOS.filter((e) => e.categoria === categoria).length})
            </button>
          ))}
        </div>
        {catalogoFiltrado.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--dim)]">
            Nenhum efeito encontrado para “{busca}”. Crie um personalizado abaixo.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 xl:grid-cols-2">
            {catalogoFiltrado.map((entrada) => (
              <ItemCatalogo key={entrada.id} entrada={entrada}
                ativo={idsAtivos.has(entrada.id)}
                personagemId={p.id} acao={acao} />
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Efeito personalizado">
        <details className="rounded-xl border border-[var(--border)] bg-[rgba(8,20,29,0.55)] p-3">
          <summary className="cursor-pointer font-semibold">
            Criar efeito personalizado (o que não estiver no catálogo)
          </summary>
          <div className="mt-3">
            <FormEfeitoPersonalizado personagemId={p.id} acao={acao} />
          </div>
        </details>
      </section>
    </div>
  );
}
