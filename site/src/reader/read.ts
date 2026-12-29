// The reader itself: Tesseract, on this device. It runs in a worker (reading.ts) that may load nothing and send nothing: see site/public/_headers.
import { blank, type Box, certain, clean, evenOut, sizeFor, type Word } from "../photo.ts";
import type { OCREngine } from "./engine.js";

/** The picture as the reader likes it */
export function prepare(picture: ImageBitmap): { image: ImageData; joined: Box[]; cut: boolean } {
  const { width, height, upTo } = sizeFor(picture.width, picture.height);
  const pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("no canvas");
  pen.fillStyle = "#fff"; // where the picture lets the ground through
  pen.fillRect(0, 0, width, height);
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, 0, picture.width, upTo, 0, 0, width, height);
  const image = pen.getImageData(0, 0, width, height);
  evenOut(image.data, width, height);
  return { image, ...clean(image.data, width, height), cut: upTo < picture.height };
}

export function wordsIn(engine: OCREngine, image: ImageData, progress?: (percent: number) => void): Word[] {
  engine.setVariable("tessedit_pageseg_mode", "11"); // text here and there, in no order
  engine.loadImage(image);
  return engine.getTextBoxes("word", progress).map(({ rect, flags, confidence, text }) => ({ ...rect, text: text.trim(), sure: confidence, first: (flags & 1) > 0 }));
}

/** For the second reader only what the first one could not read is left */
export function without(image: ImageData, words: Word[]): ImageData {
  for (const word of certain(words)) blank(image.data, image.width, image.height, word, 4);
  return image;
}
