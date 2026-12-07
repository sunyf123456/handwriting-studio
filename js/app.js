(function (global) {
  'use strict';

  const InkCraft = global.InkCraft;

  const state = {
    text: InkCraft.presets.SAMPLE_TEXTS.notes,
    config: Object.assign({}, InkCraft.presets.DEFAULT_CONFIG),
    customFonts: [], // { id, name, family }
    customBgImage: null,
    customBgUrl: null,
    pages: [],
    currentPage: 0,
    zoomMode: 'fit', // 'fit' | number
    activePresetId: 'real-notebook-gel',
  };

  // DOM refs
  const el = {};

  function cacheDom() {
    el.textarea = document.getElementById('textarea-content');
    el.statChars = document.getElementById('stat-chars');
    el.statPages = document.getElementById('stat-pages');
    el.docDropzone = document.getElementById('doc-dropzone');
    el.inputDoc = document.getElementById('input-doc');
    el.docFilename = document.getElementById('doc-filename');
    el.btnClearText = document.getElementById('btn-clear-text');
    el.presetGrid = document.getElementById('preset-grid');
    el.btnResetConfig = document.getElementById('btn-reset-config');
    el.btnOpenGuide = document.getElementById('btn-open-guide');
    el.guideModal = document.getElementById('guide-modal');
    el.btnCloseGuideX = document.getElementById('btn-close-guide-x');
    el.btnCloseGuideOk = document.getElementById('btn-close-guide-ok');
    el.btnReseed = document.getElementById('btn-reseed');
    el.selectDpi = document.getElementById('select-dpi');
    el.splitExport = document.getElementById('split-export');
    el.btnExportMain = document.getElementById('btn-export-main');
    el.exportMainLabel = document.getElementById('export-main-label');
    el.btnExportToggle = document.getElementById('btn-export-toggle');
    el.exportMenu = document.getElementById('export-menu');

    el.btnPrevPage = document.getElementById('btn-prev-page');
    el.btnNextPage = document.getElementById('btn-next-page');
    el.pageIndicator = document.getElementById('page-indicator');
    el.renderTime = document.getElementById('render-time');
    el.viewport = document.getElementById('canvas-viewport');
    el.paperFrame = document.getElementById('paper-frame');
    el.previewCanvas = document.getElementById('preview-canvas');
    el.stampDragHandle = document.getElementById('stamp-drag-handle');
    el.thumbStrip = document.getElementById('thumb-strip');

    el.selectFont = document.getElementById('select-font');
    el.inputFont = document.getElementById('input-font');
    el.btnUploadFont = document.getElementById('btn-upload-font');
    el.customFontsList = document.getElementById('custom-fonts-list');
    el.inkSwatches = document.getElementById('ink-swatches');
    el.inputInkColor = document.getElementById('input-ink-color');
    el.checkIndent = document.getElementById('check-indent');
    el.strikeStyleGroup = document.getElementById('strike-style-group');
    el.realPaperGrid = document.getElementById('real-paper-grid');
    el.electronicPaperGrid = document.getElementById('electronic-paper-grid');
    el.checkStampEnabled = document.getElementById('check-stamp-enabled');
    el.inputStampText = document.getElementById('input-stamp-text');
    el.checkStampFirstOnly = document.getElementById('check-stamp-first-only');
    el.btnResetStamp = document.getElementById('btn-reset-stamp');
    el.inputBg = document.getElementById('input-bg');
    el.btnUploadBg = document.getElementById('btn-upload-bg');
    el.customBgPreview = document.getElementById('custom-bg-preview');
    el.customBgThumb = document.getElementById('custom-bg-thumb');
    el.customBgName = document.getElementById('custom-bg-name');
    el.btnRemoveBg = document.getElementById('btn-remove-bg');

    el.exportModal = document.getElementById('export-modal');
    el.modalTitle = document.getElementById('modal-title');
    el.modalStatus = document.getElementById('modal-status');
    el.modalBar = document.getElementById('modal-progress-bar');
    el.toast = document.getElementById('toast');
  }

  let toastTimer = null;
  function showToast(msg, isError) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden', 'error');
    if (isError) el.toast.classList.add('error');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 3200);
  }

  function formatSliderValue(key, val) {
    switch (key) {
      case 'fontSize':
      case 'stampFontSize':
      case 'lineHeight':
      case 'letterSpacing':
      case 'baselineOffset':
      case 'lineWave':
        return `${val} px`;
      case 'rotJitter':
      case 'penSlant':
        return `${val}°`;
      case 'sizeJitter':
      case 'inkVariation':
      case 'inkSoftness':
      case 'strikeProb':
      case 'paperGrain':
      case 'photoLighting':
      case 'handShadow':
      case 'cameraNoise':
      case 'perspectiveStrength':
      case 'stampX':
      case 'stampY':
        return `${val}%`;
      default:
        return String(val);
    }
  }

  function syncControlsFromConfig() {
    const cfg = state.config;
    document.querySelectorAll('input[type="range"][data-key]').forEach((input) => {
      const key = input.dataset.key;
      if (cfg[key] !== undefined) {
        input.value = String(cfg[key]);
        const out = document.getElementById(`val-${key}`);
        if (out) out.textContent = formatSliderValue(key, cfg[key]);
      }
    });

    el.selectFont.value = cfg.fontId;
    el.inputInkColor.value = cfg.inkColor;
    el.checkIndent.checked = !!cfg.firstLineIndent;
    el.selectDpi.value = String(cfg.exportDpi);
    if (el.checkStampEnabled) el.checkStampEnabled.checked = !!cfg.stampEnabled;
    if (el.inputStampText) el.inputStampText.value = cfg.stampText || '';
    if (el.checkStampFirstOnly) el.checkStampFirstOnly.checked = !!cfg.stampFirstPageOnly;

    // Ink swatches
    el.inkSwatches.querySelectorAll('.ink-swatch').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.color.toLowerCase() === cfg.inkColor.toLowerCase());
    });

    // Strike style
    el.strikeStyleGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.strike === cfg.strikeStyle);
    });

    // Paper template cards (both Real Photo & Electronic groups)
    document.querySelectorAll('.paper-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.paper === cfg.paperType);
    });

    // Update unified export button label & draggable stamp handle
    updateExportButtonLabel();
    updateStampHandleOverlay();

    // Desk color dots
    document.querySelectorAll('.desk-dot').forEach((dot) => {
      dot.classList.toggle('active', dot.dataset.desk.toLowerCase() === (cfg.deskColor || '').toLowerCase());
    });

    // Preset cards
    el.presetGrid.querySelectorAll('.preset-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.preset === state.activePresetId);
    });
  }

  function populateStaticControls() {
    // Font select
    rebuildFontSelect();

    // Ink swatches
    el.inkSwatches.innerHTML = '';
    InkCraft.presets.INK_COLORS.forEach((ink) => {
      const btn = document.createElement('button');
      btn.className = 'ink-swatch';
      btn.style.background = ink.value;
      btn.title = ink.name;
      btn.dataset.color = ink.value;
      btn.addEventListener('click', () => {
        state.config.inkColor = ink.value;
        state.activePresetId = null;
        syncControlsFromConfig();
        scheduleRender();
      });
      el.inkSwatches.appendChild(btn);
    });

    // Paper templates split into Real Photo Papers vs Electronic Papers
    function renderPaperGroup(container, list) {
      container.innerHTML = '';
      list.forEach((tpl) => {
        const card = document.createElement('button');
        card.className = 'paper-card';
        card.dataset.paper = tpl.id;
        card.innerHTML = `<strong>${tpl.name}</strong><span>${tpl.desc}</span>`;
        card.addEventListener('click', () => {
          if (tpl.id === 'custom' && !state.customBgImage) {
            el.inputBg.click();
            return;
          }
          state.config.paperType = tpl.id;
          // Auto-snap default top-right stamp Y cleanly when switching between notebook photos & blank/electronic papers
          if (tpl.id === 'real-notebook') {
            if (Math.abs((state.config.stampY || 0) - 8.5) < 1 || Math.abs((state.config.stampY || 0) - 15.4) < 1) {
              state.config.stampX = 67.8;
              state.config.stampY = 23.3;
            }
          } else if (tpl.id === 'real-notebook-2') {
            if (Math.abs((state.config.stampY || 0) - 23.3) < 1 || Math.abs((state.config.stampY || 0) - 8.5) < 1) {
              state.config.stampX = 67.8;
              state.config.stampY = 15.4;
            }
          } else if (Math.abs((state.config.stampY || 0) - 23.3) < 1 || Math.abs((state.config.stampY || 0) - 15.4) < 1) {
            state.config.stampX = 68;
            state.config.stampY = 8.5;
          }
          state.activePresetId = null;
          syncControlsFromConfig();
          scheduleRender();
        });
        container.appendChild(card);
      });
    }
    renderPaperGroup(el.realPaperGrid, InkCraft.presets.REAL_PAPER_TEMPLATES);
    renderPaperGroup(el.electronicPaperGrid, InkCraft.presets.ELECTRONIC_PAPER_TEMPLATES);

    // One-click presets
    el.presetGrid.innerHTML = '';
    InkCraft.presets.PRESETS.forEach((preset) => {
      const card = document.createElement('button');
      card.className = 'preset-card';
      card.dataset.preset = preset.id;
      card.innerHTML = `<strong>${preset.name}</strong><span>${preset.desc}</span>`;
      card.addEventListener('click', async () => {
        Object.assign(state.config, preset.patch);
        state.activePresetId = preset.id;
        syncControlsFromConfig();
        await ensureFontAndRender();
        showToast(`已应用「${preset.name}」预设`);
      });
      el.presetGrid.appendChild(card);
    });
  }

  function rebuildFontSelect() {
    el.selectFont.innerHTML = '';
    if (state.customFonts.length > 0) {
      const customGroup = document.createElement('optgroup');
      customGroup.label = '已导入的自定义手写字体';
      state.customFonts.forEach((f) => {
        const opt = document.createElement('option');
        opt.value = f.id;
        opt.textContent = `★ ${f.name}`;
        customGroup.appendChild(opt);
      });
      el.selectFont.appendChild(customGroup);
    }

    const builtGroup = document.createElement('optgroup');
    builtGroup.label = '内置 / 系统手写字体';
    InkCraft.presets.BUILTIN_FONTS.forEach((f) => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = `[${f.badge}] ${f.name}`;
      builtGroup.appendChild(opt);
    });
    el.selectFont.appendChild(builtGroup);
    el.selectFont.value = state.config.fontId;

    // Render custom font chips
    el.customFontsList.innerHTML = '';
    state.customFonts.forEach((f) => {
      const chip = document.createElement('span');
      chip.className = 'font-chip';
      chip.innerHTML = `<span>${f.name}</span><button title="移除字体">&times;</button>`;
      chip.querySelector('button').addEventListener('click', () => {
        state.customFonts = state.customFonts.filter((x) => x.id !== f.id);
        if (state.config.fontId === f.id) {
          state.config.fontId = InkCraft.presets.BUILTIN_FONTS[0].id;
        }
        rebuildFontSelect();
        scheduleRender();
      });
      el.customFontsList.appendChild(chip);
    });
  }

  function updateCanvasZoom() {
    const vpW = Math.max(320, el.viewport.clientWidth - 56);
    const vpH = Math.max(400, el.viewport.clientHeight - 48);
    const dims = InkCraft.engine.getPageDimensions(state.config);
    const aspect = dims.width / dims.height;

    let displayW;
    if (state.zoomMode === 'fit') {
      const fitByH = vpH * aspect;
      displayW = Math.min(vpW, fitByH, 720);
    } else {
      displayW = Math.round(dims.width * Number(state.zoomMode));
    }
    el.paperFrame.style.width = `${Math.max(280, Math.round(displayW))}px`;
    updateStampHandleOverlay();
  }

  function updateStampHandleOverlay() {
    if (!el.stampDragHandle) return;
    const cfg = state.config;
    const visible =
      cfg.stampEnabled &&
      cfg.stampText &&
      cfg.stampText.trim().length > 0 &&
      (!cfg.stampFirstPageOnly || state.currentPage === 0);

    el.stampDragHandle.classList.toggle('hidden', !visible);
    if (!visible) return;

    const dims = InkCraft.engine.getPageDimensions(cfg);
    const lines = cfg.stampText.replace(/\r\n/g, '\n').split('\n');
    const maxLen = Math.max(4, ...lines.map((l) => l.length));
    const fs = cfg.stampFontSize || 19;
    const estW = Math.min(dims.width * 0.45, Math.max(fs * 4.2, maxLen * fs * 0.85));
    const estH = Math.max(fs * 1.45, lines.length * fs * 1.38 + fs * 0.35);

    const wPct = (estW / dims.width) * 100;
    const hPct = (estH / dims.height) * 100;
    const topPct = (cfg.stampY || 0) - ((fs * 0.95) / dims.height) * 100;

    el.stampDragHandle.style.left = `${Math.max(0, (cfg.stampX || 0) - 1)}%`;
    el.stampDragHandle.style.top = `${Math.max(0, topPct)}%`;
    el.stampDragHandle.style.width = `${Math.max(12, wPct + 2)}%`;
    el.stampDragHandle.style.height = `${Math.max(3.6, hPct)}%`;
  }

  function updateThumbnails() {
    const count = state.pages.length;
    if (count <= 1) {
      el.thumbStrip.classList.add('hidden');
      return;
    }
    el.thumbStrip.classList.remove('hidden');
    el.thumbStrip.innerHTML = '';

    // Cap live mini-thumbnails to first 24 pages for ultra-snappy UI
    const maxThumbs = Math.min(count, 24);
    for (let i = 0; i < maxThumbs; i++) {
      const item = document.createElement('button');
      item.className = 'thumb-item' + (i === state.currentPage ? ' active' : '');
      const mini = document.createElement('canvas');
      InkCraft.engine.renderPageToCanvas(
        mini,
        state.pages[i],
        i,
        state.config,
        state.customFonts,
        state.customBgImage,
        24 // Ultra-fast low-res thumbnail
      );
      const label = document.createElement('span');
      label.className = 'thumb-label';
      label.textContent = `P${i + 1}`;
      item.appendChild(mini);
      item.appendChild(label);
      item.addEventListener('click', () => {
        state.currentPage = i;
        renderCurrentPageOnly();
        highlightActiveThumb();
      });
      el.thumbStrip.appendChild(item);
    }
  }

  function highlightActiveThumb() {
    el.thumbStrip.querySelectorAll('.thumb-item').forEach((node, idx) => {
      node.classList.toggle('active', idx === state.currentPage);
    });
  }

  function updatePagerUI() {
    const total = Math.max(1, state.pages.length);
    if (state.currentPage >= total) state.currentPage = total - 1;
    if (state.currentPage < 0) state.currentPage = 0;

    el.pageIndicator.textContent = `第 ${state.currentPage + 1} / ${total} 页`;
    el.btnPrevPage.disabled = state.currentPage <= 0;
    el.btnNextPage.disabled = state.currentPage >= total - 1;

    const charCount = state.text.replace(/\s/g, '').length;
    el.statChars.textContent = `${charCount} 字`;
    el.statPages.textContent = `共 ${total} 页`;
    updateExportButtonLabel();
  }

  function updateExportButtonLabel() {
    if (!el.exportMainLabel) return;
    const isReal = InkCraft.presets.isRealPhotoPaper(state.config.paperType);
    const total = Math.max(1, state.pages.length);
    if (isReal) {
      el.exportMainLabel.textContent = total > 1 ? `导出 JPG（${total}页）` : '导出 JPG';
    } else {
      el.exportMainLabel.textContent = '导出 PDF';
    }
  }

  function renderCurrentPageOnly() {
    const t0 = performance.now();
    updatePagerUI();
    const pageData = state.pages[state.currentPage] || { lines: [] };
    // Preview at crisp 150 DPI for fast interactive feedback
    InkCraft.engine.renderPageToCanvas(
      el.previewCanvas,
      pageData,
      state.currentPage,
      state.config,
      state.customFonts,
      state.customBgImage,
      150
    );
    updateCanvasZoom();
    const ms = Math.round(performance.now() - t0);
    el.renderTime.textContent = `预览 150 DPI · ${ms}ms`;
  }

  function renderAll() {
    state.pages = InkCraft.engine.paginateText(state.text, state.config, state.customFonts);
    renderCurrentPageOnly();
    updateThumbnails();
  }

    const scheduleRender = InkCraft.utils.debounce(renderAll, 55);

  /**
   * Deterministically load ONLY the primary @font-face font (never passing fallback fonts
   * that could short-circuit document.fonts.load() before the target 6-15MB TTF finishes parsing!).
   */
  let fontSwitchSeq = 0;

  function getPrimaryFontName(fontId) {
    if (fontId && fontId.startsWith('custom:')) {
      const found = state.customFonts.find((f) => f.id === fontId);
      return found ? found.family : null;
    }
    const built = InkCraft.presets.BUILTIN_FONTS.find((f) => f.id === fontId);
    return built ? built.primary : null;
  }

  async function ensureFontLoaded(fontId) {
    if (!document.fonts) return;
    const primary = getPrimaryFontName(fontId);
    if (!primary) return;

    const cleanName = (str) => String(str || '').replace(/^["']|["']$/g, '').trim();
    const matchingFaces = Array.from(document.fonts).filter(
      (face) => cleanName(face.family) === primary
    );

    const needsLoad = matchingFaces.some((f) => f.status !== 'loaded');
    if (needsLoad && el.renderTime) {
      el.renderTime.textContent = '正在加载字体...';
    }

    try {
      if (matchingFaces.length > 0) {
        await Promise.all(matchingFaces.map((face) => face.load()));
      }
      // Also trigger via CSS Font Loading API with ONLY the primary family name
      await document.fonts.load(`26px "${primary}"`);
    } catch (_) {
      // Ignore load errors; fallback stack will still render gracefully
    }
  }

  async function ensureFontAndRender() {
    const token = ++fontSwitchSeq;
    await ensureFontLoaded(state.config.fontId);
    if (token !== fontSwitchSeq) return; // Superseded by a newer font selection
    // Ensure a frame tick so Chromium's 2D Canvas glyph cache sees the newly activated FontFace
    await new Promise((r) => requestAnimationFrame(r));
    if (token !== fontSwitchSeq) return;
    renderAll();
  }

  async function handleDocFile(file) {
    if (!file) return;
    try {
      const text = await InkCraft.docxParser.parseDocumentFile(file);
      if (!text) {
        showToast('文档内容为空，未提取到文字', true);
        return;
      }
      state.text = text;
      el.textarea.value = text;
      el.docFilename.textContent = `已导入：${file.name}`;
      state.currentPage = 0;
      renderAll();
      showToast(`已成功解析 ${file.name}（共 ${state.pages.length} 页）`);
    } catch (err) {
      showToast(err.message || '文档解析失败', true);
    }
  }

  async function handleFontUpload(file) {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const baseName = file.name.replace(/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/, '');
      const family = `CustomHand_${Date.now()}`;
      const face = new FontFace(family, buf);
      await face.load();
      document.fonts.add(face);

      const id = `custom:${family}`;
      state.customFonts.push({ id, name: baseName, family });
      state.config.fontId = id;
      rebuildFontSelect();
      renderAll();
      showToast(`自定义字体「${baseName}」已加载生效`);
    } catch (err) {
      showToast('字体加载失败，请确认是有效的 .ttf / .otf / .woff2 文件', true);
    }
  }

  function handleBgUpload(file) {
    if (!file) return;
    if (state.customBgUrl) URL.revokeObjectURL(state.customBgUrl);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.customBgImage = img;
      state.customBgUrl = url;
      state.config.paperType = 'custom';
      state.activePresetId = null;
      el.customBgThumb.src = url;
      el.customBgName.textContent = file.name;
      el.customBgPreview.classList.remove('hidden');
      syncControlsFromConfig();
      renderAll();
      showToast(`已载入自定义实拍纸张：${file.name}`);
    };
    img.onerror = () => {
      showToast('背景图片读取失败', true);
    };
    img.src = url;
  }

  function showExportModal(title, status, pct) {
    el.modalTitle.textContent = title;
    el.modalStatus.textContent = status;
    el.modalBar.style.width = `${Math.round(pct)}%`;
    el.exportModal.classList.remove('hidden');
  }

  function hideExportModal() {
    el.exportModal.classList.add('hidden');
  }

  function bindEvents() {
    // Textarea input
    el.textarea.value = state.text;
    el.textarea.addEventListener('input', () => {
      state.text = el.textarea.value;
      scheduleRender();
    });

    el.btnClearText.addEventListener('click', () => {
      state.text = '';
      el.textarea.value = '';
      el.docFilename.textContent = '本地直接解析，自动多页排版';
      state.currentPage = 0;
      renderAll();
    });

    // Sample buttons
    document.querySelectorAll('.pill-btn[data-sample]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const key = btn.dataset.sample;
        const sample = InkCraft.presets.SAMPLE_TEXTS[key];
        if (!sample) return;
        state.text = sample;
        el.textarea.value = sample;
        el.docFilename.textContent = '本地直接解析，自动多页排版';
        if (key === 'english') {
          state.config.fontId = 'en-hand';
          state.config.firstLineIndent = false;
          syncControlsFromConfig();
        }
        state.currentPage = 0;
        await ensureFontAndRender();
      });
    });

    // Document drag & drop + click
    el.docDropzone.addEventListener('click', () => el.inputDoc.click());
    el.docDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      el.docDropzone.classList.add('dragover');
    });
    el.docDropzone.addEventListener('dragleave', () => {
      el.docDropzone.classList.remove('dragover');
    });
    el.docDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      el.docDropzone.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files[0]) {
        handleDocFile(e.dataTransfer.files[0]);
      }
    });
    el.inputDoc.addEventListener('change', () => {
      if (el.inputDoc.files[0]) {
        handleDocFile(el.inputDoc.files[0]);
        el.inputDoc.value = '';
      }
    });

    // Inspector tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-pane').forEach((pane) => {
          pane.classList.toggle('active', pane.dataset.pane === tab);
        });
      });
    });

    // All range sliders
    document.querySelectorAll('input[type="range"][data-key]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.key;
        const val = parseFloat(input.value);
        state.config[key] = val;
        state.activePresetId = null;
        const out = document.getElementById(`val-${key}`);
        if (out) out.textContent = formatSliderValue(key, val);
        if (key === 'stampX' || key === 'stampY' || key === 'stampFontSize') {
          updateStampHandleOverlay();
        }
        el.presetGrid.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
        scheduleRender();
      });
    });

    // Font select & upload (deterministically load primary FontFace before canvas repaint)
    el.selectFont.addEventListener('change', async () => {
      state.config.fontId = el.selectFont.value;
      state.activePresetId = null;
      el.presetGrid.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
      if (state.config.fontId === 'en-hand' && /[\u4e00-\u9fff]/.test(state.text)) {
        showToast('提示：英文手写体仅对英文字母生效，可点击左侧「English」示例预览');
      }
      await ensureFontAndRender();
    });
    el.btnUploadFont.addEventListener('click', () => el.inputFont.click());
    el.inputFont.addEventListener('change', () => {
      if (el.inputFont.files[0]) {
        handleFontUpload(el.inputFont.files[0]);
        el.inputFont.value = '';
      }
    });

    // Custom ink color
    el.inputInkColor.addEventListener('input', () => {
      state.config.inkColor = el.inputInkColor.value;
      state.activePresetId = null;
      syncControlsFromConfig();
      scheduleRender();
    });

    // Startup Guide Modal (open on launch, dismiss via X / button / backdrop / Esc)
    function closeGuideModal() {
      if (el.guideModal) el.guideModal.classList.add('hidden');
    }
    function openGuideModal() {
      if (el.guideModal) el.guideModal.classList.remove('hidden');
    }
    if (el.btnCloseGuideX) el.btnCloseGuideX.addEventListener('click', closeGuideModal);
    if (el.btnCloseGuideOk) el.btnCloseGuideOk.addEventListener('click', closeGuideModal);
    if (el.btnOpenGuide) el.btnOpenGuide.addEventListener('click', openGuideModal);
    if (el.guideModal) {
      el.guideModal.addEventListener('click', (e) => {
        if (e.target === el.guideModal) closeGuideModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.guideModal && !el.guideModal.classList.contains('hidden')) {
        closeGuideModal();
      }
    });

    // Free Drag-to-Position for "姓名/日期等信息" directly on canvas
    if (el.stampDragHandle) {
      let dragging = false;
      let startClientX = 0;
      let startClientY = 0;
      let startStampX = 0;
      let startStampY = 0;

      el.stampDragHandle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragging = true;
        startClientX = e.clientX;
        startClientY = e.clientY;
        startStampX = state.config.stampX || 67.8;
        startStampY = state.config.stampY || 23.3;
        el.stampDragHandle.classList.add('dragging');
        el.stampDragHandle.setPointerCapture(e.pointerId);
      });

      el.stampDragHandle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const rect = el.paperFrame.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dxPct = ((e.clientX - startClientX) / rect.width) * 100;
        const dyPct = ((e.clientY - startClientY) / rect.height) * 100;
        state.config.stampX = Math.round(InkCraft.utils.clamp(startStampX + dxPct, 4, 92) * 2) / 2;
        state.config.stampY = Math.round(InkCraft.utils.clamp(startStampY + dyPct, 4, 95) * 2) / 2;

        // Live sync sliders & overlay handle + smooth re-render
        const sxInput = document.querySelector('input[data-key="stampX"]');
        const syInput = document.querySelector('input[data-key="stampY"]');
        if (sxInput) sxInput.value = String(state.config.stampX);
        if (syInput) syInput.value = String(state.config.stampY);
        const sxOut = document.getElementById('val-stampX');
        const syOut = document.getElementById('val-stampY');
        if (sxOut) sxOut.textContent = `${state.config.stampX}%`;
        if (syOut) syOut.textContent = `${state.config.stampY}%`;

        updateStampHandleOverlay();
        renderCurrentPageOnly();
      });

      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        el.stampDragHandle.classList.remove('dragging');
        if (e && e.pointerId !== undefined) {
          try {
            el.stampDragHandle.releasePointerCapture(e.pointerId);
          } catch (_) {}
        }
        updateThumbnails();
      };
      el.stampDragHandle.addEventListener('pointerup', endDrag);
      el.stampDragHandle.addEventListener('pointercancel', endDrag);
    }

    // First-line indent & Name/Date info controls
    el.checkIndent.addEventListener('change', () => {
      state.config.firstLineIndent = el.checkIndent.checked;
      scheduleRender();
    });
    if (el.checkStampEnabled) {
      el.checkStampEnabled.addEventListener('change', () => {
        state.config.stampEnabled = el.checkStampEnabled.checked;
        updateStampHandleOverlay();
        scheduleRender();
      });
    }
    if (el.inputStampText) {
      el.inputStampText.addEventListener('input', () => {
        state.config.stampText = el.inputStampText.value;
        updateStampHandleOverlay();
        scheduleRender();
      });
    }
    if (el.checkStampFirstOnly) {
      el.checkStampFirstOnly.addEventListener('change', () => {
        state.config.stampFirstPageOnly = el.checkStampFirstOnly.checked;
        updateStampHandleOverlay();
        scheduleRender();
      });
    }
    if (el.btnResetStamp) {
      el.btnResetStamp.addEventListener('click', () => {
        if (state.config.paperType === 'real-notebook') {
          state.config.stampX = 67.8;
          state.config.stampY = 23.3;
        } else if (state.config.paperType === 'real-notebook-2') {
          state.config.stampX = 67.8;
          state.config.stampY = 15.4;
        } else {
          state.config.stampX = 68;
          state.config.stampY = 8.5;
        }
        syncControlsFromConfig();
        renderAll();
        showToast('已恢复默认右上角位置');
      });
    }

    // Strike style buttons
    el.strikeStyleGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.config.strikeStyle = btn.dataset.strike;
        syncControlsFromConfig();
        scheduleRender();
      });
    });

    // Custom paper background
    el.btnUploadBg.addEventListener('click', () => el.inputBg.click());
    el.inputBg.addEventListener('change', () => {
      if (el.inputBg.files[0]) {
        handleBgUpload(el.inputBg.files[0]);
        el.inputBg.value = '';
      }
    });
    el.btnRemoveBg.addEventListener('click', () => {
      if (state.customBgUrl) URL.revokeObjectURL(state.customBgUrl);
      state.customBgImage = null;
      state.customBgUrl = null;
      el.customBgPreview.classList.add('hidden');
      if (state.config.paperType === 'custom') {
        state.config.paperType = 'lined-white';
      }
      syncControlsFromConfig();
      renderAll();
    });

    // Desk colors
    document.querySelectorAll('.desk-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        state.config.deskColor = dot.dataset.desk;
        syncControlsFromConfig();
        scheduleRender();
      });
    });

    // Pager & Zoom
    el.btnPrevPage.addEventListener('click', () => {
      if (state.currentPage > 0) {
        state.currentPage--;
        renderCurrentPageOnly();
        highlightActiveThumb();
      }
    });
    el.btnNextPage.addEventListener('click', () => {
      if (state.currentPage < state.pages.length - 1) {
        state.currentPage++;
        renderCurrentPageOnly();
        highlightActiveThumb();
      }
    });
    document.querySelectorAll('.zoom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.zoomMode = btn.dataset.zoom;
        document.querySelectorAll('.zoom-btn').forEach((b) => b.classList.toggle('active', b === btn));
        updateCanvasZoom();
      });
    });
    window.addEventListener('resize', InkCraft.utils.debounce(updateCanvasZoom, 80));

    // Re-seed & Reset
    el.btnReseed.addEventListener('click', () => {
      state.config.seed = Math.floor(Math.random() * 9999999) + 1;
      renderAll();
      showToast('已重新生成一版自然手写笔迹');
    });

    el.btnResetConfig.addEventListener('click', async () => {
      const keepFont = state.config.fontId;
      state.config = Object.assign({}, InkCraft.presets.DEFAULT_CONFIG, { fontId: keepFont });
      state.activePresetId = 'real-notebook-gel';
      syncControlsFromConfig();
      await ensureFontAndRender();
      showToast('已恢复默认参数');
    });

    // Export DPI
    el.selectDpi.addEventListener('change', () => {
      state.config.exportDpi = parseInt(el.selectDpi.value, 10) || 300;
    });

    // Unified Smart Export + Format Dropdown
    async function runExport(mode) {
      el.exportMenu.classList.add('hidden');
      el.btnExportToggle.setAttribute('aria-expanded', 'false');
      try {
        if (mode === 'jpg-current') {
          showExportModal('导出实拍 JPG', `正在以 ${state.config.exportDpi} DPI 渲染第 ${state.currentPage + 1} 页...`, 50);
          await new Promise((r) => setTimeout(r, 20));
          await InkCraft.exporter.exportSingleJpg(
            state.pages[state.currentPage] || { lines: [] },
            state.currentPage,
            state.config,
            state.customFonts,
            state.customBgImage
          );
          hideExportModal();
          showToast(`第 ${state.currentPage + 1} 页 JPG 已导出`);
        } else if (mode === 'jpg-all') {
          if (state.pages.length <= 1) {
            return runExport('jpg-current');
          }
          showExportModal('批量导出实拍 JPG', '正在准备渲染...', 5);
          await InkCraft.exporter.exportAllJpgZip(
            state.pages,
            state.config,
            state.customFonts,
            state.customBgImage,
            (done, total, msg) => {
              showExportModal('批量导出实拍 JPG', msg, Math.max(5, (done / Math.max(1, total)) * 100));
            }
          );
          hideExportModal();
          showToast(`已打包导出 ${state.pages.length} 页 JPG 图片`);
        } else if (mode === 'png-current') {
          showExportModal('导出无损 PNG', `正在以 ${state.config.exportDpi} DPI 渲染第 ${state.currentPage + 1} 页...`, 50);
          await new Promise((r) => setTimeout(r, 20));
          await InkCraft.exporter.exportSinglePng(
            state.pages[state.currentPage] || { lines: [] },
            state.currentPage,
            state.config,
            state.customFonts,
            state.customBgImage
          );
          hideExportModal();
          showToast(`第 ${state.currentPage + 1} 页 PNG 已导出`);
        } else if (mode === 'png-all') {
          showExportModal('批量打包多页 PNG', '正在准备渲染...', 5);
          await InkCraft.exporter.exportAllZip(
            state.pages,
            state.config,
            state.customFonts,
            state.customBgImage,
            (done, total, msg) => {
              showExportModal('批量打包多页 PNG', msg, Math.max(5, (done / Math.max(1, total)) * 100));
            }
          );
          hideExportModal();
          showToast(`已导出 ${state.pages.length} 页 PNG 压缩包`);
        } else if (mode === 'pdf-all') {
          showExportModal('生成打印级 PDF', '正在准备渲染...', 5);
          await InkCraft.exporter.exportAllPdf(
            state.pages,
            state.config,
            state.customFonts,
            state.customBgImage,
            (done, total, msg) => {
              showExportModal('生成打印级 PDF', msg, Math.max(5, (done / Math.max(1, total)) * 100));
            }
          );
          hideExportModal();
          showToast(`已导出 ${state.pages.length} 页打印级 PDF`);
        }
      } catch (err) {
        hideExportModal();
        showToast(err.message || '导出失败', true);
      }
    }

    el.btnExportMain.addEventListener('click', () => {
      const isReal = InkCraft.presets.isRealPhotoPaper(state.config.paperType);
      if (isReal) {
        runExport(state.pages.length > 1 ? 'jpg-all' : 'jpg-current');
      } else {
        runExport('pdf-all');
      }
    });

    el.btnExportToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = el.exportMenu.classList.contains('hidden');
      el.exportMenu.classList.toggle('hidden', !willOpen);
      el.btnExportToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    el.exportMenu.querySelectorAll('.menu-item[data-export]').forEach((item) => {
      item.addEventListener('click', () => runExport(item.dataset.export));
    });

    document.addEventListener('click', (e) => {
      if (el.splitExport && !el.splitExport.contains(e.target)) {
        el.exportMenu.classList.add('hidden');
        el.btnExportToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function init() {
    cacheDom();
    populateStaticControls();
    bindEvents();
    syncControlsFromConfig();

    // Load built-in real photo backgrounds (notebook + blank A4 paper)
    InkCraft.engine.loadBuiltinRealImages(() => {
      renderAll();
    });

    renderAll();

    // Load primary default font & Yozai fallback cleanly, and auto-repaint whenever any font finishes loading
    if (document.fonts) {
      document.fonts.addEventListener('loadingdone', () => {
        scheduleRender();
      });
      Promise.allSettled([
        ensureFontLoaded(state.config.fontId),
        ensureFontLoaded('yozai'),
      ]).then(() => {
        renderAll();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
