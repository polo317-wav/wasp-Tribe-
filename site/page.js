{
const $ = id => document.getElementById(id);
/* the wasp's head from the start image */
{ const c = $("head").getContext("2d"); c.fillStyle = "#fbd200"; for (let p = 0; p < 8; p++) for (let x = 0; x < 128; x++) { const b = parseInt(SPLASH.substr((p * 128 + x) * 2, 2), 16); for (let r = 0; r < 8; r++) if (!(b >> (7 - r) & 1)) c.fillRect(x, p * 8 + r, 1, 1); } }

/* slopes, straight from the filter model of the emulator */
{ const svg = $("curves"), f0 = 200, at = (f, n, g = 200) => -10 * Math.log10(1 + (f / g) ** 2) * n;
  const draw = () => { const w = svg.clientWidth || 500, h = 320, x = f => 40 + (Math.log2(f / 50) / 6.4) * (w - 100), y = d => 20 + -d / 60 * (h - 60);
    const lines = [["12 dB", 2, .35], ["18 dB", 3, .5], ["24 dB", 4, .7], ["48 dB", 8, 1]];
    svg.innerHTML = [0, -20, -40, -60].map(d => `<path d="M40 ${y(d)}H${w - 56}" stroke="#3a382f"/><text x="2" y="${y(d) + 5}">${d}</text>`).join("") + [100, 1000].map(f => `<text x="${x(f) - 16}" y="${h - 8}">${f < 1000 ? f + " Hz" : "1 kHz"}</text>`).join("") +
      lines.map(([n, k, o]) => { let p = "", last = 50; for (let f = 50; f < 4200; f *= 1.04) { const d = at(f, k); if (d < -60) break; p += `${p ? "L" : "M"}${x(f).toFixed(1)} ${y(d).toFixed(1)}`; last = f; } return `<path d="${p}" fill="none" stroke="#fbd200" stroke-width="4" opacity="${o}"/><text x="${Math.min(x(last) + 6, w - 50)}" y="${Math.min(y(at(last, k)), h - 40) - (k === 8 ? 0 : k === 4 ? 0 : 6)}">${n}</text>`; }).join(""); };
  const ro = new ResizeObserver(draw); ro.observe(svg); }
$("slotmap").innerHTML = [["Hacktribe", [["osc", 500, "Oszillatoren"], ["own", 499, "deine Samples"]]], ["Wasptribe", [["osc", 45, ""], ["own", 403, "deine Samples"], ["osc", 79, "Osz."], ["own", 499, "deine Samples"]]]].map(([n, p]) => `<div><b>${n}</b><span>${p.map(([c, w, t]) => `<i class="${c}" style="flex:${w}">${t}</i>`).join("")}</span></div>`).join("");

/* sample packer */
{ let list = [], player = null;
  const KEY = { korg: "ab 19", hacktribe: "ab 501" }, size = n => (n / 1048576).toLocaleString("de", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const say = t => { $("pmsg").textContent = t; }, base = () => $("pbase").value, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const wrong = s => !allowed(s.slot, base()) || list.some(o => o !== s && o.slot === s.slot);
  function sound(s) { return s.channels ? s : { ...s, ...readWav(s.raw) }; }
  function draw() {
    const ul = $("plist"); ul.textContent = ""; list.sort((a, b) => a.slot - b.slot);
    for (const s of list) {
      const li = el("li", wrong(s) ? "bad" : ""), n = el("input"), t = el("input"), hear = el("button", "btn", "Hören"), off = el("button", "btn", "Weg");
      n.type = "number"; n.min = 19; n.max = 999; n.value = s.slot; n.setAttribute("aria-label", `Platz von ${s.name}`); n.onchange = () => { s.slot = Math.round(+n.value) || s.slot; draw(); };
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
    const failed = []; let n = 0, i = 0; files = [...files].sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
    for (const f of files) {
      say(`Lese ${++i} von ${files.length}: ${f.name}`);
      try {
        if (/\.all$/i.test(f.name)) { const r = readSampleFile(new Uint8Array(await f.arrayBuffer())); for (const s of r.list) { list.push(s); n++; } if (r.bad.length) failed.push(`${r.bad.length} Einträge aus ${f.name} sind kaputt`); continue; }
        const w = await decode(f), slot = nextSlot(new Set(list.map(s => s.slot)), Math.max(+$("pfrom").value || 19, 19), base());
        if (slot === null) { failed.push("alle Plätze sind voll"); break; }
        if ($("pmono").value === "mono" && w.channels.length > 1) w.channels = [w.channels[0].map((v, k) => (v + w.channels[1][k]) / 2)];
        list.push({ slot, name: cleanName(f.name.replace(/\.\w+$/, "")), ...w }); n++;
      } catch (e) { failed.push(`${f.name}: ${e.message}`); }
    }
    draw(); say(`${n} dazugekommen.${failed.length ? " Nicht geklappt: " + failed.join("; ") : ""}`);
  }
  $("pfiles").onchange = async e => { await take(e.target.files); e.target.value = ""; };
  const drop = $("drop"); drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); }; drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); take(e.dataTransfer.files); };
  $("pbase").onchange = () => { $("pfrom").value = base() === "korg" ? 19 : 501; draw(); };
  $("prenum").onclick = () => { const seen = new Set(); let from = Math.max(+$("pfrom").value || 19, 19), rest = 0; for (const s of list) { const slot = nextSlot(seen, from, base()); if (slot === null) { rest++; continue; } s.slot = slot; seen.add(slot); from = slot; } draw(); say(rest ? `${rest} Samples passen nicht mehr.` : "Neu nummeriert. Alte Patterns zeigen jetzt vielleicht auf andere Samples."); };
  $("pclear").onclick = () => { list = []; draw(); say(""); };
  $("pemu").onclick = () => { try { wasp.add(list.filter(s => allowed(s.slot, "korg")).map(sound)); say("Im Emulator. Der gewählte Part spielt das erste Sample, die anderen stehen in der Liste OSC / Sample."); } catch (e) { say(e.message); } };
  $("psave").onclick = async () => {
    try {
      const data = new Blob([buildSampleFile(list, base())], { type: "application/octet-stream" }), done = `Gespeichert. Datei nach KORG/${base() === "korg" ? "blechtribe" : "hacktribe"}/Sample/ auf die Karte legen, die alte vorher sichern, neu einschalten.`;
      const d = window.claude?.use ? await window.claude.use("downloads") : null;
      if (d) await d.save({ filename: "e2sSample.all", data });
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = "e2sSample.all"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
      say(done);
    } catch (e) { say(`Nicht gespeichert: ${e.message ?? e}`); }
  };
  draw(); }

/* tutorial */
{ let now = -1, start = null, timer = 0;
  $("less").innerHTML = TUTORIAL.map(t => `<li><h3>${t.title}</h3><p>${t.here}</p><p><b>Am Gerät:</b> ${t.device}</p></li>`).join("");
  const state = () => { const s = wasp.state, a = s.pattern.parts[s.part]; return { playing: s.playing, part: s.part, mode: s.mode, filter: a.filter, cutoff: a.cutoff, ifx: a.ifxOn ? a.ifx : 0, x: s.pattern.x, steps: s.pattern.parts.map(p => p.steps.map(q => q.on + "," + q.note + "," + q.vel).join()).join("|") }; };
  const clear = () => document.querySelectorAll(".aim").forEach(e => e.classList.remove("aim"));
  function step(i) {
    clear(); clearInterval(timer); now = i; const t = TUTORIAL[i], g = $("guide"); g.hidden = !t; if (!t) return;
    g.children[0].textContent = `${i + 1} von ${TUTORIAL.length}: ${t.title}`; g.children[1].textContent = t.here; g.children[2].textContent = `Am Gerät: ${t.device}`;
    $("gnext").textContent = i === TUTORIAL.length - 1 ? "Fertig" : "Weiter";
    if (t.mode) $(`m-${t.mode}`).click();
    const e = document.querySelector(t.aim); if (t.when) e.classList.add("aim"); e.scrollIntoView({ block: t.when ? "center" : "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    start = state(); if (t.when) timer = setInterval(() => { if (t.when(state(), start)) { clearInterval(timer); clear(); g.children[1].textContent = "Genau so. Weiter geht's gleich."; timer = setTimeout(() => step(i + 1), 1600); } }, 150);
  }
  $("gstart").onclick = () => step(0); $("gnext").onclick = () => step(now + 1); $("gend").onclick = () => step(-1); }
}
