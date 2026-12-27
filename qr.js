/* ==========================================================================
   Cezeri Fil Saati — Sıfır Bağımlılıklı Standart QR Kod Üretici (ISO/IEC 18004)
   Byte Modu · Hata Düzeltme Seviyesi L · Versiyon 1–6 (134 byte'a kadar)
   ========================================================================== */
(function () {
  'use strict';

  // GF(256) üstel ve logaritma tabloları (polinom 0x11D)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i += 1) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsCompute(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i += 1) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j += 1) rem[j] = rem[j + 1];
      rem[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j += 1) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // Versiyon 1..6 (EC-L): [size, dataCodewords, ecPerBlock, numBlocks, alignCenters]
  const VERSIONS = [
    null,
    { ver: 1, size: 21, dataCW: 19, ecCW: 7, blocks: 1, align: [] },
    { ver: 2, size: 25, dataCW: 34, ecCW: 10, blocks: 1, align: [6, 18] },
    { ver: 3, size: 29, dataCW: 55, ecCW: 15, blocks: 1, align: [6, 22] },
    { ver: 4, size: 33, dataCW: 80, ecCW: 20, blocks: 1, align: [6, 26] },
    { ver: 5, size: 37, dataCW: 108, ecCW: 26, blocks: 1, align: [6, 30] },
    { ver: 6, size: 41, dataCW: 136, ecCW: 18, blocks: 2, align: [6, 34] }
  ];

  // EC-L (01) + Mask 0..7 format bilgileri (BCH + 0x5412 maskeli)
  const FORMAT_L = [
    0x77c4, 0x72f3, 0x7daa, 0x789d,
    0x662f, 0x6318, 0x6c41, 0x6976
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i += 1) {
      const c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else out.push(0x3f);
    }
    return out;
  }

  function encodeMatrix(text) {
    const bytes = toUtf8Bytes(String(text || ''));
    let spec = null;
    for (let v = 1; v < VERSIONS.length; v += 1) {
      if (bytes.length + 2 <= VERSIONS[v].dataCW) { spec = VERSIONS[v]; break; }
    }
    if (!spec) spec = VERSIONS[VERSIONS.length - 1];
    const payload = bytes.slice(0, spec.dataCW - 2);

    // Bit akışı: Byte modu (0100) + uzunluk (8 bit) + veri + sonlandırıcı + dolgu
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(payload.length, 8);
    payload.forEach((b) => pushBits(b, 8));

    const maxDataBits = spec.dataCW * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < termLen; i += 1) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxDataBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx += 1;
    }

    const dataCW = new Uint8Array(spec.dataCW);
    for (let i = 0; i < spec.dataCW; i += 1) {
      let b = 0;
      for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i * 8 + j];
      dataCW[i] = b;
    }

    // Reed-Solomon blokları ve harmanlama
    const cwPerBlock = spec.dataCW / spec.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b += 1) {
      const slice = dataCW.slice(b * cwPerBlock, (b + 1) * cwPerBlock);
      dataBlocks.push(slice);
      ecBlocks.push(rsCompute(slice, spec.ecCW));
    }

    const finalCW = [];
    for (let i = 0; i < cwPerBlock; i += 1) {
      for (let b = 0; b < spec.blocks; b += 1) finalCW.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecCW; i += 1) {
      for (let b = 0; b < spec.blocks; b += 1) finalCW.push(ecBlocks[b][i]);
    }

    const size = spec.size;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr += 1) {
        for (let dc = -1; dc <= 7; dc += 1) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (onBorder || inCore));
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Zamanlama çizgileri
    for (let i = 8; i < size - 8; i += 1) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Hizalama desenleri
    if (spec.align.length >= 2) {
      for (let i = 0; i < spec.align.length; i += 1) {
        for (let j = 0; j < spec.align.length; j += 1) {
          const cr = spec.align[i];
          const cc = spec.align[j];
          if (isFunc[cr][cc]) continue;
          for (let dr = -2; dr <= 2; dr += 1) {
            for (let dc = -2; dc <= 2; dc += 1) {
              const dist = Math.max(Math.abs(dr), Math.abs(dc));
              setFunc(cr + dr, cc + dc, dist === 2 || dist === 0);
            }
          }
        }
      }
    }

    // Format alanlarını ayır + koyu modül
    for (let i = 0; i <= 8; i += 1) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i += 1) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }
    setFunc(size - 8, 8, true);

    // Veri bitlerini zigzag yerleştir
    let bitIndex = 0;
    const totalBits = finalCW.length * 8;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step += 1) {
        const r = upward ? (size - 1 - step) : step;
        for (let dx = 0; dx < 2; dx += 1) {
          const c = right - dx;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIndex < totalBits) {
            bit = (finalCW[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
            bitIndex += 1;
          }
          // Mask 0: (r + c) % 2 === 0
          modules[r][c] = bit ^ (((r + c) & 1) === 0 ? 1 : 0);
        }
      }
      upward = !upward;
    }

    // Format bilgisi (EC-L, Mask 0 — ISO/IEC 18004 Kopya 1 ve Kopya 2)
    const fmt = FORMAT_L[0];
    const fmtBit = (i) => (fmt >>> i) & 1;
    const rowCoords = [0, 1, 2, 3, 4, 5, 7, 8];
    for (let i = 0; i < 8; i += 1) {
      modules[8][rowCoords[i]] = fmtBit(14 - i);
    }
    const colCoords = [7, 5, 4, 3, 2, 1, 0];
    for (let i = 0; i < 7; i += 1) {
      modules[colCoords[i]][8] = fmtBit(6 - i);
      modules[size - 1 - i][8] = fmtBit(14 - i);
    }
    // (size - 8, 8) sabit koyu modül korunur
    modules[size - 8][8] = 1;
    for (let i = 0; i < 8; i += 1) {
      modules[8][size - 8 + i] = fmtBit(7 - i);
    }

    return { size, modules };
  }

  function renderQRToSvg(svgEl, text) {
    if (!svgEl) return;
    const { size, modules } = encodeMatrix(text);
    const quiet = 4;
    const total = size + quiet * 2;
    let d = '';
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (modules[r][c]) {
          d += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    svgEl.setAttribute('viewBox', `0 0 ${total} ${total}`);
    svgEl.setAttribute('shape-rendering', 'crispEdges');
    svgEl.innerHTML = `<rect width="${total}" height="${total}" fill="#FAF6EC"/><path d="${d}" fill="#14233B"/>`;
  }

  window.CezeriQR = { encodeMatrix, renderQRToSvg };
})();
