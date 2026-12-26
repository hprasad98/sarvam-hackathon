// Adds up what one call costs. Prices in rupees from docs.sarvam.ai, pay-as-you-go, checked 26 December 2026.
const PRICE = {
  listenMinute: 0.49,
  dictateMinute: 0.5,
  speakCharacter: 2 / 1000,
  chatIn: 10 / 1e6,
  chatCached: 0.25 / 1e6,
  chatOut: 25 / 1e6,
  prismIn: 4 / 1e6,
  page: 0.5,
  translateCharacter: 20 / 10_000,
};
const BYTES_PER_MINUTE = 16_000 * 2 * 60;

export class Meter {
  listening = 0;
  speaking = 0;
  thinking = 0;
  reading = 0;

  heard(bytes: number): void {
    this.listening += (bytes / BYTES_PER_MINUTE) * PRICE.listenMinute;
  }
  /** A voice note sent to Dictate. */
  dictated(seconds: number): void {
    this.listening += (seconds / 60) * PRICE.dictateMinute;
  }
  spoke(text: string): void {
    this.speaking += [...text].length * PRICE.speakCharacter;
  }
  wrote(input: number, cached: number, output: number): void {
    this.thinking += (input - cached) * PRICE.chatIn + cached * PRICE.chatCached + output * PRICE.chatOut;
  }
  decided(input: number): void {
    this.thinking += input * PRICE.prismIn;
  }
  translated(text: string): void {
    this.thinking += [...text].length * PRICE.translateCharacter;
  }
  /** One page read by Document AI. */
  readPage(): void {
    this.reading += PRICE.page;
  }
  get total(): number {
    return this.listening + this.speaking + this.thinking + this.reading;
  }
}

/** The key, and where to count the spending if anybody wants to know. */
export interface Account {
  key: string;
  meter?: Meter;
}
