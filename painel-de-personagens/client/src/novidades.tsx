// Quadro amarelo de novidade (pedido do jogador): quando ele ganha algo
// novo — item, habilidade, magia, perícia, efeito, conquista, NPC,
// criatura, missão, batalha ou um personagem novo — o cartão/espaço ganha
// um quadro amarelo com selo "NOVO" uma única vez. Assim que ele vê a
// seção da novidade, a tela marca como visto no servidor
// (marcarNovidadesVistas) e o quadro não volta: nesta visita ele continua
// visível (para dar tempo de ver o que é), na próxima já sumiu.

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

export type TipoNovidade =
  | "personagem" | "pericia" | "item" | "habilidade" | "magia" | "efeito"
  | "conquista" | "criatura" | "missao" | "batalha" | "npc";

export interface ComNovidade {
  id: number;
  novo: boolean;
}

/**
 * Devolve os ids que devem mostrar o quadro amarelo nesta visita.
 * `ativo` = a seção está na tela agora (é o "ele viu"). Ao ativar, marca
 * as novidades como vistas no servidor e invalida as consultas (o selo do
 * menu some), mas mantém o destaque local até sair da seção.
 */
export function useNovidadesVistas(
  tipo: TipoNovidade,
  itens: readonly ComNovidade[],
  ativo = true,
): ReadonlySet<number> {
  const queryClient = useQueryClient();
  const [destaque, setDestaque] = useState<ReadonlySet<number>>(new Set());
  const jaMarcados = useRef<Set<number>>(new Set());
  const chaveNovos = itens.filter((i) => i.novo).map((i) => i.id).join(",");

  useEffect(() => {
    if (!ativo) {
      // Saiu da seção: o quadro some; voltando, já não é novidade.
      setDestaque((antes) => (antes.size === 0 ? antes : new Set()));
      return;
    }
    const ids = chaveNovos
      ? chaveNovos.split(",").map(Number).filter((id) => !jaMarcados.current.has(id))
      : [];
    if (ids.length === 0) return;
    for (const id of ids) jaMarcados.current.add(id);
    setDestaque((antes) => new Set([...antes, ...ids]));
    void api.marcarNovidadesVistas({ tipo, ids })
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ["personagens"] });
        void queryClient.invalidateQueries({ queryKey: ["diario-campanha"] });
      })
      .catch(() => {
        // Sem marcar no servidor, o quadro volta na próxima visita —
        // melhor repetir do que esconder uma novidade não vista.
        for (const id of ids) jaMarcados.current.delete(id);
      });
  }, [ativo, chaveNovos, tipo, queryClient]);

  return destaque;
}

/** Selo amarelo "NOVO" do quadro de novidade. */
export function SeloNovo({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md border-2 border-[#07131c] bg-[#fea61e] px-1.5 py-px text-[10px] font-black uppercase leading-tight tracking-wide text-[#24313a] shadow-[0_2px_0_rgba(0,0,0,0.55)] ${className}`}
    >
      Novo
    </span>
  );
}

/** Contador amarelo de novidades no menu de seções. */
export function ContadorNovidades({ quantidade, rotulo }: { quantidade: number; rotulo: string }) {
  if (quantidade <= 0) return null;
  return (
    <span
      className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[#07131c] bg-[#fea61e] px-1.5 py-px text-[11px] font-black leading-tight text-[#24313a] shadow-[0_2px_0_rgba(0,0,0,0.55)]"
      aria-label={`${quantidade} ${quantidade === 1 ? "novidade" : "novidades"} em ${rotulo}`}
    >
      {quantidade}
      <span className="sr-only">{quantidade === 1 ? "novidade" : "novidades"}</span>
    </span>
  );
}
