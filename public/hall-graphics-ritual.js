/* Presentation-only bridge between the existing Hall score and native Canvas2D. */
import "./breakthrough-palettes.js";
import { HALL_GRAPHIC_FRAMES, drawHallBreakthroughGraphics, hallDantianPhases, hallGraphicsLayerActive } from "./hall-breakthrough-graphics.js?v=hall-divine-polish-1";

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
  // Existing canvases can be reused across attempts. Clear any old paint
  // once, then keep track of whether an idle layer actually needs a clear.
  return context ? {surface,canvas,context,dirty:true} : null;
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
  const veil=frontSurface.previousElementSibling;
  const dimmer=veil?.matches(".hall-rite-dim")?veil:null;
  let priorDim=-1;
  function shadeRoom(value) {
    if (!dimmer) return;
    const opacity=Math.round(value*1000)/1000;
    if (opacity===priorDim) return;
    priorDim=opacity;
    dimmer.style.opacity=String(opacity);
  }
  function destroy() {
    if (dimmer) dimmer.style.removeProperty("opacity");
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
      const artwork={...sample,durationMs:timing.durationMs};
      const phases=hallDantianPhases(artwork), {promoted}=phases;
      let registration;
      for (const [index,target] of surfaces.entries()) {
        const {canvas,context} = target, foreground=index===1;
        if (context.isContextLost?.()) throw Error("Hall graphics surface lost");
        if (!hallGraphicsLayerActive(phases,foreground)) {
          if (target.dirty) { clearLayer(target); target.dirty=false; }
          continue;
        }
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return false;
        if(!registration){
          // Refit only a real paint. Measuring the live DOM still handles
          // resize/DPR changes and asynchronously selected fallback art.
          const pin=origin.getBoundingClientRect(), body=figure.getBoundingClientRect();
          const style=window.getComputedStyle(figure);
          const hem=parseFloat(style.getPropertyValue("--hall-hem")) / 100;
          const face=["left","top","right","bottom"]
            .map(side=>parseFloat(style.getPropertyValue("--hall-face-"+side))/100);
          registration={pin,body,face,floor:body.top+body.height*(Number.isFinite(hem)?hem:.96)};
        }
        const {pin,body,floor,face:[faceLeft,faceTop,faceRight,faceBottom]}=registration;
        const registeredFace=faceRight>faceLeft&&faceBottom>faceTop;
        const scale = Math.min(window.devicePixelRatio || 1,1.4,
          Math.sqrt(520000 / (bounds.width * bounds.height)),1150 / Math.max(bounds.width,bounds.height));
        const width = Math.max(1,Math.floor(bounds.width * scale)), height = Math.max(1,Math.floor(bounds.height * scale));
        const resized=canvas.width!==width||canvas.height!==height;
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        // Resizing a canvas already clears its bitmap and restores identity.
        if (resized) target.dirty=false;
        // Face registration belongs to the current seated painting; refit
        // it on a resize or when a failed image selects a fallback.
        const sx = width / bounds.width, sy = height / bounds.height;
        const faceBounds = foreground && registeredFace ? {
          x:(body.left+body.width*faceLeft-bounds.left)*sx,
          y:(body.top+body.height*faceTop-bounds.top)*sy,
          width:body.width*(faceRight-faceLeft)*sx,
          height:body.height*(faceBottom-faceTop)*sy
        } : undefined;
        context.save();
        try {
          if(target.dirty)clearLayer(target);
          drawHallBreakthroughGraphics(context,{
            ...artwork, phases, layer:foreground ? "front" : "rear",
            x:(pin.left-bounds.left)*sx, y:(pin.top-bounds.top)*sy,
            floorY:(floor-bounds.top)*sy, faceBounds,
            radius:Math.min(width*.48,height*.35), realm:sourcePalette, targetRealm:targetPalette
          });
          target.dirty=true;
        } finally { context.restore(); }
      }
      shadeRoom(phases.dim);
      // Publish the same frame to both layers, including the idle one, only
      // after the live registration reads so dataset writes cannot reflow it.
      for(const {surface} of surfaces){
        surface.dataset.hallGraphicFrame = String(sample.frame);
        surface.dataset.hallGraphicRevealed = String(sample.revealed);
        surface.dataset.hallGraphicPromoted = String(promoted);
      }
      return true;
    },
    destroy
  };
}
