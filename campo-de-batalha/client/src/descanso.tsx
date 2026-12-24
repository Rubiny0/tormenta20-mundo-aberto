// Tela de descanso: quando o grupo para para descansar (fora de
// combate ou após encerrar), uma cena animada pequena em cel clássico
// estilo Record of Lodoss War — só os personagens PRESENTES na cena,
// com os sprites chibi deles, descansando/cozinhando/conversando/
// dormindo ao redor da fogueira, da mesa ou das camas.
//
// Tudo corresponde ao que está rolando no chat/cena: o mestre declara
// local/tipo/hora/clima/descrição e a atividade de cada um em
// estado.descansoCena (batalhaEncontro); sem declarar, a tela deduz
// de cenário, descansoLocal, cena/descrição, clima, iluminação e do
// estado de cada um (ferido deitado, cuidador ao lado, guarda
// acordado à noite, cozinheiro na panela...). Ninguém ausente entra.

import type { CSSProperties } from "react";
import {
  DESCANSO_NOMES,
  curaTreinada,
  estaCaidoInconsciente,
  permissaoDescanso,
  recuperacaoDescanso,
  type Combatente,
  type CondicaoDescanso,
  type Estado,
} from "./batalha";
import { SpriteToken } from "./sprites";
import { Icone } from "./icones";
import { semAcento } from "./vinculos";

type CenaDeclarada = NonNullable<Estado["descansoCena"]>;
export type AtividadeDescanso = CenaDeclarada["atividades"][number]["atividade"];
export type TipoDescanso = Exclude<CenaDeclarada["tipo"], "auto">;
export type HoraDescanso = Exclude<CenaDeclarada["hora"], "auto">;

export interface PessoaDescanso {
  c: Combatente;
  atividade: AtividadeDescanso;
  detalhe: string;
  declarada: boolean;
}

export interface InfoDescanso {
  local: string;
  tipo: TipoDescanso;
  hora: HoraDescanso;
  clima: string;
  descricao: string;
  interior: boolean;
  centro: "fogueira" | "mesa" | "camas" | "lamparina" | "altar";
  pessoas: PessoaDescanso[];
}

export const ATIVIDADE_NOMES: Record<AtividadeDescanso, string> = {
  descansando: "descansando",
  dormindo: "dormindo",
  cozinhando: "cozinhando",
  conversando: "conversando",
  guarda: "de guarda",
  cuidando: "cuidando do ferido",
  comendo: "comendo",
  lendo: "lendo",
  meditando: "meditando",
  afiando: "afiando a arma",
  tocando: "tocando",
  ferido: "ferido, deitado",
};

const HORA_NOMES: Record<HoraDescanso, string> = {
  amanhecer: "amanhecer",
  dia: "dia",
  tarde: "tarde",
  entardecer: "entardecer",
  noite: "noite",
  madrugada: "madrugada",
};

function inferirHora(estado: Estado, declarada: CenaDeclarada | null, texto: string): HoraDescanso {
  if (declarada && declarada.hora !== "auto") return declarada.hora;
  if (/madrugada/.test(texto)) return "madrugada";
  if (/entardecer|por do sol|crepusculo|anoitecendo/.test(texto)) return "entardecer";
  if (/amanhecer|alvorada|nascer do sol|manha/.test(texto)) return "amanhecer";
  if (/noite|anoiteceu|luar|estrelad/.test(texto)) return "noite";
  if (/meio-dia|meio dia|sol a pino|\bdia\b/.test(texto)) return "dia";
  if (/tarde/.test(texto)) return "tarde";
  if (estado.luz === "escuridao") return "noite";
  if (estado.luz === "fraca") return "entardecer";
  return "tarde";
}

function inferirTipo(estado: Estado, declarada: CenaDeclarada | null, texto: string): TipoDescanso {
  if (declarada && declarada.tipo !== "auto") return declarada.tipo;
  if (/quarto|dormitorio|cama|suite/.test(texto)) return "quarto";
  if (/estalagem|hospedaria|pousada|albergue/.test(texto)) return "estalagem";
  if (/taverna|taberna|bar\b/.test(texto)) return "taverna";
  if (/navio|conves|cabine|barco|veleiro/.test(texto)) return "navio";
  if (/templo|santuario|capela|igreja/.test(texto)) return "templo";
  if (/caverna|gruta|cripta|masmorra/.test(texto)) return "caverna";
  if (/ruina/.test(texto)) return "ruinas";
  if (/acampamento|barraca|fogueira|clareira|campamento/.test(texto)) return "acampamento";
  switch (estado.cenario) {
    case "taverna": return "taverna";
    case "navio": return "navio";
    case "templo": return "templo";
    case "caverna":
    case "cripta": return "caverna";
    case "ruinas": return "ruinas";
    case "rua": return "estalagem";
    default: return "acampamento";
  }
}

/** Quem entra na cena e o que cada um está fazendo — declarado pelo
 *  mestre manda; o resto deduz do estado, sem inventar ausente. */
export function infoDescanso(estado: Estado): InfoDescanso {
  const declarada = estado.descansoCena?.ativa ? estado.descansoCena : null;
  const local =
    (declarada?.local ?? "").trim() ||
    (estado.descansoLocal ?? "").trim() ||
    estado.cena;
  const clima = (declarada?.clima ?? "").trim() || estado.clima || "";
  const descricao = (declarada?.descricao ?? "").trim();
  const texto = semAcento(
    `${local} ${estado.cena} ${estado.descricao} ${descricao} ${clima}`,
  );
  const tipo = inferirTipo(estado, declarada, texto);
  const hora = inferirHora(estado, declarada, texto);
  const interior = ["quarto", "estalagem", "taverna", "templo", "caverna"].includes(tipo);
  const centro: InfoDescanso["centro"] =
    tipo === "taverna"
      ? "mesa"
      : tipo === "quarto" || (tipo === "estalagem" && (hora === "noite" || hora === "madrugada"))
        ? "camas"
        : tipo === "estalagem"
          ? "mesa"
          : tipo === "navio"
            ? "lamparina"
            : tipo === "templo"
              ? "altar"
              : "fogueira";

  const presentes = estado.combatentes.filter(
    (c) => c.situacao === "presente" && c.vital !== "morto" && c.vital !== "fora",
  );
  const declaradas = new Map<string, CenaDeclarada["atividades"][number]>();
  for (const a of declarada?.atividades ?? []) {
    const alvo =
      presentes.find((c) => a.combatenteId && c.id === a.combatenteId) ??
      presentes.find((c) => a.nome && semAcento(c.nome) === semAcento(a.nome));
    if (alvo) declaradas.set(alvo.id, a);
  }
  // Grupo (principal + aliados) sempre; NPC/neutro presente só entra
  // se o mestre declarou a atividade dele nesta cena de descanso.
  const incluidos = presentes.filter(
    (c) => c.lado === "heroi" || c.lado === "aliado" || declaradas.has(c.id),
  );

  const pessoas: PessoaDescanso[] = incluidos.map((c) => {
    const a = declaradas.get(c.id);
    if (a) {
      // Estado vence a declaração: caído inconsciente está deitado,
      // mesmo se o chat o tinha conversando antes de cair.
      const atividade =
        c.pv <= 0 && a.atividade !== "cuidando" ? "ferido" : a.atividade;
      return { c, atividade, detalhe: a.detalhe, declarada: true };
    }
    if (c.pv <= 0 || estaCaidoInconsciente(c))
      return { c, atividade: "ferido", detalhe: "", declarada: false };
    if (c.pv / Math.max(1, c.pvMax) <= 0.35)
      return { c, atividade: "descansando", detalhe: "recuperando o fôlego", declarada: false };
    return { c, atividade: "descansando", detalhe: "", declarada: false };
  });

  const livres = () =>
    pessoas.filter((p) => !p.declarada && p.c.pv > 0 && p.atividade === "descansando" && !p.detalhe);
  const noite = hora === "noite" || hora === "madrugada" || hora === "entardecer";

  // Cuidador ao lado de quem caiu (treinado em Cura primeiro).
  if (pessoas.some((p) => p.atividade === "ferido")) {
    const cuidador =
      livres().find((p) => curaTreinada(p.c)) ?? livres()[0];
    if (cuidador) cuidador.atividade = "cuidando";
  }
  // Um cozinheiro na fogueira/mesa (quem tem Ofício/Culinária primeiro).
  if ((centro === "fogueira" || centro === "mesa") && livres().length > 0) {
    const cozinheiro =
      livres().find((p) => /oficio|culinaria|cozinh/.test(semAcento(`${p.c.pericias} ${p.c.classe}`))) ??
      (pessoas.length > 1 || hora !== "madrugada" ? livres()[0] : undefined);
    if (cozinheiro) cozinheiro.atividade = "cozinhando";
  }
  // Guarda acordado em lugar aberto à noite, com gente bastante.
  if (!interior && noite && livres().length >= 2) {
    const guarda = [...livres()].sort((a, b) => b.c.atributos.sab - a.c.atributos.sab)[0];
    if (guarda) guarda.atividade = "guarda";
  }
  // Um par conversando.
  const par = livres().slice(0, 2);
  if (par.length === 2) for (const p of par) p.atividade = "conversando";
  // Restantes pelo feitio da classe e da hora.
  for (const p of livres()) {
    const feitio = semAcento(`${p.c.classe} ${p.c.tokenTipo}`);
    p.atividade = /bardo|musico|tocador/.test(feitio)
      ? "tocando"
      : /mago|arcanista|feiticeiro|bruxo|estudioso/.test(feitio)
        ? "lendo"
        : /clerigo|druida|paladino|monge|sacerdote/.test(feitio)
          ? "meditando"
          : /guerreiro|cavaleiro|barbaro|lutador|arqueiro|cacador/.test(feitio) && hora !== "madrugada"
            ? "afiando"
            : hora === "noite" || hora === "madrugada"
              ? "dormindo"
              : "comendo";
  }

  return { local, tipo, hora, clima, descricao, interior, centro, pessoas };
}

// ---------------------------------------------------------------------------
// Cenário cel (SVG chapado, contorno de tinta): céu/hora, silhuetas do
// lugar, chão e o centro da cena (fogueira/mesa/camas/lamparina/altar).
// ---------------------------------------------------------------------------

const CEUS: Record<HoraDescanso, [string, string, string]> = {
  amanhecer: ["#2c3e63", "#c96f4a", "#f2c078"],
  dia: ["#7db8dd", "#bfe0ee", "#e8f2e4"],
  tarde: ["#6fa8cf", "#c4dcc9", "#f0dfae"],
  entardecer: ["#33355e", "#b85c48", "#eda45c"],
  noite: ["#101a33", "#1d2c4a", "#2c3f5e"],
  madrugada: ["#0b1226", "#16233d", "#223354"],
};

function Silhuetas({ estado, info }: { estado: Estado; info: InfoDescanso }) {
  const escuro = info.hora === "noite" || info.hora === "madrugada";
  const longe = escuro ? "#16263c" : "#4a6b57";
  const perto = escuro ? "#0e1c2a" : "#33503e";
  if (info.interior) {
    return (
      <g aria-hidden="true">
        <rect x="0" y="0" width="800" height="450" fill={escuro ? "#241a20" : "#4a382c"} />
        <rect x="0" y="0" width="800" height="318" fill={escuro ? "#31222a" : "#5d4634"} />
        {/* Janela com o céu da hora */}
        <g>
          <rect x="596" y="52" width="128" height="158" rx="58" fill={CEUS[info.hora][1]} stroke="#1c1410" strokeWidth="7" />
          <rect x="654" y="52" width="7" height="158" fill="#1c1410" />
          <rect x="596" y="126" width="128" height="7" fill="#1c1410" />
          {escuro && <circle cx="688" cy="92" r="17" fill="#f4ecd2" />}
          {!escuro && <circle cx="640" cy="96" r="20" fill="#ffe9a8" />}
        </g>
        {/* Vigas e parede de pedra/madeira */}
        <rect x="0" y="0" width="800" height="34" fill="#2a1d16" />
        <rect x="90" y="0" width="26" height="318" fill="#38271c" />
        <rect x="684" y="0" width="26" height="318" fill="#38271c" />
        {info.tipo === "caverna" && (
          <g fill="#1d2733">
            <path d="M0 0h800v44l-70 58-46-40-84 66-58-48-96 74-70-56-88 62-64-50-96 68-62-46L0 96Z" />
            <path d="M120 318l26-64 24 64Z M640 318l30-78 28 78Z" />
          </g>
        )}
        {info.tipo === "templo" && (
          <g fill={escuro ? "#3d4356" : "#8b93a4"} stroke="#1c1410" strokeWidth="4">
            <rect x="150" y="60" width="34" height="258" />
            <rect x="616" y="60" width="34" height="258" />
            <rect x="136" y="42" width="62" height="20" />
            <rect x="602" y="42" width="62" height="20" />
          </g>
        )}
        {/* Chão de tábuas/pedra */}
        <rect x="0" y="318" width="800" height="132" fill={escuro ? "#2e2119" : "#6b4e33"} />
        <g stroke="rgba(20,12,8,0.55)" strokeWidth="3">
          <path d="M0 348h800M0 384h800M0 424h800" />
          <path d="M120 318l-40 132M300 318l-16 132M500 318l16 132M680 318l40 132" />
        </g>
      </g>
    );
  }

  const cenario = estado.cenario;
  return (
    <g aria-hidden="true">
      <rect x="0" y="0" width="800" height="450" fill={CEUS[info.hora][0]} />
      <rect x="0" y="120" width="800" height="150" fill={CEUS[info.hora][1]} opacity="0.75" />
      <rect x="0" y="220" width="800" height="80" fill={CEUS[info.hora][2]} opacity="0.55" />
      {(info.hora === "noite" || info.hora === "madrugada") && (
        <g fill="#f4ecd2">
          <circle cx="668" cy="74" r="30" />
          <circle cx="656" cy="66" r="26" fill={CEUS[info.hora][0]} />
          {[[70, 60], [150, 110], [250, 48], [360, 88], [470, 42], [560, 104], [740, 140], [110, 168], [430, 150]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" className="descanso-estrela" />
          ))}
        </g>
      )}
      {(info.hora === "amanhecer" || info.hora === "entardecer") && (
        <circle cx={info.hora === "amanhecer" ? 150 : 650} cy="238" r="42" fill="#ffb35c" />
      )}
      {(info.hora === "dia" || info.hora === "tarde") && (
        <g>
          <circle cx="660" cy="76" r="34" fill="#ffedb0" />
          <g fill="rgba(255,255,255,0.85)" className="descanso-nuvem">
            <ellipse cx="180" cy="84" rx="72" ry="20" />
            <ellipse cx="228" cy="70" rx="48" ry="17" />
            <ellipse cx="470" cy="56" rx="58" ry="16" />
          </g>
        </g>
      )}
      {/* Silhuetas do lugar */}
      {cenario === "deserto" ? (
        <g>
          <path d="M0 300 Q200 236 420 292 T800 276 V450 H0Z" fill={escuro ? "#5e4a33" : "#dcb87e"} />
          <path d="M0 356 Q260 300 520 348 T800 340 V450 H0Z" fill={escuro ? "#4a3a29" : "#cda96a"} />
          <g stroke={perto} strokeWidth="13" fill="none" strokeLinecap="round">
            <path d="M96 330v-86M96 282h-30v-34M96 262h32v-40" />
            <path d="M712 338v-70M712 296h26v-30" />
          </g>
        </g>
      ) : cenario === "praia" ? (
        <g>
          <rect x="0" y="238" width="800" height="86" fill={escuro ? "#1d3a52" : "#3f8fb5"} />
          <path d="M0 318 Q200 300 420 320 T800 314 V450 H0Z" fill={escuro ? "#6b5a40" : "#ecd29c"} />
          <g stroke={perto} strokeWidth="11" fill="none" strokeLinecap="round">
            <path d="M84 336q10-84 44-118" />
            <path d="M128 218q-44-26-78-8M128 218q-8-48 26-66M128 218q44-30 80-12M128 218q30 22 66 14" strokeWidth="9" />
          </g>
        </g>
      ) : cenario === "navio" || info.tipo === "navio" ? (
        <g>
          <rect x="0" y="252" width="800" height="72" fill={escuro ? "#1d3a52" : "#3f8fb5"} />
          <rect x="392" y="30" width="15" height="300" fill="#4a3421" />
          <path d="M407 44 L560 150 L407 150Z" fill={escuro ? "#8d94a6" : "#e8e0cc"} stroke="#1c1410" strokeWidth="4" />
          <path d="M392 70 L268 168 L392 168Z" fill={escuro ? "#767e92" : "#d8cdb2"} stroke="#1c1410" strokeWidth="4" />
          <rect x="0" y="318" width="800" height="132" fill={escuro ? "#3a2a1c" : "#7a5a38"} />
          <g stroke="rgba(20,12,8,0.5)" strokeWidth="3"><path d="M0 352h800M0 390h800M0 428h800" /></g>
          <rect x="0" y="306" width="800" height="16" fill="#543d26" />
        </g>
      ) : cenario === "rua" ? (
        <g>
          <g fill={longe}>
            <rect x="20" y="150" width="130" height="170" />
            <rect x="640" y="138" width="140" height="182" />
            <path d="M8 152 L85 96 L162 152Z M628 140 L710 82 L792 140Z" />
          </g>
          <g fill={escuro ? "#ffd98a" : "#cfe4ee"}>
            <rect x="52" y="196" width="30" height="40" /><rect x="104" y="196" width="30" height="40" />
            <rect x="676" y="190" width="30" height="40" /><rect x="724" y="190" width="30" height="40" />
          </g>
          <rect x="0" y="318" width="800" height="132" fill={escuro ? "#33302e" : "#8a7f6e"} />
        </g>
      ) : (
        <g>
          <path d="M0 292 Q180 238 380 282 T800 268 V450 H0Z" fill={longe} />
          {cenario === "ruinas" || info.tipo === "ruinas" ? (
            <g fill={escuro ? "#39435a" : "#9aa0a8"} stroke="#1c1410" strokeWidth="4">
              <rect x="86" y="140" width="36" height="180" />
              <rect x="150" y="196" width="36" height="124" />
              <rect x="622" y="128" width="36" height="192" />
              <rect x="70" y="118" width="100" height="24" />
              <path d="M600 320l44-34 30 34Z" />
            </g>
          ) : (
            <g fill={perto}>
              {[[52, 318, 120], [128, 326, 88], [668, 322, 104], [742, 330, 132], [206, 330, 64], [596, 332, 70]].map(([x, y, h]) => (
                <g key={x}>
                  <rect x={(x ?? 0) - 6} y={(y ?? 0) - 26} width="12" height="30" fill="#3a2a1c" />
                  <path d={`M${x} ${(y ?? 0) - (h ?? 0)} L${(x ?? 0) - 40} ${y} L${(x ?? 0) + 40} ${y}Z`} />
                  <path d={`M${x} ${(y ?? 0) - (h ?? 0) - 26} L${(x ?? 0) - 28} ${(y ?? 0) - 34} L${(x ?? 0) + 28} ${(y ?? 0) - 34}Z`} />
                </g>
              ))}
            </g>
          )}
          <rect
            x="0" y="318" width="800" height="132"
            fill={
              cenario === "neve"
                ? escuro ? "#aebfd2" : "#eef4fa"
                : cenario === "pantano"
                  ? escuro ? "#22331f" : "#4d6338"
                  : escuro ? "#1d3320" : "#4d7a3a"
            }
          />
          {cenario === "pantano" && (
            <g stroke={perto} strokeWidth="6" strokeLinecap="round">
              <path d="M70 420v-64M96 428v-80M706 424v-70M734 430v-88" />
            </g>
          )}
          {cenario === "estrada" && (
            <path d="M352 450 L392 320 L430 320 L486 450Z" fill={escuro ? "#5e4c34" : "#b99a68"} />
          )}
        </g>
      )}
    </g>
  );
}

function CentroCena({ info, climaTexto }: { info: InfoDescanso; climaTexto: string }) {
  if (info.centro === "mesa") {
    return (
      <g aria-hidden="true" className="descanso-centro">
        <ellipse cx="400" cy="404" rx="190" ry="26" fill="rgba(10,8,6,0.35)" />
        <rect x="268" y="330" width="264" height="22" rx="6" fill="#7a5230" stroke="#241610" strokeWidth="5" />
        <rect x="292" y="352" width="20" height="52" fill="#5d3e24" />
        <rect x="488" y="352" width="20" height="52" fill="#5d3e24" />
        <rect x="238" y="372" width="120" height="15" rx="5" fill="#66452a" stroke="#241610" strokeWidth="4" />
        <rect x="442" y="372" width="120" height="15" rx="5" fill="#66452a" stroke="#241610" strokeWidth="4" />
        {/* Panela, tigelas, pão e canecas sobre a mesa */}
        <g stroke="#241610" strokeWidth="4">
          <path d="M362 330a38 24 0 0 0 76 0Z" fill="#3c4148" />
          <ellipse cx="400" cy="330" rx="38" ry="9" fill="#8a5a2e" />
          <circle cx="312" cy="326" r="13" fill="#a8b8c4" />
          <circle cx="492" cy="326" r="13" fill="#a8b8c4" />
          <ellipse cx="452" cy="328" rx="24" ry="11" fill="#d9a45c" />
          <rect x="330" y="306" width="16" height="22" fill="#8a4a32" />
          <rect x="462" y="306" width="16" height="22" fill="#4a6b8a" />
        </g>
        <path d="M388 312q-8-16 2-28M408 312q8-16-2-28" stroke="rgba(240,240,235,0.75)" strokeWidth="5" fill="none" strokeLinecap="round" className="descanso-vapor" />
        {/* Velas */}
        {[292, 508].map((x) => (
          <g key={x}>
            <rect x={x - 5} y="300" width="10" height="30" fill="#eadfc2" stroke="#241610" strokeWidth="3" />
            <path d={`M${x} 282q9 12 0 20q-9-8 0-20`} fill="#ffb35c" className="descanso-chama" />
          </g>
        ))}
      </g>
    );
  }
  if (info.centro === "camas") {
    return (
      <g aria-hidden="true" className="descanso-centro">
        {[196, 400, 604].map((x, i) => (
          <g key={x}>
            <ellipse cx={x} cy="412" rx="104" ry="18" fill="rgba(10,8,6,0.3)" />
            <rect x={x - 96} y="330" width="16" height="76" fill="#5d3e24" stroke="#241610" strokeWidth="4" />
            <rect x={x + 80} y="348" width="16" height="58" fill="#5d3e24" stroke="#241610" strokeWidth="4" />
            <rect x={x - 96} y="366" width="192" height="34" rx="8" fill="#e6dcc4" stroke="#241610" strokeWidth="4" />
            <path
              d={`M${x - 40} 366h136v34H${x - 40}q-14-17 0-34`}
              fill={["#7a4a5e", "#3f5e7a", "#5e6b3a"][i]}
              stroke="#241610" strokeWidth="4"
            />
            <rect x={x - 88} y="350" width="48" height="24" rx="9" fill="#f2ead6" stroke="#241610" strokeWidth="4" />
          </g>
        ))}
        {/* Lamparina na mesinha */}
        <rect x="386" y="356" width="28" height="46" fill="#5d3e24" stroke="#241610" strokeWidth="4" />
        <circle cx="400" cy="338" r="13" fill="#ffd98a" className="descanso-chama" />
        <path d="M384 356h32l-6-26h-20Z" fill="none" stroke="#241610" strokeWidth="4" />
      </g>
    );
  }
  if (info.centro === "altar") {
    return (
      <g aria-hidden="true" className="descanso-centro">
        <ellipse cx="400" cy="410" rx="170" ry="24" fill="rgba(10,8,6,0.35)" />
        <rect x="300" y="336" width="200" height="66" fill="#6d7484" stroke="#1c1410" strokeWidth="5" />
        <rect x="282" y="318" width="236" height="22" fill="#8b93a4" stroke="#1c1410" strokeWidth="5" />
        {[330, 366, 434, 470].map((x, i) => (
          <g key={x}>
            <rect x={x - 5} y={292 - (i % 2) * 12} width="10" height={28 + (i % 2) * 12} fill="#eadfc2" stroke="#241610" strokeWidth="3" />
            <path d={`M${x} ${274 - (i % 2) * 12}q9 12 0 20q-9-8 0-20`} fill="#ffb35c" className="descanso-chama" />
          </g>
        ))}
        <circle cx="400" cy="300" r="17" fill="none" stroke="#d9b45c" strokeWidth="6" />
      </g>
    );
  }
  if (info.centro === "lamparina") {
    return (
      <g aria-hidden="true" className="descanso-centro">
        <ellipse cx="400" cy="410" rx="180" ry="24" fill="rgba(10,8,6,0.35)" />
        {[292, 486].map((x) => (
          <g key={x} stroke="#241610" strokeWidth="4">
            <path d={`M${x - 30} 402v-58q30-14 60 0v58Z`} fill="#7a5230" />
            <path d={`M${x - 30} 366h60M${x - 30} 388h60`} stroke="#3c2a18" fill="none" />
          </g>
        ))}
        <rect x="338" y="352" width="124" height="18" rx="5" fill="#66452a" stroke="#241610" strokeWidth="4" />
        <path d="M382 352h36l-7-44h-22Z" fill="rgba(255,217,138,0.35)" stroke="#241610" strokeWidth="4" />
        <circle cx="400" cy="330" r="14" fill="#ffd98a" className="descanso-chama" />
        <path d="M400 308v-16M386 292h28" stroke="#241610" strokeWidth="5" strokeLinecap="round" />
      </g>
    );
  }
  // Fogueira (acampamento/caverna/ruínas): pedras, troncos, panela no
  // tripé, chamas e fagulhas em loop calmo. Chuva encolhe a chama.
  const chuva = /chuva|temporal|garoa/.test(climaTexto);
  return (
    <g aria-hidden="true" className="descanso-centro">
      <ellipse cx="400" cy="412" rx="150" ry="26" fill="rgba(10,8,6,0.4)" />
      <g fill="#6d6a63" stroke="#241610" strokeWidth="4">
        {[318, 352, 400, 448, 482].map((x, i) => (
          <ellipse key={x} cx={x} cy={404 + (i % 2) * 8} rx="24" ry="15" />
        ))}
      </g>
      <g stroke="#4a2f1a" strokeWidth="15" strokeLinecap="round">
        <path d="M340 404 L452 380" />
        <path d="M460 404 L348 380" />
        <path d="M366 414 L438 386" />
      </g>
      <g className={chuva ? "descanso-fogo chuva" : "descanso-fogo"}>
        <path d="M400 292q44 58 30 96q-8 24-30 24t-30-24q-14-38 30-96" fill="#e86a1e" className="descanso-chama grande" />
        <path d="M400 326q30 40 20 66q-6 18-20 18t-20-18q-10-26 20-66" fill="#f59a2e" className="descanso-chama media" />
        <path d="M400 356q17 24 11 42q-4 12-11 12t-11-12q-6-18 11-42" fill="#ffd968" className="descanso-chama pequena" />
      </g>
      {/* Tripé com panela */}
      <g stroke="#33241a" strokeWidth="7" strokeLinecap="round">
        <path d="M352 404 L400 288M448 404 L400 288M400 288v34" />
      </g>
      <g stroke="#241610" strokeWidth="4">
        <path d="M368 322a32 22 0 0 0 64 0Z" fill="#3c4148" />
        <ellipse cx="400" cy="322" rx="32" ry="8" fill="#8a5a2e" />
      </g>
      <path d="M390 306q-7-14 2-25M410 306q7-14-2-25" stroke="rgba(240,240,235,0.7)" strokeWidth="5" fill="none" strokeLinecap="round" className="descanso-vapor" />
      <g fill="#ffcf7a" className="descanso-fagulhas">
        {[[372, 330], [402, 312], [428, 338], [388, 296], [418, 300]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.2" style={{ animationDelay: `${i * 0.7}s` }} />
        ))}
      </g>
      {/* Troncos de sentar e mochilas */}
      <rect x="196" y="392" width="118" height="24" rx="12" fill="#6b4a2c" stroke="#241610" strokeWidth="4" />
      <rect x="486" y="392" width="118" height="24" rx="12" fill="#6b4a2c" stroke="#241610" strokeWidth="4" />
      <g stroke="#241610" strokeWidth="4">
        <path d="M150 416v-44q26-16 52 0v44Z" fill="#5e6b3a" />
        <path d="M600 416v-40q24-14 48 0v40Z" fill="#7a4a32" />
      </g>
    </g>
  );
}

// Posições ao redor do centro: quem cozinha fica perto do fogo/mesa,
// guarda na beira, ferido/dormindo atrás deitado, conversa em par.
const CANDIDATOS: [number, number, number][] = [
  [50, 4, 1.15], [30, 5, 1.05], [70, 5, 1.05], [14, 30, 0.9],
  [86, 16, 0.95], [41, 24, 0.9], [59, 24, 0.9], [23, 27, 0.85],
  [77, 27, 0.85], [50, 32, 0.82], [13, 14, 0.85], [87, 28, 0.85],
];

function posicoes(pessoas: PessoaDescanso[]): Map<string, { left: number; bottom: number; escala: number }> {
  const usados = new Set<number>();
  const ordem = [...pessoas].sort((a, b) => {
    const peso = (p: PessoaDescanso) =>
      p.atividade === "cozinhando" ? 0
      : p.atividade === "guarda" ? 1
      : p.atividade === "ferido" || p.atividade === "dormindo" ? 2
      : p.atividade === "cuidando" ? 3
      : p.atividade === "conversando" ? 4
      : 5;
    return peso(a) - peso(b);
  });
  let conversa = 0;
  let deitado = 0;
  const resultado = new Map<string, { left: number; bottom: number; escala: number }>();
  for (const p of ordem) {
    let prefX = 50;
    if (p.atividade === "cozinhando") prefX = 41;
    else if (p.atividade === "guarda") prefX = 13;
    else if (p.atividade === "ferido" || p.atividade === "dormindo") prefX = deitado++ % 2 === 0 ? 78 : 22;
    else if (p.atividade === "cuidando") prefX = 60;
    else if (p.atividade === "conversando") prefX = conversa++ % 2 === 0 ? 34 : 66;
    let melhor = -1;
    let melhorDist = Infinity;
    CANDIDATOS.forEach(([x], i) => {
      if (usados.has(i)) return;
      const d = Math.abs(x - prefX);
      if (d < melhorDist) { melhorDist = d; melhor = i; }
    });
    const idx = melhor >= 0 ? melhor : CANDIDATOS.length - 1;
    usados.add(idx);
    const [left, bottom, escala] = CANDIDATOS[idx] ?? [50, 10, 1];
    resultado.set(p.c.id, { left, bottom, escala });
  }
  return resultado;
}

function PropAtividade({ atividade }: { atividade: AtividadeDescanso }) {
  switch (atividade) {
    case "dormindo":
    case "ferido":
      return <span className="descanso-zzz" aria-hidden="true">z<span>z</span><span>z</span></span>;
    case "conversando":
      return <span className="descanso-balao" aria-hidden="true"><i /><i /><i /></span>;
    case "cozinhando":
      return <span className="descanso-prop panela" aria-hidden="true">♨</span>;
    case "comendo":
      return <span className="descanso-prop tigela" aria-hidden="true" />;
    case "lendo":
      return <span className="descanso-prop livro" aria-hidden="true" />;
    case "meditando":
      return <span className="descanso-prop aura" aria-hidden="true">✦</span>;
    case "afiando":
      return <span className="descanso-prop faisca" aria-hidden="true">✦</span>;
    case "tocando":
      return <span className="descanso-notas" aria-hidden="true">♪<span>♫</span></span>;
    case "cuidando":
      return <span className="descanso-prop cuidado" aria-hidden="true">✚</span>;
    case "guarda":
      return <span className="descanso-prop lanterna" aria-hidden="true" />;
    default:
      return null;
  }
}

export function TelaDescanso({
  estado,
  fase,
  condicaoSel,
  onCondicao,
  interrompido,
  ocupado,
  animacoesAtivas,
  onDormir,
  onOpcoes,
  onEncerrar,
}: {
  estado: Estado;
  fase: "cena" | "resultado";
  condicaoSel: CondicaoDescanso;
  onCondicao: (c: CondicaoDescanso) => void;
  interrompido: boolean;
  ocupado: boolean;
  animacoesAtivas: boolean;
  onDormir: () => void;
  onOpcoes: () => void;
  onEncerrar: () => void;
}) {
  const info = infoDescanso(estado);
  const permissao = permissaoDescanso(estado);
  const climaTexto = semAcento(`${info.clima} ${estado.clima}`);
  const chuva = /chuva|temporal|garoa/.test(climaTexto);
  const neve = /neve|nevando|gelo/.test(climaTexto) || estado.cenario === "neve";
  const vento = /vento forte|ventania|vendaval/.test(climaTexto);
  const tormenta = /tormenta/.test(climaTexto);
  const grupo = estado.combatentes.filter((c) => c.lado === "heroi" || c.lado === "aliado");
  const ultimo = estado.ultimoDescanso;
  // Depois de dormir, a cena acalma: quem dormia está acordando.
  const pessoas = info.pessoas.map((p) =>
    fase === "resultado" && !ultimo?.interrompido && p.atividade === "dormindo"
      ? { ...p, atividade: "descansando" as AtividadeDescanso, detalhe: p.detalhe || "acordando" }
      : p,
  );
  const pos = posicoes(pessoas);
  const podeTrocarCondicao = !!permissao.local;

  return (
    <div
      className={`descanso-tela hora-${info.hora} tipo-${info.tipo}${animacoesAtivas ? "" : " sem-animacao"}`}
      role="dialog"
      aria-label={`Descanso em ${info.local}`}
    >
      <div className="descanso-cena">
        <svg
          className="descanso-fundo"
          viewBox="0 0 800 450"
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
        >
          <Silhuetas estado={estado} info={info} />
          <CentroCena info={info} climaTexto={climaTexto} />
        </svg>
        <div className={`descanso-brilho centro-${info.centro}`} aria-hidden="true" />
        {tormenta && <div className="descanso-tormenta" aria-hidden="true" />}
        {chuva && !info.interior && <div className="descanso-chuva" aria-hidden="true" />}
        {neve && !info.interior && <div className="descanso-neve" aria-hidden="true" />}
        {vento && !info.interior && <div className="descanso-vento" aria-hidden="true" />}
        {(info.hora === "noite" || info.hora === "madrugada") &&
          !info.interior && estado.cenario !== "deserto" && estado.cenario !== "neve" && (
            <div className="descanso-vagalumes" aria-hidden="true" />
          )}

        {pessoas.length === 0 && (
          <p className="descanso-vazio">Ninguém do grupo está presente nesta cena para descansar.</p>
        )}
        {pessoas.map((p, i) => {
          const lugar = pos.get(p.c.id) ?? { left: 50, bottom: 10, escala: 1 };
          const deitado = p.atividade === "dormindo" || p.atividade === "ferido";
          const sentado = ["descansando", "conversando", "comendo", "lendo", "meditando", "tocando", "cuidando"].includes(p.atividade);
          const direcao = lugar.left <= 50 ? "leste" : "oeste";
          const pose = deitado
            ? "rotate(-14deg) scaleY(0.8) translateY(7px)"
            : sentado
              ? "scaleY(0.84) translateY(4px)"
              : "";
          return (
            <div
              key={p.c.id}
              className={`descanso-pessoa atividade-${p.atividade}`}
              style={{
                left: `${lugar.left}%`,
                bottom: `${lugar.bottom}%`,
                zIndex: 10 + Math.round((40 - lugar.bottom) * 2),
                animationDelay: `${(i % 5) * 0.45}s`,
              } as CSSProperties}
            >
              {(deitado || p.atividade === "descansando") && (
                <span className="descanso-cobertor" aria-hidden="true" />
              )}
              <span
                className="descanso-corpo"
                style={{ transform: `scale(calc(var(--descanso-escala, 2.5) * ${lugar.escala})) ${pose}` }}
              >
                <SpriteToken
                  combatente={p.c}
                  estado="idle"
                  direcao={direcao}
                  animacoesAtivas={animacoesAtivas}
                />
              </span>
              <PropAtividade atividade={p.atividade} />
              <span className="descanso-rotulo">
                <strong>{p.c.nome}</strong>
                <small>
                  {p.detalhe || ATIVIDADE_NOMES[p.atividade]}
                  {p.c.vital === "sangrando" ? " · sangrando" : p.c.vital === "estabilizado" ? " · estabilizado" : ""}
                </small>
              </span>
            </div>
          );
        })}

        <header className="descanso-cabeca">
          <p className="descanso-titulo">
            <Icone nome="sono" tamanho={20} /> Descanso — {info.local}
          </p>
          <p className="descanso-chips">
            <span>{HORA_NOMES[info.hora]}</span>
            {info.clima && <span>{info.clima}</span>}
            <span>condição {DESCANSO_NOMES[fase === "resultado" && ultimo ? ultimo.condicao : condicaoSel].toLowerCase()}</span>
            {permissao.item && !permissao.local && <span>{permissao.item.nome}</span>}
          </p>
          {info.descricao && <p className="descanso-descricao">{info.descricao}</p>}
        </header>
      </div>

      <div className="descanso-hud pb-safe">
        {fase === "resultado" && ultimo ? (
          <div className="descanso-resumo" aria-label="Resultado do descanso">
            <p>
              <strong>
                {ultimo.interrompido
                  ? "Descanso interrompido — sem recuperação."
                  : `Descanso ${DESCANSO_NOMES[ultimo.condicao].toLowerCase()} concluído.`}
              </strong>{" "}
              {ultimo.resultados
                .map((r) => `${r.nome} PV ${r.pvAntes}→${r.pvDepois} · PM ${r.pmAntes}→${r.pmDepois}`)
                .join("  ·  ")}
            </p>
          </div>
        ) : !permissao.liberado ? (
          <p className="descanso-resumo">
            <strong>🔒 Descanso travado.</strong> {permissao.motivo} Dá para socorrer quem caiu nas opções.
          </p>
        ) : (
          <>
            <div className="descanso-condicoes" role="radiogroup" aria-label="Condição de descanso do lugar">
              {(Object.keys(DESCANSO_NOMES) as CondicaoDescanso[]).map((cond) => (
                <button
                  key={cond}
                  type="button"
                  role="radio"
                  aria-checked={condicaoSel === cond}
                  className={`hud-botao ${condicaoSel === cond ? "ativo" : ""}`}
                  disabled={!podeTrocarCondicao && (cond === "confortavel" || cond === "luxuosa")}
                  title={
                    !podeTrocarCondicao && (cond === "confortavel" || cond === "luxuosa")
                      ? "Confortável/luxuosa só em local do mestre (estalagem/quarto)"
                      : undefined
                  }
                  onClick={() => onCondicao(cond)}
                >
                  {DESCANSO_NOMES[cond]}
                </button>
              ))}
            </div>
            <div className="descanso-resumo" aria-label="Recuperação do descanso, antes e depois">
              {grupo.map((c) => {
                const base = interrompido || c.vital === "morto" ? 0 : recuperacaoDescanso(c.nivel, condicaoSel);
                const pvDepois = c.vital === "morto" ? c.pv : Math.min(c.pvMax, c.pv + base);
                const pmDepois = Math.min(c.pmMax, c.pm + base);
                return (
                  <span key={c.id} className="descanso-resumo-pessoa">
                    <strong>{c.nome}</strong> PV {c.pv}→{pvDepois}/{c.pvMax} · PM {c.pm}→{pmDepois}/{c.pmMax}
                    {base ? ` (+${base})` : ""}
                  </span>
                );
              })}
            </div>
          </>
        )}

        <div className="descanso-acoes">
          {fase === "cena" && permissao.liberado && (
            <button
              type="button"
              className="hud-botao pronto descanso-dormir"
              disabled={ocupado}
              onClick={onDormir}
            >
              <Icone nome="sono" tamanho={19} />{" "}
              {interrompido ? "Registrar descanso interrompido" : "Dormir 8h e recuperar"}
            </button>
          )}
          {fase === "cena" && (
            <button type="button" className="hud-botao" disabled={ocupado} onClick={onOpcoes}>
              <Icone nome="cruz-cura" tamanho={17} /> Cuidados e opções
            </button>
          )}
          <button
            type="button"
            className={`hud-botao ${fase === "resultado" ? "pronto" : "cancelar"} descanso-encerrar`}
            disabled={ocupado}
            onClick={onEncerrar}
          >
            <Icone nome="caixa-check" tamanho={18} /> Encerrar descanso
          </button>
        </div>
      </div>
    </div>
  );
}
