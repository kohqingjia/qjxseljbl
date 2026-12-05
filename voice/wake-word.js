// "Hey Dayling" wake phrase for while the app is open. Uses the browser's built-in speech
// recognition (Chrome, Edge, Android Chrome; limited on iOS Safari). Nothing is recorded by us.
// Usage:
//   import { WakeWord } from "/voice/wake-word.js";
//   const wake = new WakeWord({ onWake: () => startTalking() });
//   if (wake.supported) wake.start();   // call from a tap the first time (mic permission + audio unlock)
//   wake.stop();                        // call when a LiveSession starts; wake.start() again when it closes
const PHRASES = [/\bhey\b.{0,6}\bday\s?l[iy]ng?s?\b/i, /\bhey\b.{0,6}\b(dailing|darling|daling|dayline|daily)\b/i, /\bhey\b.{0,4}\bpip\b/i];

export class WakeWord extends EventTarget {
  constructor({ onWake, lang = "en-SG" } = {}) {
    super();
    const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    this.supported = !!SR;
    this.onWake = onWake;
    this.active = false;
    if (!SR) return;
    const r = (this.rec = new SR());
    r.continuous = true;
    r.interimResults = true;
    r.lang = lang;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (PHRASES.some((p) => p.test(text))) {
          this.stop();
          this.dispatchEvent(new CustomEvent("wake", { detail: { heard: text } }));
          this.onWake?.(text);
          return;
        }
      }
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        this.active = false;
        this.dispatchEvent(new CustomEvent("error", { detail: { message: "Microphone permission is needed for 'Hey Dayling'." } }));
      }
    };
    // The browser ends recognition after silence: keep it going while we are meant to be listening.
    r.onend = () => { if (this.active) setTimeout(() => { try { r.start(); } catch {} }, 300); };
  }
  start() {
    if (!this.supported || this.active) return;
    this.active = true;
    try { this.rec.start(); } catch {}
    this.dispatchEvent(new CustomEvent("state", { detail: "listening" }));
  }
  stop() {
    if (!this.supported) return;
    this.active = false;
    try { this.rec.abort(); } catch {}
    this.dispatchEvent(new CustomEvent("state", { detail: "off" }));
  }
}
