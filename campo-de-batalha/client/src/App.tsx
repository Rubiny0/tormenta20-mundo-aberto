import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type WheelEvent as ReactWheelEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { OneScreen } from "@hatch/space-sdk/client";
import { api } from "./api";
import {
  CELULA,
  DESCANSO_NOMES,
  DIRECAO_ROTULO,
  alcanca,
  alcanceEfetivoArma,
  alvosNaArea,
  apagarChamas,
  aplicarCura,
  aplicarDano,
  armaContraAtaque,
  armaDe,
  atual,
  avancarTurno,
  bonusAtaque,
  bonusCura,
  bonusCuraEfetivo,
  caminhos,
  casasDaMiraArea,
  categoriaTamanho,
  centroDaPegada,
  chanceAcerto,
  chave,
  condicaoPadraoDescanso,
  curaTreinada,
  danoTexto,
  defensoresAoSair,
  defesaEfetiva,
  direcaoAtual,
  distanciaAteCasa,
  distanciaEntre,
  dispararPerigoCelula,
  dispararVinculos,
  dormenteMasmorra,
  emCombateMasmorra,
  explorandoMasmorra,
  direcaoPara,
  efeitoContinuo,
  estaCaidoInconsciente,
  foraDeCombateDescanso,
  estaQueimando,
  estabilizar,
  iaQuerContraAtacar,
  limiarMorte,
  limiteReacoes,
  linhaDado,
  movimentoEfetivo,
  normalizarArteImagem,
  normalizarDescricoesFogo,
  normalizarDirecao,
  normalizarSituacoes,
  normalizarTamanhos,
  normalizarVitais,
  ocupaCasa,
  ocupante,
  oponentes,
  pegada,
  permissaoDescanso,
  podeContraAtacar,
  planejarAjudaAliado,
  planejarMestre,
  posicaoTexto,
  reacoesRestantes,
  recuperacaoDescanso,
  resolverArea,
  resolverAtaque,
  rolarDados,
  sairPerigoCelula,
  temMaleta,
  TAMANHO_NOMES,
  temVisao,
  testeSangramento,
  terreno,
  visaoEntre,
  verificarFim,
  virarPara,
  type Combatente,
  type Direcao4,
  type InfoContraAtaque,
  type CondicaoDescanso,
  type Estado,
  type EventoInicioTurno,
  type ResultadoApagarChamas,
  type FonteArea,
  type ResultadoArea,
  type ResultadoAtaque,
  type ResultadoQueimando,
  type ResultadoSangramento,
  type ResultadoVinculo,
} from "./batalha";
import {
  fontesDaCena,
  fontesTipicasDoEfeito,
  textoVinculos,
  TIPO_FONTE_NOMES,
  vinculosDaArma,
  vinculosDaCelulaPerigo,
  vinculosDaHabilidade,
  vinculosDoItem,
  type TipoFonte,
  type VinculoEfeito,
} from "./vinculos";
import { categoriaTerreno, pisoDoCenario, TileArte, TokenArte } from "./tiles";
import {
  areaDaFonte,
  areaDirecional,
  cdDaArea,
  textoArea,
} from "./area";
import {
  aplicarEfeito,
  CATEGORIA_NOMES,
  custoPmComEfeitos,
  definicaoEfeito,
  EFEITOS_POR_CATEGORIA,
  efeitosAtivos,
  modificadoresEfeitos,
  resumoModificadores,
  type CategoriaEfeito,
} from "./efeitos";
import { RetratoSprite, SpriteToken, type EstadoSprite } from "./sprites";
import { TelaDescanso } from "./descanso";
import {
  TAMANHO_MASMORRA_NOMES,
  TEMA_MASMORRA_NOMES,
  abrirBauMasmorra,
  abrirPortaMasmorra,
  armadilhaOcultaMasmorra,
  bauNaCasa,
  bonusPericiaMasmorra,
  casasExploradasMasmorra,
  casasVisiveisMasmorra,
  planoSeguirGrupo,
  portaNaCasa,
  procurarMasmorra,
  progressoMasmorra,
  revelarSalasDoGrupo,
  salaNaCasaMasmorra,
  sincronizarMasmorra,
} from "./masmorra";
import {
  Icone,
  iconeArma,
  iconeArmadura,
  iconeCondicao,
  iconeHabilidade,
  iconeItem,
} from "./icones";
// Artes EXATAS do perfil no Painel de Personagens (mesmos arquivos e mesmo
// enquadramento de retrato.tsx do painel) para os retratos grandes da HUD,
// da linha do tempo e dos cut-ins. O token sobre a grade é o sprite
// animado chibi (sprites.tsx), cuja folha do principal/aliados é a mesma
// salva no painel para visualização.
// Cut-ins do personagem principal e dos aliados chegam no encontro
// (combatente.cutin / habilidade.cutin), gerados a partir das artes do
// Painel de Personagens de quem instala o programa.
// Biblioteca genérica de retratos de criaturas, fiéis aos sprites
// chibi deles: Goblin 1 batedor (espada curta, brinco de osso, colete
// remendado) e Goblin 2 arqueiro (capuz de couro, arco e aljava).
import goblin1Retrato from "./assets/goblin-1-retrato.webp";
import goblin2Retrato from "./assets/goblin-2-retrato.webp";
// Biblioteca genérica de retratos de criaturas, fiéis aos sprites chibi deles,
// no mesmo fundo azul-petróleo: Esqueleto 1, Esqueleto 2 e Cultista de
// Tenebra — mais o cut-in do cultista lançando o Toque Sombrio.
import esqueleto1Retrato from "./assets/esqueleto-1-retrato.webp";
import esqueleto2Retrato from "./assets/esqueleto-2-retrato.webp";
import cultistaRetrato from "./assets/cultista-tenebra-retrato.webp";
import cultistaCutin from "./assets/cultista-tenebra-cutin.webp";
// Biblioteca genérica de retratos de criaturas, fiéis aos sprites
// chibi deles, no mesmo fundo azul-petróleo: Orc saqueador, Salteadora de
// capuz vermelho e Lobo cinzento — mais o cut-in do Golpe Brutal do orc.
import orcRetrato from "./assets/orc-saqueador-retrato.webp";
import salteadoraRetrato from "./assets/salteadora-retrato.webp";
import loboRetrato from "./assets/lobo-cinzento-retrato.webp";
import orcCutin from "./assets/orc-saqueador-cutin.webp";
// Biblioteca genérica de criaturas: retratos fiéis aos sprites e
// cut-ins dos especiais do escorpião gigante e da saqueadora qareen.
// Retratos/cut-ins do principal e dos aliados NÃO ficam no pacote:
// vêm do Painel de Personagens no encontro montado pelo mestre.
import escorpiaoRetrato from "./assets/escorpiao-gigante-retrato.webp";
import qareenRetrato from "./assets/saqueadora-qareen-retrato.webp";
import arqueiroDesertoRetrato from "./assets/arqueiro-deserto-retrato.webp";
import escorpiaoCutin from "./assets/escorpiao-gigante-cutin.webp";
import qareenCutin from "./assets/saqueadora-qareen-cutin.webp";
// Biblioteca genérica de criaturas no estilo Record of Lodoss War
// (cel clássico de fantasia anos 90): retratos, sprites chibi e
// cut-ins redesenhados nesse traço; cavaleiro de armadura prateada e
// capa azul entra como guarda/capitão genérico.
import cavaleiroRetrato from "./assets/cavaleiro-retrato.webp";

type Modo = "mover" | "atacar" | "marca" | "plantas" | "cura" | "habilidade" | "item" | "arrastar";
type Tema = "auto" | "claro" | "escuro";

type Pendente =
  | { tipo: "mover"; x: number; y: number; passos: [number, number][]; custo: number }
  | { tipo: "atacar"; alvoId: string }
  | { tipo: "marca"; alvoId: string }
  | { tipo: "plantas"; x: number; y: number }
  | { tipo: "area"; fonte: "arma" | "habilidade" | "item"; id: string; x: number; y: number }
  | { tipo: "cura"; alvoId: string; itemId: string }
  | { tipo: "pocao"; alvoId: string; itemId: string }
  | { tipo: "habilidade"; habilidadeId: string; alvoId: string }
  | { tipo: "item"; itemId: string; alvoId: string }
  | { tipo: "ajuda"; acao: "primeiros-socorros" | "levantar" | "tratamento" | "soltar"; alvoId: string }
  | { tipo: "arrastar"; alvoId: string; x: number; y: number; passos: [number, number][]; custo: number };

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Oferta de contra-ataque para o personagem do jogador: folha inferior
 *  baixa com prévia de chance/dano; o fluxo pausa sem expirar sozinho. */
interface OfertaContra {
  defensorNome: string;
  atacanteNome: string;
  armaNome: string;
  motivoTexto: string;
  chance: number;
  bonus: number;
  defesa: number;
  danoTexto: string;
  restantes: number;
  limite: number;
}

/** Chance de passar num teste contra CD: 20 natural passa, 1 natural falha. */
function chanceTeste(bonus: number, cd: number): number {
  let faces = 0;
  for (let dado = 1; dado <= 20; dado++) {
    if (dado === 20 || (dado > 1 && dado + bonus >= cd)) faces++;
  }
  return faces * 5;
}
const sinal = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Faixa e média de uma rolagem de dano/cura (ex.: 1d8+3 -> 4–11, média 7,5). */
function faixaDados(dados: readonly number[], extra = 0): { min: number; max: number; media: number; texto: string } {
  const [qtd = 0, faces = 0, bonus = 0] = dados;
  const min = Math.max(0, qtd + bonus + extra);
  const max = Math.max(0, qtd * faces + bonus + extra);
  const media = Math.max(0, (qtd * (faces + 1)) / 2 + bonus + extra);
  const rotulo = `${qtd}d${faces}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ""}${extra ? `+${extra}` : ""}`;
  return { min, max, media, texto: qtd > 0 ? `${rotulo} (${min}–${max}, média ${media.toLocaleString("pt-BR")})` : "—" };
}
const clonar = (estado: Estado): Estado => JSON.parse(JSON.stringify(estado)) as Estado;

/** Centro da pegada em px da grade: foco, zoom, dado e impacto de
 *  criatura grande miram o meio dela, não o canto superior esquerdo. */
const centroPx = (c: Combatente): { x: number; y: number } => {
  const centro = centroDaPegada(c);
  return { x: (centro.x + 0.5) * CELULA, y: (centro.y + 0.5) * CELULA };
};

/** Referência (hash) de uma arte grande: o snapshot só omite a arte
 *  quando o servidor já confirmou ter exatamente esta referência;
 *  arte nova/alterada vai integral uma vez e depois vira referência. */
function referenciaDeArte(arte: string): string {
  if (!arte || arte.length <= 2000) return "";
  let h = 2166136261;
  for (let i = 0; i < arte.length; i += 97) {
    h ^= arte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `arte-ref:${arte.length}:${(h >>> 0).toString(36)}`;
}

// Retrato grande de cada participante (HUD, linha do tempo, ficha e
// cut-in). Principal e aliados: EXATAMENTE a arte do perfil deles no
// Painel de Personagens — o campo `retrato` enviado pelo mestre no
// encontro tem prioridade absoluta. Sem ele, vale a biblioteca
// genérica de criaturas do pacote, por tipo/aparência.
// O token na grade é o sprite animado (SpriteToken), não este retrato.
function arteDoPainel(c: Combatente): { src: string; posicao: string } | null {
  // Inimigo/NPC sem retrato enviado pelo mestre: arte gerada condizente
  // com tipo/aparência (goblins conhecidos), nunca inicial/placeholder.
  const texto = `${c.nome} ${c.classe} ${c.tokenTipo} ${c.aparencia} ${c.armas.map((a) => a.nome).join(" ")}`.toLowerCase();
  if (/escorpi/.test(texto)) return { src: escorpiaoRetrato, posicao: "50% 18%" };
  if (/qareen/.test(texto)) return { src: qareenRetrato, posicao: "50% 12%" };
  if (/arqueiro do deserto|arqueiro-deserto|turbante/.test(texto)) {
    return { src: arqueiroDesertoRetrato, posicao: "50% 12%" };
  }
  if (/orc/.test(texto)) return { src: orcRetrato, posicao: "50% 14%" };
  if (/salteadora|salteador/.test(texto)) return { src: salteadoraRetrato, posicao: "50% 14%" };
  if (/\blobo\b/.test(texto)) return { src: loboRetrato, posicao: "50% 20%" };
  if (/cultista|tenebra/.test(texto)) return { src: cultistaRetrato, posicao: "50% 18%" };
  if (texto.includes("esqueleto")) {
    return /arqueiro|arco|flecha|capuz/.test(texto)
      ? { src: esqueleto2Retrato, posicao: "50% 16%" }
      : { src: esqueleto1Retrato, posicao: "50% 16%" };
  }
  if (texto.includes("goblin")) {
    return /arqueiro|arco|capuz|aljava/.test(texto)
      ? { src: goblin2Retrato, posicao: "50% 16%" }
      : { src: goblin1Retrato, posicao: "50% 18%" };
  }
  if (/cavaleiro|capit|guarda|soldado|paladino/.test(texto)) {
    return { src: cavaleiroRetrato, posicao: "50% 14%" };
  }
  return null;
}

const Retrato = memo(function Retrato({ combatente }: { combatente: Combatente; tamanho?: number }) {
  const painel = combatente.retrato ? null : arteDoPainel(combatente);
  return (
    <span aria-hidden="true" style={{ display: "block", width: "100%", height: "100%" }}>
      {painel ? (
        <img
          src={painel.src}
          alt=""
          draggable={false}
          decoding="async"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: painel.posicao,
            display: "block",
          }}
        />
      ) : combatente.retrato ? (
        <TokenArte combatente={combatente} />
      ) : (
        <RetratoSprite combatente={combatente} />
      )}
    </span>
  );
});

/**
 * Uma casa da grade, memoizada, SEMPRE o mesmo elemento (button): antes a
 * casa fora da tela virava <div> e a de dentro <button>, então cada vez
 * que a janela virtual confirmava no meio do arrasto, dezenas de casas
 * trocavam de tipo de elemento e REMONTAVAM a arte inteira (SVG + atlas)
 * — era o "flicando" ao mover a tela no celular (medido: 236 de 280
 * casas remontadas num pan só). Agora a casa fora da tela só sai da
 * árvore de acessibilidade (aria-hidden), sem remontar nem repintar, e
 * nenhum controle cortado é oferecido. Props só primitivas p/ o memo.
 */
const Celula = memo(function Celula(props: {
  x: number; y: number; rotuloAria: string; classes: string;
  cenario: string; tipo: string; rotulo: string; tileCustom: string;
  nivel: number; escuro: boolean; vizinhos: string; coordenada: boolean;
  masmorra: boolean;
  // Casa inteira dentro da tela confirmada: entra na acessibilidade.
  // Fora dela continua desenhada e tocável pelo cálculo de posição.
  interativa: boolean;
  aoClicar: (x: number, y: number) => void;
  aoPassar: (x: number, y: number) => void;
}) {
  // Objeto de vizinhos estável: sem isso o memo do TileArte nunca valia.
  const vizinhos = useMemo(() => {
    const [norte = "livre", sul = "livre", leste = "livre", oeste = "livre",
      nordeste = "livre", noroeste = "livre", sudeste = "livre", sudoeste = "livre",
      nN = "0", nS = "0", nL = "0", nO = "0",
      nNE = "0", nNO = "0", nSE = "0", nSO = "0"] = props.vizinhos.split(",");
    return {
      norte, sul, leste, oeste, nordeste, noroeste, sudeste, sudoeste,
      nivelNorte: Number(nN), nivelSul: Number(nS),
      nivelLeste: Number(nL), nivelOeste: Number(nO),
      nivelNordeste: Number(nNE), nivelNoroeste: Number(nNO),
      nivelSudeste: Number(nSE), nivelSudoeste: Number(nSO),
    };
  }, [props.vizinhos]);
  return (
    <button
      type="button"
      // Fora da ordem de tabulação: são centenas de casas; o teclado usa o
      // cursor com setas/WASD + Enter, e o toque/clique continua valendo.
      tabIndex={-1}
      aria-hidden={!props.interativa}
      aria-label={props.rotuloAria}
      className={props.classes}
      style={{ position: "absolute", left: props.x * CELULA, top: props.y * CELULA }}
      onMouseEnter={() => props.aoPassar(props.x, props.y)}
      onClick={() => props.aoClicar(props.x, props.y)}
    >
      <span aria-hidden="true" className="tile-arte">
        <TileArte
          cenario={props.cenario}
          tipo={props.tipo}
          rotulo={props.rotulo}
          tileCustom={props.tileCustom}
          x={props.x}
          y={props.y}
          nivel={props.nivel}
          escuro={props.escuro}
          vizinhos={vizinhos}
          masmorra={props.masmorra}
        />
      </span>
      {props.coordenada && <span className="coord">{posicaoTexto(props.x, props.y)}</span>}
    </button>
  );
});

/**
 * Arredonda a translação da câmera para o pixel físico da tela: com
 * translate fracionário o pixel-art (image-rendering: pixelated) e as
 * linhas da grade tremem/shimmer a cada quadro do arrasto. A câmera
 * lógica continua fracionária (pan 1:1 com o dedo); só o desenho encosta
 * na grade de pixels do aparelho.
 */
function pxDispositivo(v: number): number {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  return Math.round(v * dpr) / dpr;
}

/**
 * Grade até este total de casas monta inteira e nunca virtualiza. Cobre
 * os tamanhos variados comuns (pequeno/médio, até 40×26 = 1.040 casas)
 * sem reintroduzir flicker; grande/enorme virtualiza com margem.
 */
const LIMITE_CASAS_MONTADAS = 1100;

/**
 * Área útil do campo: o mapa é fixo em tela cheia e desenha atrás da barra
 * inferior do app até a borda da tela (sem faixa vazia embaixo), mas
 * câmera, encaixe do mapa todo, casas tocáveis e HUD vivem na altura do
 * OneScreen.Fill (pai do mapa), acima da barra.
 */
function alturaUtilDoMapa(el: HTMLElement): number {
  return el.parentElement?.clientHeight || el.clientHeight;
}

// Vista escolhida pelo jogador (zoom + câmera), guardada no aparelho por
// cena/grade: reabrir volta exatamente para onde ele deixou. Sem vista
// guardada, o campo abre PERTO do personagem da vez — casas grandes e
// tocáveis no celular (~56 px), nunca no encaixe do mapa todo; afastar
// até ver tudo só pelo botão Visão ou pinça/botões, se ele quiser.
const CHAVE_VISTA = "campo-vista-v1";
interface VistaSalva {
  cena: string; largura: number; altura: number;
  zoom: number; zoomTudo: boolean; camX: number; camY: number;
  // Geração do confronto: masmorra regenerada (mesmo nome) não herda
  // o enquadramento velho — abre perto do grupo, na entrada.
  geracao?: number;
}
function lerVistaSalva(): VistaSalva | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE_VISTA);
    if (!bruto) return null;
    const v = JSON.parse(bruto) as Partial<VistaSalva>;
    if (
      typeof v.cena !== "string" || !Number.isFinite(v.largura) ||
      !Number.isFinite(v.altura) || !Number.isFinite(v.zoom) ||
      !Number.isFinite(v.camX) || !Number.isFinite(v.camY)
    ) return null;
    return {
      cena: v.cena, largura: v.largura as number, altura: v.altura as number,
      zoom: Math.min(2.5, Math.max(0.05, v.zoom as number)),
      zoomTudo: v.zoomTudo === true,
      camX: v.camX as number, camY: v.camY as number,
      geracao: Number.isFinite(v.geracao) ? (v.geracao as number) : undefined,
    };
  } catch {
    return null;
  }
}
function gravarVistaSalva(v: VistaSalva) {
  try { window.localStorage.setItem(CHAVE_VISTA, JSON.stringify(v)); } catch { /* sem storage */ }
}
/** Zoom de abertura: casa de ~54–60 px no celular (perto, tocável) e
 *  maior no desktop (62–72 px), onde a tela larga comporta sprite e
 *  HUD lateral sem apertar o campo. */
function zoomPadrao(larguraTela: number): number {
  const celulaPx = larguraTela >= 1024
    ? Math.min(72, Math.max(62, larguraTela / 20))
    : Math.min(60, Math.max(54, larguraTela / 7));
  return celulaPx / CELULA;
}

/** Abertura da masmorra: bem mais perto que o campo aberto — a sala
 *  atual e o grupo são o assunto; o resto é névoa elegante ao redor. */
function zoomPadraoMasmorra(larguraTela: number): number {
  const celulaPx = larguraTela >= 1024
    ? Math.min(88, Math.max(76, larguraTela / 17))
    : Math.min(68, Math.max(60, larguraTela / 6));
  return celulaPx / CELULA;
}

const CENARIO_NOMES: Record<string, string> = {
  vazio: "Campo vazio", taverna: "Taverna", floresta: "Floresta",
  cripta: "Cripta / Masmorra", rua: "Rua / Cidade", estrada: "Estrada",
  navio: "Navio", caverna: "Caverna", templo: "Templo", pantano: "Pântano",
  neve: "Neve / Montanha", campo: "Campo aberto",
  deserto: "Deserto", praia: "Praia / Porto", ruinas: "Ruínas",
};
const LUZ_NOMES: Record<string, string> = {
  clara: "Luz clara", fraca: "Luz fraca", escuridao: "Escuridão",
};

/** Classe do tamanho atual da grade (mapa variado, até 100×100). */
function rotuloGrade(largura: number, altura: number): string {
  if (largura <= 20 && altura <= 14) return "Pequeno";
  if (largura <= 40 && altura <= 26) return "Médio";
  if (largura <= 60 && altura <= 40) return "Grande";
  return "Enorme";
}

/** Presets do menu Mapa; "automatico" deixa o campo escolher pela cena. */
const TAMANHOS_PRESET: Record<string, { largura: number; altura: number }> = {
  pequeno: { largura: 20, altura: 14 },
  medio: { largura: 34, altura: 22 },
  grande: { largura: 52, altura: 36 },
  enorme: { largura: 80, altura: 60 },
  maximo: { largura: 100, altura: 100 },
};

/** Condição aparente de um inimigo, para inspeção com a trava. */
function estadoAparente(c: Combatente): string {
  if (c.pv <= 0) return "fora de combate";
  const f = c.pv / c.pvMax;
  return f > 0.66 ? "ileso" : f > 0.33 ? "ferido" : "gravemente ferido";
}

// ---------------------------------------------------------------------------
// Apresentação cinematográfica das ações com rolagem: no ataque do
// herói, o zoom fecha NELE, no centro exato da tela; nas demais ações,
// enquadra atacante e alvo. Vinheta escurece o resto, dado rolando
// sobre quem rola com o número REAL da rolagem e a conta, animação de
// dano/miss/cura sobre o alvo e, em habilidade especial, cut-in do
// personagem no canto da tela com flash (estilo Grand Chase/Elsword).
// PV/PM só atualizam depois da sequência; tocar pula; fila sem sobrepor.
// ---------------------------------------------------------------------------

interface CenaAcao {
  atacante: Combatente;
  alvo?: Combatente;
  titulo: string;
  /** Habilidade especial: cut-in + flash antes do dado. */
  especial?: boolean;
  /** Arte de cut-in enviada pelo mestre (habilidade.cutin/combatente.cutin). */
  cutinImagem?: string;
  /** Tipo do golpe para o efeito de impacto: corte, projétil ou magia. */
  golpe: "corte" | "projetil" | "magia" | "nenhum";
  dado?: {
    valor: number;
    bonus: number;
    total: number;
    /** Ex.: "vs Defesa 16" ou "vs CD 14". */
    contra: string;
    critico?: boolean;
    falha?: boolean;
    rotulo: string;
  };
  dadosDano?: { rotulo: string; dados: number[]; faces: number; total: number }[];
  resultado?: {
    tipo: "dano" | "esquivou" | "defendeu" | "cura" | "condicao" | "nada";
    texto: string;
    critico?: boolean;
    /** Reação do sprite do alvo; padrão: dano/condição = golpeado,
     *  esquivou/defendeu = desvia, cura/nada = idle. */
    reacaoAlvo?: "golpeado" | "esquiva" | "idle";
  };
}

type FaseCena = "cutin" | "flash" | "dado" | "resultado";

/** Arte de cut-in conhecida (grupo e inimigos com especial) ou enviada. */
function arteCutin(c: Combatente, imagemEnviada?: string): string | null {
  // Cut-in enviado como arquivo chega em base64 puro: normaliza para
  // data URL, senão o navegador trata como endereço e quebra.
  if (imagemEnviada) return normalizarArteImagem(imagemEnviada);
  if (c.cutin) return normalizarArteImagem(c.cutin);
  const nome = c.nome.toLowerCase();
  const texto = `${nome} ${c.classe} ${c.tokenTipo}`.toLowerCase();
  if (/escorpi/.test(texto)) return escorpiaoCutin;
  if (/qareen/.test(texto)) return qareenCutin;
  if (/cultista|tenebra/.test(texto)) return cultistaCutin;
  if (/orc/.test(texto)) return orcCutin;
  return null;
}

/** Arma que é magia (Mísseis Mágicos, Bola de Fogo...): ganha cut-in. */
function armaMagica(nome: string): boolean {
  return /m[ií]sse|magia|m[aá]gic|bola de fogo|raio|rel[aâ]mpago|chama|gelo|arcana|proj[eé]til|sombri|trevas|necr[oó]tic/i.test(nome);
}

function golpeDaArma(nome: string, alcance: number): CenaAcao["golpe"] {
  if (armaMagica(nome)) return "magia";
  return alcance > 1 ? "projetil" : "corte";
}

/** Monta a cena de um ataque resolvido (dado e dano reais, iguais ao log). */
function cenaDeAtaque(
  atacante: Combatente,
  alvo: Combatente,
  titulo: string,
  r: ResultadoAtaque,
  opcoes: { especial?: boolean; cutinImagem?: string; golpe: CenaAcao["golpe"] },
): CenaAcao {
  return {
    atacante, alvo, titulo,
    especial: opcoes.especial,
    cutinImagem: opcoes.cutinImagem,
    golpe: opcoes.golpe,
    dado: {
      valor: r.dado, bonus: r.bonus, total: r.total,
      contra: `vs Defesa ${r.defesa}`,
      critico: r.critico || r.dado === 20, falha: r.falhaCritica,
      rotulo: `Ataque de ${atacante.nome}`,
    },
    dadosDano: r.dadosDano,
    resultado: r.acertou
      ? {
          tipo: "dano",
          texto: `−${r.dano} PV${r.queimando ? " · Queimando 🔥" : ""}${r.efeitos?.length ? ` · ${r.efeitos.join(" · ")}` : ""}`,
          critico: r.critico,
        }
      : r.defendeu
        ? { tipo: "defendeu", texto: "🛡️ Defendeu!" }
        : { tipo: "esquivou", texto: "💨 Esquivou!" },
  };
}

/** Dado d20 girando/pulando com números passando e parando no resultado. */
function DadoRolando({ valor, critico, falha }: { valor: number; critico?: boolean; falha?: boolean }) {
  const [mostrado, setMostrado] = useState(() => 1 + Math.floor(Math.random() * 20));
  const [parou, setParou] = useState(false);
  useEffect(() => {
    const giro = setInterval(() => setMostrado(1 + Math.floor(Math.random() * 20)), 65);
    const parada = setTimeout(() => {
      clearInterval(giro);
      setMostrado(valor);
      setParou(true);
    }, 620);
    return () => {
      clearInterval(giro);
      clearTimeout(parada);
    };
  }, [valor]);
  return (
    <span
      className={`cine-dado ${parou ? "parou" : "girando"} ${parou && critico ? "critico" : ""} ${parou && falha ? "falha" : ""}`}
      aria-hidden="true"
    >
      <span className="cine-dado-num">{mostrado}</span>
    </span>
  );
}

/**
 * Wiki de Efeitos — somente consulta. Efeito nenhum se ativa na mão:
 * condições, buffs, debuffs, venenos, doenças e perigos entram
 * espontaneamente pelo jogo, ligados às fontes que os aplicam —
 * habilidades, armas, magias, itens, armadilhas do cenário e
 * situações/ambiente disparam sozinhos quando o gatilho cumpre
 * (acerto, crítico, uso, pisar/entrar, início do turno), com
 * resistência, CD e duração do vínculo. Aqui o jogador lê o que cada
 * efeito faz, quem aplica cada um nesta cena e o que está ativo agora.
 */
function WikiEfeitos({
  estado,
  onFechar,
}: {
  estado: Estado | null;
  onFechar: () => void;
}) {
  const combatentes = estado?.combatentes ?? [];
  const [buscaTexto, setBuscaTexto] = useState("");
  const busca = buscaTexto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const combina = (texto: string) =>
    !busca ||
    texto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .includes(busca);
  const ativosPorCombatente = combatentes
    .map((c) => ({ combatente: c, ativos: efeitosAtivos(c), resumo: resumoModificadores(c) }))
    .filter(({ ativos }) => ativos.length > 0);
  const ativosEm = new Map<string, string[]>();
  for (const { combatente, ativos } of ativosPorCombatente) {
    for (const { def } of ativos) {
      if (!def) continue;
      ativosEm.set(def.id, [...(ativosEm.get(def.id) ?? []), combatente.nome]);
    }
  }
  // Fontes ligadas nesta cena: quem aplica o quê, com gatilho/CD/duração.
  const fontes = estado ? fontesDaCena(estado) : [];
  const fontesPorEfeito = new Map<string, string[]>();
  for (const fonte of fontes) {
    for (const vinculo of fonte.vinculos) {
      const def = vinculo.efeito ? definicaoEfeito(vinculo.efeito) : null;
      if (!def) continue;
      const texto = `${fonte.nome}${fonte.dono ? ` (${fonte.dono})` : ""}: ${textoVinculos([vinculo])}`;
      fontesPorEfeito.set(def.id, [...(fontesPorEfeito.get(def.id) ?? []), texto]);
    }
  }
  const fontesFiltradas = fontes.filter((fonte) =>
    combina(
      `${fonte.nome} ${fonte.dono} ${TIPO_FONTE_NOMES[fonte.tipo]} ${textoVinculos(fonte.vinculos)}`,
    ),
  );
  const secoes = (Object.keys(CATEGORIA_NOMES) as CategoriaEfeito[])
    .map((cat) => ({
      cat,
      defs: EFEITOS_POR_CATEGORIA[cat].filter((def) =>
        combina(
          `${def.nome} ${def.tipo} ${def.descricao} ${CATEGORIA_NOMES[cat]} ${(fontesPorEfeito.get(def.id) ?? []).join(" ")}`,
        ),
      ),
    }))
    .filter(({ defs }) => defs.length > 0);
  return (
    <aside className="hud-painel hud-efeitos pb-safe" aria-label="Wiki de Efeitos">
      <div className="hud-folha-cabeca">
        <p className="hud-nome"><Icone nome="livro" tamanho={18} /> Wiki de Efeitos</p>
        <button type="button" className="hud-botao" aria-label="Fechar Wiki de Efeitos" onClick={onFechar}>
          ✕ Fechar
        </button>
      </div>
      <p className="hud-suave">
        Consulta do Livro Básico (condições págs. 394–395, magias, venenos, doenças e perigos).
        Efeito não se ativa na mão: ele está ligado às fontes que o aplicam — habilidade, arma,
        magia, item, armadilha do cenário e situação/ambiente disparam sozinhos ao acertar, ao
        usar, ao pisar/entrar ou no início do turno, com resistência e duração — e a mecânica
        roda sozinha na Defesa, ataque, dano, deslocamento, ações, custo em PM e dano por rodada.
      </p>
      {ativosPorCombatente.length > 0 && (
        <div className="hud-efeitos-agora">
          <p className="hud-efeitos-ativos-titulo"><strong>Ativos agora</strong></p>
          {ativosPorCombatente.map(({ combatente, ativos, resumo }) => (
            <div key={combatente.id}>
              <p className="hud-efeitos-ativos-titulo">
                <strong>{combatente.nome}</strong> — PV {combatente.pv}/{combatente.pvMax} · PM {combatente.pm}/{combatente.pmMax} · Defesa {combatente.defesa}
                {resumo.length > 0 ? <> · <span className="hud-efeitos-resumo">{resumo.join(" · ")}</span></> : null}
              </p>
              <ul className="hud-efeitos-ativos">
                {ativos.map(({ gravado, def, rodadas }) => (
                  <li key={gravado}>
                    <span className="hud-item-icone"><Icone nome={iconeCondicao(gravado)} tamanho={24} /></span>
                    <span className="hud-item-texto">
                      <strong>{gravado}</strong>
                      {def ? <small>{def.tipo} — {def.descricao}</small> : <small>Efeito personalizado do mestre.</small>}
                      <small>{rodadas ? `⏳ ${rodadas} rodada(s) restantes` : "Até o fim da cena"}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <div className="hud-efeitos-controles">
        <input type="search" className="hud-efeitos-busca" aria-label="Buscar efeito ou fonte na wiki"
          placeholder="Buscar efeito ou fonte… (ex.: fraco, bênção, armadilha, sono)"
          value={buscaTexto} onChange={(e) => setBuscaTexto(e.target.value)} />
      </div>
      {fontesFiltradas.length > 0 && (
        <section aria-label="Fontes ligadas nesta cena">
          <p className="hud-efeitos-secao"><strong>Fontes ligadas nesta cena</strong> · {fontesFiltradas.length}</p>
          <p className="hud-suave">
            Habilidades, armas, magias, itens, armadilhas e situações que aplicam efeito
            espontaneamente neste confronto — com gatilho, resistência, CD e duração de cada um.
          </p>
          {(Object.keys(TIPO_FONTE_NOMES) as TipoFonte[])
            .map((tipo) => ({ tipo, lista: fontesFiltradas.filter((f) => f.tipo === tipo) }))
            .filter(({ lista }) => lista.length > 0)
            .map(({ tipo, lista }) => (
              <div key={tipo}>
                <p className="hud-efeitos-ativos-titulo"><strong>{TIPO_FONTE_NOMES[tipo]}</strong></p>
                <ul className="hud-efeitos-ativos">
                  {lista.map((fonte) => (
                    <li key={`${fonte.tipo}-${fonte.dono}-${fonte.nome}`}>
                      <span className="hud-item-icone"><Icone nome="estrela" tamanho={22} /></span>
                      <span className="hud-item-texto">
                        <strong>{fonte.nome}</strong>
                        {fonte.dono ? <small>{fonte.dono}</small> : null}
                        <small className="hud-efeitos-fonte">⚡ Aplica: {textoVinculos(fonte.vinculos)}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </section>
      )}
      {secoes.length === 0 && <p className="hud-suave">Nenhum efeito com esse nome na wiki.</p>}
      {secoes.map(({ cat, defs }) => (
        <section key={cat} aria-label={CATEGORIA_NOMES[cat]}>
          <p className="hud-efeitos-secao"><strong>{CATEGORIA_NOMES[cat]}</strong> · {defs.length}</p>
          <div className="hud-efeitos-catalogo">
            {defs.map((def) => {
              const emQuem = ativosEm.get(def.id) ?? [];
              const fontesDoEfeito = fontesPorEfeito.get(def.id) ?? [];
              return (
                <article key={def.id} className={`hud-efeitos-verbete ${emQuem.length > 0 ? "ativo" : ""}`}>
                  <span className="hud-item-icone"><Icone nome={iconeCondicao(def.nome)} tamanho={26} /></span>
                  <span className="hud-item-texto">
                    <strong>{def.nome}</strong>
                    <small>{def.tipo} — {def.descricao}</small>
                    {fontesDoEfeito.length > 0 ? (
                      <small className="hud-efeitos-fonte">⚡ Nesta cena, aplicado por: {fontesDoEfeito.join("; ")}</small>
                    ) : (
                      <small>Fontes típicas: {fontesTipicasDoEfeito(def.nome)}</small>
                    )}
                    {emQuem.length > 0 && <small className="hud-efeitos-resumo">Ativo em {emQuem.join(", ")}</small>}
                  </span>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </aside>
  );
}

/** Linha "⚡ Aplica: ..." numa fonte (arma, habilidade, item, ficha). */
function AplicaEfeitos({ vinculos }: { vinculos: VinculoEfeito[] }) {
  if (vinculos.length === 0) return null;
  return <small className="hud-efeitos-fonte">⚡ Aplica: {textoVinculos(vinculos)}</small>;
}

/** Linha "💥 Área: ..." numa fonte de área (arma, habilidade, item, ficha). */
function MostraArea({
  fonte,
  cdPadrao,
}: {
  fonte: Parameters<typeof areaDaFonte>[0];
  cdPadrao?: number;
}) {
  const area = areaDaFonte(fonte);
  if (!area) return null;
  return <small className="hud-efeitos-fonte">{textoArea(area, cdPadrao)}</small>;
}

export function App() {
  const consulta = useQuery({
    queryKey: ["batalha-estado"],
    queryFn: () => api.batalhaEstado({}),
    refetchInterval: 12000,
  });

  const [estado, setEstado] = useState<Estado | null>(null);
  // Abertura rápida: quando o estado chega, HUD + fundo do cenário +
  // tokens pintam primeiro e as casas da grade (600 TileArte) montam um
  // quadro depois, sem travar o primeiro toque. Monta uma vez só — o
  // anti-flicker (grade inteira, gesto transform-only) fica intacto.
  const [casasProntas, setCasasProntas] = useState(false);
  useEffect(() => {
    if (!estado || casasProntas) return;
    const id = requestAnimationFrame(() => setCasasProntas(true));
    return () => cancelAnimationFrame(id);
  }, [estado, casasProntas]);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>("mover");
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [submenu, setSubmenu] = useState<"agir" | "habilidades" | "bolsa" | "ajuda" | null>(null);
  const [golpeArmado, setGolpeArmado] = useState(false);
  const [habilidadeAtiva, setHabilidadeAtiva] = useState("");
  const [itemAtivo, setItemAtivo] = useState("");
  const [arrastarAlvoId, setArrastarAlvoId] = useState("");
  const [fichaAberta, setFichaAberta] = useState(false);
  const [zoomTudo, setZoomTudo] = useState(false);
  // Zoom ESCOLHIDO pelo jogador (pinça/botões/Visão). A escala da
  // cinematográfica e do centralizar nunca sobrescreve este valor.
  const [zoom, setZoom] = useState(1.27);
  // Câmera por transform GPU (translate3d + scale): o estado guarda só a
  // vista confirmada (janela virtual/posições da HUD); durante o arrasto e
  // a pinça quem manda são os refs + o DOM direto, sem re-render por quadro.
  const [tamanhoMapa, setTamanhoMapa] = useState({ w: 0, h: 0 });
  const [camera, setCamera] = useState({ x: 0, y: 0 });
  const [tamanhoSel, setTamanhoSel] = useState("automatico");
  const [tema, setTema] = useState<Tema>("auto");
  const [sistemaEscuro, setSistemaEscuro] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erroSalvar, setErroSalvar] = useState("");
  // Salvamento do resultado: indicador persistente na HUD até o servidor
  // confirmar; falha mostra "Salvar agora" e tenta de novo sozinho.
  const [salvamento, setSalvamento] = useState<"ok" | "salvando" | "erro">("ok");
  const [backupRestaurado, setBackupRestaurado] = useState(false);
  const [confirmarReiniciar, setConfirmarReiniciar] = useState(false);
  const [faixaTurno, setFaixaTurno] = useState<number | null>(null);
  const [mapaAberto, setMapaAberto] = useState(false);
  // Wiki de Efeitos: só consulta. Efeito nenhum se ativa na mão — entra
  // espontaneamente pelo jogo/mestre e a mecânica roda sozinha.
  const [wikiEfeitosAberta, setWikiEfeitosAberta] = useState(false);
  // Masmorra procedural: painel de geração/progresso, folha de
  // interação com porta/baú adjacente e configuração da próxima.
  const [masmorraAberta, setMasmorraAberta] = useState(false);
  const [interacao, setInteracao] = useState<
    { tipo: "porta" | "bau"; id: string } | null
  >(null);
  const [masmorraTamanhoSel, setMasmorraTamanhoSel] = useState("media");
  const [masmorraTemaSel, setMasmorraTemaSel] = useState("cripta");
  const [masmorraNivelSel, setMasmorraNivelSel] = useState(1);
  const [confirmarGerarMasmorra, setConfirmarGerarMasmorra] = useState(false);
  // Névoa de guerra da renderização mais recente, para o clique na
  // casa decidir sem vazar o que está oculto.
  const visaoMasmorraRef = useRef<{
    visiveis: Set<string>; explorado: Set<string>;
  }>({ visiveis: new Set(), explorado: new Set() });
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false);
  // Folha de descanso (só fora de combate): condição da noite, interrupção
  // e Cuidados Prolongados opcionais com cuidador e pacientes escolhidos.
  const [descansoAberto, setDescansoAberto] = useState(false);
  // Tela de descanso animada (cena Lodoss com os presentes): abre pelo
  // botão Descanso fora de combate, sozinha quando o mestre declara
  // descansoCena ativa no encontro e de novo com o resultado ao dormir.
  const [descansoTelaAberta, setDescansoTelaAberta] = useState(false);
  const [descansoFase, setDescansoFase] = useState<"cena" | "resultado">("cena");
  const descansoAutoRef = useRef("");
  // Mestre declarou cena de descanso (grupo parou para descansar):
  // a tela animada abre sozinha, uma vez por cena declarada. Encerrar
  // grava ativa=false; redeclaração em cena nova reabre.
  useEffect(() => {
    if (!estado?.descansoCena?.ativa || ocupado) return;
    const chaveAuto = `${estado.geracao}:${estado.cena}:${estado.descansoCena.local}`;
    if (descansoAutoRef.current === chaveAuto) return;
    if (!prepararDescanso()) return;
    descansoAutoRef.current = chaveAuto;
    setDescansoFase("cena");
    setDescansoAberto(false);
    setDescansoTelaAberta(true);
    // prepararDescanso lê o estado atual; a chave evita reabrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, ocupado]);

  const [descansoCondicaoSel, setDescansoCondicaoSel] = useState<CondicaoDescanso>("normal");
  const [descansoInterrompido, setDescansoInterrompido] = useState(false);
  const [cuidadosAtivos, setCuidadosAtivos] = useState(false);
  const [cuidadorId, setCuidadorId] = useState("");
  const [pacientesIds, setPacientesIds] = useState<string[]>([]);
  const [cenarioSel, setCenarioSel] = useState("floresta");
  const [campoVazio, setCampoVazio] = useState(false);
  const [fimVisto, setFimVisto] = useState(false);
  // HUD tática: casa em foco (altura/terreno no topo direito), registro
  // recolhível e alternar exibição (esconde cartões/linha do tempo).
  const [casaFoco, setCasaFoco] = useState<{ x: number; y: number } | null>(null);
  const [logAberto, setLogAberto] = useState(false);
  const [hudVisivel, setHudVisivel] = useState(true);
  // Apresentação cinematográfica: cena atual + fase, opção de desligar
  // (menu Mapa, persistida) e respeito a prefers-reduced-motion.
  const [cena, setCena] = useState<CenaAcao | null>(null);
  const [faseCena, setFaseCena] = useState<FaseCena>("dado");
  const [animacoes, setAnimacoes] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("campo-animacoes") !== "off";
    } catch {
      return true;
    }
  });
  const [movimentoReduzido] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  // Sprites animados: quem está andando pelo caminho agora e para que lado
  // cada token está olhando (1 = direita, -1 = esquerda).
  const [movendoId, setMovendoId] = useState<string | null>(null);
  // HUD tática (especificação FFT adaptada ao T20): Esperar pede a direção
  // final (só visual, sem bônus), movimento pode ser desfeito enquanto nada
  // foi acionado e a velocidade das animações pode ser acelerada.
  const [esperandoDirecao, setEsperandoDirecao] = useState(false);
  const [desfazerMov, setDesfazerMov] = useState<{ id: string; x: number; y: number; direcao: Direcao4 } | null>(null);
  const [velocidadeAnim, setVelocidadeAnim] = useState<1 | 2>(() => {
    try { return window.localStorage.getItem("campo-anim-velocidade") === "2" ? 2 : 1; } catch { return 1; }
  });
  const velocidadeRef = useRef<1 | 2>(1);
  // Direção travada de cada sprite (4 sentidos): mapa local espelhando o
  // estado salvo. SÓ ação de verdade muda a direção — andar (trava na do
  // último passo), atacar/habilidade (virado para o alvo), curar/ajudar
  // (virado para quem recebe), interagir (virado para o objeto/casa),
  // ser atacado (virado para o atacante) e Esperar (posição escolhida).
  // Selecionar/tocar casa, alvo ou aliado para inspecionar ou mirar NÃO
  // vira o sprite. Token gira por transform GPU, casas não remontam, e a
  // direção entra em todo snapshot salvo da ação.
  const [direcoes, setDirecoes] = useState<Record<string, Direcao4>>({});
  const direcoesRef = useRef<Record<string, Direcao4>>({});
  // Oferta de contra-ataque aguardando a escolha do jogador (sem prazo).
  const [ofertaContra, setOfertaContra] = useState<OfertaContra | null>(null);
  const resolverOfertaRef = useRef<((aceita: boolean) => void) | null>(null);
  const pendenteRef = useRef<Pendente | null>(null);
  const esperandoDirecaoRef = useRef(false);
  const ofertaContraRef = useRef<OfertaContra | null>(null);

  const estadoRef = useRef<Estado | null>(null);
  const versaoRef = useRef(0);
  const ocupadoRef = useRef(false);
  // Fila de salvamento COALESCIDA: só o snapshot mais recente espera;
  // falha agenda retentativa com backoff e o estado não salvo fica em
  // backup local (localStorage) para restaurar/reenviar ao reabrir.
  const pendenteSalvarRef = useRef<{
    snapshot: Estado;
    seq: number;
    artesRemovidas: boolean;
  } | null>(null);
  const salvandoRef = useRef(false);
  const tentativasSalvarRef = useRef(0);
  const timerSalvarRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqSalvarRef = useRef(0);
  const geracaoRef = useRef(0);
  const backupChecadoRef = useRef(false);
  // Referências de artes que o servidor já tem (vieram dele ou ele
  // confirmou o salvamento): só essas podem ir omitidas no snapshot.
  const artesConfirmadasRef = useRef<Set<string>>(new Set());
  const turnoInimigoRef = useRef("");
  const mapaRef = useRef<HTMLDivElement | null>(null);
  const tabuleiroRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef({ x: 0, y: 0 });
  const cameraEstadoRef = useRef({ x: 0, y: 0 });
  const gestoRef = useRef(false);
  const tweenRef = useRef(0);
  const rafCameraRef = useRef(0);
  const dimensoesRef = useRef({ vw: 0, vh: 0, gradeW: 0, gradeH: 0 });
  const arrastoRef = useRef<{
    id: number; x: number; y: number; camX: number; camY: number; moveu: boolean;
    velX: number; velY: number; ultimoT: number; ultimoX: number; ultimoY: number;
  } | null>(null);
  const arrastouEmRef = useRef(0);
  const ponteirosRef = useRef(new Map<number, { x: number; y: number }>());
  const clicarCelulaRef = useRef<(x: number, y: number) => void>(() => {});
  const aoClicarCelula = useCallback((x: number, y: number) => clicarCelulaRef.current(x, y), []);
  const aoPassarCelula = useCallback((x: number, y: number) => {
    // Com o dedo/mouse pressionado (arrastando a câmera) o hover não pode
    // disparar re-render a cada casa cruzada.
    if (ponteirosRef.current.size > 0) return;
    setCasaFoco((prev) => (prev && prev.x === x && prev.y === y ? prev : { x, y }));
    // Hover NÃO vira o sprite: passar o mouse/dedo, soltar o arrasto da
    // câmera ou a câmera deslizar sob o cursor dispara mouseenter sem o
    // jogador selecionar nada — era isso que destravava a direção e fazia
    // o sprite "voltar ao estado zero". Só selecionar de verdade (toque/
    // clique na casa ou alvo, linha de turno, cursor do teclado), andar,
    // atacar/ajudar, ser atacado ou Esperar muda a direção travada.
  }, []);
  const pincaRef = useRef<{
    dist: number; meioX: number; meioY: number; camX: number; camY: number; escala: number;
    retX: number; retY: number;
  } | null>(null);
  const escalaRef = useRef(1.27);
  // Escala já confirmada no estado (janela virtual): se a pinça afastar
  // muito dela, a janela precisa remontar antes de revelar fundo sem casas.
  const escalaEstadoRef = useRef(1.27);
  // Retângulo de casas montadas agora (só importa em grade enorme, acima
  // do limite de montar tudo): a virtualização só recalcula com histerese
  // quando a vista chega perto da borda montada — nunca a cada 2,5 casas.
  const janelaMontadaRef = useRef<{
    xIni: number; xFim: number; yIni: number; yFim: number;
    total: number; largura: number; altura: number;
  } | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  // Fila da apresentação cinematográfica: uma cena por vez, sem sobrepor
  // ações encadeadas de aliados/inimigos; tocar pula a cena atual.
  const filaCenaRef = useRef<Promise<void>>(Promise.resolve());
  const pularCenaRef = useRef<(() => void) | null>(null);
  const animacoesRef = useRef(true);
  const zoomRef = useRef(1.27);
  const zoomTudoRef = useRef(false);
  // Cena/grade cuja vista já foi inicializada (abertura/restauração) e
  // chave de turno dessa abertura: o centralizar de troca de vez não
  // pode atropelar a câmera restaurada nem a escolha do jogador.
  const vistaCenaRef = useRef("");
  const vistaTurnoRef = useRef("");
  // Enquadramento anterior à cinematográfica em cadeia: cenas seguidas
  // reusam o MESMO enquadramento escolhido, sem capturar a escala do
  // meio da animação de retorno (era isso que ia afastando o mapa).
  const vistaAntesCenaRef = useRef<{
    zoom: number; zoomTudo: boolean;
    cam: { x: number; y: number }; escala: number;
  } | null>(null);
  // Vista da cinematográfica segurada entre quadros: enquanto a cena
  // dura, um re-render (troca de fase dado→resultado) NÃO pode devolver
  // câmera/escala ao zoom escolhido — era isso que tirava o herói do
  // centro no meio do próprio ataque. Só o retorno ao enquadramento do
  // jogador (ou um gesto dele) solta a vista.
  const cineVistaRef = useRef(false);

  estadoRef.current = estado;
  ocupadoRef.current = ocupado;
  pendenteRef.current = pendente;
  esperandoDirecaoRef.current = esperandoDirecao;
  ofertaContraRef.current = ofertaContra;
  animacoesRef.current = animacoes && !movimentoReduzido;
  zoomRef.current = zoom;
  zoomTudoRef.current = zoomTudo;
  velocidadeRef.current = velocidadeAnim;

  // --- Câmera (pan/pinça/zoom) -------------------------------------------
  // O tabuleiro inteiro é UMA camada movida por translate3d+scale: fundo,
  // casas, tokens e iluminação andam juntos no compositor da GPU, sem
  // repintura e sem a camada de fundo desalinhar/"fantasma" atrás.
  // Dimensões da área do mapa: o ResizeObserver mantém, mas o primeiro
  // centralizar pode rodar antes dele — lê direto do elemento se faltar.
  const garantirDimensoes = useCallback(() => {
    const d = dimensoesRef.current;
    if ((!d.vw || !d.vh) && mapaRef.current) {
      d.vw = mapaRef.current.clientWidth;
      // Altura útil: acima da barra inferior do app (o desenho do mapa
      // continua atrás dela, mas câmera/encaixe param antes).
      d.vh = alturaUtilDoMapa(mapaRef.current);
    }
    return d;
  }, []);
  const limitarCamera = useCallback((x: number, y: number, escala: number) => {
    const d = garantirDimensoes();
    const bw = d.gradeW * escala;
    const bh = d.gradeH * escala;
    // Masmorra: respiro além das bordas do mapa para o grupo poder
    // ficar no CENTRO da tela mesmo na sala de entrada (oeste) ou na
    // câmara do chefão (leste) — antes a câmera travava na borda e o
    // personagem ficava colado no canto, cercado de névoa.
    const naMasmorra = !!estadoRef.current?.masmorra?.ativa;
    const respiroX = naMasmorra ? Math.min(d.vw * 0.42, 560) : 0;
    const respiroY = naMasmorra ? Math.min(d.vh * 0.42, 420) : 0;
    return {
      // Menor que a tela: centraliza na área LIVRE (sem faixa vazia de um
      // lado só e sem a fileira de baixo atrás dos comandos/cartão).
      // Maior: nunca passa da borda do mapa (sem revelar fundo além dele),
      // salvo o respiro da masmorra.
      x: d.vw === 0 ? x : bw <= d.vw
        ? Math.min(d.vw - bw + respiroX, Math.max(-respiroX, (d.vw - bw) / 2 + (d.vw >= 1024 ? 0 : 14)))
        : Math.min(respiroX, Math.max(d.vw - bw - respiroX, x)),
      y: d.vh === 0 ? y : bh <= d.vh
        ? Math.min(d.vh - bh + respiroY, Math.max(-respiroY, (d.vh - bh) / 2 - (d.vw >= 1024 ? 56 : 36)))
        : Math.min(respiroY, Math.max(d.vh - bh - respiroY, y)),
    };
  }, [garantirDimensoes]);
  const aplicarTransform = useCallback(() => {
    const el = tabuleiroRef.current;
    if (el) {
      const escalaSegura = Number.isFinite(escalaRef.current)
        ? Math.min(3, Math.max(0.02, escalaRef.current))
        : 1;
      el.style.transform =
        `translate3d(${pxDispositivo(cameraRef.current.x)}px, ${pxDispositivo(cameraRef.current.y)}px, 0) scale(${escalaSegura})`;
    }
  }, []);
  const marcarMovendo = useCallback((movendo: boolean) => {
    mapaRef.current?.classList.toggle("camera-movendo", movendo);
    // A HUD é irmã do mapa: a classe na raiz pausa blur/pulsos dela
    // durante o gesto sem re-render (só classList, fora do React).
    mapaRef.current?.closest(".campo")?.classList.toggle("camera-movendo", movendo);
  }, []);
  // Guarda a vista escolhida (zoom + câmera) para reabrir igual.
  const persistirVista = useCallback((
    zoomVal: number, tudo: boolean, cam: { x: number; y: number },
  ) => {
    const est = estadoRef.current;
    if (!est) return;
    gravarVistaSalva({
      cena: est.cena, largura: est.mapa.largura, altura: est.mapa.altura,
      zoom: zoomVal, zoomTudo: tudo, camX: cam.x, camY: cam.y,
      geracao: est.geracao ?? 0,
    });
  }, []);
  // Confirma a vista ao soltar o gesto: gesto do jogador REGISTRA o zoom
  // dele e persiste. A confirmação interna da janela virtual (grade
  // enorme, no meio do gesto) não registra nem persiste nada.
  const confirmarVista = useCallback((opcoes?: { registrarZoom?: boolean }) => {
    cineVistaRef.current = false;
    cameraEstadoRef.current = { ...cameraRef.current };
    escalaEstadoRef.current = escalaRef.current;
    setCamera({ ...cameraRef.current });
    if (opcoes?.registrarZoom === false) return;
    vistaAntesCenaRef.current = null;
    setZoomTudo(false);
    zoomTudoRef.current = false;
    setZoom(escalaRef.current);
    zoomRef.current = escalaRef.current;
    persistirVista(escalaRef.current, false, cameraRef.current);
  }, [persistirVista]);
  // Durante o gesto NADA confirma no estado (zero re-render, zero
  // remontagem de casa: só o transform GPU da camada do tabuleiro anda).
  // A vista confirma ao soltar (ponteiroCima), no fim da inércia ou da
  // roda. Única exceção: grade enorme virtualizada (> limite de montar
  // tudo), onde a janela só recalcula com histerese — margem grande e
  // gatilho a 2 casas da borda montada, para as casas novas montarem
  // ainda fora da tela; e na pinça só se a escala sair muito da montada.
  // Antes confirmava a cada 2,5 casas andadas: re-render da árvore
  // inteira + remontagem das casas da borda no meio do pan = flicker.
  const talvezConfirmarJanela = useCallback(() => {
    const j = janelaMontadaRef.current;
    if (!j || j.total <= LIMITE_CASAS_MONTADAS) return;
    const razaoEscala = escalaRef.current / (escalaEstadoRef.current || 1);
    if (j.xFim < j.xIni || j.yFim < j.yIni) {
      // Nenhuma casa montada (mapa todo de grade enorme): só a pinça
      // aproximando o bastante para caber a janela traz as casas de volta.
      if (razaoEscala > 1.35 || razaoEscala < 0.74) confirmarVista({ registrarZoom: false });
      return;
    }
    const d = garantirDimensoes();
    const celPx = CELULA * escalaRef.current;
    if (!d.vw || !d.vh || celPx <= 0) return;
    const vx0 = Math.floor(-cameraRef.current.x / celPx);
    const vx1 = Math.ceil((-cameraRef.current.x + d.vw) / celPx);
    const vy0 = Math.floor(-cameraRef.current.y / celPx);
    const vy1 = Math.ceil((-cameraRef.current.y + d.vh) / celPx);
    if (
      (j.xIni > 0 && vx0 < j.xIni + 2) ||
      (j.xFim < j.largura - 1 && vx1 > j.xFim - 2) ||
      (j.yIni > 0 && vy0 < j.yIni + 2) ||
      (j.yFim < j.altura - 1 && vy1 > j.yFim - 2) ||
      razaoEscala < 0.72 ||
      razaoEscala > 1.4
    ) confirmarVista({ registrarZoom: false });
  }, [confirmarVista, garantirDimensoes]);
  const agendarTransform = useCallback(() => {
    if (rafCameraRef.current) return;
    rafCameraRef.current = requestAnimationFrame(() => {
      rafCameraRef.current = 0;
      aplicarTransform();
      talvezConfirmarJanela();
    });
  }, [aplicarTransform, talvezConfirmarJanela]);
  const pararTween = useCallback(() => {
    if (tweenRef.current) cancelAnimationFrame(tweenRef.current);
    tweenRef.current = 0;
  }, []);
  // Zoom mínimo = ver o mapa todo encaixado na área útil: tirar todo o
  // zoom para exatamente aí, com o tabuleiro centralizado ocupando a
  // largura/altura útil e só o fundo limpo azul-petróleo ao redor — nunca
  // encolhe além disso revelando faixa/imagem em volta.
  const escalaTudoAtual = useCallback(() => {
    const d = garantirDimensoes();
    if (!d.vw || !d.vh || !d.gradeW || !d.gradeH) return 0.1;
    // Sem teto de 1: em tela grande, mapa pequeno encaixa CRESCENDO até
    // preencher a área livre acima da HUD da base (teto 1.6 para a casa
    // não ficar gigante) — o mapa todo visível, nada atrás do cartão.
    // No celular o encaixe continua menor que 1, como sempre foi.
    const alturaLivre = Math.max(160, d.vh - (d.vw >= 1024 ? 230 : 200));
    return Math.min(1.6, d.vw / d.gradeW, alturaLivre / d.gradeH);
  }, [garantirDimensoes]);
  const limitarEscala = useCallback(
    (escala: number) => Math.min(2.5, Math.max(escalaTudoAtual(), escala)),
    [escalaTudoAtual],
  );
  // Escala que o JOGADOR escolheu (Visão = encaixe total; senão o zoom
  // dele). Cinematográfica e centralizar partem/voltam para cá — nunca
  // para a escala do meio de uma animação.
  const escalaEscolhida = useCallback(
    () => (zoomTudoRef.current ? escalaTudoAtual() : zoomRef.current),
    [escalaTudoAtual],
  );
  // Desliza a câmera (centralizar, zoom, cinematográfica) interpolando os
  // refs e escrevendo direto no DOM; o estado confirma o destino de uma vez
  // para a janela virtual e as posições da HUD acompanharem. Só quem pede
  // registrarZoom (botões de zoom / sair da Visão) muda o zoom escolhido;
  // cinematográfica e centralizar são só apresentação e voltam ao zoom
  // do jogador sem tocá-lo.
  const animarVista = useCallback((
    alvo: { x: number; y: number; escala: number },
    duracao = 320,
    opcoes?: {
      manterZoomTudo?: boolean;
      registrarZoom?: boolean;
      persistir?: boolean;
      aoTerminar?: () => void;
      /** Cinematográfica: segura câmera/escala da cena entre re-renders. */
      cena?: boolean;
      /** Não trava na borda do mapa: o herói fica no centro da tela
       *  mesmo atacando colado na borda (o fundo além do mapa aparece). */
      semLimite?: boolean;
    },
  ) => {
    if (gestoRef.current) { opcoes?.aoTerminar?.(); return; }
    pararTween();
    cineVistaRef.current = opcoes?.cena === true;
    const ini = { ...cameraRef.current, escala: escalaRef.current };
    const escalaFim = limitarEscala(alvo.escala);
    const fim = opcoes?.semLimite
      ? { x: alvo.x, y: alvo.y, escala: escalaFim }
      : { ...limitarCamera(alvo.x, alvo.y, escalaFim), escala: escalaFim };
    cameraEstadoRef.current = { x: fim.x, y: fim.y };
    escalaEstadoRef.current = fim.escala;
    setCamera({ x: fim.x, y: fim.y });
    if (opcoes?.registrarZoom) {
      setZoomTudo(false);
      zoomTudoRef.current = false;
      setZoom(fim.escala);
      zoomRef.current = fim.escala;
    }
    if (opcoes?.persistir) {
      persistirVista(
        opcoes.registrarZoom ? fim.escala : zoomRef.current,
        opcoes.registrarZoom ? false : zoomTudoRef.current,
        fim,
      );
    }
    if (duracao <= 0 || movimentoReduzido) {
      cameraRef.current = { x: fim.x, y: fim.y };
      escalaRef.current = fim.escala;
      aplicarTransform();
      marcarMovendo(false);
      opcoes?.aoTerminar?.();
      return;
    }
    marcarMovendo(true);
    // t0 sai do primeiro quadro do rAF (não do performance.now): os dois
    // relógios podem divergir e uma fração negativa explodiria a escala.
    let t0 = 0;
    const passo = (agora: number) => {
      if (!t0) t0 = agora;
      const f = Math.min(1, Math.max(0, (agora - t0) / duracao));
      const e = 1 - Math.pow(1 - f, 3);
      escalaRef.current = ini.escala + (fim.escala - ini.escala) * e;
      const camX = ini.x + (fim.x - ini.x) * e;
      const camY = ini.y + (fim.y - ini.y) * e;
      cameraRef.current = opcoes?.semLimite
        ? { x: camX, y: camY }
        : limitarCamera(camX, camY, escalaRef.current);
      aplicarTransform();
      if (f < 1) tweenRef.current = requestAnimationFrame(passo);
      else { tweenRef.current = 0; marcarMovendo(false); opcoes?.aoTerminar?.(); }
    };
    tweenRef.current = requestAnimationFrame(passo);
  }, [aplicarTransform, limitarCamera, limitarEscala, marcarMovendo, movimentoReduzido, pararTween, persistirVista]);
  // Ponto de foco na tela: NÃO é o centro geométrico — a HUD cobre o
  // topo (instrução/placa de turno), a esquerda (ordem de turnos) e
  // principalmente a base (comandos + cartão + rodapé). Focar no centro
  // geométrico deixava o personagem atrás dos botões de comando; o foco
  // fica no meio da área livre do mapa.
  const pontoFocoTela = useCallback(() => {
    const d = garantirDimensoes();
    // Explorando a masmorra: herói a 42% da largura — a sala à frente
    // aparece e o vazio da névoa atrás não domina o enquadramento.
    // (Em combate/cinemática vale o foco normal, atacante no centro.)
    if (estadoRef.current && explorandoMasmorra(estadoRef.current)) {
      return { x: d.vw * 0.42, y: Math.max(d.vh * 0.4, d.vh / 2 - 56) };
    }
    // Desktop: trilhos laterais (turnos à esquerda, comandos à direita)
    // se equilibram e a base é mais baixa — foco no centro livre real.
    // Celular: desloca um pouco à direita, fugindo da ordem de turnos.
    if (d.vw >= 1024) {
      return { x: d.vw / 2, y: Math.max(d.vh * 0.4, d.vh / 2 - 56) };
    }
    return {
      x: d.vw / 2 + Math.min(24, d.vw * 0.04),
      y: Math.min(d.vh / 2, Math.max(d.vh * 0.38, d.vh / 2 - 72)),
    };
  }, [garantirDimensoes]);
  // Câmera que põe um ponto do tabuleiro (px da grade) no ponto de foco.
  const cameraParaCentro = useCallback((cx: number, cy: number, escala: number) => {
    const foco = pontoFocoTela();
    return limitarCamera(foco.x - cx * escala, foco.y - cy * escala, escala);
  }, [limitarCamera, pontoFocoTela]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const ouvir = (e: MediaQueryListEvent) => setSistemaEscuro(e.matches);
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, []);

  const escuro = tema === "escuro" || (tema === "auto" && sistemaEscuro);

  const adotar = useCallback((novo: Estado) => {
    normalizarVitais(novo);
    // Criatura grande/enorme/colossal: a pegada inteira dentro da grade.
    normalizarTamanhos(novo);
    // Situação/ambiente da cena (escuridão, fumaça, Tormenta, frio/
    // calor extremo) e perigo contínuo onde alguém já está parado
    // entram como efeito visível; a cobrança com resistência/dano
    // acontece no jogo (pisar, entrar, início do turno).
    normalizarSituacoes(novo);
    // Descrição da arma/item de flecha de fogo ganha a regra do
    // Queimando 🔥 na leitura, sem alterar o combate guardado.
    normalizarDescricoesFogo(novo);
    versaoRef.current = novo.versao;
    for (const c of novo.combatentes) {
      for (const arte of [c.retrato, c.spriteFolha, c.cutin]) {
        const ref = referenciaDeArte(arte);
        if (ref) artesConfirmadasRef.current.add(ref);
      }
      for (const h of c.habilidades) {
        const ref = referenciaDeArte(h.cutin);
        if (ref) artesConfirmadasRef.current.add(ref);
      }
    }
    if (geracaoRef.current !== (novo.geracao ?? 0)) {
      geracaoRef.current = novo.geracao ?? 0;
      seqSalvarRef.current = novo.clienteSeq ?? 0;
    } else {
      seqSalvarRef.current = Math.max(seqSalvarRef.current, novo.clienteSeq ?? 0);
    }
    // Direção travada de cada sprite: a salva no estado é a única fonte.
    // Reabrir, virar turno/rodada ou receber snapshot novo NUNCA volta
    // para a direção inicial/padrão: direção remota nula (snapshot antigo
    // ou reenvio do mestre sem direção) preserva a travada local da mesma
    // cena; o padrão do lado só nasce para quem nunca teve direção.
    const mesmaCena = estadoRef.current?.cena === novo.cena;
    const salvas: Record<string, Direcao4> = {};
    for (const c of novo.combatentes) {
      const d =
        normalizarDirecao(c.direcao) ??
        (mesmaCena ? direcoesRef.current[c.id] : undefined) ??
        direcaoAtual(c);
      salvas[c.id] = d;
      c.direcao = d;
    }
    direcoesRef.current = salvas;
    setDirecoes(salvas);
    if (resolverOfertaRef.current) {
      const resolver = resolverOfertaRef.current;
      resolverOfertaRef.current = null;
      setOfertaContra(null);
      resolver(false);
    }
    setCampoVazio(false);
    setEstado(novo);
    setPendente(null);
    setGolpeArmado(false);
    setEsperandoDirecao(false);
    setDesfazerMov(null);
    // Masmorra: estado que chega com a vez num monstro dormente (sala
    // oculta) avança até quem pode agir — dormente não tem turno.
    if (novo.masmorra?.ativa && !novo.encerrado) {
      let guarda = 0;
      while (
        atual(novo) && dormenteMasmorra(novo, atual(novo) as Combatente) &&
        guarda < novo.ordem.length + 2
      ) {
        avancarTurno(novo);
        guarda += 1;
      }
      sincronizarMasmorra(novo);
    }
    const daVez = atual(novo);
    if (daVez) {
      setSelecionadoId(daVez.id);
      setModo(daVez.moveu ? "atacar" : "mover");
    }
  }, []);

  // Estado inicial e confrontos novos enviados pelo mestre.
  useEffect(() => {
    if (!consulta.data || ocupadoRef.current) return;
    const remoto = consulta.data.estado;
    if (!remoto) {
      // Campo limpo pelo mestre (encerrarCombate): sem confronto.
      // Com progresso não salvo na tela, não apaga: o backup/salvar decide.
      if (pendenteSalvarRef.current) return;
      if (estadoRef.current) {
        setEstado(null);
        versaoRef.current = 0;
      }
      setCampoVazio(true);
      return;
    }
    // Progresso local ainda não salvo vence o retrato do servidor da
    // mesma geração (era assim que o desfecho se perdia); confronto novo
    // do mestre (geração maior) sempre entra.
    if (
      pendenteSalvarRef.current &&
      (remoto.geracao ?? 0) <= (estadoRef.current?.geracao ?? 0)
    ) {
      return;
    }
    if (remoto.versao > versaoRef.current) adotar(remoto);
  }, [consulta.data, adotar]);

  // Faixa "⚔️ TURNO N": no início do combate e quando a rodada vira
  // (fim do turno geral, depois que todos jogaram). Some sozinha ou ao tocar.
  const rodadaVistaRef = useRef<string>("");
  useEffect(() => {
    if (!estado || estado.encerrado) return;
    // Exploração de masmorra avança a rodada a cada passo: sem faixa.
    if (explorandoMasmorra(estado)) return;
    const chaveFaixa = `${estado.cena}|${estado.rodada}`;
    if (rodadaVistaRef.current === chaveFaixa) return;
    const primeira = rodadaVistaRef.current === "";
    rodadaVistaRef.current = chaveFaixa;
    if (primeira && estado.turnoIndice > 0) return;
    setFaixaTurno(estado.rodada);
    const timer = setTimeout(() => setFaixaTurno(null), 3000);
    return () => clearTimeout(timer);
  }, [estado?.cena, estado?.rodada, estado?.encerrado, estado?.turnoIndice]);

  // --- Salvamento do resultado (leve, coalescido, com retry) ----------
  // O snapshot enviado NÃO carrega as artes base64 de novo: retrato,
  // spriteFolha e cutin grandes vão vazios com a referência (hash) e o
  // servidor preserva as artes guardadas. Log cortado ANTES de enviar
  // (últimas 160 linhas, 600 caracteres) — log grande nunca mais faz o
  // salvamento falhar e congelar o resultado fora da tela do jogador.
  const CHAVE_BACKUP = "campo-backup-nao-salvo";
  const referenciaArte = (
    arte: string,
    forcarLeve = false,
  ): { arte: string; ref: string } => {
    const ref = referenciaDeArte(arte);
    if (!ref) return { arte, ref: "" };
    // Omite só se o servidor já tem esta arte; nova/alterada vai inteira.
    if (forcarLeve || artesConfirmadasRef.current.has(ref)) {
      return { arte: "", ref };
    }
    return { arte, ref };
  };
  const prepararSnapshot = useCallback(
    (novo: Estado, seq: number, forcarLeve = false): Estado => ({
    ...novo,
    versao: versaoRef.current,
    clienteSeq: seq,
    atualizadoEm: new Date().toISOString(),
    log: novo.log.slice(-160).map((l) => l.slice(0, 600)),
    ordem: novo.ordem.slice(0, 30),
    itens: novo.itens.slice(0, 20),
    combatentes: novo.combatentes.slice(0, 30).map((c) => {
      const retrato = referenciaArte(c.retrato, forcarLeve);
      const folha = referenciaArte(c.spriteFolha, forcarLeve);
      const cutin = referenciaArte(c.cutin, forcarLeve);
      return {
        ...c,
        condicoes: c.condicoes.slice(0, 16),
        armas: c.armas.slice(0, 4),
        retrato: retrato.arte,
        retratoRef: retrato.ref,
        spriteFolha: folha.arte,
        spriteFolhaRef: folha.ref,
        cutin: cutin.arte,
        cutinRef: cutin.ref,
        habilidades: c.habilidades.slice(0, 12).map((h) => {
          const hc = referenciaArte(h.cutin, forcarLeve);
          return { ...h, cutin: hc.arte, cutinRef: hc.ref };
        }),
      };
    }),
    }),
    [],
  );
  const gravarBackup = useCallback(
    (novo: Estado, seq: number): boolean => {
      const pacote = (estado: Estado, artesRemovidas: boolean) =>
        JSON.stringify({
          seq,
          salvoEm: new Date().toISOString(),
          artesRemovidas,
          estado: { ...estado, clienteSeq: seq, log: estado.log.slice(-160) },
        });
      try {
        window.localStorage.setItem(CHAVE_BACKUP, pacote(novo, false));
        return false;
      } catch {
        try {
          // Sem espaço para as artes: guarda o snapshot leve; ao salvar,
          // o servidor devolve as artes preservadas.
          window.localStorage.setItem(
            CHAVE_BACKUP,
            pacote(prepararSnapshot(novo, seq, true), true),
          );
          return true;
        } catch {
          return true;
        }
      }
    },
    [prepararSnapshot],
  );
  const limparBackup = useCallback((seq: number) => {
    try {
      const raw = window.localStorage.getItem(CHAVE_BACKUP);
      if (!raw) return;
      const b = JSON.parse(raw) as { seq?: number };
      if ((b.seq ?? 0) <= seq) window.localStorage.removeItem(CHAVE_BACKUP);
    } catch {
      /* backup ilegível não trava o salvamento */
    }
  }, []);
  const enviarPendente = useCallback(async (): Promise<void> => {
    if (salvandoRef.current) return;
    const pendente = pendenteSalvarRef.current;
    if (!pendente) return;
    salvandoRef.current = true;
    setSalvamento("salvando");
    try {
      const resposta = await api.batalhaSalvar({ estado: pendente.snapshot });
      if (resposta.ok) {
        versaoRef.current = resposta.versao;
        for (const c of pendente.snapshot.combatentes) {
          for (const ref of [c.retratoRef, c.spriteFolhaRef, c.cutinRef]) {
            if (ref) artesConfirmadasRef.current.add(ref);
          }
          for (const h of c.habilidades) {
            if (h.cutinRef) artesConfirmadasRef.current.add(h.cutinRef);
          }
        }
        tentativasSalvarRef.current = 0;
        setErroSalvar("");
        const maisNovo = pendenteSalvarRef.current;
        if (maisNovo && maisNovo.seq !== pendente.seq) {
          maisNovo.snapshot.versao = resposta.versao;
        } else {
          pendenteSalvarRef.current = null;
          limparBackup(pendente.seq);
          setSalvamento("ok");
          setBackupRestaurado(false);
          // Rebase (registros do mestre mesclados) ou backup sem artes:
          // relê o estado gravado para a tela mostrar o que o mestre vê.
          if (resposta.rebased || pendente.artesRemovidas) {
            try {
              const leitura = await api.batalhaEstado({});
              if (leitura.estado && !pendenteSalvarRef.current) {
                adotar(leitura.estado);
              }
            } catch {
              /* a tela já tem o progresso; a próxima leitura sincroniza */
            }
          }
        }
        setEstado((prev) => (prev ? { ...prev, versao: resposta.versao } : prev));
      } else if (resposta.estado) {
        // Confronto substituído pelo mestre: adota o novo; o progresso
        // anterior continua no backup local, não some sem deixar rastro.
        pendenteSalvarRef.current = null;
        tentativasSalvarRef.current = 0;
        setSalvamento("ok");
        setErroSalvar("");
        adotar(resposta.estado);
        setMensagem(
          "O mestre enviou um confronto novo — o mapa foi atualizado.",
        );
      } else {
        throw new Error("campo vazio no servidor");
      }
    } catch {
      tentativasSalvarRef.current += 1;
      setSalvamento("erro");
      setErroSalvar(
        "⚠️ Não consegui salvar — o resultado ficou só nesta tela (guardado no aparelho). Tentando de novo automaticamente…",
      );
      const espera = Math.min(
        30000,
        1000 * 2 ** Math.min(tentativasSalvarRef.current - 1, 5),
      );
      if (timerSalvarRef.current) clearTimeout(timerSalvarRef.current);
      timerSalvarRef.current = setTimeout(() => {
        timerSalvarRef.current = null;
        void enviarPendente();
      }, espera);
    } finally {
      salvandoRef.current = false;
      const resto = pendenteSalvarRef.current;
      if (resto && resto.seq !== pendente.seq && !timerSalvarRef.current) {
        void enviarPendente();
      }
    }
  }, [adotar, limparBackup]);
  const salvar = useCallback(
    (novo: Estado) => {
      // Condições que limitam ações valem na hora: atordoado/pasmo/
      // paralisado/fascinado… não age nem move; enjoado faz UMA ação
      // (padrão OU movimento) — gastou uma, a outra fecha.
      if (!novo.encerrado) {
        const daVezAgora = atual(novo);
        if (daVezAgora && daVezAgora.pv > 0) {
          const mods = modificadoresEfeitos(daVezAgora);
          if (mods.semAcoes && (!daVezAgora.agiu || !daVezAgora.moveu)) {
            daVezAgora.agiu = true;
            daVezAgora.moveu = true;
          } else if (
            mods.umaAcao && !mods.acaoExtra &&
            daVezAgora.agiu !== daVezAgora.moveu
          ) {
            daVezAgora.agiu = true;
            daVezAgora.moveu = true;
            novo.log.push(`🤢 ${daVezAgora.nome} está enjoado: gastou a única ação do turno.`);
          }
        }
      }
      // Masmorra: funde a vista no explorado persistido, marca sala
      // limpa e registra sala segura. Sem inimigo revelado de pé, a
      // exploração retoma na hora: principal volta a poder mover/agir
      // (o tempo passa, a rodada avança) em vez de esperar o Esperar.
      if (novo.masmorra?.ativa) {
        sincronizarMasmorra(novo);
        const daVezExploracao = atual(novo);
        if (
          explorandoMasmorra(novo) &&
          daVezExploracao?.lado === "heroi" &&
          daVezExploracao.pv > 0 &&
          (daVezExploracao.moveu || daVezExploracao.agiu)
        ) {
          daVezExploracao.moveu = false;
          daVezExploracao.agiu = false;
          novo.rodada += 1;
        }
      }
      // A direção travada mostrada na tela é a que persiste, venha ela de
      // movimento, ataque/ajuda/interação, ser atacado ou Esperar.
      for (const c of novo.combatentes) {
        c.direcao = direcoesRef.current[c.id] ?? normalizarDirecao(c.direcao);
      }
      // Log sempre aparado na tela também: nunca cresce sem teto.
      novo.log = novo.log.slice(-160).map((l) => l.slice(0, 600));
      const seq = ++seqSalvarRef.current;
      novo.clienteSeq = seq;
      setEstado(novo);
      const artesRemovidas = gravarBackup(novo, seq);
      // Coalesce: se já há um envio em andamento, só o mais recente espera.
      pendenteSalvarRef.current = {
        snapshot: prepararSnapshot(novo, seq),
        seq,
        artesRemovidas,
      };
      if (!salvandoRef.current) {
        if (timerSalvarRef.current) {
          clearTimeout(timerSalvarRef.current);
          timerSalvarRef.current = null;
        }
        void enviarPendente();
      }
    },
    [enviarPendente, gravarBackup, prepararSnapshot],
  );
  const tentarSalvarAgora = useCallback(() => {
    if (timerSalvarRef.current) {
      clearTimeout(timerSalvarRef.current);
      timerSalvarRef.current = null;
    }
    tentativasSalvarRef.current = 0;
    if (pendenteSalvarRef.current) {
      void enviarPendente();
    } else if (estadoRef.current) {
      salvar(estadoRef.current);
    }
  }, [enviarPendente, salvar]);
  const descartarBackup = useCallback(() => {
    try {
      window.localStorage.removeItem(CHAVE_BACKUP);
    } catch {
      /* sem backup para descartar */
    }
    pendenteSalvarRef.current = null;
    setBackupRestaurado(false);
    setErroSalvar("");
    setSalvamento("ok");
    const remoto = consulta.data?.estado;
    if (remoto) adotar(remoto);
    else {
      setEstado(null);
      versaoRef.current = 0;
      setCampoVazio(true);
    }
  }, [adotar, consulta.data]);
  // Reenvia ao recuperar foco/conexão, sem esperar o backoff.
  useEffect(() => {
    const reenviar = () => {
      if (pendenteSalvarRef.current && !salvandoRef.current) {
        if (timerSalvarRef.current) {
          clearTimeout(timerSalvarRef.current);
          timerSalvarRef.current = null;
        }
        void enviarPendente();
      }
    };
    const aoVisibilidade = () => {
      if (document.visibilityState === "visible") reenviar();
    };
    window.addEventListener("online", reenviar);
    window.addEventListener("focus", reenviar);
    document.addEventListener("visibilitychange", aoVisibilidade);
    return () => {
      window.removeEventListener("online", reenviar);
      window.removeEventListener("focus", reenviar);
      document.removeEventListener("visibilitychange", aoVisibilidade);
    };
  }, [enviarPendente]);
  // Ao reabrir: backup local mais novo que o servidor é restaurado e
  // reenviado, em vez de adotar o retrato velho e perder o desfecho.
  useEffect(() => {
    if (!consulta.data || backupChecadoRef.current) return;
    backupChecadoRef.current = true;
    try {
      const raw = window.localStorage.getItem(CHAVE_BACKUP);
      if (!raw) return;
      const pacote = JSON.parse(raw) as {
        artesRemovidas?: boolean;
        estado?: Estado;
      };
      const backup = pacote.estado;
      if (!backup?.combatentes?.length) return;
      const remoto = consulta.data.estado;
      const maisNovo =
        !remoto ||
        ((backup.geracao ?? 0) === (remoto.geracao ?? 0) &&
          backup.cena === remoto.cena &&
          (backup.clienteSeq ?? 0) > (remoto.clienteSeq ?? 0));
      if (!maisNovo) {
        if (remoto && (backup.geracao ?? 0) < (remoto.geracao ?? 0)) {
          window.localStorage.removeItem(CHAVE_BACKUP);
        }
        return;
      }
      adotar(backup);
      // Base do reenvio é a versão atual do servidor (rebase se preciso).
      versaoRef.current = remoto?.versao ?? backup.versao ?? 0;
      setBackupRestaurado(true);
      setMensagem(
        "♻️ Recuperei o estado não salvo deste aparelho e estou reenviando ao servidor…",
      );
      salvar(backup);
    } catch {
      /* backup ilegível: segue com o estado do servidor */
    }
  }, [consulta.data, adotar, salvar]);

  // --- Direção travada dos sprites (4 sentidos, otimizado) ---------------
  // Mudar a direção toca só o mapa local (o token gira por transform GPU;
  // as casas são memoizadas e não remontam) e persiste no snapshot da
  // própria ação. Nenhum caminho de seleção/mira/hover chama isto.
  const definirDirecao = useCallback((id: string, direcao: Direcao4): boolean => {
    if (direcoesRef.current[id] === direcao) return false;
    direcoesRef.current = { ...direcoesRef.current, [id]: direcao };
    setDirecoes(direcoesRef.current);
    return true;
  }, []);
  const virarLocal = useCallback(
    (c: Combatente, x: number, y: number) => {
      virarPara(c, x, y);
      const d = normalizarDirecao(c.direcao);
      if (d) definirDirecao(c.id, d);
    },
    [definirDirecao],
  );
  // Apresenta uma ação com rolagem: cut-in (habilidade especial) → flash →
  // zoom com vinheta + dado sobre quem rola → impacto/miss/cura sobre o
  // alvo → câmera volta ao enquadramento anterior. Durações curtas, tocar
  // pula, fila serializa ações encadeadas. Desligado ou com movimento
  // reduzido, resolve na hora (o estado aplica direto, como antes).
  const apresentar = useCallback((novaCena: CenaAcao): Promise<void> => {
    // Quem age vira para o alvo e TRAVA nessa direção; quem é atingido
    // vira para quem atacou e trava também (caído/inconsciente não vira).
    // Vale mesmo com animações desligadas/movimento reduzido: a direção
    // não é parte da animação, é estado do personagem.
    const virarDaCena = () => {
      if (novaCena.alvo && novaCena.alvo.id !== novaCena.atacante.id) {
        virarLocal(novaCena.atacante, novaCena.alvo.x, novaCena.alvo.y);
        if (novaCena.alvo.pv > 0 && novaCena.golpe !== "nenhum")
          virarLocal(novaCena.alvo, novaCena.atacante.x, novaCena.atacante.y);
      }
    };
    if (!animacoesRef.current) {
      virarDaCena();
      return Promise.resolve();
    }
    const executar = async () => {
      virarDaCena();
      const el = mapaRef.current;
      // Enquadramento do jogador capturado UMA vez por cadeia de cenas:
      // escala é a ESCOLHIDA (nunca a do meio do retorno da cena
      // anterior) e a câmera é a de antes da primeira cena. É para cá
      // que a câmera volta, exatamente, no fim de cada apresentação.
      if (el && !vistaAntesCenaRef.current) {
        vistaAntesCenaRef.current = {
          zoom: zoomRef.current, zoomTudo: zoomTudoRef.current,
          cam: { ...cameraRef.current }, escala: escalaEscolhida(),
        };
      }
      const enquadramento = el ? vistaAntesCenaRef.current : null;
      let pulou = false;
      const esperar = (ms: number) =>
        new Promise<void>((resolve) => {
          if (pulou) return resolve();
          const timer = setTimeout(resolve, ms / velocidadeRef.current);
          pularCenaRef.current = () => {
            pulou = true;
            clearTimeout(timer);
            resolve();
          };
        });
      // Ataque do herói contra inimigo (arma, magia ou item de dano):
      // o zoom fecha NELE, no centro exato da tela, do cut-in ao
      // resultado — nunca no meio do caminho entre ele e o alvo, nunca
      // deslizando para o alvo no impacto e sem a trava da borda do
      // mapa empurrando ele para fora do centro.
      const ataqueDoHeroi =
        novaCena.atacante.lado === "heroi" &&
        novaCena.golpe !== "nenhum" &&
        novaCena.alvo?.lado === "inimigo";
      const { x: ax, y: ay } = centroPx(novaCena.atacante);
      const { x: tx, y: ty } = novaCena.alvo ? centroPx(novaCena.alvo) : { x: ax, y: ay };
      let zoomCena = 1.4;
      let focoSequencial = false;
      try {
        setCena(novaCena);
        if (ataqueDoHeroi && el) {
          // Aproxima de verdade (nunca afasta do zoom que ele já tem):
          // centro geométrico da tela, não o ponto de foco deslocado
          // da HUD usado no Focar/troca de vez.
          zoomCena = Math.min(2.5, Math.max(1.6, escalaEscolhida()));
          animarVista(
            {
              x: el.clientWidth / 2 - ax * zoomCena,
              y: el.clientHeight / 2 - ay * zoomCena,
              escala: zoomCena,
            },
            650, { cena: true, semLimite: true },
          );
        }
        if (novaCena.especial) {
          setFaseCena("cutin");
          await esperar(1050);
          if (!pulou) {
            setFaseCena("flash");
            await esperar(180);
          }
        }
        // Demais ações: zoom suave centralizando os personagens. Perto,
        // os dois no mesmo enquadramento; longe, foco sequencial: dado
        // sobre o atacante e câmera deslizando para o alvo no impacto
        // (sem afastar a ponto de o tabuleiro virar miniatura).
        if (el && !pulou && !ataqueDoHeroi) {
          const larguraNecessaria = Math.abs(tx - ax) + 300;
          const alturaNecessaria = Math.abs(ty - ay) + 340;
          const zoomEnquadra = Math.min(
            2.1,
            el.clientWidth / larguraNecessaria,
            el.clientHeight / alturaNecessaria,
          );
          // Perto sempre: se enquadrar os dois afastaria demais, foca
          // um de cada vez em vez de encolher o tabuleiro.
          focoSequencial = zoomEnquadra < 1.05;
          zoomCena = focoSequencial ? 1.35 : Math.min(1.6, Math.max(1.05, zoomEnquadra));
          const centroX = focoSequencial ? ax : (ax + tx) / 2;
          const centroY = focoSequencial ? ay : (ay + ty) / 2;
          animarVista(
            { ...cameraParaCentro(centroX, centroY, zoomCena), escala: zoomCena },
            650, { cena: true },
          );
        }
        if (novaCena.dado) {
          setFaseCena("dado");
          await esperar(1150);
        }
        if (novaCena.resultado && !pulou) {
          if (el && focoSequencial && novaCena.alvo) {
            animarVista(
              { ...cameraParaCentro(tx, ty, zoomCena), escala: zoomCena },
              550, { cena: true },
            );
          }
          setFaseCena("resultado");
          await esperar(1000);
        }
      } finally {
        pularCenaRef.current = null;
        setCena(null);
        // Volta EXATAMENTE ao enquadramento escolhido pelo jogador
        // (mesma câmera, mesmo zoom/Visão), sem registrar zoom novo.
        if (el && enquadramento) {
          const aoTerminar = () => {
            if (vistaAntesCenaRef.current === enquadramento)
              vistaAntesCenaRef.current = null;
          };
          if (enquadramento.zoomTudo) {
            setZoomTudo(true);
            zoomTudoRef.current = true;
            setZoom(enquadramento.zoom);
            zoomRef.current = enquadramento.zoom;
            animarVista(
              { x: enquadramento.cam.x, y: enquadramento.cam.y, escala: escalaTudoAtual() },
              550, { manterZoomTudo: true, aoTerminar },
            );
          } else {
            animarVista(
              { x: enquadramento.cam.x, y: enquadramento.cam.y, escala: enquadramento.escala },
              550, { aoTerminar },
            );
          }
        }
      }
    };
    filaCenaRef.current = filaCenaRef.current.then(executar, executar);
    return filaCenaRef.current;
  }, [animarVista, cameraParaCentro, escalaEscolhida, escalaTudoAtual, virarLocal]);

  // Move um combatente casa a casa pelo caminho: o sprite entra na
  // animação de andando, vira para a direção de cada passo e para na
  // direção final. Sair da adjacência de um oponente abre a reação de
  // contra-ataque dele no meio do caminho (aoSairAdjacencia pausa o
  // movimento, resolve e só então o passo seguinte acontece).
  // Quantos disparos de armadilha/perigo aconteceram andando: movimento
  // que revelou armadilha não se desfaz.
  const disparosPerigoRef = useRef(0);
  const moverComAnimacao = useCallback(
    async (
      trabalho: Estado,
      quem: Combatente,
      passos: [number, number][],
      atraso: number,
      opcoes?: { aoSairAdjacencia?: (defensores: Combatente[]) => Promise<void> },
    ) => {
      if (passos.length <= 1) return;
      setMovendoId(quem.id);
      try {
        for (const [x, y] of passos.slice(1)) {
          const anterior = { x: quem.x, y: quem.y };
          const defensores = opcoes?.aoSairAdjacencia
            ? defensoresAoSair(trabalho, quem, anterior, { x, y })
            : [];
          virarLocal(quem, x, y);
          // Reação de saída de adjacência interrompe o passo: resolve
          // ainda adjacente (distância 1) e só depois o movimento segue.
          if (defensores.length > 0 && opcoes?.aoSairAdjacencia) {
            setEstado(clonar(trabalho));
            await opcoes.aoSairAdjacencia(defensores);
            if (quem.pv <= 0) break;
          }
          quem.x = x;
          quem.y = y;
          // Aliado inconsciente carregado/protegido segue junto, na casa
          // que quem carrega acabou de deixar.
          for (const carregado of trabalho.combatentes) {
            if (carregado.carregadoPorId === quem.id && estaCaidoInconsciente(carregado)) {
              carregado.x = anterior.x;
              carregado.y = anterior.y;
            }
          }
          // Armadilha/perigo do cenário dispara ao pisar/entrar, e o
          // efeito do lugar contínuo sai ao deixar a casa. O aviso
          // visual é a apresentação sobre quem pisou (dado da
          // resistência, dano e efeito), sem mexer no zoom escolhido.
          sairPerigoCelula(trabalho, quem, anterior, { x, y });
          const celulaAnterior = trabalho.mapa.perigo.find(
            (cel) => cel.x === anterior.x && cel.y === anterior.y,
          );
          const celulaAtual = trabalho.mapa.perigo.find(
            (cel) => cel.x === x && cel.y === y,
          );
          const entrouEmPerigoNovo =
            celulaAtual &&
            (!celulaAnterior || (celulaAnterior.rotulo ?? "") !== (celulaAtual.rotulo ?? ""));
          const disparos: ResultadoVinculo[] = entrouEmPerigoNovo
            ? dispararPerigoCelula(trabalho, quem, x, y)
            : [];
          setEstado(clonar(trabalho));
          await dormir(atraso);
          if (disparos.length > 0) {
            disparosPerigoRef.current += 1;
            const primeiro = disparos[0] as ResultadoVinculo;
            await apresentar({
              atacante: quem,
              alvo: quem,
              titulo: `${primeiro.fonte} — ${quem.nome}`,
              golpe: "magia",
              dado: primeiro.resistencia
                ? {
                    valor: primeiro.resistencia.dado,
                    bonus: primeiro.resistencia.bonus,
                    total: primeiro.resistencia.total,
                    contra: `vs CD ${primeiro.resistencia.cd}`,
                    critico: primeiro.resistencia.dado === 20,
                    falha: primeiro.resistencia.dado === 1,
                    rotulo: `${primeiro.resistencia.nome} de ${quem.nome}`,
                  }
                : undefined,
              dadosDano:
                primeiro.dano > 0
                  ? [{ rotulo: primeiro.fonte, dados: [primeiro.dano], faces: 6, total: primeiro.dano }]
                  : undefined,
              resultado: {
                tipo: primeiro.resistiu ? "defendeu" : primeiro.dano > 0 ? "dano" : "condicao",
                texto:
                  disparos.map((d) => d.texto).filter(Boolean).join(" · ") ||
                  `⚠️ ${primeiro.fonte}!`,
                reacaoAlvo: primeiro.resistiu ? "esquiva" : "golpeado",
              },
            });
            setEstado(clonar(trabalho));
            if (quem.pv <= 0) break;
          }
        }
      } finally {
        setMovendoId(null);
      }
    },
    [virarLocal, apresentar],
  );

  // Dados animados do início do turno: sangramento (Constituição CD 15
  // sobre o caído) e Queimando 🔥 (1d6 de fogo sobre quem está em chamas),
  // na ordem em que aconteceram, iguais ao log.
  const apresentarInicioTurno = useCallback(
    async (eventos: EventoInicioTurno[]) => {
      for (const evento of eventos) {
        if (evento.tipo === "queimando") {
          const ev: ResultadoQueimando = evento.resultado;
          await apresentar({
            atacante: ev.combatente,
            alvo: ev.combatente,
            titulo: `Queimando 🔥 — ${ev.combatente.nome}`,
            golpe: "magia",
            dadosDano: [{ rotulo: "1d6 Queimando 🔥", dados: [ev.dado], faces: 6, total: ev.dano }],
            resultado: ev.morreu
              ? { tipo: "dano", texto: `🔥 −${ev.dano} PV — morreu 💀` }
              : ev.combatente.vital === "fora"
                ? { tipo: "dano", texto: `🔥 −${ev.dano} PV — fora de combate!` }
                : ev.combatente.pv <= 0
                  ? { tipo: "dano", texto: `🔥 −${ev.dano} PV — caiu sangrando 🩸` }
                  : { tipo: "dano", texto: `🔥 Queimando: −${ev.dano} PV (${ev.combatente.pv}/${ev.combatente.pvMax})` },
          });
          continue;
        }
        if (evento.tipo === "efeito") {
          const ev = evento.resultado;
          await apresentar({
            atacante: ev.combatente,
            alvo: ev.combatente,
            titulo: `${ev.nome} — ${ev.combatente.nome}`,
            golpe: "magia",
            dado: ev.dado !== null && ev.dano === 0
              ? { valor: ev.dado, bonus: 0, total: ev.dado, contra: "", critico: false, falha: false, rotulo: ev.nome }
              : undefined,
            dadosDano: ev.dano > 0
              ? [{ rotulo: `${ev.nome}`, dados: [ev.dado ?? ev.dano], faces: ev.faces, total: ev.dano }]
              : undefined,
            resultado: {
              tipo: ev.dano > 0 ? "dano" : "condicao",
              texto: ev.texto.replace(/^\S+\s/, ""),
              reacaoAlvo: "idle",
            },
          });
          continue;
        }
        const ev: ResultadoSangramento = evento.resultado;
        await apresentar({
          atacante: ev.combatente,
          alvo: ev.combatente,
          titulo: `Sangrando — ${ev.combatente.nome}`,
          golpe: "nenhum",
          dado: {
            valor: ev.dado, bonus: ev.bonus, total: ev.total, contra: "vs CD 15",
            critico: ev.dado === 20, falha: ev.dado === 1,
            rotulo: `Constituição de ${ev.combatente.nome}`,
          },
          dadosDano: ev.perda > 0
            ? [{ rotulo: "1d6 Sangramento", dados: [ev.perda], faces: 6, total: ev.perda }]
            : undefined,
          resultado: ev.morreu
            ? { tipo: "dano", texto: `💀 ${ev.combatente.nome} morreu`, reacaoAlvo: "idle" }
            : ev.passou
              ? { tipo: "cura", texto: "✚ Estabilizou!", reacaoAlvo: "idle" }
              : { tipo: "dano", texto: `🩸 −${ev.perda} PV (${ev.combatente.pv})`, reacaoAlvo: "idle" },
        });
      }
    },
    [apresentar],
  );

  // Apagar as chamas (ação de movimento, Reflexos CD 15): usado pelo
  // jogador no botão do menu e pela IA do mestre no turno de quem está
  // Queimando. Sucesso encerra; falha continua queimando.
  const executarApagarChamas = useCallback(
    async (trabalho: Estado, quem: Combatente): Promise<ResultadoApagarChamas> => {
      const r = apagarChamas(trabalho, quem);
      await apresentar({
        atacante: quem, alvo: quem, titulo: `Apagar as chamas — ${quem.nome}`, golpe: "nenhum",
        dado: {
          valor: r.dado, bonus: r.bonus, total: r.total, contra: "vs CD 15",
          critico: r.dado === 20, falha: r.dado === 1,
          rotulo: `Reflexos de ${quem.nome}`,
        },
        resultado: r.passou
          ? { tipo: "cura", texto: "💨 Apagou as chamas!", reacaoAlvo: "idle" }
          : { tipo: "condicao", texto: "🔥 Continua Queimando!", reacaoAlvo: "idle" },
      });
      setEstado(clonar(trabalho));
      return r;
    },
    [apresentar],
  );

  // Avança a vez apresentando os eventos de início de turno (Queimando e
  // sangramento de quem caiu no caminho), antes de gravar o estado.
  const avancarApresentando = useCallback(
    async (trabalho: Estado) => {
      if (trabalho.encerrado) return;
      const eventos = avancarTurno(trabalho);
      if (eventos.length > 0) {
        setEstado(clonar(trabalho));
        await apresentarInicioTurno(eventos);
      }
    },
    [apresentarInicioTurno],
  );

  // Primeiros Socorros (Cura CD 15, ação padrão, aliado adjacente
  // sangrando; −5 sem maleta de medicamentos): sucesso estabiliza.
  // Usado pelo principal no menu Ajuda, pelos aliados do mestre e no
  // socorro fora de combate antes do descanso.
  const executarPrimeirosSocorros = useCallback(
    async (trabalho: Estado, ajudante: Combatente, alvo: Combatente) => {
      const { bonus, semMaleta } = bonusCuraEfetivo(trabalho, ajudante);
      const dado = rolarDados(1, 20);
      const total = dado.soma + bonus;
      const passou = dado.soma === 20 || (dado.soma > 1 && total >= 15);
      trabalho.log.push(
        `${linhaDado(`1d20 (Cura de ${ajudante.nome} — Primeiros Socorros)`, dado.dados, bonus, total)} vs CD 15${semMaleta ? " (−5 sem maleta de medicamentos)" : ""}`,
      );
      if (passou) {
        estabilizar(alvo);
        trabalho.log.push(
          `✚ ${ajudante.nome} estabiliza ${alvo.nome} com Primeiros Socorros: para de sangrar, segue inconsciente com ${alvo.pv} PV.`,
        );
      } else {
        trabalho.log.push(
          `🩸 ${ajudante.nome} tenta Primeiros Socorros em ${alvo.nome}, mas não consegue estancar o sangramento (${total} < 15).`,
        );
      }
      ajudante.agiu = true;
      await apresentar({
        atacante: ajudante, alvo, titulo: "Primeiros Socorros", golpe: "magia",
        dado: {
          valor: dado.soma, bonus, total, contra: "vs CD 15",
          critico: dado.soma === 20, falha: dado.soma === 1,
          rotulo: `Cura de ${ajudante.nome}`,
        },
        resultado: passou
          ? { tipo: "cura", texto: "✚ Estabilizado!", reacaoAlvo: "idle" }
          : { tipo: "condicao", texto: "🩸 Continua sangrando", reacaoAlvo: "idle" },
      });
      return passou;
    },
    [apresentar],
  );

  // Item de cura no aliado (bálsamo/poção da bolsa): cura ≥1 estabiliza,
  // PV positivo acorda. Dar poção a inconsciente é ação completa (livro);
  // nos demais casos, ação padrão.
  const executarItemCura = useCallback(
    async (
      trabalho: Estado,
      ajudante: Combatente,
      alvo: Combatente,
      item: Estado["itens"][number],
    ) => {
      item.quantidade = Math.max(0, item.quantidade - 1);
      const [qtd, faces, bonus] = item.dados;
      const rolagem = rolarDados(qtd, faces);
      const total = rolagem.soma + bonus;
      trabalho.log.push(linhaDado(`${qtd}d${faces} (${item.nome})`, rolagem.dados, bonus, total));
      const estavaCaido = alvo.pv <= 0;
      const completa = estavaCaido && /po[çc][ãa]o/i.test(item.nome);
      const r = aplicarCura(alvo, total);
      ajudante.agiu = true;
      if (completa) ajudante.moveu = true;
      trabalho.log.push(
        `✚ ${ajudante.nome} usa ${item.nome} em ${alvo.nome}: +${total} PV (${alvo.pv}/${alvo.pvMax})` +
          `${completa ? " (ação completa: dar poção a inconsciente)" : ""}` +
          `${r.acordou ? " — recobra a consciência, de volta à luta!" : r.estabilizou ? " — estabilizado, para de sangrar." : estavaCaido ? " — segue inconsciente." : ""}`,
      );
      // Efeitos ligados ao item de cura (antídoto remove o veneno,
      // bálsamo que também dá buff...).
      const textosItemCura = dispararVinculos(trabalho, item.nome, vinculosDoItem(item), alvo, {
        gatilhos: ["uso"],
        usuario: ajudante,
      })
        .map((res) => res.texto)
        .filter(Boolean);
      await apresentar({
        atacante: ajudante, alvo, titulo: item.nome, golpe: "magia",
        dadosDano: [{ rotulo: `${qtd}d${faces}`, dados: rolagem.dados, faces, total }],
        resultado: {
          tipo: "cura",
          texto:
            (r.acordou ? `+${total} PV — acordou!` : r.estabilizou ? `+${total} PV — estabilizado` : `+${total} PV`) +
            (textosItemCura.length ? ` · ${textosItemCura.join(" · ")}` : ""),
          reacaoAlvo: "idle",
        },
      });
      return total;
    },
    [apresentar],
  );

  // --- Contra-ataque como reação -----------------------------------------
  // Oponente adjacente erra corpo a corpo ou sai da adjacência: quem pode
  // reagir gasta a reação (1×/rodada + extras) num ataque básico corpo a
  // corpo. Personagem do jogador escolhe na folha inferior (sem prazo,
  // sem janela no meio); aliados/inimigos do mestre decidem pela IA.
  // Contra-ataque não gera contra-ataque.
  const pedirContraAtaque = useCallback(
    (oferta: OfertaContra) =>
      new Promise<boolean>((resolve) => {
        resolverOfertaRef.current = resolve;
        setOfertaContra(oferta);
      }),
    [],
  );
  const responderContraAtaque = useCallback((aceita: boolean) => {
    const resolver = resolverOfertaRef.current;
    resolverOfertaRef.current = null;
    setOfertaContra(null);
    resolver?.(aceita);
  }, []);
  const executarContraAtaque = useCallback(
    async (
      trabalho: Estado,
      defensor: Combatente,
      atacante: Combatente,
      info: InfoContraAtaque,
      motivo: "erro" | "saiu",
    ) => {
      defensor.reacoesUsadas = (defensor.reacoesUsadas ?? 0) + 1;
      virarLocal(defensor, atacante.x, atacante.y);
      virarLocal(atacante, defensor.x, defensor.y);
      trabalho.log.push(
        `↩️ Contra-ataque de ${defensor.nome} (reação ${defensor.reacoesUsadas}/${info.limite}): ` +
          `${motivo === "erro" ? `${atacante.nome} errou o golpe corpo a corpo` : `${atacante.nome} saiu da adjacência`} — ` +
          `${defensor.nome} revida com ${info.arma.nome}!`,
      );
      const resultado = resolverAtaque(trabalho, defensor, atacante, info.arma);
      await apresentar(
        cenaDeAtaque(defensor, atacante, `Contra-ataque — ${info.arma.nome}`, resultado, {
          golpe: "corte",
        }),
      );
      setEstado(clonar(trabalho));
    },
    [apresentar, virarLocal],
  );
  const processarContraAtaques = useCallback(
    async (
      trabalho: Estado,
      atacante: Combatente,
      defensores: Combatente[],
      motivo: "erro" | "saiu",
    ) => {
      for (const defensor of defensores) {
        if (trabalho.encerrado || atacante.pv <= 0) break;
        const info = podeContraAtacar(trabalho, defensor, atacante);
        if (!info) continue;
        const controlavel =
          defensor.lado === "heroi" ||
          (defensor.lado === "aliado" && !trabalho.aliadosAutocontrole);
        if (controlavel) {
          const tContra = terreno(trabalho);
          const { bonus } = bonusAtaque(trabalho, defensor, atacante, info.arma);
          const defesa = defesaEfetiva(tContra, atacante, info.arma);
          const faixa = faixaDados(info.arma.dano);
          const aceita = await pedirContraAtaque({
            defensorNome: defensor.nome,
            atacanteNome: atacante.nome,
            armaNome: info.arma.nome,
            motivoTexto:
              motivo === "erro"
                ? `${atacante.nome} errou o ataque corpo a corpo contra ${defensor.nome}.`
                : `${atacante.nome} saiu da adjacência de ${defensor.nome}.`,
            chance: chanceAcerto(bonus, defesa),
            bonus,
            defesa,
            danoTexto: `${faixa.texto}${defensor.marcaAlvoId === atacante.id ? " +1d4 da Marca" : ""}`,
            restantes: info.restantes,
            limite: info.limite,
          });
          if (!aceita) {
            trabalho.log.push(
              `↩️ ${defensor.nome} deixa ${atacante.nome} passar e guarda a reação (${info.restantes}/${info.limite}).`,
            );
            setEstado(clonar(trabalho));
            continue;
          }
        } else if (!iaQuerContraAtacar(trabalho, defensor, atacante, info)) {
          trabalho.log.push(
            `↩️ ${defensor.nome} guarda a reação e não contra-ataca ${atacante.nome} agora.`,
          );
          continue;
        }
        await executarContraAtaque(trabalho, defensor, atacante, info, motivo);
      }
      verificarFim(trabalho);
    },
    [executarContraAtaque, pedirContraAtaque],
  );
  /** Erro corpo a corpo adjacente abre a reação de quem foi atacado. */
  const talvezContraAposErro = useCallback(
    async (
      trabalho: Estado,
      atacante: Combatente,
      alvo: Combatente,
      arma: Combatente["armas"][number],
      resultado: ResultadoAtaque,
    ) => {
      if (resultado.acertou || arma.alcance !== 1) return;
      if (distanciaEntre(atacante, alvo) > Math.max(1, pegada(alvo))) return;
      await processarContraAtaques(trabalho, atacante, [alvo], "erro");
    },
    [processarContraAtaques],
  );
  /** Callback de movimento: quem ficou para trás pode reagir. */
  const aoSairAdjacenciaDe = useCallback(
    (trabalho: Estado, quem: Combatente) =>
      async (defensores: Combatente[]) => {
        await processarContraAtaques(trabalho, quem, defensores, "saiu");
      },
    [processarContraAtaques],
  );

  const daVez = estado ? atual(estado) : undefined;
  const selecionadoBruto =
    estado?.combatentes.find((c) => c.id === selecionadoId) ?? daVez ?? estado?.combatentes[0];
  // Monstro dormente em sala oculta nunca é selecionado/inspecionado.
  const selecionado =
    selecionadoBruto && estado && dormenteMasmorra(estado, selecionadoBruto)
      ? daVez && !dormenteMasmorra(estado, daVez)
        ? daVez
        : estado.combatentes.find((c) => c.lado === "heroi") ?? selecionadoBruto
      : selecionadoBruto;
  // TRAVA DE CONTROLE: o jogador age com o personagem principal e, se o
  // autocontrole de aliados estiver DESLIGADO, também com os aliados nos
  // turnos deles. Inimigos e neutros são sempre do mestre.
  const autocontrole = estado?.aliadosAutocontrole ?? true;
  const ehControlavel = useCallback(
    (c: Combatente | undefined) =>
      !!c && (c.lado === "heroi" || (c.lado === "aliado" && !autocontrole)),
    [autocontrole],
  );
  const vezDoHeroi = !!daVez && ehControlavel(daVez) && daVez.pv > 0 && !estado?.encerrado;
  const selecionadoEhDaVez = !!selecionado && !!daVez && selecionado.id === daVez.id;

  // -------------------------------------------------------------------------
  // Ataques em área: arma/magia empunhada, habilidade/magia e item com
  // área declarada ou reconhecida (Bola de Fogo, Relâmpago, sopro,
  // bomba...) miram centro/direção e pegam quem estiver na área.
  // -------------------------------------------------------------------------
  const fonteAreaDaArma = (usuario: Combatente, arma: Combatente["armas"][number]) => {
    const area = areaDaFonte(arma);
    if (!area) return null;
    const mods = modificadoresEfeitos(usuario);
    const fonte: FonteArea = {
      nome: arma.nome, area, tipo: "dano", dados: arma.dano,
      bonusExtra: mods.dano + (arma.alcance === 1 ? mods.danoCorpo : 0),
      vinculos: vinculosDaArma(arma),
      cdPadrao: 10 + usuario.atributos.des,
    };
    return { fonte, alcance: arma.alcance };
  };
  const fonteAreaDaHabilidade = (
    usuario: Combatente,
    hab: Combatente["habilidades"][number],
  ) => {
    const area = areaDaFonte(hab);
    if (!area) return null;
    const fonte: FonteArea = {
      nome: hab.nome, area,
      tipo:
        hab.efeito === "cura" ? "cura"
        : hab.efeito === "condicao" ? "condicao"
        : hab.efeito === "ataque" ? "dano"
        : "buff",
      dados: hab.dano,
      condicao: hab.condicao || (hab.efeito === "buff" ? hab.nome : ""),
      bonusDefesa: hab.bonusDefesa,
      vinculos: vinculosDaHabilidade(hab),
      cdPadrao: hab.cd,
    };
    void usuario;
    return { fonte, alcance: hab.alcance };
  };
  const fonteAreaDoItem = (usuario: Combatente, item: Estado["itens"][number]) => {
    const area = areaDaFonte(item);
    if (!area) return null;
    const fonte: FonteArea = {
      nome: item.nome, area,
      tipo:
        item.efeito === "cura" ? "cura"
        : item.efeito === "dano" ? "dano"
        : item.condicao ? "condicao"
        : "buff",
      dados: item.dados,
      condicao: item.condicao,
      vinculos: vinculosDoItem(item),
      cdPadrao: 10 + usuario.atributos.des,
    };
    return { fonte, alcance: item.alcance };
  };
  /** Fonte de área do modo atual de mira (atacar/habilidade/item). */
  const fonteAreaAtual = () => {
    if (!estado || !daVez) return null;
    if (modo === "atacar") {
      const montada = fonteAreaDaArma(daVez, armaDe(daVez));
      return montada ? { ...montada, tipoFonte: "arma" as const, id: "" } : null;
    }
    if (modo === "habilidade") {
      const hab = daVez.habilidades.find((h) => h.id === habilidadeAtiva);
      const montada = hab ? fonteAreaDaHabilidade(daVez, hab) : null;
      return montada && hab ? { ...montada, tipoFonte: "habilidade" as const, id: hab.id } : null;
    }
    if (modo === "item" || modo === "cura") {
      const item = estado.itens.find((i) => i.id === itemAtivo && i.quantidade > 0);
      const montada = item ? fonteAreaDoItem(daVez, item) : null;
      return montada && item ? { ...montada, tipoFonte: "item" as const, id: item.id } : null;
    }
    return null;
  };
  /** Mira válida? Centro dentro do alcance com visão; cone/linha é direção. */
  const miraAreaValida = (
    usuario: Combatente,
    montada: { fonte: FonteArea; alcance: number },
    x: number,
    y: number,
  ): boolean => {
    if (!estado) return false;
    const tMira = terreno(estado);
    if (tMira.paredes.has(chave(x, y))) return false;
    if (areaDirecional(montada.fonte.area)) {
      // Direção a partir da pegada: tocar fora dela, até o comprimento.
      return !ocupaCasa(usuario, x, y) && distanciaAteCasa(usuario, x, y) <= montada.fonte.area.tamanho;
    }
    if (distanciaAteCasa(usuario, x, y) > montada.alcance) return false;
    const centro = centroDaPegada(usuario);
    return temVisao(tMira, Math.round(centro.x), Math.round(centro.y), x, y);
  };
  /** Apresentação da área: explosão + resistência/dano de cada atingido. */
  const apresentarArea = async (
    usuario: Combatente,
    fonte: FonteArea,
    resultado: ResultadoArea,
    opcoes: { especial?: boolean; cutinImagem?: string; golpe: CenaAcao["golpe"] },
  ) => {
    const primeiro = resultado.atingidos.find((r) => r.alvo.id !== usuario.id)?.alvo
      ?? resultado.atingidos[0]?.alvo;
    await apresentar({
      atacante: usuario,
      alvo: primeiro,
      titulo: fonte.nome,
      especial: opcoes.especial,
      cutinImagem: opcoes.cutinImagem,
      golpe: opcoes.golpe,
      dadosDano: resultado.dadosDano,
      resultado: {
        tipo: fonte.tipo === "cura" ? "cura" : resultado.atingidos.length > 0 ? "dano" : "nada",
        texto:
          resultado.atingidos.length === 0
            ? "💥 Ninguém na área!"
            : `💥 ${resultado.atingidos.length} na área: ${resultado.atingidos.map((r) => r.alvo.nome).join(", ")}${resultado.textosGerais.length ? ` · ${resultado.textosGerais.join(" · ")}` : ""}`,
        reacaoAlvo: "golpeado",
      },
    });
    for (const r of resultado.atingidos) {
      await apresentar({
        atacante: r.alvo,
        alvo: r.alvo,
        titulo: fonte.nome,
        golpe: "nenhum",
        dado: r.resistencia
          ? {
              valor: r.resistencia.dado,
              bonus: r.resistencia.bonus,
              total: r.resistencia.total,
              contra: `vs CD ${r.resistencia.cd}`,
              critico: r.resistencia.dado === 20,
              falha: r.resistencia.dado === 1,
              rotulo: `${r.resistencia.nome} de ${r.alvo.nome}`,
            }
          : undefined,
        resultado:
          fonte.tipo === "cura"
            ? { tipo: "cura", texto: `✚ +${r.cura} PV${r.textosEfeito.length ? ` · ${r.textosEfeito.join(" · ")}` : ""}` }
            : r.dano > 0
              ? {
                  tipo: "dano",
                  texto: `${r.resistiu ? "🛡️ Resistiu, metade: " : ""}−${r.dano} PV${r.textosEfeito.length ? ` · ${r.textosEfeito.join(" · ")}` : ""}`,
                }
              : r.resistiu
                ? { tipo: "defendeu", texto: `🛡️ ${r.alvo.nome} resistiu!`, reacaoAlvo: "esquiva" }
                : {
                    tipo: "condicao",
                    texto: r.textosEfeito.join(" · ") || `💥 ${r.alvo.nome} na área!`,
                  },
      });
    }
  };
  /** Melhor mira de área da IA: mais oponentes, poupando os dela. */
  const melhorMiraArea = (
    est: Estado,
    usuario: Combatente,
    montada: { fonte: FonteArea; alcance: number },
  ): { x: number; y: number; oponentes: number; pontos: number } | null => {
    const tEst = terreno(est);
    const candidatos: { x: number; y: number }[] = [];
    if (areaDirecional(montada.fonte.area)) {
      const centro = centroDaPegada(usuario);
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] as const) {
        candidatos.push({
          x: Math.round(centro.x + dx * montada.fonte.area.tamanho),
          y: Math.round(centro.y + dy * montada.fonte.area.tamanho),
        });
      }
    } else {
      for (const oponente of oponentes(est, usuario)) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const x = oponente.x + dx;
            const y = oponente.y + dy;
            if (x < 0 || y < 0 || x >= est.mapa.largura || y >= est.mapa.altura) continue;
            if (tEst.paredes.has(chave(x, y))) continue;
            if (distanciaAteCasa(usuario, x, y) > montada.alcance) continue;
            const centro = centroDaPegada(usuario);
            if (!temVisao(tEst, Math.round(centro.x), Math.round(centro.y), x, y)) continue;
            candidatos.push({ x, y });
          }
        }
      }
    }
    let melhor: { x: number; y: number; oponentes: number; pontos: number } | null = null;
    const vistos = new Set<string>();
    for (const candidato of candidatos) {
      const k = chave(candidato.x, candidato.y);
      if (vistos.has(k)) continue;
      vistos.add(k);
      const casas = casasDaMiraArea(est, usuario, montada.fonte.area, candidato);
      const atingidos = alvosNaArea(est, usuario, montada.fonte.area, casas, montada.fonte.tipo);
      const oponentesAtingidos = atingidos.filter((c) =>
        usuario.lado === "inimigo" ? c.lado === "heroi" || c.lado === "aliado" : c.lado === "inimigo",
      ).length;
      if (oponentesAtingidos === 0) continue;
      const proprios = atingidos.length - oponentesAtingidos;
      const pontos = oponentesAtingidos * 3 - proprios * 3;
      if (!melhor || pontos > melhor.pontos)
        melhor = { ...candidato, oponentes: oponentesAtingidos, pontos };
    }
    return melhor;
  };

  // Ao trocar a vez, seleciona quem age e limpa a prévia.
  const chaveTurno = estado ? `${estado.cena}|${estado.rodada}|${estado.turnoIndice}` : "";
  const ultimaChaveTurno = useRef("");
  useEffect(() => {
    if (!estado || chaveTurno === ultimaChaveTurno.current) return;
    ultimaChaveTurno.current = chaveTurno;
    const quem = atual(estado);
    if (quem) {
      setSelecionadoId(quem.id);
      setModo(quem.moveu ? "atacar" : "mover");
    }
    setPendente(null);
    setGolpeArmado(false);
    setSubmenu(null);
    setEsperandoDirecao(false);
    setDesfazerMov(null);
  }, [chaveTurno, estado]);

  // Mensagem contextual some sozinha: faixa fina, nunca trava o jogo.
  useEffect(() => {
    if (!mensagem) return;
    const id = window.setTimeout(() => setMensagem(""), 4500);
    return () => window.clearTimeout(id);
  }, [mensagem]);

  // Log sempre na última linha.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [estado?.log.length]);

  // Centraliza a câmera num combatente SEM tocar no zoom escolhido:
  // desliza na escala do jogador (nunca na do meio de uma animação).
  // Com `aproximar` (botão Focar, tocar no retrato da ordem de turnos,
  // "Voltar para…") o foco é explícito: sai da Visão e aproxima até o
  // zoom confortável se estiver longe demais — nunca afasta quem já
  // deu zoom maior por conta própria.
  const centralizar = useCallback((
    c: Combatente | undefined,
    opcoes?: { aproximar?: boolean },
  ) => {
    if (!mapaRef.current || !c) return;
    if (zoomTudoRef.current && !opcoes?.aproximar) return;
    vistaAntesCenaRef.current = null;
    const confortavel = estadoRef.current?.masmorra?.ativa
      ? zoomPadraoMasmorra(garantirDimensoes().vw)
      : zoomPadrao(garantirDimensoes().vw);
    const escala = opcoes?.aproximar
      ? limitarEscala(Math.max(
          confortavel,
          zoomTudoRef.current
            ? Math.min(zoomRef.current, 1.5)
            : escalaEscolhida(),
        ))
      : escalaEscolhida();
    animarVista(
      { ...cameraParaCentro(centroPx(c).x, centroPx(c).y, escala), escala },
      340,
      { persistir: true, registrarZoom: opcoes?.aproximar === true },
    );
  }, [animarVista, cameraParaCentro, escalaEscolhida, garantirDimensoes, limitarEscala]);

  // Abertura/restauração da vista, uma vez por cena/grade: vista guardada
  // do jogador volta como estava; sem ela, abre perto do personagem da
  // vez com casas grandes — nunca no mapa todo encaixado.
  useEffect(() => {
    if (!estado || tamanhoMapa.w === 0) return;
    const chaveVista = `${estado.cena}|${estado.geracao ?? 0}|${estado.mapa.largura}x${estado.mapa.altura}`;
    if (vistaCenaRef.current === chaveVista) return;
    vistaCenaRef.current = chaveVista;
    vistaTurnoRef.current = chaveTurno;
    vistaAntesCenaRef.current = null;
    const salva = lerVistaSalva();
    const restaurar =
      salva && salva.cena === estado.cena &&
      salva.largura === estado.mapa.largura && salva.altura === estado.mapa.altura &&
      (salva.geracao ?? 0) === (estado.geracao ?? 0)
        ? salva
        : null;
    const zoomAbertura = estado.masmorra?.ativa
      ? zoomPadraoMasmorra(tamanhoMapa.w)
      : zoomPadrao(tamanhoMapa.w);
    let zoomInicial = restaurar ? restaurar.zoom : zoomAbertura;
    const tudo = restaurar ? restaurar.zoomTudo : false;
    let escalaInicial = tudo ? escalaTudoAtual() : limitarEscala(zoomInicial);
    const daVezVista = atual(estado) ?? estado.combatentes[0];
    // Vista guardada longe demais (personagem miúdo) não volta: abre no
    // zoom confortável focado em quem age. Ver o mapa todo continua
    // sendo escolha explícita pelo botão Visão.
    if (restaurar && !tudo && escalaInicial < zoomAbertura * 0.8) {
      zoomInicial = zoomAbertura;
      escalaInicial = limitarEscala(zoomInicial);
    }
    const focarDaVez = () => daVezVista
      ? cameraParaCentro(
          daVezVista.x * CELULA + CELULA / 2,
          daVezVista.y * CELULA + CELULA / 2,
          escalaInicial,
        )
      : { x: 0, y: 0 };
    let camBruta = restaurar && escalaInicial === limitarEscala(restaurar.zoom)
      ? { x: restaurar.camX, y: restaurar.camY }
      : focarDaVez();
    // Câmera guardada com quem age fora da área livre (atrás da HUD ou
    // fora da tela, ex.: personagem andou desde a última abertura):
    // mantém o zoom do jogador, mas refoca no personagem da vez.
    if (restaurar && !tudo && daVezVista) {
      const d = garantirDimensoes();
      const px = camBruta.x + (daVezVista.x * CELULA + CELULA / 2) * escalaInicial;
      const py = camBruta.y + (daVezVista.y * CELULA + CELULA / 2) * escalaInicial;
      const yMax = Math.max(190, d.vh - 260);
      if (px < 76 || px > d.vw - 40 || py < 120 || py > yMax) camBruta = focarDaVez();
    }
    const cam = limitarCamera(camBruta.x, camBruta.y, escalaInicial);
    setZoom(zoomInicial);
    zoomRef.current = zoomInicial;
    setZoomTudo(tudo);
    zoomTudoRef.current = tudo;
    animarVista({ ...cam, escala: escalaInicial }, 0, { manterZoomTudo: tudo });
    persistirVista(zoomInicial, tudo, cam);
  }, [
    estado, tamanhoMapa.w, chaveTurno, animarVista, cameraParaCentro,
    escalaTudoAtual, garantirDimensoes, limitarCamera, limitarEscala, persistirVista,
  ]);

  // Troca de vez: câmera desliza para quem age, no zoom do jogador.
  // Selecionar casa/alvo/aliado NÃO move a câmera nem o zoom. A vez da
  // abertura não centraliza (a vista restaurada/padrão já posicionou).
  useEffect(() => {
    if (!estado || zoomTudo || !chaveTurno) return;
    const chaveVista = `${estado.cena}|${estado.geracao ?? 0}|${estado.mapa.largura}x${estado.mapa.altura}`;
    if (vistaCenaRef.current !== chaveVista) return;
    if (vistaTurnoRef.current === chaveTurno) return;
    vistaTurnoRef.current = chaveTurno;
    centralizar(atual(estado));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveTurno]);

  // Cursor livre pelo teclado: setas/WASD movem o cursor (a informação da
  // casa/unidade acompanha), Enter confirma na casa, Esc cancela um passo.
  // Desktop: +/− zoom no personagem, F focar, V visão do mapa todo,
  // L registro, H alterna a HUD — os mesmos botões do rodapé, sem mouse.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.tagName === "INPUT" || alvo.tagName === "SELECT" || alvo.tagName === "TEXTAREA")) return;
      if (!estado || e.ctrlKey || e.metaKey || e.altKey) return;
      const tecla = e.key.toLowerCase();
      const delta: Record<string, [number, number]> = {
        arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
        arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
      };
      if (tecla === "escape") { e.preventDefault(); cancelarUmPasso(); return; }
      if (esperandoDirecao && daVez) {
        const dir: Direcao4 | null = tecla === "arrowup" || tecla === "w" ? "norte"
          : tecla === "arrowdown" || tecla === "s" ? "sul"
          : tecla === "arrowright" || tecla === "d" ? "leste"
          : tecla === "arrowleft" || tecla === "a" ? "oeste" : null;
        if (dir) { e.preventDefault(); void confirmarDirecao(dir); }
        return;
      }
      const d = delta[tecla];
      if (d) {
        e.preventDefault();
        const base = casaFoco ?? (selecionado ? { x: selecionado.x, y: selecionado.y } : { x: 0, y: 0 });
        const nx = Math.min(estado.mapa.largura - 1, Math.max(0, base.x + d[0]));
        const ny = Math.min(estado.mapa.altura - 1, Math.max(0, base.y + d[1]));
        setCasaFoco({ x: nx, y: ny });
        // Cursor do teclado só inspeciona/mira: não vira o sprite.
        const ocup = ocupante(estado, nx, ny);
        if (ocup) setSelecionadoId(ocup.id);
        return;
      }
      if (tecla === "enter" && casaFoco && !(alvo instanceof HTMLButtonElement)) {
        e.preventDefault();
        clicarCelula(casaFoco.x, casaFoco.y);
        return;
      }
      // Atalhos de câmera/HUD (desktop): mesmo comportamento dos botões
      // do rodapé — zoom ancorado no personagem, nunca no meio da tela.
      const zoomTecla = (fator: number) => {
        vistaAntesCenaRef.current = null;
        const nova = limitarEscala(escalaEscolhida() * fator);
        const alvoZoom = selecionado ?? daVez;
        const destino = alvoZoom
          ? cameraParaCentro(alvoZoom.x * CELULA + CELULA / 2, alvoZoom.y * CELULA + CELULA / 2, nova)
          : { x: cameraRef.current.x, y: cameraRef.current.y };
        animarVista({ ...destino, escala: nova }, 200, { registrarZoom: true, persistir: true });
      };
      if (tecla === "+" || tecla === "=" || tecla === "pageup") { e.preventDefault(); zoomTecla(1.3); return; }
      if (tecla === "-" || tecla === "_" || tecla === "pagedown") { e.preventDefault(); zoomTecla(1 / 1.3); return; }
      if (tecla === "f") {
        e.preventDefault();
        centralizar(selecionado ?? daVez, { aproximar: true });
        return;
      }
      if (tecla === "v") {
        e.preventDefault();
        vistaAntesCenaRef.current = null;
        if (zoomTudoRef.current) {
          const alvoVisao = selecionado ?? daVez;
          if (alvoVisao) {
            animarVista(
              { ...cameraParaCentro(alvoVisao.x * CELULA + CELULA / 2, alvoVisao.y * CELULA + CELULA / 2, zoomRef.current), escala: zoomRef.current },
              340, { registrarZoom: true, persistir: true },
            );
          }
        } else {
          setZoomTudo(true);
          zoomTudoRef.current = true;
          const et = escalaTudoAtual();
          animarVista(
            { ...cameraParaCentro((estado.mapa.largura * CELULA) / 2, (estado.mapa.altura * CELULA) / 2, et), escala: et },
            340, { manterZoomTudo: true, persistir: true },
          );
        }
        return;
      }
      if (tecla === "l") { e.preventDefault(); setLogAberto((v) => !v); return; }
      if (tecla === "h") { e.preventDefault(); setHudVisivel((v) => !v); }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  });

  useEffect(() => {
    const el = mapaRef.current;
    if (!el) return;
    // Último tamanho medido: girar o celular ou redimensionar a janela do
    // desktop muda a área livre — a câmera refoca em quem age no novo
    // enquadramento em vez de deixar o personagem atrás da HUD ou fora
    // da tela. Mudança pequena (barra do navegador) só limita a câmera.
    let ultimoTamanho: { w: number; h: number } | null = null;
    const medir = () => {
      const alturaUtil = alturaUtilDoMapa(el);
      const mudouMuito = ultimoTamanho !== null &&
        (Math.abs(el.clientWidth - ultimoTamanho.w) > 40 ||
          Math.abs(alturaUtil - ultimoTamanho.h) > 40);
      ultimoTamanho = { w: el.clientWidth, h: alturaUtil };
      dimensoesRef.current.vw = el.clientWidth;
      dimensoesRef.current.vh = alturaUtil;
      setTamanhoMapa((prev) =>
        prev.w === el.clientWidth && prev.h === alturaUtil
          ? prev
          : { w: el.clientWidth, h: alturaUtil },
      );
      if (!gestoRef.current && !tweenRef.current && !cineVistaRef.current) {
        if (zoomTudoRef.current && dimensoesRef.current.gradeW)
          escalaRef.current = escalaTudoAtual();
        const est = estadoRef.current;
        const daVezResize = est ? atual(est) ?? est.combatentes[0] : undefined;
        if (mudouMuito && !zoomTudoRef.current && daVezResize) {
          escalaRef.current = limitarEscala(escalaRef.current);
          cameraRef.current = cameraParaCentro(
            daVezResize.x * CELULA + CELULA / 2,
            daVezResize.y * CELULA + CELULA / 2,
            escalaRef.current,
          );
        } else {
          cameraRef.current = limitarCamera(cameraRef.current.x, cameraRef.current.y, escalaRef.current);
        }
        cameraEstadoRef.current = { ...cameraRef.current };
        escalaEstadoRef.current = escalaRef.current;
        setCamera({ ...cameraRef.current });
        aplicarTransform();
      }
    };
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    if (el.parentElement) observador.observe(el.parentElement);
    medir();
    return () => observador.disconnect();
  }, [estado !== null, aplicarTransform, limitarCamera, escalaTudoAtual, cameraParaCentro, limitarEscala]);

  // Quem já entra caído na própria vez (encontro montado assim ou estado
  // antigo): rola Constituição CD 15 se estiver sangrando e passa a vez,
  // sem travar o combate esperando um turno que ele não tem.
  useEffect(() => {
    if (!estado || estado.encerrado || ocupado) return;
    const quem = atual(estado);
    if (!quem || quem.pv > 0) return;
    if (quem.vital !== "sangrando" && quem.vital !== "estabilizado") return;
    const chave = `caido|${estado.cena}|${estado.rodada}|${estado.turnoIndice}|${quem.id}|${quem.pv}`;
    if (turnoInimigoRef.current === chave) return;
    turnoInimigoRef.current = chave;
    void (async () => {
      setOcupado(true);
      await dormir(650);
      const trabalho = clonar(estado);
      const caido = trabalho.combatentes.find((c) => c.id === quem.id);
      if (caido && caido.vital === "sangrando") {
        const evento = testeSangramento(trabalho, caido);
        setEstado(clonar(trabalho));
        await apresentarInicioTurno([{ tipo: "sangramento", resultado: evento }]);
      }
      verificarFim(trabalho);
      await avancarApresentando(trabalho);
      await salvar(trabalho);
      setOcupado(false);
    })();
  }, [estado, ocupado, salvar, apresentarInicioTurno, avancarApresentando]);

  // -------------------------------------------------------------------------
  // Turno do mestre (automático, com dados no log): aliados, neutros e
  // inimigos agem sozinhos — o jogador não controla nenhum deles.
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!estado || estado.encerrado || ocupado) return;
    const quem = atual(estado);
    if (!quem || quem.lado === "heroi" || quem.pv <= 0) return;
    // Monstro dormente em sala oculta não age (avancarTurno pula).
    if (dormenteMasmorra(estado, quem)) return;
    // Aliado com autocontrole desligado é do jogador: não age sozinho.
    if (quem.lado === "aliado" && !estado.aliadosAutocontrole) return;
    const chaveExecucao = `${estado.cena}|${estado.rodada}|${estado.turnoIndice}|${quem.id}`;
    if (turnoInimigoRef.current === chaveExecucao) return;
    turnoInimigoRef.current = chaveExecucao;

    void (async () => {
      setOcupado(true);
      await dormir(650);
      const trabalho = clonar(estadoRef.current ?? estado);
      const inimigo = trabalho.combatentes.find((c) => c.id === quem.id);
      if (!inimigo || inimigo.pv <= 0) {
        setOcupado(false);
        return;
      }
      // Queimando 🔥: gasta a ação de movimento tentando apagar as chamas
      // (Reflexos CD 15) antes de qualquer outra coisa; o dano de 1d6 do
      // início do turno já foi rolado ao passar a vez para ele. Depois
      // disso ele age sem se mover neste turno.
      let gastouMovimentoApagando = false;
      if (estaQueimando(inimigo) && !inimigo.moveu) {
        gastouMovimentoApagando = true;
        setSelecionadoId(inimigo.id);
        await executarApagarChamas(trabalho, inimigo);
        await dormir(300);
      }
      if (inimigo.lado === "neutro") {
        trabalho.log.push(`👀 ${inimigo.nome} observa a cena, sem entrar na luta.`);
        inimigo.moveu = true;
        inimigo.agiu = true;
        verificarFim(trabalho);
        await avancarApresentando(trabalho);
        trabalho.log = trabalho.log.slice(-160);
        setOcupado(false);
        salvar(trabalho);
        return;
      }
      // Aliado em autocontrole prioriza socorrer quem caiu: vai até o
      // aliado sangrando e estabiliza/cura antes de pensar em atacar.
      const planoAjuda = planejarAjudaAliado(trabalho, inimigo, {
        semMovimento: gastouMovimentoApagando,
      });
      if (planoAjuda) {
        const alvoAjuda = trabalho.combatentes.find((c) => c.id === planoAjuda.alvoId);
        if (alvoAjuda && estaCaidoInconsciente(alvoAjuda)) {
          await moverComAnimacao(trabalho, inimigo, planoAjuda.passos, 230, {
            aoSairAdjacencia: aoSairAdjacenciaDe(trabalho, inimigo),
          });
          if (inimigo.pv <= 0) {
            trabalho.log.push(`💀 ${inimigo.nome} caiu no caminho do socorro e não consegue ajudar ${alvoAjuda.nome}.`);
            verificarFim(trabalho);
            await avancarApresentando(trabalho);
            trabalho.log = trabalho.log.slice(-160);
            setOcupado(false);
            salvar(trabalho);
            return;
          }
          inimigo.moveu = gastouMovimentoApagando || planoAjuda.passos.length > 1;
          setSelecionadoId(inimigo.id);
          trabalho.log.push(
            `🆘 ${inimigo.nome} corre para socorrer ${alvoAjuda.nome}, que está ${alvoAjuda.vital === "sangrando" ? `sangrando (${alvoAjuda.pv} PV)` : `estabilizado e inconsciente (${alvoAjuda.pv} PV)`}.`,
          );
          const itemAjuda = planoAjuda.itemId
            ? trabalho.itens.find((i) => i.id === planoAjuda.itemId && i.quantidade > 0)
            : undefined;
          if (planoAjuda.acao === "item-cura" && itemAjuda) {
            await executarItemCura(trabalho, inimigo, alvoAjuda, itemAjuda);
          } else {
            await executarPrimeirosSocorros(trabalho, inimigo, alvoAjuda);
          }
          setEstado(clonar(trabalho));
          await dormir(350);
          verificarFim(trabalho);
          await avancarApresentando(trabalho);
          trabalho.log = trabalho.log.slice(-160);
          setOcupado(false);
          salvar(trabalho);
          return;
        }
      }
      const modsInimigo = modificadoresEfeitos(inimigo);
      if (modsInimigo.semAcoes) {
        trabalho.log.push(
          `⏸️ ${inimigo.nome} está ${modsInimigo.semAcoesPor.join(", ").toLowerCase()} e não pode fazer ações neste turno.`,
        );
        inimigo.moveu = true;
        inimigo.agiu = true;
        verificarFim(trabalho);
        await avancarApresentando(trabalho);
        trabalho.log = trabalho.log.slice(-160);
        setOcupado(false);
        salvar(trabalho);
        return;
      }
      const plano = planejarMestre(trabalho, inimigo, {
        // Enjoado: uma ação só — a IA guarda o turno para agir (atacar),
        // sem gastar o movimento; quem apagou chamas já gastou a dele.
        semMovimento: gastouMovimentoApagando || (modsInimigo.umaAcao && !modsInimigo.acaoExtra),
      });
      inimigo.armaAtual = plano.armaIndice;
      await moverComAnimacao(trabalho, inimigo, plano.passos, 230, {
        aoSairAdjacencia: aoSairAdjacenciaDe(trabalho, inimigo),
      });
      inimigo.moveu = true;
      const alvo = trabalho.combatentes.find((c) => c.id === plano.alvoId);
      if (inimigo.pv <= 0) {
        trabalho.log.push(`💀 ${inimigo.nome} caiu ao sair da adjacência e não completa o turno.`);
      } else if (alvo && alvo.pv > 0) {
        const t = terreno(trabalho);
        const arma = armaDe(inimigo);
        // Ataque em área da IA: arma/magia empunhada em área (Bola de
        // Fogo, sopro...) ou habilidade/magia em área mira onde pega
        // mais oponentes poupando os dela — resistência de cada um.
        const montadaArmaArea = fonteAreaDaArma(inimigo, arma);
        const habArea = inimigo.habilidades
          .filter(
            (h) =>
              h.id !== "controlar-plantas" &&
              inimigo.pm >= custoPmComEfeitos(inimigo, h.custoPm) &&
              (h.efeito === "ataque" || h.efeito === "condicao"),
          )
          .map((h) => ({ hab: h, montada: fonteAreaDaHabilidade(inimigo, h) }))
          .find((x) => x.montada);
        const miraArmaArea = montadaArmaArea
          ? melhorMiraArea(trabalho, inimigo, montadaArmaArea)
          : null;
        const miraHabArea =
          !miraArmaArea && habArea?.montada
            ? melhorMiraArea(trabalho, inimigo, habArea.montada)
            : null;
        const usarHabArea =
          !!habArea?.montada &&
          !!miraHabArea &&
          (miraHabArea.oponentes >= 2 || !alcanca(trabalho, t, inimigo, alvo, arma));
        if (gastouMovimentoApagando && modsInimigo.umaAcao && !modsInimigo.acaoExtra) {
          trabalho.log.push(`🤢 ${inimigo.nome} está enjoado e já gastou a única ação apagando as chamas.`);
        } else if (montadaArmaArea && miraArmaArea && miraArmaArea.pontos > 0) {
          setSelecionadoId(inimigo.id);
          await dormir(450);
          trabalho.log.push(`💥 ${inimigo.nome} usa ${arma.nome} em área!`);
          const resultado = resolverArea(trabalho, inimigo, montadaArmaArea.fonte, miraArmaArea);
          inimigo.agiu = true;
          const especial =
            (inimigo.lado === "aliado" && armaMagica(arma.nome)) ||
            (inimigo.lado === "inimigo" && !!arteCutin(inimigo) && armaMagica(arma.nome));
          await apresentarArea(inimigo, montadaArmaArea.fonte, resultado, {
            especial,
            golpe: golpeDaArma(arma.nome, arma.alcance),
          });
          setEstado(clonar(trabalho));
          await dormir(350);
        } else if (usarHabArea && habArea?.montada && miraHabArea) {
          setSelecionadoId(inimigo.id);
          await dormir(450);
          const custoHab = custoPmComEfeitos(inimigo, habArea.hab.custoPm);
          inimigo.pm = Math.max(0, inimigo.pm - custoHab);
          trabalho.log.push(
            `✨ ${inimigo.nome} usa ${habArea.hab.nome}${custoHab ? ` (−${custoHab} PM)` : ""} em área!`,
          );
          const resultado = resolverArea(trabalho, inimigo, habArea.montada.fonte, miraHabArea);
          inimigo.agiu = true;
          await apresentarArea(inimigo, habArea.montada.fonte, resultado, {
            especial: habArea.hab.especial || habArea.hab.custoPm > 0,
            cutinImagem: habArea.hab.cutin || undefined,
            golpe: "magia",
          });
          setEstado(clonar(trabalho));
          await dormir(350);
        } else if (alcanca(trabalho, t, inimigo, alvo, arma)) {
          setSelecionadoId(inimigo.id);
          await dormir(450);
          const resultado = resolverAtaque(trabalho, inimigo, alvo, arma);
          inimigo.agiu = true;
          // Cinematográfica: zoom + dado + impacto; PV atualiza depois.
          // Aliado com magia (ex.: Mísseis Mágicos) ganha cut-in;
          // inimigo com arte de cut-in (enviada pelo mestre ou conhecida,
          // ex.: Toque Sombrio do Cultista de Tenebra) também.
          const especial =
            (inimigo.lado === "aliado" && armaMagica(arma.nome)) ||
            (inimigo.lado === "inimigo" && !!arteCutin(inimigo) && armaMagica(arma.nome));
          await apresentar(
            cenaDeAtaque(clonar(trabalho).combatentes.find((c) => c.id === inimigo.id) ?? inimigo, alvo, arma.nome, resultado, {
              especial,
              golpe: golpeDaArma(arma.nome, arma.alcance),
            }),
          );
          setEstado(clonar(trabalho));
          await dormir(350);
          await talvezContraAposErro(trabalho, inimigo, alvo, arma, resultado);
        } else {
          trabalho.log.push(`${inimigo.nome} avança, mas não alcança ${alvo.nome}.`);
        }
      } else if (gastouMovimentoApagando) {
        trabalho.log.push(
          `${inimigo.nome} gastou o movimento tentando apagar as chamas e não alcança ninguém para atacar.`,
        );
      } else {
        trabalho.log.push(
          inimigo.comportamento === "fugir"
            ? `${inimigo.nome} recua, procurando uma saída!`
            : inimigo.lado === "aliado"
              ? `${inimigo.nome} avança em direção aos inimigos.`
              : `${inimigo.nome} avança em direção aos heróis.`,
        );
      }
      verificarFim(trabalho);
      await avancarApresentando(trabalho);
      trabalho.log = trabalho.log.slice(-160);
      setOcupado(false);
      salvar(trabalho);
    })();
  }, [estado, ocupado, salvar, apresentar, moverComAnimacao, avancarApresentando, executarItemCura, executarPrimeirosSocorros, executarApagarChamas, aoSairAdjacenciaDe, talvezContraAposErro]);

  // -------------------------------------------------------------------------
  // Ações do jogador
  // -------------------------------------------------------------------------
  const t = useMemo(() => (estado ? terreno(estado) : null), [estado]);

  const alcanceMovimento = useMemo(() => {
    if (!estado || !t || !daVez || !vezDoHeroi || daVez.moveu || modo !== "mover") return null;
    return caminhos(estado, t, daVez, movimentoEfetivo(daVez));
  }, [estado, t, daVez, vezDoHeroi, modo]);

  // Arrastar aliado inconsciente (regra da casa): ação completa, metade do
  // deslocamento levando o aliado junto.
  const alcanceArrastar = useMemo(() => {
    if (!estado || !t || !daVez || !vezDoHeroi || modo !== "arrastar") return null;
    if (daVez.moveu || daVez.agiu) return null;
    return caminhos(estado, t, daVez, Math.max(1, Math.floor(movimentoEfetivo(daVez) / 2)));
  }, [estado, t, daVez, vezDoHeroi, modo]);

  function clicarCelula(x: number, y: number) {
    if (Date.now() - arrastouEmRef.current < 300) return;
    setCasaFoco({ x, y });
    if (!estado || !t || ocupado || estado.encerrado) return;
    if (esperandoDirecao || ofertaContra) return;
    // Tocar casa/alvo/aliado só seleciona/inspeciona/mira: NÃO vira o
    // sprite. Ele só vira quando a ação é confirmada (andar, atacar,
    // habilidade, curar/ajudar, interagir) ou no Esperar — e trava.
    setMensagem("");
    setInteracao(null);
    // --- Masmorra: névoa, porta, baú e dormente sem vazar o oculto ---
    if (estado.masmorra?.ativa) {
      const exploradoClique = visaoMasmorraRef.current.explorado;
      const casaExplorada = exploradoClique.has(chave(x, y));
      const porta = portaNaCasa(estado, x, y);
      const bau = bauNaCasa(estado, x, y);
      const adjacenteDaVez =
        !!daVez && distanciaAteCasa(daVez, x, y) <= 1;
      if (porta && !porta.aberta && (!porta.secreta || porta.descoberta)) {
        if (vezDoHeroi && daVez && selecionadoEhDaVez && adjacenteDaVez) {
          setInteracao({ tipo: "porta", id: porta.id });
          setMensagem(
            porta.trancada
              ? "🚪 Porta trancada — destranque com Ladinagem, arrombe com Força ou use uma chave."
              : "🚪 Porta fechada — abrir revela a sala além dela.",
          );
        } else {
          setMensagem(
            vezDoHeroi
              ? "🚪 Porta fechada — chegue adjacente a ela para interagir."
              : "🚪 Porta fechada.",
          );
        }
        return;
      }
      if (bau && !bau.aberto && casaExplorada) {
        if (vezDoHeroi && daVez && selecionadoEhDaVez && adjacenteDaVez) {
          setInteracao({ tipo: "bau", id: bau.id });
          setMensagem(
            bau.trancado
              ? "💰 Baú trancado — destranque, arrombe ou procure armadilha antes de abrir."
              : "💰 Baú fechado — procure armadilha ou abra direto.",
          );
        } else {
          setMensagem(
            vezDoHeroi
              ? "💰 Baú do tesouro — chegue adjacente a ele para interagir."
              : "💰 Baú do tesouro.",
          );
        }
        return;
      }
      if (!casaExplorada) {
        // Mover para dentro da névoa é explorar: destino alcançável
        // vale, sem pintar o caminho oculto. O resto não vaza nada.
        if (modo === "mover" && vezDoHeroi && daVez && selecionadoEhDaVez && !daVez.moveu) {
          const caminhoNevoa = alcanceMovimento?.get(chave(x, y));
          if (caminhoNevoa && caminhoNevoa.custo > 0) {
            setPendente({
              tipo: "mover", x, y,
              passos: caminhoNevoa.passos, custo: caminhoNevoa.custo,
            });
            return;
          }
        }
        setMensagem("🌫️ Não explorado — avance para revelar o que há aí.");
        return;
      }
    }
    const ocupBruto = ocupante(estado, x, y);
    const ocup =
      ocupBruto && dormenteMasmorra(estado, ocupBruto) ? undefined : ocupBruto;

    // Ataque em área: tocar qualquer casa mira o centro (esfera/
    // quadrado) ou a direção (cone/linha) — as casas da área pintam
    // e a prévia lista quem está dentro, aliados inclusive.
    const montadaArea =
      vezDoHeroi && daVez && !daVez.agiu && selecionadoEhDaVez ? fonteAreaAtual() : null;
    if (montadaArea && daVez) {
      if (miraAreaValida(daVez, montadaArea, x, y)) {
        setPendente({ tipo: "area", fonte: montadaArea.tipoFonte, id: montadaArea.id, x, y });
      } else {
        setMensagem(
          areaDirecional(montadaArea.fonte.area)
            ? `${montadaArea.fonte.nome}: toque numa casa na direção do ${montadaArea.fonte.area.forma} (até ${montadaArea.fonte.area.tamanho} quadros).`
            : `${montadaArea.fonte.nome}: escolha o centro da área a até ${montadaArea.alcance} quadros, com visão livre.`,
        );
      }
      return;
    }

    if (modo === "plantas" && vezDoHeroi && daVez && !daVez.agiu) {
      if (distanciaAteCasa(daVez, x, y) <= 6 && temVisao(t, Math.round(centroDaPegada(daVez).x), Math.round(centroDaPegada(daVez).y), x, y) && !t.paredes.has(chave(x, y))) {
        setPendente({ tipo: "plantas", x, y });
      } else {
        setMensagem("Controlar Plantas: escolha uma casa a até 6 quadros, com visão livre.");
      }
      return;
    }

    if (ocup) {
      if (modo === "cura" && vezDoHeroi && daVez && (ocup.lado === "heroi" || ocup.lado === "aliado") && !daVez.agiu) {
        const item =
          estado.itens.find((i) => i.id === itemAtivo && i.efeito === "cura" && i.quantidade > 0) ??
          estado.itens.find((i) => i.efeito === "cura" && i.quantidade > 0);
        const alcanceItem = item?.alcance ?? 1;
        if (item && distanciaEntre(daVez, ocup) <= alcanceItem) {
          if (ocup.pv <= 0 && /po[çc][ãa]o/i.test(item.nome) && daVez.moveu) {
            setMensagem(`Dar ${item.nome} a ${ocup.nome} inconsciente é ação completa — ${daVez.nome} já se moveu neste turno.`);
            return;
          }
          setPendente({ tipo: "cura", alvoId: ocup.id, itemId: item.id });
          return;
        }
        setMensagem(`O item de cura só alcança ${alcanceItem} quadro(s) — fique adjacente a ${ocup.nome}.`);
        return;
      }
      if (modo === "habilidade" && vezDoHeroi && daVez && !daVez.agiu) {
        const hab = daVez.habilidades.find(
          (h) => (h.efeito !== "texto" || vinculosDaHabilidade(h).length > 0) && h.id === habilidadeAtiva,
        );
        if (hab) {
          const emAliado = hab.efeito === "cura" || hab.efeito === "buff";
          const alvoValido = emAliado ? ocup.lado !== "inimigo" : ocup.lado === "inimigo";
          if (!alvoValido) {
            setMensagem(emAliado ? `${hab.nome}: escolha um aliado.` : `${hab.nome}: escolha um inimigo.`);
            return;
          }
          if (distanciaEntre(daVez, ocup) <= hab.alcance && visaoEntre(t, daVez, ocup)) {
            setPendente({ tipo: "habilidade", habilidadeId: hab.id, alvoId: ocup.id });
          } else {
            setMensagem(`${hab.nome} alcança ${hab.alcance} quadros com visão livre — ${ocup.nome} está a ${distanciaEntre(daVez, ocup)}.`);
          }
          return;
        }
      }
      if (modo === "item" && vezDoHeroi && daVez && !daVez.agiu) {
        const item = estado.itens.find((i) => i.id === itemAtivo && i.quantidade > 0);
        if (item && ocup.lado === "inimigo") {
          if (distanciaEntre(daVez, ocup) <= item.alcance && visaoEntre(t, daVez, ocup)) {
            setPendente({ tipo: "item", itemId: item.id, alvoId: ocup.id });
          } else {
            setMensagem(`${item.nome} alcança ${item.alcance} quadros com visão livre.`);
          }
          return;
        }
      }
      if (ocup.lado === "inimigo" && vezDoHeroi && daVez && selecionadoEhDaVez) {
        if (modo === "marca" && !daVez.moveu) {
          if (distanciaEntre(daVez, ocup) <= 8 && visaoEntre(t, daVez, ocup)) {
            setPendente({ tipo: "marca", alvoId: ocup.id });
          } else {
            setMensagem(`Marca da Presa alcança 8 quadros com visão livre — ${ocup.nome} está a ${distanciaEntre(daVez, ocup)}.`);
          }
          return;
        }
        if (modo === "atacar" && !daVez.agiu) {
          const arma = armaDe(daVez);
          if (alcanca(estado, t, daVez, ocup, arma)) {
            setPendente({ tipo: "atacar", alvoId: ocup.id });
          } else {
            const d = distanciaEntre(daVez, ocup);
            const visao = visaoEntre(t, daVez, ocup);
            setMensagem(
              !visao
                ? `Sem linha de visão até ${ocup.nome} — um obstáculo bloqueia o caminho.`
                : `${ocup.nome} está a ${d} quadros; ${arma.nome} alcança ${alcanceEfetivoArma(daVez, arma)}. Mova-se ou troque de arma.`,
            );
          }
          return;
        }
      }
      setSelecionadoId(ocup.id);
      setPendente(null);
      if (!ehControlavel(ocup)) {
        setMensagem(
          ocup.lado === "inimigo"
            ? `🔒 ${ocup.nome} é do mestre — só dá para inspecionar o que é visível.`
            : `🔒 ${ocup.nome} está em autocontrole do mestre — dê as ordens no chat ou desligue o autocontrole.`,
        );
      } else if (ocup.lado === "aliado" && daVez?.id !== ocup.id) {
        setMensagem(`${ocup.nome} é seu para controlar — na vez dele na iniciativa.`);
      }
      return;
    }

    if (t.paredes.has(chave(x, y))) {
      setMensagem(`Obstáculo em ${posicaoTexto(x, y)}: ${t.rotuloParede.get(chave(x, y)) ?? "parede"} — bloqueia movimento e visão.`);
      return;
    }
    if (modo !== "mover" || !vezDoHeroi) {
      const rotulo = armadilhaOcultaMasmorra(estado, x, y)
        ? undefined
        : t.rotuloCelula.get(chave(x, y));
      if (rotulo) {
        const tipo = t.perigo.has(chave(x, y))
          ? "perigo"
          : t.agua.has(chave(x, y))
            ? "água — terreno difícil, custa 2"
            : t.cobertura.has(chave(x, y))
              ? "cobertura (+4 na Defesa)"
              : t.dificil.has(chave(x, y))
                ? "terreno difícil, custa 2"
                : t.objetos.has(chave(x, y))
                  ? "objeto da cena"
                  : "";
        const celulaTocada = estado.mapa.perigo.find((cel) => cel.x === x && cel.y === y);
        const vinculosCasa = celulaTocada ? vinculosDaCelulaPerigo(celulaTocada) : [];
        setMensagem(
          `${rotulo} em ${posicaoTexto(x, y)}${tipo ? ` — ${tipo}` : ""}${vinculosCasa.length > 0 ? `. ⚡ ${textoVinculos(vinculosCasa)}` : ""}.`,
        );
        if (modo !== "mover") return;
      }
    }

    if (modo === "arrastar" && vezDoHeroi && daVez && selecionadoEhDaVez) {
      const alvoArrastar = estado.combatentes.find((c) => c.id === arrastarAlvoId);
      if (!alvoArrastar || !estaCaidoInconsciente(alvoArrastar)) {
        setMensagem("Escolha um aliado inconsciente no menu Ajuda para arrastar.");
        return;
      }
      if (daVez.moveu || daVez.agiu) {
        setMensagem(`Arrastar ${alvoArrastar.nome} é ação completa — precisa do turno inteiro livre.`);
        return;
      }
      const caminho = alcanceArrastar?.get(chave(x, y));
      if (caminho && caminho.custo > 0) {
        setPendente({ tipo: "arrastar", alvoId: alvoArrastar.id, x, y, passos: caminho.passos, custo: caminho.custo });
      } else {
        setMensagem(
          `Arrastando ${alvoArrastar.nome}, ${daVez.nome} anda metade do deslocamento (${Math.max(1, Math.floor(movimentoEfetivo(daVez) / 2))} quadros) — escolha uma casa azul.`,
        );
      }
      return;
    }

    if (modo === "mover" && vezDoHeroi && daVez && selecionadoEhDaVez) {
      if (daVez.moveu) {
        setMensagem(`${daVez.nome} já se moveu neste turno.`);
        return;
      }
      const caminho = alcanceMovimento?.get(chave(x, y));
      if (caminho && caminho.custo > 0) {
        setPendente({ tipo: "mover", x, y, passos: caminho.passos, custo: caminho.custo });
      } else {
        setMensagem(
          `Fora do alcance de movimento de ${daVez.nome} (${movimentoEfetivo(daVez)} quadros${t.dificil.has(chave(x, y)) ? "; ali é terreno difícil e custa 2" : ""}).`,
        );
      }
      return;
    }

    if (!vezDoHeroi)
      setMensagem(
        daVez && !ehControlavel(daVez)
          ? `🔒 É a vez de ${daVez.nome}, controlado pelo mestre. Aguarde a vez do seu personagem.`
          : "Aguarde a vez do seu personagem para agir.",
      );
    else if (!selecionadoEhDaVez && daVez) setMensagem(`É a vez de ${daVez.nome} — toque nele para agir.`);
  }

  async function confirmar() {
    if (!estado || !pendente || !daVez || ocupado) return;
    const trabalho = clonar(estado);
    const heroi = trabalho.combatentes.find((c) => c.id === daVez.id) as Combatente;
    const p = pendente;
    setPendente(null);
    setSubmenu(null);
    if (p.tipo !== "mover") setDesfazerMov(null);

    if (p.tipo === "mover") {
      const origem = {
        id: heroi.id, x: heroi.x, y: heroi.y,
        direcao: direcoesRef.current[heroi.id] ?? direcaoAtual(heroi),
      };
      setOcupado(true);
      const disparosAntes = disparosPerigoRef.current;
      await moverComAnimacao(trabalho, heroi, p.passos, 200, {
        aoSairAdjacencia: aoSairAdjacenciaDe(trabalho, heroi),
      });
      heroi.moveu = true;
      trabalho.log.push(
        `${heroi.nome} se move para ${posicaoTexto(p.x, p.y)} (${p.custo} de ${movimentoEfetivo(heroi)} quadros).`,
      );
      const tMov = terreno(trabalho);
      if (tMov.agua.has(chave(p.x, p.y)) && !tMov.perigo.has(chave(p.x, p.y)))
        trabalho.log.push(`🌊 ${heroi.nome} está na água: ${tMov.rotuloCelula.get(chave(p.x, p.y)) ?? "água"}.`);
      // Masmorra: entrar numa sala revela o que há nela; na exploração
      // livre os aliados em autocontrole seguem o principal e a vez
      // volta para ele (salvar retoma a exploração).
      let revelouSala = false;
      if (trabalho.masmorra?.ativa) {
        const textosRevelar = revelarSalasDoGrupo(trabalho);
        revelouSala = textosRevelar.length > 0;
        if (textosRevelar.length > 0) setMensagem(textosRevelar.join(" "));
        if (explorandoMasmorra(trabalho) && heroi.lado === "heroi" && heroi.pv > 0) {
          await seguirGrupoExploracao(trabalho, heroi);
          const textosSeguir = revelarSalasDoGrupo(trabalho);
          if (textosSeguir.length > 0) {
            revelouSala = true;
            setMensagem(textosSeguir.join(" "));
          }
        }
      }
      if (heroi.pv <= 0) verificarFim(trabalho);
      setOcupado(false);
      // Desfazer o movimento enquanto nada foi acionado/revelado depois
      // (armadilha disparada ou sala revelada no caminho não se desfaz).
      if (
        !heroi.agiu && heroi.pv > 0 && !revelouSala &&
        disparosPerigoRef.current === disparosAntes &&
        !explorandoMasmorra(trabalho)
      )
        setDesfazerMov(origem);
      setModo(
        explorandoMasmorra(trabalho) ? "mover" : heroi.agiu ? "mover" : "atacar",
      );
      salvar(trabalho);
      return;
    }

    if (p.tipo === "atacar") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      const arma = armaDe(heroi);
      setOcupado(true);
      const resultado = resolverAtaque(trabalho, heroi, alvo, arma);
      await apresentar(
        cenaDeAtaque(heroi, alvo, arma.nome, resultado, {
          especial: armaMagica(arma.nome),
          golpe: golpeDaArma(arma.nome, arma.alcance),
        }),
      );
      await talvezContraAposErro(trabalho, heroi, alvo, arma, resultado);
      if (golpeArmado && heroi.pv > 0 && heroi.habilidades.some((h) => h.id === "golpe-relampago") && heroi.pm >= 1 && alvo.pv > 0) {
        heroi.pm -= 1;
        trabalho.log.push(`👊 ${heroi.nome} usa Golpe Relâmpago (−1 PM): ataque extra!`);
        const extra = resolverAtaque(trabalho, heroi, alvo, arma);
        await apresentar(
          cenaDeAtaque(heroi, alvo, "Golpe Relâmpago", extra, {
            especial: true,
            golpe: golpeDaArma(arma.nome, arma.alcance),
          }),
        );
        await talvezContraAposErro(trabalho, heroi, alvo, arma, extra);
      }
      setGolpeArmado(false);
      heroi.agiu = true;
      verificarFim(trabalho);
      setModo(heroi.moveu ? "atacar" : "mover");
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "marca") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      const custo = heroi.habilidades.find((h) => h.id === "marca-da-presa")?.custoPm ?? 1;
      heroi.pm = Math.max(0, heroi.pm - custo);
      heroi.moveu = true;
      const presaAnterior = trabalho.combatentes.find((c) => c.id === heroi.marcaAlvoId);
      if (presaAnterior && presaAnterior.id !== alvo.id)
        presaAnterior.condicoes = presaAnterior.condicoes.filter(
          (q) => definicaoEfeito(q)?.id !== "marca-da-presa",
        );
      heroi.marcaAlvoId = alvo.id;
      aplicarEfeito(trabalho, alvo, "Marca da Presa", { silencioso: true });
      trabalho.log.push(
        `🎯 ${heroi.nome} marca ${alvo.nome} como presa (−${custo} PM, ação de movimento): +1d4 de dano contra ele até o fim da cena.`,
      );
      setOcupado(true);
      await apresentar({
        atacante: heroi, alvo, titulo: "Marca da Presa", especial: true, golpe: "magia",
        resultado: { tipo: "condicao", texto: "🎯 Presa marcada!", reacaoAlvo: "idle" },
      });
      setModo("atacar");
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "plantas") {
      const habPlantas = heroi.habilidades.find((h) => h.id === "controlar-plantas");
      const custo = habPlantas?.custoPm ?? 1;
      const cd = habPlantas?.cd ?? 14;
      heroi.pm = Math.max(0, heroi.pm - custo);
      heroi.agiu = true;
      trabalho.log.push(`🌿 ${heroi.nome} usa Controlar Plantas (−${custo} PM) em ${posicaoTexto(p.x, p.y)}: raízes brotam do chão!`);
      const atingidos = trabalho.combatentes.filter(
        (c) => c.lado === "inimigo" && c.pv > 0 && distanciaAteCasa(c, p.x, p.y) <= 2,
      );
      if (atingidos.length === 0) trabalho.log.push("Nenhum inimigo estava na área das raízes.");
      const cenasPlantas: CenaAcao[] = [];
      for (const alvo of atingidos) {
        const dado = rolarDados(1, 20);
        const total = dado.soma + alvo.ref;
        trabalho.log.push(`${linhaDado(`1d20 (Reflexos de ${alvo.nome})`, dado.dados, alvo.ref, total)} vs CD ${cd}`);
        const escapou = total >= cd;
        if (escapou) {
          trabalho.log.push(`${alvo.nome} escapa das raízes (${total} ≥ ${cd}).`);
        } else {
          aplicarEfeito(trabalho, alvo, "Enredado", { silencioso: true });
          trabalho.log.push(`${alvo.nome} fica Enredado: movimento reduzido para ${movimentoEfetivo(alvo)} quadros.`);
          // Vínculos extras declarados na habilidade (além do Enredado).
          if (habPlantas)
            dispararVinculos(
              trabalho,
              habPlantas.nome,
              vinculosDaHabilidade(habPlantas).filter(
                (v) => definicaoEfeito(v.efeito)?.id !== "enredado",
              ),
              alvo,
              { gatilhos: ["acerto", "uso"], usuario: heroi },
            );
        }
        cenasPlantas.push({
          atacante: alvo, alvo, titulo: "Controlar Plantas", golpe: "nenhum",
          dado: {
            valor: dado.soma, bonus: alvo.ref, total, contra: `vs CD ${cd}`,
            critico: dado.soma === 20, falha: dado.soma === 1,
            rotulo: `Reflexos de ${alvo.nome}`,
          },
          resultado: escapou
            ? { tipo: "esquivou", texto: "💨 Escapou das raízes!" }
            : { tipo: "condicao", texto: "🌿 Enredado!" },
        });
      }
      setOcupado(true);
      await apresentar({
        atacante: heroi,
        alvo: atingidos[0],
        titulo: "Controlar Plantas", especial: true, golpe: "magia",
        resultado: atingidos.length === 0 ? { tipo: "nada", texto: "🌿 Raízes brotam!" } : undefined,
      });
      for (const cenaResistencia of cenasPlantas) await apresentar(cenaResistencia);
      virarLocal(heroi, p.x, p.y);
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "area") {
      // Ataque/efeito em área confirmado: resolve todos na área de uma
      // vez (dano rolado uma vez, resistência de cada um, efeitos
      // ligados em quem falhar) e apresenta explosão + cada atingido.
      let montada: { fonte: FonteArea; alcance: number } | null = null;
      let especial = false;
      let cutinImagem: string | undefined;
      let golpe: CenaAcao["golpe"] = "magia";
      if (p.fonte === "arma") {
        const arma = armaDe(heroi);
        montada = fonteAreaDaArma(heroi, arma);
        especial = armaMagica(arma.nome);
        golpe = golpeDaArma(arma.nome, arma.alcance);
        trabalho.log.push(`💥 ${heroi.nome} usa ${arma.nome} em área!`);
      } else if (p.fonte === "habilidade") {
        const hab = heroi.habilidades.find((h) => h.id === p.id);
        if (!hab) return;
        montada = fonteAreaDaHabilidade(heroi, hab);
        const custoHab = custoPmComEfeitos(heroi, hab.custoPm);
        heroi.pm = Math.max(0, heroi.pm - custoHab);
        especial = hab.especial || hab.custoPm > 0;
        cutinImagem = hab.cutin || undefined;
        golpe = hab.alcance > 1 || armaMagica(hab.nome) ? "magia" : "corte";
        trabalho.log.push(
          `✨ ${heroi.nome} usa ${hab.nome}${custoHab ? ` (−${custoHab} PM)` : ""} em área!`,
        );
      } else {
        const item = trabalho.itens.find((i) => i.id === p.id);
        if (!item || item.quantidade <= 0) return;
        montada = fonteAreaDoItem(heroi, item);
        item.quantidade = Math.max(0, item.quantidade - 1);
        golpe = "projetil";
        trabalho.log.push(`🎒 ${heroi.nome} usa ${item.nome} em área!`);
      }
      if (!montada) return;
      heroi.agiu = true;
      setGolpeArmado(false);
      const resultado = resolverArea(trabalho, heroi, montada.fonte, { x: p.x, y: p.y });
      verificarFim(trabalho);
      setOcupado(true);
      await apresentarArea(heroi, montada.fonte, resultado, { especial, cutinImagem, golpe });
      virarLocal(heroi, p.x, p.y);
      setModo(heroi.moveu ? "atacar" : "mover");
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "cura") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      const item = trabalho.itens.find((i) => i.id === p.itemId);
      if (!item || item.quantidade <= 0) return;
      setOcupado(true);
      await executarItemCura(trabalho, heroi, alvo, item);
      verificarFim(trabalho);
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "pocao") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      const item = trabalho.itens.find((i) => i.id === p.itemId);
      if (item) item.quantidade = Math.max(0, item.quantidade - 1);
      const condicao = item?.condicao || "Força do Touro (+2 ataque/dano corpo a corpo)";
      heroi.agiu = true;
      trabalho.log.push(`🧪 ${heroi.nome} usa ${item?.nome ?? "a poção"}: ${condicao}.`);
      const resultadosPocao = item
        ? dispararVinculos(trabalho, item.nome, vinculosDoItem(item), alvo, {
            gatilhos: ["uso"],
            usuario: heroi,
          })
        : [];
      if (resultadosPocao.length === 0)
        aplicarEfeito(trabalho, alvo, condicao, { silencioso: true });
      setOcupado(true);
      await apresentar({
        atacante: heroi, alvo, titulo: item?.nome ?? "Poção", golpe: "magia",
        resultado: {
          tipo: "condicao",
          texto:
            resultadosPocao.map((r) => r.texto).filter(Boolean).join(" · ") ||
            `🧪 ${condicao.split(" (")[0]}`,
          reacaoAlvo: "idle",
        },
      });
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "habilidade") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      const hab = heroi.habilidades.find((h) => h.id === p.habilidadeId);
      if (!hab) return;
      const custoHab = custoPmComEfeitos(heroi, hab.custoPm);
      heroi.pm = Math.max(0, heroi.pm - custoHab);
      // Fúria é ação livre no livro; o resto gasta a ação padrão.
      if (!/furia/i.test(hab.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
        heroi.agiu = true;
      trabalho.log.push(`✨ ${heroi.nome} usa ${hab.nome}${custoHab ? ` (−${custoHab} PM${custoHab !== hab.custoPm ? ", com efeito que encarece" : ""})` : ""} em ${alvo.nome}.`);
      // Habilidade especial: cut-in + flash. Vale para especial marcada
      // pelo mestre e para habilidade com custo em PM do principal/aliado.
      let habilidadeErrouCorpoACorpo = false;
      const cenaHab: CenaAcao = {
        atacante: heroi, alvo, titulo: hab.nome,
        especial: hab.especial || hab.custoPm > 0,
        cutinImagem: hab.cutin || undefined,
        golpe: hab.alcance > 1 || armaMagica(hab.nome) ? "magia" : "corte",
      };
      // Efeitos ligados à habilidade/magia: disparam sozinhos quando o
      // gatilho cumpre (uso, acerto, crítico), com resistência/CD/
      // duração do vínculo — buff em si/aliados, condição no alvo.
      const vinculosHab = vinculosDaHabilidade(hab);
      const dispararHab = (
        gatilhos: ("uso" | "acerto")[],
        critico = false,
        somenteAlvos?: ("si" | "aliados")[],
      ) =>
        dispararVinculos(trabalho, hab.nome, vinculosHab, alvo, {
          gatilhos,
          critico,
          usuario: heroi,
          somenteAlvos,
        })
          .map((r) => r.texto)
          .filter(Boolean);
      if (hab.efeito === "cura") {
        const [qtd, faces, bonus] = hab.dano;
        const rolagem = rolarDados(qtd, faces);
        const total = rolagem.soma + bonus;
        trabalho.log.push(linhaDado(`${qtd}d${faces} (${hab.nome})`, rolagem.dados, bonus, total));
        const rCura = aplicarCura(alvo, total);
        trabalho.log.push(`✚ ${alvo.nome} recupera ${total} PV (${alvo.pv}/${alvo.pvMax})${rCura.acordou ? " — recobra a consciência, de volta à luta!" : rCura.estabilizou ? " — estabilizado, para de sangrar." : ""}`);
        const textosEfeito = dispararHab(["uso"]);
        cenaHab.dadosDano = [{ rotulo: `${qtd}d${faces}`, dados: rolagem.dados, faces, total }];
        cenaHab.resultado = {
          tipo: "cura",
          texto: `+${total} PV${textosEfeito.length ? ` · ${textosEfeito.join(" · ")}` : ""}`,
        };
      } else if (hab.efeito === "buff" || hab.efeito === "texto") {
        const textosEfeito = dispararHab(["uso"]);
        if (textosEfeito.length === 0 && hab.efeito === "buff") {
          // Legado sem vínculo reconhecido: condição/bônus de Defesa direto.
          if (hab.bonusDefesa) alvo.defesa += hab.bonusDefesa;
          const condicao = hab.condicao || hab.nome;
          aplicarEfeito(trabalho, alvo, condicao, { silencioso: true });
          trabalho.log.push(`🛡️ ${alvo.nome}: ${condicao}${hab.bonusDefesa ? ` (Defesa ${alvo.defesa})` : ""}.`);
          textosEfeito.push(`🛡️ ${condicao}`);
        }
        cenaHab.resultado = {
          tipo: "condicao",
          texto: textosEfeito.join(" · ") || `✨ ${hab.nome}!`,
          reacaoAlvo: "idle",
        };
      } else {
        // ataque ou condição: 1d20 contra a Defesa, como no original
        const tHab = terreno(trabalho);
        const defesa = defesaEfetiva(tHab, alvo, { alcance: hab.alcance });
        const dado = rolarDados(1, 20);
        const total = dado.soma + hab.ataque;
        trabalho.log.push(`${linhaDado(`1d20 (${hab.nome})`, dado.dados, hab.ataque, total)} vs Defesa ${defesa}`);
        cenaHab.dado = {
          valor: dado.soma, bonus: hab.ataque, total, contra: `vs Defesa ${defesa}`,
          critico: dado.soma === 20, falha: dado.soma === 1, rotulo: hab.nome,
        };
        if (dado.soma === 1 || total < defesa) {
          if (hab.alcance === 1) habilidadeErrouCorpoACorpo = true;
          trabalho.log.push(`${hab.nome} não atinge ${alvo.nome}.`);
          // Errou o alvo, mas vínculo em si/aliados ainda entra.
          const textosEfeito = dispararHab(["uso"], false, ["si", "aliados"]);
          cenaHab.resultado =
            dado.soma !== 1 && total >= defesa - 3
              ? { tipo: "defendeu", texto: `🛡️ Defendeu!${textosEfeito.length ? ` · ${textosEfeito.join(" · ")}` : ""}` }
              : { tipo: "esquivou", texto: `💨 Esquivou!${textosEfeito.length ? ` · ${textosEfeito.join(" · ")}` : ""}` };
        } else {
          const [qtd, faces, bonus] = hab.dano;
          if (qtd > 0) {
            const rolagem = rolarDados(qtd, faces);
            const dano = Math.max(0, rolagem.soma + bonus);
            trabalho.log.push(linhaDado(`${qtd}d${faces} (Dano)`, rolagem.dados, bonus, dano));
            aplicarDano(trabalho, alvo, dano, { naoLetal: trabalho.naoLetal });
            trabalho.log.push(`${alvo.nome} sofre −${dano} PV (${alvo.pv}/${alvo.pvMax})${alvo.vital === "sangrando" ? " — caiu inconsciente e sangrando! 🩸" : alvo.vital === "morto" ? " — morreu! 💀" : alvo.vital === "fora" ? " — fora de combate!" : ""}.`);
            cenaHab.dadosDano = [{ rotulo: `${qtd}d${faces}`, dados: rolagem.dados, faces, total: dano }];
            cenaHab.resultado = { tipo: "dano", texto: `−${dano} PV`, critico: dado.soma === 20 };
          }
          // Acertou: os efeitos ligados entram (resistência pode evitar).
          const textosEfeito = dispararHab(["acerto", "uso"], dado.soma === 20);
          if (textosEfeito.length > 0) {
            if (!cenaHab.resultado)
              cenaHab.resultado = { tipo: "condicao", texto: textosEfeito.join(" · ") };
            else if (cenaHab.resultado.tipo === "dano")
              cenaHab.resultado.texto += ` · ${textosEfeito.join(" · ")}`;
          }
          if (!cenaHab.resultado) cenaHab.resultado = { tipo: "condicao", texto: `✨ ${hab.nome}!` };
        }
      }
      verificarFim(trabalho);
      setOcupado(true);
      await apresentar(cenaHab);
      if (habilidadeErrouCorpoACorpo)
        await processarContraAtaques(trabalho, heroi, [alvo], "erro");
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "item") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      const item = trabalho.itens.find((i) => i.id === p.itemId);
      if (!item) return;
      item.quantidade = Math.max(0, item.quantidade - 1);
      heroi.agiu = true;
      const [qtd, faces, bonus] = item.dados;
      const rolagem = rolarDados(qtd, faces);
      const dano = Math.max(0, rolagem.soma + bonus);
      trabalho.log.push(`🎒 ${heroi.nome} usa ${item.nome} em ${alvo.nome}.`);
      trabalho.log.push(linhaDado(`${qtd}d${faces} (${item.nome})`, rolagem.dados, bonus, dano));
      aplicarDano(trabalho, alvo, dano, { naoLetal: trabalho.naoLetal });
      trabalho.log.push(`${alvo.nome} sofre −${dano} PV (${alvo.pv}/${alvo.pvMax})${alvo.vital === "sangrando" ? " — caiu inconsciente e sangrando! 🩸" : alvo.vital === "morto" ? " — morreu! 💀" : alvo.vital === "fora" ? " — fora de combate!" : ""}.`);
      // Efeitos ligados ao item (veneno, fogo, condição declarada).
      const textosItem = dispararVinculos(trabalho, item.nome, vinculosDoItem(item), alvo, {
        gatilhos: ["uso", "acerto"],
        usuario: heroi,
      })
        .map((r) => r.texto)
        .filter(Boolean);
      verificarFim(trabalho);
      setOcupado(true);
      await apresentar({
        atacante: heroi, alvo, titulo: item.nome, golpe: "projetil",
        dadosDano: [{ rotulo: `${qtd}d${faces}`, dados: rolagem.dados, faces, total: dano }],
        resultado: {
          tipo: "dano",
          texto: `−${dano} PV${textosItem.length ? ` · ${textosItem.join(" · ")}` : ""}`,
        },
      });
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "ajuda") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      setOcupado(true);
      if (p.acao === "primeiros-socorros") {
        await executarPrimeirosSocorros(trabalho, heroi, alvo);
      } else if (p.acao === "levantar") {
        // Levantar-se é ação de movimento; ajudar o aliado consciente caído
        // a ficar de pé custa a ação de movimento de quem ajuda.
        alvo.condicoes = alvo.condicoes.filter((c) => c !== "Caído");
        heroi.moveu = true;
        trabalho.log.push(
          alvo.id === heroi.id
            ? `🧍 ${heroi.nome} se levanta (ação de movimento).`
            : `🧍 ${heroi.nome} ajuda ${alvo.nome} a se levantar (ação de movimento).`,
        );
        await apresentar({
          atacante: heroi, alvo, titulo: "Levantar", golpe: "nenhum",
          resultado: { tipo: "cura", texto: "🧍 De pé!", reacaoAlvo: "idle" },
        });
        setModo(heroi.agiu ? "mover" : "atacar");
      } else if (p.acao === "tratamento") {
        // Tratamento (só treinado, ação completa): Cura contra a CD do
        // veneno/doença; sucesso dá +5 no próximo Fortitude do aliado.
        const efeito = efeitoContinuo(alvo);
        const cd = efeito?.cd ?? 15;
        const { bonus, semMaleta } = bonusCuraEfetivo(trabalho, heroi, {
          emSiMesmo: alvo.id === heroi.id,
        });
        const dado = rolarDados(1, 20);
        const total = dado.soma + bonus;
        const passou = dado.soma === 20 || (dado.soma > 1 && total >= cd);
        trabalho.log.push(
          `${linhaDado(`1d20 (Cura de ${heroi.nome} — Tratamento)`, dado.dados, bonus, total)} vs CD ${cd}${semMaleta ? " (−5 sem maleta de medicamentos)" : ""}${alvo.id === heroi.id ? " (−5 em si mesmo)" : ""}`,
        );
        heroi.agiu = true;
        heroi.moveu = true;
        if (passou) {
          alvo.tratamentoBonusFort = 5;
          if (!alvo.condicoes.includes("Tratamento (+5 Fortitude)"))
            alvo.condicoes.push("Tratamento (+5 Fortitude)");
          trabalho.log.push(
            `✚ ${heroi.nome} trata ${efeito?.nome ?? "o efeito"} de ${alvo.nome}: +5 no próximo teste de Fortitude dele.`,
          );
        } else {
          trabalho.log.push(
            `${heroi.nome} tenta tratar ${efeito?.nome ?? "o efeito"} de ${alvo.nome}, mas não consegue (${total} < ${cd}).`,
          );
        }
        await apresentar({
          atacante: heroi, alvo, titulo: "Tratamento", golpe: "magia",
          dado: {
            valor: dado.soma, bonus, total, contra: `vs CD ${cd}`,
            critico: dado.soma === 20, falha: dado.soma === 1,
            rotulo: `Cura de ${heroi.nome}`,
          },
          resultado: passou
            ? { tipo: "cura", texto: "✚ +5 no próximo Fortitude", reacaoAlvo: "idle" }
            : { tipo: "condicao", texto: "Tratamento falhou", reacaoAlvo: "idle" },
        });
      } else {
        // Soltar o aliado carregado/protegido (ação de movimento).
        alvo.carregadoPorId = null;
        heroi.moveu = true;
        trabalho.log.push(`🛡️ ${heroi.nome} deixa ${alvo.nome} protegido no chão, sem carregar mais.`);
        await apresentar({
          atacante: heroi, alvo, titulo: "Proteger aliado", golpe: "nenhum",
          resultado: { tipo: "condicao", texto: "🛡️ Protegido no chão", reacaoAlvo: "idle" },
        });
      }
      verificarFim(trabalho);
      setOcupado(false);
      salvar(trabalho);
      return;
    }

    if (p.tipo === "arrastar") {
      const alvo = trabalho.combatentes.find((c) => c.id === p.alvoId) as Combatente;
      setOcupado(true);
      alvo.carregadoPorId = heroi.id;
      trabalho.log.push(
        `🛡️ ${heroi.nome} arrasta ${alvo.nome} inconsciente para ${posicaoTexto(p.x, p.y)} (ação completa, metade do deslocamento — regra da casa), protegendo o aliado.`,
      );
      await moverComAnimacao(trabalho, heroi, p.passos, 240, {
        aoSairAdjacencia: aoSairAdjacenciaDe(trabalho, heroi),
      });
      heroi.moveu = true;
      heroi.agiu = true;
      if (heroi.pv <= 0) verificarFim(trabalho);
      setModo("mover");
      setOcupado(false);
      salvar(trabalho);
      return;
    }
  }

  // Esperar (FFT adaptado): encerra o turno pedindo a direção final —
  // quatro setas sobre a unidade; o sprite vira para o lado escolhido.
  // É só visual/posicionamento narrativo: nenhum bônus é inventado.
  function fimDoTurno() {
    if (!estado || !vezDoHeroi || ocupado || !daVez) return;
    setPendente(null);
    setSubmenu(null);
    setDesfazerMov(null);
    setEsperandoDirecao(true);
    setMensagem(`${daVez.nome} espera — escolha para onde ele olha (setas sobre a unidade).`);
    if (!zoomTudo) centralizar(daVez);
  }

  async function confirmarDirecao(direcao: Direcao4) {
    if (!estado || !daVez || ocupado) return;
    definirDirecao(daVez.id, direcao);
    setEsperandoDirecao(false);
    setMensagem("");
    const trabalho = clonar(estado);
    const quem = trabalho.combatentes.find((c) => c.id === daVez.id);
    if (quem) {
      quem.direcao = direcao;
      trabalho.log.push(`🧭 ${quem.nome} espera, olhando para o ${DIRECAO_ROTULO[direcao]}.`);
    }
    setOcupado(true);
    await avancarApresentando(trabalho);
    setOcupado(false);
    salvar(trabalho);
  }

  // Desfaz o último movimento do turno (antes de agir): volta à casa de
  // origem e recupera a ação de movimento.
  function desfazerMovimento() {
    if (!estado || !desfazerMov || ocupado || !vezDoHeroi || !daVez) return;
    if (daVez.id !== desfazerMov.id || daVez.agiu) { setDesfazerMov(null); return; }
    const trabalho = clonar(estado);
    const quem = trabalho.combatentes.find((c) => c.id === desfazerMov.id);
    if (!quem) return;
    quem.x = desfazerMov.x;
    quem.y = desfazerMov.y;
    quem.moveu = false;
    // Desfazer o movimento desfaz também a virada dele: volta a olhar
    // para onde olhava antes de andar (e trava aí de novo).
    quem.direcao = desfazerMov.direcao;
    definirDirecao(quem.id, desfazerMov.direcao);
    trabalho.log.push(`↩️ ${quem.nome} desfaz o movimento e volta para ${posicaoTexto(quem.x, quem.y)}.`);
    setDesfazerMov(null);
    setPendente(null);
    setModo("mover");
    setCasaFoco({ x: quem.x, y: quem.y });
    salvar(trabalho);
  }

  // Cancelar volta exatamente um passo: prévia -> seleção de alvo ->
  // submenu -> menu de comandos -> cursor livre.
  function cancelarUmPasso() {
    if (ofertaContra) { responderContraAtaque(false); return; }
    if (descansoAberto) { setDescansoAberto(false); return; }
    if (descansoTelaAberta) return;
    if (fichaAberta) { setFichaAberta(false); return; }
    if (mapaAberto) { setMapaAberto(false); return; }
    if (esperandoDirecao) { setEsperandoDirecao(false); setMensagem(""); return; }
    if (pendente) { setPendente(null); return; }
    if (submenu === "habilidades" || submenu === "bolsa" || submenu === "ajuda") { setSubmenu("agir"); return; }
    if (submenu === "agir") { setSubmenu(null); return; }
    if (golpeArmado) { setGolpeArmado(false); setMensagem("Golpe Relâmpago desarmado."); return; }
    setMensagem("");
  }

  // Apagar as chamas do personagem do jogador Queimando 🔥: ação de
  // movimento, Reflexos CD 15 — sucesso encerra, falha continua queimando.
  async function apagarChamasJogador() {
    if (!estado || !daVez || ocupado || !vezDoHeroi) return;
    if (!estaQueimando(daVez)) return;
    if (daVez.moveu) {
      setMensagem(`Apagar as chamas custa a ação de movimento — ${daVez.nome} já se moveu neste turno.`);
      return;
    }
    const trabalho = clonar(estado);
    const heroi = trabalho.combatentes.find((c) => c.id === daVez.id) as Combatente;
    setSubmenu(null);
    setPendente(null);
    setDesfazerMov(null);
    setOcupado(true);
    await executarApagarChamas(trabalho, heroi);
    setModo(heroi.agiu ? "mover" : "atacar");
    setOcupado(false);
    salvar(trabalho);
  }

  async function ativarArmadura() {
    if (!estado || !daVez || ocupado) return;
    const hab = daVez.habilidades.find((h) => h.id === "armadura-allihanna");
    const nome = hab?.nome ?? "Armadura de Allihanna";
    const custo = hab?.custoPm ?? 1;
    const bonus = hab?.bonusDefesa || 2;
    if (daVez.condicoes.some((c) => c.startsWith(nome))) {
      setMensagem(`${nome} já está ativa até o fim da cena.`);
      return;
    }
    if (daVez.moveu) {
      setMensagem(`${nome} custa a ação de movimento — ${daVez.nome} já se moveu.`);
      return;
    }
    if (daVez.pm < custo) {
      setMensagem(`${daVez.nome} não tem PM para ${nome}.`);
      return;
    }
    const trabalho = clonar(estado);
    const heroi = trabalho.combatentes.find((c) => c.id === daVez.id) as Combatente;
    heroi.pm -= custo;
    heroi.moveu = true;
    heroi.defesa += bonus;
    heroi.condicoes.push(`${nome} (+${bonus} Def)`);
    trabalho.log.push(`🌿 ${heroi.nome} invoca ${nome} (−${custo} PM): Defesa sobe para ${heroi.defesa} até o fim da cena.`);
    setModo("atacar");
    setOcupado(true);
    await apresentar({
      atacante: heroi, alvo: heroi, titulo: nome, especial: true,
      cutinImagem: hab?.cutin || undefined, golpe: "magia",
      resultado: { tipo: "condicao", texto: `🛡️ ${nome} (+${bonus} Def)`, reacaoAlvo: "idle" },
    });
    setOcupado(false);
    salvar(trabalho);
  }

  // Rolar livre e descanso (menu do original): rolar só registra o dado;
  // descanso só fora de combate, restaurando herói e aliados.
  async function rolarLivre() {
    if (!estado || ocupado) return;
    const trabalho = clonar(estado);
    const dado = rolarDados(1, 20);
    trabalho.log.push(linhaDado("1d20 (Rolagem livre)", dado.dados, 0, dado.soma));
    const quem = trabalho.combatentes.find((c) => c.id === (daVez?.id ?? selecionadoId)) ?? trabalho.combatentes[0];
    if (quem) {
      setOcupado(true);
      await apresentar({
        atacante: quem, titulo: "Rolagem livre", golpe: "nenhum",
        dado: {
          valor: dado.soma, bonus: 0, total: dado.soma, contra: "",
          critico: dado.soma === 20, falha: dado.soma === 1, rotulo: "Rolagem livre",
        },
      });
      setOcupado(false);
    }
    salvar(trabalho);
  }

  // Descanso: noite de pelo menos 8h, SÓ fora de combate. Recupera PV e
  // PM conforme nível e condição do lugar (ruim metade do nível, normal o
  // nível, confortável o dobro, luxuosa o triplo), até o máximo de cada
  // um. Cuidados Prolongados opcionais: cuidador treinado em Cura gasta
  // 1h, testa Cura CD 15 por paciente (até o nível dele em pessoas) e quem
  // passar recupera +1 PV por nível a mais nesse dia. Interrompido
  // (menos de 8h) não recupera nada. O resultado fica em ultimoDescanso
  // para o mestre ler em batalhaEstado e atualizar o Painel.
  function prepararDescanso(): boolean {
    if (!estado || ocupado) return false;
    const permissao = permissaoDescanso(estado);
    if (!foraDeCombateDescanso(estado)) {
      setMensagem(permissao.motivo);
      return false;
    }
    // Fora de combate sem local do mestre e sem item de dormir: descanso
    // travado. A folha só abre para socorrer aliado caído (sem dormir);
    // sem caído, só a explicação.
    const temCaido = estado.combatentes.some(
      (c) => (c.lado === "heroi" || c.lado === "aliado") && estaCaidoInconsciente(c),
    );
    if (!permissao.liberado && !temCaido) {
      setMensagem(`🔒 ${permissao.motivo}`);
      return false;
    }
    setDescansoCondicaoSel(condicaoPadraoDescanso(estado));
    setDescansoInterrompido(false);
    const grupo = estado.combatentes.filter((c) => c.lado === "heroi" || c.lado === "aliado");
    const cuidador =
      grupo.find((c) => c.pv > 0 && curaTreinada(c)) ?? grupo.find((c) => c.pv > 0);
    setCuidadorId(cuidador?.id ?? "");
    setPacientesIds(
      grupo.filter((c) => c.vital !== "morto" && (c.pv < c.pvMax || c.pm < c.pmMax)).map((c) => c.id),
    );
    setCuidadosAtivos(false);
    setFimVisto(true);
    return true;
  }

  // Botão Descanso: abre a TELA animada (fogueira/mesa/camas conforme
  // a cena, presentes descansando/cozinhando/conversando). Cuidados,
  // interrupção e socorro continuam na folha de opções.
  function abrirDescanso() {
    if (!prepararDescanso()) return;
    setDescansoFase("cena");
    setDescansoAberto(false);
    setDescansoTelaAberta(true);
  }

  function abrirOpcoesDescanso() {
    setDescansoTelaAberta(false);
    setDescansoAberto(true);
  }

  // Encerrar descanso: fecha a tela; se o mestre declarou a cena,
  // grava ativa=false + log para ele ler em batalhaResumo e seguir o
  // chat. Sem cena declarada (pós-combate), só fecha.
  function encerrarDescanso() {
    setDescansoTelaAberta(false);
    setDescansoAberto(false);
    setFimVisto(true);
    if (!estado?.descansoCena?.ativa) return;
    const trabalho = clonar(estado);
    if (trabalho.descansoCena) trabalho.descansoCena.ativa = false;
    trabalho.log.push("🌅 Descanso encerrado — o grupo segue a história.");
    salvar(trabalho);
  }

  async function descansar() {
    if (!estado || ocupado || !foraDeCombateDescanso(estado)) return;
    const permissao = permissaoDescanso(estado);
    if (!permissao.liberado) {
      setMensagem(`🔒 ${permissao.motivo}`);
      return;
    }
    const trabalho = clonar(estado);
    normalizarVitais(trabalho);
    const condicao = descansoCondicaoSel;
    const grupo = trabalho.combatentes.filter((c) => c.lado === "heroi" || c.lado === "aliado");
    const cuidador = trabalho.combatentes.find((c) => c.id === cuidadorId);
    const usarCuidados =
      cuidadosAtivos && !descansoInterrompido && !!cuidador && cuidador.pv > 0 && curaTreinada(cuidador);
    const pacientes = usarCuidados
      ? grupo.filter((c) => pacientesIds.includes(c.id) && c.vital !== "morto").slice(0, cuidador.nivel)
      : [];
    const extraPorPaciente = new Map<string, number>();
    setOcupado(true);
    if (usarCuidados && cuidador) {
      trabalho.log.push(
        `✚ Cuidados Prolongados: ${cuidador.nome} trata ${pacientes.length} pessoa(s) por 1h (Cura CD 15, até ${cuidador.nivel} pelo nível dele).`,
      );
      for (const paciente of pacientes) {
        const { bonus, semMaleta } = bonusCuraEfetivo(trabalho, cuidador, {
          emSiMesmo: paciente.id === cuidador.id,
        });
        const dado = rolarDados(1, 20);
        const total = dado.soma + bonus;
        const passou = dado.soma === 20 || (dado.soma > 1 && total >= 15);
        trabalho.log.push(
          `${linhaDado(`1d20 (Cura de ${cuidador.nome} — Cuidados Prolongados em ${paciente.nome})`, dado.dados, bonus, total)} vs CD 15${semMaleta ? " (−5 sem maleta de medicamentos)" : ""}${paciente.id === cuidador.id ? " (−5 em si mesmo)" : ""}`,
        );
        if (passou) {
          extraPorPaciente.set(paciente.id, paciente.nivel);
          trabalho.log.push(
            `✚ ${paciente.nome} recebe os cuidados: +${paciente.nivel} PV de recuperação a mais nesse dia (+1 por nível).`,
          );
        } else {
          trabalho.log.push(`Cuidados em ${paciente.nome} não surtem efeito extra (${total} < 15).`);
        }
        await apresentar({
          atacante: cuidador, alvo: paciente, titulo: "Cuidados Prolongados", golpe: "magia",
          dado: {
            valor: dado.soma, bonus, total, contra: "vs CD 15",
            critico: dado.soma === 20, falha: dado.soma === 1,
            rotulo: `Cura de ${cuidador.nome}`,
          },
          resultado: passou
            ? { tipo: "cura", texto: `✚ +${paciente.nivel} PV no descanso`, reacaoAlvo: "idle" }
            : { tipo: "condicao", texto: "Sem efeito extra", reacaoAlvo: "idle" },
        });
      }
    }
    const resultados: NonNullable<Estado["ultimoDescanso"]>["resultados"] = [];
    const ondeDormiu = permissao.local
      ? `em ${permissao.local}`
      : `com ${permissao.item?.nome ?? "item de dormir"} (reutilizável, não consumido)`;
    trabalho.log.push(
      descansoInterrompido
        ? `💤 Descanso interrompido ${ondeDormiu} (menos de 8h de sono, condição ${DESCANSO_NOMES[condicao].toLowerCase()}): ninguém recupera PV nem PM.`
        : `💤 Descanso de 8h ${ondeDormiu}, condição ${DESCANSO_NOMES[condicao].toLowerCase()}: recuperação por nível de cada um.`,
    );
    for (const c of grupo) {
      const pvAntes = c.pv;
      const pmAntes = c.pm;
      if (c.vital === "morto") {
        trabalho.log.push(`💀 ${c.nome} está morto — descanso não traz de volta.`);
        resultados.push({
          id: c.id, nome: c.nome, pvAntes, pvDepois: c.pv,
          pmAntes, pmDepois: c.pm, recuperacao: 0, cuidadosExtra: 0,
        });
        continue;
      }
      const base = descansoInterrompido ? 0 : recuperacaoDescanso(c.nivel, condicao);
      const extra = extraPorPaciente.get(c.id) ?? 0;
      if (base + extra > 0) aplicarCura(c, base + extra);
      c.pm = Math.min(c.pmMax, c.pm + base);
      if (c.pv > 0) c.condicoes = c.condicoes.filter((q) => q !== "Caído");
      resultados.push({
        id: c.id, nome: c.nome, pvAntes, pvDepois: c.pv,
        pmAntes, pmDepois: c.pm, recuperacao: base, cuidadosExtra: extra,
      });
      trabalho.log.push(
        `💤 ${c.nome} (nível ${c.nivel}): PV ${pvAntes} → ${c.pv}/${c.pvMax} · PM ${pmAntes} → ${c.pm}/${c.pmMax}` +
          `${base ? ` (recuperação ${base}${extra ? ` + ${extra} de cuidados` : ""})` : ""}` +
          `${pvAntes <= 0 && c.pv > 0 ? " — acordou!" : pvAntes <= 0 && c.vital === "estabilizado" ? " — estabilizado, segue inconsciente." : pvAntes <= 0 && c.vital === "sangrando" ? " — segue sangrando! Socorra antes de dormir de novo." : ""}`,
      );
    }
    trabalho.descansoCondicao = condicao;
    trabalho.ultimoDescanso = {
      condicao,
      interrompido: descansoInterrompido,
      cuidadosProlongados: usarCuidados,
      cuidadorNome: usarCuidados && cuidador ? cuidador.nome : "",
      local: permissao.local,
      item: permissao.local ? "" : permissao.item?.nome ?? "",
      quando: new Date().toISOString(),
      resultados,
    };
    setDescansoAberto(false);
    setDescansoFase("resultado");
    setDescansoTelaAberta(true);
    setOcupado(false);
    setMensagem(
      descansoInterrompido
        ? "Descanso interrompido: sem recuperação. O mestre lê o resultado no estado."
        : `Descanso ${DESCANSO_NOMES[condicao].toLowerCase()} concluído — PV/PM atualizados, resultado guardado para o mestre.`,
    );
    salvar(trabalho);
  }

  // Socorro fora de combate (antes do descanso): quem está de pé estabiliza
  // ou cura o aliado caído, com as mesmas regras do menu Ajuda.
  async function socorrerForaDeCombate(alvoId: string, acao: "primeiros-socorros" | string) {
    if (!estado || ocupado || !foraDeCombateDescanso(estado)) return;
    const trabalho = clonar(estado);
    normalizarVitais(trabalho);
    const alvo = trabalho.combatentes.find((c) => c.id === alvoId);
    const ajudantes = trabalho.combatentes
      .filter((c) => (c.lado === "heroi" || c.lado === "aliado") && c.pv > 0 && c.id !== alvoId)
      .sort((a, b) => bonusCura(b) - bonusCura(a));
    const ajudante = ajudantes[0];
    if (!alvo || !ajudante) {
      setMensagem("Ninguém de pé para socorrer o aliado caído.");
      return;
    }
    setOcupado(true);
    if (acao === "primeiros-socorros") {
      await executarPrimeirosSocorros(trabalho, ajudante, alvo);
    } else {
      const item = trabalho.itens.find((i) => i.id === acao && i.efeito === "cura" && i.quantidade > 0);
      if (!item) {
        setOcupado(false);
        return;
      }
      await executarItemCura(trabalho, ajudante, alvo, item);
    }
    setOcupado(false);
    salvar(trabalho);
  }

  // Menu Mapa: trocar cenário/tamanho só fora de combate (trava durante a
  // luta; nunca redimensiona no meio do combate). "Automático" omite a
  // grade e o campo escolhe o tamanho variado pela cena/cenário,
  // participantes, alcance e deslocamento — até 100×100, sem forçar o
  // máximo; preset Pequeno/Médio/Grande/Enorme é tamanho explícito.
  // -----------------------------------------------------------------------
  // Masmorra procedural: gerar, interagir com porta/baú, procurar e
  // aliados seguindo o principal na exploração livre.
  // -----------------------------------------------------------------------
  async function seguirGrupoExploracao(trabalho: Estado, principal: Combatente) {
    if (!trabalho.aliadosAutocontrole) return;
    for (const aliado of trabalho.combatentes) {
      if (aliado.lado !== "aliado" || aliado.pv <= 0) continue;
      if (aliado.situacao !== "presente" || estaCaidoInconsciente(aliado)) continue;
      const passos = planoSeguirGrupo(trabalho, aliado, principal);
      if (passos.length > 1) {
        await moverComAnimacao(trabalho, aliado, passos, 170);
        aliado.moveu = false;
        aliado.agiu = false;
      }
    }
  }

  async function gerarMasmorraUI() {
    if (ocupado) return;
    if (estado && !estado.encerrado && !confirmarGerarMasmorra) {
      setConfirmarGerarMasmorra(true);
      return;
    }
    setConfirmarGerarMasmorra(false);
    setOcupado(true);
    try {
      const resposta = await api.gerarMasmorra({
        tamanho: masmorraTamanhoSel as "pequena" | "media" | "grande" | "enorme",
        tema: masmorraTemaSel as "cripta" | "caverna" | "ruinas" | "templo",
        nivel: Math.max(1, Math.min(20, masmorraNivelSel || 1)),
      });
      if (!resposta.ok || !resposta.estado) {
        setMensagem(resposta.motivo || "Não consegui gerar a masmorra.");
        return;
      }
      turnoInimigoRef.current = "";
      ultimaChaveTurno.current = "";
      setFimVisto(false);
      setInteracao(null);
      setMasmorraAberta(false);
      adotar(resposta.estado);
      setMensagem(
        `🗝️ ${resposta.estado.cena} — explore: o resto está oculto atrás das portas.`,
      );
    } catch {
      setErroSalvar("Não consegui gerar a masmorra.");
    } finally {
      setOcupado(false);
    }
  }

  /** Custa a ação padrão em combate; na exploração o tempo só passa. */
  function gastarAcaoInteracao(trabalho: Estado, quem: Combatente): boolean {
    if (explorandoMasmorra(trabalho)) {
      quem.agiu = true;
      return true;
    }
    if (quem.agiu) {
      setMensagem(`${quem.nome} já usou a ação padrão neste turno.`);
      return false;
    }
    quem.agiu = true;
    return true;
  }

  async function apresentarTesteMasmorra(
    quem: Combatente, titulo: string, rotulo: string,
    dado: number, bonus: number, cd: number, sucesso: boolean,
    textoSucesso: string, textoFalha: string,
  ) {
    await apresentar({
      atacante: quem, alvo: quem, titulo, golpe: "nenhum",
      dado: {
        valor: dado, bonus, total: dado + bonus, contra: `vs CD ${cd}`,
        critico: dado === 20, falha: dado === 1, rotulo,
      },
      resultado: {
        tipo: sucesso ? "condicao" : "defendeu",
        texto: sucesso ? textoSucesso : textoFalha,
        reacaoAlvo: "idle",
      },
    });
  }

  async function executarInteracao(
    acao: "abrir" | "destrancar" | "arrombar" | "chave" | "desarmar" | "procurar",
  ) {
    if (!estado || !interacao || !daVez || ocupado || estado.encerrado) return;
    if (!vezDoHeroi || !selecionadoEhDaVez) return;
    const trabalho = clonar(estado);
    const quem = trabalho.combatentes.find((c) => c.id === daVez.id) as Combatente;
    const porta = interacao.tipo === "porta"
      ? trabalho.masmorra?.portas.find((p) => p.id === interacao.id)
      : undefined;
    const bau = interacao.tipo === "bau"
      ? trabalho.masmorra?.baus.find((b) => b.id === interacao.id)
      : undefined;
    if (!porta && !bau) { setInteracao(null); return; }
    const alvoX = (porta ?? bau)?.x ?? quem.x;
    const alvoY = (porta ?? bau)?.y ?? quem.y;
    if (distanciaAteCasa(quem, alvoX, alvoY) > 1) {
      setMensagem("Chegue adjacente para interagir.");
      setInteracao(null);
      return;
    }
    if (!gastarAcaoInteracao(trabalho, quem)) return;
    virarLocal(quem, alvoX, alvoY);
    setOcupado(true);
    try {
      if (acao === "procurar") {
        const resultado = procurarMasmorra(trabalho, quem);
        await apresentarTesteMasmorra(
          quem, "Procurar", `Percepção de ${quem.nome}`,
          resultado.dado, resultado.bonus, 15,
          resultado.achados.length > 0,
          resultado.achados.join(" ") || "🔎 Algo encontrado!",
          "🔎 Nada encontrado.",
        );
        setMensagem(resultado.achados.join(" ") || "🔎 Nada encontrado por perto.");
        salvar(trabalho);
        return;
      }
      const cdBase = (porta ?? bau)?.cd ?? 15;
      if (acao === "destrancar" || acao === "desarmar") {
        const bonus = bonusPericiaMasmorra(quem, "Ladinagem", quem.atributos.des);
        const dado = rolarDados(1, 20).soma;
        const total = dado + bonus;
        const sucesso = dado === 20 || (dado !== 1 && total >= cdBase);
        trabalho.log.push(
          `${linhaDado(`1d20 (Ladinagem de ${quem.nome})`, [dado], bonus, total)} vs CD ${cdBase}`,
        );
        if (sucesso && porta) porta.trancada = false;
        if (sucesso && bau && acao === "destrancar") bau.trancado = false;
        if (sucesso && bau && acao === "desarmar") {
          bau.armadilhaDesarmada = true;
          trabalho.log.push(`🪤 ${quem.nome} desarma a armadilha do baú (${bau.armadilha}).`);
        }
        if (!sucesso) {
          trabalho.log.push(
            acao === "desarmar"
              ? `🔒 ${quem.nome} não consegue desarmar a armadilha do baú.`
              : `🔒 ${quem.nome} não consegue destrancar ${porta ? "a porta" : "o baú"}.`,
          );
        }
        await apresentarTesteMasmorra(
          quem,
          acao === "desarmar" ? "Desarmar armadilha" : "Destrancar",
          `Ladinagem de ${quem.nome}`, dado, bonus, cdBase, sucesso,
          acao === "desarmar" ? "🪤 Armadilha desarmada!" : "🔓 Destrancado!",
          "🔒 Não abriu…",
        );
        setMensagem(
          sucesso
            ? acao === "desarmar"
              ? "🪤 Armadilha desarmada — pode abrir o baú."
              : "🔓 Destrancado — agora é só abrir."
            : "🔒 Não abriu. Tente de novo, arrombe ou use uma chave.",
        );
        salvar(trabalho);
        return;
      }
      if (acao === "arrombar") {
        const cd = cdBase + 2;
        const bonus = quem.atributos.for + Math.floor(quem.nivel / 2);
        const dado = rolarDados(1, 20).soma;
        const total = dado + bonus;
        const sucesso = dado === 20 || (dado !== 1 && total >= cd);
        trabalho.log.push(
          `${linhaDado(`1d20 (Força de ${quem.nome})`, [dado], bonus, total)} vs CD ${cd}`,
        );
        if (sucesso && porta) porta.trancada = false;
        if (sucesso && bau) bau.trancado = false;
        trabalho.log.push(
          sucesso
            ? `💥 ${quem.nome} arromba ${porta ? "a porta" : "o baú"} na força!`
            : `💥 ${quem.nome} força ${porta ? "a porta" : "o baú"}, mas não cede.`,
        );
        await apresentarTesteMasmorra(
          quem, "Arrombar", `Força de ${quem.nome}`,
          dado, bonus, cd, sucesso,
          porta ? "💥 Porta arrombada!" : "💥 Baú arrombado!",
          "💥 Não cedeu…",
        );
        setMensagem(
          sucesso
            ? "💥 Arrombado — agora é só abrir."
            : "💥 Não cedeu. Tente Ladinagem ou uma chave.",
        );
        salvar(trabalho);
        return;
      }
      if (acao === "chave") {
        const chaveItem = trabalho.itens.find(
          (i) => i.quantidade > 0 && /chave/i.test(i.nome),
        );
        if (!chaveItem) {
          setMensagem("Sem chave na bolsa.");
          return;
        }
        chaveItem.quantidade = Math.max(0, chaveItem.quantidade - 1);
        if (porta) porta.trancada = false;
        if (bau) bau.trancado = false;
        trabalho.log.push(
          `🗝️ ${quem.nome} usa ${chaveItem.nome} e destranca ${porta ? "a porta" : "o baú"}.`,
        );
        await apresentar({
          atacante: quem, alvo: quem, titulo: chaveItem.nome, golpe: "nenhum",
          resultado: { tipo: "condicao", texto: "🗝️ Destrancado!", reacaoAlvo: "idle" },
        });
        setMensagem("🗝️ Destrancado — agora é só abrir.");
        salvar(trabalho);
        return;
      }
      // Abrir porta/baú destrancado.
      if (porta) {
        if (porta.trancada) {
          setMensagem("🔒 Porta trancada — destranque, arrombe ou use uma chave.");
          return;
        }
        const resultado = abrirPortaMasmorra(trabalho, porta, quem);
        setInteracao(null);
        setEstado(clonar(trabalho));
        await dormir(350);
        setMensagem(
          resultado && resultado.inimigos.length > 0
            ? resultado.textos.join(" ")
            : resultado?.textos.join(" ") || "🚪 Porta aberta.",
        );
        setModo(explorandoMasmorra(trabalho) ? "mover" : "atacar");
        salvar(trabalho);
        return;
      }
      if (bau) {
        if (bau.trancado) {
          setMensagem("🔒 Baú trancado — destranque, arrombe ou use uma chave.");
          return;
        }
        const resultado = abrirBauMasmorra(trabalho, bau, quem);
        setInteracao(null);
        setEstado(clonar(trabalho));
        const primeiro = resultado.disparos[0];
        if (primeiro) {
          await apresentar({
            atacante: quem, alvo: quem,
            titulo: `Armadilha do baú — ${quem.nome}`, golpe: "magia",
            dado: primeiro.resistencia
              ? {
                  valor: primeiro.resistencia.dado,
                  bonus: primeiro.resistencia.bonus,
                  total: primeiro.resistencia.total,
                  contra: `vs CD ${primeiro.resistencia.cd}`,
                  critico: primeiro.resistencia.dado === 20,
                  falha: primeiro.resistencia.dado === 1,
                  rotulo: `${primeiro.resistencia.nome} de ${quem.nome}`,
                }
              : undefined,
            resultado: {
              tipo: primeiro.resistiu ? "defendeu" : primeiro.dano > 0 ? "dano" : "condicao",
              texto:
                resultado.disparos.map((d) => d.texto).filter(Boolean).join(" · ") ||
                "🪤 Armadilha do baú!",
              reacaoAlvo: primeiro.resistiu ? "esquiva" : "golpeado",
            },
          });
        } else {
          await apresentar({
            atacante: quem, alvo: quem, titulo: "Baú do tesouro", golpe: "nenhum",
            resultado: {
              tipo: "condicao",
              texto: `💰 ${bau.tesouro.join(", ")}`,
              reacaoAlvo: "idle",
            },
          });
        }
        verificarFim(trabalho);
        setMensagem(resultado.textos.join(" "));
        salvar(trabalho);
        return;
      }
    } finally {
      setOcupado(false);
    }
  }

  async function executarProcurar() {
    if (!estado || !daVez || ocupado || estado.encerrado) return;
    if (!vezDoHeroi || !selecionadoEhDaVez) return;
    const trabalho = clonar(estado);
    const quem = trabalho.combatentes.find((c) => c.id === daVez.id) as Combatente;
    if (!gastarAcaoInteracao(trabalho, quem)) return;
    setOcupado(true);
    try {
      const resultado = procurarMasmorra(trabalho, quem);
      await apresentarTesteMasmorra(
        quem, "Procurar", `Percepção de ${quem.nome}`,
        resultado.dado, resultado.bonus, 15,
        resultado.achados.length > 0,
        resultado.achados.join(" ") || "🔎 Algo encontrado!",
        "🔎 Nada encontrado.",
      );
      setMensagem(
        resultado.achados.join(" ") ||
          "🔎 Nada encontrado — armadilhas e portas secretas por perto seguiriam ocultas.",
      );
      salvar(trabalho);
    } finally {
      setOcupado(false);
    }
  }

  async function trocarCenario(cenario: string) {
    if (!estado || ocupado || !estado.encerrado) return;
    const preset = TAMANHOS_PRESET[tamanhoSel];
    const presentes = estado.combatentes.filter((c) => c.situacao !== "fora");
    try {
      const resposta = await api.montarCenario({
        cenario: cenario as Estado["cenario"],
        ...(preset ? { largura: preset.largura, altura: preset.altura } : {}),
        contexto: `${estado.cena} ${estado.descricao}`,
        participantes: presentes.length,
        alcanceMaximo: Math.max(
          0,
          ...presentes.flatMap((c) => [
            ...c.armas.map((a) => a.alcance),
            ...c.habilidades.map((h) => h.alcance),
          ]),
        ),
        movimentoMaximo: Math.max(0, ...presentes.map((c) => c.movimento)),
      });
      const trabalho = clonar(estado);
      trabalho.cenario = resposta.cenario;
      trabalho.luz = resposta.luz;
      trabalho.mapa = resposta.mapa;
      // Cenário novo fora de combate encerra a mecânica de masmorra.
      trabalho.masmorra = null;
      for (const c of trabalho.combatentes) {
        c.x = Math.min(c.x, resposta.mapa.largura - 1);
        c.y = Math.min(c.y, resposta.mapa.altura - 1);
      }
      trabalho.log.push(
        `🗺️ Cenário montado: ${resposta.nome} ${resposta.mapa.largura}×${resposta.mapa.altura} (${resposta.tamanho.rotulo.toLowerCase()}${resposta.tamanho.automatico ? ", automático pela cena" : ""}, ${LUZ_NOMES[resposta.luz]?.toLowerCase()}).`,
      );
      salvar(trabalho);
    } catch {
      setErroSalvar("Não consegui montar o cenário.");
    }
  }

  async function encerrar() {
    if (!confirmarEncerrar) {
      setConfirmarEncerrar(true);
      return;
    }
    setConfirmarEncerrar(false);
    try {
      await api.encerrarCombate({ resultado: estado?.encerrado ?? "" });
      setEstado(null);
      setCampoVazio(true);
      versaoRef.current = 0;
      rodadaVistaRef.current = "";
      setMensagem("");
    } catch {
      setErroSalvar("Não consegui encerrar o combate.");
    }
  }

  function trocarArma(indice: number) {
    if (!estado || !daVez || ocupado) return;
    const trabalho = clonar(estado);
    const heroi = trabalho.combatentes.find((c) => c.id === daVez.id) as Combatente;
    heroi.armaAtual = indice;
    salvar(trabalho);
  }

  async function reiniciar() {
    if (!confirmarReiniciar) {
      setConfirmarReiniciar(true);
      return;
    }
    setConfirmarReiniciar(false);
    try {
      const resposta = await api.batalhaReiniciar({});
      turnoInimigoRef.current = "";
      ultimaChaveTurno.current = "";
      setFimVisto(false);
      if (resposta.estado) {
        adotar(resposta.estado);
        setMensagem("Confronto reiniciado.");
      } else {
        // Sem confronto guardado: o campo continua vazio, aguardando a
        // próxima cena — nenhum confronto de teste é remontado.
        setEstado(null);
        setCampoVazio(true);
        versaoRef.current = 0;
        rodadaVistaRef.current = "";
      }
    } catch {
      setErroSalvar("Não consegui reiniciar o confronto.");
    }
  }

  // Configuração persistida: aliados em autocontrole do mestre (cadeado)
  // ou controlados pelo jogador na tela nos turnos deles.
  function alternarAutocontrole() {
    if (!estado || ocupado) return;
    const trabalho = clonar(estado);
    trabalho.aliadosAutocontrole = !trabalho.aliadosAutocontrole;
    trabalho.log.push(
      trabalho.aliadosAutocontrole
        ? "🤖 Autocontrole de aliados LIGADO: aliados agem pelo mestre, seguindo suas ordens do chat."
        : "🎮 Autocontrole de aliados DESLIGADO: você controla os aliados na tela nos turnos deles.",
    );
    turnoInimigoRef.current = "";
    salvar(trabalho);
  }

  function alternarNaoLetal() {
    if (!estado || ocupado) return;
    const trabalho = clonar(estado);
    trabalho.naoLetal = !trabalho.naoLetal;
    trabalho.log.push(
      trabalho.naoLetal ? "🩸 Modo não-letal ativado (−5 nos ataques)." : "⚔️ Modo letal ativado.",
    );
    salvar(trabalho);
  }

  // -------------------------------------------------------------------------
  // Renderização
  // -------------------------------------------------------------------------
  if (!estado || !selecionado || !t) {
    return (
      <OneScreen maxWidth="100%" className={`campo ${escuro ? "escuro" : ""}`}>
        <div className="hud-vazio flex flex-1 items-center justify-center p-6 text-center">
          {campoVazio && !consulta.isError ? (
            <div className="hud-fim-painel">
              <p className="hud-fim-titulo"><Icone nome="espadas-cruzadas" tamanho={30} /> Campo de Batalha — Mundo Aberto</p>
              <p className="hud-suave mt-2">
                O campo está vazio, aguardando o próximo confronto. Quando a história
                entrar em combate, o mestre monta aqui só quem estiver na cena —
                o personagem principal, os aliados e as criaturas presentes —
                no cenário do local.
              </p>
              <button
                type="button"
                className="hud-botao destaque mt-3"
                onClick={() => void consulta.refetch()}
              >
                <Icone nome="caixa-seta" tamanho={19} /> Verificar de novo
              </button>
              <button
                type="button"
                className="hud-botao mt-3"
                aria-expanded={wikiEfeitosAberta}
                aria-label="Wiki de Efeitos: consultar condições, buffs, debuffs, venenos, doenças e perigos"
                onClick={() => setWikiEfeitosAberta((v) => !v)}
              >
                <Icone nome="livro" tamanho={19} /> Wiki de Efeitos
              </button>
              <p className="hud-suave mt-3">
                🗝️ Masmorra procedural: quando o mestre montar o personagem
                principal e os aliados no campo, o botão Masmorra gera salas
                ocultas com armadilhas, monstros, baús e chefão para explorar.
              </p>
            </div>
          ) : consulta.isError ? (
            <div className="hud-fim-painel">
              <p className="hud-fim-titulo"><Icone nome="atordoado" tamanho={28} /> Não consegui carregar o campo de batalha.</p>
              <button type="button" className="hud-botao destaque mt-3" onClick={() => void consulta.refetch()}>
                <Icone nome="caixa-seta" tamanho={19} /> Tentar de novo
              </button>
            </div>
          ) : (
            <p className="hud-fim-titulo"><Icone nome="dado" tamanho={26} /> Preparando o campo de batalha…</p>
          )}
        </div>
        {wikiEfeitosAberta && (
          <WikiEfeitos estado={estado} onFechar={() => setWikiEfeitosAberta(false)} />
        )}

      </OneScreen>
    );
  }

  const larguraGrade = estado.mapa.largura * CELULA;
  const alturaGrade = estado.mapa.altura * CELULA;
  const escalaTudo =
    tamanhoMapa.w > 0
      ? Math.min(1, tamanhoMapa.w / larguraGrade, (tamanhoMapa.h || 560) / alturaGrade)
      : 1;
  // Nunca abaixo do encaixe do mapa todo (zoom mínimo), mesmo com zoom
  // guardado de uma tela maior: no máximo afastado o tabuleiro fica
  // centralizado ocupando a área útil, sem faixa nem imagem ao redor.
  const escala = Math.min(2.5, Math.max(escalaTudo, zoomTudo ? escalaTudo : zoom));
  dimensoesRef.current.gradeW = larguraGrade;
  dimensoesRef.current.gradeH = alturaGrade;
  const cameraMovendo = gestoRef.current || tweenRef.current !== 0;
  // Durante a cinematográfica a vista da cena fica segurada mesmo com
  // o tween já parado (fase do resultado): sem isto o re-render
  // devolvia o zoom escolhido e o herói saía do centro no meio do
  // ataque. O retorno ao enquadramento do jogador solta a vista.
  const vistaSegurada = cameraMovendo || cineVistaRef.current;
  if (!vistaSegurada) {
    escalaRef.current = escala;
    cameraRef.current = limitarCamera(camera.x, camera.y, escala);
  }
  const escalaVistaBruta = vistaSegurada ? escalaRef.current : escala;
  const escalaVista = Number.isFinite(escalaVistaBruta)
    ? Math.min(3, Math.max(0.02, escalaVistaBruta))
    : 1;
  const cameraVista = vistaSegurada ? cameraRef.current : limitarCamera(camera.x, camera.y, escala);
  const tilesCustom = new Map((estado.mapa.tiles ?? []).map((tl) => [chave(tl.x, tl.y), tl.tile]));
  const armaSelecionado = armaDe(selecionado);
  const alvosDoSelecionado = oponentes(estado, selecionado);
  const obstaculoProximo = (() => {
    let melhor: { rotulo: string; d: number } | null = null;
    for (const parede of estado.mapa.paredes) {
      const d = distanciaAteCasa(selecionado, parede.x, parede.y);
      if (!melhor || d < melhor.d) melhor = { rotulo: parede.rotulo ?? "Parede", d };
    }
    return melhor;
  })();

  const montadaDoPendenteArea = (() => {
    if (!pendente || pendente.tipo !== "area" || !daVez) return null;
    if (pendente.fonte === "arma") return fonteAreaDaArma(daVez, armaDe(daVez));
    if (pendente.fonte === "habilidade") {
      const hab = daVez.habilidades.find((h) => h.id === pendente.id);
      return hab ? fonteAreaDaHabilidade(daVez, hab) : null;
    }
    const item = estado.itens.find((i) => i.id === pendente.id);
    return item ? fonteAreaDoItem(daVez, item) : null;
  })();

  const textoPendente = (() => {
    if (!pendente || !daVez) return "";
    if (pendente.tipo === "mover")
      return `${daVez.nome} se move para ${posicaoTexto(pendente.x, pendente.y)} — custo ${pendente.custo} de ${movimentoEfetivo(daVez)} quadros.`;
    if (pendente.tipo === "atacar") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      if (!alvo) return "";
      const arma = armaDe(daVez);
      const precisa = Math.max(2, defesaEfetiva(t, alvo) - arma.ataque);
      return `${daVez.nome} ataca ${alvo.nome} com ${arma.nome} (+${arma.ataque}, dano ${danoTexto(arma)}${daVez.marcaAlvoId === alvo.id ? " +1d4 da Marca" : ""}) contra Defesa ${defesaEfetiva(t, alvo)} — precisa rolar ${precisa}+ no d20.${golpeArmado ? " Golpe Relâmpago armado: dois ataques (−1 PM)." : ""}`;
    }
    if (pendente.tipo === "marca") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      return `Marcar ${alvo?.nome} como presa: −1 PM e ação de movimento; +1d4 de dano contra ele. Depois ainda pode atacar.`;
    }
    if (pendente.tipo === "plantas")
      return `Controlar Plantas em ${posicaoTexto(pendente.x, pendente.y)} (raio 2, −1 PM): inimigos na área fazem Reflexos CD 14 ou ficam Enredados.`;
    if (pendente.tipo === "area" && montadaDoPendenteArea) {
      const { fonte } = montadaDoPendenteArea;
      const casas = casasDaMiraArea(estado, daVez, fonte.area, pendente);
      const atingidos = alvosNaArea(estado, daVez, fonte.area, casas, fonte.tipo);
      const cd = cdDaArea(fonte.area, fonte.cdPadrao);
      const resistencia =
        fonte.area.resistencia === "nenhuma"
          ? "sem resistência"
          : `${{ fort: "Fortitude", ref: "Reflexos", von: "Vontade" }[fonte.area.resistencia]} CD ${cd}${fonte.area.metade ? " reduz à metade" : " anula"}`;
      return `${daVez.nome} usa ${fonte.nome} — ${textoArea(fonte.area, fonte.cdPadrao).replace("💥 Área: ", "")}, mirando ${posicaoTexto(pendente.x, pendente.y)} (${resistencia}). Na área: ${atingidos.length > 0 ? atingidos.map((c) => c.nome).join(", ") : "ninguém"}.`;
    }
    if (pendente.tipo === "cura") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      const item = estado.itens.find((i) => i.id === pendente.itemId);
      const completa = !!alvo && alvo.pv <= 0 && !!item && /po[çc][ãa]o/i.test(item.nome);
      return `Usar ${item?.nome ?? "item de cura"} em ${alvo?.nome}: cura ${item ? `${item.dados[0]}d${item.dados[1]}${item.dados[2] ? `+${item.dados[2]}` : ""}` : ""} PV${completa ? " (ação completa: dar poção a inconsciente)" : " (ação padrão)"}${alvo && alvo.pv <= 0 ? ". Cura de pelo menos 1 PV estabiliza; PV positivo acorda." : "."}`;
    }
    if (pendente.tipo === "ajuda") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      if (pendente.acao === "primeiros-socorros") {
        const { bonus, semMaleta } = bonusCuraEfetivo(estado, daVez);
        return `Primeiros Socorros em ${alvo?.nome} sangrando (${alvo?.pv} PV, morre em ${alvo ? limiarMorte(alvo) : ""}): Cura ${sinal(bonus)} contra CD 15${semMaleta ? " (−5 sem maleta de medicamentos)" : ""}, ação padrão. Sucesso estabiliza.`;
      }
      if (pendente.acao === "levantar")
        return alvo?.id === daVez.id
          ? `${daVez.nome} se levanta do chão (ação de movimento).`
          : `Ajudar ${alvo?.nome} consciente e caído a se levantar (ação de movimento de ${daVez.nome}).`;
      if (pendente.acao === "tratamento") {
        const efeito = alvo ? efeitoContinuo(alvo) : null;
        const { bonus, semMaleta } = bonusCuraEfetivo(estado, daVez, { emSiMesmo: alvo?.id === daVez.id });
        return `Tratamento de ${efeito?.nome ?? "veneno/doença"} em ${alvo?.nome}: Cura ${sinal(bonus)} contra CD ${efeito?.cd ?? 15}${semMaleta ? " (−5 sem maleta)" : ""}, ação completa. Sucesso: +5 no próximo Fortitude dele.`;
      }
      return `Deixar ${alvo?.nome} protegido no chão, sem carregar mais (ação de movimento).`;
    }
    if (pendente.tipo === "arrastar") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      return `Arrastar ${alvo?.nome} inconsciente (${alvo?.pv} PV) até ${posicaoTexto(pendente.x, pendente.y)}: ação completa, metade do deslocamento (${pendente.custo} de ${Math.max(1, Math.floor(movimentoEfetivo(daVez) / 2))} quadros, regra da casa). Ele segue carregado/protegido por ${daVez.nome}.`;
    }
    if (pendente.tipo === "habilidade") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      const hab = daVez.habilidades.find((h) => h.id === pendente.habilidadeId);
      return `${daVez.nome} usa ${hab?.nome} em ${alvo?.nome}${hab?.custoPm ? ` (−${hab.custoPm} PM)` : ""}: ${hab?.descricao}`;
    }
    if (pendente.tipo === "item") {
      const alvo = estado.combatentes.find((c) => c.id === pendente.alvoId);
      const item = estado.itens.find((i) => i.id === pendente.itemId);
      return `Usar ${item?.nome} em ${alvo?.nome}: ${item?.descricao}`;
    }
    if (pendente.tipo === "area") return "Ataque em área — confira quem está na área e confirme.";
    const itemPocao = estado.itens.find((i) => i.id === pendente.itemId);
    return `Usar ${itemPocao?.nome ?? "poção"}: ${itemPocao?.descricao}`;
  })();

  // Prévia da ação pendente (antes de confirmar): quem é atingido, chance
  // de acerto em % (bônus vs Defesa no d20 do T20), dano/cura esperados com
  // o trecho da barra de PV que será perdido/recuperado, condições possíveis
  // e custo em PM. Nada é rolado aqui — é só leitura do estado.
  const previa = (() => {
    if (!pendente || !daVez) return null;
    const linhas: { rotulo: string; valor: string }[] = [];
    let titulo = "";
    let custoPm = 0;
    let barra: { alvo: Combatente; delta: number; tipo: "dano" | "cura" } | null = null;
    const alvoDe = (id: string) => estado.combatentes.find((c) => c.id === id);
    if (pendente.tipo === "mover") {
      titulo = `Mover — ${daVez.nome}`;
      linhas.push({ rotulo: "Destino", valor: posicaoTexto(pendente.x, pendente.y) });
      linhas.push({ rotulo: "Custo", valor: `${pendente.custo} de ${movimentoEfetivo(daVez)} quadros` });
      const k = chave(pendente.x, pendente.y);
      linhas.push({ rotulo: "Terreno", valor: `${t.rotuloCelula.get(k) ?? CENARIO_NOMES[estado.cenario] ?? "Casa livre"} · altura ${t.elevacao.get(k) ?? 0}h${t.perigo.has(k) ? " · ⚠️ perigo" : ""}${t.cobertura.has(k) ? " · cobertura +4 Def" : ""}` });
      const celulaDestino = estado.mapa.perigo.find((cel) => cel.x === pendente.x && cel.y === pendente.y);
      if (celulaDestino && vinculosDaCelulaPerigo(celulaDestino).length > 0)
        linhas.push({
          rotulo: "⚠️ Ao pisar/entrar",
          valor: textoVinculos(vinculosDaCelulaPerigo(celulaDestino)),
        });
      linhas.push({ rotulo: "Depois", valor: daVez.agiu ? "ação já usada — resta Esperar" : "ainda pode agir (Agir) ou desfazer o movimento" });
    } else if (pendente.tipo === "atacar") {
      const alvo = alvoDe(pendente.alvoId);
      const arma = armaDe(daVez);
      titulo = `${arma.nome} — ${daVez.nome} × ${alvo?.nome ?? ""}`;
      if (alvo) {
        const altura = (t.elevacao.get(chave(daVez.x, daVez.y)) ?? 0) > (t.elevacao.get(chave(alvo.x, alvo.y)) ?? 0) ? 1 : 0;
        const touro = arma.alcance === 1 && daVez.condicoes.some((c) => c.startsWith("Força do Touro")) ? 2 : 0;
        const bonus = arma.ataque + altura + touro + (estado.naoLetal ? -5 : 0);
        const defesa = defesaEfetiva(t, alvo);
        const faixa = faixaDados(arma.dano, altura ? 2 : 0);
        const marca = daVez.marcaAlvoId === alvo.id;
        linhas.push({ rotulo: "Acerto", valor: `${chanceAcerto(bonus, defesa)}% (1d20${bonus >= 0 ? "+" : ""}${bonus} vs Defesa ${defesa}${t.cobertura.has(chave(alvo.x, alvo.y)) ? ", cobertura +4" : ""}${estado.naoLetal ? ", não-letal −5" : ""})` });
        const flechaFogo =
          /flecha de fogo/i.test(arma.nome) &&
          estado.itens.some(
            (i) => (i.id === "flechas-fogo" || /flechas de fogo/i.test(i.nome)) && i.quantidade > 0,
          );
        linhas.push({ rotulo: "Dano esperado", valor: `${faixa.texto}${marca ? " + 1d4 da Marca da Presa" : ""}${flechaFogo ? " + 1d6 de fogo" : ""}` });
        if (flechaFogo)
          linhas.push({
            rotulo: "Queimando 🔥",
            valor: "se acertar, o alvo fica Queimando: 1d6 de fogo no início do turno dele; apagar = ação de movimento (Reflexos CD 15); não acumula",
          });
        if (vinculosDaArma(arma).length > 0)
          linhas.push({ rotulo: "⚡ Efeitos ligados", valor: textoVinculos(vinculosDaArma(arma)) });
        linhas.push({ rotulo: "Crítico", valor: `${arma.criticoMargem}–20, confirma vs Defesa, dano ×${arma.criticoMult}` });
        if (golpeArmado) { linhas.push({ rotulo: "Golpe Relâmpago", valor: "segundo ataque igual, −1 PM" }); custoPm = 1; }
        barra = { alvo, delta: faixa.media + (marca ? 2.5 : 0) + (flechaFogo ? 3.5 : 0), tipo: "dano" };
      }
    } else if (pendente.tipo === "marca") {
      const alvo = alvoDe(pendente.alvoId);
      titulo = `Marca da Presa — ${alvo?.nome ?? ""}`;
      custoPm = daVez.habilidades.find((h) => h.id === "marca-da-presa")?.custoPm ?? 1;
      linhas.push({ rotulo: "Efeito", valor: "+1d4 de dano contra a presa até o fim da cena" });
      linhas.push({ rotulo: "Custo de ação", valor: "ação de movimento (ainda pode atacar)" });
    } else if (pendente.tipo === "plantas") {
      const hab = daVez.habilidades.find((h) => h.id === "controlar-plantas");
      titulo = `Controlar Plantas — ${posicaoTexto(pendente.x, pendente.y)} (raio 2)`;
      custoPm = hab?.custoPm ?? 1;
      const cd = hab?.cd ?? 14;
      const atingidos = estado.combatentes.filter((c) => c.lado === "inimigo" && c.pv > 0 && distanciaAteCasa(c, pendente.x, pendente.y) <= 2);
      if (atingidos.length === 0) linhas.push({ rotulo: "Na área", valor: "nenhum inimigo" });
      for (const alvo of atingidos) {
        let faces = 0;
        for (let dado = 1; dado <= 20; dado++) if (dado + alvo.ref < cd) faces++;
        linhas.push({ rotulo: alvo.nome, valor: `${faces * 5}% de ficar Enredado (Reflexos ${alvo.ref >= 0 ? "+" : ""}${alvo.ref} vs CD ${cd})` });
      }
      linhas.push({ rotulo: "Condição", valor: "Enredado: movimento reduzido à metade" });
    } else if (pendente.tipo === "area" && montadaDoPendenteArea) {
      const { fonte } = montadaDoPendenteArea;
      titulo = `${fonte.nome} — área em ${posicaoTexto(pendente.x, pendente.y)}`;
      if (pendente.fonte === "habilidade")
        custoPm = daVez.habilidades.find((h) => h.id === pendente.id)?.custoPm ?? 0;
      linhas.push({ rotulo: "Área", valor: textoArea(fonte.area, fonte.cdPadrao).replace("💥 Área: ", "") });
      const faixa = faixaDados(fonte.dados, fonte.bonusExtra ?? 0);
      if (fonte.tipo === "dano" && fonte.dados[0] > 0)
        linhas.push({ rotulo: "Dano (rolado 1×)", valor: `${faixa.texto} em todos na área${fonte.area.metade && fonte.area.resistencia !== "nenhuma" ? "; quem passar na resistência sofre metade" : ""}` });
      if (fonte.tipo === "cura" && fonte.dados[0] > 0)
        linhas.push({ rotulo: "Cura (rolada 1×)", valor: `${faixa.texto} em todos na área` });
      if (fonte.condicao && fonte.tipo === "condicao")
        linhas.push({ rotulo: "Condição", valor: `${fonte.condicao} em quem falhar na resistência` });
      const casas = casasDaMiraArea(estado, daVez, fonte.area, pendente);
      const atingidos = alvosNaArea(estado, daVez, fonte.area, casas, fonte.tipo);
      if (atingidos.length === 0)
        linhas.push({ rotulo: "Na área", valor: "ninguém — a área cai vazia" });
      const cd = cdDaArea(fonte.area, fonte.cdPadrao);
      for (const alvo of atingidos) {
        const aliado = alvo.lado !== "inimigo";
        let detalhe = `${alvo.pv}/${alvo.pvMax} PV`;
        if (fonte.area.resistencia !== "nenhuma" && (fonte.tipo === "dano" || fonte.tipo === "condicao")) {
          const bonus = alvo[fonte.area.resistencia];
          const nomeRes = { fort: "Fortitude", ref: "Reflexos", von: "Vontade" }[fonte.area.resistencia];
          detalhe += ` · ${chanceTeste(bonus, cd)}% de resistir (${nomeRes} ${sinal(bonus)} vs CD ${cd})`;
        }
        if (aliado && fonte.tipo === "dano") detalhe += " · ⚠️ aliado na área!";
        if (alvo.id === daVez.id && fonte.tipo === "dano") detalhe += " · ⚠️ você mesmo na área!";
        linhas.push({ rotulo: alvo.nome, valor: detalhe });
      }
      if (fonte.vinculos.length > 0)
        linhas.push({ rotulo: "⚡ Efeitos ligados", valor: `${textoVinculos(fonte.vinculos)} (em quem falhar na resistência)` });
      if (pendente.fonte === "item") {
        const item = estado.itens.find((i) => i.id === pendente.id);
        if (item) linhas.push({ rotulo: "Estoque", valor: `${item.quantidade} → ${Math.max(0, item.quantidade - 1)}` });
      }
    } else if (pendente.tipo === "cura" || pendente.tipo === "pocao" || pendente.tipo === "item") {
      const alvo = alvoDe(pendente.alvoId);
      const item = estado.itens.find((i) => i.id === pendente.itemId);
      titulo = `${item?.nome ?? "Item"} — ${alvo?.nome ?? ""}`;
      if (item && alvo) {
        if (pendente.tipo === "cura") {
          const faixa = faixaDados(item.dados);
          linhas.push({ rotulo: "Cura esperada", valor: faixa.texto });
          if (alvo.pv <= 0) {
            linhas.push({ rotulo: "Alvo caído", valor: `${alvo.vital === "sangrando" ? "sangrando" : "estabilizado"} com ${alvo.pv} PV · morre em ${limiarMorte(alvo)}` });
            linhas.push({ rotulo: "Efeito", valor: "cura ≥ 1 PV estabiliza; PV positivo acorda" });
            linhas.push({ rotulo: "Custo de ação", valor: /po[çc][ãa]o/i.test(item.nome) ? "ação completa (poção em inconsciente)" : "ação padrão" });
          }
          barra = { alvo, delta: faixa.media, tipo: "cura" };
        } else if (pendente.tipo === "item") {
          const faixa = faixaDados(item.dados);
          linhas.push({ rotulo: "Dano esperado", valor: `${faixa.texto} (sem rolagem de ataque)` });
          barra = { alvo, delta: faixa.media, tipo: "dano" };
        } else {
          linhas.push({ rotulo: "Efeito", valor: item.condicao || item.descricao });
        }
        if (vinculosDoItem(item).length > 0)
          linhas.push({ rotulo: "⚡ Efeitos ligados", valor: textoVinculos(vinculosDoItem(item)) });
        linhas.push({ rotulo: "Estoque", valor: `${item.quantidade} → ${Math.max(0, item.quantidade - 1)}` });
      }
    } else if (pendente.tipo === "ajuda") {
      const alvo = alvoDe(pendente.alvoId);
      if (pendente.acao === "primeiros-socorros" && alvo) {
        const { bonus, base, semMaleta } = bonusCuraEfetivo(estado, daVez);
        titulo = `Primeiros Socorros — ${alvo.nome}`;
        linhas.push({ rotulo: "Chance", valor: `${chanceTeste(bonus, 15)}% (Cura ${sinal(bonus)}${semMaleta ? ` = ${sinal(base)} −5 sem maleta` : ""} vs CD 15)` });
        linhas.push({ rotulo: "Alvo", valor: `sangrando com ${alvo.pv} PV · morre em ${limiarMorte(alvo)} · Constituição ${sinal(alvo.atributos.con)} no início do turno dele` });
        linhas.push({ rotulo: "Se passar", valor: "estabiliza: para de sangrar, segue inconsciente" });
        linhas.push({ rotulo: "Custo de ação", valor: "ação padrão (ainda pode mover)" });
      } else if (pendente.acao === "levantar" && alvo) {
        titulo = `Levantar — ${alvo.nome}`;
        linhas.push({ rotulo: "Efeito", valor: "sai da condição Caído (sem −5 na Defesa corpo a corpo nem deslocamento de 1 quadro)" });
        linhas.push({ rotulo: "Custo de ação", valor: "ação de movimento" });
      } else if (pendente.acao === "tratamento" && alvo) {
        const efeito = efeitoContinuo(alvo);
        const { bonus, base, semMaleta } = bonusCuraEfetivo(estado, daVez, { emSiMesmo: alvo.id === daVez.id });
        titulo = `Tratamento — ${alvo.nome}`;
        linhas.push({ rotulo: "Chance", valor: `${chanceTeste(bonus, efeito?.cd ?? 15)}% (Cura ${sinal(bonus)}${semMaleta ? ` = ${sinal(base)} −5 sem maleta` : ""} vs CD ${efeito?.cd ?? 15} do efeito)` });
        linhas.push({ rotulo: "Se passar", valor: "+5 no próximo teste de Fortitude do aliado contra esse efeito" });
        linhas.push({ rotulo: "Custo de ação", valor: "ação completa (turno inteiro)" });
      } else if (alvo) {
        titulo = `Soltar — ${alvo.nome}`;
        linhas.push({ rotulo: "Efeito", valor: "deixa de ser carregado; fica protegido no chão onde está" });
        linhas.push({ rotulo: "Custo de ação", valor: "ação de movimento" });
      }
    } else if (pendente.tipo === "arrastar") {
      const alvo = alvoDe(pendente.alvoId);
      titulo = `Arrastar — ${alvo?.nome ?? ""}`;
      linhas.push({ rotulo: "Destino", valor: `${posicaoTexto(pendente.x, pendente.y)} · custo ${pendente.custo} de ${Math.max(1, Math.floor(movimentoEfetivo(daVez) / 2))} quadros (metade do deslocamento)` });
      linhas.push({ rotulo: "Alvo", valor: alvo ? `${alvo.vital === "sangrando" ? "sangrando" : "estabilizado"} com ${alvo.pv} PV · morre em ${limiarMorte(alvo)}` : "" });
      linhas.push({ rotulo: "Depois", valor: `segue carregado/protegido por ${daVez.nome} (acompanha o movimento dele)` });
      linhas.push({ rotulo: "Custo de ação", valor: "ação completa (regra da casa)" });
    } else if (pendente.tipo === "habilidade") {
      const alvo = alvoDe(pendente.alvoId);
      const hab = daVez.habilidades.find((h) => h.id === pendente.habilidadeId);
      titulo = `${hab?.nome ?? "Habilidade"} — ${alvo?.nome ?? ""}`;
      custoPm = hab?.custoPm ?? 0;
      if (hab && alvo) {
        if (hab.efeito === "cura") {
          const faixa = faixaDados(hab.dano);
          linhas.push({ rotulo: "Cura esperada", valor: faixa.texto });
          barra = { alvo, delta: faixa.media, tipo: "cura" };
        } else if (hab.efeito === "buff" || hab.efeito === "texto") {
          linhas.push({ rotulo: "Efeito", valor: `${hab.condicao || hab.nome}${hab.bonusDefesa ? ` (+${hab.bonusDefesa} na Defesa)` : ""}` });
        } else {
          const defesa = defesaEfetiva(t, alvo);
          linhas.push({ rotulo: "Acerto", valor: `${chanceAcerto(hab.ataque, defesa)}% (1d20${hab.ataque >= 0 ? "+" : ""}${hab.ataque} vs Defesa ${defesa})` });
          if (hab.dano[0] > 0) {
            const faixa = faixaDados(hab.dano);
            linhas.push({ rotulo: "Dano esperado", valor: faixa.texto });
            barra = { alvo, delta: faixa.media, tipo: "dano" };
          }
          if (hab.condicao) linhas.push({ rotulo: "Condição", valor: `${hab.condicao} se acertar` });
        }
        if (vinculosDaHabilidade(hab).length > 0)
          linhas.push({
            rotulo: "⚡ Efeitos ligados",
            valor: textoVinculos(vinculosDaHabilidade(hab)),
          });
      }
    }
    return { titulo, linhas, custoPm, barra };
  })();

  // Casas montadas: grade normal (30×20 e afins, até o limite) monta
  // INTEIRA uma vez só — pan e pinça nunca montam/desmontam casa nem
  // confirmam estado no meio do gesto, é só a camada do tabuleiro
  // andando na GPU. Só grade enorme virtualiza, com margem grande (6
  // casas) e histerese (talvezConfirmarJanela): as casas novas montam
  // ainda fora da tela. Grade enorme muito afastada cai no piso repetido
  // do fundo — o tile de piso do cenário, nunca outra imagem — e o toque
  // é calculado pela posição.
  const celPx = CELULA * escala;
  const janelaW = tamanhoMapa.w || 420;
  const janelaH = tamanhoMapa.h || 520;
  const totalCasas = estado.mapa.largura * estado.mapa.altura;
  const montarTodas = totalCasas <= LIMITE_CASAS_MONTADAS;
  const margemCasas = 6;
  const casasNaJanela =
    (Math.ceil(janelaW / celPx) + margemCasas * 2) *
    (Math.ceil(janelaH / celPx) + margemCasas * 2);
  const mostrarCasas = montarTodas || casasNaJanela <= 2600;
  const xIni = montarTodas ? 0 : mostrarCasas ? Math.max(0, Math.floor(-camera.x / celPx) - margemCasas) : 0;
  const xFim = montarTodas
    ? estado.mapa.largura - 1
    : mostrarCasas
      ? Math.min(estado.mapa.largura - 1, Math.ceil((-camera.x + janelaW) / celPx) + margemCasas)
      : -1;
  const yIni = montarTodas ? 0 : mostrarCasas ? Math.max(0, Math.floor(-camera.y / celPx) - margemCasas) : 0;
  const yFim = montarTodas
    ? estado.mapa.altura - 1
    : mostrarCasas
      ? Math.min(estado.mapa.altura - 1, Math.ceil((-camera.y + janelaH) / celPx) + margemCasas)
      : -1;
  janelaMontadaRef.current = {
    xIni, xFim, yIni, yFim, total: totalCasas,
    largura: estado.mapa.largura, altura: estado.mapa.altura,
  };

  // Destaques táticos: movimento azul, alcance da ação vermelho, área de
  // efeito amarelo pulsante e ameaça do inimigo inspecionado (cursor sobre
  // ele mostra até onde ele alcança: movimento + alcance da arma).
  const focoCedo = casaFoco ?? { x: selecionado.x, y: selecionado.y };
  const alcanceAcao = (() => {
    const casas = new Set<string>();
    if (!vezDoHeroi || !daVez || esperandoDirecao) return casas;
    let alcance = 0;
    if (modo === "atacar" && !daVez.agiu) alcance = armaDe(daVez).alcance;
    else if (modo === "marca" && !daVez.moveu) alcance = 8;
    else if (modo === "plantas" && !daVez.agiu) alcance = 6;
    else if (modo === "habilidade" && !daVez.agiu)
      alcance = daVez.habilidades.find((h) => h.id === habilidadeAtiva)?.alcance ?? 0;
    else if (modo === "item" && !daVez.agiu)
      alcance = estado.itens.find((i) => i.id === itemAtivo)?.alcance ?? 0;
    else if (modo === "cura" && !daVez.agiu)
      alcance = estado.itens.find((i) => i.efeito === "cura" && i.quantidade > 0)?.alcance ?? 1;
    const montada = fonteAreaAtual();
    if (montada && areaDirecional(montada.fonte.area))
      alcance = montada.fonte.area.tamanho;
    if (alcance <= 0) return casas;
    const centro = centroDaPegada(daVez);
    for (let y = Math.max(0, daVez.y - alcance - pegada(daVez)); y <= Math.min(estado.mapa.altura - 1, daVez.y + alcance + pegada(daVez)); y++) {
      for (let x = Math.max(0, daVez.x - alcance - pegada(daVez)); x <= Math.min(estado.mapa.largura - 1, daVez.x + alcance + pegada(daVez)); x++) {
        if (distanciaAteCasa(daVez, x, y) <= alcance && !t.paredes.has(chave(x, y)) && temVisao(t, Math.round(centro.x), Math.round(centro.y), x, y))
          casas.add(chave(x, y));
      }
    }
    return casas;
  })();
  // Casas da área mirando (cursor) ou confirmando (pendente): pintam
  // por cima do alcance para o jogador ver exatamente quem pega.
  const casasAreaMira = (() => {
    if (!vezDoHeroi || !daVez || daVez.agiu) return new Set<string>();
    if (pendente?.tipo === "area" && montadaDoPendenteArea)
      return casasDaMiraArea(estado, daVez, montadaDoPendenteArea.fonte.area, pendente);
    if (pendente) return new Set<string>();
    const montada = fonteAreaAtual();
    if (!montada || !casaFoco) return new Set<string>();
    if (!miraAreaValida(daVez, montada, casaFoco.x, casaFoco.y)) return new Set<string>();
    return casasDaMiraArea(estado, daVez, montada.fonte.area, casaFoco);
  })();
  const ameacaInimigo = (() => {
    const casas = new Set<string>();
    if (pendente || esperandoDirecao) return casas;
    const ocupFoco = ocupante(estado, focoCedo.x, focoCedo.y);
    const inimigo = ocupFoco?.lado === "inimigo" && ocupFoco.pv > 0
      ? ocupFoco
      : selecionado.lado === "inimigo" && selecionado.pv > 0 && selecionado.id !== daVez?.id
        ? selecionado
        : undefined;
    if (!inimigo) return casas;
    const alcanceArma = Math.max(...inimigo.armas.map((a) => alcanceEfetivoArma(inimigo, a)), 1);
    const alcancaveis = caminhos(estado, t, inimigo, movimentoEfetivo(inimigo));
    for (const caminho of alcancaveis.values()) {
      const [cx, cy] = caminho.passos[caminho.passos.length - 1] as [number, number];
      for (let y = Math.max(0, cy - alcanceArma); y <= Math.min(estado.mapa.altura - 1, cy + alcanceArma + pegada(inimigo)); y++) {
        for (let x = Math.max(0, cx - alcanceArma); x <= Math.min(estado.mapa.largura - 1, cx + alcanceArma + pegada(inimigo)); x++) {
          const dPegada = Math.max(
            Math.max(0, Math.max(cx - x, x - (cx + pegada(inimigo) - 1))),
            Math.max(0, Math.max(cy - y, y - (cy + pegada(inimigo) - 1))),
          );
          if (dPegada <= alcanceArma && !t.paredes.has(chave(x, y))) casas.add(chave(x, y));
        }
      }
    }
    return casas;
  })();

  clicarCelulaRef.current = clicarCelula;
  // Névoa de guerra da masmorra: vista atual do grupo + explorado.
  const visiveisMasmorra = estado.masmorra?.ativa
    ? casasVisiveisMasmorra(estado)
    : new Set<string>();
  const exploradoMasmorra = estado.masmorra?.ativa
    ? casasExploradasMasmorra(estado, visiveisMasmorra)
    : new Set<string>();
  visaoMasmorraRef.current = {
    visiveis: visiveisMasmorra, explorado: exploradoMasmorra,
  };
  const ocupantesPorCasa = new Map(estado.combatentes.map((c) => [chave(c.x, c.y), c]));
  const celulas = [];
  for (let y = casasProntas ? yIni : yFim + 1; y <= yFim; y++) {
    for (let x = xIni; x <= xFim; x++) {
      const k = chave(x, y);
      const parede = t.paredes.has(k);
      const rotuloParede = t.rotuloParede.get(k);
      const cobertura = t.cobertura.has(k);
      const dificil = t.dificil.has(k);
      const perigo = t.perigo.has(k);
      const agua = t.agua.has(k);
      const objeto = t.objetos.has(k);
      const armadilhaOculta = armadilhaOcultaMasmorra(estado, x, y);
      const rotulo = armadilhaOculta ? undefined : t.rotuloCelula.get(k);
      const nivel = t.elevacao.get(k) ?? 0;
      const ocupBruto = ocupantesPorCasa.get(k);
      const ocup =
        ocupBruto && dormenteMasmorra(estado, ocupBruto) ? undefined : ocupBruto;
      const emNevoa = !!estado.masmorra?.ativa && !exploradoMasmorra.has(k);
      // Borda da névoa: casa oculta encostada no explorado ganha halo
      // suave (transição elegante, sem retângulo duro nem grade).
      const nevoaBorda = emNevoa && [
        chave(x + 1, y), chave(x - 1, y), chave(x, y + 1), chave(x, y - 1),
      ].some((nk) => exploradoMasmorra.has(nk));
      const emMemoria =
        !!estado.masmorra?.ativa && !emNevoa && !visiveisMasmorra.has(k);
      const noMovimento =
        !emNevoa &&
        selecionadoEhDaVez &&
        !ocup &&
        (((alcanceMovimento?.get(k)?.custo ?? 0) > 0) ||
          ((alcanceArrastar?.get(k)?.custo ?? 0) > 0));
      const ehAlvo =
        !!ocup &&
        ocup.lado === "inimigo" &&
        vezDoHeroi &&
        selecionadoEhDaVez &&
        daVez !== undefined &&
        ((modo === "atacar" && !daVez.agiu && alcanca(estado, t, daVez, ocup, armaDe(daVez))) ||
          (modo === "marca" && !daVez.moveu && distanciaEntre(daVez, ocup) <= 8 && visaoEntre(t, daVez, ocup)) ||
          (modo === "habilidade" && !daVez.agiu) ||
          (modo === "item" && !daVez.agiu));
      const naArea =
        casasAreaMira.has(k) ||
        (pendente?.tipo === "plantas" &&
          Math.max(Math.abs(pendente.x - x), Math.abs(pendente.y - y)) <= 2) ||
        (modo === "plantas" && vezDoHeroi && !!casaFoco &&
          Math.max(Math.abs(casaFoco.x - x), Math.abs(casaFoco.y - y)) <= 2 &&
          !!daVez && distanciaAteCasa(daVez, casaFoco.x, casaFoco.y) <= 6);
      const ehDestino =
        (pendente?.tipo === "mover" && pendente.x === x && pendente.y === y) ||
        (pendente?.tipo === "arrastar" && pendente.x === x && pendente.y === y) ||
        (pendente?.tipo === "plantas" && pendente.x === x && pendente.y === y) ||
        (pendente?.tipo === "area" && pendente.x === x && pendente.y === y);
      const tipoCelula = emNevoa
        ? "nevoa"
        : parede
          ? "parede"
          : perigo && !armadilhaOculta
            ? "perigo"
            : agua
              ? "agua"
              : cobertura
                ? "cobertura"
                : dificil
                  ? "dificil"
                  : objeto
                    ? "objeto"
                    : "livre";
      // Vizinhos (8 casas) para o autotile CraftPix: rio, caminho, margem,
      // parede e penhasco se conectam pela vizinhança inteira, com cantos
      // convexos/côncavos — nada de quadrado isolado.
      const categoriaVizinho = (nx: number, ny: number): string => {
        if (nx < 0 || ny < 0 || nx >= estado.mapa.largura || ny >= estado.mapa.altura) return "fora";
        const nk = chave(nx, ny);
        if (estado.masmorra?.ativa && !exploradoMasmorra.has(nk)) return "parede";
        const tipoVizinho = t.paredes.has(nk) ? "parede"
          : t.agua.has(nk) ? "agua"
          : t.perigo.has(nk) && !armadilhaOcultaMasmorra(estado, nx, ny) ? "perigo"
          : t.cobertura.has(nk) ? "cobertura"
          : t.dificil.has(nk) ? "dificil"
          : t.objetos.has(nk) ? "objeto"
          : "livre";
        return categoriaTerreno(tipoVizinho, t.rotuloCelula.get(nk) ?? "");
      };
      const vizinhos = [
        categoriaVizinho(x, y - 1), categoriaVizinho(x, y + 1),
        categoriaVizinho(x + 1, y), categoriaVizinho(x - 1, y),
        categoriaVizinho(x + 1, y - 1), categoriaVizinho(x - 1, y - 1),
        categoriaVizinho(x + 1, y + 1), categoriaVizinho(x - 1, y + 1),
        t.elevacao.get(chave(x, y - 1)) ?? 0, t.elevacao.get(chave(x, y + 1)) ?? 0,
        t.elevacao.get(chave(x + 1, y)) ?? 0, t.elevacao.get(chave(x - 1, y)) ?? 0,
        t.elevacao.get(chave(x + 1, y - 1)) ?? 0, t.elevacao.get(chave(x - 1, y - 1)) ?? 0,
        t.elevacao.get(chave(x + 1, y + 1)) ?? 0, t.elevacao.get(chave(x - 1, y + 1)) ?? 0,
      ].join(",");
      const descricao = emNevoa
        ? "Não explorado"
        : parede
          ? `${rotuloParede ?? "Parede"} (obstáculo)`
          : ocup
            ? `${ocup.nome}, ${ocup.pv} de ${ocup.pvMax} PV${ehControlavel(ocup) ? "" : ", controlado pelo mestre"}`
            : perigo && !armadilhaOculta
              ? `${rotulo ?? "Perigo"} (perigo)`
              : agua
                ? `${rotulo ?? "Água"} (água, terreno difícil)`
                : cobertura
                  ? `${rotulo ?? "Cobertura"} (cobertura, +4 na Defesa)`
                  : dificil
                    ? `${rotulo ?? "Terreno difícil"} (terreno difícil, custa 2)`
                    : objeto
                      ? `${rotulo ?? "Objeto"} (objeto da cena)`
                      : nivel > 0
                        ? `Terreno elevado nível ${nivel}`
                        : rotulo ?? "Casa livre";
      celulas.push(
        <Celula
          key={k}
          x={x}
          y={y}
          rotuloAria={`Casa ${posicaoTexto(x, y)}: ${descricao}`}
          classes={[
            "celula",
            emNevoa ? "nevoa" : "",
            nevoaBorda ? "nevoa-borda" : "",
            emMemoria ? "memoria" : "",
            noMovimento ? "movimento" : "",
            !emNevoa && alcanceAcao.has(k) && !noMovimento ? "alcance-acao" : "",
            !emNevoa && ameacaInimigo.has(k) ? "ameaca" : "",
            !emNevoa && ehAlvo ? "alvo" : "",
            !emNevoa && naArea ? "area" : "",
            ehDestino ? "destino" : "",
            focoCedo.x === x && focoCedo.y === y ? "cursor" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          cenario={estado.cenario}
          tipo={tipoCelula}
          rotulo={emNevoa ? "" : parede ? rotuloParede ?? "" : rotulo ?? ""}
          tileCustom={emNevoa ? "" : tilesCustom.get(k) ?? ""}
          nivel={emNevoa ? 0 : nivel}
          escuro={escuro}
          vizinhos={vizinhos}
          coordenada={!estado.masmorra?.ativa && (x === 0 || y === 0)}
          masmorra={!!estado.masmorra?.ativa}
          interativa={
            x * celPx + camera.x >= -0.5 &&
            x * celPx + camera.x + celPx <= janelaW + 0.5 &&
            y * celPx + camera.y >= -0.5 &&
            y * celPx + camera.y + celPx <= janelaH + 0.5
          }
          aoClicar={aoClicarCelula}
          aoPassar={aoPassarCelula}
        />,
      );
    }
  }

  // Câmera: arrastar 1:1 com o dedo (pan), pinça centrada no meio dos
  // dedos, limites nas bordas do mapa e inércia leve ao soltar. Tudo via
  // refs + transform direto no DOM com rAF — nenhum re-render por quadro,
  // nenhuma rolagem nativa (sem overscroll, sem pull-to-refresh e sem a
  // camada de fundo desalinhando atrás das casas).
  function inerciaCamera(velX: number, velY: number) {
    let vx = velX;
    let vy = velY;
    marcarMovendo(true);
    const passo = () => {
      vx *= 0.92;
      vy *= 0.92;
      const antes = cameraRef.current;
      cameraRef.current = limitarCamera(antes.x + vx, antes.y + vy, escalaRef.current);
      aplicarTransform();
      talvezConfirmarJanela();
      const travou = cameraRef.current.x === antes.x && cameraRef.current.y === antes.y;
      if (!travou && Math.hypot(vx, vy) > 0.4) {
        tweenRef.current = requestAnimationFrame(passo);
      } else {
        tweenRef.current = 0;
        marcarMovendo(false);
        confirmarVista();
      }
    };
    tweenRef.current = requestAnimationFrame(passo);
  }
  function ponteiroBaixo(e: ReactPointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Setas do Esperar ficam DENTRO do tabuleiro: sem esta isenção, a
    // captura de ponteiro do gesto da câmera retargetava o toque para o
    // mapa e o clique nunca chegava à seta — a direção escolhida no
    // Esperar não travava porque a escolha nem acontecia no celular.
    if ((e.target as HTMLElement).closest(".setas-direcao")) return;
    pararTween();
    vistaAntesCenaRef.current = null;
    const escolhida = escalaEscolhida();
    if (
      ponteirosRef.current.size === 0 &&
      dimensoesRef.current.gradeW > 0 &&
      Math.abs(escalaRef.current - escolhida) > 0.01
    ) {
      const d = garantirDimensoes();
      const gx = (d.vw / 2 - cameraRef.current.x) / escalaRef.current;
      const gy = (d.vh / 2 - cameraRef.current.y) / escalaRef.current;
      escalaRef.current = escolhida;
      cameraRef.current = limitarCamera(
        d.vw / 2 - gx * escolhida, d.vh / 2 - gy * escolhida, escolhida,
      );
      aplicarTransform();
    }
    gestoRef.current = true;
    // camera-movendo só quando o gesto vira arrasto/pinça de verdade:
    // num toque simples, pausar animações e tirar o blur da HUD no
    // pointerdown e devolver no pointerup era um piscar a cada toque.
    ponteirosRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { mapaRef.current?.setPointerCapture(e.pointerId); } catch { /* sem captura */ }
    if (ponteirosRef.current.size === 1) {
      arrastoRef.current = {
        id: e.pointerId, x: e.clientX, y: e.clientY,
        camX: cameraRef.current.x, camY: cameraRef.current.y, moveu: false,
        velX: 0, velY: 0, ultimoT: e.timeStamp, ultimoX: e.clientX, ultimoY: e.clientY,
      };
    } else if (ponteirosRef.current.size === 2) {
      const [a, b] = [...ponteirosRef.current.values()];
      const ret = mapaRef.current?.getBoundingClientRect();
      pincaRef.current = {
        dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
        meioX: (a!.x + b!.x) / 2, meioY: (a!.y + b!.y) / 2,
        camX: cameraRef.current.x, camY: cameraRef.current.y,
        escala: escalaRef.current, retX: ret?.left ?? 0, retY: ret?.top ?? 0,
      };
      if (arrastoRef.current) arrastoRef.current.moveu = true;
      marcarMovendo(true);
      // Sem setZoomTudo aqui: estado no meio do gesto = re-render da
      // árvore inteira com o dedo na tela. confirmarVista ao soltar
      // desliga o zoom-tudo e grava a escala final de uma vez.
    }
  }
  function ponteiroMove(e: ReactPointerEvent) {
    if (!ponteirosRef.current.has(e.pointerId)) return;
    ponteirosRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ponteirosRef.current.size === 2 && pincaRef.current) {
      const [a, b] = [...ponteirosRef.current.values()];
      const pinca = pincaRef.current;
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinca.dist > 0 && dist > 0) {
        const novaEscala = limitarEscala(pinca.escala * (dist / pinca.dist));
        // O ponto da grade que estava sob o meio dos dedos continua sob ele.
        const gx = (pinca.meioX - pinca.retX - pinca.camX) / pinca.escala;
        const gy = (pinca.meioY - pinca.retY - pinca.camY) / pinca.escala;
        const meioX = (a!.x + b!.x) / 2 - pinca.retX;
        const meioY = (a!.y + b!.y) / 2 - pinca.retY;
        escalaRef.current = novaEscala;
        cameraRef.current = limitarCamera(meioX - gx * novaEscala, meioY - gy * novaEscala, novaEscala);
        arrastouEmRef.current = Date.now();
        agendarTransform();
      }
      return;
    }
    const arrasto = arrastoRef.current;
    if (!arrasto || arrasto.id !== e.pointerId) return;
    const dx = e.clientX - arrasto.x;
    const dy = e.clientY - arrasto.y;
    if (!arrasto.moveu && Math.abs(dx) + Math.abs(dy) > 7) {
      arrasto.moveu = true;
      marcarMovendo(true);
    }
    if (!arrasto.moveu) return;
    cameraRef.current = limitarCamera(arrasto.camX + dx, arrasto.camY + dy, escalaRef.current);
    const dt = Math.max(1, e.timeStamp - arrasto.ultimoT);
    arrasto.velX = arrasto.velX * 0.65 + ((e.clientX - arrasto.ultimoX) / dt) * 16 * 0.35;
    arrasto.velY = arrasto.velY * 0.65 + ((e.clientY - arrasto.ultimoY) / dt) * 16 * 0.35;
    arrasto.ultimoT = e.timeStamp;
    arrasto.ultimoX = e.clientX;
    arrasto.ultimoY = e.clientY;
    agendarTransform();
  }
  function ponteiroCima(e: ReactPointerEvent) {
    ponteirosRef.current.delete(e.pointerId);
    if (pincaRef.current && ponteirosRef.current.size === 1) {
      // Um dedo saiu da pinça: o outro continua o arrasto de onde está,
      // sem salto de câmera.
      pincaRef.current = null;
      const [id, pos] = [...ponteirosRef.current.entries()][0]!;
      arrastoRef.current = {
        id, x: pos.x, y: pos.y,
        camX: cameraRef.current.x, camY: cameraRef.current.y, moveu: true,
        velX: 0, velY: 0, ultimoT: e.timeStamp, ultimoX: pos.x, ultimoY: pos.y,
      };
      arrastouEmRef.current = Date.now();
      // Sem confirmarVista: o outro dedo ainda está na tela arrastando —
      // confirmar aqui era re-render/remontagem no meio do gesto.
      return;
    }
    if (ponteirosRef.current.size > 0) return;
    const arrasto = arrastoRef.current;
    arrastoRef.current = null;
    pincaRef.current = null;
    gestoRef.current = false;
    if (arrasto?.moveu) {
      arrastouEmRef.current = Date.now();
      const velocidade = Math.hypot(arrasto.velX, arrasto.velY);
      if (velocidade > 2.5 && !movimentoReduzido) {
        // Inércia confirma no fim dela: confirmar agora E no fim eram
        // dois re-renders encavalados no deslize (engasgo ao soltar).
        inerciaCamera(arrasto.velX, arrasto.velY);
      } else {
        confirmarVista();
        marcarMovendo(false);
      }
    } else {
      marcarMovendo(false);
    }
  }
  // Roda do mouse/trackpad (desktop): gira = pan; Ctrl/pinça do trackpad
  // = zoom centrado no cursor. Sem rolagem nativa, a câmera é quem anda.
  function rodaMouse(e: ReactWheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      const ret = mapaRef.current?.getBoundingClientRect();
      if (!ret) return;
      const px = e.clientX - ret.left;
      const py = e.clientY - ret.top;
      const nova = limitarEscala(escalaRef.current * Math.exp(-e.deltaY * 0.01));
      const gx = (px - cameraRef.current.x) / escalaRef.current;
      const gy = (py - cameraRef.current.y) / escalaRef.current;
      escalaRef.current = nova;
      cameraRef.current = limitarCamera(px - gx * nova, py - gy * nova, nova);
      // zoom-tudo desliga no confirmarVista do fim da roda (160ms parado),
      // não a cada evento de roda no meio do gesto.
    } else {
      cameraRef.current = limitarCamera(
        cameraRef.current.x - e.deltaX,
        cameraRef.current.y - e.deltaY,
        escalaRef.current,
      );
    }
    marcarMovendo(true);
    agendarTransform();
    window.clearTimeout((rodaMouse as { t?: number }).t);
    (rodaMouse as { t?: number }).t = window.setTimeout(() => {
      marcarMovendo(false);
      confirmarVista();
    }, 160);
  }
  function clicarTabuleiro(e: ReactMouseEvent) {
    // Toque no fundo (ver mapa todo / fora das casas renderizadas):
    // a casa sai da posição do toque.
    if ((e.target as HTMLElement).closest("button")) return;
    if (Date.now() - arrastouEmRef.current < 300) return;
    const el = mapaRef.current;
    if (!el || !estado) return;
    const ret = el.getBoundingClientRect();
    const x = Math.floor((e.clientX - ret.left - cameraRef.current.x) / (CELULA * escalaRef.current));
    const y = Math.floor((e.clientY - ret.top - cameraRef.current.y) / (CELULA * escalaRef.current));
    if (x >= 0 && y >= 0 && x < estado.mapa.largura && y < estado.mapa.altura) clicarCelula(x, y);
  }

  const linhaVisao =
    pendente?.tipo === "atacar" || pendente?.tipo === "marca"
      ? estado.combatentes.find((c) => c.id === (pendente as { alvoId: string }).alvoId)
      : null;

  // -------------------------------------------------------------------------
  // HUD tática limpa e dinâmica (referência: tático estilo FFT) sobre o
  // mapa em tela cheia — grade vista de cima, tilesets e mecânicas iguais.
  // -------------------------------------------------------------------------
  const alvoPendente =
    pendente && "alvoId" in pendente
      ? estado.combatentes.find((c) => c.id === pendente.alvoId)
      : undefined;
  // Cursor comanda a informação: unidade sob o cursor/toque ganha o painel
  // da direita; na escolha de alvo são atacante (esquerda) × alvo (direita).
  const focoOcupanteCedoBruto = ocupante(estado, casaFoco?.x ?? selecionado.x, casaFoco?.y ?? selecionado.y);
  const focoOcupanteCedo =
    focoOcupanteCedoBruto && dormenteMasmorra(estado, focoOcupanteCedoBruto)
      ? undefined
      : focoOcupanteCedoBruto;
  const alvoCartao =
    alvoPendente ??
    (focoOcupanteCedo && daVez && focoOcupanteCedo.id !== daVez.id
      ? focoOcupanteCedo
      : selecionado && daVez && selecionado.id !== daVez.id
        ? selecionado
        : undefined);

  const instrucao = estado.encerrado
    ? estado.encerrado.replace(/^[^A-Za-zÀ-ÿ]+/, "")
    : ofertaContra
      ? `↩️ Contra-ataque disponível para ${ofertaContra.defensorNome} — escolha na folha abaixo.`
      : esperandoDirecao && daVez
      ? `${daVez.nome} espera — escolha a direção final nas setas sobre a unidade.`
      : pendente
      ? "Confira a ação e confirme — ou cancele para escolher outra."
      : !daVez
        ? ""
        : !ehControlavel(daVez)
          ? daVez.lado === "inimigo"
            ? `Turno dos inimigos — ${daVez.nome} age pelo mestre…`
            : daVez.lado === "aliado"
              ? `${daVez.nome} age pelo mestre, seguindo suas ordens…`
              : `${daVez.nome} observa a cena…`
          : explorandoMasmorra(estado) && selecionadoEhDaVez && modo === "mover" && !pendente
            ? "🗝️ Explore: toque numa casa azul para mover · porta/baú ao lado, toque para interagir"
            : emCombateMasmorra(estado) && selecionadoEhDaVez && modo === "mover" && !pendente && !daVez.moveu
              ? "⚔️ Encontro! Limpe a sala para seguir explorando"
              : !selecionadoEhDaVez
                ? `É a vez de ${daVez.nome} — toque nele para agir.`
            : modo === "mover"
              ? daVez.moveu
                ? "Movimento usado — escolha uma ação ou encerre o turno."
                : "Escolha para onde mover e confirme."
              : modo === "atacar"
                ? areaDaFonte(armaDe(daVez))
                  ? `${armaDe(daVez).nome} é em área: toque numa casa para mirar o centro/direção.`
                  : "Selecione um alvo e confirme."
                : modo === "marca"
                  ? "Selecione um inimigo para marcar como presa."
                  : modo === "plantas"
                    ? "Escolha a casa onde as raízes vão brotar."
                    : modo === "arrastar"
                      ? "Escolha para onde arrastar o aliado inconsciente (casas azuis, metade do deslocamento)."
                      : modo === "cura"
                      ? "Selecione um aliado para curar."
                      : modo === "habilidade"
                        ? "Selecione o alvo da habilidade e confirme."
                        : "Selecione um alvo e confirme.";

  // Linha do tempo do combate: ordem de iniciativa girada para a vez atual
  // ficar na base, ampliada; quem joga depois sobe a coluna.
  // Fila de ordem de turnos sempre visível: 8–10 próximas entradas pela
  // iniciativa do T20 (sem CT), com a vez atual ampliada na base; quando há
  // poucos combatentes, as entradas seguintes são as rodadas que vêm.
  const ordemVisivel = estado.ordem.filter((id) => {
    const c = estado.combatentes.find((q) => q.id === id);
    return !!c && !dormenteMasmorra(estado, c);
  });
  const totalFila = ordemVisivel.length;
  const indiceVezVisivel = Math.max(
    0, ordemVisivel.indexOf(estado.ordem[estado.turnoIndice] ?? ""),
  );
  const filaTurnos = Array.from({ length: totalFila }, (_, i) => {
    const posicao = indiceVezVisivel + i;
    return {
      chaveFila: `${i}`,
      id: ordemVisivel[posicao % totalFila] as string,
      indice: posicao % totalFila,
      rodadaFila: estado.rodada + Math.floor(posicao / totalFila),
      ehVez: i === 0,
      ehProximo: i === 1,
    };
  });
  const tempoGirado = filaTurnos;

  // Altura/terreno da casa em foco (selecionada ou sob o cursor/toque).
  const foco = casaFoco ?? { x: selecionado.x, y: selecionado.y };
  const focoChave = chave(foco.x, foco.y);
  const focoAltura = t.elevacao.get(focoChave) ?? 0;
  const focoOcupanteBruto = ocupante(estado, foco.x, foco.y);
  const focoOcupante =
    focoOcupanteBruto && dormenteMasmorra(estado, focoOcupanteBruto)
      ? undefined
      : focoOcupanteBruto;
  const focoEmNevoa =
    !!estado.masmorra?.ativa && !exploradoMasmorra.has(focoChave);
  const focoTerreno = focoEmNevoa
    ? "Não explorado"
    : armadilhaOcultaMasmorra(estado, foco.x, foco.y)
      ? (CENARIO_NOMES[estado.cenario] ?? "Casa livre")
      : t.paredes.has(focoChave)
        ? (t.rotuloParede.get(focoChave) ?? "Obstáculo")
        : t.perigo.has(focoChave)
          ? `${t.rotuloCelula.get(focoChave) ?? "Perigo"}`
          : t.agua.has(focoChave)
            ? `${t.rotuloCelula.get(focoChave) ?? "Água"}`
            : t.cobertura.has(focoChave)
              ? `${t.rotuloCelula.get(focoChave) ?? "Cobertura"} · +4 Def`
              : t.dificil.has(focoChave)
                ? `${t.rotuloCelula.get(focoChave) ?? "Terreno difícil"} · custa 2`
                : t.objetos.has(focoChave)
                  ? (t.rotuloCelula.get(focoChave) ?? "Objeto da cena")
                  : (t.rotuloCelula.get(focoChave) ?? CENARIO_NOMES[estado.cenario] ?? "Casa livre");


  // Posição na tela de uma casa (para dado/impacto sobre o personagem),
  // presa dentro da tela para nunca cortar nas bordas. Usa o destino da
  // vista da cena (câmera/escala já confirmadas pelo animarVista), não
  // o zoom escolhido: com o zoom do ataque, o dado cai sobre o herói
  // no centro da tela, e não deslocado para o lado.
  const posTela = (c: Combatente) => {
    const celCena = CELULA * (escalaEstadoRef.current || escala);
    const cam = cameraEstadoRef.current;
    const centro = centroDaPegada(c);
    return {
      left: Math.min(Math.max((centro.x + 0.5) * celCena + cam.x, 84), Math.max(84, janelaW - 84)),
      top: Math.min(Math.max((centro.y + 0.5) * celCena + cam.y, 170), Math.max(170, janelaH - 150)),
    };
  };
  // Zoom pelos botões ancorado no PERSONAGEM em foco (selecionado ou
  // quem age): aproximar/afastar mantém ele no ponto de foco da tela,
  // nunca some do enquadramento — antes ancorava no meio da tela e o
  // personagem saía de vista a cada toque no +/−. Pinça e roda do
  // mouse continuam ancoradas nos dedos/cursor, para inspecionar o mapa.
  const zoomNoPersonagem = (fator: number) => {
    vistaAntesCenaRef.current = null;
    const nova = limitarEscala(escalaEscolhida() * fator);
    const alvo = selecionado ?? daVez;
    const destino = alvo
      ? cameraParaCentro(centroPx(alvo).x, centroPx(alvo).y, nova)
      : (() => {
          const d = garantirDimensoes();
          const gx = (d.vw / 2 - cameraRef.current.x) / escalaRef.current;
          const gy = (d.vh / 2 - cameraRef.current.y) / escalaRef.current;
          return { x: d.vw / 2 - gx * nova, y: d.vh / 2 - gy * nova };
        })();
    animarVista(
      { ...destino, escala: nova },
      200, { registrarZoom: true, persistir: true },
    );
  };
  // Visão é o ÚNICO caminho automático para o encaixe total — e só ao
  // tocar. Sair dela volta ao zoom que o jogador tinha, perto dele.
  const alternarVisao = () => {
    vistaAntesCenaRef.current = null;
    if (zoomTudo) {
      animarVista(
        { ...cameraParaCentro(centroPx(selecionado).x, centroPx(selecionado).y, zoom), escala: zoom },
        340, { registrarZoom: true, persistir: true },
      );
    } else {
      setZoomTudo(true);
      zoomTudoRef.current = true;
      const et = escalaTudoAtual();
      animarVista(
        { ...cameraParaCentro(larguraGrade / 2, alturaGrade / 2, et), escala: et },
        340, { manterZoomTudo: true, persistir: true },
      );
    }
  };
  const cutinAtual = cena?.especial ? arteCutin(cena.atacante, cena.cutinImagem) : null;

  const seloLado = (c: Combatente) =>
    c.lado === "inimigo"
      ? "Inimigo"
      : c.lado === "aliado"
        ? "Aliado"
        : c.lado === "neutro"
          ? "Neutro"
          : "Principal";

  // Estado do sprite animado de cada token: idle parado, andando ao mover
  // pelo caminho, preparando o golpe durante cut-in/dado, ataque no
  // impacto, golpeado ao receber dano, desvia no miss e caído com PV 0.
  const animacoesAtivas = animacoes && !movimentoReduzido;
  const animacaoDoToken = (c: Combatente): { estadoAnim: EstadoSprite; direcao: Direcao4; envolvido: boolean } => {
    let estadoAnim: EstadoSprite = c.pv <= 0 ? "caido" : "idle";
    let direcao: Direcao4 = direcoes[c.id] ?? direcaoAtual(c);
    let envolvido = false;
    if (movendoId === c.id) estadoAnim = "andando";
    if (cena) {
      const ehAtacante = cena.atacante.id === c.id;
      const ehAlvo = cena.alvo?.id === c.id;
      envolvido = ehAtacante || ehAlvo;
      if (cena.alvo && cena.alvo.id !== cena.atacante.id) {
        if (ehAtacante) direcao = direcaoPara(c, cena.alvo) ?? direcao;
        if (ehAlvo && c.pv > 0) direcao = direcaoPara(c, cena.atacante) ?? direcao;
      }
      if (faseCena !== "resultado") {
        // Durante cut-in/flash/dado, quem age segura a pose de preparo
        // (primeiro quadro do ataque); o golpe sai no resultado.
        if (ehAtacante && cena.golpe !== "nenhum") estadoAnim = "preparando";
      } else if (ehAlvo && cena.resultado) {
        const r = cena.resultado;
        estadoAnim =
          r.reacaoAlvo ??
          (r.tipo === "dano" || r.tipo === "condicao"
            ? "golpeado"
            : r.tipo === "esquivou" || r.tipo === "defendeu"
              ? "esquiva"
              : "idle");
        // Buff/cura em si mesmo: o sprite conjura em vez de ficar idle.
        if (ehAtacante && estadoAnim === "idle" && cena.golpe !== "nenhum") estadoAnim = "ataque";
      } else if (ehAtacante && cena.golpe !== "nenhum") {
        estadoAnim = "ataque";
      }
    }
    if (c.pv <= 0 && estadoAnim !== "golpeado" && estadoAnim !== "ataque") estadoAnim = "caido";
    return { estadoAnim, direcao, envolvido };
  };

  // Cartão no formato da referência: retrato grande (do painel, para
  // principal/aliados), nome, nível, classe, barras PV/PM com números,
  // Defesa, iniciativa e condições.
  const cartaoHud = (c: Combatente, rotulo: string) => (
    <section
      className={`hud-cartao ${c.lado === "inimigo" ? "inimigo" : c.lado === "neutro" ? "neutro" : "aliado"}${daVez?.id === c.id ? " da-vez" : ""}`}
      aria-label={`${rotulo}: ${c.nome}`}
    >
      <span className="hud-retrato">
        <Retrato combatente={c} />
        <span className={`hud-selo ${c.lado === "inimigo" ? "inimigo" : c.lado === "neutro" ? "neutro" : "aliado"}`}>{seloLado(c)}</span>
        <span className="hud-losango-nivel" aria-label={`Nível ${c.nivel}`}>
          <span aria-hidden="true">{c.nivel}</span>
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5">
          <strong className="hud-nome">{c.nome}</strong>
          {c.situacao === "escondido" && <span aria-label="Escondido"><Icone nome="olho" tamanho={16} /></span>}
          {c.situacao === "fora" && <span aria-label="Fora de combate"><Icone nome="seta" tamanho={16} /></span>}
        </span>
        <span className="hud-classe">Nv {c.nivel}{c.classe ? ` · ${c.classe}` : ""}</span>
        <span className="hud-barra-linha">
          <Icone nome="coracao" tamanho={16} />
          <span className="hud-barra-rotulo">PV</span>
          <span className="hud-barra">
            <span
              className={`hud-barra-cheio pv${c.pv / c.pvMax <= 0.25 ? " critico" : c.pv / c.pvMax <= 0.5 ? " baixo" : ""}`}
              style={{ width: `${Math.max(0, Math.min(100, (c.pv / c.pvMax) * 100))}%` }}
            />
          </span>
          <span className="hud-barra-num">
            {c.pv}/{c.pvMax}
          </span>
        </span>
        {c.pmMax > 0 && (
          <span className="hud-barra-linha">
            <Icone nome="gota-azul" tamanho={16} />
            <span className="hud-barra-rotulo">PM</span>
            <span className="hud-barra">
              <span
                className="hud-barra-cheio pm"
                style={{ width: `${c.pmMax > 0 ? Math.max(0, Math.min(100, (c.pm / c.pmMax) * 100)) : 0}%` }}
              />
            </span>
            <span className="hud-barra-num">
              {c.pm}/{c.pmMax}
            </span>
          </span>
        )}
        <span className="hud-stats">
          <Icone nome="escudo-ciano" tamanho={15} /> Defesa {defesaEfetiva(t, c)}
          {t.cobertura.has(chave(c.x, c.y)) ? " (cob. +4)" : ""} · Ini {c.iniciativa} ·{" "}
          {posicaoTexto(c.x, c.y)}
          {c.lado === "inimigo" && c.pv > 0 ? ` · ${estadoAparente(c)}` : ""}
          {c.pv > 0 && c.vital === "consciente" && armaContraAtaque(c)
            ? ` · ↩️ ${reacoesRestantes(c) > 0 ? (limiteReacoes(c) > 1 ? `reação ${reacoesRestantes(c)}/${limiteReacoes(c)}` : "reação pronta") : "reação usada"}`
            : ""}
          {` · olhando p/ ${DIRECAO_ROTULO[direcoes[c.id] ?? direcaoAtual(c)]}`}
        </span>
        {c.pv <= 0 && (c.vital === "sangrando" || c.vital === "estabilizado" || c.vital === "morto") && (
          <span className="hud-caido-info">
            {c.vital === "morto"
              ? `💀 Morto com ${c.pv} PV (limiar ${limiarMorte(c)})`
              : c.vital === "sangrando"
                ? `🩸 Sangrando · ${c.pv} PV · morre em ${limiarMorte(c)} · Constituição ${sinal(c.atributos.con)} CD 15 no início do turno dele`
                : `✚ Estabilizado e inconsciente · ${c.pv} PV · morre em ${limiarMorte(c)}`}
            {estaCaidoInconsciente(c) && (() => {
              const ajudantes = estado.combatentes.filter(
                (o) => o.id !== c.id && o.pv > 0 && (o.lado === "heroi" || o.lado === "aliado") && distanciaEntre(o, c) <= 1,
              );
              const carregador = c.carregadoPorId
                ? estado.combatentes.find((o) => o.id === c.carregadoPorId)
                : undefined;
              return `${carregador ? ` · carregado/protegido por ${carregador.nome}` : ""} · ajuda adjacente: ${ajudantes.length > 0 ? ajudantes.map((o) => o.nome).join(", ") : "ninguém — chegue ao lado dele"}`;
            })()}
          </span>
        )}
        {c.pv > 0 && c.condicoes.includes("Caído") && (
          <span className="hud-caido-info">🧍 Caído no chão (consciente): −5 Defesa corpo a corpo, +5 à distância, deslocamento 1 quadro — Levantar no menu Ajuda.</span>
        )}
        {estaQueimando(c) && c.vital !== "morto" && c.vital !== "fora" && (
          <span className="hud-caido-info">🔥 Queimando: 1d6 de fogo no início do turno dele; apagar = ação de movimento (Reflexos CD 15).</span>
        )}
        <span className="hud-condicoes">
            {daVez?.id === c.id && !estado.encerrado && (
              <>
                <span className={`hud-estado${c.moveu ? " feito" : ""}`}>
                  <Icone nome={c.moveu ? "check" : "botas"} tamanho={14} /> {c.moveu ? "Moveu" : "Mover"}
                </span>
                <span className={`hud-estado${c.agiu ? " feito" : ""}`}>
                  <Icone nome={c.agiu ? "check" : "espadas-cruzadas"} tamanho={14} /> {c.agiu ? "Agiu" : "Agir"}
                </span>
              </>
            )}
            {!ehControlavel(c) && (
              <span className="hud-estado mestre">
                <Icone nome="escudo-roxo" tamanho={14} /> Mestre
              </span>
            )}
            {c.condicoes.length === 0 && (
              <span className="hud-estado"><Icone nome="check" tamanho={14} /> Sem condições</span>
            )}
            {c.condicoes.map((cond) => (
              <span key={cond} className="hud-condicao" title={definicaoEfeito(cond)?.descricao ?? cond}>
                <Icone nome={iconeCondicao(cond)} tamanho={15} /> {cond}
              </span>
            ))}
        </span>
      </span>
    </section>
  );

  // Masmorra: estado da exploração para HUD enxuta, minimapa e selos.
  const naMasmorra = !!estado.masmorra?.ativa;
  const explorando = naMasmorra && explorandoMasmorra(estado);
  const salaAtual = naMasmorra && daVez
    ? salaNaCasaMasmorra(estado, daVez.x, daVez.y)
    : undefined;
  const progressoAtual = naMasmorra ? progressoMasmorra(estado) : null;
  const temAliados = estado.combatentes.some((c) => c.lado === "aliado");

  return (
    <OneScreen
      maxWidth="100%"
      className={`campo ${escuro ? "escuro" : ""}${naMasmorra ? ` masmorra-ativa tema-${estado.masmorra?.tema ?? "cripta"}${explorando ? " masmorra-explorando" : " masmorra-combate"}` : ""}`}
    >
      <OneScreen.Fill className="relative min-h-0">
        {/* Mapa em tela cheia; a HUD flutua sobre ele */}
        <div
          ref={mapaRef}
          aria-label={`Mapa do campo de batalha, grade ${estado.mapa.largura} por ${estado.mapa.altura}. Arraste para mover a câmera; pinça ou botões de zoom para aproximar.`}
          className="mapa-camera fixed inset-0 overflow-hidden"
          style={{ background: "#0a1620", touchAction: "none", cursor: "grab" }}
          onPointerDown={ponteiroBaixo}
          onPointerMove={ponteiroMove}
          onPointerUp={ponteiroCima}
          onPointerCancel={ponteiroCima}
          onWheel={rodaMouse}
          onClick={clicarTabuleiro}
          onContextMenu={(e) => { e.preventDefault(); cancelarUmPasso(); }}
        >
          <div
            ref={tabuleiroRef}
            className="tabuleiro absolute left-0 top-0"
            style={{
              width: larguraGrade,
              height: alturaGrade,
              transform: `translate3d(${pxDispositivo(cameraVista.x)}px, ${pxDispositivo(cameraVista.y)}px, 0) scale(${escalaVista})`,
              transformOrigin: "0 0",
            }}
          >
              <div
                aria-hidden="true"
                className={`tabuleiro-fundo cenario-${estado.cenario}${naMasmorra ? " masmorra-fundo" : ""}`}
                style={{
                  width: larguraGrade,
                  height: alturaGrade,
                  backgroundImage: naMasmorra
                    ? "radial-gradient(circle at 50% 42%, #171c2e 0%, #0b0e18 68%)"
                    : `linear-gradient(rgba(38,32,22,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(38,32,22,0.07) 1px, transparent 1px), url(${pisoDoCenario(estado.cenario)})`,
                }}
              />
              {celulas}

              {estado.mapa.rotulos
                .filter(() => !estado.masmorra?.ativa)
                .map((r) => (
                <span
                  key={`${r.x},${r.y},${r.texto}`}
                  aria-hidden="true"
                  className="serifada pointer-events-none absolute text-[11px] font-bold"
                  style={{
                    left: r.x * CELULA + 4,
                    top: r.y * CELULA + 2,
                    color: "var(--fg)",
                    textShadow: "0 1px 0 var(--card), 0 0 4px var(--card)",
                    zIndex: 3,
                  }}
                >
                  {r.texto}
                </span>
                ))}
              {/* Placa das salas já reveladas (oculta não vaza): nome
                  legível sobre o chão escuro, ✓ = sala limpa. */}
              {estado.masmorra?.salas
                .filter((sala) => sala.revelada)
                .map((sala) => (
                  <span
                    key={sala.id}
                    aria-hidden="true"
                    className={`placa-sala${sala.tipo === "chefao" ? " chefao" : ""}${salaAtual?.id === sala.id ? " atual" : ""}`}
                    style={{
                      left: (sala.x + sala.largura / 2) * CELULA,
                      top: sala.y * CELULA + 3,
                    }}
                  >
                    {sala.tipo === "chefao" ? "👑 " : sala.tipo === "descanso" ? "🔥 " : sala.tipo === "tesouro" ? "💰 " : sala.limpa && sala.tipo !== "entrada" ? "✓ " : ""}
                    {sala.nome}
                  </span>
                ))}

              <svg
                className="pointer-events-none absolute left-0 top-0"
                width={larguraGrade}
                height={alturaGrade}
                style={{ zIndex: 4 }}
                aria-hidden="true"
              >
                {(pendente?.tipo === "mover" || pendente?.tipo === "arrastar") && (
                  <polyline
                    points={pendente.passos
                      .filter(
                        ([x, y]) =>
                          !estado.masmorra?.ativa ||
                          exploradoMasmorra.has(chave(x, y)),
                      )
                      .map(([x, y]) => `${x * CELULA + (pegada(daVez ?? selecionado) * CELULA) / 2},${y * CELULA + (pegada(daVez ?? selecionado) * CELULA) / 2}`).join(" ")}
                    fill="none"
                    stroke="#e07b1f"
                    strokeWidth={5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={0.95}
                  />
                )}
                {linhaVisao && daVez && (
                  <line
                    x1={centroPx(daVez).x}
                    y1={centroPx(daVez).y}
                    x2={centroPx(linhaVisao).x}
                    y2={centroPx(linhaVisao).y}
                    stroke="#d63c2a"
                    strokeWidth={3}
                    strokeDasharray="7 5"
                    opacity={0.95}
                  />
                )}
              </svg>

              {estado.luz !== "clara" && (() => {
                const heroi = estado.combatentes.find((c) => c.lado === "heroi") ?? daVez;
                const cx = heroi ? centroPx(heroi).x : larguraGrade / 2;
                const cy = heroi ? centroPx(heroi).y : alturaGrade / 2;
                const forca = estado.luz === "escuridao" ? 0.62 : naMasmorra ? 0.26 : 0.38;
                return (
                  <div
                    aria-hidden="true"
                    className="iluminacao"
                    style={{
                      background: `radial-gradient(circle 340px at ${cx}px ${cy}px, transparent 0%, rgba(16,12,28,${forca * 0.45}) 55%, rgba(10,8,22,${forca}) 100%)`,
                    }}
                  />
                );
              })()}

              {/* Masmorra: brilho quente das tochas exploradas e do grupo,
                  e selos legíveis em porta/baú/armadilha conhecida.
                  Selo pulsante = ao alcance de interagir agora. */}
              {naMasmorra && (
                <>
                  {(estado.mapa.tiles ?? [])
                    .filter((tl) =>
                      ["tocha", "lareira", "brasero", "velas"].includes(tl.tile) &&
                      exploradoMasmorra.has(chave(tl.x, tl.y)))
                    .map((tl) => (
                      <span
                        key={`brilho-${tl.x},${tl.y}`}
                        aria-hidden="true"
                        className="brilho-tocha"
                        style={{ left: tl.x * CELULA + CELULA / 2, top: tl.y * CELULA + CELULA / 2 }}
                      />
                    ))}
                  {estado.combatentes
                    .filter((c) => (c.lado === "heroi" || c.lado === "aliado") && c.pv > 0)
                    .map((c) => (
                      <span
                        key={`brilho-grupo-${c.id}`}
                        aria-hidden="true"
                        className="brilho-grupo"
                        style={{ left: centroPx(c).x, top: centroPx(c).y }}
                      />
                    ))}
                  {estado.masmorra?.portas
                    .filter((porta) =>
                      porta.descoberta && !porta.aberta &&
                      exploradoMasmorra.has(chave(porta.x, porta.y)))
                    .map((porta) => {
                      const perto = !!daVez && distanciaAteCasa(daVez, porta.x, porta.y) <= 1;
                      return (
                        <span
                          key={porta.id}
                          aria-hidden="true"
                          className={`selo-masmorra porta${porta.trancada ? " trancada" : ""}${porta.secreta ? " secreta" : ""}${perto ? " perto" : ""}`}
                          style={{ left: porta.x * CELULA + CELULA - 11, top: porta.y * CELULA + 2 }}
                        >
                          {porta.secreta ? "?" : porta.trancada ? "🔒" : "🚪"}
                        </span>
                      );
                    })}
                  {estado.masmorra?.baus
                    .filter((bau) => exploradoMasmorra.has(chave(bau.x, bau.y)))
                    .map((bau) => {
                      const perto = !!daVez && distanciaAteCasa(daVez, bau.x, bau.y) <= 1;
                      return (
                        <span
                          key={bau.id}
                          aria-hidden="true"
                          className={`selo-masmorra bau${bau.aberto ? " aberto" : ""}${perto && !bau.aberto ? " perto" : ""}`}
                          style={{ left: bau.x * CELULA + CELULA - 11, top: bau.y * CELULA + 2 }}
                        >
                          {bau.aberto ? "✓" : bau.trancado ? "🔒" : "✨"}
                        </span>
                      );
                    })}
                  {estado.mapa.perigo
                    .filter((cel) =>
                      exploradoMasmorra.has(chave(cel.x, cel.y)) &&
                      !armadilhaOcultaMasmorra(estado, cel.x, cel.y))
                    .map((cel) => (
                      <span
                        key={`armadilha-${cel.x},${cel.y}`}
                        aria-hidden="true"
                        className="selo-masmorra armadilha"
                        style={{ left: cel.x * CELULA + CELULA - 11, top: cel.y * CELULA + 2 }}
                      >
                        ⚠️
                      </span>
                    ))}
                </>
              )}

              {/* Tokens: sprites animados chibi de pé sobre a casa, com
                  sombra no chão; selo de PV, etiqueta e cadeado mantidos.
                  Desenhados de cima para baixo para quem está na frente
                  sobrepor quem está atrás. */}
              {[...estado.combatentes]
                .filter((c) => {
                  if (!estado.masmorra?.ativa) return true;
                  if (c.lado === "heroi" || c.lado === "aliado") return true;
                  if (dormenteMasmorra(estado, c)) return false;
                  if (cena && (cena.atacante.id === c.id || cena.alvo?.id === c.id)) return true;
                  // Fora da vista atual o token some (memória não mostra
                  // onde o monstro está agora).
                  for (let dy = 0; dy < pegada(c); dy++) {
                    for (let dx = 0; dx < pegada(c); dx++) {
                      if (visiveisMasmorra.has(chave(c.x + dx, c.y + dy))) return true;
                    }
                  }
                  return false;
                })
                .sort((a, b) => a.y - b.y || a.x - b.x)
                .map((c) => {
                  const { estadoAnim, direcao, envolvido } = animacaoDoToken(c);
                  return (
                    <div
                      key={c.id}
                      aria-hidden="true"
                      data-combatente={c.id}
                      data-direcao={direcao}
                      className={[
                        "token",
                        c.lado === "inimigo" ? "inimigo" : c.lado === "aliado" ? "aliado" : c.lado === "neutro" ? "neutro" : "",
                        selecionado.id === c.id ? "selecionado" : "",
                        daVez?.id === c.id && !estado.encerrado ? "vez" : "",
                        c.pv <= 0 ? "caido" : "",
                        pegada(c) > 1 ? "grande" : "",
                        c.situacao === "escondido" ? "escondido" : "",
                        c.situacao === "fora" ? "fora" : "",
                        `sprite-${estadoAnim}`,
                        // Impacto da apresentação: tremida/flash no alvo
                        // atingido, desvio no miss, brilho verde na cura.
                        cena && faseCena === "resultado" && cena.alvo?.id === c.id && cena.resultado?.tipo === "dano"
                          ? "atingido"
                          : cena && faseCena === "resultado" && cena.alvo?.id === c.id &&
                              (cena.resultado?.tipo === "esquivou" || cena.resultado?.tipo === "defendeu")
                            ? "esquiva"
                            : cena && faseCena === "resultado" && cena.alvo?.id === c.id && cena.resultado?.tipo === "cura"
                              ? "curado"
                              : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={
                        {
                          // Token sobre a pegada inteira (44×44 por casa):
                          // criatura grande 2×2, enorme 3×3, colossal 6×6
                          // — sprite preenche a área ocupada sem vazar.
                          left: c.x * CELULA,
                          top: c.y * CELULA,
                          width: pegada(c) * CELULA,
                          height: pegada(c) * CELULA,
                          "--pegada": `${pegada(c) * CELULA}px`,
                          // Desvio curto para longe de quem atacou, sem
                          // sair do quadrado da casa.
                          "--esquiva-x": `${-(direcao === "oeste" ? -1 : 1) * 5}px`,
                        } as CSSProperties
                      }
                    >
                      <span className="arte">
                        <SpriteToken
                          key={`${estadoAnim}-${envolvido && cena ? `${cena.titulo}-${faseCena}` : ""}`}
                          combatente={c}
                          estado={estadoAnim}
                          direcao={direcao}
                          animacoesAtivas={animacoesAtivas}
                        />
                      </span>
                      {c.condicoes.length > 0 && c.pv > 0 && (
                        <span className="condicoes-token" aria-hidden="true">
                          {c.condicoes.map((cond, ci) => (
                            <span
                              key={cond}
                              className="condicao-token"
                              style={{
                                animationDuration: `${Math.max(1, c.condicoes.length) * 1.6}s`,
                                animationDelay: `${ci * 1.6}s`,
                                opacity: c.condicoes.length === 1 ? 1 : undefined,
                              }}
                            >
                              <Icone nome={iconeCondicao(cond)} tamanho={18} />
                            </span>
                          ))}
                        </span>
                      )}
                      {c.vital === "sangrando" && (
                        <span className="caido-contador" aria-hidden="true">🩸 {c.pv} PV</span>
                      )}
                      {c.vital === "estabilizado" && (
                        <span className="caido-contador estabilizado" aria-hidden="true">✚ {c.pv} PV</span>
                      )}
                      <span className="pv-badge">{c.vital === "morto" || c.vital === "fora" ? <Icone nome="osso" tamanho={15} /> : c.pv}</span>
                      {!ehControlavel(c) && <span className="cadeado"><Icone nome="escudo-roxo" tamanho={16} /></span>}
                      {c.situacao === "escondido" && <span className="cadeado" style={{ left: -9, right: "auto" }}><Icone nome="olho" tamanho={16} /></span>}
                      <span className="nome-tag">
                        {c.nome}
                        {c.situacao === "fora" ? " (fora)" : c.situacao === "escondido" ? " (escondido)" : ""}
                      </span>
                    </div>
                  );
                })}

              {/* Cursor flutuante da casa em foco (cursor comanda a informação) */}
              {hudVisivel && casaFoco && (
                <div
                  aria-hidden="true"
                  className="cursor-marcador"
                  style={{ left: casaFoco.x * CELULA, top: casaFoco.y * CELULA }}
                >
                  <span>▼</span>
                </div>
              )}

              {/* Esperar: quatro setas sobre a unidade para a direção final */}
              {esperandoDirecao && daVez && (
                <div
                  className="setas-direcao"
                  role="group"
                  aria-label={`Direção final de ${daVez.nome}: escolha para onde ele olha`}
                  style={{ left: centroPx(daVez).x - 66, top: centroPx(daVez).y - 66 }}
                >
                  <button type="button" className="seta-dir dir-n" aria-label="Olhar para o norte" onClick={() => void confirmarDirecao("norte")}>▲</button>
                  <button type="button" className="seta-dir dir-w" aria-label="Olhar para o oeste" onClick={() => void confirmarDirecao("oeste")}>◀</button>
                  <button type="button" className="seta-dir dir-e" aria-label="Olhar para o leste" onClick={() => void confirmarDirecao("leste")}>▶</button>
                  <button type="button" className="seta-dir dir-s" aria-label="Olhar para o sul" onClick={() => void confirmarDirecao("sul")}>▼</button>
                </div>
              )}
          </div>
        </div>

        {/* ===== Apresentação cinematográfica ===== */}
        {cena && (
          <>
            {/* Vinheta: resto da tela escurece, foco nos envolvidos */}
            <div aria-hidden="true" className="cine-vinheta" />
            {/* Faixa de mensagem com o nome da habilidade/ação */}
            <p className="hud-faixa-habilidade" role="status">
              <Icone nome="estrela" tamanho={18} /> {cena.titulo}
              <span>{cena.atacante.nome}{cena.alvo && cena.alvo.id !== cena.atacante.id ? ` × ${cena.alvo.nome}` : ""}</span>
            </p>
            {/* Tocar pula a animação */}
            <button
              type="button"
              className="cine-pular"
              aria-label={`Apresentando ${cena.titulo} de ${cena.atacante.nome}. Toque para pular a animação.`}
              onClick={() => pularCenaRef.current?.()}
            />
            {/* Cut-in de habilidade especial (Grand Chase/Elsword) */}
            {faseCena === "cutin" && (
              <div
                aria-hidden="true"
                className={`cine-cutin ${cena.atacante.lado === "inimigo" ? "direita" : "esquerda"}`}
              >
                <span className="cine-cutin-arte">
                  {cutinAtual ? (
                    <img src={cutinAtual} alt="" draggable={false} decoding="async" />
                  ) : (
                    <span className="cine-cutin-retrato">
                      <Retrato combatente={cena.atacante} />
                      <span className="cine-velocidade" />
                    </span>
                  )}
                </span>
                <span className="cine-cutin-faixa">
                  <span className="cine-cutin-nome">{cena.atacante.nome.replace(/^TESTE — /, "")}</span>
                  <span className="cine-cutin-habilidade"><Icone nome="estrela" tamanho={24} /> {cena.titulo}</span>
                </span>
              </div>
            )}
            {/* Flash na tela no momento do ataque especial */}
            {faseCena === "flash" && <div aria-hidden="true" className="cine-flash" />}
            {/* Dado rolando sobre quem rola, com a conta */}
            {faseCena === "dado" && cena.dado && (
              <div
                className="cine-sobre"
                style={posTela(cena.atacante)}
                role="status"
                aria-label={`${cena.dado.rotulo}: ${cena.dado.valor}${cena.dado.bonus ? ` ${cena.dado.bonus > 0 ? "+" : "−"} ${Math.abs(cena.dado.bonus)} = ${cena.dado.total}` : ""} ${cena.dado.contra}`}
              >
                <DadoRolando valor={cena.dado.valor} critico={cena.dado.critico} falha={cena.dado.falha} />
                <span className={`cine-conta ${cena.dado.critico ? "critico" : ""} ${cena.dado.falha ? "falha" : ""}`}>
                  {cena.dado.critico
                    ? "💥 CRÍTICO! "
                    : cena.dado.falha
                      ? "💀 FALHA CRÍTICA! "
                      : ""}
                  {cena.dado.valor}
                  {cena.dado.bonus !== 0
                    ? ` ${cena.dado.bonus > 0 ? "+" : "−"} ${Math.abs(cena.dado.bonus)} = ${cena.dado.total}`
                    : ""}
                  {cena.dado.contra ? ` ${cena.dado.contra}` : ""}
                </span>
                <span className="cine-titulo-acao">{cena.titulo}</span>
              </div>
            )}
            {/* Resultado sobre o alvo: impacto/miss/cura + dados de dano */}
            {faseCena === "resultado" && cena.resultado && cena.alvo && (
              <div className="cine-sobre" style={posTela(cena.alvo)} role="status" aria-label={cena.resultado.texto}>
                {cena.resultado.tipo === "dano" && (
                  <span aria-hidden="true" className={`cine-impacto ${cena.golpe} ${cena.resultado.critico ? "critico" : ""}`}>
                    <span className="cine-corte um" />
                    <span className="cine-corte dois" />
                    <span className="cine-explosao" />
                  </span>
                )}
                {cena.resultado.tipo === "cura" && <span aria-hidden="true" className="cine-cura-brilho">✚ ✦ ✚</span>}
                {cena.dadosDano && cena.dadosDano.length > 0 && (
                  <span className="cine-dados-dano" aria-hidden="true">
                    {cena.dadosDano.map((grupo, gi) => (
                      <span key={gi} className="cine-grupo-dano">
                        {grupo.dados.map((d, di) => (
                          <span key={di} className="cine-dadinho">{d}</span>
                        ))}
                        <span className="cine-grupo-rotulo">{grupo.rotulo} = {grupo.total}</span>
                      </span>
                    ))}
                  </span>
                )}
                <span
                  className={`cine-resultado ${cena.resultado.tipo} ${cena.resultado.critico ? "critico" : ""}`}
                >
                  {cena.resultado.critico && cena.resultado.tipo === "dano" ? "💥 " : ""}
                  {cena.resultado.texto}
                </span>
              </div>
            )}
          </>
        )}

        {/* Vinheta da masmorra: escurece as bordas e foca o centro */}
        {naMasmorra && <div aria-hidden="true" className="masmorra-vinheta" />}

        {/* ===== HUD sobreposta ===== */}
        {/* Topo esquerdo: na masmorra, nome + sala atual + progresso;
            fora dela, cena e rodada discretos. */}
        <div className="hud-topo-esq">
          {naMasmorra ? (
            <div className="hud-masmorra-topo">
              <p className="hud-cena" title={`${estado.masmorra?.nome} · ${TEMA_MASMORRA_NOMES[estado.masmorra?.tema ?? "cripta"] ?? ""}`}>
                <Icone nome="chave" tamanho={15} /> {estado.masmorra?.nome}
                {!explorando && !estado.encerrado ? ` · Rodada ${estado.rodada}` : ""}
              </p>
              <p className="hud-cena-sub">
                {estado.encerrado
                  ? "Masmorra concluída 👑"
                  : salaAtual
                    ? `📍 ${salaAtual.nome}`
                    : "📍 Corredor"}
                {progressoAtual
                  ? ` · ${progressoAtual.salasDescobertas} sala${progressoAtual.salasDescobertas === 1 ? "" : "s"} · ${progressoAtual.bausAbertos} baú${progressoAtual.bausAbertos === 1 ? "" : "s"}${progressoAtual.chefaoDerrotado ? " · chefão derrotado 👑" : progressoAtual.chefaoRevelado ? " · chefão à vista 👑" : ""}`
                  : ""}
              </p>
            </div>
          ) : (
            <p className="hud-cena" title={`${estado.cena} · ${CENARIO_NOMES[estado.cenario] ?? estado.cenario}${estado.clima ? ` · ${estado.clima}` : ""}`}>
              <Icone nome="espadas-cruzadas" tamanho={15} /> Rodada {estado.rodada}
              {estado.naoLetal ? " · Não-letal" : ""}
            </p>
          )}
        </div>

        {/* Topo centro: instrução contextual */}
        {instrucao && (
          <p className="hud-instrucao" role="status">
            {estado.encerrado && <Icone nome={/vit/i.test(estado.encerrado) ? "coroa" : "osso"} tamanho={17} />}
            {instrucao}
          </p>
        )}

        {/* Topo direito: na masmorra, minimapa do explorado (sem
            spoiler: só o que o grupo já viu); fora dela, terreno/foco. */}
        {naMasmorra ? (
          <button
            type="button"
            className="minimapa-masmorra"
            aria-label={`Minimapa da masmorra: ${progressoAtual?.salasDescobertas ?? 0} salas descobertas, ${progressoAtual?.bausAbertos ?? 0} baús abertos${progressoAtual?.chefaoRevelado ? ", chefão revelado" : ", chefão ainda oculto"}. Toque para abrir o painel da masmorra.`}
            title="Minimapa — só o explorado aparece. Toque para detalhes e legenda."
            onClick={() => { setConfirmarGerarMasmorra(false); setMasmorraAberta(true); }}
          >
            <svg
              viewBox={(() => {
                const exp = estado.masmorra!.explorado.map((k) => k.split(",").map(Number));
                if (!exp.length) return `0 0 ${estado.mapa.largura} ${estado.mapa.altura}`;
                const xs = exp.map((q) => q[0] ?? 0); const ys = exp.map((q) => q[1] ?? 0);
                const x0 = Math.max(0, Math.min(...xs) - 2); const y0 = Math.max(0, Math.min(...ys) - 2);
                const w = Math.max(14, Math.min(estado.mapa.largura, Math.max(...xs) + 3) - x0);
                const h = Math.max(10, Math.min(estado.mapa.altura, Math.max(...ys) + 3) - y0);
                return `${x0} ${y0} ${w} ${h}`;
              })()}
              aria-hidden="true"
              preserveAspectRatio="xMidYMid meet"
            >
              {[...exploradoMasmorra].map((k) => {
                const [x = 0, y = 0] = k.split(",").map(Number);
                const paredeMini = t.paredes.has(k);
                return (
                  <rect
                    key={k}
                    x={x} y={y} width={1.02} height={1.02}
                    fill={paredeMini ? "#3a4157" : "#c9b489"}
                    opacity={paredeMini ? 0.85 : 0.95}
                  />
                );
              })}
              {estado.masmorra?.portas
                .filter((porta) => porta.descoberta && exploradoMasmorra.has(chave(porta.x, porta.y)))
                .map((porta) => (
                  <rect
                    key={porta.id}
                    x={porta.x + 0.18} y={porta.y + 0.18} width={0.64} height={0.64}
                    fill={porta.aberta ? "#8a7a55" : porta.trancada ? "#e0a83c" : "#f3d27a"}
                  />
                ))}
              {estado.masmorra?.baus
                .filter((bau) => exploradoMasmorra.has(chave(bau.x, bau.y)))
                .map((bau) => (
                  <circle
                    key={bau.id}
                    cx={bau.x + 0.5} cy={bau.y + 0.5} r={0.42}
                    fill={bau.aberto ? "#7a6a4a" : "#ffd94d"}
                    stroke="#5c4510" strokeWidth={0.12}
                  />
                ))}
              {progressoAtual?.chefaoRevelado && (() => {
                const chefao = estado.combatentes.find((c) => c.id === estado.masmorra?.chefaoId);
                return chefao ? (
                  <circle
                    cx={chefao.x + pegada(chefao) / 2} cy={chefao.y + pegada(chefao) / 2}
                    r={0.85} fill="#d63c2a" stroke="#fff3d6" strokeWidth={0.18}
                  />
                ) : null;
              })()}
              {estado.combatentes
                .filter((c) => (c.lado === "heroi" || c.lado === "aliado") && c.pv > 0)
                .map((c) => (
                  <circle
                    key={`mini-${c.id}`}
                    className="minimapa-grupo"
                    cx={c.x + 0.5} cy={c.y + 0.5} r={c.lado === "heroi" ? 0.8 : 0.6}
                    fill="#35d0e6" stroke="#062a33" strokeWidth={0.18}
                  />
                ))}
            </svg>
            <span className="minimapa-rotulo" aria-hidden="true">
              🧭 {progressoAtual?.salasDescobertas ?? 0} {(progressoAtual?.salasDescobertas ?? 0) === 1 ? "sala" : "salas"} · {progressoAtual?.bausAbertos ?? 0} {(progressoAtual?.bausAbertos ?? 0) === 1 ? "baú" : "baús"}
            </span>
          </button>
        ) : (
          <div className="hud-topo-dir" title={`${LUZ_NOMES[estado.luz]} · grade ${estado.mapa.largura}×${estado.mapa.altura}`}>
            <p className="hud-terreno">
              {posicaoTexto(foco.x, foco.y)} · {focoTerreno} · {focoAltura}h
              {focoOcupante ? ` · ${focoOcupante.nome.replace(/^TESTE — /, "")}` : ""}
            </p>
          </div>
        )}

        {/* Esquerda: só os tokens da ordem de turnos, sem janela */}
        {hudVisivel && (
          <nav className="hud-tempo" aria-label="Ordem de turnos">
            {tempoGirado.map(({ chaveFila, id, indice, ehVez: ehVezFila, ehProximo }) => {
              const c = estado.combatentes.find((q) => q.id === id);
              if (!c) return null;
              const ehVez = ehVezFila && !estado.encerrado;
              return (
                <button
                  key={chaveFila}
                  type="button"
                  aria-label={`${c.nome}, ${indice + 1}º na iniciativa (${c.iniciativa}), ${c.pv} de ${c.pvMax} PV${c.vital === "sangrando" ? ", sangrando" : c.vital === "estabilizado" ? ", estabilizado e inconsciente" : c.vital === "morto" ? ", morto" : ""}${c.pv > 0 && reacoesRestantes(c) === 0 ? ", reação de contra-ataque usada" : ""}${ehVez ? ", vez atual" : ehProximo ? ", próximo a agir" : ""}`}
                  aria-pressed={selecionado.id === c.id}
                  onClick={() => {
                    setSelecionadoId(c.id);
                    setCasaFoco({ x: c.x, y: c.y });
                    setPendente(null);
                    centralizar(c, { aproximar: true });
                  }}
                  className={`hud-tempo-item ${ehVez ? "vez" : ""} ${ehProximo ? "proximo" : ""} ${selecionado.id === c.id ? "sel" : ""} ${c.lado === "inimigo" ? "inimigo" : c.lado === "neutro" ? "neutro" : "aliado"}`}
                  style={{ opacity: c.pv > 0 ? 1 : 0.45 }}
                >
                  <span className="hud-tempo-col">
                    <span className="hud-tempo-retrato">
                      <Retrato combatente={c} />
                    </span>
                    {c.vital === "sangrando" && (
                      <span className="hud-tempo-sangrando" aria-hidden="true">🩸{c.pv}</span>
                    )}
                    {c.vital === "estabilizado" && (
                      <span className="hud-tempo-sangrando estabilizado" aria-hidden="true">✚{c.pv}</span>
                    )}
                    {c.pv > 0 && c.vital === "consciente" && reacoesRestantes(c) === 0 && (
                      <span className="hud-tempo-reacao" aria-hidden="true">↩️ usada</span>
                    )}
                    <span className="hud-tempo-pv" aria-hidden="true">
                      <span
                        className={c.pv / c.pvMax <= 0.25 ? "critico" : c.pv / c.pvMax <= 0.5 ? "baixo" : ""}
                        style={{ width: `${Math.max(0, Math.min(100, (c.pv / c.pvMax) * 100))}%` }}
                      />
                    </span>
                  </span>
                  {/* Nome ao lado do retrato só em tela larga (tablet/
                      desktop): no celular a fila continua só tokens. */}
                  <span className="hud-tempo-nome-largo" aria-hidden="true">
                    {c.nome.replace(/^TESTE — /, "")}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Registro recolhível */}
        {logAberto && (
          <div className="hud-log pb-safe" aria-label="Registro da batalha">
            <div className="hud-folha-cabeca">
              <p className="hud-nome"><Icone nome="pergaminho" tamanho={17} /> Registro</p>
              <button type="button" className="hud-botao" aria-label="Fechar registro" onClick={() => setLogAberto(false)}>✕ Fechar</button>
            </div>
            <div ref={logRef} aria-live="polite" className="hud-log-corpo">
              {estado.log.map((linha, i) => (
                <p key={i} style={linha.startsWith("🎲") ? { color: "#35d0e6", fontWeight: 600 } : undefined}>
                  {linha}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Base: menus dinâmicos + cartões + rodapé discreto */}
        <div className="hud-base pb-safe">
          {mensagem && (
            <p className="hud-mensagem" role="status">
              {mensagem}
            </p>
          )}
          {(erroSalvar || salvamento === "salvando") && (
            <div
              className={`hud-mensagem hud-salvar${erroSalvar ? " erro" : ""}`}
              role={erroSalvar ? "alert" : "status"}
            >
              <span>
                {erroSalvar || "💾 Salvando o resultado no servidor…"}
              </span>
              {erroSalvar && (
                <button
                  type="button"
                  className="hud-botao"
                  onClick={tentarSalvarAgora}
                >
                  Salvar agora
                </button>
              )}
              {backupRestaurado && (
                <button
                  type="button"
                  className="hud-botao"
                  onClick={descartarBackup}
                >
                  Usar versão do servidor
                </button>
              )}
            </div>
          )}

          {/* Menu de comandos lateral (Mover / Agir / Esperar / Status /
              Auto): só aparece no turno de unidade controlável; comando já
              usado fica acinzentado. Agir abre Atacar, Habilidades, Bolsa,
              Letal/Não-letal e Rolar. Auto é o autocontrole de aliados. */}
          {ofertaContra && (
            <div className="hud-contra" role="group" aria-label={`Contra-ataque disponível para ${ofertaContra.defensorNome}`}>
              <p className="previa-titulo">
                ↩️ Contra-ataque de {ofertaContra.defensorNome}?
              </p>
              <p>
                {ofertaContra.motivoTexto} Gastar a reação ({ofertaContra.restantes}/{ofertaContra.limite} restante{ofertaContra.restantes > 1 ? "s" : ""})
                para revidar com {ofertaContra.armaNome}?
              </p>
              <dl className="previa-grade">
                <div className="previa-linha">
                  <dt>Chance de acerto</dt>
                  <dd>{ofertaContra.chance}% ({sinal(ofertaContra.bonus)} vs Defesa {ofertaContra.defesa})</dd>
                </div>
                <div className="previa-linha">
                  <dt>Dano se acertar</dt>
                  <dd>{ofertaContra.danoTexto}</dd>
                </div>
              </dl>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="hud-botao pronto flex-1"
                  onClick={() => responderContraAtaque(true)}
                  aria-label={`Contra-atacar ${ofertaContra.atacanteNome} com ${ofertaContra.armaNome}`}
                >
                  ↩️ Contra-atacar
                </button>
                <button
                  type="button"
                  className="hud-botao cancelar flex-1"
                  onClick={() => responderContraAtaque(false)}
                  aria-label="Deixar passar e guardar a reação"
                >
                  Deixar passar
                </button>
              </div>
            </div>
          )}

          {vezDoHeroi && daVez && hudVisivel && !pendente && !esperandoDirecao && !ofertaContra && (
            <nav className="hud-comandos" aria-label="Menu de comandos">
              {!selecionadoEhDaVez && (
                <button
                  type="button"
                  className="hud-botao destaque"
                  onClick={() => {
                    setSelecionadoId(daVez.id);
                    setPendente(null);
                    centralizar(daVez, { aproximar: true });
                  }}
                >
                  <Icone nome="seta" tamanho={18} /> Voltar para {daVez.nome}
                </button>
              )}
              <button
                type="button"
                className={`hud-botao ${modo === "mover" && !submenu ? "ativo" : ""}${daVez.moveu ? " feito" : ""}`}
                aria-pressed={modo === "mover" && !submenu}
                disabled={ocupado || daVez.moveu}
                title={daVez.moveu ? "Movimento já usado neste turno" : `Mover até ${movimentoEfetivo(daVez)} quadros (casas azuis)`}
                onClick={() => {
                  setModo("mover");
                  setSubmenu(null);
                  setPendente(null);
                  setSelecionadoId(daVez.id);
                }}
              >
                <Icone nome="botas" tamanho={18} /> Mover{daVez.moveu ? " ✓" : ""}
              </button>
              {estaQueimando(daVez) && (
                <button
                  type="button"
                  className="hud-botao destaque"
                  disabled={ocupado || daVez.moveu}
                  title={
                    daVez.moveu
                      ? "Apagar as chamas custa a ação de movimento — já usada neste turno"
                      : "Ação de movimento + Reflexos CD 15: sucesso apaga o Queimando 🔥, falha continua queimando"
                  }
                  aria-label={`Apagar as chamas de ${daVez.nome} (ação de movimento, Reflexos CD 15)`}
                  onClick={() => void apagarChamasJogador()}
                >
                  <Icone nome="fogo" tamanho={18} /> Apagar chamas 🔥
                </button>
              )}
              {naMasmorra && (
                <button
                  type="button"
                  className={`hud-botao${daVez.agiu ? " feito" : ""}`}
                  disabled={ocupado || daVez.agiu}
                  title="Percepção: procura armadilhas no chão/baú e portas secretas por perto"
                  aria-label={`Procurar armadilhas e portas secretas com Percepção de ${daVez.nome}`}
                  onClick={() => { setSubmenu(null); setSelecionadoId(daVez.id); void executarProcurar(); }}
                >
                  <Icone nome="lupa" tamanho={18} /> Procurar{daVez.agiu ? " ✓" : ""}
                </button>
              )}
              <button
                type="button"
                className={`hud-botao ${submenu ? "ativo" : ""}${daVez.agiu ? " feito" : ""}`}
                aria-expanded={!!submenu}
                disabled={ocupado || daVez.agiu}
                title={daVez.agiu ? "Ação já usada neste turno" : "Atacar, habilidades, bolsa, letal/não-letal e rolar"}
                onClick={() => { setSubmenu(submenu ? null : "agir"); setSelecionadoId(daVez.id); }}
              >
                <Icone nome="espadas-cruzadas" tamanho={20} /> Agir{daVez.agiu ? " ✓" : ""}
              </button>
              {desfazerMov && desfazerMov.id === daVez.id && !daVez.agiu && (
                <button type="button" className="hud-botao" disabled={ocupado} onClick={desfazerMovimento}
                  aria-label="Desfazer o movimento deste turno">
                  <Icone nome="caixa-seta" tamanho={19} /> Desfazer movimento
                </button>
              )}
              <button type="button" className="hud-botao fim" disabled={ocupado} onClick={fimDoTurno}
                aria-label={explorando ? "Passar a vez escolhendo a direção final" : "Esperar: encerrar o turno escolhendo a direção final"}>
                <Icone nome="sono" tamanho={20} /> {explorando ? "Passar" : "Esperar"}
              </button>
              {!explorando && (
                <button
                  type="button"
                  className="hud-botao"
                  aria-expanded={fichaAberta}
                  onClick={() => { setSelecionadoId(daVez.id); setFichaAberta((v) => !v); }}
                >
                  <Icone nome="livro" tamanho={20} /> Status
                </button>
              )}
              {(!naMasmorra || temAliados) && (
              <button
                type="button"
                className={`hud-botao ${autocontrole ? "ativo" : ""}`}
                aria-pressed={autocontrole}
                disabled={ocupado}
                title={autocontrole
                  ? "Auto ligado: aliados agem pelo mestre, seguindo suas ordens do chat. Toque para controlar os aliados na tela."
                  : "Auto desligado: você controla os aliados na tela. Toque para devolver os aliados ao mestre."}
                aria-label={`Auto: autocontrole de aliados ${autocontrole ? "ligado (mestre)" : "desligado (eu controlo)"}`}
                onClick={alternarAutocontrole}
              >
                <Icone nome="escudo-roxo" tamanho={18} /> Auto {autocontrole ? "●" : "○"}
              </button>
              )}
            </nav>
          )}

          {vezDoHeroi && daVez && hudVisivel && !pendente && !esperandoDirecao && submenu === "agir" && (
            <div className="hud-agir" role="group" aria-label="Agir">
              {estado.masmorra?.ativa && (
                <button
                  type="button"
                  className="hud-botao largo"
                  disabled={ocupado || daVez.agiu}
                  title="Percepção: procura armadilhas no chão/baú e portas secretas por perto (ação padrão)"
                  aria-label={`Procurar armadilhas e portas secretas com Percepção de ${daVez.nome}`}
                  onClick={() => { setSubmenu(null); void executarProcurar(); }}
                >
                  <Icone nome="lupa" tamanho={18} /> Procurar 🔎
                </button>
              )}
              <button
                type="button"
                className={`hud-botao largo ${modo === "atacar" ? "ativo" : ""}`}
                aria-pressed={modo === "atacar"}
                disabled={ocupado || daVez.agiu}
                onClick={() => {
                  setModo("atacar");
                  setSubmenu(null);
                  setPendente(null);
                  setSelecionadoId(daVez.id);
                }}
              >
                <span className="hud-item-icone"><Icone nome="espadas-cruzadas" tamanho={28} /></span>
                <span className="hud-item-texto"><strong>Atacar</strong><small>{armaDe(daVez).nome} +{armaDe(daVez).ataque} · dano {danoTexto(armaDe(daVez))}{/flecha de fogo/i.test(armaDe(daVez).nome) ? " + 1d6 de fogo e Queimando 🔥 ao acertar" : ""} · alcance {alcanceEfetivoArma(daVez, armaDe(daVez))} (casas vermelhas)</small><MostraArea fonte={armaDe(daVez)} cdPadrao={10 + daVez.atributos.des} /><AplicaEfeitos vinculos={vinculosDaArma(armaDe(daVez))} /></span>
              </button>
              <button type="button" className="hud-botao largo" disabled={ocupado}
                aria-haspopup="true"
                onClick={() => setSubmenu("habilidades")}>
                <span className="hud-item-icone"><Icone nome="livro-magia" tamanho={28} /></span>
                <span className="hud-item-texto"><strong>Habilidades</strong><small>{daVez.habilidades.length} habilidade(s) · PM {daVez.pm}/{daVez.pmMax}</small></span>
              </button>
              <button type="button" className="hud-botao largo" disabled={ocupado}
                onClick={() => setSubmenu("bolsa")}>
                <span className="hud-item-icone"><Icone nome="bau" tamanho={28} /></span>
                <span className="hud-item-texto"><strong>Bolsa</strong><small>Itens do grupo</small></span>
              </button>
              <button type="button" className="hud-botao largo" disabled={ocupado}
                aria-haspopup="true"
                onClick={() => setSubmenu("ajuda")}>
                <span className="hud-item-icone"><Icone nome="cruz-cura" tamanho={28} /></span>
                <span className="hud-item-texto"><strong>Ajuda</strong><small>Primeiros Socorros, item de cura, levantar, arrastar e tratamento de aliado</small></span>
              </button>
              <button
                type="button"
                className={`hud-botao largo ${estado.naoLetal ? "ativo" : ""}`}
                aria-pressed={estado.naoLetal}
                disabled={ocupado}
                onClick={alternarNaoLetal}
              >
                <span className="hud-item-icone"><Icone nome={estado.naoLetal ? "coracao" : "gota-sangue"} tamanho={28} /></span>
                <span className="hud-item-texto"><strong>{estado.naoLetal ? "Não-letal" : "Letal"}</strong><small>{estado.naoLetal ? "−5 nos ataques, alvo cai sem morrer" : "Dano normal"}</small></span>
              </button>
              <button type="button" className="hud-botao largo" disabled={ocupado}
                onClick={() => { setSubmenu(null); void rolarLivre(); }}>
                <span className="hud-item-icone"><Icone nome="dado" tamanho={28} /></span>
                <span className="hud-item-texto"><strong>Rolar</strong><small>1d20 livre, registrado no log</small></span>
              </button>
              {/* Sem Descanso em combate: descanso é noite de pelo menos
                  8h fora da batalha, com local do mestre ou item de
                  dormir — nunca um turno ganhando vida. */}
              <button type="button" className="hud-botao largo cancelar" onClick={cancelarUmPasso}>
                <Icone nome="caixa-x" tamanho={19} /> Voltar
              </button>
            </div>
          )}

          {vezDoHeroi && daVez && hudVisivel && submenu === "habilidades" && (
            <div className="hud-submenu" role="group" aria-label="Habilidades">
              <button type="button" className="hud-botao cancelar" onClick={cancelarUmPasso}>
                <Icone nome="caixa-x" tamanho={18} /> Voltar para Agir
              </button>
              {daVez.habilidades.length === 0 && <p>Sem habilidades especiais.</p>}
              {daVez.habilidades.map((h) => {
                if (h.id === "marca-da-presa") {
                  return (
                    <button key={h.id} type="button" className={`hud-botao largo ${modo === "marca" ? "ativo" : ""}`}
                      aria-pressed={modo === "marca"} disabled={ocupado || daVez.moveu || daVez.pm < custoPmComEfeitos(daVez, h.custoPm)}
                      onClick={() => { setSubmenu(null); setModo("marca"); setPendente(null); setSelecionadoId(daVez.id); setMensagem("Toque num inimigo a até 8 quadros para marcar como presa."); }}>
                      <span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={30} /></span>
                      <span className="hud-item-texto"><strong>{h.nome}</strong>{h.custoPm ? <span className={`hud-custo-pm${daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " sem-pm" : ""}`}>{custoPmComEfeitos(daVez, h.custoPm)} PM{daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " · sem PM" : ""}</span> : null}<small>{h.descricao}</small><MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span>
                    </button>
                  );
                }
                if (h.id === "golpe-relampago") {
                  return (
                    <button key={h.id} type="button" className={`hud-botao largo ${golpeArmado ? "ativo" : ""}`}
                      aria-pressed={golpeArmado} disabled={ocupado || daVez.agiu || daVez.pm < custoPmComEfeitos(daVez, h.custoPm)}
                      onClick={() => { setSubmenu(null); setGolpeArmado((v) => !v); setModo("atacar"); setSelecionadoId(daVez.id); setMensagem(golpeArmado ? "Golpe Relâmpago desarmado." : "Golpe Relâmpago armado: o próximo ataque será duplo (−1 PM). Toque no alvo."); }}>
                      <span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={30} /></span>
                      <span className="hud-item-texto"><strong>{h.nome}</strong>{h.custoPm ? <span className={`hud-custo-pm${daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " sem-pm" : ""}`}>{custoPmComEfeitos(daVez, h.custoPm)} PM{daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " · sem PM" : ""}</span> : null}<small>{h.descricao}</small><MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span>
                    </button>
                  );
                }
                if (h.id === "controlar-plantas") {
                  return (
                    <button key={h.id} type="button" className={`hud-botao largo ${modo === "plantas" ? "ativo" : ""}`}
                      aria-pressed={modo === "plantas"} disabled={ocupado || daVez.agiu || daVez.pm < custoPmComEfeitos(daVez, h.custoPm)}
                      onClick={() => { setSubmenu(null); setModo("plantas"); setPendente(null); setSelecionadoId(daVez.id); setMensagem("Toque numa casa a até 6 quadros: as raízes prendem quem estiver no raio de 2."); }}>
                      <span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={30} /></span>
                      <span className="hud-item-texto"><strong>{h.nome}</strong>{h.custoPm ? <span className={`hud-custo-pm${daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " sem-pm" : ""}`}>{custoPmComEfeitos(daVez, h.custoPm)} PM{daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " · sem PM" : ""}</span> : null}<small>{h.descricao}</small><MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span>
                    </button>
                  );
                }
                if (h.id === "armadura-allihanna") {
                  const ativa = daVez.condicoes.some((c) => c.startsWith("Armadura de Allihanna"));
                  return (
                    <button key={h.id} type="button" className="hud-botao largo"
                      disabled={ocupado || ativa || daVez.moveu || daVez.pm < custoPmComEfeitos(daVez, h.custoPm)} onClick={ativarArmadura}>
                      <span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={30} /></span>
                      <span className="hud-item-texto"><strong>{h.nome}{ativa ? " (ativa)" : ""}</strong>{h.custoPm ? <span className={`hud-custo-pm${daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " sem-pm" : ""}`}>{custoPmComEfeitos(daVez, h.custoPm)} PM{daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " · sem PM" : ""}</span> : null}<small>{h.descricao}</small><MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span>
                    </button>
                  );
                }
                if (h.efeito !== "texto" || vinculosDaHabilidade(h).length > 0 || areaDaFonte(h)) {
                  const vinculosH = vinculosDaHabilidade(h);
                  const emSiOuAliados =
                    vinculosH.length > 0 &&
                    vinculosH.every((v) => v.alvo === "si" || v.alvo === "aliados" || v.alvo === "todos");
                  return (
                    <button key={h.id} type="button"
                      className={`hud-botao largo ${modo === "habilidade" && habilidadeAtiva === h.id ? "ativo" : ""}`}
                      aria-pressed={modo === "habilidade" && habilidadeAtiva === h.id}
                      disabled={ocupado || daVez.agiu || daVez.pm < custoPmComEfeitos(daVez, h.custoPm)}
                      onClick={() => {
                        if (!areaDaFonte(h) && ((h.efeito === "buff" && h.alcance === 0) || emSiOuAliados)) {
                          setPendente({ tipo: "habilidade", habilidadeId: h.id, alvoId: daVez.id });
                          return;
                        }
                        setHabilidadeAtiva(h.id);
                        setSubmenu(null);
                        setModo("habilidade");
                        setPendente(null);
                        setSelecionadoId(daVez.id);
                        setMensagem(
                          areaDaFonte(h)
                            ? `${h.nome} é em área: toque numa casa para mirar o centro/direção — quem estiver na área é atingido.`
                            : h.efeito === "cura" || h.efeito === "buff"
                              ? `${h.nome}: toque num aliado a até ${h.alcance} quadros.`
                              : `${h.nome}: toque num inimigo a até ${h.alcance} quadros.`,
                        );
                      }}>
                      <span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={30} /></span>
                      <span className="hud-item-texto"><strong>{h.nome}</strong>{h.custoPm ? <span className={`hud-custo-pm${daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " sem-pm" : ""}`}>{custoPmComEfeitos(daVez, h.custoPm)} PM{daVez.pm < custoPmComEfeitos(daVez, h.custoPm) ? " · sem PM" : ""}</span> : null}<small>{h.descricao}</small><MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span>
                    </button>
                  );
                }
                return (
                  <p key={h.id} className="hud-linha-icone"><span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={28} /></span><span><strong>{h.nome}:</strong> {h.descricao}<MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span></p>
                );
              })}
            </div>
          )}

          {vezDoHeroi && daVez && hudVisivel && submenu === "bolsa" && (
            <div className="hud-submenu" role="group" aria-label="Bolsa">
              <button type="button" className="hud-botao cancelar" onClick={cancelarUmPasso}>
                <Icone nome="caixa-x" tamanho={18} /> Voltar para Agir
              </button>
              {estado.itens.map((item) => (
                <button key={item.id} type="button"
                  className={`hud-botao largo ${(modo === "cura" || modo === "item") && itemAtivo === item.id ? "ativo" : ""}`}
                  disabled={ocupado || item.quantidade <= 0 || daVez.agiu || (item.efeito === "texto" && !areaDaFonte(item))}
                  onClick={() => {
                    setItemAtivo(item.id);
                    setSubmenu(null);
                    if (areaDaFonte(item)) {
                      setModo("item"); setPendente(null); setSelecionadoId(daVez.id);
                      setMensagem(`${item.nome} é em área: toque numa casa para mirar o centro/direção — quem estiver na área é atingido.`);
                    } else if (item.efeito === "cura") {
                      setModo("cura"); setPendente(null); setSelecionadoId(daVez.id);
                      setMensagem(`Toque num aliado a até ${item.alcance} quadro(s) (ou em si mesmo) para usar ${item.nome}.`);
                    } else if (item.efeito === "dano") {
                      setModo("item"); setPendente(null); setSelecionadoId(daVez.id);
                      setMensagem(`Toque num inimigo a até ${item.alcance} quadros para usar ${item.nome}.`);
                    } else if (item.efeito === "buff") {
                      setPendente({ tipo: "pocao", alvoId: daVez.id, itemId: item.id });
                    }
                  }}>
                  <span className="hud-item-icone"><Icone nome={iconeItem(item)} tamanho={30} /></span>
                  <span className="hud-item-texto"><strong>{item.nome}</strong><span className="hud-qtd">×{item.quantidade}</span><small>{item.descricao}</small><MostraArea fonte={item} cdPadrao={10 + daVez.atributos.des} /><AplicaEfeitos vinculos={vinculosDoItem(item)} /></span>
                </button>
              ))}
              {estado.itens.length === 0 && <p>Bolsa vazia.</p>}
            </div>
          )}

          {vezDoHeroi && daVez && hudVisivel && submenu === "ajuda" && (() => {
            const adjacentes = estado.combatentes.filter(
              (c) => c.id !== daVez.id && (c.lado === "heroi" || c.lado === "aliado") && distanciaEntre(daVez, c) <= 1,
            );
            const itensCura = estado.itens.filter((i) => i.efeito === "cura" && i.quantidade > 0);
            const { bonus: bonusCuraAtual, semMaleta } = bonusCuraEfetivo(estado, daVez);
            const opcoes: ReactNode[] = [];
            // Levantar-se (si mesmo, caído consciente)
            if (daVez.condicoes.includes("Caído")) {
              opcoes.push(
                <button key="levantar-se" type="button" className="hud-botao largo"
                  disabled={ocupado || daVez.moveu}
                  onClick={() => setPendente({ tipo: "ajuda", acao: "levantar", alvoId: daVez.id })}>
                  <span className="hud-item-icone"><Icone nome="botas" tamanho={28} /></span>
                  <span className="hud-item-texto"><strong>Levantar-se</strong><small>Ação de movimento{daVez.moveu ? " — já se moveu neste turno" : ""}</small></span>
                </button>,
              );
            }
            for (const alvo of adjacentes) {
              if (alvo.vital === "sangrando") {
                opcoes.push(
                  <button key={`ps-${alvo.id}`} type="button" className="hud-botao largo"
                    disabled={ocupado || daVez.agiu}
                    onClick={() => setPendente({ tipo: "ajuda", acao: "primeiros-socorros", alvoId: alvo.id })}>
                    <span className="hud-item-icone"><Icone nome="cruz-cura" tamanho={28} /></span>
                    <span className="hud-item-texto">
                      <strong>Primeiros Socorros em {alvo.nome}</strong>
                      <small>🩸 sangrando ({alvo.pv} PV, morre em {limiarMorte(alvo)}) · Cura {sinal(bonusCuraAtual)} vs CD 15 · {chanceTeste(bonusCuraAtual, 15)}%{semMaleta ? " · −5 sem maleta" : ""} · ação padrão</small>
                    </span>
                  </button>,
                );
              }
              if (estaCaidoInconsciente(alvo)) {
                for (const item of itensCura) {
                  const completa = /po[çc][ãa]o/i.test(item.nome);
                  opcoes.push(
                    <button key={`item-${item.id}-${alvo.id}`} type="button" className="hud-botao largo"
                      disabled={ocupado || daVez.agiu || (completa && daVez.moveu)}
                      onClick={() => setPendente({ tipo: "cura", alvoId: alvo.id, itemId: item.id })}>
                      <span className="hud-item-icone"><Icone nome={iconeItem(item)} tamanho={28} /></span>
                      <span className="hud-item-texto">
                        <strong>{item.nome} em {alvo.nome}</strong>
                        <small>Cura {item.dados[0]}d{item.dados[1]}{item.dados[2] ? `+${item.dados[2]}` : ""} PV · ×{item.quantidade} · {completa ? "ação completa (poção em inconsciente)" : "ação padrão"} · estabiliza/acorda</small>
                      </span>
                    </button>,
                  );
                }
                opcoes.push(
                  <button key={`arrastar-${alvo.id}`} type="button" className="hud-botao largo"
                    disabled={ocupado || daVez.moveu || daVez.agiu}
                    onClick={() => {
                      setArrastarAlvoId(alvo.id);
                      setSubmenu(null);
                      setModo("arrastar");
                      setPendente(null);
                      setSelecionadoId(daVez.id);
                      setMensagem(`Escolha para onde arrastar ${alvo.nome} inconsciente (casas azuis, metade do deslocamento).`);
                    }}>
                    <span className="hud-item-icone"><Icone nome="escudo-ciano" tamanho={28} /></span>
                    <span className="hud-item-texto">
                      <strong>Arrastar {alvo.nome}</strong>
                      <small>Ação completa · metade do deslocamento levando o aliado (regra da casa) · fica carregado/protegido</small>
                    </span>
                  </button>,
                );
                if (alvo.carregadoPorId === daVez.id) {
                  opcoes.push(
                    <button key={`soltar-${alvo.id}`} type="button" className="hud-botao largo"
                      disabled={ocupado || daVez.moveu}
                      onClick={() => setPendente({ tipo: "ajuda", acao: "soltar", alvoId: alvo.id })}>
                      <span className="hud-item-icone"><Icone nome="escudo-verde" tamanho={28} /></span>
                      <span className="hud-item-texto"><strong>Soltar {alvo.nome}</strong><small>Deixa protegido no chão · ação de movimento</small></span>
                    </button>,
                  );
                }
              }
              if (alvo.pv > 0 && alvo.condicoes.includes("Caído")) {
                opcoes.push(
                  <button key={`levantar-${alvo.id}`} type="button" className="hud-botao largo"
                    disabled={ocupado || daVez.moveu}
                    onClick={() => setPendente({ tipo: "ajuda", acao: "levantar", alvoId: alvo.id })}>
                    <span className="hud-item-icone"><Icone nome="botas" tamanho={28} /></span>
                    <span className="hud-item-texto"><strong>Levantar {alvo.nome}</strong><small>Aliado consciente caído · ação de movimento</small></span>
                  </button>,
                );
              }
              const efeito = efeitoContinuo(alvo);
              if (efeito && alvo.vital !== "morto") {
                const treinado = curaTreinada(daVez);
                opcoes.push(
                  <button key={`trat-${alvo.id}`} type="button" className="hud-botao largo"
                    disabled={ocupado || daVez.moveu || daVez.agiu || !treinado}
                    title={treinado ? undefined : "Tratamento exige treinamento em Cura"}
                    onClick={() => setPendente({ tipo: "ajuda", acao: "tratamento", alvoId: alvo.id })}>
                    <span className="hud-item-icone"><Icone nome="veneno" tamanho={28} /></span>
                    <span className="hud-item-texto">
                      <strong>Tratar {efeito.nome} de {alvo.nome}</strong>
                      <small>{treinado ? `Cura ${sinal(bonusCuraAtual)} vs CD ${efeito.cd} · ${chanceTeste(bonusCuraAtual, efeito.cd)}% · ação completa · +5 no próximo Fortitude` : "Exige treinamento em Cura"}</small>
                    </span>
                  </button>,
                );
              }
            }
            // Tratamento em si mesmo (veneno/doença), com −5.
            const efeitoProprio = efeitoContinuo(daVez);
            if (efeitoProprio && curaTreinada(daVez)) {
              const { bonus } = bonusCuraEfetivo(estado, daVez, { emSiMesmo: true });
              opcoes.push(
                <button key="trat-si" type="button" className="hud-botao largo"
                  disabled={ocupado || daVez.moveu || daVez.agiu}
                  onClick={() => setPendente({ tipo: "ajuda", acao: "tratamento", alvoId: daVez.id })}>
                  <span className="hud-item-icone"><Icone nome="veneno" tamanho={28} /></span>
                  <span className="hud-item-texto">
                    <strong>Tratar {efeitoProprio.nome} em si mesmo</strong>
                    <small>Cura {sinal(bonus)} (−5 em si mesmo) vs CD {efeitoProprio.cd} · ação completa · +5 no próximo Fortitude</small>
                  </span>
                </button>,
              );
            }
            const caidosLonge = estado.combatentes.filter(
              (c) => c.id !== daVez.id && (c.lado === "heroi" || c.lado === "aliado") &&
                estaCaidoInconsciente(c) && distanciaEntre(daVez, c) > 1,
            );
            return (
              <div className="hud-submenu" role="group" aria-label="Ajuda a aliado">
                <button type="button" className="hud-botao cancelar" onClick={cancelarUmPasso}>
                  <Icone nome="caixa-x" tamanho={18} /> Voltar para Agir
                </button>
                <p className="hud-suave">
                  Cura de {daVez.nome}: {sinal(bonusCura(daVez))}{curaTreinada(daVez) ? " (treinado)" : ""}
                  {temMaleta(estado, daVez) ? " · com maleta de medicamentos" : " · sem maleta de medicamentos (−5)"}
                </p>
                {opcoes}
                {opcoes.length === 0 && (
                  <p>
                    Nenhum aliado adjacente precisando de ajuda agora.
                    {caidosLonge.length > 0
                      ? ` ${caidosLonge.map((c) => `${c.nome} está ${c.vital === "sangrando" ? `sangrando (${c.pv} PV)` : `estabilizado (${c.pv} PV)`} a ${distanciaEntre(daVez, c)} quadros`).join("; ")} — mova-se até ficar ao lado dele.`
                      : " Primeiros Socorros, item de cura, levantar, arrastar e tratamento pedem aliado adjacente."}
                  </p>
                )}
              </div>
            );
          })()}

          {pendente && (
            <div className="hud-confirmar" role="group" aria-label="Prévia da ação — confirmar ou cancelar">
              {previa && (
                <p className="previa-titulo">
                  <Icone nome="olho" tamanho={18} /> Prévia: {previa.titulo}
                  {previa.custoPm > 0 && <span className="hud-custo-pm">−{previa.custoPm} PM ({daVez?.pm} → {Math.max(0, (daVez?.pm ?? 0) - previa.custoPm)})</span>}
                </p>
              )}
              <p>{textoPendente}</p>
              {previa && previa.linhas.length > 0 && (
                <dl className="previa-grade">
                  {previa.linhas.map((linha) => (
                    <div key={linha.rotulo} className="previa-linha">
                      <dt>{linha.rotulo}</dt>
                      <dd>{linha.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {previa?.barra && (() => {
                const { alvo, delta, tipo } = previa.barra;
                const atualPct = Math.max(0, Math.min(100, (alvo.pv / alvo.pvMax) * 100));
                const deltaPct = Math.max(0, Math.min(tipo === "dano" ? atualPct : 100 - atualPct, (delta / alvo.pvMax) * 100));
                const esperado = tipo === "dano" ? Math.round(alvo.pv - delta) : Math.min(alvo.pvMax, Math.round(alvo.pv + delta));
                return (
                  <div className="previa-barra-wrap" aria-label={`PV de ${alvo.nome}: ${alvo.pv} de ${alvo.pvMax}; esperado após a ação, cerca de ${esperado}`}>
                    <span className="previa-barra-rotulo"><Icone nome="coracao" tamanho={15} /> PV {alvo.pv}/{alvo.pvMax} → ~{esperado}/{alvo.pvMax}</span>
                    <span className="previa-barra">
                      <span className="previa-barra-atual" style={{ width: `${atualPct}%` }} />
                      <span
                        className={`previa-barra-delta ${tipo}`}
                        style={tipo === "dano"
                          ? { left: `${atualPct - deltaPct}%`, width: `${deltaPct}%` }
                          : { left: `${atualPct}%`, width: `${deltaPct}%` }}
                      />
                    </span>
                    <span className="previa-barra-nota">{tipo === "dano" ? "trecho hachurado: PV que pode ser perdido (média)" : "trecho hachurado: PV que pode ser recuperado (média)"}</span>
                  </div>
                );
              })()}
              <div className="flex gap-1.5">
                <button type="button" className="hud-botao pronto flex-1" disabled={ocupado} onClick={() => void confirmar()}>
                  <Icone nome="caixa-check" tamanho={20} /> Confirmar
                </button>
                <button type="button" className="hud-botao cancelar flex-1" disabled={ocupado} onClick={cancelarUmPasso} aria-label="Cancelar e voltar um passo">
                  <Icone nome="caixa-x" tamanho={20} /> Cancelar (voltar)
                </button>
              </div>
            </div>
          )}

          {hudVisivel && !submenu && !pendente && !ofertaContra && (
            <div className="hud-cartoes">
              <div className="hud-cartao-esq" key={daVez?.id ?? "sem-vez"}>{daVez ? cartaoHud(daVez, "Personagem da vez") : null}</div>
              {alvoPendente && daVez && <span className="hud-vs" aria-hidden="true">×</span>}
              <div className="hud-cartao-dir" key={alvoCartao?.id ?? "sem-alvo"}>{alvoCartao ? cartaoHud(alvoCartao, alvoPendente ? "Alvo da ação" : "Unidade sob o cursor") : null}</div>
            </div>
          )}

          {/* Rodapé discreto */}
          {!submenu && !pendente && !ofertaContra && (
          <div className="hud-rodape">
            <button type="button" className="hud-rodape-botao" aria-pressed={zoomTudo} title="Visão do mapa todo / voltar ao zoom (tecla V)"
              onClick={alternarVisao}>
              <Icone nome={zoomTudo ? "lupa" : "pergaminho"} tamanho={17} /> {zoomTudo ? "Zoom" : "Visão"}
            </button>
            <button type="button" className="hud-rodape-botao" aria-label="Diminuir zoom mantendo o personagem em foco" title="Diminuir zoom no personagem (tecla −)"
              onClick={() => zoomNoPersonagem(1 / 1.3)}>
              <Icone nome="lupa" tamanho={15} /> −
            </button>
            <button type="button" className="hud-rodape-botao" aria-label="Aumentar zoom mantendo o personagem em foco" title="Aumentar zoom no personagem (tecla +)"
              onClick={() => zoomNoPersonagem(1.3)}>
              <Icone nome="lupa" tamanho={15} /> +
            </button>
            <button type="button" className="hud-rodape-botao"
              aria-label={`Focar em ${(selecionado ?? daVez)?.nome ?? "personagem"}`} title="Focar no personagem (tecla F)"
              onClick={() => centralizar(selecionado ?? daVez, { aproximar: true })}>
              <Icone nome="olho" tamanho={15} /> Focar
            </button>
            <button type="button" className="hud-rodape-botao" aria-pressed={logAberto} title="Registro da batalha (tecla L)"
              onClick={() => setLogAberto((v) => !v)}>
              <Icone nome="pergaminho" tamanho={17} /> Registro
            </button>
            {!naMasmorra && (
              <>
                <button type="button" className="hud-rodape-botao" aria-pressed={!hudVisivel}
                  aria-label="Alternar exibição da HUD" title="Mostrar/esconder a HUD (tecla H)"
                  onClick={() => setHudVisivel((v) => !v)}>
                  <Icone nome="olho" tamanho={16} /> HUD
                </button>
                <button type="button" className={`hud-rodape-botao ${mapaAberto ? "ativo" : ""}`} aria-expanded={mapaAberto}
                  onClick={() => { setCenarioSel(estado.cenario); setTamanhoSel("automatico"); setMapaAberto((v) => !v); }}>
                  <Icone nome="pergaminho" tamanho={17} /> Mapa
                </button>
              </>
            )}
            <button type="button" className="hud-rodape-botao" aria-expanded={fichaAberta}
              onClick={() => setFichaAberta((v) => !v)}>
              <Icone nome="livro" tamanho={17} /> Status
            </button>
            {!naMasmorra && (
            <button type="button" className={`hud-rodape-botao ${wikiEfeitosAberta ? "ativo" : ""}`} aria-expanded={wikiEfeitosAberta}
              aria-label="Wiki de Efeitos: consultar condições, buffs, debuffs, venenos, doenças e perigos"
              title="Wiki de Efeitos — só consulta; os efeitos entram espontaneamente pelo jogo"
              onClick={() => setWikiEfeitosAberta((v) => !v)}>
              <Icone nome="livro" tamanho={17} /> Wiki
            </button>
            )}
            {/* Na masmorra o painel abre pelo minimapa (topo direito). */}
            {!naMasmorra && (
            <button type="button" className={`hud-rodape-botao ${masmorraAberta ? "ativo" : ""}`} aria-expanded={masmorraAberta}
              aria-label="Masmorra: gerar mapa com salas ocultas, armadilhas, baús e chefão, e ver o progresso da exploração"
              title="Masmorra procedural — salas ocultas, armadilhas, baús e chefão"
              onClick={() => { setConfirmarGerarMasmorra(false); setMasmorraAberta((v) => !v); }}>
              <Icone nome="chave" tamanho={17} /> Masmorra
            </button>
            )}
            {foraDeCombateDescanso(estado) && (() => {
              const permissao = permissaoDescanso(estado);
              return (
            <button type="button" className="hud-rodape-botao" disabled={ocupado}
              aria-expanded={descansoAberto}
              aria-label={permissao.liberado
                ? `Descanso de 8 horas ${permissao.local ? `em ${permissao.local}` : `com ${permissao.item?.nome ?? "item de dormir"}`}`
                : `Descanso travado: ${permissao.motivo}`}
              title={permissao.liberado
                ? "Descanso de 8h fora de combate: condição do lugar, cuidados prolongados e socorro a aliado caído"
                : permissao.motivo}
              onClick={abrirDescanso}>
              <Icone nome="sono" tamanho={17} /> {permissao.liberado ? "Descanso" : "🔒 Descanso"}
            </button>
              );
            })()}
          </div>
          )}
          {/* Dica de atalhos: só desktop com mouse/teclado (CSS) */}
          {!naMasmorra && (
          <p className="hud-atalhos" aria-hidden="true">
            Setas/WASD cursor · Enter confirma · Esc volta · +/− zoom · F focar · V visão · L registro · H HUD · roda do mouse move a câmera, Ctrl+roda aproxima
          </p>
          )}
        </div>

        {/* Descanso fora de combate: folha inferior com condição da noite,
            socorro a aliado caído, cuidados prolongados e antes → depois */}
        {descansoAberto && foraDeCombateDescanso(estado) && (() => {
          const grupo = estado.combatentes.filter((c) => c.lado === "heroi" || c.lado === "aliado");
          const caidos = grupo.filter((c) => estaCaidoInconsciente(c));
          const itensCura = estado.itens.filter((i) => i.efeito === "cura" && i.quantidade > 0);
          const cuidador = estado.combatentes.find((c) => c.id === cuidadorId);
          const cuidadorValido = !!cuidador && cuidador.pv > 0 && curaTreinada(cuidador);
          const maxPacientes = cuidador?.nivel ?? 0;
          const pacientesSel = pacientesIds.filter((id) => grupo.some((c) => c.id === id));
          const permissao = permissaoDescanso(estado);
          return (
            <aside className="hud-painel hud-descanso pb-safe" aria-label={permissao.liberado ? "Descanso de 8 horas fora de combate" : "Socorro fora de combate, descanso travado"}>
              <div className="hud-folha-cabeca">
                <p className="hud-nome"><Icone nome="sono" tamanho={18} /> {permissao.liberado ? "Descanso — noite de 8h" : "Socorro fora de combate"}</p>
                <button type="button" className="hud-botao" aria-label="Voltar à tela de descanso" onClick={() => { setDescansoAberto(false); setDescansoTelaAberta(true); }}>
                  ✕ Fechar
                </button>
              </div>
              {caidos.length > 0 && (
                <div className="hud-descanso-bloco">
                  <p><strong>🆘 Aliado caído — socorra antes de dormir</strong></p>
                  {caidos.map((alvo) => (
                    <div key={alvo.id} className="hud-descanso-linha">
                      <span>
                        {alvo.nome}: {alvo.vital === "sangrando" ? `🩸 sangrando, ${alvo.pv} PV (morre em ${limiarMorte(alvo)})` : `✚ estabilizado, ${alvo.pv} PV`}
                      </span>
                      <span className="hud-descanso-acoes">
                        {alvo.vital === "sangrando" && (
                          <button type="button" className="hud-botao" disabled={ocupado}
                            aria-label={`Primeiros Socorros em ${alvo.nome}`}
                            onClick={() => void socorrerForaDeCombate(alvo.id, "primeiros-socorros")}>
                            <Icone nome="cruz-cura" tamanho={16} /> Primeiros Socorros
                          </button>
                        )}
                        {itensCura.map((item) => (
                          <button key={item.id} type="button" className="hud-botao" disabled={ocupado}
                            aria-label={`Usar ${item.nome} em ${alvo.nome}`}
                            onClick={() => void socorrerForaDeCombate(alvo.id, item.id)}>
                            <Icone nome={iconeItem(item)} tamanho={16} /> {item.nome} ×{item.quantidade}
                          </button>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {!permissao.liberado && (
                <div className="hud-descanso-bloco">
                  <p><strong>🔒 Descanso travado</strong></p>
                  <p className="hud-suave">{permissao.motivo} Descanso é noite de pelo menos 8h fora de combate — aqui só dá para socorrer quem caiu.</p>
                </div>
              )}
              {permissao.liberado && (
              <>
              <div className="hud-descanso-bloco" role="radiogroup" aria-label="Condição de descanso do lugar">
                <p><strong>Condição do lugar</strong> <span className="hud-suave">{permissao.local
                  ? `(local do mestre: ${permissao.local}; troque aqui se o lugar mudou)`
                  : `(dormindo com ${permissao.item?.nome ?? "item de dormir"}, reutilizável e sem consumir; no relento, ruim ou normal)`}</span></p>
                <div className="hud-descanso-opcoes">
                  {(Object.keys(DESCANSO_NOMES) as CondicaoDescanso[]).map((cond) => (
                    <button key={cond} type="button" role="radio" aria-checked={descansoCondicaoSel === cond}
                      className={`hud-botao ${descansoCondicaoSel === cond ? "ativo" : ""}`}
                      disabled={!permissao.local && (cond === "confortavel" || cond === "luxuosa")}
                      title={!permissao.local && (cond === "confortavel" || cond === "luxuosa") ? "Confortável/luxuosa só em local do mestre (estalagem/quarto)" : undefined}
                      onClick={() => setDescansoCondicaoSel(cond)}>
                      {DESCANSO_NOMES[cond]}
                      <small>
                        {cond === "ruim" ? "relento · metade do nível" : cond === "normal" ? "estalagem · nível" : cond === "confortavel" ? "dobro do nível" : "triplo do nível"}
                      </small>
                    </button>
                  ))}
                </div>
                <label className="hud-descanso-check">
                  <input type="checkbox" aria-label="Descanso interrompido, menos de 8 horas, sem recuperação" checked={descansoInterrompido}
                    onChange={(e) => setDescansoInterrompido(e.target.checked)} />
                  Descanso interrompido (menos de 8h de sono — sem recuperação de PV/PM)
                </label>
              </div>
              <div className="hud-descanso-bloco">
                <label className="hud-descanso-check">
                  <input type="checkbox" aria-label="Cuidados Prolongados, 1 hora, Cura CD 15 treinado" checked={cuidadosAtivos} disabled={descansoInterrompido}
                    onChange={(e) => setCuidadosAtivos(e.target.checked)} />
                  Cuidados Prolongados (1h, Cura CD 15, só treinado: +1 PV por nível no dia)
                </label>
                {cuidadosAtivos && (
                  <>
                    <label className="hud-descanso-linha">
                      <span>Cuidador</span>
                      <select aria-label="Cuidador dos cuidados prolongados" className="hud-botao" value={cuidadorId}
                        onChange={(e) => setCuidadorId(e.target.value)}>
                        {grupo.filter((c) => c.pv > 0).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome} — Cura {sinal(bonusCura(c))}{curaTreinada(c) ? " (treinado)" : " (sem treinamento)"} · até {c.nivel} paciente(s)
                          </option>
                        ))}
                      </select>
                    </label>
                    {!cuidadorValido && (
                      <p className="hud-suave">Cuidados Prolongados exigem treinamento em Cura — escolha um cuidador treinado ou desmarque.</p>
                    )}
                    {cuidadorValido && (
                      <>
                        <p className="hud-suave">
                          Pacientes (máx. {maxPacientes}, nível do cuidador) — teste de Cura {sinal(bonusCuraEfetivo(estado, cuidador).bonus)} vs CD 15 para cada um
                          {bonusCuraEfetivo(estado, cuidador).semMaleta ? " (−5 sem maleta de medicamentos)" : ""}:
                        </p>
                        <div className="hud-descanso-opcoes">
                          {grupo.filter((c) => c.vital !== "morto").map((c) => {
                            const marcado = pacientesSel.includes(c.id);
                            return (
                              <button key={c.id} type="button" aria-pressed={marcado}
                                className={`hud-botao ${marcado ? "ativo" : ""}`}
                                disabled={!marcado && pacientesSel.length >= maxPacientes}
                                onClick={() => setPacientesIds(marcado ? pacientesSel.filter((id) => id !== c.id) : [...pacientesSel, c.id])}>
                                {marcado ? "✓ " : ""}{c.nome}<small>+{c.nivel} PV se passar</small>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
              <div className="hud-descanso-bloco" aria-label="Prévia do descanso, antes e depois">
                <p><strong>Antes → depois</strong> <span className="hud-suave">(cuidados só entram se o teste passar)</span></p>
                {grupo.map((c) => {
                  const base = descansoInterrompido || c.vital === "morto" ? 0 : recuperacaoDescanso(c.nivel, descansoCondicaoSel);
                  const extra = cuidadosAtivos && cuidadorValido && pacientesSel.includes(c.id) ? c.nivel : 0;
                  const pvDepois = c.vital === "morto" ? c.pv : Math.min(c.pvMax, c.pv + base + extra);
                  const pmDepois = Math.min(c.pmMax, c.pm + base);
                  return (
                    <p key={c.id} className="hud-descanso-linha">
                      <span>{c.nome} (Nv {c.nivel}){c.vital === "morto" ? " 💀" : c.vital === "sangrando" ? " 🩸" : c.vital === "estabilizado" ? " ✚" : ""}</span>
                      <span>PV {c.pv} → {pvDepois}/{c.pvMax} · PM {c.pm} → {pmDepois}/{c.pmMax}{base ? ` (+${base}${extra ? `, cuidados +${extra}` : ""})` : ""}</span>
                    </p>
                  );
                })}
              </div>
              {estado.ultimoDescanso && (
                <p className="hud-suave">
                  Último descanso: {DESCANSO_NOMES[estado.ultimoDescanso.condicao].toLowerCase()}
                  {estado.ultimoDescanso.interrompido ? " (interrompido)" : ""}
                  {estado.ultimoDescanso.cuidadosProlongados ? `, cuidados de ${estado.ultimoDescanso.cuidadorNome}` : ""} —{" "}
                  {estado.ultimoDescanso.resultados.map((r) => `${r.nome} PV ${r.pvAntes}→${r.pvDepois}, PM ${r.pmAntes}→${r.pmDepois}`).join(" · ")}
                </p>
              )}
              </>
              )}
              <div className="flex gap-1.5">
                {permissao.liberado && (
                <button type="button" className="hud-botao pronto flex-1" disabled={ocupado || (cuidadosAtivos && !cuidadorValido)}
                  onClick={() => void descansar()}>
                  <Icone nome="sono" tamanho={19} /> {descansoInterrompido ? "Registrar descanso interrompido" : "Dormir 8h e recuperar"}
                </button>
                )}
                <button type="button" className="hud-botao cancelar flex-1" disabled={ocupado} onClick={() => { setDescansoAberto(false); setDescansoTelaAberta(true); }}>
                  <Icone nome="caixa-x" tamanho={19} /> Cancelar
                </button>
              </div>
            </aside>
          );
        })()}

        {/* Ficha & Status do selecionado (sobreposta, recolhível) */}
        {fichaAberta && hudVisivel && (
          <aside className="hud-painel hud-ficha pb-safe" aria-label={`Ficha e status de ${selecionado.nome}`}>
            <div className="flex items-start gap-2">
              <span className={`hud-ficha-retrato ${selecionado.lado === "inimigo" ? "inimigo" : "aliado"}`}>
                <Retrato combatente={selecionado} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="hud-nome">{selecionado.nome}</p>
                <p className="hud-classe">
                  {selecionado.classe} · Nv {selecionado.nivel} · {posicaoTexto(selecionado.x, selecionado.y)}
                  {selecionadoEhDaVez && !estado.encerrado ? " · vez atual" : ""}
                </p>
              </div>
              <button type="button" className="hud-botao" aria-label="Fechar ficha" onClick={() => setFichaAberta(false)}>
                ✕
              </button>
            </div>
            {selecionado.lado === "inimigo" ? (
              <p>
                <Icone nome="escudo-roxo" tamanho={17} /> Inimigo do mestre — só dá para inspecionar o visível: {estadoAparente(selecionado)}
                {t.cobertura.has(chave(selecionado.x, selecionado.y)) ? ", em cobertura (+4 Def)" : ""}
                {(t.elevacao.get(chave(selecionado.x, selecionado.y)) ?? 0) > 0 ? ", em terreno elevado" : ""}
                {selecionado.condicoes.length > 0 ? `, ${selecionado.condicoes.join(", ")}` : ""}. Mover, atacar e
                usar habilidades ou itens por ele é do mestre.
                {(selecionado.armadura || selecionado.aparencia) && (
                  <span className="hud-linha-icone" style={{ marginTop: 6 }}>
                    <span className="hud-item-icone"><Icone nome={iconeArmadura(selecionado.armadura || selecionado.aparencia)} tamanho={28} /></span>
                    <span>{selecionado.armadura || selecionado.aparencia}</span>
                    <span className="hud-item-icone"><Icone nome={iconeArma(armaSelecionado.nome, armaSelecionado.icone)} tamanho={28} /></span>
                    <span>{armaSelecionado.nome}<AplicaEfeitos vinculos={vinculosDaArma(armaSelecionado)} /></span>
                  </span>
                )}
              </p>
            ) : (
              <>
                <p className="hud-linha-icone">
                  <Icone nome="coracao" tamanho={17} /> PV {selecionado.pv}/{selecionado.pvMax} ·{" "}
                  <Icone nome="gota-azul" tamanho={17} /> PM {selecionado.pm}/{selecionado.pmMax} ·{" "}
                  <Icone nome="escudo-ciano" tamanho={17} /> Defesa{" "}
                  {defesaEfetiva(t, selecionado)}
                  {t.cobertura.has(chave(selecionado.x, selecionado.y)) ? " (cobertura +4)" : ""} · Movimento{" "}
                  {movimentoEfetivo(selecionado)} quadros
                  {!ehControlavel(selecionado)
                    ? " · autocontrole do mestre"
                    : selecionado.lado === "aliado"
                      ? " · sob seu controle"
                      : ""}
                </p>
                <p>
                  Fortitude {selecionado.fort >= 0 ? "+" : ""}{selecionado.fort} · Reflexos{" "}
                  {selecionado.ref >= 0 ? "+" : ""}{selecionado.ref} · Vontade {selecionado.von >= 0 ? "+" : ""}
                  {selecionado.von} · Iniciativa {selecionado.iniciativa}
                </p>
                <p className="hud-linha-icone">
                  <Icone nome="cruz-cura" tamanho={17} />
                  <span>
                    <strong>Estado:</strong>{" "}
                    {selecionado.vital === "sangrando"
                      ? `🩸 sangrando e inconsciente (${selecionado.pv} PV, morre em ${limiarMorte(selecionado)}; Constituição ${sinal(selecionado.atributos.con)} CD 15 no início do turno dele)`
                      : selecionado.vital === "estabilizado"
                        ? `✚ estabilizado e inconsciente (${selecionado.pv} PV, morre em ${limiarMorte(selecionado)})`
                        : selecionado.vital === "morto"
                          ? `💀 morto (${selecionado.pv} PV)`
                          : selecionado.condicoes.includes("Caído")
                            ? "caído no chão, consciente (Levantar no menu Ajuda)"
                            : "consciente"}
                    {selecionado.carregadoPorId
                      ? ` · carregado/protegido por ${estado.combatentes.find((c) => c.id === selecionado.carregadoPorId)?.nome ?? ""}`
                      : ""}
                    {" · "}Cura {sinal(bonusCura(selecionado))}{curaTreinada(selecionado) ? " (treinado)" : ""}
                    {temMaleta(estado, selecionado) ? " · com maleta de medicamentos" : " · sem maleta (−5 em Cura)"}
                    {efeitoContinuo(selecionado)
                      ? ` · ${efeitoContinuo(selecionado)?.nome} (CD ${efeitoContinuo(selecionado)?.cd}, tratamento no menu Ajuda)`
                      : ""}
                    {selecionado.tratamentoBonusFort > 0
                      ? ` · +${selecionado.tratamentoBonusFort} no próximo Fortitude (tratamento)`
                      : ""}
                  </span>
                </p>
                {Object.values(selecionado.atributos).some((v) => v !== 0) && (
                  <p>
                    FOR {selecionado.atributos.for} · DES {selecionado.atributos.des} · CON{" "}
                    {selecionado.atributos.con} · INT {selecionado.atributos.int} · SAB {selecionado.atributos.sab}{" "}
                    · CAR {selecionado.atributos.car}
                  </p>
                )}
                {selecionado.pericias && <p className="hud-suave">{selecionado.pericias}</p>}
                {(selecionado.armadura || selecionado.aparencia) && (
                  <p className="hud-linha-icone">
                    <span className="hud-item-icone"><Icone nome={iconeArmadura(selecionado.armadura || selecionado.aparencia)} tamanho={30} /></span>
                    <span><strong>Armadura:</strong> {selecionado.armadura || selecionado.aparencia} · Defesa {defesaEfetiva(t, selecionado)}</span>
                  </p>
                )}
                <p className="hud-linha-icone">
                  <span className="hud-item-icone"><Icone nome={iconeArma(armaSelecionado.nome, armaSelecionado.icone)} tamanho={30} /></span>
                  <span><strong>Ataque:</strong> {armaSelecionado.nome} +{armaSelecionado.ataque} · dano{" "}
                  {danoTexto(armaSelecionado)} · alcance {alcanceEfetivoArma(selecionado, armaSelecionado)} quadro
                  {alcanceEfetivoArma(selecionado, armaSelecionado) > 1 ? "s" : ""} ({(alcanceEfetivoArma(selecionado, armaSelecionado) * 1.5).toLocaleString("pt-BR")}{" "}
                  m) · crítico {armaSelecionado.criticoMargem}/x{armaSelecionado.criticoMult}
                  <MostraArea fonte={armaSelecionado} cdPadrao={10 + selecionado.atributos.des} />
                  {selecionado.marcaAlvoId
                    ? ` · presa marcada: ${estado.combatentes.find((c) => c.id === selecionado.marcaAlvoId)?.nome ?? ""} (+1d4)`
                    : ""}</span>
                </p>
                {armaSelecionado.descricao && (
                  <p className="hud-suave">{armaSelecionado.descricao}</p>
                )}
                {vinculosDaArma(armaSelecionado).length > 0 && (
                  <p className="hud-suave">
                    <AplicaEfeitos vinculos={vinculosDaArma(armaSelecionado)} />
                  </p>
                )}
                {selecionadoEhDaVez && vezDoHeroi && selecionado.armas.length > 1 && (
                  <p className="flex flex-wrap gap-1.5">
                    {selecionado.armas.map((arma, i) => (
                      <button key={arma.nome} type="button"
                        className={`hud-botao ${i === selecionado.armaAtual ? "ativo" : ""}`}
                        aria-pressed={i === selecionado.armaAtual} onClick={() => trocarArma(i)}>
                        <Icone nome={iconeArma(arma.nome, arma.icone)} tamanho={19} /> {arma.nome} (alcance {alcanceEfetivoArma(selecionado, arma)}{areaDaFonte(arma) ? ", em área" : ""})
                      </button>
                    ))}
                  </p>
                )}
                <p>
                  <Icone nome="pedra" tamanho={17} /> <strong>Tamanho:</strong>{" "}
                  {TAMANHO_NOMES[categoriaTamanho(selecionado)]} — ocupa {pegada(selecionado)}×{pegada(selecionado)} quadro{pegada(selecionado) > 1 ? "s" : ""}
                  {pegada(selecionado) > 1 ? ` (${(pegada(selecionado) * 1.5).toLocaleString("pt-BR")} m de espaço e alcance natural)` : ""}
                </p>
                <p>
                  <Icone nome="botas" tamanho={17} /> <strong>Movimento:</strong>{" "}
                  {selecionadoEhDaVez && vezDoHeroi
                    ? selecionado.moveu
                      ? "já usado neste turno"
                      : `${movimentoEfetivo(selecionado)} quadros (casas laranja no modo Mover)`
                    : `${movimentoEfetivo(selecionado)} quadros por turno`}
                  {selecionado.condicoes.includes("Enredado") ? " — Enredado, metade do normal" : ""}
                </p>
                <p className="hud-linha-icone"><Icone nome="olho" tamanho={17} /> <strong>Alvos e visão:</strong></p>
                <ul className="ml-4 list-disc">
                  {alvosDoSelecionado.map((alvo) => {
                    const d = distanciaEntre(selecionado, alvo);
                    const visao = visaoEntre(t, selecionado, alvo);
                    const noAlcance = alcanca(estado, t, selecionado, alvo, armaSelecionado);
                    const precisa = Math.max(2, defesaEfetiva(t, alvo) - armaSelecionado.ataque);
                    return (
                      <li key={alvo.id}>
                        {alvo.nome} — {d} quadro{d > 1 ? "s" : ""} ({(d * 1.5).toLocaleString("pt-BR")} m) · visão{" "}
                        {visao ? "livre" : "bloqueada por obstáculo"}
                        {t.cobertura.has(chave(alvo.x, alvo.y)) ? " · em cobertura (+4 Def)" : ""} · Defesa{" "}
                        {defesaEfetiva(t, alvo)} —{" "}
                        {noAlcance ? `pode atacar agora (precisa ${precisa}+)` : d > alcanceEfetivoArma(selecionado, armaSelecionado) ? "fora do alcance da arma" : "sem visão para atacar"}
                      </li>
                    );
                  })}
                  {alvosDoSelecionado.length === 0 && <li>Nenhum oponente de pé.</li>}
                </ul>
                <p>
                  <Icone nome="pedra" tamanho={17} /> <strong>Obstáculos:</strong> paredes bloqueiam movimento e visão
                  {obstaculoProximo ? ` (mais perto: ${obstaculoProximo.rotulo}, a ${obstaculoProximo.d} quadros)` : ""};
                  cobertura +4 na Defesa; terreno difícil e água custam 2; elevação +1 ataque/+2 dano/+1 alcance;
                  perigo é melhor evitar.
                </p>
                {selecionado.habilidades.map((h) => (
                  <p key={h.id} className="hud-linha-icone">
                    <span className="hud-item-icone"><Icone nome={iconeHabilidade(h)} tamanho={28} /></span>
                    <span><strong>{h.nome}</strong>{h.custoPm ? ` (${h.custoPm} PM)` : ""}: {h.descricao}<MostraArea fonte={h} cdPadrao={h.cd} /><AplicaEfeitos vinculos={vinculosDaHabilidade(h)} /></span>
                  </p>
                ))}
                {!ehControlavel(selecionado) && (
                  <p className="hud-linha-icone"><Icone nome="escudo-roxo" tamanho={17} /> {selecionado.nome} está em autocontrole do mestre — dê as ordens no chat ou desligue o autocontrole no menu Mapa.</p>
                )}
                {ehControlavel(selecionado) && selecionado.lado === "aliado" && (
                  <p className="hud-linha-icone"><Icone nome="play" tamanho={17} /> {selecionado.nome} está sob seu controle: na vez dele, mova, ataque e use habilidades e itens pela tela.</p>
                )}
              </>
            )}
            {selecionado.condicoes.length > 0 && (
              <p className="hud-condicoes">
                {selecionado.condicoes.map((c) => (
                  <span key={c} className="hud-condicao"><Icone nome={iconeCondicao(c)} tamanho={15} /> {c}</span>
                ))}
              </p>
            )}
            {estado.descricao && <p className="hud-suave">{estado.descricao}</p>}
          </aside>
        )}


        {/* Wiki de Efeitos: só consulta, sem aplicar/remover nada */}
        {wikiEfeitosAberta && (
          <WikiEfeitos estado={estado} onFechar={() => setWikiEfeitosAberta(false)} />
        )}

        {/* Masmorra procedural: progresso sem spoiler + gerar nova */}
        {masmorraAberta && (
          <section className="hud-painel hud-masmorra pb-safe" aria-label="Masmorra">
            <div className="flex items-start gap-2">
              <p className="hud-nome flex-1">
                <Icone nome="chave" tamanho={19} /> Masmorra
                {estado.masmorra?.ativa ? ` — ${estado.masmorra.nome}` : ""}
              </p>
              <button type="button" className="hud-botao" aria-label="Fechar painel da masmorra"
                onClick={() => setMasmorraAberta(false)}>
                ✕
              </button>
            </div>
            {estado.masmorra?.ativa ? (
              <>
                <p className="hud-suave">
                  {TEMA_MASMORRA_NOMES[estado.masmorra.tema] ?? estado.masmorra.tema} ·{" "}
                  {TAMANHO_MASMORRA_NOMES[estado.masmorra.tamanho] ?? estado.masmorra.tamanho} ·{" "}
                  nível {estado.masmorra.nivel}
                  {estado.masmorra.concluida ? " · concluída 👑" : ""}
                </p>
                {(() => {
                  const progresso = progressoMasmorra(estado) ?? {
                    salasDescobertas: 0, bausAbertos: 0,
                    chefaoRevelado: false, chefaoDerrotado: false,
                  };
                  return (
                    <p className="hud-suave">
                      Salas descobertas: {progresso.salasDescobertas} · baús abertos:{" "}
                      {progresso.bausAbertos}
                      {progresso.chefaoDerrotado
                        ? " · chefão derrotado 👑"
                        : progresso.chefaoRevelado
                          ? " · chefão à vista! 👑"
                          : " · chefão ainda oculto em alguma sala…"}
                    </p>
                  );
                })()}
                <p className="hud-suave">
                  <strong>Objetivo:</strong> explore as salas ocultas, saqueie os baús e
                  derrote o chefão no fundo. Toque numa casa azul para mover; porta/baú
                  ao lado, toque para interagir; <strong>Procurar</strong> acha armadilhas
                  e portas secretas. O minimapa só mostra o que você já viu.
                </p>
                <ul className="masmorra-legenda" aria-label="Legenda dos selos da masmorra">
                  <li>🚪 porta fechada</li>
                  <li>🔒 trancada (Ladinagem, Força ou chave)</li>
                  <li>? porta secreta descoberta</li>
                  <li>✨ baú com tesouro</li>
                  <li>⚠️ armadilha conhecida</li>
                  <li>✓ sala limpa / baú aberto</li>
                  <li>👑 chefão (quando revelado)</li>
                </ul>
                {vezDoHeroi && daVez && selecionadoEhDaVez && !estado.encerrado && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button type="button" className="hud-botao" disabled={ocupado || daVez.agiu}
                      aria-label={`Procurar armadilhas e portas secretas com Percepção de ${daVez.nome}`}
                      onClick={() => { setMasmorraAberta(false); void executarProcurar(); }}>
                      <Icone nome="lupa" tamanho={17} /> Procurar 🔎
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="hud-suave">
                Gere uma masmorra de tamanho variável com várias salas escondidas na
                névoa, armadilhas, encontros com monstros, baús de tesouro e um chefão
                na câmara mais profunda. O grupo atual entra pela sala de entrada com
                PV/PM e itens preservados.
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <label htmlFor="masmorra-tamanho-sel">Tamanho</label>
              <select id="masmorra-tamanho-sel" aria-label="Tamanho da masmorra" className="hud-botao"
                value={masmorraTamanhoSel} onChange={(e) => setMasmorraTamanhoSel(e.target.value)}>
                <option value="pequena">Pequena · ~6 salas</option>
                <option value="media">Média · ~8 salas</option>
                <option value="grande">Grande · ~11 salas</option>
                <option value="enorme">Enorme · ~15 salas</option>
              </select>
              <label htmlFor="masmorra-tema-sel">Tema</label>
              <select id="masmorra-tema-sel" aria-label="Tema da masmorra" className="hud-botao"
                value={masmorraTemaSel} onChange={(e) => setMasmorraTemaSel(e.target.value)}>
                <option value="cripta">Cripta</option>
                <option value="caverna">Caverna</option>
                <option value="ruinas">Ruínas</option>
                <option value="templo">Templo</option>
              </select>
              <label htmlFor="masmorra-nivel-sel">Nível</label>
              <input id="masmorra-nivel-sel" aria-label="Nível da masmorra" className="hud-botao"
                type="number" min={1} max={20} value={masmorraNivelSel}
                onChange={(e) => setMasmorraNivelSel(Number(e.target.value) || 1)}
                style={{ width: 64 }} />
              <button type="button" className="hud-botao destaque" disabled={ocupado}
                aria-label={confirmarGerarMasmorra
                  ? "Confirmar: gerar masmorra substituindo a cena atual"
                  : "Gerar masmorra com o grupo atual"}
                onClick={() => void gerarMasmorraUI()}>
                <Icone nome="portal-azul" tamanho={18} />{" "}
                {confirmarGerarMasmorra
                  ? "Certeza? Substituir a cena"
                  : estado.masmorra?.ativa
                    ? "Gerar outra masmorra"
                    : "Gerar masmorra"}
              </button>
              {confirmarGerarMasmorra && (
                <span className="hud-suave w-full">
                  Isso substitui a cena atual pela masmorra nova — o grupo entra com
                  PV/PM e itens de agora.
                </span>
              )}
            </div>
          </section>
        )}

        {/* Interação com porta/baú da masmorra */}
        {interacao && estado.masmorra?.ativa && daVez && (() => {
          const porta = interacao.tipo === "porta"
            ? estado.masmorra.portas.find((p) => p.id === interacao.id)
            : undefined;
          const bau = interacao.tipo === "bau"
            ? estado.masmorra.baus.find((b) => b.id === interacao.id)
            : undefined;
          if (!porta && !bau) return null;
          const cd = (porta ?? bau)?.cd ?? 15;
          const trancado = porta ? porta.trancada : !!bau?.trancado;
          const bonusLadinagem = bonusPericiaMasmorra(daVez, "Ladinagem", daVez.atributos.des);
          const bonusForca = daVez.atributos.for + Math.floor(daVez.nivel / 2);
          const temChave = estado.itens.some(
            (i) => i.quantidade > 0 && /chave/i.test(i.nome),
          );
          const semAcao = !explorandoMasmorra(estado) && daVez.agiu;
          return (
            <div className="hud-contra hud-interacao" role="group"
              aria-label={porta ? "Interagir com a porta" : "Interagir com o baú"}>
              <p className="previa-titulo">
                {porta
                  ? porta.secreta
                    ? "🚪 Porta secreta"
                    : trancado
                      ? "🚪 Porta trancada"
                      : "🚪 Porta fechada"
                  : trancado
                    ? "💰 Baú trancado"
                    : "💰 Baú do tesouro"}
              </p>
              <p>
                {porta
                  ? "Abrir revela a sala além da porta — pode haver monstros, armadilha ou tesouro."
                  : bau?.armadilha && bau.armadilhaDetectada && !bau.armadilhaDesarmada
                    ? `⚠️ Armadilha detectada na tampa: ${bau.armadilha}. Desarme antes de abrir!`
                    : bau?.armadilha && bau.armadilhaDesarmada
                      ? "Armadilha da tampa desarmada — pode abrir."
                      : "Pode estar armadilhado: procure antes ou abra direto e arrisque."}
              </p>
              {semAcao && (
                <p className="hud-suave">
                  {daVez.nome} já usou a ação padrão neste turno — interaja no próximo.
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {!trancado && (
                  <button type="button" className="hud-botao pronto flex-1" disabled={ocupado || semAcao}
                    aria-label={porta ? "Abrir a porta e revelar a sala" : "Abrir o baú"}
                    onClick={() => void executarInteracao("abrir")}>
                    {porta ? "🚪 Abrir" : "💰 Abrir"}
                  </button>
                )}
                {trancado && (
                  <>
                    <button type="button" className="hud-botao flex-1" disabled={ocupado || semAcao}
                      aria-label={`Destrancar com Ladinagem ${bonusLadinagem >= 0 ? "+" : ""}${bonusLadinagem} contra CD ${cd}`}
                      onClick={() => void executarInteracao("destrancar")}>
                      🔓 Ladinagem {bonusLadinagem >= 0 ? "+" : ""}{bonusLadinagem} vs CD {cd}
                    </button>
                    <button type="button" className="hud-botao flex-1" disabled={ocupado || semAcao}
                      aria-label={`Arrombar com Força ${bonusForca >= 0 ? "+" : ""}${bonusForca} contra CD ${cd + 2}`}
                      onClick={() => void executarInteracao("arrombar")}>
                      💥 Arrombar {bonusForca >= 0 ? "+" : ""}{bonusForca} vs CD {cd + 2}
                    </button>
                    {temChave && (
                      <button type="button" className="hud-botao flex-1" disabled={ocupado || semAcao}
                        aria-label="Usar uma chave da bolsa para destrancar"
                        onClick={() => void executarInteracao("chave")}>
                        🗝️ Usar chave
                      </button>
                    )}
                  </>
                )}
                {bau && bau.armadilha && bau.armadilhaDetectada && !bau.armadilhaDesarmada && (
                  <button type="button" className="hud-botao flex-1" disabled={ocupado || semAcao}
                    aria-label={`Desarmar a armadilha do baú com Ladinagem contra CD ${cd}`}
                    onClick={() => void executarInteracao("desarmar")}>
                    🪤 Desarmar vs CD {cd}
                  </button>
                )}
                <button type="button" className="hud-botao flex-1" disabled={ocupado || semAcao}
                  aria-label="Procurar armadilhas e portas secretas por perto com Percepção"
                  onClick={() => void executarInteracao("procurar")}>
                  🔎 Procurar
                </button>
                <button type="button" className="hud-botao cancelar flex-1"
                  aria-label="Fechar interação"
                  onClick={() => setInteracao(null)}>
                  Fechar
                </button>
              </div>
            </div>
          );
        })()}

        {/* Menu Mapa (sobreposto) */}
        {mapaAberto && (
          <section className="hud-painel hud-mapa pb-safe" aria-label="Menu do mapa">
            <div className="flex items-start gap-2">
              <p className="hud-nome flex-1">
                <Icone nome="pergaminho" tamanho={19} /> Mapa — {CENARIO_NOMES[estado.cenario] ?? estado.cenario} · {LUZ_NOMES[estado.luz]}
              </p>
              <button type="button" className="hud-botao" aria-label="Fechar menu do mapa" onClick={() => setMapaAberto(false)}>
                ✕
              </button>
            </div>
            <p className="hud-suave">
              Grade atual {estado.mapa.largura}×{estado.mapa.altura} ({rotuloGrade(estado.mapa.largura, estado.mapa.altura).toLowerCase()}) ·
              tamanho variado conforme a cena, até 100×100 — 100×100 só em batalha enorme · 1 quadro = 1,5 m ·
              arraste para mover a câmera, pinça ou botões para zoom · paredes bloqueiam movimento e visão ·
              cobertura +4 · terreno difícil/água custa 2 · elevação +1 ataque/+2 dano.
              {estado.clima ? ` Clima: ${estado.clima}.` : ""}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="font-medium hud-linha-icone"><Icone nome="escudo-roxo" tamanho={17} /> Aliados: autocontrole</span>
              <button type="button" className={`hud-botao ${autocontrole ? "ativo" : ""}`} aria-pressed={autocontrole}
                aria-label="Aliados: autocontrole ligado" disabled={ocupado}
                onClick={() => { if (!autocontrole) alternarAutocontrole(); }}>
                <Icone nome="escudo-roxo" tamanho={18} /> Ligado (mestre)
              </button>
              <button type="button" className={`hud-botao ${!autocontrole ? "ativo" : ""}`} aria-pressed={!autocontrole}
                aria-label="Aliados: autocontrole desligado, eu controlo" disabled={ocupado}
                onClick={() => { if (autocontrole) alternarAutocontrole(); }}>
                <Icone nome="play" tamanho={18} /> Desligado (eu controlo)
              </button>
              <span className="hud-suave w-full">
                {autocontrole
                  ? "Aliados com cadeado: agem pelo mestre, seguindo as ordens que você dá no chat."
                  : "Sem cadeado nos aliados: você move, ataca e usa habilidades e itens com eles nos turnos deles. Inimigos e NPCs continuam travados."}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <label htmlFor="tamanho-sel">Tamanho do próximo mapa</label>
              <select id="tamanho-sel" aria-label="Tamanho do próximo mapa" className="hud-botao" value={tamanhoSel}
                disabled={!estado.encerrado} onChange={(e) => setTamanhoSel(e.target.value)}>
                <option value="automatico">Automático (pela cena)</option>
                <option value="pequeno">Pequeno · 20×14</option>
                <option value="medio">Médio · 34×22</option>
                <option value="grande">Grande · 52×36</option>
                <option value="enorme">Enorme · 80×60</option>
                <option value="maximo">Máximo · 100×100</option>
              </select>
              <span className="hud-suave w-full">
                Automático varia pelo lugar: fechado pequeno menor, taverna/cripta médio, rua/floresta maior,
                campo aberto com atiradores grande — nunca sempre 100×100.
              </span>
              <label htmlFor="cenario-sel">Cenário do local</label>
              <select id="cenario-sel" aria-label="Cenário do local" className="hud-botao" value={cenarioSel}
                disabled={!estado.encerrado} onChange={(e) => setCenarioSel(e.target.value)}>
                {Object.entries(CENARIO_NOMES).map(([valor, nome]) => (
                  <option key={valor} value={valor}>{nome}</option>
                ))}
              </select>
              <button type="button" className="hud-botao" disabled={!estado.encerrado || ocupado}
                onClick={() => void trocarCenario(cenarioSel)}>
                Montar cenário
              </button>
              {!estado.encerrado && (
                <span className="hud-suave"><Icone nome="escudo-roxo" tamanho={15} /> Cenário e tamanho travados durante o combate — o mestre monta o local da cena; trocar só fora de combate.</span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="font-medium hud-linha-icone"><Icone nome="play" tamanho={17} /> Animações de combate</span>
              <button
                type="button"
                className={`hud-botao ${animacoes ? "ativo" : ""}`}
                aria-pressed={animacoes}
                aria-label="Animações de combate ligadas: sprites animados, zoom, dado rolando, impacto e cut-in de habilidade especial"
                onClick={() => {
                  setAnimacoes(true);
                  try { window.localStorage.setItem("campo-animacoes", "on"); } catch { /* sem persistência */ }
                }}
              >
                <Icone nome="play" tamanho={18} /> Ligadas
              </button>
              <button
                type="button"
                className={`hud-botao ${!animacoes ? "ativo" : ""}`}
                aria-pressed={!animacoes}
                aria-label="Animações de combate desligadas"
                onClick={() => {
                  setAnimacoes(false);
                  try { window.localStorage.setItem("campo-animacoes", "off"); } catch { /* sem persistência */ }
                }}
              >
                Desligadas
              </button>
              <span className="font-medium hud-linha-icone"><Icone nome="play" tamanho={17} /> Velocidade</span>
              <button type="button" className={`hud-botao ${velocidadeAnim === 1 ? "ativo" : ""}`} aria-pressed={velocidadeAnim === 1}
                aria-label="Velocidade normal das animações"
                onClick={() => { setVelocidadeAnim(1); try { window.localStorage.setItem("campo-anim-velocidade", "1"); } catch { /* sem persistência */ } }}>
                Normal
              </button>
              <button type="button" className={`hud-botao ${velocidadeAnim === 2 ? "ativo" : ""}`} aria-pressed={velocidadeAnim === 2}
                aria-label="Acelerar animações em duas vezes"
                onClick={() => { setVelocidadeAnim(2); try { window.localStorage.setItem("campo-anim-velocidade", "2"); } catch { /* sem persistência */ } }}>
                Acelerar 2×
              </button>
              <span className="hud-suave w-full">
                Sprites animados (idle, andando, ataque, golpeado e caído), zoom nos envolvidos com a
                tela escurecida em volta, dado rolando sobre o personagem, dano/esquiva/defesa sobre o
                alvo e cut-in com flash nas habilidades especiais. Tocar durante a animação pula. {movimentoReduzido ? "Seu aparelho pede movimento reduzido: animações ficam desligadas." : ""}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className="hud-botao" aria-label="Alternar tema"
                onClick={() => setTema(tema === "auto" ? "escuro" : tema === "escuro" ? "claro" : "auto")}>
                <Icone nome={tema === "auto" ? "estrela-azul" : tema === "escuro" ? "sono" : "estrela"} tamanho={18} /> {tema === "auto" ? "Tema automático" : tema === "escuro" ? "Escuro" : "Claro"}
              </button>
              <button type="button" className="hud-botao" onClick={() => void reiniciar()}
                style={confirmarReiniciar ? { borderColor: "#e05545", color: "#ff9a8a", fontWeight: 700 } : undefined}>
                <Icone nome="caixa-seta" tamanho={18} /> {confirmarReiniciar ? "Certeza? Reiniciar confronto" : "Reiniciar confronto"}
              </button>
              <button type="button" className="hud-botao" onClick={() => void encerrar()}
                style={confirmarEncerrar ? { borderColor: "#e05545", color: "#ff9a8a", fontWeight: 700 } : undefined}>
                <Icone nome="caixa-check" tamanho={18} /> {confirmarEncerrar ? "Certeza? Arquivar e limpar o campo" : "Encerrar combate e limpar campo"}
              </button>
            </div>
          </section>
        )}
      </OneScreen.Fill>

      {faixaTurno !== null && !estado.encerrado && (
        <button
          type="button"
          className="faixa-turno"
          aria-label={`Turno ${faixaTurno}. Toque para dispensar.`}
          onClick={() => setFaixaTurno(null)}
        >
          <span className="placa"><span className="placa-losango" aria-hidden="true" />TURNO {faixaTurno}<span className="placa-losango" aria-hidden="true" /></span>
        </button>
      )}

      {estado.encerrado && !fimVisto && !descansoTelaAberta && (
        <div
          className="hud-fim fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 p-6 pb-safe text-center"
          role="dialog"
          aria-label="Combate encerrado"
        >
          <div className="hud-fim-painel">
          <p className="hud-fim-titulo"><Icone nome="espadas-cruzadas" tamanho={32} /> Combate encerrado</p>
          <p className="hud-fim-resultado">
            <Icone nome={/vit/i.test(estado.encerrado) ? "coroa" : "osso"} tamanho={26} />{" "}
            {estado.encerrado.replace(/^[^A-Za-zÀ-ÿ]+/, "")}
          </p>
          <p className="hud-suave">
            Rodada {estado.rodada} ·{" "}
            {estado.combatentes
              .filter((c) => c.lado === "heroi" || c.lado === "aliado")
              .map((c) => `${c.nome} ${c.pv}/${c.pvMax} PV`)
              .join(" · ")}
            . Volte ao chat para continuar a história — o mestre lê o resultado daqui.
          </p>
          {estado.masmorra?.ativa && (
            <p className="hud-suave">
              🗝️ {estado.masmorra?.nome}: {progressoMasmorra(estado)?.salasDescobertas ?? 0}{" "}
              salas descobertas · {progressoMasmorra(estado)?.bausAbertos ?? 0} baús abertos
              {estado.masmorra?.concluida ? " · masmorra concluída 👑" : ""}.
            </p>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" className="hud-botao destaque" onClick={() => setFimVisto(true)}>
              <Icone nome="olho" tamanho={19} /> Ver campo
            </button>
            <button type="button" className="hud-botao" onClick={abrirDescanso}
              aria-label={permissaoDescanso(estado).liberado ? "Descanso de 8 horas ou socorrer caído" : `Descanso travado: ${permissaoDescanso(estado).motivo}`}>
              <Icone nome="sono" tamanho={19} /> {permissaoDescanso(estado).liberado ? "Descanso / socorrer caído" : "🔒 Descanso / socorrer caído"}
            </button>
            <button type="button" className="hud-botao fim" onClick={() => void reiniciar()}>
              <Icone nome="caixa-seta" tamanho={19} /> {confirmarReiniciar ? "Certeza? Reiniciar" : "Reiniciar confronto"}
            </button>
          </div>
          </div>
        </div>
      )}
      {descansoTelaAberta && foraDeCombateDescanso(estado) && (
        <TelaDescanso
          estado={estado}
          fase={descansoFase}
          condicaoSel={descansoCondicaoSel}
          onCondicao={setDescansoCondicaoSel}
          interrompido={descansoInterrompido}
          ocupado={ocupado}
          animacoesAtivas={animacoesAtivas}
          onDormir={() => void descansar()}
          onOpcoes={abrirOpcoesDescanso}
          onEncerrar={encerrarDescanso}
        />
      )}
    </OneScreen>
  );
}
