"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import { createRevealOrder, revealTarget } from "@/lib/game/reveal";
import VictoryMessage from "./VictoryMessage";

const REVEAL_MS = 1000;
// Longest wait for both pictures before giving up and swapping at once
const REVEAL_LOAD_TIMEOUT_MS = 1500;

interface GameImageProps {
  src: string;
  isVictory: boolean;
  compliment: string;
  onVictoryClick: () => void;
  // Reveal the next picture pixel by pixel instead of swapping it in
  revealNext: boolean;
  // Blocks across the pixelated picture, or null to show it sharp
  pixelBlocks: number | null;
  // Tap on the pixelated picture to sharpen it
  onSharpen: () => void;
}

// Draw `img` onto `ctx` (sized to the picture) as blocks × blocks squares
function drawPixelated(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  blocks: number,
  width: number,
  height: number
): void {
  const small = document.createElement("canvas");
  small.width = blocks;
  small.height = Math.max(1, Math.round((blocks * height) / width));
  small.getContext("2d")?.drawImage(img, 0, 0, small.width, small.height);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(small, 0, 0, width, height);
}

// Load a picture so its pixels can be read from a canvas (needs CORS headers)
function loadReadableImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  return Promise.race([
    img.decode().then(() => img),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Image load timed out")), REVEAL_LOAD_TIMEOUT_MS)
    ),
  ]);
}

const GameImage = forwardRef<HTMLImageElement, GameImageProps>(
  function GameImage(
    { src, isVictory, compliment, onVictoryClick, revealNext, pixelBlocks, onSharpen },
    ref
  ) {
    const [spinning, setSpinning] = useState(false);
    const [spun, setSpun] = useState(false);
    // Picture the <img> shows; lags `src` while the reveal is being set up
    const [shownSrc, setShownSrc] = useState(src);
    const [revealing, setRevealing] = useState(false);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const shownSrcRef = useRef(src);
    const revealNextRef = useRef(revealNext);
    revealNextRef.current = revealNext;
    const pixelCanvasRef = useRef<HTMLCanvasElement | null>(null);
    // The pixelation belongs to `src`; while the old picture is still shown
    // (before a reveal starts) it stays sharp
    const blocks = shownSrc === src ? pixelBlocks : null;
    const blocksRef = useRef(pixelBlocks);
    blocksRef.current = pixelBlocks;
    // Picture and level the pixel canvas holds, so the <img> under it is
    // hidden only once the canvas covers it with the right picture
    const [pixelDrawn, setPixelDrawn] = useState<{ src: string; blocks: number } | null>(null);
    const pixelReady = blocks !== null && pixelDrawn?.src === shownSrc && pixelDrawn.blocks === blocks;

    // Draw the pixelated picture from the loaded <img>; reading its pixels
    // isn't needed, so this works without CORS headers
    const drawPixelCanvas = () => {
      const img = imgRef.current;
      const canvas = pixelCanvasRef.current;
      const want = shownSrcRef.current === src ? blocksRef.current : null;
      if (!img || !canvas || want === null) return;
      if (!img.complete || img.naturalWidth === 0 || img.getAttribute("src") !== shownSrcRef.current) return;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawPixelated(ctx, img, want, canvas.width, canvas.height);
      setPixelDrawn({ src: shownSrcRef.current, blocks: want });
    };

    useEffect(drawPixelCanvas, [shownSrc, src, blocks]);

    // Combine refs
    const setRefs = (el: HTMLImageElement | null) => {
      imgRef.current = el;
      if (typeof ref === "function") {
        ref(el);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLImageElement | null>).current = el;
      }
    };

    useEffect(() => {
      if (isVictory) {
        setSpinning(true);
        const timer = setTimeout(() => {
          setSpinning(false);
          setSpun(true);
        }, 2000);
        return () => clearTimeout(timer);
      } else {
        setSpinning(false);
        setSpun(false);
      }
    }, [isVictory]);

    // A new picture: reveal it over the old one, or swap it in at once
    useEffect(() => {
      const from = shownSrcRef.current;
      if (src === from) return;

      let cancelled = false;
      let frame = 0;
      const show = (url: string) => {
        shownSrcRef.current = url;
        setShownSrc(url);
      };
      const swap = () => {
        setRevealing(false);
        show(src);
      };

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!revealNextRef.current || reducedMotion) {
        swap();
        return;
      }

      Promise.all([loadReadableImage(from), loadReadableImage(src)])
        .then(([oldImg, newImg]) => {
          const canvas = canvasRef.current;
          if (cancelled || !canvas) return;
          const width = newImg.naturalWidth;
          const height = newImg.naturalHeight;
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx || width === 0 || height === 0) return swap();

          // Throws a SecurityError if the pictures lack CORS headers. The new
          // picture is revealed as it will be shown: pixelated if it starts so
          const startBlocks = blocksRef.current;
          if (startBlocks !== null) {
            drawPixelated(ctx, newImg, startBlocks, width, height);
          } else {
            ctx.drawImage(newImg, 0, 0, width, height);
          }
          const next = new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer);
          ctx.drawImage(oldImg, 0, 0, width, height);
          const shown = ctx.getImageData(0, 0, width, height);
          const shownPx = new Uint32Array(shown.data.buffer);

          // Canvas now covers the <img> with the old picture, so switch it underneath
          setRevealing(true);
          show(src);

          const total = width * height;
          const order = createRevealOrder(
            width,
            height,
            Math.floor(Math.random() * total),
            Math.random
          );
          let done = 0;
          let startedAt: number | null = null;
          const tick = (now: number) => {
            if (cancelled) return;
            startedAt ??= now;
            const target = revealTarget(total, now - startedAt, REVEAL_MS);
            for (; done < target; done++) {
              const p = order.next();
              shownPx[p] = next[p]!;
            }
            ctx.putImageData(shown, 0, 0);
            if (done < total) {
              frame = requestAnimationFrame(tick);
            } else {
              setRevealing(false);
            }
          };
          frame = requestAnimationFrame(tick);
        })
        .catch((error) => {
          console.error("Picture reveal failed, swapping instead:", error);
          if (!cancelled) swap();
        });

      return () => {
        cancelled = true;
        cancelAnimationFrame(frame);
        setRevealing(false);
      };
    }, [src]);

    return (
      <div id="image-container" style={{ overflow: spinning ? "visible" : "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={setRefs}
          id="game-image"
          src={shownSrc}
          alt="Scramble Clue"
          style={{
            transition: spinning ? "transform 2s" : "none",
            transform: spinning ? "rotate(360deg)" : "none",
            // Hidden under the pixel canvas so the sharp picture never shows
            // through; opacity keeps its size and its clicks
            opacity: blocks !== null ? 0 : 1,
          }}
          onLoad={drawPixelCanvas}
          onClick={spun ? onVictoryClick : blocks !== null ? onSharpen : undefined}
        />
        <canvas
          ref={pixelCanvasRef}
          id="pixel-canvas"
          aria-hidden="true"
          style={{ display: pixelReady ? "block" : "none" }}
        />
        {pixelReady && !isVictory && (
          <button id="sharpen-button" type="button" onClick={onSharpen}>
            Tap to sharpen · −1 point
          </button>
        )}
        <canvas
          ref={canvasRef}
          id="reveal-canvas"
          aria-hidden="true"
          style={{ display: revealing ? "block" : "none" }}
        />
        {isVictory && spun && (
          <VictoryMessage
            compliment={compliment}
            visible={true}
            onClick={onVictoryClick}
          />
        )}
      </div>
    );
  }
);

export default GameImage;
