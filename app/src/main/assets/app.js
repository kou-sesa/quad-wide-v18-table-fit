(function () {
  'use strict';

  const $ = sel => document.querySelector(sel);
  const tbody = $('#oddsRows');
  const resultBox = $('#resultBox');
  const fourFiveResultBox = $('#fourFiveResultBox');
  const balanceResultBox = $('#balanceResultBox');
  const fourPlaceResultBox = $('#fourPlaceResultBox');
  const v18CoreBox = $('#v18CoreBox');
  const v18SignalBox = $('#v18SignalBox');
  const balanceConditionBox = $('#balanceConditionBox');
  const detailsBox = $('#detailsBox');
  const SNAPSHOT_KEY = 'quadWideV18Snapshot';

  function buildRows() {
    tbody.innerHTML = '';
    for (let i = 0; i < 10; i += 1) {
      const tr = document.createElement('tr');
      if (i === 3) tr.classList.add('focus-rank-row');
      tr.innerHTML = `
        <td class="rank">${i + 1}</td>
        <td><input inputmode="numeric" class="horseNo" aria-label="${i + 1}番人気 馬番"></td>
        <td><input class="horseName" aria-label="${i + 1}番人気 馬名"></td>
        <td><input inputmode="decimal" class="winOdds" aria-label="${i + 1}番人気 単勝"></td>
        <td><input inputmode="decimal" class="placeLower" aria-label="${i + 1}番人気 複勝下限"></td>
        <td><input inputmode="decimal" class="placeUpper" aria-label="${i + 1}番人気 複勝上限"></td>`;
      tbody.appendChild(tr);
    }
  }

  function setRows(rows) {
    [...tbody.querySelectorAll('tr')].forEach((tr, idx) => {
      const row = rows[idx] || {};
      tr.querySelector('.horseNo').value = row.horseNo ?? '';
      tr.querySelector('.horseName').value = row.horseName ?? '';
      tr.querySelector('.winOdds').value = row.winOdds ?? '';
      tr.querySelector('.placeLower').value = row.placeLower ?? '';
      tr.querySelector('.placeUpper').value = row.placeUpper ?? '';
    });
  }

  function readRows() {
    return [...tbody.querySelectorAll('tr')].map(tr => ({
      horseNo: tr.querySelector('.horseNo').value,
      horseName: tr.querySelector('.horseName').value,
      winOdds: tr.querySelector('.winOdds').value,
      placeLower: tr.querySelector('.placeLower').value,
      placeUpper: tr.querySelector('.placeUpper').value,
    }));
  }

  function getSnapshot() {
    try {
      const raw = localStorage.getItem(SNAPSHOT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSnapshot(rows) {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ rows, savedAt: new Date().toISOString() }));
  }

  function clearSnapshot() {
    localStorage.removeItem(SNAPSHOT_KEY);
  }

  function snapshotLabel(snapshot) {
    if (!snapshot?.savedAt) return '比較用データなし';
    const d = new Date(snapshot.savedAt);
    if (Number.isNaN(d.getTime())) return '保存済み';
    return `保存済み ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function fmt(n, digits = 1) {
    return Number.isFinite(n) ? n.toFixed(digits) : '-';
  }

  function yen(n) {
    return Number.isFinite(n) ? `${Math.round(n).toLocaleString()}円` : '-';
  }

  function pct(n) {
    return Number.isFinite(n) ? `${(n * 100).toFixed(2)}%` : '-';
  }

  function okNg(ok) {
    return ok ? '<strong class="ok">OK</strong>' : '<strong class="ng">NG</strong>';
  }

  function cleanAttentionMessage(message) {
    return String(message || '').replace(/^注意[：:\s]*/, '');
  }

  function shortV12State(state) {
    const map = {
      'v12高信頼コア購入': '高信頼コア',
      'v12近接復活購入': '近接復活',
      'v12複勝レンジ安定復活購入': '複勝安定',
      'スコア不足で見送り': '条件未通過',
      '対象外競馬場': '対象外',
      '入力不足': '入力不足',
    };
    return map[state] || state;
  }

  function shortFourFiveState(state) {
    const map = {
      '4-5単独型購入': '条件通過',
      '1番人気単勝条件外': '1人気条件外',
      '4番人気単勝条件外': '4人気条件外',
      '対象外競馬場': '対象外',
      '入力不足': '入力不足',
    };
    return map[state] || state;
  }

  function renderV12(result) {
    const decisionClass = result.purchase ? 'purchase' : 'skip';
    resultBox.innerHTML = `
      <h2 class="strategy-title v12-title">現行v12</h2>
      <div class="decision ${decisionClass}">${result.decision}</div>
      <div class="grid result-grid">
        <div><span>買い目</span><strong>${result.buy}</strong></div>
        <div><span>スコア</span><strong>${fmt(result.totalScore, 1)}</strong></div>
        <div><span>理由</span><strong>${shortV12State(result.raceState)}</strong></div>
        <div><span>金額</span><strong>${yen(result.stake)}</strong></div>
      </div>
      ${result.attentionMessage ? `<div class="alert warn"><strong>注意</strong><br>${cleanAttentionMessage(result.attentionMessage)}</div>` : ''}
      <p class="reason">${result.reason}</p>`;
  }

  function renderFourFiveSingle(result) {
    const decisionClass = result.purchase ? 'purchase' : 'skip';
    const q = result.indicators;
    fourFiveResultBox.innerHTML = `
      <h2 class="strategy-title four-five-title">V12 Wide4-5</h2>
      <div class="decision ${decisionClass}">${result.decision}</div>
      <div class="grid result-grid four-five-result-grid">
        <div><span>買い目</span><strong>${result.buy}</strong></div>
        <div><span>条件</span><strong>${shortFourFiveState(result.raceState)}</strong></div>
        <div><span>4人気</span><strong>${q.fourthHorseNo ? `${q.fourthHorseNo}番/${fmt(q.fourthWinOdds, 1)}倍` : '-'}</strong></div>
        <div><span>金額</span><strong>${yen(result.stake)}</strong></div>
      </div>
      <p class="reason">${result.reason}</p>`;
  }

  function renderBalanceBuyLines(result) {
    const buys = result.purchase ? result.buys : result.allBuys;
    return buys.map(b => `
      <div>
        <span>${b.label}</span>
        <strong>${result.purchase ? b.pair : '見送り'} / ${result.purchase ? yen(b.stake) : '-'}</strong>
      </div>`).join('');
  }

  function renderFourPlace(result) {
    const decisionClass = result.rank === 'C' ? 'skip' : 'purchase';
    const q = result.indicators || {};
    const rankClass = String(result.rank || 'C').replace('+', 'plus').toLowerCase();
    const flags = result.flags || {};
    const rankGuide = (result.rankTable || []).map(r => `
        <div class="rank-guide-item ${r.rank === result.rank ? 'active' : ''}">
          <span>${r.rank}</span><strong>${r.rate}</strong>
        </div>`).join('');
    fourPlaceResultBox.innerHTML = `
      <h2 class="strategy-title four-place-title">4複勝判定</h2>
      <div class="four-place-main">
        <div class="rank-badge rank-${rankClass}">${result.rank}</div>
        <div class="rank-summary">
          <span>目安出現率</span>
          <strong>${result.rateLabel}</strong>
        </div>
      </div>
      <div class="grid result-grid four-place-result-grid">
        <div><span>4人気</span><strong>${q.fourthHorseNo ? `${q.fourthHorseNo}番/${fmt(q.fourthWinOdds, 1)}倍` : '-'}</strong></div>
        <div><span>モデル値</span><strong>${result.modelRateLabel}</strong></div>
        <div><span>判定軸</span><strong>${result.patternLabel}</strong></div>
        <div><span>S+条件</span><strong>${flags.sPlus ? '通過' : '未通過'}</strong></div>
      </div>
      <div class="rank-guide">${rankGuide}</div>
      <p class="reason">${result.reason}</p>`;
  }


  function renderV18Core(result) {
    const tone = result.overall?.tone || 'neutral';
    const partner = result.partner || {};
    const rank = result.fourPlace?.rank || '-';
    const rate = result.fourPlace?.rateLabel || '-';
    v18CoreBox.innerHTML = `
      <h2 class="strategy-title v18-core-title v18-core-title-two-line"><span>v18総合</span><span>4軸相手</span></h2>
      <div class="v18-overall tone-${tone}">${result.overall?.label || '-'}</div>
      <div class="grid result-grid v18-core-grid">
        <div><span>4複勝</span><strong>${rank} / ${rate}</strong></div>
        <div><span>本線相手</span><strong>${partner.mainPair || '-'}</strong></div>
        <div><span>補助相手</span><strong>${partner.subPair || '-'}</strong></div>
        <div><span>妙味相手</span><strong>${partner.valuePair || '-'}</strong></div>
      </div>
      <div class="v18-partner-foot">
        <span>${partner.style || '-'}</span>
        <strong>${partner.caution || '-'}</strong>
      </div>`;
  }

  function renderV18Signals(result, snapshot) {
    const d = result.danger || {};
    const p = result.placeStability || {};
    const r = result.raceType || {};
    const m = result.movement || {};
    const dangerClass = d.level === '高' ? 'danger' : d.level === '中' ? 'watch' : 'good';
    const moveClass = m.label === '上昇' ? 'good' : m.label === '悪化' ? 'danger' : 'watch';
    v18SignalBox.innerHTML = `
      <h2 class="strategy-title v18-signal-title">v18 追加5要素</h2>
      <div class="signal-list">
        <div class="signal-item signal-${dangerClass}"><span>危険度</span><strong>${d.level || '-'}</strong><em>${d.action || d.reason || '-'}</em></div>
        <div class="signal-item"><span>複勝安定度</span><strong>${p.label || '-'}</strong><em>${p.rangeLabel || '-'}</em></div>
        <div class="signal-item"><span>レース質</span><strong>${r.label || '-'}</strong><em>${r.reason || '-'}</em></div>
        <div class="signal-item signal-${moveClass}"><span>直前変動</span><strong>${m.label || '-'}</strong><em>${m.summary || '-'}</em></div>
      </div>
      <div class="snapshot-status">${snapshotLabel(snapshot)} / ${m.detail || '-'}</div>`;
  }

  function renderBalance(result) {
    const decisionClass = result.purchase ? 'purchase' : 'skip';
    balanceResultBox.innerHTML = `
      <h2 class="strategy-title balance-title">Wide45 Balance</h2>
      <div class="decision ${decisionClass}">${result.decision}</div>
      <div class="grid result-grid balance-result-grid">
        <div><span>判定</span><strong>${result.raceState}</strong></div>
        <div><span>合計投資</span><strong>${yen(result.totalStake)}</strong></div>
        ${renderBalanceBuyLines(result)}
      </div>
      <p class="reason">${result.reason}</p>`;
  }

  function renderBalanceConditions(result) {
    const q = result.indicators;
    const p = result.params;
    balanceConditionBox.innerHTML = `
      <h2 class="strategy-title condition-title">Wide45 Balance<br>発動条件</h2>
      <div class="condition-list">
        <div><span>1人気 ${p.firstWinLower.toFixed(1)}〜${p.firstWinUpper.toFixed(1)}倍</span><strong>${fmt(q.firstWinOdds, 1)}倍 ${okNg(result.flags.firstWinOk)}</strong></div>
        <div><span>2人気 ${p.secondWinLower.toFixed(1)}〜${p.secondWinUpper.toFixed(1)}倍</span><strong>${fmt(q.secondWinOdds, 1)}倍 ${okNg(result.flags.secondWinOk)}</strong></div>
        <div><span>4人気 ${p.fourthWinLower.toFixed(1)}〜${p.fourthWinUpper.toFixed(1)}倍</span><strong>${fmt(q.fourthWinOdds, 1)}倍 ${okNg(result.flags.fourthWinOk)}</strong></div>
      </div>`;
  }


  function renderDetails(v12Result, fourFiveResult, balanceResult, fourPlaceResult, advancedResult) {
    const q = v12Result.indicators;
    const s = v12Result.scoreItems;
    const q45 = fourFiveResult.indicators;
    const qb = balanceResult.indicators;
    detailsBox.innerHTML = `
      <h2>参考指標</h2>
      <div class="details-grid">
        <div>1番人気：<strong>${qb.firstHorseNo ? `${qb.firstHorseNo}番 / ${fmt(qb.firstWinOdds, 1)}倍` : '-'}</strong></div>
        <div>2番人気：<strong>${q.secondHorseNo ? `${q.secondHorseNo}番 / ${v12Result.rows[1]?.winOdds ?? '-'}倍` : '-'}</strong></div>
        <div>3番人気：<strong>${qb.thirdHorseNo ? `${qb.thirdHorseNo}番 / ${fmt(qb.thirdWinOdds, 1)}倍` : '-'}</strong></div>
        <div>4番人気：<strong>${q.fourthHorseNo ? `${q.fourthHorseNo}番 / ${v12Result.rows[3]?.winOdds ?? '-'}倍` : '-'}</strong></div>
        <div>5番人気：<strong>${q45.fifthHorseNo ? `${q45.fifthHorseNo}番 / ${fmt(q45.fifthWinOdds, 1)}倍` : '-'}</strong></div>
        <div>V12 Wide4-5：<strong>${fourFiveResult.decision}</strong></div>
        <div>Balance：<strong>${balanceResult.decision}</strong></div>
        <div>4複勝ランク：<strong>${fourPlaceResult?.rank || '-'}</strong></div>
        <div>v18総合：<strong>${advancedResult?.overall?.label || '-'}</strong></div>
        <div>4軸本線：<strong>${advancedResult?.partner?.mainPair || '-'}</strong></div>
        <div>危険度：<strong>${advancedResult?.danger?.level || '-'}</strong></div>
        <div>複勝安定度：<strong>${advancedResult?.placeStability?.label || '-'}</strong></div>
        <div>レース質：<strong>${advancedResult?.raceType?.label || '-'}</strong></div>
        <div>直前変動：<strong>${advancedResult?.movement?.label || '-'}</strong></div>
        <div>2-4単勝倍率：<strong>${fmt(q.ratio24Win, 3)}</strong></div>
        <div>3-4単勝倍率：<strong>${fmt(qb.ratio34Win, 3)}</strong></div>
        <div>4-5単勝倍率：<strong>${fmt(q45.ratio45Win, 3)}</strong></div>
        <div class="${v12Result.attentionMessage ? 'danger-indicator' : ''}">4/3単勝倍率：<strong>${fmt(q.ratio43Win, 3)}</strong></div>
        <div>上位4集中度：<strong>${pct(q.top4WinShare)}</strong></div>
        <div>下位5-10リスク：<strong>${pct(q.lower5to10Risk)}</strong></div>
        <div>複勝レンジ不安定度：<strong>${fmt(q.placeRangeInstability, 3)}</strong></div>
      </div>
      <h2>v12スコア項目</h2>
      <div class="details-grid compact">
        <div>2番人気軸信頼度：${fmt(s.secondAxis, 1)}</div>
        <div>4番人気圏内力：${fmt(s.fourthStrength, 1)}</div>
        <div>2-4 / 4-3相対バランス：${fmt(s.relativeBalance, 1)}</div>
        <div>4-5分離度：${fmt(s.fourFiveSeparation, 1)}</div>
        <div>上位4集中度・下位リスク：${fmt(s.top4Concentration, 1)}</div>
        <div>1人気圧迫リスク：${fmt(s.favoritePressure, 1)}</div>
        <div>市場整合性：${fmt(s.marketConsistency, 1)}</div>
        <div>複勝安定度：${fmt(s.placeStability, 1)}</div>
        <div>市場エントロピー適正：${fmt(s.entropy, 1)}</div>
        <div>HHI市場集中度：${fmt(s.hhi, 1)}</div>
      </div>`;
  }


  function forceTableRepaint() {
    const targets = [
      document.querySelector('.odds-table-card'),
      document.querySelector('.table-wrap'),
      document.querySelector('#oddsRows'),
    ].filter(Boolean);

    if (!targets.length) return;

    const repaintOnce = () => {
      targets.forEach(el => {
        el.style.willChange = 'transform, opacity';
        el.style.transform = 'translateZ(0)';
        el.style.opacity = '0.9999';
      });

      // Force layout calculation before releasing the temporary transform.
      void document.body.offsetHeight;

      requestAnimationFrame(() => {
        targets.forEach(el => {
          el.style.transform = '';
          el.style.opacity = '';
          el.style.willChange = '';
        });
      });
    };

    requestAnimationFrame(repaintOnce);
    setTimeout(repaintOnce, 60);
    setTimeout(repaintOnce, 180);
  }

  function calculate() {
    const input = {
      racecourse: '東京',
      rows: readRows(),
    };
    const snapshot = getSnapshot();
    const v12Result = window.V12Strategy.calcStrategy(input);
    const fourFiveResult = window.V12Strategy.calcFourFiveSingle(input);
    const balanceResult = window.Wide45Balance.calcBalance(input);
    const fourPlaceResult = window.QuadWideFourthPlace.calcFourthPlace(input);
    const advancedResult = window.QuadWideV18.calcAdvanced(input, snapshot);
    renderV12(v12Result);
    renderFourPlace(fourPlaceResult);
    renderV18Core(advancedResult);
    renderV18Signals(advancedResult, snapshot);
    renderFourFiveSingle(fourFiveResult);
    renderBalance(balanceResult);
    renderBalanceConditions(balanceResult);
    renderDetails(v12Result, fourFiveResult, balanceResult, fourPlaceResult, advancedResult);
    forceTableRepaint();
  }

  function clearRows() {
    setRows(Array.from({ length: 10 }, () => ({})));
    calculate();
  }

  function normalizeTextValue(value) {
    return String(value ?? '')
      .replace(/[０-９．]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/[－―–—〜～]/g, '-')
      .replace(/\u00a0/g, ' ')
      .trim();
  }

  function isHeaderOrNoise(line) {
    return /^(人気|馬番|馬名|単勝|複勝|結果|買い方|移動|ページTOP|\s*-+\s*)/.test(line) ||
      /単勝・複勝オッズ/.test(line) ||
      /複勝\(.*払い\)/.test(line);
  }

  function parsePlaceRange(value) {
    const normalized = normalizeTextValue(value);
    const m = normalized.match(/([0-9]+(?:\.[0-9]+)?)\s*-\s*([0-9]+(?:\.[0-9]+)?)/);
    if (!m) return null;
    return { lower: m[1], upper: m[2] };
  }

  function parseOddsLine(line) {
    const normalized = normalizeTextValue(line);
    const m = normalized.match(/([0-9]+(?:\.[0-9]+)?)\s+([0-9]+(?:\.[0-9]+)?)\s*-\s*([0-9]+(?:\.[0-9]+)?)/);
    if (!m) return null;
    return { winOdds: m[1], placeLower: m[2], placeUpper: m[3] };
  }

  function parseOneLine(cols) {
    if (cols.length < 5) return null;
    const rank = Number(normalizeTextValue(cols[0]));
    const horseNo = normalizeTextValue(cols[1]);
    if (!Number.isFinite(rank) || rank < 1 || !/^\d+$/.test(horseNo)) return null;
    const range = parsePlaceRange(cols[cols.length - 1]);
    if (!range) return null;
    const winOdds = normalizeTextValue(cols[cols.length - 2]);
    const horseName = normalizeTextValue(cols.slice(2, cols.length - 2).join(' '));
    if (!winOdds) return null;
    return { horseNo, horseName, winOdds, placeLower: range.lower, placeUpper: range.upper };
  }

  function parseJRAPasteText(text) {
    const rawLines = String(text || '')
      .split(/\r?\n/)
      .map(normalizeTextValue)
      .filter(Boolean)
      .filter(line => !isHeaderOrNoise(line));

    const rows = [];
    for (let i = 0; i < rawLines.length && rows.length < 10; i += 1) {
      const line = rawLines[i];
      const cols = line.split(/\t|,/).map(normalizeTextValue).filter(Boolean);
      const oneLine = parseOneLine(cols);
      if (oneLine) {
        rows.push(oneLine);
        continue;
      }

      const rankHorse = line.match(/^(\d{1,2})\s+(\d{1,2})\s*$/);
      if (!rankHorse) continue;
      const rank = Number(rankHorse[1]);
      const horseNo = rankHorse[2];
      if (!Number.isFinite(rank) || rank < 1 || !/^\d+$/.test(horseNo)) continue;

      let horseName = '';
      let odds = null;
      let j = i + 1;
      while (j < rawLines.length) {
        const next = rawLines[j];
        const nextOdds = parseOddsLine(next);
        if (nextOdds) {
          odds = nextOdds;
          break;
        }
        if (/^\d{1,2}\s+\d{1,2}\s*$/.test(next)) break;
        if (!horseName) horseName = next;
        j += 1;
      }
      if (odds) {
        rows.push({ horseNo, horseName, ...odds });
        i = j;
      }
    }
    return rows;
  }

  function clearPasteArea() {
    const pasteArea = $('#pasteArea');
    const message = $('#pasteMessage');
    if (pasteArea) pasteArea.value = '';
    if (message) message.textContent = '';
  }

  function clearPasteAndRows() {
    clearPasteArea();
    clearRows();
  }

  function parsePaste() {
    const text = $('#pasteArea').value;
    const parsed = parseJRAPasteText(text);
    const message = $('#pasteMessage');

    if (!parsed.length) {
      if (message) message.textContent = '貼り付け内容を読み取れませんでした。JRA公式の人気順オッズ部分をそのまま貼り付けてください。';
      return;
    }

    setRows(parsed);
    calculate();
    if (message) {
      message.textContent = `${parsed.length}頭分を反映しました。${parsed.length < 10 ? '10頭未満のため、未入力行があります。' : ''}`;
    }
  }


  function saveCurrentSnapshot() {
    const rows = readRows();
    setSnapshot(rows);
    const message = $('#pasteMessage');
    if (message) message.textContent = '直前比較用に現在値を保存しました。';
    calculate();
  }

  function clearCurrentSnapshot() {
    clearSnapshot();
    const message = $('#pasteMessage');
    if (message) message.textContent = '比較データをクリアしました。';
    calculate();
  }

  window.ComboApp = { parseJRAPasteText };

  document.addEventListener('DOMContentLoaded', () => {
    buildRows();
    calculate();
    forceTableRepaint();
    $('#pasteButton').addEventListener('click', parsePaste);
    $('#resetButton').addEventListener('click', clearPasteAndRows);
    $('#snapshotSaveButton').addEventListener('click', saveCurrentSnapshot);
    $('#snapshotClearButton').addEventListener('click', clearCurrentSnapshot);
    tbody.addEventListener('input', calculate);
  });
})();
