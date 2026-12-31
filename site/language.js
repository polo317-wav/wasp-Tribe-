/* German or English: the page is written in German, english() has the other one. New text is translated as it appears. */
{ const LABELS = ["aria-label", "alt", "label", "placeholder"], german = new WeakMap(), ours = new WeakMap(); let lang = "de", watch = null;
  const put = (node, name, now, set) => {
    const seen = ours.get(node) ?? {}; if (now === null || seen[name] === now) return;                       // null: no such label; else our own writing comes back
    const from = german.get(node) ?? {}; from[name] = now; german.set(node, from); const to = english(now); if (to === null || to === now) return;
    seen[name] = to; ours.set(node, seen); set(to);
  };
  const one = n => {
    if ((n.nodeType === 1 ? n : n.parentElement)?.closest("[data-selbst]")) return;                                // writes both languages itself (gaeste.js)
    if (n.nodeType === 3) { if (!/^(SCRIPT|STYLE|PRE|CODE|TEXTAREA)$/.test(n.parentNode?.nodeName)) put(n, "text", n.data, t => { n.data = t; }); return; }
    if (n.nodeType === 1) for (const a of LABELS) put(n, a, n.getAttribute(a), t => n.setAttribute(a, t));
  };
  const all = (root, f) => { f(root); const w = document.createTreeWalker(root, 5); while (w.nextNode()) f(w.currentNode); };
  const back = n => { const from = german.get(n), to = ours.get(n); if (!from) return; for (const [k, v] of Object.entries(from)) if (to?.[k] !== undefined) { if (k === "text") { if (n.data === to[k]) n.data = v; } else if (n.getAttribute(k) === to[k]) n.setAttribute(k, v); } german.delete(n); ours.delete(n); };
  function use(to, tell) {
    lang = to; document.documentElement.lang = to; for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === to));
    watch?.disconnect(); watch = null;
    if (to === "en") { all(document.body, one); watch = new MutationObserver(list => { for (const m of list) { if (m.type === "childList") m.addedNodes.forEach(n => all(n, one)); else one(m.target); } }); watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: LABELS }); }
    else all(document.body, back);
    if (tell) try { localStorage.setItem("wasptribe.lang", to); } catch { /* only for this visit */ }
  }
  for (const b of document.querySelectorAll("[data-lang]")) b.onclick = () => use(b.dataset.lang, true);
  let first = null; try { first = localStorage.getItem("wasptribe.lang"); } catch { /* no storage */ }
  if ((first ?? (/^de/i.test(navigator.language) ? "de" : "en")) === "en") use("en");
}
