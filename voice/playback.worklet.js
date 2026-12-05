// Model audio playback: a simple queue of Float32 chunks (24 kHz context).
// "clear" drops everything queued, which is how barge-in (interruption) feels instant.
class PlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.offset = 0;
    this.playing = false;
    this.port.onmessage = (e) => {
      if (e.data === "clear") {
        this.queue = [];
        this.offset = 0;
      } else {
        this.queue.push(new Float32Array(e.data));
      }
    };
  }
  process(_inputs, outputs) {
    const out = outputs[0][0];
    let i = 0;
    let sum = 0;
    while (i < out.length && this.queue.length) {
      const cur = this.queue[0];
      const take = Math.min(out.length - i, cur.length - this.offset);
      for (let k = 0; k < take; k++) {
        const v = cur[this.offset + k];
        out[i + k] = v;
        sum += v * v;
      }
      i += take;
      this.offset += take;
      if (this.offset >= cur.length) {
        this.queue.shift();
        this.offset = 0;
      }
    }
    const nowPlaying = i > 0;
    this.tick = (this.tick || 0) + 1;
    if (nowPlaying !== this.playing || (nowPlaying && this.tick % 12 === 0)) {
      this.playing = nowPlaying;
      this.port.postMessage({ playing: nowPlaying, level: nowPlaying ? Math.sqrt(sum / i) : 0 });
    }
    return true;
  }
}
registerProcessor("playback-processor", PlaybackProcessor);
