// Holiday Notice Kit - Core Engine (Browser & Node compatible)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HolidayNoticeEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'holiday_notice_brand_v1';
  const METRICS_KEY = 'holiday_notice_metrics_v1';

  const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

  const FORMATS = {
    detail: {
      key: 'detail',
      label: '상세페이지 PNG',
      sublabel: '860 × 1080',
      width: 860,
      height: 1080,
      ext: 'png',
    },
    insta_feed: {
      key: 'insta_feed',
      label: '인스타 피드 4:5',
      sublabel: '1080 × 1350',
      width: 1080,
      height: 1350,
      ext: 'png',
    },
    insta_story: {
      key: 'insta_story',
      label: '인스타 스토리 9:16',
      sublabel: '1080 × 1920',
      width: 1080,
      height: 1920,
      ext: 'png',
    },
    a4_print: {
      key: 'a4_print',
      label: '출입문 A4 인쇄 PDF',
      sublabel: '210 × 297mm (A4)',
      width: 1240,
      height: 1754,
      ext: 'pdf',
    },
  };

  const HOLIDAY_PRESETS = {
    newyear_2027: {
      key: 'newyear_2027',
      label: '2027 신정 연휴',
      badge: '2027 신정 휴무·배송 안내',
      title: '새해 복 많이 받으세요',
      orderCutoffDate: '2026-12-30',
      orderCutoffTime: '14:00',
      closedStart: '2027-01-01',
      closedEnd: '2027-01-01',
      resumeDate: '2027-01-04',
    },
    seollal_2027: {
      key: 'seollal_2027',
      label: '2027 설 연휴',
      badge: '2027 설 연휴 휴무·배송 안내',
      title: '풍요로운 설 명절 보내세요',
      orderCutoffDate: '2027-02-03',
      orderCutoffTime: '13:00',
      closedStart: '2027-02-06',
      closedEnd: '2027-02-09',
      resumeDate: '2027-02-10',
    },
  };

  const DESIGN_STYLES = {
    cafe: {
      key: 'cafe',
      label: '카페 · 감성',
      description: '미색 종이·명조 제목·가운데 정렬',
      accentColor: '#9D4835',
      bgTone: '#F4EFE5',
    },
    shop: {
      key: 'shop',
      label: '편집숍 · 모던',
      description: '딥네이비·골드·좌우 편집형',
      accentColor: '#F2C488',
      bgTone: '#182C39',
    },
    shipping: {
      key: 'shipping',
      label: '배송 · 안내형',
      description: '테라코타·일정 강조 블록',
      accentColor: '#B44224',
      bgTone: '#F8F3E8',
    },
  };

  const BUSINESS_PRESETS = {
    store: {
      key: 'store',
      label: '스마트스토어 · 택배',
      mode: 'shipping',
      designStyle: 'shipping',
      accentColor: '#B44224',
      bgTone: '#F8F3E8',
      defaultNote:
        '연휴 기간 중 접수된 주문과 문의는 영업 재개일부터 결제 순서대로 순차 발송 및 답변드립니다.',
      resumeLabel: '순차 발송 재개',
      cutoffLabel: '택배 마감',
      closedLabel: '휴무 기간',
    },
    cafe: {
      key: 'cafe',
      label: '카페 · 음식점 · 매장',
      mode: 'store',
      designStyle: 'cafe',
      accentColor: '#9D4835',
      bgTone: '#F4EFE5',
      defaultNote:
        '방문에 참고 부탁드리며, 연휴 이후 더욱 신선하고 정성스러운 메뉴로 찾아뵙겠습니다.',
      resumeLabel: '정상 영업 재개',
      cutoffLabel: '라스트오더 마감',
      closedLabel: '매장 휴무일',
    },
    clinic: {
      key: 'clinic',
      label: '병원 · 의원 · 약국',
      mode: 'store',
      designStyle: 'shipping',
      accentColor: '#0F766E',
      bgTone: '#F0FDFA',
      defaultNote:
        '정기 처방 및 예약 변경이 필요하신 환자분께서는 휴진 전 미리 내원 또는 전화 문의 부탁드립니다.',
      resumeLabel: '정상 진료 재개',
      cutoffLabel: '휴진 전 접수 마감',
      closedLabel: '휴진 기간',
    },
    academy: {
      key: 'academy',
      label: '학원 · 교습소 · 공방',
      mode: 'store',
      designStyle: 'shop',
      accentColor: '#F2C488',
      bgTone: '#182C39',
      defaultNote:
        '휴원 기간 중 상담 문의는 카카오톡 채널에 남겨주시면 개원일 오전에 순차 안내드리겠습니다.',
      resumeLabel: '정상 수업 재개',
      cutoffLabel: '사전 상담 마감',
      closedLabel: '휴원 기간',
    },
  };

  function parseYmd(ymd) {
    if (!ymd || typeof ymd !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      return null;
    }
    return { year, month, day, weekday: WEEKDAYS_KO[dt.getUTCDay()] };
  }

  function formatKoreanDate(ymd, includeYear) {
    const p = parseYmd(ymd);
    if (!p) return '';
    if (includeYear) {
      return `${p.year}년 ${p.month}월 ${p.day}일(${p.weekday})`;
    }
    return `${p.month}월 ${p.day}일(${p.weekday})`;
  }

  function formatKoreanTime(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return '';
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    if (!m) return hhmm.trim();
    const h = Number(m[1]);
    const min = Number(m[2]);
    const period = h < 12 ? '오전' : '오후';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return min === 0 ? `${period} ${h12}시` : `${period} ${h12}시 ${min}분`;
  }

  function formatDateRange(startYmd, endYmd) {
    const s = parseYmd(startYmd);
    const e = parseYmd(endYmd);
    if (!s && !e) return '일정 미정';
    if (s && (!e || startYmd === endYmd)) {
      return formatKoreanDate(startYmd, false);
    }
    if (!s && e) {
      return formatKoreanDate(endYmd, false);
    }
    const crossYear = s.year !== e.year;
    return `${formatKoreanDate(startYmd, crossYear)} ~ ${formatKoreanDate(endYmd, crossYear)}`;
  }

  function parseHexColor(hex) {
    if (typeof hex !== 'string') return null;
    const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
    if (!m) return null;
    const v = parseInt(m[1], 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }

  function relativeLuminance(hex) {
    const rgb = parseHexColor(hex);
    if (!rgb) return null;
    const toLinear = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
  }

  function getContrastRatio(hex1, hex2) {
    const l1 = relativeLuminance(hex1);
    const l2 = relativeLuminance(hex2);
    if (l1 === null || l2 === null) return null;
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function buildDefaultState() {
    const holiday = HOLIDAY_PRESETS.seollal_2027;
    const biz = BUSINESS_PRESETS.store;
    return {
      businessType: biz.key,
      designStyle: biz.designStyle || 'shipping',
      holidayPreset: holiday.key,
      brandName: '온기상점',
      contactInfo: '',
      accentColor: biz.accentColor,
      bgTone: biz.bgTone,
      badgeText: holiday.badge,
      headline: holiday.title,
      showCutoff: true,
      orderCutoffDate: holiday.orderCutoffDate,
      orderCutoffTime: holiday.orderCutoffTime,
      closedStart: holiday.closedStart,
      closedEnd: holiday.closedEnd,
      resumeDate: holiday.resumeDate,
      noteText: biz.defaultNote,
    };
  }

  /**
   * Validates chronological order of cutoff, closedStart, closedEnd, and resumeDate.
   * Returns an array of { code, message } warnings (empty when valid).
   * @param {object} state
   * @returns {Array<{code: string, message: string}>}
   */
  function validateSchedule(state) {
    const warnings = [];
    if (!state || typeof state !== 'object') return warnings;

    const cutoff = state.showCutoff && parseYmd(state.orderCutoffDate) ? state.orderCutoffDate.trim() : null;
    const start = parseYmd(state.closedStart) ? state.closedStart.trim() : null;
    const end = parseYmd(state.closedEnd) ? state.closedEnd.trim() : null;
    const resume = parseYmd(state.resumeDate) ? state.resumeDate.trim() : null;

    if (start && end && end < start) {
      warnings.push({
        code: 'closed_range_reversed',
        message: '휴무 종료일이 휴무 시작일보다 빠릅니다.',
      });
    }
    if (cutoff && start && cutoff > start) {
      warnings.push({
        code: 'cutoff_after_closed_start',
        message: '마감 날짜가 휴무 시작일보다 늦습니다.',
      });
    }
    if (cutoff && resume && cutoff > resume) {
      warnings.push({
        code: 'cutoff_after_resume',
        message: '마감 날짜가 영업·발송 재개일보다 늦습니다.',
      });
    }
    const closedRefEnd = end || start;
    if (closedRefEnd && resume && resume <= closedRefEnd) {
      warnings.push({
        code: 'resume_not_after_closed',
        message: '영업·발송 재개일이 휴무 종료일과 같거나 빠릅니다.',
      });
    }
    return warnings;
  }

  /**
   * Builds a strictly non-PII anonymous analytics payload for gtag/dataLayer/beacon.
   */
  function buildAnonymousAnalyticsPayload(eventName, state, detail) {
    const extra = detail && typeof detail === 'object' ? detail : {};
    const payload = {
      event_name: String(eventName || 'unknown'),
      business_type: state && state.businessType ? state.businessType : 'unknown',
      design_style: state && state.designStyle ? state.designStyle : 'shipping',
      holiday_preset: state && state.holidayPreset ? state.holidayPreset : 'custom',
      has_cutoff: Boolean(state && state.showCutoff),
      has_contact: Boolean(state && typeof state.contactInfo === 'string' && state.contactInfo.trim()),
    };
    if (typeof extra.format === 'string') payload.format = extra.format;
    if (typeof extra.ext === 'string') payload.ext = extra.ext;
    if (typeof extra.target === 'string') payload.target = extra.target;
    if (typeof extra.overrideWarning === 'boolean') payload.override_warning = extra.overrideWarning;
    return payload;
  }

  /**
   * Korean word-boundary aware line wrapper (keep-all behavior with safe char-split fallback).
   * @param {string} text
   * @param {number} maxWidth
   * @param {(str: string) => number} measureFn
   * @param {number} [maxLines]
   * @returns {string[]}
   */
  function wrapKoreanLines(text, maxWidth, measureFn, maxLines) {
    if (!text) return [];
    const paragraphs = String(text).replace(/\r\n/g, '\n').split('\n');
    const lines = [];

    const splitLongToken = (token) => {
      const parts = [];
      let current = '';
      for (const ch of Array.from(token)) {
        const next = current + ch;
        if (current && measureFn(next) > maxWidth) {
          parts.push(current);
          current = ch;
        } else {
          current = next;
        }
      }
      if (current) parts.push(current);
      return parts;
    };

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        if (lines.length > 0) lines.push('');
        continue;
      }
      const words = trimmed.split(/\s+/);
      let currentLine = '';

      for (const word of words) {
        if (!currentLine) {
          if (measureFn(word) <= maxWidth) {
            currentLine = word;
          } else {
            const chunks = splitLongToken(word);
            for (let i = 0; i < chunks.length - 1; i++) {
              lines.push(chunks[i]);
            }
            currentLine = chunks[chunks.length - 1] || '';
          }
          continue;
        }

        const candidate = `${currentLine} ${word}`;
        if (measureFn(candidate) <= maxWidth) {
          currentLine = candidate;
        } else {
          lines.push(currentLine);
          if (measureFn(word) <= maxWidth) {
            currentLine = word;
          } else {
            const chunks = splitLongToken(word);
            for (let i = 0; i < chunks.length - 1; i++) {
              lines.push(chunks[i]);
            }
            currentLine = chunks[chunks.length - 1] || '';
          }
        }
      }
      if (currentLine) lines.push(currentLine);
    }

    if (maxLines && lines.length > maxLines) {
      const sliced = lines.slice(0, maxLines);
      let last = sliced[maxLines - 1];
      while (last.length > 1 && measureFn(last + '…') > maxWidth) {
        last = last.slice(0, -1);
      }
      sliced[maxLines - 1] = last.replace(/\s+$/, '') + '…';
      return sliced;
    }

    return lines;
  }

  function generateNoticeTexts(state) {
    const biz = BUSINESS_PRESETS[state.businessType] || BUSINESS_PRESETS.store;
    const brand = (state.brandName || '저희 매장').trim();
    const closedRange = formatDateRange(state.closedStart, state.closedEnd);
    const resumeStr = formatKoreanDate(state.resumeDate, false) || '추후 공지';
    const cutoffStr = state.showCutoff
      ? `${formatKoreanDate(state.orderCutoffDate, false)} ${formatKoreanTime(state.orderCutoffTime)} 결제건까지`
      : '';
    const contact = (state.contactInfo || '').trim();
    const note = (state.noteText || '').trim();

    const storeLines = [
      `[${brand}] ${state.badgeText || '연휴 휴무 및 배송 안내'}`,
      '',
      `안녕하세요, ${brand}입니다.`,
      `${state.headline || '행복한 연휴 보내세요.'}`,
      '',
    ];
    if (state.showCutoff && cutoffStr.trim()) {
      storeLines.push(`- ${biz.cutoffLabel}: ${cutoffStr}`);
    }
    storeLines.push(`- ${biz.closedLabel}: ${closedRange}`);
    storeLines.push(`- ${biz.resumeLabel}: ${resumeStr}`);
    if (note) {
      storeLines.push('', note);
    }
    if (contact) {
      storeLines.push('', `문의: ${contact}`);
    }

    const instaLines = [
      `${state.badgeText || '연휴 휴무 안내'}`,
      '',
      `${brand} 이용에 참고 부탁드립니다.`,
      state.showCutoff && cutoffStr.trim() ? `${biz.cutoffLabel}: ${cutoffStr}` : null,
      `${biz.closedLabel}: ${closedRange}`,
      `${biz.resumeLabel}: ${resumeStr}`,
      '',
      note || null,
      contact ? `문의: ${contact}` : null,
      '',
      `#${brand.replace(/\s+/g, '')} #휴무안내 #연휴공지 #배송안내`,
    ].filter((v) => v !== null);

    const shortParts = [
      `[${brand}] ${state.badgeText || '휴무 안내'}`,
      state.showCutoff && cutoffStr.trim() ? `${biz.cutoffLabel} ${cutoffStr}` : null,
      `${biz.closedLabel} ${closedRange}`,
      `${biz.resumeLabel} ${resumeStr}`,
      contact ? `문의 ${contact}` : null,
    ].filter(Boolean);

    return {
      storeNotice: storeLines.join('\n'),
      instaCaption: instaLines.join('\n'),
      shortSms: shortParts.join(' / '),
    };
  }

  /**
   * Pure JS PDF 1.4 generator embedding a single JPEG image on an A4 page (595.28 x 841.89 pt).
   * Zero external dependencies; works completely offline in browser or Node.
   * @param {Uint8Array} jpegBytes
   * @param {number} imgWidth
   * @param {number} imgHeight
   * @returns {Uint8Array}
   */
  function buildSingleImagePdf(jpegBytes, imgWidth, imgHeight) {
    if (!(jpegBytes instanceof Uint8Array) || jpegBytes.length < 4) {
      throw new Error('Invalid JPEG byte array');
    }
    const pageW = 595.28;
    const pageH = 841.89;
    const encoder = new TextEncoder();

    const chunks = [];
    const offsets = [0];
    let byteLen = 0;

    const pushStr = (str) => {
      const bytes = encoder.encode(str);
      chunks.push(bytes);
      byteLen += bytes.length;
    };
    const pushBytes = (bytes) => {
      chunks.push(bytes);
      byteLen += bytes.length;
    };

    pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    // 1: Catalog
    offsets.push(byteLen);
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    offsets.push(byteLen);
    pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    // 3: Page (A4)
    offsets.push(byteLen);
    pushStr(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );

    // 4: Image XObject (DCTDecode JPEG)
    offsets.push(byteLen);
    pushStr(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // 5: Content stream drawing image full-bleed on A4
    const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    offsets.push(byteLen);
    pushStr(
      `5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`
    );
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');

    // Cross-reference table
    const xrefOffset = byteLen;
    pushStr(`xref\n0 ${offsets.length}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i < offsets.length; i++) {
      pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }

    pushStr(
      `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    );

    const out = new Uint8Array(byteLen);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.length;
    }
    return out;
  }

  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    if (typeof atob === 'function') {
      const bin = atob(base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }

  function extractBrandProfile(state) {
    return {
      businessType: state.businessType,
      designStyle: state.designStyle || 'shipping',
      brandName: state.brandName,
      contactInfo: state.contactInfo,
      accentColor: state.accentColor,
      bgTone: state.bgTone,
    };
  }

  return {
    STORAGE_KEY,
    METRICS_KEY,
    FORMATS,
    DESIGN_STYLES,
    HOLIDAY_PRESETS,
    BUSINESS_PRESETS,
    parseYmd,
    formatKoreanDate,
    formatKoreanTime,
    formatDateRange,
    parseHexColor,
    relativeLuminance,
    getContrastRatio,
    buildDefaultState,
    validateSchedule,
    buildAnonymousAnalyticsPayload,
    wrapKoreanLines,
    generateNoticeTexts,
    buildSingleImagePdf,
    dataUrlToUint8Array,
    extractBrandProfile,
  };
});
