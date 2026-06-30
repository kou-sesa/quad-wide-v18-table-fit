/*
 * v12 ワイド2-4戦略 計算エンジン
 * Source workbook: 20260603_1133_wide2-4_jra_v12_core_warning_fixed.xlsx
 * Reproduces: 計算!Q21, 判定出力!J3:J7, 判定出力!B3:E6.
 * No external dependencies.
 */

(function (global) {
  'use strict';

  const PARAMS = Object.freeze({
    stake: 1000,
    fourFiveSingleStake: 500,
    fourFiveFirstWinLower: 3.0,
    fourFiveFirstWinUpper: 4.5,
    fourFiveFourthWinLower: 5.0,
    fourFiveFourthWinUpper: 9.0,
    coreLine: 49,
    score2WinUpper: 7,
    score4WinUpper: 13,
    ratio43ScoreUpper: 2.2,
    ratio42ScoreUpper: 3,
    ratio54ScoreLower: 1.15,
    ratio54ScoreUpper: 2.8,
    top4ShareLower: 0.68,
    top4ShareUpper: 0.92,
    lowerRiskUpper: 0.32,
    favoritePressureUpper: 3.5,
    fourthDeviationLower: 54,
    winCvLower: 0.45,
    winCvUpper: 1.5,
    place2AvgUpper: 2.2,
    place4AvgLower: 1.6,
    place4AvgUpper: 3,
    place43RatioUpper: 1.35,
    place54RatioLower: 1.1,
    placeRangeWidthUpper: 1.4,
    entropyTarget: 0.82,
    entropyWidth: 0.18,
    hhiTarget: 0.15,
    hhiWidth: 0.08,
    weights: Object.freeze({
      secondAxis: 0.301,
      fourthStrength: 0.026,
      relativeBalance: 0.089,
      fourFiveSeparation: 0.078,
      top4Concentration: 0.179,
      favoritePressure: 0.003,
      marketConsistency: 0.169,
      placeStability: 0.09,
      entropy: 0.001,
      hhi: 0.064,
    }),
    nearRevivalScoreLower: 45,
    nearRevivalScoreUpper: 46,
    nearRevivalRatio43Upper: 1.4,
    nearRevivalRatio54Upper: 1.5,
    rangeStabilityUpper: 0.3,
    warningRatio43Lower: 1.7,
    warningRatio43Upper: 2.2,
    targetRacecourses: Object.freeze(['東京', '中山', '阪神', '京都']),
  });

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    const normalized = String(value).trim().replace(/[０-９．]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0)).replace(',', '');
    if (normalized === '') return NaN;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : NaN;
  }

  function isPositive(n) {
    return Number.isFinite(n) && n > 0;
  }

  function avg(values) {
    const nums = values.filter(Number.isFinite);
    if (!nums.length) return NaN;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  }

  function stdevP(values) {
    const nums = values.filter(Number.isFinite);
    if (!nums.length) return NaN;
    const m = avg(nums);
    const variance = nums.reduce((sum, x) => sum + Math.pow(x - m, 2), 0) / nums.length;
    return Math.sqrt(variance);
  }

  function sum(values) {
    return values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
  }

  function clip(value) {
    if (!Number.isFinite(value)) return NaN;
    return Math.max(0, Math.min(100, value));
  }

  function safeDiv(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return NaN;
    return a / b;
  }

  function averageWithIfErrorFallback(values, fallback = 0) {
    const nums = values.filter(Number.isFinite);
    if (nums.length !== values.length || !nums.length) return fallback;
    return avg(nums);
  }

  function round1(value) {
    if (!Number.isFinite(value)) return NaN;
    return Math.round(value * 10) / 10;
  }

  function normalizeRacecourse(value) {
    return String(value || '').trim().replace('東京競馬場', '東京').replace('中山競馬場', '中山').replace('阪神競馬場', '阪神').replace('京都競馬場', '京都');
  }

  function normalizeRows(rows) {
    return (rows || []).slice(0, 10).map((row, idx) => ({
      popularity: idx + 1,
      horseNo: String(row.horseNo ?? '').trim(),
      horseName: String(row.horseName ?? '').trim(),
      winOdds: toNumber(row.winOdds),
      placeLower: toNumber(row.placeLower),
      placeUpper: toNumber(row.placeUpper),
    }));
  }

  function calcStrategy(input) {
    const racecourse = normalizeRacecourse(input.racecourse);
    const rows = normalizeRows(input.rows);
    while (rows.length < 10) {
      rows.push({ popularity: rows.length + 1, horseNo: '', horseName: '', winOdds: NaN, placeLower: NaN, placeUpper: NaN });
    }

    const validRacecourse = PARAMS.targetRacecourses.includes(racecourse);
    const inputReady = rows.length >= 10 && rows.every(r => isPositive(r.winOdds) && isPositive(r.placeLower) && isPositive(r.placeUpper));
    const placeAvg = rows.map(r => avg([r.placeLower, r.placeUpper]));
    const winInv = rows.map(r => safeDiv(1, r.winOdds));
    const placeInv = placeAvg.map(h => safeDiv(1, h));
    const winInvSum = sum(winInv);
    const placeInvSum = sum(placeInv);
    const winShare = winInv.map(x => safeDiv(x, winInvSum));
    const placeShare = placeInv.map(x => safeDiv(x, placeInvSum));
    const winMean = avg(rows.map(r => r.winOdds));
    const winStdev = stdevP(rows.map(r => r.winOdds));
    const placeMean = avg(placeAvg);
    const placeStdev = stdevP(placeAvg);
    const winDeviation = rows.map(r => 50 + 10 * safeDiv(winMean - r.winOdds, winStdev));
    const placeDeviation = placeAvg.map(h => 50 + 10 * safeDiv(placeMean - h, placeStdev));
    const maxWinShare = Math.max(...winShare.filter(Number.isFinite), 0);

    const q = {};
    q.secondHorseNo = rows[1]?.horseNo || '';
    q.secondHorseName = rows[1]?.horseName || '';
    q.fourthHorseNo = rows[3]?.horseNo || '';
    q.fourthHorseName = rows[3]?.horseName || '';
    q.ratio23Win = safeDiv(rows[2]?.winOdds, rows[1]?.winOdds);
    q.ratio24Win = safeDiv(rows[3]?.winOdds, rows[1]?.winOdds);
    q.ratio43Win = safeDiv(rows[3]?.winOdds, rows[2]?.winOdds);
    q.ratio54Win = safeDiv(rows[4]?.winOdds, rows[3]?.winOdds);
    q.ratio24Place = safeDiv(placeAvg[3], placeAvg[1]);
    q.ratio43Place = safeDiv(placeAvg[3], placeAvg[2]);
    q.ratio54Place = safeDiv(placeAvg[4], placeAvg[3]);
    q.top4WinShare = sum(winShare.slice(0, 4));
    q.lower5to10Risk = sum(winShare.slice(4, 10));
    q.favoritePressure = safeDiv(rows[1]?.winOdds, rows[0]?.winOdds);
    q.winCv = safeDiv(winStdev, winMean);
    q.placeCv = safeDiv(placeStdev, placeMean);
    const entropyParts = winShare.map(p => (Number.isFinite(p) && p > 0 ? p * Math.log(p) : 0));
    q.entropy = safeDiv(-sum(entropyParts), Math.log(winShare.filter(Number.isFinite).length));
    q.hhi = sum(winShare.map(p => Number.isFinite(p) ? p * p : 0));
    q.placeRangeInstability = avg([
      safeDiv(rows[1]?.placeUpper - rows[1]?.placeLower, placeAvg[1]),
      safeDiv(rows[3]?.placeUpper - rows[3]?.placeLower, placeAvg[3]),
    ]);

    const p = PARAMS;
    const scores = {};
    scores.secondAxis = averageWithIfErrorFallback([
      clip((p.score2WinUpper - rows[1]?.winOdds) / (p.score2WinUpper - 1.2) * 100),
      clip(safeDiv(winShare[1], maxWinShare) * 100),
      clip((winDeviation[1] - 50) / (65 - 50) * 100),
    ], 0);
    scores.fourthStrength = averageWithIfErrorFallback([
      clip((p.score4WinUpper - rows[3]?.winOdds) / (p.score4WinUpper - 3) * 100),
      clip(safeDiv(winShare[3], maxWinShare) * 100),
      clip((winDeviation[3] - p.fourthDeviationLower) / (70 - p.fourthDeviationLower) * 100),
    ], 0);
    scores.relativeBalance = averageWithIfErrorFallback([
      clip((p.ratio42ScoreUpper - q.ratio24Win) / (p.ratio42ScoreUpper - 1) * 100),
      clip((p.ratio43ScoreUpper - q.ratio43Win) / (p.ratio43ScoreUpper - 1) * 100),
    ], 0);
    scores.fourFiveSeparation = Number.isFinite(q.ratio54Win)
      ? clip((q.ratio54Win - p.ratio54ScoreLower) / (p.ratio54ScoreUpper - p.ratio54ScoreLower) * 100)
      : 0;
    scores.top4Concentration = averageWithIfErrorFallback([
      clip((q.top4WinShare - p.top4ShareLower) / (p.top4ShareUpper - p.top4ShareLower) * 100),
      clip((p.lowerRiskUpper - q.lower5to10Risk) / (p.lowerRiskUpper - 0.05) * 100),
    ], 0);
    scores.favoritePressure = Number.isFinite(q.favoritePressure)
      ? clip((p.favoritePressureUpper - q.favoritePressure) / (p.favoritePressureUpper - 1) * 100)
      : 0;
    scores.marketConsistency = averageWithIfErrorFallback([
      clip((winDeviation[3] - p.fourthDeviationLower) / (70 - p.fourthDeviationLower) * 100),
      clip((q.winCv - p.winCvLower) / (p.winCvUpper - p.winCvLower) * 100),
    ], 0);
    const placeStabilityInputs = [
      clip((p.place2AvgUpper - placeAvg[1]) / (p.place2AvgUpper - 1) * 100),
      clip((placeAvg[3] - p.place4AvgLower) / (p.place4AvgUpper - p.place4AvgLower) * 100),
      clip((p.place43RatioUpper - q.ratio43Place) / (p.place43RatioUpper - 1) * 100),
      clip((q.ratio54Place - p.place54RatioLower) / (2 - p.place54RatioLower) * 100),
      clip((p.placeRangeWidthUpper - q.placeRangeInstability) / p.placeRangeWidthUpper * 100),
    ];
    scores.placeStability = averageWithIfErrorFallback(placeStabilityInputs, 50);
    scores.entropy = Number.isFinite(q.entropy)
      ? clip(100 - Math.abs(q.entropy - p.entropyTarget) / p.entropyWidth * 100)
      : 0;
    scores.hhi = Number.isFinite(q.hhi)
      ? clip(100 - Math.abs(q.hhi - p.hhiTarget) / p.hhiWidth * 100)
      : 0;

    const weighted = {
      secondAxis: scores.secondAxis * p.weights.secondAxis,
      fourthStrength: scores.fourthStrength * p.weights.fourthStrength,
      relativeBalance: scores.relativeBalance * p.weights.relativeBalance,
      fourFiveSeparation: scores.fourFiveSeparation * p.weights.fourFiveSeparation,
      top4Concentration: scores.top4Concentration * p.weights.top4Concentration,
      favoritePressure: scores.favoritePressure * p.weights.favoritePressure,
      marketConsistency: scores.marketConsistency * p.weights.marketConsistency,
      placeStability: scores.placeStability * p.weights.placeStability,
      entropy: scores.entropy * p.weights.entropy,
      hhi: scores.hhi * p.weights.hhi,
    };
    const totalScore = round1(sum(Object.values(weighted)));

    const core = inputReady && validRacecourse && totalScore >= p.coreLine;
    const nearRevival = inputReady && validRacecourse && totalScore >= p.nearRevivalScoreLower && totalScore < p.nearRevivalScoreUpper && q.ratio43Win <= p.nearRevivalRatio43Upper && q.ratio54Win <= p.nearRevivalRatio54Upper;
    const rangeStableRevival = inputReady && validRacecourse && totalScore >= p.nearRevivalScoreUpper && totalScore < p.coreLine && q.placeRangeInstability <= p.rangeStabilityUpper;
    const purchase = core || nearRevival || rangeStableRevival;
    const warningRatio43 = inputReady && Number.isFinite(q.ratio43Win) && q.ratio43Win >= p.warningRatio43Lower && q.ratio43Win < p.warningRatio43Upper;
    let raceState;
    let reason;
    if (!inputReady) {
      raceState = '入力不足';
      reason = '入力不足';
    } else if (!validRacecourse) {
      raceState = '対象外競馬場';
      reason = '対象外競馬場（東京・中山・阪神・京都のみ）';
    } else if (core) {
      raceState = 'v12高信頼コア購入';
      reason = 'v12高信頼コア：総合スコア49.0以上';
    } else if (nearRevival) {
      raceState = 'v12近接復活購入';
      reason = 'v12近接復活：45.0〜46.0未満＋4/3<=1.40＋5/4<=1.50';
    } else if (rangeStableRevival) {
      raceState = 'v12複勝レンジ安定復活購入';
      reason = 'v12複勝レンジ安定復活：46.0〜49.0未満＋複勝レンジ不安定度<=0.30';
    } else {
      raceState = 'スコア不足で見送り';
      reason = 'v12条件未通過';
    }

    return {
      inputReady,
      validRacecourse,
      racecourse,
      rows,
      purchase,
      decision: purchase ? '購入' : '見送り',
      stake: purchase ? p.stake : 0,
      buy: purchase ? `${q.secondHorseNo}-${q.fourthHorseNo}` : 'なし',
      axisToTarget: purchase ? `${q.secondHorseNo} → ${q.fourthHorseNo}` : 'なし',
      horseNames: purchase ? `${q.secondHorseName} → ${q.fourthHorseName}` : 'なし',
      totalScore,
      raceState,
      reason,
      warningRatio43,
      attentionMessage: warningRatio43 ? '注意：4/3単勝倍率1.70〜2.20帯（432R検証で低成績。購入除外ではなく注意表示）' : '',
      flags: { core, nearRevival, rangeStableRevival, warningRatio43 },
      indicators: q,
      scoreItems: scores,
      weighted,
      params: PARAMS,
    };
  }


  function calcFourFiveSingle(input) {
    const racecourse = normalizeRacecourse(input.racecourse);
    const rows = normalizeRows(input.rows);
    while (rows.length < 10) {
      rows.push({ popularity: rows.length + 1, horseNo: '', horseName: '', winOdds: NaN, placeLower: NaN, placeUpper: NaN });
    }

    const p = PARAMS;
    const validRacecourse = p.targetRacecourses.includes(racecourse);
    const first = rows[0];
    const fourth = rows[3];
    const fifth = rows[4];
    const inputReady = [first, fourth, fifth].every(r => r && isPositive(r.winOdds));
    const firstWinOk = inputReady && first.winOdds >= p.fourFiveFirstWinLower && first.winOdds <= p.fourFiveFirstWinUpper;
    const fourthWinOk = inputReady && fourth.winOdds >= p.fourFiveFourthWinLower && fourth.winOdds <= p.fourFiveFourthWinUpper;
    const purchase = inputReady && validRacecourse && firstWinOk && fourthWinOk;

    let raceState;
    let reason;
    if (!inputReady) {
      raceState = '入力不足';
      reason = '4-5単独型：1番人気・4番人気・5番人気の単勝オッズが必要です';
    } else if (!validRacecourse) {
      raceState = '対象外競馬場';
      reason = '4-5単独型：対象外競馬場（東京・中山・阪神・京都のみ）';
    } else if (!firstWinOk) {
      raceState = '1番人気単勝条件外';
      reason = `4-5単独型：1番人気単勝${p.fourFiveFirstWinLower.toFixed(1)}〜${p.fourFiveFirstWinUpper.toFixed(1)}倍のみ`;
    } else if (!fourthWinOk) {
      raceState = '4番人気単勝条件外';
      reason = `4-5単独型：4番人気単勝${p.fourFiveFourthWinLower.toFixed(1)}〜${p.fourFiveFourthWinUpper.toFixed(1)}倍のみ`;
    } else {
      raceState = '4-5単独型購入';
      reason = '4-5単独型：1番人気3.0〜4.5倍＋4番人気5.0〜9.0倍を通過';
    }

    const fourthHorseNo = fourth?.horseNo || '';
    const fifthHorseNo = fifth?.horseNo || '';
    const fourthHorseName = fourth?.horseName || '';
    const fifthHorseName = fifth?.horseName || '';

    return {
      inputReady,
      validRacecourse,
      racecourse,
      rows,
      purchase,
      decision: purchase ? '購入' : '見送り',
      stake: purchase ? p.fourFiveSingleStake : 0,
      buy: purchase ? `${fourthHorseNo}-${fifthHorseNo}` : 'なし',
      horseNames: purchase ? `${fourthHorseName} → ${fifthHorseName}` : 'なし',
      raceState,
      reason,
      flags: { firstWinOk, fourthWinOk },
      indicators: {
        firstHorseNo: first?.horseNo || '',
        firstHorseName: first?.horseName || '',
        fourthHorseNo,
        fourthHorseName,
        fifthHorseNo,
        fifthHorseName,
        firstWinOdds: first?.winOdds,
        fourthWinOdds: fourth?.winOdds,
        fifthWinOdds: fifth?.winOdds,
        ratio45Win: safeDiv(fifth?.winOdds, fourth?.winOdds),
      },
      params: PARAMS,
    };
  }


  global.V12Strategy = { PARAMS, calcStrategy, calcFourFiveSingle, toNumber };
})(typeof window !== 'undefined' ? window : globalThis);
/*
 * Wide4-5 Balance v1.1 判定エンジン
 * 条件：1人気単勝2.5〜4.5、2人気単勝3.0〜5.5、4人気単勝4.5〜7.5
 * 発動時：ワイド 2-4 200円、3-4 100円、4-5 700円、合計1,000円
 */
(function (global) {
  'use strict';

  const PARAMS = Object.freeze({
    strategyName: 'Wide4-5 Balance v1.1',
    firstWinLower: 2.5,
    firstWinUpper: 4.5,
    secondWinLower: 3.0,
    secondWinUpper: 5.5,
    fourthWinLower: 4.5,
    fourthWinUpper: 7.5,
    stakes: Object.freeze({
      wide24: 200,
      wide34: 100,
      wide45: 700,
    }),
  });

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    const s = String(value)
      .replace(/[０-９．]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/,/g, '')
      .trim();
    if (s === '' || s === '-') return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function isPositive(n) {
    return Number.isFinite(n) && n > 0;
  }

  function normalizeRacecourse(value) {
    return String(value || '').trim();
  }

  function normalizeRows(rows) {
    return (rows || []).slice(0, 10).map((row, index) => ({
      popularity: index + 1,
      horseNo: String(row.horseNo || '').trim(),
      horseName: String(row.horseName || '').trim(),
      winOdds: toNumber(row.winOdds),
    }));
  }

  function inRange(value, lower, upper) {
    return isPositive(value) && value >= lower && value <= upper;
  }

  function fmtRange(lower, upper) {
    return `${lower.toFixed(1)}〜${upper.toFixed(1)}倍`;
  }

  function pair(a, b) {
    const x = String(a || '').trim();
    const y = String(b || '').trim();
    return x && y ? `${x}-${y}` : 'なし';
  }

  function calcBalance(input) {
    const racecourse = normalizeRacecourse(input?.racecourse);
    const rows = normalizeRows(input?.rows);
    while (rows.length < 10) {
      rows.push({ popularity: rows.length + 1, horseNo: '', horseName: '', winOdds: NaN });
    }

    const first = rows[0];
    const second = rows[1];
    const third = rows[2];
    const fourth = rows[3];
    const fifth = rows[4];

    const inputReady = [first, second, third, fourth, fifth].every(r => r && r.horseNo && isPositive(r.winOdds));
    const firstWinOk = inputReady && inRange(first.winOdds, PARAMS.firstWinLower, PARAMS.firstWinUpper);
    const secondWinOk = inputReady && inRange(second.winOdds, PARAMS.secondWinLower, PARAMS.secondWinUpper);
    const fourthWinOk = inputReady && inRange(fourth.winOdds, PARAMS.fourthWinLower, PARAMS.fourthWinUpper);
    const purchase = inputReady && firstWinOk && secondWinOk && fourthWinOk;

    const buys = [
      { key: 'wide24', label: '2-4', rankLabel: '2番人気−4番人気', pair: pair(second.horseNo, fourth.horseNo), stake: PARAMS.stakes.wide24 },
      { key: 'wide34', label: '3-4', rankLabel: '3番人気−4番人気', pair: pair(third.horseNo, fourth.horseNo), stake: PARAMS.stakes.wide34 },
      { key: 'wide45', label: '4-5', rankLabel: '4番人気−5番人気', pair: pair(fourth.horseNo, fifth.horseNo), stake: PARAMS.stakes.wide45 },
    ];

    const totalStake = Object.values(PARAMS.stakes).reduce((a, b) => a + b, 0);

    let raceState;
    let reason;
    if (!inputReady) {
      raceState = '入力不足';
      reason = '1〜5番人気の馬番と単勝オッズが必要です。';
    } else if (!firstWinOk) {
      raceState = '1人気条件外';
      reason = `1番人気単勝が${fmtRange(PARAMS.firstWinLower, PARAMS.firstWinUpper)}の範囲外です。`;
    } else if (!secondWinOk) {
      raceState = '2人気条件外';
      reason = `2番人気単勝が${fmtRange(PARAMS.secondWinLower, PARAMS.secondWinUpper)}の範囲外です。`;
    } else if (!fourthWinOk) {
      raceState = '4人気条件外';
      reason = `4番人気単勝が${fmtRange(PARAMS.fourthWinLower, PARAMS.fourthWinUpper)}の範囲外です。`;
    } else {
      raceState = '3条件通過';
      reason = '1人気・2人気・4人気の単勝条件をすべて通過。ワイド3点を合計1,000円で購入。';
    }

    return {
      strategyName: PARAMS.strategyName,
      racecourse,
      rows,
      inputReady,
      purchase,
      decision: purchase ? '購入' : '見送り',
      raceState,
      reason,
      buy: purchase ? buys.map(b => `${b.pair} ${b.stake}円`).join(' / ') : 'なし',
      totalStake: purchase ? totalStake : 0,
      buys: purchase ? buys : [],
      allBuys: buys,
      flags: { firstWinOk, secondWinOk, fourthWinOk },
      indicators: {
        firstHorseNo: first.horseNo,
        secondHorseNo: second.horseNo,
        thirdHorseNo: third.horseNo,
        fourthHorseNo: fourth.horseNo,
        fifthHorseNo: fifth.horseNo,
        firstHorseName: first.horseName,
        secondHorseName: second.horseName,
        thirdHorseName: third.horseName,
        fourthHorseName: fourth.horseName,
        fifthHorseName: fifth.horseName,
        firstWinOdds: first.winOdds,
        secondWinOdds: second.winOdds,
        thirdWinOdds: third.winOdds,
        fourthWinOdds: fourth.winOdds,
        fifthWinOdds: fifth.winOdds,
        ratio24Win: isPositive(second.winOdds) ? fourth.winOdds / second.winOdds : NaN,
        ratio34Win: isPositive(third.winOdds) ? fourth.winOdds / third.winOdds : NaN,
        ratio45Win: isPositive(fourth.winOdds) ? fifth.winOdds / fourth.winOdds : NaN,
      },
      params: PARAMS,
    };
  }

  global.Wide45Balance = { PARAMS, calcBalance, toNumber };
})(typeof window !== 'undefined' ? window : globalThis);


/*
 * QUAD WIDE 4複勝ランク判定エンジン
 * Dataset: 29,162 JRA races, top-10 win odds + top-3 result popularity ranks.
 * Purpose: estimate whether the 4th-popularity horse remains in the top 3.
 */
(function (global) {
  'use strict';

  const BASE_RATE = 0.3271723475756121;
  const LOGIT_BASE = Math.log(BASE_RATE / (1 - BASE_RATE));
  const SCORE_TABLES = Object.freeze({"o1": [[0.0, 1.5, -0.03546240587036553], [1.5, 2.0, -0.036928414660609477], [2.0, 2.5, -0.05349719908594497], [2.5, 3.0, 0.014837508801497257], [3.0, 3.5, 0.06789624816384343], [3.5, 4.0, 0.04651675650347509], [4.0, 4.5, 0.11195553424814586], [4.5, 5.0, 0.05834469132785347], [5.0, 6.0, -0.05956571263300103], [6.0, 8.0, -0.00688064070006722], [8.0, 999.0, 1.5702247470050779e-06]], "o2": [[0.0, 3.0, -0.12641283253452285], [3.0, 4.0, 0.005733578610836565], [4.0, 5.0, 0.06822850339184316], [5.0, 6.0, -0.013048646520107066], [6.0, 7.0, -0.05782619456609095], [7.0, 8.0, -0.024046664022334574], [8.0, 10.0, -0.01816864548146857], [10.0, 12.0, -0.0410818188368367], [12.0, 999.0, -0.020254458597643743]], "o4": [[0.0, 4.0, 1.5702247470050779e-06], [4.0, 5.0, 0.18894730554701988], [5.0, 6.0, 0.3134848074851314], [6.0, 7.0, 0.2768384540071167], [7.0, 8.0, 0.08086212910184265], [8.0, 9.0, -0.02387911230376405], [9.0, 10.0, -0.1056020360900255], [10.0, 12.0, -0.17545243994313808], [12.0, 15.0, -0.22429793506395868], [15.0, 20.0, -0.18942217637846448], [20.0, 30.0, -0.1438520736976584], [30.0, 999.0, -0.024890593517362003]], "r43": [[1.0, 1.05, 0.07766154031341632], [1.05, 1.1, 0.10282874247325835], [1.1, 1.2, 0.09564540772190189], [1.2, 1.3, 0.09116110228964225], [1.3, 1.4, 0.0032242817896325215], [1.4, 1.6, 0.024644020361470287], [1.6, 1.8, -0.11563202047443044], [1.8, 2.2, -0.15926621765492865], [2.2, 999.0, -0.22722197399791244]], "r54": [[1.0, 1.03, -0.05379716480399177], [1.03, 1.06, -0.043335191232555026], [1.06, 1.1, -0.1622068498956163], [1.1, 1.15, -0.0827808349953073], [1.15, 1.25, -0.011433937990381504], [1.25, 1.4, -0.033167378981231566], [1.4, 1.7, 0.07494753313788771], [1.7, 2.2, 0.14396901883492996], [2.2, 999.0, 0.20114034110026546]], "r42": [[1.0, 1.2, 0.23994875049722558], [1.2, 1.4, 0.13177850050625806], [1.4, 1.6, 0.13162584292912294], [1.6, 1.8, 0.054820894002934994], [1.8, 2.0, 0.021160208667912572], [2.0, 2.3, 0.010223110441160754], [2.3, 2.8, -0.13861610361749888], [2.8, 4.0, -0.1704159424258329], [4.0, 999.0, -0.2391704933199127]], "top4": [[0.0, 0.55, -0.03288515431181871], [0.55, 0.6, -0.06006936797701434], [0.6, 0.65, -0.0049977565378221955], [0.65, 0.7, 0.03596671120352035], [0.7, 0.75, 0.005042051466446318], [0.75, 0.8, -0.00042795579348675616], [0.8, 0.85, 0.008081691389688839], [0.85, 0.9, -0.006258383616836949], [0.9, 1.01, 0.1254177858024147]], "entropy": [[0.0, 0.75, -0.06068756010497145], [0.75, 0.8, 0.0069933234465078264], [0.8, 0.85, 0.038963520631392634], [0.85, 0.9, 0.051401279949356615], [0.9, 0.95, -0.005760294189461668], [0.95, 1.01, -0.0779779043186708]], "hhi": [[0.0, 0.12, -0.0500537972557481], [0.12, 0.15, 0.05315869653213323], [0.15, 0.18, 0.05768620058754037], [0.18, 0.21, 0.022268149484538702], [0.21, 0.25, -0.05504981014845456], [0.25, 0.3, -0.0368720768142341], [0.3, 1.0, -0.05266708853241031]]});
  const THRESHOLDS = Object.freeze({
    top10: 0.38050731978401275,
    top30: 0.35406960184323794,
    top50: 0.3339483954895325,
  });
  const RANK_TABLE = Object.freeze([
    { rank: 'S+', rate: '43.4%', label: '最有力' },
    { rank: 'S', rate: '40.4%', label: '高信頼' },
    { rank: 'A', rate: '38.5%', label: '有力' },
    { rank: 'B', rate: '36.4%', label: 'やや有利' },
    { rank: 'C', rate: '32.7%', label: '通常域' },
  ]);

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    const s = String(value).replace(/[０-９．]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/,/g, '').trim();
    if (!s || s === '-') return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function isPositive(n) { return Number.isFinite(n) && n > 0; }
  function safeDiv(a, b) { return isPositive(b) && Number.isFinite(a) ? a / b : NaN; }
  function sum(values) { return values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0); }
  function pct(n) { return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : '-'; }
  function inRange(value, lower, upper) { return Number.isFinite(value) && value >= lower && value <= upper; }

  function normalizeRows(rows) {
    const out = (rows || []).slice(0, 10).map((row, index) => ({
      popularity: index + 1,
      horseNo: String(row.horseNo || '').trim(),
      horseName: String(row.horseName || '').trim(),
      winOdds: toNumber(row.winOdds),
    }));
    while (out.length < 10) out.push({ popularity: out.length + 1, horseNo: '', horseName: '', winOdds: NaN });
    return out;
  }

  function lookupContribution(featureName, value) {
    const rows = SCORE_TABLES[featureName] || [];
    if (!Number.isFinite(value)) return 0;
    for (const [lower, upper, contribution] of rows) {
      const isLast = upper >= 999 || upper === 1.01 || upper === 1;
      if (value >= lower && (isLast ? value <= upper : value < upper)) return contribution;
    }
    return 0;
  }

  function calcFourthFeatures(rows) {
    const odds = rows.map(r => r.winOdds);
    const inputReady = odds.every(isPositive);
    const inv = odds.map(o => safeDiv(1, o));
    const invSum = sum(inv);
    const share = inv.map(x => safeDiv(x, invSum));
    const entropyParts = share.map(p => (Number.isFinite(p) && p > 0 ? p * Math.log(p) : 0));
    const features = {
      o1: odds[0],
      o2: odds[1],
      o3: odds[2],
      o4: odds[3],
      o5: odds[4],
      r43: safeDiv(odds[3], odds[2]),
      r54: safeDiv(odds[4], odds[3]),
      r42: safeDiv(odds[3], odds[1]),
      top4: sum(share.slice(0, 4)),
      lower5_10: sum(share.slice(4, 10)),
      entropy: safeDiv(-sum(entropyParts), Math.log(share.filter(Number.isFinite).length)),
      hhi: sum(share.map(p => Number.isFinite(p) ? p * p : 0)),
      share4: share[3],
    };
    return { inputReady, odds, share, features };
  }

  function calcModelRate(features) {
    const scoreFeatures = ['o1', 'o2', 'o4', 'r43', 'r54', 'r42', 'top4', 'entropy', 'hhi'];
    const totalContribution = scoreFeatures.reduce((acc, name) => acc + lookupContribution(name, features[name]), 0);
    const rate = 1 / (1 + Math.exp(-(LOGIT_BASE + (totalContribution / scoreFeatures.length) * 3.0)));
    return { totalContribution, rate };
  }

  function calcFourthRank(features, modelRate) {
    const sPlus =
      inRange(features.o2, 4.0, 10.0) &&
      inRange(features.o4, 3.8, 6.5) &&
      inRange(features.r43, 1.00, 1.12) &&
      inRange(features.r54, 1.05, 1.50) &&
      inRange(features.top4, 0.65, 0.84);

    const v15Balance =
      inRange(features.o1, 2.5, 4.5) &&
      inRange(features.o2, 3.0, 5.5) &&
      inRange(features.o4, 4.5, 7.5);

    if (sPlus) return { rank: 'S+', rateLabel: '43.4%', patternLabel: '圧縮＋分離', flags: { sPlus, v15Balance } };
    if (modelRate >= THRESHOLDS.top10) return { rank: 'S', rateLabel: '40.4%', patternLabel: '高スコア', flags: { sPlus, v15Balance } };
    if (v15Balance || modelRate >= THRESHOLDS.top30) return { rank: 'A', rateLabel: '38.5%', patternLabel: v15Balance ? 'v15適合' : '上位30%', flags: { sPlus, v15Balance } };
    if (modelRate >= THRESHOLDS.top50) return { rank: 'B', rateLabel: '36.4%', patternLabel: 'やや有利', flags: { sPlus, v15Balance } };
    return { rank: 'C', rateLabel: '32.7%', patternLabel: '通常域', flags: { sPlus, v15Balance } };
  }

  function makeReason(rank, features, flags) {
    if (rank === 'S+') return '4人気が3人気に強く接近しつつ、5人気とは適度に分離。4人気残りの最有力ゾーンです。';
    if (rank === 'S') return '29,162Rのスコアモデルで上位10%水準。4人気が複勝圏に残る期待が高い形です。';
    if (rank === 'A' && flags.v15Balance) return '既存v15 Wide45 Balance条件に適合。4人気残り率も全体平均を明確に上回るゾーンです。';
    if (rank === 'A') return '4人気残りスコア上位30%水準。買い目構成の中心に4人気を置きやすい形です。';
    if (rank === 'B') return '全体平均よりはやや有利ですが、S/Aほどの強い圧縮・分離シグナルはありません。';
    return '4人気残りとしては通常域。4人気中心の強調は控えめに扱う判定です。';
  }

  function calcFourthPlace(input) {
    const rows = normalizeRows(input?.rows);
    const fourth = rows[3] || {};
    const { inputReady, features } = calcFourthFeatures(rows);
    if (!inputReady) {
      return {
        inputReady: false,
        rank: 'C',
        rateLabel: '-',
        modelRateLabel: '-',
        patternLabel: '入力不足',
        reason: '4複勝判定には1〜10番人気の単勝オッズが必要です。',
        flags: { sPlus: false, v15Balance: false },
        indicators: { fourthHorseNo: fourth.horseNo || '', fourthWinOdds: fourth.winOdds },
        rankTable: RANK_TABLE,
      };
    }

    const model = calcModelRate(features);
    const rankInfo = calcFourthRank(features, model.rate);
    return {
      inputReady: true,
      rows,
      rank: rankInfo.rank,
      rateLabel: rankInfo.rateLabel,
      modelRate: model.rate,
      modelRateLabel: pct(model.rate),
      patternLabel: rankInfo.patternLabel,
      reason: makeReason(rankInfo.rank, features, rankInfo.flags),
      flags: rankInfo.flags,
      indicators: {
        fourthHorseNo: fourth.horseNo || '',
        fourthHorseName: fourth.horseName || '',
        fourthWinOdds: fourth.winOdds,
        secondWinOdds: features.o2,
        thirdWinOdds: features.o3,
        fifthWinOdds: features.o5,
        ratio43Win: features.r43,
        ratio54Win: features.r54,
        ratio42Win: features.r42,
        top4WinShare: features.top4,
        lower5to10Risk: features.lower5_10,
        entropy: features.entropy,
        hhi: features.hhi,
      },
      rankTable: RANK_TABLE,
      params: { thresholds: THRESHOLDS, baseRate: BASE_RATE },
    };
  }

  global.QuadWideFourthPlace = { calcFourthPlace, calcFourthFeatures, calcModelRate, params: { BASE_RATE, THRESHOLDS, RANK_TABLE } };
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * QUAD WIDE v18 追加5要素
 * 1) 4軸相手判定
 * 2) 4人気危険除外フィルター
 * 3) 4人気複勝安定度
 * 4) レース質分類
 * 5) 直前オッズ変動
 */
(function (global) {
  'use strict';

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    const s = String(value).replace(/[０-９．]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/,/g, '').trim();
    if (!s || s === '-') return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }
  function isPositive(n) { return Number.isFinite(n) && n > 0; }
  function safeDiv(a, b) { return isPositive(b) && Number.isFinite(a) ? a / b : NaN; }
  function sum(values) { return values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0); }
  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
  function pct1(n) { return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : '-'; }

  function normalizeRows(rows) {
    const out = (rows || []).slice(0, 10).map((row, index) => ({
      popularity: index + 1,
      horseNo: String(row.horseNo || '').trim(),
      horseName: String(row.horseName || '').trim(),
      winOdds: toNumber(row.winOdds),
      placeLower: toNumber(row.placeLower),
      placeUpper: toNumber(row.placeUpper),
    }));
    while (out.length < 10) out.push({ popularity: out.length + 1, horseNo: '', horseName: '', winOdds: NaN, placeLower: NaN, placeUpper: NaN });
    return out;
  }

  function calcMetrics(rows) {
    const odds = rows.map(r => r.winOdds);
    const inv = odds.map(o => isPositive(o) ? 1 / o : 0);
    const invSum = sum(inv);
    const share = inv.map(x => invSum > 0 ? x / invSum : NaN);
    const entropyParts = share.map(p => (Number.isFinite(p) && p > 0 ? p * Math.log(p) : 0));

    const pMid = rows.map(r => (isPositive(r.placeLower) && isPositive(r.placeUpper) ? (r.placeLower + r.placeUpper) / 2 : NaN));
    const pWidth = rows.map(r => (isPositive(r.placeLower) && isPositive(r.placeUpper) ? Math.max(r.placeUpper - r.placeLower, 0) : NaN));
    const pWidthRate = pWidth.map((w, idx) => safeDiv(w, pMid[idx]));

    return {
      rows,
      o1: odds[0], o2: odds[1], o3: odds[2], o4: odds[3], o5: odds[4], o6: odds[5],
      p4Mid: pMid[3], p3Mid: pMid[2], p5Mid: pMid[4], p6Mid: pMid[5],
      p4Width: pWidth[3], p4WidthRate: pWidthRate[3],
      r42: safeDiv(odds[3], odds[1]),
      r43: safeDiv(odds[3], odds[2]),
      r54: safeDiv(odds[4], odds[3]),
      r64: safeDiv(odds[5], odds[3]),
      pr43: safeDiv(pMid[3], pMid[2]),
      pr54: safeDiv(pMid[4], pMid[3]),
      top4: sum(share.slice(0, 4)),
      lower5to10: sum(share.slice(4, 10)),
      entropy: safeDiv(-sum(entropyParts), Math.log(share.filter(Number.isFinite).length || 10)),
      hhi: sum(share.map(p => Number.isFinite(p) ? p * p : 0)),
      share,
    };
  }

  function fourthRankInfo(rows) {
    try {
      return global.QuadWideFourthPlace ? global.QuadWideFourthPlace.calcFourthPlace({ rows }) : { rank: 'C', rateLabel: '-', flags: {} };
    } catch (e) {
      return { rank: 'C', rateLabel: '-', flags: {} };
    }
  }

  function balanceInfo(rows) {
    try {
      return global.Wide45Balance ? global.Wide45Balance.calcBalance({ racecourse: '東京', rows }) : { purchase: false };
    } catch (e) {
      return { purchase: false };
    }
  }

  function scoreToGrade(score) {
    if (score >= 75) return 'S';
    if (score >= 65) return 'A';
    if (score >= 55) return 'B';
    return 'C';
  }

  function assessStability(m) {
    let score = 60;
    const reasons = [];
    if (isPositive(m.p4Width) && m.p4Width <= 0.8) { score += 12; reasons.push('複勝レンジ幅が小さい'); }
    else if (isPositive(m.p4Width) && m.p4Width <= 1.5) { score += 5; reasons.push('複勝レンジ幅は許容'); }
    else if (isPositive(m.p4Width) && m.p4Width > 2.3) { score -= 12; reasons.push('複勝レンジ幅が広い'); }

    if (Number.isFinite(m.p4WidthRate) && m.p4WidthRate <= 0.35) score += 8;
    else if (Number.isFinite(m.p4WidthRate) && m.p4WidthRate >= 0.75) score -= 12;

    if (Number.isFinite(m.pr43) && m.pr43 <= 1.18) { score += 8; reasons.push('3人気複勝に接近'); }
    else if (Number.isFinite(m.pr43) && m.pr43 > 1.45) { score -= 10; reasons.push('3人気複勝から離れ気味'); }

    if (Number.isFinite(m.pr54) && m.pr54 >= 1.05 && m.pr54 <= 1.32) { score += 6; reasons.push('5人気との差も適度'); }
    else if (Number.isFinite(m.pr54) && m.pr54 < 1.02) { score -= 10; reasons.push('5人気が接近しすぎ'); }

    if (m.top4 >= 0.72 && m.top4 <= 0.84) score += 6;
    else if (m.lower5to10 > 0.33) score -= 8;

    score = clamp(score, 0, 100);
    const level = score >= 74 ? '高' : (score >= 58 ? '中' : '低');
    return {
      score,
      level,
      className: level === '高' ? 'high' : (level === '中' ? 'mid' : 'low'),
      short: level === '高' ? '複勝市場が安定' : (level === '中' ? '標準域' : 'ぶれ大きめ'),
      reasons,
    };
  }

  function assessDanger(m, stability) {
    let risk = 0.4;
    const reasons = [];
    if (Number.isFinite(m.r43) && m.r43 > 1.40) { risk += 1.4; reasons.push('4/3単勝倍率が広い'); }
    else if (Number.isFinite(m.r43) && m.r43 > 1.28) { risk += 0.7; reasons.push('4/3単勝倍率がやや広い'); }

    if (Number.isFinite(m.r54) && m.r54 < 1.03) { risk += 1.3; reasons.push('5人気が4人気に接近'); }
    else if (Number.isFinite(m.r54) && m.r54 < 1.08) { risk += 0.7; reasons.push('5人気との差が小さい'); }

    if (isPositive(m.o1) && m.o1 < 2.0 && m.top4 > 0.80) { risk += 1.0; reasons.push('1人気中心の決着圧力'); }
    if (m.lower5to10 > 0.34 || m.entropy > 0.92) { risk += 0.9; reasons.push('下位人気の割り込み余地'); }
    if (stability.level === '低') { risk += 1.1; reasons.push('4人気複勝の安定度が低い'); }
    if (Number.isFinite(m.p4WidthRate) && m.p4WidthRate > 0.80) { risk += 0.9; reasons.push('複勝レンジ相対幅が大きい'); }

    const level = risk >= 3.0 ? '高' : (risk >= 1.8 ? '中' : '低');
    return {
      score: risk,
      level,
      className: level === '低' ? 'low' : (level === '中' ? 'mid' : 'high'),
      short: level === '低' ? '除外圧は弱い' : (level === '中' ? '注意レベル' : '見送り寄り'),
      reasons,
    };
  }

  function classifyRace(m) {
    let type = '標準型';
    let short = '2-4と4-5を均衡評価';
    if (isPositive(m.o1) && m.o1 < 2.2 && Number.isFinite(m.o2 / m.o1) && (m.o2 / m.o1) > 1.8) {
      type = '1強型'; short = '2-4寄り';
    } else if (Number.isFinite(m.r43) && m.r43 > 1.45) {
      type = '上位分断型'; short = '4軸は慎重';
    } else if (m.top4 >= 0.76 && Number.isFinite(m.r54) && m.r54 >= 1.05 && m.r54 <= 1.45) {
      type = '上位安定型'; short = '2-4 / 3-4向き';
    } else if (m.lower5to10 > 0.34 || m.entropy > 0.92) {
      type = '混戦型'; short = '4-5 / 4-6妙味';
    } else if (m.top4 >= 0.66 && m.top4 < 0.76) {
      type = '中荒れ型'; short = '3-4 / 4-5向き';
    }
    return { type, short };
  }

  function computePairTable(m, context, raceType, danger) {
    const rankBonus = { 'S+': 12, 'S': 9, 'A': 6, 'B': 2, 'C': -2 }[context.fourthRank] || 0;
    const basePenalty = danger.level === '高' ? -6 : (danger.level === '中' ? -2 : 0);

    const table = [];
    let s14 = 50 + rankBonus * 0.4 + basePenalty;
    if (isPositive(m.o1) && m.o1 < 2.5) s14 += 16;
    if (m.top4 > 0.75) s14 += 10;
    if (raceType.type === '1強型') s14 += 6;
    if (raceType.type === '混戦型') s14 -= 10;
    if (isPositive(m.o1) && m.o1 > 4.2) s14 -= 10;
    table.push({ label: '1-4', score: clamp(s14, 0, 100) });

    let s24 = 55 + rankBonus + basePenalty;
    if (isPositive(m.o2) && m.o2 >= 3.5 && m.o2 <= 6.8) s24 += 12;
    if (Number.isFinite(m.r42) && m.r42 <= 1.8) s24 += 12;
    if (context.balancePurchase) s24 += 8;
    if (raceType.type === '1強型' || raceType.type === '上位安定型' || raceType.type === '標準型') s24 += 8;
    if (Number.isFinite(m.r42) && m.r42 > 2.4) s24 -= 14;
    table.push({ label: '2-4', score: clamp(s24, 0, 100) });

    let s34 = 52 + rankBonus * 0.8 + basePenalty;
    if (Number.isFinite(m.r43) && m.r43 >= 1.00 && m.r43 <= 1.18) s34 += 18;
    if (isPositive(m.o3) && m.o3 >= 4.0 && m.o3 <= 7.2) s34 += 9;
    if (raceType.type === '上位安定型' || raceType.type === '中荒れ型') s34 += 10;
    if (Number.isFinite(m.r43) && m.r43 > 1.50) s34 -= 16;
    table.push({ label: '3-4', score: clamp(s34, 0, 100) });

    let s45 = 50 + rankBonus * 0.7 + basePenalty;
    if (Number.isFinite(m.r54) && m.r54 >= 1.08 && m.r54 <= 1.35) s45 += 18;
    if (isPositive(m.o5) && m.o5 >= 6.0 && m.o5 <= 12.0) s45 += 10;
    if (raceType.type === '中荒れ型' || raceType.type === '混戦型' || raceType.type === '標準型') s45 += 10;
    if (Number.isFinite(m.r54) && m.r54 < 1.03) s45 -= 14;
    if (context.fourthRank === 'C') s45 -= 8;
    table.push({ label: '4-5', score: clamp(s45, 0, 100) });

    let s46 = 44 + rankBonus * 0.5 + basePenalty;
    if (m.lower5to10 > 0.28) s46 += 14;
    if (m.entropy > 0.90) s46 += 10;
    if (Number.isFinite(m.r64) && m.r64 <= 1.7) s46 += 8;
    if (m.top4 > 0.80) s46 -= 12;
    if (raceType.type === '混戦型') s46 += 8;
    table.push({ label: '4-6', score: clamp(s46, 0, 100) });

    table.forEach(item => { item.grade = scoreToGrade(item.score); });
    return table;
  }

  function compareSnapshots(currentRows, previousRows) {
    const prev = normalizeRows(previousRows || []);
    const cur = normalizeRows(currentRows || []);
    const ready = [cur[3]?.winOdds, cur[3]?.placeLower, cur[3]?.placeUpper, prev[3]?.winOdds, prev[3]?.placeLower, prev[3]?.placeUpper].every(isPositive);
    if (!ready) return { level: '未設定', short: '比較元なし', detail: '比較元を保存すると4人気の直前変動を評価します。' };

    const curMid = (cur[3].placeLower + cur[3].placeUpper) / 2;
    const prevMid = (prev[3].placeLower + prev[3].placeUpper) / 2;
    const curWidth = cur[3].placeUpper - cur[3].placeLower;
    const prevWidth = prev[3].placeUpper - prev[3].placeLower;
    const curR43 = safeDiv(cur[3].winOdds, cur[2].winOdds);
    const prevR43 = safeDiv(prev[3].winOdds, prev[2].winOdds);

    let score = 0;
    const reasons = [];
    if (cur[3].winOdds < prev[3].winOdds - 0.09) { score += 1.2; reasons.push('4人気単勝が締まった'); }
    else if (cur[3].winOdds > prev[3].winOdds + 0.09) { score -= 1.2; reasons.push('4人気単勝が甘くなった'); }

    if (curMid < prevMid - 0.04) { score += 1.0; reasons.push('4人気複勝中心値が低下'); }
    else if (curMid > prevMid + 0.04) { score -= 1.0; reasons.push('4人気複勝中心値が上昇'); }

    if (curWidth < prevWidth - 0.09) { score += 0.8; reasons.push('複勝レンジが締まった'); }
    else if (curWidth > prevWidth + 0.09) { score -= 0.8; reasons.push('複勝レンジが広がった'); }

    const curGap = Math.abs((curR43 || 9) - 1.12);
    const prevGap = Math.abs((prevR43 || 9) - 1.12);
    if (curGap + 0.02 < prevGap) { score += 0.7; reasons.push('3人気への接近度が改善'); }
    else if (curGap > prevGap + 0.02) { score -= 0.7; reasons.push('3人気との距離が開いた'); }

    const level = score > 1.3 ? '上昇' : (score < -1.3 ? '悪化' : '横ばい');
    return {
      level,
      short: level === '上昇' ? '4人気評価が改善' : (level === '悪化' ? '4人気評価が低下' : '大きな変化なし'),
      detail: reasons.join(' / ') || '大きな評価変化は出ていません。',
    };
  }

  function calcInsights(input) {
    const rows = normalizeRows(input?.rows);
    const ready = rows.slice(0, 6).every(r => isPositive(r.winOdds));
    if (!ready) {
      return {
        inputReady: false,
        mainPair: { label: '-', grade: '-' },
        supportPair: { label: '-', grade: '-' },
        valuePair: { label: '-', grade: '-' },
        pairTable: [],
        danger: { level: '-', short: '入力不足', className: 'mid' },
        stability: { level: '-', short: '入力不足', className: 'mid' },
        raceType: { type: '入力不足', short: '-' },
        momentum: { level: '未設定', short: '比較元なし' },
        summary: 'v18追加5要素の判定には、少なくとも1〜6番人気の単勝オッズが必要です。',
        indicators: {},
      };
    }

    const m = calcMetrics(rows);
    const fourPlace = input?.fourPlaceResult || fourthRankInfo(rows);
    const balance = input?.balanceResult || balanceInfo(rows);
    const stability = assessStability(m);
    const danger = assessDanger(m, stability);
    const raceType = classifyRace(m);
    const pairTable = computePairTable(m, { fourthRank: fourPlace.rank, balancePurchase: !!balance.purchase }, raceType, danger)
      .sort((a, b) => b.score - a.score);

    const mainPair = pairTable[0] || { label: '-', grade: '-' };
    const supportPair = pairTable[1] || { label: '-', grade: '-' };
    const valuePair = [...pairTable].sort((a, b) => {
      const aBias = /4-5|4-6/.test(a.label) ? 1 : 0;
      const bBias = /4-5|4-6/.test(b.label) ? 1 : 0;
      return (bBias - aBias) || (b.score - a.score);
    })[0] || { label: '-', grade: '-' };

    const momentum = compareSnapshots(rows, input?.compareRows);
    const summaryParts = [
      `4軸本線は ${mainPair.label} (${mainPair.grade})、補助は ${supportPair.label} (${supportPair.grade})、妙味は ${valuePair.label} (${valuePair.grade})。`,
      `4人気危険度は${danger.level}、複勝安定度は${stability.level}、レース質は${raceType.type}です。`,
      `直前比較は「${momentum.level}」で、${momentum.detail}`,
    ];

    return {
      inputReady: true,
      mainPair,
      supportPair,
      valuePair,
      pairTable,
      danger,
      stability,
      raceType,
      momentum,
      summary: summaryParts.join(' '),
      indicators: {
        ratio54Win: m.r54,
        fourthPlaceWidth: m.p4Width,
        fourthPlaceWidthRate: m.p4WidthRate,
        fourthPlaceMid: m.p4Mid,
      },
    };
  }

  global.QuadWideV18 = { calcInsights };
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * QUAD WIDE v18 追加判定エンジン
 * Adds: 4軸相手判定 / 危険除外 / 複勝安定度 / レース質分類 / 直前変動
 */
(function (global) {
  'use strict';

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    const s = String(value)
      .replace(/[０-９．]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/,/g, '')
      .trim();
    if (!s || s === '-') return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function isPositive(n) { return Number.isFinite(n) && n > 0; }
  function safeDiv(a, b) { return isPositive(b) && Number.isFinite(a) ? a / b : NaN; }
  function sum(values) { return values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0); }
  function avg(values) {
    const nums = values.filter(Number.isFinite);
    return nums.length ? sum(nums) / nums.length : NaN;
  }
  function fmt(n, digits = 1) { return Number.isFinite(n) ? n.toFixed(digits) : '-'; }
  function signed(n, digits = 1) {
    if (!Number.isFinite(n)) return '-';
    const v = n.toFixed(digits);
    return n > 0 ? `+${v}` : v;
  }
  function inRange(value, lower, upper) { return Number.isFinite(value) && value >= lower && value <= upper; }
  function clamp(value, lower, upper) {
    if (!Number.isFinite(value)) return NaN;
    return Math.max(lower, Math.min(upper, value));
  }

  function normalizeRows(rows) {
    const out = (rows || []).slice(0, 10).map((row, index) => ({
      popularity: index + 1,
      horseNo: String(row.horseNo || '').trim(),
      horseName: String(row.horseName || '').trim(),
      winOdds: toNumber(row.winOdds),
      placeLower: toNumber(row.placeLower),
      placeUpper: toNumber(row.placeUpper),
    }));
    while (out.length < 10) {
      out.push({ popularity: out.length + 1, horseNo: '', horseName: '', winOdds: NaN, placeLower: NaN, placeUpper: NaN });
    }
    return out;
  }

  function pairLabel(rows, a, b) {
    const x = rows[a - 1]?.horseNo || `${a}人気`;
    const y = rows[b - 1]?.horseNo || `${b}人気`;
    return `${x}-${y}`;
  }

  function calcFeatures(rows) {
    const odds = rows.map(r => r.winOdds);
    const inv = odds.map(o => safeDiv(1, o));
    const invSum = sum(inv);
    const share = inv.map(x => safeDiv(x, invSum));
    const placeAvg = rows.map(r => avg([r.placeLower, r.placeUpper]));
    const placeRange = rows.map((r, idx) => safeDiv(r.placeUpper - r.placeLower, placeAvg[idx]));
    const entropyParts = share.map(p => (Number.isFinite(p) && p > 0 ? p * Math.log(p) : 0));
    return {
      odds,
      share,
      placeAvg,
      placeRange,
      o1: odds[0], o2: odds[1], o3: odds[2], o4: odds[3], o5: odds[4], o6: odds[5],
      r21: safeDiv(odds[1], odds[0]),
      r32: safeDiv(odds[2], odds[1]),
      r43: safeDiv(odds[3], odds[2]),
      r54: safeDiv(odds[4], odds[3]),
      r64: safeDiv(odds[5], odds[3]),
      r42: safeDiv(odds[3], odds[1]),
      r41: safeDiv(odds[3], odds[0]),
      top3: sum(share.slice(0, 3)),
      top4: sum(share.slice(0, 4)),
      top5: sum(share.slice(0, 5)),
      lower5to10: sum(share.slice(4, 10)),
      entropy: safeDiv(-sum(entropyParts), Math.log(share.filter(Number.isFinite).length)),
      hhi: sum(share.map(p => Number.isFinite(p) ? p * p : 0)),
      p4: placeAvg[3],
      p3: placeAvg[2],
      p5: placeAvg[4],
      p4Range: placeRange[3],
      p43: safeDiv(placeAvg[3], placeAvg[2]),
      p54: safeDiv(placeAvg[4], placeAvg[3]),
    };
  }

  function calcRaceType(f) {
    if (!isPositive(f.o4)) return { label: '入力不足', code: 'missing', short: '入力不足', reason: '1〜10人気の単勝オッズが必要です。' };
    if (f.o1 <= 2.2 && (f.r21 >= 2.0 || f.top3 >= 0.66)) {
      return { label: '1強型', code: 'oneStrong', short: '1強', reason: '1人気の支持が強く、4人気は相手選別重視です。' };
    }
    if (f.r43 >= 1.55) {
      return { label: '上位分断型', code: 'split', short: '分断', reason: '3人気と4人気の間に差があり、4人気軸は慎重評価です。' };
    }
    if (f.lower5to10 >= 0.34 || f.entropy >= 0.92) {
      return { label: '混戦型', code: 'chaos', short: '混戦', reason: '下位人気まで支持が割れ、4人気の信頼は下がります。' };
    }
    if (f.r43 <= 1.22 && f.r54 >= 1.15 && inRange(f.top4, 0.64, 0.86)) {
      return { label: '上位安定型', code: 'stableTop', short: '安定', reason: '1〜4人気のまとまりが良く、4人気残りに向く形です。' };
    }
    if ((f.r54 <= 1.16 && f.o5 <= 10.5) || (f.top5 >= 0.72 && f.lower5to10 <= 0.30 && f.o1 >= 2.8)) {
      return { label: '中荒れ型', code: 'middle', short: '中荒れ', reason: '4〜5人気付近に妙味が出やすい形です。' };
    }
    return { label: '標準型', code: 'standard', short: '標準', reason: '極端な偏りはなく、各単独判定の通過状況を優先します。' };
  }

  function calcPlaceStability(f) {
    if (!isPositive(f.p4)) {
      return {
        label: '未入力', short: '未入力', score: NaN,
        rangeLabel: '-', reason: '4人気の複勝レンジ入力後に安定度を評価します。'
      };
    }
    let score = 72;
    score -= Math.max(0, f.p4Range - 0.28) * 95;
    score -= Math.max(0, f.p43 - 1.35) * 45;
    score += clamp((f.p54 - 1.05) * 24, -10, 12);
    score += clamp((2.7 - f.p4) * 7, -12, 12);
    score = Math.round(clamp(score, 0, 100));
    const label = score >= 72 ? '高' : score >= 52 ? '中' : '低';
    const rangeLabel = `${fmt(f.p4, 1)}倍 / 幅${fmt(f.p4Range, 2)}`;
    const reason = label === '高'
      ? '4人気の複勝レンジが締まり、市場の迷いが小さい形です。'
      : label === '中'
        ? '複勝面は標準域。単勝側の4複勝ランクと併用します。'
        : '複勝レンジが広め、または上位との差が大きく不安定です。';
    return { label, short: label, score, rangeLabel, reason };
  }

  function calcDanger(f, place, raceType) {
    let points = 0;
    const reasons = [];
    if (f.r43 >= 1.60) { points += 2; reasons.push('4/3差大'); }
    else if (f.r43 >= 1.35) { points += 1; reasons.push('4/3差やや大'); }
    if (f.r54 <= 1.04) { points += 1.5; reasons.push('5人気接近'); }
    else if (f.r54 <= 1.10) { points += 1; reasons.push('5人気やや接近'); }
    if (f.o4 >= 10.0) { points += 2; reasons.push('4人気オッズ高め'); }
    else if (f.o4 >= 8.0) { points += 1; reasons.push('4人気オッズやや高め'); }
    if (f.lower5to10 >= 0.36) { points += 1.5; reasons.push('下位荒れ圧'); }
    else if (f.lower5to10 >= 0.31) { points += 1; reasons.push('下位注意'); }
    if (place.label === '低') { points += 1; reasons.push('複勝不安定'); }
    if (raceType.code === 'split') { points += 1; reasons.push('上位分断'); }
    if (raceType.code === 'chaos') { points += 1; reasons.push('混戦'); }

    const level = points >= 4 ? '高' : points >= 2 ? '中' : '低';
    const action = level === '高' ? '4人気軸は見送り寄り' : level === '中' ? '金額抑制・単独判定優先' : '通常評価可能';
    return {
      level,
      points: Math.round(points * 10) / 10,
      action,
      reason: reasons.length ? reasons.join(' / ') : '明確な危険シグナルなし',
    };
  }

  function calcPartner(rows, f, raceType, danger) {
    const scores = {
      '1-4': 0,
      '2-4': 0,
      '3-4': 0,
      '4-5': 0,
      '4-6': 0,
    };

    scores['2-4'] += inRange(f.o2, 3.0, 7.0) ? 20 : 8;
    scores['2-4'] += f.r42 <= 1.75 ? 18 : f.r42 <= 2.35 ? 8 : -6;
    scores['2-4'] += raceType.code === 'oneStrong' ? 8 : 0;
    scores['2-4'] -= danger.level === '高' ? 8 : 0;

    scores['3-4'] += f.r43 <= 1.18 ? 24 : f.r43 <= 1.35 ? 12 : -6;
    scores['3-4'] += inRange(f.top4, 0.62, 0.86) ? 12 : 0;
    scores['3-4'] += raceType.code === 'stableTop' ? 8 : 0;

    scores['4-5'] += inRange(f.o4, 4.5, 9.5) ? 16 : 4;
    scores['4-5'] += inRange(f.r54, 1.12, 2.20) ? 18 : f.r54 < 1.08 ? 2 : 8;
    scores['4-5'] += raceType.code === 'middle' ? 12 : 0;
    scores['4-5'] += raceType.code === 'chaos' ? 4 : 0;

    scores['1-4'] += f.o1 <= 2.6 ? 18 : f.o1 <= 3.5 ? 8 : 0;
    scores['1-4'] += raceType.code === 'oneStrong' ? 12 : 0;
    scores['1-4'] -= f.r41 >= 3.8 ? 6 : 0;

    scores['4-6'] += raceType.code === 'chaos' ? 10 : 0;
    scores['4-6'] += f.r64 <= 1.75 ? 8 : 0;
    scores['4-6'] -= 4;

    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const mainKey = ranked[0][0];
    const subKey = ranked[1][0];
    const valueKey = ranked.find(([k]) => k === '4-5') ? '4-5' : ranked[2][0];
    const labelMap = {
      '1-4': pairLabel(rows, 1, 4),
      '2-4': pairLabel(rows, 2, 4),
      '3-4': pairLabel(rows, 3, 4),
      '4-5': pairLabel(rows, 4, 5),
      '4-6': pairLabel(rows, 4, 6),
    };
    const style = mainKey === '4-5' ? '妙味重視' : mainKey === '1-4' ? '安全寄り' : mainKey === '2-4' ? '本線型' : mainKey === '3-4' ? '接近型' : '荒れ補助';
    const caution = danger.level === '高' ? '危険度高：相手以前に4軸慎重' : (scores['4-6'] >= 12 ? `荒れ補助 ${labelMap['4-6']}` : '過度な点数拡大は非推奨');
    return {
      mainKey, subKey, valueKey,
      mainPair: labelMap[mainKey],
      subPair: labelMap[subKey],
      valuePair: labelMap[valueKey],
      style,
      caution,
      scores,
    };
  }

  function calcMovement(currentRows, previousRows) {
    if (!Array.isArray(previousRows) || previousRows.length < 5) {
      return { label: '未保存', short: '未保存', score: NaN, summary: '比較用データなし', detail: '「現在値を保存」後、次回貼り付け時に変動を判定します。' };
    }
    const prev = normalizeRows(previousRows);
    const cf = calcFeatures(currentRows);
    const pf = calcFeatures(prev);
    if (!isPositive(cf.o4) || !isPositive(pf.o4)) {
      return { label: '入力不足', short: '入力不足', score: NaN, summary: '比較不可', detail: '現在値または保存値の4人気オッズが不足しています。' };
    }
    let score = 0;
    const parts = [];
    const dWin = cf.o4 - pf.o4;
    const dP4 = cf.p4 - pf.p4;
    const dRange = cf.p4Range - pf.p4Range;
    const dR43 = cf.r43 - pf.r43;
    const dR54 = cf.r54 - pf.r54;
    if (dWin <= -0.2) { score += 1.2; parts.push(`単勝締まり${signed(dWin, 1)}`); }
    else if (dWin >= 0.2) { score -= 1.2; parts.push(`単勝緩み${signed(dWin, 1)}`); }
    if (Number.isFinite(dP4)) {
      if (dP4 <= -0.10) { score += 1.0; parts.push('複勝締まり'); }
      else if (dP4 >= 0.10) { score -= 1.0; parts.push('複勝緩み'); }
    }
    if (Number.isFinite(dRange)) {
      if (dRange <= -0.05) { score += 0.6; parts.push('レンジ改善'); }
      else if (dRange >= 0.05) { score -= 0.6; parts.push('レンジ悪化'); }
    }
    if (Number.isFinite(dR43)) {
      if (dR43 <= -0.04) { score += 0.7; parts.push('3人気へ接近'); }
      else if (dR43 >= 0.04) { score -= 0.7; parts.push('3人気から離脱'); }
    }
    if (Number.isFinite(dR54)) {
      if (dR54 >= 0.05) { score += 0.4; parts.push('5人気と分離'); }
      else if (dR54 <= -0.05) { score -= 0.4; parts.push('5人気接近'); }
    }
    const label = score >= 1.3 ? '上昇' : score <= -1.3 ? '悪化' : '横ばい';
    return {
      label,
      short: label,
      score: Math.round(score * 10) / 10,
      summary: parts.length ? parts.slice(0, 2).join(' / ') : '大きな変動なし',
      detail: parts.length ? parts.join(' / ') : '4人気周辺の市場評価は概ね横ばいです。',
      deltas: { dWin, dP4, dRange, dR43, dR54 },
    };
  }

  function calcOverall(fourPlace, danger, place, movement) {
    const rank = fourPlace?.rank || 'C';
    let label = '参考';
    let tone = 'neutral';
    if (danger.level === '高') { label = '見送り警戒'; tone = 'danger'; }
    else if ((rank === 'S+' || rank === 'S') && danger.level === '低' && place.label !== '低') { label = '強発動候補'; tone = 'strong'; }
    else if ((rank === 'S+' || rank === 'S' || rank === 'A') && danger.level !== '高') { label = '発動候補'; tone = 'good'; }
    else if (rank === 'B' && danger.level === '低') { label = '条件付き'; tone = 'watch'; }
    if (movement.label === '悪化' && tone !== 'danger') { label = `${label}・直前注意`; tone = 'watch'; }
    if (movement.label === '上昇' && (tone === 'good' || tone === 'strong')) { label = `${label}＋上昇`; }
    return { label, tone };
  }

  function calcAdvanced(input, previousInput) {
    const rows = normalizeRows(input?.rows);
    const inputReady = rows.slice(0, 10).every(r => isPositive(r.winOdds));
    if (!inputReady) {
      return {
        inputReady: false,
        overall: { label: '入力不足', tone: 'neutral' },
        partner: { mainPair: '-', subPair: '-', valuePair: '-', style: '-', caution: '1〜10人気の単勝オッズが必要です。', scores: {} },
        danger: { level: '-', reason: '入力不足', action: '-' },
        placeStability: { label: '-', rangeLabel: '-', reason: '入力不足' },
        raceType: { label: '入力不足', reason: '入力不足' },
        movement: { label: '未保存', summary: '比較用データなし', detail: '比較用データなし' },
        features: {},
      };
    }
    const f = calcFeatures(rows);
    const raceType = calcRaceType(f);
    const placeStability = calcPlaceStability(f);
    const danger = calcDanger(f, placeStability, raceType);
    const partner = calcPartner(rows, f, raceType, danger);
    const previousRows = previousInput?.rows || previousInput || null;
    const movement = calcMovement(rows, previousRows);
    const fourPlace = global.QuadWideFourthPlace ? global.QuadWideFourthPlace.calcFourthPlace(input) : { rank: 'C' };
    const overall = calcOverall(fourPlace, danger, placeStability, movement);
    return {
      inputReady,
      rows,
      features: f,
      fourPlace,
      overall,
      partner,
      danger,
      placeStability,
      raceType,
      movement,
      indicators: {
        ratio43Win: f.r43,
        ratio54Win: f.r54,
        ratio42Win: f.r42,
        top4WinShare: f.top4,
        lower5to10Risk: f.lower5to10,
        fourthPlaceAvg: f.p4,
        fourthPlaceRange: f.p4Range,
      },
    };
  }

  global.QuadWideV18 = { calcAdvanced, calcMovement, calcRaceType, calcPlaceStability, calcDanger, calcPartner };
})(typeof window !== 'undefined' ? window : globalThis);
