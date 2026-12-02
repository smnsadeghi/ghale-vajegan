/**
 * Pure-Node 32x32 Pixel-Art PWA Icon Generator
 * Draws a 32x32 pixel grid and exports crisp nearest-neighbor PNGs + 1x1-rect SVG.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..');

const PALETTE = {
  BG: '#0e0c0b',       // Deep obsidian backdrop & helmet body
  LEAD: '#050403',     // Black vertical lead came
  GOLD: '#c9a25e',     // 2px gold arch frame & helmet plume
  GOLD_DARK: '#8f7247',// Dark gold bevel shadow (bottom & side)
  VERDIGRIS: '#7fae9f',// Left stained glass
  ROSE: '#d98a85',     // Right stained glass
  EDGE: '#3d3328',     // Helmet steel rim bevel
  CREAM: '#eadfc8'     // Visor eye-slit cream glow
};

// Build 32x32 color array (within 80% center safe zone: x = 6..25, y = 4..27)
function buildGrid() {
  const SIZE = 32;
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(PALETTE.BG));

  const setPx = (x, y, color) => {
    if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) grid[y][x] = color;
  };
  const hline = (x1, x2, y, color) => {
    for (let x = x1; x <= x2; x++) setPx(x, y, color);
  };

  // 1. Gothic pointed-arch stained glass + 2px gold frame (x=6..25, y=4..27)
  const archProfile = [
    // y, outerL, outerR, hasGlass, glassL, glassR
    [4,  15, 16, false, 0,  0 ], // Apex gold tip (2px)
    [5,  13, 18, false, 0,  0 ], // Pointed arch crown
    [6,  11, 20, true,  13, 18],
    [7,  10, 21, true,  12, 19],
    [8,  9,  22, true,  11, 20],
    [9,  8,  23, true,  10, 21],
    [10, 7,  24, true,  9,  22],
    [11, 6,  25, true,  8,  23],
    [12, 6,  25, true,  8,  23],
    [13, 6,  25, true,  8,  23],
    [14, 6,  25, true,  8,  23],
    [15, 6,  25, true,  8,  23],
    [16, 6,  25, true,  8,  23],
    [17, 6,  25, true,  8,  23],
    [18, 6,  25, true,  8,  23],
    [19, 6,  25, true,  8,  23],
    [20, 6,  25, true,  8,  23],
    [21, 6,  25, true,  8,  23],
    [22, 6,  25, true,  8,  23],
    [23, 6,  25, true,  8,  23],
    [24, 6,  25, true,  8,  23],
    [25, 6,  25, true,  8,  23],
    [26, 6,  25, false, 0,  0 ], // Bottom sill gold row
    [27, 6,  25, false, 0,  0 ]  // Bottom sill dark gold shadow row
  ];

  for (const [y, outL, outR, hasGlass, inL, inR] of archProfile) {
    if (!hasGlass) {
      if (y === 27) {
        hline(outL, outR, y, PALETTE.GOLD_DARK);
      } else {
        hline(outL, outR, y, PALETTE.GOLD);
        setPx(outR, y, PALETTE.GOLD_DARK);
      }
      continue;
    }

    // Left 2px gold frame
    hline(outL, inL - 1, y, PALETTE.GOLD);
    // Right 2px gold frame (inner gold + outer dark-gold side shadow)
    hline(inR + 1, outR - 1, y, PALETTE.GOLD);
    setPx(outR, y, PALETTE.GOLD_DARK);

    // Interior stained glass: Left = Verdigris, Center (15,16) = Vertical Black Lead, Right = Rose
    for (let x = inL; x <= inR; x++) {
      if (x === 15 || x === 16) {
        setPx(x, y, PALETTE.LEAD);
      } else if (x < 15) {
        setPx(x, y, PALETTE.VERDIGRIS);
      } else {
        setPx(x, y, PALETTE.ROSE);
      }
    }
  }

  // 2. Knight helmet rising from bottom of window + gold plume tip
  // Gold plume tip (centered x=15..16, y=11..13)
  hline(15, 16, 11, PALETTE.GOLD);
  hline(15, 16, 12, PALETTE.GOLD);
  hline(15, 16, 13, PALETTE.GOLD);

  // Helmet dome, visor & shoulders (y=14..25)
  const helmetRows = [
    [14, 13, 18],
    [15, 12, 19],
    [16, 11, 20],
    [17, 10, 21],
    [18, 10, 21],
    [19, 10, 21],
    [20, 10, 21],
    [21, 10, 21],
    [22, 10, 21],
    [23, 9,  22],
    [24, 9,  22],
    [25, 9,  22]
  ];

  for (const [y, hL, hR] of helmetRows) {
    hline(hL, hR, y, PALETTE.BG);
    setPx(hL, y, PALETTE.EDGE);
    setPx(hR, y, PALETTE.EDGE);
    if (y === 14) {
      hline(hL, hR, y, PALETTE.EDGE);
    }
    if (y === 23) {
      setPx(hL + 1, y, PALETTE.EDGE);
      setPx(hR - 1, y, PALETTE.EDGE);
    }
  }

  // Cream visor eye slits (#eadfc8) separated by dark center nasal bridge
  hline(12, 14, 19, PALETTE.CREAM);
  hline(17, 19, 19, PALETTE.CREAM);
  hline(13, 14, 20, PALETTE.CREAM);
  hline(17, 18, 20, PALETTE.CREAM);

  return grid;
}

// Build crisp SVG with 1x1 <rect> elements inside viewBox="0 0 32 32"
function buildSvg(grid) {
  const lines = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">',
    `  <rect width="32" height="32" fill="${PALETTE.BG}"/>`
  ];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const c = grid[y][x];
      if (c === PALETTE.BG && (x < 9 || x > 22 || y < 14 || y > 25)) continue;
      lines.push(`  <rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`);
    }
  }
  lines.push('</svg>');
  return lines.join('\n') + '\n';
}

// Pure-Node PNG encoder (RGB, 8-bit, nearest-neighbor upscaling from 32x32)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.allocUnsafe(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
}

function encodePngNearestNeighbor(grid, targetSize) {
  const srcSize = grid.length; // 32
  const rgbGrid = grid.map(row => row.map(hexToRgb));
  const rowStride = 1 + targetSize * 3;
  const raw = Buffer.allocUnsafe(rowStride * targetSize);

  for (let py = 0; py < targetSize; py++) {
    const sy = Math.floor((py * srcSize) / targetSize);
    const row = rgbGrid[sy];
    const rowStart = py * rowStride;
    raw[rowStart] = 0; // Filter type 0 (None)
    for (let px = 0; px < targetSize; px++) {
      const sx = Math.floor((px * srcSize) / targetSize);
      const [r, g, b] = row[sx];
      const off = rowStart + 1 + px * 3;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
    }
  }

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(targetSize, 0);
  ihdr.writeUInt32BE(targetSize, 4);
  ihdr[8] = 8; // Bit depth
  ihdr[9] = 2; // Color type: RGB
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace

  const idat = zlib.deflateSync(raw, { level: targetSize <= 64 ? 0 : 9 });
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function printPreview(grid) {
  const sym = {
    [PALETTE.BG]: '.',
    [PALETTE.GOLD]: 'G',
    [PALETTE.GOLD_DARK]: 'g',
    [PALETTE.VERDIGRIS]: 'V',
    [PALETTE.ROSE]: 'R',
    [PALETTE.LEAD]: '|',
    [PALETTE.EDGE]: 'E',
    [PALETTE.CREAM]: 'C'
  };
  for (let y = 0; y < 32; y++) {
    const rowStr = grid[y].map((c, x) => {
      if (c === PALETTE.BG && x >= 9 && x <= 22 && y >= 14 && y <= 25) return 'H';
      return sym[c] || '?';
    }).join('');
    console.log(String(y).padStart(2, '0') + ' ' + rowStr);
  }
}

function main() {
  const grid = buildGrid();
  const svg = buildSvg(grid);

  fs.writeFileSync(path.join(ROOT, 'icon.svg'), svg, 'utf8');
  fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'assets', 'icon.svg'), svg, 'utf8');

  const outputs = [
    { file: 'icon-512.png', size: 512 },
    { file: 'icon-maskable-512.png', size: 512 },
    { file: 'icon-192.png', size: 192 },
    { file: 'apple-touch-icon.png', size: 180 },
    { file: 'favicon-32.png', size: 32 }
  ];

  for (const { file, size } of outputs) {
    const pngBuf = encodePngNearestNeighbor(grid, size);
    fs.writeFileSync(path.join(ROOT, file), pngBuf);
    console.log(`Generated ${file} (${size}x${size}, ${pngBuf.length} bytes)`);
  }
  console.log('Generated icon.svg and assets/icon.svg (32x32 crispEdges)');

  if (process.argv.includes('--preview')) {
    printPreview(grid);
  }
}

main();
