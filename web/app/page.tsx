"use client";

import { useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { PixelCanvas, type SelectedPixel } from "@/components/PixelCanvas";
import { PixelInfo } from "@/components/PixelInfo";
import { CONTRACT_ADDRESS } from "@/lib/contract";

export default function Home() {
  const [selected, setSelected] = useState<SelectedPixel | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const notDeployed =
    CONTRACT_ADDRESS === "0x0000000000000000000000000000000000000000";

  return (
    <main className="min-h-screen p-6 flex flex-col gap-6 max-w-[1400px] mx-auto">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Pixsol</h1>
          <p className="text-sm text-zinc-400">
            1024 × 768 pixels · chaque pixel est un NFT. Mint, peins, recommence.
          </p>
        </div>
        <ConnectButton />
      </header>

      {notDeployed && (
        <div className="rounded-lg border border-amber-700 bg-amber-950/40 p-4 text-sm text-amber-200">
          ⚠️ <code>NEXT_PUBLIC_CONTRACT_ADDRESS</code> n'est pas configuré.
          Déploie le contrat (<code>contracts/</code>) puis ajoute l'adresse dans{" "}
          <code>web/.env.local</code>.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <PixelCanvas
          selected={selected}
          onSelect={setSelected}
          reloadKey={reloadKey}
        />
        <PixelInfo
          selected={selected}
          onTxConfirmed={() => setReloadKey((k) => k + 1)}
        />
      </div>

      <footer className="text-xs text-zinc-500 mt-4">
        Pixsol — Base Sepolia · {CONTRACT_ADDRESS}
      </footer>
    </main>
  );
}
