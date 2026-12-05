// ============================================================================
// SCRIMZONE ADMIN MODULE — DASHBOARD (DAILY P&L + 15 KPIs + 7-DAY CHART)
// ============================================================================

function _istDateKey(isoOrDate) {
  if (!isoOrDate) return '';
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function _fmtDashInr(n) {
  const v = Math.round(Number(n) || 0);
  const abs = Math.abs(v).toLocaleString('en-IN');
  return v < 0 ? `-₹${abs}` : `₹${abs}`;
}

function _computeDashPnlMetrics(period) {
  const now = new Date();
  const todayKey = _istDateKey(now);
  const yestKey = _istDateKey(new Date(now.getTime() - 86400000));
  const weekStartKey = _istDateKey(new Date(now.getTime() - 6 * 86400000));
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM

  const inPeriod = (iso) => {
    const k = _istDateKey(iso);
    if (!k) return false;
    if (period === 'today') return k === todayKey;
    if (period === 'yesterday') return k === yestKey;
    if (period === '7d') return k >= weekStartKey;
    if (period === 'month') return k.slice(0, 7) === monthPrefix;
    return true;
  };

  let depApprovedAmt = 0;
  let depApprovedCnt = 0;
  let depPendingAmt = 0;
  let depPendingCnt = 0;

  (state.deposits || []).forEach((d) => {
    const st = String(d.status || '').toLowerCase();
    const amt = Number(d.amount) || 0;
    if (st === 'pending') {
      depPendingAmt += amt;
      depPendingCnt += 1;
    } else if ((st === 'approved' || st === 'completed') && inPeriod(d.reviewed_at || d.created_at)) {
      depApprovedAmt += amt;
      depApprovedCnt += 1;
    }
  });

  let wdPaidAmt = 0;
  let wdPaidCnt = 0;
  let wdPendingAmt = 0;
  let wdPendingCnt = 0;

  (state.withdrawals || []).forEach((w) => {
    const st = String(w.status || '').toLowerCase();
    const amt = Number(w.amount) || 0;
    if (st === 'pending') {
      wdPendingAmt += amt;
      wdPendingCnt += 1;
    } else if ((st === 'approved' || st === 'completed' || st === 'paid') && inPeriod(w.reviewed_at || w.created_at)) {
      wdPaidAmt += amt;
      wdPaidCnt += 1;
    }
  });

  const ludoCompleted = Array.isArray(state.ludoRooms) ? state.ludoRooms : [];
  let ludoFee = 0;
  let ludoGames = 0;
  ludoCompleted.forEach((r) => {
    if (inPeriod(r.completed_at || r.created_at)) {
      ludoFee += Number(r.platform_fee) || 0;
      ludoGames += 1;
    }
  });

  const tourById = {};
  (state.tournaments || []).forEach((t) => { tourById[t.id] = t; });
  let esportsEntry = 0;
  let esportsPrize = 0;
  (state.entries || []).forEach((e) => {
    const t = tourById[e.tournament_id];
    if (t && String(t.status || '') === 'Cancelled') return;
    if (!inPeriod(e.created_at)) return;
    esportsEntry += Number(e.entry_fee_paid) || 0;
    esportsPrize += Number(e.total_prize) || 0;
  });

  const esportsMargin = esportsEntry - esportsPrize;
  const netCashflow = depApprovedAmt - wdPaidAmt;
  const platformEarnings = ludoFee + esportsMargin;

  return {
    depApprovedAmt,
    depApprovedCnt,
    depPendingAmt,
    depPendingCnt,
    wdPaidAmt,
    wdPaidCnt,
    wdPendingAmt,
    wdPendingCnt,
    netCashflow,
    ludoFee,
    ludoGames,
    esportsEntry,
    esportsPrize,
    esportsMargin,
    platformEarnings,
  };
}

function setDashPnlPeriod(period) {
  state.dashPnlPeriod = period;
  renderPage();
}

function renderDashboard(el) {
  const players = state.profiles.filter((p) => p.role === 'player');
  const todayKey = _istDateKey(new Date());
  const yestKey = _istDateKey(new Date(Date.now() - 86400000));
  const weekStartKey = _istDateKey(new Date(Date.now() - 6 * 86400000));

  const todayUsers = players.filter((p) => _istDateKey(p.created_at) === todayKey).length;
  const yestUsers = players.filter((p) => _istDateKey(p.created_at) === yestKey).length;
  const weekUsers = players.filter((p) => _istDateKey(p.created_at) >= weekStartKey).length;

  const pnlPeriod = state.dashPnlPeriod || 'today';
  const pnl = _computeDashPnlMetrics(pnlPeriod);
  const riskSummary = typeof _buildFraudRiskRadarMap === 'function' ? _buildFraudRiskRadarMap() : { flaggedCount: 0 };
  const periodTabs = [
    { id: 'today', label: 'Today (IST)' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: '7d', label: '7 Days' },
    { id: 'month', label: 'This Month' },
    { id: 'all', label: 'All Time' },
  ];

  const ludoCompleted = Array.isArray(state.ludoRooms) ? state.ludoRooms : [];
  const ludoCommission = ludoCompleted.reduce((s, r) => s + (Number(r.platform_fee) || 0), 0);
  const kpis = [
    { label: 'Total Users', val: players.length, badge: 'TOTAL', bCls: 'b-purple', ico: '👥', bg: '#f3e8ff' },
    { label: "Today's Users", val: todayUsers, badge: 'TODAY', bCls: 'b-blue', ico: '⚡', bg: '#dbeafe' },
    { label: "Yesterday's Users", val: yestUsers, badge: 'YESTERDAY', bCls: 'b-slate', ico: '📅', bg: '#f1f5f9' },
    { label: 'This Week Users', val: weekUsers, badge: '7 DAYS', bCls: 'b-purple', ico: '📈', bg: '#ede9fe' },
    { label: 'Active Tournaments', val: state.tournaments.filter((t) => t.status === 'Ongoing').length, badge: 'LIVE', bCls: 'b-green', ico: '🏆', bg: '#d1fae5' },

    { label: 'Upcoming Tournaments', val: state.tournaments.filter((t) => t.status === 'Upcoming').length, badge: 'UPCOMING', bCls: 'b-blue', ico: '🕒', bg: '#dbeafe' },
    { label: 'Finished Tournaments', val: state.tournaments.filter((t) => t.status === 'Completed').length, badge: 'DONE', bCls: 'b-slate', ico: '✅', bg: '#f1f5f9' },
    { label: 'Ludo Commission Earned', val: `${ludoCommission} C`, badge: `${ludoCompleted.length} GAMES`, bCls: 'b-green', ico: '🎲', bg: '#d1fae5' },
    { label: 'Pending Withdrawals', val: state.withdrawals.filter((w) => w.status === 'pending').length, badge: 'PENDING', bCls: 'b-amber', ico: '⏳', bg: '#fef3c7' },
    { label: 'Complete Withdrawals', val: state.withdrawals.filter((w) => w.status === 'approved').length, badge: 'PAID', bCls: 'b-green', ico: '💸', bg: '#d1fae5' },
    { label: 'Rejected Withdrawals', val: state.withdrawals.filter((w) => w.status === 'rejected').length, badge: 'REJECTED', bCls: 'b-red', ico: '✖️', bg: '#fee2e2' },

    { label: 'Pending Deposits', val: state.deposits.filter((d) => d.status === 'pending').length, badge: 'PENDING', bCls: 'b-amber', ico: '📥', bg: '#fef3c7' },
    { label: 'Approved Deposits', val: state.deposits.filter((d) => d.status === 'approved').length, badge: 'SUCCESS', bCls: 'b-green', ico: '💰', bg: '#d1fae5' },
    { label: 'Rejected Deposits', val: state.deposits.filter((d) => d.status === 'rejected').length, badge: 'REJECTED', bCls: 'b-red', ico: '🚫', bg: '#fee2e2' },
    { label: 'Active Promotions', val: state.banners.filter((b) => b.is_active).length, badge: 'BANNERS', bCls: 'b-green', ico: '📣', bg: '#d1fae5' },
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = _istDateKey(d);
    const count = players.filter((p) => _istDateKey(p.created_at) === key).length;
    days.push({ label: dayNames[d.getDay()], count });
  }
  const maxVal = Math.max(4, ...days.map((d) => d.count));
  const xStart = 42, xEnd = 480, yTop = 20, yBottom = 140;
  const stepX = (xEnd - xStart) / (days.length - 1);
  const pts = days.map((d, i) => ({
    ...d,
    x: Math.round(xStart + i * stepX),
    y: Math.round(yBottom - (d.count / maxVal) * (yBottom - yTop)),
  }));
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${yBottom} L ${pts[0].x} ${yBottom} Z`;

  el.innerHTML = `
    <div class="panel-card" style="margin-bottom:16px;padding:16px;background:linear-gradient(180deg,#ffffff,#faf8ff);border:1px solid #e9d5ff;">
      <div class="panel-head" style="margin-bottom:12px;gap:10px;flex-wrap:wrap;">
        <div>
          <div class="panel-title">💰 DAILY PROFIT &amp; LOSS (P&amp;L)</div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;margin-top:2px;">Real-time cashflow &amp; platform game revenue in IST</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${periodTabs.map((t) => `
            <button type="button" onclick="setDashPnlPeriod('${t.id}')" style="
              padding:5px 11px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;
              border:1px solid ${pnlPeriod === t.id ? '#7c3aed' : '#e2e8f0'};
              background:${pnlPeriod === t.id ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : '#fff'};
              color:${pnlPeriod === t.id ? '#fff' : '#475569'};
            ">${t.label}</button>`).join('')}
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;">
        <div style="background:#ecfdf5;border:1px solid #bbf7d0;border-radius:12px;padding:12px;">
          <div style="font-size:10px;font-weight:800;color:#065f46;letter-spacing:0.4px;">APPROVED DEPOSITS</div>
          <div style="font-size:20px;font-weight:900;color:#059669;margin-top:4px;">+${_fmtDashInr(pnl.depApprovedAmt)}</div>
          <div style="font-size:10.5px;color:#047857;font-weight:700;margin-top:3px;">${pnl.depApprovedCnt} verified deposit${pnl.depApprovedCnt === 1 ? '' : 's'}</div>
        </div>

        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:12px;">
          <div style="font-size:10px;font-weight:800;color:#991b1b;letter-spacing:0.4px;">PAID WITHDRAWALS</div>
          <div style="font-size:20px;font-weight:900;color:#dc2626;margin-top:4px;">-${_fmtDashInr(pnl.wdPaidAmt)}</div>
          <div style="font-size:10.5px;color:#b91c1c;font-weight:700;margin-top:3px;">${pnl.wdPaidCnt} completed payout${pnl.wdPaidCnt === 1 ? '' : 's'}</div>
        </div>

        <div style="background:${pnl.netCashflow >= 0 ? '#eff6ff' : '#fff7ed'};border:1px solid ${pnl.netCashflow >= 0 ? '#bfdbfe' : '#fed7aa'};border-radius:12px;padding:12px;">
          <div style="font-size:10px;font-weight:800;color:${pnl.netCashflow >= 0 ? '#1e40af' : '#9a3412'};letter-spacing:0.4px;">NET CASHFLOW (IN − OUT)</div>
          <div style="font-size:20px;font-weight:900;color:${pnl.netCashflow >= 0 ? '#2563eb' : '#ea580c'};margin-top:4px;">${pnl.netCashflow > 0 ? '+' : ''}${_fmtDashInr(pnl.netCashflow)}</div>
          <div style="font-size:10.5px;color:#475569;font-weight:700;margin-top:3px;">Bank / UPI net liquidity</div>
        </div>

        <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:12px;">
          <div style="font-size:10px;font-weight:800;color:#5b21b6;letter-spacing:0.4px;">NET GAME REVENUE (P&amp;L)</div>
          <div style="font-size:20px;font-weight:900;color:${pnl.platformEarnings >= 0 ? '#6d28d9' : '#dc2626'};margin-top:4px;">${pnl.platformEarnings > 0 ? '+' : ''}${_fmtDashInr(pnl.platformEarnings)}</div>
          <div style="font-size:10.5px;color:#5b21b6;font-weight:700;margin-top:3px;">Ludo ${_fmtDashInr(pnl.ludoFee)} (${pnl.ludoGames}) • eSports ${_fmtDashInr(pnl.esportsMargin)}</div>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:10px;padding-top:10px;border-top:1px dashed #e2e8f0;font-size:11px;font-weight:700;">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <button type="button" onclick="navigatePage('deposits')" style="border:none;background:#fef3c7;color:#92400e;padding:4px 10px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">
            ⏳ Pending Deposits: ${_fmtDashInr(pnl.depPendingAmt)} (${pnl.depPendingCnt})
          </button>
          <button type="button" onclick="navigatePage('withdrawals')" style="border:none;background:#fee2e2;color:#991b1b;padding:4px 10px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">
            💸 Pending Payouts: ${_fmtDashInr(pnl.wdPendingAmt)} (${pnl.wdPendingCnt})
          </button>
          <button type="button" onclick="state.usersRiskOnly=${riskSummary.flaggedCount > 0 ? 'true' : 'false'};navigatePage('users')" style="border:none;background:${riskSummary.flaggedCount > 0 ? '#fef2f2' : '#ecfdf5'};color:${riskSummary.flaggedCount > 0 ? '#dc2626' : '#059669'};padding:4px 10px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid ${riskSummary.flaggedCount > 0 ? '#fecaca' : '#bbf7d0'};">
            🛡️ Risk Radar: ${riskSummary.flaggedCount > 0 ? `${riskSummary.flaggedCount} Flagged` : '0 Alerts'}
          </button>
        </div>
        <span style="color:#64748b;">eSports Entry: ${_fmtDashInr(pnl.esportsEntry)} • Prizes: ${_fmtDashInr(pnl.esportsPrize)}</span>
      </div>
    </div>

    <div class="kpi-grid">
      ${kpis.map((k) => `
        <div class="kpi-card">
          <div class="kpi-top">
            <div class="kpi-ico" style="background:${k.bg};">${k.ico}</div>
            <span class="kpi-badge ${k.bCls}">${k.badge}</span>
          </div>
          <div class="kpi-label">${k.label}</div>
          <div class="kpi-value">${k.val}</div>
        </div>`).join('')}
    </div>

    <div class="dash-bottom">
      <div class="panel-card">
        <div class="panel-head">
          <div class="panel-title">📈 NEW PLAYER SIGNUPS</div>
          <span class="kpi-badge b-slate">LAST 7 DAYS</span>
        </div>
        <div class="chart-wrap">
          <div class="chart-tooltip hidden" id="chartTooltip"></div>
          <svg viewBox="0 0 500 168" style="width:100%;height:auto;display:block;">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.28"/>
                <stop offset="100%" stop-color="#7c3aed" stop-opacity="0.02"/>
              </linearGradient>
            </defs>
            ${[0, Math.round(maxVal / 2), maxVal].map((v) => {
              const y = Math.round(yBottom - (v / maxVal) * (yBottom - yTop));
              return `<line x1="${xStart}" y1="${y}" x2="${xEnd}" y2="${y}" stroke="#eef0f6" stroke-dasharray="3"/>
                      <text x="14" y="${y + 4}" font-size="10" fill="#94a3b8">${v}</text>`;
            }).join('')}
            <path d="${areaPath}" fill="url(#areaGrad)"/>
            <path d="${linePath}" fill="none" stroke="#7c3aed" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
            ${pts.map((p) => `
              <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#7c3aed" stroke="#fff" stroke-width="2"/>
              <circle cx="${p.x}" cy="${p.y}" r="16" fill="transparent" style="cursor:pointer;"
                onmouseenter="showChartTip('${p.label}', ${p.count}, ${p.x}, ${p.y})"
                onmouseleave="hideChartTip()"/>
              <text x="${p.x}" y="158" text-anchor="middle" font-size="10" fill="#64748b">${p.label}</text>`).join('')}
          </svg>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div class="panel-title">👤 Recent Players</div>
          <span class="kpi-badge b-slate">LATEST 5</span>
        </div>
        ${players.length === 0
          ? `<div style="text-align:center;color:var(--text-muted);font-size:12.5px;padding:24px 0;">No players signed up yet.</div>`
          : players.slice(0, 5).map((u) => `
              <div class="user-row">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <div class="user-avatar">${esc((u.in_game_name || u.full_name || 'P')[0].toUpperCase())}</div>
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(u.in_game_name || u.full_name || 'Player')}</div>
                    <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(u.email || '')}</div>
                  </div>
                </div>
                <span class="kpi-badge b-purple">${fmtDate(u.created_at)}</span>
              </div>`).join('')
        }
      </div>
    </div>
  `;
}

function showChartTip(label, count, x, y) {
  const tip = document.getElementById('chartTooltip');
  if (!tip) return;
  tip.innerHTML = `<strong>${label}</strong><div style="color:#7c3aed;font-weight:700;">${count} player${count === 1 ? '' : 's'}</div>`;
  tip.style.left = `${(x / 500) * 100}%`;
  tip.style.top = `${(y / 168) * 100}%`;
  tip.classList.remove('hidden');
}

function hideChartTip() {
  const tip = document.getElementById('chartTooltip');
  if (tip) tip.classList.add('hidden');
}
