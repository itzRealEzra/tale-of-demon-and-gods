/* Gather playable assets before letting the opening screen accept input.
   Bounded downloads are presentation only; no AudioContext or scene state. */
export function makeAssetJobs(manifest,device,{criticalImages = [],host=globalThis}={}) {
  const groups = [manifest.common,manifest[device]].filter(Boolean), critical = new Set(criticalImages);
  const jobs = new Map();
  function add(url,kind) {
    if (typeof url !== "string" || !url.startsWith("./")) throw Error("Expected a local gameplay asset URL");
    if (jobs.has(url)) return;
    jobs.set(url,{
      id:url,
      load:signal => kind === "image"
        ? loadBootImage(url,signal,{host,decode:critical.has(url)})
        : loadBootBytes(url,signal,host)
    });
  }
  for (const url of critical) add(url,"image");
  for (const kind of ["image","audio","file"]) for (const group of groups) {
    for (const url of group[kind] ?? []) add(url,kind);
  }
  return [...jobs.values()];
}

export function loadBootImage(url,signal,{host=globalThis,decode=false}={}) {
  return new Promise(resolve => {
    const image = new host.Image();
    image.fetchPriority = decode ? "high" : "auto";
    if (decode) image.decoding = "async";
    let done = false, loaded = false;
    function finish(ok) {
      if (done) return;
      done = true;
      signal.removeEventListener("abort",abort);
      image.onload = image.onerror = null;
      resolve(ok);
    }
    function abort() {
      finish(false);
      image.removeAttribute?.("src");
    }
    async function onload() {
      if (done || loaded) return;
      loaded = true;
      if (!image.naturalWidth || !image.naturalHeight) { finish(false); return; }
      if (decode && typeof image.decode === "function") {
        try { await image.decode(); } catch { finish(false); return; }
      }
      finish(true);
    }
    if (signal.aborted) { abort(); return; }
    signal.addEventListener("abort",abort,{once:true});
    image.onload = onload;
    image.onerror = () => finish(false);
    image.src = url;
    if (image.complete && image.naturalWidth) void onload();
  });
}

export async function loadBootBytes(url,signal,host=globalThis) {
  // Read the complete body, not merely the headers. Audio is not decoded
  // and remains in browser HTTP cache until a trusted in-game gesture.
  const response = await host.fetch(url,{signal,cache:"force-cache",credentials:"same-origin"});
  return response.ok && response.status !== 206 && (await response.arrayBuffer()).byteLength > 0;
}

export async function runWelcomeBoot(jobs,{
  completed = new Set(), concurrency=6, runLimit=24000, itemLimit=9000, onProgress=()=>{}
}={}) {
  const all = [...new Map(jobs.map(job=>[job.id,job])).values()];
  const pending = all.filter(job=>!completed.has(job.id));
  const run = new AbortController();
  const timeout = setTimeout(()=>run.abort(),runLimit);
  let next = 0, attempted = 0;
  const report = () => onProgress({
    loaded:all.filter(job=>completed.has(job.id)).length,total:all.length,attempted
  });
  async function worker() {
    while (!run.signal.aborted && next < pending.length) {
      const job = pending[next++];
      const item = new AbortController();
      if (run.signal.aborted) return;
      const cancel = () => item.abort();
      run.signal.addEventListener("abort",cancel,{once:true});
      const timer = setTimeout(cancel,itemLimit);
      try {
        const ok = await new Promise(resolve => {
          item.signal.addEventListener("abort",()=>resolve(false),{once:true});
          Promise.resolve().then(()=>item.signal.aborted ? false : job.load(item.signal))
            .then(result=>resolve(result === true),()=>resolve(false));
        });
        if (ok && !item.signal.aborted) completed.add(job.id);
      } finally {
        clearTimeout(timer);
        run.signal.removeEventListener("abort",cancel);
      }
      attempted++;
      report();
    }
  }
  try {
    report();
    await Promise.all(Array.from({length:Math.min(pending.length,Math.max(1,concurrency))},()=>worker()));
    const missing = all.filter(job=>!completed.has(job.id)).map(job=>job.id);
    return {ready:missing.length===0,missing,timedOut:run.signal.aborted,total:all.length};
  } finally { clearTimeout(timeout); }
}
