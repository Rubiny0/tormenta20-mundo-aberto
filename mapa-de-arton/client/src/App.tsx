import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { flushSync } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, fileToBase64 } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { MAP_H, MAP_W, PLACES, TRANSPORTS, distanceKm, type Place } from "./data";
import { BOARD_MISSIONS, MAIN_CAMPAIGN, type BoardMission, type Difficulty } from "./missions";
import { MASTER_PROMPT } from "./prompt";
import mapaArton from "./assets/mapa-arton.jpg";
import { ICONS, type IconName } from "./sprites";
import { HEAD_STYLES, ChibiHead, ChibiHeadArt, PartyHeads, asHeadStyle, panelHeadFor, type PartyMemberLike } from "./chibi";

// Ícone pixel-art das folhas enviadas pelo jogador (itens/armas/armaduras/UI flat)
function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return <img src={ICONS[name]} alt="" aria-hidden width={size} height={size}
    className={`pixel inline-block shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
}
function Corners() {
  return (<>
    <Icon name="cornerTl" size={18} className="pointer-events-none absolute left-1 top-1 opacity-90" />
    <Icon name="cornerTr" size={18} className="pointer-events-none absolute right-1 top-1 opacity-90" />
    <Icon name="cornerBl" size={18} className="pointer-events-none absolute bottom-1 left-1 opacity-90" />
    <Icon name="cornerBr" size={18} className="pointer-events-none absolute bottom-1 right-1 opacity-90" />
  </>);
}
const PLACE_ICON: Record<Place["kind"], IconName> = {
  reino: "crown", cidade: "house", "região": "clover", perigo: "skull",
  vila: "house", masmorra: "pickaxe", "local de aventura": "scroll",
};
const placeIcon = (p: Place): IconName => p.icon ?? PLACE_ICON[p.kind];
const missionSource = (m: BoardMission) => m.source ?? "adaptadas";
const SOURCE_LABEL = { adaptadas: "Aventuras Adaptadas", breves: "Aventuras Breves", kit: "Kit Introdutório", homebrew: "Homebrew", revista: "Revista Tormenta20" } as const;
const levelLabel = (m: BoardMission) => (m.levelMin === m.levelMax ? `${m.levelMin}` : `${m.levelMin}–${m.levelMax}`);

type State = ApiResponse<typeof api, "getState">;
type Pin = State["pins"][number];
type Mark = State["marks"][number];

// Party efetiva: principal primeiro; sem party salva, o personagem sozinho
// (ou "Você") já ganha sua cabecinha no mapa.
function effectiveParty(data: State): PartyMemberLike[] {
  if (data.party.length) return [...data.party].sort((a, b) => Number(b.isMain) - Number(a.isMain));
  return [{ id: 0, name: data.characterName || "Você", headStyle: "guerreiro", headUrl: null, isMain: true }];
}

const PIN_KINDS = [
  { id: "missao", label: "Missão", icon: "swordsCross", color: "#c0392b" },
  { id: "aliado", label: "Aliado", icon: "heartGreen", color: "#3f7a2e" },
  { id: "inimigo", label: "Inimigo", icon: "skull", color: "#3b2a1a" },
  { id: "objetivo", label: "Objetivo", icon: "starGold", color: "#b8860b" },
  { id: "perigo", label: "Perigo", icon: "crossRed", color: "#c2540a" },
] as const satisfies readonly { id: string; label: string; icon: IconName; color: string }[];

const REGION_COLORS: Record<string, string> = {
  "Reinado": "#7fb069",
  "Império de Tauron": "#e0a458",
  "Liga Independente": "#4cc3d9",
  "Além do Reinado": "#c39bd3",
};

type Mode = "explorar" | "posicao" | "alfinete" | "lugar";
type Tab = "mapa" | "lugares" | "mural" | "missoes" | "rota" | "prompt";

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({
    queryKey: ["state"], queryFn: () => api.getState({}),
    // Cabecinha gerando: confere de perto até ela entrar; senão, uma
    // conferência espaçada pega party nova sincronizada do painel.
    refetchInterval: (q) => (q.state.data?.party.some((m) => m.headPendente) ? 15000 : 90000),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  // Salvou o personagem no Painel, a party do mapa se monta/atualiza e
  // a cabecinha é gerada sozinha: ao abrir o mapa, dispara a
  // sincronização com o painel (o servidor segura disparos repetidos).
  const sincronizouAoAbrir = useRef(false);
  useEffect(() => {
    if (sincronizouAoAbrir.current) return;
    sincronizouAoAbrir.current = true;
    api.gerarCabecinhasPendentes({ motivo: "mapa aberto — conferir a party do painel e gerar cabecinhas pendentes" })
      .then((r) => { if (r.disparado) setTimeout(invalidate, 20000); })
      .catch(() => { /* próxima abertura/conferência tenta de novo */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [tab, setTab] = useState<Tab>("mapa");
  const [mode, setMode] = useState<Mode>("explorar");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fog, setFog] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingPoint, setPendingPoint] = useState<{ x: number; y: number } | null>(null);
  const [routeFrom, setRouteFrom] = useState<string>("");
  const [routeTo, setRouteTo] = useState<string>("");

  const data = state.data;
  const marks = useMemo(() => new Map((data?.marks ?? []).map((m) => [m.placeId, m])), [data]);
  const selected = PLACES.find((p) => p.id === selectedId) ?? null;
  const currentPlace = PLACES.find((p) => p.id === data?.currentPlaceId) ?? null;

  const mut = <T,>(fn: (v: T) => Promise<unknown>, okMsg: string) => ({
    mutationFn: fn,
    onSuccess: () => { setNotice(okMsg); invalidate(); },
    onError: (e: Error) => setNotice(`Não deu: ${e.message}`),
  });
  const setPosition = useMutation(mut((v: { placeId: string | null; x: number; y: number }) => api.setPosition(v), "Posição atualizada no mapa."));
  const setCharacter = useMutation(mut((name: string) => api.setCharacter({ name }), "Nome do personagem salvo."));
  const addPin = useMutation(mut((v: Parameters<typeof api.addPin>[0]) => api.addPin(v), "Alfinete fincado no mapa."));
  const takeMission = useMutation({
    mutationFn: (m: BoardMission) => {
      const place = PLACES.find((p) => p.id === m.placeId);
      return api.addPin({
        title: m.title, kind: "missao", placeId: m.placeId,
        x: place?.x ?? 500, y: place?.y ?? 450, boardMissionId: m.id,
        note: `Missão secundária do mural (${missionSource(m) === "breves" ? `Aventuras Breves nº ${m.n}` : missionSource(m) === "kit" ? "Kit Introdutório de Tormenta20" : missionSource(m) === "homebrew" ? "aventura homebrew — PDF na biblioteca da campanha" : missionSource(m) === "revista" ? `Revista Tormenta20, edição ${String(m.n).padStart(2, "0")} — Duelo de Dragões, parte ${m.n}; PDF na biblioteca da campanha` : `aventuras adaptadas, cartaz nº ${m.n}`}, nível ${levelLabel(m)}, ${m.difficulty.toLowerCase()}). Objetivo: ${m.objective} Recompensa anunciada: ${m.reward}`,
      });
    },
    onSuccess: (_r, m) => { setNotice(`Cartaz pegado: “${m.title}” virou missão ativa e alfinete no mapa. Boa caçada!`); invalidate(); },
    onError: (e: Error) => setNotice(`Não deu: ${e.message}`),
  });
  const addCustom = useMutation(mut((v: Parameters<typeof api.addCustomPlace>[0]) => api.addCustomPlace(v), "Lugar novo descoberto e marcado."));
  // Campanha principal atual (O Covil da Serpente): ativar finca o
  // alfinete de missão principal no Covil, como nas demais missões —
  // mas ela não é cartaz do Mural (boardMissionId próprio, fora dos 62).
  const takeCampaign = useMutation({
    mutationFn: () => {
      const place = PLACES.find((pl) => pl.id === MAIN_CAMPAIGN.placeId);
      return api.addPin({
        title: MAIN_CAMPAIGN.title, kind: "missao", placeId: MAIN_CAMPAIGN.placeId,
        x: place?.x ?? 132, y: place?.y ?? 730, boardMissionId: MAIN_CAMPAIGN.id,
        note: MAIN_CAMPAIGN.note,
      });
    },
    onSuccess: () => { setNotice("Campanha principal ativada: “O Covil da Serpente” virou alfinete no mapa. Seis verdades — descubra a certa jogando."); invalidate(); },
    onError: (e: Error) => setNotice(`Não deu: ${e.message}`),
  });

  function onMapTap(x: number, y: number) {
    if (mode === "posicao") {
      setPosition.mutate({ placeId: null, x, y });
      setMode("explorar");
    } else if (mode === "alfinete" || mode === "lugar") {
      setPendingPoint({ x, y });
    }
  }

  const allPoints = useMemo(() => {
    const pts = PLACES.map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y }));
    for (const c of data?.customPlaces ?? []) pts.push({ id: `custom-${c.id}`, name: c.name, x: c.x, y: c.y });
    return pts;
  }, [data]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-5xl px-3 pb-24 sm:px-4 lg:max-w-[1440px] lg:px-6 lg:pb-10 xl:px-8">
        <header className="hud-panel relative mt-2 px-4 pb-3 pt-3 text-center lg:mt-4 lg:pb-4">
          <Corners />
          <p className="font-display flex items-center justify-center gap-2 text-[12px] font-semibold tracking-[0.35em] text-[var(--accent)]">
            <span className="diamond" aria-hidden /> TORMENTA 20 · MUNDO ABERTO <span className="diamond" aria-hidden />
          </p>
          <h1 className="font-display flex items-center justify-center gap-2 text-3xl font-bold uppercase tracking-wide lg:text-4xl">
            <Icon name="compassBlue" size={30} /> Arton <Icon name="swordGold" size={30} />
          </h1>
          <img src={ICONS.uiSliderBlue} alt="" aria-hidden className="pixel mx-auto mt-1 h-2.5 w-44 object-fill opacity-90" />
          {data && data.party.length > 0 && (
            <div className="mt-1 flex justify-center"><PartyHeads party={effectiveParty(data)} size={40} /></div>
          )}
          <p className="mt-1 text-[13px] italic leading-snug text-[var(--dim)]">
            {data?.characterName
              ? <>{effectiveParty(data).map((m) => m.name).join(", ")}{currentPlace ? <> {data.party.length > 1 ? "estão" : "está"} em <strong className="not-italic">{currentPlace.name}</strong></> : data?.posX != null ? " em algum lugar dos ermos" : " ainda não foi jogado no mundo"}</>
              : "Crie seu personagem, escolha onde ele desperta — e o mundo é seu."}
          </p>
          <button onClick={() => { setSelectedId(MAIN_CAMPAIGN.placeId); setTab("mapa"); }}
            aria-label="Abrir a ficha do Covil da Serpente, campanha principal atual"
            className="hud-btn mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 py-1.5 font-display text-sm font-semibold uppercase text-[#fdf6e3]"
            style={{ background: "linear-gradient(90deg, #7f1d1d, #9a3412 55%, #7c2d12)" }}>
            <Icon name="gemRed" size={20} />Campanha Principal — O Covil da Serpente<Icon name="starGold" size={18} />
          </button>
          <p className="mt-1 text-xs italic text-[var(--dim)]">Seis verdades contraditórias sobre a Serpente. A certa, só jogando.</p>
        </header>

        {state.isPending && <p className="py-10 text-center italic">Desenrolando o pergaminho…</p>}
        {state.error && <p className="py-10 text-center text-[var(--danger)]">O mapa não abriu: {String(state.error)}</p>}

        {data && (
          <>
            <div className="sticky top-2 z-30 mb-2 mt-2 grid grid-cols-6 gap-1 rounded-lg bg-[rgba(4,22,31,0.82)] p-1 shadow-[0_8px_20px_rgba(0,0,0,0.35)] backdrop-blur-md lg:top-3 lg:gap-2" role="tablist" aria-label="Seções do mapa">
              {([["mapa", "Mapa", "compassBlue"], ["lugares", "Lugares", "crown"], ["mural", "Mural", "scroll"], ["missoes", `Missões (${data.pins.filter((p) => p.status === "ativa").length})`, "swordsCross"], ["rota", "Rota", "compassRose"], ["prompt", "Prompt", "bookPurple"]] as [Tab, string, IconName][]).map(([t, label, icon]) => (
                <button key={t} role="tab" aria-selected={tab === t} aria-label={t === "prompt" ? "Prompt do Mestre" : t === "mural" ? "Mural de Missões" : label} onClick={() => setTab(t)}
                  className={`hud-btn flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-md px-0 py-2 font-display text-[9px] font-semibold uppercase tracking-[-0.02em] min-[420px]:text-[11px] sm:text-[12px] sm:tracking-normal lg:min-h-[58px] lg:flex-row lg:gap-2 lg:text-[15px] ${tab === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--text)]"}`}
                  style={tab === t ? { backgroundImage: `url(${ICONS.uiPanelCyan})`, backgroundSize: "cover" } : undefined}>
                  <Icon name={icon} size={22} />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              ))}
            </div>

            {notice && <p role="status" className="hud-band mb-2 flex items-center gap-2 px-4 py-2 text-sm italic"><Icon name="uiCheckBox" size={18} />{notice}</p>}

            {tab === "mapa" && (<>
              <MainCampaignCard data={data} busy={takeCampaign.isPending} compact
                onActivate={() => takeCampaign.mutate()}
                onGoPlace={(id) => setSelectedId(id)} />
              <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start lg:gap-4">
                <div className="lg:order-2 lg:sticky lg:top-24">
                <div className="mb-2 flex flex-wrap items-center gap-1.5 lg:flex-col lg:items-stretch lg:gap-2" aria-label="Ferramentas do mapa">
                  {([["explorar", "Explorar", "magnifier"], ["posicao", "Posição", "starGold"], ["alfinete", "Alfinete", "sword"], ["lugar", "Descobrir", "diamondBlue"]] as [Mode, string, IconName][]).map(([m, label, icon]) => (
                    <button key={m} aria-pressed={mode === m}
                      aria-label={m === "posicao" ? "Marcar minha posição" : m === "alfinete" ? "Fincar alfinete" : m === "lugar" ? "Descobrir lugar" : label}
                      onClick={() => { setMode(m); setPendingPoint(null); }}
                      className={`hud-btn flex min-h-[44px] items-center gap-1.5 rounded-md px-3 py-1.5 font-display text-[13px] font-semibold uppercase lg:w-full lg:justify-start lg:px-4 lg:text-[15px] ${mode === m ? "bg-[var(--gold)] text-[#2a1d05]" : "bg-[var(--surface)]"}`}
                      style={mode === m ? { backgroundImage: `url(${ICONS.uiPanelOrange})`, backgroundSize: "cover" } : undefined}>
                      {m === "posicao" && data ? <ChibiHead member={effectiveParty(data)[0]!} size={22} /> : <Icon name={icon} size={18} />}{label}
                    </button>
                  ))}
                  <label className="ml-auto flex min-h-[44px] items-center gap-2 text-[13px] lg:ml-0 lg:px-1 lg:text-sm">
                    <input type="checkbox" checked={fog} onChange={(e) => setFog(e.target.checked)} className="shrink-0 self-center accent-[#14b8d4]" style={{ width: 18, height: 18, minHeight: 18 }} />
                    Névoa
                  </label>
                </div>
                {mode !== "explorar" && (
                  <p className="mb-2 text-sm italic text-[var(--gold)]">
                    {mode === "posicao" && "Toque no mapa onde seu personagem está agora (ou toque num lugar e use “Estou aqui”)."}
                    {mode === "alfinete" && "Toque no mapa onde quer fincar o alfinete de missão, aliado, inimigo…"}
                    {mode === "lugar" && "Toque no mapa onde fica o lugar descoberto: aldeia, ruína, masmorra…"}
                  </p>
                )}
                <div className="mb-2">
                  <PartyBar data={data} onSaveName={(n) => setCharacter.mutate(n)} busy={setCharacter.isPending} onChanged={invalidate} onNotice={setNotice} />
                </div>
                <div className="hidden lg:block"><Legend party={effectiveParty(data)} /></div>
                </div>
                <div className="min-w-0 lg:order-1">
                <MapView
                  data={data} party={effectiveParty(data)} marks={marks} fog={fog} selectedId={selectedId}
                  onSelect={(id) => setSelectedId(id)} onTap={onMapTap} mode={mode}
                />
                <div className="lg:hidden"><Legend party={effectiveParty(data)} /></div>
                </div>
              </div>
            </>)}

            {tab === "lugares" && (
              <section aria-label="Lista de lugares">
                <div className="relative mb-3">
                  <Icon name="magnifier" size={20} className="absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input aria-label="Buscar lugar" placeholder="Buscar reino, cidade, vila, local de aventura…" value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3 lg:max-w-xl" />
                </div>
                <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
                {(["Reinado", "Império de Tauron", "Liga Independente", "Além do Reinado"] as const).map((region) => {
                  const list = PLACES.filter((p) => p.region === region && `${p.name} ${p.epithet} ${p.kind}`.toLowerCase().includes(search.toLowerCase()));
                  if (!list.length) return null;
                  return (
                    <div key={region} className="mb-4">
                      <h2 className="font-display mb-1 flex items-center gap-2 text-lg font-semibold uppercase" style={{ color: REGION_COLORS[region] }}><span className="diamond" aria-hidden />{region}</h2>
                      <ul className="hud-panel divide-y divide-[var(--border)]">
                        {list.map((p) => {
                          const m = marks.get(p.id);
                          const hidden = fog && !m;
                          return (
                            <li key={p.id}>
                              <button className="flex min-h-[52px] w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-[rgba(20,184,212,0.12)]"
                                onClick={() => { setSelectedId(p.id); setTab("mapa"); }}>
                                <Icon name={placeIcon(p)} size={26} />
                                <span className="flex-1">
                                  <span className="font-display font-bold">{hidden ? "Terra desconhecida" : p.name}</span>
                                  {!hidden && <span className="block text-sm italic text-[var(--dim)]">{p.epithet}{p.capital ? ` · capital ${p.capital}` : ""}</span>}
                                </span>
                                {p.featured && <span className="flex shrink-0 items-center gap-1 rounded-sm bg-[#7f1d1d] px-2 py-0.5 font-display text-[11px] font-semibold uppercase text-[#fdf6e3]"><Icon name="gemRed" size={14} />Campanha principal</span>}
                                {data.currentPlaceId === p.id && <span className="flex items-center gap-1 text-sm font-bold text-[var(--gold)]"><PartyHeads party={effectiveParty(data)} size={26} />{data.party.length > 1 ? "party" : "você"}</span>}
                                {m?.status === "visited" && <span className="text-sm text-[var(--dim)]">visitado</span>}
                                {m?.status === "known" && <span className="text-sm text-[var(--dim)]">por rumor</span>}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
                </div>
                {data.customPlaces.length > 0 && (
                  <div className="mb-4">
                    <h2 className="font-display mb-1 flex items-center gap-2 text-lg font-semibold uppercase"><span className="diamond diamond-gold" aria-hidden />Descobertos por você</h2>
                    <ul className="hud-panel divide-y divide-[var(--border)]">
                      {data.customPlaces.map((c) => (
                        <li key={c.id} className="flex items-center gap-2 px-3 py-2.5">
                          <Icon name="diamondBlue" size={24} />
                          <span className="flex-1"><strong className="font-display">{c.name}</strong>
                            <span className="block text-sm italic text-[var(--dim)]">{c.kind}{c.description ? ` — ${c.description}` : ""}</span></span>
                          <button aria-label={`Apagar ${c.name}`} className="px-1"
                            onClick={() => api.deleteCustomPlace({ id: c.id }).then(invalidate)}><Icon name="uiCrossBox" size={20} /></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {tab === "mural" && <MissionBoard data={data} busy={takeMission.isPending}
              onTake={(m) => takeMission.mutate(m)} onChanged={invalidate} onNotice={setNotice}
              onGoPlace={(id) => { setSelectedId(id); setTab("mapa"); }} />}
            {tab === "prompt" && <PromptTab onNotice={setNotice} />}
            {tab === "missoes" && <Missions data={data} onChanged={invalidate} onNotice={setNotice}
              campaignBusy={takeCampaign.isPending} onActivateCampaign={() => takeCampaign.mutate()}
              onGoPlace={(id) => { setSelectedId(id); setTab("mapa"); }} />}

            {tab === "rota" && (
              <RoutePlanner points={allPoints} from={routeFrom} to={routeTo}
                setFrom={setRouteFrom} setTo={setRouteTo}
                currentPlaceId={data.currentPlaceId} pos={data.posX != null && data.posY != null ? { x: data.posX, y: data.posY } : null} />
            )}
          </>
        )}
      </main>

      {selected && data && (
        <PlaceSheet place={selected} party={effectiveParty(data)} mark={marks.get(selected.id)} fog={fog}
          isCurrent={data.currentPlaceId === selected.id}
          pins={data.pins.filter((p) => p.placeId === selected.id)}
          boardPins={data.pins.filter((p) => p.boardMissionId)}
          onTakeBoard={(m) => takeMission.mutate(m)} boardBusy={takeMission.isPending}
          onActivateCampaign={() => takeCampaign.mutate()} campaignBusy={takeCampaign.isPending}
          onOpenBoard={() => { setSelectedId(null); setTab("mural"); }}
          onClose={() => setSelectedId(null)} onChanged={invalidate} onNotice={setNotice}
          onImHere={() => { setPosition.mutate({ placeId: selected.id, x: selected.x, y: selected.y }); }}
          onRoute={() => { setRouteFrom(data.currentPlaceId ?? ""); setRouteTo(selected.id); setTab("rota"); setSelectedId(null); }}
        />
      )}

      {pendingPoint && mode === "alfinete" && (
        <PinForm point={pendingPoint} onCancel={() => setPendingPoint(null)}
          onSave={(title, kind, note) => { addPin.mutate({ title, kind, placeId: null, x: pendingPoint.x, y: pendingPoint.y, note }); setPendingPoint(null); setMode("explorar"); }} />
      )}
      {pendingPoint && mode === "lugar" && (
        <CustomPlaceForm point={pendingPoint} onCancel={() => setPendingPoint(null)}
          onSave={(name, kind, description) => { addCustom.mutate({ name, kind, x: pendingPoint.x, y: pendingPoint.y, description }); setPendingPoint(null); setMode("explorar"); }} />
      )}
    </div>
  );
}

function Legend({ party }: { party: PartyMemberLike[] }) {
  return (
    <div className="hud-panel mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 text-xs text-[var(--dim)]" aria-label="Legenda do mapa">
      <span className="flex items-center gap-1"><Icon name="crown" size={18} />reino</span>
      <span className="flex items-center gap-1"><Icon name="house" size={18} />cidade</span>
      <span className="flex items-center gap-1"><Icon name="clover" size={18} />região</span>
      <span className="flex items-center gap-1"><Icon name="skull" size={18} />área de Tormenta</span>
      <span className="flex items-center gap-1"><Icon name="scroll" size={18} />vila/masmorra/local das Aventuras Breves, do Kit Introdutório, da homebrew e da Revista Tormenta20</span>
      <span className="flex items-center gap-1"><PartyHeads party={party} size={24} />{party.length > 1 ? "sua party" : "você"}</span>
      <span className="flex items-center gap-1"><Icon name="gemRed" size={18} />Covil da Serpente (campanha principal)</span>
      <span className="flex items-center gap-1"><Icon name="swordsCross" size={18} />missão</span>
      <span className="flex items-center gap-1"><Icon name="heartGreen" size={18} />aliado</span>
      <span className="flex items-center gap-1"><Icon name="crossRed" size={18} />perigo</span>
      <span className="italic">Mapa da página 119 de O Mundo de Arton, o livro da mesa — os círculos são os lugares clicáveis; distâncias pela escala gráfica impressa no mapa.</span>
    </div>
  );
}

// Barra da party: cabecinha de cada um, com editor para adicionar
// companheiros, trocar o estilo da cabecinha ou enviar a arte própria.
function PartyBar({ data, onSaveName, busy, onChanged, onNotice }: {
  data: State; onSaveName: (n: string) => void; busy: boolean;
  onChanged: () => void; onNotice: (s: string) => void;
}) {
  const party = effectiveParty(data);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newStyle, setNewStyle] = useState<string>("maga");
  const [nameError, setNameError] = useState("");
  const [acting, setActing] = useState(false);

  async function run(fn: () => Promise<unknown>, okMsg: string) {
    setActing(true);
    try { await fn(); onNotice(okMsg); onChanged(); }
    catch (e) { onNotice(`Não deu: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setActing(false); }
  }

  async function uploadHead(member: PartyMemberLike, file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      onNotice("A cabecinha precisa ser PNG, JPG ou WebP."); return;
    }
    const { dataBase64, mimeType } = await fileToBase64(file);
    await run(
      () => api.setPartyHead({ id: member.id, dataBase64, mimeType: mimeType as "image/png" | "image/jpeg" | "image/webp" }),
      `Cabecinha de ${member.name} atualizada no mapa.`,
    );
  }

  return (
    <div className="hud-band px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <PartyHeads party={party} size={42} />
        <span className="min-w-[58%] flex-1 text-sm leading-tight">
          <strong className="font-display text-base uppercase">{party.map((m) => m.name).join(", ")}</strong>
          <span className="block text-xs italic opacity-90">
            {data.party.some((m) => m.headPendente)
              ? "cabecinha sendo gerada automaticamente a partir do retrato do painel…"
              : party.length > 1 ? "a party inteira marca sua posição no mapa" : "sua cabecinha marca sua posição no mapa"}
          </span>
        </span>
        <button aria-expanded={open} onClick={() => setOpen(!open)}
          className="hud-btn shrink-0 rounded-md bg-[var(--surface)] px-3 py-1.5 font-display text-sm font-semibold uppercase">
          {open ? "Fechar" : "Party"}
        </button>
      </div>

      {open && (
        <div className="mt-2 space-y-2 rounded-md bg-[rgba(4,22,31,0.55)] p-2.5">
          {!data.characterName && (
            <form className="flex items-center gap-2" onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const n = String(form.get("name") ?? "").trim();
              if (!n) { setNameError("Dê um nome ao personagem."); return; }
              setNameError(""); onSaveName(n);
            }}>
              <label htmlFor="char-name" className="shrink-0 font-display text-sm font-semibold uppercase">Personagem</label>
              <input id="char-name" {...FIELDS.setCharacter.name}
                placeholder="Quem despertou em Arton?" className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5" />
              <button type="submit" disabled={busy} className="hud-btn flex shrink-0 items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 font-display font-semibold uppercase text-[var(--on-accent)]"><Icon name="uiCheck" size={16} />Salvar</button>
            </form>
          )}
          {nameError && <p className="text-sm text-[var(--danger)]">{nameError}</p>}

          <ul className="space-y-2" aria-label="Membros da party">
            {data.party.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2">
                <ChibiHead member={m} size={44} />
                <span className="min-w-[62%] flex-1 leading-tight">
                  <strong className="font-display uppercase">{m.name}</strong>
                  {m.isMain && <span className="ml-1 text-xs italic text-[var(--gold)]">principal</span>}
                  <span className="block text-xs italic opacity-90">
                    {m.headPendente ? "cabecinha adesivo sendo gerada automaticamente…"
                      : m.headUrl ? (m.headOrigem === "gerada" ? "cabecinha adesivo chibi gerada do retrato do painel" : "cabecinha com arte própria")
                      : panelHeadFor(m.name) ? "cabecinha adesivo chibi do personagem do painel" : `cabecinha de ${HEAD_STYLES.find((h) => h.id === m.headStyle)?.label ?? m.headStyle}`}
                  </span>
                </span>
                <label className="sr-only" htmlFor={`head-style-${m.id}`}>Estilo da cabecinha de {m.name}</label>
                <select id={`head-style-${m.id}`} value={asHeadStyle(m.headStyle)} disabled={acting}
                  onChange={(e) => run(() => api.updatePartyMember({ id: m.id, name: m.name, headStyle: asHeadStyle(e.target.value) }), `Cabecinha de ${m.name} trocada.`)}
                  className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm">
                  {HEAD_STYLES.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
                </select>
                <label className="hud-btn cursor-pointer rounded-md bg-[var(--surface)] px-2.5 py-1.5 font-display text-xs font-semibold uppercase">
                  Arte
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
                    aria-label={`Enviar arte da cabecinha de ${m.name}`}
                    onChange={(e) => { void uploadHead(m, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {m.headUrl && (
                  <button disabled={acting} className="text-xs underline"
                    onClick={() => run(() => api.setPartyHead({ id: m.id, dataBase64: null, mimeType: null }), `Arte de ${m.name} removida; uma cabecinha nova já está sendo gerada automaticamente.`)}>
                    tirar arte
                  </button>
                )}
                <button aria-label={`Remover ${m.name} da party`} disabled={acting} className="px-1"
                  onClick={() => run(() => api.deletePartyMember({ id: m.id }), `${m.name} saiu da party.`)}>
                  <Icon name="uiCrossBox" size={20} />
                </button>
              </li>
            ))}
          </ul>
          {data.party.length === 0 && (
            <p className="text-sm italic">Salve o nome do personagem e ele vira o principal da party; depois adicione os companheiros aqui, cada um com sua cabecinha.</p>
          )}

          <form className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2" onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) { setNameError("Dê um nome ao companheiro."); return; }
            setNameError("");
            void run(() => api.addPartyMember({ name: newName.trim(), headStyle: asHeadStyle(newStyle) }),
              `${newName.trim()} entrou na party; a cabecinha dele já está sendo gerada automaticamente.`).then(() => setNewName(""));
          }}>
            <ChibiHead member={{ id: -1, name: newName || "Novo", headStyle: newStyle, headUrl: null, isMain: false }} size={40} />
            <label className="sr-only" htmlFor="party-new-name">Nome do companheiro</label>
            <input id="party-new-name" value={newName} onChange={(e) => setNewName(e.target.value)} {...FIELDS.addPartyMember.name}
              placeholder="Nome do companheiro" className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5" />
            <label className="sr-only" htmlFor="party-new-style">Estilo da cabecinha do companheiro</label>
            <select id="party-new-style" value={newStyle} onChange={(e) => setNewStyle(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm">
              {HEAD_STYLES.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
            </select>
            <button type="submit" disabled={acting} className="hud-btn shrink-0 rounded-md bg-[var(--gold)] px-3 py-1.5 font-display font-semibold uppercase text-[#2a1d05]">
              Adicionar
            </button>
          </form>
          <p className="text-xs italic opacity-90">Salvou o personagem no Painel de Personagens, a party se monta/atualiza aqui sozinha e a cabecinha adesivo chibi de cada um é gerada automaticamente, fiel ao retrato — personagem novo, aliado novo e troca de foto também. Em “Arte” você pode enviar outra arte para qualquer um e ela substitui a atual.</p>
          <button disabled={acting}
            onClick={() => run(() => api.gerarCabecinhasPendentes({ motivo: "sincronização pedida na barra da party do mapa", forcar: true }),
              "Sincronizando a party com o painel e gerando as cabecinhas pendentes…")}
            className="hud-btn rounded-md bg-[var(--surface)] px-3 py-1.5 font-display text-xs font-semibold uppercase">
            Sincronizar party do painel
          </button>
        </div>
      )}
    </div>
  );
}

// Cabecinha dentro do SVG do mapa, no design adesivo chibi: a arte do
// personagem do painel aparece inteira, com a borda branca da silhueta
// (o principal ganha um aro dourado atrás); arte enviada pelo jogador
// segue recortada em círculo com moldura.
function MapHead({ member, r, clipId, main = false }: {
  member: PartyMemberLike; r: number; clipId: string; main?: boolean;
}) {
  const panel = member.headUrl ? null : panelHeadFor(member.name);
  // Arte pronta do painel ou cabecinha gerada automaticamente: adesivo
  // recortado, aparece inteira (arte enviada pelo jogador segue no
  // recorte circular abaixo).
  const adesivo = panel ?? (member.headOrigem === "gerada" ? member.headUrl : null);
  if (adesivo) {
    const w = r * 2.75;
    return (
      <g style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.5))" }}>
        {main && <circle r={r + 3} fill="rgba(255,176,32,0.35)" stroke="#ffb020" strokeWidth="2" />}
        <image href={adesivo} x={-w / 2} y={-w / 2 - r * 0.08} width={w} height={w}
          preserveAspectRatio="xMidYMid meet" />
      </g>
    );
  }
  return (
    <g style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.5))" }}>
      {member.headUrl ? (
        <>
          <circle r={r + 2.5} fill={main ? "#ffb020" : "#fdf6e3"} stroke="#3b2a1a" strokeWidth="1.6" />
          <clipPath id={clipId}><circle r={r} /></clipPath>
          <image href={member.headUrl} x={-r} y={-r} width={r * 2} height={r * 2}
            preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} />
        </>
      ) : (
        <>
          {main && <circle r={r + 3} fill="rgba(255,176,32,0.35)" stroke="#ffb020" strokeWidth="2" />}
          <ChibiHeadArt style={member.headStyle} r={r} />
        </>
      )}
    </g>
  );
}

// ── Mapa SVG com pan/zoom e marcações estilo GPS ───────────────────────────
// Câmera em pixels de tela: view.x/view.y são a translação em px e view.k é
// px por unidade do mapa (1000×853, o formato da página 119). Assim o mapa
// acompanha o dedo 1:1 nos dois eixos, independente do formato da caixa.
//
// As marcações (lugares, alfinetes, lugares descobertos e posição) NÃO são
// desenhadas dentro do grupo escalado do mapa: elas vivem em coordenadas de
// tela, com tamanho quase constante, como num GPS. De longe, marcações
// próximas viram um agrupamento com contagem (tocar aproxima o zoom nele) e
// só os rótulos principais aparecem; de perto, cada marcação volta à sua
// posição real, as que coincidem se abrem em leque com linha-guia até o
// ponto verdadeiro e os rótulos surgem sem colidir (o de menor prioridade
// muda de lado ou some).
type Cam = { x: number; y: number; k: number };
type CustomPlace = State["customPlaces"][number];

interface MarkerBase {
  key: string;
  x: number; y: number; // posição real, em unidades do mapa
  sx: number; sy: number; // posição real, em px de tela
  dx: number; dy: number; // onde o ícone é desenhado (pode abrir em leque)
  priority: number;
  label: string;
  half: number; // metade do tamanho do ícone, em px de tela
}
type MarkerItem = MarkerBase & (
  | { type: "place"; place: Place }
  | { type: "pin"; pin: Pin }
  | { type: "custom"; custom: CustomPlace }
  | { type: "position" }
);
interface MarkerGroup {
  key: string;
  items: MarkerItem[];
  cx: number; cy: number; // centro em px de tela
  mapX: number; mapY: number; // centro em unidades do mapa (alvo do zoom)
  priority: number;
}
interface PlacedLabel {
  key: string; text: string; x: number; y: number;
  anchor: "middle" | "start" | "end"; fontSize: number; weight: number;
}

const clampNum = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const shortLabel = (s: string, max = 28) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

function MapView({ data, party, marks, fog, selectedId, onSelect, onTap, mode }: {
  data: State; party: PartyMemberLike[]; marks: Map<string, Mark>; fog: boolean; selectedId: string | null;
  onSelect: (id: string) => void; onTap: (x: number, y: number) => void; mode: Mode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapImgRef = useRef<HTMLImageElement>(null);
  const markersRef = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ w: MAP_W, h: MAP_H });
  const sizeRef = useRef(size);
  const [view, setView] = useState<Cam>({ x: 0, y: 0, k: 1 });
  // viewRef é a câmera viva (muda a cada movimento do dedo, direto no DOM);
  // committedRef/view é a câmera já desenhada pelo React (agrupamentos,
  // rótulos e tamanhos das marcações calculados para ela).
  const viewRef = useRef(view);
  const committedRef = useRef(view);
  const atFit = useRef(true);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; moved: boolean; startCam: Cam } | null>(null);
  const suppressClickUntil = useRef(0);
  const animationRef = useRef<number | null>(null);
  const wheelCommitRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef("");
  const modeRef = useRef(mode);
  const onTapRef = useRef(onTap);
  useEffect(() => { modeRef.current = mode; onTapRef.current = onTap; });
  const [selectedMarkerKey, setSelectedMarkerKey] = useState<string | null>(null);

  const fitCam = (s: { w: number; h: number }): Cam => {
    const k = Math.min(s.w / MAP_W, s.h / MAP_H);
    return { k, x: (s.w - MAP_W * k) / 2, y: (s.h - MAP_H * k) / 2 };
  };

  function clampCam(cam: Cam): Cam {
    const { w, h } = sizeRef.current;
    const kFit = Math.min(w / MAP_W, h / MAP_H);
    const k = Math.min(kFit * 10, Math.max(kFit * 0.9, cam.k));
    const clampAxis = (pos: number, mapLen: number, viewLen: number) => {
      if (mapLen <= viewLen) {
        const center = (viewLen - mapLen) / 2;
        return Math.min(center + 70, Math.max(center - 70, pos));
      }
      return Math.min(70, Math.max(viewLen - mapLen - 70, pos));
    };
    return { k, x: clampAxis(cam.x, MAP_W * k, w), y: clampAxis(cam.y, MAP_H * k, h) };
  }

  // ── Câmera viva sem redesenhar a tela a cada movimento ──────────────────
  // Antes, cada pointermove chamava setView e o React redesenhava tudo:
  // agrupamento O(n²), disputa de rótulos, 64 lugares com imagens e a
  // imagem gigante do mapa dentro do SVG. No celular isso travava,
  // tremia e piscava (agrupamentos abrindo/fechando a cada frame).
  // Agora o gesto mexe só em dois transforms no DOM: a imagem do mapa
  // (camada HTML própria, composta pela GPU) e a camada das marcações,
  // deslocada/escalada em relação à câmera desenhada. O React só
  // redesenha ao soltar o dedo — ou no meio da pinça, se o zoom já
  // mudou o bastante para os agrupamentos precisarem se refazer.
  function paintLive(cam: Cam) {
    const img = mapImgRef.current;
    if (img) {
      img.style.willChange = "transform";
      img.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.k})`;
    }
    const layer = markersRef.current;
    if (layer) {
      const base = committedRef.current;
      const s = cam.k / base.k;
      const ax = cam.x - s * base.x;
      const ay = cam.y - s * base.y;
      if (s === 1 && ax === 0 && ay === 0) layer.removeAttribute("transform");
      else layer.setAttribute("transform", `translate(${ax} ${ay}) scale(${s})`);
    }
  }

  function commitCam(sync = true) {
    const cam = viewRef.current;
    committedRef.current = cam;
    // flushSync: as marcações já nascem nas posições novas antes de
    // limpar o transform da camada — sem um frame fantasma no meio.
    if (sync) flushSync(() => setView(cam));
    else setView(cam);
    markersRef.current?.removeAttribute("transform");
    if (mapImgRef.current) mapImgRef.current.style.willChange = "auto";
  }

  function applyLive(cam: Cam, maybeCommit = true) {
    const next = clampCam(cam);
    viewRef.current = next;
    paintLive(next);
    if (maybeCommit && Math.abs(Math.log(next.k / committedRef.current.k)) > 0.32) {
      commitCam();
    }
  }

  function applyCam(cam: Cam) {
    applyLive(cam, false);
    commitCam();
  }

  function cancelAnimation(commit = true) {
    if (animationRef.current != null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
      if (commit) commitCam();
    }
  }

  // Zoom/recentrar/agrupamento deslizam até o destino; arrastar e pinçar
  // continuam diretos, 1:1 com o dedo, e cancelam qualquer deslize.
  function animateTo(target: Cam, fit = false) {
    cancelAnimation(false);
    const dest = clampCam(target);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      atFit.current = fit;
      viewRef.current = dest;
      commitCam();
      return;
    }
    const start = viewRef.current;
    let started: number | null = null;
    const duration = 340;
    const step = (now: number) => {
      if (started == null) started = now;
      const t = clampNum((now - started) / duration, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      applyLive({
        x: start.x + (dest.x - start.x) * e,
        y: start.y + (dest.y - start.y) * e,
        k: start.k + (dest.k - start.k) * e,
      });
      if (t < 1) {
        animationRef.current = requestAnimationFrame(step);
      } else {
        animationRef.current = null;
        atFit.current = fit;
        commitCam();
      }
    };
    animationRef.current = requestAnimationFrame(step);
  }

  useEffect(() => () => {
    if (animationRef.current != null) cancelAnimationFrame(animationRef.current);
    if (wheelCommitRef.current != null) window.clearTimeout(wheelCommitRef.current);
  }, []);
  useEffect(() => { if (mode !== "explorar") setSelectedMarkerKey(null); }, [mode]);

  // Mede a caixa do mapa; enquanto o jogador não mexeu (ou após recentrar),
  // a câmera fica ajustada ao continente inteiro.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const s = { w: el.clientWidth, h: el.clientHeight };
      if (!s.w || !s.h) return;
      sizeRef.current = s;
      setSize(s);
      // No meio de um gesto, não mexe na câmera: o dedo manda.
      if (pointers.current.size > 0) return;
      if (atFit.current) {
        const fit = fitCam(s);
        viewRef.current = fit;
        committedRef.current = fit;
        markersRef.current?.removeAttribute("transform");
        setView(fit);
      } else {
        viewRef.current = clampCam(viewRef.current);
        committedRef.current = viewRef.current;
        markersRef.current?.removeAttribute("transform");
        setView(viewRef.current);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gesto na janela, não no elemento tocado: sem setPointerCapture num
  // marcador (que pode se desmontar quando o agrupamento muda e matar o
  // arrasto no meio), o dedo pode sair da caixa do mapa e voltar sem o
  // mapa travar nem pular. E a caixa do mapa nunca rola a página nem dá
  // zoom nela: touchmove/gesturestart são barrados sem passive, a
  // rolagem do mouse vira zoom do mapa (não da página).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const blockTouch = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    const blockGesture = (e: Event) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element).closest?.("[data-map-ui]")) return;
      e.preventDefault();
      cancelAnimation();
      atFit.current = false;
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
      applyLive(zoomCamAt(e.clientX - rect.left, e.clientY - rect.top, factor));
      if (wheelCommitRef.current != null) window.clearTimeout(wheelCommitRef.current);
      wheelCommitRef.current = window.setTimeout(() => commitCam(), 140);
    };
    const onMove = (e: PointerEvent) => handlePointerMove(e);
    const onUp = (e: PointerEvent) => endPointer(e, false);
    const onCancel = (e: PointerEvent) => endPointer(e, true);
    el.addEventListener("touchmove", blockTouch, { passive: false });
    el.addEventListener("gesturestart", blockGesture);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      el.removeEventListener("touchmove", blockTouch);
      el.removeEventListener("gesturestart", blockGesture);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
    // Os handlers só leem refs (câmera, ponteiros, mode/onTap via ref):
    // a primeira versão deles vale para a vida inteira do mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toMap(clientX: number, clientY: number) {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return { x: 500, y: 350 };
    const v = viewRef.current;
    return { x: (clientX - rect.left - v.x) / v.k, y: (clientY - rect.top - v.y) / v.k };
  }

  // Câmera de zoom mantendo fixo o ponto da tela (sx, sy) em px da caixa.
  function zoomCamAt(sx: number, sy: number, factor: number): Cam {
    const v = viewRef.current;
    const { w, h } = sizeRef.current;
    const kFit = Math.min(w / MAP_W, h / MAP_H);
    const k = Math.min(kFit * 10, Math.max(kFit * 0.9, v.k * factor));
    const mapX = (sx - v.x) / v.k;
    const mapY = (sy - v.y) / v.k;
    return { k, x: sx - mapX * k, y: sy - mapY * k };
  }

  function onPointerDown(e: RPointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    lastPointerTypeRef.current = e.pointerType;
    cancelAnimation();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = { startX: e.clientX, startY: e.clientY, moved: false, startCam: viewRef.current };
    } else if (gesture.current) {
      gesture.current.moved = true; // pinça nunca é toque
    }
  }

  function handlePointerMove(e: PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !gesture.current) return;
    if (e.cancelable) e.preventDefault();
    const before = [...pointers.current.values()];
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = [...pointers.current.values()];
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (after.length >= 2 && before.length >= 2) {
      // Pinça (dois primeiros dedos): zoom + arrasto pelo ponto médio,
      // com o ponto do mapa sob o meio dos dedos parado sob eles.
      const mid = (pts: { x: number; y: number }[]) => ({
        x: (pts[0]!.x + pts[1]!.x) / 2 - rect.left,
        y: (pts[0]!.y + pts[1]!.y) / 2 - rect.top,
      });
      const dist = (pts: { x: number; y: number }[]) =>
        Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      const dBefore = dist(before);
      if (dBefore > 0) {
        const mBefore = mid(before);
        const mAfter = mid(after);
        const v = viewRef.current;
        const mapX = (mBefore.x - v.x) / v.k;
        const mapY = (mBefore.y - v.y) / v.k;
        const { w, h } = sizeRef.current;
        const kFit = Math.min(w / MAP_W, h / MAP_H);
        // Fator por evento limitado: com os dedos juntinhos, um tremor
        // de 1px viraria um salto de zoom.
        const factor = clampNum(dist(after) / dBefore, 0.75, 1.33);
        const k = Math.min(kFit * 10, Math.max(kFit * 0.9, v.k * factor));
        gesture.current.moved = true;
        atFit.current = false;
        applyLive({ k, x: mAfter.x - mapX * k, y: mAfter.y - mapY * k });
      }
    } else if (after.length === 1) {
      // Arrastar acompanha o dedo 1:1 desde o primeiro movimento — sem
      // o salto que havia ao cruzar o limiar de "começou a arrastar".
      // Se no fim foi só um toque (<10px), a câmera volta ao início.
      const g = gesture.current;
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 10) {
        g.moved = true;
        atFit.current = false;
      }
      const v = viewRef.current;
      applyLive({ ...v, x: v.x + (e.clientX - prev.x), y: v.y + (e.clientY - prev.y) }, false);
    }
  }

  function endPointer(e: PointerEvent, cancelled: boolean) {
    if (!pointers.current.has(e.pointerId)) return;
    const wasMoved = gesture.current?.moved ?? false;
    const startCam = gesture.current?.startCam;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 1) {
      // Sobrou um dedo da pinça: ele continua arrastando a partir de
      // onde está, sem salto nem virar toque ao soltar.
      const [rest] = [...pointers.current.values()];
      if (rest) gesture.current = { startX: rest.x, startY: rest.y, moved: true, startCam: viewRef.current };
      return;
    }
    if (pointers.current.size > 0) return;
    gesture.current = null;
    if (wasMoved) {
      // Arrastar/pinçar não pode abrir a ficha do lugar onde o dedo soltou.
      suppressClickUntil.current = Date.now() + 500;
      commitCam();
    } else {
      // Toque: desfaz o micro-arrasto para a marcação não sair do lugar
      // e deixa o clique abrir a ficha normalmente.
      if (startCam && viewRef.current !== startCam) {
        viewRef.current = startCam;
        paintLive(startCam);
      }
      commitCam();
      if (!cancelled && modeRef.current !== "explorar") {
        const p = toMap(e.clientX, e.clientY);
        if (p.x >= 0 && p.x <= MAP_W && p.y >= 0 && p.y <= MAP_H) {
          onTapRef.current(Math.round(p.x), Math.round(p.y));
        }
      }
    }
  }

  const zoom = (f: number) => {
    atFit.current = false;
    animateTo(zoomCamAt(sizeRef.current.w / 2, sizeRef.current.h / 2, f));
  };
  const recenter = () => animateTo(fitCam(sizeRef.current), true);

  // ── Marcações em coordenadas de tela ─────────────────────────────────────
  const fitK = Math.min(size.w / MAP_W, size.h / MAP_H) || 1;
  const zoomRatio = view.k / fitK; // 1 = continente inteiro na tela
  const zoomT = clampNum((zoomRatio - 1) / 2.2, 0, 1);
  const currentPlace = PLACES.find((p) => p.id === data.currentPlaceId) ?? null;

  const items: MarkerItem[] = [];
  const pushItem = (item: MarkerItem) => {
    item.sx = view.x + item.x * view.k;
    item.sy = view.y + item.y * view.k;
    item.dx = item.sx;
    item.dy = item.sy;
    items.push(item);
  };
  for (const p of PLACES) {
    const m = marks.get(p.id);
    const hidden = fog && !m;
    pushItem({
      key: `place-${p.id}`, type: "place", place: p, x: p.x, y: p.y, sx: 0, sy: 0, dx: 0, dy: 0,
      priority: selectedId === p.id ? 96 : data.currentPlaceId === p.id ? 94 : p.featured ? 93 : p.major ? 62 : m?.status === "visited" ? 56 : m ? 52 : 42,
      label: hidden ? "Terra desconhecida" : p.name,
      half: (p.featured ? 11 : p.major ? 6.2 : p.icon ? 7 : 5) + zoomT * (p.featured ? 4.5 : 3.4) + (data.currentPlaceId === p.id ? 1.2 : 0),
    });
  }
  for (const c of data.customPlaces) {
    pushItem({
      key: `custom-${c.id}`, type: "custom", custom: c, x: c.x, y: c.y, sx: 0, sy: 0, dx: 0, dy: 0,
      priority: 80, label: shortLabel(c.name, 22), half: 10 + zoomT * 4.5,
    });
  }
  const PIN_PRIORITY: Record<Pin["kind"], number> = { missao: 88, inimigo: 87, aliado: 86, objetivo: 85, perigo: 84 };
  for (const p of data.pins.filter((pin) => pin.status === "ativa")) {
    pushItem({
      key: `pin-${p.id}`, type: "pin", pin: p, x: p.x, y: p.y, sx: 0, sy: 0, dx: 0, dy: 0,
      priority: PIN_PRIORITY[p.kind], label: shortLabel(p.title, 20), half: 10.5 + zoomT * 5,
    });
  }
  const posPoint = data.posX != null && data.posY != null
    ? { x: data.posX, y: data.posY }
    : currentPlace ? { x: currentPlace.x, y: currentPlace.y } : null;
  if (posPoint) {
    pushItem({
      key: "position", type: "position", x: posPoint.x, y: posPoint.y, sx: 0, sy: 0, dx: 0, dy: 0,
      priority: 100, label: party[0]?.name || "Você", half: (16 + zoomT * 7) * (party.length > 1 ? 1.75 : 1.15),
    });
  }

  // Agrupamento: de longe, marcações a poucos px uma da outra viram um só
  // círculo com contagem. O raio encolhe conforme o zoom aproxima e some no
  // zoom de perto, onde cada marcação se separa na posição real.
  const clusterBase = zoomRatio >= 2.8 ? 0 : clampNum(29 - 2.5 * zoomRatio, 17, 26.5);
  // Alfinetes da campanha agrupam de mais longe; um lugar só entra no
  // agrupamento da campanha se estiver praticamente no mesmo ponto.
  const pairThreshold = (a: MarkerItem, b: MarkerItem) => {
    if (clusterBase === 0) return 0;
    // A posição nunca agrupa: as cabecinhas da party ficam sempre todas
    // visíveis, mesmo de longe e bem em cima do lugar onde estão.
    if (a.type === "position" || b.type === "position") return -1; // nem a distância zero agrupa
    if (a.type === "place" && b.type === "place") return clusterBase;
    if (a.type !== "place" && b.type !== "place") return clusterBase + 8;
    return 15;
  };
  const sortedItems = [...items].sort((a, b) => b.priority - a.priority || a.key.localeCompare(b.key));
  const assigned = new Set<string>();
  const groups: MarkerGroup[] = [];
  for (const seed of sortedItems) {
    if (assigned.has(seed.key)) continue;
    const members = [seed];
    assigned.add(seed.key);
    if (clusterBase > 0) {
      for (const other of sortedItems) {
        if (assigned.has(other.key)) continue;
        if (Math.hypot(other.sx - seed.sx, other.sy - seed.sy) <= pairThreshold(seed, other)) {
          members.push(other);
          assigned.add(other.key);
        }
      }
    }
    // Centro no marcador principal do grupo: agrupamentos vizinhos ficam
    // sempre a mais de um diâmetro um do outro, sem se sobrepor.
    groups.push({
      key: members.map((m) => m.key).sort().join("|"),
      items: members,
      cx: seed.sx,
      cy: seed.sy,
      mapX: members.reduce((s, m) => s + m.x, 0) / members.length,
      mapY: members.reduce((s, m) => s + m.y, 0) / members.length,
      priority: seed.priority,
    });
  }
  const groupHalf = (g: MarkerGroup) =>
    g.items.length > 1 ? 10.5 + Math.min(3.5, g.items.length * 0.55) : g.items[0]!.half;

  // De perto, marcações da campanha que coincidem (ex.: missão, inimigo,
  // aliados e Catedral Invertida todos sobre Valkaria) se abrem em leque ao
  // redor do ponto, com linha-guia até a posição verdadeira. A estrela de
  // posição nunca sai do lugar: quem se afasta são os alfinetes.
  if (zoomRatio >= 2.8) {
    const blend = 0.65 + 0.35 * clampNum((zoomRatio - 2.8) / 0.4, 0, 1);
    const singletons = groups.flatMap((g) => (g.items.length === 1 ? [g.items[0]!] : []));
    const campaign = singletons.filter((i) => i.type !== "place");
    const seen = new Set<string>();
    for (const start of campaign) {
      if (seen.has(start.key)) continue;
      const group: MarkerItem[] = [];
      const queue = [start];
      seen.add(start.key);
      while (queue.length) {
        const cur = queue.pop()!;
        group.push(cur);
        for (const other of campaign) {
          if (!seen.has(other.key) && Math.hypot(other.sx - cur.sx, other.sy - cur.sy) < 44) {
            seen.add(other.key);
            queue.push(other);
          }
        }
      }
      if (group.length < 2) continue;
      let minPair = Infinity;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          minPair = Math.min(minPair, Math.hypot(group[i]!.sx - group[j]!.sx, group[i]!.sy - group[j]!.sy));
        }
      }
      if (minPair >= 38) continue; // já estão separadas o bastante
      const position = group.find((i) => i.type === "position");
      const center = position
        ? { x: position.sx, y: position.sy }
        : { x: group.reduce((s, i) => s + i.sx, 0) / group.length, y: group.reduce((s, i) => s + i.sy, 0) / group.length };
      const others = group.filter((i) => i !== position)
        .sort((a, b) => Math.atan2(a.sy - center.y, a.sx - center.x) - Math.atan2(b.sy - center.y, b.sx - center.x) || b.priority - a.priority);
      const allSame = others.every((i) => Math.hypot(i.sx - center.x, i.sy - center.y) < 2);
      const first = others[0]!;
      const startAngle = allSame ? -Math.PI / 2 : Math.atan2(first.sy - center.y, first.sx - center.x);
      const radius = others.length <= 2 ? 40 : 48 + Math.max(0, others.length - 4) * 5;
      others.forEach((item, i) => {
        const angle = startAngle + (i * 2 * Math.PI) / others.length;
        const tx = center.x + Math.cos(angle) * radius;
        const ty = center.y + Math.sin(angle) * radius;
        item.dx = item.sx + (tx - item.sx) * blend;
        item.dy = item.sy + (ty - item.sy) * blend;
      });
    }
    // Alfinete solitário bem em cima de um lugar: afasta-se um pouco dele.
    const places = singletons.filter((i) => i.type === "place");
    for (const item of campaign) {
      if (item.type === "position" || Math.hypot(item.dx - item.sx, item.dy - item.sy) > 6) continue;
      const near = places
        .map((p) => ({ p, d: Math.hypot(p.sx - item.sx, p.sy - item.sy) }))
        .filter(({ d }) => d < 34)
        .sort((a, b) => a.d - b.d)[0];
      if (!near) continue;
      const hash = [...item.key].reduce((s, ch) => s + ch.charCodeAt(0), 0);
      const angle = near.d < 2 ? (hash % 8) * (Math.PI / 4) : Math.atan2(item.sy - near.p.sy, item.sx - near.p.sx);
      const tx = near.p.sx + Math.cos(angle) * 40;
      const ty = near.p.sy + Math.sin(angle) * 40;
      item.dx = item.sx + (tx - item.sx) * blend;
      item.dy = item.sy + (ty - item.sy) * blend;
    }
  }

  // Rótulos: só os principais de longe; de perto todos disputam espaço e o
  // de menor prioridade muda de lado (cima/baixo/direita/esquerda) ou some.
  const labelCandidates: (PlacedLabel & { priority: number; force: boolean; cx: number; cy: number; half: number })[] = [];
  for (const g of groups) {
    if (g.items.length > 1) continue;
    const item = g.items[0]!;
    let eligible = false;
    let fontSize = 12;
    let weight = 700;
    let force = false;
    let priority = item.priority;
    if (item.type === "position") {
      eligible = true; force = true; fontSize = 12.5; weight = 900; priority = 110;
    } else if (item.type === "place") {
      const m = marks.get(item.place.id);
      const hidden = fog && !m;
      force = selectedId === item.place.id || data.currentPlaceId === item.place.id || !!item.place.featured;
      eligible = !hidden && (force || (item.place.major && zoomRatio >= 1.3) || (!!m && zoomRatio >= 1.75) || (!!item.place.icon && zoomRatio >= 2.3) || zoomRatio >= 2.6);
      fontSize = item.place.major ? 13 : 12;
      weight = item.place.major || force ? 900 : 700;
      priority = item.place.featured ? 104 : force ? 105 : item.place.major ? 70 : m ? 65 : 60;
    } else if (item.type === "custom") {
      eligible = selectedMarkerKey === item.key || zoomRatio >= 1.7;
      fontSize = 12; priority = 90;
    } else {
      eligible = selectedMarkerKey === item.key || zoomRatio >= 2.55;
      fontSize = 11.5; priority = 88;
    }
    if (eligible) {
      labelCandidates.push({
        key: item.key, text: item.label, x: 0, y: 0, anchor: "middle",
        fontSize, weight, priority, force, cx: item.dx, cy: item.dy, half: item.half,
      });
    }
  }
  type Rect = { l: number; t: number; r: number; b: number };
  const overlaps = (a: Rect, b: Rect) => a.l < b.r + 2 && a.r > b.l - 2 && a.t < b.b + 2 && a.b > b.t - 2;
  // Rótulos não colidem entre si nem com marcações importantes; um círculo
  // menor de lugar pode ficar sob o halo do texto, como num GPS.
  const takenRects: Rect[] = groups
    .filter((g) => g.items.length > 1 || g.items[0]!.type !== "place" ||
      (g.items[0]!.type === "place" && (g.items[0]!.place.major || data.currentPlaceId === g.items[0]!.place.id || selectedId === g.items[0]!.place.id)))
    .map((g) => {
    const half = groupHalf(g) + 1;
    const cx = g.items.length > 1 ? g.cx : g.items[0]!.dx;
    const cy = g.items.length > 1 ? g.cy : g.items[0]!.dy;
    return { l: cx - half, t: cy - half, r: cx + half, b: cy + half };
    });
  const placedLabels: PlacedLabel[] = [];
  for (const cand of labelCandidates.sort((a, b) => b.priority - a.priority)) {
    const width = cand.text.length * cand.fontSize * 0.52 + 8;
    const height = cand.fontSize + 5;
    const options: (PlacedLabel & { rect: Rect })[] = [
      { key: cand.key, text: cand.text, anchor: "middle", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx, y: cand.cy - cand.half - 5,
        rect: { l: cand.cx - width / 2, t: cand.cy - cand.half - 5 - cand.fontSize, r: cand.cx + width / 2, b: cand.cy - cand.half - 5 + 5 } },
      { key: cand.key, text: cand.text, anchor: "middle", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx, y: cand.cy + cand.half + cand.fontSize + 3,
        rect: { l: cand.cx - width / 2, t: cand.cy + cand.half + 1, r: cand.cx + width / 2, b: cand.cy + cand.half + 1 + height } },
      { key: cand.key, text: cand.text, anchor: "start", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx + cand.half + 6, y: cand.cy + cand.fontSize / 3,
        rect: { l: cand.cx + cand.half + 6, t: cand.cy - height / 2, r: cand.cx + cand.half + 6 + width, b: cand.cy + height / 2 } },
      { key: cand.key, text: cand.text, anchor: "end", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx - cand.half - 6, y: cand.cy + cand.fontSize / 3,
        rect: { l: cand.cx - cand.half - 6 - width, t: cand.cy - height / 2, r: cand.cx - cand.half - 6, b: cand.cy + height / 2 } },
      { key: cand.key, text: cand.text, anchor: "start", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx + cand.half * 0.4, y: cand.cy - cand.half - 5,
        rect: { l: cand.cx + cand.half * 0.4, t: cand.cy - cand.half - 5 - cand.fontSize, r: cand.cx + cand.half * 0.4 + width, b: cand.cy - cand.half } },
      { key: cand.key, text: cand.text, anchor: "end", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx - cand.half * 0.4, y: cand.cy - cand.half - 5,
        rect: { l: cand.cx - cand.half * 0.4 - width, t: cand.cy - cand.half - 5 - cand.fontSize, r: cand.cx - cand.half * 0.4, b: cand.cy - cand.half } },
      { key: cand.key, text: cand.text, anchor: "start", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx + cand.half * 0.4, y: cand.cy + cand.half + cand.fontSize + 3,
        rect: { l: cand.cx + cand.half * 0.4, t: cand.cy + cand.half + 1, r: cand.cx + cand.half * 0.4 + width, b: cand.cy + cand.half + 1 + height } },
      { key: cand.key, text: cand.text, anchor: "end", fontSize: cand.fontSize, weight: cand.weight,
        x: cand.cx - cand.half * 0.4, y: cand.cy + cand.half + cand.fontSize + 3,
        rect: { l: cand.cx - cand.half * 0.4 - width, t: cand.cy + cand.half + 1, r: cand.cx - cand.half * 0.4, b: cand.cy + cand.half + 1 + height } },
    ];
    const chosen = options.find((o) =>
      o.rect.l >= 2 && o.rect.r <= size.w - 2 && o.rect.t >= 2 && o.rect.b <= size.h - 2 &&
      !takenRects.some((r) => overlaps(o.rect, r)));
    const placed = chosen ?? (cand.force ? options[0] : undefined);
    if (placed) {
      placedLabels.push(placed);
      takenRects.push(placed.rect);
    }
  }

  function zoomToGroup(group: MarkerGroup) {
    const { w, h } = sizeRef.current;
    const kFit = Math.min(w / MAP_W, h / MAP_H);
    const currentRatio = viewRef.current.k / kFit;
    // Agrupamento com alfinetes coincidentes: aproxima até o leque abrir.
    const campaignItems = group.items.filter((i) => i.type !== "place");
    const coincident = campaignItems.length > 1 && campaignItems.some((a, i) =>
      campaignItems.some((b, j) => j > i && Math.hypot(a.x - b.x, a.y - b.y) < 18));
    const targetRatio = Math.min(6, Math.max(currentRatio * 1.85, coincident ? 3.2 : 2.15));
    const k = kFit * targetRatio;
    atFit.current = false;
    animateTo({ k, x: w / 2 - group.mapX * k, y: h / 2 - group.mapY * k });
  }

  function handleGroup(group: MarkerGroup) {
    if (mode !== "explorar" || Date.now() <= suppressClickUntil.current) return;
    if (group.items.length > 1) {
      setSelectedMarkerKey(null);
      zoomToGroup(group);
      return;
    }
    const item = group.items[0]!;
    if (item.type === "place") {
      setSelectedMarkerKey(null);
      onSelect(item.place.id);
    } else if (item.type === "position" && currentPlace) {
      setSelectedMarkerKey(null);
      onSelect(currentPlace.id);
    } else {
      setSelectedMarkerKey(item.key);
    }
  }

  function groupAriaLabel(group: MarkerGroup): string {
    if (group.items.length > 1) {
      return `Agrupamento de ${group.items.length} marcações: ${group.items.map((i) => i.label).join(", ")}. Toque para aproximar.`;
    }
    const item = group.items[0]!;
    if (item.type === "place") {
      const hidden = fog && !marks.get(item.place.id);
      return hidden ? "Terra desconhecida" : `${item.place.name}, ${item.place.epithet}`;
    }
    if (item.type === "pin") return `${(PIN_KINDS.find((k) => k.id === item.pin.kind) ?? PIN_KINDS[0]).label}: ${item.pin.title}`;
    if (item.type === "custom") return `${item.custom.name}, ${item.custom.kind}`;
    return `Posição de ${party.map((m) => m.name).join(", ")}${currentPlace ? ` em ${currentPlace.name}` : ""}`;
  }

  function renderGroup(group: MarkerGroup) {
    const label = groupAriaLabel(group);
    const common = {
      role: "button" as const,
      tabIndex: 0,
      "aria-label": label,
      className: "map-marker",
      style: { cursor: "pointer" },
      onClick: () => handleGroup(group),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleGroup(group); }
      },
    };
    if (group.items.length > 1) {
      const top = group.items[0]!;
      const r = groupHalf(group);
      const hasPosition = group.items.some((i) => i.type === "position");
      const fill = top.type === "pin"
        ? (PIN_KINDS.find((k) => k.id === top.pin.kind) ?? PIN_KINDS[0]).color
        : top.type === "place"
          ? (top.place.featured ? "#7f1d1d" : top.place.kind === "perigo" ? "#a62b1f" : REGION_COLORS[top.place.region])
          : "#0b3444";
      const icon: IconName | null = hasPosition ? null
        : top.type === "pin" ? (PIN_KINDS.find((k) => k.id === top.pin.kind) ?? PIN_KINDS[0]).icon
        : top.type === "custom" ? "diamondBlue"
        : top.type === "place" && top.place.featured ? "gemRed"
        : null;
      const iconSize = r * 1.05;
      return (
        <g key={group.key} transform={`translate(${group.cx} ${group.cy})`} {...common}>
          <title>{label}</title>
          <circle r={Math.max(23, r + 5)} fill="transparent" />
          {hasPosition && <circle className="pos-pulse" r={r + 2} fill="none" stroke="#b8860b" strokeWidth="3" />}
          <circle r={r} fill={fill} fillOpacity="0.92" stroke="#fdf6e3" strokeWidth="2.4" />
          {hasPosition
            ? <MapHead member={party[0]!} r={r + 3} clipId={`cluster-head-${party[0]!.id}`} />
            : icon
            ? <image href={ICONS[icon]} x={-iconSize / 2} y={-iconSize / 2} width={iconSize} height={iconSize} style={{ imageRendering: "pixelated" }} />
            : <text y="4.5" textAnchor="middle" className="font-display" fontSize="13" fontWeight="900" fill="#fdf6e3">{group.items.length}</text>}
          {(icon || hasPosition) && (
            <>
              <circle cx={r * 0.78} cy={-r * 0.78} r="8.5" fill="#c0392b" stroke="#fdf6e3" strokeWidth="2" />
              <text x={r * 0.78} y={-r * 0.78 + 3.5} textAnchor="middle" className="font-display" fontSize="10.5" fontWeight="900" fill="#fff">{group.items.length}</text>
            </>
          )}
        </g>
      );
    }

    const item = group.items[0]!;
    const offset = Math.hypot(item.dx - item.sx, item.dy - item.sy);
    const leader = offset > 6 ? (
      <>
        <line x1={item.sx} y1={item.sy} x2={item.dx} y2={item.dy} stroke="#3b2a1a" strokeWidth="1.6" strokeDasharray="3 3" opacity="0.6" />
        <circle cx={item.sx} cy={item.sy} r="3" fill="#3b2a1a" stroke="#fdf6e3" strokeWidth="1.2" />
      </>
    ) : null;

    if (item.type === "place") {
      const p = item.place;
      const m = marks.get(p.id);
      const hidden = fog && !m;
      const isCurrent = data.currentPlaceId === p.id;
      const color = p.kind === "perigo" ? "#a62b1f" : REGION_COLORS[p.region];
      const r = item.half;
      return (
        <g key={group.key} transform={`translate(${item.dx} ${item.dy})`} opacity={hidden ? 0.45 : 1} {...common}>
          <title>{label}</title>
          <circle r="22" fill="transparent" />
          {isCurrent && !posPoint && <circle className="pos-pulse" r={r + 2} fill="none" stroke="#b8860b" strokeWidth="3" />}
          {p.featured && !hidden && (<>
            <circle className="pos-pulse" r={r + 3} fill="none" stroke="#c0392b" strokeWidth="3" />
            <rect x={-(r + 4)} y={-(r + 4)} width={(r + 4) * 2} height={(r + 4) * 2} rx="4" fill="none" stroke="#ffb020" strokeWidth="2.4" transform="rotate(45)" />
          </>)}
          <circle r={r} fill={p.featured ? "#7f1d1d" : "#fdf6e3"} fillOpacity={p.featured ? 0.95 : p.icon ? 0.85 : 0.3} stroke={isCurrent ? "#b8860b" : p.featured ? "#ffb020" : color} strokeWidth={p.featured ? 3 : 2.6} />
          {p.icon && !hidden
            ? <image href={ICONS[p.icon]} x={-r * 0.78} y={-r * 0.78} width={r * 1.56} height={r * 1.56} style={{ imageRendering: "pixelated" }} />
            : <circle r={Math.max(2.8, r * 0.38)} fill={isCurrent ? "#b8860b" : color} stroke="#fdf6e3" strokeWidth="1.4" />}
          {selectedId === p.id && <circle r={r + 5} fill="none" stroke="#a62b1f" strokeWidth="2.4" strokeDasharray="5 4" />}
          {hidden && (
            <text y="5" textAnchor="middle" className="font-display" fontSize="14" fontWeight="900" fill="#3b2a1a"
              style={{ paintOrder: "stroke", stroke: "#fdf6e3", strokeWidth: 4 }}>?</text>
          )}
          {m?.status === "visited" && !hidden && (
            <image href={ICONS.uiCheck} x={r - 4} y={-r - 8} width="15" height="15" style={{ imageRendering: "pixelated" }} />
          )}
        </g>
      );
    }

    const selected = selectedMarkerKey === item.key;
    const ring = selected
      ? <circle r={item.half + 7} fill="none" stroke="#a62b1f" strokeWidth="2.4" strokeDasharray="5 4" />
      : null;
    if (item.type === "pin") {
      const kind = PIN_KINDS.find((k) => k.id === item.pin.kind) ?? PIN_KINDS[0];
      const iconSize = item.half * 1.55;
      return (
        <g key={group.key}>
          {leader}
          <g transform={`translate(${item.dx} ${item.dy})`} {...common}>
            <title>{label}</title>
            <circle r="22" fill="transparent" />
            {ring}
            <rect x={-item.half} y={-item.half} width={item.half * 2} height={item.half * 2} rx="5"
              fill={kind.color} stroke="#fdf6e3" strokeWidth="2.2" transform="rotate(45)" />
            <image href={ICONS[kind.icon]} x={-iconSize / 2} y={-iconSize / 2} width={iconSize} height={iconSize} style={{ imageRendering: "pixelated" }} />
          </g>
        </g>
      );
    }
    if (item.type === "custom") {
      return (
        <g key={group.key}>
          {leader}
          <g transform={`translate(${item.dx} ${item.dy})`} {...common}>
            <title>{label}</title>
            <circle r="22" fill="transparent" />
            {ring}
            <image href={ICONS.diamondBlue} x={-item.half} y={-item.half} width={item.half * 2} height={item.half * 2} style={{ imageRendering: "pixelated" }} />
          </g>
        </g>
      );
    }
    // Sua posição é a cabecinha do principal, com a de cada
    // companheiro da party ao redor — nada de estrela genérica.
    const mainR = 16 + zoomT * 7;
    const companions = party.slice(1, 7);
    return (
      <g key={group.key} transform={`translate(${item.dx} ${item.dy})`} {...common}>
        <title>{label}</title>
        <circle r={Math.max(26, item.half + 6)} fill="transparent" />
        <circle className="pos-pulse" r={mainR + 2} fill="none" stroke="#b8860b" strokeWidth="3" />
        {ring}
        {companions.map((m, i) => {
          const n = companions.length;
          const angle = n === 1 ? -Math.PI / 3.2 : -Math.PI * 0.92 + (i * Math.PI * 0.84) / Math.max(1, n - 1);
          const dist = mainR * 1.55;
          return (
            <g key={m.id} transform={`translate(${Math.cos(angle) * dist} ${Math.sin(angle) * dist - mainR * 0.25})`}>
              <title>{m.name}</title>
              <MapHead member={m} r={mainR * 0.78} clipId={`pos-head-${m.id}`} />
            </g>
          );
        })}
        <g>
          <title>{party[0]?.name}</title>
          <MapHead member={party[0]!} r={mainR} clipId={`pos-head-${party[0]!.id}`} main />
        </g>
        {party.length > 7 && (
          <g transform={`translate(${mainR * 1.5} ${mainR * 0.9})`}>
            <circle r="10" fill="#c0392b" stroke="#fdf6e3" strokeWidth="2" />
            <text y="3.5" textAnchor="middle" className="font-display" fontSize="10.5" fontWeight="900" fill="#fff">+{party.length - 7}</text>
          </g>
        )}
      </g>
    );
  }

  const selectedItem = items.find((i) => i.key === selectedMarkerKey && i.type !== "place") ?? null;
  const callout = selectedItem ? (
    selectedItem.type === "pin"
      ? { icon: (PIN_KINDS.find((k) => k.id === selectedItem.pin.kind) ?? PIN_KINDS[0]).icon,
          title: selectedItem.pin.title,
          subtitle: (PIN_KINDS.find((k) => k.id === selectedItem.pin.kind) ?? PIN_KINDS[0]).label,
          note: selectedItem.pin.note }
      : selectedItem.type === "custom"
        ? { icon: "diamondBlue" as IconName, title: selectedItem.custom.name, subtitle: selectedItem.custom.kind, note: selectedItem.custom.description }
        : { icon: "starGold" as IconName, title: party.map((m) => m.name).join(", "), subtitle: currentPlace ? `Em ${currentPlace.name}` : "Posição atual", note: "" }
  ) : null;

  const visibleGroups = groups
    .filter((g) => {
      const cx = g.items.length > 1 ? g.cx : g.items[0]!.dx;
      const cy = g.items.length > 1 ? g.cy : g.items[0]!.dy;
      return cx > -80 && cx < size.w + 80 && cy > -80 && cy < size.h + 80;
    })
    .sort((a, b) => a.priority - b.priority);

  return (
    <div ref={wrapRef} className="map-viewport relative mx-auto aspect-[1000/853] w-full overflow-hidden lg:aspect-auto lg:h-[calc(100dvh-235px)] lg:min-h-[480px] lg:w-[min(100%,calc((100dvh-235px)*1000/853))] shadow-[0_14px_34px_rgba(0,0,0,0.5)] ring-2 ring-[rgba(45,212,238,0.55)]" style={{ background: "#e9dfc8", clipPath: "polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)" }}>
      {/* O mapa da página 119 de O Mundo de Arton, o livro da mesa — camada
          HTML própria: arrastar/pinçar só muda o transform dela (GPU),
          sem repintar a imagem gigante dentro do SVG a cada movimento. */}
      <img ref={mapImgRef} src={mapaArton} alt="" aria-hidden draggable={false}
        className="pointer-events-none absolute left-0 top-0 max-w-none select-none"
        style={{
          width: MAP_W, height: MAP_H, transformOrigin: "0 0",
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.k})`,
        }} />
      <svg viewBox={`0 0 ${size.w} ${size.h}`} className="absolute inset-0 block h-full w-full cursor-grab touch-none select-none [-webkit-touch-callout:none] active:cursor-grabbing"
        role="img" aria-label="Mapa de Arton da página 119 de O Mundo de Arton, com reinos e cidades selecionáveis"
        onPointerDown={onPointerDown}
        onDragStart={(e) => e.preventDefault()}
        tabIndex={0}
        onDoubleClick={(e) => {
          // Toque duplo no celular é toque em marcação, não zoom.
          if (lastPointerTypeRef.current === "touch") return;
          cancelAnimation();
          const rect = wrapRef.current?.getBoundingClientRect();
          if (rect) { atFit.current = false; animateTo(zoomCamAt(e.clientX - rect.left, e.clientY - rect.top, 1.6)); }
        }}
        onKeyDown={(e) => {
          const step = 90;
          const v = viewRef.current;
          if (e.key === "+" || e.key === "=") { e.preventDefault(); zoom(1.35); }
          else if (e.key === "-") { e.preventDefault(); zoom(0.74); }
          else if (e.key === "0") { e.preventDefault(); recenter(); }
          else if (e.key.startsWith("Arrow")) {
            e.preventDefault(); cancelAnimation(); atFit.current = false;
            applyCam({ ...v,
              x: v.x + (e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0),
              y: v.y + (e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0) });
          }
        }}
        onContextMenu={(e) => e.preventDefault()}>
        {/* Marcações em px de tela: tamanho constante, agrupadas de longe e
            separadas de perto, como num GPS. Durante o gesto, a camada
            inteira acompanha o dedo via transform direto no DOM. */}
        <g ref={markersRef}>
          {visibleGroups.map(renderGroup)}
          {placedLabels.map((l) => (
            <text key={l.key} x={l.x} y={l.y} textAnchor={l.anchor} className="font-display map-label"
              fontSize={l.fontSize} fontWeight={l.weight} fill="#3b2a1a" pointerEvents="none"
              style={{ paintOrder: "stroke", stroke: "#fdf6e3", strokeWidth: 4.5 }}>{l.text}</text>
          ))}
        </g>
      </svg>
      <div data-map-ui className="absolute right-2 top-2 flex flex-col gap-1">
        <button aria-label="Aproximar mapa" onClick={() => zoom(1.35)} className="hud-btn h-11 w-11 rounded-md bg-[var(--surface)] text-xl font-bold text-[var(--accent)] lg:h-12 lg:w-12">+</button>
        <button aria-label="Afastar mapa" onClick={() => zoom(0.74)} className="hud-btn h-11 w-11 rounded-md bg-[var(--surface)] text-xl font-bold text-[var(--accent)] lg:h-12 lg:w-12">−</button>
        <button aria-label="Recentrar mapa" onClick={recenter} className="hud-btn flex h-11 w-11 items-center justify-center rounded-md bg-[var(--surface)] lg:h-12 lg:w-12"><Icon name="compassRose" size={24} /></button>
      </div>
      {callout && (
        <div data-map-ui className="hud-panel absolute bottom-12 left-2 z-10 max-w-[80%] p-3 pr-11" role="status" aria-label={callout.title}>
          <p className="font-display flex items-center gap-2 font-bold uppercase leading-tight">
            {selectedItem?.type === "position" ? <PartyHeads party={party} size={30} /> : <Icon name={callout.icon} size={22} />}{callout.title}
          </p>
          <p className="text-xs italic text-[var(--dim)]">{callout.subtitle}</p>
          {callout.note && <p className="mt-1 line-clamp-3 text-sm leading-snug">{callout.note}</p>}
          <button aria-label="Fechar marcação" onClick={() => setSelectedMarkerKey(null)}
            className="hud-btn absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-md bg-[var(--surface2)]">
            <Icon name="uiCrossBox" size={18} />
          </button>
        </div>
      )}
      <p className="pointer-events-none absolute bottom-2 left-2 flex max-w-[76%] items-center gap-1.5 bg-[rgba(4,26,36,0.78)] px-2.5 py-1 text-[11px] italic leading-snug text-white [clip-path:polygon(6px_0,100%_0,calc(100%-6px)_100%,0_100%)]">
        <Icon name="magnifier" size={16} />
        Arraste para mover · pinça, rolagem ou +/− para zoom · toque num agrupamento para aproximar e numa marcação para abrir
      </p>
    </div>
  );
}

// ── Ficha do lugar ─────────────────────────────────────────────────────────
function PlaceSheet({ place, party, mark, fog, isCurrent, pins, boardPins, onTakeBoard, boardBusy, onActivateCampaign, campaignBusy, onOpenBoard, onClose, onChanged, onNotice, onImHere, onRoute }: {
  place: Place; party: PartyMemberLike[]; mark?: Mark; fog: boolean; isCurrent: boolean; pins: Pin[];
  boardPins: Pin[]; onTakeBoard: (m: BoardMission) => void; boardBusy: boolean;
  onActivateCampaign: () => void; campaignBusy: boolean; onOpenBoard: () => void;
  onClose: () => void; onChanged: () => void; onNotice: (s: string) => void;
  onImHere: () => void; onRoute: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<"known" | "visited">(mark?.status ?? "known");
  const [danger, setDanger] = useState(mark?.danger ?? "");
  const [services, setServices] = useState(mark?.services ?? "");
  const [rumor, setRumor] = useState(mark?.rumor ?? "");
  const [note, setNote] = useState(mark?.note ?? "");
  const hidden = fog && !mark;

  async function save() {
    try {
      await api.setMark({ placeId: place.id, status, danger, services, rumor, note });
      onNotice(`Registro de ${place.name} atualizado.`);
      setEditing(false); onChanged();
    } catch (e) { onNotice(`Não deu: ${e instanceof Error ? e.message : String(e)}`); }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" role="dialog" aria-label={`Ficha de ${place.name}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="hud-panel relative max-h-[92dvh] w-full max-w-xl overflow-y-auto p-5 pb-safe lg:max-w-2xl lg:p-7">
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--border)] sm:hidden" />
        <Corners />
        <div className="flex items-start gap-3">
          <Icon name={hidden ? "gemCyan" : placeIcon(place)} size={44} className="mt-1" />
          <div className="flex-1">
            <p className="font-display flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: REGION_COLORS[place.region] }}><span className="diamond" aria-hidden />{place.region} · {place.kind}</p>
            <h2 className="font-display text-3xl font-bold uppercase">{hidden ? "Terra desconhecida" : place.name}</h2>
            {!hidden && <p className="italic text-[var(--dim)]">{place.epithet}</p>}
            {!hidden && place.featured && (
              <p className="mt-1.5"><span className="flex w-fit items-center gap-1.5 rounded-sm bg-[#7f1d1d] px-2 py-1 font-display text-xs font-semibold uppercase text-[#fdf6e3]"><Icon name="gemRed" size={16} />Campanha Principal — O Covil da Serpente</span></p>
            )}
          </div>
          <button aria-label="Fechar ficha" onClick={onClose} className="hud-btn flex h-10 w-10 items-center justify-center rounded-md bg-[var(--surface2)]"><Icon name="uiCrossBox" size={22} /></button>
        </div>

        {hidden ? (
          <p className="mt-3 italic">Seu personagem ainda não conhece este lugar — nem por rumor. Explore, compre mapas ou ouça relatos para revelá-lo. Desligue a névoa de guerra para ver como mestre.</p>
        ) : (
          <>
            <p className="mt-3 leading-relaxed">{place.description}</p>
            <dl className="mt-3 grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
              {place.capital && <div><dt className="font-display font-bold">Capital</dt><dd>{place.capital}</dd></div>}
              {place.cities && <div><dt className="font-display font-bold">Cidades de destaque</dt><dd>{place.cities}</dd></div>}
              <div><dt className="font-display font-bold">Terreno</dt><dd>{place.terrain}</dd></div>
              <div><dt className="font-display font-bold">Clima</dt><dd>{place.climate}</dd></div>
              {place.ruler && <div><dt className="font-display font-bold">Governo</dt><dd>{place.ruler}</dd></div>}
              {place.gods && <div><dt className="font-display font-bold">Divindades principais</dt><dd>{place.gods}</dd></div>}
            </dl>
            <p className="mt-2 text-xs italic text-[var(--dim)]">Fonte: {place.source ?? "O Mundo de Arton (livro da mesa)."}</p>

            {place.featured && (() => {
              const pin = boardPins.find((pl) => pl.boardMissionId === MAIN_CAMPAIGN.id && pl.status === "ativa");
              const done = boardPins.some((pl) => pl.boardMissionId === MAIN_CAMPAIGN.id && pl.status === "concluida");
              const hookIcons: IconName[] = ["house", "swordsCross", "gemRed"];
              return (
                <div className="mt-3 border border-[rgba(255,176,32,0.5)] bg-[rgba(69,10,10,0.45)] p-3 [clip-path:polygon(8px_0,100%_0,100%_calc(100%-8px),calc(100%-8px)_100%,0_100%,0_8px)]">
                  <p className="font-display flex items-center gap-2 font-semibold uppercase text-[#ffb020]"><Icon name="bookPurple" size={20} />As seis verdades da Serpente</p>
                  <p className="mt-1 text-sm italic text-[var(--dim)]">Cada símbolo da escama sussurra uma origem. Qual é a certa — se é que alguma é — só se descobre jogando.</p>
                  <ol className="mt-2 space-y-1.5 text-sm">
                    {MAIN_CAMPAIGN.truths.map((t, i) => (
                      <li key={t} className="flex gap-2">
                        <span aria-hidden className="font-display flex h-6 w-6 shrink-0 rotate-45 items-center justify-center border border-[#ffb020] bg-[#7f1d1d] text-xs font-bold text-[#fdf6e3]"><span className="-rotate-45">{i + 1}</span></span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ol>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {MAIN_CAMPAIGN.hooks.map((h, i) => (
                      <li key={h.title} className="flex gap-2"><Icon name={hookIcons[i] ?? "scroll"} size={20} className="mt-0.5" /><span><strong className="font-display uppercase">{h.title}:</strong> {h.text}</span></li>
                    ))}
                  </ul>
                  {pin ? (
                    <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[#8fd07a]"><Icon name="swordsCross" size={19} />Campanha ativa — alfinete de missão principal fincado aqui.</p>
                  ) : (
                    <button disabled={campaignBusy} onClick={onActivateCampaign}
                      aria-label={done ? "Reativar campanha principal no Covil da Serpente" : "Ativar campanha principal no Covil da Serpente"}
                      className="hud-btn mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 font-display font-semibold uppercase text-[#fdf6e3] disabled:opacity-50"
                      style={{ background: "linear-gradient(90deg, #991b1b, #9a3412)" }}>
                      <Icon name="swordGold" size={20} />{done ? "Reativar a campanha principal" : "Ativar a campanha principal"}
                    </button>
                  )}
                </div>
              );
            })()}

            {(mark?.danger || mark?.services || mark?.rumor || mark?.note) && !editing && (
              <div className="mt-3 border border-dashed border-[var(--border)] bg-[rgba(124,92,214,0.16)] p-3 text-sm [clip-path:polygon(8px_0,100%_0,100%_calc(100%-8px),calc(100%-8px)_100%,0_100%,0_8px)]">
                <p className="font-display flex items-center gap-2 font-semibold uppercase"><Icon name="bookGreen" size={20} />O que seu personagem sabe {mark.status === "visited" ? "(visitado)" : "(por rumor)"}</p>
                {mark.danger && <p><strong>Perigo típico:</strong> {mark.danger}</p>}
                {mark.services && <p><strong>Serviços:</strong> {mark.services}</p>}
                {mark.rumor && <p><strong>Rumores:</strong> {mark.rumor}</p>}
                {mark.note && <p><strong>Notas:</strong> {mark.note}</p>}
              </div>
            )}

            {pins.length > 0 && (
              <div className="mt-3 text-sm">
                <p className="font-display flex items-center gap-2 font-semibold uppercase"><Icon name="sword" size={18} />Alfinetes aqui</p>
                <ul>{pins.map((p) => { const k = PIN_KINDS.find((x) => x.id === p.kind) ?? PIN_KINDS[0]; return (
                  <li key={p.id} className="flex items-center gap-1.5"><Icon name={k.icon} size={18} />{p.title} <span className="italic text-[var(--dim)]">({p.status})</span></li>); })}</ul>
              </div>
            )}

            {(() => {
              const posters = BOARD_MISSIONS.filter((m) => m.placeId === place.id);
              if (!posters.length) return null;
              return (
                <div className="mt-3 border border-dashed border-[var(--border)] bg-[rgba(20,184,212,0.12)] p-3 [clip-path:polygon(8px_0,100%_0,100%_calc(100%-8px),calc(100%-8px)_100%,0_100%,0_8px)]">
                  <p className="font-display flex items-center gap-2 font-semibold uppercase"><Icon name="scroll" size={20} />{posters.some((m) => missionSource(m) !== "adaptadas") ? "Cartaz de aventura daqui" : "Mural de missões daqui"}</p>
                  <ul className="mt-1 space-y-1.5 text-sm">
                    {posters.map((m) => {
                      const pin = boardPins.find((p) => p.boardMissionId === m.id && p.status === "ativa");
                      const done = boardPins.some((p) => p.boardMissionId === m.id && p.status === "concluida");
                      return (
                        <li key={m.id} className="flex items-center gap-2">
                          <span className="flex-1"><strong>{m.title}</strong>
                            <span className="block text-xs italic text-[var(--dim)]">{missionSource(m) !== "adaptadas" ? `${SOURCE_LABEL[missionSource(m)]} · ` : ""}nível {levelLabel(m)} · {m.difficulty.toLowerCase()} · {m.sessions}</span></span>
                          {pin
                            ? <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--accent)]"><Icon name="uiCheck" size={15} />pegada</span>
                            : done
                              ? <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#8fd07a]"><Icon name="uiCheck" size={15} />concluída</span>
                              : <button disabled={boardBusy} aria-label={`Pegar cartaz: ${m.title}`} onClick={() => onTakeBoard(m)}
                                  className="hud-btn shrink-0 rounded-md bg-[var(--accent)] px-3 py-1 font-display text-xs font-semibold uppercase text-[var(--on-accent)] disabled:opacity-50">Pegar</button>}
                        </li>
                      );
                    })}
                  </ul>
                  <button onClick={onOpenBoard} className="mt-2 flex items-center gap-1.5 text-sm text-[var(--accent)] underline">Ver o mural inteiro, com filtros <Icon name="uiArrow" size={16} /></button>
                </div>
              );
            })()}

            {editing ? (
              <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                <label className="block text-sm font-bold">Conhecimento
                  <select aria-label="Conhecimento do lugar" value={status} onChange={(e) => setStatus(e.target.value as "known" | "visited")}
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
                    <option value="known">Conhecido por rumor</option>
                    <option value="visited">Já visitado</option>
                  </select></label>
                <label className="block text-sm font-bold">Perigo típico (faixa de ND)
                  <input aria-label="Perigo típico" value={danger} onChange={(e) => setDanger(e.target.value)} {...FIELDS.setMark.danger}
                    placeholder="Ex.: ND 1–3 nas estradas; pior nos ermos" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
                <label className="block text-sm font-bold">Serviços disponíveis
                  <input aria-label="Serviços disponíveis" value={services} onChange={(e) => setServices(e.target.value)} {...FIELDS.setMark.services}
                    placeholder="Estalagem, ferreiro, templo, guilda, mercado, porto…" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
                <label className="block text-sm font-bold">Rumores atuais
                  <textarea aria-label="Rumores atuais" value={rumor} onChange={(e) => setRumor(e.target.value)} {...FIELDS.setMark.rumor} rows={2}
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
                <label className="block text-sm font-bold">Notas da campanha
                  <textarea aria-label="Notas da campanha" value={note} onChange={(e) => setNote(e.target.value)} {...FIELDS.setMark.note} rows={2}
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
                <div className="flex gap-2">
                  <button type="submit" className="hud-btn flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-2 font-display font-semibold uppercase text-[var(--on-accent)]"><Icon name="uiCheck" size={16} />Salvar registro</button>
                  <button type="button" onClick={() => setEditing(false)} className="hud-btn flex items-center gap-1.5 rounded-md bg-[var(--surface2)] px-4 py-2 font-display font-semibold uppercase"><Icon name="uiCross" size={15} />Cancelar</button>
                </div>
              </form>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={onImHere} disabled={isCurrent}
                  className="hud-btn flex items-center gap-1.5 rounded-md bg-[var(--gold)] px-4 py-2 font-display font-semibold uppercase text-[#2a1d05] disabled:opacity-50"
                  style={{ backgroundImage: `url(${ICONS.uiPanelOrange})`, backgroundSize: "cover" }}>
                  <PartyHeads party={party} size={26} />{isCurrent ? (party.length > 1 ? "A party está aqui" : "Você está aqui") : "Estou aqui"}
                </button>
                <button onClick={onRoute} className="hud-btn flex items-center gap-1.5 rounded-md bg-[var(--surface2)] px-4 py-2 font-display font-semibold uppercase"><Icon name="compassRose" size={20} />Traçar rota até aqui</button>
                <button onClick={() => setEditing(true)} className="hud-btn flex items-center gap-1.5 rounded-md bg-[var(--surface2)] px-4 py-2 font-display font-semibold uppercase"><Icon name="bookGreen" size={20} />Registrar o que sei</button>
                {mark && (
                  <button onClick={() => api.clearMark({ placeId: place.id }).then(() => { onNotice(`${place.name} voltou à névoa.`); onChanged(); onClose(); })}
                    className="rounded-lg px-3 py-2 text-sm text-[var(--accent)] underline">esquecer lugar</button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Formulários de alfinete / lugar ────────────────────────────────────────
function Sheet({ title, children, onCancel }: { title: string; children: React.ReactNode; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" role="dialog" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="hud-panel relative max-h-[92dvh] w-full max-w-md overflow-y-auto p-5 pb-safe lg:max-w-lg lg:p-7">
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--border)] sm:hidden" />
        <Corners />
        <div className="flex items-center justify-between">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold uppercase"><span className="diamond" aria-hidden />{title}</h2>
          <button aria-label="Cancelar" onClick={onCancel} className="hud-btn flex h-10 w-10 items-center justify-center rounded-md bg-[var(--surface2)]"><Icon name="uiCrossBox" size={22} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PinForm({ point, onCancel, onSave }: {
  point: { x: number; y: number }; onCancel: () => void;
  onSave: (title: string, kind: Pin["kind"], note: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Pin["kind"]>("missao");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  void point;
  return (
    <Sheet title="Novo alfinete" onCancel={onCancel}>
      <form className="mt-3 space-y-2" onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) { setError("Dê um nome ao alfinete — missão sem nome se perde no mapa."); return; }
        onSave(title.trim(), kind, note);
      }}>
        <label className="block text-sm font-bold">Título
          <input aria-label="Título do alfinete" value={title} onChange={(e) => setTitle(e.target.value)} {...FIELDS.addPin.title}
            placeholder="Ex.: Recuperar a espada roubada" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
        {error && <p className="text-sm text-[var(--accent)]">{error}</p>}
        <label className="block text-sm font-bold">Tipo
          <select aria-label="Tipo do alfinete" value={kind} onChange={(e) => setKind(e.target.value as Pin["kind"])}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal">
            {PIN_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select></label>
        <label className="block text-sm font-bold">Nota (contratante, recompensa, prazo…)
          <textarea aria-label="Nota do alfinete" value={note} onChange={(e) => setNote(e.target.value)} {...FIELDS.addPin.note} rows={3}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
        <div className="flex items-center justify-center gap-2 py-1" aria-hidden>{PIN_KINDS.map((k) => <Icon key={k.id} name={k.icon} size={24} className={kind === k.id ? "opacity-100" : "opacity-35"} />)}</div>
        <button type="submit" className="hud-btn flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 font-display font-semibold uppercase text-[var(--on-accent)]"><Icon name="sword" size={20} />Fincar no mapa</button>
      </form>
    </Sheet>
  );
}

function CustomPlaceForm({ point, onCancel, onSave }: {
  point: { x: number; y: number }; onCancel: () => void;
  onSave: (name: string, kind: string, description: string) => void;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState("aldeia");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  void point;
  return (
    <Sheet title="Lugar descoberto" onCancel={onCancel}>
      <form className="mt-3 space-y-2" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) { setError("Todo lugar descoberto merece um nome."); return; }
        onSave(name.trim(), kind, description);
      }}>
        <label className="block text-sm font-bold">Nome
          <input aria-label="Nome do lugar" value={name} onChange={(e) => setName(e.target.value)} {...FIELDS.addCustomPlace.name}
            placeholder="Ex.: Aldeia de Prado Verde" className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
        {error && <p className="text-sm text-[var(--accent)]">{error}</p>}
        <label className="block text-sm font-bold">Tipo
          <select aria-label="Tipo do lugar" value={kind} onChange={(e) => setKind(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal">
            {["aldeia", "cidade", "ruína", "masmorra", "acampamento", "templo", "área selvagem", "outro"].map((k) =>
              <option key={k} value={k}>{k}</option>)}
          </select></label>
        <label className="block text-sm font-bold">Descrição
          <textarea aria-label="Descrição do lugar" value={description} onChange={(e) => setDescription(e.target.value)} {...FIELDS.addCustomPlace.description} rows={3}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal" /></label>
        <button type="submit" className="hud-btn flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 font-display font-semibold uppercase text-[var(--on-accent)]"><Icon name="diamondBlue" size={20} />Marcar no mapa</button>
      </form>
    </Sheet>
  );
}


// ── Campanha principal atual: O Covil da Serpente ─────────────────────────
// Destaque próprio (não é cartaz do Mural): etiqueta de campanha
// principal, as seis origens contraditórias resumidas e os três ganchos
// iniciais. Ativar finca o alfinete de missão principal no Covil.
function MainCampaignCard({ data, busy, compact, onActivate, onGoPlace }: {
  data: State; busy: boolean; compact?: boolean;
  onActivate: () => void; onGoPlace: (id: string) => void;
}) {
  const pin = data.pins.find((pl) => pl.boardMissionId === MAIN_CAMPAIGN.id && pl.status === "ativa");
  const done = data.pins.some((pl) => pl.boardMissionId === MAIN_CAMPAIGN.id && pl.status === "concluida");
  const hookIcons: IconName[] = ["house", "swordsCross", "gemRed"];
  const truths = (
    <ol className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
      {MAIN_CAMPAIGN.truths.map((t, i) => (
        <li key={t} className="flex gap-2 border border-[rgba(255,176,32,0.35)] bg-[rgba(0,0,0,0.28)] p-2 [clip-path:polygon(6px_0,100%_0,100%_calc(100%-6px),calc(100%-6px)_100%,0_100%,0_6px)]">
          <span aria-hidden className="font-display flex h-6 w-6 shrink-0 rotate-45 items-center justify-center border border-[#ffb020] bg-[#7f1d1d] text-xs font-bold text-[#fdf6e3]"><span className="-rotate-45">{i + 1}</span></span>
          <span>{t}</span>
        </li>
      ))}
    </ol>
  );
  return (
    <section aria-label="Campanha principal: O Covil da Serpente" className="relative mb-3 p-4"
      style={{ background: "linear-gradient(160deg, rgba(69,10,10,0.96), rgba(41,16,32,0.96) 55%, rgba(7,36,48,0.98))", border: "2px solid rgba(255,176,32,0.65)", boxShadow: "inset 0 -6px 0 rgba(0,0,0,0.35), 0 12px 28px rgba(0,0,0,0.45)", clipPath: "polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)" }}>
      <Corners />
      <p className="font-display flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#ffb020]">
        <span className="flex items-center gap-1.5 rounded-sm bg-[#7f1d1d] px-2 py-1 text-[#fdf6e3]"><Icon name="gemRed" size={16} />Campanha Principal — O Covil da Serpente</span>
        <span className="italic normal-case tracking-normal text-[var(--dim)]">mistério colossal · não é cartaz do Mural</span>
      </p>
      <h2 className="font-display mt-2 flex items-center gap-2 text-3xl font-bold uppercase leading-none"><Icon name="gemRed" size={34} />O Covil da Serpente</h2>
      <p className="mt-1 italic text-[var(--dim)]">{MAIN_CAMPAIGN.tagline}</p>
      <p className="mt-2 flex gap-1.5 text-sm"><Icon name="uiArrowBox" size={17} className="mt-0.5" /><span><strong className="font-display uppercase">Objetivo:</strong> {MAIN_CAMPAIGN.objective}</span></p>
      {compact ? (
        <details className="mt-2">
          <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 font-display font-semibold uppercase text-[#ffb020]">
            <Icon name="bookPurple" size={20} />As seis verdades e os três ganchos
          </summary>
          {truths}
          <ul className="mt-2 space-y-1.5 text-sm">
            {MAIN_CAMPAIGN.hooks.map((h, i) => (
              <li key={h.title} className="flex gap-2"><Icon name={hookIcons[i] ?? "scroll"} size={20} className="mt-0.5" /><span><strong className="font-display uppercase">{h.title}:</strong> {h.text}</span></li>
            ))}
          </ul>
        </details>
      ) : (<>
        <p className="font-display mt-3 flex items-center gap-2 font-semibold uppercase text-[#ffb020]"><Icon name="bookPurple" size={20} />As seis verdades — só uma pode estar certa, se é que alguma está</p>
        {truths}
        <ul className="mt-3 space-y-1.5 text-sm">
          {MAIN_CAMPAIGN.hooks.map((h, i) => (
            <li key={h.title} className="flex gap-2"><Icon name={hookIcons[i] ?? "scroll"} size={20} className="mt-0.5" /><span><strong className="font-display uppercase">{h.title}:</strong> {h.text}</span></li>
          ))}
        </ul>
      </>)}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {pin ? (
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#8fd07a]"><Icon name="swordsCross" size={19} />Campanha ativa — alfinete de missão principal no Covil da Serpente.</p>
        ) : (
          <button disabled={busy} onClick={onActivate}
            aria-label={done ? "Reativar campanha principal: O Covil da Serpente" : "Ativar campanha principal: O Covil da Serpente"}
            className="hud-btn flex min-h-[44px] items-center gap-2 rounded-md px-4 py-2 font-display font-semibold uppercase text-[#fdf6e3] disabled:opacity-50"
            style={{ background: "linear-gradient(90deg, #991b1b, #9a3412)" }}>
            <Icon name="swordGold" size={20} />{done ? "Reativar a campanha" : "Ativar a campanha principal"}
          </button>
        )}
        <button onClick={() => onGoPlace(MAIN_CAMPAIGN.placeId)}
          aria-label="Ver o Covil da Serpente no mapa"
          className="hud-btn flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--surface2)] px-4 py-2 font-display font-semibold uppercase">
          <Icon name="starGold" size={19} />Ver o Covil no mapa
        </button>
      </div>
    </section>
  );
}

// ── Missões ────────────────────────────────────────────────────────────────
function Missions({ data, onChanged, onNotice, onGoPlace, campaignBusy, onActivateCampaign }: {
  data: State; onChanged: () => void; onNotice: (s: string) => void; onGoPlace: (id: string) => void;
  campaignBusy: boolean; onActivateCampaign: () => void;
}) {
  if (!data.pins.length) {
    return (<>
      <MainCampaignCard data={data} busy={campaignBusy} onActivate={onActivateCampaign} onGoPlace={onGoPlace} />
      <section className="hud-panel relative p-6 text-center" aria-label="Missões">
        <Corners />
        <Icon name="swordsCross" size={44} className="mx-auto" />
        <p className="font-display mt-1 text-xl font-bold uppercase">Nenhum alfinete no mapa ainda</p>
        <p className="mt-1 italic text-[var(--dim)]">A campanha principal atual é <strong>O Covil da Serpente</strong> (acima): ative para fincar o alfinete no Covil. As demais missões principais (Só Aventuras vol. 1–4) acontecem espontaneamente pelo mundo, introduzidas pelo mestre — quando uma cruzar seu caminho, ou você arrumar um inimigo, um aliado ou um objetivo, finque um alfinete na aba Mapa, com a ferramenta “Fincar alfinete”. Missões secundárias (aventuras adaptadas, Aventuras Breves, A Voz das Marés, do Kit Introdutório, Barganhas Profanas, aventura homebrew, e a campanha seriada Duelo de Dragões, da Revista Tormenta20) são passadas por NPCs ou pegas nos cartazes da aba Mural. Ou comece por um gancho inicial (opcional, nada é obrigatório neste mundo):</p>
        <ul className="mt-4 space-y-2 text-left">
          {HOOKS.map((h) => (
            <li key={h.title} className="flex items-center gap-2 border border-[var(--border)] bg-[rgba(124,92,214,0.14)] p-3 [clip-path:polygon(8px_0,100%_0,100%_calc(100%-8px),calc(100%-8px)_100%,0_100%,0_8px)]">
              <Icon name="scroll" size={28} />
              <span className="flex-1 text-sm"><strong className="font-display uppercase">{h.title}</strong><span className="block italic text-[var(--dim)]">{h.text}</span></span>
              <button className="hud-btn flex shrink-0 items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 font-display text-sm font-semibold uppercase text-[var(--on-accent)]"
                aria-label={`Aceitar gancho: ${h.title}`}
                onClick={() => api.addPin({ title: h.title, kind: "missao", placeId: h.placeId, x: h.x, y: h.y, note: h.text })
                  .then(() => { onNotice(`Gancho “${h.title}” fincado no mapa. Boa aventura!`); onChanged(); })}>
                <Icon name="uiPlayBox" size={17} />Aceitar
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>);
  }
  const order = { ativa: 0, concluida: 1, falhou: 2 } as const;
  const pins = [...data.pins].sort((a, b) => order[a.status] - order[b.status] || a.id - b.id);
  return (<>
    <MainCampaignCard data={data} busy={campaignBusy} onActivate={onActivateCampaign} onGoPlace={onGoPlace} />
    <section aria-label="Missões e alfinetes">
      <ul className="grid items-start gap-2 lg:grid-cols-2">
        {pins.map((p) => {
          const kind = PIN_KINDS.find((k) => k.id === p.kind) ?? PIN_KINDS[0];
          const place = PLACES.find((pl) => pl.id === p.placeId);
          return (
            <li key={p.id} className="hud-panel relative p-3">
              <div className="flex items-center gap-2">
                <span aria-hidden className="flex h-10 w-10 rotate-45 items-center justify-center rounded-[6px] border-2 border-[#fdf6e3]/70" style={{ background: kind.color }}>
                  <span className="-rotate-45"><Icon name={kind.icon} size={24} /></span>
                </span>
                <strong className={`font-display flex-1 text-lg uppercase ${p.status !== "ativa" ? "line-through opacity-60" : ""}`}>{p.title}</strong>
                <span className="flex items-center gap-1 text-xs italic text-[var(--dim)]">{p.boardMissionId && <Icon name="scroll" size={16} />}{p.boardMissionId ? (p.boardMissionId === MAIN_CAMPAIGN.id ? "campanha principal · " : BOARD_MISSIONS.some((m) => m.id === p.boardMissionId) ? "mural · " : "principal · ") : ""}{kind.label} · {p.status}</span>
              </div>
              {place && <button className="mt-1 flex items-center gap-1 text-sm text-[var(--accent)] underline" onClick={() => onGoPlace(place.id)}><Icon name="starGold" size={16} />{place.name}</button>}
              {p.note && <p className="mt-1 text-sm">{p.note}</p>}
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                {(["ativa", "concluida", "falhou"] as const).filter((s) => s !== p.status).map((s) => (
                  <button key={s} className="hud-btn flex items-center gap-1.5 rounded-md bg-[var(--surface2)] px-3 py-1 font-display font-semibold uppercase"
                    onClick={() => api.updatePin({ id: p.id, title: p.title, kind: p.kind, status: s, note: p.note })
                      .then(() => { onNotice(`“${p.title}” marcada como ${s}.`); onChanged(); })}>
                    <Icon name={s === "concluida" ? "uiCheck" : s === "falhou" ? "uiCross" : "uiPlayBox"} size={15} />Marcar {s}
                  </button>
                ))}
                <button className="flex items-center gap-1 rounded-md px-3 py-1 text-[var(--danger)] underline"
                  onClick={() => api.deletePin({ id: p.id }).then(() => { onNotice("Alfinete removido."); onChanged(); })}>
                  <Icon name="uiCrossBox" size={16} />remover
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  </>);
}

// ── Mural de Missões ───────────────────────────────────────────────────────
// Cartazes de missões secundárias (34 aventuras adaptadas do documento do
// jogador + 6 Aventuras Breves + A Voz das Marés, do Kit Introdutório —
// material gratuito da Jambô Editora — + Barganhas Profanas, aventura
// homebrew, + as 20 partes de Duelo de Dragões, campanha seriada da
// Revista Tormenta20, coleção completa edições 01–20; 62 cartazes).
// O cartaz mostra só o que
// o contratante anunciaria — nível,
// dificuldade, gancho, objetivo e recompensa. Antagonista oculto e
// reviravolta são segredo do mestre e não aparecem aqui.
const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  "Fácil": "#5a8f3e", "Média": "#d99a16", "Difícil": "#e06a1b", "Mortal": "#c0392b",
};

// Ícone do cartaz pelo tema anunciado e ícone do item de recompensa,
// recortados das folhas de itens/armas/armaduras do jogador.
function missionIcon(m: BoardMission): IconName {
  const t = `${m.title} ${m.hook} ${m.objective}`.toLowerCase();
  if (/inverno|escarcha|gelo eterno|maldição de frio|era glacial/.test(t)) return "crystal";
  if (/víbora|cavaleira desaparecida|monteclaro|cavaleiros voadores|castelo escarlate|forte curanthor|lança de sckharshantallas/.test(t)) return "shieldBlue";
  if (/águas turvas|navio fluvial|rio dos deuses/.test(t)) return "fork";
  if (/último sorriso|chefão do crime/.test(t)) return "dagger";
  if (/ninho|dragoa|dragões-reais|dragão-rei|duelo de dragões|sombra do deus dragão|sopro/.test(t)) return "gemRed";
  if (/casa oculta|lago allinthonarid|druidas|floresta das escamas/.test(t)) return "clover";
  if (/coroa de fogo|dia do tributo|ghallystrix|durtras|audiência/.test(t)) return "crown";
  if (/bruma ardente|thenarallan|revolucionário/.test(t)) return "starPurple";
  if (/barganhas|acordo comercial|escolta/.test(t)) return "coins";
  if (/cassino|leilão/.test(t)) return "goblet";
  if (/malpetrim|voz das marés/.test(t)) return "compassBlue";
  if (/goblin/.test(t)) return "dagger";
  if (/purista|cativeiro|fazenda/.test(t)) return "key";
  if (/sussurros|desaparecimento/.test(t)) return "flower";
  if (/casamento|noivos|casal/.test(t)) return "hearts";
  if (/biblioteca|livro/.test(t)) return "bookPurple";
  if (/espelho/.test(t)) return "orbBlue";
  if (/coroa|rei|herdeiro|trono|duque|nobre/.test(t)) return "crown";
  if (/cemitério|mortos|fantasma|ressurreição/.test(t)) return "skull";
  if (/templo|altar|deuses|divindade|sagrado/.test(t)) return "crossGold";
  if (/peste|doença|curar|estátuas de ouro/.test(t)) return "crossGreen";
  if (/navio|maré|naufrag|farol|ilha|mercado flutuante|pirata|mar /.test(t)) return "fork";
  if (/mina|cripta|caverna|pirâmide|colosso|montanha|passo/.test(t)) return "pickaxe";
  if (/dragão|titã|gigantes/.test(t)) return "gemRed";
  if (/fonte|jardim|floresta|trilha|galhos|cogumelos|primavera/.test(t)) return "clover";
  if (/labirinto|mapa|cidade|véu/.test(t)) return "key";
  if (/roubo|tesouro|colar/.test(t)) return "chest";
  if (/torneio|duelo|famílias/.test(t)) return "swordsCross";
  if (/céu|flutua|objeto luminoso/.test(t)) return "crystal";
  if (/névoa|pântano|aranha|dinossauros|lobo/.test(t)) return "mushroom";
  return "sword";
}
function rewardIcon(m: BoardMission): IconName {
  const t = m.reward.toLowerCase();
  if (/escudo/.test(t)) return "shieldOrange";
  if (/armadura|cota de malha|couraça|corselete|gibão|meia-armadura/.test(t)) return "armorSilver";
  if (/martelo/.test(t)) return "hammer";
  if (/maça/.test(t)) return "mace";
  if (/picareta/.test(t)) return "pickaxe";
  if (/cajado|bordão/.test(t)) return "staff";
  if (/besta/.test(t)) return "bow";
  if (/tridente/.test(t)) return "fork";
  if (/cimitarra|florete|espada/.test(t)) return "swordGold";
  if (/adaga/.test(t)) return "dagger";
  if (/tacape/.test(t)) return "axe";
  if (/água benta|fogo alquímico|pó de|bolsa|bálsamo/.test(t)) return "potion";
  if (/tesouro/.test(t)) return "chest";
  if (/espelho/.test(t)) return "orbBlue";
  return "coins";
}

function MissionBoard({ data, busy, onTake, onChanged, onNotice, onGoPlace }: {
  data: State; busy: boolean; onTake: (m: BoardMission) => void;
  onChanged: () => void; onNotice: (s: string) => void; onGoPlace: (id: string) => void;
}) {
  const [level, setLevel] = useState("todos");
  const [difficulty, setDifficulty] = useState("todas");
  const [source, setSource] = useState("todas");
  const [onlyFree, setOnlyFree] = useState(false);
  const [search, setSearch] = useState("");

  const pinOf = (m: BoardMission) => data.pins.find((p) => p.boardMissionId === m.id && p.status === "ativa");
  const doneOf = (m: BoardMission) => data.pins.some((p) => p.boardMissionId === m.id && p.status === "concluida");
  const takenCount = BOARD_MISSIONS.filter((m) => pinOf(m)).length;
  const doneCount = BOARD_MISSIONS.filter((m) => doneOf(m) && !pinOf(m)).length;

  const levelOk = (m: BoardMission) => {
    if (level === "todos") return true;
    const [lo, hi] = level.split("-").map(Number);
    return m.levelMin <= (hi ?? 99) && m.levelMax >= (lo ?? 1);
  };
  const list = BOARD_MISSIONS
    .filter((m) => levelOk(m)
      && (difficulty === "todas" || m.difficulty === difficulty)
      && (source === "todas" || missionSource(m) === source)
      && (!onlyFree || (!pinOf(m) && !doneOf(m)))
      && `${m.title} ${m.hook} ${PLACES.find((p) => p.id === m.placeId)?.name ?? ""}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.levelMin - b.levelMin || a.levelMax - b.levelMax || a.n - b.n);

  const selectCls = "mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal";
  return (
    <section aria-label="Mural de Missões">
      <div className="hud-panel relative p-4">
        <Corners />
        <h2 className="font-display flex items-center gap-2 text-2xl font-bold uppercase"><Icon name="scroll" size={30} />Mural de Missões</h2>
        <img src={ICONS.uiSliderOrange} alt="" aria-hidden className="pixel mt-1 h-2.5 w-44 object-fill opacity-90" />
        <p className="mt-1 text-sm leading-relaxed">
          {BOARD_MISSIONS.length} cartazes de <strong>missões secundárias</strong> pregados nos murais de Arton
          {takenCount > 0 && <> · <strong>{takenCount} pegada{takenCount > 1 ? "s" : ""}</strong></>}
          {doneCount > 0 && <> · <strong>{doneCount} concluída{doneCount > 1 ? "s" : ""}</strong></>}.
          O cartaz conta só o que o contratante anuncia — o resto você descobre jogando.
          Pegar um cartaz vira missão ativa e alfinete no mapa; dá para devolver ou concluir quando quiser.
          Nada é obrigatório: cartaz ignorado pode sumir do mural, e pegar acima do seu nível é por sua conta e risco.
          Estes são só os trabalhos <strong>secundários</strong> — as 34 aventuras adaptadas, as 6 <strong>Aventuras Breves</strong>, <strong>A Voz das Marés</strong>, do Kit Introdutório gratuito da Jambô Editora, <strong>Barganhas Profanas</strong>, aventura homebrew, e as 20 partes de <strong>Duelo de Dragões</strong>, campanha seriada da <strong>Revista Tormenta20</strong> (coleção completa, edições 01–20, em sequência) —, que também podem ser passados por NPCs.
          As aventuras dos livros <strong>Só Aventuras vol. 1–4</strong> são as <strong>missões principais</strong>: acontecem
          espontaneamente pelo mundo, introduzidas pelo mestre por acontecimentos, NPCs, rumores e consequências — não são
          cartazes e não se pegam num quadro.
          A campanha principal atual, <strong>O Covil da Serpente</strong>, também não é cartaz: ela tem destaque próprio nas abas Mapa e Missões, com alfinete no Covil ao ativar.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <label className="block text-sm font-bold">Origem
            <select aria-label="Filtrar por origem" value={source} onChange={(e) => setSource(e.target.value)} className={selectCls}>
              <option value="todas">Todas as origens</option>
              <option value="adaptadas">Aventuras Adaptadas</option>
              <option value="breves">Aventuras Breves</option>
              <option value="kit">Kit Introdutório</option>
              <option value="homebrew">Homebrew</option>
              <option value="revista">Revista Tormenta20</option>
            </select></label>
          <label className="block text-sm font-bold">Nível recomendado
            <select aria-label="Filtrar por nível" value={level} onChange={(e) => setLevel(e.target.value)} className={selectCls}>
              <option value="todos">Todos os níveis</option>
              <option value="1-3">Níveis 1–3</option>
              <option value="4-6">Níveis 4–6</option>
              <option value="7-9">Níveis 7–9</option>
              <option value="10-14">Níveis 10–14</option>
              <option value="15-20">Níveis 15–20</option>
            </select></label>
          <label className="block text-sm font-bold">Dificuldade
            <select aria-label="Filtrar por dificuldade" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={selectCls}>
              <option value="todas">Todas</option>
              {(Object.keys(DIFFICULTY_COLORS) as Difficulty[]).map((d) => <option key={d} value={d}>{d}</option>)}
            </select></label>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Icon name="magnifier" size={18} className="absolute left-2 top-1/2 -translate-y-1/2" />
            <input aria-label="Buscar no mural" placeholder="Buscar cartaz…" value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] py-2 pl-9 pr-3" />
          </div>
          <label className="flex shrink-0 items-center gap-1.5 text-sm">
            <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} className="shrink-0 self-center accent-[#14b8d4]" style={{ width: 18, height: 18, minHeight: 18 }} />
            Só disponíveis
          </label>
        </div>
        <p className="mt-2 text-xs italic text-[var(--dim)]">
          Recompensas como anunciadas no cartaz (PO/XP das aventuras adaptadas; T$/TO das Aventuras Breves; a combinar no Kit Introdutório, na homebrew e na Revista Tormenta20) — o mestre converte aos valores da mesa ao pagar.
          O lugar indicado é o mural onde o cartaz aparece (nas Breves, no Kit Introdutório, na homebrew e na Revista Tormenta20, o local da aventura); o mestre pode anunciá-lo em qualquer cidade ou por um NPC.
        </p>
      </div>

      {list.length === 0 && (
        <p className="hud-panel mt-4 p-6 text-center italic">
          Nenhum cartaz com esses filtros — o mural está vazio por aqui. Afrouxe o nível ou a dificuldade.
        </p>
      )}

      <ul className="mt-3 grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((m) => {
          const pin = pinOf(m);
          const done = doneOf(m) && !pin;
          const place = PLACES.find((p) => p.id === m.placeId);
          return (
            <li key={m.id} className={`cartaz relative p-3 pt-4 ${done ? "opacity-75 saturate-50" : ""} ${pin ? "outline outline-2 outline-[var(--accent)]" : ""}`}>
              <span aria-hidden className="absolute left-1/2 top-1 h-3 w-3 -translate-x-1/2 rotate-45 border border-black/40 shadow"
                style={{ background: DIFFICULTY_COLORS[m.difficulty] }} />
              <div className="flex flex-wrap items-center gap-1.5 font-display text-[11px] font-semibold uppercase">
                <span className="flex items-center gap-1 rounded-sm border border-[#b98d4f] bg-[#f7ead0] px-2 py-0.5"><Icon name="starGold" size={14} />Nível {levelLabel(m)}</span>
                <span className="rounded-sm px-2 py-0.5 text-[#fdf6e3]" style={{ background: DIFFICULTY_COLORS[m.difficulty] }}>{m.difficulty}</span>
                <span className="rounded-sm border border-[#b98d4f] bg-[#f7ead0] px-2 py-0.5">{m.sessions}</span>
                {missionSource(m) === "breves"
                  ? <span className="flex items-center gap-1 rounded-sm bg-[#7c5cd6] px-2 py-0.5 text-[#fdf6e3]"><Icon name="scroll" size={14} />Aventuras Breves</span>
                  : missionSource(m) === "kit"
                    ? <span className="flex items-center gap-1 rounded-sm bg-[#0e7490] px-2 py-0.5 text-[#fdf6e3]"><Icon name="compassBlue" size={14} />Kit Introdutório</span>
                    : missionSource(m) === "homebrew"
                      ? <span className="flex items-center gap-1 rounded-sm bg-[#9a3412] px-2 py-0.5 text-[#fdf6e3]"><Icon name="bookGreen" size={14} />Homebrew</span>
                      : missionSource(m) === "revista"
                        ? <span className="flex items-center gap-1 rounded-sm bg-[#9f1239] px-2 py-0.5 text-[#fdf6e3]"><Icon name="bookPurple" size={14} />Revista Tormenta20</span>
                        : <span className="rounded-sm border border-[#b98d4f] bg-[#f7ead0] px-2 py-0.5">Aventuras Adaptadas</span>}
                <span className="cartaz-dim ml-auto italic normal-case">{missionSource(m) === "breves" ? `breve nº ${m.n}` : missionSource(m) === "kit" ? "aventura introdutória" : missionSource(m) === "homebrew" ? "aventura homebrew" : missionSource(m) === "revista" ? `edição ${String(m.n).padStart(2, "0")} · parte ${m.n}` : `cartaz nº ${m.n}`}</span>
              </div>
              <div className="mt-2 flex items-start gap-2.5">
                <span className="flex h-12 w-12 shrink-0 rotate-45 items-center justify-center rounded-[7px] border-2 border-[#8a6a3b] bg-[#0b3444] shadow">
                  <span className="-rotate-45"><Icon name={missionIcon(m)} size={30} /></span>
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold uppercase leading-tight">{m.title}</h3>
                  {place && (
                    <button className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-[#8a4b12] underline" onClick={() => onGoPlace(place.id)}
                      aria-label={`Ver ${place.name} no mapa`}><Icon name="starGold" size={16} />{missionSource(m) !== "adaptadas" ? `Local: ${place.name}` : `Mural de ${place.name}`}</button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-sm leading-relaxed italic">“{m.hook}”</p>
              <p className="mt-2 flex gap-1.5 text-sm"><Icon name="uiArrowBox" size={17} className="mt-0.5" /><span><strong className="font-display uppercase">Objetivo:</strong> {m.objective}</span></p>
              <p className="mt-1.5 flex gap-1.5 text-sm"><Icon name={rewardIcon(m)} size={20} className="mt-0.5" /><span><strong className="font-display uppercase">Recompensa anunciada:</strong> {m.reward}</span></p>
              {m.seriesNote && (
                <p className="mt-1.5 flex gap-1.5 text-sm"><Icon name="bookPurple" size={18} className="mt-0.5" /><span><strong className="font-display uppercase">Campanha seriada:</strong> {m.seriesNote}. Coleção completa na biblioteca da campanha — jogue as partes em sequência.</span></p>
              )}

              {pin ? (
                <div className="mt-3">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-[#0b6e86]"><Icon name="swordsCross" size={19} />Missão ativa — alfinete no mapa{place ? `, em ${place.name}` : ""}.</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-sm">
                    <button className="hud-btn flex items-center gap-1.5 rounded-md bg-[#3f7a2e] px-3 py-1.5 font-display font-semibold uppercase text-[#fdf6e3]"
                      aria-label={`Concluir missão: ${m.title}`}
                      onClick={() => api.updatePin({ id: pin.id, title: pin.title, kind: pin.kind, status: "concluida", note: pin.note })
                        .then(() => { onNotice(`“${m.title}” concluída! Cobre a recompensa do contratante.`); onChanged(); })}>
                      <Icon name="uiCheck" size={16} />Concluir
                    </button>
                    <button className="hud-btn flex items-center gap-1.5 rounded-md bg-[#f7ead0] px-3 py-1.5 font-display font-semibold uppercase text-[#3b2a1a]"
                      aria-label={`Devolver cartaz: ${m.title}`}
                      onClick={() => api.deletePin({ id: pin.id })
                        .then(() => { onNotice(`Cartaz “${m.title}” devolvido ao mural.`); onChanged(); })}>
                      <Icon name="scroll" size={17} />Devolver ao mural
                    </button>
                  </div>
                </div>
              ) : done ? (
                <div className="mt-3 flex items-center gap-2">
                  <p className="flex flex-1 items-center gap-1.5 text-sm font-bold text-[#3f7a2e]"><Icon name="uiCheckBox" size={19} />Concluída</p>
                  <button disabled={busy} className="hud-btn flex items-center gap-1.5 rounded-md bg-[#f7ead0] px-3 py-1.5 font-display text-sm font-semibold uppercase text-[#3b2a1a] disabled:opacity-50"
                    aria-label={`Pegar de novo o cartaz: ${m.title}`} onClick={() => onTake(m)}>
                    <Icon name="uiPlayBox" size={16} />Pegar de novo
                  </button>
                </div>
              ) : (
                <button disabled={busy} onClick={() => onTake(m)}
                  aria-label={`Pegar cartaz: ${m.title}`}
                  className="hud-btn mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 font-display font-semibold uppercase text-[var(--on-accent)] disabled:opacity-50"
                  style={{ backgroundImage: `url(${ICONS.uiPanelCyan})`, backgroundSize: "cover" }}>
                  <Icon name="sword" size={20} />Pegar este cartaz
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ── Rota ───────────────────────────────────────────────────────────────────
function RoutePlanner({ points, from, to, setFrom, setTo, currentPlaceId, pos }: {
  points: { id: string; name: string; x: number; y: number }[];
  from: string; to: string; setFrom: (s: string) => void; setTo: (s: string) => void;
  currentPlaceId: string | null; pos: { x: number; y: number } | null;
}) {
  const fromPoint = from === "__pos" && pos ? { name: "Minha posição", ...pos } : points.find((p) => p.id === from);
  const toPoint = points.find((p) => p.id === to);
  const km = fromPoint && toPoint ? distanceKm(fromPoint, toPoint) : null;

  const selectCls = "mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-normal";
  const transportIcon: Record<string, IconName> = { pe: "boots", cavalo: "pouch", carroca: "chest", navio: "fork", balao: "orbBlue", magia: "wand" };
  return (
    <section className="hud-panel relative p-4 lg:p-6" aria-label="Calculador de rota">
      <Corners />
      <h2 className="font-display flex items-center gap-2 text-2xl font-bold uppercase"><Icon name="compassRose" size={30} />Rota de viagem</h2>
      <img src={ICONS.uiSliderBlue} alt="" aria-hidden className="pixel mt-1 h-2.5 w-44 object-fill opacity-90" />
      <p className="text-sm italic text-[var(--dim)]">Distância em linha reta sobre o mapa da página 119 de O Mundo de Arton, medida pela escala gráfica impressa nele (0–1.000 km). Estradas, rios, montanhas e a Tormenta alongam qualquer caminho: trate como estimativa de mesa, e o mestre decide encontros e desvios dia a dia.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-bold">De onde
          <select aria-label="Origem da rota" value={from} onChange={(e) => setFrom(e.target.value)} className={selectCls}>
            <option value="">Escolha a origem…</option>
            {pos && <option value="__pos">Minha posição atual</option>}
            {points.map((p) => <option key={p.id} value={p.id}>{p.name}{p.id === currentPlaceId ? " (você está aqui)" : ""}</option>)}
          </select></label>
        <label className="block text-sm font-bold">Para onde
          <select aria-label="Destino da rota" value={to} onChange={(e) => setTo(e.target.value)} className={selectCls}>
            <option value="">Escolha o destino…</option>
            {points.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
      </div>
      {km != null && fromPoint && toPoint && (
        <div className="mt-4">
          <p className="font-display flex flex-wrap items-center gap-2 text-lg font-semibold uppercase">
            <Icon name="starGold" size={20} />{fromPoint.name}
            <Icon name="uiArrow" size={18} />{toPoint.name}
            <span className="diamond diamond-gold" aria-hidden />~{Math.round(km).toLocaleString("pt-BR")} km
          </p>
          <ul className="mt-2 grid gap-x-8 lg:grid-cols-2">
            {TRANSPORTS.map((t) => (
              <li key={t.id} className="flex items-center gap-2.5 py-2 text-sm">
                <Icon name={transportIcon[t.id] ?? "boots"} size={28} />
                <span className="font-display w-32 shrink-0 font-semibold uppercase">{t.label}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-[var(--accent)]">{t.kmDay === 0 ? "instantâneo" : km < t.kmDay ? "menos de 1 dia" : `~${Math.ceil(km / t.kmDay)} dias`}</span>
                  <span className="block italic text-[var(--dim)]">{t.note}{t.kmDay > 0 ? ` · ~${t.kmDay} km/dia` : ""}</span>
                  <span className="flat-bar mt-1 block" aria-hidden><div style={{ width: `${t.kmDay === 0 ? 100 : Math.max(6, (t.kmDay / 110) * 100)}%` }} /></span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs italic text-[var(--dim)]">Ritmos são estimativas de mesa (o Livro Básico dá o deslocamento em combate, 9 m padrão, sem tabela de viagem longa). Custo, terreno e riscos do caminho quem define é o mestre, conforme a região atravessada.</p>
        </div>
      )}
    </section>
  );
}

const HOOKS = [
  { title: "Trabalho em Valkaria", text: "Guildas e nobres da capital sempre têm serviço para aventureiros novos — e a estátua de Valkaria vigia quem aceita.", placeId: "valkaria", x: 465, y: 580 },
  { title: "Caravana para o norte", text: "Mercadores procuram escolta rumo a Yuden e Zakharov. Estrada longa, pagamento certo, salteadores prováveis.", placeId: "yuden", x: 498, y: 492 },
  { title: "Rumores da Pondsmânia", text: "Viajantes juram que luzes feéricas chamam pelo nome quem passa perto da floresta das fadas.", placeId: "pondsmania", x: 655, y: 352 },
  { title: "O balão para Vectora", text: "Um baloeiro em Deheon vende passagem para a Cidade nas Nuvens — preço negociável, retorno não garantido.", placeId: "vectora", x: 558, y: 585 },
  { title: "Fronteira de Tyrondir", text: "Aldeias da fronteira leste pedem ajuda contra incursões vindas das colinas. Pouca lei, muita glória.", placeId: "tyrondir", x: 468, y: 658 },
];

function PromptTab({ onNotice }: { onNotice: (s: string) => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(MASTER_PROMPT);
      setCopied(true);
      onNotice("Prompt do Mestre copiado inteiro. Cole onde quiser começar a campanha.");
    } catch {
      onNotice("Não consegui copiar automaticamente — selecione o texto abaixo e copie manualmente.");
    }
  }
  return (
    <section className="hud-panel relative p-4 lg:p-6" aria-label="Prompt do Mestre">
      <Corners />
      <h2 className="font-display flex items-center gap-2 text-2xl font-bold uppercase"><Icon name="bookPurple" size={30} />Prompt do Mestre — Arton Mundo Aberto</h2>
      <img src={ICONS.uiSliderOrange} alt="" aria-hidden className="pixel mt-1 h-2.5 w-44 object-fill opacity-90" />
      <p className="mt-1 text-sm leading-relaxed">
        É este prompt que comanda a campanha: você só cria o personagem (raça, classe, origem e atributos
        conforme o Livro Básico) e é jogado livre em Arton, com o mestre dando rumo inicial, missões e rumores — a campanha principal atual <strong>O Covil da Serpente</strong> (seis origens contraditórias da Serpente, a verdade a descobrir jogando), principais de Só Aventuras vol. 1–4 acontecendo espontaneamente pelo mundo e secundárias (adaptadas, Aventuras Breves, Kit Introdutório, homebrew e a campanha seriada Duelo de Dragões, da Revista Tormenta20) via NPCs ou mural
        a partir dos livros — severidade total com as regras, Livro Básico vencendo conflitos e livros antigos
        convertidos. O combate tático usa a mesma mecânica do Campo de Batalha do seu outro chat
        (grade, alcance, obstáculos e visão), e este mapa é a referência viva de posição, missões e rotas.
      </p>
      <button onClick={copy} className="hud-btn mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-3 font-display text-lg font-semibold uppercase text-[var(--on-accent)]"
        style={{ backgroundImage: `url(${ICONS.uiPanelCyan})`, backgroundSize: "cover" }}>
        <Icon name={copied ? "uiCheckBox" : "scroll"} size={22} />{copied ? "Prompt copiado!" : "Copiar o prompt inteiro"}
      </button>
      <label className="mt-3 block text-sm font-bold">Texto completo do prompt
        <textarea aria-label="Texto completo do prompt do mestre" readOnly value={MASTER_PROMPT} rows={18}
          className="mt-1 h-[46dvh] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs font-normal lg:h-[56dvh] lg:text-[13px]" />
      </label>
    </section>
  );
}
