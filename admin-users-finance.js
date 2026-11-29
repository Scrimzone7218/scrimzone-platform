// ============================================================================
// SCRIMZONE ADMIN MODULE — LEADERBOARD & GLOBAL NOTIFICATIONS
// (Cleaned v4.0: Legacy duplicate Users/Community/Deposits/Withdrawals/Support
//  renderers removed; handled by their dedicated modules.)
// ============================================================================

async function renderLeaderboardPage(el) {
  el.innerHTML = `
    <div class="sub-tabs">
      ${['fulltime', 'weekly', 'monthly'].map((p) => `<button class="sub-tab ${state.lbPeriod === p ? 'active' : ''}" style="text-transform:capitalize;" onclick="state.lbPeriod='${p}';renderPage()">${p}</button>`).join('')}
    </div>
    <div class="panel-card" id="lbCard"><div style="text-align:center;color:var(--text-muted);padding:24px;">Loading leaderboard...</div></div>`;

  const { data } = await sb.rpc('get_leaderboard', { p_period: state.lbPeriod });
  const rows = data || [];
  const card = document.getElementById('lbCard');
  if (!card) return;
  card.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Rank</th><th>Player IGN</th><th>Total Winnings</th></tr></thead>
        <tbody>
          ${rows.length === 0
            ? `<tr><td colspan="3" style="text-align:center;color:var(--text-muted);padding:24px;">No prize winners recorded for this period yet.</td></tr>`
            : rows.map((r) => `
                <tr>
                  <td><span class="kpi-badge ${r.rank <= 3 ? 'b-amber' : 'b-slate'}">#${r.rank}</span></td>
                  <td><strong>${esc(r.in_game_name)}</strong></td>
                  <td><span class="kpi-badge b-green">${r.coins} C</span></td>
                </tr>`).join('')
          }
        </tbody>
      </table>
    </div>`;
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
