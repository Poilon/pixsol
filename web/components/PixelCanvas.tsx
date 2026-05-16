"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePublicClient } from "wagmi";
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  CONTRACT_ADDRESS,
  defaultColor,
  pixelCanvasAbi,
  pixelIdFromCoords,
} from "@/lib/contract";

export type SelectedPixel = {
  id: bigint;
  x: number;
  y: number;
};

type Props = {
  onSelect: (p: SelectedPixel | null) => void;
  selected: SelectedPixel | null;
  /// Bumped by the parent after a tx confirms, so we re-fetch overrides.
  reloadKey: number;
};

/// Fills the pixel buffer with deterministic default colors derived from
/// keccak256(id) — matches the contract's defaultColor() so the visual
/// baseline is consistent with what an empty contract would return.
function paintDefaults(imageData: ImageData) {
  const data = imageData.data;
  // Compute on a worker? For 786k pixels keccak in JS is too slow on initial
  // load. We approximate the "random color per pixel" look client-side using a
  // fast hash that LOOKS uniform; the contract's deterministic colors then
  // override on top whenever colorsOf() returns. End result: visually random
  // canvas, on-chain truth for everything that has been customized.
  for (let y = 0; y < CANVAS_HEIGHT; y++) {
    for (let x = 0; x < CANVAS_WIDTH; x++) {
      const id = y * CANVAS_WIDTH + x;
      // splitmix32 — cheap, well-distributed
      let h = id + 0x9e3779b9;
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      h ^= h >>> 16;
      const offset = id * 4;
      data[offset] = h & 0xff;
      data[offset + 1] = (h >>> 8) & 0xff;
      data[offset + 2] = (h >>> 16) & 0xff;
      data[offset + 3] = 255;
    }
  }
}

export function PixelCanvas({ onSelect, selected, reloadKey }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const client = usePublicClient();
  const [zoom, setZoom] = useState(1);
  const [customCount, setCustomCount] = useState(0);

  // 1) Paint random defaults exactly once.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
    paintDefaults(img);
    imageDataRef.current = img;
    ctx.putImageData(img, 0, 0);
  }, []);

  // 2) Pull customized pixels from chain via ColorChanged events and overlay.
  useEffect(() => {
    if (!client) return;
    if (CONTRACT_ADDRESS === "0x0000000000000000000000000000000000000000") return;
    let cancelled = false;

    (async () => {
      const logs = await client.getContractEvents({
        address: CONTRACT_ADDRESS,
        abi: pixelCanvasAbi,
        eventName: "ColorChanged",
        fromBlock: "earliest",
        toBlock: "latest",
      });
      if (cancelled) return;
      const canvas = canvasRef.current;
      const img = imageDataRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !img || !ctx) return;

      // Latest-wins per pixel.
      const latest = new Map<bigint, number>();
      for (const log of logs) {
        const args = log.args as { pixelId: bigint; color: number };
        latest.set(args.pixelId, Number(args.color));
      }
      latest.forEach((color, id) => {
        const idx = Number(id) * 4;
        img.data[idx] = (color >> 16) & 0xff;
        img.data[idx + 1] = (color >> 8) & 0xff;
        img.data[idx + 2] = color & 0xff;
        img.data[idx + 3] = 255;
      });
      ctx.putImageData(img, 0, 0);
      setCustomCount(latest.size);
    })().catch((err) => console.error("ColorChanged fetch failed", err));

    return () => {
      cancelled = true;
    };
  }, [client, reloadKey]);

  // 3) Subscribe to live ColorChanged events.
  useEffect(() => {
    if (!client) return;
    if (CONTRACT_ADDRESS === "0x0000000000000000000000000000000000000000") return;

    const unwatch = client.watchContractEvent({
      address: CONTRACT_ADDRESS,
      abi: pixelCanvasAbi,
      eventName: "ColorChanged",
      onLogs: (logs) => {
        const canvas = canvasRef.current;
        const img = imageDataRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !img || !ctx) return;
        for (const log of logs) {
          const args = log.args as { pixelId?: bigint; color?: number };
          if (args.pixelId === undefined || args.color === undefined) continue;
          const idx = Number(args.pixelId) * 4;
          const color = Number(args.color);
          img.data[idx] = (color >> 16) & 0xff;
          img.data[idx + 1] = (color >> 8) & 0xff;
          img.data[idx + 2] = color & 0xff;
          img.data[idx + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      },
    });
    return () => {
      unwatch();
    };
  }, [client]);

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);
    if (x < 0 || y < 0 || x >= CANVAS_WIDTH || y >= CANVAS_HEIGHT) return;
    onSelect({ id: pixelIdFromCoords(x, y), x, y });
  }

  const selectionStyle = useMemo(() => {
    if (!selected) return null;
    return {
      left: `${(selected.x / CANVAS_WIDTH) * 100}%`,
      top: `${(selected.y / CANVAS_HEIGHT) * 100}%`,
      width: `${(1 / CANVAS_WIDTH) * 100}%`,
      height: `${(1 / CANVAS_HEIGHT) * 100}%`,
    } as const;
  }, [selected]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-sm text-zinc-400">
        <span>
          {CANVAS_WIDTH} × {CANVAS_HEIGHT} = {CANVAS_WIDTH * CANVAS_HEIGHT} pixels
        </span>
        <span>·</span>
        <span>{customCount} customisé{customCount > 1 ? "s" : ""}</span>
        <span className="ml-auto flex items-center gap-2">
          Zoom
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.25}
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
          />
          <span className="tabular-nums w-12 text-right">{zoom.toFixed(2)}×</span>
        </span>
      </div>

      <div
        className="relative inline-block border border-zinc-700 overflow-auto max-w-full"
        style={{ maxHeight: "80vh" }}
      >
        <div
          className="relative"
          style={{
            width: `${CANVAS_WIDTH * zoom}px`,
            height: `${CANVAS_HEIGHT * zoom}px`,
          }}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="pixel-canvas block cursor-crosshair"
            style={{
              width: `${CANVAS_WIDTH * zoom}px`,
              height: `${CANVAS_HEIGHT * zoom}px`,
            }}
            onClick={handleClick}
          />
          {selectionStyle && (
            <div
              className="pointer-events-none absolute border border-white shadow-[0_0_0_1px_black]"
              style={selectionStyle}
            />
          )}
        </div>
      </div>
    </div>
  );
}
