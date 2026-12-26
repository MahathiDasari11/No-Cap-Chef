// Turns a public YouTube cooking video into No Cap Chef steps using Gemini.
// Needs the GEMINI_API_KEY environment variable set in Vercel.

const MODELS = (process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : []).concat(["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash"]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const PROMPT = `You are helping a home cook follow this cooking video without rewinding.
Watch and listen to the whole video. Return ONLY JSON with this shape:
{
 "title": "dish name",
 "minutes": total cooking time in minutes (number),
 "prep": ["things to do before cooking starts, e.g. soaking or chopping, that the video only mentions later"],
 "ingredients": [{"group": "section name", "name": "ingredient", "amount": "amount as said, or 'not given'"}],
 "steps": [{
   "title": "short instruction, max 7 words",
   "detail": "one short sentence",
   "start": "MM:SS where the cook first starts doing this step on screen",
   "end": "MM:SS where this step is finished on screen",
   "ingredients": [{"name": "...", "amount": "..."}],
   "warning": null or {"title": "short warning", "text": "why"},
   "timer": null or seconds the food must cook or rest (number),
   "look": {"text": "how the food should look at the end of this step", "at": "MM:SS of a frame that shows it"}
 }],
 "flags": [{"item": "ingredient or step", "value": "what you used", "why": "why the cook should check it, e.g. amount not said, said differently in description, unclear audio", "at": "MM:SS"}]
}
If the video shows MORE THAN ONE separate dish, return {"recipes": [ ...one object with the shape above for each dish... ]} instead, in the order they appear, each with only its own ingredients, steps and timestamps.
Rules:
- 5 to 14 steps per dish. Each step is one action a cook does at the stove or counter.
- A step may list at most 6 ingredients. If more go in at once (for example a marinade), split it into two steps, such as "Add the whole spices" and "Add the powders and yogurt", so each step fits on one phone screen.
- Skip intros, chit-chat, ads, product plugs and tasting at the end.
- Use amounts exactly as said or shown on screen. Never invent amounts. Only list things that go into the food. For things that never need an exact amount (water for rinsing or soaking, oil for greasing, salt "to taste") write "as needed". Write "not given" only when an amount matters but the video never says it.
- Add a flag for every amount that is not given, unclear, or differs from the description.
- Write every timestamp as MM:SS (e.g. "2:15"). Match each step to the moment the action is SHOWN, not when it is first mentioned. Steps must follow each other in order and not overlap. start must be before end.
- The video may be in any language (Hindi, Telugu, Tamil and others). Always write every text field in simple English. Keep common Indian ingredient names with English in brackets, e.g. "Jeera (cumin seeds)".
- If you are unsure what was said, add a flag for it.`;

const isYouTube = (u) => {
  try {
    const x = new URL(u);
    return /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(x.hostname);
  } catch { return false; }
};

const num = (v, d = 0) => {
  if (typeof v === "string" && v.includes(":")) { const p = v.trim().split(":").map(Number); if (p.every(Number.isFinite)) return p.reduce((s, x) => s * 60 + x, 0); }
  return Number.isFinite(+v) ? +v : d;
};
const str = (v, max = 200) => String(v ?? "").slice(0, max);

function unwrap(d) {
  if (Array.isArray(d)) d = d.find((x) => x && typeof x === "object") || {};
  if (!d || typeof d !== "object") return {};
  const pick = (o) => o.steps || o.Steps || o.instructions || o.method || o.directions;
  if (!Array.isArray(pick(d))) {
    for (const v of Object.values(d)) if (v && typeof v === "object" && !Array.isArray(v) && Array.isArray(pick(v))) { d = { ...d, ...v }; break; }
  }
  d.steps = pick(d) || [];
  d.steps = d.steps.map((x) => (typeof x === "string" ? { title: x.slice(0, 60), detail: x } : x));
  return d;
}

function clean(d) {
  d = unwrap(d);
  const steps = (Array.isArray(d.steps) ? d.steps : []).slice(0, 15).map((s) => {
    const start = Math.max(0, num(s.start));
    let end = num(s.end, start + 15);
    if (end <= start) end = start + 15;
    return {
      title: str(s.title, 80),
      detail: str(s.detail, 200),
      start, end,
      ingredients: (Array.isArray(s.ingredients) ? s.ingredients : []).slice(0, 15)
        .map((i) => ({ name: str(i.name, 60), amount: str(i.amount, 40) })),
      warning: s.warning && s.warning.title ? { title: str(s.warning.title, 60), text: str(s.warning.text, 200) } : null,
      timer: s.timer ? Math.min(7200, Math.max(10, Math.round(num(s.timer)))) : null,
      look: { text: str(s.look?.text, 120), at: Math.max(0, num(s.look?.at, end - 2)) },
    };
  });
  return {
    title: str(d.title, 80) || "Your recipe",
    minutes: Math.round(num(d.minutes, 0)),
    prep: (Array.isArray(d.prep) ? d.prep : []).slice(0, 6).map((p) => str(p, 160)),
    ingredients: (Array.isArray(d.ingredients) ? d.ingredients : []).slice(0, 40)
      .map((i) => ({ group: str(i.group, 40), name: str(i.name, 60), amount: str(i.amount, 40) })),
    steps,
    flags: (Array.isArray(d.flags) ? d.flags : []).slice(0, 8)
      .map((f) => ({ item: str(f.item, 60), value: str(f.value, 60), why: str(f.why, 220), at: num(f.at, 0) })),
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "The server has no Gemini key yet." });

  const { url, description } = req.body || {};
  if (!url || !isYouTube(url)) return res.status(400).json({ error: "Paste a public YouTube link." });

  const parts = [
    { file_data: { file_uri: url } },
    { text: PROMPT + (description ? `\n\nThe video's description says:\n${str(description, 4000)}` : "") },
  ];

  const started = Date.now();
  let j = null, lastErr = "The AI couldn't read this video.";
  try {
    outer: for (const model of [...new Set(MODELS)]) {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (Date.now() - started > 150000) break outer;  // stay well under Vercel's 300 s limit
        const left = 280000 - (Date.now() - started);
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2, mediaResolution: "MEDIA_RESOLUTION_LOW" } }),
          signal: AbortSignal.timeout(Math.max(5000, left)),
        });
        const body = await r.json().catch(() => ({}));
        if (r.ok) {
          const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
          let parsed = null;
          try {
            const raw = JSON.parse(text.replace(/^```(json)?|```$/g, "").trim());
            const list = Array.isArray(raw?.recipes) ? raw.recipes : Array.isArray(raw) && raw.length > 1 && raw.every((x) => x && (x.steps || x.instructions)) ? raw : null;
            if (list) {
              const recipes = list.slice(0, 6).map(clean).filter((x) => x.steps.length);
              if (recipes.length > 1) parsed = { recipes };
              else if (recipes.length === 1) parsed = recipes[0];
            } else parsed = clean(raw);
          } catch {}
          if (parsed && (parsed.recipes || parsed.steps.length)) { j = parsed; break outer; }
          lastErr = "No cooking steps found in this video.";
          continue outer;                            // empty or unreadable answer: try the next model
        }
        lastErr = body?.error?.message || lastErr;
        const busy = [429, 500, 503].includes(r.status);
        if (r.status === 404) continue outer;      // model not available: try the next one
        if (!busy) return res.status(502).json({ error: lastErr });
        await wait(1500 * (attempt + 1));         // busy: wait, retry, then move to the next model
      }
    }
    if (!j) {
      if (lastErr.startsWith("No cooking steps")) return res.status(422).json({ error: "Couldn't find cooking steps in this video. Videos where someone explains the steps (not just music) work best." });
      return res.status(503).json({ error: Date.now() - started > 150000 ? "This video took too long to read. Try a shorter video (under 10 minutes), or try again." : "The AI is busy right now. Wait a minute and tap Try again, or use the potato fry demo." });
    }
    return res.status(200).json(j);
  } catch (e) {
    if (e?.name === "TimeoutError") return res.status(504).json({ error: "This video took too long to read. Try a shorter video, or try again." });
    return res.status(502).json({ error: "Couldn't reach the AI. Try again in a minute." });
  }
}
