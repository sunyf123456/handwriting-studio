(function (global) {
  'use strict';

  const InkCraft = (global.InkCraft = global.InkCraft || {});

  // Standard A4 logical base (96 DPI: 210x297mm)
  const A4_W = 794;
  const A4_H = 1123;

  // Real uploaded notebook photo native dimensions (767x1024, 3:4 smartphone photo)
  const REAL_NB_W = 767;
  const REAL_NB_H = 1024;

  // Exact pixel-measured curved ruled lines for both real notebook photos (19 writing rows each)
  const NOTEBOOK_PROFILES = {
    nb1: {
      xs: [176, 230, 322, 430, 537, 629],
      rowsY: [
        [304, 296, 291, 289, 286, 283],
        [337, 329, 325, 323, 321, 318],
        [370, 363, 359, 358, 356, 353],
        [403, 397, 394, 393, 391, 388],
        [437, 431, 429, 428, 426, 424],
        [471, 466, 464, 463, 462, 461],
        [506, 502, 500, 499, 499, 497],
        [542, 538, 536, 536, 536, 535],
        [577, 574, 573, 573, 573, 573],
        [614, 611, 610, 611, 611, 611],
        [651, 649, 649, 649, 650, 650],
        [689, 688, 687, 688, 689, 690],
        [728, 727, 727, 728, 729, 731],
        [767, 767, 767, 768, 770, 771],
        [807, 807, 808, 810, 812, 813],
        [848, 848, 850, 851, 853, 855],
        [889, 890, 892, 894, 896, 898],
        [931, 932, 934, 937, 939, 941],
        [973, 975, 977, 980, 983, 985],
      ],
      refSpacing: 37.5,
      leftStart: 178,
      leftDrift: 1.95,
      rightStart: 614,
      rightDrift: 0.95,
    },
    nb2: {
      xs: [138, 215, 322, 430, 537, 644],
      rowsY: [
        [206, 201, 202, 207, 209, 208],
        [246, 242, 244, 248, 250, 249],
        [286, 283, 285, 289, 291, 291],
        [327, 324, 327, 331, 333, 333],
        [367, 366, 369, 372, 375, 375],
        [408, 407, 410, 414, 417, 417],
        [449, 449, 452, 456, 459, 460],
        [491, 491, 494, 498, 501, 503],
        [532, 533, 537, 540, 544, 546],
        [574, 576, 579, 583, 587, 590],
        [617, 619, 622, 626, 630, 634],
        [660, 662, 666, 670, 674, 678],
        [703, 706, 710, 714, 718, 723],
        [747, 750, 754, 758, 763, 768],
        [791, 795, 799, 803, 809, 814],
        [835, 840, 844, 849, 854, 860],
        [880, 885, 890, 894, 900, 906],
        [924, 930, 935, 940, 946, 953],
        [970, 976, 981, 986, 993, 1000],
      ],
      refSpacing: 42.5,
      leftStart: 126,
      leftDrift: 2.2,
      rightStart: 654,
      rightDrift: 0.6,
    },
  };

  function isNotebookPaper(paperType) {
    return paperType === 'real-notebook' || paperType === 'real-notebook-2';
  }

  /**
   * Resolve which real notebook photo profile is used for a given pageIndex:
   * - 'real-notebook': P1/P3... use nb1, P2/P4... automatically use nb2!
   * - 'real-notebook-2': always uses nb2.
   */
  function resolveNotebookVariant(paperType, pageIndex) {
    if (paperType === 'real-notebook-2') return 'nb2';
    return pageIndex % 2 === 1 ? 'nb2' : 'nb1';
  }

  // Sample exact curved line Y, local tangent angle, perspective scale, and spine compression
  function sampleRealNotebookCurve(variant, rowIdx, x) {
    const prof = NOTEBOOK_PROFILES[variant] || NOTEBOOK_PROFILES.nb1;
    const r = Math.max(0, Math.min(prof.rowsY.length - 1, rowIdx));
    const ys = prof.rowsY[r];
    const xs = prof.xs;

    function evalY(px) {
      if (px <= xs[0]) {
        const slope = (ys[1] - ys[0]) / (xs[1] - xs[0]);
        return ys[0] + (px - xs[0]) * slope;
      }
      const last = xs.length - 1;
      if (px >= xs[last]) {
        const slope = (ys[last] - ys[last - 1]) / (xs[last] - xs[last - 1]);
        return ys[last] + (px - xs[last]) * slope;
      }
      for (let i = 0; i < last; i++) {
        if (px >= xs[i] && px <= xs[i + 1]) {
          const t = (px - xs[i]) / (xs[i + 1] - xs[i]);
          return ys[i] + (ys[i + 1] - ys[i]) * t;
        }
      }
      return ys[0];
    }

    const y = evalY(x);
    const yL = evalY(x - 10);
    const yR = evalY(x + 10);
    const angle = Math.atan2(yR - yL, 20);

    const rowSpacing =
      r < prof.rowsY.length - 1
        ? prof.rowsY[r + 1][2] - prof.rowsY[r][2]
        : prof.rowsY[r][2] - prof.rowsY[r - 1][2];
    const perspScale = rowSpacing / prof.refSpacing;

    const spineStart = prof.leftStart - r * prof.leftDrift;
    const distFromSpine = Math.max(0, x - spineStart);
    const spineCompression = distFromSpine < 65 ? 0.9 + 0.1 * (distFromSpine / 65) : 1.0;

    return { y, angle, perspScale, spineCompression };
  }

  function getRealNotebookBounds(variant, rowIdx) {
    const prof = NOTEBOOK_PROFILES[variant] || NOTEBOOK_PROFILES.nb1;
    const r = Math.max(0, Math.min(prof.rowsY.length - 1, rowIdx));
    const leftX = prof.leftStart - r * prof.leftDrift;
    const rightX = prof.rightStart + r * prof.rightDrift;
    return { leftX, rightX, width: rightX - leftX };
  }

  function getPageDimensions(config) {
    if (
      config &&
      (config.paperType === 'real-notebook' ||
        config.paperType === 'real-notebook-2' ||
        config.paperType === 'real-a4-blank')
    ) {
      return { width: REAL_NB_W, height: REAL_NB_H };
    }
    return { width: A4_W, height: A4_H };
  }

  // Characters that should not start a new line
  const NO_START_PUNCT = new Set(
    '，。！？；：、）》」】》”’.,!?;:)]}%…—～·'.split('')
  );

  // Common characters for realistic slip-of-pen + strikethrough
  const STRAY_CN = '的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改清己美再采转更单风切打白教速花带安场身车例真务具万每目至达走积示议声报斗完类八离华名确才科张信马节话米整空元况今集温传土许步群广石记需段研界拉林律叫且究观越织装影算低持音众书布复容儿须际商非验连断深难近';
  const STRAY_EN = 'etaoinshrdlcumwfgypbvkjxqz';

  function isCJK(ch) {
    const code = ch.charCodeAt(0);
    return (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    );
  }

  function isWordChar(ch) {
    return /^[A-Za-z0-9'-]$/.test(ch);
  }

  function resolveFontFamily(config, customFonts) {
    if (config.fontId && config.fontId.startsWith('custom:')) {
      const found = (customFonts || []).find((f) => f.id === config.fontId);
      if (found) return `"${found.family}", "YozaiHand", "KaiTi", serif`;
    }
    const built = InkCraft.presets.BUILTIN_FONTS.find((f) => f.id === config.fontId);
    return built ? built.family : InkCraft.presets.BUILTIN_FONTS[0].family;
  }

  let measureCtx = null;
  function getMeasureCtx() {
    if (!measureCtx) {
      const c = document.createElement('canvas');
      measureCtx = c.getContext('2d');
    }
    return measureCtx;
  }

  // Built-in real photo background image caches
  let builtinNotebookImg = null;
  let builtinNotebook2Img = null;
  let builtinBlankPaperImg = null;

  function loadBuiltinRealImages(onReady) {
    const loadOne = (src, assign) => {
      const img = new Image();
      img.onload = () => {
        assign(img);
        if (onReady) onReady();
      };
      img.src = src;
    };
    if (!builtinNotebookImg) {
      loadOne('./assets/notebook-real.jpg', (img) => {
        builtinNotebookImg = img;
      });
    }
    if (!builtinNotebook2Img) {
      loadOne('./assets/notebook-real-2.jpg', (img) => {
        builtinNotebook2Img = img;
      });
    }
    if (!builtinBlankPaperImg) {
      loadOne('./assets/paper-real-blank.jpg', (img) => {
        builtinBlankPaperImg = img;
      });
    }
  }

  function getGridMetrics(config) {
    const cols = 20;
    const innerW = A4_W - config.marginLeft - config.marginRight;
    const cellW = innerW / cols;
    const cellH = Math.max(cellW * 1.02, config.fontSize * 1.18);
    const rowGap = Math.max(8, config.lineHeight - cellH);
    const rowStep = cellH + rowGap;
    const availH = A4_H - config.marginTop - config.marginBottom;
    const rows = Math.max(8, Math.min(20, Math.floor((availH + rowGap) / rowStep)));
    return { cols, rows, cellW, cellH, rowGap, rowStep, innerW };
  }

  /**
   * Paginate text into structured pages of character tokens.
   * Handles 3 layout modes:
   *  1. 'real-notebook': Curved 20-line perspective-mapped notebook page
   *  2. 'grid-green': 400-char composition square grid
   *  3. Standard A4 free-flow lined / letter / blank / custom paper
   */
  function paginateText(text, config, customFonts) {
    const { createRng, randNormal } = InkCraft.utils;
    const rng = createRng((config.seed || 202612) ^ 0x9e3779b9);

    const fontFamily = resolveFontFamily(config, customFonts);
    const ctx = getMeasureCtx();
    ctx.font = `${config.fontSize}px ${fontFamily}`;

    const isRealNotebook = isNotebookPaper(config.paperType);
    const isGrid = config.paperType === 'grid-green';
    const rawParagraphs = (text || '').replace(/\r\n/g, '\n').split('\n');
    const strikeProb = (config.strikeProb || 0) / 100;

    function buildTokensForParagraph(para) {
      const tokens = [];
      const chars = Array.from(para);
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (
          strikeProb > 0 &&
          ch.trim() &&
          !NO_START_PUNCT.has(ch) &&
          i > 1 &&
          rng() < strikeProb
        ) {
          let stray;
          if (isCJK(ch)) stray = STRAY_CN[Math.floor(rng() * STRAY_CN.length)];
          else if (/[A-Za-z]/.test(ch)) stray = STRAY_EN[Math.floor(rng() * STRAY_EN.length)];
          else stray = ch;
          tokens.push({ ch: stray, isStruck: true });
        }
        tokens.push({ ch, isStruck: false });
      }
      return tokens;
    }

    const pages = [];

    if (isGrid) {
      const gm = getGridMetrics(config);
      let currentPage = { lines: [] };
      let currentRow = 0;

      function pushPage() {
        pages.push(currentPage);
        currentPage = { lines: [] };
        currentRow = 0;
      }

      for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx++) {
        const para = rawParagraphs[pIdx];
        if (para.trim() === '') {
          currentRow++;
          if (currentRow >= gm.rows) pushPage();
          continue;
        }

        const tokens = buildTokensForParagraph(para);
        let col = config.firstLineIndent && !/^\s/.test(para) ? 2 : 0;
        let lineItems = [];

        for (let i = 0; i < tokens.length; i++) {
          const tok = tokens[i];
          if (tok.ch === '\t') {
            col += 2;
            continue;
          }
          if (col === 0 && tok.ch === ' ' && lineItems.length === 0) {
            col++;
            continue;
          }

          if (col >= gm.cols) {
            if (NO_START_PUNCT.has(tok.ch) && lineItems.length > 0) {
              lineItems.push({
                ch: tok.ch,
                isStruck: tok.isStruck,
                x: config.marginLeft + (gm.cols - 0.35) * gm.cellW,
                width: gm.cellW * 0.6,
              });
              currentPage.lines.push({
                rowIndex: currentRow,
                baseY: config.marginTop + currentRow * gm.rowStep + gm.cellH * 0.78,
                items: lineItems,
              });
              lineItems = [];
              currentRow++;
              col = 0;
              if (currentRow >= gm.rows) pushPage();
              continue;
            }
            currentPage.lines.push({
              rowIndex: currentRow,
              baseY: config.marginTop + currentRow * gm.rowStep + gm.cellH * 0.78,
              items: lineItems,
            });
            lineItems = [];
            currentRow++;
            col = 0;
            if (currentRow >= gm.rows) pushPage();
          }

          lineItems.push({
            ch: tok.ch,
            isStruck: tok.isStruck,
            x: config.marginLeft + col * gm.cellW + gm.cellW * 0.5,
            width: gm.cellW,
            centered: true,
          });
          col++;
        }

        if (lineItems.length > 0) {
          currentPage.lines.push({
            rowIndex: currentRow,
            baseY: config.marginTop + currentRow * gm.rowStep + gm.cellH * 0.78,
            items: lineItems,
          });
          currentRow++;
          if (currentRow >= gm.rows && pIdx < rawParagraphs.length - 1) {
            pushPage();
          }
        }
      }

      if (currentPage.lines.length > 0 || pages.length === 0) pages.push(currentPage);
      return pages;
    }

    // Free-flow layout (curved real-notebook, real-a4-blank, and standard A4 paper)
    const isRealBlank = config.paperType === 'real-a4-blank';
    const pageH = isRealNotebook || isRealBlank ? REAL_NB_H : A4_H;
    const pageW = isRealNotebook || isRealBlank ? REAL_NB_W : A4_W;

    const maxRows = isRealNotebook
      ? NOTEBOOK_PROFILES.nb1.rowsY.length
      : Math.max(4, Math.floor((pageH - config.marginTop - config.marginBottom) / config.lineHeight));

    let currentPage = { lines: [] };
    let rowIdx = 0;

    function nextPage() {
      pages.push(currentPage);
      currentPage = { lines: [] };
      rowIdx = 0;
    }

    function getRowBox(r) {
      const safeRow = Math.max(0, Math.min(maxRows - 1, r));
      if (isRealNotebook) {
        const variant = resolveNotebookVariant(config.paperType, pages.length);
        const b = getRealNotebookBounds(variant, safeRow);
        const c = sampleRealNotebookCurve(variant, safeRow, b.leftX + b.width * 0.5);
        return {
          leftX: b.leftX,
          maxLineW: b.width,
          scale: c.perspScale,
        };
      }
      if (isRealBlank) {
        // Keep handwriting safely inside the real white A4 sheet edges (avoiding left notebook peek & right edge)
        const leftX = Math.max(76, config.marginLeft);
        const rightMargin = Math.max(58, config.marginRight);
        return {
          leftX,
          maxLineW: Math.max(160, pageW - leftX - rightMargin),
          scale: 1.0,
        };
      }
      return {
        leftX: config.marginLeft,
        maxLineW: Math.max(120, pageW - config.marginLeft - config.marginRight),
        scale: 1.0,
      };
    }

    function commitLine(items) {
      if (rowIdx >= maxRows) nextPage();
      const variant = isRealNotebook ? resolveNotebookVariant(config.paperType, pages.length) : null;
      const baseY = isRealNotebook
        ? NOTEBOOK_PROFILES[variant].rowsY[rowIdx][2] + (config.baselineOffset || 0)
        : config.marginTop + (rowIdx + 1) * config.lineHeight + (config.baselineOffset || 0);
      currentPage.lines.push({
        rowIndex: rowIdx,
        baseY,
        isCurvedNotebook: isRealNotebook,
        nbVariant: variant,
        items,
      });
      rowIdx++;
    }

    for (let pIdx = 0; pIdx < rawParagraphs.length; pIdx++) {
      const para = rawParagraphs[pIdx];
      if (para.trim() === '') {
        if (rowIdx > 0 || pIdx > 0) {
          if (rowIdx >= maxRows) nextPage();
          else rowIdx++;
        }
        continue;
      }

      // CRITICAL: Advance page BEFORE computing the new paragraph's row box so the first line
      // of page 2+ uses Row 0's bounds (never the previous page's bottom Row 18 bounds!)
      if (rowIdx >= maxRows) nextPage();

      const tokens = buildTokensForParagraph(para);
      let box = getRowBox(rowIdx);
      const indentW = (config.fontSize * 1.9 + config.letterSpacing * 2) * box.scale;

      let cursorX = config.firstLineIndent && !/^\s/.test(para) ? indentW : 0;
      cursorX = Math.max(0, cursorX + randNormal(rng) * (config.posJitterX || 0) * 1.2);
      let lineItems = [];

      function advanceRow() {
        commitLine(lineItems);
        lineItems = [];
        if (rowIdx >= maxRows) nextPage();
        box = getRowBox(rowIdx);
        cursorX = Math.max(0, randNormal(rng) * (config.posJitterX || 0) * 1.2);
      }

      let i = 0;
      while (i < tokens.length) {
        const tok = tokens[i];
        const ch = tok.ch;

        if (ch === '\t') {
          cursorX += config.fontSize * 1.8 * box.scale;
          i++;
          continue;
        }

        // Keep English words intact when wrapping
        if (isWordChar(ch) && !tok.isStruck) {
          let j = i;
          let wordW = 0;
          const wordTokens = [];
          while (j < tokens.length && isWordChar(tokens[j].ch) && !tokens[j].isStruck) {
            const w = (ctx.measureText(tokens[j].ch).width + config.letterSpacing * 0.4) * box.scale;
            wordTokens.push({ tok: tokens[j], w });
            wordW += w;
            j++;
          }

          if (cursorX > 0 && cursorX + wordW > box.maxLineW && wordW < box.maxLineW * 0.85) {
            advanceRow();
          }

          for (const wt of wordTokens) {
            if (cursorX + wt.w > box.maxLineW && lineItems.length > 0) {
              advanceRow();
            }
            lineItems.push({
              ch: wt.tok.ch,
              isStruck: wt.tok.isStruck,
              x: box.leftX + cursorX,
              width: wt.w,
              centered: false,
            });
            cursorX += wt.w;
          }
          i = j;
          continue;
        }

        if (ch === ' ' && lineItems.length === 0 && cursorX <= indentW * 0.25) {
          i++;
          continue;
        }

        const rawMeasured = ctx.measureText(ch).width;
        // Clamp occasional oversized CJK proportional metrics so handwriting cadence stays cohesive
        const rawW = isCJK(ch) ? Math.min(rawMeasured, config.fontSize * 0.98) : rawMeasured;
        const charW = rawW * box.scale;
        // Slight natural handwriting spacing rhythm (subtle organic variation per char)
        const advance =
          charW * (0.94 + rng() * 0.08) +
          (isCJK(ch) ? config.letterSpacing : config.letterSpacing * 0.5) * box.scale +
          randNormal(rng) * (config.posJitterX || 0) * 0.45;

        if (cursorX + charW > box.maxLineW && lineItems.length > 0) {
          if (NO_START_PUNCT.has(ch) && cursorX + charW * 0.5 <= box.maxLineW + config.fontSize * 1.25) {
            lineItems.push({
              ch,
              isStruck: tok.isStruck,
              x: box.leftX + cursorX,
              width: charW,
              centered: false,
            });
            advanceRow();
            i++;
            continue;
          }
          advanceRow();
        }

        lineItems.push({
          ch,
          isStruck: tok.isStruck,
          x: box.leftX + cursorX,
          width: charW,
          centered: false,
        });
        cursorX += Math.max(charW * 0.55, advance);
        i++;
      }

      if (lineItems.length > 0) {
        commitLine(lineItems);
      }
    }

    if (currentPage.lines.length > 0 || pages.length === 0) pages.push(currentPage);
    return pages;
  }

  function drawPaperBackground(ctx, config, customBgImage, rng, pageW, pageH, pageIndex) {
    const type = config.paperType || 'real-notebook';

    if (isNotebookPaper(type)) {
      const variant = resolveNotebookVariant(type, pageIndex || 0);
      const img = variant === 'nb2' ? builtinNotebook2Img : builtinNotebookImg;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, 0, 0, pageW, pageH);
      } else {
        ctx.fillStyle = '#e8e0cf';
        ctx.fillRect(0, 0, pageW, pageH);
      }
      return;
    }

    if (type === 'real-a4-blank') {
      if (builtinBlankPaperImg && builtinBlankPaperImg.complete && builtinBlankPaperImg.naturalWidth > 0) {
        ctx.drawImage(builtinBlankPaperImg, 0, 0, pageW, pageH);
      } else {
        ctx.fillStyle = '#e2e4e6';
        ctx.fillRect(0, 0, pageW, pageH);
      }
      return;
    }

    if (type === 'custom' && customBgImage) {
      const imgRatio = customBgImage.width / customBgImage.height;
      const pageRatio = pageW / pageH;
      let sx = 0, sy = 0, sw = customBgImage.width, sh = customBgImage.height;
      if (imgRatio > pageRatio) {
        sw = customBgImage.height * pageRatio;
        sx = (customBgImage.width - sw) / 2;
      } else {
        sh = customBgImage.width / pageRatio;
        sy = (customBgImage.height - sh) / 2;
      }
      ctx.drawImage(customBgImage, sx, sy, sw, sh, 0, 0, pageW, pageH);
      return;
    }

    if (type === 'lined-cream') {
      ctx.fillStyle = '#fbf6e9';
      ctx.fillRect(0, 0, pageW, pageH);
    } else if (type === 'letter-red') {
      ctx.fillStyle = '#fdfaf2';
      ctx.fillRect(0, 0, pageW, pageH);
    } else {
      ctx.fillStyle = '#fcfcfa';
      ctx.fillRect(0, 0, pageW, pageH);
    }

    // Subtle procedural paper fibers
    const grainAmt = (config.paperGrain || 0) / 100;
    if (grainAmt > 0.01) {
      ctx.save();
      const fiberCount = Math.floor(340 * grainAmt);
      for (let i = 0; i < fiberCount; i++) {
        const x = rng() * pageW;
        const y = rng() * pageH;
        const len = 2 + rng() * 11;
        const ang = rng() * Math.PI * 2;
        ctx.strokeStyle =
          rng() > 0.4
            ? `rgba(115, 102, 82, ${0.025 + grainAmt * 0.05})`
            : `rgba(255, 255, 255, ${0.05 + grainAmt * 0.05})`;
        ctx.lineWidth = 0.5 + rng() * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ruling lines
    if (type === 'lined-white' || type === 'lined-cream') {
      const isCream = type === 'lined-cream';
      const lineColor = isCream ? 'rgba(168, 146, 118, 0.42)' : 'rgba(130, 168, 212, 0.45)';
      const headerColor = isCream ? 'rgba(182, 128, 106, 0.55)' : 'rgba(218, 115, 115, 0.55)';
      const marginLineX = Math.max(46, config.marginLeft - 14);

      ctx.save();
      ctx.strokeStyle = headerColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(28, config.marginTop - 4);
      ctx.lineTo(pageW - 28, config.marginTop - 4);
      ctx.stroke();
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(28, config.marginTop);
      ctx.lineTo(pageW - 28, config.marginTop);
      ctx.stroke();

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 0.9;
      const maxRows = Math.floor((pageH - config.marginTop - config.marginBottom) / config.lineHeight);
      for (let r = 1; r <= maxRows; r++) {
        const y = config.marginTop + r * config.lineHeight;
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(pageW - 28, y);
        ctx.stroke();
      }

      ctx.strokeStyle = isCream ? 'rgba(190, 134, 112, 0.36)' : 'rgba(220, 112, 112, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(marginLineX, 24);
      ctx.lineTo(marginLineX, pageH - 24);
      ctx.stroke();
      ctx.restore();
    } else if (type === 'letter-red') {
      ctx.save();
      const bx = 46, by = 64, bw = pageW - 92, bh = pageH - 128;
      ctx.strokeStyle = 'rgba(198, 72, 72, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.lineWidth = 0.7;
      ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

      ctx.strokeStyle = 'rgba(205, 86, 86, 0.42)';
      ctx.lineWidth = 0.85;
      const maxRows = Math.floor((pageH - config.marginTop - config.marginBottom) / config.lineHeight);
      for (let r = 1; r <= maxRows; r++) {
        const y = config.marginTop + r * config.lineHeight;
        if (y < by + bh - 10) {
          ctx.beginPath();
          ctx.moveTo(bx + 12, y);
          ctx.lineTo(bx + bw - 12, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (type === 'grid-green') {
      const gm = getGridMetrics(config);
      const x0 = config.marginLeft;
      const y0 = config.marginTop;
      const totalW = gm.cols * gm.cellW;
      const totalH = gm.rows * gm.rowStep - gm.rowGap;

      ctx.save();
      ctx.strokeStyle = 'rgba(62, 138, 92, 0.62)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x0 - 6, y0 - 6, totalW + 12, totalH + 12);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(x0 - 2, y0 - 2, totalW + 4, totalH + 4);

      for (let r = 0; r < gm.rows; r++) {
        const ry = y0 + r * gm.rowStep;
        ctx.strokeStyle = 'rgba(72, 148, 102, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(x0, ry, totalW, gm.cellH);
        for (let c = 1; c < gm.cols; c++) {
          const cx = x0 + c * gm.cellW;
          ctx.beginPath();
          ctx.moveTo(cx, ry);
          ctx.lineTo(cx, ry + gm.cellH);
          ctx.stroke();
        }
        if ((r + 1) % 5 === 0) {
          ctx.fillStyle = 'rgba(62, 138, 92, 0.68)';
          ctx.font = '10px "Microsoft YaHei", sans-serif';
          ctx.fillText(String((r + 1) * gm.cols), x0 + totalW + 10, ry + gm.cellH - 3);
        }
      }
      ctx.fillStyle = 'rgba(62, 138, 92, 0.72)';
      ctx.font = '13px "YozaiHand", "KaiTi", serif';
      ctx.fillText(`稿  纸  (${gm.cols} × ${gm.rows} = ${gm.cols * gm.rows}字)`, x0, y0 - 18);
      ctx.restore();
    }
  }

  function drawHandStrikethrough(ctx, x, y, w, h, inkRgba, style, rng) {
    let chosen = style;
    if (chosen === 'mixed') {
      const r = rng();
      chosen = r < 0.4 ? 'single' : r < 0.75 ? 'double' : 'scribble';
    }

    ctx.save();
    ctx.strokeStyle = inkRgba;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const left = x - w * 0.08;
    const right = x + w * 1.04;
    const midY = y - h * 0.34;

    if (chosen === 'single' || chosen === 'double') {
      const count = chosen === 'double' ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const yOff = count === 2 ? (k === 0 ? -h * 0.09 : h * 0.09) : 0;
        const y1 = midY + yOff + (rng() - 0.5) * h * 0.1;
        const y2 = midY + yOff + (rng() - 0.5) * h * 0.12;
        const cy = (y1 + y2) / 2 + (rng() - 0.5) * h * 0.14;
        ctx.lineWidth = Math.max(1.0, h * (0.048 + rng() * 0.02));
        ctx.beginPath();
        ctx.moveTo(left, y1);
        ctx.quadraticCurveTo((left + right) / 2, cy, right, y2);
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = Math.max(1.1, h * (0.052 + rng() * 0.022));
      ctx.beginPath();
      const loops = 3 + Math.floor(rng() * 2);
      const topY = y - h * 0.7;
      const botY = y - h * 0.08;
      ctx.moveTo(left, midY);
      for (let s = 0; s < loops; s++) {
        const t1 = s / loops;
        const t2 = (s + 0.5) / loops;
        const px1 = left + (right - left) * Math.min(1, t1 + rng() * 0.22);
        const py1 = topY + rng() * (botY - topY) * 0.45;
        const px2 = left + (right - left) * Math.min(1, t2 + rng() * 0.22);
        const py2 = botY - rng() * (botY - topY) * 0.45;
        ctx.quadraticCurveTo(px1, py1, px2, py2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Subtle paper-tooth grain erosion on the ink layer so strokes look like real gel/ballpoint
   * ink absorbed by fibrous paper rather than flat digital vector fills.
   */
  function applyPaperToothToInk(inkCanvas, strength, rng) {
    if (strength <= 0.01) return;
    const ctx = inkCanvas.getContext('2d');
    const tileSize = 140;
    const tile = document.createElement('canvas');
    tile.width = tileSize;
    tile.height = tileSize;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(tileSize, tileSize);
    const data = img.data;
    const maxCut = Math.floor(strength * 46);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      // Sparse micro-speckles of paper tooth breaking through ink
      data[i + 3] = rng() > 0.62 ? Math.floor(rng() * maxCut) : 0;
    }
    tctx.putImageData(img, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, inkCanvas.width, inkCanvas.height);
    ctx.restore();
  }

  function drawPhotoLightingOverlay(ctx, config, rng, pageW, pageH) {
    const lightAmt = (config.photoLighting || 0) / 100;
    const shadowAmt = (config.handShadow || 0) / 100;

    if (lightAmt > 0.01) {
      ctx.save();
      const g = ctx.createLinearGradient(0, 0, pageW, pageH);
      g.addColorStop(0, `rgba(255, 250, 236, ${0.14 * lightAmt})`);
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      g.addColorStop(1, `rgba(28, 34, 48, ${0.22 * lightAmt})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, pageW, pageH);

      const vig = ctx.createRadialGradient(
        pageW * 0.46, pageH * 0.44, pageW * 0.35,
        pageW * 0.5, pageH * 0.5, pageH * 0.78
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(20, 22, 30, ${0.18 * lightAmt})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, pageW, pageH);
      ctx.restore();
    }

    if (shadowAmt > 0.01) {
      ctx.save();
      const cx = pageW * (0.68 + (rng() - 0.5) * 0.14);
      const cy = pageH * (0.76 + (rng() - 0.5) * 0.14);
      const rad = pageW * 0.72;
      const sg = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      sg.addColorStop(0, `rgba(18, 22, 34, ${0.26 * shadowAmt})`);
      sg.addColorStop(0.55, `rgba(22, 26, 38, ${0.12 * shadowAmt})`);
      sg.addColorStop(1, 'rgba(22, 26, 38, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, pageW, pageH);
      ctx.restore();
    }
  }

  function apply2DCameraNoise(canvas, amount, rng) {
    if (amount <= 0.01) return;
    const ctx = canvas.getContext('2d');
    const tileSize = 180;
    const tile = document.createElement('canvas');
    tile.width = tileSize;
    tile.height = tileSize;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(tileSize, tileSize);
    const data = img.data;
    const alphaMax = Math.floor(amount * 28);
    for (let i = 0; i < data.length; i += 4) {
      const v = rng() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(rng() * alphaMax);
    }
    tctx.putImageData(img, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  /**
   * Render a single page onto targetCanvas at renderDpi.
   * Uses a dedicated ink layer composited via subtle optical softness + multiply blending
   * so ink sits naturally inside the real notebook photo's paper lighting and spine shadows.
   */
  function renderPageToCanvas(targetCanvas, pageData, pageIndex, config, customFonts, customBgImage, renderDpi) {
    const { createRng, randNormal, hexToRgb } = InkCraft.utils;
    const dims = getPageDimensions(config);
    const pageW = dims.width;
    const pageH = dims.height;

    const dpi = renderDpi || 150;
    const scale = dpi / 96;
    const pixelW = Math.round(pageW * scale);
    const pixelH = Math.round(pageH * scale);

    const isRealNotebook = isNotebookPaper(config.paperType);
    const isRealBlank = config.paperType === 'real-a4-blank';
    const isRealPhoto = isRealNotebook || isRealBlank;
    const usePerspective = !isRealPhoto && (config.perspectiveStrength || 0) > 1;
    const workCanvas = usePerspective ? document.createElement('canvas') : targetCanvas;
    workCanvas.width = pixelW;
    workCanvas.height = pixelH;

    const ctx = workCanvas.getContext('2d');
    const pageRng = createRng(((config.seed || 202612) + pageIndex * 7919) >>> 0);

    // 1. Draw real photo or procedural paper background
    ctx.save();
    ctx.scale(scale, scale);
    drawPaperBackground(ctx, config, customBgImage, pageRng, pageW, pageH, pageIndex);
    ctx.restore();

    // 2. Draw all handwritten ink strokes onto a separate transparent ink canvas
    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = pixelW;
    inkCanvas.height = pixelH;
    const ictx = inkCanvas.getContext('2d');
    ictx.save();
    ictx.scale(scale, scale);
    ictx.textBaseline = 'alphabetic';

    const fontFamily = resolveFontFamily(config, customFonts);
    const inkRgb = hexToRgb(config.inkColor || '#2e3138');
    const inkVar = (config.inkVariation || 0) / 100;
    const posJX = config.posJitterX || 0;
    const posJY = config.posJitterY || 0;
    const rotJ = ((config.rotJitter || 0) * Math.PI) / 180;
    const sizeJ = (config.sizeJitter || 0) / 100;
    const lineSlopeMax = (config.lineSlope || 0) * 0.008;
    const lineWaveMax = config.lineWave || 0;
    const baseSlant = -((config.penSlant || 0) * 0.012); // natural slight rightward pen slant

    // Free-positioned handwritten Name / Date / Info stamp (works on all papers!)
    const showStamp =
      config.stampEnabled &&
      config.stampText &&
      config.stampText.trim() &&
      (!config.stampFirstPageOnly || pageIndex === 0);

    if (showStamp) {
      const stampLines = config.stampText.replace(/\r\n/g, '\n').split('\n');
      const sx = ((config.stampX !== undefined ? config.stampX : 67.8) / 100) * pageW;
      const sy = ((config.stampY !== undefined ? config.stampY : 23.3) / 100) * pageH;
      const sFontSize = config.stampFontSize || Math.round(config.fontSize * 0.78);
      const sLineStep = sFontSize * 1.38;
      const stampAngle = isRealNotebook ? -0.025 : 0;

      ictx.save();
      ictx.translate(sx, sy);
      ictx.rotate(stampAngle + randNormal(pageRng) * 0.014);
      ictx.transform(1, 0, baseSlant, 1, 0, 0);
      ictx.font = `${sFontSize}px ${fontFamily}`;
      ictx.fillStyle = `rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, 0.84)`;
      ictx.textAlign = 'left';

      for (let k = 0; k < stampLines.length; k++) {
        const lineText = stampLines[k];
        if (!lineText) continue;
        // Draw char-by-char with subtle natural jitter so Name/Date blends with main handwriting
        let lx = 0;
        for (const ch of Array.from(lineText)) {
          const jitterX = randNormal(pageRng) * (posJX * 0.45);
          const jitterY = randNormal(pageRng) * (posJY * 0.45);
          ictx.fillText(ch, lx + jitterX, k * sLineStep + jitterY);
          const cw = ictx.measureText(ch).width;
          lx += cw + (isCJK(ch) ? (config.letterSpacing || 0) * 0.4 : 0);
        }
      }
      ictx.restore();
    }

    const lines = (pageData && pageData.lines) || [];
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const slope = randNormal(pageRng) * lineSlopeMax;
      const wavePhase = pageRng() * Math.PI * 2;
      const waveFreq = 0.009 + pageRng() * 0.007;
      const lineBaseDrift = randNormal(pageRng) * posJY * 0.4;

      for (let ci = 0; ci < line.items.length; ci++) {
        const item = line.items[ci];
        if (!item.ch || item.ch === ' ') continue;

        let drawX = item.x;
        let drawY = line.baseY;
        let curveAngle = 0;
        let perspScale = 1.0;
        let spineScaleX = 1.0;

        if (isRealNotebook) {
          const variant = line.nbVariant || resolveNotebookVariant(config.paperType, pageIndex);
          const curve = sampleRealNotebookCurve(variant, line.rowIndex, item.x);
          drawY = curve.y + (config.baselineOffset || 0) * curve.perspScale;
          curveAngle = curve.angle;
          perspScale = curve.perspScale;
          spineScaleX = curve.spineCompression;
        }

        const relX = item.x - (isRealNotebook ? 165 : config.marginLeft);
        const slopeY = relX * slope;
        const waveY = Math.sin(relX * waveFreq + wavePhase) * lineWaveMax;

        const dx = randNormal(pageRng) * posJX;
        const dy = randNormal(pageRng) * posJY + slopeY + waveY + lineBaseDrift;
        const angle = curveAngle + randNormal(pageRng) * rotJ;
        const fontScale = perspScale * (1 + randNormal(pageRng) * sizeJ);
        const charFontSize = Math.max(10, config.fontSize * fontScale);

        // Subtle independent X/Y aspect jitter breaks identical repeated glyphs!
        const aspectX = spineScaleX * (1 + randNormal(pageRng) * 0.055);
        const aspectY = 1 + randNormal(pageRng) * 0.045;
        const charSlant = baseSlant + randNormal(pageRng) * 0.035;

        // Slightly softer alpha on real photos so ink merges authentically into real paper lighting
        const baseAlpha = isRealPhoto ? 0.87 : 0.9;
        const alpha = Math.max(
          0.56,
          Math.min(0.94, baseAlpha - inkVar * 0.18 + randNormal(pageRng) * inkVar * 0.24)
        );
        const inkStyle = `rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, ${alpha.toFixed(3)})`;

        ictx.save();
        ictx.translate(drawX + dx, drawY + dy);
        ictx.rotate(angle);
        ictx.transform(aspectX, 0, charSlant, aspectY, 0, 0);
        ictx.font = `${charFontSize.toFixed(2)}px ${fontFamily}`;
        ictx.fillStyle = inkStyle;
        ictx.textAlign = item.centered ? 'center' : 'left';

        ictx.fillText(item.ch, 0, 0);

        // Micro pen-stroke richness
        if (inkVar > 0.08) {
          ictx.fillStyle = `rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, ${(alpha * 0.16).toFixed(3)})`;
          ictx.fillText(item.ch, 0.28, 0.22);
        }

        if (item.isStruck) {
          const strikeX = item.centered ? -item.width * 0.45 : 0;
          const strikeW = Math.max(charFontSize * 0.65, (item.width / Math.max(0.5, perspScale)) * 0.9);
          drawHandStrikethrough(
            ictx,
            strikeX,
            0,
            strikeW,
            charFontSize,
            inkStyle,
            config.strikeStyle || 'mixed',
            pageRng
          );
        }

        ictx.restore();
      }
    }
    ictx.restore();

    // 3. Apply subtle paper-tooth micro-texture to ink layer
    const softAmt = (config.inkSoftness || 0) / 100;
    if (softAmt > 0.05) {
      applyPaperToothToInk(inkCanvas, softAmt * 0.85, pageRng);
    }

    // 4. Composite ink layer onto photo with optical lens softness + multiply blend!
    // Multiply automatically adopts the photo's real warm color cast, overhead lighting,
    // and left spine gutter darkening without any artificial pasted-on look.
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    if (softAmt > 0.02 && typeof ctx.filter !== 'undefined') {
      const blurPx = (softAmt * 0.85 * scale).toFixed(2);
      ctx.filter = `blur(${blurPx}px)`;
    }
    ctx.drawImage(inkCanvas, 0, 0);
    ctx.filter = 'none';
    ctx.restore();

    // 5. Optional extra lighting/shadow overlays (mostly for synthetic paper modes)
    ctx.save();
    ctx.scale(scale, scale);
    drawPhotoLightingOverlay(ctx, config, pageRng, pageW, pageH);
    ctx.restore();

    // 6. Optional 3D perspective warp (for synthetic paper) or subtle camera ISO grain
    if (usePerspective) {
      InkCraft.perspectiveFx.applyPerspectiveEffect(workCanvas, targetCanvas, config, pageIndex);
    } else if ((config.cameraNoise || 0) > 0) {
      apply2DCameraNoise(targetCanvas, (config.cameraNoise || 0) / 100, pageRng);
    }
  }

  InkCraft.engine = {
    BASE_W: A4_W,
    BASE_H: A4_H,
    getPageDimensions,
    paginateText,
    renderPageToCanvas,
    resolveFontFamily,
    loadBuiltinRealImages,
  };
})(window);
