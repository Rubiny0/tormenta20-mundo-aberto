import { spaceQueryClient } from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { api } from "./api";
import atlasCraftPix from "./assets/tileset-craftpix.webp";
import atlasIcones from "./assets/icones-hud.webp";
import "./theme.css";

// Abertura rápida no celular: o estado da batalha e os dois atlas que a
// tela sempre usa (tiles do cenário + ícones da HUD) começam a baixar já,
// em paralelo com a primeira pintura do esqueleto — sem esperar o React
// montar, a consulta disparar e só então o navegador descobrir as imagens.
// Sprites/retratos dependem de quem está na cena, então só baixam quando o
// estado chega; cut-ins e artes de batalhas passadas só sob demanda.
void spaceQueryClient.prefetchQuery({
  queryKey: ["batalha-estado"],
  queryFn: () => api.batalhaEstado({}),
});
for (const src of [atlasCraftPix, atlasIcones]) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
}

// Fonte Alegreya fora do caminho crítico: só rótulos do mapa e o nome da
// habilidade no cut-in a usam (pesos 700/800). Injeta depois da primeira
// pintura; até lá vale a Georgia de reserva da pilha serifada.
const carregarFonte = () => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Alegreya:wght@700;800&display=swap";
  document.head.appendChild(link);
};
if ("requestIdleCallback" in window) {
  window.requestIdleCallback(carregarFonte, { timeout: 2500 });
} else {
  globalThis.setTimeout(carregarFonte, 600);
}

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing generated space root element");
}

// If you edit this file: keep `<QueryClientProvider client={spaceQueryClient}>`
// wrapping the app (every space shares the SDK's QueryClient), and keep
// BOTH the `hatch-space-root` class AND the data-hatch-space-root
// attribute on the outer div. The SDK styles select on
// `.hatch-space-root[data-hatch-space-root]` to apply mobile safe-area
// insets (notches, gesture bars, etc.), correct viewport sizing, and the
// hosting header/chrome offsets — dropping either breaks layout silently.
createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={spaceQueryClient}>
      <div className="hatch-space-root" data-hatch-space-root>
        <App />
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
