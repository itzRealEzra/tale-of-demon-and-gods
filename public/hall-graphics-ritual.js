/* Presentation-only bridge between the existing Hall score and native Canvas2D. */
import "./breakthrough-palettes.js";
import { HALL_GRAPHIC_FRAMES, drawHallBreakthroughGraphics, hallDantianPhases } from "./hall-breakthrough-graphics.js?v=hall-front-stream-3";

const clamp = (value, min, max) => Math.min(max,Math.max(min,value));

export function hallGraphicFrame(progress,timing) {
  const t = clamp(progress,0,1), last = HALL_GRAPHIC_FRAMES - 1;
  const revealFrame = Math.round(timing.revealAt * last), revealed = t >= timing.revealAt;
  const sampled = Math.floor(t * last);
  return {
    frame: revealed ? Math.max(revealFrame,sampled) : Math.min(revealFrame-1,sampled),
    revealFrame, revealed,
    kind: revealed ? timing.kind : timing.major ? "major" : "minor"
  };
}

export function hallGraphicOutcomeVisible(progress,timing){
  const sample=hallGraphicFrame(progress,timing);
  return sample.revealed&&(timing.kind==="failure"||hallDantianPhases(sample).resolved);
}

// Measure sound from exactly the frame the player just saw.
export function hallGraphicIntakeLevel(progress,timing) {
  const sample = hallGraphicFrame(progress,timing);
  const {intake,feed} = hallDantianPhases({...sample,durationMs:timing.durationMs});
  return .38*intake + .62*(feed ?? 0);
}

export function createHallGraphicClock(timing) {
  let elapsed = 0, lastTime = null, previousSlot = -1, previousReveal = false, finished = false;
  return {
    step(now) {
      if (Number.isFinite(now)) {
        if (lastTime === null) lastTime = now;
        else if (now >= lastTime) {
          elapsed = Math.min(timing.durationMs,elapsed + now - lastTime);
          lastTime = now;
        }
      }
      // The terminal sample owns teardown; it can share the preceding paint slot.
      if (elapsed >= timing.durationMs) {
        if (finished) return null;
        finished = true;
        return 1;
      }
      const t = elapsed / timing.durationMs, slot = Math.floor(elapsed * timing.frameRate / 1000);
      const revealed = t >= timing.revealAt;
      if (slot === previousSlot && revealed === previousReveal) return null;
      previousSlot = slot;
      previousReveal = revealed;
      return t;
    },
    pause() { lastTime = null; }
  };
}

function layer(surface) {
  const canvas = surface?.querySelector("canvas");
  const context = canvas?.getContext("2d");
  return context ? {surface,canvas,context} : null;
}
function clearLayer({canvas,context}) {
  context.setTransform(1,0,0,1,0,0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.clearRect(0,0,canvas.width,canvas.height);
}
export function mountHallGraphics(rearSurface,frontSurface,origin,timing) {
  const rear = layer(rearSurface), front = layer(frontSurface);
  const figure = origin?.closest(".hall-figure");
  if (!rear || !front || !origin || !figure) return null;
  const surfaces = [rear,front], window = origin.ownerDocument.defaultView;
  const realms = globalThis.BreakthroughPalettes?.transition(timing.fromRealm,timing.toRealm,timing.kind,timing.success);
  const sourcePalette = realms?.source?.id, targetPalette = realms?.target?.id;
  // During the rite only the painted pearl should appear, and only after
  // the distant ink arrives. Preserve the origin and the resting renderer.
  const restingPearl = origin.querySelector?.(".hall-dantian");
  const oldVisibility = restingPearl?.style.getPropertyValue("visibility");
  const oldPriority = restingPearl?.style.getPropertyPriority("visibility");
  restingPearl?.style.setProperty("visibility","hidden");
  function destroy() {
    if (restingPearl) {
      if (oldVisibility) restingPearl.style.setProperty("visibility",oldVisibility,oldPriority);
      else restingPearl.style.removeProperty("visibility");
    }
    for (const target of surfaces) {
      target.surface.hidden = true;
      delete target.surface.dataset.hallGraphicFrame;
      delete target.surface.dataset.hallGraphicRevealed;
      delete target.surface.dataset.hallGraphicPromoted;
      try { clearLayer(target); } catch { /* A lost renderer is already hidden. */ }
    }
  }
  rear.surface.hidden = front.surface.hidden = false;
  return {
    paint(progress) {
      const sample = hallGraphicFrame(progress,timing);
      const pin = origin.getBoundingClientRect(), body = figure.getBoundingClientRect();
      const style = window.getComputedStyle(figure);
      const hem = parseFloat(style.getPropertyValue("--hall-hem")) / 100;
      const [faceLeft,faceTop,faceRight,faceBottom] = ["left","top","right","bottom"]
        .map(side=>parseFloat(style.getPropertyValue("--hall-face-"+side))/100);
      const registeredFace = faceRight > faceLeft && faceBottom > faceTop;
      const floor = body.top + body.height * (Number.isFinite(hem) ? hem : .96);
      const artwork={...sample,durationMs:timing.durationMs};
      const {promoted}=hallDantianPhases(artwork);
      for (const [index,target] of surfaces.entries()) {
        const {surface,canvas,context} = target;
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return false;
        if (context.isContextLost?.()) throw Error("Hall graphics surface lost");
        const scale = Math.min(window.devicePixelRatio || 1,1.4,
          Math.sqrt(520000 / (bounds.width * bounds.height)),1150 / Math.max(bounds.width,bounds.height));
        const width = Math.max(1,Math.floor(bounds.width * scale)), height = Math.max(1,Math.floor(bounds.height * scale));
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        // Face registration belongs to the current seated painting; refit
        // it on a resize or when a failed image selects a fallback.
        const sx = width / bounds.width, sy = height / bounds.height;
        const faceBounds = index === 1 && registeredFace ? {
          x:(body.left+body.width*faceLeft-bounds.left)*sx,
          y:(body.top+body.height*faceTop-bounds.top)*sy,
          width:body.width*(faceRight-faceLeft)*sx,
          height:body.height*(faceBottom-faceTop)*sy
        } : undefined;
        context.save();
        try {
          clearLayer(target);
          drawHallBreakthroughGraphics(context,{
            ...artwork, layer:index === 0 ? "rear" : "front",
            x:(pin.left-bounds.left)*sx, y:(pin.top-bounds.top)*sy,
            floorY:(floor-bounds.top)*sy, faceBounds,
            radius:Math.min(width*.48,height*.35), realm:sourcePalette, targetRealm:targetPalette
          });
        } finally { context.restore(); }
        surface.dataset.hallGraphicFrame = String(sample.frame);
        surface.dataset.hallGraphicRevealed = String(sample.revealed);
        surface.dataset.hallGraphicPromoted = String(promoted);
      }
      return true;
    },
    destroy
  };
}
