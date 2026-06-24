// GIF (LZW) and ZIP (stored, no compression) byte writers.
// Self-contained: no DOM access, no globals.

export class ByteWriter {
  constructor() {
    this.bytes = [];
  }

  byte(value) {
    this.bytes.push(value & 255);
  }

  word(value) {
    this.byte(value);
    this.byte(value >> 8);
  }

  ascii(text) {
    for (let i = 0; i < text.length; i += 1) this.byte(text.charCodeAt(i));
  }

  array(values) {
    values.forEach((value) => this.byte(value));
  }

  subblocks(values) {
    for (let i = 0; i < values.length; i += 255) {
      const block = values.slice(i, i + 255);
      this.byte(block.length);
      this.array(block);
    }
    this.byte(0);
  }

  uint8() {
    return new Uint8Array(this.bytes);
  }
}

// 256-entry 8:8:4 web-style palette, plus reserved 0 = transparent.
export function gifPalette() {
  const bytes = [];
  for (let r = 0; r < 8; r += 1) {
    for (let g = 0; g < 8; g += 1) {
      for (let b = 0; b < 4; b += 1) {
        bytes.push(Math.round((r / 7) * 255), Math.round((g / 7) * 255), Math.round((b / 3) * 255));
      }
    }
  }
  return bytes;
}

export function quantizeGifFrame(data) {
  const indexed = new Uint8Array(data.length / 4);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
    if (data[i + 3] < 16) {
      indexed[j] = 0;
      continue;
    }
    const r = data[i] >> 5;
    const g = data[i + 1] >> 5;
    const b = data[i + 2] >> 6;
    const index = (r << 5) | (g << 2) | b;
    indexed[j] = index === 0 ? 1 : index;
  }
  return indexed;
}

export function lzwGifEncode(indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let nextCode = eoiCode + 1;
  let codeSize = minCodeSize + 1;
  const output = [];
  let bitBuffer = 0;
  let bitCount = 0;
  const writeCode = (code) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      output.push(bitBuffer & 255);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };
  const resetDictionary = () => {
    nextCode = eoiCode + 1;
    codeSize = minCodeSize + 1;
    const dictionary = new Map();
    for (let i = 0; i < clearCode; i += 1) dictionary.set(String.fromCharCode(i), i);
    return dictionary;
  };

  let dictionary = resetDictionary();
  writeCode(clearCode);
  let phrase = String.fromCharCode(indices[0] || 0);
  for (let i = 1; i < indices.length; i += 1) {
    const char = String.fromCharCode(indices[i]);
    const combo = phrase + char;
    if (dictionary.has(combo)) {
      phrase = combo;
    } else {
      writeCode(dictionary.get(phrase));
      if (nextCode < 4096) {
        dictionary.set(combo, nextCode);
        nextCode += 1;
        if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1;
      } else {
        writeCode(clearCode);
        dictionary = resetDictionary();
      }
      phrase = char;
    }
  }
  writeCode(dictionary.get(phrase));
  writeCode(eoiCode);
  if (bitCount > 0) output.push(bitBuffer & 255);
  return output;
}

export function writeGifFrame(writer, imageData, width, height, delayCs) {
  const indexed = quantizeGifFrame(imageData.data);
  writer.byte(0x21);
  writer.byte(0xf9);
  writer.byte(4);
  writer.byte(1);
  writer.word(delayCs);
  writer.byte(0);
  writer.byte(0);
  writer.byte(0x2c);
  writer.word(0);
  writer.word(0);
  writer.word(width);
  writer.word(height);
  writer.byte(0);
  writer.byte(8);
  writer.subblocks(lzwGifEncode(indexed, 8));
}

// ZIP (stored, no compression) — used for PNG sequence export.

export function crc32(bytes) {
  if (!crc32.table) {
    crc32.table = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = crc32.table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function dateToDos(date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

export function writeUint32(writer, value) {
  writer.word(value & 0xffff);
  writer.word((value >>> 16) & 0xffff);
}

export function zipStored(files) {
  const writer = new ByteWriter();
  const central = new ByteWriter();
  const now = dateToDos();
  const encoder = new TextEncoder();
  let offset = 0;
  files.forEach((file) => {
    const name = encoder.encode(file.name);
    const checksum = crc32(file.bytes);
    writer.byte(0x50); writer.byte(0x4b); writer.byte(0x03); writer.byte(0x04);
    writer.word(20);
    writer.word(0);
    writer.word(0);
    writer.word(now.time);
    writer.word(now.day);
    writeUint32(writer, checksum);
    writeUint32(writer, file.bytes.length);
    writeUint32(writer, file.bytes.length);
    writer.word(name.length);
    writer.word(0);
    writer.array(name);
    writer.array(file.bytes);

    central.byte(0x50); central.byte(0x4b); central.byte(0x01); central.byte(0x02);
    central.word(20);
    central.word(20);
    central.word(0);
    central.word(0);
    central.word(now.time);
    central.word(now.day);
    writeUint32(central, checksum);
    writeUint32(central, file.bytes.length);
    writeUint32(central, file.bytes.length);
    central.word(name.length);
    central.word(0);
    central.word(0);
    central.word(0);
    central.word(0);
    writeUint32(central, 0);
    writeUint32(central, offset);
    central.array(name);
    offset = writer.bytes.length;
  });

  const centralOffset = writer.bytes.length;
  writer.array(central.bytes);
  writer.byte(0x50); writer.byte(0x4b); writer.byte(0x05); writer.byte(0x06);
  writer.word(0);
  writer.word(0);
  writer.word(files.length);
  writer.word(files.length);
  writeUint32(writer, central.bytes.length);
  writeUint32(writer, centralOffset);
  writer.word(0);
  return new Blob([writer.uint8()], { type: "application/zip" });
}
