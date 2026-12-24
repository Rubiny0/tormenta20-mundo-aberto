import {
  Fragment, memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, bytesToBase64 } from "@hatch/space-sdk/client";
import {
  Camera, ChevronDown, Lock, Maximize, Minus, Pencil, Plus, Sparkles,
  Scale, Search, Trash2, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import {
  ALINHAMENTOS,
} from "./opcoes";
import {
  useItensCatalogo, useRegras,
  type ClasseCatalogo, type DadosItens, type DadosRegras, type RacaCatalogo
} from "./catalogo";
import {
  buscarItemLivro, descricaoItemLivro, formatarPrecoT,
  imagemDoItem, nomeBaseItem, normalizarNome, type ItemLivro,
} from "./itens-livro";
import {
  IconeItem, IconePixel, iconeCondicaoPixel, iconeHabilidadePixel, iconeMagiaPixel,
} from "./icones-pixel";
import { RetratoPersonagem } from "./retrato";
import { DiarioTab } from "./diario";
import { ContadorNovidades, SeloNovo, useNovidadesVistas } from "./novidades";
import { EfeitosAtivosStatus, EfeitosLigados, WikiEfeitosTab } from "./efeitos";
import type { TipoFonteEfeito } from "../../server/src/efeitos-vinculos";
import bonecoVitruvianoUrl from "./assets/boneco-vitruviano.webp";
import {
  calcularModificadores, efeitoDoCatalogo,
} from "../../server/src/efeitos-catalogo";
import { ANIMACOES_SPRITE, SpritePersonagem, temFolhaSprite, type AnimacaoSprite } from "./sprite";
import { randomizarPersonagem } from "./randomizar";
import {
  montarNosArvore,
  type GalhoId, type Natureza, type NoHabilidade, type StatusNo,
} from "./habilidades";
import {
  ATRIBUTOS_CRIACAO, ESCOLAS_MAGIA_CRIACAO, OFICIOS_CRIACAO, PERICIAS_CRIACAO,
  ROTULO_PROFICIENCIA_CRIACAO, classePorNomeCriacao, custoAtributoBase,
  itemComumInicialCriacao, limiteBeneficiosOrigem, limitePericiasRaca,
  limitePoderesGeraisRaca, magiaElegivelClasse, magiaElegivelSlot,
  modosPericiaRacaPermitidos, montarItensCatalogoCriacao, montarPlanoCriacao,
  opcoesItemPacoteOrigemCriacao,
  racaPorNomeCriacao, resumirCriacao, slotsMagiasExtras,
  type AtributosCriacao, type EntradaCriacaoPersonagem,
  type ItemCatalogoCriacao, type ModoPericiaRaca, type ProficienciaCriacao,
} from "../../server/src/criacao-regras";

const FIELDS = actionFields<typeof Actions>();

type Painel = ApiResponse<typeof api, "listarPersonagens">;
type Personagem = Painel["personagens"][number];
type Item = Personagem["itens"][number];
type Habilidade = Personagem["habilidades"][number];
type Loja = NonNullable<Painel["loja"]>;
type ItemEstoque = Loja["estoque"][number];

type Acao = (fn: () => Promise<unknown>) => void;
type Aba = "status" | "atributos" | "historia" | "inventario" | "loja" | "wiki" | "wiki-efeitos" | "habilidades" | "conquistas";

type Modal =
  | { kind: "personagem"; papel: "principal" | "aliado"; personagem?: Personagem }
  | { kind: "excluir-personagem"; personagem: Personagem }
  | null;

const ABAS: { id: Aba; rotulo: string; icone: string }[] = [
  { id: "status", rotulo: "Status", icone: "hud-status" },
  { id: "atributos", rotulo: "Atributos", icone: "hud-atributos" },
  { id: "historia", rotulo: "História", icone: "hud-historia" },
  { id: "inventario", rotulo: "Inventário", icone: "hud-inventario" },
  { id: "loja", rotulo: "Loja", icone: "hud-dinheiro" },
  { id: "habilidades", rotulo: "Habilidades", icone: "hud-habilidades" },
  { id: "conquistas", rotulo: "Diário", icone: "hud-conquistas" },
  { id: "wiki", rotulo: "Wiki de Itens", icone: "hud-wiki" },
  { id: "wiki-efeitos", rotulo: "Wiki de Efeitos", icone: "hab-magia" },
];

const ROTULO_CATEGORIA_ITEM: Record<Item["categoria"], string> = {
  arma: "Arma", armadura: "Armadura", escudo: "Escudo", consumivel: "Consumível",
  equipamento: "Equipamento", item: "Item", tesouro: "Tesouro",
};
const ROTULO_STATUS_HABILIDADE: Record<Habilidade["status"], string> = {
  desbloqueada: "Já tem", disponivel: "Cumpre requisitos", bloqueada: "Bloqueada",
};

const ATRIBUTOS: { chave: "forca" | "destreza" | "constituicao" | "inteligencia" | "sabedoria" | "carisma"; sigla: string; nome: string }[] = [
  { chave: "forca", sigla: "FOR", nome: "Força" },
  { chave: "destreza", sigla: "DES", nome: "Destreza" },
  { chave: "constituicao", sigla: "CON", nome: "Constituição" },
  { chave: "inteligencia", sigla: "INT", nome: "Inteligência" },
  { chave: "sabedoria", sigla: "SAB", nome: "Sabedoria" },
  { chave: "carisma", sigla: "CAR", nome: "Carisma" },
];

function mod(v: number): string {
  return v >= 0 ? `+${v}` : `${v}`;
}
function fmt(v: number): string {
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}
function xpInicioDoNivel(nivel: number): number {
  return 500 * nivel * (nivel - 1);
}
function xpProximoNivel(p: Personagem): number {
  return p.xpProximoNivel ?? 500 * (p.nivel + 1) * p.nivel;
}
// Novidades ainda não vistas (quadro amarelo): contagem por seção para o
// selo do menu guiar o jogador até onde está o que ele ganhou de novo.
function contarNovos(itens: readonly { novo: boolean }[]): number {
  return itens.filter((i) => i.novo).length;
}
function totalNovidades(p: Personagem): number {
  return contarNovos(p.pericias) + contarNovos(p.itens)
    + contarNovos(p.habilidades) + contarNovos(p.magias)
    + contarNovos(p.efeitos) + contarNovos(p.conquistas);
}

function num(s: string, fb = 0): number {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : fb;
}
function inteiro(s: string, fb = 0): number {
  return Math.trunc(num(s, fb));
}

// Botões no estilo UI Flat das folhas enviadas: cor chapada (azul, creme de
// pergaminho), contorno escuro grosso, cantos levemente arredondados e
// sombra dura embaixo, que "afunda" ao tocar.
const btnPrimario =
  "btn-flat inline-flex items-center justify-center gap-1.5 rounded-lg border-2 border-[#07131c] bg-[#1b8fd6] px-4 py-2 font-semibold text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_rgba(0,0,0,0.55)] transition hover:bg-[#24ade3] active:translate-y-[2px] active:shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_1px_0_rgba(0,0,0,0.55)] disabled:opacity-50";
const btnSecundario =
  "btn-flat inline-flex items-center justify-center gap-1.5 rounded-lg border-2 border-[#07131c] bg-[#fff3d6] px-3 py-2 font-semibold text-[#24313a] shadow-[inset_0_-3px_0_rgba(254,166,30,0.55),0_3px_0_rgba(0,0,0,0.55)] transition hover:bg-[#ffedbe] active:translate-y-[2px] active:shadow-[inset_0_-3px_0_rgba(254,166,30,0.55),0_1px_0_rgba(0,0,0,0.55)] disabled:opacity-50";
const btnIcone =
  "btn-flat inline-flex h-11 w-11 shrink-0 sm:h-9 sm:w-9 items-center justify-center rounded-lg border-2 border-[#07131c] bg-[#14303f] text-[var(--text)] shadow-[inset_0_1px_0_rgba(255,243,214,0.25),0_2px_0_rgba(0,0,0,0.55)] transition hover:bg-[#1b4256] active:translate-y-[1px] disabled:opacity-50";

function BarraBase({ rotulo, atual, max, cor, icone, inicio = 0, selo, critico = false }: {
  rotulo: string; atual: number; max: number; cor: string; icone: ReactNode; inicio?: number;
  selo?: string; critico?: boolean;
}) {
  const pct = max > inicio
    ? Math.max(0, Math.min(100, ((atual - inicio) / (max - inicio)) * 100))
    : 0;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="inline-flex flex-wrap items-center gap-1.5 text-sm font-medium tracking-wide" style={{ color: cor }}>
          {icone} {rotulo}
          {selo && (
            <span className="rounded-[4px] border border-[#07131c] px-2 py-px text-[11px] font-bold uppercase tracking-widest text-[#03222c] shadow-[0_2px_0_rgba(0,0,0,0.5)]"
              style={{ background: cor }}>{selo}</span>
          )}
        </span>
        <span className="text-base tabular-nums">
          {fmt(atual)}<span className="text-sm text-[var(--dim)]">/{fmt(max)}</span>
        </span>
      </div>
      <div className="barra-flat relative h-3.5 rounded-[4px] border-2 border-[#07131c] bg-[#0a1a26] shadow-[inset_0_2px_0_rgba(0,0,0,0.6)]">
        <div className={`barra-viva h-full rounded-[2px] ${critico ? "pulso-critico" : ""}`}
          style={{
            width: `${pct}%`,
            background: `repeating-linear-gradient(90deg, transparent 0 9px, rgba(7,19,28,0.35) 9px 11px), linear-gradient(180deg, ${cor}, ${cor}b8)`,
            boxShadow: `inset 0 2px 0 rgba(255,255,255,0.35), 0 0 8px ${cor}66`,
          }} />
        <span aria-hidden className="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-[#07131c] bg-[#fff3d6] shadow"
          style={{ left: `${Math.max(1, Math.min(99, pct))}%` }} />
      </div>
    </div>
  );
}
const Barra = memo(BarraBase);


// Estado de leitura das barras: a cor conta como o personagem está.
function estadoPV(p: Personagem): { rotulo: string; cor: string; critico: boolean } {
  if (p.pvAtual <= 0) return { rotulo: "Caído", cor: "#7d8b91", critico: false };
  const pct = p.pvMax > 0 ? p.pvAtual / p.pvMax : 1;
  if (pct < 0.25) return { rotulo: "Crítico", cor: "#ff5545", critico: true };
  if (pct < 0.5) return { rotulo: "Ferido", cor: "#d97706", critico: false };
  return { rotulo: "Saudável", cor: "#2ee66b", critico: false };
}
function estadoPM(p: Personagem): { rotulo: string; cor: string } {
  if (p.pmAtual <= 0) return { rotulo: "Esgotado", cor: "#7d8b91" };
  const pct = p.pmMax > 0 ? p.pmAtual / p.pmMax : 1;
  if (pct < 0.34) return { rotulo: "Baixo", cor: "#b48ce8" };
  return { rotulo: "Pleno", cor: "#22c3e6" };
}

// Enviar/trocar a foto do personagem ou aliado: recorte quadrado no aparelho,
// salvo na ficha. Sem foto, vale o retrato gerado por raça/classe/aparência.
// O ícone ao lado NÃO remove a arte: ele pede outra arte ao mestre — a atual
// fica visível até a nova (retrato + sprite seguindo a foto nova) ser definida.
function BotaoFoto({ p, acao }: { p: Personagem; acao: Acao }) {
  const [confirmandoNovaArte, setConfirmandoNovaArte] = useState(false);
  const enviar = (arquivo: File) => {
    acao(async () => {
      const url = URL.createObjectURL(arquivo);
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("Não consegui ler essa imagem. Tente outra foto."));
          img.src = url;
        });
        const lado = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement("canvas");
        canvas.width = 512; canvas.height = 512;
        const ctx2d = canvas.getContext("2d");
        if (!ctx2d) throw new Error("Não consegui preparar a foto neste aparelho.");
        ctx2d.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2,
          lado, lado, 0, 0, 512, 512);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.87));
        if (!blob) throw new Error("Não consegui preparar a foto neste aparelho.");
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await api.definirRetrato({
          id: p.id,
          imagem: { dataBase64: bytesToBase64(bytes), mimeType: "image/jpeg" },
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    });
  };
  return (
    <>
      <label
        className="absolute right-2.5 top-2.5 z-10 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#35d0e6] bg-black/65 text-[#eafcff] shadow"
        aria-label={p.retratoUrl ? `Trocar foto de ${p.nome}` : `Enviar foto de ${p.nome}`}
        title={p.retratoUrl ? "Trocar foto" : "Enviar foto"}>
        <Camera size={18} aria-hidden />
        <input type="file" accept="image/*" className="sr-only"
          aria-label={p.retratoUrl ? `Trocar foto de ${p.nome}` : `Enviar foto de ${p.nome}`}
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            e.target.value = "";
            if (arquivo) enviar(arquivo);
          }} />
      </label>
      {p.retratoUrl && (
        <button type="button"
          className="absolute right-14 top-2.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#35d0e6] bg-black/65 text-[#eafcff] shadow"
          aria-label={`Gerar outra arte de ${p.nome}`}
          aria-expanded={confirmandoNovaArte}
          title={p.novaArtePedida ? "Nova arte já gerando automaticamente" : "Gerar outra arte"}
          onClick={() => setConfirmandoNovaArte((v) => !v)}>
          <Sparkles size={16} aria-hidden />
        </button>
      )}
      {confirmandoNovaArte && p.retratoUrl && (
        <div role="dialog" aria-label={`Confirmar nova arte de ${p.nome}`}
          className="painel-jrpg absolute right-2.5 top-14 z-20 w-72 max-w-[calc(100%-1.25rem)] p-3 text-left">
          <p className="text-sm leading-relaxed">
            <strong>Gerar outra arte de {p.nome}?</strong> Nada é apagado: a arte atual
            fica visível até a nova ficar pronta. A geração começa automaticamente,
            sem precisar avisar no chat: outro retrato seguindo a descrição,
            aparência, sexo, raça/classe e os itens equipados (arma e armadura
            equipadas visíveis) — e sprite e cut-ins novos seguindo a foto nova.
            {p.novaArtePedida ? " Uma nova arte já está gerando; confirmar dispara de novo." : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnPrimario}
              onClick={() => {
                setConfirmandoNovaArte(false);
                acao(async () => { await api.pedirNovaArte({ id: p.id }); });
              }}>
              <Sparkles size={16} aria-hidden /> Gerar outra arte
            </button>
            <button type="button" className={btnSecundario}
              onClick={() => setConfirmandoNovaArte(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function ModalShell({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(3,10,16,0.72)] backdrop-blur-[2px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="painel-jrpg max-h-[94dvh] w-full max-w-2xl overflow-y-auto p-4 pb-safe sm:p-6 lg:max-w-4xl lg:p-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-grimorio text-2xl font-bold">{titulo}</h2>
          <button type="button" className={btnIcone} aria-label="Fechar" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="rotulo">{rotulo}</span>
      {children}
    </label>
  );
}

interface OpcaoCombo {
  valor: string;
  rotulo?: string;
  grupo?: string;
  detalhe?: string;
  imagem?: string | null;
}

function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Lista suspensa pesquisável com as opções do catálogo; digitar livremente
// continua valendo como opção "Outro" para casos especiais.
function ComboBox({ rotulo, valor, opcoes, onChange, placeholder, permitirOutro = true }: {
  rotulo: string;
  valor: string;
  opcoes: OpcaoCombo[];
  onChange: (v: string) => void;
  placeholder?: string;
  permitirOutro?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const filtradas = useMemo(() => {
    if (!aberto) return [];
    const exata = opcoes.some((o) => o.valor === valor);
    const filtro = exata ? "" : normalizar(valor.trim());
    return opcoes.filter(
      (o) => !filtro || normalizar(`${o.valor} ${o.rotulo ?? ""} ${o.grupo ?? ""} ${o.detalhe ?? ""}`).includes(filtro),
    );
  }, [aberto, opcoes, valor]);
  const visiveis = filtradas.slice(0, 40);
  let grupoAtual = "";
  return (
    <div className="relative">
      <Campo rotulo={rotulo}>
        <span className="relative block">
          <input
            className="campo pr-9"
            aria-label={rotulo}
            role="combobox"
            aria-expanded={aberto}
            aria-controls={`lista-${normalizar(rotulo).replace(/\s+/g, "-")}`}
            autoComplete="off"
            value={valor}
            placeholder={placeholder ?? "Escolha ou digite…"}
            onChange={(e) => { onChange(e.target.value); setAberto(true); }}
            onFocus={() => setAberto(true)}
            onBlur={() => window.setTimeout(() => setAberto(false), 180)}
          />
          <ChevronDown size={18} aria-hidden
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
        </span>
      </Campo>
      {aberto && (
        <ul
          id={`lista-${normalizar(rotulo).replace(/\s+/g, "-")}`}
          role="listbox"
          aria-label={`Opções de ${rotulo}`}
          className="pergaminho absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl py-1 shadow-lg"
        >
          {visiveis.length === 0 && (
            <li className="px-3 py-2 text-sm text-[var(--dim)]">
              {permitirOutro
                ? "Nenhuma opção do catálogo com esse nome — o texto digitado vale como “Outro”."
                : "Nenhuma opção do catálogo com esse nome — escolha uma opção da lista."}
            </li>
          )}
          {filtradas.length > visiveis.length && (
            <li className="px-3 py-1.5 text-xs font-medium text-[var(--dim)]">
              Mostrando {visiveis.length} de {filtradas.length} opções — digite para refinar a busca.
            </li>
          )}
          {visiveis.map((o) => {
            const cabecalho = o.grupo && o.grupo !== grupoAtual ? o.grupo : null;
            if (o.grupo) grupoAtual = o.grupo;
            return (
              <li key={`${o.grupo ?? ""}-${o.valor}`}>
                {cabecalho && (
                  <span className="block px-3 pb-0.5 pt-2 text-xs font-bold uppercase tracking-wide text-[var(--leather)]">
                    {cabecalho}
                  </span>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={o.valor === valor}
                  aria-label={`Escolher ${o.rotulo ?? o.valor}`}
                  className={`block w-full px-3 py-2 text-left ${o.valor === valor ? "bg-[var(--surface-alt)] font-semibold" : ""}`}
                  onMouseDown={(e) => { e.preventDefault(); onChange(o.valor); setAberto(false); }}
                >
                  <span className="flex items-center gap-2.5">
                    {o.imagem && (
                      <span aria-hidden
                        className="slot-inventario flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-md">
                        <IconeItem sprite={o.imagem} size={48} />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block leading-snug">{o.rotulo ?? o.valor}</span>
                      {o.detalhe && <span className="block text-xs leading-snug text-[var(--dim)]">{o.detalhe}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {permitirOutro && (
            <li className="border-t border-[var(--border)] px-3 py-1.5 text-xs text-[var(--dim)]">
              Outro: basta digitar livremente no campo.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function SecaoForm({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="font-grimorio mb-2 text-lg font-bold text-[var(--leather)]">{titulo}</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </fieldset>
  );
}

function RodapeForm({ erro, salvando, rotuloSalvar, onClose }: {
  erro: string; salvando: boolean; rotuloSalvar: string; onClose: () => void;
}) {
  return (
    <div className="mt-6">
      {erro && <p role="alert" className="mb-3 rounded-lg border border-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent)]">{erro}</p>}
      <div className="flex gap-2">
        <button type="submit" className={`${btnPrimario} flex-1`} disabled={salvando}>
          {salvando ? "Salvando…" : rotuloSalvar}
        </button>
        <button type="button" className={btnSecundario} onClick={onClose}>Cancelar</button>
      </div>
    </div>
  );
}

function useSalvar(onClose: () => void) {
  const queryClient = useQueryClient();
  const [erro, setErro] = useState("");
  const mutation = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => { await fn(); },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["personagens"] });
      onClose();
    },
    onError: (e) => setErro(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });
  return { salvar: (fn: () => Promise<unknown>) => mutation.mutate(fn), erro, salvando: mutation.isPending };
}

// ---- Catálogo lib_Completa (v1.5): helpers de resumo e sugestões ----

const ATRIBUTO_SIGLA: Record<string, string> = {
  "Força": "FOR", "Destreza": "DES", "Constituição": "CON",
  "Inteligência": "INT", "Sabedoria": "SAB", "Carisma": "CAR",
};

function regrasCriacaoDe(regras: DadosRegras) {
  return {
    ...regras,
    poderes: regras.poderes.map((poder) => ({ ...poder, grupo: poder.tipo })),
  };
}
function racaDoCatalogo(nome: string, regras: DadosRegras) {
  return racaPorNomeCriacao(nome, regrasCriacaoDe(regras)) as RacaCatalogo | undefined;
}
function classeDoCatalogo(nome: string, regras: DadosRegras) {
  return classePorNomeCriacao(nome, regrasCriacaoDe(regras)) as ClasseCatalogo | undefined;
}
function modsRacaTexto(r: RacaCatalogo): string {
  const partes: string[] = [];
  let definir = 0;
  for (const m of r.modificadores) {
    if (m.atributo === "Definir") definir += 1;
    else partes.push(`${ATRIBUTO_SIGLA[m.atributo] ?? m.atributo} ${Number(m.valor) >= 0 ? "+" : ""}${m.valor}`);
  }
  if (definir > 0) {
    const proibidos = r.modificadores
      .filter((m) => m.atributo !== "Definir")
      .map((m) => ATRIBUTO_SIGLA[m.atributo] ?? m.atributo);
    partes.push(
      `+1 em ${definir} atributo${definir > 1 ? "s" : ""} diferente${definir > 1 ? "s" : ""} à escolha`
      + (proibidos.length ? ` (exceto ${proibidos.join(", ")})` : ""),
    );
  }
  return partes.join(", ");
}

// ---- Wiki de Itens: consulta separada da posse ----
// O catálogo abaixo é somente leitura na tela. Ele alimenta a Wiki, as
// escolhas controladas da criação e a lojinha inicial; depois que o
// personagem existe, item novo só entra pelas ações do mestre no chat
// (compra, saque, recompensa ou fabricação narrados na história).

type ItemCatalogo = ItemCatalogoCriacao & {
  imagem: string | null;
  /** Nome/grupo/dano/descrição já normalizados p/ busca sem recalcular. */
  buscaTexto: string;
};

let itensCatalogoCache: { fonte: DadosItens; itens: ItemCatalogo[] } | null = null;
function montarItensCatalogo(dados: DadosItens): ItemCatalogo[] {
  if (itensCatalogoCache?.fonte === dados) return itensCatalogoCache.itens;
  const itens = montarItensCatalogoCriacao(dados).map((i) => ({
    ...i,
    imagem: imagemDoItem(i.nome),
    buscaTexto: normalizar(
      `${i.nome} ${i.grupo} ${i.categoria} ${i.proficiencia} ${i.dano} ${i.descricao}`),
  }));
  itensCatalogoCache = { fonte: dados, itens };
  return itens;
}

function itemCatalogoPorNome(
  nome: string, itensCatalogo: ItemCatalogo[],
): ItemCatalogo | undefined {
  return itensCatalogo.find((i) => normalizar(i.nome) === normalizar(nome));
}

function resumoItemCatalogo(item: ItemCatalogo): string {
  return [
    item.proficiencia,
    item.empunhadura,
    item.dano && `dano ${item.dano}`,
    item.critico && `crítico ${item.critico}`,
    item.alcance,
    item.defesa != null && `Defesa +${item.defesa}`,
    item.penalidade != null && `penalidade ${item.penalidade}`,
    item.precoT != null ? formatarPrecoT(item.precoT) : "preço adicional",
    `${fmt(item.espacos)} espaços`,
  ].filter(Boolean).join(" · ");
}

const ROTULO_PROFICIENCIA_INICIAL = ROTULO_PROFICIENCIA_CRIACAO;

function opcoesItemPacoteOrigem(
  nome: string, itensCatalogo: ItemCatalogo[],
): ItemCatalogo[] | null {
  const opcoes = opcoesItemPacoteOrigemCriacao(nome, itensCatalogo);
  if (!opcoes) return null;
  const nomes = new Set(opcoes.map((i) => i.nome));
  return itensCatalogo.filter((i) => nomes.has(i.nome));
}

function PainelResumo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="col-span-2 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed sm:col-span-3">
      <p className="font-grimorio font-bold text-[var(--leather)]">{titulo}</p>
      {children}
    </div>
  );
}

// Escolhas do catálogo (caminho, linhagem, chassi, deformidades...):
// um campo pesquisável por escolha permitida.
function EscolhasCatalogo({ titulo, opcoes, nEscolha, valores, onChange }: {
  titulo: string; opcoes: string[]; nEscolha: number;
  valores: string[]; onChange: (v: string[]) => void;
}) {
  return (
    <>
      {Array.from({ length: nEscolha }, (_, i) => (
        <ComboBox key={`${titulo}-${i}`}
          rotulo={nEscolha > 1 ? `${titulo} (${i + 1} de ${nEscolha})` : titulo}
          valor={valores[i] ?? ""} placeholder="Escolha…"
          onChange={(v) => {
            const novo = [...valores];
            novo[i] = v;
            onChange(novo);
          }}
          permitirOutro={false}
          opcoes={opcoes
            .filter((o) => o === (valores[i] ?? "") || !valores.includes(o))
            .map((o) => ({ valor: o }))} />
      ))}
    </>
  );
}

// Telas pesadas (criação, Árvore, Wiki) baixam o catálogo sob demanda;
// enquanto baixa, um aviso curto no mesmo visual — o grupo e a ficha
// nunca esperam por ele. Editando história/aparência não precisa baixar.
const REGRAS_VAZIAS: DadosRegras = {
  racas: [], classes: [], origens: [], divindades: [], poderes: [],
  poderesClasse: [], magias: [], racasResumo: [], classesResumo: [],
  poderesGerais: [], condicoes: [], escolasMagia: [], custoPmCirculo: {},
};
const ITENS_VAZIOS: DadosItens = { itens: [], itensLivro: [] };

function CarregandoCatalogo({ erro, tentarDeNovo, oQue }: {
  erro: boolean; tentarDeNovo: () => void; oQue: string;
}) {
  return (
    <div className="px-4 py-10 text-center" aria-live="polite">
      {erro ? (
        <>
          <p className="mb-3 leading-relaxed">
            Não consegui baixar {oQue} agora. Confira a conexão e tente de novo.
          </p>
          <button type="button" className={btnPrimario} onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </>
      ) : (
        <p className="text-[var(--dim)]">Baixando {oQue}…</p>
      )}
    </div>
  );
}

function FormPersonagem({ papelInicial, personagem, onClose }: {
  papelInicial: "principal" | "aliado"; personagem?: Personagem; onClose: () => void;
}) {
  const regras = useRegras();
  const itens = useItensCatalogo();
  const criando = !personagem;
  if (criando && (!regras.dados || !itens.dados)) {
    return (
      <CarregandoCatalogo
        erro={regras.erro || itens.erro}
        tentarDeNovo={() => { regras.tentarDeNovo(); itens.tentarDeNovo(); }}
        oQue="o catálogo de criação (raças, classes, origens e itens)"
      />
    );
  }
  return (
    <FormPersonagemInterno
      papelInicial={papelInicial} personagem={personagem} onClose={onClose}
      regras={regras.dados ?? REGRAS_VAZIAS}
      dadosItens={itens.dados ?? ITENS_VAZIOS}
    />
  );
}

function FormPersonagemInterno({ papelInicial, personagem, onClose, regras, dadosItens }: {
  papelInicial: "principal" | "aliado"; personagem?: Personagem; onClose: () => void;
  regras: DadosRegras; dadosItens: DadosItens;
}) {
  const itensCatalogo = useMemo(() => montarItensCatalogo(dadosItens), [dadosItens]);
  const { salvar, erro, salvando } = useSalvar(onClose);
  const criando = !personagem;
  const racaInicial = (() => {
    const bruto = personagem?.raca ?? "";
    const m = bruto.match(/^(.+?) \((.+)\)$/);
    if (m && racaDoCatalogo(m[1] ?? "", regras)) return { raca: m[1] ?? bruto, subtipo: m[2] ?? "" };
    return { raca: bruto, subtipo: "" };
  })();
  const parseEscolhas = (texto: string): Record<string, string[]> => {
    const out: Record<string, string[]> = {};
    for (const parte of texto.split(";").map((s) => s.trim()).filter(Boolean)) {
      const idx = parte.indexOf(":");
      if (idx > 0) {
        const titulo = parte.slice(0, idx).trim();
        out[titulo] = [...(out[titulo] ?? []), parte.slice(idx + 1).trim()];
      }
    }
    return out;
  };
  const [f, setF] = useState<Record<string, string>>(() => ({
    nome: personagem?.nome ?? "",
    papel: personagem?.papel ?? papelInicial,
    // Sexo: "Masculino"/"Feminino" direto no seletor; qualquer outro valor
    // salvo volta como "Outro" com o texto livre. Ficha antiga sem sexo
    // (ex.: Vumata) abre em branco, sem presumir nada.
    sexo: !personagem?.sexo ? ""
      : personagem.sexo === "Masculino" || personagem.sexo === "Feminino"
        ? personagem.sexo : "__outro",
    sexoOutro: personagem?.sexo && personagem.sexo !== "Masculino"
      && personagem.sexo !== "Feminino" ? personagem.sexo : "",
    raca: racaInicial.raca,
    subtipo: racaInicial.subtipo,
    classe: personagem?.classe ?? "",
    caminho: personagem?.caminho ?? "",
    origem: personagem?.origem ?? "",
    devocao: personagem?.devocao ?? "",
    alinhamento: personagem?.alinhamento ?? "",
    tamanho: personagem?.tamanho ?? "Médio",
    nivel: String(personagem?.nivel ?? 1),
    xp: String(personagem?.xp ?? 0),
    xpProximoNivel: personagem?.xpProximoNivel != null ? String(personagem.xpProximoNivel) : "",
    pvAtual: String(personagem?.pvAtual ?? 0),
    pvMax: String(personagem?.pvMax ?? 0),
    pmAtual: String(personagem?.pmAtual ?? 0),
    pmMax: String(personagem?.pmMax ?? 0),
    defesa: String(personagem?.defesa ?? 10),
    deslocamento: personagem?.deslocamento ?? "9 m",
    iniciativa: String(personagem?.iniciativa ?? 0),
    fortitude: String(personagem?.fortitude ?? 0),
    reflexos: String(personagem?.reflexos ?? 0),
    vontade: String(personagem?.vontade ?? 0),
    dinheiroTO: String(personagem?.dinheiroTO ?? 0),
    forca: String(personagem?.forca ?? 0),
    destreza: String(personagem?.destreza ?? 0),
    constituicao: String(personagem?.constituicao ?? 0),
    inteligencia: String(personagem?.inteligencia ?? 0),
    sabedoria: String(personagem?.sabedoria ?? 0),
    carisma: String(personagem?.carisma ?? 0),
    aparencia: personagem?.aparencia ?? "",
    personalidade: personagem?.personalidade ?? "",
    vinculo: personagem?.vinculo ?? "",
    objetivo: personagem?.objetivo ?? "",
    historia: personagem?.historia ?? "",
  }));
  const [erroNome, setErroNome] = useState("");
  const [erroSexo, setErroSexo] = useState("");
  const [escolhasRaca, setEscolhasRaca] = useState<Record<string, string[]>>(() => parseEscolhas(racaInicial.subtipo));
  const [escolhasClasse, setEscolhasClasse] = useState<Record<string, string[]>>(() => parseEscolhas(personagem?.caminho ?? ""));
  // Criação conforme o livro: atributos comprados por pontos e perícias
  // separadas por fonte, com os mesmos limites validados no servidor.
  const [atributosBase, setAtributosBase] = useState<AtributosCriacao>({
    forca: 0, destreza: 0, constituicao: 0, inteligencia: 0, sabedoria: 0, carisma: 0,
  });
  const [atributosRacaEscolhidos, setAtributosRacaEscolhidos] = useState<string[]>([]);
  const [periciaFixaClasseEscolhida, setPericiaFixaClasseEscolhida] = useState("");
  const [periciasClasse, setPericiasClasse] = useState<string[]>([]);
  const [beneficiosOrigem, setBeneficiosOrigem] = useState<string[]>([]);
  const [periciasOrigemEspeciais, setPericiasOrigemEspeciais] = useState<Record<string, string>>({});
  const [poderOrigemEscolhido, setPoderOrigemEscolhido] = useState("");
  const [proficienciaOrigemEscolhida, setProficienciaOrigemEscolhida] = useState<ProficienciaCriacao | "">("");
  const [periciasInteligencia, setPericiasInteligencia] = useState<string[]>([]);
  const [modoPericiaRaca, setModoPericiaRaca] = useState<ModoPericiaRaca>("nenhuma");
  const [periciasRaca, setPericiasRaca] = useState<string[]>([]);
  const [periciasSubstitutas, setPericiasSubstitutas] = useState<string[]>([]);
  const [poderesGeraisRaca, setPoderesGeraisRaca] = useState<string[]>([]);
  const [poderTormentaRaca, setPoderTormentaRaca] = useState("");
  const [poderesConcedidos, setPoderesConcedidos] = useState<string[]>([]);
  const [escolasMagia, setEscolasMagia] = useState<string[]>([]);
  const [magiasClasse, setMagiasClasse] = useState<string[]>([]);
  const [magiasExtras, setMagiasExtras] = useState<string[]>([]);
  const [buscaMagia, setBuscaMagia] = useState("");
  const [itemClasseInicial, setItemClasseInicial] = useState("");
  const [armaSimplesInicial, setArmaSimplesInicial] = useState("");
  const [armaProficienciaInicial, setArmaProficienciaInicial] = useState("");
  const [armaduraInicial, setArmaduraInicial] = useState("");
  const [escudoInicial, setEscudoInicial] = useState(true);
  const [escolhasPacote, setEscolhasPacote] = useState<Record<number, string>>({});
  const [carrinhoInicial, setCarrinhoInicial] = useState<Record<string, number>>({});
  const [buscaLojaInicial, setBuscaLojaInicial] = useState("");
  const buscaLojaAdiada = normalizar(useDeferredValue(buscaLojaInicial).trim());
  const [categoriaLojaInicial, setCategoriaLojaInicial] = useState("todas");
  const [dadosDinheiroInicial, setDadosDinheiroInicial] = useState<number[]>(() =>
    Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)));
  const [avisoRandomizado, setAvisoRandomizado] = useState("");
  const [erroEquipamento, setErroEquipamento] = useState("");
  const [erroCriacao, setErroCriacao] = useState("");
  const set = (k: string) => (e: { target: { value: string } }) =>
    setF((prev) => ({ ...prev, [k]: e.target.value }));
  const setValor = (k: string, v: string) => setF((prev) => ({ ...prev, [k]: v }));

  const racaSel = racaDoCatalogo(f.raca ?? "", regras);
  const classeSel = classeDoCatalogo(f.classe ?? "", regras);
  const origemSel = regras.origens.find((o) => o.nome === f.origem);
  const deusSel = regras.divindades.find((d) => d.nome === f.devocao);
  const resumoLivroRaca = regras.racasResumo.find((r) => r.nome === racaSel?.alias || r.nome === racaSel?.nome)?.resumo;
  const resumoLivroClasse = regras.classesResumo.find((c) => c.nome === classeSel?.nome)?.resumo;
  const nivel = personagem ? personagem.nivel : Math.max(1, inteiro(f.nivel ?? "1", 1));
  const sexoFinal = f.sexo === "__outro" ? (f.sexoOutro ?? "").trim() : (f.sexo ?? "");
  const entradaCriacao: EntradaCriacaoPersonagem = {
    nome: (f.nome ?? "").trim(),
    papel: f.papel === "principal" ? "principal" : "aliado",
    sexo: sexoFinal,
    raca: f.raca ?? "",
    classe: f.classe ?? "",
    origem: f.origem ?? "",
    devocao: f.devocao ?? "",
    alinhamento: f.alinhamento ?? "",
    nivel,
    atributosBase,
    atributosRacaEscolhidos,
    escolhasRaca,
    escolhasClasse,
    periciaFixaClasseEscolhida: periciaFixaClasseEscolhida || undefined,
    periciasClasse,
    beneficiosOrigem: beneficiosOrigem.map((beneficio) => {
      if (normalizar(beneficio) === "pericia:oficio" && periciasOrigemEspeciais[beneficio]) {
        return `pericia:Ofício (${periciasOrigemEspeciais[beneficio]})`;
      }
      return beneficio;
    }),
    poderOrigemEscolhido: poderOrigemEscolhido || undefined,
    periciasInteligencia,
    modoPericiaRaca,
    periciasRaca,
    periciasSubstitutas,
    poderesGeraisRaca,
    poderTormentaRaca: poderTormentaRaca || undefined,
    poderesConcedidos,
    escolasMagia,
    magiasClasse,
    magiasExtras,
    aparencia: f.aparencia ?? "",
    personalidade: f.personalidade ?? "",
    vinculo: f.vinculo ?? "",
    objetivo: f.objetivo ?? "",
    historia: f.historia ?? "",
    equipamento: {
      armaSimples: armaSimplesInicial,
      armaProficiencia: armaProficienciaInicial || undefined,
      armadura: armaduraInicial || undefined,
      escudo: escudoInicial,
      proficienciaExtra: proficienciaOrigemEscolhida || undefined,
      pacoteEscolhas: Object.fromEntries(
        Object.entries(escolhasPacote).map(([indice, nome]) => [String(indice), nome])),
      compras: Object.entries(carrinhoInicial)
        .filter(([, quantidade]) => quantidade > 0)
        .map(([nome, quantidade]) => ({ nome, quantidade })),
      dadosDinheiroInicial: nivel === 1 ? dadosDinheiroInicial : [],
      itemClasseInicial: itemClasseInicial || undefined,
    },
  };
  const regrasCriacao = regrasCriacaoDe(regras);
  const resumoBase = resumirCriacao(entradaCriacao, regrasCriacao, itensCatalogo);
  const resumoCriacao = {
    ...resumoBase,
    proficiencias: new Set(resumoBase.proficiencias as ProficienciaCriacao[]),
    armasEspecificas: resumoBase.proficienciasEspecificas,
    armasComoSimples: resumoBase.armasTratadasComoSimples,
    semArmaduraInicial: ["Arcanista", "Feiticeiro"].includes(f.classe ?? ""),
    dinheiroBaseT: resumoBase.dinheiroInicialT,
    itemClasse: f.classe === "Inventor"
      ? { rotulo: "Protótipo do inventor", limiteT: 500 }
      : f.classe === "Nobre"
        ? { rotulo: "Espólio do nobre", limiteT: 2000 }
        : null,
    periciasFixasClasse: resumoBase.pericias.fixasClasse,
    escolhaFixaClasse: resumoBase.pericias.opcoesFixaClasse.length
      ? resumoBase.pericias.opcoesFixaClasse : null,
    listaPericiasClasse: resumoBase.pericias.listaClasse,
    limitePericiasClasse: resumoBase.pericias.classeLimite,
    periciasOrigem: [
      ...resumoBase.pericias.origemPericias,
      ...resumoBase.pericias.origemFixas,
    ],
    periciasFixasRaca: resumoBase.pericias.racaFixas,
    limitePericiasInteligencia: resumoBase.pericias.inteligenciaLimite,
    limitePericiasSubstitutas: resumoBase.pericias.substitutasLimite,
    totalPericiasLegal: resumoBase.pericias.totalLimite,
    limiteEscolasMagia: resumoBase.magias.escolasNecessarias,
    circuloMaximoMagia: resumoBase.magias.circuloMaximo,
    limiteMagiasClasse: resumoBase.magias.classeLimite,
    limitePoderesConcedidos: resumoBase.poderesConcedidosLimite,
  };
  const atributosFinais = resumoCriacao.atributosFinais;
  const con = atributosFinais.constituicao;
  const proficienciasIniciais = resumoCriacao.proficiencias;
  const opcoesArmaSimples = itensCatalogo.filter(
    (i) => i.categoria === "arma" && (i.proficiencia === "Simples"
      || resumoCriacao.armasComoSimples.some(
        (nome) => normalizar(nome) === normalizar(i.nome))));
  const profsArmaExtra: string[] = [
    ...(proficienciasIniciais.has("marcial") ? ["Marcial"] : []),
    ...(proficienciasIniciais.has("exotica") ? ["Exótica"] : []),
    ...(proficienciasIniciais.has("fogo") ? ["Arma de fogo"] : []),
  ];
  const armasEspecificasProficiencia = new Set(
    resumoCriacao.armasEspecificas.map((nome) => normalizar(nome)));
  const opcoesArmaProficiencia = itensCatalogo.filter(
    (i) => i.categoria === "arma"
      && (profsArmaExtra.includes(i.proficiencia)
        || armasEspecificasProficiencia.has(normalizar(i.nome))));
  const semArmaduraInicial = resumoCriacao.semArmaduraInicial;
  const opcoesArmaduraInicial = semArmaduraInicial ? [] : [
    "Armadura de couro", "Couro batido", "Gibão de peles",
    ...(proficienciasIniciais.has("armadura-pesada") ? ["Brunea"] : []),
  ].map((nome) => itemCatalogoPorNome(nome, itensCatalogo)).filter((i): i is ItemCatalogo => Boolean(i));
  const itemArmaSimples = opcoesArmaSimples.find((i) => i.nome === armaSimplesInicial);
  const itemArmaProficiencia = opcoesArmaProficiencia.find((i) => i.nome === armaProficienciaInicial);
  const itemArmaduraInicial = opcoesArmaduraInicial.find((i) => i.nome === armaduraInicial);
  const pacoteOrigemResolvido = (origemSel?.pacote.itens ?? []).map((item, indice) => {
    const opcoes = opcoesItemPacoteOrigem(item.nome, itensCatalogo);
    const escolhido = opcoes?.find((i) => i.nome === escolhasPacote[indice]) ?? opcoes?.[0];
    return { item, indice, opcoes, escolhido };
  });
  const dinheiroBaseT = resumoCriacao.dinheiroBaseT;
  const tibarPacoteOrigem = resumoCriacao.tibarPacoteOrigem;
  const itensLojaInicial = itensCatalogo.filter(
    (i) => itemComumInicialCriacao(i, proficienciasIniciais, resumoCriacao.armasEspecificas, resumoCriacao.armasComoSimples));
  const carrinhoEfetivo = Object.entries(carrinhoInicial)
    .map(([nome, quantidade]) => ({ item: itemCatalogoPorNome(nome, itensCatalogo), quantidade }))
    .filter((e): e is { item: ItemCatalogo; quantidade: number } =>
      Boolean(e.item) && e.quantidade > 0
      && itemComumInicialCriacao(
        e.item as ItemCatalogo, proficienciasIniciais,
        resumoCriacao.armasEspecificas, resumoCriacao.armasComoSimples));
  const custoCarrinhoT = carrinhoEfetivo.reduce(
    (soma, e) => soma + (e.item.precoT ?? 0) * e.quantidade, 0);
  const saldoInicialT = resumoCriacao.saldoT;
  const defesaSugeridaInicial = resumoCriacao.defesa;
  const limiteOrigem = origemSel ? limiteBeneficiosOrigem(origemSel) : 0;
  const limiteRaca = limitePericiasRaca(modoPericiaRaca);
  const limitePoderRaca = limitePoderesGeraisRaca(modoPericiaRaca);
  const modosRaca = modosPericiaRacaPermitidos(racaSel, escolhasRaca);
  const slotsMagiasExtrasCriacao = slotsMagiasExtras(entradaCriacao, regrasCriacao);
  const poderesGeraisCatalogo = [
    ...regras.poderesGerais,
    ...regras.poderes.map((poder) => ({
      nome: poder.nome, grupo: poder.tipo, preRequisitos: poder.preRequisitos,
    })),
  ].filter((poder, indice, lista) => lista.findIndex(
    (outro) => normalizar(outro.nome) === normalizar(poder.nome)
      && normalizar(outro.grupo) === normalizar(poder.grupo)) === indice);
  const opcoesItemClasse = resumoCriacao.itemClasse
    ? itensCatalogo.filter(
        (i) => i.precoT != null && i.precoT > 0
          && i.precoT <= (resumoCriacao.itemClasse?.limiteT ?? 0)
          && itemComumInicialCriacao(i, proficienciasIniciais, resumoCriacao.armasEspecificas, resumoCriacao.armasComoSimples))
    : [];
  const alternarListaLimitada = (
    lista: string[], nome: string, limite: number, aplicar: (nova: string[]) => void,
  ) => {
    if (lista.includes(nome)) aplicar(lista.filter((x) => x !== nome));
    else if (lista.length < limite) aplicar([...lista, nome]);
  };
  const periciasJaAlocadas = new Set([
    ...resumoCriacao.periciasFixasClasse,
    ...(resumoCriacao.escolhaFixaClasse && periciaFixaClasseEscolhida
      ? [periciaFixaClasseEscolhida] : []),
    ...resumoCriacao.periciasOrigem,
    ...resumoCriacao.periciasFixasRaca,
    ...periciasClasse,
    ...periciasInteligencia,
    ...periciasRaca,
    ...periciasSubstitutas,
  ].map((nome) => normalizar(nome)));
  const periciaBloqueadaEmOutraFonte = (nome: string, fonte: string[]) =>
    !fonte.includes(nome) && periciasJaAlocadas.has(normalizar(nome));

  const escolherRaca = (v: string) => {
    if (v !== f.raca) {
      setEscolhasRaca({});
      setAtributosRacaEscolhidos([]);
      setPericiasRaca([]);
      setPericiasSubstitutas([]);
      setPoderesGeraisRaca([]);
      setPoderTormentaRaca("");
      setMagiasExtras([]);
      const novaRaca = racaDoCatalogo(v, regras);
      setModoPericiaRaca(modosPericiaRacaPermitidos(novaRaca, {})[0] ?? "nenhuma");
    }
    setF((prev) => ({
      ...prev, raca: v, subtipo: prev.raca === v ? (prev.subtipo ?? "") : "",
    }));
  };
  const escolherClasse = (v: string) => {
    if (v !== f.classe) {
      setEscolhasClasse({});
      setPericiaFixaClasseEscolhida("");
      setPericiasClasse([]);
      setPericiasSubstitutas([]);
      setEscolasMagia([]);
      setMagiasClasse([]);
      setMagiasExtras([]);
      setItemClasseInicial("");
      setArmaProficienciaInicial("");
      setArmaduraInicial("");
    }
    setF((prev) => ({
      ...prev, classe: v, caminho: prev.classe === v ? (prev.caminho ?? "") : "",
    }));
  };
  const escolherOrigem = (v: string) => {
    if (v !== f.origem) {
      setBeneficiosOrigem([]);
      setPericiasOrigemEspeciais({});
      setPoderOrigemEscolhido("");
      setProficienciaOrigemEscolhida("");
      setPericiasSubstitutas([]);
      setEscolhasPacote({});
      setMagiasExtras([]);
    }
    setValor("origem", v);
  };
  const escolherDevocao = (v: string) => {
    if (v !== f.devocao) setPoderesConcedidos([]);
    setValor("devocao", v);
  };

  // 🎲 Randomizar: preenche TODOS os campos da criação de uma vez com um
  // personagem válido pelas regras (o sorteio já passa pela mesma
  // validação do servidor). Nada é criado/salvo aqui — só o formulário
  // é preenchido, e o jogador edita o que quiser antes de concluir.
  // Randomizar de novo sorteia outro personagem (reroll).
  const aplicarRandomizado = () => {
    try {
      const sorteado = randomizarPersonagem(
        regrasCriacao, itensCatalogo,
        f.papel === "principal" ? "principal" : "aliado",
      );
      setF((prev) => ({ ...prev, ...sorteado.f }));
      setEscolhasRaca(sorteado.escolhasRaca);
      setEscolhasClasse(sorteado.escolhasClasse);
      setAtributosBase(sorteado.atributosBase);
      setAtributosRacaEscolhidos(sorteado.atributosRacaEscolhidos);
      setPericiaFixaClasseEscolhida(sorteado.periciaFixaClasseEscolhida);
      setPericiasClasse(sorteado.periciasClasse);
      setBeneficiosOrigem(sorteado.beneficiosOrigem);
      setPericiasOrigemEspeciais(sorteado.periciasOrigemEspeciais);
      setPoderOrigemEscolhido(sorteado.poderOrigemEscolhido);
      setProficienciaOrigemEscolhida(sorteado.proficienciaOrigemEscolhida);
      setPericiasInteligencia(sorteado.periciasInteligencia);
      setModoPericiaRaca(sorteado.modoPericiaRaca);
      setPericiasRaca(sorteado.periciasRaca);
      setPericiasSubstitutas(sorteado.periciasSubstitutas);
      setPoderesGeraisRaca(sorteado.poderesGeraisRaca);
      setPoderTormentaRaca(sorteado.poderTormentaRaca);
      setPoderesConcedidos(sorteado.poderesConcedidos);
      setEscolasMagia(sorteado.escolasMagia);
      setMagiasClasse(sorteado.magiasClasse);
      setMagiasExtras(sorteado.magiasExtras);
      setItemClasseInicial(sorteado.itemClasseInicial);
      setArmaSimplesInicial(sorteado.armaSimplesInicial);
      setArmaProficienciaInicial(sorteado.armaProficienciaInicial);
      setArmaduraInicial(sorteado.armaduraInicial);
      setEscudoInicial(sorteado.escudoInicial);
      setEscolhasPacote(Object.fromEntries(
        Object.entries(sorteado.escolhasPacote).map(([indice, nome]) => [Number(indice), nome])));
      setCarrinhoInicial(sorteado.carrinhoInicial);
      setDadosDinheiroInicial(sorteado.dadosDinheiroInicial);
      setBuscaMagia("");
      setBuscaLojaInicial("");
      setCategoriaLojaInicial("todas");
      setErroNome("");
      setErroSexo("");
      setErroCriacao("");
      setErroEquipamento("");
      const e = sorteado.entrada;
      setAvisoRandomizado(
        `🎲 Sorteado: ${e.nome} — ${e.raca} ${e.classe} de nível ${e.nivel}`
        + `${e.origem ? `, origem ${e.origem}` : ", sem origem (golem)"}`
        + `${e.devocao ? `, devoto de ${e.devocao}` : ""}. `
        + "Confira e edite o que quiser: nada foi salvo ainda. "
        + "Randomizar de novo sorteia outro personagem.");
    } catch (error) {
      setErroCriacao(error instanceof Error
        ? error.message
        : "Não consegui sortear um personagem válido agora. Tente randomizar de novo.");
    }
  };

  const selecao = (k: string, rotulo: string, opcoes: string[], vazio?: string) => (
    <Campo rotulo={rotulo}>
      <select className="campo" aria-label={rotulo} value={f[k] ?? ""} onChange={set(k)}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map((o) => <option key={o} value={o}>{o}</option>)}
        {(f[k] ?? "") !== "" && !opcoes.includes(f[k] ?? "") && (
          <option value={f[k]}>{f[k]} (atual)</option>
        )}
      </select>
    </Campo>
  );
  const area = (k: string, rotulo: string, rows = 3) => (
    <div className="col-span-2 sm:col-span-3">
      <Campo rotulo={rotulo}>
        <textarea className="campo" aria-label={rotulo} rows={rows} value={f[k] ?? ""} onChange={set(k)} />
      </Campo>
    </div>
  );

  // Escolha de sexo (criação e edição): Masculino, Feminino ou Outro com
  // texto livre. Na criação é obrigatória; na edição pode ficar em branco
  // (ficha antiga ainda sem sexo definido).
  const campoSexo = (obrigatorio: boolean) => (
    <>
      <Campo rotulo={obrigatorio ? "Sexo *" : "Sexo"}>
        <select className="campo" aria-label="Sexo" value={f.sexo ?? ""}
          onChange={(e) => { setErroSexo(""); set("sexo")(e); }}>
          <option value="">{obrigatorio ? "Escolha o sexo…" : "Não definido"}</option>
          <option value="Masculino">Masculino</option>
          <option value="Feminino">Feminino</option>
          <option value="__outro">Outro (descrever)</option>
        </select>
        {erroSexo && <p role="alert" className="mt-1 text-sm font-medium text-[var(--accent)]">{erroSexo}</p>}
      </Campo>
      {f.sexo === "__outro" && (
        <Campo rotulo="Sexo (descreva) *">
          <input {...FIELDS.atualizarPersonagem.sexo} className="campo" aria-label="Sexo (descreva)"
            value={f.sexoOutro ?? ""} onChange={set("sexoOutro")}
            placeholder="Como o personagem se define" />
        </Campo>
      )}
    </>
  );

  const bonusPericia = (nome: string, atributo: string) => {
    const chave = ATRIBUTOS_CRIACAO.find((a) => a.sigla === atributo)?.chave;
    const valorAtributo = chave ? atributosFinais[chave] : 0;
    const treinamento = nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;
    void nome;
    return valorAtributo + Math.floor(nivel / 2) + treinamento;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!(f.nome ?? "").trim()) {
      setErroNome("Dê um nome ao personagem para salvar a ficha.");
      return;
    }
    setErroNome("");
    if (!personagem && !sexoFinal) {
      setErroSexo(f.sexo === "__outro"
        ? "Descreva o sexo do personagem para concluir a criação."
        : "Escolha o sexo do personagem para concluir a criação.");
      return;
    }
    setErroSexo("");
    if (personagem) {
      // Ficha existente: o jogador edita só nome, história e aparência.
      // PV, PM, XP, nível, Defesa, condições e o resto do estado do mundo
      // mudam na história, pelas ações do mestre no chat.
      salvar(async () => {
        await api.atualizarPersonagem({
          id: personagem.id,
          nome: (f.nome ?? "").trim(),
          sexo: sexoFinal,
          aparencia: f.aparencia ?? "", personalidade: f.personalidade ?? "",
          vinculo: f.vinculo ?? "", objetivo: f.objetivo ?? "", historia: f.historia ?? "",
        });
      });
      return;
    }
    try {
      // A mesma validação roda no servidor. Aqui ela só antecipa a
      // mensagem clara; nenhuma chamada separada grava perícia, item,
      // habilidade ou magia fora do plano legal de criação.
      montarPlanoCriacao(entradaCriacao, regrasCriacao, itensCatalogo);
    } catch (error) {
      const mensagem = error instanceof Error
        ? error.message : "Confira as escolhas da criação conforme o livro.";
      setErroCriacao(mensagem);
      setErroEquipamento(
        /equipamento|arma|armadura|escudo|lojinha|dinheiro|pacote|item/i.test(mensagem)
          ? mensagem : "");
      return;
    }
    setErroCriacao("");
    setErroEquipamento("");
    salvar(async () => {
      await api.criarPersonagem({
        nome: entradaCriacao.nome,
        criacao: entradaCriacao,
      });
    });
  };

  const beneficiosOrigemOpcoes = origemSel
    ? [
        ...origemSel.pericias.map((pericia) => ({
          chave: `pericia:${pericia}`, rotulo: `Perícia: ${pericia}`,
        })),
        ...origemSel.poderes.map((poder) => ({
          chave: `poder:${poder}`, rotulo: `Poder: ${poder}`,
        })),
      ]
    : [];

  if (personagem) {
    return (
      <form onSubmit={onSubmit}>
        <div className="mb-4 flex items-center gap-3">
          <span className="retrato-moldura block h-20 w-20 shrink-0 overflow-hidden rounded-xl">
            <RetratoPersonagem p={personagem} className="h-full w-full" />
          </span>
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            {[personagem.raca, personagem.classe].filter(Boolean).join(" · ")}
            {" "}· nível {personagem.nivel} · PV {personagem.pvAtual}/{personagem.pvMax}
            {" "}· PM {personagem.pmAtual}/{personagem.pmMax} · Defesa {personagem.defesa}.
            <br />
            Aqui você edita nome, sexo, história e aparência — e a foto pelo botão
            da câmera no retrato da ficha. O estado do personagem (PV, PM, XP,
            nível, Defesa, condições, itens e conquistas) muda na história,
            registrado pelo mestre.
          </p>
        </div>
        <SecaoForm titulo="Identidade e história">
          <div className="col-span-2 sm:col-span-3">
            <Campo rotulo="Nome *">
              <input {...FIELDS.criarPersonagem.nome} className="campo" aria-label="Nome" value={f.nome ?? ""} onChange={set("nome")} />
            </Campo>
            {erroNome && <p role="alert" className="mt-1 text-sm font-medium text-[var(--accent)]">{erroNome}</p>}
          </div>
          {campoSexo(false)}
          {area("aparencia", "Aparência")}
          {area("personalidade", "Personalidade")}
          {area("vinculo", "Vínculo", 2)}
          {area("objetivo", "Objetivo", 2)}
          {area("historia", "História", 6)}
        </SecaoForm>
        <RodapeForm erro={erro} salvando={salvando} onClose={onClose} rotuloSalvar="Salvar história" />
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="mb-4 rounded-xl border-2 border-[#07131c] bg-[rgba(254,166,30,0.12)] p-3 shadow-[inset_0_2px_0_rgba(255,243,214,0.25),0_3px_0_rgba(0,0,0,0.45)]">
        <button type="button" onClick={aplicarRandomizado}
          aria-label="Randomizar personagem: preenche automaticamente todos os campos da criação"
          className="btn-flat flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#07131c] bg-[#fea61e] px-4 py-3 text-lg font-bold text-[#24313a] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_3px_0_rgba(0,0,0,0.55)] transition hover:bg-[#ffb63e] active:translate-y-[2px] active:shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_1px_0_rgba(0,0,0,0.55)]">
          <span aria-hidden className="text-2xl leading-none">🎲</span>
          Randomizar personagem
        </button>
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          Preenche todos os campos de uma vez — nome, sexo, raça, classe, origem,
          devoção, atributos, perícias, poderes, magias, equipamento e história —
          com um personagem válido pelas regras do livro. Nada é criado ou salvo
          só por randomizar: edite o que quiser e conclua a criação.
          Randomizar de novo sorteia outro.
        </p>
        {avisoRandomizado && (
          <p aria-live="polite" className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-medium leading-relaxed">
            {avisoRandomizado}
          </p>
        )}
      </div>
      <p className="mb-4 text-sm text-[var(--dim)]">
        Criação conferida no Livro Básico: raça, classe, origem e devoção só dos catálogos;
        atributos por 10 pontos, perícias por fonte com limite, poderes e magias legais do nível
        e equipamento inicial dentro das proficiências. Ao concluir, o painel dispara
        <strong> automaticamente</strong> a geração do retrato, do sprite e dos cut-ins —
        você não precisa avisar no chat; as artes aparecem na ficha sozinhas.
      </p>
      <SecaoForm titulo="Identidade">
        <div className="col-span-2 sm:col-span-2">
          <Campo rotulo="Nome *">
            <input {...FIELDS.criarPersonagem.nome} className="campo" aria-label="Nome" value={f.nome ?? ""} onChange={set("nome")} placeholder="Nome do personagem" />
          </Campo>
          {erroNome && <p role="alert" className="mt-1 text-sm font-medium text-[var(--accent)]">{erroNome}</p>}
        </div>
        <Campo rotulo="Tipo">
          <select className="campo" aria-label="Tipo" value={f.papel} onChange={set("papel")}>
            <option value="principal">Personagem principal</option>
            <option value="aliado">Aliado</option>
          </select>
        </Campo>
        {campoSexo(true)}
        <ComboBox rotulo="Raça *" valor={f.raca ?? ""} onChange={escolherRaca} permitirOutro={false}
          placeholder="Escolha a raça…"
          opcoes={regras.racas.map((r) => ({
            valor: r.nome, grupo: r.publicacao,
            rotulo: r.alias ? `${r.nome} (${r.alias})` : r.nome,
            detalhe: [modsRacaTexto(r), `deslocamento ${r.deslocamento}`].filter(Boolean).join(" · "),
          }))} />
        <div>
          <span className="rotulo">Tamanho e deslocamento</span>
          <p className="campo flex items-center gap-2" aria-label="Tamanho e deslocamento da raça">
            <Lock size={15} aria-hidden />
            {racaSel ? `${resumoCriacao.tamanho} · ${resumoCriacao.deslocamento}` : "Escolha a raça"}
          </p>
        </div>
        {racaSel?.habilidades
          .filter((h) => h.escolha && !/versatil|memoria postuma|poder da tormenta/.test(normalizar(h.titulo)))
          .map((h) => (
          <EscolhasCatalogo key={h.titulo} titulo={h.titulo} nEscolha={h.nEscolha}
            opcoes={h.poderes.map((p) => p.nome)}
            valores={escolhasRaca[h.titulo] ?? []}
            onChange={(v) => setEscolhasRaca((prev) => ({ ...prev, [h.titulo]: v }))} />
        ))}
        {racaSel && (
          <PainelResumo titulo={`${racaSel.nome}${racaSel.alias ? ` (${racaSel.alias})` : ""} — ${racaSel.publicacao}`}>
            <p>{modsRacaTexto(racaSel) && <>Atributos: <strong>{modsRacaTexto(racaSel)}</strong>. </>}
              Deslocamento {racaSel.deslocamento}, tamanho {racaSel.tamanho}.</p>
            {resumoLivroRaca && <p className="mt-1">{resumoLivroRaca}</p>}
            <p className="mt-1">
              Habilidades: {racaSel.habilidades.flatMap((h) =>
                h.escolha ? [`${h.titulo} (escolha ${h.nEscolha})`] : h.poderes.map((p) => p.nome)).join(", ") || "—"}.
            </p>
            {racaSel.ataques.length > 0 && (
              <p className="mt-1">Ataques naturais: {racaSel.ataques.map((a) =>
                `${a.nome} ${a.dano} (crítico ${a.critico})`).join(", ")}.</p>
            )}
          </PainelResumo>
        )}
        <ComboBox rotulo="Classe *" valor={f.classe ?? ""} onChange={escolherClasse} permitirOutro={false}
          placeholder="Escolha a classe…"
          opcoes={regras.classes.map((c) => ({
            valor: c.nome,
            detalhe: `PV ${c.vidaBase * 4} + Con (+${c.vidaBase}/nível) · ${c.manaBase} PM/nível · ${c.texto}`,
          }))} />
        <Campo rotulo="Nível">
          <select className="campo" aria-label="Nível" value={f.nivel} onChange={set("nivel")}>
            {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}º nível</option>
            ))}
          </select>
        </Campo>
        {classeSel?.listaHabilidades
          .filter((h) => h.escolha && h.nivel <= nivel && h.pericias.length === 0
            && !/tipo de ataque|oficio/.test(normalizar(h.titulo)))
          .map((h) => (
            <EscolhasCatalogo key={`${h.titulo}-${h.nivel}`}
              titulo={`${h.titulo} (${h.nivel}º nível)`} nEscolha={h.nEscolha}
              opcoes={h.poderes.map((p) => p.nome)}
              valores={escolhasClasse[h.titulo] ?? []}
              onChange={(v) => setEscolhasClasse((prev) => ({ ...prev, [h.titulo]: v }))} />
          ))}
        {classeSel && (
          <PainelResumo titulo={`${classeSel.nome}`}>
            <p>{classeSel.texto}</p>
            {resumoLivroClasse && <p className="mt-1">{resumoLivroClasse}</p>}
            <p className="mt-1">
              PV {classeSel.vidaBase * 4} + Con no 1º nível, +{classeSel.vidaBase} + Con por nível;
              {" "}{classeSel.manaBase} PM por nível. Perícias fixas: {resumoCriacao.periciasFixasClasse.join(", ") || "—"}
              {resumoCriacao.escolhaFixaClasse && <>, mais {resumoCriacao.escolhaFixaClasse.join(" ou ")}</>};
              escolha {resumoCriacao.limitePericiasClasse} da lista ({resumoCriacao.listaPericiasClasse.join(", ")}).
            </p>
            {classeSel.habilidadeMagica.ativo && (
              <p className="mt-1">
                Magias {classeSel.habilidadeMagica.lista.toLowerCase()}s ({classeSel.habilidadeMagica.atributo}),
                até o {resumoCriacao.circuloMaximoMagia}º círculo neste nível
                {resumoCriacao.limiteEscolasMagia > 0 && <>, {resumoCriacao.limiteEscolasMagia} escolas</>};
                {" "}{resumoCriacao.limiteMagiasClasse} magias conhecidas na criação.
              </p>
            )}
            <p className="mt-1">
              Habilidades até o nível {nivel}: {classeSel.listaHabilidades
                .filter((h) => h.nivel <= nivel)
                .map((h) => `${h.nivel}º ${h.escolha ? `${h.titulo} (escolha)` : h.poderes.map((p) => p.nome).join(", ")}`)
                .join(" · ") || "—"}. Poder da árvore só entra com escolha de poder pendente.
            </p>
            <p className="mt-1">{classeSel.poderesDeClasse.length} poderes de {classeSel.nome} no catálogo (na aba Habilidades).</p>
          </PainelResumo>
        )}
        <ComboBox rotulo={racaSel && normalizar(racaSel.nome).startsWith("golem") ? "Origem (golem não escolhe)" : "Origem *"} valor={f.origem ?? ""} onChange={escolherOrigem} permitirOutro={false}
          placeholder="Escolha a origem…"
          opcoes={regras.origens.map((o) => ({
            valor: o.nome, grupo: o.publicacao,
            detalhe: [o.pericias.join(", "), o.poderUnico && `poder único: ${o.poderUnico}`].filter(Boolean).join(" · "),
          }))} />
        <ComboBox rotulo="Devoção" valor={f.devocao ?? ""} onChange={escolherDevocao} permitirOutro={false}
          placeholder="Nenhuma ou um deus…"
          opcoes={[
            { valor: "", rotulo: "Nenhuma" },
            ...regras.divindades.map((d) => ({
              valor: d.nome, rotulo: `${d.nome} — ${d.titulo}`,
              detalhe: d.dominios,
            })),
          ]} />
        {selecao("alinhamento", "Alinhamento *", ALINHAMENTOS, "Escolha o alinhamento…")}
        {origemSel && (
          <PainelResumo titulo={`${origemSel.nome} — ${origemSel.publicacao}`}>
            <p>
              {origemSel.pericias.length > 0 && <>Perícias: {origemSel.pericias.join(", ")}. </>}
              {origemSel.poderes.length > 0 && <>Poderes: {origemSel.poderes.join(", ")}. </>}
              Poder único: <strong>{origemSel.poderUnico}</strong>
              {origemSel.poderUnicoModificadores.length > 0 && <> ({origemSel.poderUnicoModificadores.join("; ")})</>}.
            </p>
            <p className="mt-1">
              Pacote: {origemSel.pacote.itens.map((i) => i.quantidade > 1 ? `${i.nome} ×${i.quantidade}` : i.nome).join(", ") || "—"}
              {origemSel.pacote.tibar > 0 && <> e T$ {fmt(origemSel.pacote.tibar)}</>}.
            </p>
            {criando && (
              <>
                <p className="mt-2 font-medium" aria-live="polite">
                  {limiteOrigem > 0
                    ? `Benefícios da origem: escolhidos ${beneficiosOrigem.length} de ${limiteOrigem}.`
                    : "Origem do Atlas: sem benefício extra para escolher; o poder único é o benefício."}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm">
                  <Lock size={15} aria-hidden />
                  Poder único automático: <strong>{origemSel.poderUnico}</strong>
                  {resumoCriacao.periciasOrigem.length > 0
                    && <> · perícias fixas: {resumoCriacao.periciasOrigem.join(", ")}</>}
                </p>
                {limiteOrigem > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {beneficiosOrigemOpcoes.map((b) => {
                      const ativa = beneficiosOrigem.includes(b.chave);
                      const bloqueada = !ativa && beneficiosOrigem.length >= limiteOrigem;
                      return (
                        <button key={b.chave} type="button" aria-pressed={ativa}
                          disabled={bloqueada}
                          aria-label={`${ativa ? "Desmarcar" : "Marcar"} benefício ${b.rotulo}`}
                          onClick={() => alternarListaLimitada(
                            beneficiosOrigem, b.chave, limiteOrigem, setBeneficiosOrigem)}
                          className={`inline-flex items-center gap-1 rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] transition active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45 ${
                            ativa ? "bg-[#1b8fd6] text-white" : "bg-[#fff3d6] text-[#24313a]"
                          }`}>
                          {ativa && <IconePixel nome="hud-check" size={16} />}
                          {b.rotulo}
                        </button>
                      );
                    })}
                  </div>
                )}
                {beneficiosOrigem
                  .filter((b) => b.startsWith("pericia:") && normalizar(b.slice(9)) === "oficio")
                  .map((b) => (
                    <div key={b} className="mt-3 max-w-sm">
                      <Campo rotulo="Especialização de Ofício da origem *">
                        <select className="campo" aria-label="Especialização de Ofício da origem"
                          value={periciasOrigemEspeciais[b] ?? ""}
                          onChange={(e) => setPericiasOrigemEspeciais((prev) => ({
                            ...prev, [b]: e.target.value,
                          }))}>
                          <option value="">Escolha a especialização…</option>
                          {OFICIOS_CRIACAO.map((oficio) => (
                            <option key={oficio} value={oficio}>{oficio}</option>
                          ))}
                        </select>
                      </Campo>
                    </div>
                  ))}
                {beneficiosOrigem.some((b) => /poder de combate|poder da tormenta/.test(normalizar(b))) && (
                  <div className="mt-3 max-w-md">
                    <ComboBox rotulo="Poder real concedido pela origem *"
                      valor={poderOrigemEscolhido} onChange={setPoderOrigemEscolhido}
                      permitirOutro={false} placeholder="Escolha o poder…"
                      opcoes={poderesGeraisCatalogo
                        .filter((poder) => beneficiosOrigem.some((b) =>
                          normalizar(b).includes("poder de combate")
                            ? normalizar(poder.grupo).includes("combate")
                            : normalizar(poder.grupo).includes("tormenta")))
                        .map((poder) => ({
                          valor: poder.nome,
                          detalhe: [poder.grupo, poder.preRequisitos].filter(Boolean).join(" · "),
                        }))} />
                  </div>
                )}
                {beneficiosOrigem.some((b) => normalizar(b).includes("proficiencia")) && (
                  <div className="mt-3 max-w-sm">
                    <Campo rotulo="Proficiência concedida pela origem *">
                      <select className="campo" aria-label="Proficiência concedida pela origem"
                        value={proficienciaOrigemEscolhida}
                        onChange={(e) => setProficienciaOrigemEscolhida(
                          e.target.value as ProficienciaCriacao | "")}>
                        <option value="">Escolha a proficiência…</option>
                        {(Object.keys(ROTULO_PROFICIENCIA_INICIAL) as ProficienciaCriacao[]).map((prof) => (
                          <option key={prof} value={prof}>{ROTULO_PROFICIENCIA_INICIAL[prof]}</option>
                        ))}
                      </select>
                    </Campo>
                  </div>
                )}
                <p className="mt-2 flex items-center gap-2 font-medium">
                  <Lock size={15} aria-hidden />
                  <span>Pacote da origem entra automaticamente no inventário{origemSel.pacote.tibar > 0 && <> e T$ {fmt(origemSel.pacote.tibar)} entram no dinheiro inicial</>}.</span>
                </p>
              </>
            )}
          </PainelResumo>
        )}
        {deusSel && (
          <PainelResumo titulo={`${deusSel.nome} — ${deusSel.titulo}`}>
            <p>Domínios: {deusSel.dominios}.</p>
            {deusSel.obrigacoes && <p className="mt-1">Obrigações e restrições: {deusSel.obrigacoes}</p>}
            <p className="mt-2 font-medium" aria-live="polite">
              Poderes concedidos: escolhidos {poderesConcedidos.length} de {resumoCriacao.limitePoderesConcedidos}
              {resumoCriacao.limitePoderesConcedidos === 0
                ? " — esta classe/devoção não recebe poder concedido na criação."
                : "."}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {deusSel.poderesConcedidos.map((nome) => {
                const ativa = poderesConcedidos.includes(nome);
                const bloqueada = !ativa
                  && poderesConcedidos.length >= resumoCriacao.limitePoderesConcedidos;
                return (
                  <button key={nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                    aria-label={`${ativa ? "Desmarcar" : "Marcar"} poder concedido ${nome}`}
                    onClick={() => alternarListaLimitada(
                      poderesConcedidos, nome, resumoCriacao.limitePoderesConcedidos,
                      setPoderesConcedidos)}
                    className={`inline-flex items-center gap-1 rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] transition active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45 ${
                      ativa ? "bg-[#1b8fd6] text-white" : "bg-[#fff3d6] text-[#24313a]"
                    }`}>
                    {ativa && <IconePixel nome="hud-check" size={16} />}
                    {nome}
                  </button>
                );
              })}
            </div>
          </PainelResumo>
        )}
        <div>
          <span className="rotulo">XP</span>
          <p className="campo flex items-center gap-2" aria-label="XP controlado pelo mestre">
            <Lock size={15} aria-hidden />
            {fmt(xpInicioDoNivel(nivel))} XP no nível {nivel} (depois só o mestre atualiza)
          </p>
        </div>
      </SecaoForm>

      <SecaoForm titulo="Atributos — compra por pontos">
        <div className="col-span-2 sm:col-span-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            Método por pontos do Livro Básico: todos começam em 0 e você tem 10 pontos.
            Custo: −1 devolve 1, 0 custa 0, +1 custa 1, +2 custa 2, +3 custa 4 e +4 custa 7.
            A compra vai de −1 a +4; os modificadores da raça entram depois e podem passar desse limite.
          </p>
          <p className="mt-2 font-grimorio text-xl font-bold" aria-live="polite">
            Pontos restantes: {resumoCriacao.pontosAtributosRestantes} de 10
            <span className="ml-2 text-sm font-medium text-[var(--dim)]">
              (gastos: {resumoCriacao.pontosAtributosGastos})
            </span>
          </p>
          {resumoCriacao.atributosFlexiveisRaca > 0 && (
            <div className="mt-3">
              <p className="font-medium">
                Atributos flexíveis da raça: escolhidos {atributosRacaEscolhidos.length} de {resumoCriacao.atributosFlexiveisRaca}
                {" "}(atributos diferentes; não pode repetir atributo que a raça já altera).
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ATRIBUTOS_CRIACAO.map((a) => {
                  const ativa = atributosRacaEscolhidos.includes(a.nome);
                  const proibido = resumoCriacao.atributosRacaProibidos.includes(a.chave);
                  const bloqueada = proibido || (!ativa
                    && atributosRacaEscolhidos.length >= resumoCriacao.atributosFlexiveisRaca);
                  return (
                    <button key={a.chave} type="button" aria-pressed={ativa} disabled={bloqueada}
                      aria-label={`${ativa ? "Desmarcar" : "Marcar"} +1 de raça em ${a.nome}${proibido ? " (proibido para esta raça)" : ""}`}
                      onClick={() => alternarListaLimitada(
                        atributosRacaEscolhidos, a.nome,
                        resumoCriacao.atributosFlexiveisRaca,
                        setAtributosRacaEscolhidos)}
                      className={`rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] disabled:cursor-not-allowed disabled:opacity-45 ${
                        ativa ? "bg-[#1b8fd6] text-white" : "bg-[#fff3d6] text-[#24313a]"
                      }`}>
                      {a.sigla} +1{proibido ? " · proibido" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        {ATRIBUTOS_CRIACAO.map((a) => {
          const base = atributosBase[a.chave];
          const custoAtual = custoAtributoBase(base);
          const custoProximo = base < 4 ? custoAtributoBase(base + 1) - custoAtual : 0;
          const podeAumentar = base < 4 && custoProximo <= resumoCriacao.pontosAtributosRestantes;
          const podeDiminuir = base > -1;
          const modRaca = resumoCriacao.modificadoresRaca[a.chave];
          const outros = resumoCriacao.modificadoresOutros[a.chave];
          return (
            <div key={a.chave} className="linha-stat px-3 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{a.sigla} <span className="font-medium text-[var(--dim)]">{a.nome}</span></span>
                <span className="font-grimorio text-2xl font-bold" aria-label={`Total final de ${a.nome}: ${mod(atributosFinais[a.chave])}`}>
                  {mod(atributosFinais[a.chave])}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <button type="button" className={btnIcone} disabled={!podeDiminuir}
                  aria-label={`Diminuir ${a.nome} comprado`}
                  onClick={() => setAtributosBase((prev) => ({
                    ...prev, [a.chave]: Math.max(-1, prev[a.chave] - 1),
                  }))}>
                  <Minus size={16} />
                </button>
                <span className="text-center text-sm leading-tight">
                  <strong className="block text-lg tabular-nums">{mod(base)}</strong>
                  base comprada · custo {custoAtual}
                </span>
                <button type="button" className={btnIcone} disabled={!podeAumentar}
                  aria-label={`Aumentar ${a.nome} comprado${base >= 4 ? " (máximo +4 antes da raça)" : custoProximo > resumoCriacao.pontosAtributosRestantes ? " (sem pontos suficientes)" : ""}`}
                  onClick={() => setAtributosBase((prev) => ({
                    ...prev, [a.chave]: Math.min(4, prev[a.chave] + 1),
                  }))}>
                  <Plus size={16} />
                </button>
              </div>
              <p className="mt-2 text-xs leading-snug text-[var(--dim)]">
                Raça {mod(modRaca)}{outros !== 0 && <> · outros {mod(outros)}</>}
                {" "}· total {mod(atributosFinais[a.chave])}
                {base < 4 && <> · próximo passo custa {custoProximo}</>}
              </p>
            </div>
          );
        })}
      </SecaoForm>

      <SecaoForm titulo="Status (calculado pelas regras)">
        <div>
          <span className="rotulo">PV e PM</span>
          <p className="campo flex items-center gap-2" aria-label="PV e PM calculados pela classe">
            <Lock size={15} aria-hidden />
            {classeSel
              ? <>{resumoCriacao.pvMax} PV · {resumoCriacao.pmMax} PM ({classeSel.nome}, nível {nivel}, CON {mod(con)})</>
              : <>Escolha a classe para calcular PV e PM</>}
          </p>
        </div>
        <div>
          <span className="rotulo">Defesa</span>
          <p className="campo flex items-center gap-2" aria-label="Defesa calculada pelo equipamento inicial">
            <Lock size={15} aria-hidden /> {defesaSugeridaInicial} (10 + DES + armadura/escudo + bônus legais)
          </p>
        </div>
        <div>
          <span className="rotulo">Deslocamento</span>
          <p className="campo flex items-center gap-2" aria-label="Deslocamento calculado pela raça">
            <Lock size={15} aria-hidden /> {resumoCriacao.deslocamento}
          </p>
        </div>
        {([
          ["Iniciativa", resumoCriacao.iniciativa],
          ["Fortitude", resumoCriacao.fortitude],
          ["Reflexos", resumoCriacao.reflexos],
          ["Vontade", resumoCriacao.vontade],
        ] as const).map(([rotulo, valor]) => (
          <div key={rotulo}>
            <span className="rotulo">{rotulo}</span>
            <p className="campo flex items-center gap-2" aria-label={`${rotulo} calculado pelas regras`}>
              <Lock size={15} aria-hidden /> {mod(valor)}
            </p>
          </div>
        ))}
        <div>
          <span className="rotulo">Dinheiro (TO)</span>
          <p className="campo flex items-center gap-2" aria-label="Dinheiro controlado pelo jogo">
            <Lock size={15} aria-hidden />
            {fmt(Math.max(0, saldoInicialT) / 10)} TO de saldo inicial
          </p>
        </div>
        <p className="col-span-2 flex items-start gap-1.5 text-sm text-[var(--dim)] sm:col-span-3">
          <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
          PV, PM, Defesa, resistências e deslocamento nascem calculados e depois só mudam
          na história: dano, cura, descanso, equipamento novo e subida de nível são
          registrados pelo mestre. Condições também entram só pela história.
        </p>
      </SecaoForm>

      {criando && (
        <fieldset className="mt-5">
          <legend className="font-grimorio mb-1 text-lg font-bold text-[var(--leather)]">
            Perícias treinadas por fonte
          </legend>
          <p className="mb-3 text-sm leading-relaxed text-[var(--dim)]">
            Nada de perícia infinita: o total legal é {resumoCriacao.totalPericiasLegal} perícias treinadas
            {" "}(fixas da classe + escolhas da classe + origem + Inteligência positiva + raça + substitutas por repetição).
            A mesma perícia não conta duas vezes; botão bloqueado já foi atingido pelo limite ou já está treinado por outra fonte.
          </p>

          <section aria-label="Perícias da classe" className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <h4 className="font-grimorio font-bold text-[var(--leather)]">
              Classe — escolhidas {periciasClasse.length} de {resumoCriacao.limitePericiasClasse}
            </h4>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Fixas automáticas: {resumoCriacao.periciasFixasClasse.join(", ") || "nenhuma"}.
              {resumoCriacao.escolhaFixaClasse && (
                <> Escolha fixa: {resumoCriacao.escolhaFixaClasse.join(" ou ")}.</>
              )}
            </p>
            {resumoCriacao.escolhaFixaClasse && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {resumoCriacao.escolhaFixaClasse.flatMap((nome) =>
                  nome === "Ofício" ? OFICIOS_CRIACAO : [nome]).map((nome) => {
                  const ativa = periciaFixaClasseEscolhida === nome;
                  return (
                    <button key={nome} type="button" aria-pressed={ativa}
                      aria-label={`${ativa ? "Desmarcar" : "Marcar"} perícia fixa da classe ${nome}`}
                      onClick={() => setPericiaFixaClasseEscolhida(ativa ? "" : nome)}
                      className={`rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] ${
                        ativa ? "bg-[#1b8fd6] text-white" : "bg-[#fff3d6] text-[#24313a]"
                      }`}>
                      {nome}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {resumoCriacao.listaPericiasClasse.flatMap((nome) =>
                nome === "Ofício" ? OFICIOS_CRIACAO.map((oficio) => `Ofício (${oficio})`) : [nome]).map((nome) => {
                const per = PERICIAS_CRIACAO.find((x) =>
                  x.nome === nome || (nome.startsWith("Ofício") && x.nome === "Ofício"));
                const ativa = periciasClasse.includes(nome);
                const bloqueada = !ativa && (
                  periciasClasse.length >= resumoCriacao.limitePericiasClasse
                  || periciaBloqueadaEmOutraFonte(nome, periciasClasse));
                return (
                  <button key={nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                    aria-label={`${ativa ? "Desmarcar" : "Marcar"} perícia da classe ${nome}`}
                    onClick={() => alternarListaLimitada(
                      periciasClasse, nome, resumoCriacao.limitePericiasClasse, setPericiasClasse)}
                    className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                      ativa
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                    }`}>
                    <span>★ {nome} <span className="opacity-75">({per?.atributo ?? "INT"})</span></span>
                    <span className="tabular-nums font-bold">{mod(bonusPericia(nome, per?.atributo ?? "INT"))}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-label="Perícias da origem" className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <h4 className="font-grimorio font-bold text-[var(--leather)]">
              Origem — benefícios escolhidos {beneficiosOrigem.length} de {limiteOrigem}
            </h4>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Perícias que entram pela origem: {resumoCriacao.periciasOrigem.join(", ") || "nenhuma ainda"}.
              {origemSel && limiteOrigem === 0 && " Nas origens do Atlas, o poder único é o benefício e suas perícias fixas já estão contadas."}
            </p>
          </section>

          <section aria-label="Perícias da Inteligência" className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <h4 className="font-grimorio font-bold text-[var(--leather)]">
              Inteligência — escolhidas {periciasInteligencia.length} de {resumoCriacao.limitePericiasInteligencia}
            </h4>
            <p className="mt-1 text-sm text-[var(--dim)]">
              INT final {mod(atributosFinais.inteligencia)}: perícias livres, sem precisar ser da lista da classe.
            </p>
            {resumoCriacao.limitePericiasInteligencia > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PERICIAS_CRIACAO.flatMap((per) =>
                  per.nome === "Ofício" ? OFICIOS_CRIACAO.map((nome) => ({ nome, atributo: per.atributo })) : [per])
                  .map((per) => {
                    const ativa = periciasInteligencia.includes(per.nome);
                    const bloqueada = !ativa && (
                      periciasInteligencia.length >= resumoCriacao.limitePericiasInteligencia
                      || periciaBloqueadaEmOutraFonte(per.nome, periciasInteligencia));
                    return (
                      <button key={per.nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                        aria-label={`${ativa ? "Desmarcar" : "Marcar"} perícia livre da Inteligência ${per.nome}`}
                        onClick={() => alternarListaLimitada(
                          periciasInteligencia, per.nome,
                          resumoCriacao.limitePericiasInteligencia, setPericiasInteligencia)}
                        className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                          ativa
                            ? "bg-[var(--accent)] text-[var(--on-accent)]"
                            : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                        }`}>
                        <span>{per.nome} <span className="opacity-75">({per.atributo})</span></span>
                        <span className="tabular-nums font-bold">{mod(bonusPericia(per.nome, per.atributo))}</span>
                      </button>
                    );
                  })}
              </div>
            )}
          </section>

          <section aria-label="Perícias e poder da raça" className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <h4 className="font-grimorio font-bold text-[var(--leather)]">
              Raça — perícias escolhidas {periciasRaca.length} de {limiteRaca}
              {limitePoderRaca > 0 && <> · poder geral {poderesGeraisRaca.length} de {limitePoderRaca}</>}
            </h4>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Fixas da raça/classe: {resumoCriacao.periciasFixasRaca.join(", ") || "nenhuma"}.
              {racaSel && normalizar(racaSel.nome) === "humano"
                && " Versátil: 2 perícias livres ou 1 perícia + 1 poder geral."}
              {racaSel && /osteon|esqueleto/.test(normalizar(racaSel.nome))
                && " Memória Póstuma: 1 perícia livre ou 1 poder geral."}
            </p>
            {modosRaca.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Modo do benefício racial">
                {modosRaca.map((modo) => (
                  <button key={modo} type="button" aria-pressed={modoPericiaRaca === modo}
                    onClick={() => {
                      setModoPericiaRaca(modo);
                      setPericiasRaca([]);
                      setPoderesGeraisRaca([]);
                    }}
                    className={`rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] ${
                      modoPericiaRaca === modo ? "bg-[#1b8fd6] text-white" : "bg-[#fff3d6] text-[#24313a]"
                    }`}>
                    {modo === "duas-pericias" ? "2 perícias" : modo === "pericia-e-poder" ? "Perícia + poder" : modo === "uma-pericia" ? "1 perícia" : "Só poder"}
                  </button>
                ))}
              </div>
            )}
            {limiteRaca > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PERICIAS_CRIACAO.flatMap((per) =>
                  per.nome === "Ofício" ? OFICIOS_CRIACAO.map((nome) => ({ nome, atributo: per.atributo })) : [per])
                  .map((per) => {
                    const ativa = periciasRaca.includes(per.nome);
                    const bloqueada = !ativa && (
                      periciasRaca.length >= limiteRaca
                      || periciaBloqueadaEmOutraFonte(per.nome, periciasRaca));
                    return (
                      <button key={per.nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                        aria-label={`${ativa ? "Desmarcar" : "Marcar"} perícia livre da raça ${per.nome}`}
                        onClick={() => alternarListaLimitada(
                          periciasRaca, per.nome, limiteRaca, setPericiasRaca)}
                        className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                          ativa
                            ? "bg-[var(--accent)] text-[var(--on-accent)]"
                            : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                        }`}>
                        <span>{per.nome} <span className="opacity-75">({per.atributo})</span></span>
                        <span className="tabular-nums font-bold">{mod(bonusPericia(per.nome, per.atributo))}</span>
                      </button>
                    );
                  })}
              </div>
            )}
            {limitePoderRaca > 0 && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: limitePoderRaca }, (_, i) => (
                  <ComboBox key={`poder-raca-${i}`}
                    rotulo={`Poder geral da raça (${i + 1} de ${limitePoderRaca}) *`}
                    valor={poderesGeraisRaca[i] ?? ""} permitirOutro={false}
                    placeholder="Escolha o poder…"
                    onChange={(v) => {
                      const novo = [...poderesGeraisRaca];
                      novo[i] = v;
                      setPoderesGeraisRaca(novo.filter(Boolean));
                    }}
                    opcoes={poderesGeraisCatalogo
                      .filter((poder) => racaSel && normalizar(racaSel.nome).includes("mashin")
                        ? normalizar(poder.grupo).includes("mashin")
                        : true)
                      .filter((poder) => poder.nome === (poderesGeraisRaca[i] ?? "")
                        || !poderesGeraisRaca.includes(poder.nome))
                      .map((poder) => ({
                        valor: poder.nome,
                        detalhe: [poder.grupo, poder.preRequisitos].filter(Boolean).join(" · "),
                      }))} />
                ))}
              </div>
            )}
            {racaSel && normalizar(racaSel.nome) === "lefou"
              && Object.values(escolhasRaca).flat().some((v) => normalizar(v).includes("poder da tormenta")) && (
              <div className="mt-3 max-w-md">
                <ComboBox rotulo="Poder da Tormenta do lefou *"
                  valor={poderTormentaRaca} onChange={setPoderTormentaRaca}
                  permitirOutro={false} placeholder="Escolha o poder…"
                  opcoes={poderesGeraisCatalogo
                    .filter((poder) => normalizar(poder.grupo).includes("tormenta"))
                    .map((poder) => ({
                      valor: poder.nome,
                      detalhe: [poder.grupo, poder.preRequisitos].filter(Boolean).join(" · "),
                    }))} />
              </div>
            )}
          </section>

          {resumoCriacao.limitePericiasSubstitutas > 0 && (
            <section aria-label="Perícias substitutas" className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
              <h4 className="font-grimorio font-bold text-[var(--leather)]">
                Substitutas por repetição — escolhidas {periciasSubstitutas.length} de {resumoCriacao.limitePericiasSubstitutas}
              </h4>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Classe, origem ou raça repetiu perícia já treinada; escolha outra no lugar, sem duplicar.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PERICIAS_CRIACAO.flatMap((per) =>
                  per.nome === "Ofício" ? OFICIOS_CRIACAO.map((nome) => ({ nome, atributo: per.atributo })) : [per])
                  .map((per) => {
                    const ativa = periciasSubstitutas.includes(per.nome);
                    const bloqueada = !ativa && (
                      periciasSubstitutas.length >= resumoCriacao.limitePericiasSubstitutas
                      || periciaBloqueadaEmOutraFonte(per.nome, periciasSubstitutas));
                    return (
                      <button key={per.nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                        aria-label={`${ativa ? "Desmarcar" : "Marcar"} perícia substituta ${per.nome}`}
                        onClick={() => alternarListaLimitada(
                          periciasSubstitutas, per.nome,
                          resumoCriacao.limitePericiasSubstitutas, setPericiasSubstitutas)}
                        className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                          ativa
                            ? "bg-[var(--accent)] text-[var(--on-accent)]"
                            : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                        }`}>
                        <span>{per.nome} <span className="opacity-75">({per.atributo})</span></span>
                        <span className="tabular-nums font-bold">{mod(bonusPericia(per.nome, per.atributo))}</span>
                      </button>
                    );
                  })}
              </div>
            </section>
          )}
          <p className="mt-2 flex items-start gap-1.5 text-sm text-[var(--dim)]">
            <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
            Habilidades automáticas de raça, classe, origem e devoção entram sozinhas.
            Poder da árvore não entra na criação sem escolha de poder pendente de subida de nível.
          </p>
        </fieldset>
      )}

      {criando && (resumoCriacao.limiteMagiasClasse > 0 || slotsMagiasExtrasCriacao.slots.length + slotsMagiasExtrasCriacao.fixas.length > 0) && (
        <fieldset className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3 sm:p-4">
          <legend className="font-grimorio px-1 text-lg font-bold text-[var(--leather)]">
            Magias iniciais
          </legend>
          {resumoCriacao.limiteEscolasMagia > 0 && (
            <>
              <p className="font-medium" aria-live="polite">
                Escolas de magia: escolhidas {escolasMagia.length} de {resumoCriacao.limiteEscolasMagia}.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ESCOLAS_MAGIA_CRIACAO.map((escola) => {
                  const ativa = escolasMagia.includes(escola);
                  const bloqueada = !ativa && escolasMagia.length >= resumoCriacao.limiteEscolasMagia;
                  return (
                    <button key={escola} type="button" aria-pressed={ativa} disabled={bloqueada}
                      aria-label={`${ativa ? "Desmarcar" : "Marcar"} escola de magia ${escola}`}
                      onClick={() => {
                        alternarListaLimitada(
                          escolasMagia, escola, resumoCriacao.limiteEscolasMagia, setEscolasMagia);
                        setMagiasClasse([]);
                      }}
                      className={`rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] disabled:cursor-not-allowed disabled:opacity-45 ${
                        ativa ? "bg-[#1b8fd6] text-white" : "bg-[#fff3d6] text-[#24313a]"
                      }`}>
                      {escola}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {resumoCriacao.limiteMagiasClasse > 0 && (
            <>
              <p className="mt-3 font-medium" aria-live="polite">
                Magias da classe: escolhidas {magiasClasse.length} de {resumoCriacao.limiteMagiasClasse}
                {" "}(lista {classeSel?.habilidadeMagica.lista.toLowerCase()}, até o {resumoCriacao.circuloMaximoMagia}º círculo).
              </p>
              <label className="mt-2 block max-w-md">
                <span className="rotulo">Buscar magia</span>
                <input className="campo" aria-label="Buscar magia inicial" value={buscaMagia}
                  onChange={(e) => setBuscaMagia(e.target.value)}
                  placeholder="Ex.: bola de fogo, curar…" />
              </label>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {regras.magias
                  .filter((magia) => magiaElegivelClasse(magia, classeSel, nivel, escolasMagia))
                  .filter((magia) => !buscaMagia.trim()
                    || normalizar(magia.nome).includes(normalizar(buscaMagia.trim())))
                  .slice(0, 60)
                  .map((magia) => {
                    const ativa = magiasClasse.includes(magia.nome);
                    const bloqueada = !ativa && (
                      magiasClasse.length >= resumoCriacao.limiteMagiasClasse
                      || magiasExtras.includes(magia.nome));
                    return (
                      <button key={magia.nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                        aria-label={`${ativa ? "Desmarcar" : "Marcar"} magia inicial ${magia.nome}`}
                        onClick={() => alternarListaLimitada(
                          magiasClasse, magia.nome, resumoCriacao.limiteMagiasClasse, setMagiasClasse)}
                        className={`rounded-lg px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-45 ${
                          ativa
                            ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
                            : "border border-[var(--border)] bg-[var(--surface)]"
                        }`}>
                        <span className="block font-semibold">{magia.nome}</span>
                        <span className="block text-xs opacity-80">
                          {magia.circulo}º círculo · {magia.escola} · {magia.grupo}
                        </span>
                      </button>
                    );
                  })}
              </div>
              <p className="mt-2 text-xs text-[var(--dim)]">
                Mostrando até 60 magias elegíveis — busque pelo nome para achar o resto.
              </p>
            </>
          )}
          {slotsMagiasExtrasCriacao.slots.length + slotsMagiasExtrasCriacao.fixas.length > 0 && (
            <div className="mt-4">
              <p className="font-medium" aria-live="polite">
                Magias extras de raça, linhagem ou origem: escolhidas {magiasExtras.length} de {slotsMagiasExtrasCriacao.slots.length}.
              </p>
              <ul className="mt-1 text-sm text-[var(--dim)]">
                {slotsMagiasExtrasCriacao.fixas.map((nome) => (
                  <li key={`fixa-${nome}`}>Automática: {nome}</li>
                ))}
                {slotsMagiasExtrasCriacao.slots.map((slot, i) => (
                  <li key={`${slot.rotulo}-${i}`}>
                    {slot.rotulo}: escolha magia {slot.grupo.toLowerCase()} até o {slot.circuloMaximo}º círculo
                    {slot.escolas?.length ? ` (${slot.escolas.join(" ou ")})` : ""}
                  </li>
                ))}
              </ul>
              {slotsMagiasExtrasCriacao.slots.length > 0 && (
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {regras.magias
                    .filter((magia) => slotsMagiasExtrasCriacao.slots.some((slot) =>
                      magiaElegivelSlot(magia, slot)))
                    .filter((magia) => !buscaMagia.trim()
                      || normalizar(magia.nome).includes(normalizar(buscaMagia.trim())))
                    .slice(0, 60)
                    .map((magia) => {
                      const ativa = magiasExtras.includes(magia.nome);
                      const limiteExtras = slotsMagiasExtrasCriacao.slots.length;
                      const bloqueada = !ativa && (
                        magiasExtras.length >= limiteExtras || magiasClasse.includes(magia.nome));
                      return (
                        <button key={magia.nome} type="button" aria-pressed={ativa} disabled={bloqueada}
                          aria-label={`${ativa ? "Desmarcar" : "Marcar"} magia extra ${magia.nome}`}
                          onClick={() => alternarListaLimitada(
                            magiasExtras, magia.nome, limiteExtras, setMagiasExtras)}
                          className={`rounded-lg px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-45 ${
                            ativa
                              ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
                              : "border border-[var(--border)] bg-[var(--surface)]"
                          }`}>
                          <span className="block font-semibold">{magia.nome}</span>
                          <span className="block text-xs opacity-80">
                            {magia.circulo}º círculo · {magia.escola} · {magia.grupo}
                          </span>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </fieldset>
      )}

      {criando && (
        <fieldset className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3 sm:p-4">
          <legend className="font-grimorio px-1 text-lg font-bold text-[var(--leather)]">
            Equipamento inicial
          </legend>
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            Única hora de escolher item livremente, pelas regras do Livro Básico (p. 140):
            mochila, saco de dormir e traje de viajante; uma arma simples
            {opcoesArmaProficiencia.length > 0 && <>; uma arma de proficiência ({profsArmaExtra.join(", ").toLowerCase()})</>};
            {semArmaduraInicial
              ? <> esta classe começa sem armadura inicial</>
              : <> armadura de couro, couro batido ou gibão de peles{proficienciasIniciais.has("armadura-pesada") && <>, ou brunea pela proficiência com armaduras pesadas</>}</>}
            {proficienciasIniciais.has("escudo") && <>; escudo leve pela proficiência com escudos</>};
            pacote da origem automático e dinheiro inicial para a lojinha.
            Depois de salvar, esta escolha fecha: item novo só pelo mestre na história.
          </p>
          <p className="mt-2 text-sm font-medium">
            Proficiências{f.classe ? ` de ${f.classe}` : ""}: armas simples e armaduras leves
            {proficienciasIniciais.size > 0 && (
              <>, mais {[...proficienciasIniciais].map((p) => ROTULO_PROFICIENCIA_INICIAL[p]).join(", ")}</>
            )}
            {resumoCriacao.armasEspecificas.length > 0 && (
              <>; armas específicas: {resumoCriacao.armasEspecificas.join(", ")}</>
            )}. Item da Wiki é só consulta — nada entra grátis por ela.
          </p>
          {resumoCriacao.itemClasse && (
            <div className="mt-3 max-w-md">
              <Campo rotulo={`${resumoCriacao.itemClasse.rotulo} (até ${formatarPrecoT(resumoCriacao.itemClasse.limiteT)}) *`}>
                <select className="campo"
                  aria-label={`${resumoCriacao.itemClasse.rotulo} inicial`}
                  value={itemClasseInicial}
                  onChange={(e) => setItemClasseInicial(e.target.value)}>
                  <option value="">Escolha o item de classe…</option>
                  {opcoesItemClasse.map((i) => (
                    <option key={i.chave} value={i.nome}>{i.nome} — {resumoItemCatalogo(i)}</option>
                  ))}
                </select>
              </Campo>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Item comum dentro das proficiências, sem custo além do limite da classe.
              </p>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {([
              {
                rotulo: "Arma simples inicial *", valor: armaSimplesInicial,
                opcoes: opcoesArmaSimples, escolhido: itemArmaSimples,
                onChange: setArmaSimplesInicial,
              },
              ...(opcoesArmaProficiencia.length > 0 ? [{
                rotulo: `Arma inicial de proficiência (${profsArmaExtra.join(" / ")}) *`,
                valor: armaProficienciaInicial,
                opcoes: opcoesArmaProficiencia, escolhido: itemArmaProficiencia,
                onChange: setArmaProficienciaInicial,
              }] : []),
              ...(!semArmaduraInicial ? [{
                rotulo: "Armadura inicial *", valor: armaduraInicial,
                opcoes: opcoesArmaduraInicial, escolhido: itemArmaduraInicial,
                onChange: setArmaduraInicial,
              }] : []),
            ]).map((campo) => (
              <div key={campo.rotulo} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <Campo rotulo={campo.rotulo}>
                  <select className="campo" aria-label={campo.rotulo} value={campo.escolhido?.nome ?? ""}
                    onChange={(e) => { campo.onChange(e.target.value); setErroEquipamento(""); }}>
                    <option value="">Escolha…</option>
                    {campo.opcoes.map((i) => (
                      <option key={i.chave} value={i.nome}>
                        {i.nome} — {resumoItemCatalogo(i)}
                      </option>
                    ))}
                  </select>
                </Campo>
                <div className="mt-2 flex items-center gap-3">
                  <span className="slot-inventario flex h-14 w-14 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
                    {campo.escolhido?.imagem
                      ? <IconeItem sprite={campo.escolhido.imagem} size={52} />
                      : <Lock size={22} aria-hidden />}
                  </span>
                  <p className="min-w-0 text-sm leading-snug text-[var(--dim)]">
                    {campo.escolhido
                      ? <><strong className="text-[var(--text)]">{campo.escolhido.nome}</strong><br />
                          {resumoItemCatalogo(campo.escolhido)} · entra equipado, sem custo.</>
                      : "Escolha dentro das proficiências; entra equipado e sem custo."}
                  </p>
                </div>
              </div>
            ))}
            {proficienciasIniciais.has("escudo") && (
              <label className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <input type="checkbox" className="mt-1 h-5 w-5" checked={escudoInicial}
                  onChange={(e) => setEscudoInicial(e.target.checked)} />
                <span className="slot-inventario flex h-14 w-14 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
                  <IconeItem sprite={itemCatalogoPorNome("Escudo leve", itensCatalogo)?.imagem ?? "escudo-leve"} size={52} />
                </span>
                <span className="text-sm leading-snug">
                  <strong>Escudo leve inicial</strong><br />
                  <span className="text-[var(--dim)]">Defesa +1 · penalidade 0 · 1 espaço · entra equipado, sem custo.</span>
                </span>
              </label>
            )}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-sm">
            <Lock size={14} aria-hidden />
            Defesa com o equipamento escolhido: <strong>{defesaSugeridaInicial}</strong> (calculada na ficha)
          </p>

          {pacoteOrigemResolvido.some((e) => e.opcoes) && (
            <div className="mt-4">
              <h4 className="font-grimorio font-bold text-[var(--leather)]">
                Escolhas do pacote da origem{origemSel ? ` (${origemSel.nome})` : ""}
              </h4>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {pacoteOrigemResolvido.filter((e) => e.opcoes).map(({ item, indice, opcoes, escolhido }) => (
                  <div key={`${indice}-${item.nome}`} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                    <Campo rotulo={item.nome}>
                      <select className="campo" aria-label={`Escolha do pacote: ${item.nome}`}
                        value={escolhido?.nome ?? ""}
                        onChange={(e) => setEscolhasPacote((prev) => ({ ...prev, [indice]: e.target.value }))}>
                        {(opcoes ?? []).map((i) => (
                          <option key={i.chave} value={i.nome}>{i.nome} — {resumoItemCatalogo(i)}</option>
                        ))}
                      </select>
                    </Campo>
                    {escolhido && (
                      <p className="mt-1.5 text-sm text-[var(--dim)]">
                        Entra pelo pacote da origem, sem custo: {resumoItemCatalogo(escolhido)}.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-grimorio text-lg font-bold text-[var(--leather)]">Lojinha inicial</h4>
              <p className="font-semibold tabular-nums" aria-live="polite">
                Saldo: {formatarPrecoT(Math.max(0, saldoInicialT))} · {fmt(Math.max(0, saldoInicialT) / 10)} TO
              </p>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
              Dinheiro inicial: {nivel === 1
                ? <>4d6 = {dadosDinheiroInicial.join(" + ")} = <strong>{formatarPrecoT(dinheiroBaseT)}</strong></>
                : <><strong>{formatarPrecoT(dinheiroBaseT)}</strong> para o nível {nivel} (Tabela 3-1)</>}
              {tibarPacoteOrigem > 0 && <> + {formatarPrecoT(tibarPacoteOrigem)} do pacote da origem</>}.
              Só itens comuns dentro das suas proficiências — sem item superior, mágico,
              exótico ou de fogo sem proficiência. Compra acima do saldo fica bloqueada;
              o que sobrar vira o dinheiro do personagem.
            </p>
            {[itemArmaSimples, itemArmaProficiencia].some((i) =>
              i && /(arco|besta|funda|pistola|mosquete|arcabuz|bacamarte)/i.test(i.nome))
              && !carrinhoEfetivo.some((e) => /flecha|virote|pedra|bala/i.test(e.item.nome)) && (
              <p className="mt-2 rounded-lg border border-[var(--gold)] px-3 py-2 text-sm font-medium">
                Sua arma inicial usa munição — lembre de comprar flechas, virotes, pedras ou balas aqui na lojinha.
              </p>
            )}
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px]">
              <label className="relative block">
                <span className="rotulo">Buscar na lojinha</span>
                <input className="campo" aria-label="Buscar na lojinha inicial" value={buscaLojaInicial}
                  onChange={(e) => setBuscaLojaInicial(e.target.value)}
                  placeholder="Ex.: poção, corda, flechas…" />
              </label>
              <Campo rotulo="Categoria da lojinha">
                <select className="campo" aria-label="Categoria da lojinha inicial"
                  value={categoriaLojaInicial} onChange={(e) => setCategoriaLojaInicial(e.target.value)}>
                  <option value="todas">Todas</option>
                  {Object.entries(ROTULO_CATEGORIA_ITEM).map(([v, r]) => (
                    <option key={v} value={v}>{r}</option>
                  ))}
                </select>
              </Campo>
            </div>
            {carrinhoEfetivo.length > 0 && (
              <p className="mt-3 text-sm">
                <strong>Carrinho ({formatarPrecoT(custoCarrinhoT)}):</strong>{" "}
                {carrinhoEfetivo.map((e) => `${e.item.nome} ×${e.quantidade}`).join(", ")}.
              </p>
            )}
            <ul className="mt-3 divide-y divide-[var(--border)]">
              {itensLojaInicial
                .filter((i) => categoriaLojaInicial === "todas" || i.categoria === categoriaLojaInicial)
                .filter((i) => !buscaLojaAdiada || i.buscaTexto.includes(buscaLojaAdiada))
                .slice(0, 40)
                .map((i) => {
                  const qtd = carrinhoInicial[i.nome] ?? 0;
                  const preco = i.precoT ?? 0;
                  return (
                    <li key={i.chave} className="flex items-center gap-2.5 py-2">
                      <span className="slot-inventario flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
                        {i.imagem ? <IconeItem sprite={i.imagem} size={40} /> : <IconePixel nome="saco" size={36} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium leading-snug">{i.nome}</span>
                        <span className="block text-xs leading-snug text-[var(--dim)]">
                          {resumoItemCatalogo(i)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <button type="button" className={btnIcone} disabled={qtd === 0}
                          aria-label={`Tirar um ${i.nome} do carrinho inicial`}
                          onClick={() => setCarrinhoInicial((prev) => ({
                            ...prev, [i.nome]: Math.max(0, (prev[i.nome] ?? 0) - 1),
                          }))}>
                          <Minus size={15} />
                        </button>
                        <span className="w-7 text-center font-bold tabular-nums" aria-label={`Quantidade de ${i.nome} no carrinho`}>
                          {qtd}
                        </span>
                        <button type="button" className={btnIcone} disabled={preco > saldoInicialT}
                          aria-label={`Comprar um ${i.nome} na lojinha inicial por ${formatarPrecoT(preco)}`}
                          onClick={() => setCarrinhoInicial((prev) => ({
                            ...prev, [i.nome]: (prev[i.nome] ?? 0) + 1,
                          }))}>
                          <Plus size={15} />
                        </button>
                      </span>
                    </li>
                  );
                })}
            </ul>
            <p className="mt-2 text-xs text-[var(--dim)]">
              Mostrando até 40 itens comuns permitidos — busque ou filtre para achar o resto.
              Item que não cabe no saldo fica com o botão de comprar bloqueado.
            </p>
          </div>
          {erroEquipamento && (
            <p role="alert" className="mt-3 rounded-lg border border-[var(--accent)] px-3 py-2 font-medium text-[var(--accent)]">
              {erroEquipamento}
            </p>
          )}
        </fieldset>
      )}

      <SecaoForm titulo="História">
        {area("aparencia", "Aparência * (necessária para gerar a arte)")}
        {area("personalidade", "Personalidade")}
        {area("vinculo", "Vínculo", 2)}
        {area("objetivo", "Objetivo", 2)}
        {area("historia", "História", 6)}
      </SecaoForm>
      {erroCriacao && (
        <p role="alert" className="mt-4 rounded-lg border border-[var(--accent)] px-3 py-2 font-medium text-[var(--accent)]">
          {erroCriacao}
        </p>
      )}
      <p className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed">
        <strong>Arte obrigatória:</strong> ao concluir, o painel dispara
        automaticamente a geração do retrato, do sprite e dos cut-ins das
        habilidades/magias em segundo plano — sem você precisar avisar no chat.
        O molde é o estilo Record of Lodoss War (OVA clássico de 1990) — traço
        fino e detalhado, rostos expressivos, cabelo em mechas bem desenhadas,
        armaduras e roupas medievais detalhadas, pintura de OVA antigo com cores
        profundas, sem copiar personagens de Record of Lodoss War — da cintura
        para cima segurando a arma,
        fundo escuro mínimo/quase limpo, condizente com raça, classe, aparência e
        equipamento; sprite chibi animado fiel ao retrato — vista três-quartos para a
        direita, folha 4×5 polida (parado, andando, ataque, golpeado e caído ajoelhado
        apoiado na arma), sem costas, sem perfil puro, sem vista de cima e sem deitado
        na horizontal — salvo na ficha. Foto enviada por você tem prioridade no retrato;
        e sempre que a foto trocar, sprite e cut-ins seguem automaticamente,
        refeitos seguindo a foto nova sem você precisar pedir.
      </p>
      <RodapeForm erro={erro} salvando={salvando} onClose={onClose}
        rotuloSalvar={personagem ? "Salvar ficha" : "Concluir criação"} />
    </form>
  );
}

type AbrirModal = (m: Modal) => void;

function Vazio({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center">
      <p className="text-[var(--dim)]">{texto}</p>
      {children && <div className="mt-3 flex justify-center">{children}</div>}
    </div>
  );
}

// Visualização do sprite animado chibi do token — o mesmo sprite usado
// no Campo de Batalha — com as cinco animações demonstráveis na ficha.
const ICONE_ANIMACAO: Record<AnimacaoSprite, ReactNode> = {
  parado: <IconePixel nome="hud-companhia" size={18} />,
  andando: <IconePixel nome="hud-deslocamento" size={18} />,
  ataque: <IconePixel nome="hab-combate" size={18} />,
  golpeado: <IconePixel nome="cond-sangue" size={18} />,
  caido: <IconePixel nome="cond-sono" size={18} />,
};

// Cut-in de habilidade/magia (composição Grand Chase/Elsword no
// estilo Record of Lodoss War): arte do
// personagem mandando a habilidade, EM EXIBIÇÃO na parte das
// Habilidades/Magias. Com arte, banner largo tocável que abre em tela
// cheia com o nome da habilidade; sem arte, faixa de pendente do
// mestre (o mestre gera fiel ao retrato e define com definirCutIn).
function CutInTelaCheia({ nomePersonagem, nome, src, fechar }: {
  nomePersonagem: string; nome: string; src: string; fechar: () => void;
}) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    window.addEventListener("keydown", aoTeclar);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [fechar]);
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#04101a]" role="dialog"
      aria-modal="true" aria-label={`Cut-in de ${nome} de ${nomePersonagem} em tela cheia`}>
      <div className="pt-safe">
        <div className="flex items-center gap-2 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <h3 className="font-grimorio text-lg font-bold leading-tight">{nome}</h3>
            <p className="text-sm text-[var(--dim)]">Cut-in de {nomePersonagem}</p>
          </div>
          <button type="button" className={btnIcone} aria-label="Fechar cut-in"
            onClick={fechar}>
            <X size={18} aria-hidden />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto overscroll-contain p-2">
        <img src={src} alt={`Cut-in de ${nomePersonagem} mandando ${nome}`}
          className="max-h-full w-full select-none rounded-lg border-2 border-[#07131c] object-contain"
          draggable={false} />
      </div>
      <div className="pb-safe" />
    </div>
  );
}

function CutInExibicao({ nomePersonagem, nome, cutinUrl, cutinPendente }: {
  nomePersonagem: string; nome: string;
  cutinUrl: string | null; cutinPendente: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  if (!cutinUrl) {
    if (!cutinPendente) return null;
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed border-[#5f93a6] bg-[rgba(8,20,29,0.55)] px-3 py-2 text-sm text-[var(--dim)]">
        <Sparkles size={16} aria-hidden className="shrink-0 text-[#fea61e]" />
        <span>
          <strong className="text-[var(--text)]">Cut-in gerando automaticamente</strong>
          {" — "}{nomePersonagem} mandando {nome}, no estilo Record of Lodoss War, entra
          aqui sozinho quando ficar pronto, sem precisar avisar no chat.
        </span>
      </p>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setAberto(true)}
        aria-label={`Ver cut-in de ${nome} de ${nomePersonagem} em tela cheia`}
        className="group relative block aspect-[21/9] w-full cursor-zoom-in overflow-hidden rounded-lg border-2 border-[#07131c] shadow-[0_3px_0_rgba(0,0,0,0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fea61e]">
        <img src={cutinUrl} loading="lazy" decoding="async"
          alt={`Cut-in de ${nomePersonagem} mandando ${nome}`}
          className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-[rgba(3,10,16,0.88)] via-[rgba(3,10,16,0.45)] to-transparent px-3 pb-2 pt-7 text-left">
          <Sparkles size={16} aria-hidden className="shrink-0 text-[#fea61e]" />
          <span className="min-w-0 flex-1 truncate font-semibold text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">
            Cut-in — {nome}
            {cutinPendente ? " · atualizando seguindo a foto nova…" : ""}
          </span>
          <ZoomIn size={16} aria-hidden className="shrink-0 text-white" />
        </span>
      </button>
      {aberto && (
        <CutInTelaCheia nomePersonagem={nomePersonagem} nome={nome}
          src={cutinUrl} fechar={() => setAberto(false)} />
      )}
    </>
  );
}

// Primeiro cut-in já definido do personagem (habilidade desbloqueada,
// senão magia conhecida), para exibição junto do sprite no Status.
function primeiroCutIn(p: Personagem): { src: string; nome: string } | null {
  const habilidade = p.habilidades.find((h) => h.status === "desbloqueada" && h.cutinUrl);
  if (habilidade?.cutinUrl) return { src: habilidade.cutinUrl, nome: habilidade.nome };
  const magia = p.magias.find((m) => m.cutinUrl);
  if (magia?.cutinUrl) return { src: magia.cutinUrl, nome: magia.nome };
  return null;
}

// Folha completa do sprite em tela cheia: todas as poses (4 colunas x
// 5 linhas) grandes, com zoom por botões/toque duplo e rolagem para
// conferir quadro a quadro. A folha salva não é alterada.
function FolhaSpriteTelaCheia({ p, fechar }: { p: Personagem; fechar: () => void }) {
  const [zoom, setZoom] = useState(100);
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    window.addEventListener("keydown", aoTeclar);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [fechar]);
  if (!p.spriteUrl) return null;
  const ajustarZoom = (delta: number) =>
    setZoom((z) => Math.min(400, Math.max(50, z + delta)));
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#04101a]" role="dialog"
      aria-modal="true" aria-label={`Folha completa do sprite de ${p.nome}`}>
      <div className="pt-safe">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2.5">
          <div className="min-w-0 flex-1 basis-44">
            <h3 className="font-grimorio text-lg font-bold leading-tight">
              Folha de sprite — {p.nome}
            </h3>
            <p className="text-sm text-[var(--dim)]">
              4 quadros por linha · role para conferir todas as poses
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className={btnIcone} aria-label="Diminuir zoom da folha"
              disabled={zoom <= 50} onClick={() => ajustarZoom(-50)}>
              <ZoomOut size={18} aria-hidden />
            </button>
            <span className="w-12 text-center text-sm font-semibold tabular-nums"
              aria-label={`Zoom atual ${zoom} por cento`}>{zoom}%</span>
            <button type="button" className={btnIcone} aria-label="Aumentar zoom da folha"
              disabled={zoom >= 400} onClick={() => ajustarZoom(50)}>
              <ZoomIn size={18} aria-hidden />
            </button>
            <button type="button" className={btnIcone} aria-label="Ajustar folha à largura da tela"
              onClick={() => setZoom(100)}>
              <Maximize size={18} aria-hidden />
            </button>
            <button type="button" className={btnIcone} aria-label="Fechar folha de sprite"
              onClick={fechar}>
              <X size={18} aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="mx-auto" style={{ width: `${zoom}%` }}>
          <img src={p.spriteUrl} alt={`Folha completa do sprite de ${p.nome}: linhas de parado, andando, ataque, golpeado e caído`}
            className="folha-sprite-fundo block h-auto w-full select-none"
            style={{ imageRendering: "pixelated" }}
            draggable={false}
            onDoubleClick={() => setZoom((z) => (z > 100 ? 100 : 220))} />
        </div>
      </div>
      <div className="pb-safe">
        <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-3 py-2.5 text-center text-sm text-[var(--dim)]">
          {ANIMACOES_SPRITE.map((a, i) => (
            <span key={a.id}><strong className="text-[var(--text)]">Linha {i + 1}</strong> {a.rotulo}</span>
          ))}
        </p>
      </div>
    </div>
  );
}

function VisualizadorSprite({ p }: { p: Personagem }) {
  // Padrão: quadro estático e estável, sem animação nenhuma. Só anima
  // quando o jogador toca num botão de animação; tocar de novo no mesmo
  // botão para e volta ao quadro estático.
  const [animacao, setAnimacao] = useState<AnimacaoSprite>("parado");
  const [tocando, setTocando] = useState(false);
  const [repeticao, setRepeticao] = useState(0);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const escolher = (id: AnimacaoSprite) => {
    if (tocando && id === animacao) {
      setTocando(false);
      setAnimacao("parado");
      return;
    }
    setAnimacao(id);
    setTocando(true);
    setRepeticao((n) => n + 1);
  };
  const aoTerminar = () => {
    setTocando(false);
    if (animacao !== "caido") setAnimacao("parado");
  };
  return (
    <section aria-label={`Sprite do token de ${p.nome}`} className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-grimorio flex items-center gap-2 text-xl font-bold"><IconePixel nome="hud-play" size={22} /> Sprite do token</h3>
        <span className="text-sm text-[var(--dim)]">
          {p.novaArtePedida
            ? "Nova arte gerando automaticamente seguindo a descrição, aparência, sexo, raça/classe e itens equipados — retrato novo, sprite novo e cut-ins seguindo a foto nova, sem precisar avisar no chat. Este sprite fica visível até lá."
            : p.spritePendente && temFolhaSprite(p)
              ? "Foto trocada: sprite e cut-ins atualizando automaticamente seguindo a foto nova — este ainda é o da foto anterior."
            : temFolhaSprite(p)
              ? "Folha de sprite chibi salva na ficha — o mesmo sprite do Campo de Batalha."
              : "Sprite gerando automaticamente — o desenho provisório não conta como arte final. A folha chibi fiel ao retrato (três-quartos para a direita, 4×5 polida, caído ajoelhado apoiado na arma) aparece aqui sozinha quando ficar pronta; ela vira o token do Campo de Batalha."}
        </span>
      </div>
      {/* Um quadro grande da folha num palco de tamanho fixo, ancorado
          pelo centro e pela base (quadros desalinhados da folha não
          fazem o personagem pular). Parado por padrão; tocar no sprite
          abre a folha completa em tela cheia. */}
      <div className="palco-sprite mx-auto w-full max-w-md p-2.5 sm:p-3 lg:max-w-lg">
        {p.spriteUrl ? (
          <button type="button" onClick={() => setFolhaAberta(true)}
            aria-label={`Ver folha completa do sprite de ${p.nome} em tela cheia`}
            className="block w-full cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fea61e]">
            <SpritePersonagem p={p} animacao={animacao} tocando={tocando}
              reinicio={repeticao} aoTerminar={aoTerminar} />
          </button>
        ) : (
          <div className="mx-auto aspect-square w-full max-w-80 lg:max-w-96">
            <SpritePersonagem p={p} animacao={animacao} tocando={tocando}
              reinicio={repeticao} aoTerminar={aoTerminar} />
          </div>
        )}
      </div>
      <p className="flex items-center justify-center gap-1.5 text-center text-sm text-[var(--dim)]">
        {p.spriteUrl && <ZoomIn size={16} aria-hidden className="shrink-0" />}
        <span>
          {tocando
            ? "Animando — toque de novo no mesmo botão para parar."
            : "Sprite parado. Toque numa animação abaixo para tocar."}
          {p.spriteUrl ? " Toque no sprite para ver a folha completa." : ""}
        </span>
      </p>
      {folhaAberta && (
        <FolhaSpriteTelaCheia p={p} fechar={() => setFolhaAberta(false)} />
      )}
      <div className="flex flex-wrap justify-center gap-1.5" role="group"
        aria-label="Animações do sprite">
        {ANIMACOES_SPRITE.map((a) => {
          const ativa = tocando && animacao === a.id;
          return (
            <button key={a.id} type="button" aria-pressed={ativa}
              aria-label={ativa ? `Parar animação ${a.rotulo.toLowerCase()}` : `Tocar animação ${a.rotulo.toLowerCase()}`}
              onClick={() => escolher(a.id)}
              className={ativa ? btnPrimario : btnSecundario}>
              {ICONE_ANIMACAO[a.id]} {a.rotulo}{ativa ? " ■" : ""}
            </button>
          );
        })}
      </div>
      {primeiroCutIn(p) && (
        <CutInExibicao nomePersonagem={p.nome} nome={primeiroCutIn(p)!.nome}
          cutinUrl={primeiroCutIn(p)!.src} cutinPendente={false} />
      )}
    </section>
  );
}

function StatusTabBase({ p, abrirEfeito }: {
  p: Personagem; abrirEfeito: (efeitoId: string) => void;
}) {
  const proximo = xpProximoNivel(p);
  const inicio = xpInicioDoNivel(p.nivel);
  const faltam = Math.max(0, proximo - p.xp);
  const condicoes = p.condicoes.split(",").map((c) => c.trim()).filter(Boolean);
  const calculoEfeitos = calcularModificadores(p.efeitos.map((e) => ({
    catalogoId: e.catalogoId,
    nome: e.nome,
    categoria: e.categoria,
    modificadores: Object.keys(e.modificadores).length > 0
      ? e.modificadores
      : (efeitoDoCatalogo(e.catalogoId)?.modificadores ?? {}),
    pvTemporarios: e.pvTemporarios,
  })));
  const modDefesa = calculoEfeitos.totais.defesa ?? 0;
  const pv = estadoPV(p);
  const pm = estadoPM(p);
  const stats: { rotulo: string; valor: string; icone: string }[] = [
    {
      rotulo: modDefesa ? `Defesa (${mod(modDefesa)} de efeitos)` : "Defesa",
      valor: String(p.defesa + modDefesa),
      icone: "hud-defesa",
    },
    { rotulo: "Deslocamento", valor: p.deslocamento || "—", icone: "hud-deslocamento" },
    { rotulo: "Iniciativa", valor: mod(p.iniciativa), icone: "hud-iniciativa" },
    { rotulo: "Fortitude", valor: mod(p.fortitude), icone: "hud-fortitude" },
    { rotulo: "Reflexos", valor: mod(p.reflexos), icone: "hud-reflexos" },
    { rotulo: "Vontade", valor: mod(p.vontade), icone: "hud-vontade" },
  ];

  return (
    <div className="space-y-5">
      <VisualizadorSprite p={p} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Barra rotulo="Pontos de Vida" atual={p.pvAtual} max={p.pvMax} cor={pv.cor}
          selo={pv.rotulo} critico={pv.critico} icone={<IconePixel nome="hud-pv" size={20} />} />
        <Barra rotulo="Pontos de Mana" atual={p.pmAtual} max={p.pmMax} cor={pm.cor}
          selo={pm.rotulo} icone={<IconePixel nome="hud-pm" size={20} />} />
      </div>
      <div>
        <Barra rotulo={`Experiência — nível ${p.nivel}`} atual={p.xp} max={proximo} inicio={inicio} cor="#fea61e" icone={<IconePixel nome="hud-xp" size={20} />} />
        <p className="mt-1 text-sm text-[var(--dim)]">
          {faltam > 0
            ? `Faltam ${fmt(faltam)} XP para o nível ${p.nivel + 1} (nível atual começou em ${fmt(inicio)} XP).`
            : `XP suficiente para o nível ${p.nivel + 1}!`}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {stats.map((st) => (
          <div key={st.rotulo} className="linha-stat px-2 py-3 text-center">
            <div className="flex justify-center"><IconePixel nome={st.icone} size={26} /></div>
            <div className="font-grimorio mt-1 text-xl font-bold leading-none">{st.valor}</div>
            <div className="mt-1 text-xs font-medium text-[var(--dim)]">{st.rotulo}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <IconePixel nome="hud-dinheiro" size={22} /> {fmt(p.dinheiroTO)} TO
        </span>
        <span className="text-[var(--dim)]">·</span>
        {p.efeitos.length === 0 && condicoes.length === 0 ? (
          <span className="text-[var(--dim)]">Sem efeitos ativos</span>
        ) : p.efeitos.length > 0 ? (
          <>
            {p.efeitos.map((e) => (
              <span key={e.id}
                className={`inline-flex items-center gap-1.5 rounded-md border-2 border-[#07131c] px-2 py-0.5 text-sm font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.5)] ${e.novo ? "quadro-novo" : ""}`}
                style={{
                  background: e.categoria === "buff" ? "#1d7a43"
                    : e.categoria === "condicao" ? "#6d5bd0"
                    : e.categoria === "ambiente" ? "#14657d"
                    : "#a03d2a",
                }}>
                <IconePixel
                  nome={efeitoDoCatalogo(e.catalogoId)?.icone ?? iconeCondicaoPixel(e.nome)}
                  size={18} />
                {e.nome}
                {e.duracaoRestante !== null && (
                  <span className="text-xs font-bold opacity-90">
                    {e.duracaoRestante}{e.duracaoTipo === "dias" ? "d" : "r"}
                  </span>
                )}
              </span>
            ))}
            {calculoEfeitos.pvTemporarios > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-md border-2 border-[#07131c] bg-[#1d7a43] px-2 py-0.5 text-sm font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.5)]">
                <IconePixel nome="hud-pv" size={18} />
                {calculoEfeitos.pvTemporarios} PV temporários
              </span>
            )}
          </>
        ) : (
          condicoes.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5 rounded-md border-2 border-[#07131c] bg-[#6d5bd0] px-2 py-0.5 text-sm font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.5)]">
              <IconePixel nome={iconeCondicaoPixel(c)} size={18} /> {c}
            </span>
          ))
        )}
      </div>
      <EfeitosAtivosStatus p={p} abrirEfeito={abrirEfeito} />

      <p className="flex items-start gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm text-[var(--dim)]">
        <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
        <span>PV e PM mudam na história — o mestre registra dano, cura e descanso.
        XP, nível, Defesa, condições, efeitos e dinheiro também só mudam pelo que
        acontece na campanha: efeito nenhum se ativa pela tela, eles acontecem
        espontaneamente no jogo (a Wiki de Efeitos é só para consultar).</span>
      </p>
    </div>
  );
}
const StatusTab = memo(StatusTabBase);

function AtributosTabBase({ p }: { p: Personagem }) {
  const destaquePericias = useNovidadesVistas("pericia", p.pericias);
  const [busca, setBusca] = useState("");
  const buscaAdiada = normalizar(useDeferredValue(busca).trim());
  const pericias = p.pericias.filter((per) =>
    !buscaAdiada || normalizar(`${per.nome} ${per.atributo}`).includes(buscaAdiada));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {ATRIBUTOS.map((a) => (
          <div key={a.chave} className="linha-stat px-2 py-3 text-center">
            <div className="flex justify-center">
              <IconePixel nome={`atr-${a.chave}`} size={28} />
            </div>
            <div className="mt-1 text-xs font-bold tracking-widest text-[var(--leather)]">{a.sigla}</div>
            <div className="font-grimorio text-3xl font-bold leading-tight">{mod(p[a.chave])}</div>
            <div className="text-xs text-[var(--dim)]">{a.nome}</div>
          </div>
        ))}
      </div>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-grimorio text-xl font-bold">Perícias</h3>
          {p.pericias.length > 6 && (
            <label className="relative block w-full sm:w-56">
              <Search size={16} aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
              <input className="campo pl-8" aria-label="Buscar perícia" value={busca}
                onChange={(e) => setBusca(e.target.value)} placeholder="Buscar perícia…" />
            </label>
          )}
        </div>
        {p.pericias.length === 0 ? (
          <Vazio texto="Nenhuma perícia registrada ainda — perícias entram na criação ou pelo mestre na história." />
        ) : pericias.length === 0 ? (
          <Vazio texto={`Nenhuma perícia encontrada para “${busca}”.`} />
        ) : (
          <ul className="grid overflow-hidden rounded-xl border border-[var(--border)] sm:grid-cols-2">
            {pericias.map((per) => (
              <li key={per.id} className={`flex items-center gap-2 border-b border-[var(--border)] px-3 py-2.5 ${destaquePericias.has(per.id) ? "quadro-novo" : ""}`}>
                <span aria-hidden className={per.treinada ? "" : "opacity-30 grayscale"}>
                  <IconePixel nome="hud-estrela" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{per.nome}</span>
                  {destaquePericias.has(per.id) && <> <SeloNovo /></>}
                  {per.atributo && <span className="text-sm text-[var(--dim)]"> ({per.atributo})</span>}
                  {!per.treinada && <span className="text-sm text-[var(--dim)]"> · não treinada</span>}
                </span>
                <span className="font-grimorio text-lg font-bold tabular-nums">{mod(per.bonus)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--dim)]">
          <Lock size={14} aria-hidden /> Atributos e perícias mudam na criação,
          na subida de nível ou pelo mestre — aqui é só consulta.
        </p>
      </section>
    </div>
  );
}
const AtributosTab = memo(AtributosTabBase);

function HistoriaTabBase({ p, abrir }: { p: Personagem; abrir: AbrirModal }) {
  const secoes: { titulo: string; texto: string; icone: string }[] = [
    { titulo: "Sexo", texto: p.sexo, icone: "hud-companhia" },
    { titulo: "Aparência", texto: p.aparencia, icone: "cond-fantasma" },
    { titulo: "Personalidade", texto: p.personalidade, icone: "atr-carisma" },
    { titulo: "Vínculo", texto: p.vinculo, icone: "cond-coracao" },
    { titulo: "Objetivo", texto: p.objetivo, icone: "hud-companhia" },
    { titulo: "História", texto: p.historia, icone: "hud-historia" },
  ];
  const alguma = secoes.some((sec) => sec.texto.trim());
  return (
    <div className="grid items-start gap-3 xl:grid-cols-2">
      {!alguma && <Vazio texto="A história ainda não foi escrita nesta ficha." />}
      {secoes.filter((sec) => sec.texto.trim()).map((sec) => (
        <details key={sec.titulo} open
          className="border-l-2 border-[rgba(109,91,208,0.7)] xl:last:col-span-2 bg-[linear-gradient(90deg,rgba(109,91,208,0.22),rgba(20,48,63,0.3)_75%,transparent)] px-4 py-3">
          <summary className="font-grimorio flex cursor-pointer items-center gap-2 text-xl font-bold text-[var(--leather)]">
            <IconePixel nome={sec.icone} size={24} /> {sec.titulo}
          </summary>
          <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">{sec.texto}</p>
        </details>
      ))}
      <button type="button" className={btnSecundario}
        onClick={() => abrir({ kind: "personagem", papel: p.papel, personagem: p })}>
        <Pencil size={16} /> Editar história e aparência
      </button>
    </div>
  );
}
const HistoriaTab = memo(HistoriaTabBase);

// ---------- Inventário (visual da referência) ----------
// Grade de espaços quadrados com abas de bolsa à esquerda e o "boneco" do
// personagem à direita, com os espaços de equipamento ao redor do corpo
// ligados por linhas e dois espaços de relíquias. Item equipado sai da grade
// e aparece no boneco; tocar num item abre o detalhe com equipar/desequipar,
// usar, editar e remover, sempre pelas ações que já existem.

type BolsaId = "mochila" | "armas" | "consumiveis" | "tesouros";
const BOLSAS: { id: BolsaId; rotulo: string; icone: string; categorias: Item["categoria"][] | null }[] = [
  { id: "mochila", rotulo: "Mochila", icone: "mochila", categorias: null },
  { id: "armas", rotulo: "Armas e Armaduras", icone: "hab-combate", categorias: ["arma", "armadura", "escudo"] },
  { id: "consumiveis", rotulo: "Consumíveis", icone: "frasco-vermelho", categorias: ["consumivel"] },
  { id: "tesouros", rotulo: "Tesouros", icone: "gema", categorias: ["tesouro"] },
];

type SlotEquipId =
  | "reliquia1" | "reliquia2" | "elmo" | "amuleto" | "armadura" | "luvas"
  | "anel1" | "anel2" | "cinto" | "principal" | "secundaria" | "botas";
type SlotEquipDef = {
  id: SlotEquipId; rotulo: string; rotuloCurto?: string; x: number; y: number;
  ancoraX: number; ancoraY: number; icone: (size: number) => ReactNode;
};
const SLOTS_EQUIPAMENTO: SlotEquipDef[] = [
  { id: "reliquia1", rotulo: "Relíquia", x: 11, y: 9, ancoraX: 37, ancoraY: 22, icone: (s) => <IconePixel nome="gema" size={s} /> },
  { id: "reliquia2", rotulo: "Relíquia", x: 11, y: 25, ancoraX: 39, ancoraY: 36, icone: (s) => <IconePixel nome="hud-estrela" size={s} /> },
  { id: "elmo", rotulo: "Cabeça", x: 50, y: 8, ancoraX: 50, ancoraY: 15, icone: (s) => <IconePixel nome="elmo" size={s} /> },
  { id: "amuleto", rotulo: "Pescoço", x: 89, y: 9, ancoraX: 63, ancoraY: 22, icone: (s) => <IconePixel nome="medalhao" size={s} /> },
  { id: "armadura", rotulo: "Armadura", x: 50, y: 28, ancoraX: 50, ancoraY: 28, icone: (s) => <IconePixel nome="brunea" size={s} /> },
  { id: "luvas", rotulo: "Luvas", x: 11, y: 46, ancoraX: 34, ancoraY: 52, icone: (s) => <IconePixel nome="luva" size={s} /> },
  { id: "anel1", rotulo: "Anel", x: 89, y: 34, ancoraX: 66, ancoraY: 46, icone: (s) => <IconePixel nome="anel" size={s} /> },
  { id: "anel2", rotulo: "Anel", x: 89, y: 51, ancoraX: 66, ancoraY: 54, icone: (s) => <IconePixel nome="anel-prata" size={s} /> },
  { id: "cinto", rotulo: "Cinto", x: 50, y: 49, ancoraX: 50, ancoraY: 49, icone: (s) => <IconePixel nome="bandoleira" size={s} /> },
  { id: "principal", rotulo: "Mão principal", rotuloCurto: "1ª mão", x: 13, y: 75, ancoraX: 35, ancoraY: 67, icone: (s) => <IconePixel nome="espada-longa" size={s} /> },
  { id: "secundaria", rotulo: "Mão secundária", rotuloCurto: "2ª mão", x: 87, y: 75, ancoraX: 65, ancoraY: 67, icone: (s) => <IconePixel nome="escudo-leve" size={s} /> },
  { id: "botas", rotulo: "Botas", x: 50, y: 91, ancoraX: 50, ancoraY: 83, icone: (s) => <IconePixel nome="botas" size={s} /> },
];

function iconeItem(item: Pick<Item, "nome" | "categoria">, size: number): ReactNode {
  const nome = normalizar(item.nome);
  const pixel = (n: string) => <IconePixel nome={n} size={size} />;
  if (/(arco|besta|funda)/.test(nome)) return pixel("arco-curto");
  if (/(machado|martelo|marreta|picareta)/.test(nome)) return pixel("machado-batalha");
  if (/(elmo|capacete|coroa|tiara|capuz|chapeu)/.test(nome)) return pixel("elmo");
  if (/(amuleto|colar|pingente|medalhao)/.test(nome)) return pixel("medalhao");
  if (/(luva|manopla)/.test(nome)) return pixel("luva");
  if (/(bota|sandalia|sapato)/.test(nome)) return pixel("botas");
  if (/(anel|alianca)/.test(nome)) return pixel("anel");
  if (/(chave)/.test(nome)) return pixel("chave");
  if (/(mochila|bolsa|saco)/.test(nome)) return pixel("mochila");
  if (/(pergaminho|livro|grimorio|mapa)/.test(nome)) return pixel("pergaminho");
  switch (item.categoria) {
    case "arma": return pixel("espada-longa");
    case "armadura": return pixel("brunea");
    case "escudo": return pixel("escudo-leve");
    case "consumivel": return pixel("frasco-vermelho");
    case "tesouro": return pixel("gema");
    default: return pixel("saco");
  }
}

// Ícone pixel-art do item, recortado das folhas de sprites do jogador e
// condizente com o tipo (espada com espada, poção com frasco, cada
// armadura com a sua). Item criado à mão sem tipo reconhecível usa o
// ícone pixel da categoria.
function ImagemItem({ item, size, className = "" }: {
  item: Pick<Item, "nome" | "categoria">; size: number; className?: string;
}) {
  const imagem = imagemDoItem(item.nome);
  if (!imagem) return <>{iconeItem(item, size)}</>;
  return <IconeItem sprite={imagem} size={size} className={className} />;
}

function itemMagico(item: Item): boolean {
  return /(magic|reliquia|lendari|artefato|encantad|\+\d)/.test(
    normalizar(`${item.nome} ${item.descricao}`),
  );
}

function slotPreferido(item: Item): SlotEquipId {
  const nome = normalizar(item.nome);
  if (/(elmo|capacete|coroa|tiara|capuz|chapeu|gorro|bandana|enfeite)/.test(nome)) return "elmo";
  if (/(amuleto|colar|pingente|medalhao|simbolo sagrado|patua|emblema)/.test(nome)) return "amuleto";
  if (/(luva|manopla|bracelete|braceleira)/.test(nome)) return "luvas";
  if (/(cinto|faixa|bandoleira)/.test(nome)) return "cinto";
  if (/(bota|sandalia|sapato)/.test(nome)) return "botas";
  if (/(anel|alianca)/.test(nome)) return "anel1";
  if (/(capa|manto|robe|traje|veste|camisa|tunica|tabardo|casaco|andrajos|farrapos|habito)/.test(nome)) return "armadura";
  if (/(cajado|bordao|varinha|cetro|orbe|bolsa de po|dedo de ente|costela)/.test(nome)) return "principal";
  if (item.categoria === "armadura") return "armadura";
  if (item.categoria === "escudo") return "secundaria";
  if (item.categoria === "arma") return "principal";
  if (item.categoria === "consumivel") return "cinto";
  return "reliquia1";
}

function atribuirEquipados(itens: Item[]): {
  porSlot: Map<SlotEquipId, Item>;
  slotDoItem: Map<number, SlotEquipDef>;
  excedentes: Item[];
} {
  const porSlot = new Map<SlotEquipId, Item>();
  const slotDoItem = new Map<number, SlotEquipDef>();
  const excedentes: Item[] = [];
  const defPorId = new Map(SLOTS_EQUIPAMENTO.map((s) => [s.id, s]));
  for (const item of itens.filter((i) => i.equipado)) {
    const preferido = slotPreferido(item);
    const alternativas: SlotEquipId[] = [
      preferido,
      ...(preferido === "principal" ? ["secundaria" as const] : []),
      ...(preferido === "secundaria" ? ["principal" as const] : []),
      ...(preferido === "anel1" ? ["anel2" as const] : []),
      "reliquia1", "reliquia2",
    ];
    const livre = alternativas.find((id) => !porSlot.has(id));
    if (livre) {
      porSlot.set(livre, item);
      const def = defPorId.get(livre);
      if (def) slotDoItem.set(item.id, def);
    } else {
      excedentes.push(item);
    }
  }
  return { porSlot, slotDoItem, excedentes };
}

function DetalheItemInventario({ item, slot, acao, onClose, onWiki, itensLivro, abrirEfeito }: {
  item: Item;
  slot?: SlotEquipDef;
  acao: Acao;
  onClose: () => void;
  onWiki: (nome: string) => void;
  itensLivro?: ItemLivro[];
  abrirEfeito: (efeitoId: string) => void;
}) {
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false);
  const btnDourado =
    "inline-flex items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-3 py-2 font-semibold text-[#eafcff] shadow-[inset_0_1px_0_rgba(255,240,200,0.35)]";
  const btnEscuro =
    "inline-flex items-center justify-center gap-1.5 rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-3 py-2 font-medium text-[#cfe9ef]";
  const livro = buscarItemLivro(item.nome, itensLivro);
  const dados: { rotulo: string; valor: string }[] = [
    { rotulo: "Categoria", valor: ROTULO_CATEGORIA_ITEM[item.categoria] },
    { rotulo: "Quantidade", valor: String(item.quantidade) },
    { rotulo: "Onde está", valor: item.equipado ? `Equipado${slot ? ` · ${slot.rotulo}` : ""}` : "Na mochila" },
    ...(livro?.proficiencia ? [{ rotulo: "Proficiência", valor: livro.proficiencia }] : []),
    ...(livro?.empunhadura ? [{ rotulo: "Empunhadura", valor: livro.empunhadura }] : []),
    ...(item.dano || livro?.dano ? [{ rotulo: "Dano", valor: item.dano || livro?.dano || "" }] : []),
    ...(item.critico || livro?.critico ? [{ rotulo: "Crítico", valor: item.critico || livro?.critico || "" }] : []),
    ...(item.alcance || livro?.alcance ? [{ rotulo: "Alcance", valor: item.alcance || livro?.alcance || "" }] : []),
    ...(livro?.tipoDano ? [{ rotulo: "Tipo de dano", valor: livro.tipoDano }] : []),
    ...(livro?.defesa != null ? [{ rotulo: "Bônus na Defesa", valor: `+${livro.defesa}` }] : []),
    ...(livro?.penalidade != null ? [{ rotulo: "Penalidade de armadura", valor: String(livro.penalidade) }] : []),
    { rotulo: "Espaços (cada)", valor: fmt(item.peso) },
    { rotulo: "Espaços (total)", valor: fmt(item.peso * item.quantidade) },
    {
      rotulo: "Valor (cada)",
      valor: item.valorTO > 0 ? `${formatarPrecoT(item.valorTO * 10)} · ${fmt(item.valorTO)} TO` : "—",
    },
    {
      rotulo: "Valor total",
      valor: item.valorTO > 0
        ? `${formatarPrecoT(item.valorTO * 10 * item.quantidade)} · ${fmt(item.valorTO * item.quantidade)} TO`
        : "—",
    },
    ...(livro ? [{ rotulo: "Fonte", valor: `Livro Básico, p. ${livro.pagina}` }] : []),
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label={`Detalhe de ${item.nome}`}>
      <div className="inventario-fantasia inventario-holo max-h-[92dvh] w-full max-w-lg overflow-y-auto sm:max-w-xl rounded-t-2xl p-5 pb-safe sm:rounded-2xl">
        <div className="flex items-start gap-4">
          <div className={`slot-inventario flex h-20 w-20 shrink-0 items-center justify-center rounded-md text-[#7fe3f2] ${itemMagico(item) ? "slot-magico" : ""}`}>
            <ImagemItem item={item} size={76} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-grimorio text-2xl font-bold leading-tight text-[#eafcff]">{item.nome}</h3>
            <p className="mt-1 text-sm text-[#8fc6d4]">
              {ROTULO_CATEGORIA_ITEM[item.categoria]}
              {item.quantidade > 1 && <> · ×{item.quantidade}</>}
              {itemMagico(item) && <> · mágico</>}
              {item.equipado && <> · equipado</>}
            </p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef]"
            aria-label="Fechar detalhe do item" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2">
          {dados.map((d) => (
            <div key={d.rotulo} className="painel-inventario rounded-md px-3 py-2">
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#35d0e6]">{d.rotulo}</dt>
              <dd className="mt-0.5 font-semibold text-[#eafcff]">{d.valor}</dd>
            </div>
          ))}
        </dl>
        {(item.descricao || livro) && (
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-[#cfe9ef]">
            {item.descricao || (livro ? descricaoItemLivro(livro) : "")}
          </p>
        )}
        <EfeitosLigados fonteTipo="item" nome={item.nome} detalhado
          descricao={`${item.descricao} ${livro ? descricaoItemLivro(livro) : ""} ${livro?.propriedades ?? ""}`}
          abrirEfeito={(efeitoId) => { onClose(); abrirEfeito(efeitoId); }} />
        {confirmandoDescarte ? (
          <div className="mt-5 rounded-md border border-[#35d0e6]/70 bg-black/35 p-3">
            <p className="font-medium text-[#eafcff]">
              Descartar um <strong>{item.nome}</strong> sem receber nada?
              O descarte fica registrado e o item sai do inventário.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className={btnDourado}
                aria-label={`Confirmar descarte de um ${item.nome}`}
                onClick={() => {
                  onClose();
                  acao(async () => { await api.descartarItem({ id: item.id, quantidade: 1 }); });
                }}>
                Confirmar descarte
              </button>
              <button type="button" className={btnEscuro}
                aria-label="Cancelar descarte"
                onClick={() => setConfirmandoDescarte(false)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" className={btnDourado}
              aria-label={`${item.equipado ? "Desequipar" : "Equipar"} ${item.nome}`}
              onClick={() => acao(async () => { await api.atualizarItem({ id: item.id, equipado: !item.equipado }); })}>
              {item.equipado ? "Desequipar" : "Equipar"}
            </button>
            {item.categoria === "consumivel" ? (
              <button type="button" className={btnEscuro} aria-label={`Usar um ${item.nome}`}
                onClick={() => acao(async () => { await api.removerItem({ id: item.id, quantidade: 1 }); })}>
                <Minus size={15} /> Usar um
              </button>
            ) : (
              <button type="button" className={btnEscuro} aria-label={`Ver ${item.nome} na Wiki de Itens`}
                onClick={() => { onClose(); onWiki(item.nome); }}>
                <IconePixel nome="hud-wiki" size={18} /> Ver na Wiki
              </button>
            )}
            <span className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#5f93a6]/40 bg-black/25 px-3 py-2 text-center text-sm text-[#8fc6d4]">
              <Lock size={14} aria-hidden /> Vender só na Loja, diante de um mercador
            </span>
            <button type="button" className={btnEscuro} aria-label={`Descartar um ${item.nome}`}
              onClick={() => setConfirmandoDescarte(true)}>
              <Trash2 size={15} /> Descartar um
            </button>
          </div>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-sm text-[#8fc6d4]">
          <Lock size={14} aria-hidden /> Nome, dano, preço e quantidade não são editáveis:
          item novo ou corrigido entra pelo mestre na história.
        </p>
      </div>
    </div>
  );
}

// Arte vitruviana do boneco de equipamentos. Nunca pode ficar em
// branco na tela do jogador: contêiner com tamanho próprio (não
// depende da imagem carregar para ter largura), elemento novo a cada
// URL nova (não reaproveita um <img> que já falhou), uma nova
// tentativa automática se o blob falhar ao carregar e, se falhar de
// novo, o boneco genérico no lugar — nunca um espaço vazio. A
// máscara que funde as bordas no painel fica em .arte-vitruviana-img
// (theme.css), com o prefixo -webkit- para o Safari/WebKit.
function ArteVitruvianaInventario({ p }: { p: Personagem }) {
  const url = p.vitruvianoUrl;
  // etapa: 0 = primeira carga, 1 = nova tentativa, 2 = boneco genérico.
  const [falha, setFalha] = useState<{ url: string; etapa: number } | null>(null);
  const etapa = url && falha?.url === url ? falha.etapa : 0;
  const mostrarGenerico = !url || etapa >= 2;
  const src = mostrarGenerico ? bonecoVitruvianoUrl : url;
  const aoFalhar = () => {
    if (url && !mostrarGenerico) setFalha({ url, etapa: etapa + 1 });
  };
  return (
    <span aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 aspect-square h-[98%] -translate-x-1/2 -translate-y-1/2 select-none">
      <img key={`${src}-${etapa}`} src={src}
        alt={mostrarGenerico ? "" : `Arte vitruviana de ${p.nome}`}
        draggable={false} loading="eager" decoding="async"
        onError={aoFalhar}
        onLoad={(e) => { if (e.currentTarget.naturalWidth === 0) aoFalhar(); }}
        className="arte-vitruviana-img h-full w-full object-contain opacity-95" />
      {!mostrarGenerico && p.vitruvianoMosaico && (
        // Logo abaixo do espaço do cinto (que cobre a cintura no
        // centro), para o mosaico ficar visível sobre a área
        // íntima em vez de escondido atrás do botão do slot.
        // Legado das artes antigas 100% nuas; arte nova é seminua
        // com panos cobrindo as partes e nunca leva mosaico.
        <span className="mosaico-vitruviano absolute left-1/2 top-[59.5%] z-[5] h-[7.5%] w-[15%] -translate-x-1/2 -translate-y-1/2 rounded-[3px]" />
      )}
    </span>
  );
}

function InventarioTabBase({ p, acao, abrirWiki, abrirEfeito }: {
  p: Personagem; acao: Acao; abrirWiki: (nome?: string) => void;
  abrirEfeito: (efeitoId: string) => void;
}) {
  const destaqueItens = useNovidadesVistas("item", p.itens);
  const catalogoItens = useItensCatalogo();
  const [bolsa, setBolsa] = useState<BolsaId>("mochila");
  const [itemSelecionadoId, setItemSelecionadoId] = useState<number | null>(null);
  const [slotVazio, setSlotVazio] = useState<SlotEquipDef | null>(null);

  const espacosOcupados = p.itens.reduce((s, i) => s + i.peso * i.quantidade, 0);
  const valorTotal = p.itens.reduce((s, i) => s + i.valorTO * i.quantidade, 0);
  const bonusMochila = p.itens.some(
    (i) => i.equipado && normalizar(nomeBaseItem(i.nome)) === "mochila de aventureiro",
  ) ? 2 : 0;
  const limiteCarga = Math.max(1, 10 + (p.forca >= 0 ? 2 * p.forca : p.forca) + bonusMochila);
  const pctCarga = Math.min(100, (espacosOcupados / limiteCarga) * 100);
  const { porSlot, slotDoItem, excedentes } = useMemo(() => atribuirEquipados(p.itens), [p.itens]);

  const naMochila = p.itens.filter((i) => !i.equipado);
  const bolsaAtual = BOLSAS.find((b) => b.id === bolsa) ?? BOLSAS[0];
  const filtrados = bolsaAtual?.categorias
    ? naMochila.filter((i) => bolsaAtual.categorias?.includes(i.categoria))
    : naMochila;
  const totalEspacos = Math.max(45, Math.ceil((filtrados.length + 1) / 7) * 7);
  const itemSelecionado = p.itens.find((i) => i.id === itemSelecionadoId);

  const stats: { rotulo: string; valor: string; detalhe: string; icone: ReactNode }[] = [
    { rotulo: "Dinheiro", valor: `${fmt(p.dinheiroTO)} TO`, detalhe: "tibares de ouro", icone: <IconePixel nome="hud-dinheiro" size={22} /> },
    {
      rotulo: "Carga", valor: `${fmt(espacosOcupados)} / ${limiteCarga}`,
      detalhe: espacosOcupados > limiteCarga
        ? "sobrecarregado: penalidade –5 e deslocamento –3 m"
        : `espaços (10 + 2×FOR${bonusMochila ? " + mochila" : ""})`,
      icone: <IconePixel nome="mochila" size={22} />,
    },
    { rotulo: "Espaços ocupados", valor: fmt(espacosOcupados), detalhe: "com o equipado", icone: <IconePixel nome="bau" size={22} /> },
    {
      rotulo: "Valor dos itens", valor: `${fmt(valorTotal)} TO`,
      detalhe: `${formatarPrecoT(valorTotal * 10)} · ${p.itens.length} ${p.itens.length === 1 ? "item" : "itens"}`,
      icone: <IconePixel nome="gema" size={22} />,
    },
  ];

  return (
    <div className="inventario-fantasia inventario-holo relative overflow-hidden rounded-2xl p-2.5 sm:p-5">

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-grimorio flex items-center gap-2 text-2xl font-bold uppercase tracking-[0.18em] text-[#eafcff]">
          <IconePixel nome="hud-inventario" size={30} /> Inventário
        </h3>
        <button type="button"
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-3 py-2 font-semibold text-[#eafcff] shadow-[inset_0_1px_0_rgba(255,240,200,0.35)]"
          onClick={() => abrirWiki()}>
          <IconePixel nome="hud-wiki" size={20} /> Wiki de Itens
        </button>
      </div>

      <p className="relative mt-2 flex items-start gap-1.5 text-sm text-[#8fc6d4]">
        <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
        <span>Inventário travado: aqui só entra o que foi escolhido na criação, o que você
        comprar na Loja diante de um mercador presente ou o que o mestre entregar na
        história (saque, recompensa ou fabricação). A Wiki é só consulta para planejar
        a build — nada se compra por ela.</span>
      </p>

      <div className="relative mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.rotulo} className="painel-inventario rounded-md px-3 py-2.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[#7fe3f2]">
              {s.icone}
              <span className="text-xs font-bold uppercase tracking-wider">{s.rotulo}</span>
            </div>
            <div className="font-grimorio mt-1 text-xl font-bold leading-none text-[#eafcff]">{s.valor}</div>
            <div className="mt-1 text-xs text-[#8fc6d4]">{s.detalhe}</div>
            {s.rotulo === "Carga" && (
              <div className="relative mt-2 h-3 overflow-hidden rounded-[4px] border-2 border-[#07131c] bg-[#0a1a26]">
                <div className="h-full transition-[width] duration-300"
                  style={{
                    width: `${pctCarga}%`,
                    background: espacosOcupados > limiteCarga
                      ? "repeating-linear-gradient(90deg, transparent 0 9px, rgba(7,19,28,0.35) 9px 11px), linear-gradient(180deg,#ff5545,#c4554d)"
                      : "repeating-linear-gradient(90deg, transparent 0 9px, rgba(7,19,28,0.35) 9px 11px), linear-gradient(180deg,#24ade3,#1b8fd6)",
                  }} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="relative mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(330px,0.88fr)] xl:grid-cols-[minmax(0,1.3fr)_minmax(360px,0.7fr)]">
        {/* Boneco de equipamentos (acima da grade no celular) */}
        <section aria-label="Equipamentos do personagem"
          className="painel-inventario order-1 overflow-hidden rounded-lg lg:order-2">
          <div className="relative h-[470px] sm:h-[580px] lg:h-[640px]">
            <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {SLOTS_EQUIPAMENTO.map((slot) => (
                <line key={slot.id} x1={slot.x} y1={slot.y} x2={slot.ancoraX} y2={slot.ancoraY}
                  stroke={porSlot.has(slot.id) ? "#7fe3f2" : "#2a6d84"}
                  strokeWidth={porSlot.has(slot.id) ? 1.6 : 1}
                  strokeOpacity={porSlot.has(slot.id) ? 0.85 : 0.45}
                  vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {/* Boneco de equipamentos: arte vitruviana PERSONALIZADA deste
                personagem (ele mesmo imitando O Homem Vitruviano, SEMINU
                apenas com panos de tecido cobrindo as partes íntimas,
                resto do corpo visível, no círculo e quadrado; gerada
                automaticamente assim que o personagem é salvo/criado).
                Enquanto a arte dele gera — ou atualiza seguindo uma foto
                nova — aparece o boneco genérico; a arte antiga fica
                visível até a nova entrar. Arte fora do estilo Record of
                Lodoss War (ou que apareceu em branco na tela) volta a
                ficar pendente e é refeita nesse estilo, sem sumir da
                tela. O mosaico é só legado das artes antigas do padrão
                100% nu (vitruvianoMosaico); arte nova é seminua com
                panos e nunca leva mosaico. Os espaços de equipamento
                sobre a arte ficam transparentes. */}
            <ArteVitruvianaInventario p={p} />
            <span className="font-grimorio absolute left-2 top-[34%] text-[10px] font-bold uppercase tracking-[0.14em] text-[#7fe3f2]">
              Relíquias
            </span>
            {SLOTS_EQUIPAMENTO.map((slot) => {
              const item = porSlot.get(slot.id);
              return (
                <button key={slot.id} type="button"
                  className={`slot-inventario slot-sobre-vitruviano absolute flex h-[58px] w-[58px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-md sm:h-16 sm:w-16 ${item && itemMagico(item) ? "slot-magico" : ""} ${item && destaqueItens.has(item.id) ? "quadro-novo" : ""}`}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  aria-label={item
                    ? `${slot.rotulo}: ${item.nome}${destaqueItens.has(item.id) ? ", item novo" : ""}${item.quantidade > 1 ? `, quantidade ${item.quantidade}` : ""}. Ver detalhe`
                    : `${slot.rotulo}: espaço vazio`}
                  onClick={() => (item ? setItemSelecionadoId(item.id) : setSlotVazio(slot))}>
                  <span className={item ? "text-[#35d0e6]" : "text-[#2a6d84]/70"}>
                    {item ? <ImagemItem item={item} size={44} /> : slot.icone(26)}
                  </span>
                  <span className="mt-0.5 max-w-full truncate px-0.5 text-[9px] font-bold uppercase tracking-wide text-[#8fc6d4]">
                    {slot.rotuloCurto ?? slot.rotulo}
                  </span>
                  {item && item.quantidade > 1 && (
                    <span className="absolute -right-1.5 -top-1.5 rounded-full border border-[#35d0e6] bg-[#12303f] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#eafcff]">
                      ×{item.quantidade}
                    </span>
                  )}
                  {item && destaqueItens.has(item.id) && (
                    <SeloNovo className="absolute -left-1.5 -top-1.5" />
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#5f93a6]/50 bg-black/35 px-3 py-2">
            <span className="font-grimorio min-w-0 break-words text-sm font-bold uppercase leading-tight tracking-wide text-[#eafcff]">
              {p.nome}
            </span>
            <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-[#8fc6d4]">
              {[p.classe, `Nv ${p.nivel}`].filter(Boolean).join(" · ")}
            </span>
          </div>
          {excedentes.length > 0 && (
            <div className="border-t border-[#5f93a6]/40 px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#35d0e6]">Também equipado</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {excedentes.map((item) => (
                  <button key={item.id} type="button"
                    className={`inline-flex items-center gap-1.5 rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-2.5 py-1.5 text-sm font-medium text-[#cfe9ef] ${destaqueItens.has(item.id) ? "quadro-novo" : ""}`}
                    aria-label={`Ver detalhe de ${item.nome}, também equipado${destaqueItens.has(item.id) ? ", item novo" : ""}`}
                    onClick={() => setItemSelecionadoId(item.id)}>
                    <ImagemItem item={item} size={28} /> {item.nome}
                    {destaqueItens.has(item.id) && <SeloNovo />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Grade da mochila com abas de bolsa */}
        <section aria-label="Mochila" className="painel-inventario order-2 rounded-lg p-2 sm:p-3 lg:order-1">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h4 className="font-grimorio text-lg font-bold uppercase tracking-[0.18em] text-[#eafcff]">
              {bolsaAtual?.rotulo}
            </h4>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8fc6d4]">
              {filtrados.length} {filtrados.length === 1 ? "item" : "itens"} · equipados no boneco
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-7 xl:grid-cols-9">
            {filtrados.map((item) => (
              <button key={item.id} type="button"
                className={`slot-inventario relative aspect-square rounded-[4px] ${itemMagico(item) ? "slot-magico" : ""} ${destaqueItens.has(item.id) ? "quadro-novo" : ""}`}
                aria-label={`${item.nome}, ${ROTULO_CATEGORIA_ITEM[item.categoria]}${destaqueItens.has(item.id) ? ", item novo" : ""}${item.quantidade > 1 ? `, quantidade ${item.quantidade}` : ""}. Ver detalhe`}
                onClick={() => setItemSelecionadoId(item.id)}>
                <span className="absolute inset-0 flex items-center justify-center pb-5 text-[#35d0e6]">
                  <ImagemItem item={item} size={54} className="max-h-[82%] max-w-[94%]" />
                </span>
                <span className="absolute inset-x-0.5 bottom-0.5 line-clamp-2 text-center text-[8px] font-semibold leading-[1.05] text-[#cfe9ef]">
                  {item.nome}
                </span>
                {item.quantidade > 1 && (
                  <span className="absolute right-0.5 top-0.5 rounded-full border border-[#35d0e6] bg-[#12303f] px-1 py-px text-[10px] font-bold leading-none text-[#eafcff]">
                    ×{item.quantidade}
                  </span>
                )}
                {itemMagico(item) && (
                  <IconePixel nome="hud-estrela" size={14} className="absolute left-0.5 top-0.5" />
                )}
                {destaqueItens.has(item.id) && (
                  <SeloNovo className="absolute left-1/2 top-0.5 -translate-x-1/2" />
                )}
              </button>
            ))}
            {Array.from({ length: totalEspacos - filtrados.length }, (_, i) => (
              <div key={`vazio-${i}`} aria-hidden className={`slot-inventario slot-vazio aspect-square rounded-[4px] opacity-70 ${totalEspacos === 45 && filtrados.length + i >= 42 ? "sm:max-xl:hidden" : ""}`} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-4" role="tablist" aria-label="Bolsas do inventário">
            {BOLSAS.map((b) => {
              const quantidade = b.categorias
                ? naMochila.filter((i) => b.categorias?.includes(i.categoria)).length
                : naMochila.length;
              return (
                <button key={b.id} type="button" role="tab" aria-selected={bolsa === b.id}
                  className="aba-bolsa min-w-0 px-1 py-2 text-center first:rounded-l-md last:rounded-r-md"
                  aria-label={`Bolsa ${b.rotulo}, ${quantidade} ${quantidade === 1 ? "item" : "itens"}`}
                  onClick={() => setBolsa(b.id)}>
                  <span className="flex justify-center"><IconePixel nome={b.icone} size={22} /></span>
                  <span className="font-grimorio block text-[10px] font-bold uppercase leading-tight tracking-normal sm:text-xs">
                    {b.rotulo}
                  </span>
                  <span className="block text-[10px] font-semibold opacity-80">{quantidade}</span>
                </button>
              );
            })}
          </div>
          {p.itens.length === 0 && (
            <p className="mt-3 text-center text-sm text-[#8fc6d4]">
              Mochila vazia por enquanto. Item novo entra na criação, comprando na Loja diante de um mercador presente ou pelo mestre na história — a Wiki serve só para planejar o próximo.
            </p>
          )}
        </section>
      </div>

      {(p.desejos.length > 0 || p.movimentacoesItens.length > 0) && (
        <div className="relative mt-4 grid gap-3 lg:grid-cols-2">
          {p.desejos.length > 0 && (
            <section aria-label="Itens planejados na Wiki" className="painel-inventario rounded-lg p-3">
              <h4 className="font-grimorio flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#eafcff]">
                <IconePixel nome="hud-estrela" size={20} /> Planejados na Wiki
              </h4>
              <p className="mt-1 text-sm text-[#8fc6d4]">
                Lista de desejos para a build — ainda não estão no inventário.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.desejos.map((nome) => (
                  <button key={nome} type="button"
                    className="rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-2.5 py-1.5 text-sm font-medium text-[#cfe9ef]"
                    aria-label={`Ver item planejado ${nome} na Wiki`}
                    onClick={() => abrirWiki(nome)}>
                    <IconePixel nome="hud-estrela" size={16} /> {nome}
                  </button>
                ))}
              </div>
            </section>
          )}
          {p.movimentacoesItens.length > 0 && (
            <section aria-label="Registro de compras, vendas e descartes" className="painel-inventario rounded-lg p-3">
              <h4 className="font-grimorio font-bold uppercase tracking-wider text-[#eafcff]">
                Registro de compras e saídas
              </h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#cfe9ef]">
                {p.movimentacoesItens.slice(0, 8).map((m) => (
                  <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span>
                      {m.tipo === "compra" ? "Comprou" : m.tipo === "venda" ? "Vendeu" : "Descartou"} {m.itemNome}
                      {m.quantidade > 1 ? ` ×${m.quantidade}` : ""}
                    </span>
                    <span className="text-[#8fc6d4]">
                      {m.tipo === "venda" ? `+${fmt(m.valorTO)} TO · ` : m.tipo === "compra" ? `-${fmt(m.valorTO)} TO · ` : ""}
                      {new Date(m.criadoEm).toLocaleDateString("pt-BR")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {itemSelecionado && (
        <DetalheItemInventario
          key={itemSelecionado.id}
          item={itemSelecionado}
          slot={slotDoItem.get(itemSelecionado.id)}
          acao={acao}
          onClose={() => setItemSelecionadoId(null)}
          onWiki={abrirWiki}
          itensLivro={catalogoItens.dados?.itensLivro}
          abrirEfeito={abrirEfeito}
        />
      )}
      {slotVazio && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label={`Espaço vazio: ${slotVazio.rotulo}`}>
          <div className="inventario-fantasia inventario-holo w-full max-w-sm rounded-t-2xl p-5 pb-safe text-center sm:rounded-2xl">
            <div className="slot-inventario mx-auto flex h-20 w-20 items-center justify-center rounded-md text-[#2a6d84]">
              {slotVazio.icone(38)}
            </div>
            <h3 className="font-grimorio mt-3 text-2xl font-bold text-[#eafcff]">{slotVazio.rotulo}</h3>
            <p className="mt-1 text-sm text-[#8fc6d4]">
              Espaço vazio. Equipe um item que já está na mochila, planeje o próximo na Wiki
              ou consiga um na história com o mestre.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-3 py-2 font-semibold text-[#eafcff]"
                onClick={() => { setSlotVazio(null); abrirWiki(); }}>
                <IconePixel nome="hud-wiki" size={20} /> Planejar na Wiki
              </button>
              <button type="button"
                className="inline-flex items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-3 py-2 font-medium text-[#cfe9ef]"
                onClick={() => setSlotVazio(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
const InventarioTab = memo(InventarioTabBase);

// ---------- Loja do mercador presente ----------
// Nada de comprar pela Wiki: a Wiki de Itens é só consulta. Comprar e
// vender só aqui, e a aba fica bloqueada por padrão — desbloqueia
// apenas na presença de mercadores, lojas, feiras, ferreiros,
// alquimistas etc. na cena (o mestre abre/fecha pelo que acontece na
// história) e volta a bloquear ao sair. O estoque é próprio de cada
// mercador e desconhecido de antemão: o jogador só descobre o que tem
// ao entrar, quantidades são limitadas, pode esgotar e muda entre
// visitas e mercadores.

const ROTULO_RARIDADE: Record<ItemEstoque["raridade"], string> = {
  comum: "Comum", incomum: "Incomum", raro: "Raro", muito_raro: "Muito raro",
};
const COR_RARIDADE: Record<ItemEstoque["raridade"], string> = {
  comum: "bg-[#2a4a5a] text-[#cfe9ef]",
  incomum: "bg-[#2f6b4f] text-white",
  raro: "bg-[#5b3a8a] text-white",
  muito_raro: "bg-[#b8860b] text-[#24313a]",
};
const ROTULO_TAMANHO_LUGAR: Record<Loja["tamanho"], string> = {
  aldeia: "aldeia", vila: "vila", cidade: "cidade", metropole: "metrópole",
};

function LojaTabBase({ p, loja, abrirWiki, abrirEfeito }: {
  p: Personagem; loja: Painel["loja"]; abrirWiki: (nome?: string) => void;
  abrirEfeito?: (efeitoId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [quantidades, setQuantidades] = useState<Record<number, number>>({});
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null);
  const [pendente, setPendente] = useState<string | null>(null);
  // Detalhe completo do item da prateleira (toque no item) e arte do
  // mercante ampliada em tela cheia (toque na arte); fechar volta para
  // a loja com os itens abaixo.
  const [detalheId, setDetalheId] = useState<number | null>(null);
  const [arteAmpliada, setArteAmpliada] = useState(false);
  useEffect(() => {
    if (detalheId === null && !arteAmpliada) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (arteAmpliada) setArteAmpliada(false);
      else setDetalheId(null);
    };
    document.addEventListener("keydown", aoTeclar);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [detalheId, arteAmpliada]);
  const transacao = useMutation({
    mutationFn: async (t: { chave: string; fn: () => Promise<unknown>; sucesso: string }) => {
      setPendente(t.chave);
      await t.fn();
      return t.sucesso;
    },
    onSuccess: (sucesso) => {
      setMensagem({ texto: sucesso, erro: false });
      void queryClient.invalidateQueries({ queryKey: ["personagens"] });
    },
    onError: (e) => setMensagem({
      texto: e instanceof Error ? e.message : "A negociação não deu certo. Tente de novo.",
      erro: true,
    }),
    onSettled: () => setPendente(null),
  });
  const executar = (chave: string, fn: () => Promise<unknown>, sucesso: string) =>
    transacao.mutate({ chave, fn, sucesso });
  // Comprar vale igual no cartão da prateleira e dentro do detalhe do
  // item: debita TO, entrega no inventário e baixa o estoque.
  const comprar = (item: ItemEstoque, quantidade: number) => {
    const total = Math.round(item.precoTO * quantidade * 100) / 100;
    executar(`comprar-${item.id}`,
      async () => {
        await api.comprarItemLoja({
          personagemId: p.id, estoqueId: item.id, quantidade,
        });
      },
      `Comprou ${quantidade > 1 ? `${quantidade}× ` : ""}${item.nome} por ${fmt(total)} TO. Foi para a mochila de ${p.nome}.`);
  };

  if (!loja) {
    return (
      <div className="inventario-fantasia inventario-holo relative overflow-hidden rounded-2xl p-5 text-center sm:p-8">
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#35d0e6]/70 bg-black/40 text-[#7fe3f2]">
          <Lock size={38} aria-hidden />
        </div>
        <h3 className="font-grimorio relative mt-4 text-2xl font-bold uppercase tracking-[0.18em] text-[#eafcff]">
          Loja bloqueada
        </h3>
        <p className="relative mx-auto mt-2 max-w-md leading-relaxed text-[#8fc6d4]">
          Nenhum mercador presente. A Loja só desbloqueia diante de mercadores,
          lojas, feiras, ferreiros, alquimistas e afins na cena — e volta a
          bloquear quando você sair.
        </p>
        <p className="relative mx-auto mt-2 max-w-md leading-relaxed text-[#8fc6d4]">
          O que cada mercador vai ter na prateleira é surpresa: estoque próprio,
          quantidades limitadas e preços dele. A Wiki de Itens serve só para
          consultar e planejar — nada se compra por ela.
        </p>
        <button type="button"
          className="relative mt-5 inline-flex items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-4 py-2 font-semibold text-[#eafcff]"
          onClick={() => abrirWiki()}>
          <IconePixel nome="hud-wiki" size={20} /> Consultar a Wiki de Itens
        </button>
      </div>
    );
  }

  const planejados = new Set(p.desejos.map((n) => normalizar(n)));
  const vendaveis = p.itens.filter((i) => i.valorTO > 0);
  const recompraDe = (item: Item) =>
    Math.round((item.valorTO * loja.recompraPercentual / 100) * 100) / 100;
  const detalhe = detalheId !== null
    ? loja.estoque.find((i) => i.id === detalheId) ?? null
    : null;

  return (
    <>
    <div className="inventario-fantasia inventario-holo relative overflow-hidden rounded-2xl p-2.5 sm:p-5">
      <div className="relative flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-grimorio flex items-center gap-2 text-2xl font-bold text-[#eafcff]">
            <IconePixel nome="hud-dinheiro" size={30} /> {loja.nome}
          </h3>
          <p className="mt-0.5 text-sm text-[#8fc6d4]">
            {loja.tipoRotulo}
            {loja.local ? ` · ${loja.local}` : ""}
            {` · ${ROTULO_TAMANHO_LUGAR[loja.tamanho]}`}
          </p>
          {loja.descricao && (
            <p className="mt-1 max-w-xl leading-relaxed text-[#cfe9ef]">{loja.descricao}</p>
          )}
        </div>
        <div className="painel-inventario rounded-md px-3 py-2 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[#7fe3f2]">
            Dinheiro de {p.nome}
          </div>
          <div className="font-grimorio mt-0.5 text-xl font-bold leading-none text-[#eafcff]">
            {fmt(p.dinheiroTO)} TO
          </div>
        </div>
      </div>
      {/* Arte do vendedor e da sua loja, gerada automaticamente ao
          abrir (estilo Record of Lodoss War): fica no topo da aba, com
          os itens do estoque listados abaixo dela. Enquanto não chega
          (ou se a geração falhar), a loja funciona normalmente. */}
      {loja.arteUrl ? (
        <figure className="arte-loja relative mt-3 overflow-hidden rounded-xl">
          {/* Toque na arte abre em tela cheia; fechar volta para a loja. */}
          <button type="button" className="relative block w-full cursor-zoom-in text-left"
            aria-label={`Ampliar a arte de ${loja.nome} em tela cheia`}
            onClick={() => setArteAmpliada(true)}>
            <img src={loja.arteUrl}
              alt={`Arte de ${loja.nome}, ${loja.tipoRotulo.toLowerCase()}${loja.local ? ` em ${loja.local}` : ""}, no seu estabelecimento`}
              className="aspect-[16/9] w-full object-cover sm:aspect-[21/9]" />
            <span aria-hidden
              className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-black/60 text-white">
              <Maximize size={15} />
            </span>
          </button>
          <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,rgba(3,16,26,0.88))] px-3 pb-2 pr-12 pt-8 text-sm text-[#eafcff]">
            <span className="font-grimorio font-bold">{loja.nome}</span>
            <span className="text-[#8fc6d4]">
              {" · "}{loja.tipoRotulo}
              {loja.local ? ` · ${loja.local}` : ""}
            </span>
          </figcaption>
        </figure>
      ) : (
        <div className="arte-loja arte-loja-gerando relative mt-3 flex min-h-56 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-6 text-center sm:aspect-[21/9] sm:min-h-0 sm:py-4"
          role="status" aria-label={`Arte de ${loja.nome} sendo gerada`}>
          <IconePixel nome="hud-dinheiro" size={40} />
          <p className="font-grimorio text-lg font-bold text-[#eafcff]">
            {loja.nome} está se apresentando…
          </p>
          <p className="max-w-md text-sm text-[#8fc6d4]">
            A arte do vendedor e da loja está sendo gerada e aparece aqui
            sozinha. Enquanto isso, a prateleira abaixo já está aberta.
          </p>
          <button type="button"
            className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-[#fea61e] bg-black/40 px-3 py-1.5 text-sm font-semibold text-[#ffd98a] disabled:opacity-50"
            disabled={pendente === "arte-loja"}
            aria-label={`Gerar agora a arte de ${loja.nome} e da sua loja`}
            onClick={() => executar("arte-loja",
              async () => {
                const r = await api.gerarArteLoja({});
                if (!r.disparado && !r.arteUrl) {
                  throw new Error("Não deu para disparar a geração da arte agora. A loja segue aberta — tente de novo em instantes.");
                }
              },
              `Geração da arte de ${loja.nome} disparada — ela aparece no topo da Loja quando ficar pronta.`)}>
            <Sparkles size={15} aria-hidden /> Gerar arte agora
          </button>
        </div>
      )}
      <p className="relative mt-3 text-sm text-[#8fc6d4]">
        Prateleira deste mercador, aqui e agora: o estoque é dele, as quantidades
        são limitadas e pode esgotar. Toque num item para ver os detalhes
        completos e comprar por lá. Ao sair, a Loja bloqueia de novo.
      </p>
      {mensagem && (
        <p role="status" className={`relative mt-3 rounded-md border px-3 py-2 font-medium ${
          mensagem.erro
            ? "border-[#c4554d] bg-black/40 text-[#ffb3ab]"
            : "border-[#35d0e6]/70 bg-black/40 text-[#cfe9ef]"}`}>
          {mensagem.texto}
        </p>
      )}

      {loja.estoque.length === 0 ? (
        <p className="relative mt-4 text-center text-[#8fc6d4]">
          A prateleira está vazia neste momento.
        </p>
      ) : (
        <div className="relative mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {loja.estoque.map((item) => {
            const esgotado = item.quantidade <= 0;
            const quantidade = Math.min(
              Math.max(1, quantidades[item.id] ?? 1), Math.max(1, item.quantidade));
            const total = Math.round(item.precoTO * quantidade * 100) / 100;
            const semDinheiro = p.dinheiroTO < total;
            const chave = `comprar-${item.id}`;
            return (
              <article key={item.id} aria-label={`Na prateleira: ${item.nome}`}
                onClick={() => setDetalheId(item.id)}
                className={`painel-inventario relative cursor-pointer rounded-lg p-3 ${esgotado ? "opacity-60" : ""}`}>
                <div className="flex items-start gap-3">
                  <div className="slot-inventario flex h-16 w-16 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
                    <ImagemItem item={item} size={58} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-grimorio text-lg font-bold leading-tight text-[#eafcff]">
                      <button type="button" className="text-left"
                        aria-label={`Ver detalhes de ${item.nome}`}
                        onClick={(e) => { e.stopPropagation(); setDetalheId(item.id); }}>
                        {item.nome}
                      </button>
                    </h4>
                    <p className="mt-0.5 text-xs text-[#8fc6d4]">
                      {ROTULO_CATEGORIA_ITEM[item.categoria]}
                      {item.grupo ? ` · ${item.grupo}` : ""}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
                      <span className={`rounded-full px-2 py-0.5 ${COR_RARIDADE[item.raridade]}`}>
                        {ROTULO_RARIDADE[item.raridade]}
                      </span>
                      {planejados.has(normalizar(item.nome)) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#fea61e] px-2 py-0.5 text-[#24313a]">
                          <IconePixel nome="hud-estrela" size={12} /> Você planejava este!
                        </span>
                      )}
                      {item.novo && !esgotado && <SeloNovo />}
                    </p>
                  </div>
                </div>
                {(item.dano || item.alcance || item.peso > 0) && (
                  <p className="mt-2 text-sm text-[#cfe9ef]">
                    {[
                      item.dano && `Dano ${item.dano}`,
                      item.critico && `crítico ${item.critico}`,
                      item.alcance,
                      item.peso > 0 && `${fmt(item.peso)} espaços`,
                    ].filter(Boolean).join(" · ")}
                  </p>
                )}
                {item.descricao && (
                  <p className="mt-1 line-clamp-3 text-sm leading-snug text-[#8fc6d4]">
                    {item.descricao}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="font-grimorio text-lg font-bold text-[#eafcff]">
                    {fmt(item.precoTO)} TO
                  </span>
                  <span className="text-xs text-[#8fc6d4]">
                    {formatarPrecoT(item.precoTO * 10)} ·{" "}
                    {esgotado ? "esgotado" : `${item.quantidade} na prateleira`}
                  </span>
                  {!esgotado && item.quantidade > 1 && (
                    <span className="ml-auto inline-flex items-center gap-1">
                      <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef] disabled:opacity-40"
                        aria-label={`Diminuir quantidade de ${item.nome}`}
                        disabled={quantidade <= 1}
                        onClick={(e) => { e.stopPropagation(); setQuantidades((q) => ({ ...q, [item.id]: quantidade - 1 })); }}>
                        <Minus size={15} />
                      </button>
                      <span className="min-w-8 text-center font-bold text-[#eafcff]" aria-label={`Quantidade de ${item.nome}: ${quantidade}`}>
                        ×{quantidade}
                      </span>
                      <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef] disabled:opacity-40"
                        aria-label={`Aumentar quantidade de ${item.nome}`}
                        disabled={quantidade >= item.quantidade}
                        onClick={(e) => { e.stopPropagation(); setQuantidades((q) => ({ ...q, [item.id]: quantidade + 1 })); }}>
                        <Plus size={15} />
                      </button>
                    </span>
                  )}
                </div>
                <button type="button"
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-3 py-2 font-semibold text-[#eafcff] disabled:opacity-50"
                  disabled={esgotado || semDinheiro || pendente === chave}
                  aria-label={esgotado
                    ? `${item.nome} esgotado neste mercador`
                    : semDinheiro
                      ? `Comprar ${quantidade} de ${item.nome} por ${fmt(total)} TO — dinheiro insuficiente`
                      : `Comprar ${quantidade} de ${item.nome} por ${fmt(total)} TO`}
                  onClick={(e) => { e.stopPropagation(); comprar(item, quantidade); }}>
                  <IconePixel nome="hud-dinheiro" size={18} />
                  {esgotado ? "Esgotado"
                    : semDinheiro ? `Comprar · faltam TO`
                    : `Comprar${quantidade > 1 ? ` ×${quantidade}` : ""} · ${fmt(total)} TO`}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {loja.aceitaVenda && (
        <section aria-label={`Vender para ${loja.nome}`} className="relative mt-5">
          <h4 className="font-grimorio text-lg font-bold uppercase tracking-wider text-[#eafcff]">
            Vender para {loja.nome}
          </h4>
          <p className="mt-0.5 text-sm text-[#8fc6d4]">
            Recompra a {loja.recompraPercentual}% do valor registrado, só enquanto
            você estiver diante deste mercador.
          </p>
          {vendaveis.length === 0 ? (
            <p className="mt-2 text-sm text-[#8fc6d4]">
              {p.nome} não tem item com valor registrado para vender.
            </p>
          ) : (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {vendaveis.map((item) => {
                const recompra = recompraDe(item);
                const chave = `vender-${item.id}`;
                return (
                  <li key={item.id} className="painel-inventario flex items-center gap-2.5 rounded-lg p-2.5">
                    <span className="slot-inventario flex h-12 w-12 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
                      <ImagemItem item={item} size={44} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[#eafcff]">
                        {item.nome}{item.quantidade > 1 ? ` ×${item.quantidade}` : ""}
                      </span>
                      <span className="block text-xs text-[#8fc6d4]">
                        {item.equipado ? "equipado · " : ""}recompra {fmt(recompra)} TO cada
                      </span>
                    </span>
                    <button type="button"
                      className="shrink-0 rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-3 py-2 font-medium text-[#cfe9ef] disabled:opacity-50"
                      disabled={recompra <= 0 || pendente === chave}
                      aria-label={`Vender um ${item.nome} para ${loja.nome} por ${fmt(recompra)} TO`}
                      onClick={() => executar(chave,
                        async () => { await api.venderItem({ id: item.id, quantidade: 1 }); },
                        `Vendeu um ${item.nome} por ${fmt(recompra)} TO para ${loja.nome}.`)}>
                      Vender um
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>

    {detalhe && (
      <DetalheItemLoja item={detalhe} p={p} lojaNome={loja.nome}
        planejado={planejados.has(normalizar(detalhe.nome))}
        quantidade={Math.min(
          Math.max(1, quantidades[detalhe.id] ?? 1), Math.max(1, detalhe.quantidade))}
        onQuantidade={(q) => setQuantidades((antes) => ({ ...antes, [detalhe.id]: q }))}
        comprando={pendente === `comprar-${detalhe.id}`}
        mensagem={mensagem}
        onComprar={(q) => comprar(detalhe, q)}
        onClose={() => setDetalheId(null)}
        abrirEfeito={abrirEfeito
          ? (efeitoId) => { setDetalheId(null); abrirEfeito(efeitoId); }
          : undefined} />
    )}
    {arteAmpliada && loja.arteUrl && (
      <ArteLojaAmpliada loja={loja} onFechar={() => setArteAmpliada(false)} />
    )}
    </>
  );
}
const LojaTab = memo(LojaTabBase);

// Detalhes completos de um item da prateleira (toque no item): nome,
// categoria/grupo, raridade, preço deste mercador em TO, quantidade em
// estoque, peso/espaços, dano/crítico/alcance quando arma, descrição/
// efeito e página do livro quando houver — com comprar ali dentro.
// Fechar volta para a loja, com a prateleira como estava.
function DetalheItemLoja({ item, p, lojaNome, planejado, quantidade, onQuantidade,
  comprando, mensagem, onComprar, onClose, abrirEfeito }: {
  item: ItemEstoque; p: Personagem; lojaNome: string; planejado: boolean;
  quantidade: number; onQuantidade: (q: number) => void;
  comprando: boolean;
  mensagem: { texto: string; erro: boolean } | null;
  onComprar: (quantidade: number) => void;
  onClose: () => void;
  abrirEfeito?: (efeitoId: string) => void;
}) {
  // Catálogo do livro sob demanda (página, proficiência, propriedades):
  // baixa na primeira abertura de detalhe e fica em cache, como na Wiki.
  const catalogoItens = useItensCatalogo();
  const livro = buscarItemLivro(item.nome, catalogoItens.dados?.itensLivro);
  const esgotado = item.quantidade <= 0;
  const total = Math.round(item.precoTO * quantidade * 100) / 100;
  const semDinheiro = p.dinheiroTO < total;
  const dados: { rotulo: string; valor: string }[] = [
    { rotulo: "Categoria", valor: ROTULO_CATEGORIA_ITEM[item.categoria] },
    ...(item.grupo ? [{ rotulo: "Grupo", valor: item.grupo }] : []),
    { rotulo: "Raridade", valor: ROTULO_RARIDADE[item.raridade] },
    {
      rotulo: "Preço deste mercador",
      valor: `${fmt(item.precoTO)} TO · ${formatarPrecoT(item.precoTO * 10)}`,
    },
    ...(item.valorTO > 0 && item.valorTO !== item.precoTO
      ? [{
          rotulo: "Valor de tabela",
          valor: `${fmt(item.valorTO)} TO · ${formatarPrecoT(item.valorTO * 10)}`,
        }]
      : []),
    {
      rotulo: "Em estoque",
      valor: esgotado ? "Esgotado" : `${item.quantidade} na prateleira`,
    },
    { rotulo: "Peso / espaços (cada)", valor: fmt(item.peso) },
    ...(livro?.proficiencia ? [{ rotulo: "Proficiência", valor: livro.proficiencia }] : []),
    ...(livro?.empunhadura ? [{ rotulo: "Empunhadura", valor: livro.empunhadura }] : []),
    ...(item.dano || livro?.dano ? [{ rotulo: "Dano", valor: item.dano || livro?.dano || "" }] : []),
    ...(item.critico || livro?.critico ? [{ rotulo: "Crítico", valor: item.critico || livro?.critico || "" }] : []),
    ...(item.alcance || livro?.alcance ? [{ rotulo: "Alcance", valor: item.alcance || livro?.alcance || "" }] : []),
    ...(livro?.tipoDano ? [{ rotulo: "Tipo de dano", valor: livro.tipoDano }] : []),
    ...(livro?.defesa != null ? [{ rotulo: "Bônus na Defesa", valor: `+${livro.defesa}` }] : []),
    ...(livro?.penalidade != null ? [{ rotulo: "Penalidade de armadura", valor: String(livro.penalidade) }] : []),
    ...(livro ? [{ rotulo: "Fonte", valor: `Livro Básico, p. ${livro.pagina}` }] : []),
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label={`Detalhes de ${item.nome} na loja`}
      onClick={onClose}>
      <div className="inventario-fantasia inventario-holo max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-5 pb-safe sm:max-w-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-4">
          <div className="slot-inventario flex h-20 w-20 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
            <ImagemItem item={item} size={76} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-grimorio text-2xl font-bold leading-tight text-[#eafcff]">{item.nome}</h3>
            <p className="mt-1 text-sm text-[#8fc6d4]">
              {ROTULO_CATEGORIA_ITEM[item.categoria]}
              {item.grupo ? ` · ${item.grupo}` : ""}
              {` · na prateleira de ${lojaNome}`}
            </p>
            <p className="mt-1.5 flex flex-wrap gap-1 text-[11px] font-bold">
              <span className={`rounded-full px-2 py-0.5 ${COR_RARIDADE[item.raridade]}`}>
                {ROTULO_RARIDADE[item.raridade]}
              </span>
              {planejado && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fea61e] px-2 py-0.5 text-[#24313a]">
                  <IconePixel nome="hud-estrela" size={12} /> Você planejava este!
                </span>
              )}
              {item.novo && !esgotado && <SeloNovo />}
            </p>
          </div>
          <button type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef]"
            aria-label={`Fechar detalhes de ${item.nome} e voltar para a loja`} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2">
          {dados.map((d) => (
            <div key={d.rotulo} className="painel-inventario rounded-md px-3 py-2">
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#35d0e6]">{d.rotulo}</dt>
              <dd className="mt-0.5 font-semibold text-[#eafcff]">{d.valor}</dd>
            </div>
          ))}
        </dl>
        {(item.descricao || livro) && (
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-[#cfe9ef]">
            {item.descricao || (livro ? descricaoItemLivro(livro) : "")}
          </p>
        )}
        <EfeitosLigados fonteTipo="item" nome={item.nome} detalhado
          descricao={`${item.descricao} ${livro ? descricaoItemLivro(livro) : ""} ${livro?.propriedades ?? ""}`}
          abrirEfeito={abrirEfeito} />
        {mensagem && (
          <p role="status" className={`mt-4 rounded-md border px-3 py-2 font-medium ${
            mensagem.erro
              ? "border-[#c4554d] bg-black/40 text-[#ffb3ab]"
              : "border-[#35d0e6]/70 bg-black/40 text-[#cfe9ef]"}`}>
            {mensagem.texto}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="font-grimorio text-xl font-bold text-[#eafcff]">
            {fmt(item.precoTO)} TO
          </span>
          <span className="text-sm text-[#8fc6d4]">
            {formatarPrecoT(item.precoTO * 10)} · dinheiro de {p.nome}: {fmt(p.dinheiroTO)} TO
          </span>
          {!esgotado && item.quantidade > 1 && (
            <span className="ml-auto inline-flex items-center gap-1">
              <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef] disabled:opacity-40"
                aria-label={`Diminuir quantidade de ${item.nome} nos detalhes`}
                disabled={quantidade <= 1}
                onClick={() => onQuantidade(quantidade - 1)}>
                <Minus size={15} />
              </button>
              <span className="min-w-8 text-center font-bold text-[#eafcff]"
                aria-label={`Quantidade de ${item.nome} nos detalhes: ${quantidade}`}>
                ×{quantidade}
              </span>
              <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef] disabled:opacity-40"
                aria-label={`Aumentar quantidade de ${item.nome} nos detalhes`}
                disabled={quantidade >= item.quantidade}
                onClick={() => onQuantidade(quantidade + 1)}>
                <Plus size={15} />
              </button>
            </span>
          )}
        </div>
        <button type="button"
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-3 py-2.5 font-semibold text-[#eafcff] disabled:opacity-50"
          disabled={esgotado || semDinheiro || comprando}
          aria-label={esgotado
            ? `${item.nome} esgotado neste mercador`
            : semDinheiro
              ? `Comprar ${quantidade} de ${item.nome} por ${fmt(total)} TO nos detalhes — dinheiro insuficiente`
              : `Comprar ${quantidade} de ${item.nome} por ${fmt(total)} TO nos detalhes`}
          onClick={() => onComprar(quantidade)}>
          <IconePixel nome="hud-dinheiro" size={18} />
          {esgotado ? "Esgotado"
            : semDinheiro ? "Comprar · faltam TO"
            : `Comprar${quantidade > 1 ? ` ×${quantidade}` : ""} · ${fmt(total)} TO`}
        </button>
        <button type="button"
          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-3 py-2 font-medium text-[#cfe9ef]"
          aria-label="Voltar para a loja"
          onClick={onClose}>
          Voltar para a loja
        </button>
      </div>
    </div>
  );
}

// Arte do mercante e da sua loja em tela cheia (toque na arte do topo
// da aba Loja); fechar — X, toque fora ou Esc — volta para a loja com
// os itens abaixo.
function ArteLojaAmpliada({ loja, onFechar }: { loja: Loja; onFechar: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/[0.97] pt-safe"
      role="dialog" aria-modal="true" aria-label={`Arte de ${loja.nome} em tela cheia`}
      onClick={onFechar}>
      <div className="flex shrink-0 justify-end px-3 pt-3">
        <button type="button" aria-label="Fechar arte ampliada e voltar para a loja"
          onClick={onFechar}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/40 bg-white/10 text-white">
          <X size={22} aria-hidden />
        </button>
      </div>
      <figure className="flex min-h-0 flex-1 items-center justify-center px-3">
        <img src={loja.arteUrl ?? ""}
          alt={`Arte de ${loja.nome}, ${loja.tipoRotulo.toLowerCase()}${loja.local ? ` em ${loja.local}` : ""}, no seu estabelecimento`}
          onClick={(e) => e.stopPropagation()}
          className="max-h-full max-w-full object-contain" />
      </figure>
      <figcaption className="shrink-0 px-4 pt-3 text-center pb-safe">
        <div className="pb-4">
          <p className="font-grimorio text-xl font-bold leading-snug text-white">{loja.nome}</p>
          <p className="mx-auto mt-1 max-w-xl text-sm italic leading-snug text-[#cfe6ec]">
            {loja.tipoRotulo}
            {loja.local ? ` · ${loja.local}` : ""}
            {` · ${ROTULO_TAMANHO_LUGAR[loja.tamanho]}`}
          </p>
          {loja.descricao && (
            <p className="mx-auto mt-1 max-w-xl text-sm leading-snug text-[#cfe6ec]">{loja.descricao}</p>
          )}
          <p className="mt-2 text-xs text-[#9dbdc7]">Toque fora da imagem para fechar</p>
        </div>
      </figcaption>
    </div>
  );
}

// ---------- Wiki de Itens (somente leitura) ----------
// Compêndio para descobrir itens e planejar a build: busca, filtros,
// detalhe, comparação e lista de desejos. Não há botão de adicionar ao
// inventário — posse só na criação ou pelo mestre na história.

function WikiItensTabBase({ p, acao, buscaInicial, abrirEfeito }: {
  p?: Personagem; acao: Acao; buscaInicial: string;
  abrirEfeito?: (efeitoId: string) => void;
}) {
  const catalogo = useItensCatalogo();
  if (!catalogo.dados) {
    return (
      <CarregandoCatalogo erro={catalogo.erro} tentarDeNovo={catalogo.tentarDeNovo}
        oQue="a Wiki de Itens (290 itens do Livro Básico e suplementos)" />
    );
  }
  return (
    <WikiItensInterno p={p} acao={acao} buscaInicial={buscaInicial}
      dadosItens={catalogo.dados} abrirEfeito={abrirEfeito} />
  );
}
const WikiItensTab = memo(WikiItensTabBase);

const WIKI_PAGINA = 36;

function WikiItensInterno({ p, acao, buscaInicial, dadosItens, abrirEfeito }: {
  p?: Personagem; acao: Acao; buscaInicial: string; dadosItens: DadosItens;
  abrirEfeito?: (efeitoId: string) => void;
}) {
  const itensCatalogo = useMemo(() => montarItensCatalogo(dadosItens), [dadosItens]);
  const [busca, setBusca] = useState(buscaInicial);
  const [categoria, setCategoria] = useState("todas");
  const [proficiencia, setProficiencia] = useState("todas");
  const [preco, setPreco] = useState("todos");
  const [fonte, setFonte] = useState("todas");
  const [soPlanejados, setSoPlanejados] = useState(false);
  const [ordenacao, setOrdenacao] = useState("nome");
  const [detalheNome, setDetalheNome] = useState<string | null>(null);
  const [comparar, setComparar] = useState<string[]>([]);
  const [limite, setLimite] = useState(WIKI_PAGINA);
  // Busca adiada: digitar não refiltra os 290 itens a cada tecla.
  const buscaAdiada = normalizar(useDeferredValue(busca).trim());

  useEffect(() => { setBusca(buscaInicial); setLimite(WIKI_PAGINA); }, [buscaInicial]);

  const planejados = useMemo(() => new Set(p?.desejos ?? []), [p?.desejos]);
  const possuidos = useMemo(
    () => new Set((p?.itens ?? []).map((i) => normalizarNome(nomeBaseItem(i.nome)))),
    [p?.itens],
  );
  const proficiencias = useMemo(
    () => [...new Set(itensCatalogo.map((i) => i.proficiencia).filter(Boolean))].sort(),
    [itensCatalogo],
  );
  const dentroDoPreco = (item: ItemCatalogo) => {
    if (preco === "todos") return true;
    if (preco === "adicional") return item.precoT == null;
    if (item.precoT == null) return false;
    if (preco === "gratis") return item.precoT === 0;
    if (preco === "ate10") return item.precoT > 0 && item.precoT <= 10;
    if (preco === "11a50") return item.precoT > 10 && item.precoT <= 50;
    if (preco === "51a100") return item.precoT > 50 && item.precoT <= 100;
    if (preco === "101a500") return item.precoT > 100 && item.precoT <= 500;
    return item.precoT > 500;
  };
  const filtrados = useMemo(() => itensCatalogo
    .filter((i) => categoria === "todas" || i.categoria === categoria)
    .filter((i) => proficiencia === "todas" || i.proficiencia === proficiencia)
    .filter((i) => fonte === "todas"
      || (fonte === "livro" ? i.fonte.startsWith("Livro") : !i.fonte.startsWith("Livro")))
    .filter((i) => !soPlanejados || planejados.has(i.nome))
    .filter(dentroDoPreco)
    .filter((i) => !buscaAdiada || i.buscaTexto.includes(buscaAdiada))
    .sort((a, b) => {
      if (ordenacao === "preco-menor") return (a.precoT ?? Number.MAX_SAFE_INTEGER) - (b.precoT ?? Number.MAX_SAFE_INTEGER);
      if (ordenacao === "preco-maior") return (b.precoT ?? -1) - (a.precoT ?? -1);
      if (ordenacao === "espacos") return a.espacos - b.espacos || a.nome.localeCompare(b.nome, "pt-BR");
      return a.nome.localeCompare(b.nome, "pt-BR");
    }),
  // dentroDoPreco depende só de `preco`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [itensCatalogo, categoria, proficiencia, fonte, soPlanejados, planejados, preco, buscaAdiada, ordenacao]);
  const visiveis = filtrados.slice(0, limite);
  const detalhe = detalheNome ? itemCatalogoPorNome(detalheNome, itensCatalogo) : undefined;
  const itensComparados = comparar
    .map((nome) => itemCatalogoPorNome(nome, itensCatalogo))
    .filter((i): i is ItemCatalogo => Boolean(i));

  const alternarComparar = (nome: string) => {
    setComparar((prev) => {
      if (prev.includes(nome)) return prev.filter((n) => n !== nome);
      return [...prev.slice(-1), nome];
    });
  };
  const alternarPlanejado = (item: ItemCatalogo) => {
    if (!p) return;
    acao(async () => { await api.alternarDesejoItem({ personagemId: p.id, nome: item.nome }); });
  };
  const linhasComparacao: { rotulo: string; valor: (i: ItemCatalogo) => string }[] = [
    { rotulo: "Categoria", valor: (i) => ROTULO_CATEGORIA_ITEM[i.categoria] },
    { rotulo: "Grupo", valor: (i) => i.grupo },
    { rotulo: "Proficiência", valor: (i) => i.proficiencia || "—" },
    { rotulo: "Empunhadura", valor: (i) => i.empunhadura || "—" },
    { rotulo: "Dano", valor: (i) => i.dano || "—" },
    { rotulo: "Crítico", valor: (i) => i.critico || "—" },
    { rotulo: "Alcance", valor: (i) => i.alcance || "—" },
    { rotulo: "Tipo de dano", valor: (i) => i.tipoDano || "—" },
    { rotulo: "Defesa", valor: (i) => i.defesa != null ? `+${i.defesa}` : "—" },
    { rotulo: "Penalidade", valor: (i) => i.penalidade != null ? String(i.penalidade) : "—" },
    {
      rotulo: "Preço",
      valor: (i) => i.precoT != null
        ? `${formatarPrecoT(i.precoT)} · ${fmt(i.precoT / 10)} TO` : "preço adicional",
    },
    { rotulo: "Espaços", valor: (i) => fmt(i.espacos) },
    { rotulo: "Fonte", valor: (i) => i.fonte },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-grimorio flex items-center gap-2 text-2xl font-bold"><IconePixel nome="hud-wiki" size={30} /> Wiki de Itens</h3>
        <span className="text-sm font-medium text-[var(--dim)]">
          {itensCatalogo.length} itens do Livro Básico e suplementos
        </span>
      </div>
      <p className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 leading-relaxed">
        <Lock size={15} aria-hidden className="mr-1.5 inline" />
        Wiki é só consulta — nada se compra por aqui. Comprar e vender só na aba
        <strong> Loja</strong>, desbloqueada diante de mercadores, lojas e feiras na cena,
        com o estoque que aquele mercador tiver (você não sabe de antemão). Use
        <strong> Planejar</strong> para montar sua lista de desejos e
        <strong> Comparar</strong> para decidir a build.
      </p>

      {p && p.desejos.length > 0 && (
        <section aria-label="Lista de desejos" className="mt-4 rounded-xl border border-[var(--gold)] bg-[var(--surface-alt)] p-3">
          <h4 className="font-grimorio flex items-center gap-1.5 font-bold"><IconePixel nome="hud-estrela" size={20} /> Lista de desejos de {p.nome}</h4>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            Planejamento apenas: nada disto está no inventário nem custou dinheiro.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.desejos.map((nome) => (
              <span key={nome} className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1 pl-2.5 pr-1 text-sm font-medium">
                <button type="button" className="inline-flex items-center gap-1" aria-label={`Ver ${nome} na Wiki`} onClick={() => setDetalheNome(nome)}>
                  <IconePixel nome="hud-estrela" size={16} /> {nome}
                </button>
                <button type="button" className="inline-flex h-7 w-7 items-center justify-center rounded-full"
                  aria-label={`Tirar ${nome} da lista de desejos`}
                  onClick={() => acao(async () => {
                    await api.alternarDesejoItem({ personagemId: p.id, nome });
                  })}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <label className="relative block sm:col-span-2 lg:col-span-1">
          <span className="rotulo">Buscar na Wiki</span>
          <input className="campo pr-9" aria-label="Buscar na Wiki de Itens" value={busca}
            onChange={(e) => { setBusca(e.target.value); setLimite(WIKI_PAGINA); }} placeholder="Nome, dano, grupo…" />
          <Search size={17} aria-hidden className="pointer-events-none absolute bottom-2.5 right-2.5 text-[var(--dim)]" />
        </label>
        <Campo rotulo="Categoria">
          <select className="campo" aria-label="Filtrar Wiki por categoria" value={categoria}
            onChange={(e) => { setCategoria(e.target.value); setLimite(WIKI_PAGINA); }}>
            <option value="todas">Todas</option>
            {Object.entries(ROTULO_CATEGORIA_ITEM).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Proficiência">
          <select className="campo" aria-label="Filtrar Wiki por proficiência" value={proficiencia}
            onChange={(e) => { setProficiencia(e.target.value); setLimite(WIKI_PAGINA); }}>
            <option value="todas">Todas</option>
            {proficiencias.map((prof) => <option key={prof} value={prof}>{prof}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Preço">
          <select className="campo" aria-label="Filtrar Wiki por preço" value={preco}
            onChange={(e) => { setPreco(e.target.value); setLimite(WIKI_PAGINA); }}>
            <option value="todos">Todos</option>
            <option value="gratis">Grátis (T$ 0)</option>
            <option value="ate10">Até T$ 10</option>
            <option value="11a50">T$ 11–50</option>
            <option value="51a100">T$ 51–100</option>
            <option value="101a500">T$ 101–500</option>
            <option value="mais500">Mais de T$ 500</option>
            <option value="adicional">Preço adicional</option>
          </select>
        </Campo>
        <Campo rotulo="Fonte">
          <select className="campo" aria-label="Filtrar Wiki por fonte" value={fonte}
            onChange={(e) => { setFonte(e.target.value); setLimite(WIKI_PAGINA); }}>
            <option value="todas">Livro e suplementos</option>
            <option value="livro">Livro Básico</option>
            <option value="suplementos">Suplementos</option>
          </select>
        </Campo>
        <Campo rotulo="Ordenar">
          <select className="campo" aria-label="Ordenar Wiki" value={ordenacao}
            onChange={(e) => { setOrdenacao(e.target.value); setLimite(WIKI_PAGINA); }}>
            <option value="nome">Nome</option>
            <option value="preco-menor">Preço: menor primeiro</option>
            <option value="preco-maior">Preço: maior primeiro</option>
            <option value="espacos">Espaços: menor primeiro</option>
          </select>
        </Campo>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" className="h-5 w-5" checked={soPlanejados} disabled={!p}
            onChange={(e) => { setSoPlanejados(e.target.checked); setLimite(WIKI_PAGINA); }} />
          Só planejados
        </label>
        <span className="text-sm text-[var(--dim)]" aria-live="polite">
          {filtrados.length} {filtrados.length === 1 ? "item encontrado" : "itens encontrados"}
          {filtrados.length > visiveis.length && <> · mostrando {visiveis.length}</>}
        </span>
        {(busca || categoria !== "todas" || proficiencia !== "todas" || preco !== "todos" || fonte !== "todas" || soPlanejados) && (
          <button type="button" className={btnSecundario}
            onClick={() => {
              setBusca(""); setCategoria("todas"); setProficiencia("todas");
              setPreco("todos"); setFonte("todas"); setSoPlanejados(false); setLimite(WIKI_PAGINA);
            }}>
            Limpar filtros
          </button>
        )}
      </div>

      {itensComparados.length > 0 && (
        <section aria-label="Comparação de itens" className="inventario-fantasia mt-4 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-grimorio text-lg font-bold text-[#eafcff]">
              Comparar {itensComparados.length === 1 ? "(escolha mais um item)" : "lado a lado"}
            </h4>
            <button type="button" className="shrink-0 whitespace-nowrap rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-2.5 py-1.5 text-sm font-medium text-[#cfe9ef]"
              aria-label="Limpar comparação" onClick={() => setComparar([])}>
              Limpar
            </button>
          </div>
          <div className="mt-3 grid gap-x-2 gap-y-1.5 text-sm"
            style={{ gridTemplateColumns: `104px repeat(${itensComparados.length}, minmax(0, 1fr))` }}>
            <span aria-hidden />
            {itensComparados.map((i) => (
              <span key={i.chave} className="min-w-0 text-center">
                <span className="slot-inventario mx-auto flex h-16 w-16 items-center justify-center rounded-md text-[#7fe3f2]">
                  {i.imagem ? <IconeItem sprite={i.imagem} size={60} /> : <IconePixel nome="saco" size={54} />}
                </span>
                <strong className="mt-1 block leading-tight text-[#eafcff]">{i.nome}</strong>
              </span>
            ))}
            {linhasComparacao.map((linha) => (
              <Fragment key={linha.rotulo}>
                <span key={`${linha.rotulo}-rotulo`} className="font-semibold text-[#35d0e6]">{linha.rotulo}</span>
                {itensComparados.map((i) => (
                  <span key={`${linha.rotulo}-${i.chave}`} className="min-w-0 break-words text-center text-[#cfe9ef]">
                    {linha.valor(i)}
                  </span>
                ))}
              </Fragment>
            ))}
          </div>
        </section>
      )}

      {visiveis.length === 0 ? (
        <div className="mt-4">
          <Vazio texto="Nenhum item da Wiki com esses filtros. Limpe a busca ou troque categoria, proficiência e preço." />
        </div>
      ) : (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {visiveis.map((i) => {
            const planejado = planejados.has(i.nome);
            const possui = possuidos.has(normalizarNome(i.nome));
            const comparando = comparar.includes(i.nome);
            return (
              <li key={i.chave} className="cartao-lista rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3">
                <div className="flex items-start gap-3">
                  <button type="button" className="slot-inventario flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-md text-[#7fe3f2]"
                    aria-label={`Ver detalhe de ${i.nome} na Wiki`} onClick={() => setDetalheNome(i.nome)}>
                    {i.imagem ? <IconeItem sprite={i.imagem} size={64} /> : <IconePixel nome="saco" size={58} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="font-grimorio font-bold leading-tight">{i.nome}</p>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--leather)]">
                      {ROTULO_CATEGORIA_ITEM[i.categoria]} · {i.grupo}
                    </p>
                    <p className="mt-1 text-sm leading-snug text-[var(--dim)]">{resumoItemCatalogo(i)}</p>
                    <p className="mt-1 flex flex-wrap gap-1 text-xs font-bold">
                      {possui && <span className="rounded-full bg-[var(--moss)] px-2 py-0.5 text-white">No inventário</span>}
                      {planejado && <span className="inline-flex items-center gap-1 rounded-md border border-[#07131c] bg-[#fea61e] px-2 py-0.5 text-[#24313a]"><IconePixel nome="hud-estrela" size={14} /> Planejado</span>}
                      {comparando && <span className="rounded-full bg-[var(--mana)] px-2 py-0.5 text-white">Comparando</span>}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  <button type="button" className={btnSecundario} aria-label={`Detalhe de ${i.nome}`}
                    onClick={() => setDetalheNome(i.nome)}>
                    Detalhe
                  </button>
                  <button type="button" disabled={!p}
                    className={planejado ? btnPrimario : btnSecundario}
                    aria-pressed={planejado}
                    aria-label={p
                      ? planejado ? `Tirar ${i.nome} da lista de desejos` : `Planejar ${i.nome} na lista de desejos`
                      : `Planejar ${i.nome} depois de criar o personagem`}
                    onClick={() => alternarPlanejado(i)}>
                    <IconePixel nome="hud-estrela" size={16} /> {planejado ? "Planejado" : "Planejar"}
                  </button>
                  <button type="button" className={comparando ? btnPrimario : btnSecundario}
                    aria-pressed={comparando}
                    aria-label={`${comparando ? "Tirar" : "Adicionar"} ${i.nome} ${comparando ? "da" : "à"} comparação`}
                    onClick={() => alternarComparar(i.nome)}>
                    <Scale size={15} /> Comparar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {filtrados.length > visiveis.length && (
        <div className="mt-4 text-center">
          <button type="button" className={btnSecundario}
            aria-label={`Mostrar mais itens da Wiki, ${filtrados.length - visiveis.length} restantes`}
            onClick={() => setLimite((l) => l + WIKI_PAGINA)}>
            Mostrar mais ({filtrados.length - visiveis.length} restante{filtrados.length - visiveis.length === 1 ? "" : "s"})
          </button>
        </div>
      )}
      {!p && (
        <p className="mt-4 text-center text-sm text-[var(--dim)]">
          Crie o personagem para marcar itens planejados na lista de desejos dele.
        </p>
      )}

      {detalhe && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label={`Wiki: detalhe de ${detalhe.nome}`}>
          <div className="inventario-fantasia max-h-[92dvh] w-full max-w-lg overflow-y-auto sm:max-w-xl rounded-t-2xl p-5 pb-safe sm:rounded-2xl">
            <div className="flex items-start gap-4">
              <div className="slot-inventario flex h-20 w-20 shrink-0 items-center justify-center rounded-md text-[#7fe3f2]">
                {detalhe.imagem ? <IconeItem sprite={detalhe.imagem} size={76} /> : <IconePixel nome="saco" size={68} />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-grimorio text-2xl font-bold leading-tight text-[#eafcff]">{detalhe.nome}</h3>
                <p className="mt-1 text-sm text-[#8fc6d4]">
                  {ROTULO_CATEGORIA_ITEM[detalhe.categoria]} · {detalhe.grupo} · {detalhe.fonte}
                </p>
                <p className="mt-1 flex flex-wrap gap-1 text-xs font-bold">
                  {possuidos.has(normalizarNome(detalhe.nome)) && (
                    <span className="rounded-full bg-[#4a6741] px-2 py-0.5 text-white">No inventário</span>
                  )}
                  {planejados.has(detalhe.nome) && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#07131c] bg-[#fea61e] px-2 py-0.5 text-[#24313a]"><IconePixel nome="hud-estrela" size={14} /> Planejado</span>
                  )}
                </p>
              </div>
              <button type="button" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 text-[#cfe9ef]"
                aria-label="Fechar detalhe da Wiki" onClick={() => setDetalheNome(null)}>
                <X size={18} />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2">
              {linhasComparacao.map((linha) => (
                <div key={linha.rotulo} className="painel-inventario rounded-md px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#35d0e6]">{linha.rotulo}</dt>
                  <dd className="mt-0.5 font-semibold text-[#eafcff]">{linha.valor(detalhe)}</dd>
                </div>
              ))}
              {detalhe.quantidadePadrao > 1 && (
                <div className="painel-inventario rounded-md px-3 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#35d0e6]">Pacote</dt>
                  <dd className="mt-0.5 font-semibold text-[#eafcff]">{detalhe.quantidadePadrao} unidades</dd>
                </div>
              )}
            </dl>
            {detalhe.propriedades && (
              <p className="mt-4 leading-relaxed text-[#cfe9ef]">
                <strong className="text-[#eafcff]">Propriedades:</strong> {detalhe.propriedades}
              </p>
            )}
            {detalhe.descricao && (
              <p className="mt-3 whitespace-pre-wrap leading-relaxed text-[#cfe9ef]">{detalhe.descricao}</p>
            )}
            <EfeitosLigados fonteTipo="item" nome={detalhe.nome} detalhado
              descricao={`${detalhe.descricao ?? ""} ${detalhe.propriedades ?? ""}`}
              abrirEfeito={abrirEfeito
                ? (efeitoId) => { setDetalheNome(null); abrirEfeito(efeitoId); }
                : undefined} />
            <p className="mt-4 flex items-start gap-1.5 text-sm text-[#8fc6d4]">
              <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
              Consulta apenas: para ter este item, encontre um mercador que o tenha na
              prateleira e compre na aba Loja — ou saqueie, receba como recompensa na
              história ou escolha na criação, se for equipamento inicial.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" disabled={!p}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#35d0e6] bg-gradient-to-b from-[#1b5b74] to-[#12303f] px-3 py-2 font-semibold text-[#eafcff] disabled:opacity-50"
                aria-pressed={planejados.has(detalhe.nome)}
                aria-label={planejados.has(detalhe.nome)
                  ? `Tirar ${detalhe.nome} da lista de desejos no detalhe da Wiki`
                  : `Planejar ${detalhe.nome} na lista de desejos no detalhe da Wiki`}
                onClick={() => alternarPlanejado(detalhe)}>
                <IconePixel nome="hud-estrela" size={16} /> {planejados.has(detalhe.nome) ? "Planejado" : "Planejar"}
              </button>
              <button type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-3 py-2 font-medium text-[#cfe9ef]"
                aria-pressed={comparar.includes(detalhe.nome)}
                aria-label={`${comparar.includes(detalhe.nome) ? "Tirar" : "Adicionar"} ${detalhe.nome} à comparação a partir do detalhe`}
                onClick={() => { alternarComparar(detalhe.nome); setDetalheNome(null); }}>
                <Scale size={15} /> Comparar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Árvore de habilidades (visual de skill tree) ----------
// Três galhos a partir da base, como na referência: verde = poderes gerais,
// amarelo = classe, vermelho = raça/origem/devoção. Mostra TODAS as
// habilidades ativas e passivas do catálogo (ver habilidades.ts), agrupadas
// por categoria dentro de cada galho; o status de cada nó é calculado contra
// a ficha real e só dá para desbloquear quem cumpre todos os requisitos.
// Arrastar para navegar, pinça/botões para zoom, busca centraliza no nó.
// Performance no celular: durante o gesto (arrastar/pinça/roda) NADA
// re-renderiza — só o transform GPU da camada única muda, direto no DOM e
// coalescido por requestAnimationFrame; a vista só confirma no estado ao
// soltar (ou raramente, se o arrasto passar da margem pré-desenhada).
// Nós são memoizados, ícone/status/contagens calculam só quando a ficha ou
// o filtro muda, pulso/brilho/blur pausam durante o gesto (classe
// .arvore-gesto no theme.css) e, com o catálogo inteiro longe, os nós viram
// círculos simples (LOD) até aproximar.

const GALHOS: { id: GalhoId; rotulo: string; cor: string }[] = [
  { id: "gerais", rotulo: "Poderes Gerais", cor: "#2ee66b" },
  { id: "classe", rotulo: "Classe", cor: "#35d0e6" },
  { id: "origens", rotulo: "Raça · Origem · Devoção", cor: "#b48ce8" },
];

// Ícone do nó pelo efeito da habilidade (fogo, cura, defesa, furtivo...),
// recortado das folhas de sprites; bloqueada fica cinza e apagada. A escolha
// do ícone testa dezenas de regras de texto: fica em cache por habilidade,
// nunca recalcula a cada render.
const cacheIconeNo = new Map<string, string>();
function nomeIconeNo(no: { nome: string; categoria: string; tipo: string; descricao: string }): string {
  const chave = `${no.nome}|${no.categoria}|${no.tipo}|${no.descricao.slice(0, 60)}`;
  let icone = cacheIconeNo.get(chave);
  if (!icone) {
    icone = iconeHabilidadePixel(no.nome, no.categoria, no.tipo, no.descricao);
    cacheIconeNo.set(chave, icone);
  }
  return icone;
}
function iconeNoHabilidade(
  no: { nome: string; categoria: string; tipo: string; descricao: string; status: string },
  size: number,
): ReactNode {
  return (
    <IconePixel
      nome={nomeIconeNo(no)}
      size={size}
      className={no.status === "bloqueada" ? "opacity-45 grayscale" : ""}
    />
  );
}

function iconeGalho(id: GalhoId, size: number): ReactNode {
  if (id === "classe") return <IconePixel nome="hab-classe" size={size} />;
  if (id === "origens") return <IconePixel nome="hab-raca" size={size} />;
  return <IconePixel nome="hab-geral" size={size} />;
}

function iconeNatureza(natureza: Natureza, size: number): ReactNode {
  return <IconePixel nome={natureza === "ativa" ? "hab-raio" : "hab-defesa"} size={size} />;
}

// Resumo de uma linha do que a habilidade faz: primeira frase do efeito,
// sem as linhas de fonte/benefício. Aparece no nó selecionado, nos
// resultados da busca/lista e na lista da ficha — o jogador lê o efeito
// sem precisar abrir a folha, e a folha traz o texto completo.
function resumoCurtoHabilidade(descricao: string): string {
  const linhas = descricao.split("\n").map((l) => l.trim()).filter(Boolean)
    .filter((l) => !l.startsWith("Fonte:")
      && !l.startsWith("Benefício da origem")
      && !l.startsWith("Poder único da origem"));
  const primeira = linhas[0] ?? "";
  const frase = primeira.split(/(?<=[.!?])\s+/)[0] ?? primeira;
  return frase.length > 180 ? `${frase.slice(0, 177).trimEnd()}…` : frase;
}

type NoPos = { no: NoHabilidade; x: number; y: number; r: number };
type GrupoPos = {
  categoria: string; galho: GalhoId; x: number; y: number;
  desbloqueadas: number; total: number;
};
type LayoutArvore = {
  nos: NoPos[];
  grupos: GrupoPos[];
  largura: number;
  altura: number;
  bases: Record<GalhoId, { x: number; y: number }>;
  topos: Record<GalhoId, number>;
  contagens: Record<GalhoId, { desbloqueadas: number; total: number }>;
};

// Nó da árvore memoizado: com a mesma posição/status/seleção ele nunca
// re-renderiza — confirmar a vista ao soltar o gesto só monta os nós que
// entraram na margem e desmonta os que saíram. Com `detalhe` desligado
// (catálogo inteiro com zoom afastado) vira só o círculo colorido, sem
// ícone/selo/rótulo/pulso: 1.884 nós leves até aproximar.
const NoArvore = memo(function NoArvore({ pos, cor, detalhe, ehSelecionado, aoTocar }: {
  pos: NoPos;
  cor: string;
  detalhe: boolean;
  ehSelecionado: boolean;
  aoTocar: (chave: string) => void;
}) {
  const no = pos.no;
  const bloqueada = no.status === "bloqueada";
  const disponivel = no.status === "disponivel";
  const selo = no.custoPM != null ? `${no.custoPM} PM`
    : no.nivelRequisito != null ? `Nv ${no.nivelRequisito}` : null;
  return (
    <button
      type="button"
      aria-label={`Habilidade ${no.nome}, ${no.categoria}, ${no.natureza === "ativa" ? "ativa" : "passiva"}, ${ROTULO_STATUS_HABILIDADE[no.status]}. Toque para ver o que faz`}
      aria-pressed={ehSelecionado}
      className="absolute flex flex-col items-center"
      style={{ left: pos.x - 52, top: pos.y - pos.r, width: 104 }}
      onClick={(e) => {
        e.stopPropagation();
        aoTocar(no.chave);
      }}
    >
      <span
        className="no-arvore-circulo relative flex items-center justify-center rounded-full"
        style={{
          width: pos.r * 2,
          height: pos.r * 2,
          background: bloqueada ? "#1c2431" : "#0d1b29",
          border: `3px solid ${bloqueada ? "#4c586a" : cor}`,
          color: bloqueada ? "#7e8a9c" : cor,
          boxShadow: ehSelecionado
            ? `0 0 0 3px #0a0f1e, 0 0 0 6px #ffffff, 0 0 22px ${cor}`
            : bloqueada || !detalhe
              ? "none"
              : `0 0 16px ${cor}88`,
        }}
      >
        {detalhe && disponivel && (
          <span aria-hidden className="pulso-no absolute inset-0 rounded-full border-2" style={{ borderColor: cor }} />
        )}
        {detalhe && iconeNoHabilidade(no, pos.r >= 27 ? 38 : 34)}
        {detalhe && (
          <span
            aria-hidden
            title={no.natureza === "ativa" ? "Ativa" : "Passiva"}
            className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border bg-[#0d1424]"
            style={{
              borderColor: bloqueada ? "#55606e" : cor,
              color: bloqueada ? "#9aa7ba" : cor,
            }}
          >
            {iconeNatureza(no.natureza, 15)}
          </span>
        )}
        {detalhe && (bloqueada ? (
          <span aria-hidden className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#55606e] bg-[#0d1424] text-[#9aa7ba]">
            <Lock size={11} />
          </span>
        ) : !disponivel && (
          <span aria-hidden className="absolute -bottom-1.5 -left-1.5">
            <IconePixel nome="hud-check" size={18} />
          </span>
        ))}
        {detalhe && selo && (
          <span
            aria-hidden
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border bg-[#0d1424] px-1.5 py-px text-[10px] font-bold leading-none"
            style={{ borderColor: bloqueada ? "#55606e" : cor, color: bloqueada ? "#9aa7ba" : cor }}
          >
            {selo}
          </span>
        )}
      </span>
      {detalhe && (
        <span
          className="no-arvore-rotulo mt-2.5 line-clamp-2 w-full text-center text-[11px] font-semibold leading-tight"
          style={{ color: bloqueada ? "#8b96a8" : "#e9eef8", textShadow: "0 1px 4px rgba(0,0,0,0.9)" }}
        >
          {no.nome}
        </span>
      )}
      {detalhe && ehSelecionado && (
        <span className="relative z-10 mt-1 line-clamp-3 w-[150px] rounded-lg bg-black/75 px-2 py-1 text-center text-[10px] font-medium leading-snug text-slate-100">
          {resumoCurtoHabilidade(no.descricao)}
        </span>
      )}
    </button>
  );
});

function ordenarGrupo(nos: NoHabilidade[]): NoHabilidade[] {
  const ordemStatus = { desbloqueada: 0, disponivel: 1, bloqueada: 2 } as const;
  const comparar = (a: NoHabilidade, b: NoHabilidade) =>
    ordemStatus[a.status] - ordemStatus[b.status] ||
    (a.nivelRequisito ?? 0) - (b.nivelRequisito ?? 0) ||
    a.nome.localeCompare(b.nome, "pt-BR");
  const porNome = new Map(nos.map((n) => [normalizar(n.nome), n]));
  const filhos = new Map<string, NoHabilidade[]>();
  const raizes: NoHabilidade[] = [];
  for (const no of nos) {
    const pai = no.parentNome ? porNome.get(normalizar(no.parentNome)) : undefined;
    if (pai && pai.chave !== no.chave) {
      const lista = filhos.get(pai.chave) ?? [];
      lista.push(no);
      filhos.set(pai.chave, lista);
    } else {
      raizes.push(no);
    }
  }
  const ordenados: NoHabilidade[] = [];
  const visitados = new Set<string>();
  const rec = (no: NoHabilidade) => {
    if (visitados.has(no.chave)) return;
    visitados.add(no.chave);
    ordenados.push(no);
    for (const filho of (filhos.get(no.chave) ?? []).sort(comparar)) rec(filho);
  };
  for (const raiz of raizes.sort(comparar)) rec(raiz);
  for (const no of [...nos].sort(comparar)) rec(no);
  return ordenados;
}

function calcularLayoutArvore(nos: NoHabilidade[], galhosVisiveis: GalhoId[]): LayoutArvore {
  const ESP_X = 96;
  const ESP_Y = 106;
  const colsPorGalho: Record<GalhoId, number> = galhosVisiveis.length === 1
    ? { gerais: 6, classe: 6, origens: 6 }
    : { gerais: 6, classe: 5, origens: 5 };

  type GalhoLayout = {
    id: GalhoId;
    grupos: { categoria: string; nos: NoHabilidade[]; linhas: number }[];
    largura: number;
    altura: number;
    contagem: { desbloqueadas: number; total: number };
  };

  const galhos: GalhoLayout[] = galhosVisiveis.map((id) => {
    const doGalho = nos.filter((n) => n.galho === id);
    const porCategoria = new Map<string, { ordem: number; nos: NoHabilidade[] }>();
    for (const no of doGalho) {
      const grupo = porCategoria.get(no.categoria) ?? { ordem: no.grupoOrdem, nos: [] };
      grupo.nos.push(no);
      porCategoria.set(no.categoria, grupo);
    }
    const cols = colsPorGalho[id];
    const grupos = [...porCategoria.entries()]
      .sort((a, b) => a[1].ordem - b[1].ordem || a[0].localeCompare(b[0], "pt-BR"))
      .map(([categoria, grupo]) => {
        const ordenados = ordenarGrupo(grupo.nos);
        return { categoria, nos: ordenados, linhas: Math.ceil(ordenados.length / cols) };
      });
    const altura = grupos.reduce((s, g) => s + 44 + g.linhas * ESP_Y, 0)
      + Math.max(0, grupos.length - 1) * 26;
    return {
      id, grupos, largura: cols * ESP_X, altura,
      contagem: {
        desbloqueadas: doGalho.filter((n) => n.status === "desbloqueada").length,
        total: doGalho.length,
      },
    };
  });

  const GAP = 40;
  const PAD = 32;
  let largura = galhos.reduce((s, g) => s + g.largura, 0)
    + GAP * Math.max(0, galhos.length - 1) + PAD * 2;
  if (largura < 760) {
    const extra = (760 - largura) / Math.max(1, galhos.length);
    for (const g of galhos) g.largura += extra;
    largura = 760;
  }
  const altura = Math.max(680, Math.max(0, ...galhos.map((g) => g.altura)) + 430);
  const baseY = altura - 196;
  const fundoConteudo = baseY - 132;

  const nosPos: NoPos[] = [];
  const gruposPos: GrupoPos[] = [];
  const bases = {} as LayoutArvore["bases"];
  const topos = {} as LayoutArvore["topos"];
  const contagens = {} as LayoutArvore["contagens"];
  for (const g of GALHOS) {
    bases[g.id] = { x: largura / 2, y: baseY };
    topos[g.id] = fundoConteudo;
    contagens[g.id] = { desbloqueadas: 0, total: 0 };
  }
  let cursorX = PAD;
  for (const galho of galhos) {
    const centroX = cursorX + galho.largura / 2;
    bases[galho.id] = { x: centroX, y: baseY };
    contagens[galho.id] = galho.contagem;
    const cols = colsPorGalho[galho.id];
    let fundo = fundoConteudo;
    for (const grupo of galho.grupos) {
      gruposPos.push({
        categoria: grupo.categoria, galho: galho.id, x: centroX, y: fundo - 20,
        desbloqueadas: grupo.nos.filter((n) => n.status === "desbloqueada").length,
        total: grupo.nos.length,
      });
      const gridCols = Math.min(cols, grupo.nos.length);
      const gridLargura = gridCols * ESP_X;
      grupo.nos.forEach((no, i) => {
        const col = i % cols;
        const linha = Math.floor(i / cols);
        nosPos.push({
          no,
          x: centroX - gridLargura / 2 + (col + 0.5) * ESP_X,
          y: fundo - 44 - 53 - linha * ESP_Y,
          r: no.tipo === "classe" ? 27 : 24,
        });
      });
      fundo -= 44 + grupo.linhas * ESP_Y + 26;
    }
    topos[galho.id] = fundo + 26;
    cursorX += galho.largura + GAP;
  }
  return { nos: nosPos, grupos: gruposPos, largura, altura, bases, topos, contagens };
}

function curvaVertical(x1: number, y1: number, x2: number, y2: number): string {
  const dy = Math.max(36, Math.abs(y2 - y1) / 2);
  const sinal = y2 < y1 ? -1 : 1;
  return `M ${x1} ${y1} C ${x1} ${y1 + sinal * dy}, ${x2} ${y2 - sinal * dy}, ${x2} ${y2}`;
}

type FiltroGalho = "todos" | GalhoId;
type FiltroNatureza = "todas" | Natureza;
type FiltroStatus = "todos" | StatusNo;

function ArvoreHabilidades({ p, acao, abrirEfeito, buscaInicial = "" }: {
  p: Personagem; acao: Acao; abrirEfeito: (efeitoId: string) => void; buscaInicial?: string;
}) {
  const catalogo = useRegras();
  if (!catalogo.dados) {
    return (
      <CarregandoCatalogo erro={catalogo.erro} tentarDeNovo={catalogo.tentarDeNovo}
        oQue="a árvore de habilidades (1.884 poderes do catálogo)" />
    );
  }
  return <ArvoreHabilidadesInterna p={p} acao={acao} regras={catalogo.dados}
    abrirEfeito={abrirEfeito} buscaInicial={buscaInicial} />;
}

function ArvoreHabilidadesInterna({ p, acao, regras, abrirEfeito, buscaInicial = "" }: {
  p: Personagem; acao: Acao; regras: DadosRegras;
  abrirEfeito: (efeitoId: string) => void; buscaInicial?: string;
}) {
  const destaqueHabilidades = useNovidadesVistas("habilidade", p.habilidades);
  const nosTodos = useMemo(() => montarNosArvore(p, regras), [p, regras]);
  const [busca, setBusca] = useState(buscaInicial);
  const [mostrarTodas, setMostrarTodas] = useState(false);
  // Chegou da Wiki de Efeitos tocando numa habilidade-fonte: busca por ela.
  useEffect(() => { if (buscaInicial) { setBusca(buscaInicial); setListaAberta(true); } }, [buscaInicial]);
  const [filtroGalho, setFiltroGalho] = useState<FiltroGalho>("todos");
  const [filtroNatureza, setFiltroNatureza] = useState<FiltroNatureza>("todas");
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>("todos");
  const [selecionadoChave, setSelecionadoChave] = useState<string | null>(null);
  const [fichaSelecionada, setFichaSelecionada] = useState<Habilidade | null>(null);
  const [listaAberta, setListaAberta] = useState(false);
  const [limiteLista, setLimiteLista] = useState(60);

  const buscando = busca.trim() !== "";
  const base = useMemo(
    () => (mostrarTodas || buscando ? nosTodos : nosTodos.filter((n) => n.doPersonagem)),
    [nosTodos, mostrarTodas, buscando],
  );
  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return base.filter((n) =>
      (filtroGalho === "todos" || n.galho === filtroGalho)
      && (filtroNatureza === "todas" || n.natureza === filtroNatureza)
      && (filtroStatus === "todos" || n.status === filtroStatus)
      && (!termo || normalizar(`${n.nome} ${n.categoria} ${n.descricao}`).includes(termo)));
  }, [base, busca, filtroGalho, filtroNatureza, filtroStatus]);
  const galhosVisiveis: GalhoId[] = filtroGalho === "todos"
    ? ["gerais", "classe", "origens"]
    : [filtroGalho];
  const layout = useMemo(
    () => calcularLayoutArvore(filtrados, galhosVisiveis),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtrados, filtroGalho],
  );
  const noSelecionado = useMemo(
    () => nosTodos.find((n) => n.chave === selecionadoChave) ?? null,
    [nosTodos, selecionadoChave],
  );
  // Detalhe da folha inferior: nó da árvore ou habilidade já registrada na
  // ficha (que pode ter nome próprio, ex.: "Aumento de Atributo (DES)").
  const selecionado: NoHabilidade | null = noSelecionado ?? (fichaSelecionada ? {
    chave: `ficha-detalhe:${fichaSelecionada.id}`,
    nome: fichaSelecionada.nome,
    galho: fichaSelecionada.tipo === "classe" ? "classe"
      : fichaSelecionada.tipo === "geral" || fichaSelecionada.tipo === "outro" ? "gerais" : "origens",
    categoria: "Na sua ficha",
    grupoOrdem: 0,
    tipo: fichaSelecionada.tipo,
    natureza: fichaSelecionada.custoPM != null ? "ativa" : "passiva",
    status: fichaSelecionada.status,
    podeDesbloquear: false,
    requisitos: fichaSelecionada.preRequisitos
      ? [{ rotulo: fichaSelecionada.preRequisitos, detalhe: "registrado na ficha", cumprido: fichaSelecionada.status === "desbloqueada" }]
      : [],
    descricao: fichaSelecionada.descricao
      || nosTodos.find((n) => normalizar(n.nome) === normalizar(fichaSelecionada.nome))?.descricao
      || "Sem descrição registrada na ficha.",
    custoPM: fichaSelecionada.custoPM,
    preRequisitosTexto: fichaSelecionada.preRequisitos,
    publicacao: "",
    automatica: false,
    repetivel: false,
    doPersonagem: true,
    fichaId: fichaSelecionada.id,
    nivelRequisito: null,
  } : null);
  const fecharDetalhe = () => { setSelecionadoChave(null); setFichaSelecionada(null); };
  const filtroAtivo = buscando || mostrarTodas || filtroGalho !== "todos"
    || filtroNatureza !== "todas" || filtroStatus !== "todos";

  // Contagens só recalculam quando a ficha muda — nunca durante o gesto.
  const { ativas, passivas, disponiveis } = useMemo(() => {
    const doPersonagem = nosTodos.filter((n) => n.doPersonagem);
    const contagemNatureza = (natureza: Natureza) => ({
      desbloqueadas: doPersonagem.filter((n) => n.natureza === natureza && n.status === "desbloqueada").length,
      total: doPersonagem.filter((n) => n.natureza === natureza).length,
    });
    return {
      ativas: contagemNatureza("ativa"),
      passivas: contagemNatureza("passiva"),
      disponiveis: doPersonagem.filter((n) => n.status === "disponivel").length,
    };
  }, [nosTodos]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const secaoRef = useRef<HTMLElement | null>(null);
  const camadaRef = useRef<HTMLDivElement | null>(null);
  // `view` é a vista CONFIRMADA (define quais nós estão desenhados e o LOD);
  // `viewRef` é a vista viva do gesto, aplicada direto no transform da
  // camada sem passar pelo React. As duas se igualam ao soltar o dedo.
  const [view, setView] = useState({ x: 0, y: 0, k: 0.5 });
  const viewRef = useRef(view);
  const confirmadaRef = useRef(view);
  const rafRef = useRef(0);
  const [tamanho, setTamanho] = useState({ w: 0, h: 0 });
  const ponteiros = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<{
    moveu: boolean;
    inicio: { x: number; y: number } | null;
    ultimo: { x: number; y: number } | null;
    pinca: { dist: number; cx: number; cy: number } | null;
  }>({ moveu: false, inicio: null, ultimo: null, pinca: null });

  const aplicarTransform = useCallback(() => {
    rafRef.current = 0;
    const camada = camadaRef.current;
    if (!camada) return;
    const v = viewRef.current;
    camada.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.k})`;
  }, []);
  // Coalesce os pointermove (podem vir mais rápido que a tela) num único
  // transform por quadro.
  const agendarTransform = useCallback(() => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(aplicarTransform);
  }, [aplicarTransform]);
  const confirmarView = useCallback(() => {
    confirmadaRef.current = viewRef.current;
    setView(viewRef.current);
  }, []);
  // Mudança programática (botões, enquadrar, busca): aplica já e confirma.
  const definirView = useCallback((nova: { x: number; y: number; k: number }) => {
    viewRef.current = nova;
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
    aplicarTransform();
    confirmarView();
  }, [aplicarTransform, confirmarView]);
  // Durante o gesto: pausa pulso/brilho/blur (theme.css) sem re-render.
  const marcarGesto = useCallback((ativo: boolean) => {
    secaoRef.current?.classList.toggle("arvore-gesto", ativo);
  }, []);

  const enquadrar = () => {
    const el = viewportRef.current;
    if (!el || el.clientWidth === 0) return;
    const k = Math.min(el.clientWidth / layout.largura, el.clientHeight / layout.altura, 1.1);
    definirView({
      k,
      x: (el.clientWidth - layout.largura * k) / 2,
      y: (el.clientHeight - layout.altura * k) / 2,
    });
  };

  // Vista inicial aproximada no galho da classe, com nós grandes o bastante
  // para tocar no celular (a árvore inteira fica no botão de enquadrar).
  // Afastada demais, o nó vira um pontinho de ~11 px e ninguém acerta o
  // toque nem lê o nome.
  const vistaInicial = () => {
    const el = viewportRef.current;
    if (!el || el.clientWidth === 0) return;
    const k = Math.max(0.42, Math.min(el.clientWidth / 780, 0.85));
    const baseY = layout.altura - 196;
    definirView({
      k,
      x: el.clientWidth / 2 - (layout.largura / 2) * k,
      y: el.clientHeight - 90 - baseY * k,
    });
  };

  useLayoutEffect(() => {
    vistaInicial();
    // Reenquadra ao trocar de personagem ou de filtro (não ao desbloquear).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, filtroGalho, filtroNatureza, filtroStatus, mostrarTodas]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const medir = () => setTamanho((t) =>
      t.w === el.clientWidth && t.h === el.clientHeight
        ? t
        : { w: el.clientWidth, h: el.clientHeight });
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    medir();
    return () => observador.disconnect();
  }, []);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  const centrarEm = (x: number, y: number, kAlvo?: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const k = kAlvo ?? Math.max(viewRef.current.k, 0.55);
    definirView({ k, x: el.clientWidth / 2 - x * k, y: el.clientHeight / 2 - y * k });
  };

  // Busca centraliza no melhor resultado (nome exato, depois do personagem).
  useEffect(() => {
    if (!buscando) return;
    const termo = normalizar(busca.trim());
    const candidatos = layout.nos.filter((n) => normalizar(n.no.nome).includes(termo));
    const alvo = candidatos.find((n) => normalizar(n.no.nome) === termo)
      ?? candidatos.find((n) => n.no.doPersonagem)
      ?? candidatos[0];
    if (alvo) centrarEm(alvo.x, alvo.y, 0.62);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  const zoomNoCentro = (fator: number) => {
    const el = viewportRef.current;
    const px = el ? el.clientWidth / 2 : 0;
    const py = el ? el.clientHeight / 2 : 0;
    const v = viewRef.current;
    const k = Math.max(0.08, Math.min(2.6, v.k * fator));
    const wx = (px - v.x) / v.k;
    const wy = (py - v.y) / v.k;
    definirView({ k, x: px - wx * k, y: py - wy * k });
  };

  // Roda do mouse: mesmo caminho do gesto — transform direto, confirma só
  // quando a roda para (debounce), sem re-render por tick.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let timer = 0;
    const aoRodar = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const fator = Math.exp(-e.deltaY * 0.0016);
      const v = viewRef.current;
      const k = Math.max(0.08, Math.min(2.6, v.k * fator));
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const wx = (px - v.x) / v.k;
      const wy = (py - v.y) / v.k;
      viewRef.current = { k, x: px - wx * k, y: py - wy * k };
      marcarGesto(true);
      agendarTransform();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        marcarGesto(false);
        confirmarView();
      }, 140);
    };
    el.addEventListener("wheel", aoRodar, { passive: false });
    return () => {
      el.removeEventListener("wheel", aoRodar);
      window.clearTimeout(timer);
    };
  }, [agendarTransform, confirmarView, marcarGesto]);

  const aoPressionar = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = viewportRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    if (ponteiros.current.size === 0) {
      gesto.current.moveu = false;
      gesto.current.inicio = { x: e.clientX, y: e.clientY };
    }
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesto.current.ultimo = { x: e.clientX, y: e.clientY };
    gesto.current.pinca = null;
  };

  // Confirmação rara no meio do gesto: só se o arrasto passar da margem
  // pré-desenhada (senão apareceria buraco) ou cruzar o LOD com folga.
  // No caminho normal — arrastar/pinçar dentro da margem — é zero render.
  const talvezConfirmarNoGesto = () => {
    const v = viewRef.current;
    const c = confirmadaRef.current;
    const muitos = filtrados.length > 450;
    const detalheConfirmado = !muitos || c.k >= 0.34;
    if (muitos && ((detalheConfirmado && v.k < 0.27) || (!detalheConfirmado && v.k > 0.42))) {
      confirmarView();
      return;
    }
    if (!detalheConfirmado) return; // LOD desenha todos os nós: sem buraco
    const margemTela = Math.min(560, Math.max(260 * c.k, Math.min(760 * c.k, 560)));
    const deslocou = Math.hypot(v.x - c.x, v.y - c.y);
    const razaoZoom = v.k / c.k;
    if (deslocou > margemTela * 0.6 || razaoZoom < 0.62 || razaoZoom > 1.6) {
      confirmarView();
    }
  };

  const aoMover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ponteiros.current.has(e.pointerId)) return;
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = viewportRef.current;
    if (ponteiros.current.size === 2 && el) {
      const [a, b] = [...ponteiros.current.values()];
      if (!a || !b) return;
      const rect = el.getBoundingClientRect();
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2 - rect.left;
      const cy = (a.y + b.y) / 2 - rect.top;
      const pinca = gesto.current.pinca;
      if (pinca && pinca.dist > 0) {
        const fator = dist / pinca.dist;
        const v = viewRef.current;
        const k = Math.max(0.08, Math.min(2.6, v.k * fator));
        const wx = (pinca.cx - v.x) / v.k;
        const wy = (pinca.cy - v.y) / v.k;
        viewRef.current = { k, x: cx - wx * k, y: cy - wy * k };
        gesto.current.moveu = true;
        marcarGesto(true);
        agendarTransform();
        talvezConfirmarNoGesto();
      }
      gesto.current.pinca = { dist, cx, cy };
      return;
    }
    const ultimo = gesto.current.ultimo;
    const inicio = gesto.current.inicio;
    if (ultimo && inicio) {
      // Folga de dedo: deslizar até 14 px ainda é toque, não arrasto.
      if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 14) gesto.current.moveu = true;
      if (gesto.current.moveu) {
        const dx = e.clientX - ultimo.x;
        const dy = e.clientY - ultimo.y;
        const v = viewRef.current;
        viewRef.current = { ...v, x: v.x + dx, y: v.y + dy };
        marcarGesto(true);
        agendarTransform();
        talvezConfirmarNoGesto();
      }
    }
    gesto.current.ultimo = { x: e.clientX, y: e.clientY };
  };

  const aoSoltar = (e: ReactPointerEvent<HTMLDivElement>) => {
    ponteiros.current.delete(e.pointerId);
    gesto.current.pinca = null;
    const restante = [...ponteiros.current.values()][0];
    gesto.current.ultimo = restante ?? null;
    if (restante) gesto.current.inicio = { ...restante };
    if (ponteiros.current.size === 0) {
      // Fim do gesto: aplica o transform final, retoma os efeitos e
      // confirma a vista uma única vez (re-virtualiza/LOD em volta dela).
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
      aplicarTransform();
      marcarGesto(false);
      if (gesto.current.moveu) confirmarView();
      window.setTimeout(() => { gesto.current.moveu = false; }, 90);
    }
  };

  const aoTocarNo = useCallback((chave: string) => {
    if (gesto.current.moveu) return;
    setFichaSelecionada(null);
    setSelecionadoChave(chave);
  }, []);

  const corGalho = (id: GalhoId) => GALHOS.find((g) => g.id === id)?.cor ?? "#35d0e6";

  // LOD: catálogo inteiro (1.884 nós) com zoom afastado desenha só círculos
  // simples, todos de uma vez (sem virtualizar, sem buraco ao arrastar);
  // aproximando, o detalhe volta. Árvore do personagem (centenas) é sempre
  // detalhada, como antes.
  const detalhe = filtrados.length <= 450 || view.k >= 0.34;

  // Detalhada: só desenha o que está na tela, com margem generosa em volta
  // para o arrasto não revelar buraco antes de confirmar a vista ao soltar.
  const margem = Math.min(760, Math.max(260, 560 / view.k));
  const visivel = (x: number, y: number) => tamanho.w === 0
    || (x >= (-view.x) / view.k - margem
      && x <= (tamanho.w - view.x) / view.k + margem
      && y >= (-view.y) / view.k - margem
      && y <= (tamanho.h - view.y) / view.k + margem);
  const nosVisiveis = detalhe ? layout.nos.filter((n) => visivel(n.x, n.y)) : layout.nos;

  // Linhas pai→filho pré-calculadas uma vez por layout (caminho, cor e
  // posição), numa camada SVG única; confirmar a vista só filtra quais
  // entram — sem normalizar nome nem montar curva a cada render.
  const ligacoesTodas = useMemo(() => {
    const posPorNome = new Map<string, NoPos[]>();
    for (const pos of layout.nos) {
      const chave = normalizar(pos.no.nome);
      const lista = posPorNome.get(chave) ?? [];
      lista.push(pos);
      posPorNome.set(chave, lista);
    }
    return layout.nos.flatMap((pos) => {
      if (!pos.no.parentNome) return [];
      const candidatos = posPorNome.get(normalizar(pos.no.parentNome)) ?? [];
      const pai = candidatos.find((c) => c.no.categoria === pos.no.categoria)
        ?? candidatos.find((c) => c.no.galho === pos.no.galho)
        ?? candidatos[0];
      if (!pai || pai.no.chave === pos.no.chave) return [];
      return [{
        chave: pos.no.chave,
        d: curvaVertical(pai.x, pai.y - pai.r, pos.x, pos.y + pos.r),
        cor: GALHOS.find((g) => g.id === pos.no.galho)?.cor ?? "#35d0e6",
        bloqueada: pos.no.status === "bloqueada",
        disponivel: pos.no.status === "disponivel",
        x: pos.x, y: pos.y, paiX: pai.x, paiY: pai.y,
      }];
    });
  }, [layout]);
  const ligacoes = detalhe
    ? ligacoesTodas.filter((l) => visivel(l.x, l.y) && visivel(l.paiX, l.paiY))
    : ligacoesTodas;

  // Pegar habilidade na árvore NÃO é livre: só com escolha de poder
  // pendente (1 por nível ganho), consumida ao escolher. Sem pendência,
  // tocar no nó só mostra a descrição e o aviso de subir de nível.
  const pendentes = p.escolhasPoderPendentes;
  const escolher = (no: NoHabilidade) => {
    if (pendentes <= 0 || !no.podeDesbloquear) return;
    const paiFichaId = no.parentNome
      ? nosTodos.find((n) => normalizar(n.nome) === normalizar(no.parentNome ?? "") && n.fichaId != null)?.fichaId
      : undefined;
    acao(async () => {
      await api.escolherPoderDaArvore({
        personagemId: p.id,
        nome: no.nome,
        tipo: no.tipo,
        descricao: no.descricao.slice(0, 4000),
        custoPM: no.custoPM,
        preRequisitos: (no.preRequisitosTexto
          || no.requisitos.map((r) => r.rotulo).join(", ")).slice(0, 500),
        parentId: paiFichaId ?? null,
        fichaId: no.status === "disponivel" ? no.fichaId ?? null : null,
        repetivel: no.repetivel,
      });
      setSelecionadoChave(null);
    });
  };

  const chip = (ativo: boolean) =>
    `inline-flex items-center gap-1 rounded-md border-2 border-[#07131c] px-2.5 py-1 text-[13px] font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] transition active:translate-y-[1px] ${
      ativo
        ? "bg-[#1b8fd6] text-white"
        : "bg-[#fff3d6] text-[#24313a]"
    }`;
  const btnZoom =
    "flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur";

  // Quem cumpre os requisitos vem primeiro: é o que dá para escolher ao
  // subir de nível; depois as que já tem e por último as bloqueadas.
  const resultados = useMemo(() => [...filtrados].sort((a, b) =>
    ({ disponivel: 0, desbloqueada: 1, bloqueada: 2 } as const)[a.status]
    - ({ disponivel: 0, desbloqueada: 1, bloqueada: 2 } as const)[b.status]
    || a.nome.localeCompare(b.nome, "pt-BR")), [filtrados]);

  // Descrição da árvore por nome, para a lista da ficha mostrar o efeito
  // mesmo quando a habilidade registrada não tem descrição própria.
  const descricaoPorNome = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const no of nosTodos) {
      const chave = normalizar(no.nome);
      if (!mapa.has(chave)) mapa.set(chave, no.descricao);
    }
    return mapa;
  }, [nosTodos]);

  return (
    <div>
      {pendentes > 0 ? (
        <p className="mb-3 rounded-xl border-2 border-[#fea61e] bg-[#2a1e05] px-3.5 py-3 text-base font-semibold leading-snug text-[#ffe9bd]" role="status">
          ✨ Você tem {pendentes} {pendentes === 1 ? "escolha de poder pendente" : "escolhas de poder pendentes"} (nível {p.nivel}).
          <span className="mt-0.5 block text-sm font-normal text-[#f5d9a0]">
            Toque numa habilidade que cumpre os requisitos, leia o que ela faz e escolha — cada escolha usa 1 pendência.
          </span>
        </p>
      ) : (
        <p className="mb-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3.5 py-3 text-sm leading-snug text-[var(--dim)]" role="status">
          Sem escolha de poder pendente. Habilidade que <strong className="text-[var(--text)]">cumpre os requisitos</strong> ainda
          não é sua: você poderá escolher <strong className="text-[var(--text)]">1 ao subir de nível</strong>. Toque em qualquer
          habilidade para ver o que ela faz.
        </p>
      )}
      <div className="mb-3 space-y-2">
        <label className="relative block">
          <span className="sr-only">Buscar habilidade na árvore</span>
          <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input
            className="campo pl-9"
            aria-label="Buscar habilidade na árvore"
            placeholder="Buscar pelo nome ou pelo efeito (ex.: Trespassar, cura, fogo…)"
            value={busca}
            onChange={(e) => { setBusca(e.target.value); setLimiteLista(60); }}
          />
        </label>
        <button
          type="button"
          className={chip(listaAberta)}
          aria-pressed={listaAberta}
          aria-label={listaAberta ? "Ocultar lista de habilidades" : "Ver habilidades em lista, com o que cada uma faz"}
          onClick={() => { setListaAberta((v) => !v); setLimiteLista(60); }}
        >
          {listaAberta ? "Ocultar lista" : "Ver em lista — o que cada habilidade faz"}
        </button>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro por galho">
          <button type="button" className={chip(filtroGalho === "todos")} aria-pressed={filtroGalho === "todos"}
            onClick={() => setFiltroGalho("todos")}>Todos os galhos</button>
          {GALHOS.map((g) => (
            <button key={g.id} type="button" className={chip(filtroGalho === g.id)}
              aria-pressed={filtroGalho === g.id} onClick={() => setFiltroGalho(g.id)}>
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: g.cor }} />
              {g.rotulo}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span role="group" aria-label="Filtro por natureza" className="flex flex-wrap gap-1.5">
            <button type="button" className={chip(filtroNatureza === "todas")} aria-pressed={filtroNatureza === "todas"}
              onClick={() => setFiltroNatureza("todas")}>Ativas e passivas</button>
            <button type="button" className={chip(filtroNatureza === "ativa")} aria-pressed={filtroNatureza === "ativa"}
              onClick={() => setFiltroNatureza("ativa")}><IconePixel nome="hab-raio" size={16} /> Ativas</button>
            <button type="button" className={chip(filtroNatureza === "passiva")} aria-pressed={filtroNatureza === "passiva"}
              onClick={() => setFiltroNatureza("passiva")}><IconePixel nome="hab-defesa" size={16} /> Passivas</button>
          </span>
          <span role="group" aria-label="Filtro por status" className="flex flex-wrap gap-1.5">
            <button type="button" className={chip(filtroStatus === "todos")} aria-pressed={filtroStatus === "todos"}
              onClick={() => setFiltroStatus("todos")}>Todos os status</button>
            <button type="button" className={chip(filtroStatus === "desbloqueada")} aria-pressed={filtroStatus === "desbloqueada"}
              onClick={() => setFiltroStatus("desbloqueada")}>Já tem</button>
            <button type="button" className={chip(filtroStatus === "disponivel")} aria-pressed={filtroStatus === "disponivel"}
              onClick={() => setFiltroStatus("disponivel")}>Cumpre requisitos</button>
            <button type="button" className={chip(filtroStatus === "bloqueada")} aria-pressed={filtroStatus === "bloqueada"}
              onClick={() => setFiltroStatus("bloqueada")}>Bloqueadas</button>
          </span>
        </div>
        <label className="flex items-start gap-2 text-sm font-medium">
          <input type="checkbox" className="mt-0.5 h-5 w-5" checked={mostrarTodas}
            onChange={(e) => setMostrarTodas(e.target.checked)} />
          <span>
            Mostrar todas as habilidades do catálogo
            <span className="block text-[13px] font-normal text-[var(--dim)]">
              Inclui poderes de outras classes, raças, origens e divindades — bloqueados
              até cumprir os requisitos. A busca também encontra todas.
            </span>
          </span>
        </label>
        <p className="text-sm text-[var(--dim)]" aria-live="polite">
          <strong className="text-[var(--text)]">{filtrados.length}</strong> de {base.length} habilidades na tela
          {" · do personagem: "}
          {" · "}<IconePixel nome="hab-raio" size={16} className="align-[-3px]" /> Ativas {ativas.desbloqueadas}/{ativas.total}
          {" · "}<IconePixel nome="hab-defesa" size={16} className="align-[-3px]" /> Passivas {passivas.desbloqueadas}/{passivas.total}
          {" · "}<strong className="text-[var(--text)]">{disponiveis} cumprem os requisitos</strong>
        </p>
      </div>

      <section
        ref={secaoRef}
        aria-label="Árvore de habilidades"
        className="arvore-habilidades relative h-[68dvh] min-h-[430px] overflow-hidden rounded-2xl border border-[#22304f] shadow-inner sm:h-[620px] lg:h-[min(800px,calc(100dvh-14rem))]"
        style={{
          background:
            "radial-gradient(ellipse at 50% 115%, #1d2c4e 0%, #0a0f1e 55%, #05070f 100%)",
        }}
      >
        <div
          ref={viewportRef}
          className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={aoPressionar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          onClick={(e) => {
            if (gesto.current.moveu) return;
            // Toque impreciso também abre a folha: vale o nó mais próximo
            // do dedo (até 56 px na tela), mesmo com o zoom afastado e o
            // círculo pequeno. Longe de qualquer nó, fecha o detalhe.
            const el = viewportRef.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const v = viewRef.current;
            let melhor: NoPos | null = null;
            let melhorDist = 56;
            for (const pos of layout.nos) {
              const dist = Math.hypot(pos.x * v.k + v.x - px, pos.y * v.k + v.y - py);
              if (dist < melhorDist) { melhorDist = dist; melhor = pos; }
            }
            if (melhor) aoTocarNo(melhor.no.chave);
            else fecharDetalhe();
          }}
        >
          <div
            ref={camadaRef}
            className="absolute left-0 top-0 origin-top-left will-change-transform"
            style={{
              width: layout.largura,
              height: layout.altura,
              transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.k})`,
            }}
          >
            <svg className="absolute inset-0" width={layout.largura} height={layout.altura} aria-hidden>
              {galhosVisiveis.map((id) => {
                const g = GALHOS.find((x) => x.id === id);
                if (!g) return null;
                const vazio = layout.contagens[id].total === 0;
                return (
                  <g key={`tronco-${id}`}>
                    <path
                      d={curvaVertical(layout.largura / 2, layout.altura + 18, layout.bases[id].x, layout.bases[id].y + 38)}
                      fill="none"
                      stroke={vazio ? "#33405a" : g.cor}
                      strokeWidth={5}
                      strokeLinecap="round"
                      opacity={0.9}
                    />
                    <path
                      d={curvaVertical(layout.bases[id].x, layout.bases[id].y - 38, layout.bases[id].x, layout.topos[id])}
                      fill="none"
                      stroke={vazio ? "#33405a" : g.cor}
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.3}
                    />
                  </g>
                );
              })}
              {ligacoes.map((l) => (
                <Fragment key={l.chave}>
                  {/* Brilho da linha como traço largo translúcido por baixo:
                      mesmo visual do drop-shadow, sem filtro SVG por linha. */}
                  {!l.bloqueada && (
                    <path
                      d={l.d}
                      fill="none"
                      stroke={l.cor}
                      strokeWidth={9}
                      strokeLinecap="round"
                      opacity={0.22}
                    />
                  )}
                  <path
                    d={l.d}
                    fill="none"
                    stroke={l.bloqueada ? "#46536a" : l.cor}
                    strokeWidth={l.bloqueada ? 2 : 3.5}
                    strokeLinecap="round"
                    strokeDasharray={l.disponivel ? "7 6" : undefined}
                    opacity={l.bloqueada ? 0.75 : 1}
                  />
                </Fragment>
              ))}
            </svg>

            {detalhe && layout.grupos.filter((g) => visivel(g.x, g.y)).map((grupo) => (
              <div
                key={`${grupo.galho}-${grupo.categoria}`}
                aria-hidden
                className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-black/45 px-3 py-1 text-center backdrop-blur"
                style={{ left: grupo.x, top: grupo.y - 13 }}
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: corGalho(grupo.galho) }}>
                  {grupo.categoria}
                </span>
                <span className="ml-2 text-[11px] font-semibold text-slate-300">
                  {grupo.desbloqueadas}/{grupo.total}
                </span>
              </div>
            ))}

            {galhosVisiveis.map((id) => {
              const g = GALHOS.find((x) => x.id === id);
              if (!g) return null;
              const basePos = layout.bases[id];
              const contagem = layout.contagens[id];
              const vazio = contagem.total === 0;
              const sub = id === "classe"
                ? p.classe
                : id === "gerais"
                  ? "combate · destino · magia · Tormenta"
                  : [p.raca, p.origem, p.devocao].filter(Boolean).join(" · ");
              return (
                <div key={id} aria-hidden>
                  <div
                    className="no-arvore-circulo absolute flex items-center justify-center rounded-full"
                    style={{
                      left: basePos.x - 38,
                      top: basePos.y - 38,
                      width: 76,
                      height: 76,
                      background: vazio ? "#232d3f" : g.cor,
                      border: `3px solid ${vazio ? "#3d4a61" : g.cor}`,
                      color: vazio ? "#66738a" : "#0a0f1e",
                      boxShadow: vazio ? "none" : `0 0 26px ${g.cor}99`,
                    }}
                  >
                    {iconeGalho(id, 34)}
                  </div>
                  <div className="absolute text-center" style={{ left: basePos.x - 130, top: basePos.y + 50, width: 260 }}>
                    <div className="inline-block rounded-xl bg-black/35 px-3 py-1.5">
                      <p
                        className="text-[13px] font-bold uppercase tracking-[0.18em]"
                        style={{ color: vazio ? "#5f6d84" : g.cor, textShadow: "0 1px 6px rgba(0,0,0,0.95)" }}
                      >
                        {g.rotulo}
                      </p>
                      <p
                        className="text-[34px] font-extrabold leading-none"
                        style={{ color: vazio ? "#5f6d84" : g.cor, textShadow: "0 1px 6px rgba(0,0,0,0.95)" }}
                      >
                        {contagem.desbloqueadas}
                        <span className="text-[20px] opacity-70">/{contagem.total}</span>
                      </p>
                      {sub && (
                        <p className="mt-1 text-[11px] font-medium text-slate-400" style={{ textShadow: "0 1px 4px rgba(0,0,0,0.95)" }}>
                          {sub}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {nosVisiveis.map((pos) => (
              <NoArvore
                key={pos.no.chave}
                pos={pos}
                cor={corGalho(pos.no.galho)}
                detalhe={detalhe}
                ehSelecionado={selecionadoChave === pos.no.chave}
                aoTocar={aoTocarNo}
              />
            ))}
          </div>
        </div>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1 rounded-2xl bg-black/40 px-2.5 py-2 text-[10px] font-medium text-slate-200 backdrop-blur sm:text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#35d0e6]" /> Já tem
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-[#35d0e6] bg-transparent" /> Cumpre requisitos
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-400">
            <Lock size={11} /> Bloqueada
          </span>
          <span className="inline-flex items-center gap-1.5">
            <IconePixel nome="hab-raio" size={15} /> Ativa · <IconePixel nome="hab-defesa" size={15} /> Passiva
          </span>
        </div>

        <div className="absolute right-3 top-3 flex gap-1.5">
          <button type="button" className={btnZoom} aria-label="Diminuir zoom da árvore" onClick={() => zoomNoCentro(1 / 1.3)}>
            <ZoomOut size={17} />
          </button>
          <button type="button" className={btnZoom} aria-label="Aumentar zoom da árvore" onClick={() => zoomNoCentro(1.3)}>
            <ZoomIn size={17} />
          </button>
          <button type="button" className={btnZoom} aria-label="Enquadrar árvore inteira" onClick={enquadrar}>
            <Maximize size={16} />
          </button>
        </div>

        <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/40 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur">
          Arraste · pinça p/ zoom · toque num nó
        </p>

        {filtrados.length === 0 && (
          <p className="pointer-events-none absolute left-1/2 top-20 w-[min(90%,360px)] -translate-x-1/2 rounded-xl border border-[#33415e] bg-black/50 px-4 py-3 text-center text-sm text-slate-200 backdrop-blur">
            Nenhuma habilidade com esses filtros. Ajuste a busca ou limpe os filtros
            para ver a árvore inteira.
          </p>
        )}
      </section>

      {selecionado && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhe da habilidade ${selecionado.nome}`}
          onClick={fecharDetalhe}
        >
          <div
            className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-2 border-[#22304f] bg-[#0d1424] px-5 pb-safe pt-4 text-slate-100 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-600 sm:hidden" aria-hidden />
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: selecionado.status === "bloqueada" ? "#1c2431" : "#0d1b29",
                  border: `3px solid ${selecionado.status === "bloqueada" ? "#4c586a" : corGalho(selecionado.galho)}`,
                  color: selecionado.status === "bloqueada" ? "#7e8a9c" : corGalho(selecionado.galho),
                }}
              >
                {iconeNoHabilidade(selecionado, 42)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-grimorio text-2xl font-bold leading-tight">{selecionado.nome}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-slate-300">
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold"
                    style={{ borderColor: corGalho(selecionado.galho), color: corGalho(selecionado.galho) }}
                  >
                    {iconeNatureza(selecionado.natureza, 16)}
                    {selecionado.natureza === "ativa" ? "Ativa" : "Passiva"}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 font-semibold ${
                    selecionado.status === "desbloqueada"
                      ? "border-emerald-400 text-emerald-200"
                      : selecionado.status === "disponivel"
                        ? "border-[#fea61e] text-[#ffe9bd]"
                        : "border-[#4c586a] text-slate-400"
                  }`}>
                    {selecionado.status === "desbloqueada"
                      ? "✓ Já tem esta habilidade"
                      : selecionado.status === "disponivel"
                        ? "Cumpre os requisitos — ainda não tem"
                        : "Bloqueada"}
                  </span>
                  {selecionado.custoPM != null && (
                    <span className="rounded-full border border-[#33415e] px-2 py-0.5 font-semibold">
                      Custa {selecionado.custoPM} PM
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  {selecionado.categoria}
                  {selecionado.repetivel && " · pode pegar mais de uma vez"}
                  {selecionado.automatica && " · automática da classe/raça"}
                </p>
              </div>
              <button
                type="button"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#33415e] bg-[#16203a] text-slate-100"
                aria-label="Fechar detalhe da habilidade"
                onClick={fecharDetalhe}
              >
                <X size={18} />
              </button>
            </div>

            <h4 className="mt-5 font-grimorio text-lg font-bold">O que faz</h4>
            <div className="mt-1 space-y-1.5">
              {selecionado.descricao.split("\n").map((linha, i) => (
                <p
                  key={i}
                  className={/^(Fonte:|Efeito registrado:|Benefício da origem|Poder único da origem)/.test(linha)
                    ? "text-sm leading-relaxed text-slate-400"
                    : "text-base leading-relaxed text-slate-100"}
                >
                  {linha}
                </p>
              ))}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {selecionado.natureza === "ativa"
                ? "Habilidade ativa: exige ação, reação ou gasto de PM para usar (o custo está na descrição)."
                : "Habilidade passiva: bônus ou efeito permanente/automático, sem gastar ação."}
              {selecionado.automatica && selecionado.status === "desbloqueada"
                && " Automática: entra sozinha quando o nível é alcançado, sem gastar escolha."}
            </p>

            <EfeitosLigados fonteTipo="habilidade" nome={selecionado.nome} detalhado
              descricao={selecionado.descricao}
              abrirEfeito={(efeitoId) => { fecharDetalhe(); abrirEfeito(efeitoId); }} />

            <h4 className="mt-5 font-grimorio text-lg font-bold">Pré-requisitos</h4>
            {selecionado.requisitos.length === 0 ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-base text-emerald-300">
                <IconePixel nome="hud-check" size={18} /> Sem pré-requisitos.
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1.5">
                {selecionado.requisitos.map((r) => (
                  <li key={r.rotulo} className="flex items-start gap-2 text-base leading-snug">
                    {r.cumprido
                      ? <IconePixel nome="hud-check" size={20} className="mt-0.5 shrink-0" />
                      : <IconePixel nome="hud-x" size={20} className="mt-0.5 shrink-0" />}
                    <span>
                      <strong className={r.cumprido ? "text-slate-100" : "text-red-200"}>{r.rotulo}</strong>
                      <span className="text-slate-400"> — {r.detalhe}</span>
                      <span className="sr-only">{r.cumprido ? " (cumprido)" : " (faltando)"}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {selecionado.status === "desbloqueada"
              && selecionado.requisitos.some((r) => !r.cumprido) && (
              <p className="mt-2 text-base text-amber-200">
                Já possui esta habilidade (registrada na ficha), mesmo com requisito
                não cumprido acima.
              </p>
            )}

            <div className="mb-2 mt-6">
              {selecionado.podeDesbloquear && pendentes > 0 ? (
                <>
                  <button
                    type="button"
                    className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-lg font-bold text-[#0a0f1e]"
                    style={{ background: corGalho(selecionado.galho) }}
                    aria-label={`Escolher ${selecionado.nome} usando uma escolha de poder pendente`}
                    onClick={() => escolher(selecionado)}
                  >
                    <IconePixel nome="hud-check" size={20} />
                    {selecionado.status === "desbloqueada"
                      ? "Escolher novamente"
                      : "Escolher esta habilidade"}
                  </button>
                  <p className="mt-2 text-center text-sm text-slate-300">
                    Usa 1 das suas {pendentes} {pendentes === 1 ? "escolha pendente" : "escolhas pendentes"}.
                  </p>
                </>
              ) : selecionado.status === "disponivel" ? (
                <>
                  <p className="rounded-xl border border-[#fea61e] bg-[#2a1e05] px-4 py-3 text-base font-semibold leading-snug text-[#ffe9bd]" role="status">
                    Você cumpre os requisitos — poderá escolher ao subir de nível.
                  </p>
                  <button
                    type="button"
                    disabled
                    className="mt-2 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#232d3f] px-4 py-3.5 text-lg font-bold text-slate-400"
                    aria-label={`Escolher ${selecionado.nome} (sem escolha de poder pendente)`}
                  >
                    <Lock size={17} /> Sem escolha pendente
                  </button>
                </>
              ) : selecionado.status === "bloqueada" ? (
                <button
                  type="button"
                  disabled
                  className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#232d3f] px-4 py-3.5 text-lg font-bold text-slate-400"
                  aria-label={`Escolher ${selecionado.nome} (bloqueada: faltam requisitos)`}
                >
                  <Lock size={17} /> Bloqueada — faltam requisitos
                </button>
              ) : (
                <span className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16203a] px-4 py-3.5 text-lg font-semibold text-emerald-200">
                  <IconePixel nome="hud-check" size={20} /> Já tem esta habilidade
                  {selecionado.repetivel && pendentes === 0
                    && " — para pegar de novo, ao subir de nível"}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {(listaAberta || filtroAtivo) && resultados.length > 0 && (
        <section aria-label="Resultados do filtro da árvore" className="mt-4">
          <h4 className="font-grimorio text-lg font-bold">
            {buscando ? `Resultados da busca (${resultados.length})` : `Habilidades (${resultados.length})`}
          </h4>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            Quem cumpre os requisitos vem primeiro. Toque numa habilidade para ler o que ela faz por completo.
          </p>
          <ul className="mt-2 grid overflow-hidden rounded-xl border border-[var(--border)] xl:grid-cols-2">
            {resultados.slice(0, limiteLista).map((no) => (
              <li key={no.chave} className="border-b border-[var(--border)]">
                <button
                  type="button"
                  className="flex w-full items-start gap-2 px-3 py-3 text-left"
                  aria-label={`Ver o que faz ${no.nome}, ${no.natureza === "ativa" ? "ativa" : "passiva"}, ${ROTULO_STATUS_HABILIDADE[no.status]}`}
                  onClick={() => {
                    setFichaSelecionada(null);
                    setSelecionadoChave(no.chave);
                    const pos = layout.nos.find((n) => n.no.chave === no.chave);
                    if (pos) centrarEm(pos.x, pos.y, 0.62);
                  }}
                >
                  {iconeNoHabilidade(no, 28)}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{no.nome}</span>
                    <span className="block text-[13px] text-[var(--dim)]">{no.categoria}</span>
                    <span className="mt-0.5 line-clamp-2 block text-sm leading-snug">
                      {resumoCurtoHabilidade(no.descricao)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-xs font-semibold">
                      {iconeNatureza(no.natureza, 15)}
                      {no.natureza === "ativa" ? "Ativa" : "Passiva"}
                    </span>
                    <span className="text-right text-[13px] font-medium leading-tight text-[var(--dim)]">
                      {ROTULO_STATUS_HABILIDADE[no.status]}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {resultados.length > limiteLista && (
            <button
              type="button"
              className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 font-semibold"
              aria-label={`Mostrar mais habilidades da lista, ${resultados.length - limiteLista} restantes`}
              onClick={() => setLimiteLista((n) => n + 60)}
            >
              Mostrar mais ({resultados.length - limiteLista} restantes)
            </button>
          )}
        </section>
      )}

      <section aria-label="Habilidades na ficha" className="mt-5">
        <h4 className="font-grimorio text-lg font-bold">
          Na sua ficha ({p.habilidades.filter((h) => h.status === "desbloqueada").length})
        </h4>
        <p className="mt-0.5 text-sm text-[var(--dim)]">
          As habilidades que {p.nome} realmente tem. Toque para ler o que cada uma faz.
        </p>
        {p.habilidades.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">Nenhuma habilidade registrada na ficha ainda.</p>
        ) : (
          <ul className="mt-2 grid overflow-hidden rounded-xl border border-[var(--border)] xl:grid-cols-2">
            {p.habilidades.map((h) => (
              <li key={h.id} className={`border-b border-[var(--border)] ${destaqueHabilidades.has(h.id) ? "quadro-novo" : ""}`}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 px-3 py-3 text-left"
                  aria-label={`Ver o que faz ${h.nome}, ${ROTULO_STATUS_HABILIDADE[h.status]}${destaqueHabilidades.has(h.id) ? ", habilidade nova" : ""}`}
                  onClick={() => { setSelecionadoChave(null); setFichaSelecionada(h); }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5 font-semibold leading-snug">
                      {h.nome}
                      {destaqueHabilidades.has(h.id) && <SeloNovo />}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-[var(--dim)]">
                      {resumoCurtoHabilidade(h.descricao || descricaoPorNome.get(normalizar(h.nome)) || "")
                        || "Toque para ver os detalhes."}
                    </span>
                  </span>
                  {h.custoPM != null && (
                    <span className="shrink-0 rounded-full border border-[var(--border)] px-2 py-0.5 text-xs font-semibold">
                      {h.custoPM} PM
                    </span>
                  )}
                  <span className="shrink-0 text-[13px] font-medium text-[var(--dim)]">
                    {ROTULO_STATUS_HABILIDADE[h.status]}
                  </span>
                </button>
                <div className="px-3 pb-2">
                  <EfeitosLigados fonteTipo="habilidade" nome={h.nome}
                    descricao={h.descricao || descricaoPorNome.get(normalizar(h.nome)) || ""}
                    abrirEfeito={abrirEfeito} />
                </div>
                {(h.cutinUrl || h.cutinPendente) && (
                  <div className="px-3 pb-3">
                    <CutInExibicao nomePersonagem={p.nome} nome={h.nome}
                      cutinUrl={h.cutinUrl} cutinPendente={h.cutinPendente} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HabilidadesTabBase({ p, acao, abrirEfeito, buscaFonte = "", buscaMagiaFonte = "" }: {
  p: Personagem; acao: Acao; abrirEfeito: (efeitoId: string) => void;
  buscaFonte?: string; buscaMagiaFonte?: string;
}) {
  const destaqueMagias = useNovidadesVistas("magia", p.magias);
  const [buscaMagia, setBuscaMagia] = useState("");
  useEffect(() => { if (buscaMagiaFonte) setBuscaMagia(buscaMagiaFonte); }, [buscaMagiaFonte]);
  const buscaMagiaAdiada = normalizar(useDeferredValue(buscaMagia).trim());
  const magias = p.magias.filter((m) =>
    !buscaMagiaAdiada
    || normalizar(`${m.nome} ${m.escola} ${m.circulo}`).includes(buscaMagiaAdiada));
  return (
    <div className="space-y-6">
      <section>
        <h3 className="font-grimorio mb-1 text-xl font-bold">Árvore de habilidades</h3>
        <p className="mb-3 flex items-start gap-1.5 text-sm text-[var(--dim)]">
          <Lock size={14} aria-hidden className="mt-0.5 shrink-0" />
          Cumprir os requisitos não dá a habilidade: ela só entra na ficha
          com escolha de poder pendente (1 por nível ganho). Toque em qualquer
          habilidade para ler o que ela faz, o custo e os requisitos.
        </p>
        <ArvoreHabilidades key={p.id} p={p} acao={acao} abrirEfeito={abrirEfeito}
          buscaInicial={buscaFonte} />
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-grimorio text-xl font-bold">Magias conhecidas</h3>
          {p.magias.length > 6 && (
            <label className="relative block w-full sm:w-56">
              <Search size={16} aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
              <input className="campo pl-8" aria-label="Buscar magia conhecida" value={buscaMagia}
                onChange={(e) => setBuscaMagia(e.target.value)} placeholder="Buscar magia…" />
            </label>
          )}
        </div>
        {p.magias.length === 0 ? (
          <Vazio texto="Nenhuma magia conhecida registrada — magias entram na criação, na subida de nível ou pelo mestre na história." />
        ) : magias.length === 0 ? (
          <Vazio texto={`Nenhuma magia encontrada para “${buscaMagia}”.`} />
        ) : (
          <ul className="space-y-2">
            {magias.map((m) => (
              <li key={m.id} className={`rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 ${destaqueMagias.has(m.id) ? "quadro-novo" : ""}`}>
                <div className="flex items-start gap-3">
                  <span className="slot-inventario flex h-12 w-12 shrink-0 items-center justify-center rounded-md">
                    <IconePixel nome={iconeMagiaPixel(m.nome, m.escola, m.descricao)} size={40} />
                  </span>
                  <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 font-semibold leading-snug">
                    {m.nome}
                    {destaqueMagias.has(m.id) && <SeloNovo />}
                    <span className="ml-2 rounded-full border border-[var(--mana)] px-2 py-0.5 text-xs font-bold text-[var(--mana)]">
                      {m.circulo}º círculo · {m.custoPM} PM
                    </span>
                  </p>
                  {m.escola && <p className="text-sm text-[var(--dim)]">{m.escola}</p>}
                  {m.descricao && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{m.descricao}</p>}
                  <EfeitosLigados fonteTipo="magia" nome={m.nome}
                    descricao={m.descricao} abrirEfeito={abrirEfeito} />
                  </div>
                </div>
                {(m.cutinUrl || m.cutinPendente) && (
                  <div className="mt-2.5">
                    <CutInExibicao nomePersonagem={p.nome} nome={m.nome}
                      cutinUrl={m.cutinUrl} cutinPendente={m.cutinPendente} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
const HabilidadesTab = memo(HabilidadesTabBase);

// ---------- Menu de JRPG (referências do jogador) ----------
// Grupo no padrão de composição da referência: personagens ocupando quase
// toda a altura da tela, um por coluna lado a lado, separados só por linhas
// verticais finas, arte sangrando até as bordas sem cartão/moldura, da
// cintura pra cima segurando a arma sobre fundo escuro quase limpo, com
// losango de nível (e losanguinhos ao redor), classe/raça, nome e barras
// finas PV verde / PM ciano sobrepostos na parte de baixo da coluna, sem
// caixa pesada atrás. Menu de seções à esquerda em texto fino (selecionada
// em faixa ciano) e barra inferior com o TO do grupo. Ficha com a mesma
// apresentação grande do personagem, miniaturas hexagonais, seções em
// faixa e painel de atributos com radar dos 6 atributos.

function LosangoNivel({ nivel, tamanho = 44 }: { nivel: number; tamanho?: number }) {
  return (
    <span className="losango shrink-0" style={{ width: tamanho, height: tamanho }} aria-label={`Nível ${nivel}`}>
      <span className="font-light leading-none text-white" style={{ fontSize: tamanho * 0.42 }}>{nivel}</span>
    </span>
  );
}

// Selo da referência: losango grande com o nível e losanguinhos menores ao
// redor (papel, classe, defesa e PV), sobreposto na base da coluna.
function SeloNivelBase({ p }: { p: Personagem }) {
  const arcano = /(arcanista|mago|feiticeiro|bruxo|clerigo|druida|bardo|mistico|miragem)/i
    .test(`${p.classe} ${p.caminho}`.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const pequenos: { posicao: string; icone: ReactNode }[] = [
    { posicao: "left-0 top-0", icone: <IconePixel nome={p.papel === "principal" ? "hud-coroa" : "hud-companhia"} size={16} /> },
    { posicao: "right-0 top-0", icone: <IconePixel nome={arcano ? "hab-magia" : "espada-longa"} size={16} /> },
    { posicao: "bottom-0 left-0", icone: <IconePixel nome="escudo-leve" size={16} /> },
    { posicao: "bottom-0 right-0", icone: <IconePixel nome="hud-pv" size={16} /> },
  ];
  return (
    <span className="relative block h-[92px] w-[76px] shrink-0" role="img" aria-label={`Nível ${p.nivel}`}>
      {pequenos.map((d, i) => (
        <span key={i} aria-hidden
          className={`losango absolute ${d.posicao} h-6 w-6 text-[#bfeef8] opacity-90`}>
          <span className="flex items-center justify-center">{d.icone}</span>
        </span>
      ))}
      <span className="absolute left-[16px] top-[24px]">
        <LosangoNivel nivel={p.nivel} tamanho={44} />
      </span>
    </span>
  );
}
const SeloNivel = memo(SeloNivelBase);

function BarraFinaBase({ rotulo, atual, max, cor, inicio = 0, critico = false }: {
  rotulo: string; atual: number; max: number; cor: string; inicio?: number; critico?: boolean;
}) {
  const pct = max > inicio ? Math.max(0, Math.min(100, ((atual - inicio) / (max - inicio)) * 100)) : 0;
  const iconeBarra = rotulo === "PV" ? "hud-pv" : rotulo === "PM" ? "hud-pm" : "hud-xp";
  return (
    <div className="flex items-center gap-1.5">
      <IconePixel nome={iconeBarra} size={16} />
      <span className="w-6 shrink-0 text-[11px] font-semibold tracking-widest text-[#cfe6ec]">{rotulo}</span>
      <span className="relative h-2.5 min-w-0 flex-1 rounded-[3px] border border-[#07131c] bg-[rgba(10,26,38,0.85)] shadow-[inset_0_1px_0_rgba(0,0,0,0.6)]">
        <span className={`barra-viva block h-full rounded-[2px] ${critico ? "pulso-critico" : ""}`}
          style={{
            width: `${pct}%`,
            background: `repeating-linear-gradient(90deg, transparent 0 7px, rgba(7,19,28,0.35) 7px 9px), linear-gradient(180deg, ${cor}, ${cor}b8)`,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 0 6px ${cor}66`,
          }} />
      </span>
      <span className="shrink-0 text-xs tabular-nums text-[#eafcff]">
        {fmt(atual)}<span className="text-[#9dbdc7]">/{fmt(max)}</span>
      </span>
    </div>
  );
}
const BarraFina = memo(BarraFinaBase);

function RadarAtributos({ p }: { p: Personagem }) {
  const cx = 100, cy = 96, r = 62;
  const ponto = (i: number, frac: number): [number, number] => {
    const ang = (Math.PI / 3) * i - Math.PI / 2;
    return [cx + r * frac * Math.cos(ang), cy + r * frac * Math.sin(ang)];
  };
  const anel = (frac: number) =>
    ATRIBUTOS.map((_, i) => ponto(i, frac).join(",")).join(" ");
  const forma = ATRIBUTOS.map((a, i) => {
    const frac = Math.max(0.07, Math.min(1, (p[a.chave] + 2) / 8));
    return ponto(i, frac).join(",");
  }).join(" ");
  return (
    <svg viewBox="0 0 200 192" className="mx-auto w-full max-w-[230px]" role="img"
      aria-label={`Radar de atributos: ${ATRIBUTOS.map((a) => `${a.nome} ${mod(p[a.chave])}`).join(", ")}`}>
      {[1, 0.66, 0.33].map((f) => (
        <polygon key={f} points={anel(f)} fill="none" stroke="rgba(127,216,232,0.4)" strokeWidth="1" />
      ))}
      {ATRIBUTOS.map((a, i) => {
        const [x, y] = ponto(i, 1);
        const [lx, ly] = ponto(i, 1.24);
        return (
          <g key={a.chave}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(127,216,232,0.35)" strokeWidth="1" />
            <text x={lx} y={ly - 2} textAnchor="middle" fontSize="10" fontWeight="600" fill="#7fd8e8">{a.sigla}</text>
            <text x={lx} y={ly + 10} textAnchor="middle" fontSize="11" fill="#eafcff">{mod(p[a.chave])}</text>
          </g>
        );
      })}
      <polygon points={forma} fill="rgba(127,240,200,0.32)" stroke="#a8f0d0" strokeWidth="1.6"
        style={{ filter: "drop-shadow(0 0 6px rgba(46,230,107,0.55))" }} />
    </svg>
  );
}

function PainelAtributosBase({ p }: { p: Personagem }) {
  const arma = p.itens.find((i) => i.equipado && i.categoria === "arma");
  const linhas: { rotulo: string; valor: string; icone: ReactNode }[] = [
    { rotulo: "PV máximo", valor: String(p.pvMax), icone: <IconePixel nome="hud-pv" size={20} /> },
    { rotulo: "PM máximo", valor: String(p.pmMax), icone: <IconePixel nome="hud-pm" size={20} /> },
    { rotulo: "Defesa", valor: String(p.defesa), icone: <IconePixel nome="hud-defesa" size={20} /> },
    { rotulo: "Iniciativa", valor: mod(p.iniciativa), icone: <IconePixel nome="hud-iniciativa" size={20} /> },
    { rotulo: "Deslocamento", valor: p.deslocamento || "—", icone: <IconePixel nome="hud-deslocamento" size={20} /> },
    { rotulo: "Fortitude", valor: mod(p.fortitude), icone: <IconePixel nome="hud-fortitude" size={20} /> },
    { rotulo: "Reflexos", valor: mod(p.reflexos), icone: <IconePixel nome="hud-reflexos" size={20} /> },
    { rotulo: "Vontade", valor: mod(p.vontade), icone: <IconePixel nome="hud-vontade" size={20} /> },
    {
      rotulo: "Ataque",
      valor: arma ? `${arma.nome}${arma.dano ? ` · ${arma.dano}` : ""}` : "—",
      icone: <IconePixel nome="hud-ataque" size={20} />,
    },
  ];
  return (
    <section className="painel-jrpg hidden h-fit p-4 lg:sticky lg:top-4 lg:block" aria-label={`Atributos de ${p.nome}`}>
      <h3 className="mb-2 flex items-center justify-center gap-2 text-center text-lg font-light tracking-wide"><IconePixel nome="hud-atributos" size={24} /> Atributos</h3>
      <RadarAtributos p={p} />
      <ul className="mt-3 space-y-1.5">
        {linhas.map((l) => (
          <li key={l.rotulo} className="linha-stat flex items-center gap-2 px-3 py-1.5 text-sm">
            <span className="text-[#7fd8e8]" aria-hidden>{l.icone}</span>
            <span className="min-w-0 flex-1 truncate">{l.rotulo}</span>
            <span className="shrink-0 tabular-nums text-[#eafcff]">{l.valor}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
const PainelAtributos = memo(PainelAtributosBase);

function MenuSecoesBase({ aba, onEscolher, compacto = false, novidades, lojaAberta = false }: {
  aba: Aba; onEscolher: (a: Aba) => void; compacto?: boolean;
  novidades?: Partial<Record<Aba, number>>;
  /** Loja só desbloqueia com mercador presente; sem ele, cadeado no menu. */
  lojaAberta?: boolean;
}) {
  return (
    <nav aria-label="Seções da ficha"
      className={compacto ? "grid grid-cols-1 gap-0.5" : "rolagem-grupo -mx-1 flex gap-1 overflow-x-auto px-1 pb-1.5 lg:mx-0 lg:grid lg:grid-cols-1 lg:gap-0.5 lg:overflow-visible lg:px-0 lg:pb-0"}>
      {ABAS.map((a) => {
        // Pisca e brilha em dourado (mesmo efeito da Loja) em toda aba
        // com novidade ainda não vista — menos Status e História, que
        // nunca piscam por novidade. Ao abrir a aba, a novidade é
        // marcada como vista (quadro amarelo) e o brilho para.
        const temNovidade = (novidades?.[a.id] ?? 0) > 0
          && a.id !== "status" && a.id !== "historia";
        return (
        <button key={a.id} type="button" aria-pressed={aba === a.id}
          aria-label={a.id === "loja" && !lojaAberta
            ? "Loja bloqueada — nenhum mercador presente"
            : a.id === "loja" ? "Loja aberta — mercador presente, entre para comprar" : undefined}
          onClick={() => onEscolher(a.id)}
          className={`faixa-menu flex min-h-11 items-center font-light tracking-wide ${
            // Loja disponível: pisca e brilha em dourado chamando
            // atenção enquanto o mercador estiver presente; fecha/
            // bloqueia, o brilho some junto. Aba com novidade ganha o
            // mesmo brilho até ser aberta e vista.
            a.id === "loja" && lojaAberta ? "loja-disponivel "
              : temNovidade ? "aba-novidade " : ""}${
            compacto ? "gap-1 px-1.5 py-2 text-[11px] leading-tight lg:gap-2 lg:px-3 lg:text-[15px] xl:text-base" : "shrink-0 gap-2 whitespace-nowrap px-3 py-2 text-[15px] lg:shrink xl:text-base"}`}>
          <IconePixel nome={a.icone} size={compacto ? 18 : 22} />
          <span className={compacto ? "min-w-0 [overflow-wrap:normal]" : "min-w-0 truncate"}>{a.rotulo}</span>
          {a.id === "loja" && !lojaAberta && <Lock size={14} aria-hidden className="shrink-0 opacity-80" />}
          {a.id === "loja" && lojaAberta && !compacto && (
            <span aria-hidden className="loja-aberta-selo shrink-0">Aberta</span>
          )}
          <ContadorNovidades quantidade={novidades?.[a.id] ?? 0} rotulo={a.rotulo} />
        </button>
        );
      })}
    </nav>
  );
}
const MenuSecoes = memo(MenuSecoesBase);

// Pedido do jogador: nada de quadros amarelos de aviso sobre os retratos,
// na ficha ou no inventário. Arte pendente continua gerando em segundo
// plano; na ficha fica só este botão discreto para cancelar a geração
// atual e começar uma nova, sem caixa cobrindo a arte.
function BotaoGerarArtesPendentes({ p, acao }: { p: Personagem; acao: Acao }) {
  const [disparou, setDisparou] = useState(false);
  useEffect(() => { setDisparou(false); }, [p.id]);
  const cutinsPendentes =
    p.habilidades.filter((h) => h.cutinPendente).length
    + p.magias.filter((m) => m.cutinPendente).length;
  const artePendente = p.artePendente || p.spritePendente || p.novaArtePedida || p.vitruvianoPendente;
  if (!artePendente && cutinsPendentes === 0) return null;
  return (
    <span className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className={btnSecundario}
        aria-label={`Cancelar a geração atual e gerar as artes pendentes de ${p.nome} de novo`}
        onClick={() => {
          setDisparou(true);
          acao(async () => { await api.gerarArtesPendentes({ id: p.id }); });
        }}>
        <Sparkles size={16} aria-hidden /> Cancelar e gerar artes de novo
      </button>
      {disparou && (
        <span role="status" className="text-[13px] text-[var(--dim)]">
          Nova geração disparada — as artes aparecem sozinhas quando ficarem prontas.
        </span>
      )}
    </span>
  );
}

function CartaoGrupoBase({ p, onAbrir, prioridade = false, destaqueNovo = false }: {
  p: Personagem; onAbrir: (p: Personagem) => void; prioridade?: boolean;
  destaqueNovo?: boolean;
}) {
  const pv = estadoPV(p);
  const pm = estadoPM(p);
  const novidades = totalNovidades(p);
  return (
    <button type="button" onClick={() => onAbrir(p)}
      aria-label={`Abrir ficha de ${p.nome}${destaqueNovo ? ", personagem novo" : ""}${novidades > 0 ? `, ${novidades} ${novidades === 1 ? "novidade" : "novidades"} na ficha` : ""}`}
      className={`cartao-companhia group relative block h-full min-w-[calc(100vw-7.75rem)] flex-1 snap-start overflow-hidden border-l border-[rgba(96,178,205,0.35)] bg-[#08141d] text-left last:border-r sm:min-w-[44%] lg:min-w-[185px] xl:min-w-[235px] 2xl:min-w-[290px] ${destaqueNovo ? "quadro-novo" : ""}`}>
      {/* Arte em altura cheia sangrando até as bordas da coluna, sem
          cartão nem moldura, como na referência */}
      <RetratoPersonagem p={p} prioridade={prioridade} className="absolute inset-0 h-full w-full transition-transform duration-300 group-hover:scale-[1.02]" />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,13,20,0.18)_0%,transparent_22%,transparent_52%,rgba(5,13,20,0.55)_78%,rgba(5,13,20,0.92)_100%)]" aria-hidden />
      {p.papel === "principal" && (
        <span className="absolute right-3 top-3 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" aria-label="Personagem principal">
          <IconePixel nome="hud-coroa" size={30} />
        </span>
      )}
      {(destaqueNovo || novidades > 0) && (
        <span className="absolute left-3 top-3 flex flex-col items-start gap-1">
          {destaqueNovo && <SeloNovo />}
          {novidades > 0 && (
            <span className="inline-flex items-center rounded-full border-2 border-[#07131c] bg-[#fea61e] px-1.5 py-px text-[11px] font-black leading-tight text-[#24313a] shadow-[0_2px_0_rgba(0,0,0,0.55)]">
              {novidades} {novidades === 1 ? "novidade" : "novidades"}
            </span>
          )}
        </span>
      )}
      {/* Informações sobrepostas na base da coluna, sem caixa atrás:
          losango de nível à esquerda, classe/raça e nome, barras finas */}
      <span className="texto-sobre-arte absolute inset-x-0 bottom-0 block p-3 sm:p-4">
        <span className="flex items-end gap-2">
          <SeloNivel p={p} />
          <span className="min-w-0 flex-1 pb-1">
            <span className="block truncate text-xs tracking-wide text-[#cfe6ec]">
              {p.classe || (p.papel === "principal" ? "Principal" : "Aliado")}
              {p.raca ? ` · ${p.raca}` : ""}
            </span>
            <span className="block break-words text-xl font-light leading-tight text-white sm:text-2xl">{p.nome}</span>
            <span className="mt-2 block space-y-1.5">
              <BarraFina rotulo="PV" atual={p.pvAtual} max={p.pvMax} cor={pv.cor} critico={pv.critico} />
              <BarraFina rotulo="PM" atual={p.pmAtual} max={p.pmMax} cor={pm.cor} />
              <BarraFina rotulo="XP" atual={p.xp} max={xpProximoNivel(p)} inicio={xpInicioDoNivel(p.nivel)} cor="#fea61e" />
            </span>
            <span className="mt-1.5 block truncate text-[11px] tracking-wide text-[#cfe6ec]">
              {pv.rotulo} · {fmt(p.dinheiroTO)} TO
              {p.condicoes.trim() ? ` · ${p.condicoes}` : ""}
            </span>
          </span>
        </span>
      </span>
    </button>
  );
}
const CartaoGrupo = memo(CartaoGrupoBase);

export function App() {
  const queryClient = useQueryClient();
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [aba, setAba] = useState<Aba>("status");
  const [tela, setTela] = useState<"grupo" | "ficha">("grupo");
  const [modal, setModal] = useState<Modal>(null);
  const [aviso, setAviso] = useState("");
  const [wikiBusca, setWikiBusca] = useState("");
  const [wikiSemPersonagem, setWikiSemPersonagem] = useState<"itens" | "efeitos" | null>(null);
  const abrirWiki = useCallback((nome = "") => {
    setWikiBusca(nome); setAba("wiki"); setTela("ficha");
    window.scrollTo({ top: 0 });
  }, []);
  // Vínculos efeito ↔ fonte: tocar num efeito ligado (habilidade/arma/
  // magia/status) abre a Wiki de Efeitos focada nele; tocar numa fonte na
  // Wiki volta para a habilidade/magia/item que pode aplicá-lo.
  const [efeitoFoco, setEfeitoFoco] = useState<string | null>(null);
  const [buscaFonteHabilidade, setBuscaFonteHabilidade] = useState("");
  const [buscaFonteMagia, setBuscaFonteMagia] = useState("");
  const abrirEfeito = useCallback((efeitoId: string) => {
    setEfeitoFoco(efeitoId);
    setWikiSemPersonagem((atual) => (atual ? "efeitos" : atual));
    setAba("wiki-efeitos");
    setTela("ficha");
  }, []);
  const abrirFonteEfeito = useCallback((tipo: TipoFonteEfeito, nome: string) => {
    if (tipo === "item") {
      abrirWiki(nome);
    } else if (tipo === "habilidade" || tipo === "magia") {
      setBuscaFonteHabilidade(tipo === "habilidade" ? nome : "");
      setBuscaFonteMagia(tipo === "magia" ? nome : "");
      setAba("habilidades");
      setTela("ficha");
      window.scrollTo({ top: 0 });
    }
  }, [abrirWiki]);

  const painel = useQuery({
    queryKey: ["personagens"],
    queryFn: () => api.listarPersonagens({}),
    // Arte gerando em segundo plano (retrato/sprite/vitruviano/cut-ins)
    // aparece sozinha na tela aberta, sem fechar e abrir o painel:
    // enquanto houver pendência, relê a ficha a cada 15 segundos. A
    // Loja também: ela desbloqueia/bloqueia pela cena (mestre abre ao
    // chegar no mercador e fecha ao sair), então a tela relê de tempos
    // em tempos para o cadeado abrir e fechar sozinho.
    refetchInterval: (query) => {
      const dados = query.state.data;
      const gerando = dados?.personagens.some((p) =>
        p.artePendente || p.spritePendente || p.novaArtePedida || p.vitruvianoPendente
        || p.habilidades.some((h) => h.cutinPendente)
        || p.magias.some((m) => m.cutinPendente));
      return gerando || dados?.loja ? 15000 : 30000;
    },
  });

  const acaoMutation = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => { await fn(); },
    onSuccess: () => {
      setAviso("");
      void queryClient.invalidateQueries({ queryKey: ["personagens"] });
    },
    onError: (e) => setAviso(e instanceof Error ? e.message : "Algo não deu certo. Tente de novo."),
  });
  const mutar = acaoMutation.mutate;
  const acao: Acao = useCallback((fn) => mutar(fn), [mutar]);
  const fechar = useCallback(() => setModal(null), []);

  const personagens = painel.data?.personagens ?? [];
  const selecionado = personagens.find((p) => p.id === selecionadoId) ?? personagens[0];
  const destaquePersonagens = useNovidadesVistas(
    "personagem", personagens, tela === "grupo" && personagens.length > 0,
  );
  const novidadesDiario = painel.data?.novidadesDiario;
  // Contagem por aba para o contador amarelo e o brilho pulsante.
  // Status e História nunca chamam atenção por novidade: efeito novo
  // conta para a Wiki de Efeitos (e continua visível no Status).
  const novidadesPorAba: Partial<Record<Aba, number>> = selecionado ? {
    "wiki-efeitos": contarNovos(selecionado.efeitos),
    atributos: contarNovos(selecionado.pericias),
    inventario: contarNovos(selecionado.itens),
    loja: painel.data?.loja ? contarNovos(painel.data.loja.estoque) : 0,
    habilidades: contarNovos(selecionado.habilidades) + contarNovos(selecionado.magias),
    conquistas: contarNovos(selecionado.conquistas)
      + (novidadesDiario
        ? novidadesDiario.criaturas + novidadesDiario.missoes
          + novidadesDiario.batalhas + novidadesDiario.npcs
        : 0),
  } : {};
  const temPrincipal = personagens.some((p) => p.papel === "principal");
  const totalTO = personagens.reduce((soma, p) => soma + p.dinheiroTO, 0);
  const abrirFicha = useCallback((p: Personagem, secao?: Aba) => {
    setSelecionadoId(p.id);
    if (secao) setAba(secao);
    setTela("ficha");
  }, []);
  const abrirSecaoDoGrupo = useCallback((a: Aba) => {
    if (selecionado) abrirFicha(selecionado, a);
  }, [selecionado, abrirFicha]);
  // Troca manual de seção limpa o foco vindo dos vínculos efeito ↔ fonte.
  const escolherAba = useCallback((a: Aba) => {
    setEfeitoFoco(null);
    setBuscaFonteHabilidade("");
    setBuscaFonteMagia("");
    setAba(a);
  }, []);

  return (
    <div className="fundo-jrpg min-h-screen text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="#08141d" />
      <main className={`mx-auto w-full max-w-[1680px] px-3 pt-3 sm:px-6 sm:pt-4 xl:px-10 ${
        tela === "grupo" && personagens.length > 0 ? "pb-14" : "pb-24"}`}>
        <div className="mb-3 flex flex-wrap items-center gap-2 sm:mb-4">
          <h1 className="inline-flex items-center gap-2 text-2xl font-light tracking-wide lg:text-[28px]">
            <IconePixel nome={tela === "ficha" && selecionado ? (ABAS.find((a) => a.id === aba)?.icone ?? "hud-companhia") : "hud-companhia"} size={30} />
            {tela === "ficha" && selecionado ? ABAS.find((a) => a.id === aba)?.rotulo : "Companhia"}
          </h1>
          <div className="ml-auto flex flex-wrap gap-2">
            {tela === "ficha" && personagens.length > 0 && (
              <button type="button" className={btnSecundario} onClick={() => setTela("grupo")}>
                <IconePixel nome="hud-companhia" size={20} /> Grupo
              </button>
            )}
            {!temPrincipal && personagens.length > 0 && (
              <button type="button" className={btnPrimario}
                onClick={() => setModal({ kind: "personagem", papel: "principal" })}>
                <IconePixel nome="hud-coroa" size={20} /> Personagem principal
              </button>
            )}
            {personagens.length > 0 && (
              <button type="button" className={btnSecundario}
                onClick={() => setModal({ kind: "personagem", papel: "aliado" })}>
                <Plus size={16} /> Aliado
              </button>
            )}
          </div>
        </div>

        {aviso && (
          <p role="alert" className="mb-4 border border-[#ff5545] bg-[rgba(80,18,14,0.55)] px-3 py-2 font-medium text-[#ffb3ab]">
            {aviso}
          </p>
        )}

        {painel.isPending ? (
          <p className="py-16 text-center text-[var(--dim)]">Abrindo o menu da companhia…</p>
        ) : painel.isError ? (
          <div className="painel-jrpg px-4 py-10 text-center">
            <p className="mb-3 font-medium">Não foi possível abrir o painel de personagens.</p>
            <button type="button" className={btnPrimario} onClick={() => void painel.refetch()}>
              Tentar de novo
            </button>
          </div>
        ) : personagens.length === 0 && wikiSemPersonagem ? (
          <section className="painel-jrpg p-4 sm:p-6"
            aria-label={wikiSemPersonagem === "efeitos" ? "Wiki de Efeitos" : "Wiki de Itens"}>
            <button type="button" className={`${btnSecundario} mb-4`}
              onClick={() => setWikiSemPersonagem(null)}>
              Voltar
            </button>
            {wikiSemPersonagem === "efeitos"
              ? <WikiEfeitosTab efeitoFoco={efeitoFoco}
                  onAbrirFonte={(tipo, nome) => {
                    if (tipo === "item") { setWikiBusca(nome); setWikiSemPersonagem("itens"); }
                  }} />
              : <WikiItensTab acao={acao} buscaInicial={wikiBusca} abrirEfeito={abrirEfeito} />}
          </section>
        ) : personagens.length === 0 ? (
          <section className="painel-jrpg px-5 py-12 text-center">
            <div className="mx-auto flex w-fit items-center justify-center p-3">
              <span className="losango h-16 w-16"><span><IconePixel nome="hud-historia" size={38} /></span></span>
            </div>
            <h2 className="mt-5 text-3xl font-light">Nenhum personagem ainda</h2>
            <p className="mx-auto mt-2 max-w-md leading-relaxed text-[var(--dim)]">
              Esta ficha começa em branco, esperando o protagonista da campanha em mundo
              aberto. Crie o personagem aqui ou no chat com o mestre — depois os aliados
              entram conforme a história os apresentar.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button type="button" className={btnPrimario}
                onClick={() => setModal({ kind: "personagem", papel: "principal" })}>
                <IconePixel nome="hud-coroa" size={20} /> Criar personagem principal
              </button>
              <button type="button" className={btnSecundario}
                onClick={() => setModal({ kind: "personagem", papel: "aliado" })}>
                <Plus size={16} /> Adicionar aliado
              </button>
              <button type="button" className={btnSecundario}
                onClick={() => { setWikiBusca(""); setWikiSemPersonagem("itens"); }}>
                <IconePixel nome="hud-wiki" size={20} /> Consultar Wiki de Itens
              </button>
              <button type="button" className={btnSecundario}
                onClick={() => setWikiSemPersonagem("efeitos")}>
                <IconePixel nome="hab-magia" size={20} /> Consultar Wiki de Efeitos
              </button>
            </div>
            <p className="mx-auto mt-4 max-w-md text-sm text-[var(--dim)]">
              Nas Wikis você descobre armas e itens para planejar a build e consulta
              condições, buffs e perigos, sem pegar nem ativar nada de graça:
              equipamento e efeitos entram na criação ou espontaneamente na história, pelo mestre.
            </p>
          </section>
        ) : tela === "grupo" || !selecionado ? (
          <div className="entrar-ficha grid h-[calc(100dvh-10.75rem)] min-h-[420px] grid-cols-[108px_minmax(0,1fr)] sm:grid-cols-[150px_minmax(0,1fr)] lg:h-[calc(100dvh-8.5rem)] lg:min-h-[520px] lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)]">
            <div className="min-w-0 pr-1.5 pt-1 lg:pr-3 lg:pt-2">
              <MenuSecoes compacto aba={aba} onEscolher={abrirSecaoDoGrupo} novidades={novidadesPorAba} lojaAberta={!!painel.data?.loja} />
              <p className="mt-4 hidden px-3 text-sm leading-relaxed text-[var(--dim)] lg:block">
                Toque num personagem para abrir a ficha dele, ou escolha uma seção
                para ir direto a ela.
              </p>
            </div>
            {/* Colunas lado a lado em altura cheia; no celular, desliza
                lateralmente entre os membros mantendo a altura cheia */}
            <div className="rolagem-grupo flex min-w-0 snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
              role="list" aria-label="Personagens da companhia">
              {personagens.map((p) => (
                <CartaoGrupo key={p.id} p={p} onAbrir={abrirFicha} prioridade={p.id === personagens[0]?.id}
                  destaqueNovo={destaquePersonagens.has(p.id)} />
              ))}
            </div>
          </div>
        ) : (
          <div key={selecionado.id} className="entrar-ficha grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)_290px] xl:grid-cols-[300px_minmax(0,1fr)_340px] xl:gap-6 2xl:grid-cols-[330px_minmax(0,1fr)_370px]">
            <aside>
              {/* Apresentação grande no mesmo padrão da referência: arte
                  sangrando sem moldura, cintura pra cima com a arma, e
                  nível/nome/barras sobrepostos na base */}
              <div className="relative aspect-square w-full overflow-hidden bg-[#08141d] sm:aspect-[16/10] lg:aspect-auto lg:h-[560px] xl:h-[640px]">
                <RetratoPersonagem p={selecionado} prioridade className="absolute inset-0 h-full w-full" />
                <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,13,20,0.18)_0%,transparent_22%,transparent_50%,rgba(5,13,20,0.55)_78%,rgba(5,13,20,0.92)_100%)]" aria-hidden />
                <BotaoFoto p={selecionado} acao={acao} />
                <div className="texto-sobre-arte absolute inset-x-0 bottom-0 p-3 sm:p-4">
                  <div className="flex items-end gap-2">
                    <SeloNivel p={selecionado} />
                    <div className="min-w-0 flex-1 pb-1">
                      <p className="truncate text-xs tracking-wide text-[#cfe6ec]">
                        {selecionado.classe || "Classe a definir"}
                        {selecionado.caminho ? ` (${selecionado.caminho})` : ""}
                      </p>
                      <h2 className="break-words text-2xl font-light leading-tight text-white">{selecionado.nome}</h2>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <BarraFina rotulo="PV" atual={selecionado.pvAtual} max={selecionado.pvMax}
                      cor={estadoPV(selecionado).cor} critico={estadoPV(selecionado).critico} />
                    <BarraFina rotulo="PM" atual={selecionado.pmAtual} max={selecionado.pmMax}
                      cor={estadoPM(selecionado).cor} />
                    <BarraFina rotulo="XP" atual={selecionado.xp} max={xpProximoNivel(selecionado)}
                      inicio={xpInicioDoNivel(selecionado.nivel)} cor="#fea61e" />
                  </div>
                  <p className="mt-1.5 truncate text-xs text-[#cfe6ec]">
                    {estadoPV(selecionado).rotulo} · {estadoPM(selecionado).rotulo} · {fmt(selecionado.dinheiroTO)} TO
                    {selecionado.condicoes.trim() ? ` · ${selecionado.condicoes}` : ""}
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <p className="text-sm text-[var(--dim)]">
                  {[selecionado.raca, selecionado.papel === "principal" ? "Personagem principal" : "Aliado"]
                    .filter(Boolean).join(" · ")}
                </p>
                {(selecionado.sexo || selecionado.origem || selecionado.devocao || selecionado.alinhamento || selecionado.tamanho) && (
                  <p className="text-sm text-[var(--dim)]">
                    {[
                      selecionado.sexo && `Sexo: ${selecionado.sexo}`,
                      selecionado.origem && `Origem: ${selecionado.origem}`,
                      selecionado.devocao && `Devoção: ${selecionado.devocao}`,
                      selecionado.alinhamento,
                      selecionado.tamanho && `Tamanho ${selecionado.tamanho}`,
                    ].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              <div className="mt-3 flex items-center gap-2" aria-label="Trocar de personagem">
                {personagens.map((p) => (
                  <button key={p.id} type="button" onClick={() => setSelecionadoId(p.id)}
                    aria-pressed={p.id === selecionado.id}
                    aria-label={`Ver ficha de ${p.nome}`}
                    title={p.nome}
                    className={`hexagono relative block h-14 w-12 shrink-0 overflow-hidden bg-[#0a1a26] transition ${
                      p.id === selecionado.id
                        ? "opacity-100 drop-shadow-[0_0_10px_rgba(23,182,217,0.75)]"
                        : "opacity-55 hover:opacity-90"}`}>
                    <RetratoPersonagem p={p} className="absolute inset-0 h-full w-full" />
                  </button>
                ))}
                <span className="ml-auto flex gap-1.5">
                  <button type="button" className={btnIcone} aria-label={`Editar história e aparência de ${selecionado.nome}`}
                    onClick={() => setModal({ kind: "personagem", papel: selecionado.papel, personagem: selecionado })}>
                    <Pencil size={16} />
                  </button>
                  <button type="button" className={btnIcone} aria-label={`Excluir ${selecionado.nome} do painel`}
                    onClick={() => setModal({ kind: "excluir-personagem", personagem: selecionado })}>
                    <Trash2 size={16} />
                  </button>
                </span>
              </div>
              <BotaoGerarArtesPendentes p={selecionado} acao={acao} />
              <p className="mt-2 text-xs text-[var(--dim)]">
                {selecionado.retratoUrl
                  ? "Foto/retrato na ficha — toque na câmera do retrato para trocar. Foto enviada por você tem prioridade."
                  : "Sem retrato/foto definido ainda — o desenho provisório não conta como arte final. O retrato está gerando automaticamente no molde obrigatório; ou toque na câmera para pôr uma foto sua."}
              </p>

              <div className="mt-4 hidden lg:block">
                <MenuSecoes aba={aba} onEscolher={escolherAba} novidades={novidadesPorAba} lojaAberta={!!painel.data?.loja} />
              </div>
            </aside>

            <section className="min-w-0" aria-label={`Ficha de ${selecionado.nome}`}>
              <div className="mb-3 lg:hidden">
                <MenuSecoes aba={aba} onEscolher={escolherAba} novidades={novidadesPorAba} lojaAberta={!!painel.data?.loja} />
              </div>
              <div key={`${selecionado.id}-${aba}`} className="entrar-ficha painel-jrpg p-3 sm:p-5 xl:p-6">
                {aba === "status" && <StatusTab p={selecionado} abrirEfeito={abrirEfeito} />}
                {aba === "atributos" && <AtributosTab p={selecionado} />}
                {aba === "wiki-efeitos" && (
                  <WikiEfeitosTab p={selecionado} efeitoFoco={efeitoFoco}
                    onAbrirFonte={abrirFonteEfeito} />
                )}
                {aba === "historia" && <HistoriaTab p={selecionado} abrir={setModal} />}
                {aba === "inventario" && (
                  <InventarioTab p={selecionado} acao={acao} abrirWiki={abrirWiki}
                    abrirEfeito={abrirEfeito} />
                )}
                {aba === "loja" && (
                  <LojaTab p={selecionado} loja={painel.data?.loja ?? null}
                    abrirWiki={abrirWiki} abrirEfeito={abrirEfeito} />
                )}
                {aba === "wiki" && (
                  <WikiItensTab p={selecionado} acao={acao} buscaInicial={wikiBusca}
                    abrirEfeito={abrirEfeito} />
                )}
                {aba === "habilidades" && (
                  <HabilidadesTab p={selecionado} acao={acao} abrirEfeito={abrirEfeito}
                    buscaFonte={buscaFonteHabilidade} buscaMagiaFonte={buscaFonteMagia} />
                )}
                {aba === "conquistas" && (
                  <DiarioTab nomePersonagem={selecionado.nome} conquistas={selecionado.conquistas} />
                )}
              </div>
            </section>

            <PainelAtributos p={selecionado} />
          </div>
        )}

        {!(tela === "grupo" && personagens.length > 0) && (
          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-sm text-[var(--dim)]">
            <IconePixel nome="hud-historia" size={18} /> Ficha viva da campanha: PV, PM, XP, itens,
            dinheiro e conquistas mudam na história, pelo mestre; aqui você consulta,
            planeja na Wiki, compra e vende só na Loja diante de um mercador presente, equipa, usa itens e põe a foto.
          </p>
        )}
      </main>

      <footer className="barra-inferior fixed inset-x-0 bottom-0 z-30 pb-safe">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2.5 text-sm sm:px-6 xl:px-10">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <IconePixel nome="hud-dinheiro" size={20} /> {fmt(totalTO)} TO
            <span className="text-[var(--dim)]">do grupo</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--dim)]">
            <IconePixel nome="hud-companhia" size={18} />
            {personagens.length === 0
              ? "Companhia ainda vazia"
              : `${personagens.length} ${personagens.length === 1 ? "membro" : "membros"} na companhia`}
          </span>
          {tela === "ficha" && selecionado && (
            <span className="inline-flex items-center gap-1.5 text-[var(--dim)]">
              <IconePixel nome={ABAS.find((a) => a.id === aba)?.icone ?? "hud-companhia"} size={18} />
              {selecionado.nome} · {ABAS.find((a) => a.id === aba)?.rotulo}
            </span>
          )}
          {tela === "ficha" && personagens.length > 0 && (
            <button type="button" onClick={() => setTela("grupo")}
              className="ml-auto inline-flex min-h-11 items-center gap-1.5 px-2 font-light tracking-wide text-[#cfe6ec] hover:text-white sm:min-h-9">
              <IconePixel nome="hud-seta" size={16} className="-scale-x-100" /> Voltar ao grupo
            </button>
          )}
        </div>
      </footer>

      {modal?.kind === "personagem" && (
        <ModalShell
          titulo={modal.personagem ? `História de ${modal.personagem.nome}` : modal.papel === "principal" ? "Novo personagem principal" : "Novo aliado"}
          onClose={fechar}>
          <FormPersonagem papelInicial={modal.papel} personagem={modal.personagem} onClose={fechar} />
        </ModalShell>
      )}
      {modal?.kind === "excluir-personagem" && (
        <ModalShell titulo="Excluir do painel?" onClose={fechar}>
          <p className="leading-relaxed">
            Remover <strong>{modal.personagem.nome}</strong> e toda a ficha
            (perícias, inventário, habilidades, magias e conquistas)? Isso não tem volta.
          </p>
          <div className="mt-5 flex gap-2">
            <button type="button" className={`${btnPrimario} flex-1`}
              onClick={() => {
                const id = modal.personagem.id;
                fechar();
                if (selecionadoId === id) setSelecionadoId(null);
                acao(async () => { await api.excluirPersonagem({ id }); });
              }}>
              Excluir personagem
            </button>
            <button type="button" className={btnSecundario} onClick={fechar}>Cancelar</button>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
