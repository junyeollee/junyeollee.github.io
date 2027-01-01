/* Editorial canvas renderer integrated from drafts/holiday-notice-v2-design/design.js.
 * Offline-safe (no network font requests), cross-platform macOS/Windows/mobile Korean fallbacks,
 * brand palette customization with WCAG 2.1 contrast evaluation, and strict overflow/overlap checks.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./notice-engine.js'));
  } else {
    root.HolidayEditorial = factory(root.HolidayNoticeEngine);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E) {
  'use strict';

  const SANS =
    '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","맑은 고딕","Noto Sans KR","NanumGothic",system-ui,-apple-system,sans-serif';
  const SERIF =
    '"AppleMyungjo","Noto Serif KR","Batang","바탕","NanumMyeongjo",Georgia,serif';

  const palettes = {
    cafe: {
      paper: '#F4EFE5',
      ink: '#49382D',
      accent: '#9D4835',
      rule: '#B9A89A',
      cardBg: '#EAE1D2',
      heading: SERIF,
    },
    shop: {
      paper: '#182C39',
      ink: '#F3F1E9',
      accent: '#F2C488',
      rule: '#65727A',
      cardBg: '#233B4B',
      heading: SANS,
    },
    shipping: {
      paper: '#F8F3E8',
      ink: '#242B25',
      accent: '#B44224',
      rule: '#D3C9B8',
      cardBg: '#EAE1D2',
      heading: SANS,
    },
  };

  function isValidHex(v) {
    return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());
  }

  function resolvePalette(state, styleKey) {
    const key = palettes[styleKey] ? styleKey : 'shipping';
    const base = palettes[key];
    const paper = state && isValidHex(state.bgTone) ? state.bgTone.trim().toUpperCase() : base.paper;
    const accent = state && isValidHex(state.accentColor) ? state.accentColor.trim().toUpperCase() : base.accent;

    const samePaper = paper === base.paper.toUpperCase();
    const paperLum = E.relativeLuminance(paper);
    const isDarkPaper = paperLum !== null && paperLum < 0.25;

    const ink = samePaper ? base.ink : isDarkPaper ? '#F3F1E9' : '#242B25';
    const rule = samePaper ? base.rule : isDarkPaper ? '#65727A' : '#C8BEB0';
    let cardBg = base.cardBg;
    if (!samePaper) {
      cardBg = isDarkPaper ? '#243847' : '#EAE1D2';
    }

    const accentLum = E.relativeLuminance(accent);
    const accentText = accentLum !== null && accentLum < 0.35 ? '#FFF9EC' : '#1E293B';

    return {
      paper,
      ink,
      accent,
      rule,
      cardBg,
      accentText,
      heading: base.heading,
    };
  }

  function evaluateContrast(state, styleKey) {
    const key = palettes[styleKey] ? styleKey : (state && state.designStyle) || 'shipping';
    const p = resolvePalette(state, key);
    const checks = [
      {
        id: 'ink_on_paper',
        label: '본문 글자 / 배경',
        fg: p.ink,
        bg: p.paper,
        ratio: E.getContrastRatio(p.ink, p.paper),
      },
      {
        id: 'accent_on_paper',
        label: '포인트 색상 / 배경',
        fg: p.accent,
        bg: p.paper,
        ratio: E.getContrastRatio(p.accent, p.paper),
      },
    ];
    if (key === 'shipping') {
      checks.push({
        id: 'highlight_text_on_accent',
        label: '휴무 강조 블록 글자 / 포인트 배경',
        fg: p.accentText,
        bg: p.accent,
        ratio: E.getContrastRatio(p.accentText, p.accent),
      });
      checks.push({
        id: 'ink_on_card',
        label: '일정 카드 글자 / 카드 배경',
        fg: p.ink,
        bg: p.cardBg,
        ratio: E.getContrastRatio(p.ink, p.cardBg),
      });
    }
    const warnings = checks.filter((item) => item.ratio !== null && item.ratio < 4.5);
    return {
      ok: warnings.length === 0,
      minRatio: Math.min(...checks.map((c) => (c.ratio === null ? 21 : c.ratio))),
      checks,
      warnings,
      palette: p,
    };
  }

  function draw(canvas, state, format, style) {
    const formatKey = E.FORMATS[format] ? format : 'insta_feed';
    const styleKey = palettes[style] ? style : (state && palettes[state.designStyle] ? state.designStyle : 'shipping');
    const fmt = E.FORMATS[formatKey];
    const W = fmt.width;
    const H = fmt.height;
    const p = resolvePalette(state, styleKey);

    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d');
    c.fillStyle = p.paper;
    c.fillRect(0, 0, W, H);

    const top = formatKey === 'insta_story' ? 260 : 0;
    const bottom = formatKey === 'insta_story' ? 340 : 0;
    const sc = Math.min(W / 1080, (H - top - bottom) / 1350);
    c.save();
    c.translate((W - 1080 * sc) / 2, top + (H - top - bottom - 1350 * sc) / 2);
    c.scale(sc, sc);
    c.textBaseline = 'top';

    const boxes = [];

    function line(x, y, X, Y, color, w) {
      c.beginPath();
      c.strokeStyle = color || p.rule;
      c.lineWidth = w || 2;
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    }

    function shape(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }

    function font(size, weight, family) {
      c.font = (weight || 500) + ' ' + size + 'px ' + (family || SANS);
    }

    // Character wrapping preserves every grapheme (never ellipsis), preferring whitespace boundaries.
    function wrap(s, max) {
      const out = [];
      for (const part of String(s).replace(/\r\n/g, '\n').split(/\n/)) {
        let acc = '';
        for (const token of part.split(/(\s+)/)) {
          if (!token) continue;
          if (c.measureText(acc + token).width <= max) {
            acc += token;
            continue;
          }
          if (acc.trim()) {
            out.push(acc.trimEnd());
            acc = '';
          }
          if (!token.trim()) continue;
          for (const ch of Array.from(token)) {
            if (acc && c.measureText(acc + ch).width > max) {
              out.push(acc);
              acc = '';
            }
            acc += ch;
          }
        }
        out.push(acc.trimEnd());
      }
      return out;
    }

    function block(s, x, y, w, h, opt) {
      const o = opt || {};
      const max = o.max !== undefined ? o.max : 40;
      const min = o.min !== undefined ? o.min : 24;
      const weight = o.weight !== undefined ? o.weight : 500;
      const family = o.family || SANS;
      const color = o.color || p.ink;
      const align = o.align || 'left';
      const leading = o.leading !== undefined ? o.leading : 1.28;
      const maxLines = o.maxLines !== undefined ? o.maxLines : Infinity;
      const vcenter = Boolean(o.vcenter);

      let sz = max;
      let rows = [];
      for (; sz >= min; sz--) {
        font(sz, weight, family);
        rows = wrap(s, w);
        if (
          rows.length <= maxLines &&
          rows.length * sz * leading <= h &&
          rows.every((r) => c.measureText(r).width <= w)
        ) {
          break;
        }
      }
      if (sz < min) {
        c.restore();
        throw new Error('Text does not fit: ' + String(s).slice(0, 24));
      }
      let drawY = y;
      if (vcenter) drawY += (h - rows.length * sz * leading) / 2;
      c.fillStyle = color;
      c.textAlign = align;
      const X = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
      rows.forEach((r, i) => c.fillText(r, X, drawY + i * sz * leading));
      c.textAlign = 'left';
      boxes.push({
        text: String(s),
        x,
        y: drawY,
        w,
        h: rows.length * sz * leading,
        size: sz,
        rows: rows.length,
      });
      return { h: rows.length * sz * leading, size: sz };
    }

    function iconCup(x, y) {
      c.save();
      c.translate(x, y);
      c.strokeStyle = p.accent;
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, 11);
      c.lineTo(8, 48);
      c.quadraticCurveTo(34, 68, 60, 48);
      c.lineTo(68, 11);
      c.lineTo(0, 11);
      c.moveTo(68, 18);
      c.bezierCurveTo(95, 10, 95, 45, 63, 43);
      c.moveTo(-5, 67);
      c.lineTo(79, 67);
      c.moveTo(17, 0);
      c.quadraticCurveTo(26, -10, 21, -21);
      c.moveTo(42, 0);
      c.quadraticCurveTo(51, -10, 46, -21);
      c.stroke();
      c.restore();
    }

    function iconBox(x, y) {
      c.save();
      c.translate(x, y);
      c.strokeStyle = p.ink;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(0, 25);
      c.lineTo(54, 0);
      c.lineTo(108, 25);
      c.lineTo(108, 91);
      c.lineTo(54, 116);
      c.lineTo(0, 91);
      c.closePath();
      c.moveTo(0, 25);
      c.lineTo(54, 50);
      c.lineTo(108, 25);
      c.moveTo(54, 50);
      c.lineTo(54, 116);
      c.moveTo(28, 12);
      c.lineTo(81, 37);
      c.lineTo(81, 59);
      c.stroke();
      c.restore();
    }

    const biz = E.BUSINESS_PRESETS[state.businessType] || E.BUSINESS_PRESETS.store;
    const brand = (state.brandName || '우리 매장').trim() || '우리 매장';
    const title = (state.headline || '잠시 쉬어갑니다').trim() || '잠시 쉬어갑니다';
    const badge = (state.badgeText || '연휴 휴무 안내').trim() || '연휴 휴무 안내';
    const day = (s) => E.formatKoreanDate(s, false) || '추후 공지';
    const date = E.formatDateRange(state.closedStart, state.closedEnd) || '추후 공지';

    const rows = [];
    if (state.showCutoff) {
      rows.push([
        biz.cutoffLabel,
        (day(state.orderCutoffDate) + ' ' + E.formatKoreanTime(state.orderCutoffTime) + '까지').trim(),
      ]);
    }
    rows.push([biz.closedLabel, date], [biz.resumeLabel, day(state.resumeDate)]);

    if (styleKey === 'cafe') {
      c.strokeStyle = p.rule;
      c.lineWidth = 2;
      c.strokeRect(42, 42, 996, 1266);
      iconCup(495, 98);
      block(brand, 100, 194, 880, 94, { max: 39, min: 25, align: 'center', weight: 600 });
      block(badge, 100, 288, 880, 78, { max: 33, min: 23, align: 'center', color: p.accent, weight: 700 });
      block(title, 100, 382, 880, 192, {
        max: 67,
        min: 39,
        align: 'center',
        family: SERIF,
        weight: 600,
        leading: 1.22,
        maxLines: 2,
        vcenter: true,
      });
      line(130, 586, 950, 586);
      const start = 625;
      const step = state.showCutoff ? 136 : 186;
      for (let i = 0; i < rows.length; i++) {
        const label = rows[i][0];
        const val = rows[i][1];
        block(label, 130, start + i * step, 820, 42, {
          max: 31,
          min: 23,
          align: 'center',
          color: p.accent,
          weight: 700,
        });
        block(val, 100, start + i * step + 43, 880, step - 48, {
          max: state.showCutoff ? 46 : 56,
          min: 30,
          align: 'center',
          weight: 700,
        });
      }
      line(130, 1040, 950, 1040);
      if (state.noteText && state.noteText.trim()) {
        block(state.noteText.trim(), 116, 1070, 848, 156, { max: 29, min: 22, align: 'center', leading: 1.35 });
      }
      if (state.contactInfo && state.contactInfo.trim()) {
        block(state.contactInfo.trim(), 100, 1232, 880, 62, { max: 26, min: 19, align: 'center', weight: 600 });
      }
    } else if (styleKey === 'shop') {
      shape(0, 0, 1080, 16, p.accent);
      block(brand, 82, 74, 916, 92, { max: 42, min: 27, weight: 600 });
      line(82, 177, 998, 177, p.rule, 2);
      block(badge, 82, 216, 916, 76, { max: 34, min: 24, color: p.accent, weight: 700 });
      block(title, 82, 306, 916, 255, {
        max: 91,
        min: 40,
        weight: 800,
        leading: 1.08,
        maxLines: 2,
        vcenter: true,
      });
      const start = 610;
      const step = state.showCutoff ? 135 : 196;
      for (let i = 0; i < rows.length; i++) {
        const label = rows[i][0];
        const val = rows[i][1];
        line(82, start + i * step, 998, start + i * step, p.rule, 2);
        block(label, 82, start + i * step + 21, 280, 88, {
          max: 32,
          min: 24,
          weight: 600,
          color: p.accent,
        });
        block(val, 374, start + i * step + 19, 624, step - 25, {
          max: 53,
          min: 34,
          weight: 700,
          align: 'right',
          leading: 1.2,
        });
      }
      line(82, 1040, 998, 1040, p.rule, 2);
      if (state.noteText && state.noteText.trim()) {
        block(state.noteText.trim(), 82, 1074, 916, 154, { max: 29, min: 22, leading: 1.35 });
      }
      if (state.contactInfo && state.contactInfo.trim()) {
        block(state.contactInfo.trim(), 82, 1236, 916, 65, {
          max: 26,
          min: 19,
          weight: 600,
          color: p.accent,
        });
      }
    } else {
      shape(0, 0, 1080, 24, p.accent);
      block(brand, 76, 72, 770, 86, { max: 38, min: 26, weight: 700 });
      iconBox(898, 72);
      block(badge, 76, 190, 928, 64, { max: 36, min: 24, color: p.accent, weight: 800 });
      block(title, 76, 266, 928, 194, {
        max: 76,
        min: 40,
        weight: 800,
        leading: 1.1,
        maxLines: 2,
        vcenter: true,
      });
      const start = 500;
      const step = state.showCutoff ? 168 : 250;
      for (let i = 0; i < rows.length; i++) {
        const label = rows[i][0];
        const val = rows[i][1];
        const isClosed = label === biz.closedLabel;
        const y = start + i * step;
        shape(76, y, 928, step - 16, isClosed ? p.accent : p.cardBg);
        const color = isClosed ? p.accentText : p.ink;
        block(label, 106, y + 19, 868, 45, { max: 32, min: 24, color, weight: 700 });
        block(val, 106, y + 67, 868, step - 82, {
          max: 55,
          min: 34,
          color,
          weight: 800,
          leading: 1.13,
        });
      }
      line(76, 1030, 1004, 1030, p.rule, 2);
      if (state.noteText && state.noteText.trim()) {
        block(state.noteText.trim(), 76, 1060, 928, 155, { max: 30, min: 22, leading: 1.35 });
      }
      if (state.contactInfo && state.contactInfo.trim()) {
        block(state.contactInfo.trim(), 76, 1230, 928, 64, { max: 26, min: 19, weight: 700 });
      }
    }

    c.restore();

    if (boxes.some((b) => b.x < 0 || b.y < 0 || b.x + b.w > 1080 || b.y + b.h > 1350)) {
      throw new Error('layout overflow');
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
          throw new Error('overlapping text blocks');
        }
      }
    }

    return {
      style: styleKey,
      format: formatKey,
      width: W,
      height: H,
      storySafe: { top, bottom },
      contrast: evaluateContrast(state, styleKey),
      boxes,
    };
  }

  return {
    SANS,
    SERIF,
    palettes,
    resolvePalette,
    evaluateContrast,
    draw,
  };
});
