"use client";

import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { formatEther } from "viem";
import {
  CONTRACT_ADDRESS,
  defaultColor,
  hexToRgb,
  pixelCanvasAbi,
  rgbHex,
} from "@/lib/contract";
import type { SelectedPixel } from "./PixelCanvas";

type Props = {
  selected: SelectedPixel | null;
  onTxConfirmed: () => void;
};

export function PixelInfo({ selected, onTxConfirmed }: Props) {
  const { address } = useAccount();
  const [color, setColor] = useState("#000000");

  const id = selected?.id;

  const { data: ownerData, refetch: refetchOwner } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: pixelCanvasAbi,
    functionName: "ownerOf",
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined, retry: false },
  });

  const { data: onChainColor, refetch: refetchColor } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: pixelCanvasAbi,
    functionName: "colorOf",
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined },
  });

  const { data: mintPrice } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: pixelCanvasAbi,
    functionName: "mintPriceWei",
    query: { enabled: id !== undefined },
  });

  // Ignore "ownerOf reverts because not minted" — that's the unowned case.
  const minted = ownerData !== undefined && ownerData !== null;
  const owner = minted ? (ownerData as `0x${string}`) : null;
  const isMine = !!(owner && address && owner.toLowerCase() === address.toLowerCase());

  const currentColor = onChainColor !== undefined
    ? Number(onChainColor)
    : id !== undefined
      ? defaultColor(id)
      : 0;

  useEffect(() => {
    if (id !== undefined) setColor(rgbHex(currentColor));
  }, [id, currentColor]);

  const { writeContract, data: txHash, isPending: isWriting, reset } = useWriteContract();
  const { isLoading: isMining, isSuccess: isMined } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (isMined) {
      reset();
      refetchOwner();
      refetchColor();
      onTxConfirmed();
    }
  }, [isMined, reset, refetchOwner, refetchColor, onTxConfirmed]);

  if (!selected) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-400">
        Clique sur un pixel pour voir son NFT.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-zinc-400">Pixel</div>
          <div className="font-mono">
            ({selected.x}, {selected.y}) · id #{selected.id.toString()}
          </div>
        </div>
        <div
          className="w-12 h-12 rounded border border-zinc-700"
          style={{ background: rgbHex(currentColor) }}
          title={rgbHex(currentColor)}
        />
      </div>

      <div className="text-zinc-400">
        Propriétaire :{" "}
        {owner ? (
          <span className="font-mono text-zinc-200">
            {owner.slice(0, 6)}…{owner.slice(-4)}
          </span>
        ) : (
          <span className="italic">non minté</span>
        )}
      </div>

      {!owner && mintPrice !== undefined && (
        <button
          disabled={isWriting || isMining || !address}
          className="w-full rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-3 py-2 font-medium"
          onClick={() => {
            if (id === undefined) return;
            writeContract({
              address: CONTRACT_ADDRESS,
              abi: pixelCanvasAbi,
              functionName: "mint",
              args: [id],
              value: mintPrice as bigint,
            });
          }}
        >
          {!address
            ? "Connecte ton wallet"
            : isWriting || isMining
              ? "Minting…"
              : `Mint pour ${formatEther(mintPrice as bigint)} ETH`}
        </button>
      )}

      {isMine && (
        <div className="space-y-2">
          <label className="block text-zinc-400">Nouvelle couleur</label>
          <div className="flex gap-2 items-center">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-10 w-14 bg-transparent border border-zinc-700 rounded"
            />
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="flex-1 font-mono bg-zinc-950 border border-zinc-700 rounded px-2 py-2"
            />
          </div>
          <button
            disabled={isWriting || isMining}
            className="w-full rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-2 font-medium"
            onClick={() => {
              if (id === undefined) return;
              writeContract({
                address: CONTRACT_ADDRESS,
                abi: pixelCanvasAbi,
                functionName: "setColor",
                args: [id, hexToRgb(color)],
              });
            }}
          >
            {isWriting || isMining ? "Envoi…" : "Mettre à jour la couleur"}
          </button>
        </div>
      )}

      {owner && !isMine && (
        <div className="text-zinc-500 italic">
          Ce pixel est déjà minté par quelqu'un d'autre.
        </div>
      )}
    </div>
  );
}
