/**
 * Pattern files moved onto the slots of the sample packer. A part names its oscillator or sample by its number (16 bit, counted from 0); on the
 * blue Electribe 2, on Korg's red one and with Hacktribe the same number is another sound. Everything else in a pattern counts the same in all
 * three (filters, modulation, insert effects; measured in the firmware 2.02), so only these two bytes of a part change, and the file's mark.
 */
const HEAD = 0x10100, HEAD_ONE = 0x100, SIZE = 0x4000, PARTS = 16, PART = 0x800, NEXT = 0x330, OSC = 8;
/** The blue one's oscillators in its order, as its display names them. */
export const BLUE = "SubBeef|Lazy|Echoes|Lay|Hardstyle|Hardcore|Southpaw|8BitGrime|Noiz|HiKnock|LoKnock|Tronica|HiClicky|LoClicky|Subsonic|Threed|Lololow|Risky|ShortBoom|AttackEight|PureEight|UltraEight|SnipEight|ShortNine|PureNine|BoostNine|Harder|BitBreak|Finger|Filthy|Visual|Breaker|Urban|Roomy|Studio|Twinkling|Hippy|Ringy|Womp|Hip|Jungle|EastCoast|Jazz|Rock|Warm|Breaks|80'sR&B1|80'sR&B2|80'sR&B3|DDD1|DoncaMatic|BeatVox1|BeatVox2|BeatVox3|Reverse1|Reverse2|Aftertaste|Sharp|Toofer|Clpsnr|Bosh|Wide|BreaksLofi|Beach|Hefty|Goodie|Steady|Tech|Lay|LoNine|HiNine|CompNine|PureEight|BodyEight|TrapEight|Shortate|LeanSnare|Seventy|DDD1|Nuxx|Oldie|Bigger|80'sR&B1|80'sR&B2|Jazz1|Jazz2|Snappy|Ambee|Verdy|Tubeverb|Open1|Open2|Oldskool|Hoppy|Ringy|OldBreaks|Piccolo|Jungla|EastCoast|D'n'B|Ambig|Juggler|DoncaMatic|Whip|Arcade|RimVox|Parched|Rimmy|AmbiRim|SnareVox|Waffle|Blast|Reverse1|Reverse2|PureEight|AmbEight|DirtySouth|PureNine|Mixed|Trap|Small|Clapper|Doubler|EastCoast|Liteclap|DDD1|Crispy|B.Boy|Crumbles|FingerSnap|NineClose1|NineOpen1|NineClose2|NineOpen2|EightClose1|EightOpen1|EightOpen2|CompClose|CompOpen|EastClose|EastOpen|DDD1Close|DDD1Open|WarmClose|WarmOpen|ZeeClose|ZeeOpen|RoomyClose|RoomyOpen|RockClose|RockOpen|JazzClose|JazzOpen|HoppyClose|HoppyOpen|PhaseClose|PhaseOpen|NuHopClose|NuHopOpen|RightClose|RightOpen|NoizClose|NoizOpen|GranClose|GranOpen|Ambi|Crackle|Hippy|Pump|Voice1|Voice2|Reverse|NineCym|HiCymbal|DoncaMatic|EastCoast|Rock|Synth|WhiteNoiz|RevCrash|NineRide|JazzRide1|JazzRide2|RockRide|ZeeRide|RevRide|Real Hi|Real MidHi|Real MidLo|Real Lo|Driven|Zee Hi|Zee Lo|OldSkool|Crunchy|E.Tom|Synth Hi1|Synth Mid1|Synth Lo1|Synth Hi2|Synth Lo2|TomEight|Conga1|Conga2|Conga3|Conga4|Conga5|Bongo1|Bongo2|Bongo3|Bongo4|Bongo5|Bongo6|Djembe1|Djembe2|Djembe3|Djembe4|Darbuka1|Darbuka2|Darbuka3|Darbuka4|Timbales Hi|Timbales Lo|CowBell1|CowBell2|CowBell3|Tambourine1|Tambourine2|Clave|Guiro|Cabasa|Shaker|WaveDrum1|WaveDrum2|WaveDrum3|WaveDrum4|WaveDrum5|WaveDrum6|WaveDrum7|WaveDrum8|ShakerHit|RimPerc|Wavestation|RimNine|RimEight|SynthShake|CowbellEight|DoncaCongaS|DoncaCongaL|DoncaMaracas|DoncaClaves|DoncaW.block|Synthclave|ClickRoll|GlitchDmg|MouthPop|Droplet|Rave|Whoo|Ohooo|ComOn|Nahh|Ahaa..|Haa|Baaa|Grun|Ahaaw|Paa|Hey|Doh|GlitchEey|BotVox1|BotVox2|NoizyVox|Noiser|Botox|ShockSonar|Quark|ebPerc|Needle|SqueakyBum|SynSiren|Bubble|Burp|Lux|Squirt|Degraded|Flyby|SonicDrop|LoZap|SubBang|Stabium|Futurize|LilChord|Ploinky|Strippa|BigChords|StarBurst|WishWash|BangPop|RegulatePop|TigerPad|LofiSynth|BlastBass|BenderBass|RockHit1|RockHit2|FormantBass|SynGrowl|BrassHit1|BrassHit2|StringsHit1|StringsHit2|BadOrch|CarmOrch|Sho2DOrch|V2Orch|Suspended|Jazz|Jazzy|Hop|OldBrass|Record|Rave|Oldie|SAW|BOOST-SAW|PULSE|TRIANGLE|SINE|DUAL-SAW|DUAL-SQU|DUAL-TRI|DUAL-SINE|OCT-SAW|OCT-SQU|OCT-TRI|OCT-SINE|UNI-SAW|UNI-SQU|UNI-TRI|UNI-SINE|SYNC-SAW|SYNC-SQU|SYNC-TRI|SYNC-SINE|CHIP-TRI 1|CHIP-TRI 2|CHIP-PULSE|CHIP-NOISE|RING-SAW|RING-SQU|RING-TRI|RING-SINE|X-SAW 1|X-SAW 2|X-SQUARE 1|X-SQUARE 2|X-TRI 1|X-TRI 2|X-SINE 1|X-SINE 2|VPM-SAW|VPM-SQUARE|VPM-TRI|VPM-SINE 1|VPM-SINE 2|VPM-SINE 3|VPM-SINE 4|SYN-SINE 1|SYN-SINE 2|SYN-SINE 3|SYN-SINE 4|SYN-SINE 5|SYN-SINE 6|SYN-SINE 7|HPF NOISE|LPF NOISE|LOFI NOISE|RES NOISE|M1 Piano|E.P.Roads|E.P.Wurly|Clav|M1 Organ|Brass Ens.|Tenor Sax|Alto Sax|Strings Ens.|Strings Pizz|Vox Pop Ah|Vox Pad|Vox Helium|A.Bass|E.Bass Finger|E.Bass Pick|E.Bass Slap|E.Bass Dist.|A.Guitar|E.Guitar1|E.Guitar2|Kalimba|Metal Bell|GamelanWave|Bell1|Bell2|Bell3|Bell4|Audio In".split("|");
/** Those the chip makes itself, and where Hacktribe has them. X and VPM have other knobs there: the closest one. */
const BLUE_OWN = {326:1,328:2,329:3,330:4,331:19,332:20,333:21,334:22,335:23,336:24,337:25,338:26,339:5,340:6,341:7,342:8,343:9,344:10,345:11,346:12,347:27,348:28,349:29,350:30,351:31,352:32,353:33,354:34,355:48,356:45,357:70,358:75,359:97,360:102,361:139,362:129,363:143,364:177,365:210,366:242,367:244,368:247,369:246,377:13,378:14,379:15,380:16,409:17};
const NEAR = new Set([...Array(8).keys()].map(i => 355 + i).concat([363, 364, 365, 366, 367, 368, 369]));

/** The blue one's number in the name of a WAV, "12 Tronica Kick.wav": { number, name, own } or null. */
export function blueSound(file) {
  const m = /^(\d{1,3})[ _.-]+(.+)\.\w+$/.exec(file), name = m && BLUE[m[1] - 1], plain = t => t.toLowerCase().replace(/[^a-z0-9]/g, "");
  return name && plain(m[2]).startsWith(plain(name)) ? { number: +m[1], name, own: +m[1] in BLUE_OWN } : null;
}

export function readPatternFile(input) {
  const bytes = Uint8Array.from(input), text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n)), kind = text(16, 9), one = bytes.length === HEAD_ONE + SIZE, from = one ? HEAD_ONE : HEAD;
  if (text(0, 4) !== "KORG" || !["electribe", "e2sampler"].includes(kind) || bytes.length <= from || (bytes.length - from) % SIZE) throw new Error("Das ist keine Pattern-Datei der Electribe 2");
  const starts = []; for (let at = from; at < bytes.length; at += SIZE) { if (text(at, 4) !== "PTST" || text(at + 15356, 4) !== "PTED") throw new Error(`Pattern ${starts.length + 1} in der Datei ist kaputt`); starts.push(at); }
  return { bytes, starts, one, blue: kind === "electribe" };
}

/**
 * The file with every part on the slot its sound has in the packer. samples: [{ slot, name, was, blue }], was: the slot in the e2sSample.all it
 * came from, blue: its number on the blue one. korg: a red file is from Korg's own firmware, whose samples begin at 19.
 * Returns { bytes, name, count, moved, near, missing: [number on the old device, ...] }.
 */
export function movePatterns(input, samples, { korg = false, fileName = "" } = {}) {
  const file = readPatternFile(input), v = new DataView(file.bytes.buffer), to = new Map(), missing = new Map(), sorted = [...samples].sort((a, b) => (a.was ?? a.slot) - (b.was ?? b.slot));
  let moved = 0, near = 0;
  if (file.blue) {
    const seen = new Map();                                    // some names are there twice: the first belongs to the first
    BLUE.forEach((name, i) => {
      if (BLUE_OWN[i + 1]) { to.set(i + 1, BLUE_OWN[i + 1]); return; }
      const short = name.slice(0, 15).trim(), nth = seen.get(short) ?? 0; seen.set(short, nth + 1);
      const hit = sorted.find(s => s.blue === i + 1) ?? sorted.filter(s => !s.blue && s.was && s.name === short)[nth];
      if (hit) to.set(i + 1, hit.slot);
    });
  } else for (const s of sorted) if (s.was && !to.has(s.was) && (korg || s.was > 500)) to.set(s.was, s.slot);
  for (const start of file.starts) for (let p = 0; p < PARTS; p++) {
    const at = start + PART + p * NEXT + OSC, old = v.getUint16(at, true) + 1; let slot = to.get(old);
    if (!slot) {
      if (file.blue || (korg && old > 18 && old < 422) || old > 500) missing.set(old, (missing.get(old) ?? 0) + 1);
      if (!file.blue && !(korg && old > 18 && old < 422)) continue;
      slot = 500 + old;                                        // an empty place of the own samples, not some other sound
    }
    if (file.blue && NEAR.has(old)) near++;
    if (slot !== old) { v.setUint16(at, slot - 1, true); moved++; }
  }
  if (file.blue) [..."e2sampler"].forEach((c, i) => { file.bytes[16 + i] = c.charCodeAt(0); });
  const name = file.one ? fileName.replace(/\.e2s?pat$/i, "") + ".e2spat" : "electribe_sampler_allpattern.e2sallpat";
  return { bytes: file.bytes, name, blue: file.blue, count: file.starts.length, moved, near, missing: [...missing.keys()].sort((a, b) => a - b) };
}

/** Every file in a ZIP (a sample pack), as File objects. */
export async function unpack(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer), out = []; let end = b.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("Die ZIP ist kaputt");
  for (let n = v.getUint16(end + 10, true), at = v.getUint32(end + 16, true); n > 0; n--) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), long = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true), path = new TextDecoder().decode(b.subarray(at + 46, at + 46 + long)), name = path.split("/").pop();
    at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    if (!name || name.startsWith(".") || path.startsWith("__MACOSX")) continue;
    const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), data = b.subarray(from, from + size);
    if (how !== 0 && how !== 8) throw new Error("Die ZIP ist mit einem Verfahren gepackt, das der Browser nicht kennt");
    out.push(new File([how ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer() : data], name));
  }
  return out;
}
