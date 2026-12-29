// What we use of engine.js, which is dist/lib.js of tesseract-wasm 0.11.0, unchanged
export interface Rect { left: number; top: number; right: number; bottom: number }
export interface OCREngine {
  loadModel(model: Uint8Array): void;
  loadImage(image: ImageData): void;
  setVariable(name: string, value: string): void;
  /** flags: 1 for the first word of a line, 2 for the last */
  getTextBoxes(unit: "word", onProgress?: (percent: number) => void): { rect: Rect; flags: number; confidence: number; text: string }[];
  getBoundingBoxes(unit: "line"): { rect: Rect; flags: number }[];
}
export function createOCREngine(options: { wasmBinary: Uint8Array }): Promise<OCREngine>;
