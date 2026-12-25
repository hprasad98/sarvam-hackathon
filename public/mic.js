// Runs beside the microphone. Passes on speech only, as 16 kHz 16-bit audio in 100 ms pieces.
const PIECE = 1600;
const BEFORE = 4; // pieces kept from before speech starts
const AFTER = 13; // pieces sent after speech stops, so Saaras hears the pause

class Mic extends AudioWorkletProcessor {
  piece = new Int16Array(PIECE);
  filled = 0;
  sum = 0;
  floor = 0.004;
  recent = [];
  left = 0;

  process([input]) {
    for (const sample of input[0] ?? []) {
      const s = Math.max(-1, Math.min(1, sample));
      this.piece[this.filled++] = s * 32767;
      this.sum += s * s;
      if (this.filled === PIECE) this.finish();
    }
    return true;
  }

  finish() {
    const level = Math.sqrt(this.sum / PIECE);
    const loud = level > Math.max(0.008, this.floor * 3);
    if (!loud) this.floor = this.floor * 0.95 + level * 0.05; // learn the room
    const piece = this.piece.buffer;
    if (loud) {
      for (const old of this.recent.splice(0)) this.port.postMessage(old, [old]);
      this.left = AFTER;
    }
    if (this.left > 0) {
      this.left--;
      this.port.postMessage(piece, [piece]);
    } else {
      this.recent.push(piece);
      if (this.recent.length > BEFORE) this.recent.shift();
    }
    this.piece = new Int16Array(PIECE);
    this.filled = 0;
    this.sum = 0;
  }
}
registerProcessor("mic", Mic);
