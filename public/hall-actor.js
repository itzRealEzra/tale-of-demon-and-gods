// Presentation only: a transparent textured Three.js plane over the native
// seated illustration. The DOM image owns art, layout, alt text and fallback.
import {
  LinearFilter, Mesh, MeshBasicMaterial, NoToneMapping, OrthographicCamera,
  PlaneGeometry, Scene, SRGBColorSpace, Texture, Vector2, WebGLRenderer
} from "./vendor/three/three.module.min.js";

const FRAME_MS = 1000 / 24;
const MAX_DPR = 1.5;
const MAX_PIXELS = 310000;
const KEY = "ink-hall-anchored-plane-1";
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const asAnchor = (value, fallback) =>
  Number.isFinite(value) ? clamp(value, .02, .98) : fallback;

const VERTEX_UNIFORMS = [
  "uniform vec2 inkWaist;",
  "uniform float inkAge;",
  "uniform float inkBreath;",
  "uniform float inkAttention;",
  "uniform float inkRecoil;",
  "uniform float inkSeated;"
].join("\n");

// Positions are native source UVs (converted to top-origin coordinates).
// The dead zone is wider than a grid diagonal, so neighboring triangles
// cannot drag even an anchor that lies between exact mesh vertices.
const VERTEX_MOTION = [
  "vec2 inkPoint = vec2(uv.x, 1.0 - uv.y);",
  "vec2 relative = inkPoint - inkWaist;",
  "float distanceFromWaist = length(relative * vec2(1.0, 1.08));",
  "float pin = smoothstep(0.078, 0.19, distanceFromWaist);",
  "float openIn = smoothstep(0.035, 0.38, inkAge);",

  // Keep the face and neck stable. Only the farther hair tips have sway.
  "float outer = smoothstep(0.17, 0.35, abs(relative.x));",
  "float hair = smoothstep(0.323, 0.46, inkPoint.y)",
  "  * (1.0 - smoothstep(0.59, 0.68, inkPoint.y)) * outer;",
  "float upper = smoothstep(0.375, 0.485, inkPoint.y)",
  "  * (1.0 - smoothstep(inkWaist.y-0.092, inkWaist.y+0.035, inkPoint.y));",
  "float chest = upper * (1.0 - smoothstep(0.24, 0.44, abs(relative.x)));",

  // Cloth follows wider, softer arcs than the chest. The spread sleeves
  // move independently; the bottom hem and painted contact never move.
  "float seatedSleeve = smoothstep(0.49, 0.61, inkPoint.y)",
  "  * (1.0 - smoothstep(0.83, 0.937, inkPoint.y));",
  "float standingSleeve = smoothstep(0.425, 0.55, inkPoint.y)",
  "  * (1.0 - smoothstep(0.73, 0.855, inkPoint.y));",
  "float sleeve = mix(standingSleeve, seatedSleeve, inkSeated)",
  "  * smoothstep(0.135, 0.365, abs(relative.x));",
  "float side = smoothstep(-0.055, 0.055, relative.x) * 2.0 - 1.0;",
  "float drape = sin(inkAge * 1.37 + inkPoint.y * 3.31 + side * 0.8);",
  "float trailing = sin(inkAge * 1.09 + inkPoint.y * 4.8 + side * 0.91);",
  "float lift = inkBreath * (0.007 + 0.008 * inkAttention);",
  "float xShift = chest * relative.x * (inkBreath * (0.019 + 0.019 * inkAttention) - 0.012 * inkRecoil);",
  "xShift += hair * (trailing * (0.0066 + 0.0021 * inkAttention) + side * 0.0035 * inkRecoil);",
  "xShift += sleeve * (drape * (0.0083 + 0.0040 * inkAttention) + side * 0.0081 * inkRecoil);",
  "float yShift = chest * (lift - 0.014 * inkRecoil);",
  "yShift += sleeve * (0.0037 * drape + 0.0037 * inkBreath * inkAttention - 0.0051 * inkRecoil);",
  "yShift += hair * 0.0014 * trailing;",
  "transformed.xy += vec2(xShift, yShift) * pin * openIn;"
].join("\n");

function materialFor(texture, uniforms, shaderFailed) {
  const material = new MeshBasicMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false,
    toneMapped: false
  });
  material.onBeforeCompile = shader => {
    const source = shader.vertexShader;
    if (!source.includes("#include <common>") || !source.includes("#include <begin_vertex>")) {
      shaderFailed();
      return;
    }
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = source
      .replace("#include <common>", "#include <common>\n" + VERTEX_UNIFORMS)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERTEX_MOTION);
  };
  material.customProgramCacheKey = () => KEY;
  return material;
}

export function mountHallActor({image, host, x = .5, y = .70, mode = "seated", onMode} = {}) {
  if (!image?.ownerDocument || !host?.ownerDocument || image.ownerDocument !== host.ownerDocument)
    return {sync() {}, destroy() {}, metrics: () => ({mode:"static",frames:0})};

  const doc = image.ownerDocument, view = doc.defaultView;
  const media = view?.matchMedia?.("(prefers-reduced-motion: reduce)");
  const source = image.getAttribute("src");
  const state = {active:false, cultivating:false, reduced:false, breakthrough:""};
  const uniforms = {
    inkWaist:{value:new Vector2(asAnchor(x,.5),asAnchor(y,.70))},
    inkAge:{value:0}, inkBreath:{value:0}, inkAttention:{value:0},
    inkRecoil:{value:0}, inkSeated:{value:mode === "standing" ? 0 : 1}
  };
  let graphics, observer, pending = null, destroyed = false, permanentFailure = false;
  let actorMode = "", lastTick = null, paintedAt = -1e6, age = 0, phase = 0, attention = 0;
  let recoilAge = Infinity, recoilForce = 0, frames = 0, dirty = true, waitingForSize = false;

  function report(next) {
    if (next === actorMode) return;
    actorMode = next;
    host.dataset.actorMode = next;
    if (typeof onMode === "function") {
      try { onMode(next); } catch { /* presentation observers do not own the renderer */ }
    }
  }
  function stopClock() {
    if (pending !== null) view.cancelAnimationFrame(pending);
    pending = null;
    lastTick = null;
  }
  function releaseGraphics() {
    const g = graphics;
    graphics = null;
    if (!g) return;
    g.canvas.removeEventListener("webglcontextlost", contextLost);
    g.canvas.remove();
    for (const item of [g.texture,g.mesh?.geometry,g.mesh?.material,g.renderer]) {
      try { item?.dispose(); } catch { /* fallback remains available */ }
    }
    if (!g.context.isContextLost()) {
      try {
        if (g.renderer) g.renderer.forceContextLoss();
        else g.context.getExtension("WEBGL_lose_context")?.loseContext();
      } catch { /* browser owns the context */ }
    }
  }
  function fail() {
    permanentFailure = true;
    stopClock();
    report("static");
    releaseGraphics();
  }
  function contextLost(event) {
    event.preventDefault();
    fail();
  }
  function enabled() {
    return Boolean(view && !destroyed && !permanentFailure && state.active && !state.reduced
      && !media?.matches && !doc.hidden && host.isConnected && image.isConnected);
  }
  function acceptedSource() {
    return image.getAttribute("src") === source
      && (!graphics || graphics.imageSrc === (image.currentSrc || image.src));
  }

  function create() {
    if (!image.complete || !image.naturalWidth || !image.naturalHeight || !acceptedSource())
      return false;
    const canvas = doc.createElement("canvas");
    canvas.className = "hall-actor-canvas";
    canvas.setAttribute("aria-hidden","true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
    const attributes = {alpha:true, antialias:false, depth:false, stencil:false,
      premultipliedAlpha:true, preserveDrawingBuffer:false, powerPreference:"low-power"};
    let context;
    try { context = canvas.getContext("webgl2",attributes); } catch { /* DOM fallback */ }
    if (!context) { fail(); return false; }
    const g = graphics = {canvas, context, imageSrc:image.currentSrc || image.src, shaderFailed:false};
    try {
      canvas.addEventListener("webglcontextlost",contextLost,false);
      const renderer = g.renderer = new WebGLRenderer({canvas,context,...attributes});
      renderer.toneMapping = NoToneMapping;
      renderer.outputColorSpace = SRGBColorSpace;
      renderer.setClearColor(0x000000,0);
      if (renderer.debug) renderer.debug.onShaderError = () => {g.shaderFailed=true;};
      const texture = g.texture = new Texture(image);
      texture.colorSpace = SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = texture.magFilter = LinearFilter;
      texture.needsUpdate = true;
      // The grid stays local to a single source; no second actor or scene canvas.
      const geometry = new PlaneGeometry(1,1,26,30);
      const ink = materialFor(texture,uniforms,()=>{g.shaderFailed=true;});
      const mesh = g.mesh = new Mesh(geometry,ink);
      mesh.frustumCulled = false;
      g.scene = new Scene();
      g.scene.add(mesh);
      g.camera = new OrthographicCamera(-.5,.5,.5,-.5,.1,3);
      g.camera.position.z = 1;
      host.append(canvas);
      dirty = true;
      waitingForSize = false;
      return true;
    } catch {
      fail();
      return false;
    }
  }

  function sizeSurface(g) {
    const deviceRatio = view.devicePixelRatio || 1;
    if (g.cssWidth && g.cssHeight && !dirty && g.deviceRatio === deviceRatio) return true;
    const {width:w,height:h} = host.getBoundingClientRect();
    if (!w || !h) return false;
    g.cssWidth = w;
    g.cssHeight = h;
    g.deviceRatio = deviceRatio;
    const dpr = Math.min(MAX_DPR,deviceRatio,Math.sqrt(MAX_PIXELS/(w*h)));
    const bw = Math.max(1,Math.floor(w*dpr)), bh = Math.max(1,Math.floor(h*dpr));
    if (g.canvas.width !== bw || g.canvas.height !== bh) g.renderer.setSize(bw,bh,false);
    // Match the real raster box first: fitted paint size and object-position
    // belong to the existing DOM image, not the actor's animation.
    const style = view.getComputedStyle(image);
    const fitX = w / image.naturalWidth, fitY = h / image.naturalHeight;
    const fit = style.objectFit === "cover" ? Math.max(fitX,fitY)
      : style.objectFit === "scale-down" ? Math.min(1,fitX,fitY)
      : style.objectFit === "none" ? 1 : Math.min(fitX,fitY);
    const drawnW = style.objectFit === "fill" ? w : image.naturalWidth*fit;
    const drawnH = style.objectFit === "fill" ? h : image.naturalHeight*fit;
    const [horizontal,vertical] = style.objectPosition.split(/\s+/);
    const alignment = (value, gap) => {
      if (value?.endsWith("%")) return gap*Number.parseFloat(value)/100;
      if (value?.endsWith("px")) return Number.parseFloat(value);
      if (value === "bottom" || value === "right") return gap;
      if (value === "top" || value === "left") return 0;
      return gap/2;
    };
    const bx = alignment(horizontal,w-drawnW), by = alignment(vertical,h-drawnH);
    g.mesh.scale.set(drawnW/w,drawnH/h,1);
    g.mesh.position.set((bx+drawnW/2)/w-.5,.5-(by+drawnH/2)/h,0);
    return true;
  }
  function render() {
    const g = graphics;
    if (!g || !acceptedSource() || g.context.isContextLost()) { fail(); return false; }
    try {
      if (!sizeSurface(g)) {
        waitingForSize = true;
        report("static");
        return true;
      }
      uniforms.inkAge.value = age;
      uniforms.inkAttention.value = attention;
      uniforms.inkBreath.value = Math.sin(phase * 2 * Math.PI);
      const pulse = Math.min(1,recoilAge/.65);
      uniforms.inkRecoil.value = pulse >= 1 ? 0 : Math.sin(Math.PI*pulse)*Math.exp(-2.05*pulse)*recoilForce;
      g.renderer.render(g.scene,g.camera);
      if (graphics !== g || g.shaderFailed || g.context.isContextLost() || !g.renderer.info.render.calls) {
        fail();
        return false;
      }
      ++frames;
      dirty = false;
      // Never hide the DOM painting on canvas creation, only after its first
      // successfully drawn texture frame actually reaches the WebGL surface.
      report("webgl");
      return true;
    } catch {
      fail();
      return false;
    }
  }
  function tick(now) {
    pending = null;
    if (!enabled()) { lastTick = null; return; }
    if (!acceptedSource()) { fail(); return; }
    const dt = lastTick === null ? 0 : clamp((now-lastTick)/1000,0,.09);
    lastTick = now;
    age += dt;
    const goal = Number(state.cultivating);
    attention += (goal-attention)*(1-Math.exp(-2.3*dt));
    phase = (phase+dt*(.176+.072*attention)) % 1;
    recoilAge += dt;
    const since = now-paintedAt;
    if (dirty || since+1e-4 >= FRAME_MS) {
      const due = paintedAt < 0 ? now : now-(since % FRAME_MS);
      if (!render()) return;
      paintedAt = due;
    }
    if (enabled() && !waitingForSize) pending = view.requestAnimationFrame(tick);
  }
  function reconcile() {
    if (destroyed) return;
    if (state.reduced || media?.matches) {
      stopClock();
      report("static");
      releaseGraphics();
      return;
    }
    if (!enabled()) { stopClock(); return; }
    if (!acceptedSource()) { fail(); return; }
    if (!graphics && !create()) return;
    if (pending === null && !waitingForSize) pending = view.requestAnimationFrame(tick);
  }
  function imageError() { fail(); }
  function resized() { dirty = true; waitingForSize = false; reconcile(); }
  function sync(values = {}) {
    if (destroyed) return;
    for (const key of ["active","cultivating","reduced"])
      if (key in values) state[key] = Boolean(values[key]);
    if ("x" in values || "y" in values) {
      const pin = uniforms.inkWaist.value;
      pin.set(asAnchor(values.x,pin.x),asAnchor(values.y,pin.y));
    }
    if ("breakthrough" in values) {
      const next = values.breakthrough === true ? "gather"
        : typeof values.breakthrough === "string" ? values.breakthrough : "";
      if (next !== state.breakthrough) {
        const strength = next === "release" ? 1 : next === "gather" ? .38 : 0;
        if (strength) { recoilForce = strength; recoilAge = 0; }
        state.breakthrough = next;
      }
    }
    reconcile();
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stopClock();
    observer?.disconnect();
    if (!observer) view?.removeEventListener("resize",resized);
    doc.removeEventListener("visibilitychange",reconcile);
    image.removeEventListener("load",reconcile);
    image.removeEventListener("error",imageError);
    if (media?.removeEventListener) media.removeEventListener("change",reconcile);
    else media?.removeListener?.(reconcile);
    report("static");
    releaseGraphics();
  }
  report("static");
  if (view?.ResizeObserver) {
    observer = new view.ResizeObserver(resized);
    observer.observe(host);
  } else view?.addEventListener("resize",resized,{passive:true});
  doc.addEventListener("visibilitychange",reconcile);
  image.addEventListener("load",reconcile);
  image.addEventListener("error",imageError);
  if (media?.addEventListener) media.addEventListener("change",reconcile);
  else media?.addListener?.(reconcile);
  return {
    sync, destroy,
    metrics: () => ({mode:actorMode,frames,width:graphics?.canvas.width ?? 0,
      height:graphics?.canvas.height ?? 0,waist:[uniforms.inkWaist.value.x,uniforms.inkWaist.value.y]})
  };
}
