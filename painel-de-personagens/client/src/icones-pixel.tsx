// Ícones pixel-art recortados das folhas de sprites enviadas pelo jogador
// (Full_Spritesheet_2, 64x64 e Spritesheet_UI_Flat): cada item, armadura,
// habilidade, magia, condição e seção da HUD usa o recorte condizente da
// folha, sem fundo (transparência recortada), em escala pixel-perfect.
// Tipos que não existem nas folhas (arma de fogo, animal, veículo, sela e
// balão goblin) mantêm o desenho vetorial reconhecível de icones-itens.tsx,
// para não trocar o objeto por outro qualquer.

import { memo, type CSSProperties, type ReactNode } from "react";
import atlasUrl from "./assets/icones-pixel.webp";
import { ATLAS_COLS, ATLAS_ROWS, ICONES_PIXEL } from "./icones-pixel-dados";
import { IconeItem as IconeItemVetor } from "./icones-itens";

export const IconePixel = memo(function IconePixel({ nome, size = 24, className = "", style }: {
  nome: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const entrada = ICONES_PIXEL[nome];
  if (!entrada) return null;
  const [indice, filtro] = entrada;
  const col = indice % ATLAS_COLS;
  const linha = Math.floor(indice / ATLAS_COLS);
  return (
    <span
      aria-hidden
      className={`icone-pixel inline-block shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${atlasUrl})`,
        backgroundSize: `${ATLAS_COLS * 100}% ${ATLAS_ROWS * 100}%`,
        backgroundPosition: `${(col / (ATLAS_COLS - 1)) * 100}% ${(linha / (ATLAS_ROWS - 1)) * 100}%`,
        backgroundRepeat: "no-repeat",
        filter: filtro || undefined,
        ...style,
      }}
    />
  );
});

// Ícone de item: recorte da folha; melhoria/material especial ganham a
// estrela da folha e brilho, como variante superior diferenciada.
export function IconeItem({ sprite, size, className }: {
  sprite: string;
  size?: number;
  className?: string;
}): ReactNode {
  const [chave = "", variante] = sprite.split("~");
  if (!ICONES_PIXEL[chave]) {
    return <IconeItemVetor sprite={sprite} size={size} className={className} />;
  }
  const lado = size ?? 48;
  return (
    <span
      aria-hidden
      className={`relative inline-block shrink-0 ${className ?? ""}`}
      style={{ width: lado, height: lado }}
    >
      <IconePixel
        nome={chave}
        size={lado}
        style={variante
          ? {
              filter: variante === "material"
                ? "drop-shadow(0 0 5px rgba(125,211,252,0.95))"
                : "drop-shadow(0 0 5px rgba(254,166,30,0.95))",
            }
          : undefined}
      />
      {variante && (
        <IconePixel
          nome="hud-estrela"
          size={Math.max(12, Math.round(lado * 0.36))}
          className="absolute -right-0.5 -top-0.5"
        />
      )}
    </span>
  );
}

function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const REGRAS_EFEITO: [RegExp, string][] = [
  [/necromancia|morto-vivo|esqueleto|zumbi/, "hab-necromancia"],
  [/abjuracao|dissipar|banir|protecao contra/, "hab-abjuracao"],
  [/adivinhacao|detectar|prever|videncia/, "hab-adivinhacao"],
  [/encantamento|enfeitic|dominar|sono magico/, "hab-encantamento"],
  [/ilusao|invisivel|disfarce|imagem/, "hab-ilusao"],
  [/invocacao|convocacao|invocar|convocar|aliado|companheiro/, "hab-invocacao"],
  [/transmutacao|transformar|metamorfose|aumentar|reduzir/, "hab-transmutacao"],
  [/evocacao|missil|projetil/, "hab-evocacao"],
  [/fogo|chama|incendio|explos|queimar|inferno/, "hab-fogo"],
  [/gelo|frio|congel|neve|inverno/, "hab-gelo"],
  [/raio|eletric|tempestade|trovao|relampago/, "hab-raio"],
  [/cura|curar|restaur|recuper|regener/, "hab-cura"],
  [/veneno|peconha|toxic|doenca|peste/, "hab-veneno"],
  [/trevas|sombra|morte|matar|assassin|furtiv.*mortal/, "hab-trevas"],
  [/luz|sagrado|divino|deus|deusa|devocao|clerigo|paladino|fe\b/, "hab-fe"],
  [/natureza|planta|animal|selva|floresta|druida|fera/, "hab-natureza"],
  [/musica|cancao|instrumento|bardo|melodia|danca/, "hab-musica"],
  [/furtiv|esconder|ladinagem|ladrao|furtar|ocult/, "hab-furtivo"],
  [/arco|flecha|tiro|mira|atirador|besta|disparo/, "hab-arco"],
  [/machado/, "hab-machado"],
  [/escudo|defesa|protecao|armadura|bloquear|resist/, "hab-defesa"],
  [/velocidade|movimento|corrida|deslocamento|agilidade|reflexo|esquiva/, "hab-velocidade"],
  [/forca|poderoso|brutal|barbaro|furia|gigante/, "hab-forca"],
  [/agua|mar|rio|onda|chuva/, "hab-agua"],
  [/terra|pedra|rocha|montanha|terremoto/, "hab-terra"],
  [/vento|\bar\b|voo|voar|tempestade de areia/, "hab-ar"],
  [/destino|sorte|acaso|fortuna/, "hab-destino"],
  [/tormenta|corrupcao|aberracao/, "hab-tormenta"],
  [/mente|inteligencia|conhecimento|estudo|memoria/, "hab-mente"],
  [/carisma|lideranca|intimidacao|diplomacia|presenca/, "hab-carisma"],
  [/sabedoria|percepcao|intuicao|vontade/, "hab-sabedoria"],
  [/magia|arcano|mana|feitico|arcanista|mago|bruxo|feiticeiro/, "hab-magia"],
  [/espada|lamina|ataque|combate|golpe|luta|guerreiro|duelo/, "hab-combate"],
];

/** Ícone da árvore conforme o efeito da habilidade (não só o tipo). */
export function iconeHabilidadePixel(
  nome: string, categoria: string, tipo: string, descricao = "",
): string {
  const texto = norm(`${nome} ${categoria}`);
  for (const [regra, icone] of REGRAS_EFEITO) {
    if (regra.test(texto)) return icone;
  }
  const textoLongo = norm(descricao).slice(0, 240);
  for (const [regra, icone] of REGRAS_EFEITO) {
    if (regra.test(textoLongo)) return icone;
  }
  switch (tipo) {
    case "classe": return "hab-classe";
    case "raca": return "hab-raca";
    case "origem": return "hab-origem";
    case "devocao": return "hab-fe";
    case "outro": return "hab-destino";
    default: return "hab-geral";
  }
}

/** Ícone da magia conforme escola e efeito. */
export function iconeMagiaPixel(nome: string, escola: string, descricao = ""): string {
  const texto = norm(`${nome} ${escola}`);
  for (const [regra, icone] of REGRAS_EFEITO) {
    if (regra.test(texto)) return icone;
  }
  const textoLongo = norm(descricao).slice(0, 240);
  for (const [regra, icone] of REGRAS_EFEITO) {
    if (regra.test(textoLongo)) return icone;
  }
  return "hab-magia";
}

const REGRAS_CONDICAO: [RegExp, string][] = [
  [/envenen|veneno|doente|doenca/, "cond-veneno"],
  [/caido|inconsciente|morrendo|morto/, "cond-caido"],
  [/cego|cegueira|ofuscado/, "cond-cego"],
  [/queimando|fogo|chama/, "cond-fogo"],
  [/congelado|gelo|frio|lento.*frio/, "cond-gelo"],
  [/amedrontado|apavorado|medo|assustado/, "cond-medo"],
  [/dormindo|sono|exausto|fatigado|cansado/, "cond-sono"],
  [/sangrando|sangue|ferido/, "cond-sangue"],
  [/enfeiticado|apaixonado|encantado/, "cond-coracao"],
  [/paralisado|atordoado|pasmo|confuso/, "cond-estrela"],
  [/invisivel|fantasma|etereo/, "cond-fantasma"],
  [/eletric|raio|chocado/, "cond-raio"],
];

/** Ícone da condição registrada na ficha. */
export function iconeCondicaoPixel(nome: string): string {
  const texto = norm(nome);
  for (const [regra, icone] of REGRAS_CONDICAO) {
    if (regra.test(texto)) return icone;
  }
  return "cond-estrela";
}
