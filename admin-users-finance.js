// ============================================================================
// SCRIMZONE ADMIN MODULE — LEADERBOARD, USERS, COMMUNITY, NOTIFS, FINANCE, SUPPORT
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

function renderUsersPage(el) {
  const q = state.userSearch.trim().toLowerCase();
  const list = state.profiles.filter((p) => {
    if (!q) return true;
    return (
      (p.full_name || '').toLowerCase().includes(q) ||
      (p.in_game_name || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q) ||
      (p.referral_code || '').toLowerCase().includes(q)
    );
  });

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <div class="panel-title">👥 All Users (${list.length})</div>
        <input class="input-field" style="max-width:280px;" placeholder="Search name, IGN, email, code..." value="${esc(state.userSearch)}" oninput="state.userSearch=this.value;renderPage()" />
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Player</th><th>Role / KYC</th><th>Deposited</th><th>Winning</th><th>Bonus</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${list.map((u) => `
              <tr>
                <td>
                  <strong>${esc(u.full_name || '—')}</strong> <span style="color:var(--purple-2);font-size:11.5px;">(${esc(u.in_game_name || 'No IGN')})</span>
                  <div style="font-size:11px;color:var(--text-muted);">${esc(u.email || '')} • ${esc(u.referral_code)}</div>
                </td>
                <td>
                  <span class="kpi-badge ${u.role === 'super_admin' ? 'b-purple' : u.role === 'staff' ? 'b-blue' : 'b-slate'}">${esc(u.role)}</span>
                  <span class="kpi-badge ${u.kyc_status === 'Verified' ? 'b-green' : 'b-amber'}">${esc(u.kyc_status)}</span>
                </td>
                <td>${u.deposited_coins} C</td>
                <td style="color:#059669;">${u.winning_coins} C</td>
                <td style="color:#7c3aed;">${u.bonus_coins} C</td>
                <td><span class="kpi-badge ${u.is_banned ? 'b-red' : 'b-green'}">${u.is_banned ? 'Banned' : 'Active'}</span></td>
                <td style="display:flex;gap:5px;flex-wrap:wrap;">
                  ${can('users_adjust_wallet') ? `<button class="btn-purple btn-xs btn-green" onclick="openAdjustWalletModal('${u.id}')">± Coins</button>` : ''}
                  ${can('users_edit_profile') ? `<button class="btn-purple btn-xs btn-outline" onclick="openEditUserModal('${u.id}')">Edit</button>` : ''}
                  ${can('users_ban') && u.role === 'player' ? `<button class="btn-purple btn-xs btn-red" onclick="toggleBanUser('${u.id}',${!u.is_banned})">${u.is_banned ? 'Unban' : 'Ban'}</button>` : ''}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function openAdjustWalletModal(uid) {
  const u = getProfileById(uid);
  if (!u) return;
  openModal(`Adjust Wallet — ${u.in_game_name || u.full_name}`, `
    <div style="font-size:12px;color:var(--text-muted);">Current: Deposited <strong>${u.deposited_coins}</strong> • Winning <strong>${u.winning_coins}</strong> • Bonus <strong>${u.bonus_coins}</strong></div>
    <div><label class="field-label">Wallet Bucket</label>
      <select id="awBucket" class="select-field"><option value="deposited">Deposited Coins</option><option value="winning">Winning Coins</option><option value="bonus">Bonus Coins</option></select>
    </div>
    <div><label class="field-label">Delta Amount (+ to Credit, - to Debit)</label><input id="awDelta" type="number" class="input-field" placeholder="e.g. 50 or -20" /></div>
    <div><label class="field-label">Reason (Shown in User Ledger)</label><input id="awReason" class="input-field" value="Admin Wallet Adjustment" /></div>
    <button class="btn-purple" onclick="submitAdjustWallet('${uid}')">Apply Wallet Adjustment</button>
  `);
}

async function submitAdjustWallet(uid) {
  const bucket = document.getElementById('awBucket').value;
  const delta = parseInt(document.getElementById('awDelta').value, 10);
  const reason = document.getElementById('awReason').value.trim();
  if (!delta) return showToast('Enter a non-zero coin amount.', 'err');
  const { error } = await sb.rpc('admin_adjust_wallet', {
    p_target_user_id: uid,
    p_bucket: bucket,
    p_delta: delta,
    p_reason: reason,
  });
  if (error) return showToast(error.message, 'err');
  closeModal();
  showToast(`Wallet updated (${delta > 0 ? '+' : ''}${delta} C)!`);
  logActivity('wallet_adjust', `Adjusted ${bucket} wallet by ${delta} C for user ${uid}`, 'Users');
  syncAllData(false);
}

function openEditUserModal(uid) {
  const u = getProfileById(uid);
  if (!u) return;
  openModal(`Edit Player — ${u.email}`, `
    <div><label class="field-label">Full Name</label><input id="euName" class="input-field" value="${esc(u.full_name)}" /></div>
    <div><label class="field-label">In-Game Name</label><input id="euIgn" class="input-field" value="${esc(u.in_game_name)}" /></div>
    <div><label class="field-label">KYC Status</label>
      <select id="euKyc" class="select-field">
        ${['Unverified', 'Pending', 'Verified'].map((k) => `<option value="${k}" ${u.kyc_status === k ? 'selected' : ''}>${k}</option>`).join('')}
      </select>
    </div>
    <button class="btn-purple" onclick="saveEditUser('${uid}')">Save Player</button>
  `);
}

async function saveEditUser(uid) {
  const { error } = await sb.from('profiles').update({
    full_name: document.getElementById('euName').value.trim(),
    in_game_name: document.getElementById('euIgn').value.trim(),
    kyc_status: document.getElementById('euKyc').value,
  }).eq('id', uid);
  if (error) return showToast(error.message, 'err');
  closeModal();
  showToast('Player profile updated!');
  syncAllData(false);
}

async function toggleBanUser(uid, ban) {
  if (!confirm(ban ? 'Ban this player from ScrimZone?' : 'Unban this player?')) return;
  const { error } = await sb.from('profiles').update({ is_banned: ban }).eq('id', uid);
  if (error) return showToast(error.message, 'err');
  showToast(ban ? 'Player banned.' : 'Player unbanned.');
  logActivity('user_ban', `${ban ? 'Banned' : 'Unbanned'} user ${uid}`, 'Users');
  syncAllData(false);
}

function renderCommunityPage(el) {
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">💬 Post Live Community Announcement</div></div>
      <div class="form-grid-2">
        <div><label class="field-label">Title</label><input id="cmTitle" class="input-field" placeholder="e.g. Weekend Mega Tournament Rules" /></div>
        <div style="display:flex;align-items:flex-end;gap:8px;">
          <label class="perm-check" style="margin-bottom:8px;"><input type="checkbox" id="cmPin" /> Pin to Top</label>
        </div>
      </div>
      <div style="margin-bottom:12px;"><label class="field-label">Message</label><textarea id="cmBody" rows="3" class="textarea-field" placeholder="Write update for all players..."></textarea></div>
      <button class="btn-purple btn-sm" onclick="postCommunity()">📢 Publish Post</button>
    </div>

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">All Posts (${state.communityPosts.length})</div></div>
      ${state.communityPosts.length === 0
        ? `<div style="text-align:center;color:var(--text-muted);padding:24px;">No announcements yet.</div>`
        : state.communityPosts.map((c) => `
            <div class="user-row">
              <div>
                <div style="font-weight:800;font-size:13.5px;">${c.is_pinned ? '📌 ' : ''}${esc(c.title)}</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:3px;white-space:pre-wrap;">${esc(c.body)}</div>
                <div style="font-size:10.5px;color:#94a3b8;margin-top:4px;">${fmtDateTime(c.created_at)}</div>
              </div>
              <button class="btn-purple btn-xs btn-red" onclick="deleteRow('community_posts','${c.id}','Post')">Delete</button>
            </div>`).join('')
      }
    </div>`;
}

async function postCommunity() {
  const title = document.getElementById('cmTitle').value.trim();
  const body = document.getElementById('cmBody').value.trim();
  const is_pinned = document.getElementById('cmPin').checked;
  if (!title || !body) return showToast('Enter title and message.', 'err');
  const { error } = await sb.from('community_posts').insert({ author_id: state.profile.id, title, body, is_pinned });
  if (error) return showToast(error.message, 'err');
  showToast('Community announcement posted!');
  syncAllData(false);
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

function renderDepositsPage(el) {
  const f = state.depositFilter;
  const list = state.deposits.filter((d) => f === 'all' || d.status === f);
  el.innerHTML = `
    <div class="sub-tabs">
      ${['pending', 'approved', 'rejected', 'all'].map((s) => `<button class="sub-tab ${f === s ? 'active' : ''}" style="text-transform:capitalize;" onclick="state.depositFilter='${s}';renderPage()">${s} (${s === 'all' ? state.deposits.length : state.deposits.filter((x) => x.status === s).length})</button>`).join('')}
    </div>
    <div class="panel-card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Player</th><th>Amount</th><th>UTR / Reference</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${list.length === 0
              ? `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:26px;">No ${f} deposit requests.</td></tr>`
              : list.map((d) => {
                  const p = getProfileById(d.user_id);
                  const cls = d.status === 'approved' ? 'b-green' : d.status === 'rejected' ? 'b-red' : 'b-amber';
                  return `
                    <tr>
                      <td><strong>${esc(p?.in_game_name || p?.full_name || 'Player')}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(p?.email || '')}</div></td>
                      <td><span class="kpi-badge b-green" style="font-size:12px;">₹${d.amount}</span></td>
                      <td><code style="background:#f1f5f9;padding:3px 7px;border-radius:6px;">${esc(d.utr_number)}</code></td>
                      <td style="font-size:11.5px;color:var(--text-muted);">${fmtDateTime(d.created_at)}</td>
                      <td><span class="kpi-badge ${cls}">${esc(d.status)}</span></td>
                      <td style="display:flex;gap:6px;">
                        ${d.status === 'pending'
                          ? `<button class="btn-purple btn-xs btn-green" onclick="handleDepositReview('${d.id}','approved')">✓ Approve</button>
                             <button class="btn-purple btn-xs btn-red" onclick="handleDepositReview('${d.id}','rejected')">✕ Reject</button>`
                          : `<span style="font-size:11px;color:var(--text-muted);">${esc(d.admin_note || 'Reviewed')}</span>`}
                      </td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>`;
}

async function handleDepositReview(reqId, action) {
  const note = action === 'rejected' ? (prompt('Rejection reason (optional):') || 'Invalid UTR') : 'Verified';
  const { error } = await sb.rpc('review_deposit', { p_request_id: reqId, p_action: action, p_admin_note: note });
  if (error) return showToast(error.message, 'err');
  showToast(`Deposit ${action}!`);
  logActivity('deposit', `${action.toUpperCase()} deposit ${reqId}`, 'Deposits');
  syncAllData(false);
}

function renderWithdrawalsPage(el) {
  const f = state.withdrawFilter;
  const mf = state.withdrawMethodFilter;
  const list = state.withdrawals.filter((w) => {
    const statusOk = f === 'all' || w.status === f;
    const methodOk = mf === 'all' || w.method === mf;
    const permOk = state.isSuperAdmin || (w.method === 'bank' ? can('bank_transfers_manage') : can('withdrawals_manage'));
    return statusOk && methodOk && permOk;
  });

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
      <div class="sub-tabs" style="margin-bottom:0;">
        ${['pending', 'approved', 'rejected', 'all'].map((s) => `<button class="sub-tab ${f === s ? 'active' : ''}" style="text-transform:capitalize;" onclick="state.withdrawFilter='${s}';renderPage()">${s}</button>`).join('')}
      </div>
      <div class="sub-tabs" style="margin-bottom:0;">
        ${['all', 'upi', 'bank'].map((m) => `<button class="sub-tab ${mf === m ? 'active' : ''}" style="text-transform:uppercase;" onclick="state.withdrawMethodFilter='${m}';renderPage()">${m}</button>`).join('')}
      </div>
    </div>
    <div class="panel-card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Player</th><th>Amount</th><th>Method &amp; Destination</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${list.length === 0
              ? `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:26px;">No withdrawal requests found.</td></tr>`
              : list.map((w) => {
                  const p = getProfileById(w.user_id);
                  const cls = w.status === 'approved' ? 'b-green' : w.status === 'rejected' ? 'b-red' : 'b-amber';
                  const dest = w.method === 'bank'
                    ? `${esc(w.bank_details?.holder_name || '')} • A/C: ${esc(w.bank_details?.account_no || '')} • IFSC: ${esc(w.bank_details?.ifsc || '')}`
                    : esc(w.upi_id || '—');
                  return `
                    <tr>
                      <td><strong>${esc(p?.in_game_name || p?.full_name || 'Player')}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(p?.email || '')}</div></td>
                      <td><span class="kpi-badge b-amber" style="font-size:12px;">₹${w.amount}</span></td>
                      <td><span class="kpi-badge b-blue">${esc(w.method)}</span> <span style="font-size:11.5px;">${dest}</span></td>
                      <td style="font-size:11.5px;color:var(--text-muted);">${fmtDateTime(w.created_at)}</td>
                      <td><span class="kpi-badge ${cls}">${esc(w.status)}</span></td>
                      <td style="display:flex;gap:6px;">
                        ${w.status === 'pending'
                          ? `<button class="btn-purple btn-xs btn-green" onclick="handleWithdrawalReview('${w.id}','approved')">✓ Paid</button>
                             <button class="btn-purple btn-xs btn-red" onclick="handleWithdrawalReview('${w.id}','rejected')">✕ Reject &amp; Refund</button>`
                          : `<span style="font-size:11px;color:var(--text-muted);">${esc(w.admin_note || 'Reviewed')}</span>`}
                      </td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>`;
}

async function handleWithdrawalReview(reqId, action) {
  const note = action === 'rejected'
    ? (prompt('Reason for rejection (coins will auto-refund):') || 'Invalid payout details')
    : (prompt('Optional UTR / Payment reference:') || 'Paid');
  const { error } = await sb.rpc('review_withdrawal', { p_request_id: reqId, p_action: action, p_admin_note: note });
  if (error) return showToast(error.message, 'err');
  showToast(action === 'approved' ? 'Withdrawal marked Paid!' : 'Withdrawal rejected & coins refunded!');
  logActivity('withdrawal', `${action.toUpperCase()} withdrawal ${reqId}`, 'Withdrawals');
  syncAllData(false);
}

function renderSupportPage(el) {
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">🎧 Support Tickets (${state.supportTickets.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Player</th><th>Subject &amp; Message</th><th>Status</th><th>Reply</th></tr></thead>
          <tbody>
            ${state.supportTickets.length === 0
              ? `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:26px;">No support tickets yet.</td></tr>`
              : state.supportTickets.map((t) => {
                  const p = getProfileById(t.user_id);
                  const cls = t.status === 'resolved' || t.status === 'closed' ? 'b-green' : 'b-amber';
                  return `
                    <tr>
                      <td><strong>${esc(p?.in_game_name || 'Player')}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(p?.email || '')}</div></td>
                      <td>
                        <strong>${esc(t.subject)}</strong>
                        <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">${esc(t.message)}</div>
                        ${t.admin_reply ? `<div style="font-size:11.5px;color:#059669;margin-top:4px;"><strong>Reply:</strong> ${esc(t.admin_reply)}</div>` : ''}
                      </td>
                      <td><span class="kpi-badge ${cls}">${esc(t.status)}</span></td>
                      <td><button class="btn-purple btn-xs" onclick="openReplyTicketModal('${t.id}')">Reply</button></td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>`;
}

function openReplyTicketModal(tid) {
  const tk = state.supportTickets.find((x) => x.id === tid);
  if (!tk) return;
  openModal(`Ticket — ${tk.subject}`, `
    <div style="font-size:12.5px;background:#f8f9fc;padding:10px;border-radius:10px;">${esc(tk.message)}</div>
    <div><label class="field-label">Status</label>
      <select id="tkStatus" class="select-field">
        ${['open', 'in_progress', 'resolved', 'closed'].map((s) => `<option value="${s}" ${tk.status === s ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
    </div>
    <div><label class="field-label">Reply to Player</label><textarea id="tkReply" rows="3" class="textarea-field">${esc(tk.admin_reply)}</textarea></div>
    <button class="btn-purple" onclick="saveTicketReply('${tid}')">Send Reply</button>
  `);
}

async function saveTicketReply(tid) {
  const { error } = await sb.from('support_tickets').update({
    status: document.getElementById('tkStatus').value,
    admin_reply: document.getElementById('tkReply').value.trim(),
    handled_by: state.profile.id,
    updated_at: new Date().toISOString(),
  }).eq('id', tid);
  if (error) return showToast(error.message, 'err');
  closeModal();
  showToast('Ticket reply saved!');
  syncAllData(false);
}
