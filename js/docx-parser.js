(function (global) {
  'use strict';

  const InkCraft = (global.InkCraft = global.InkCraft || {});

  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('当前浏览器版本不支持原生解压，请使用最新版 Chrome / Edge / Firefox。');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(out);
  }

  /**
   * Extract a named file from a ZIP ArrayBuffer using the Central Directory.
   */
  async function extractZipEntry(arrayBuffer, targetPath) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const len = bytes.length;

    // Locate End of Central Directory (EOCD) signature 0x06054b50
    let eocdOffset = -1;
    const minSearch = Math.max(0, len - 65557);
    for (let i = len - 22; i >= minSearch; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) {
      throw new Error('文件不是有效的 .docx（ZIP）格式');
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const decoder = new TextDecoder('utf-8');

    let ptr = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const compressionMethod = view.getUint16(ptr + 10, true);
      const compressedSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOffset = view.getUint32(ptr + 42, true);

      const entryName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      if (entryName === targetPath) {
        if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
          throw new Error('损坏的 .docx 本地文件头');
        }
        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const payload = bytes.subarray(dataStart, dataStart + compressedSize);

        if (compressionMethod === 0) {
          return payload;
        } else if (compressionMethod === 8) {
          return await inflateRaw(payload);
        } else {
          throw new Error(`不支持的压缩方式: ${compressionMethod}`);
        }
      }

      ptr += 46 + nameLen + extraLen + commentLen;
    }

    throw new Error(`未在 .docx 中找到 ${targetPath}`);
  }

  /**
   * Parse Word word/document.xml into clean plain text preserving paragraphs and line breaks.
   */
  function parseWordXmlToText(xmlString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    const parseErr = doc.getElementsByTagName('parsererror');
    if (parseErr && parseErr.length > 0) {
      throw new Error('Word XML 内容解析失败');
    }

    const paragraphs = [];
    const pNodes = doc.getElementsByTagNameNS('*', 'p');

    for (let i = 0; i < pNodes.length; i++) {
      const p = pNodes[i];
      let line = '';
      const walk = (node) => {
        if (!node || !node.childNodes) return;
        for (let j = 0; j < node.childNodes.length; j++) {
          const child = node.childNodes[j];
          const local = child.localName || '';
          if (local === 't') {
            line += child.textContent || '';
          } else if (local === 'br' || local === 'cr') {
            line += '\n';
          } else if (local === 'tab') {
            line += '    ';
          } else if (local !== 'pPr' && local !== 'rPr' && local !== 'del') {
            walk(child);
          }
        }
      };
      walk(p);
      paragraphs.push(line.replace(/\u00a0/g, ' '));
    }

    // Collapse excessive consecutive blank lines while preserving intentional paragraph spacing
    return paragraphs.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  async function parseTextFile(file) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    // Fallback to GBK for common Windows ANSI Chinese .txt files
    if (text.includes('\uFFFD')) {
      try {
        text = new TextDecoder('gbk').decode(buf);
      } catch (_) {
        // Keep UTF-8 text if GBK is unavailable
      }
    }
    return text.replace(/^\uFEFF/, '').trim();
  }

  async function parseDocxFile(file) {
    const buf = await file.arrayBuffer();
    const xmlBytes = await extractZipEntry(buf, 'word/document.xml');
    const xmlStr = new TextDecoder('utf-8').decode(xmlBytes);
    return parseWordXmlToText(xmlStr);
  }

  async function parseDocumentFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.docx')) {
      return await parseDocxFile(file);
    }
    if (name.endsWith('.doc')) {
      throw new Error(
        '旧版二进制 .doc 格式无法在纯浏览器本地解析，请在 Word / WPS 中“另存为 .docx”后再上传。'
      );
    }
    if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) {
      return await parseTextFile(file);
    }
    throw new Error('暂仅支持 .docx、.txt、.md 格式文档。');
  }

  InkCraft.docxParser = {
    parseDocumentFile,
  };
})(window);
