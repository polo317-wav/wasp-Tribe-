/** WAV as it is, everything else through the browser's decoder at 48 kHz. */
async function decode(file) {
  const buffer = await file.arrayBuffer();
  try { return readWav(new Uint8Array(buffer)); } catch { /* no plain WAV */ }
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let audio; try { audio = await new Offline(1, 1, 48000).decodeAudioData(buffer); } catch { throw new Error("dieses Format kann der Browser nicht lesen"); }
  return { rate: audio.sampleRate, channels: Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, i) => audio.getChannelData(i).slice()) };
}
