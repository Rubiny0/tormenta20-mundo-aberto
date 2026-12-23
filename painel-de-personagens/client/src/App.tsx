import {
  Fragment, memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, bytesToBase64 } from "@hatch/space-sdk/client";
import {
  Camera, ChevronDown, Lock, Maximize, Minus, Pencil, Plus, RotateCcw,
  Scale, Search, Trash2, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import {
  ALINHAMENTOS, DESLOCAMENTOS, PERICIAS, TAMANHOS,
} from "./opcoes";
import {
  useItensCatalogo, useRegras,
  type ClasseCatalogo, type DadosItens, type DadosRegras,
  type ItemCatalogo as ItemSuplemento, type RacaCatalogo,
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
import { ANIMACOES_SPRITE, SpritePersonagem, temFolhaSprite, type AnimacaoSprite } from "./sprite";
import {
  montarNosArvore,
  type GalhoId, type Natureza, type NoHabilidade, type StatusNo,
} from "./habilidades";

const FIELDS = actionFields<typeof Actions>();

type Painel = ApiResponse<typeof api, "listarPersonagens">;
type Personagem = Painel["personagens"][number];
type Item = Personagem["itens"][number];
type Habilidade = Personagem["habilidades"][number];

type Acao = (fn: () => Promise<unknown>) => void;
type Aba = "status" | "atributos" | "historia" | "inventario" | "wiki" | "habilidades" | "conquistas";

type Modal =
  | { kind: "personagem"; papel: "principal" | "aliado"; personagem?: Personagem }
  | { kind: "excluir-personagem"; personagem: Personagem }
  | null;

const ABAS: { id: Aba; rotulo: string; icone: string }[] = [
  { id: "status", rotulo: "Status", icone: "hud-status" },
  { id: "atributos", rotulo: "Atributos", icone: "hud-atributos" },
  { id: "historia", rotulo: "História", icone: "hud-historia" },
  { id: "inventario", rotulo: "Inventário", icone: "hud-inventario" },
  { id: "habilidades", rotulo: "Habilidades", icone: "hud-habilidades" },
  { id: "conquistas", rotulo: "Diário", icone: "hud-conquistas" },
  { id: "wiki", rotulo: "Wiki de Itens", icone: "hud-wiki" },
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
  "btn-flat inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#07131c] bg-[#14303f] text-[var(--text)] shadow-[inset_0_1px_0_rgba(255,243,214,0.25),0_2px_0_rgba(0,0,0,0.55)] transition hover:bg-[#1b4256] active:translate-y-[1px] disabled:opacity-50";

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
function BotaoFoto({ p, acao }: { p: Personagem; acao: Acao }) {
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
        className="absolute right-2.5 top-2.5 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#35d0e6] bg-black/65 text-[#eafcff] shadow"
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
          className="absolute right-14 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#35d0e6] bg-black/65 text-[#eafcff] shadow"
          aria-label={`Voltar ao retrato gerado de ${p.nome}`}
          title="Voltar ao retrato gerado"
          onClick={() => acao(async () => { await api.definirRetrato({ id: p.id, imagem: null }); })}>
          <RotateCcw size={16} aria-hidden />
        </button>
      )}
    </>
  );
}

function ModalShell({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(3,10,16,0.72)] backdrop-blur-[2px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="painel-jrpg max-h-[94dvh] w-full max-w-2xl overflow-y-auto p-4 pb-safe sm:p-6">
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
function ComboBox({ rotulo, valor, opcoes, onChange, placeholder }: {
  rotulo: string;
  valor: string;
  opcoes: OpcaoCombo[];
  onChange: (v: string) => void;
  placeholder?: string;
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
              Nenhuma opção do catálogo com esse nome — o texto digitado vale como “Outro”.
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
          <li className="border-t border-[var(--border)] px-3 py-1.5 text-xs text-[var(--dim)]">
            Outro: basta digitar livremente no campo.
          </li>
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

const ATRIBUTO_CHAVE: Record<string, string> = {
  "Força": "forca", "Destreza": "destreza", "Constituição": "constituicao",
  "Inteligência": "inteligencia", "Sabedoria": "sabedoria", "Carisma": "carisma",
};
const ATRIBUTO_SIGLA: Record<string, string> = {
  "Força": "FOR", "Destreza": "DES", "Constituição": "CON",
  "Inteligência": "INT", "Sabedoria": "SAB", "Carisma": "CAR",
};

function racaDoCatalogo(nome: string, regras: DadosRegras) {
  const base = nome.split(" (")[0]?.trim() ?? nome;
  if (!base) return undefined;
  return regras.racas.find((r) => r.nome === base || (r.alias !== "" && r.alias === base));
}
function classeDoCatalogo(nome: string, regras: DadosRegras) {
  return regras.classes.find((c) => c.nome === nome);
}
function modsRacaTexto(r: RacaCatalogo): string {
  const partes: string[] = [];
  let definir = 0;
  for (const m of r.modificadores) {
    if (m.atributo === "Definir") definir += 1;
    else partes.push(`${ATRIBUTO_SIGLA[m.atributo] ?? m.atributo} ${Number(m.valor) >= 0 ? "+" : ""}${m.valor}`);
  }
  if (definir > 0) partes.push(`+1 em ${definir} atributo${definir > 1 ? "s" : ""} à escolha`);
  return partes.join(", ");
}
function pvDaClasse(c: ClasseCatalogo, nivel: number, con: number): number {
  return Math.max(1, c.vidaBase * 4 + con + (nivel - 1) * (c.vidaBase + con));
}
function pmDaClasse(c: ClasseCatalogo, nivel: number): number {
  return c.manaBase * nivel;
}
function descricaoPoderCatalogo(p: { texto: string; modificadores: string[]; publicacao?: string }): string {
  const partes = [p.texto, p.modificadores.length ? `Modificadores: ${p.modificadores.join("; ")}.` : "",
    p.publicacao ? `Fonte: ${p.publicacao}.` : ""].filter(Boolean);
  return partes.join("\n");
}


// ---- Wiki de Itens: consulta separada da posse ----
// O catálogo abaixo é somente leitura na tela. Ele alimenta a Wiki, as
// escolhas controladas da criação e a lojinha inicial; depois que o
// personagem existe, item novo só entra pelas ações do mestre no chat
// (compra, saque, recompensa ou fabricação narrados na história).

type ProficienciaInicial = "marcial" | "exotica" | "fogo" | "armadura-pesada" | "escudo";

interface ItemCatalogo {
  chave: string;
  nome: string;
  categoria: Item["categoria"];
  grupo: string;
  fonte: string;
  proficiencia: string;
  empunhadura: string;
  dano: string;
  critico: string;
  alcance: string;
  tipoDano: string;
  defesa: number | null;
  penalidade: number | null;
  precoT: number | null;
  espacos: number;
  quantidadePadrao: number;
  propriedades: string;
  descricao: string;
  imagem: string | null;
  /** Nome/grupo/dano/descrição já normalizados p/ busca sem recalcular. */
  buscaTexto: string;
}

function categoriaDoItemCatalogo(item: ItemSuplemento): Item["categoria"] {
  if (item.categoria === "Escudo") return "escudo";
  if (item.categoria.startsWith("Armadura")) return "armadura";
  if (item.tipo.toLowerCase().startsWith("arma")) return "arma";
  if (item.grupo === "Consumivel") return "consumivel";
  if (item.grupo === "Ferramentas" || item.grupo === "Empunhaveis") return "equipamento";
  return "item";
}

// Correções do catálogo de suplementos conferidas no Livro Básico: variantes
// que o livro traz como um item só (coleção de livros, instrumentos de
// ofício) ficam com o preço do livro; duplicados e nomes antigos do
// lib_Completa.json somem porque o item do livro já está na lista.
const ALIASES_SUPLEMENTO = new Set([
  "andrajos", "robe de mago", "veste da corte", "orbe cristalina",
  "flechas - arco longo", "virotes - besta pesada", "balas - pistola",
  "balas - mosquete", "balas", "bebida comum",
]);
function precoSuplementoCorrigido(nome: string, preco: number): number {
  const n = normalizarNome(nome);
  if (n.startsWith("colecao de livros")) return 75;
  if (n.startsWith("instrumento de ")) return 30;
  return preco;
}

function proficienciaSuplemento(item: ItemSuplemento): string {
  const tipo = normalizar(item.tipo);
  if (tipo.includes("arma simples")) return "Simples";
  if (tipo.includes("arma marcial")) return "Marcial";
  if (tipo.includes("arma exótica") || tipo.includes("arma exotica")) return "Exótica";
  if (tipo.includes("arma de fogo")) return "Arma de fogo";
  if (item.categoria === "Armadura Leve") return "Armadura leve";
  if (item.categoria === "Armadura Pesada") return "Armadura pesada";
  if (item.categoria === "Escudo") return "Escudo";
  return "";
}

function modificadorNumerico(modificadores: string[], prefixo: string): number | null {
  const achado = modificadores.find((m) => normalizar(m).startsWith(normalizar(prefixo)));
  if (!achado) return null;
  const numero = achado.match(/-?\d+(?:[.,]\d+)?/);
  return numero ? Number(numero[0].replace(",", ".")) : null;
}

let itensCatalogoCache: { fonte: DadosItens; itens: ItemCatalogo[] } | null = null;
function montarItensCatalogo(dados: DadosItens): ItemCatalogo[] {
  if (itensCatalogoCache?.fonte === dados) return itensCatalogoCache.itens;
  const doLivro: ItemCatalogo[] = dados.itensLivro.map((i) => ({
    chave: i.nome,
    nome: i.nome,
    categoria: i.categoria,
    grupo: i.grupo,
    fonte: `Livro Básico, p. ${i.pagina}`,
    proficiencia: i.proficiencia ?? "",
    empunhadura: i.empunhadura ?? "",
    dano: i.dano ?? "",
    critico: i.critico ?? "",
    alcance: i.alcance ?? "",
    tipoDano: i.tipoDano ?? "",
    defesa: i.defesa ?? null,
    penalidade: i.penalidade ?? null,
    precoT: i.precoT,
    espacos: i.espacos,
    quantidadePadrao: 1,
    propriedades: i.propriedades ?? "",
    descricao: descricaoItemLivro(i),
    imagem: imagemDoItem(i.nome),
    buscaTexto: "",
  }));
  const nomesLivro = new Set(dados.itensLivro.map((i) => normalizarNome(i.nome)));
  const vistos = new Set<string>();
  const suplementos: ItemCatalogo[] = [];
  for (const i of dados.itens) {
    const chaveNome = normalizarNome(i.nome);
    if (nomesLivro.has(chaveNome) || ALIASES_SUPLEMENTO.has(chaveNome) || vistos.has(chaveNome)) continue;
    vistos.add(chaveNome);
    const ataque = i.ataques[0];
    const alcanceTexto = ataque?.texto.match(/alcance\s+(curto|médio|medio|longo)/i)?.[1];
    const penalidade = modificadorNumerico(i.modificadores, "Penalidade de armadura");
    suplementos.push({
      chave: i.nome,
      nome: i.nome,
      categoria: categoriaDoItemCatalogo(i),
      grupo: i.categoria || i.grupo,
      fonte: i.publicacao || "Suplementos",
      proficiencia: proficienciaSuplemento(i),
      empunhadura: "",
      dano: [...new Set(i.ataques.map((a) => a.dano).filter(Boolean))].join(" / "),
      critico: ataque?.critico ?? "",
      alcance: alcanceTexto
        ? `${alcanceTexto.charAt(0).toUpperCase()}${alcanceTexto.slice(1).toLowerCase()}`
        : i.categoria === "Corpo a Corpo" ? "Corpo a corpo"
        : i.categoria === "Ataque à Distância" ? "À distância" : "",
      tipoDano: ataque?.texto.replace(/,?\s*alcance\s+(curto|médio|medio|longo)/i, "").trim() ?? "",
      defesa: modificadorNumerico(i.modificadores, "Defesa"),
      penalidade: penalidade == null ? null : -Math.abs(penalidade),
      precoT: precoSuplementoCorrigido(i.nome, i.preco),
      espacos: i.volume,
      quantidadePadrao: Math.max(1, i.quantidade),
      propriedades: i.modificadores.join("; "),
      descricao: [
        [i.tipo, i.categoria].filter(Boolean).join(" · "),
        i.modificadores.length ? `Modificadores: ${i.modificadores.join("; ")}.` : "",
        `CD para fabricar ${i.fabricarCD}.`,
      ].filter(Boolean).join("\n"),
      imagem: imagemDoItem(i.nome),
      buscaTexto: "",
    });
  }
  const itens = [...doLivro, ...suplementos].map((i) => ({
    ...i,
    buscaTexto: normalizar(
      `${i.nome} ${i.grupo} ${i.categoria} ${i.proficiencia} ${i.dano} ${i.descricao}`),
  }));
  itensCatalogoCache = { fonte: dados, itens };
  return itens;
}

function itemCatalogoPorNome(
  nome: string, itensCatalogo: ItemCatalogo[],
): ItemCatalogo | undefined {
  return itensCatalogo.find((i) => i.nome === nome);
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

function dadosItemCatalogo(item: ItemCatalogo, origem: string, equipado = false) {
  return {
    nome: item.nome,
    categoria: item.categoria,
    quantidade: item.quantidadePadrao,
    peso: item.espacos,
    valorTO: item.precoT != null ? item.precoT / 10 : 0,
    equipado,
    dano: item.dano,
    critico: item.critico,
    alcance: item.alcance,
    descricao: [origem, item.descricao, `Fonte: ${item.fonte}.`].filter(Boolean).join("\n"),
  };
}

// Proficiências além de armas simples e armaduras leves (que todos sabem
// usar). Classes do Livro Básico conferidas no livro; as de suplemento vêm
// das habilidades de 1º nível do arquivo de dados.
const PROFICIENCIAS_CLASSE_LIVRO: Record<string, ProficienciaInicial[]> = {
  "Arcanista": [],
  "Bárbaro": ["marcial", "escudo"],
  "Bardo": ["marcial"],
  "Bucaneiro": ["marcial"],
  "Caçador": ["marcial", "escudo"],
  "Cavaleiro": ["marcial", "armadura-pesada", "escudo"],
  "Clérigo": ["armadura-pesada", "escudo"],
  "Druida": ["escudo"],
  "Guerreiro": ["marcial", "armadura-pesada", "escudo"],
  "Inventor": [],
  "Ladino": [],
  "Lutador": [],
  "Nobre": ["marcial", "armadura-pesada", "escudo"],
  "Paladino": ["marcial", "armadura-pesada", "escudo"],
};
const ROTULO_PROFICIENCIA_INICIAL: Record<ProficienciaInicial, string> = {
  "marcial": "armas marciais",
  "exotica": "armas exóticas",
  "fogo": "armas de fogo",
  "armadura-pesada": "armaduras pesadas",
  "escudo": "escudos",
};

function proficienciasDaClasse(
  nomeClasse: string, regras: DadosRegras,
): Set<ProficienciaInicial> {
  const doLivro = PROFICIENCIAS_CLASSE_LIVRO[nomeClasse];
  if (doLivro) return new Set(doLivro);
  const classe = classeDoCatalogo(nomeClasse, regras);
  const profs = new Set<ProficienciaInicial>();
  if (!classe) return profs;
  for (const hab of classe.listaHabilidades.filter((h) => h.nivel === 1)) {
    for (const poder of hab.poderes) {
      const nome = normalizar(poder.nome);
      if (nome.includes("armas marciais")) profs.add("marcial");
      if (nome.includes("armas exoticas")) profs.add("exotica");
      if (nome.includes("armas de fogo")) profs.add("fogo");
      if (nome.includes("armaduras pesadas")) profs.add("armadura-pesada");
      if (nome.includes("escudos")) profs.add("escudo");
    }
  }
  return profs;
}

// Tabela 3-1 do Livro Básico (p. 140), em T$. No 1º nível são 4d6.
const DINHEIRO_INICIAL_T_POR_NIVEL = [
  0, 300, 600, 1000, 2000, 3000, 5000, 7000, 10000, 13000,
  19000, 27000, 36000, 49000, 66000, 88000, 110000, 150000, 200000, 260000,
];

// Lojinha da criação: só itens comuns. Nada de melhoria/material de item
// superior, serviço, veículo ou animal; arma/armadura/escudo só dentro das
// proficiências do personagem (exótica e de fogo nunca na criação, salvo
// proficiência concedida por poder escolhido).
function itemComumInicial(item: ItemCatalogo, profs: Set<ProficienciaInicial>): boolean {
  if (item.precoT == null) return false;
  if (/^(Melhorias|Materiais|Serviços|Veículos|Animais)/.test(item.grupo)) return false;
  if (item.proficiencia === "Marcial") return profs.has("marcial");
  if (item.proficiencia === "Exótica") return profs.has("exotica");
  if (item.proficiencia === "Arma de fogo") return profs.has("fogo");
  if (item.proficiencia === "Armadura pesada") return profs.has("armadura-pesada");
  if (item.proficiencia === "Escudo") return profs.has("escudo");
  return true;
}


function opcoesItemPacoteOrigem(
  nome: string, itensCatalogo: ItemCatalogo[],
): ItemCatalogo[] | null {
  const n = normalizar(nome);
  const porNome = (nomes: string[]) =>
    nomes.map((x) => itemCatalogoPorNome(x, itensCatalogo)).filter((x): x is ItemCatalogo => Boolean(x));
  if (n.includes("instrumentos de oficio ou")) {
    return [
      ...porNome(["Instrumentos de ofício"]),
      ...itensCatalogo.filter((i) => i.categoria === "arma" && i.proficiencia === "Simples"),
    ];
  }
  if (n.includes("cota de malha ou escudo pesado")) return porNome(["Cota de malha", "Escudo pesado"]);
  if (n.includes("escudo leve ou pesado")) return porNome(["Escudo leve", "Escudo pesado"]);
  if (n === "armadura leve") {
    return itensCatalogo.filter((i) => i.proficiencia === "Armadura leve" && i.fonte.startsWith("Livro"));
  }
  if (!n.includes("arma")) return null;
  let opcoes = itensCatalogo.filter((i) => i.categoria === "arma");
  if (n.includes("tradicional ana")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Marcial" || i.nome === "Machado anão");
  } else if (n.includes("simples") && n.includes("marcial")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Simples" || i.proficiencia === "Marcial");
  } else if (n.includes("simples")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Simples");
  } else if (n.includes("marcial")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Marcial");
  } else if (n.includes("exotica")) {
    opcoes = opcoes.filter((i) => i.proficiencia === "Exótica");
  }
  if (n.includes("distancia")) opcoes = opcoes.filter((i) => i.alcance !== "Corpo a corpo");
  if (n.includes("corpo a corpo")) opcoes = opcoes.filter((i) => i.grupo.includes("corpo a corpo") || i.alcance === "Corpo a corpo");
  return opcoes.length ? opcoes : null;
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
          opcoes={opcoes.map((o) => ({ valor: o }))} />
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
  const [periciasSel, setPericiasSel] = useState<Set<string>>(new Set());
  const [escolhasRaca, setEscolhasRaca] = useState<Record<string, string[]>>(() => parseEscolhas(racaInicial.subtipo));
  const [escolhasClasse, setEscolhasClasse] = useState<Record<string, string[]>>(() => parseEscolhas(personagem?.caminho ?? ""));
  const [beneficiosOrigem, setBeneficiosOrigem] = useState<Set<string>>(new Set());
  const [poderConcedidoSel, setPoderConcedidoSel] = useState("");
  const [armaSimplesInicial, setArmaSimplesInicial] = useState("");
  const [armaProficienciaInicial, setArmaProficienciaInicial] = useState("");
  const [armaduraInicial, setArmaduraInicial] = useState("");
  const [escudoInicial, setEscudoInicial] = useState(true);
  const [proficienciaExtra, setProficienciaExtra] = useState<ProficienciaInicial | "">("");
  const [escolhasPacote, setEscolhasPacote] = useState<Record<number, string>>({});
  const [carrinhoInicial, setCarrinhoInicial] = useState<Record<string, number>>({});
  const [buscaLojaInicial, setBuscaLojaInicial] = useState("");
  const buscaLojaAdiada = normalizar(useDeferredValue(buscaLojaInicial).trim());
  const [categoriaLojaInicial, setCategoriaLojaInicial] = useState("todas");
  const [dadosDinheiroInicial] = useState<number[]>(() =>
    Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)));
  const [erroEquipamento, setErroEquipamento] = useState("");
  const [habilidadesAutomaticas, setHabilidadesAutomaticas] = useState(true);
  const [habilidadesFuturas, setHabilidadesFuturas] = useState(true);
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
  const con = inteiro(f.constituicao ?? "0");
  const proficienciaEscolhivel = beneficiosOrigem.has("poder:Proficiência")
    || normalizar(poderConcedidoSel).startsWith("proficiencia");
  const proficienciasIniciais = proficienciasDaClasse(f.classe ?? "", regras);
  if (proficienciaEscolhivel && proficienciaExtra) proficienciasIniciais.add(proficienciaExtra);
  const opcoesArmaSimples = itensCatalogo.filter(
    (i) => i.categoria === "arma" && i.proficiencia === "Simples");
  const profsArmaExtra: string[] = [
    ...(proficienciasIniciais.has("marcial") ? ["Marcial"] : []),
    ...(proficienciasIniciais.has("exotica") ? ["Exótica"] : []),
    ...(proficienciasIniciais.has("fogo") ? ["Arma de fogo"] : []),
  ];
  const opcoesArmaProficiencia = itensCatalogo.filter(
    (i) => i.categoria === "arma" && profsArmaExtra.includes(i.proficiencia));
  const semArmaduraInicial = (f.classe ?? "") === "Arcanista";
  const opcoesArmaduraInicial = semArmaduraInicial ? [] : [
    "Armadura de couro", "Couro batido", "Gibão de peles",
    ...(proficienciasIniciais.has("armadura-pesada") ? ["Brunea"] : []),
  ].map((nome) => itemCatalogoPorNome(nome, itensCatalogo)).filter((i): i is ItemCatalogo => Boolean(i));
  const itemArmaSimples = opcoesArmaSimples.find((i) => i.nome === armaSimplesInicial);
  const itemArmaProficiencia = opcoesArmaProficiencia.find((i) => i.nome === armaProficienciaInicial);
  const itemArmaduraInicial = opcoesArmaduraInicial.find((i) => i.nome === armaduraInicial);
  const itemEscudoInicial = proficienciasIniciais.has("escudo") && escudoInicial
    ? itemCatalogoPorNome("Escudo leve", itensCatalogo) : undefined;
  const pacoteOrigemResolvido = (origemSel?.pacote.itens ?? []).map((item, indice) => {
    const opcoes = opcoesItemPacoteOrigem(item.nome, itensCatalogo);
    const escolhido = opcoes?.find((i) => i.nome === escolhasPacote[indice]) ?? opcoes?.[0];
    return { item, indice, opcoes, escolhido };
  });
  const dinheiroBaseT = nivel === 1
    ? dadosDinheiroInicial.reduce((soma, d) => soma + d, 0)
    : DINHEIRO_INICIAL_T_POR_NIVEL[nivel - 1] ?? 0;
  const tibarPacoteOrigem = origemSel?.pacote.tibar ?? 0;
  const itensLojaInicial = itensCatalogo.filter((i) => itemComumInicial(i, proficienciasIniciais));
  const carrinhoEfetivo = Object.entries(carrinhoInicial)
    .map(([nome, quantidade]) => ({ item: itemCatalogoPorNome(nome, itensCatalogo), quantidade }))
    .filter((e): e is { item: ItemCatalogo; quantidade: number } =>
      Boolean(e.item) && e.quantidade > 0 && itemComumInicial(e.item as ItemCatalogo, proficienciasIniciais));
  const custoCarrinhoT = carrinhoEfetivo.reduce(
    (soma, e) => soma + (e.item.precoT ?? 0) * e.quantidade, 0);
  const saldoInicialT = dinheiroBaseT + tibarPacoteOrigem - custoCarrinhoT;
  const defesaSugeridaInicial = 10
    + (itemArmaduraInicial?.proficiencia === "Armadura pesada" ? 0 : inteiro(f.destreza ?? "0"))
    + (itemArmaduraInicial?.defesa ?? 0)
    + (itemEscudoInicial?.defesa ?? 0);

  const textoEscolhas = (escolhas: Record<string, string[]>) =>
    Object.entries(escolhas)
      .flatMap(([titulo, valores]) => valores.filter(Boolean).map((v) => `${titulo}: ${v}`))
      .join("; ");

  const escolherRaca = (v: string) => {
    const r = racaDoCatalogo(v, regras);
    if (v !== f.raca) { setEscolhasRaca({}); }
    setF((prev) => ({
      ...prev, raca: v, subtipo: prev.raca === v ? (prev.subtipo ?? "") : "",
      ...(r && criando ? { tamanho: r.tamanho, deslocamento: r.deslocamento } : {}),
    }));
  };
  const aplicarModsRaca = () => {
    if (!racaSel) return;
    setF((prev) => {
      const novo = { ...prev };
      for (const a of ATRIBUTOS) novo[a.chave] = "0";
      for (const m of racaSel.modificadores) {
        const chave = ATRIBUTO_CHAVE[m.atributo];
        if (chave) novo[chave] = String(inteiro(novo[chave] ?? "0") + inteiro(m.valor));
      }
      return novo;
    });
  };
  const escolherClasse = (v: string) => {
    const c = classeDoCatalogo(v, regras);
    if (v !== f.classe) setEscolhasClasse({});
    if (c && criando) {
      setPericiasSel((prev) => new Set([...prev, ...c.periciasTreinadas.filter((p) => PERICIAS.some((x) => x.nome === p))]));
    }
    setF((prev) => {
      const proximo: Record<string, string> = { ...prev, classe: v, caminho: prev.classe === v ? (prev.caminho ?? "") : "" };
      if (c && criando && inteiro(prev.pvMax ?? "0") === 0 && inteiro(prev.pmMax ?? "0") === 0) {
        const nv = Math.max(1, inteiro(prev.nivel ?? "1", 1));
        const pv = pvDaClasse(c, nv, inteiro(prev.constituicao ?? "0"));
        const pm = pmDaClasse(c, nv);
        proximo.pvMax = String(pv); proximo.pvAtual = String(pv);
        proximo.pmMax = String(pm); proximo.pmAtual = String(pm);
      }
      return proximo;
    });
  };
  const escolherOrigem = (v: string) => {
    setValor("origem", v);
    const o = regras.origens.find((x) => x.nome === v);
    if (o && criando) {
      // Origens do Atlas: o poder único é o benefício. Nas do Livro Básico,
      // o jogador escolhe 2 benefícios entre perícias e poderes.
      setBeneficiosOrigem(o.pericias.length === 0 && o.poderes.length === 0
        ? new Set([`poder:${o.poderUnico}`]) : new Set());
    }
  };

  const numero = (k: string, rotulo: string) => (
    <Campo rotulo={rotulo}>
      <input className="campo" aria-label={rotulo} type="number" inputMode="numeric" value={f[k] ?? ""} onChange={set(k)} />
    </Campo>
  );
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

  const bonusPericia = (atributo: string) => {
    const chave = ATRIBUTOS.find((a) => a.sigla === atributo)?.chave;
    const valorAtributo = chave ? inteiro(f[chave] ?? "0") : 0;
    const treinamento = nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;
    return valorAtributo + Math.floor(nivel / 2) + treinamento;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!(f.nome ?? "").trim()) {
      setErroNome("Dê um nome ao personagem para salvar a ficha.");
      return;
    }
    if (criando) {
      if (!itemArmaSimples) {
        setErroEquipamento("Escolha a arma simples inicial na seção Equipamento inicial.");
        return;
      }
      if (opcoesArmaProficiencia.length > 0 && !itemArmaProficiencia) {
        setErroEquipamento("Escolha a arma inicial da sua proficiência (marcial, exótica ou de fogo).");
        return;
      }
      if (!semArmaduraInicial && !itemArmaduraInicial) {
        setErroEquipamento("Escolha a armadura inicial permitida para a classe.");
        return;
      }
      if (saldoInicialT < 0) {
        setErroEquipamento("A lojinha inicial passou do dinheiro disponível. Remova itens do carrinho.");
        return;
      }
      setErroEquipamento("");
    }
    if (personagem) {
      // Ficha existente: o jogador edita só nome, história e aparência.
      // PV, PM, XP, nível, Defesa, condições e o resto do estado do mundo
      // mudam na história, pelas ações do mestre no chat.
      salvar(async () => {
        await api.atualizarPersonagem({
          id: personagem.id,
          nome: (f.nome ?? "").trim(),
          aparencia: f.aparencia ?? "", personalidade: f.personalidade ?? "",
          vinculo: f.vinculo ?? "", objetivo: f.objetivo ?? "", historia: f.historia ?? "",
        });
      });
      return;
    }
    const pvCalculado = classeSel ? pvDaClasse(classeSel, nivel, con) : Math.max(1, 10 + con);
    const pmCalculado = classeSel ? pmDaClasse(classeSel, nivel) : 3 * nivel;
    const subtipo = textoEscolhas(escolhasRaca) || (f.subtipo ?? "");
    const caminho = textoEscolhas(escolhasClasse) || (f.caminho ?? "");
    const dados = {
      nome: (f.nome ?? "").trim(),
      papel: (f.papel === "principal" ? "principal" : "aliado") as "principal" | "aliado",
      raca: subtipo.trim() ? `${f.raca} (${subtipo.trim()})` : (f.raca ?? ""),
      classe: f.classe ?? "", caminho,
      origem: f.origem ?? "", devocao: f.devocao ?? "",
      alinhamento: f.alinhamento ?? "", tamanho: f.tamanho ?? "",
      nivel,
      xp: xpInicioDoNivel(nivel),
      xpProximoNivel: null,
      pvAtual: pvCalculado, pvMax: pvCalculado,
      pmAtual: pmCalculado, pmMax: pmCalculado,
      defesa: defesaSugeridaInicial,
      deslocamento: f.deslocamento ?? "9 m",
      iniciativa: inteiro(f.iniciativa ?? "0"),
      fortitude: inteiro(f.fortitude ?? "0"), reflexos: inteiro(f.reflexos ?? "0"),
      vontade: inteiro(f.vontade ?? "0"),
      // Dinheiro não é editável na tela: na criação é o saldo controlado
      // do equipamento inicial; editando, o valor atual é preservado e só
      // muda por venda registrada ou pelas ações do mestre no chat.
      dinheiroTO: Math.max(0, saldoInicialT / 10),
      condicoes: "",
      forca: inteiro(f.forca ?? "0"), destreza: inteiro(f.destreza ?? "0"),
      constituicao: con, inteligencia: inteiro(f.inteligencia ?? "0"),
      sabedoria: inteiro(f.sabedoria ?? "0"), carisma: inteiro(f.carisma ?? "0"),
      aparencia: f.aparencia ?? "", personalidade: f.personalidade ?? "",
      vinculo: f.vinculo ?? "", objetivo: f.objetivo ?? "", historia: f.historia ?? "",
    };
    salvar(async () => {
      const { id } = await api.criarPersonagem(dados);
      for (const nomePericia of periciasSel) {
        const per = PERICIAS.find((p) => p.nome === nomePericia);
        if (!per) continue;
        await api.adicionarPericia({
          personagemId: id, nome: per.nome, atributo: per.atributo,
          bonus: bonusPericia(per.atributo), treinada: true,
        });
      }
      // Equipamento inicial controlado (Livro Básico, p. 140): kit básico,
      // arma simples, arma da proficiência, armadura/escudo permitidos,
      // pacote da origem e compras da lojinha debitadas do saldo.
      const adicionarDoCatalogo = async (
        item: ItemCatalogo | undefined, origem: string, equipado = false,
      ) => {
        if (!item) return;
        await api.adicionarItem({
          personagemId: id, ...dadosItemCatalogo(item, origem, equipado),
        });
      };
      for (const nomeKit of ["Mochila", "Saco de dormir", "Traje de viajante"]) {
        await adicionarDoCatalogo(
          itemCatalogoPorNome(nomeKit, itensCatalogo), "Equipamento inicial (Livro Básico, p. 140).");
      }
      await adicionarDoCatalogo(itemArmaSimples, "Arma simples inicial escolhida na criação.", true);
      await adicionarDoCatalogo(
        itemArmaProficiencia, "Arma inicial da proficiência da classe/poder, escolhida na criação.", true);
      await adicionarDoCatalogo(itemArmaduraInicial, "Armadura inicial escolhida na criação.", true);
      await adicionarDoCatalogo(itemEscudoInicial, "Escudo leve inicial da proficiência com escudos.", true);
      if (origemSel) {
        for (const { item, escolhido } of pacoteOrigemResolvido) {
          if (escolhido) {
            await api.adicionarItem({
              personagemId: id,
              ...dadosItemCatalogo(
                escolhido,
                [item.texto, `Pacote da origem ${origemSel.nome}: ${item.nome}.`]
                  .filter(Boolean).join("\n"),
              ),
              quantidade: Math.max(1, item.quantidade),
            });
            continue;
          }
          const livro = buscarItemLivro(item.nome, dadosItens.itensLivro);
          await api.adicionarItem({
            personagemId: id, nome: item.nome,
            categoria: livro?.categoria ?? "equipamento",
            quantidade: Math.max(1, item.quantidade),
            peso: livro?.espacos ?? item.volume,
            valorTO: livro?.precoT != null ? livro.precoT / 10 : 0,
            equipado: false, dano: livro?.dano ?? "", critico: livro?.critico ?? "",
            alcance: livro?.alcance ?? "",
            descricao: [
              item.texto, `Pacote da origem ${origemSel.nome}.`,
              livro ? descricaoItemLivro(livro) : "",
            ].filter(Boolean).join("\n"),
          });
        }
      }
      for (const { item, quantidade } of carrinhoEfetivo) {
        await api.adicionarItem({
          personagemId: id,
          ...dadosItemCatalogo(item, "Comprado na lojinha da criação com o dinheiro inicial."),
          quantidade: item.quantidadePadrao * quantidade,
        });
      }
      if (habilidadesAutomaticas) {
        type NovaHab = {
          nome: string; tipo: Habilidade["tipo"]; descricao: string;
          preRequisitos: string; status: Habilidade["status"];
        };
        const novas: NovaHab[] = [];
        const vistos = new Set<string>();
        const empurrar = (h: NovaHab) => {
          const chave = `${h.tipo}:${h.nome.toLowerCase()}`;
          if (!h.nome.trim() || vistos.has(chave)) return;
          vistos.add(chave);
          novas.push(h);
        };
        if (classeSel) {
          for (const hab of classeSel.listaHabilidades) {
            const status: Habilidade["status"] = hab.nivel <= nivel ? "desbloqueada" : "bloqueada";
            if (status === "bloqueada" && !habilidadesFuturas) continue;
            const pre = `nível ${hab.nivel} de ${classeSel.nome}`;
            if (hab.escolha) {
              if (hab.pericias.length > 0) continue; // escolha de perícia, não de poder
              for (const escolha of (escolhasClasse[hab.titulo] ?? []).filter(Boolean)) {
                const poder = hab.poderes.find((p) => p.nome === escolha);
                empurrar({
                  nome: escolha, tipo: "classe", status, preRequisitos: pre,
                  descricao: poder ? descricaoPoderCatalogo(poder) : hab.titulo,
                });
              }
            } else {
              for (const poder of hab.poderes) {
                empurrar({
                  nome: poder.nome, tipo: "classe", status, preRequisitos: pre,
                  descricao: descricaoPoderCatalogo(poder),
                });
              }
            }
          }
        }
        if (racaSel) {
          for (const hab of racaSel.habilidades) {
            if (hab.escolha) {
              for (const escolha of (escolhasRaca[hab.titulo] ?? []).filter(Boolean)) {
                const poder = hab.poderes.find((p) => p.nome === escolha);
                empurrar({
                  nome: escolha, tipo: "raca", status: "desbloqueada",
                  preRequisitos: `raça ${racaSel.nome}`,
                  descricao: poder ? descricaoPoderCatalogo(poder) : hab.titulo,
                });
              }
            } else {
              for (const poder of hab.poderes) {
                empurrar({
                  nome: poder.nome, tipo: "raca", status: "desbloqueada",
                  preRequisitos: `raça ${racaSel.nome}`,
                  descricao: descricaoPoderCatalogo(poder),
                });
              }
            }
          }
        }
        for (const beneficio of beneficiosOrigem) {
          if (!beneficio.startsWith("poder:")) continue;
          const nomePoder = beneficio.slice("poder:".length);
          empurrar({
            nome: nomePoder, tipo: "origem", status: "desbloqueada",
            preRequisitos: origemSel ? `origem ${origemSel.nome}` : "",
            descricao: origemSel && nomePoder === origemSel.poderUnico && origemSel.poderUnicoModificadores.length
              ? `Modificadores: ${origemSel.poderUnicoModificadores.join("; ")}.`
              : "",
          });
        }
        if (poderConcedidoSel.trim()) {
          const poder = regras.poderes.find((p) => p.nome === poderConcedidoSel.trim());
          empurrar({
            nome: poderConcedidoSel.trim(), tipo: "devocao", status: "desbloqueada",
            preRequisitos: poder?.preRequisitos ?? (deusSel ? `devoto de ${deusSel.nome}` : ""),
            descricao: poder ? descricaoPoderCatalogo(poder) : "",
          });
        }
        for (const h of novas) {
          await api.adicionarHabilidade({
            personagemId: id, nome: h.nome, tipo: h.tipo, descricao: h.descricao,
            custoPM: null, status: h.status, preRequisitos: h.preRequisitos, parentId: null,
          });
        }
      }
    });
  };

  const beneficiosOrigemOpcoes = origemSel
    ? [
        ...origemSel.pericias.map((p) => ({ chave: `pericia:${p}`, rotulo: `Perícia: ${p}` })),
        ...origemSel.poderes.map((p) => ({ chave: `poder:${p}`, rotulo: `Poder: ${p}` })),
        { chave: `poder:${origemSel.poderUnico}`, rotulo: `Poder único: ${origemSel.poderUnico}` },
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
            Aqui você edita nome, história e aparência — e a foto pelo botão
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
      <p className="mb-4 text-sm text-[var(--dim)]">
        Listas do arquivo de dados do app Tormenta (lib_Completa v1.5): 52 raças, 19 classes,
        100 origens, 20 divindades, 416 poderes, 713 poderes de classe, 248 magias e 244 itens.
        Digitar livremente continua valendo como “Outro”.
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
        <ComboBox rotulo="Raça" valor={f.raca ?? ""} onChange={escolherRaca}
          placeholder="Escolha a raça…"
          opcoes={regras.racas.map((r) => ({
            valor: r.nome, grupo: r.publicacao,
            rotulo: r.alias ? `${r.nome} (${r.alias})` : r.nome,
            detalhe: [modsRacaTexto(r), `deslocamento ${r.deslocamento}`].filter(Boolean).join(" · "),
          }))} />
        {selecao("tamanho", "Tamanho", TAMANHOS)}
        {racaSel?.habilidades.filter((h) => h.escolha).map((h) => (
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
            {criando && (
              <button type="button" className={`${btnSecundario} mt-2`} onClick={aplicarModsRaca}
                aria-label={`Aplicar modificadores de atributo de ${racaSel.nome}`}>
                Aplicar modificadores da raça aos atributos
              </button>
            )}
          </PainelResumo>
        )}
        <ComboBox rotulo="Classe" valor={f.classe ?? ""} onChange={escolherClasse}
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
        {classeSel?.listaHabilidades.filter((h) => h.escolha).map((h) => (
          <EscolhasCatalogo key={`${h.titulo}-${h.nivel}`}
            titulo={`${h.titulo} (${h.nivel}º nível)`} nEscolha={h.nEscolha}
            opcoes={h.poderes.length ? h.poderes.map((p) => p.nome) : h.pericias}
            valores={escolhasClasse[h.titulo] ?? []}
            onChange={(v) => {
              setEscolhasClasse((prev) => ({ ...prev, [h.titulo]: v }));
              if (h.pericias.length && criando) {
                setPericiasSel((prev) => new Set([...prev, ...v.filter((x) => PERICIAS.some((p) => p.nome === x))]));
              }
            }} />
        ))}
        {!classeSel && (
          <ComboBox rotulo="Caminho / especialização" valor={f.caminho ?? ""}
            onChange={(v) => setValor("caminho", v)} placeholder="Opcional…"
            opcoes={[]} />
        )}
        {classeSel && (
          <PainelResumo titulo={`${classeSel.nome}`}>
            <p>{classeSel.texto}</p>
            {resumoLivroClasse && <p className="mt-1">{resumoLivroClasse}</p>}
            <p className="mt-1">
              PV {classeSel.vidaBase * 4} + Con no 1º nível, +{classeSel.vidaBase} + Con por nível;
              {" "}{classeSel.manaBase} PM por nível. Perícias treinadas: {classeSel.periciasTreinadas.join(", ") || "—"},
              mais {classeSel.numeroPericias} da lista ({classeSel.pericias.join(", ")}).
            </p>
            {classeSel.habilidadeMagica.ativo && (
              <p className="mt-1">
                Magias {classeSel.habilidadeMagica.lista.toLowerCase()}s ({classeSel.habilidadeMagica.atributo}),
                até o {classeSel.habilidadeMagica.circuloMaximo}º círculo
                {classeSel.habilidadeMagica.escolas > 0 && <>, {classeSel.habilidadeMagica.escolas} escolas</>};
                {" "}{classeSel.habilidadeMagica.magiasIniciais} iniciais, {classeSel.habilidadeMagica.porNivel.toLowerCase()}.
              </p>
            )}
            <p className="mt-1">
              Habilidades por nível: {classeSel.listaHabilidades.map((h) =>
                `${h.nivel}º ${h.escolha ? `${h.titulo} (escolha)` : h.poderes.map((p) => p.nome).join(", ")}`).join(" · ")}.
            </p>
            <p className="mt-1">{classeSel.poderesDeClasse.length} poderes de {classeSel.nome} no catálogo (na aba Habilidades).</p>
          </PainelResumo>
        )}
        <ComboBox rotulo="Origem" valor={f.origem ?? ""} onChange={escolherOrigem}
          placeholder="Escolha a origem…"
          opcoes={regras.origens.map((o) => ({
            valor: o.nome, grupo: o.publicacao,
            detalhe: [o.pericias.join(", "), o.poderUnico && `poder único: ${o.poderUnico}`].filter(Boolean).join(" · "),
          }))} />
        <ComboBox rotulo="Devoção" valor={f.devocao ?? ""} onChange={(v) => { setValor("devocao", v); setPoderConcedidoSel(""); }}
          placeholder="Nenhuma ou um deus…"
          opcoes={[
            { valor: "", rotulo: "Nenhuma" },
            ...regras.divindades.map((d) => ({
              valor: d.nome, rotulo: `${d.nome} — ${d.titulo}`,
              detalhe: d.dominios,
            })),
          ]} />
        {selecao("alinhamento", "Alinhamento", ALINHAMENTOS, "A definir")}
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
                <p className="mt-2 font-medium">
                  {origemSel.pericias.length || origemSel.poderes.length
                    ? "Benefícios da origem (escolha 2):"
                    : "Benefício da origem:"}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {beneficiosOrigemOpcoes.map((b) => {
                    const ativa = beneficiosOrigem.has(b.chave);
                    return (
                      <button key={b.chave} type="button" aria-pressed={ativa}
                        aria-label={`${ativa ? "Desmarcar" : "Marcar"} benefício ${b.rotulo}`}
                        onClick={() => {
                          setBeneficiosOrigem((prev) => {
                            const novo = new Set(prev);
                            if (novo.has(b.chave)) novo.delete(b.chave); else novo.add(b.chave);
                            return novo;
                          });
                          if (b.chave.startsWith("pericia:")) {
                            const nomePericia = b.chave.slice("pericia:".length);
                            setPericiasSel((prev) => {
                              const novo = new Set(prev);
                              if (novo.has(nomePericia)) novo.delete(nomePericia); else novo.add(nomePericia);
                              return novo;
                            });
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border-2 border-[#07131c] px-2.5 py-1 text-sm font-semibold shadow-[0_2px_0_rgba(0,0,0,0.5)] transition active:translate-y-[1px] ${
                          ativa
                            ? "bg-[#1b8fd6] text-white"
                            : "bg-[#fff3d6] text-[#24313a]"
                        }`}>
                        {ativa && <IconePixel nome="hud-check" size={16} />}
                        {b.rotulo}
                      </button>
                    );
                  })}
                </div>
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
            <p className="mt-1">Poderes concedidos: {deusSel.poderesConcedidos.join(", ")}.</p>
          </PainelResumo>
        )}
        {criando && deusSel && (
          <ComboBox rotulo="Poder concedido inicial" valor={poderConcedidoSel}
            onChange={setPoderConcedidoSel} placeholder="Opcional…"
            opcoes={deusSel.poderesConcedidos.map((nome) => {
              const poder = regras.poderes.find((p) => p.nome === nome);
              return { valor: nome, detalhe: poder?.publicacao };
            })} />
        )}
        <div>
          <span className="rotulo">XP</span>
          <p className="campo flex items-center gap-2" aria-label="XP controlado pelo mestre">
            <Lock size={15} aria-hidden />
            {fmt(xpInicioDoNivel(nivel))} XP no nível {nivel} (depois só o mestre atualiza)
          </p>
        </div>
      </SecaoForm>

      <SecaoForm titulo="Atributos (modificadores)">
        {ATRIBUTOS.map((a) => (
          <Campo key={a.chave} rotulo={`${a.sigla} — ${a.nome}`}>
            <select className="campo" aria-label={`${a.sigla} — ${a.nome}`}
              value={f[a.chave] ?? "0"} onChange={set(a.chave)}>
              {Array.from({ length: 21 }, (_, i) => i - 5).map((v) => (
                <option key={v} value={v}>{mod(v)}</option>
              ))}
              {!Array.from({ length: 21 }, (_, i) => i - 5).includes(inteiro(f[a.chave] ?? "0")) && (
                <option value={f[a.chave]}>{mod(inteiro(f[a.chave] ?? "0"))} (atual)</option>
              )}
            </select>
          </Campo>
        ))}
      </SecaoForm>

      <SecaoForm titulo="Status (calculado pelas regras)">
        <div>
          <span className="rotulo">PV e PM</span>
          <p className="campo flex items-center gap-2" aria-label="PV e PM calculados pela classe">
            <Lock size={15} aria-hidden />
            {classeSel
              ? <>{pvDaClasse(classeSel, nivel, con)} PV · {pmDaClasse(classeSel, nivel)} PM ({classeSel.nome}, nível {nivel})</>
              : <>Escolha a classe para calcular PV e PM</>}
          </p>
        </div>
        <div>
          <span className="rotulo">Defesa</span>
          <p className="campo flex items-center gap-2" aria-label="Defesa calculada pelo equipamento inicial">
            <Lock size={15} aria-hidden /> {defesaSugeridaInicial} (armadura, escudo e DES)
          </p>
        </div>
        {selecao("deslocamento", "Deslocamento", DESLOCAMENTOS)}
        {numero("iniciativa", "Iniciativa")}
        {numero("fortitude", "Fortitude")}
        {numero("reflexos", "Reflexos")}
        {numero("vontade", "Vontade")}
        <div>
          <span className="rotulo">Dinheiro (TO)</span>
          <p className="campo flex items-center gap-2" aria-label="Dinheiro controlado pelo jogo">
            <Lock size={15} aria-hidden />
            {fmt(Math.max(0, saldoInicialT) / 10)} TO de saldo inicial
          </p>
        </div>
        <p className="col-span-2 flex items-start gap-1.5 text-sm text-[var(--dim)] sm:col-span-3">
          <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
          PV, PM e Defesa nascem calculados e depois só mudam na história:
          dano, cura, descanso, equipamento novo e subida de nível são
          registrados pelo mestre. Condições também entram só pela história.
        </p>
      </SecaoForm>

      {criando && (
        <fieldset className="mt-5">
          <legend className="font-grimorio mb-1 text-lg font-bold text-[var(--leather)]">
            Perícias treinadas
          </legend>
          <p className="mb-2 text-sm text-[var(--dim)]">
            {classeSel
              ? `${classeSel.nome}: treinado em ${classeSel.periciasTreinadas.join(", ")}, mais ${classeSel.numeroPericias} da lista da classe (marcadas com ★), além das de raça e origem. `
              : "Marque as perícias treinadas da classe, raça e origem. "}
            O bônus entra como atributo + metade do nível + bônus de treinamento do patamar;
            dá para ajustar depois na aba Atributos. Marcadas: {periciasSel.size}.
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {PERICIAS.map((per) => {
              const ativa = periciasSel.has(per.nome);
              const daClasse = classeSel?.pericias.includes(per.nome) || classeSel?.periciasTreinadas.includes(per.nome);
              return (
                <button key={per.nome} type="button" aria-pressed={ativa}
                  aria-label={`${ativa ? "Desmarcar" : "Marcar"} perícia treinada ${per.nome}`}
                  onClick={() => setPericiasSel((prev) => {
                    const novo = new Set(prev);
                    if (novo.has(per.nome)) novo.delete(per.nome); else novo.add(per.nome);
                    return novo;
                  })}
                  className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-left text-sm font-medium ${
                    ativa
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)]"
                  }`}>
                  <span>{daClasse ? "★ " : ""}{per.nome} <span className="opacity-75">({per.atributo})</span></span>
                  <span className="tabular-nums font-bold">{mod(bonusPericia(per.atributo))}</span>
                </button>
              );
            })}
          </div>
          <label className="mt-4 flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 h-5 w-5" checked={habilidadesAutomaticas}
              onChange={(e) => setHabilidadesAutomaticas(e.target.checked)} />
            <span>
              Preencher a árvore de habilidades com as habilidades de classe até o nível {nivel},
              habilidades raciais, benefícios de origem e poder concedido escolhidos
            </span>
          </label>
          <label className="mt-2 flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 h-5 w-5" checked={habilidadesFuturas}
              onChange={(e) => setHabilidadesFuturas(e.target.checked)} />
            <span>Incluir habilidades de classe de níveis futuros como bloqueadas na árvore</span>
          </label>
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
              ? <> arcanista começa sem armadura</>
              : <> armadura de couro, couro batido ou gibão de peles{proficienciasIniciais.has("armadura-pesada") && <>, ou brunea pela proficiência com armaduras pesadas</>}</>}
            {proficienciasIniciais.has("escudo") && <>; escudo leve pela proficiência com escudos</>};
            pacote da origem automático e dinheiro inicial para a lojinha.
            Depois de salvar, esta escolha fecha: item novo só pelo mestre na história.
          </p>
          <p className="mt-2 text-sm font-medium">
            Proficiências{f.classe ? ` de ${f.classe}` : ""}: armas simples e armaduras leves
            {proficienciasIniciais.size > 0 && (
              <>, mais {[...proficienciasIniciais].map((p) => ROTULO_PROFICIENCIA_INICIAL[p]).join(", ")}</>
            )}.
          </p>
          {proficienciaEscolhivel && (
            <div className="mt-3 max-w-sm">
              <Campo rotulo="Proficiência concedida pelo poder escolhido">
                <select className="campo" aria-label="Proficiência concedida pelo poder escolhido"
                  value={proficienciaExtra}
                  onChange={(e) => setProficienciaExtra(e.target.value as ProficienciaInicial | "")}>
                  <option value="">Escolha a proficiência…</option>
                  {(Object.keys(ROTULO_PROFICIENCIA_INICIAL) as ProficienciaInicial[]).map((p) => (
                    <option key={p} value={p}>{ROTULO_PROFICIENCIA_INICIAL[p]}</option>
                  ))}
                </select>
              </Campo>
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
        {area("aparencia", "Aparência")}
        {area("personalidade", "Personalidade")}
        {area("vinculo", "Vínculo", 2)}
        {area("objetivo", "Objetivo", 2)}
        {area("historia", "História", 6)}
      </SecaoForm>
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

// Cut-in da habilidade especial: numa instalação nova não há arte
// pré-carregada de nenhum personagem; o mestre pode gerar a arte do
// personagem da campanha e ligá-la aqui ou no Campo de Batalha.
function cutInDoPersonagem(_p: Personagem): { src: string; habilidade: string } | null {
  return null;
}

function VisualizadorSprite({ p }: { p: Personagem }) {
  const [animacao, setAnimacao] = useState<AnimacaoSprite>("parado");
  const [repeticao, setRepeticao] = useState(0);
  const escolher = (id: AnimacaoSprite) => {
    setAnimacao(id);
    setRepeticao((n) => n + 1);
  };
  return (
    <section aria-label={`Sprite animado de ${p.nome}`} className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-grimorio flex items-center gap-2 text-xl font-bold"><IconePixel nome="hud-play" size={22} /> Sprite do token</h3>
        <span className="text-sm text-[var(--dim)]">
          {temFolhaSprite(p)
            ? "Folha de sprite pixel-art salva na ficha — o mesmo sprite do Campo de Batalha."
            : "Sprite provisório montado pela ficha — o mestre gera a folha pixel-art nesse design e salva aqui, e ela vira o token do Campo de Batalha."}
        </span>
      </div>
      <div className="palco-sprite relative mx-auto h-60 w-full max-w-sm overflow-hidden">
        <div key={`${animacao}-${repeticao}`} className="absolute inset-x-0 bottom-1 top-1 mx-auto aspect-square max-h-full">
          <SpritePersonagem p={p} animacao={animacao}
            aoTerminar={() => setAnimacao("parado")} />
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5" role="group"
        aria-label="Animações do sprite">
        {ANIMACOES_SPRITE.map((a) => (
          <button key={a.id} type="button" aria-pressed={animacao === a.id}
            onClick={() => escolher(a.id)}
            className={animacao === a.id ? btnPrimario : btnSecundario}>
            {ICONE_ANIMACAO[a.id]} {a.rotulo}
          </button>
        ))}
      </div>
      {cutInDoPersonagem(p) && (
        <figure className="overflow-hidden rounded-lg border-2 border-[#07131c] shadow-[0_3px_0_rgba(0,0,0,0.5)]">
          <img src={cutInDoPersonagem(p)!.src} loading="lazy" decoding="async"
            alt={`Cut-in de ${cutInDoPersonagem(p)!.habilidade} de ${p.nome}`}
            className="aspect-[4/1] w-full object-cover" />
          <figcaption className="bg-[#0a1a26] px-3 py-1.5 text-sm font-semibold text-[#7fe3f2]">
            Cut-in — {cutInDoPersonagem(p)!.habilidade}
          </figcaption>
        </figure>
      )}
    </section>
  );
}

function StatusTabBase({ p }: { p: Personagem }) {
  const proximo = xpProximoNivel(p);
  const inicio = xpInicioDoNivel(p.nivel);
  const faltam = Math.max(0, proximo - p.xp);
  const condicoes = p.condicoes.split(",").map((c) => c.trim()).filter(Boolean);
  const pv = estadoPV(p);
  const pm = estadoPM(p);
  const stats: { rotulo: string; valor: string; icone: string }[] = [
    { rotulo: "Defesa", valor: String(p.defesa), icone: "hud-defesa" },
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
        {condicoes.length === 0 ? (
          <span className="text-[var(--dim)]">Sem condições</span>
        ) : (
          condicoes.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5 rounded-md border-2 border-[#07131c] bg-[#6d5bd0] px-2 py-0.5 text-sm font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.5)]">
              <IconePixel nome={iconeCondicaoPixel(c)} size={18} /> {c}
            </span>
          ))
        )}
      </div>

      <p className="flex items-start gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm text-[var(--dim)]">
        <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
        <span>PV e PM mudam na história — o mestre registra dano, cura e descanso.
        XP, nível, Defesa, condições e dinheiro também só mudam pelo que
        acontece na campanha.</span>
      </p>
    </div>
  );
}
const StatusTab = memo(StatusTabBase);

function AtributosTabBase({ p }: { p: Personagem }) {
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
          <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {pericias.map((per) => (
              <li key={per.id} className="flex items-center gap-2 px-3 py-2.5">
                <span aria-hidden className={per.treinada ? "" : "opacity-30 grayscale"}>
                  <IconePixel nome="hud-estrela" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{per.nome}</span>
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
    { titulo: "Aparência", texto: p.aparencia, icone: "cond-fantasma" },
    { titulo: "Personalidade", texto: p.personalidade, icone: "atr-carisma" },
    { titulo: "Vínculo", texto: p.vinculo, icone: "cond-coracao" },
    { titulo: "Objetivo", texto: p.objetivo, icone: "hud-companhia" },
    { titulo: "História", texto: p.historia, icone: "hud-historia" },
  ];
  const alguma = secoes.some((sec) => sec.texto.trim());
  return (
    <div className="space-y-3">
      {!alguma && <Vazio texto="A história ainda não foi escrita nesta ficha." />}
      {secoes.filter((sec) => sec.texto.trim()).map((sec) => (
        <details key={sec.titulo} open
          className="border-l-2 border-[rgba(109,91,208,0.7)] bg-[linear-gradient(90deg,rgba(109,91,208,0.22),rgba(20,48,63,0.3)_75%,transparent)] px-4 py-3">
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

function iconeItem(item: Item, size: number): ReactNode {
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
  item: Item; size: number; className?: string;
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

function DetalheItemInventario({ item, slot, acao, onClose, onWiki, itensLivro }: {
  item: Item;
  slot?: SlotEquipDef;
  acao: Acao;
  onClose: () => void;
  onWiki: (nome: string) => void;
  itensLivro?: ItemLivro[];
}) {
  const [confirmandoSaida, setConfirmandoSaida] = useState<"venda" | "descarte" | null>(null);
  const valorVendaTO = Math.round((item.valorTO / 2) * 100) / 100;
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
      <div className="inventario-fantasia inventario-holo max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-5 pb-safe sm:rounded-2xl">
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
        {confirmandoSaida ? (
          <div className="mt-5 rounded-md border border-[#35d0e6]/70 bg-black/35 p-3">
            <p className="font-medium text-[#eafcff]">
              {confirmandoSaida === "venda"
                ? <>Vender um <strong>{item.nome}</strong> por {fmt(valorVendaTO)} TO
                    ({formatarPrecoT(valorVendaTO * 10)}), metade do valor registrado?
                    A venda fica registrada e o item sai do inventário.</>
                : <>Descartar um <strong>{item.nome}</strong> sem receber nada?
                    O descarte fica registrado e o item sai do inventário.</>}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className={btnDourado}
                aria-label={confirmandoSaida === "venda"
                  ? `Confirmar venda de um ${item.nome} por ${fmt(valorVendaTO)} TO`
                  : `Confirmar descarte de um ${item.nome}`}
                onClick={() => {
                  const tipo = confirmandoSaida;
                  onClose();
                  acao(async () => {
                    if (tipo === "venda") await api.venderItem({ id: item.id, quantidade: 1 });
                    else await api.descartarItem({ id: item.id, quantidade: 1 });
                  });
                }}>
                {confirmandoSaida === "venda" ? "Confirmar venda" : "Confirmar descarte"}
              </button>
              <button type="button" className={btnEscuro}
                aria-label="Cancelar venda ou descarte"
                onClick={() => setConfirmandoSaida(null)}>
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
            <button type="button" className={btnEscuro} disabled={valorVendaTO <= 0}
              aria-label={valorVendaTO > 0
                ? `Vender um ${item.nome} por ${fmt(valorVendaTO)} TO`
                : `${item.nome} sem valor de venda registrado`}
              onClick={() => setConfirmandoSaida("venda")}>
              <IconePixel nome="hud-dinheiro" size={18} /> Vender um{valorVendaTO > 0 ? ` · ${fmt(valorVendaTO)} TO` : ""}
            </button>
            <button type="button" className={btnEscuro} aria-label={`Descartar um ${item.nome}`}
              onClick={() => setConfirmandoSaida("descarte")}>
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

function InventarioTabBase({ p, acao, abrirWiki }: { p: Personagem; acao: Acao; abrirWiki: (nome?: string) => void }) {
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
        <span>Inventário travado: aqui só entra o que foi escolhido na criação ou o que o mestre
        entregar na história (compra, saque, recompensa ou fabricação). Consulte a Wiki para
        descobrir itens e planejar a build sem pegá-los de graça.</span>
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

      <div className="relative mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(330px,0.88fr)]">
        {/* Boneco de equipamentos (acima da grade no celular) */}
        <section aria-label="Equipamentos do personagem"
          className="painel-inventario order-1 overflow-hidden rounded-lg lg:order-2">
          <div className="relative h-[540px] sm:h-[580px]">
            <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {SLOTS_EQUIPAMENTO.map((slot) => (
                <line key={slot.id} x1={slot.x} y1={slot.y} x2={slot.ancoraX} y2={slot.ancoraY}
                  stroke={porSlot.has(slot.id) ? "#7fe3f2" : "#2a6d84"}
                  strokeWidth={porSlot.has(slot.id) ? 1.6 : 1}
                  strokeOpacity={porSlot.has(slot.id) ? 0.85 : 0.45}
                  vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            <span aria-hidden className="retrato-moldura absolute left-1/2 top-[7%] block aspect-square h-[38%] -translate-x-1/2 overflow-hidden rounded-full opacity-95">
              <RetratoPersonagem p={p} className="h-full w-full" />
            </span>
            <svg aria-hidden className="absolute left-1/2 top-1/2 h-[96%] -translate-x-1/2 -translate-y-1/2"
              viewBox="0 0 200 430">
              <g fill="none" stroke="rgba(201,164,92,0.75)" strokeWidth="10" strokeLinecap="round">
                <path d="M76 100 L54 196 L62 284" />
                <path d="M124 100 L146 196 L138 284" />
                <path d="M88 252 L82 402" />
                <path d="M112 252 L118 402" />
              </g>
              <g fill="rgba(20,10,3,0.78)" stroke="#35d0e6" strokeWidth="2.5">
                <circle cx="100" cy="48" r="26" />
                <path d="M78 88 Q100 76 122 88 L132 192 L116 200 L114 256 L86 256 L84 200 L68 192 Z" />
              </g>
              <g fill="none" stroke="rgba(232,199,102,0.4)" strokeWidth="2">
                <path d="M80 122 Q100 134 120 122" />
                <path d="M84 214 Q100 224 116 214" />
              </g>
            </svg>
            <span className="font-grimorio absolute left-2 top-[34%] text-[10px] font-bold uppercase tracking-[0.14em] text-[#7fe3f2]">
              Relíquias
            </span>
            {SLOTS_EQUIPAMENTO.map((slot) => {
              const item = porSlot.get(slot.id);
              return (
                <button key={slot.id} type="button"
                  className={`slot-inventario absolute flex h-[58px] w-[58px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-md sm:h-16 sm:w-16 ${item && itemMagico(item) ? "slot-magico" : ""}`}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  aria-label={item
                    ? `${slot.rotulo}: ${item.nome}${item.quantidade > 1 ? `, quantidade ${item.quantidade}` : ""}. Ver detalhe`
                    : `${slot.rotulo}: espaço vazio`}
                  onClick={() => (item ? setItemSelecionadoId(item.id) : setSlotVazio(slot))}>
                  <span className={item ? "text-[#35d0e6]" : "text-[#2a6d84]/70"}>
                    {item ? <ImagemItem item={item} size={44} /> : slot.icone(26)}
                  </span>
                  <span className="mt-0.5 max-w-full truncate px-0.5 text-[8px] font-bold uppercase tracking-wide text-[#8fc6d4]">
                    {slot.rotuloCurto ?? slot.rotulo}
                  </span>
                  {item && item.quantidade > 1 && (
                    <span className="absolute -right-1.5 -top-1.5 rounded-full border border-[#35d0e6] bg-[#12303f] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#eafcff]">
                      ×{item.quantidade}
                    </span>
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
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#5f93a6]/70 bg-[#0a1a26]/80 px-2.5 py-1.5 text-sm font-medium text-[#cfe9ef]"
                    aria-label={`Ver detalhe de ${item.nome}, também equipado`}
                    onClick={() => setItemSelecionadoId(item.id)}>
                    <ImagemItem item={item} size={28} /> {item.nome}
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
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-7">
            {filtrados.map((item) => (
              <button key={item.id} type="button"
                className={`slot-inventario relative aspect-square rounded-[4px] ${itemMagico(item) ? "slot-magico" : ""}`}
                aria-label={`${item.nome}, ${ROTULO_CATEGORIA_ITEM[item.categoria]}${item.quantidade > 1 ? `, quantidade ${item.quantidade}` : ""}. Ver detalhe`}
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
              </button>
            ))}
            {Array.from({ length: totalEspacos - filtrados.length }, (_, i) => (
              <div key={`vazio-${i}`} aria-hidden className={`slot-inventario slot-vazio aspect-square rounded-[4px] opacity-70 ${totalEspacos === 45 && filtrados.length + i >= 42 ? "sm:hidden" : ""}`} />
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
                  <span className="font-grimorio block text-[9px] font-bold uppercase leading-tight tracking-normal sm:text-xs">
                    {b.rotulo}
                  </span>
                  <span className="block text-[10px] font-semibold opacity-80">{quantidade}</span>
                </button>
              );
            })}
          </div>
          {p.itens.length === 0 && (
            <p className="mt-3 text-center text-sm text-[#8fc6d4]">
              Mochila vazia por enquanto. Item novo entra na criação do personagem ou pelo mestre na história — a Wiki serve para planejar o próximo.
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
            <section aria-label="Registro de vendas e descartes" className="painel-inventario rounded-lg p-3">
              <h4 className="font-grimorio font-bold uppercase tracking-wider text-[#eafcff]">
                Registro de saídas
              </h4>
              <ul className="mt-2 space-y-1.5 text-sm text-[#cfe9ef]">
                {p.movimentacoesItens.slice(0, 8).map((m) => (
                  <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span>
                      {m.tipo === "venda" ? "Vendeu" : "Descartou"} {m.itemNome}
                      {m.quantidade > 1 ? ` ×${m.quantidade}` : ""}
                    </span>
                    <span className="text-[#8fc6d4]">
                      {m.tipo === "venda" ? `+${fmt(m.valorTO)} TO · ` : ""}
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

// ---------- Wiki de Itens (somente leitura) ----------
// Compêndio para descobrir itens e planejar a build: busca, filtros,
// detalhe, comparação e lista de desejos. Não há botão de adicionar ao
// inventário — posse só na criação ou pelo mestre na história.

function WikiItensTabBase({ p, acao, buscaInicial }: {
  p?: Personagem; acao: Acao; buscaInicial: string;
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
      dadosItens={catalogo.dados} />
  );
}
const WikiItensTab = memo(WikiItensTabBase);

const WIKI_PAGINA = 36;

function WikiItensInterno({ p, acao, buscaInicial, dadosItens }: {
  p?: Personagem; acao: Acao; buscaInicial: string; dadosItens: DadosItens;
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
        Wiki é consulta — item só entra no inventário pelo mestre (compra, saque ou recompensa
        na história) ou na criação do personagem. Use <strong>Planejar</strong> para montar
        sua lista de desejos e <strong>Comparar</strong> para decidir a build.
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
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
          <div className="inventario-fantasia max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-5 pb-safe sm:rounded-2xl">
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
            <p className="mt-4 flex items-start gap-1.5 text-sm text-[#8fc6d4]">
              <Lock size={15} aria-hidden className="mt-0.5 shrink-0" />
              Consulta apenas: para ter este item, compre, saqueie ou receba como recompensa
              na história com o mestre — ou escolha na criação, se for equipamento inicial.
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

function ArvoreHabilidades({ p, acao }: { p: Personagem; acao: Acao }) {
  const catalogo = useRegras();
  if (!catalogo.dados) {
    return (
      <CarregandoCatalogo erro={catalogo.erro} tentarDeNovo={catalogo.tentarDeNovo}
        oQue="a árvore de habilidades (1.884 poderes do catálogo)" />
    );
  }
  return <ArvoreHabilidadesInterna p={p} acao={acao} regras={catalogo.dados} />;
}

function ArvoreHabilidadesInterna({ p, acao, regras }: {
  p: Personagem; acao: Acao; regras: DadosRegras;
}) {
  const nosTodos = useMemo(() => montarNosArvore(p, regras), [p, regras]);
  const [busca, setBusca] = useState("");
  const [mostrarTodas, setMostrarTodas] = useState(false);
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
        className="arvore-habilidades relative h-[540px] overflow-hidden rounded-2xl border border-[#22304f] shadow-inner sm:h-[620px]"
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
          <ul className="mt-2 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {resultados.slice(0, limiteLista).map((no) => (
              <li key={no.chave}>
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
          <ul className="mt-2 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {p.habilidades.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 px-3 py-3 text-left"
                  aria-label={`Ver o que faz ${h.nome}, ${ROTULO_STATUS_HABILIDADE[h.status]}`}
                  onClick={() => { setSelecionadoChave(null); setFichaSelecionada(h); }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{h.nome}</span>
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HabilidadesTabBase({ p, acao }: { p: Personagem; acao: Acao }) {
  const [buscaMagia, setBuscaMagia] = useState("");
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
        <ArvoreHabilidades key={p.id} p={p} acao={acao} />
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
              <li key={m.id} className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5">
                <span className="slot-inventario flex h-12 w-12 shrink-0 items-center justify-center rounded-md">
                  <IconePixel nome={iconeMagiaPixel(m.nome, m.escola, m.descricao)} size={40} />
                </span>
                <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">
                  {m.nome}
                  <span className="ml-2 rounded-full border border-[var(--mana)] px-2 py-0.5 text-xs font-bold text-[var(--mana)]">
                    {m.circulo}º círculo · {m.custoPM} PM
                  </span>
                </p>
                {m.escola && <p className="text-sm text-[var(--dim)]">{m.escola}</p>}
                {m.descricao && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{m.descricao}</p>}
                </div>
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
    <section className="painel-jrpg h-fit p-4 lg:sticky lg:top-4" aria-label={`Atributos de ${p.nome}`}>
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

function MenuSecoesBase({ aba, onEscolher, compacto = false }: {
  aba: Aba; onEscolher: (a: Aba) => void; compacto?: boolean;
}) {
  return (
    <nav aria-label="Seções da ficha"
      className={compacto ? "grid grid-cols-1 gap-0.5" : "grid grid-cols-2 gap-1 lg:grid-cols-1 lg:gap-0.5"}>
      {ABAS.map((a) => (
        <button key={a.id} type="button" aria-pressed={aba === a.id}
          onClick={() => onEscolher(a.id)}
          className={`faixa-menu flex min-h-11 items-center font-light tracking-wide ${
            compacto ? "gap-1 px-1.5 py-2 text-[11px] leading-tight lg:gap-2 lg:px-3 lg:text-[15px]" : "gap-2 px-3 py-2 text-[15px]"}`}>
          <IconePixel nome={a.icone} size={compacto ? 18 : 22} />
          <span className={compacto ? "min-w-0 break-words" : "min-w-0 truncate"}>{a.rotulo}</span>
        </button>
      ))}
    </nav>
  );
}
const MenuSecoes = memo(MenuSecoesBase);

function CartaoGrupoBase({ p, onAbrir, prioridade = false }: {
  p: Personagem; onAbrir: (p: Personagem) => void; prioridade?: boolean;
}) {
  const pv = estadoPV(p);
  const pm = estadoPM(p);
  return (
    <button type="button" onClick={() => onAbrir(p)} aria-label={`Abrir ficha de ${p.nome}`}
      className="cartao-companhia group relative block h-full min-w-[calc(100vw-8.25rem)] flex-1 snap-start overflow-hidden border-l border-[rgba(96,178,205,0.35)] bg-[#08141d] text-left last:border-r sm:min-w-[46%] lg:min-w-[230px]">
      {/* Arte em altura cheia sangrando até as bordas da coluna, sem
          cartão nem moldura, como na referência */}
      <RetratoPersonagem p={p} prioridade={prioridade} className="absolute inset-0 h-full w-full transition-transform duration-300 group-hover:scale-[1.02]" />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,13,20,0.18)_0%,transparent_22%,transparent_52%,rgba(5,13,20,0.55)_78%,rgba(5,13,20,0.92)_100%)]" aria-hidden />
      {p.papel === "principal" && (
        <span className="absolute right-3 top-3 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" aria-label="Personagem principal">
          <IconePixel nome="hud-coroa" size={30} />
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
  const [wikiSemPersonagem, setWikiSemPersonagem] = useState(false);
  const abrirWiki = useCallback((nome = "") => {
    setWikiBusca(nome); setAba("wiki"); setTela("ficha");
  }, []);

  const painel = useQuery({
    queryKey: ["personagens"],
    queryFn: () => api.listarPersonagens({}),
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

  return (
    <div className="fundo-jrpg min-h-screen text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="#08141d" />
      <main className={`mx-auto w-full max-w-7xl px-3 pt-4 sm:px-6 ${
        tela === "grupo" && personagens.length > 0 ? "pb-16" : "pb-28"}`}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="inline-flex items-center gap-2 text-2xl font-light tracking-wide">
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
          <section className="painel-jrpg p-4 sm:p-6" aria-label="Wiki de Itens">
            <button type="button" className={`${btnSecundario} mb-4`}
              onClick={() => setWikiSemPersonagem(false)}>
              Voltar
            </button>
            <WikiItensTab acao={acao} buscaInicial={wikiBusca} />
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
                onClick={() => { setWikiBusca(""); setWikiSemPersonagem(true); }}>
                <IconePixel nome="hud-wiki" size={20} /> Consultar Wiki de Itens
              </button>
            </div>
            <p className="mx-auto mt-4 max-w-md text-sm text-[var(--dim)]">
              Na Wiki você descobre armas e itens para planejar a build, sem pegar nada de graça:
              equipamento entra na criação ou pelo mestre na história.
            </p>
          </section>
        ) : tela === "grupo" || !selecionado ? (
          <div className="entrar-ficha grid h-[calc(100dvh-12.5rem)] min-h-[440px] grid-cols-[118px_minmax(0,1fr)] lg:h-[calc(100dvh-8.75rem)] lg:min-h-[500px] lg:grid-cols-[215px_minmax(0,1fr)]">
            <div className="min-w-0 pt-1 lg:pt-2">
              <MenuSecoes compacto aba={aba} onEscolher={abrirSecaoDoGrupo} />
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
                <CartaoGrupo key={p.id} p={p} onAbrir={abrirFicha} prioridade={p.id === personagens[0]?.id} />
              ))}
            </div>
          </div>
        ) : (
          <div key={selecionado.id} className="entrar-ficha grid gap-4 lg:grid-cols-[255px_minmax(0,1fr)_300px]">
            <aside>
              {/* Apresentação grande no mesmo padrão da referência: arte
                  sangrando sem moldura, cintura pra cima com a arma, e
                  nível/nome/barras sobrepostos na base */}
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#08141d] sm:aspect-[3/4] lg:aspect-auto lg:h-[560px]">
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
                {(selecionado.origem || selecionado.devocao || selecionado.alinhamento || selecionado.tamanho) && (
                  <p className="text-sm text-[var(--dim)]">
                    {[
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
              <p className="mt-2 text-xs text-[var(--dim)]">
                {selecionado.retratoUrl
                  ? "Foto na ficha — toque na câmera do retrato para trocar."
                  : "Retrato em arte simples clássica de Tormenta gerado por raça, classe e aparência — toque na câmera para pôr uma foto."}
              </p>

              <div className="mt-4 hidden lg:block">
                <MenuSecoes aba={aba} onEscolher={setAba} />
              </div>
            </aside>

            <section className="min-w-0" aria-label={`Ficha de ${selecionado.nome}`}>
              <div className="mb-3 lg:hidden">
                <MenuSecoes aba={aba} onEscolher={setAba} />
              </div>
              <div key={`${selecionado.id}-${aba}`} className="entrar-ficha painel-jrpg p-3 sm:p-5">
                {aba === "status" && <StatusTab p={selecionado} />}
                {aba === "atributos" && <AtributosTab p={selecionado} />}
                {aba === "historia" && <HistoriaTab p={selecionado} abrir={setModal} />}
                {aba === "inventario" && <InventarioTab p={selecionado} acao={acao} abrirWiki={abrirWiki} />}
                {aba === "wiki" && <WikiItensTab p={selecionado} acao={acao} buscaInicial={wikiBusca} />}
                {aba === "habilidades" && <HabilidadesTab p={selecionado} acao={acao} />}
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
            planeja na Wiki, equipa, usa itens, desbloqueia o que tem requisito e põe a foto.
          </p>
        )}
      </main>

      <footer className="barra-inferior fixed inset-x-0 bottom-0 z-30 pb-safe">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2.5 text-sm sm:px-6">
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
              className="ml-auto inline-flex min-h-9 items-center gap-1.5 px-2 font-light tracking-wide text-[#cfe6ec] hover:text-white">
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
