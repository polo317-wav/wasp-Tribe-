/* Fenster: die Knöpfe in den Titelleisten, die Taskleiste und das Menü. Dieselbe Datei liegt bei WASP CHOPPER und bei Wasptribe */
{
const wins = [...document.querySelectorAll(".win")], list = document.getElementById("mlist"), menu = document.getElementById("mopen"), rows = [...list.querySelectorAll('a[href^="#"]')], tasks = [...document.querySelectorAll(".task a, .icons a")];
const set = (w, open) => { if (w.classList.contains("zu") !== open) return; w.classList.toggle("zu", !open); w.querySelector(".wk button").setAttribute("aria-expanded", open); dispatchEvent(new Event("resize")); };
for (const w of wins) {
  const bar = w.querySelector(":scope > .tb"), shut = () => w.classList.contains("zu");
  bar.insertAdjacentHTML("beforeend", `<span class="wk"><button type="button" aria-label="Fenster ein- und ausklappen" aria-expanded="${!shut()}">_</button><i aria-hidden="true">O</i><i aria-hidden="true">X</i></span>`);
  bar.addEventListener("click", (e) => { if (e.target.closest("a")) return; if (shut()) set(w, true); else if (e.target.closest(".wk button, .wk i:last-child")) set(w, false); });
}
/* ein Link in ein eingeklapptes Fenster klappt es auf */
window.fenster = (e) => { const w = e?.closest(".win"); if (w) set(w, true); };
const target = (hash) => { try { return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; } catch { return null; } };
addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a) window.fenster(target(a.hash)); }, true);
addEventListener("hashchange", () => window.fenster(target(location.hash))); { const e = target(location.hash); if (e?.closest(".win.zu")) { window.fenster(e); e.scrollIntoView(); } }
/* welches Fenster gerade oben liegt, steht gedrückt in der Taskleiste */
let at = null, due = false; const spots = rows.map((a) => target(a.hash));
const look = () => { due = false; const y = innerHeight * .4, e = spots.findLast((s) => s.getBoundingClientRect().top < y); if (e === at) return; at = e; for (const a of [...rows, ...tasks]) if (a.hash === `#${e?.id}`) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); };
const ask = () => { if (!due) { due = true; requestAnimationFrame(look); } }; addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); look();
menu.onclick = () => { list.showModal(); menu.setAttribute("aria-expanded", "true"); (rows.find((a) => a.hasAttribute("aria-current")) ?? rows[0]).focus({ preventScroll: true }); }; list.addEventListener("close", () => menu.setAttribute("aria-expanded", "false"));
list.onclick = (e) => { if (e.target === list || e.target.closest("a")) list.close(); };
list.onkeydown = (e) => { const all = [...list.querySelectorAll("a")], d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); all[(all.indexOf(document.activeElement) + d + all.length) % all.length].focus(); } };
}
