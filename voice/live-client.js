// Gemini 4 Live voice session for the browser. No framework, no build step needed.
//
//   import { LiveSession } from "/voice/live-client.js";
//   const s = new LiveSession({ systemInstruction: "You are ...", tools: [...], onToolCall: async (name, args) => ({...}) });
//   s.addEventListener("state", e => ...)       // e.detail: "connecting" | "listening" | "speaking" | "closed"
//   s.addEventListener("transcript", e => ...)  // e.detail: { role: "user" | "model", text, finished }
//   s.addEventListener("level", e => ...)       // e.detail: { mic: 0..1, model: 0..1 }  (for orbs / meters)
//   s.addEventListener("error", e => ...)       // e.detail: { message }
//   await s.start();          // must be called from a click/tap (browser audio + mic rules)
//   s.sendText("hello");      // optional typed input
//   s.setMuted(true); s.stop();

const BASE = new URL(".", import.meta.url);

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function pcm16Base64ToFloat32(b64) {
  const bin = atob(b64);
  const out = new Float32Array(bin.length >> 1);
  for (let i = 0; i < out.length; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v >= 0x8000) v -= 0x10000;
    out[i] = v / 0x8000;
  }
  return out;
}

export class LiveSession extends EventTarget {
  constructor({ systemInstruction = "", tools = [], onToolCall = null, voiceName = null, tokenUrl = "/api/live-token", useMic = true } = {}) {
    super();
    Object.assign(this, { systemInstruction, tools, onToolCall, voiceName, tokenUrl, useMic });
    this.state = "idle";
    this.muted = false;
    this.ready = false;
    this._levels = { mic: 0, model: 0 };
  }

  _emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  _setState(state) {
    if (this.state !== state) {
      this.state = state;
      this._emit("state", state);
    }
  }

  _fail(message) {
    this._emit("error", { message });
    this.stop();
  }

  async start() {
    if (this.state !== "idle" && this.state !== "closed") return;
    const run = (this._run = (this._run || 0) + 1);
    const alive = () => this._run === run;
    this._setState("connecting");
    try {
      // Audio contexts first, while we are still inside the user's click.
      this.playCtx = new AudioContext({ sampleRate: 24000 });
      await this.playCtx.audioWorklet.addModule(new URL("playback.worklet.js", BASE));
      if (!alive()) return;
      this.player = new AudioWorkletNode(this.playCtx, "playback-processor");
      this.player.connect(this.playCtx.destination);
      this.player.port.onmessage = (e) => {
        this._levels.model = e.data.level;
        this._emit("level", { ...this._levels });
        if (this.ready) this._setState(e.data.playing ? "speaking" : "listening");
      };

      if (this.useMic) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        });
        if (!alive()) {
          // stop() was pressed while the permission prompt was open: release the mic immediately
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        this.stream = stream;
        this.micCtx = new AudioContext();
        await this.micCtx.audioWorklet.addModule(new URL("capture.worklet.js", BASE));
        if (!alive()) return;
        this.capture = new AudioWorkletNode(this.micCtx, "capture-processor");
        this.micCtx.createMediaStreamSource(this.stream).connect(this.capture);
        this.capture.port.onmessage = (e) => {
          this._levels.mic = this.muted ? 0 : e.data.level;
          this._emit("level", { ...this._levels });
          if (this.ready && !this.muted) {
            this._send({ realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: toBase64(e.data.pcm) } } });
          }
        };
      }

      const res = await fetch(this.tokenUrl, { method: "POST" });
      const info = await res.json().catch(() => ({}));
      if (!alive()) return;
      if (!res.ok || !info.token) throw new Error(info.error || info.detail || `Could not start a voice session (${res.status})`);

      this.ws = new WebSocket(`${info.wsUrl}?access_token=${encodeURIComponent(info.token)}`);
      this.ws.onopen = () => {
        const setup = {
          model: info.model,
          generationConfig: { responseModalities: ["AUDIO"] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        };
        if (this.voiceName) setup.generationConfig.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.voiceName } } };
        if (this.systemInstruction) setup.systemInstruction = { parts: [{ text: this.systemInstruction }] };
        if (this.tools.length) setup.tools = [{ functionDeclarations: this.tools }];
        this.ws.send(JSON.stringify({ setup }));
      };
      this.ws.onmessage = async (e) => {
        const text = typeof e.data === "string" ? e.data : await e.data.text();
        let msg;
        try {
          msg = JSON.parse(text);
        } catch {
          return;
        }
        this._onMessage(msg);
      };
      this.ws.onerror = () => this._fail("The voice connection failed.");
      this.ws.onclose = (e) => {
        if (!this.ready || (e.code !== 1000 && e.code !== 1005)) this._emit("error", { message: e.reason || `Voice session ended (code ${e.code}).` });
        this.stop();
      };
    } catch (err) {
      if (!alive()) return;
      const denied = err && (err.name === "NotAllowedError" || err.name === "NotFoundError");
      this._fail(denied ? "Microphone access was blocked. Allow the mic for this site and try again." : String(err.message || err));
    }
  }

  _send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  _onMessage(msg) {
    if (msg.setupComplete) {
      this.ready = true;
      this._setState("listening");
      this._emit("ready", {});
      return;
    }
    if (msg.toolCall) this._handleToolCall(msg.toolCall);
    const sc = msg.serverContent;
    if (!sc) return;
    if (!this.player) return;
    if (sc.interrupted) this.player.port.postMessage("clear");
    for (const part of (sc.modelTurn && sc.modelTurn.parts) || []) {
      if (part.inlineData && part.inlineData.data) {
        const f32 = pcm16Base64ToFloat32(part.inlineData.data);
        this.player.port.postMessage(f32.buffer, [f32.buffer]);
      }
    }
    if (sc.inputTranscription) this._emit("transcript", { role: "user", text: sc.inputTranscription.text || "", finished: !!sc.inputTranscription.finished });
    if (sc.outputTranscription) this._emit("transcript", { role: "model", text: sc.outputTranscription.text || "", finished: !!sc.outputTranscription.finished });
    if (sc.turnComplete) this._emit("turncomplete", {});
  }

  async _handleToolCall(toolCall) {
    const functionResponses = [];
    for (const call of toolCall.functionCalls || []) {
      let response;
      try {
        response = this.onToolCall ? await this.onToolCall(call.name, call.args || {}) : { status: "error", message: "no handler" };
      } catch (err) {
        response = { status: "error", message: String(err.message || err) };
      }
      this._emit("toolcall", { name: call.name, args: call.args || {}, response });
      functionResponses.push({ id: call.id, name: call.name, response: response ?? { status: "ok" } });
    }
    this._send({ toolResponse: { functionResponses } });
  }

  sendText(text) {
    if (!this.ready || !text) return;
    this._send({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } });
    this._emit("transcript", { role: "user", text, finished: true });
  }

  setMuted(muted) {
    // Muting disables the mic track itself, so no audio leaves the device (not just "not sent").
    this.muted = !!muted;
    if (this.stream) this.stream.getAudioTracks().forEach((t) => (t.enabled = !this.muted));
  }

  stop() {
    // Safe to call in any state, any number of times. Always releases the microphone.
    this._run = (this._run || 0) + 1;
    this.ready = false;
    const { ws, stream, micCtx, playCtx, capture, player } = this;
    this.ws = this.stream = this.micCtx = this.playCtx = this.capture = this.player = null;
    if (capture) {
      capture.port.onmessage = null;
      try { capture.disconnect(); } catch {}
    }
    if (player) {
      player.port.onmessage = null;
      try { player.disconnect(); } catch {}
    }
    if (stream) stream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
    if (ws) {
      ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(1000); } catch {}
    }
    if (micCtx) micCtx.close().catch(() => {});
    if (playCtx) playCtx.close().catch(() => {});
    this._levels = { mic: 0, model: 0 };
    this._emit("level", { ...this._levels });
    this._setState("closed");
  }
}
