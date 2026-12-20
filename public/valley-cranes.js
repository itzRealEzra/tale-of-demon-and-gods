const flyingCrane = new URL("./assets/valley/atlas-crane.svg?v=crane-wingbeat-1", import.meta.url).href;
const stillCrane = new URL("./assets/valley/atlas-crane-still.svg?v=crane-wingbeat-1", import.meta.url).href;
const cap=(n,min,max)=>Math.max(min,Math.min(max,n));
const tidy=n=>Math.round(n*10000)/10000;
const pct=n=>tidy(n*100)+"%";
const span=n=>tidy(n)+"s";

function draw(random, min, max) {
  const n=Number(random());
  return min+(max-min)*cap(Number.isFinite(n)?n:.5,0,1-Number.EPSILON);
}

/** All positions belong to the atlas (0–1); no viewport or camera input. */
export function planCraneFlock(random=Math.random) {
  const count=Math.min(4,Math.floor(draw(random,2,5)));
  const row=draw(random,.146,.183);
  const speed=draw(random,14.2,19.4);
  const firstDelay=draw(random,.75,3.1);
  const quiet=draw(random,9,17);
  const spacing=draw(random,.038,.052);
  const birds=Array.from({length:count},(_,i)=>{
    const degree=i-(count-1)*.5;
    const x0=draw(random,1.021,1.045)+i*spacing;
    const x2=x0-1.245;
    const y0=cap(row+degree*.021+draw(random,-.005,.006),.104,.224);
    const y2=cap(y0-draw(random,.009,.021),.087,.218);
    const y1=cap((y0+y2)*.5+draw(random,-.009,.006),.09,.224);
    return {
      x0:tidy(x0),x1:tidy((x0+x2)*.5),x2:tidy(x2),
      y0:tidy(y0),y1:tidy(y1),y2:tidy(y2),
      delay:tidy(i*draw(random,.10,.28)+draw(random,0,.12)),
      duration:tidy(speed+draw(random,-.25,.33)),
      width:tidy(draw(random,5.45,7.75)),
      opacity:tidy(draw(random,.73,.91)),
      restX:tidy(.558+i*.033+draw(random,-.003,.003)),
      restY:tidy(.152+(i%2)*.021+draw(random,-.008,.008))
    };
  });
  return {birds, firstDelay:tidy(firstDelay), quiet:tidy(quiet),
    duration:tidy(Math.max(...birds.map(a=>a.delay+a.duration)))};
}

function renderFlock(container, plan, rest) {
  const doc=container.ownerDocument, batch=doc.createDocumentFragment();
  for (const bird of plan.birds) {
    const track=doc.createElement("span"), image=doc.createElement("img");
    track.className="atlas-flock-track";
    image.className="atlas-flock-bird";
    image.alt="";
    image.width=288; image.height=148;
    image.draggable=false; image.decoding="async";
    image.src=rest?stillCrane:flyingCrane;
    const values={
      "x0":pct(bird.x0),"x1":pct(bird.x1),"x2":pct(bird.x2),
      "y0":pct(bird.y0),"y1":pct(bird.y1),"y2":pct(bird.y2),
      "rest-x":pct(bird.restX),"rest-y":pct(bird.restY),
      "delay":span(bird.delay),"duration":span(bird.duration),
      "width":bird.width+"cqw","opacity":String(bird.opacity)
    };
    for (const [k,v] of Object.entries(values)) track.style.setProperty("--flock-"+k,v);
    track.append(image);batch.append(track);
  }
  container.dataset.craneMode=rest?"still":"flight";
  container.replaceChildren(batch);
}

/** One decorative flock and at most one pending timer. CSS runs all motion. */
export function mountValleyCranes(container, reducedMotion, random=Math.random) {
  const doc=container?.ownerDocument, win=doc?.defaultView;
  if (!win) return ()=>{};
  const motion=reducedMotion??win.matchMedia?.("(prefers-reduced-motion: reduce)");
  const rest=planCraneFlock(random);
  let timer=null, disposed=false;
  const cancel=()=>{
    if(timer!==null)win.clearTimeout(timer);
    timer=null;
    container.replaceChildren();
  };
  function alive(){return !disposed&&container.isConnected&&!doc.hidden;}
  function wait(seconds, callback) {
    timer=win.setTimeout(()=>{
      timer=null;
      if(alive()&&!motion?.matches)callback();
    },Math.round(seconds*1000));
  }
  function prepare(plan, delay) {
    container.dataset.craneMode="waiting";
    wait(delay,()=>{
      renderFlock(container,plan,false);
      wait(plan.duration,()=>{
        container.replaceChildren();
        prepare(planCraneFlock(random),plan.quiet);
      });
    });
  }
  function synchronize() {
    cancel();
    container.dataset.craneMode="waiting";
    if(!alive())return;
    if(motion?.matches)renderFlock(container,rest,true);
    else {
      const flight=planCraneFlock(random);
      prepare(flight,flight.firstDelay);
    }
  }
  doc.addEventListener("visibilitychange",synchronize);
  if(motion?.addEventListener)motion.addEventListener("change",synchronize);
  else motion?.addListener?.(synchronize);
  synchronize();
  return ()=>{
    if(disposed)return;
    disposed=true;
    cancel();
    delete container.dataset.craneMode;
    doc.removeEventListener("visibilitychange",synchronize);
    if(motion?.removeEventListener)motion.removeEventListener("change",synchronize);
    else motion?.removeListener?.(synchronize);
  };
}
