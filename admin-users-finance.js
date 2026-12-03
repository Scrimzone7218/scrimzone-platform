// ============================================================================
// SCRIMZONE ADMIN MODULE — PRO LEADERBOARD & GLOBAL NOTIFICATIONS (v4.4)
// ============================================================================

let _adminLbRows = [];

function _lbMetricMeta(metric) {
  if (metric === 'kills') return { key: 'kills', label: 'Top Fraggers', unit: 'Kills', badgeCls: 'b-purple' };
  if (metric === 'wins') return { key: 'wins', label: 'Most #1 Wins', unit: 'Wins', badgeCls: 'b-amber' };
  return { key: 'coins', label: 'Top Earners', unit: 'C', badgeCls: 'b-green' };
}

function _exportAdminLeaderboardCsv() {
  const rows = _getFilteredAdminLbRows();
  if (!rows.length) return showToast('No leaderboard rows to export.', 'err');
  const period = state.lbPeriod || 'fulltime';
  const metric = state.lbMetric || 'coins';
  const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['Rank', 'User ID', 'Player IGN', 'Full Name', 'Matches', 'Kills', '#1 Wins', 'Total Winnings (C)'].map(csvCell).join(',')];
  rows.forEach((r) => {
    lines.push([
      `#${r.rank}`,
      r.display_id ? `#${r.display_id}` : '',
      r.in_game_name || '',
      r.full_name || '',
      r.matches || 0,
      r.kills || 0,
      r.wins || 0,
      r.coins || 0,
    ].map(csvCell).join(','));
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `scrimzone-leaderboard-${period}-${metric}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`Exported ${rows.length} ranked players!`);
}

function _getFilteredAdminLbRows() {
  const q = String(state.lbSearch || '').trim().toLowerCase();
  if (!q) return _adminLbRows;
  return _adminLbRows.filter((r) => {
    const hay = `#${r.rank} #${r.display_id || ''} ${r.in_game_name || ''} ${r.full_name || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

function _renderAdminLbPodiumHtml(rows, metric, isLudo = false) {
  if (!rows || rows.length === 0) return '';
  const top3 = rows.slice(0, 3);
  const styles = [
    { medal: '🥇', bg: 'linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%)', border: '#fcd34d', accent: '#b45309' },
    { medal: '🥈', bg: 'linear-gradient(135deg,#f8fafc 0%,#e2e8f0 100%)', border: '#cbd5e1', accent: '#475569' },
    { medal: '🥉', bg: 'linear-gradient(135deg,#fff7ed 0%,#ffedd5 100%)', border: '#fdba74', accent: '#c2410c' },
  ];
  return `
    <div class="form-grid-3" style="gap:12px;margin-bottom:14px;">
      ${top3.map((r, i) => {
        const st = styles[i];
        const initial = String(r.in_game_name || r.full_name || 'P')[0].toUpperCase();
        const primaryVal = (metric === 'kills' && !isLudo)
          ? `${Number(r.kills) || 0} Kills`
          : metric === 'wins'
            ? `${Number(r.wins) || 0} Wins`
            : `₹${Number(r.coins) || 0}`;
        const statsLine = isLudo
          ? `${Number(r.matches) || 0} Games • ${Number(r.wins) || 0} Wins`
          : `${Number(r.matches) || 0} Matches • ${Number(r.kills) || 0} Kills • ${Number(r.wins) || 0} Wins`;
        return `
          <div
            onclick="${r.user_id ? `jumpToUserProfile('${r.user_id}','${isLudo ? 'overview' : 'tournaments'}')` : ''}"
            style="background:${st.bg};border:1.5px solid ${st.border};border-radius:14px;padding:14px 16px;cursor:${r.user_id ? 'pointer' : 'default'};display:flex;align-items:center;gap:12px;box-shadow:0 3px 10px rgba(15,23,42,0.05);"
          >
            ${r.avatar_url
              ? `<img src="${esc(r.avatar_url)}" alt="${esc(r.in_game_name)}" style="width:44px;height:44px;border-radius:12px;object-fit:cover;border:2px solid #fff;flex-shrink:0;" />`
              : `<div style="width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#7c3aed,#5b21b6);color:#fff;font-weight:900;font-size:17px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initial)}</div>`
            }
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:14px;">${st.medal}</span>
                <span style="font-size:13.5px;font-weight:900;color:#1e1b4b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r.in_game_name || 'Player')}</span>
                ${r.display_id ? `<span style="background:rgba(124,58,237,0.12);color:#6d28d9;font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;">#${r.display_id}</span>` : ''}
              </div>
              <div style="font-size:17px;font-weight:900;color:${st.accent};margin-top:3px;">${primaryVal}</div>
              <div style="font-size:10.5px;color:#64748b;font-weight:600;margin-top:2px;">${statsLine}</div>
            </div>
          </div>`;
      }).join('')}
    </div>`;
}

function _renderAdminLbTableHtml(rows, metric, isLudo = false) {
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="padding-left:16px;">RANK</th>
            <th>PLAYER</th>
            <th>${isLudo ? 'GAMES' : 'MATCHES'}</th>
            ${isLudo ? '' : '<th>TOTAL KILLS</th>'}
            <th>${isLudo ? 'LUDO WINS' : '#1 WINS'}</th>
            <th>TOTAL WINNINGS</th>
            <th style="padding-right:16px;">MANAGE</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length === 0
            ? `<tr><td colspan="${isLudo ? 6 : 7}" style="text-align:center;color:var(--text-muted);padding:28px;">No ranked players found for this period/filter yet.</td></tr>`
            : rows.map((r) => {
                const initial = String(r.in_game_name || r.full_name || 'P')[0].toUpperCase();
                return `
                  <tr>
                    <td style="padding-left:16px;">
                      <span class="kpi-badge ${r.rank === 1 ? 'b-amber' : r.rank <= 3 ? 'b-purple' : 'b-slate'}">#${r.rank}</span>
                    </td>
                    <td>
                      <div style="display:flex;align-items:center;gap:9px;">
                        ${r.avatar_url
                          ? `<img src="${esc(r.avatar_url)}" alt="" style="width:30px;height:30px;border-radius:8px;object-fit:cover;" />`
                          : `<div style="width:30px;height:30px;border-radius:8px;background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initial)}</div>`
                        }
                        <div>
                          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                            <strong style="color:#1e1b4b;">${esc(r.in_game_name || 'Player')}</strong>
                            ${r.display_id ? `<span style="background:#f3e8ff;color:#7c3aed;font-size:9px;font-weight:800;padding:1.5px 6px;border-radius:5px;">ID #${r.display_id}</span>` : ''}
                            ${r.is_partner ? `<span style="background:#fef3c7;color:#b45309;font-size:8.5px;font-weight:900;padding:1px 5px;border-radius:4px;">★ PARTNER</span>` : ''}
                          </div>
                          ${r.full_name && r.full_name !== r.in_game_name ? `<div style="font-size:10.5px;color:#94a3b8;">${esc(r.full_name)}</div>` : ''}
                        </div>
                      </div>
                    </td>
                    <td style="font-weight:700;color:#475569;">${Number(r.matches) || 0}</td>
                    ${isLudo ? '' : `<td><span class="kpi-badge ${metric === 'kills' ? 'b-purple' : 'b-slate'}">${Number(r.kills) || 0} Kills</span></td>`}
                    <td><span class="kpi-badge ${metric === 'wins' ? 'b-amber' : 'b-slate'}">${Number(r.wins) || 0} Wins</span></td>
                    <td><span class="kpi-badge ${metric === 'coins' ? 'b-green' : 'b-slate'}">₹${Number(r.coins) || 0}</span></td>
                    <td style="padding-right:16px;">
                      ${r.user_id
                        ? `<button type="button" class="btn-purple btn-xs btn-outline" onclick="jumpToUserProfile('${r.user_id}','${isLudo ? 'overview' : 'tournaments'}')">Profile ↗</button>`
                        : '—'
                      }
                    </td>
                  </tr>`;
              }).join('')
          }
        </tbody>
      </table>
    </div>`;
}

function onAdminLbSearch(val) {
  state.lbSearch = val;
  const isLudo = (state.lbGame || 'ALL') === 'LUDO';
  const wrap = document.getElementById('lbTableWrap');
  if (wrap) wrap.innerHTML = _renderAdminLbTableHtml(_getFilteredAdminLbRows(), state.lbMetric || 'coins', isLudo);
}

async function renderLeaderboardPage(el) {
  const period = state.lbPeriod || 'fulltime';
  const lbGame = state.lbGame || 'ALL';
  const isLudo = lbGame === 'LUDO';
  if (isLudo && state.lbMetric === 'kills') {
    state.lbMetric = 'coins';
  }
  const metric = state.lbMetric || 'coins';

  const gameChips = [
    { k: 'ALL', l: 'All eSports' },
    { k: 'BGMI', l: 'BGMI' },
    { k: 'FREE FIRE', l: 'Free Fire' },
    { k: 'CODM', l: 'CODM' },
    { k: 'LUDO', l: '🎲 Ludo' },
  ];

  const metricChips = isLudo
    ? [{ k: 'coins', l: '💰 Top Earners' }, { k: 'wins', l: '🏆 Most Wins' }]
    : [{ k: 'coins', l: '💰 Top Earners' }, { k: 'kills', l: '🎯 Top Fraggers' }, { k: 'wins', l: '🏆 Most #1 Wins' }];

  el.innerHTML = `
    <div class="panel-card" style="padding:12px 15px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #f1f5f9;">
        <span style="font-size:10.5px;font-weight:800;color:#64748b;text-transform:uppercase;margin-right:4px;">Game Engine:</span>
        ${gameChips.map((g) => `
          <button type="button" onclick="state.lbGame='${g.k}';renderPage()" style="
            padding:5.5px 12px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid ${lbGame === g.k ? (g.k === 'LUDO' ? '#059669' : '#7c3aed') : '#e2e8f0'};
            background:${lbGame === g.k ? (g.k === 'LUDO' ? '#ecfdf5' : '#ede9fe') : '#fff'};
            color:${lbGame === g.k ? (g.k === 'LUDO' ? '#047857' : '#6d28d9') : '#475569'};
          ">${g.l}</button>`).join('')}
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${[
            { k: 'fulltime', l: 'All-Time' },
            { k: 'monthly', l: 'Monthly' },
            { k: 'weekly', l: 'Weekly' },
          ].map((p) => `
            <button type="button" onclick="state.lbPeriod='${p.k}';renderPage()" style="
              padding:6.5px 13px;border-radius:9px;font-size:11.5px;font-weight:800;cursor:pointer;border:none;
              background:${period === p.k ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : '#f1f5f9'};
              color:${period === p.k ? '#fff' : '#475569'};
            ">${p.l}</button>`).join('')}

          <span style="width:1px;height:20px;background:#e2e8f0;margin:0 4px;"></span>

          ${metricChips.map((m) => `
            <button type="button" onclick="state.lbMetric='${m.k}';renderPage()" style="
              padding:6px 12px;border-radius:9px;font-size:11.5px;font-weight:800;cursor:pointer;
              border:1px solid ${metric === m.k ? '#c4b5fd' : '#e2e8f0'};
              background:${metric === m.k ? '#ede9fe' : '#fff'};
              color:${metric === m.k ? '#6d28d9' : '#475569'};
            ">${m.l}</button>`).join('')}
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <input
            type="text"
            class="input-field"
            value="${esc(state.lbSearch || '')}"
            placeholder="Search IGN or #ID..."
            oninput="onAdminLbSearch(this.value)"
            style="width:190px;height:34px;padding:5px 10px;font-size:12px;"
          />
          <button type="button" class="btn-purple btn-sm btn-outline" onclick="_exportAdminLeaderboardCsv()">${SZ_SVG.fileDoc} Export CSV</button>
        </div>
      </div>
    </div>

    <div id="lbPodiumWrap"></div>
    <div class="panel-card" style="padding:0;overflow:hidden;" id="lbTableWrap">
      <div style="text-align:center;color:var(--text-muted);padding:28px;">Loading live leaderboard...</div>
    </div>`;

  let res;
  if (isLudo) {
    res = await sb.rpc('get_ludo_leaderboard', { p_period: period, p_metric: metric });
  } else {
    res = await sb.rpc('get_esports_leaderboard', { p_period: period, p_metric: metric, p_game_type: lbGame });
    if (res.error) {
      res = await sb.rpc('get_leaderboard', { p_period: period, p_metric: metric });
    }
  }

  _adminLbRows = Array.isArray(res?.data) ? res.data : [];
  const podium = document.getElementById('lbPodiumWrap');
  const tableWrap = document.getElementById('lbTableWrap');
  if (podium) podium.innerHTML = _renderAdminLbPodiumHtml(_adminLbRows, metric, isLudo);
  if (tableWrap) tableWrap.innerHTML = _renderAdminLbTableHtml(_getFilteredAdminLbRows(), metric, isLudo);
}


function renderNotificationsPage(el) {
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">🔔 Send Push Notification</div></div>
      <div class="form-grid-3">
        <div><label class="field-label">Target</label>
          <select id="ntTarget" class="select-field" onchange="document.getElementById('ntTourWrap').classList.toggle('hidden', this.value !== 'match')">
            <option value="global">All Players (Global)</option>
            <option value="match">Specific Tournament Players</option>
          </select>
        </div>
        <div id="ntTourWrap" class="hidden"><label class="field-label">Select Tournament</label>
          <select id="ntTour" class="select-field">${state.tournaments.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select>
        </div>
        <div><label class="field-label">Type</label>
          <select id="ntType" class="select-field"><option value="info">Info</option><option value="match">Match</option><option value="promo">Promo</option><option value="wallet">Wallet</option></select>
        </div>
      </div>
      <div class="form-grid-2">
        <div><label class="field-label">Title</label><input id="ntTitle" class="input-field" placeholder="Notification heading" /></div>
        <div><label class="field-label">Message</label><input id="ntMsg" class="input-field" placeholder="Short alert message" /></div>
      </div>
      <button class="btn-purple btn-sm" onclick="sendGlobalNotification()">🚀 Send Notification</button>
    </div>

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">Recent Notifications (${state.notifications.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Message</th><th>Type</th><th>Sent At</th><th>Action</th></tr></thead>
          <tbody>
            ${state.notifications.map((n) => `
              <tr>
                <td><strong>${esc(n.title)}</strong></td>
                <td style="font-size:12px;color:var(--text-muted);">${esc(n.message)}</td>
                <td><span class="kpi-badge b-purple">${esc(n.type)}</span></td>
                <td style="font-size:11.5px;color:var(--text-muted);">${fmtDateTime(n.created_at)}</td>
                <td>${state.isSuperAdmin ? `<button class="btn-purple btn-xs btn-red" onclick="deleteRow('notifications','${n.id}','Notification')">Delete</button>` : '—'}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

async function sendGlobalNotification() {
  const target = document.getElementById('ntTarget').value;
  const title = document.getElementById('ntTitle').value.trim();
  const message = document.getElementById('ntMsg').value.trim();
  const type = document.getElementById('ntType').value;
  if (!title || !message) return showToast('Enter title and message.', 'err');
  const payload = {
    title,
    message,
    type,
    tournament_id: target === 'match' ? document.getElementById('ntTour').value : null,
    created_by: state.profile.id,
  };
  const { error } = await sb.from('notifications').insert(payload);
  if (error) return showToast(error.message, 'err');
  showToast('Notification sent!');
  logActivity('notify', `Sent notification: ${title}`, 'Notifications');
  syncAllData(false);
}
