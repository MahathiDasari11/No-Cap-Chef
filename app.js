// No Cap Chef — designed by Tunu, coded with AI help.
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/* ---------- Built-in demo: potato fry (Home Cooking Show) ---------- */
// Paste the potato fry video's ID here, e.g. for https://youtu.be/AbC123 use "AbC123".
const DEMO_VIDEO_ID = "WSmvtDkikeo";
const DEMO = {
  title: "Potato fry with garlic spice powder", minutes: 25, videoId: DEMO_VIDEO_ID,
  prep: ["Peel and cut 3 potatoes into small, even cubes", "Keep the cubes in a bowl of water so they don't turn dark"],
  ingredients: [
    ["Garlic spice powder", "Coriander seeds", "2 tbsp"], ["Garlic spice powder", "Cumin seeds", "1 tbsp"], ["Garlic spice powder", "Garlic", "6 cloves"],
    ["Garlic spice powder", "Red chilli powder", "1 tbsp"], ["Garlic spice powder", "Salt", "1 tsp"], ["Garlic spice powder", "Curry leaves", "a few"],
    ["Potato fry", "Potatoes", "3"], ["Potato fry", "Oil", "1 tbsp"], ["Potato fry", "Chana dal", "1 tbsp"], ["Potato fry", "Urad dal", "1 tsp"],
    ["Potato fry", "Mustard seeds", "½ tsp"], ["Potato fry", "Cumin seeds", "½ tsp"], ["Potato fry", "Dry red chillies", "3"], ["Potato fry", "Curry leaves", "a few"],
    ["Potato fry", "Hing", "½ tsp"], ["Potato fry", "Turmeric powder", "½ tsp"], ["Potato fry", "Salt", "½ tsp"], ["Potato fry", "Water", "2–3 tsp"],
  ].map(([group, name, amount]) => ({ group, name, amount })),
  flags: [
    { item: "Urad dal", value: "1 tsp", why: "The video only says \"Dal\" at 1:26. The description says urad dal, 1 tsp.", at: 86 },
    { item: "Water", value: "2–3 tsp only", why: "The description just says \"Water\". At 2:15 the video says 2–3 tsp, or the potatoes go mushy.", at: 135 },
    { item: "Potatoes", value: "3", why: "The video says \"a few\". The description says 3.", at: 17 },
    { item: "Curry leaves", value: "a few", why: "No amount in the video or the description.", at: 63 },
  ],
  steps: [
    { title: "Grind coriander, cumin and garlic", detail: "Put them in the mixer jar and grind once.", start: 42, end: 59, ingredients: [["Coriander seeds", "2 tbsp"], ["Cumin seeds", "1 tbsp"], ["Garlic", "6 cloves"]], look: { text: "Roughly ground, still a little coarse", at: 56 } },
    { title: "Add chilli, salt, curry leaves. Grind fine.", detail: "Grind to a fine powder and keep it aside.", start: 59, end: 86, ingredients: [["Red chilli powder", "1 tbsp"], ["Salt", "1 tsp"], ["Curry leaves", "a few"]], look: { text: "Fine, red-brown powder", at: 74 } },
    { title: "Heat oil, add dals and seeds", detail: "Use a wide kadai on medium heat.", start: 86, end: 99, ingredients: [["Oil", "1 tbsp"], ["Chana dal", "1 tbsp"], ["Urad dal", "1 tsp"], ["Mustard seeds", "½ tsp"], ["Cumin seeds", "½ tsp"]], warning: { title: "Wait till the mustard seeds splutter", text: "Then go to the next step." }, look: { text: "Seeds popping, dals turning light gold", at: 95 } },
    { title: "Add red chillies, curry leaves and hing", detail: "Mix for a few seconds.", start: 99, end: 120, ingredients: [["Dry red chillies", "3"], ["Curry leaves", "a few"], ["Hing", "½ tsp"]], look: { text: "Leaves crackle and turn glossy", at: 115 } },
    { title: "Add the potatoes, turmeric and salt", detail: "Drain the soaking water first. Mix well.", start: 120, end: 135, ingredients: [["Potato cubes", "3 potatoes"], ["Turmeric powder", "½ tsp"], ["Salt", "½ tsp"]], look: { text: "Cubes evenly yellow", at: 130 } },
    { title: "Add a little water and the spice powder", detail: "Mix so every piece is coated.", start: 135, end: 157, ingredients: [["Water", "2–3 tsp"], ["Garlic spice powder", "all of it"]], warning: { title: "2–3 tsp water only", text: "More water makes the potatoes mushy. This is not the soaking water." }, look: { text: "Lightly moist, no water pooling in the pan", at: 152 } },
    { title: "Cover and cook", detail: "Keep the flame on medium-low.", start: 157, end: 168, ingredients: [], timer: 600, look: { text: "Lid on, gentle heat", at: 160 } },
    { title: "Check and serve", detail: "If they're not soft yet, cook 2–3 minutes more without the lid.", start: 168, end: 184, ingredients: [], look: { text: "Soft, coated in masala, holding their shape", at: 170 } },
  ].map((s) => ({ ...s, ingredients: s.ingredients.map(([name, amount]) => ({ name, amount })), warning: s.warning || null, timer: s.timer || null })),
};

/* ---------- state ---------- */
let R = null, screen = "import", step = 0, paused = false, started = 0;
let tEnd = 0, tLeft = 0, tRun = false, tTotal = 0, tStep = -1, tInt = null, audio = null;

const show = (s) => {
  screen = s;
  document.querySelectorAll(".screen").forEach((e) => e.classList.toggle("on", e.id === "s-" + s));
  scrollTo(0, 0);
  if (s === "cook") renderStep(); else ytPause();
  tick();
};

const ytId = (u) => {
  try {
    const x = new URL(u.trim());
    if (/youtu\.be$/.test(x.hostname)) return x.pathname.slice(1).split("/")[0];
    if (x.searchParams.get("v")) return x.searchParams.get("v");
    const m = x.pathname.match(/\/(shorts|embed|live)\/([\w-]{6,})/);
    return m ? m[2] : "";
  } catch { return ""; }
};

/* ---------- import ---------- */
$("url").addEventListener("input", () => ($("urlErr").textContent = ""));
$("make").onclick = () => {
  initAudio();
  const u = $("url").value.trim(), id = ytId(u);
  if (!u) { $("urlErr").textContent = "Paste a YouTube link first."; return; }
  if (!id) { $("urlErr").textContent = "That doesn't look like a YouTube link."; return; }
  makeSteps(u, id);
};
$("demo").onclick = $("failDemo").onclick = () => { initAudio(); load(structuredClone(DEMO)); };
$("retry").onclick = () => show("import");

const CACHE = "ncc-r-";
function saveRecipe(id, data) { try { localStorage.setItem(CACHE + id, JSON.stringify({ t: Date.now(), data })); } catch {} drawRecent(); }
function getRecipe(id) { try { return JSON.parse(localStorage.getItem(CACHE + id) || "null")?.data || null; } catch { return null; } }
function drawRecent() {
  let list = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(CACHE)) { const v = JSON.parse(localStorage.getItem(k)); list.push({ id: k.slice(CACHE.length), t: v.t, title: v.data.recipes ? `${v.data.recipes.length} recipes` : v.data.title }); } } } catch {}
  list = list.sort((x, y) => y.t - x.t).slice(0, 4);
  $("recent").innerHTML = list.length ? `<h2 style="margin-top:8px">Cook again</h2>` + list.map((r) => `<button class="ghost" data-rid="${esc(r.id)}" style="text-align:left">${esc(r.title)} <span style="font-family:Nunito,sans-serif;font-size:14px;opacity:.7">· instant</span></button>`).join("") : "";
}
$("recent").addEventListener("click", (e) => { const b = e.target.closest("[data-rid]"); if (!b) return; initAudio(); const id = b.dataset.rid, d = getRecipe(id); if (d) openResult(structuredClone(d), id, `https://www.youtube.com/watch?v=${id}`); });
drawRecent();
function openResult(j, id, url) {
  if (j.recipes?.length > 1) { showPicker(j.recipes, id, url); return; }
  j.videoId = id; j.source = url; load(j);
}
async function makeSteps(url, id) {
  const cached = getRecipe(id);
  if (cached) { openResult(structuredClone(cached), id, url); return; }
  $("thumb").src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; $("thumb").style.display = "";
  $("thumb").onerror = () => ($("thumb").style.display = "none");
  const t0 = Date.now(); clearInterval(makeSteps.tick);
  $("elapsed").textContent = "0 s";
  makeSteps.tick = setInterval(() => ($("elapsed").textContent = Math.round((Date.now() - t0) / 1000) + " s"), 1000);
  show("load");
  const items = [...$("loadList").children];
  items.forEach((d) => d.classList.remove("done"));
  const timers = items.map((d, i) => setTimeout(() => d.classList.add("done"), 1500 + i * 5000));
  try {
    const r = await fetch("/api/steps", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, description: $("desc").value }) });
    const j = await r.json().catch(() => ({}));
    timers.forEach(clearTimeout);
    if (r.status === 404 || r.status === 405) throw new Error("Link import only works on the live website (after deploying on Vercel). Here, use the potato fry demo.");
    if (r.status === 504) throw new Error("This video took too long to read. Try a shorter video (under 10 minutes), or try again.");
    if (!r.ok) throw new Error(j.error || `Something went wrong (error ${r.status}). Try again.`);
    clearInterval(makeSteps.tick);
    saveRecipe(id, j);
    openResult(structuredClone(j), id, url);
  } catch (e) {
    timers.forEach(clearTimeout); clearInterval(makeSteps.tick);
    $("failMsg").textContent = e.message === "Failed to fetch" ? "Couldn't reach the server. Check your internet and try again." : e.message;
    show("fail");
  }
}

function showPicker(list, id, url) {
  $("pickTitle").textContent = `This video has ${list.length} recipes`;
  $("picks").innerHTML = list.map((r, i) => `<button class="pick" data-i="${i}"><b>${esc(r.title)}</b><span>${r.steps.length} step${r.steps.length > 1 ? "s" : ""}${r.minutes ? ` · about ${r.minutes} min` : ""} · starts at ${fmt(r.steps[0].start)}</span><i>›</i></button>`).join("");
  $("picks").onclick = (e) => { const b = e.target.closest("[data-i]"); if (!b) return; const r = list[+b.dataset.i]; r.videoId = id; r.source = url; load(r); };
  show("pick");
}
function load(data) {
  setTimeout(prepHands, 300);
  R = data; step = 0; paused = false; started = 0; tLeft = 0; tTotal = 0; tRun = false; tStep = -1;
  R.flags = R.flags || [];
  drawFlags();
  $("checkSub").textContent = R.flags.length
    ? `${R.title}. ${R.flags.length} thing${R.flags.length > 1 ? "s" : ""} to double-check before you cook.`
    : `${R.title}. Nothing looked unclear, but you can still check the steps.`;
  $("track").innerHTML = R.steps.map(() => "<i></i>").join("");
  show(R.flags.length ? "check" : "ready");
  if (!R.flags.length) drawReady();
}

/* ---------- check ---------- */
function drawFlags() {
  $("flags").innerHTML = R.flags.map((f, i) => `<div class="card flag${f.ok ? " okd" : ""}">
    <div class="k"><b>${esc(f.item)}</b><span class="state">Confirmed ✓</span></div>
    <div class="val" id="fv${i}">${esc(f.value)}</div><p class="why">${esc(f.why)}</p>
    <div class="row"><button class="ok" data-ok="${i}">Looks right</button><button class="ghost" data-ed="${i}">Change</button></div></div>`).join("");
}
$("flags").addEventListener("click", (e) => {
  const t = e.target, o = t.dataset.ok, d = t.dataset.ed, sv = t.dataset.save;
  if (o !== undefined) { R.flags[o].ok = true; drawFlags(); }
  if (d !== undefined) {
    $("fv" + d).innerHTML = `<input type="text" id="edit${d}" value="${esc(R.flags[d].value)}" aria-label="New value for ${esc(R.flags[d].item)}"><div class="row" style="margin-top:8px"><button class="ok" data-save="${d}">Save</button></div>`;
    $("edit" + d).focus();
  }
  if (sv !== undefined) {
    const v = $("edit" + sv).value.trim();
    if (v) { const f = R.flags[sv]; applyEdit(f.item, v); f.value = v; f.ok = true; }
    drawFlags();
  }
});
function applyEdit(item, v) {
  const n = item.toLowerCase().replace(/s$/, "");
  const hit = (name) => name.toLowerCase().startsWith(n);
  R.ingredients.forEach((i) => hit(i.name) && (i.amount = v));
  R.steps.forEach((s) => s.ingredients.forEach((i) => hit(i.name) && (i.amount = v)));
}
$("checkNext").onclick = () => { drawReady(); show("ready"); };

/* ---------- ready ---------- */
function drawReady() {
  $("readySub").textContent = `${R.title}${R.minutes ? ` · about ${R.minutes} min` : ""}`;
  const groups = {};
  R.ingredients.forEach((i) => (groups[i.group || "Ingredients"] ||= []).push(i));
  let k = 0;
  $("readyBody").innerHTML =
    (R.prep?.length ? `<div class="card first"><h2>Do this first</h2>${R.prep.map((p) => `<label class="chk"><input type="checkbox" id="c${k++}">${esc(p)}</label>`).join("")}</div>` : "") +
    Object.entries(groups).map(([g, list]) => `<div class="card"><h2>${esc(g)}</h2>${list.map((i) => `<label class="chk"><input type="checkbox" id="c${k++}">${esc(i.name)}<span class="amt">${esc(i.amount)}</span></label>`).join("")}</div>`).join("");
}
$("readyNext").onclick = () => show("gest");
$("touchOnly").onclick = () => startCooking();
const startCooking = () => { if (!started) started = Date.now(); try { navigator.wakeLock?.request("screen").catch(() => {}); } catch {} show("cook"); };

/* ---------- YouTube player ---------- */
let player = null, ytReady = false, loopTimer = null, curId = "";
window.onYouTubeIframeAPIReady = () => { ytReady = true; if (screen === "cook") renderStep(); };
const ytScript = document.createElement("script");
ytScript.src = "https://www.youtube.com/iframe_api";
ytScript.onerror = () => {};
document.head.appendChild(ytScript);

let blocked = false;
function ytLink(t) { return `https://www.youtube.com/watch?v=${R.videoId}&t=${Math.floor(t)}s`; }
let blockMsg = "";
function showBlocked(s) {
  $("clipTag").style.display = "none";
  $("ytwrap").innerHTML = `<div class="blocked"><div><b style="font-size:17px">${blockMsg}</b><br><span style="font-size:14px">Your steps still work.</span><br><br><a href="${ytLink(s.start)}" target="_blank" rel="noopener">Open on YouTube at ${fmt(s.start)}</a></div></div>`;
}
function playStep(s) {
  clearInterval(loopTimer);
  if (!R.videoId || !ytReady) {
    $("ytwrap").innerHTML = `<div class="ph"><div><b style="font-size:18px">Video ${fmt(s.start)}–${fmt(s.end)}</b><br><span style="font-size:14px">${R.videoId ? "Loading video…" : "No video for this recipe"}</span></div></div>`;
    return;
  }
  if (curId === R.videoId && blocked) { showBlocked(s); return; }
  if (!player || curId !== R.videoId) {
    try { player?.destroy(); } catch {}
    player = null; blocked = false; curId = R.videoId;
    $("ytwrap").innerHTML = '<div id="yt"></div>';
    player = new YT.Player("yt", {
      videoId: R.videoId,
      playerVars: { start: Math.floor(s.start), mute: 1, playsinline: 1, controls: 0, rel: 0, modestbranding: 1, disablekb: 1, origin: location.origin },
      events: {
        onReady: (e) => { e.target.mute(); const cur = R.steps[step]; e.target.seekTo(cur.start, true); if (!paused) e.target.playVideo(); watchLoop(); },
        onStateChange: (e) => { if (e.data === 0) loopBack(); },
        onError: (e) => { blocked = true; blockMsg = [101, 150].includes(e.data) ? "This creator doesn't let the video play inside other apps." : "This video couldn't load here."; clearInterval(loopTimer); showBlocked(R.steps[step]); },
      },
    });
  } else {
    // same video: jump to this step's time instead of reloading (no YouTube overlay flash)
    try {
      player.mute(); player.seekTo(s.start, true);
      if (paused) player.pauseVideo(); else player.playVideo();
    } catch {
      player.loadVideoById({ videoId: R.videoId, startSeconds: s.start, endSeconds: s.end }); player.mute();
    }
    watchLoop();
  }
}
function loopBack() { const s = R.steps[step]; if (player && s && !paused) { player.seekTo(s.start, true); player.playVideo(); } }
function watchLoop() {
  clearInterval(loopTimer);
  loopTimer = setInterval(() => {
    const s = R.steps[step];
    if (!player?.getCurrentTime || !s || paused || screen !== "cook") return;
    if (player.getCurrentTime() >= s.end - 0.2) loopBack();
  }, 300);
}
function ytPause() { try { player?.pauseVideo(); } catch {} }
function showLook() {
  const s = R.steps[step];
  if (blocked) { window.open(ytLink(s.look.at), "_blank"); return; }
  if (!player?.seekTo) return;
  paused = true; $("clip").classList.remove("paused");
  player.seekTo(s.look.at, true); player.pauseVideo();
  $("clipTag").textContent = "How it should look";
  setTimeout(() => { if (screen === "cook" && R.steps[step] === s) { paused = false; $("clipTag").textContent = "⟳ Looping"; loopBack(); } }, 4000);
}

/* ---------- cooking ---------- */
function renderStep() {
  if (!R) return;
  const s = R.steps[step];
  $("stepNo").textContent = `Step ${step + 1} of ${R.steps.length}`;
  [...$("track").children].forEach((x, i) => x.classList.toggle("d", i <= step));
  $("clip").classList.toggle("paused", paused);
  $("clipTag").textContent = "⟳ Looping"; $("clipTag").style.display = blocked && curId === R.videoId ? "none" : "";
  $("title").textContent = s.title;
  $("detail").textContent = s.detail;
  $("ings").style.display = s.ingredients.length ? "" : "none";
  $("ings").innerHTML = s.ingredients.map((i) => `<div class="ing"><span>${esc(i.name)}</span><b${/not given/i.test(i.amount) ? ' class="ng"' : ""}>${esc(i.amount)}</b></div>`).join("");
  $("warnBox").innerHTML = s.warning ? `<div class="warn"><b>⚠ ${esc(s.warning.title)}</b>${esc(s.warning.text)}</div>` : "";
  const mine = tStep === step && (tRun || tLeft > 0);
  $("timerBox").innerHTML = s.timer ? `<div class="card timer"><span>Cook for ${s.timer < 60 ? s.timer + " sec" : Math.round(s.timer / 60) + " min"}</span><span class="t" id="tBig">${fmt(mine ? tLeft : s.timer)}</span>${mine ? "" : '<span class="muted" style="font-size:15px">Ready. Start it when the food is in.</span>'}<span class="tb"><i id="tBar" style="width:0"></i></span><div class="row" style="justify-content:center"><button class="ok" id="tBtn">${mine && tRun ? "Pause timer" : mine ? "Resume timer" : "Start timer"}</button></div></div>` : "";
  $("look").innerHTML = `<div><span class="muted" style="font-size:14px">How it should look</span><b>${esc(s.look.text)}</b></div>${R.videoId ? '<button class="ghost" id="lookBtn">Show me</button>' : ""}`;
  if ($("lookBtn")) $("lookBtn").onclick = showLook;
  $("back").style.visibility = step ? "visible" : "hidden";
  const waiting = s.timer && tStep !== step;
  $("next").textContent = waiting ? `Start ${s.timer < 60 ? s.timer + " sec" : Math.round(s.timer / 60) + " min"} timer ▶` : step === R.steps.length - 1 ? "Finish ✓" : "Next step ›";
  const tb = $("tBtn");
  if (tb) tb.onclick = () => { initAudio(); if (tStep === step && tRun) pauseTimer(); else startTimer(tStep === step && tLeft ? tLeft : s.timer, step, tStep === step && tLeft > 0); };
  $("ings").classList.toggle("two", s.ingredients.length > 4 && s.ingredients.every((i) => i.amount.length <= 10 && i.name.length <= (s.ingredients.length > 7 ? 26 : 16)));
  playStep(s);
  tick();
  requestAnimationFrame(fitCook);
}
function fitCook() {
  const sec = $("s-cook"); if (screen !== "cook") return;
  sec.style.setProperty("--barh", sec.querySelector(".bar").offsetHeight + 14 + "px");
  $("look").style.display = ""; $("detail").style.display = "";
  let k = 1; sec.style.setProperty("--k", k);
  const over = () => sec.scrollHeight > sec.clientHeight + 1;
  while (over() && k > 0.75) { k -= 0.05; sec.style.setProperty("--k", k.toFixed(2)); }
  if (over()) $("look").style.display = "none";
  if (over()) $("detail").style.display = "none";
}
addEventListener("resize", () => fitCook());
const nextStep = () => {
  if (screen === "alarm") { tLeft = 0; show("cook"); }
  if (screen !== "cook") return;
  const s = R.steps[step];
  if (s.timer && tStep !== step) { initAudio(); startTimer(s.timer, step); renderStep(); return; }
  if (step < R.steps.length - 1) { step++; paused = false; renderStep(); } else finish();
};
const prevStep = () => { if (screen === "cook" && step > 0) { step--; paused = false; renderStep(); } };
const togglePause = () => {
  if (screen !== "cook") return;
  paused = !paused;
  $("clip").classList.toggle("paused", paused);
  try { paused ? player?.pauseVideo() : loopBack(); } catch {}
};
$("next").onclick = nextStep; $("back").onclick = prevStep; $("shield").onclick = togglePause;
function finish() {
  $("doneTitle").textContent = `All done! Enjoy your ${R.title.toLowerCase()}.`;
  let c = 1; try { c = (+localStorage.getItem("ncc-cooked") || 0) + 1; localStorage.setItem("ncc-cooked", c); } catch {}
  $("streak").textContent = c;
  confetti();
  $("doneSteps").textContent = `${R.steps.length} steps`;
  $("took").textContent = `took ${Math.max(1, Math.round((Date.now() - started) / 60000))} min`;
  const src = R.source || (R.videoId ? `https://www.youtube.com/watch?v=${R.videoId}` : "");
  $("srcLink").href = src || "#"; $("srcLink").parentElement.style.display = src ? "" : "none";
  stopCam(); show("done");
}
$("again").onclick = () => { $("url").value = ""; show("import"); };

/* ---------- timer ---------- */
function startTimer(sec, forStep, resume) {
  if (!resume) tTotal = sec;
  tStep = forStep; tLeft = sec; tEnd = Date.now() + sec * 1000; tRun = true;
  clearInterval(tInt); tInt = setInterval(tick, 250);
  const b = $("tBtn"); if (b) b.textContent = "Pause timer";
  tick();
}
function pauseTimer() { tLeft = Math.max(0, (tEnd - Date.now()) / 1000); tRun = false; clearInterval(tInt); const b = $("tBtn"); if (b) b.textContent = "Resume timer"; tick(); }
function tick() {
  if (tRun) { tLeft = Math.max(0, (tEnd - Date.now()) / 1000); if (tLeft <= 0) { tRun = false; clearInterval(tInt); alarm(); } }
  const onT = screen === "cook" && R && tStep === step;
  const big = $("tBig"); if (big && onT) big.textContent = fmt(Math.ceil(tLeft));
  const bar = $("tBar"); if (bar && onT && tTotal) bar.style.width = 100 * (1 - tLeft / tTotal) + "%";
  const chip = $("timerChip");
  chip.style.display = (tRun || tLeft > 0) && !onT && screen === "cook" ? "block" : "none";
  chip.textContent = "⏱ " + fmt(Math.ceil(tLeft));
}
function alarm() {
  const s = R.steps[tStep];
  $("alarmTitle").textContent = `Time's up: ${s.title.toLowerCase()}`;
  $("alarmLook").textContent = s.look?.text ? `It should look: ${s.look.text.toLowerCase()}.` : "";
  show("alarm"); beep();
}
$("plus2").onclick = () => { tTotal += 120; startTimer(120, tStep, true); show("cook"); };
$("alarmNext").onclick = () => { tLeft = 0; const was = tStep; show("cook"); if (step === was) nextStep(); };
const initAudio = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} };
function beep() {
  if (!audio) return;
  try {
    for (let k = 0; k < 6; k++) {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + k * 0.5;
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.25, t); g.gain.setValueAtTime(0, t + 0.25); o.start(t); o.stop(t + 0.3);
    }
  } catch {}
}

/* ---------- hands-free ---------- */
let stream = null, hands = null, busy = false, loopOn = false, lastFire = 0, palmSince = 0, palmX = 0;
const hist = [];
const flash = (msg) => {
  $("glow").classList.add("on"); $("toast").textContent = msg; $("toast").classList.add("on");
  clearTimeout(flash.t); flash.t = setTimeout(() => { $("glow").classList.remove("on"); $("toast").classList.remove("on"); }, 1300);
};
function stopCam() { loopOn = false; camWanted = false; stream?.getTracks().forEach((t) => t.stop()); stream = null; document.body.classList.remove("live"); $("hint").textContent = "Touch the buttons to move between steps"; }
$("camOn").onclick = async () => {
  initAudio(); prepHands(); $("camMsg").textContent = "Starting camera…";
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } }, audio: false }); }
  catch { $("camMsg").textContent = "The camera isn't available. Allow camera access in Chrome, or use touch."; return; }
  const v = $("cam"); v.srcObject = stream; await v.play().catch(() => {});
  document.body.classList.add("live");
  try { await navigator.wakeLock?.request("screen"); } catch {}
  if (!window.Hands) { gestureFail(); startCooking(); return; }
  try {
    $("camMsg").textContent = "Getting hand tracking ready…";
    hands = await prepHands();
    if (!hands) throw new Error("no hands");
    $("hint").textContent = "👋 Wave: next · ✌️ Two fingers: back · ✋ Palm: pause";
    loopOn = true; camWanted = true; handLoop(); startCooking();
  } catch { gestureFail(); startCooking(); }
};
let handsReady = null;
function prepHands() {
  if (handsReady || !window.Hands) return handsReady;
  const make = () => { const h = new Hands({ locateFile: (f) => "mp/" + f }); h.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.45, minTrackingConfidence: 0.4 }); h.onResults(onHand); return h; };
  handsReady = (async () => {
    try { const h = make(); await h.initialize(); return h; }
    catch {
      await new Promise((r) => setTimeout(r, 1500));   // some phones (often iPhones) fail on the first try
      const h = make(); await h.initialize(); return h;
    }
  })();
  handsReady.catch(() => { handsReady = null; });
  return handsReady;
}
let camWanted = false;
async function resumeCam() {
  if (!camWanted || document.hidden) return;
  const restartHands = () => { busy = false; if (hands && !loopOn) { loopOn = true; handLoop(); } };
  if (stream && stream.getVideoTracks().some((t) => t.readyState === "live" && !t.muted)) {
    $("cam").play().catch(() => {});   // camera still on: just wake the preview and the hand tracking
    restartHands();
    return;
  }
  stream?.getTracks().forEach((t) => t.stop());
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
    const v = $("cam"); v.srcObject = stream; await v.play().catch(() => {});
    document.body.classList.add("live");
    try { await navigator.wakeLock?.request("screen"); } catch {}
    restartHands();
    flash("📷 Camera back on");
  } catch { $("hint").textContent = "Camera stopped. Tap here to turn it back on."; $("hint").onclick = () => resumeCam(); }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { loopOn = false; return; }
  if (screen === "cook") navigator.wakeLock?.request("screen").catch(() => {});
  setTimeout(resumeCam, 400);
});
const gestureFail = () => ($("hint").textContent = "Hand tracking couldn't start on this phone. Use the buttons.");
let loopGen = 0;
async function handLoop(gen = ++loopGen) {
  if (!loopOn || gen !== loopGen) return;
  const v = $("cam");
  if (!busy && v.readyState >= 2) { busy = true; try { await hands.send({ image: v }); } catch {} busy = false; }
  setTimeout(() => handLoop(gen), 66);
}
const fire = (f, msg) => { const n = Date.now(); if (n - lastFire < 1500) return; lastFire = n; hist.length = 0; palmSince = 0; f(); flash(msg); };
let lastSeen = 0, peaceSince = 0, peaceX = 0;
function onHand(r) {
  const n = Date.now(), lm = r.multiHandLandmarks?.[0];
  $("cam").classList.toggle("seen", !!lm);
  if (!lm) {
    // a fast wave blurs the hand for a moment: keep the wave so far unless the hand is gone for a while
    if (n - lastSeen > 500) { hist.length = 0; palmSince = 0; }
    return;
  }
  lastSeen = n;
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  const up = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([t, p]) => d(t, 0) > d(p, 0) * 1.1);
  const ext = up.filter(Boolean).length;
  const open = ext >= 3;
  const peace = up[0] && up[1] && !up[2] && !up[3];
  const x = lm[9].x;
  hist.push([n, x, open]); while (hist.length && n - hist[0][0] > 1500) hist.shift();
  const openShare = hist.filter((h) => h[2]).length / hist.length;
  let rev = 0, dir = 0, lo = hist[0][1], hi = hist[0][1];
  for (let i = 1; i < hist.length; i++) {
    const v = hist[i][1];
    if (dir >= 0 && v < hi - 0.035) { if (dir > 0) rev++; dir = -1; lo = v; }
    else if (dir <= 0 && v > lo + 0.035) { if (dir < 0) rev++; dir = 1; hi = v; }
    hi = Math.max(hi, v); lo = Math.min(lo, v);
  }
  const xs = hist.map((h) => h[1]), span = Math.max(...xs) - Math.min(...xs);
  const recent = hist.filter((h) => n - h[0] < 700), swipe = recent.length > 2 && Math.abs(recent[recent.length - 1][1] - recent[0][1]) > 0.18;
  if (!peace && openShare >= 0.5 && ((rev >= 1 && span > 0.08) || swipe)) {
    const w = screen === "cook" && R.steps[step].timer && tStep !== step;
    fire(nextStep, w ? "⏱ Timer started" : "👋 Next step"); return;
  }
  if (peace) {
    // two fingers held still for about a second: go back one step
    if (!peaceSince || Math.abs(x - peaceX) > 0.05) { peaceSince = n; peaceX = x; }
    else if (n - peaceSince > 900) { fire(prevStep, "✌️ Back"); peaceSince = 0; }
    palmSince = 0; return;
  } else peaceSince = 0;
  if (open) {
    if (!palmSince || Math.abs(x - palmX) > 0.05) { palmSince = n; palmX = x; }
    else if (n - palmSince > 1500) fire(togglePause, paused ? "▶ Playing" : "✋ Paused");
  } else palmSince = 0;
}
}

function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.getElementById("confetti"), x = cv.getContext("2d");
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ["#f6c445", "#5a3420", "#c47a3a", "#e2553a", "#fff8ee"];
  const P = Array.from({ length: 120 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5, r: 4 + Math.random() * 6, vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2, a: Math.random() * 6, c: cols[(Math.random() * cols.length) | 0] }));
  let t = 0;
  (function f() {
    x.clearRect(0, 0, cv.width, cv.height);
    P.forEach((p) => { p.y += p.vy; p.x += p.vx; p.a += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); });
    if (++t < 200) requestAnimationFrame(f); else x.clearRect(0, 0, cv.width, cv.height);
  })();
}
