"use client";
import {aiFetch,inDemo} from "@/lib/demo/client";

import {useBrand,paletteFor} from "./BrandKit";
import Reel from "./Reel";
import { useMemo, useEffect, useRef, useState } from "react";

const W = 1080;
const H = 1080;

type Palette = { bg: string; ink: string; sub: string; accent: string; accentInk: string; scrim: string };
const PALETTES: Record<string, Palette> = {
  Espresso: { bg: "#241a14", ink: "#f5ead9", sub: "rgba(245,234,217,0.72)", accent: "#f2a56b", accentInk: "#2a1a0e", scrim: "32,22,15" },
  Forest: { bg: "#12271d", ink: "#f2efe2", sub: "rgba(242,239,226,0.72)", accent: "#c4f0a5", accentInk: "#0d1f15", scrim: "14,29,22" },
  Berry: { bg: "#3a1220", ink: "#fbe9e4", sub: "rgba(251,233,228,0.72)", accent: "#f7b6a0", accentInk: "#2c0d15", scrim: "46,13,25" },
  Midnight: { bg: "#0d1117", ink: "#f2f4f8", sub: "rgba(242,244,248,0.72)", accent: "#a5b8ff", accentInk: "#0a0e14", scrim: "9,12,18" },
};

function wrapWords(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Fit text into maxLines, shrinking until it fits. Returns lines + font size + wasTruncated. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number, start: number, min: number, weight: string) {
  for (let size = start; size >= min; size -= 4) {
    ctx.font = weight + " " + size + "px Georgia, 'Times New Roman', serif";
    const lines = wrapWords(ctx, text, maxW);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) {
      return { lines, size, truncated: false };
    }
  }
  ctx.font = weight + " " + min + "px Georgia, 'Times New Roman', serif";
  const lines = wrapWords(ctx, text, maxW);
  const truncated = lines.length > maxLines;
  return { lines: lines.slice(0, maxLines), size: min, truncated };
}

/** Shrink a string to fit maxWidth, appending an ellipsis when truncated. */
function fitOneLine(ctx: CanvasRenderingContext2D, text: string, maxW: number): { text: string; truncated: boolean } {
  if (ctx.measureText(text).width <= maxW) return { text, truncated: false };
  let out = text;
  while (out.length > 1 && ctx.measureText(out + "…").width > maxW) {
    out = out.slice(0, -1);
  }
  return { text: out.trimEnd() + "…", truncated: true };
}

function drawSpark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i;
    const inner = i % 2 === 0 ? r * 0.28 : r * 0.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

function starburst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

export default function Poster({
  name,
  city,
  product,
  headline,
  cta,
  aiEnabled = false,
}: {
  name: string | null;
  city: string;
  product: string;
  headline: string;
  cta: string;
  aiEnabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [palette, setPalette] = useState<string>("Brand");
  const [layout, setLayout] = useState<"cover" | "gallery">("cover");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [overflow, setOverflow] = useState<string | null>(null);

  const brand = name && name.trim() ? name.trim() : "Local business";
  const kit=useBrand();
  const custom=kit&&palette==="Brand"?kit:undefined;
  const p=useMemo(()=>custom?paletteFor(custom):PALETTES[palette]||PALETTES.Espresso,[custom,palette]);

  useEffect(() => {
    const img = new Image();
    img.src = "/images/hero-neighborhood.png";
    img.decoding = "async";
    img.onload = () => setReady(true);
    img.onerror = () => setReady(false);
    return () => { img.onload = null; img.onerror = null; };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = W;
    canvas.height = H;
    const warns: string[] = [];
    let logo:HTMLImageElement|null=null;

    const coverImg = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    };

    const draw = (img: HTMLImageElement | null) => {
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);

      // ---- Masthead (shared) ----
      const mast = () => {
        const inset = 60;
        if(logo)ctx.drawImage(logo,inset-12,inset-22,78,78);
        else drawSpark(ctx, inset + 14, inset + 18, 15, p.accent);
        ctx.textBaseline = "alphabetic";
        // Brand on the left, constrained so it never runs into the city.
        ctx.font = "700 26px Inter, system-ui, sans-serif";
        const brandFit = fitOneLine(ctx, brand.toUpperCase(), W / 2 - inset - (logo?100:60));
        if (brandFit.truncated) warns.push("Business name was shortened to fit.");
        ctx.fillStyle = p.ink;
        ctx.fillText(brandFit.text, inset + (logo?80:42), inset + 27, W / 2 - inset - (logo?100:60));
        // City on the right, right-aligned within its own half.
        const cityText = (city || "LOCAL").toUpperCase();
        ctx.font = "600 22px Inter, system-ui, sans-serif";
        const cityFit = fitOneLine(ctx, cityText, W / 2 - inset - (logo?100:60));
        ctx.fillStyle = p.sub;
        ctx.textAlign = "right";
        ctx.fillText(cityFit.text, W - inset, inset + 27, W / 2 - inset - (logo?100:60));
        ctx.textAlign = "left";
        ctx.strokeStyle = p.sub;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(inset, inset + 48);
        ctx.lineTo(W - inset, inset + 48);
        ctx.stroke();
      };

      if (layout === "cover") {
        if (img) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, W, H);
          ctx.clip();
          coverImg(img, 0, 0, W, H);
          ctx.restore();
          // Graduated scrims: strong top & base, clear middle.
          const top = ctx.createLinearGradient(0, 0, 0, 400);
          top.addColorStop(0, "rgba(" + p.scrim + ",0.94)");
          top.addColorStop(1, "rgba(" + p.scrim + ",0)");
          ctx.fillStyle = top;
          ctx.fillRect(0, 0, W, 400);
          const base = ctx.createLinearGradient(0, H - 420, 0, H);
          base.addColorStop(0, "rgba(" + p.scrim + ",0)");
          base.addColorStop(1, "rgba(" + p.scrim + ",0.96)");
          ctx.fillStyle = base;
          ctx.fillRect(0, H - 420, W, 420);
        } else {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "rgba(" + p.scrim + ",0.6)");
          g.addColorStop(0.5, "rgba(" + p.scrim + ",0.1)");
          g.addColorStop(1, "rgba(" + p.scrim + ",0.9)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }
        mast();

        // Headline: upper third, 1-3 lines, dynamic size, own column.
        const text = headline.trim() || brand;
        const maxHeadW = W - 160;
        const fit = fitText(ctx, text, maxHeadW, 3, 96, 48, "700");
        if (fit.truncated) warns.push("Headline was trimmed — it's too long for the poster.");
        let y = 250;
        ctx.fillStyle = p.ink;
        for (const l of fit.lines) { ctx.fillText(l, 80, y, maxHeadW); y += fit.size * 1.16; }

        // Bottom band: CTA pill on the RIGHT, product on the LEFT.
        const ctaText = (cta.trim() || "Visit us").slice(0, 40);
        const prodRaw = product.trim();
        ctx.font = "700 38px Inter, system-ui, sans-serif";
        const cw = ctx.measureText(ctaText).width;
        const bandH = 96;
        const bandY = H - 150;
        const pillW = Math.min(cw + 130, 420);
        const pillX = W - 60 - pillW;
        // Product constrained to the space left of the pill (60px gutter each side).
        const prodMaxW = pillX - 96;
        if (prodRaw) {
          ctx.font = "600 40px Inter, system-ui, sans-serif";
          const prodFit = fitOneLine(ctx, prodRaw, prodMaxW);
          if (prodFit.truncated) warns.push("Product name was shortened — shorten it for a cleaner band.");
          ctx.fillStyle = p.ink;
          ctx.fillText(prodFit.text, 60, bandY + 60, prodMaxW);
        }
        // Pill on the right with its own text and arrow, all relative to pillX.
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.roundRect(pillX, bandY, pillW, bandH, bandH / 2);
        ctx.fill();
        ctx.fillStyle = p.accentInk;
        ctx.fillText(ctaText, pillX + 38, bandY + 62, pillW - 100);
        // Diagonal arrow inside the pill, right end.
        ctx.strokeStyle = p.accentInk;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        const ax = pillX + pillW - 52, ay = bandY + bandH / 2;
        ctx.beginPath();
        ctx.moveTo(ax - 12, ay + 12); ctx.lineTo(ax + 12, ay - 12);
        ctx.moveTo(ax - 2, ay - 12); ctx.lineTo(ax + 12, ay - 12); ctx.lineTo(ax + 12, ay + 2);
        ctx.stroke();
      } else {
        // ---- Gallery: solid bg, left type, arch photo right ----
        const ax = 600, aw = 400, ay = 120, ah = 820, r = aw / 2;
        if (img) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(ax, ay + ah);
          ctx.lineTo(ax, ay + r);
          ctx.arc(ax + r, ay + r, r, Math.PI, 0);
          ctx.lineTo(ax + aw, ay + ah);
          ctx.closePath();
          ctx.save();
          ctx.clip();
          coverImg(img, ax - 30, ay, aw + 60, ah);
          ctx.restore();
          // Fine contrasting outline.
          ctx.strokeStyle = p.accent;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.strokeStyle = p.sub;
          ctx.setLineDash([6, 8]);
          ctx.strokeRect(ax, ay + r, aw, ah - r);
          ctx.setLineDash([]);
        }
        // Starburst accents.
        starburst(ctx, ax - 36, ay + 40, 16, p.accent);
        starburst(ctx, ax + aw + 30, ay + ah - 90, 20, p.accent);
        starburst(ctx, ax + aw / 2, ay - 40, 12, p.sub);

        mast();

        // Left typography: everything stays left of the arch (max 480px col).
        const colW = 480;
        const text = headline.trim() || brand;
        const fit = fitText(ctx, text, colW, 4, 84, 44, "700");
        if (fit.truncated) warns.push("Headline was trimmed — it's too long for the poster.");
        let y = 300;
        ctx.fillStyle = p.ink;
        for (const l of fit.lines) { ctx.fillText(l, 80, y, colW); y += fit.size * 1.18; }

        const prodRaw = product.trim();
        if (prodRaw) {
          ctx.font = "600 34px Inter, system-ui, sans-serif";
          const pl = wrapWords(ctx, prodRaw, colW).slice(0, 2);
          if (wrapWords(ctx, prodRaw, colW).length > 2) warns.push("Product name was shortened — shorten it for a cleaner layout.");
          ctx.fillStyle = p.sub;
          let py = y + 24;
          for (const l of pl) { ctx.fillText(l, 80, py, colW); py += 46; }
        }

        const ctaText = (cta.trim() || "Visit us").slice(0, 30);
        ctx.font = "700 34px Inter, system-ui, sans-serif";
        const ctaFit = fitOneLine(ctx, ctaText, colW - 130);
        const cw = ctx.measureText(ctaFit.text).width;
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.roundRect(80, H - 190, cw + 110, 82, 41);
        ctx.fill();
        ctx.fillStyle = p.accentInk;
        ctx.fillText(ctaFit.text, 114, H - 136, colW - 130);
        ctx.strokeStyle = p.accentInk;
        ctx.lineWidth = 4;
        const axx = 80 + cw + 74, ayy = H - 149;
        ctx.beginPath();
        ctx.moveTo(axx - 10, ayy + 10); ctx.lineTo(axx + 10, ayy - 10);
        ctx.moveTo(axx - 1, ayy - 10); ctx.lineTo(axx + 10, ayy - 10); ctx.lineTo(axx + 10, ayy + 1);
        ctx.stroke();
      }

      setOverflow(warns.length > 0 ? warns.join(" ") : "");
    };

    let active=true;
    async function image(src?:string){
      if(!src)return null;
      const img=new Image();img.src=src;
      try{await img.decode();return img}catch{return null}
    }
    void Promise.all([image(photo||(ready?"/images/hero-neighborhood.png":"")),image(kit?.logo)]).then(([art,mark])=>{
      if(!active)return;
      logo=mark;
      draw(art);
    });
    return ()=>{active=false};
  }, [brand, city, product, headline, cta, photo, ready, palette, layout, p,kit?.logo]);

  async function generateAiImage() {
    if (aiBusy) return;
    setAiBusy(true);
    setAiNote(null);
    try {
      const res = await aiFetch("/api/campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", product: product.trim() || brand }),
      });
      if (res.status === 429) { setAiNote("Too many AI requests — try again in a minute."); return; }
      if(!res.ok&&inDemo()){setPhoto(null);setAiNote("Sample artwork · Live image unavailable. Edit your poster or upload a photo.");return}
      if (!res.ok) { setAiNote("AI image generation is unavailable right now — keeping current artwork."); return; }
      const data = (await res.json()) as { image?: unknown };
      if (typeof data.image === "string" && data.image.length > 100) {
        setPhoto("data:image/jpeg;base64," + data.image);
        setAiNote("AI image applied.");
      } else setAiNote("AI image was unreadable — keeping current artwork.");
    } catch {
      setAiNote("AI image request failed — keeping current artwork.");
    } finally {
      setAiBusy(false);
    }
  }

  function download(jpeg=false) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL(jpeg?"image/jpeg":"image/png",.93);
    a.download = brand.toLowerCase().replace(/[^a-z0-9]+/g, "-") + (jpeg?"-poster.jpg":"-poster.png");
    a.click();
  }

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setPhoto(null);
    reader.readAsDataURL(file);
  }

  return (
    <div className="po-root">
      <style>{`
        .po-root{display:grid;gap:12px;min-width:0}
        .po-canvas{width:100%;height:auto;display:block;border-radius:12px;background:#171310}
        .po-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
        .po-btn{border-radius:999px;padding:7px 14px;font-size:12.5px;font-weight:600;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d6dbe0}
        .po-btn-primary{background:#98f5cd;color:#07130d;border-color:transparent}
        .po-btn:disabled{opacity:.5;cursor:not-allowed}
        .po-swatches{display:flex;gap:6px;align-items:center}
        .po-swatch{width:26px;height:26px;border-radius:50%;cursor:pointer;border:2px solid transparent;padding:0}
        .po-swatch[aria-pressed="true"]{border-color:#98f5cd;box-shadow:0 0 0 2px rgba(152,245,205,.3)}
        .po-seg{display:inline-flex;gap:3px;padding:3px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
        .po-seg button{border:0;border-radius:999px;padding:5px 13px;font-size:12px;font-weight:600;background:transparent;color:#a7afb9;cursor:pointer}
        .po-seg button[aria-pressed="true"]{background:rgba(152,245,205,.16);color:#bdf5da}
        .po-note{min-height:15px;margin:0;font-size:11.5px;color:#8f98a2;overflow-wrap:anywhere}
        .po-warn{color:#f4c98f}
        @media(prefers-reduced-motion:reduce){.po-root *{transition:none!important}}
      `}</style>

      <canvas
        ref={canvasRef}
        className="po-canvas"
        aria-label={"Poster preview: " + (headline || brand)}
        role="img"
      />

      <div className="po-controls" role="group" aria-label="Poster style">
        <div className="po-seg" role="group" aria-label="Composition">
          {(["cover", "gallery"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={layout === l} onClick={() => setLayout(l)}>
              {l === "cover" ? "Cover" : "Gallery"}
            </button>
          ))}
        </div>
        <div className="po-swatches" role="group" aria-label="Colour palette">
          {kit&&<button type="button" className="po-btn" aria-pressed={!!custom} onClick={()=>setPalette("Brand")}>Brand colours</button>}
          {Object.keys(PALETTES).map((k) => (
            <button
              key={k}
              type="button"
              className="po-swatch"
              style={{ background: PALETTES[k].accent }}
              aria-pressed={palette === k||(!kit&&palette==="Brand"&&k==="Espresso")}
              aria-label={k + " palette"}
              title={k}
              onClick={() => setPalette(k as keyof typeof PALETTES)}
            />
          ))}
        </div>
        <button type="button" className="po-btn po-btn-primary" onClick={()=>download()}>
          Download PNG
        </button>
        <button type="button" className="po-btn" onClick={()=>download(true)}>
          Instagram JPEG
        </button>
        <label className="po-btn" style={{ cursor: "pointer" }}>
          Upload photo
          <input type="file" accept="image/*" onChange={onPhoto} style={{ display: "none" }} />
        </label>
        {aiEnabled && (
          <button
            type="button"
            className="po-btn"
            onClick={generateAiImage}
            disabled={aiBusy}
            title="Sends the product name and business category to Cloudflare AI to generate poster art"
          >
            {aiBusy ? "Generating…" : "Generate AI image"}
          </button>
        )}
        {photo && (
          <button type="button" className="po-btn" onClick={() => setPhoto(null)}>
            Use default art
          </button>
        )}
      </div>
      <Reel key={p.bg+p.accent+(kit?.logo||"")} logo={kit?.logo} base={custom?.base} ink={p.ink} brand={brand} city={city ?? ""} headline={headline} cta={cta} product={product} photo={photo} accent={p.accent}/>
      <p className={"po-note" + (overflow ? " po-warn" : "")} aria-live="polite">
        {overflow ? overflow : aiNote ?? ""}
      </p>
    </div>
  );
}
