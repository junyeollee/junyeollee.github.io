(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CarTax2027Engine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TARGET_YEAR = 2027;
  var DAYS_IN_2027 = 365;
  var ANNUAL_DISCOUNT_RATE = 0.05; // 지방세법 §128 2027년 연납 법정 공제율 5%
  var EDUCATION_TAX_RATE = 0.30;   // 지방세법 §151 비영업용 승용차 지방교육세 30%
  var EV_ANNUAL_BASE_TAX = 100000; // 비영업용 전기차 정액 본세 10만원

  var SUPPORTED_VEHICLE_TYPES = {
    ice: {
      code: 'ice',
      label: '비영업용 승용차 (내연기관)',
      supported: true,
      mode: 'displacement',
    },
    hybrid: {
      code: 'hybrid',
      label: '비영업용 하이브리드 (HEV·PHEV)',
      supported: true,
      mode: 'displacement',
    },
    ev: {
      code: 'ev',
      label: '비영업용 전기차 (EV)',
      supported: true,
      mode: 'ev_flat',
    },
    unsupported: {
      code: 'unsupported',
      label: '화물차·승합차·영업용·이륜차 등',
      supported: false,
      mode: 'unsupported',
    },
  };

  function getCcRate(displacementCc) {
    if (displacementCc <= 1000) return 80;
    if (displacementCc <= 1600) return 140;
    return 200;
  }

  function getAgeDiscountRate(ageYears) {
    if (ageYears <= 2) return 0;
    var steps = ageYears - 2;
    var rate = steps * 0.05;
    return rate > 0.50 ? 0.50 : rate;
  }

  /**
   * 지방세법 시행령 §122 차령 계산 (과세연도 2027년 기준)
   * - 상반기(1~6월) 기산: 상·하반기 모두 (2027 - regYear + 1)년차
   * - 하반기(7~12월) 기산: 상반기 (2027 - regYear)년차, 하반기 (2027 - regYear + 1)년차
   */
  function getHalfYearAges(regYear, regMonth, targetYear) {
    var y = Number(targetYear) || TARGET_YEAR;
    var ry = Math.floor(Number(regYear));
    var rm = Math.floor(Number(regMonth));

    if (!isFinite(ry) || ry < 1980 || ry > y) {
      throw new RangeError('기산연도는 1980년~' + y + '년 범위여야 합니다.');
    }
    if (!isFinite(rm) || rm < 1 || rm > 12) {
      throw new RangeError('기산월은 1~12 범위여야 합니다.');
    }

    var isSecondHalfStart = rm >= 7;
    var h1Age;
    var h2Age;

    if (isSecondHalfStart) {
      h1Age = Math.max(1, y - ry);
      h2Age = Math.max(1, y - ry + 1);
    } else {
      h1Age = Math.max(1, y - ry + 1);
      h2Age = h1Age;
    }

    return {
      regYear: ry,
      regMonth: rm,
      isSecondHalfStart: isSecondHalfStart,
      isMidYear2027Registration: ry === y && rm > 1,
      h1Age: h1Age,
      h2Age: h2Age,
      h1DiscountRate: getAgeDiscountRate(h1Age),
      h2DiscountRate: getAgeDiscountRate(h2Age),
    };
  }

  function truncate10(amount) {
    return Math.floor(amount / 10) * 10;
  }

  /**
   * 2027년 자동차세 및 시기별 연납 할인 계산
   */
  function calculateCarTax2027(input) {
    var opts = input || {};
    var vehicleType = opts.vehicleType || 'ice';
    var typeInfo = SUPPORTED_VEHICLE_TYPES[vehicleType] || SUPPORTED_VEHICLE_TYPES.unsupported;

    if (!typeInfo.supported) {
      return {
        supported: false,
        vehicleType: vehicleType,
        vehicleLabel: typeInfo.label,
        reason: '화물차·승합차·특수차·영업용 차량 및 이륜차는 적재정량·승차정원·차종별 별도 정액 세율이 적용되어 본 계산기에서 지원하지 않습니다. 정확한 세액은 위택스(Wetax) 자동차세 미리계산에서 확인해 주세요.',
      };
    }

    var prepayMonth = Number(opts.prepayMonth) || 1;
    if ([1, 3, 6, 9].indexOf(prepayMonth) === -1) {
      prepayMonth = 1;
    }

    var regYear = opts.regYear != null ? Number(opts.regYear) : TARGET_YEAR;
    var regMonth = opts.regMonth != null ? Number(opts.regMonth) : 1;
    var ageInfo = getHalfYearAges(regYear, regMonth, TARGET_YEAR);

    var displacementCc = 0;
    var ccRate = 0;
    var fullBaseAnnual = 0;
    var h1Base = 0;
    var h1Edu = 0;
    var h1Total = 0;
    var h2Base = 0;
    var h2Edu = 0;
    var h2Total = 0;
    var ageDiscountApplied = false;

    if (typeInfo.mode === 'ev_flat') {
      fullBaseAnnual = EV_ANNUAL_BASE_TAX;
      h1Base = EV_ANNUAL_BASE_TAX / 2;
      h2Base = EV_ANNUAL_BASE_TAX / 2;
      h1Edu = h1Base * EDUCATION_TAX_RATE;
      h2Edu = h2Base * EDUCATION_TAX_RATE;
      h1Total = h1Base + h1Edu;
      h2Total = h2Base + h2Edu;
      ageDiscountApplied = false;
    } else {
      displacementCc = Math.floor(Number(opts.displacementCc) || 0);
      if (displacementCc <= 0) {
        throw new RangeError('배기량(cc)은 1 이상의 정수여야 합니다.');
      }
      ccRate = getCcRate(displacementCc);
      fullBaseAnnual = displacementCc * ccRate;
      var halfFullBase = fullBaseAnnual / 2;

      h1Base = halfFullBase * (1 - ageInfo.h1DiscountRate);
      h2Base = halfFullBase * (1 - ageInfo.h2DiscountRate);
      h1Edu = h1Base * EDUCATION_TAX_RATE;
      h2Edu = h2Base * EDUCATION_TAX_RATE;
      h1Total = h1Base + h1Edu;
      h2Total = h2Base + h2Edu;
      ageDiscountApplied = ageInfo.h1DiscountRate > 0 || ageInfo.h2DiscountRate > 0;
    }

    var annualBaseTax = h1Base + h2Base;
    var annualEduTax = h1Edu + h2Edu;
    var annualTotalTax = h1Total + h2Total;

    // 시기별 연납 공제 계산 (2027년 365일, 법정 이자율 5%)
    // 1월: 연세액 × (334/365) × 5%
    // 3월: 연세액 × (275/365) × 5%
    // 6월: 제2기분 × 5%
    // 9월: 제2기분 × (92/184) × 5%
    var periods = [
      {
        month: 1,
        label: '1월 연납',
        periodNote: '법정기간 1.16~1.31 (2027.1.31 일요일 → 실제 마감일 지자체·위택스 공지 확인 필요)',
        targetScope: '연세액 (2~12월 334일분)',
        effectiveRate: (334 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
        targetTaxExact: annualTotalTax,
        discountExact: annualTotalTax * (334 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
        payableNowExact: annualTotalTax - annualTotalTax * (334 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
        annualNetTotalExact: annualTotalTax - annualTotalTax * (334 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
      },
      {
        month: 3,
        label: '3월 연납',
        periodNote: '법정기간 3.16~3.31 (법정기한 기준)',
        targetScope: '연세액 (4~12월 275일분)',
        effectiveRate: (275 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
        targetTaxExact: annualTotalTax,
        discountExact: annualTotalTax * (275 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
        payableNowExact: annualTotalTax - annualTotalTax * (275 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
        annualNetTotalExact: annualTotalTax - annualTotalTax * (275 / DAYS_IN_2027) * ANNUAL_DISCOUNT_RATE,
      },
      {
        month: 6,
        label: '6월 연납',
        periodNote: '법정기간 6.16~6.30 (법정기한 기준)',
        targetScope: '제2기분 하반기 세액 (7~12월)',
        effectiveRate: ANNUAL_DISCOUNT_RATE,
        targetTaxExact: h2Total,
        discountExact: h2Total * ANNUAL_DISCOUNT_RATE,
        payableNowExact: h2Total - h2Total * ANNUAL_DISCOUNT_RATE,
        annualNetTotalExact: h1Total + (h2Total - h2Total * ANNUAL_DISCOUNT_RATE),
      },
      {
        month: 9,
        label: '9월 연납',
        periodNote: '법정기간 9.16~9.30 (법정기한 기준)',
        targetScope: '제2기분 중 10~12월 (92/184일분)',
        effectiveRate: (92 / 184) * ANNUAL_DISCOUNT_RATE,
        targetTaxExact: h2Total,
        discountExact: h2Total * (92 / 184) * ANNUAL_DISCOUNT_RATE,
        payableNowExact: h2Total - h2Total * (92 / 184) * ANNUAL_DISCOUNT_RATE,
        annualNetTotalExact: h1Total + (h2Total - h2Total * (92 / 184) * ANNUAL_DISCOUNT_RATE),
      },
    ].map(function (p) {
      var discountRounded = Math.round(p.discountExact);
      var payableNowRounded = Math.round(p.payableNowExact);
      var annualNetRounded = Math.round(p.annualNetTotalExact);
      return {
        month: p.month,
        label: p.label,
        periodNote: p.periodNote,
        targetScope: p.targetScope,
        effectiveRate: p.effectiveRate,
        effectiveRatePct: Number((p.effectiveRate * 100).toFixed(3)),
        targetTaxExact: p.targetTaxExact,
        discountExact: p.discountExact,
        discountRounded: discountRounded,
        payableNowExact: p.payableNowExact,
        payableNowRounded: payableNowRounded,
        payableNowTrunc10: truncate10(p.payableNowExact),
        annualNetTotalExact: p.annualNetTotalExact,
        annualNetTotalRounded: annualNetRounded,
      };
    });

    var selectedPeriod = periods.filter(function (p) {
      return p.month === prepayMonth;
    })[0];

    return {
      supported: true,
      targetYear: TARGET_YEAR,
      vehicleType: typeInfo.code,
      vehicleLabel: typeInfo.label,
      mode: typeInfo.mode,
      displacementCc: displacementCc,
      ccRate: ccRate,
      ageInfo: ageInfo,
      ageDiscountApplied: ageDiscountApplied,
      h1: {
        age: ageInfo.h1Age,
        discountRate: typeInfo.mode === 'ev_flat' ? 0 : ageInfo.h1DiscountRate,
        baseTax: h1Base,
        eduTax: h1Edu,
        totalTax: h1Total,
      },
      h2: {
        age: ageInfo.h2Age,
        discountRate: typeInfo.mode === 'ev_flat' ? 0 : ageInfo.h2DiscountRate,
        baseTax: h2Base,
        eduTax: h2Edu,
        totalTax: h2Total,
      },
      annual: {
        fullBaseBeforeAge: fullBaseAnnual,
        baseTax: annualBaseTax,
        eduTax: annualEduTax,
        totalTax: annualTotalTax,
        totalTaxRounded: Math.round(annualTotalTax),
      },
      selectedPrepayMonth: prepayMonth,
      selectedPeriod: selectedPeriod,
      periods: periods,
    };
  }

  return {
    TARGET_YEAR: TARGET_YEAR,
    ANNUAL_DISCOUNT_RATE: ANNUAL_DISCOUNT_RATE,
    EDUCATION_TAX_RATE: EDUCATION_TAX_RATE,
    EV_ANNUAL_BASE_TAX: EV_ANNUAL_BASE_TAX,
    SUPPORTED_VEHICLE_TYPES: SUPPORTED_VEHICLE_TYPES,
    getCcRate: getCcRate,
    getAgeDiscountRate: getAgeDiscountRate,
    getHalfYearAges: getHalfYearAges,
    calculateCarTax2027: calculateCarTax2027,
  };
});
