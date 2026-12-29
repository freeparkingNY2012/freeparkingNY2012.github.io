/**
 * Dependency-free RGBA framebuffer + PNG encoder for build-time preview frames.
 * Uses only Node built-ins (zlib, crypto-free CRC). Deterministic given inputs.
 */
import zlib from 'node:zlib';

// ---- 5x7 bitmap font (uppercase A-Z, 0-9, space, and a few symbols) ----
const FONT = {
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  '3': ['11111','00010','00100','00010','00001','10001','01110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['00110','01000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00010','01100'],
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'C': ['01110','10001','10000','10000','10000','10001','01110'],
  'D': ['11110','10001','10001','10001','10001','10001','11110'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'G': ['01110','10001','10000','10111','10001','10001','01111'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'J': ['00111','00010','00010','00010','00010','10010','01100'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','10001','11001','10101','10011','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','11011','10001'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
  ':': ['00000','00100','00100','00000','00100','00100','00000'],
  '.': ['00000','00000','00000','00000','00000','00100','00100'],
  '%': ['11001','11010','00100','01011','10011','00000','00000'],
  '/': ['00001','00010','00010','00100','01000','01000','10000'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
};

export class Framebuffer {
  constructor(width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height)) {
      throw new RangeError('Framebuffer width and height must be integers');
    }
    if (width <= 0) throw new RangeError('Framebuffer width must be positive');
    if (height <= 0) throw new RangeError('Framebuffer height must be positive');
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  px(x, y, r, g, b, a = 255) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    const sourceAlpha = Math.max(0, Math.min(1, a / 255));
    const destinationAlpha = this.data[i + 3] / 255;
    const outputAlpha = sourceAlpha + destinationAlpha * (1 - sourceAlpha);
    if (outputAlpha <= 0) {
      this.data[i] = 0;
      this.data[i + 1] = 0;
      this.data[i + 2] = 0;
      this.data[i + 3] = 0;
      return;
    }
    const sourceWeight = sourceAlpha / outputAlpha;
    const destinationWeight = (destinationAlpha * (1 - sourceAlpha)) / outputAlpha;
    const dr = this.data[i];
    const dg = this.data[i + 1];
    const db = this.data[i + 2];
    this.data[i] = dr * destinationWeight + r * sourceWeight;
    this.data[i + 1] = dg * destinationWeight + g * sourceWeight;
    this.data[i + 2] = db * destinationWeight + b * sourceWeight;
    this.data[i + 3] = outputAlpha * 255;
  }

  rect(x, y, w, h, [r, g, b], a = 255) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) this.px(x + i, y + j, r, g, b, a);
    }
  }

  // Vertical gradient rectangle (top color -> bottom color).
  vGradient(x, y, w, h, top, bot) {
    for (let j = 0; j < h; j++) {
      const t = h <= 1 ? 0 : j / (h - 1);
      const r = top[0] + (bot[0] - top[0]) * t;
      const g = top[1] + (bot[1] - top[1]) * t;
      const b = top[2] + (bot[2] - top[2]) * t;
      for (let i = 0; i < w; i++) this.px(x + i, y + j, r, g, b, 255);
    }
  }

  line(x0, y0, x1, y1, color, a = 255, thick = 1) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      for (let t = 0; t < thick; t++) this.px(x0 + (t * sy), y0 + (t * sx), color[0], color[1], color[2], a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  disc(cx, cy, rad, color, a = 255) {
    const r2 = rad * rad;
    for (let y = -rad; y <= rad; y++) {
      for (let x = -rad; x <= rad; x++) {
        if (x * x + y * y <= r2) this.px(cx + x, cy + y, color[0], color[1], color[2], a);
      }
    }
  }

  /**
   * Fill a polygon using scanline intersections (convex polygons are ideal).
   * An optional alphaAt(x, y) callback supports soft decals without changing
   * the uniform-alpha polygon path used by the rest of the renderer.
   */
  polygon(points, color, a = 255, alphaAt = null) {
    if (!Array.isArray(points) || points.length < 3) return;
    const minY = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(...points.map((p) => p[1]))));
    for (let y = minY; y <= maxY; y++) {
      const scanY = y + 0.5;
      const intersections = [];
      for (let i = 0; i < points.length; i++) {
        const p0 = points[i];
        const p1 = points[(i + 1) % points.length];
        if ((p0[1] <= scanY && p1[1] > scanY) || (p1[1] <= scanY && p0[1] > scanY)) {
          const t = (scanY - p0[1]) / (p1[1] - p0[1]);
          intersections.push(p0[0] + (p1[0] - p0[0]) * t);
        }
      }
      intersections.sort((a0, b0) => a0 - b0);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const x0 = Math.max(0, Math.ceil(intersections[i] - 0.5));
        const x1 = Math.min(this.width - 1, Math.floor(intersections[i + 1] - 0.5));
        if (x1 >= x0) {
          if (alphaAt) {
            for (let x = x0; x <= x1; x++) {
              const alpha = alphaAt(x + 0.5, y + 0.5);
              if (alpha > 0) this.px(x, y, color[0], color[1], color[2], alpha);
            }
          } else {
            this.rect(x0, y, x1 - x0 + 1, 1, color, a);
          }
        }
      }
    }
  }

  // Filled triangle (for headlight cones, etc.)
  triangle(p0, p1, p2, color, a = 255) {
    const minX = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0])));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
    const minY = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1])));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
    const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
    if (area === 0) return;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = ((p1[0] - p2[0]) * (y - p2[1]) - (p1[1] - p2[1]) * (x - p2[0])) / area;
        const w1 = ((p2[0] - p0[0]) * (y - p2[1]) - (p2[1] - p0[1]) * (x - p2[0])) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) this.px(x, y, color[0], color[1], color[2], a);
      }
    }
  }

  text(str, x, y, scale, color, a = 255) {
    let cx = x;
    for (const ch of String(str).toUpperCase()) {
      const glyph = FONT[ch] || FONT[' '];
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (glyph[row][col] === '1') {
            this.rect(cx + col * scale, y + row * scale, scale, scale, color, a);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  textWidth(str, scale) {
    return String(str).length * 6 * scale - scale;
  }

  toRGBA() {
    return Buffer.from(this.data);
  }
}

// ---- PNG encoding (RGBA, 8-bit, no compression libs beyond zlib) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

export function encodePNG(fb) {
  const { width, height, data } = fb;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  // Add filter byte (0 = none) per scanline.
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    const rowView = data.subarray(y * stride, y * stride + stride);
    raw.set(rowView, y * (stride + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
