(function (global) {
  'use strict';

  const InkCraft = (global.InkCraft = global.InkCraft || {});

  /**
   * Build a standard uncompressed PKZIP (STORE method 0) Blob from an array of
   * { name: string, data: Uint8Array }.
   * Ideal for already-compressed PNG images: super fast and zero external dependencies.
   */
  function buildZipBlob(files) {
    const { crc32 } = InkCraft.utils;
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    const now = new Date();
    const dosTime =
      ((now.getHours() & 0x1f) << 11) |
      ((now.getMinutes() & 0x3f) << 5) |
      ((now.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
      (((now.getMonth() + 1) & 0x0f) << 5) |
      (now.getDate() & 0x1f);

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const data = file.data;
      const crc = crc32(data);
      const size = data.length;

      // Local File Header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, data);

      // Central Directory Header (46 bytes + name)
      const cdHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true); // version made by
      cv.setUint16(6, 20, true); // version needed
      cv.setUint16(8, 0x0800, true); // UTF-8 flag
      cv.setUint16(10, 0, true); // STORE
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cdHeader.set(nameBytes, 46);

      centralParts.push(cdHeader);
      offset += localHeader.length + size;
    }

    const cdStart = offset;
    let cdSize = 0;
    for (const part of centralParts) cdSize += part.length;

    // End of Central Directory (22 bytes)
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, cdStart, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], {
      type: 'application/zip',
    });
  }

  /**
   * Build a standard print-ready A4 PDF 1.4 Blob directly from an array of
   * { width: number, height: number, jpegBytes: Uint8Array }.
   */
  function buildA4PdfBlob(pages) {
    const encoder = new TextEncoder();
    const chunks = [];
    let byteOffset = 0;
    const offsets = [0]; // 1-indexed PDF objects

    function pushStr(str) {
      const b = encoder.encode(str);
      chunks.push(b);
      byteOffset += b.length;
    }

    function pushBytes(bytes) {
      chunks.push(bytes);
      byteOffset += bytes.length;
    }

    function beginObj(id) {
      offsets[id] = byteOffset;
      pushStr(`${id} 0 obj\n`);
    }

    function endObj() {
      pushStr('\nendobj\n');
    }

    // Standard PDF 1.4 header + binary comment
    pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    // Object numbering:
    // 1 = Catalog
    // 2 = Pages
    // For each page i (0..N-1):
    //   imgId     = 3 + i * 3
    //   contentId = 4 + i * 3
    //   pageId    = 5 + i * 3
    const pageIds = [];
    for (let i = 0; i < pages.length; i++) {
      pageIds.push(5 + i * 3);
    }

    // 1: Catalog
    beginObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>');
    endObj();

    // 2: Pages
    beginObj(2);
    pushStr(
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
    );
    endObj();

    // Match exact page aspect ratio at A4 width (595.28 pt) so neither A4 nor 3:4 real photos stretch
    const PDF_W = 595.28;

    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const imgId = 3 + i * 3;
      const contentId = 4 + i * 3;
      const pageId = 5 + i * 3;
      const pdfH = PDF_W * (pg.height / Math.max(1, pg.width));

      // Image XObject
      beginObj(imgId);
      pushStr(
        `<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`
      );
      pushBytes(pg.jpegBytes);
      pushStr('\nendstream');
      endObj();

      // Page Content Stream
      const drawCmd = `q\n${PDF_W.toFixed(2)} 0 0 ${pdfH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
      const drawBytes = encoder.encode(drawCmd);
      beginObj(contentId);
      pushStr(`<< /Length ${drawBytes.length} >>\nstream\n`);
      pushBytes(drawBytes);
      pushStr('endstream');
      endObj();

      // Page Object
      beginObj(pageId);
      pushStr(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W.toFixed(2)} ${pdfH.toFixed(2)}] ` +
          `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      endObj();
    }

    // Cross-reference table
    const xrefOffset = byteOffset;
    const totalObjs = 2 + pages.length * 3 + 1;
    pushStr(`xref\n0 ${totalObjs}\n`);
    pushStr('0000000000 65535 f \n');
    for (let id = 1; id < totalObjs; id++) {
      const offStr = String(offsets[id]).padStart(10, '0');
      pushStr(`${offStr} 00000 n \n`);
    }

    pushStr(
      `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    );

    return new Blob(chunks, { type: 'application/pdf' });
  }

  /**
   * Render single or multi-page offscreen at target DPI and export as JPG, PNG, ZIP, or PDF.
   */
  async function exportSingleJpg(pageData, pageIndex, config, customFonts, customBgImage) {
    const offscreen = document.createElement('canvas');
    InkCraft.engine.renderPageToCanvas(
      offscreen,
      pageData,
      pageIndex,
      config,
      customFonts,
      customBgImage,
      config.exportDpi || 300
    );
    const blob = await InkCraft.utils.canvasToBlob(offscreen, 'image/jpeg', 0.94);
    const padNum = String(pageIndex + 1).padStart(2, '0');
    InkCraft.utils.triggerDownload(blob, `手写稿_第${padNum}页_${config.exportDpi}dpi.jpg`);
  }

  async function exportAllJpgZip(pages, config, customFonts, customBgImage, onProgress) {
    const files = [];
    const offscreen = document.createElement('canvas');
    const dpi = config.exportDpi || 300;

    for (let i = 0; i < pages.length; i++) {
      if (onProgress) onProgress(i, pages.length, `正在渲染第 ${i + 1} / ${pages.length} 页 JPG (${dpi} DPI)...`);
      await new Promise((r) => setTimeout(r, 15));

      InkCraft.engine.renderPageToCanvas(
        offscreen,
        pages[i],
        i,
        config,
        customFonts,
        customBgImage,
        dpi
      );
      const blob = await InkCraft.utils.canvasToBlob(offscreen, 'image/jpeg', 0.94);
      const buf = new Uint8Array(await blob.arrayBuffer());
      const padNum = String(i + 1).padStart(2, '0');
      files.push({
        name: `手写稿_第${padNum}页.jpg`,
        data: buf,
      });
    }

    if (onProgress) onProgress(pages.length, pages.length, '正在打包 JPG 压缩包...');
    await new Promise((r) => setTimeout(r, 15));

    const zipBlob = buildZipBlob(files);
    InkCraft.utils.triggerDownload(zipBlob, `墨迹工坊_实拍JPG_${pages.length}页_${dpi}dpi.zip`);
  }

  async function exportSinglePng(pageData, pageIndex, config, customFonts, customBgImage) {
    const offscreen = document.createElement('canvas');
    InkCraft.engine.renderPageToCanvas(
      offscreen,
      pageData,
      pageIndex,
      config,
      customFonts,
      customBgImage,
      config.exportDpi || 300
    );
    const blob = await InkCraft.utils.canvasToBlob(offscreen, 'image/png');
    const padNum = String(pageIndex + 1).padStart(2, '0');
    InkCraft.utils.triggerDownload(blob, `手写稿_第${padNum}页_${config.exportDpi}dpi.png`);
  }

  async function exportAllZip(pages, config, customFonts, customBgImage, onProgress) {
    const files = [];
    const offscreen = document.createElement('canvas');
    const dpi = config.exportDpi || 300;

    for (let i = 0; i < pages.length; i++) {
      if (onProgress) onProgress(i, pages.length, `正在渲染第 ${i + 1} / ${pages.length} 页 (${dpi} DPI)...`);
      await new Promise((r) => setTimeout(r, 15));

      InkCraft.engine.renderPageToCanvas(
        offscreen,
        pages[i],
        i,
        config,
        customFonts,
        customBgImage,
        dpi
      );
      const blob = await InkCraft.utils.canvasToBlob(offscreen, 'image/png');
      const buf = new Uint8Array(await blob.arrayBuffer());
      const padNum = String(i + 1).padStart(2, '0');
      files.push({
        name: `手写稿_第${padNum}页.png`,
        data: buf,
      });
    }

    if (onProgress) onProgress(pages.length, pages.length, '正在打包 ZIP 文件...');
    await new Promise((r) => setTimeout(r, 15));

    const zipBlob = buildZipBlob(files);
    InkCraft.utils.triggerDownload(zipBlob, `墨迹工坊_手写稿_${pages.length}页_${dpi}dpi.zip`);
  }

  async function exportAllPdf(pages, config, customFonts, customBgImage, onProgress) {
    const jpegPages = [];
    const offscreen = document.createElement('canvas');
    const dpi = config.exportDpi || 300;

    for (let i = 0; i < pages.length; i++) {
      if (onProgress) onProgress(i, pages.length, `正在生成 PDF 第 ${i + 1} / ${pages.length} 页 (${dpi} DPI)...`);
      await new Promise((r) => setTimeout(r, 15));

      InkCraft.engine.renderPageToCanvas(
        offscreen,
        pages[i],
        i,
        config,
        customFonts,
        customBgImage,
        dpi
      );
      const dataUrl = offscreen.toDataURL('image/jpeg', 0.93);
      jpegPages.push({
        width: offscreen.width,
        height: offscreen.height,
        jpegBytes: InkCraft.utils.dataUrlToUint8Array(dataUrl),
      });
    }

    if (onProgress) onProgress(pages.length, pages.length, '正在封装 A4 打印级 PDF...');
    await new Promise((r) => setTimeout(r, 15));

    const pdfBlob = buildA4PdfBlob(jpegPages);
    InkCraft.utils.triggerDownload(pdfBlob, `墨迹工坊_打印稿_${pages.length}页_${dpi}dpi.pdf`);
  }

  InkCraft.exporter = {
    exportSingleJpg,
    exportAllJpgZip,
    exportSinglePng,
    exportAllZip,
    exportAllPdf,
    buildZipBlob,
    buildA4PdfBlob,
  };
})(window);
