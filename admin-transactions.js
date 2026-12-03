// ============================================================================
// SCRIMZONE ADMIN MODULE — TRANSACTIONS (FINANCE & ACCOUNTING OVERVIEW)
// Exact Reference Match: Hero Banner, Transactions Overview KPIs (Today Deposit,
// Today Withdrawal, Total Deposit, Total Withdrawal + Net Platform Profit),
// Dual Smooth SVG Area Trend Charts (Today / 7 Days / Month / All + Hover),
// Transaction History with Time Period, Type, Status, Search, Filter, PDF/CSV,
// and Click-to-Inspect Transaction Audit Drill-Down Modal.
// ============================================================================

const DEFAULT_TXN_HERO_BANNER = 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&q=85';

function _fmtTxnRupee(val) {
  const n = Number(val) || 0;
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function _fmtTxnShortRupee(val) {
  const n = Number(val) || 0;
  if (n >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
  if (n >= 1000) return '₹' + (n / 1000).toFixed(1) + 'k';
  return '₹' + Math.round(n);
}

function _fmtTxnDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const datePart = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${datePart}, ${timePart}`;
}

function _isTodayDate(iso) {
  if (!iso) return false;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function _isApprovedRow(r) {
  const s = String(r?.status || '').toLowerCase().trim();
  return ['approved', 'completed', 'paid', 'success'].includes(s);
}

function _normLedgerStatus(rawStatus) {
  const s = String(rawStatus || 'success').toLowerCase().trim();
  if (['approved', 'completed', 'paid', 'success'].includes(s)) return { key: 'success', label: 'Success', bg: '#ecfdf5', color: '#059669' };
  if (['rejected', 'failed', 'cancelled', 'declined'].includes(s)) return { key: 'rejected', label: 'Rejected', bg: '#fef2f2', color: '#dc2626' };
  return { key: 'pending', label: 'Pending', bg: '#fffbeb', color: '#d97706' };
}

function _normLedgerType(rawType, desc = '') {
  const t = String(rawType || '').toLowerCase().trim();
  const d = String(desc || '').toLowerCase();
  if (t.includes('win') || t.includes('prize')) return { key: 'winnings', label: 'Winnings', bg: '#fef3c7', color: '#b45309' };
  if (t.includes('entry') || t.includes('join') || d.includes('joined tournament') || d.includes('entry')) {
    return { key: 'tournament_entry', label: 'Tournament entry', bg: '#dbeafe', color: '#1d4ed8' };
  }
  if (t.includes('deposit') || t.includes('add_money')) return { key: 'deposit', label: 'Deposit', bg: '#ecfdf5', color: '#059669' };
  if (t.includes('withdraw') || t.includes('payout')) return { key: 'withdrawal', label: 'Withdrawal', bg: '#f3e8ff', color: '#7c3aed' };
  if (t.includes('refund')) return { key: 'refund', label: 'Refund', bg: '#e0f2fe', color: '#0369a1' };
  if (t.includes('bonus') || t.includes('reward') || t.includes('refer')) return { key: 'bonus', label: 'Bonus', bg: '#fce7f3', color: '#be185d' };
  if (t.includes('adjust') || t.includes('admin')) return { key: 'adjustment', label: 'Admin Adjust', bg: '#f1f5f9', color: '#475569' };
  return { key: 'other', label: '—', bg: '#f1f5f9', color: '#94a3b8' };
}

// Build unified accounting ledger from wallet_transactions + deposits + withdrawals + entries
function _buildUnifiedLedger() {
  const rows = [];
  const wTxns = state.walletTransactions || [];

  if (wTxns.length > 0) {
    wTxns.forEach((tx, idx) => {
      const typeMeta = _normLedgerType(tx.type, tx.description);
      const stMeta = _normLedgerStatus(tx.status || 'success');
      rows.push({
        uid: `wtx-${tx.id}`,
        rawId: tx.id,
        seqNum: tx.display_id || (wTxns.length - idx),
        user_id: tx.user_id,
        typeKey: typeMeta.key,
        typeLabel: typeMeta.label,
        typeBg: typeMeta.bg,
        typeColor: typeMeta.color,
        amount: Math.abs(Number(tx.amount) || 0),
        signedAmount: Number(tx.amount) || 0,
        statusKey: stMeta.key,
        statusLabel: stMeta.label,
        statusBg: stMeta.bg,
        statusColor: stMeta.color,
        description: tx.description || typeMeta.label,
        reference: tx.reference_id || tx.utr || '',
        sourceTable: 'wallet_transactions',
        created_at: tx.created_at,
      });
    });
  } else {
    // Fallback synthesis if wallet_transactions is empty so ledger is never blank
    (state.deposits || []).forEach((d) => {
      const stMeta = _normLedgerStatus(d.status);
      rows.push({
        uid: `dep-${d.id}`,
        rawId: d.id,
        seqNum: d.display_id || null,
        user_id: d.user_id,
        typeKey: 'deposit',
        typeLabel: 'Deposit',
        typeBg: '#ecfdf5',
        typeColor: '#059669',
        amount: Math.abs(Number(d.amount) || 0),
        signedAmount: Math.abs(Number(d.amount) || 0),
        statusKey: stMeta.key,
        statusLabel: stMeta.label,
        statusBg: stMeta.bg,
        statusColor: stMeta.color,
        description: `Deposit (${String(d.payment_method || 'UPI').toUpperCase()})`,
        reference: d.utr || d.transaction_id || '',
        sourceTable: 'deposit_requests',
        created_at: d.created_at,
      });
    });

    (state.withdrawals || []).forEach((w) => {
      const stMeta = _normLedgerStatus(w.status);
      rows.push({
        uid: `wd-${w.id}`,
        rawId: w.id,
        seqNum: w.display_id || null,
        user_id: w.user_id,
        typeKey: 'withdrawal',
        typeLabel: 'Withdrawal',
        typeBg: '#f3e8ff',
        typeColor: '#7c3aed',
        amount: Math.abs(Number(w.amount) || 0),
        signedAmount: -Math.abs(Number(w.amount) || 0),
        statusKey: stMeta.key,
        statusLabel: stMeta.label,
        statusBg: stMeta.bg,
        statusColor: stMeta.color,
        description: `Withdrawal (${String(w.payout_method || 'UPI').toUpperCase()})`,
        reference: w.upi_id || w.transaction_id || '',
        sourceTable: 'withdrawal_requests',
        created_at: w.created_at,
      });
    });

    (state.entries || []).forEach((e) => {
      const fee = Number(e.entry_fee_paid) || 0;
      if (fee > 0) {
        const tr = getTourById(e.tournament_id);
        rows.push({
          uid: `ent-${e.id}`,
          rawId: e.id,
          seqNum: null,
          user_id: e.user_id,
          typeKey: 'tournament_entry',
          typeLabel: 'Tournament entry',
          typeBg: '#dbeafe',
          typeColor: '#1d4ed8',
          amount: fee,
          signedAmount: -fee,
          statusKey: 'success',
          statusLabel: 'Success',
          statusBg: '#ecfdf5',
          statusColor: '#059669',
          description: `Joined ${tr?.title || 'Tournament'}`,
          reference: e.in_game_name || '',
          sourceTable: 'tournament_entries',
          created_at: e.created_at,
        });
      }
      const prize = Number(e.prize_won) || 0;
      if (prize > 0) {
        const tr = getTourById(e.tournament_id);
        rows.push({
          uid: `win-${e.id}`,
          rawId: e.id,
          seqNum: null,
          user_id: e.user_id,
          typeKey: 'winnings',
          typeLabel: 'Winnings',
          typeBg: '#fef3c7',
          typeColor: '#b45309',
          amount: prize,
          signedAmount: prize,
          statusKey: 'success',
          statusLabel: 'Success',
          statusBg: '#ecfdf5',
          statusColor: '#059669',
          description: `Prize Won • ${tr?.title || 'Tournament'}`,
          reference: e.rank ? `Rank #${e.rank}` : '',
          sourceTable: 'tournament_entries',
          created_at: e.created_at,
        });
      }
    });
  }

  rows.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  rows.forEach((r, i) => {
    if (!r.seqNum) r.seqNum = rows.length - i;
  });
  return rows;
}

// Build bucketed trend points for Today / 7 Days / Month / All
function _buildTrendBuckets(items, rangeKey) {
  const approved = (items || []).filter(_isApprovedRow);
  const now = new Date();
  const buckets = [];

  if (rangeKey === 'today') {
    const slots = [0, 4, 8, 12, 16, 20];
    slots.forEach((hr) => {
      const label = hr === 0 ? '12 AM' : hr < 12 ? `${hr} AM` : hr === 12 ? '12 PM' : `${hr - 12} PM`;
      const sum = approved.reduce((acc, r) => {
        if (!_isTodayDate(r.created_at)) return acc;
        const h = new Date(r.created_at).getHours();
        return h >= hr && h < hr + 4 ? acc + (Number(r.amount) || 0) : acc;
      }, 0);
      buckets.push({ label, value: sum });
    });
  } else if (rangeKey === 'month') {
    for (let i = 29; i >= 0; i -= 5) {
      const endD = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (29 - i), 23, 59, 59);
      const startD = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate() - 4, 0, 0, 0);
      const label = endD.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const sum = approved.reduce((acc, r) => {
        const dt = new Date(r.created_at);
        return dt >= startD && dt <= endD ? acc + (Number(r.amount) || 0) : acc;
      }, 0);
      buckets.push({ label, value: sum });
    }
  } else if (rangeKey === 'all') {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const sum = approved.reduce((acc, r) => {
        const dt = new Date(r.created_at);
        return dt.getFullYear() === d.getFullYear() && dt.getMonth() === d.getMonth()
          ? acc + (Number(r.amount) || 0)
          : acc;
      }, 0);
      buckets.push({ label, value: sum });
    }
  } else {
    // Default: Last 7 Days
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const sum = approved.reduce((acc, r) => {
        const dt = new Date(r.created_at);
        return dt.getFullYear() === d.getFullYear() && dt.getMonth() === d.getMonth() && dt.getDate() === d.getDate()
          ? acc + (Number(r.amount) || 0)
          : acc;
      }, 0);
      buckets.push({ label, value: sum });
    }
  }

  return buckets;
}

// Smooth cubic-bezier SVG area chart with interactive hover tooltip
function _renderSmoothTrendChartSvg(chartId, buckets, strokeColor, fillTop, fillBot) {
  const W = 540;
  const H = 205;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const rawMax = Math.max(...buckets.map((b) => b.value), 0);
  const niceMax = rawMax <= 0 ? 4 : Math.ceil(rawMax / 4) * 4;
  const ticks = [0, niceMax * 0.25, niceMax * 0.5, niceMax * 0.75, niceMax];

  const pts = buckets.map((b, i) => {
    const x = padL + (buckets.length > 1 ? (i / (buckets.length - 1)) * innerW : innerW / 2);
    const y = padT + innerH - (b.value / niceMax) * innerH;
    return { x, y, label: b.label, value: b.value };
  });

  // Smooth Catmull-Rom / Bezier path
  let linePath = '';
  if (pts.length > 0) {
    linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpx = ((p0.x + p1.x) / 2).toFixed(1);
      linePath += ` C ${cpx} ${p0.y.toFixed(1)}, ${cpx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
  }
  const areaPath = pts.length > 0
    ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
    : '';

  const gradId = `grad_${chartId}`;

  return `
    <div style="position:relative;width:100%;user-select:none;">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:205px;display:block;overflow:visible;">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${fillTop}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="${fillBot}" stop-opacity="0.01"/>
          </linearGradient>
        </defs>

        <!-- Horizontal Gridlines + Y Labels -->
        ${ticks.map((tk) => {
          const gy = padT + innerH - (tk / niceMax) * innerH;
          return `
            <line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#eef0f6" stroke-width="1" />
            <text x="${padL - 8}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="10" font-weight="600">${_fmtTxnShortRupee(tk)}</text>
          `;
        }).join('')}

        <!-- Area & Curve -->
        ${areaPath ? `<path d="${areaPath}" fill="url(#${gradId})" />` : ''}
        ${linePath ? `<path d="${linePath}" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" />` : ''}

        <!-- X Axis Labels + Interactive Points -->
        ${pts.map((p, idx) => `
          <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="600">${esc(p.label)}</text>
          <circle
            cx="${p.x.toFixed(1)}"
            cy="${p.y.toFixed(1)}"
            r="4"
            fill="#ffffff"
            stroke="${strokeColor}"
            stroke-width="2.2"
          />
          <circle
            cx="${p.x.toFixed(1)}"
            cy="${p.y.toFixed(1)}"
            r="14"
            fill="transparent"
            style="cursor:pointer;"
            onmouseenter="showTxnChartTip('${chartId}', ${idx}, '${esc(p.label)}', '${esc(_fmtTxnRupee(p.value))}', ${((p.x / W) * 100).toFixed(1)}, ${((p.y / H) * 100).toFixed(1)}, '${strokeColor}')"
            onmouseleave="hideTxnChartTip('${chartId}')"
          />
        `).join('')}
      </svg>

      <!-- Floating Hover Tooltip (Matches Reference Screenshot) -->
      <div
        id="tip_${chartId}"
        style="
          display:none;position:absolute;transform:translate(-50%,-115%);pointer-events:none;z-index:10;
          background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:6px 11px;
          box-shadow:0 8px 20px rgba(15,23,42,0.12);white-space:nowrap;
        "
      ></div>
    </div>
  `;
}

function showTxnChartTip(chartId, idx, label, valText, leftPct, topPct, color) {
  const tip = document.getElementById(`tip_${chartId}`);
  if (!tip) return;
  tip.style.left = `${leftPct}%`;
  tip.style.top = `${topPct}%`;
  tip.innerHTML = `
    <div style="font-size:10.5px;font-weight:800;color:#1e1b4b;">${esc(label)}</div>
    <div style="display:flex;align-items:center;gap:5px;margin-top:2px;font-size:11px;font-weight:800;color:#334155;">
      <span style="width:7px;height:7px;border-radius:50%;border:2px solid ${color};display:inline-block;"></span>
      <span>${esc(valText)}</span>
    </div>
  `;
  tip.style.display = 'block';
}

function hideTxnChartTip(chartId) {
  const tip = document.getElementById(`tip_${chartId}`);
  if (tip) tip.style.display = 'none';
}

// ==================== FILTERED LEDGER QUERY ====================
function _getFilteredLedgerRows() {
  const allRows = _buildUnifiedLedger();
  const period = state.txnPeriodFilter || 'all';
  const typeF = state.txnTypeFilter || 'all';
  const statusF = state.txnStatusFilter || 'all';
  const q = (state.txnSearch || '').trim().toLowerCase();
  const now = Date.now();

  const filtered = allRows.filter((r) => {
    if (period !== 'all' && r.created_at) {
      const ts = new Date(r.created_at).getTime();
      if (period === 'today' && !_isTodayDate(r.created_at)) return false;
      if (period === '7d' && now - ts > 7 * 86400000) return false;
      if (period === '30d' && now - ts > 30 * 86400000) return false;
    }
    if (typeF !== 'all' && r.typeKey !== typeF) return false;
    if (statusF !== 'all' && r.statusKey !== statusF) return false;
    if (q) {
      const prof = getProfileById(r.user_id);
      const uname = (prof?.full_name || prof?.username || '').toLowerCase();
      const uemail = (prof?.email || '').toLowerCase();
      const hay = `#${r.seqNum} ${uname} ${uemail} ${r.typeLabel} ${r.description} ${r.reference} ${r.amount}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { allRows, filtered };
}

// ==================== MAIN TRANSACTIONS PAGE ====================
function renderTransactionsPage(el) {
  document.getElementById('topIcon').innerHTML = SZ_SVG.swapArrows;
  document.getElementById('topTitle').textContent = 'TRANSACTIONS';
  document.getElementById('topSub').textContent = 'FINANCE & ACCOUNTING OVERVIEW';

  const deposits = state.deposits || [];
  const withdrawals = state.withdrawals || [];
  const approvedDeps = deposits.filter(_isApprovedRow);
  const approvedWds = withdrawals.filter(_isApprovedRow);

  const todayDeposit = approvedDeps.filter((d) => _isTodayDate(d.created_at)).reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const todayWithdrawal = approvedWds.filter((w) => _isTodayDate(w.created_at)).reduce((s, w) => s + (Number(w.amount) || 0), 0);
  const totalDeposit = approvedDeps.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const totalWithdrawal = approvedWds.reduce((s, w) => s + (Number(w.amount) || 0), 0);
  const netPlatformBalance = totalDeposit - totalWithdrawal;

  // Risk & Pending Verification Alert Strip
  const pendingDeps = deposits.filter((d) => String(d.status || '').toLowerCase() === 'pending').length;
  const pendingWds = withdrawals.filter((w) => String(w.status || '').toLowerCase() === 'pending').length;

  // Hero banner from active finance/home banners or default esports finance banner
  const heroBannerUrl =
    state.settings?.finance_banner_url ||
    (state.banners || []).find((b) => b.is_active && b.image_url)?.image_url ||
    DEFAULT_TXN_HERO_BANNER;

  const depRange = state.txnDepTrendRange || '7d';
  const wdRange = state.txnWdTrendRange || '7d';
  const depBuckets = _buildTrendBuckets(deposits, depRange);
  const wdBuckets = _buildTrendBuckets(withdrawals, wdRange);

  const rangeLabels = {
    today: 'Today hourly deposits (₹)',
    '7d': 'Last 7 days • Daily deposits (₹)',
    month: 'Last 30 days • Period deposits (₹)',
    all: 'Last 6 months • Monthly deposits (₹)',
  };
  const wdRangeLabels = {
    today: 'Today hourly withdrawals (₹)',
    '7d': 'Last 7 days • Daily withdrawals (₹)',
    month: 'Last 30 days • Period withdrawals (₹)',
    all: 'Last 6 months • Monthly withdrawals (₹)',
  };

  const { filtered } = _getFilteredLedgerRows();

  el.innerHTML = `
    <!-- Top Esports Finance Hero Banner (Exact Reference Match) -->
    <div style="
      width:100%;height:175px;border-radius:16px;overflow:hidden;margin-bottom:16px;position:relative;
      border:1px solid var(--border);box-shadow:0 6px 20px rgba(30,27,75,0.08);background:#1e1b4b;
    ">
      <img src="${esc(heroBannerUrl)}" alt="Finance & Accounting Banner" style="width:100%;height:100%;object-fit:cover;display:block;" />
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,23,42,0.52) 0%,rgba(15,23,42,0.08) 60%,rgba(15,23,42,0.35) 100%);display:flex;align-items:flex-end;justify-content:space-between;padding:14px 18px;">
        <div>
          <span style="background:rgba(124,58,237,0.9);color:#fff;font-size:9.5px;font-weight:900;padding:3px 9px;border-radius:999px;letter-spacing:0.6px;">LIVE LEDGER &amp; RECONCILIATION</span>
        </div>
        <div style="background:rgba(15,23,42,0.72);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,0.16);border-radius:11px;padding:7px 13px;text-align:right;color:#fff;">
          <div style="font-size:9px;font-weight:800;opacity:0.8;letter-spacing:0.5px;">NET PLATFORM FLOAT</div>
          <div style="font-size:15px;font-weight:900;color:${netPlatformBalance >= 0 ? '#6ee7b7' : '#fca5a5'};">${_fmtTxnRupee(netPlatformBalance)}</div>
        </div>
      </div>
    </div>

    ${(pendingDeps > 0 || pendingWds > 0) ? `
      <div style="
        display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
        background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:9px 14px;margin-bottom:14px;
      ">
        <div style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#92400e;">
          <span style="color:#d97706;display:inline-flex;">${SZ_SVG.alertTri}</span>
          <span>Pending Verification Queue: <strong>${pendingDeps} Deposits</strong> &amp; <strong>${pendingWds} Withdrawals</strong> awaiting review</span>
        </div>
        <div style="display:flex;gap:6px;">
          ${pendingDeps > 0 ? `<button type="button" class="act-pill act-enable" onclick="navigate('deposits')">Review Deposits (${pendingDeps})</button>` : ''}
          ${pendingWds > 0 ? `<button type="button" class="act-pill act-disable" onclick="navigate('withdrawals')">Review Withdrawals (${pendingWds})</button>` : ''}
        </div>
      </div>` : ''}

    <!-- Section Title: Wallet Liability & Immutable Audit Ledger -->
    ${(() => {
      const profs = state.profiles || [];
      const sumDepCoins = profs.reduce((s, p) => s + (Number(p.deposited_coins) || 0), 0);
      const sumWinCoins = profs.reduce((s, p) => s + (Number(p.winning_coins) || 0), 0);
      const sumBonCoins = profs.reduce((s, p) => s + (Number(p.bonus_coins) || 0), 0);
      const ludoComm = (state.ludoRooms || []).reduce((s, r) => s + (Number(r.platform_fee) || 0), 0);
      const ledgerRows = state.walletLedger || [];
      const espCount = ledgerRows.filter((x) => x.game_engine === 'ESPORTS').length;
      const ludoCount = ledgerRows.filter((x) => x.game_engine === 'LUDO').length;
      const walCount = ledgerRows.filter((x) => x.game_engine === 'WALLET').length;
      return `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 15px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            <div>
              <div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;">IMMUTABLE WALLET LEDGER</div>
              <div style="font-size:13px;font-weight:900;color:#1e1b4b;margin-top:2px;">${ledgerRows.length} Audited Entries <span style="font-size:11px;font-weight:700;color:#64748b;">(eSports: ${espCount} • Ludo: ${ludoCount} • Wallet: ${walCount})</span></div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="kpi-badge b-blue">Deposited Liability: ₹${sumDepCoins}</span>
            <span class="kpi-badge b-green">Winning Liability: ₹${sumWinCoins}</span>
            <span class="kpi-badge b-purple">Bonus Pool: ₹${sumBonCoins}</span>
            <span class="kpi-badge b-amber">Ludo Commission: ₹${ludoComm}</span>
          </div>
        </div>`;
    })()}

    <!-- Section Title: Transactions Overview -->
    <div class="panel-head" style="margin-bottom:10px;">
      <div class="section-heading">Transactions Overview</div>
    </div>

    <!-- 4 Compact KPI Cards (Exact Reference Match) -->
    <div class="form-grid" style="margin-bottom:14px;">
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#eff6ff;color:#2563eb;">${SZ_SVG.circleDown}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:18px;">${_fmtTxnRupee(todayDeposit)}</div>
          <div class="kpi-label">TODAY DEPOSIT</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#f3e8ff;color:#7c3aed;">${SZ_SVG.circleUp}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:18px;">${_fmtTxnRupee(todayWithdrawal)}</div>
          <div class="kpi-label">TODAY WITHDRAWAL</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">${SZ_SVG.landmark}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:18px;">${_fmtTxnRupee(totalDeposit)}</div>
          <div class="kpi-label">TOTAL DEPOSIT</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#fef2f2;color:#dc2626;">${SZ_SVG.handCoins}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:18px;">${_fmtTxnRupee(totalWithdrawal)}</div>
          <div class="kpi-label">TOTAL WITHDRAWAL</div>
        </div>
      </div>
    </div>

    <!-- Dual Trend Charts Row (Deposit Trend + Withdrawal Trend) -->
    <div class="form-grid-2" style="margin-bottom:18px;">
      <!-- Deposit Trend Card -->
      <div class="panel-card" style="margin-bottom:0;padding:15px 16px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:9px;">
            <div style="width:28px;height:28px;border-radius:8px;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;">${SZ_SVG.circleDown}</div>
            <div>
              <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Deposit Trend</div>
              <div style="font-size:10px;color:#94a3b8;font-weight:600;">${rangeLabels[depRange]}</div>
            </div>
          </div>
          <div style="display:inline-flex;background:#f1f5f9;border-radius:8px;padding:2px;gap:2px;">
            ${_renderTrendRangeBtns('dep', depRange)}
          </div>
        </div>
        ${_renderSmoothTrendChartSvg('depTrend', depBuckets, '#3b82f6', '#3b82f6', '#93c5fd')}
      </div>

      <!-- Withdrawal Trend Card -->
      <div class="panel-card" style="margin-bottom:0;padding:15px 16px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:9px;">
            <div style="width:28px;height:28px;border-radius:8px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.circleUp}</div>
            <div>
              <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Withdrawal Trend</div>
              <div style="font-size:10px;color:#94a3b8;font-weight:600;">${wdRangeLabels[wdRange]}</div>
            </div>
          </div>
          <div style="display:inline-flex;background:#f1f5f9;border-radius:8px;padding:2px;gap:2px;">
            ${_renderTrendRangeBtns('wd', wdRange)}
          </div>
        </div>
        ${_renderSmoothTrendChartSvg('wdTrend', wdBuckets, '#7c3aed', '#8b5cf6', '#c4b5fd')}
      </div>
    </div>

    <!-- Section Title: Transaction History -->
    <div class="panel-head" style="margin-bottom:10px;">
      <div class="section-heading" style="display:flex;align-items:center;gap:7px;">
        <span style="color:#7c3aed;display:inline-flex;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></span>
        <span>Transaction History</span>
      </div>
      <span style="font-size:11px;font-weight:700;color:#64748b;">Click any row for full audit trail</span>
    </div>

    <!-- Transaction History Card -->
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <!-- Filter Bar (Time Period, Type, Status, Search User, Filter, CSV, PDF) -->
      <div style="padding:14px 16px;border-bottom:1px solid #eef0f6;background:#fff;display:grid;grid-template-columns:repeat(3,minmax(130px,1fr)) minmax(170px,1.3fr) auto;gap:10px;align-items:end;" class="txn-filter-grid">
        <div>
          <label class="field-label">TIME PERIOD</label>
          <select id="txnPeriodSel" class="select-field" style="padding:8px 10px;font-size:12px;" onchange="state.txnPeriodFilter=this.value;applyTxnFilters()">
            <option value="all" ${state.txnPeriodFilter === 'all' ? 'selected' : ''}>All Time</option>
            <option value="today" ${state.txnPeriodFilter === 'today' ? 'selected' : ''}>Today</option>
            <option value="7d" ${state.txnPeriodFilter === '7d' ? 'selected' : ''}>Last 7 Days</option>
            <option value="30d" ${state.txnPeriodFilter === '30d' ? 'selected' : ''}>Last 30 Days</option>
          </select>
        </div>

        <div>
          <label class="field-label">TYPE</label>
          <select id="txnTypeSel" class="select-field" style="padding:8px 10px;font-size:12px;" onchange="state.txnTypeFilter=this.value;applyTxnFilters()">
            <option value="all" ${state.txnTypeFilter === 'all' ? 'selected' : ''}>All Types</option>
            <option value="winnings" ${state.txnTypeFilter === 'winnings' ? 'selected' : ''}>Winnings</option>
            <option value="tournament_entry" ${state.txnTypeFilter === 'tournament_entry' ? 'selected' : ''}>Tournament entry</option>
            <option value="deposit" ${state.txnTypeFilter === 'deposit' ? 'selected' : ''}>Deposit</option>
            <option value="withdrawal" ${state.txnTypeFilter === 'withdrawal' ? 'selected' : ''}>Withdrawal</option>
            <option value="refund" ${state.txnTypeFilter === 'refund' ? 'selected' : ''}>Refund</option>
            <option value="bonus" ${state.txnTypeFilter === 'bonus' ? 'selected' : ''}>Bonus</option>
            <option value="adjustment" ${state.txnTypeFilter === 'adjustment' ? 'selected' : ''}>Admin Adjust</option>
          </select>
        </div>

        <div>
          <label class="field-label">STATUS</label>
          <select id="txnStatusSel" class="select-field" style="padding:8px 10px;font-size:12px;" onchange="state.txnStatusFilter=this.value;applyTxnFilters()">
            <option value="all" ${state.txnStatusFilter === 'all' ? 'selected' : ''}>All Status</option>
            <option value="success" ${state.txnStatusFilter === 'success' ? 'selected' : ''}>Success</option>
            <option value="pending" ${state.txnStatusFilter === 'pending' ? 'selected' : ''}>Pending</option>
            <option value="rejected" ${state.txnStatusFilter === 'rejected' ? 'selected' : ''}>Rejected</option>
          </select>
        </div>

        <div>
          <label class="field-label">SEARCH USER</label>
          <input
            id="txnSearchInp"
            type="text"
            class="input-field"
            value="${esc(state.txnSearch || '')}"
            placeholder="Username..."
            oninput="state.txnSearch=this.value;applyTxnFilters()"
            style="padding:8px 11px;font-size:12px;"
          />
        </div>

        <div style="display:flex;align-items:center;gap:7px;">
          <button type="button" class="btn-purple btn-sm" style="padding:8.5px 14px;" onclick="applyTxnFilters()">
            ${SZ_SVG.filterFunnel} Filter
          </button>
          <button type="button" class="btn-purple btn-sm btn-outline" style="padding:8.5px 12px;" onclick="exportTransactionsCsv()" title="Export CSV for Excel">
            CSV
          </button>
          <button type="button" class="btn-purple btn-sm" style="padding:8.5px 14px;background:linear-gradient(135deg,#6366f1,#4f46e5);" onclick="exportTransactionsPdf()">
            ${SZ_SVG.fileDoc} PDF
          </button>
        </div>
      </div>

      <!-- Ledger Table -->
      <div id="txnLedgerTableWrap">
        ${_renderTxnTableHtml(filtered)}
      </div>
    </div>

    <style>
      @media (max-width: 980px) {
        .txn-filter-grid { grid-template-columns: 1fr 1fr !important; }
      }
      @media (max-width: 560px) {
        .txn-filter-grid { grid-template-columns: 1fr !important; }
      }
    </style>
  `;
}

function _renderTrendRangeBtns(which, activeKey) {
  const opts = [
    { k: 'today', l: 'Today' },
    { k: '7d', l: '7 Days' },
    { k: 'month', l: 'Month' },
    { k: 'all', l: 'All' },
  ];
  return opts.map((o) => {
    const act = activeKey === o.k;
    return `
      <button
        type="button"
        onclick="setTxnTrendRange('${which}','${o.k}')"
        style="
          border:none;border-radius:6px;padding:3.5px 8px;font-size:10px;font-weight:800;cursor:pointer;
          background:${act ? '#ddd6fe' : 'transparent'};
          color:${act ? '#6d28d9' : '#64748b'};
        "
      >${o.l}</button>`;
  }).join('');
}

function setTxnTrendRange(which, rangeKey) {
  if (which === 'dep') state.txnDepTrendRange = rangeKey;
  else state.txnWdTrendRange = rangeKey;
  renderPage();
}

function applyTxnFilters() {
  const { filtered } = _getFilteredLedgerRows();
  const wrap = document.getElementById('txnLedgerTableWrap');
  if (wrap) wrap.innerHTML = _renderTxnTableHtml(filtered);
}

function _renderTxnTableHtml(rows) {
  if (!rows.length) {
    return `
      <div style="text-align:center;padding:48px 20px;color:#94a3b8;">
        <div style="display:inline-flex;margin-bottom:8px;">${SZ_SVG.inbox}</div>
        <div style="font-size:12.5px;font-weight:700;color:#64748b;">No transactions match your filters</div>
      </div>`;
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">ID</th>
            <th>USER</th>
            <th>TYPE</th>
            <th>AMOUNT</th>
            <th>STATUS</th>
            <th style="padding-right:18px;">DATE &amp; TIME</th>
          </tr>
        </thead>
        <tbody>
          ${rows.slice(0, 200).map((r) => {
            const prof = getProfileById(r.user_id);
            const uname = (prof?.full_name || prof?.username || (prof?.email ? prof.email.split('@')[0] : '') || 'Player').trim();
            return `
              <tr style="cursor:pointer;" onclick="openTransactionAuditModal('${esc(r.uid)}')" title="Click to view transaction audit details">
                <td style="padding-left:18px;">
                  <span style="font-size:11.5px;font-weight:800;color:#7c3aed;">#${r.seqNum}</span>
                </td>
                <td>
                  <span style="font-size:12px;font-weight:700;color:#1e1b4b;">${esc(uname)}</span>
                </td>
                <td>
                  <span style="display:inline-block;background:${r.typeBg};color:${r.typeColor};font-size:10.5px;font-weight:700;padding:3px 10px;border-radius:999px;">${esc(r.typeLabel)}</span>
                </td>
                <td>
                  <strong style="font-size:12px;font-weight:900;color:#1e1b4b;">${_fmtTxnRupee(r.amount)}</strong>
                </td>
                <td>
                  <span style="display:inline-block;background:${r.statusBg};color:${r.statusColor};font-size:10.5px;font-weight:700;padding:3px 10px;border-radius:999px;">${esc(r.statusLabel)}</span>
                </td>
                <td style="padding-right:18px;font-size:11px;color:#94a3b8;font-weight:600;white-space:nowrap;">
                  ${_fmtTxnDateTime(r.created_at)}
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ==================== TRANSACTION AUDIT DRILL-DOWN MODAL ====================
function openTransactionAuditModal(uid) {
  const { allRows } = _getFilteredLedgerRows();
  const r = allRows.find((x) => x.uid === uid);
  if (!r) return;

  const prof = getProfileById(r.user_id);
  const uname = (prof?.full_name || prof?.username || prof?.email || 'Player').trim();
  const wallet = Number(prof?.deposited_coins) || 0;
  const bonus = Number(prof?.bonus_coins) || 0;
  const winnings = Number(prof?.winning_coins) || 0;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:32px;height:32px;border-radius:10px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.swapArrows}</div>
        <div>
          <div style="font-size:14px;font-weight:900;color:#1e1b4b;">Transaction Audit #${r.seqNum}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${_fmtTxnDateTime(r.created_at)}</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;background:#f8fafc;border:1px solid #eef0f6;">
        <div>
          <div style="font-size:10px;font-weight:800;color:#64748b;">AMOUNT</div>
          <div style="font-size:20px;font-weight:900;color:#1e1b4b;margin-top:2px;">${_fmtTxnRupee(r.amount)}</div>
        </div>
        <div style="text-align:right;display:flex;flex-direction:column;gap:4px;align-items:flex-end;">
          <span style="background:${r.typeBg};color:${r.typeColor};font-size:10.5px;font-weight:800;padding:3px 10px;border-radius:999px;">${esc(r.typeLabel)}</span>
          <span style="background:${r.statusBg};color:${r.statusColor};font-size:10.5px;font-weight:800;padding:3px 10px;border-radius:999px;">${esc(r.statusLabel)}</span>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11.5px;">
        <div style="padding:9px 11px;border-radius:9px;border:1px solid #eef0f6;">
          <div style="font-size:9.5px;font-weight:800;color:#94a3b8;">PLAYER</div>
          <div style="font-weight:800;color:#1e1b4b;margin-top:2px;">${esc(uname)}</div>
          <div style="font-size:10.5px;color:#64748b;">${esc(prof?.email || '—')}</div>
        </div>
        <div style="padding:9px 11px;border-radius:9px;border:1px solid #eef0f6;">
          <div style="font-size:9.5px;font-weight:800;color:#94a3b8;">CURRENT WALLET</div>
          <div style="font-weight:800;color:#059669;margin-top:2px;">Total ₹${(wallet + bonus + winnings).toLocaleString('en-IN')}</div>
          <div style="font-size:10px;color:#64748b;">W: ₹${wallet} • B: ₹${bonus} • Win: ₹${winnings}</div>
        </div>
      </div>

      <div style="padding:10px 12px;border-radius:9px;background:#faf7ff;border:1px solid #ede9fe;font-size:11.5px;">
        <div style="font-size:9.5px;font-weight:800;color:#7c3aed;">DESCRIPTION &amp; REFERENCE</div>
        <div style="font-weight:700;color:#1e1b4b;margin-top:3px;">${esc(r.description)}</div>
        ${r.reference ? `<div style="font-family:monospace;font-size:11px;color:#475569;margin-top:3px;">Ref / UTR: ${esc(r.reference)}</div>` : ''}
        <div style="font-size:10px;color:#94a3b8;margin-top:4px;">Record ID: ${esc(r.rawId)} (${esc(r.sourceTable)})</div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:8px;">
        ${r.user_id ? `<button type="button" class="act-pill act-edit" onclick="closeModal();jumpToUserProfile('${r.user_id}','tournaments')">${SZ_SVG.userSingle} Open User Profile</button>` : '<span></span>'}
        <button type="button" class="btn-purple btn-sm" onclick="closeModal()">Done</button>
      </div>
    </div>
  `);
}

// ==================== CSV & PDF ACCOUNTING EXPORTS ====================
function exportTransactionsCsv() {
  const { filtered } = _getFilteredLedgerRows();
  if (!filtered.length) return showToast('No transactions to export.', 'err');

  const headers = ['ID', 'User', 'Email', 'Type', 'Amount (INR)', 'Status', 'Description', 'Reference', 'Date & Time'];
  const lines = [headers.join(',')];

  filtered.forEach((r) => {
    const prof = getProfileById(r.user_id);
    const uname = (prof?.full_name || prof?.username || 'Player').replace(/"/g, '""');
    const uemail = (prof?.email || '').replace(/"/g, '""');
    const desc = (r.description || '').replace(/"/g, '""');
    const ref = (r.reference || '').replace(/"/g, '""');
    lines.push([
      `#${r.seqNum}`,
      `"${uname}"`,
      `"${uemail}"`,
      `"${r.typeLabel}"`,
      r.amount.toFixed(2),
      `"${r.statusLabel}"`,
      `"${desc}"`,
      `"${ref}"`,
      `"${_fmtTxnDateTime(r.created_at)}"`,
    ].join(','));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scrimzone-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported ${filtered.length} transactions to CSV!`);
}

function exportTransactionsPdf() {
  const { filtered } = _getFilteredLedgerRows();
  if (!filtered.length) return showToast('No transactions to export.', 'err');

  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return showToast('Allow popups to export PDF statement.', 'err');

  const totalAmt = filtered.reduce((s, r) => s + r.amount, 0);
  const rowsHtml = filtered.map((r) => {
    const prof = getProfileById(r.user_id);
    const uname = prof?.full_name || prof?.username || prof?.email || 'Player';
    return `
      <tr>
        <td>#${r.seqNum}</td>
        <td>${esc(uname)}</td>
        <td>${esc(r.typeLabel)}</td>
        <td><strong>${_fmtTxnRupee(r.amount)}</strong></td>
        <td>${esc(r.statusLabel)}</td>
        <td>${_fmtTxnDateTime(r.created_at)}</td>
      </tr>`;
  }).join('');

  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>ScrimZone Finance Statement</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; color: #1e1b4b; }
        h2 { margin: 0 0 4px; color: #5b21b6; }
        .sub { font-size: 12px; color: #64748b; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { background: #f3e8ff; color: #5b21b6; text-align: left; padding: 8px 10px; border-bottom: 2px solid #ddd6fe; }
        td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <h2>ScrimZone — Finance &amp; Accounting Statement</h2>
      <div class="sub">Generated on ${new Date().toLocaleString('en-IN')} • Records: ${filtered.length} • Volume: ${_fmtTxnRupee(totalAmt)}</div>
      <table>
        <thead>
          <tr><th>ID</th><th>User</th><th>Type</th><th>Amount</th><th>Status</th><th>Date &amp; Time</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <script>window.onload = () => { window.print(); };<\/script>
    </body>
    </html>
  `);
  win.document.close();
}
