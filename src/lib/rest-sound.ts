const KEY = "restSound";
let audio: AudioContext | null = null;

//on this device only: a phone and a laptop can differ
export function isSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    //storage is blocked: it stays on
  }
}

//phones only allow sound that starts from a tap, so this runs on the tap that starts the rest
export function prepareSound() {
  if (!isSoundOn() || typeof AudioContext === "undefined") return;
  //plays over music instead of stopping it
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "ambient";
  audio ??= new AudioContext();
  if (audio.state !== "running") void audio.resume().catch(() => {});
}

//two short beeps
export async function playSound() {
  if (!audio || !isSoundOn()) return;
  //a locked phone pauses it
  if (audio.state !== "running") await audio.resume().catch(() => {});
  for (const delay of [0, 0.25]) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.4, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.2);
  }
}
