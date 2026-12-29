import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';

import { Framebuffer, encodePNG } from '../../../scripts/lib/framebuffer.mjs';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function decodePng(png) {
  assert.deepEqual(png.subarray(0, 8), PNG_SIGNATURE);
  let offset = 8;
  let ihdr;
  const idat = [];
  let sawEnd = false;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    const body = png.subarray(offset + 8, offset + 8 + length);
    const expectedCrc = png.readUInt32BE(offset + 8 + length);
    assert.equal(crc32(png.subarray(offset + 4, offset + 8 + length)), expectedCrc, `${type} CRC`);
    if (type === 'IHDR') ihdr = body;
    if (type === 'IDAT') idat.push(body);
    if (type === 'IEND') sawEnd = true;
    offset += length + 12;
  }
  assert.equal(offset, png.length);
  assert.ok(ihdr);
  assert.ok(sawEnd);
  assert.equal(ihdr.readUInt32BE(0) > 0, true);
  assert.equal(ihdr.readUInt32BE(4) > 0, true);
  assert.equal(ihdr[8], 8);
  assert.equal(ihdr[9], 6);
  return {
    width: ihdr.readUInt32BE(0),
    height: ihdr.readUInt32BE(4),
    raw: zlib.inflateSync(Buffer.concat(idat)),
  };
}

function pixel(fb, x, y) {
  const i = (y * fb.width + x) * 4;
  return Array.from(fb.data.subarray(i, i + 4));
}

test('PNG encoder emits deterministic RGBA data with valid chunks and scanlines', () => {
  const fb = new Framebuffer(3, 2);
  fb.rect(0, 0, 3, 2, [10, 20, 30]);
  fb.px(1, 1, 200, 100, 50);
  const png = encodePNG(fb);
  assert.deepEqual(png, encodePNG(fb), 'same framebuffer must produce identical bytes');

  const decoded = decodePng(png);
  assert.equal(decoded.width, 3);
  assert.equal(decoded.height, 2);
  assert.equal(decoded.raw.length, (3 * 4 + 1) * 2);
  for (let y = 0; y < 2; y++) {
    assert.equal(decoded.raw[y * 13], 0, 'filter type 0');
    const row = decoded.raw.subarray(y * 13 + 1, y * 13 + 13);
    assert.deepEqual(row, Buffer.from(fb.data.subarray(y * 12, y * 12 + 12)));
  }
});

test('scanline polygon fills interior pixels and clips to the framebuffer', () => {
  const fb = new Framebuffer(8, 8);
  fb.rect(0, 0, 8, 8, [0, 0, 0]);
  fb.polygon([[1, 1], [6, 1], [6, 6], [1, 6]], [255, 0, 0]);

  assert.deepEqual(pixel(fb, 1, 1), [255, 0, 0, 255]);
  assert.deepEqual(pixel(fb, 4, 4), [255, 0, 0, 255]);
  assert.deepEqual(pixel(fb, 5, 5), [255, 0, 0, 255]);
  assert.deepEqual(pixel(fb, 0, 0), [0, 0, 0, 255]);
  assert.deepEqual(pixel(fb, 6, 5), [0, 0, 0, 255]);
  assert.deepEqual(pixel(fb, 6, 6), [0, 0, 0, 255]);

  fb.polygon([[-4, -4], [3, -4], [3, 3], [-4, 3]], [0, 255, 0]);
  assert.deepEqual(pixel(fb, 0, 0), [0, 255, 0, 255]);
  assert.deepEqual(pixel(fb, 2, 2), [0, 255, 0, 255]);
  assert.deepEqual(pixel(fb, 3, 3), [255, 0, 0, 255]);
});

test('alpha blending is source-over, including a transparent destination', () => {
  const fb = new Framebuffer(1, 1);
  fb.px(0, 0, 255, 0, 0, 128);
  assert.deepEqual(pixel(fb, 0, 0), [255, 0, 0, 128]);
  fb.px(0, 0, 0, 255, 0, 128);
  const blended = pixel(fb, 0, 0);
  assert.equal(blended[3], 192);
  assert.ok(blended[0] >= 84 && blended[0] <= 86);
  assert.ok(blended[1] >= 169 && blended[1] <= 171);
  assert.equal(blended[2], 0);
});

test('polygon alpha callback supports soft-edged decals', () => {
  const fb = new Framebuffer(5, 5);
  fb.rect(0, 0, 5, 5, [255, 255, 255]);
  fb.polygon([[0, 0], [5, 0], [5, 5], [0, 5]], [0, 0, 0], 255, (x) => x < 2.5 ? 255 : 0);
  assert.deepEqual(pixel(fb, 1, 2), [0, 0, 0, 255]);
  assert.deepEqual(pixel(fb, 3, 2), [255, 255, 255, 255]);
});

test('framebuffer rejects invalid dimensions instead of emitting malformed PNGs', () => {
  assert.throws(() => new Framebuffer(0, 10), /width/i);
  assert.throws(() => new Framebuffer(10, -1), /height/i);
  assert.throws(() => new Framebuffer(2.5, 10), /integer/i);
});
