{
const $ = id => document.getElementById(id);
/* the wasp's head from the start image */
{ const c = $("head").getContext("2d"); c.fillStyle = "#13100a"; for (let p = 0; p < 8; p++) for (let x = 0; x < 128; x++) { const b = parseInt(SPLASH.substr((p * 128 + x) * 2, 2), 16); for (let r = 0; r < 8; r++) if (!(b >> (7 - r) & 1)) c.fillRect(x, p * 8 + r, 1, 1); } }

/* how far a full turn of CUTOFF and RESONANCE reaches: from, to of LPF, HPF and BPF, as in firmware/filter-types.json */
const RANGES = [
  [[24, 127, 0, 60], [0, 96, 0, 64], [34, 104, 24, 76]],
  [[8, 120, 56, 122], [0, 112, 60, 122], [18, 112, 60, 122]],
  [[34, 127, 72, 124], [10, 108, 68, 122], [44, 116, 76, 124]],
];
document.querySelectorAll(".styles > div").forEach((e, i) => {
  const bar = (from, to) => `<i style="left:${from / 1.27}%;right:${100 - to / 1.27}%"></i>`;
  e.insertAdjacentHTML("beforeend", `<ul class="range"><li aria-hidden="true"><b></b><span>CUTOFF</span><span>RESONANCE</span></li>${RANGES[i].map(([a, b, c, d], k) => { const name = ["LPF", "HPF", "BPF"][k]; return `<li><b aria-label="${name}: CUTOFF ${a} bis ${b}, RESONANCE ${c} bis ${d}" role="img">${name}</b><em>${bar(a, b)}</em><em>${bar(c, d)}</em></li>`; }).join("")}</ul>`);
});
$("slotmap").innerHTML = [["Platz 1 bis 999", [["osc", 60, "18"], ["osc", 256, "Hacktribe"], ["none", 226, ""], ["own", 499, "deine Samples"]]]].map(([n, p]) => `<div><b>${n}</b><span>${p.map(([c, w, t]) => `<i class="${c}" style="flex:${w}">${t}</i>`).join("")}</span></div>`).join("");

/* sample packer */
{ let list = [], player = null;
  const size = n => (n / 1048576).toLocaleString("de", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const say = t => { $("pmsg").textContent = t; }, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const wrong = s => !allowed(s.slot) || list.some(o => o !== s && o.slot === s.slot);
  function sound(s) { return s.channels ? s : { ...s, ...readWav(s.raw) }; }
  function draw() {
    const ul = $("plist"); ul.textContent = ""; list.sort((a, b) => a.slot - b.slot);
    for (const s of list) {
      const li = el("li", wrong(s) ? "bad" : ""), n = el("input"), t = el("input"), hear = el("button", "btn", "Hören"), off = el("button", "btn", "Weg");
      n.type = "number"; n.min = 501; n.max = 999; n.value = s.slot; n.setAttribute("aria-label", `Platz von ${s.name}`); n.onchange = () => { s.slot = Math.round(+n.value) || s.slot; draw(); };
      t.value = s.name; t.maxLength = 15; t.setAttribute("aria-label", `Name auf Platz ${s.slot}`); t.onchange = () => { s.name = t.value = cleanName(t.value); };
      const secs = (s.raw ? s.frames : s.channels[0].length) / s.rate;
      hear.onclick = () => { player ??= new (window.AudioContext || window.webkitAudioContext)(); player.resume(); const w = sound(s), b = player.createBuffer(w.channels.length, w.channels[0].length, w.rate); w.channels.forEach((c, i) => b.copyToChannel(c, i)); draw.src?.stop(); draw.src = player.createBufferSource(); draw.src.buffer = b; draw.src.connect(player.destination); draw.src.start(); };
      off.onclick = () => { list = list.filter(o => o !== s); draw(); };
      li.append(n, t, hear, off, el("small", "", `${secs.toLocaleString("de", { maximumFractionDigits: 2 })} s, ${(s.raw ? s.count : s.channels.length) > 1 ? "Stereo" : "Mono"}`)); ul.append(li);
    }
    const used = list.reduce((n, s) => n + audioBytes(s), 0), bad = list.filter(wrong).length;
    $("pbar").style.width = Math.min(100, used / MEMORY * 100) + "%"; $("pbar").style.background = used > MEMORY ? "#ff7a59" : "";
    $("pmem").textContent = `${list.length} Samples, ${size(used)} von 25 MB` + (used > MEMORY ? ". Zu viel: nimm Samples raus oder wandle in Mono." : "") + (bad ? `. ${bad} auf einem Platz, der nicht geht oder doppelt ist: ändern oder neu nummerieren.` : "");
    for (const id of ["prenum", "pemu", "pclear"]) $(id).disabled = !list.length;
    $("psave").disabled = !list.length || bad > 0 || used > MEMORY;
  }
  async function take(files) {
    const failed = [], notes = []; let n = 0, i = 0, own = 0; files = [...files];
    for (const f of files.filter(f => /\.zip$/i.test(f.name))) { files.splice(files.indexOf(f), 1); say(`Packe ${f.name} aus ...`); try { files.push(...(await unpack(f)).filter(e => /\.(wav|aiff?|mp3|flac|ogg|m4a|all)$/i.test(e.name))); } catch (e) { failed.push(`${f.name}: ${e.message}`); } }
    files = files.sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
    for (const f of files) {
      say(`Lese ${++i} von ${files.length}: ${f.name}`);
      try {
        if (/\.all$/i.test(f.name)) { const r = readSampleFile(new Uint8Array(await f.arrayBuffer())); let moved = 0; for (const s of r.list) { s.was = s.slot; if (!allowed(s.slot) || list.some(o => o.slot === s.slot)) { const slot = nextSlot(new Set(list.map(o => o.slot)), +$("pfrom").value || 501); if (slot !== null) { s.slot = slot; moved++; } } list.push(s); n++; } if (moved) notes.push(`${moved} Samples aus ${f.name} auf freie Plätze gelegt.`); if (r.bad.length) failed.push(`${r.bad.length} Einträge aus ${f.name} sind kaputt`); continue; }
        const blue = blueSound(f.name); if (blue?.own) { own++; continue; }
        const w = await decode(f), slot = nextSlot(new Set(list.map(s => s.slot)), +$("pfrom").value || 501);
        if (slot === null) { failed.push("alle Plätze sind voll"); break; }
        if ($("pmono").value === "mono" && w.channels.length > 1) w.channels = [w.channels[0].map((v, k) => (v + w.channels[1][k]) / 2)];
        list.push({ slot, name: cleanName(blue ? blue.name : f.name.replace(/\.\w+$/, "")), blue: blue?.number, ...w }); n++;
      } catch (e) { failed.push(`${f.name}: ${e.message}`); }
    }
    if (own) notes.push(`${own} Oszillatoren der blauen weggelassen, die macht das Gerät selbst.`);
    draw(); say(`${n} dazugekommen.${notes.length ? " " + notes.join(" ") : ""}${failed.length ? " Nicht geklappt: " + failed.join("; ") : ""}`);
  }
  $("pfiles").onchange = async e => { await take(e.target.files); e.target.value = ""; };
  const drop = $("drop"); drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); }; drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); take(e.dataTransfer.files); };
  $("prenum").onclick = () => { const seen = new Set(); let from = +$("pfrom").value || 501, rest = 0; for (const s of list) { const slot = nextSlot(seen, from); if (slot === null) { rest++; continue; } s.slot = slot; seen.add(slot); from = slot; } draw(); say(rest ? `${rest} Samples passen nicht mehr.` : "Neu nummeriert. Alte Patterns stellst du unten auf die neuen Plätze um."); };
  $("pclear").onclick = () => { list = []; draw(); say(""); };
  $("pemu").onclick = async () => { try { say("Lege die Karte ein ..."); await wasp.samples(buildSampleFile(list)); say(wasp.state.on ? "Im Emulator: Die Karte liegt drin, er startet neu. Deine Samples stehen am Rad SAMPLE/OSC ab 501." : "Die Karte liegt drin. Schalte den Emulator ein, deine Samples stehen am Rad SAMPLE/OSC ab 501."); } catch (e) { say(e.message); } };
  $("psave").onclick = async () => {
    try {
      const data = new Blob([buildSampleFile(list)], { type: "application/octet-stream" }), done = `Gespeichert. Datei nach KORG/wasptribe/Sample/ auf die Karte legen, die alte vorher sichern, neu einschalten.`;
      const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = "e2sSample.all"; a.click(); window.waspPacked = data; dispatchEvent(new Event("wasp-packed")); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
      say(done);
    } catch (e) { say(`Nicht gespeichert: ${e.message ?? e}`); }
  };
  const told = t => { $("tmsg").textContent = t; };
  $("tfile").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      if (list.some(wrong)) throw new Error("Im Packer liegt ein Sample auf einem Platz, der nicht geht oder doppelt ist");
      const input = new Uint8Array(await f.arrayBuffer()), from = $("tfrom").value, blue = readPatternFile(input).blue;
      if (from === "blue" && !blue) throw new Error("Diese Datei kommt nicht von einer Groovebox ohne Hacktribe. Stell oben ein, woher sie kommt");
      if (from !== "blue" && blue) throw new Error("Diese Datei kommt von einer Groovebox ohne Hacktribe. Stell das oben ein");
      const r = movePatterns(input, list, { korg: from === "korg", fileName: f.name }), data = new Blob([r.bytes], { type: "application/octet-stream" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = r.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); window.waspPatterns = [r.name, data]; dispatchEvent(new Event("wasp-packed"));
      const names = r.missing.slice(0, 5).map(n => r.blue ? `${n} ${BLUE[n - 1] ?? ""}`.trim() : n).join(", ") + (r.missing.length > 5 ? " ..." : "");
      told([`${r.count} Patterns gespeichert, ${r.moved} Parts umgestellt.`, r.near ? `${r.near} Parts nutzen X oder VPM der blauen: Sie bekommen den ähnlichsten Klang von Hacktribe.` : "", r.missing.length ? `Diese Klänge liegen nicht im Packer und bleiben stumm: ${names}` : ""].filter(Boolean).join(" "));
    } catch (e) { told(`Nicht umgestellt: ${e.message ?? e}`); }
  };
  draw(); }

/* the bar on top is the firmware's title band: it names the section you are in, dark on yellow and yellow on dark; MENU opens the list */
{ const list = $("mlist"), rows = [...list.querySelectorAll("a")], bar = document.querySelector(".top"), parts = rows.map(a => document.querySelector(a.hash)), smooth = window.Lenis && new Lenis({ autoRaf: true, lerp: .13, anchors: true });
  let at = -2;
  const where = () => { const y = innerHeight * .4; let i = parts.findLastIndex(e => e.getBoundingClientRect().top < y); if (i === at) return; at = i; $("where").textContent = i < 0 ? "" : rows[i].firstChild.textContent; rows.forEach((a, k) => a.toggleAttribute("aria-current", k === i)); };
  const ground = () => bar.classList.toggle("lit", !document.elementsFromPoint(innerWidth / 2, 60).some(e => e.matches(".tour,.yellow,.y")));
  let due = false; const look = () => { due = false; where(); ground(); }; addEventListener("scroll", () => { if (!due) { due = true; requestAnimationFrame(look); } }, { passive: true }); addEventListener("resize", look); look();
  $("mopen").onclick = () => { list.showModal(); smooth?.stop(); rows[Math.max(0, at)].focus(); }; $("mexit").onclick = () => list.close(); list.onclose = () => smooth?.start();
  list.onclick = e => { if (e.target === list || e.target.closest("a")) { list.close(); smooth?.start(); } };
  list.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); rows[(rows.indexOf(document.activeElement) + d + rows.length) % rows.length].focus(); } }; }

/* tutorial */
{ let now = -1, start = null, timer = 0;
  $("less").innerHTML = TUTORIAL.map(t => `<li><h3>${t.title}</h3><p>${t.here}</p><p><b>Am Gerät:</b> ${t.device}</p></li>`).join("");
  const state = () => wasp.state;
  const clear = () => document.querySelectorAll(".aim").forEach(e => e.classList.remove("aim"));
  function step(i) {
    clear(); clearInterval(timer); now = i; const t = TUTORIAL[i], g = $("guide"); g.hidden = !t; if (!t) return;
    g.children[0].textContent = `${i + 1} von ${TUTORIAL.length}: ${t.title}`; g.children[1].textContent = t.here; g.children[2].textContent = `Am Gerät: ${t.device}`;
    $("gnext").textContent = i === TUTORIAL.length - 1 ? "Fertig" : "Weiter";
    const e = [...document.querySelectorAll(t.aim)].filter(n => !n.hidden).pop(); if (t.when) e.classList.add("aim"); e.scrollIntoView({ block: t.when ? "center" : "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    start = state(); if (t.when) timer = setInterval(() => { if (t.when(state(), start)) { clearInterval(timer); clear(); g.children[1].textContent = "Genau so. Weiter geht's gleich."; timer = setTimeout(() => step(i + 1), 1600); } }, 150);
  }
  $("gstart").onclick = () => step(0); $("gnext").onclick = () => step(now + 1); $("gend").onclick = () => step(-1); }
}
/* WASP CHOPPER's version as its own site names it; the one in the page stays if that cannot be read */
fetch("/wasp-chopper/emulator/fw/firmware.json").then(r => r.json()).then(j => { if (/^\d+(\.\d+){2,3}$/.test(j.version)) document.getElementById("chv").textContent = j.version; }).catch(() => {});
