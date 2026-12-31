/* Gästebuch: Kommentare mit 1 bis 5 Sternen. Dieselbe Datei liegt bei WASP CHOPPER und bei Wasptribe. Jeder Eintrag ist ein offenes
 * Issue im Projekt auf GitHub, dessen Titel mit „Gästebuch“ oder „Guestbook“ beginnt, die Sterne stehen im Titel. Wer dort eines
 * schließt, nimmt den Eintrag von der Seite. Die Seite liest nur; geschrieben wird bei GitHub. Alles Fremde kommt als reiner Text hinein */
{
const box = document.getElementById("gaestebuch"), $g = id => document.getElementById(id), REPO = box.dataset.repo, GH = `https://github.com/${REPO}`;
const en = () => document.documentElement.lang === "en", T = (de, eng) => (en() ? eng : de), KOPF = /^\s*(gästebuch|guestbook)/i, STUFE = 6;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const zahl = n => n.toLocaleString(en() ? "en" : "de", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
let rows = null, state = "warten", shown = STUFE, note = null, stars = 0, sent = false;

const lies = i => {
  const s = i.title.match(/★/g)?.length ?? +(i.title.match(/([1-5])\s*(?:\/|von|of)\s*5/i)?.[1] ?? 0);
  let t = (i.body ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*#+ .*$/gm, "").replace(/^_No response_$/gm, "").replace(/!\[[^\]]*\]\([^)]*\)|<img[^>]*>/gi, "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (t.length > 700) t = t.slice(0, 700).trimEnd() + " …";
  return { name: i.user?.login ?? "?", stars: Math.min(5, s), text: t, date: new Date(i.created_at), url: `${GH}/issues/${i.number}`, answers: i.comments };
};
const reihe = (n, big) => { const e = el("span", "gb-sterne" + (big ? " gross" : "")), i = el("i"); i.style.width = `${n * 20}%`; e.setAttribute("role", "img"); e.setAttribute("aria-label", T(`${Number.isInteger(n) ? n : zahl(n)} von 5 Sternen`, `${Number.isInteger(n) ? n : zahl(n)} of 5 stars`)); e.append(i); return e; };

function draw() {
  const kopf = $g("gbKopf"), list = $g("gbListe"), more = $g("gbMehr");
  kopf.textContent = ""; list.textContent = ""; more.hidden = true;
  if (state !== "da") {
    kopf.append(el("p", "", state === "fehler" ? T("Die Einträge lassen sich gerade nicht laden.", "The entries cannot be loaded right now.") : T("Lade die Einträge …", "Loading the entries …")));
    if (state === "fehler") { const a = el("a", "", T("Auf GitHub ansehen", "See them on GitHub")); a.href = `${GH}/issues`; kopf.append(a); }
    return;
  }
  if (!rows.length) { kopf.append(el("p", "", T("Noch kein Eintrag. Schreib den ersten!", "No entry yet. Write the first one!"))); return; }
  const last = new Map(); for (const r of rows) if (r.stars && !last.has(r.name)) last.set(r.name, r.stars);   // (one voice each: the newest)
  if (last.size) { const m = [...last.values()].reduce((a, b) => a + b, 0) / last.size; kopf.append(reihe(m, true), el("b", "", zahl(m))); }
  kopf.append(el("span", "", rows.length === 1 ? T("1 Eintrag", "1 entry") : T(`${rows.length} Einträge`, `${rows.length} entries`)));
  for (const r of rows.slice(0, shown)) {
    const li = el("li"), top = el("div", "gb-wer"), who = el("a", "", r.name), when = el("time", "", r.date.toLocaleDateString(en() ? "en-GB" : "de", { day: "numeric", month: "long", year: "numeric" }));
    who.href = r.url; when.dateTime = r.date.toISOString();
    top.append(who); if (r.stars) top.append(reihe(r.stars)); top.append(when);
    li.append(top); if (r.text) li.append(el("p", "", r.text));
    if (r.answers) { const a = el("a", "gb-antwort", r.answers === 1 ? T("1 Antwort lesen", "Read 1 reply") : T(`${r.answers} Antworten lesen`, `Read ${r.answers} replies`)); a.href = r.url; li.append(a); }
    list.append(li);
  }
  more.hidden = rows.length <= shown; more.textContent = T("Mehr Einträge", "More entries");
}
const say = (de, eng, bad) => { note = [de, eng, bad]; const s = $g("gbNote"); s.textContent = T(de, eng); s.classList.toggle("bad", !!bad); };
async function load(fresh) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/issues?state=open&per_page=100`, fresh ? { cache: "no-store" } : {});
    if (!r.ok) throw new Error(r.status);
    rows = (await r.json()).filter(i => !i.pull_request && KOPF.test(i.title)).map(lies).sort((a, b) => b.date - a.date);
    state = "da";
  } catch { if (!rows) state = "fehler"; }
  draw();
}
for (const r of box.querySelectorAll(".gb-wahl input")) r.addEventListener("change", () => { stars = +r.value; $g("gbBalken").style.width = `${stars * 20}%`; if (note?.[2]) say("", ""); });
$g("gbGo").addEventListener("click", e => {
  if (!stars) { e.preventDefault(); say("Wähl zuerst 1 bis 5 Sterne.", "Pick 1 to 5 stars first.", true); box.querySelector(".gb-wahl input").focus(); return; }
  const q = new URLSearchParams({ title: `${T("Gästebuch", "Guestbook")}: ${"★".repeat(stars)}${"☆".repeat(5 - stars)}` });
  if (box.dataset.form) q.set("template", box.dataset.form);
  q.set(box.dataset.form ? "text" : "body", $g("gbText").value.trim());
  $g("gbGo").href = `${GH}/issues/new?${q}`; sent = true;
  say("GitHub öffnet sich mit deinem Eintrag. Drück dort noch auf „Create“, dann steht er hier.", "GitHub opens with your entry. Press “Create” there, then it shows up here.");
});
$g("gbMehr").addEventListener("click", () => { const n = shown; shown += STUFE; draw(); $g("gbListe").children[n]?.querySelector("a").focus(); });
document.addEventListener("visibilitychange", () => { if (sent && !document.hidden) load(true); });   // (back from GitHub: the own entry is there)
new MutationObserver(() => { draw(); if (note) say(...note); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
new IntersectionObserver((seen, o) => { if (seen.some(e => e.isIntersecting)) { o.disconnect(); load(); } }, { rootMargin: "500px" }).observe(box);
draw();
}
