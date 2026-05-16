# Pixsol

Une toile collaborative de **1024×768 = 786 432 pixels**, où chaque pixel est un NFT (ERC-721). Au démarrage chaque pixel a une couleur **pseudo-aléatoire déterministe** (dérivée de `keccak256(pixelId)`). Le détenteur d'un NFT peut **changer la couleur** de son pixel à volonté.

## Stack

- **Frontend** : Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **Wallet / RPC** : wagmi v2 + viem + RainbowKit
- **Smart contract** : Solidity 0.8.24 + OpenZeppelin ERC-721, Hardhat
- **Chaîne cible** : Base Sepolia (testnet) — bas coût pour minter à grande échelle
- **Rendu** : `<canvas>` HTML, lecture incrémentale des événements `ColorChanged`

## Structure

```
pixsol/
├── contracts/        # Hardhat project — PixelCanvas.sol
└── web/              # Next.js application
```

## Démarrer

### 1. Smart contract

```bash
cd contracts
pnpm install
pnpm hardhat compile
pnpm hardhat test
```

Déployer sur Base Sepolia :

```bash
cp .env.example .env   # remplir PRIVATE_KEY + BASE_SEPOLIA_RPC_URL
pnpm hardhat run scripts/deploy.ts --network baseSepolia
```

### 2. Frontend

```bash
cd web
pnpm install
cp .env.local.example .env.local   # NEXT_PUBLIC_CONTRACT_ADDRESS=...
pnpm dev
```

Ouvrir http://localhost:3000.

## Comment ça marche

- L'id d'un pixel = `y * 1024 + x` (0 ≤ x < 1024, 0 ≤ y < 768).
- `defaultColor(id) = uint24(keccak256(abi.encode(id)))` — toute la toile a une couleur sans avoir besoin de stocker quoi que ce soit on-chain au déploiement.
- `mint(id)` crée le NFT pour `msg.sender` (un seul mint par pixel).
- `setColor(id, color)` réservé au détenteur du NFT — émet `ColorChanged(id, color)`.
- Le front écoute les events et écrase la couleur par défaut côté canvas.

## Roadmap

- [ ] Indexer (subgraph ou route Vercel + DB) pour scaler la lecture
- [ ] Place marketplace (transfert + listing)
- [ ] Couches/calques d'historique
- [ ] Compressed NFTs sur Solana (variante)
