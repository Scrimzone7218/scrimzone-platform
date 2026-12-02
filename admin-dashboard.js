// ============================================================================
// SCRIMZONE ADMIN MODULE — DASHBOARD (14 KPIs + 7-DAY CHART + RECENT PLAYERS)
// ============================================================================

function renderDashboard(el) {
  const players = state.profiles.filter((p) => p.role === 'player');
  const todayKey = new Date().toISOString().slice(0, 10);
  const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const weekCutoff = Date.now() - 7 * 86400000;

  const todayUsers = players.filter((p) => (p.created_at || '').slice(0, 10) === todayKey).length;
  const yestUsers = players.filter((p) => (p.created_at || '').slice(0, 10) === yest).length;
  const weekUsers = players.filter((p) => new Date(p.created_at).getTime() >= weekCutoff).length;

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
    const key = d.toISOString().slice(0, 10);
    const count = players.filter((p) => (p.created_at || '').slice(0, 10) === key).length;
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
