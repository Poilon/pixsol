export const CANVAS_WIDTH = 1024;
export const CANVAS_HEIGHT = 768;
export const TOTAL_PIXELS = CANVAS_WIDTH * CANVAS_HEIGHT;

export const CONTRACT_ADDRESS = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ??
  "0x0000000000000000000000000000000000000000") as `0x${string}`;

export const pixelCanvasAbi = [
  {
    type: "constructor",
    stateMutability: "nonpayable",
    inputs: [
      { name: "initialMintPriceWei", type: "uint256" },
      { name: "baseURI_", type: "string" },
    ],
  },
  {
    type: "function",
    name: "mintPriceWei",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "ownerOf",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "colorOf",
    stateMutability: "view",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [{ type: "uint24" }],
  },
  {
    type: "function",
    name: "colorsOf",
    stateMutability: "view",
    inputs: [{ name: "ids", type: "uint256[]" }],
    outputs: [{ type: "uint24[]" }],
  },
  {
    type: "function",
    name: "isCustomized",
    stateMutability: "view",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "mint",
    stateMutability: "payable",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "setColor",
    stateMutability: "nonpayable",
    inputs: [
      { name: "id", type: "uint256" },
      { name: "color", type: "uint24" },
    ],
    outputs: [],
  },
  {
    type: "event",
    name: "ColorChanged",
    inputs: [
      { name: "pixelId", type: "uint256", indexed: true },
      { name: "color", type: "uint24", indexed: false },
      { name: "by", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
] as const;

export function pixelIdFromCoords(x: number, y: number): bigint {
  return BigInt(y) * BigInt(CANVAS_WIDTH) + BigInt(x);
}

export function coordsFromPixelId(id: bigint): { x: number; y: number } {
  const w = BigInt(CANVAS_WIDTH);
  return { x: Number(id % w), y: Number(id / w) };
}

/// Same splitmix32 used by the on-chain defaultColor — keeps the visual
/// canvas and the panel-displayed default color perfectly aligned.
export function defaultColor(id: bigint): number {
  let h = (Number(id) + 0x9e3779b9) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  const r = h & 0xff;
  const g = (h >>> 8) & 0xff;
  const b = (h >>> 16) & 0xff;
  return (r << 16) | (g << 8) | b;
}

export function rgbHex(color: number): string {
  return "#" + color.toString(16).padStart(6, "0");
}

export function hexToRgb(hex: string): number {
  const clean = hex.replace("#", "");
  return parseInt(clean, 16);
}
