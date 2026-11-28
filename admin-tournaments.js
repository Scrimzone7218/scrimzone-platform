// ============================================================================
// SCRIMZONE ADMIN MODULE — TOURNAMENTS & TOURNAMENT MANAGEMENT
// ============================================================================

function renderTournamentsPage(el) {
  const editing = state.editingTourId ? getTourById(state.editingTourId) : null;
  const allowedModes = state.gameModes.filter((m) => canGameMode(m.id));
  const canShowForm = (editing && can('tournaments_edit_details')) || (!editing && can('tournaments_add'));
  const visibleTours = state.tournaments.filter((t) => canGameMode(t.game_mode_id));

  el.innerHTML = `
    ${canShowForm ? `
      <div class="panel-card">
        <div class="panel-head">
          <div class="panel-title">${editing ? '✏️ Edit Tournament' : '➕ Create New Tournament'}</div>
          ${editing ? `<button class="btn-purple btn-xs btn-outline" onclick="state.editingTourId=null;renderPage()">Cancel Edit</button>` : ''}
        </div>
        <div class="form-grid">
          <div><label class="field-label">Match Title</label><input id="tTitle" class="input-field" placeholder="e.g. EVENING SCRIM #101" value="${esc(editing?.title || '')}" /></div>
          <div><label class="field-label">Game Card</label>
            <select id="tCard" class="select-field">
              ${state.gameCards.map((c) => `<option value="${c.id}" ${editing?.game_card_id === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.game_type)})</option>`).join('')}
            </select>
          </div>
          <div><label class="field-label">Game Mode</label>
            <select id="tModeId" class="select-field">
              ${allowedModes.map((m) => `<option value="${m.id}" ${editing?.game_mode_id === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
            </select>
          </div>
          <div><label class="field-label">Map</label><input id="tMap" class="input-field" value="${esc(editing?.map || 'Erangel')}" /></div>
          <div><label class="field-label">Perspective</label>
            <select id="tPersp" class="select-field">
              <option value="TPP" ${(editing?.perspective || 'TPP') === 'TPP' ? 'selected' : ''}>TPP</option>
              <option value="FPP" ${editing?.perspective === 'FPP' ? 'selected' : ''}>FPP</option>
            </select>
          </div>
          <div><label class="field-label">Entry Fee (Coins)</label><input id="tEntry" type="number" min="0" class="input-field" value="${editing?.entry_fee ?? 15}" /></div>
          <div><label class="field-label">Per Kill (Coins)</label><input id="tKill" type="number" min="0" class="input-field" value="${editing?.per_kill ?? 10}" /></div>
          <div><label class="field-label">Prize Pool (Coins)</label><input id="tPrize" type="number" min="0" class="input-field" value="${editing?.prize_pool ?? 1000}" /></div>
          <div><label class="field-label">Total Slots</label><input id="tSlots" type="number" min="2" class="input-field" value="${editing?.total_slots ?? 48}" /></div>
          <div><label class="field-label">Schedule Label</label><input id="tTime" class="input-field" value="${esc(editing?.match_time_label || 'Today, 09:00 PM')}" /></div>
          <div><label class="field-label">Status</label>
            <select id="tStatus" class="select-field">
              ${['Upcoming', 'Ongoing', 'Completed'].map((s) => `<option value="${s}" ${(editing?.status || 'Upcoming') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div><label class="field-label">Room ID (Optional)</label><input id="tRoomId" class="input-field" value="${esc(editing?.room_id || '')}" placeholder="Set now or later" /></div>
          <div><label class="field-label">Room Password</label><input id="tRoomPass" class="input-field" value="${esc(editing?.room_password || '')}" placeholder="Set now or later" /></div>
        </div>
        <button class="btn-purple btn-sm" onclick="saveTournament()">${editing ? '💾 Update Tournament' : '🚀 Publish Tournament'}</button>
      </div>` : ''}

    <div class="panel-head"><div class="panel-title">🏆 Tournaments (${visibleTours.length})</div></div>
    ${visibleTours.length === 0
      ? `<div class="panel-card" style="text-align:center;color:var(--text-muted);padding:32px;">No tournaments found. Publish your first ScrimZone match above!</div>`
      : `<div class="t-grid">
          ${visibleTours.map((t) => {
            const badgeCls = t.status === 'Ongoing' ? 'b-green' : t.status === 'Upcoming' ? 'b-blue' : t.status === 'Cancelled' ? 'b-red' : 'b-slate';
            return `
              <div class="t-card">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                  <div>
                    <span class="kpi-badge b-purple">${esc(t.game_type)} • ${esc(t.mode)}</span>
                    <h3 style="font-size:14.5px;font-weight:800;margin-top:6px;">${esc(t.title)}</h3>
                    <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">🕒 ${esc(t.match_time_label)} • ${esc(t.map)} (${esc(t.perspective)})</div>
                  </div>
                  <span class="kpi-badge ${badgeCls}">${esc(t.status)}</span>
                </div>

                <div class="t-meta">
                  <span class="t-chip">Entry: ${t.entry_fee} C</span>
                  <span class="t-chip">Per Kill: ${t.per_kill} C</span>
                  <span class="t-chip">Prize: ${t.prize_pool} C</span>
                  <span class="t-chip">Slots: ${t.filled_slots}/${t.total_slots}</span>
                </div>

                <div class="room-box">
                  <div>
                    <strong>Room ID:</strong> ${esc(t.room_id || 'Not Set')}<br/>
                    <strong>Pass:</strong> ${esc(t.room_password || 'Not Set')}
                  </div>
                  ${can('tournaments_room_only') ? `<button class="btn-purple btn-xs" onclick="openRoomModal('${t.id}')">🔑 Set Room</button>` : ''}
                </div>

                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;">
                  ${can('tournaments_edit_details') ? `<button class="btn-purple btn-xs btn-outline" onclick="state.editingTourId='${t.id}';renderPage();window.scrollTo({top:0,behavior:'smooth'})">Edit</button>` : ''}
                  ${(can('tournaments_status_only') || can('tournaments_edit_details')) && t.status !== 'Cancelled' ? `<button class="btn-purple btn-xs btn-amber" onclick="openStatusModal('${t.id}')">Status</button>` : ''}
                  ${can('tournaments_notify') ? `<button class="btn-purple btn-xs btn-outline" onclick="openMatchNotifyModal('${t.id}')">🔔 Notify</button>` : ''}
                  ${can('tournament_mgmt') ? `<button class="btn-purple btn-xs btn-green" onclick="openResultsForTournament('${t.id}')">Results</button>` : ''}
                  ${can('tournaments_cancel') && !['Cancelled', 'Completed'].includes(t.status) ? `<button class="btn-purple btn-xs btn-red" style="margin-left:auto;" onclick="cancelTournamentRefund('${t.id}')">Cancel &amp; Refund</button>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>`
    }
  `;
}

async function saveTournament() {
  const cardId = document.getElementById('tCard').value;
  const modeId = document.getElementById('tModeId').value;
  const card = state.gameCards.find((c) => c.id === cardId);
  const gm = state.gameModes.find((m) => m.id === modeId);
  const modeName = gm?.team_size === 1 ? 'SOLO' : gm?.team_size === 2 ? 'DUO' : 'SQUAD';

  const payload = {
    title: document.getElementById('tTitle').value.trim(),
    game_card_id: cardId || null,
    game_mode_id: modeId || null,
    game_type: card?.game_type || 'BGMI',
    mode: modeName,
    map: document.getElementById('tMap').value.trim() || 'Erangel',
    perspective: document.getElementById('tPersp').value,
    entry_fee: parseInt(document.getElementById('tEntry').value, 10) || 0,
    per_kill: parseInt(document.getElementById('tKill').value, 10) || 0,
    prize_pool: parseInt(document.getElementById('tPrize').value, 10) || 0,
    total_slots: parseInt(document.getElementById('tSlots').value, 10) || 48,
    match_time_label: document.getElementById('tTime').value.trim() || 'Today, 09:00 PM',
    status: document.getElementById('tStatus').value,
    room_id: document.getElementById('tRoomId').value.trim(),
    room_password: document.getElementById('tRoomPass').value.trim(),
  };
  if (!payload.title) return showToast('Enter a Match Title.', 'err');

  let res;
  if (state.editingTourId) {
    res = await sb.from('tournaments').update(payload).eq('id', state.editingTourId);
  } else {
    payload.created_by = state.profile.id;
    res = await sb.from('tournaments').insert(payload);
  }
  if (res.error) return showToast(res.error.message, 'err');

  state.editingTourId = null;
  showToast('Tournament published to ScrimZone!');
  logActivity('tournament', `Saved tournament: ${payload.title}`, 'Tournaments');
  syncAllData(false);
}

function openRoomModal(tourId) {
  const t = getTourById(tourId);
  if (!t) return;
  openModal(`Room ID — ${t.title}`, `
    <div><label class="field-label">Room ID</label><input id="mRoomId" class="input-field" value="${esc(t.room_id)}" placeholder="e.g. 4829103" /></div>
    <div><label class="field-label">Room Password</label><input id="mRoomPass" class="input-field" value="${esc(t.room_password)}" placeholder="e.g. SZ99" /></div>
    <button class="btn-purple" onclick="saveRoomOnly('${t.id}')">Save Room Credentials</button>
  `);
}

async function saveRoomOnly(tourId) {
  const room_id = document.getElementById('mRoomId').value.trim();
  const room_password = document.getElementById('mRoomPass').value.trim();
  const { error } = await sb.from('tournaments').update({ room_id, room_password }).eq('id', tourId);
  if (error) return showToast(error.message, 'err');
  closeModal();
  showToast('Room ID & Password updated live!');
  logActivity('room_update', `Updated Room ID for tournament ${tourId}`, 'Tournaments');
  syncAllData(false);
}

function openStatusModal(tourId) {
  const t = getTourById(tourId);
  if (!t) return;
  openModal(`Update Status — ${t.title}`, `
    <div>
      <label class="field-label">Match Status</label>
      <select id="mStatusSel" class="select-field">
        ${['Upcoming', 'Ongoing', 'Completed'].map((s) => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
    </div>
    <button class="btn-purple" onclick="saveStatusOnly('${t.id}')">Update Status</button>
  `);
}

async function saveStatusOnly(tourId) {
  const status = document.getElementById('mStatusSel').value;
  const { error } = await sb.from('tournaments').update({ status }).eq('id', tourId);
  if (error) return showToast(error.message, 'err');
  closeModal();
  showToast(`Match status changed to ${status}!`);
  logActivity('status_update', `Changed tournament status to ${status}`, 'Tournaments');
  syncAllData(false);
}

async function cancelTournamentRefund(tourId) {
  const t = getTourById(tourId);
  if (!confirm(`Cancel "${t?.title}" and automatically refund ALL joined players?`)) return;
  const { data, error } = await sb.rpc('cancel_tournament_and_refund', { p_tournament_id: tourId });
  if (error) return showToast(error.message, 'err');
  showToast(`Cancelled! Refunded ${data?.total_refunded || 0} C to ${data?.refunded_users || 0} player(s).`);
  logActivity('cancel_refund', `Cancelled ${t?.title} & refunded ${data?.total_refunded || 0} C`, 'Tournaments');
  syncAllData(false);
}

function openMatchNotifyModal(tourId) {
  const t = getTourById(tourId);
  if (!t) return;
  openModal(`Notify Players — ${t.title}`, `
    <div><label class="field-label">Title</label><input id="mnTitle" class="input-field" value="Room ID Live — ${esc(t.title)}" /></div>
    <div><label class="field-label">Message</label><textarea id="mnMsg" rows="3" class="textarea-field">Room ID & Password are now live in My Contest. Join before match starts!</textarea></div>
    <button class="btn-purple" onclick="sendMatchNotification('${t.id}')">🔔 Send to Joined Players</button>
  `);
}

async function sendMatchNotification(tourId) {
  const title = document.getElementById('mnTitle').value.trim();
  const message = document.getElementById('mnMsg').value.trim();
  if (!title || !message) return showToast('Enter title and message.', 'err');
  const { error } = await sb.from('notifications').insert({
    tournament_id: tourId,
    title,
    message,
    type: 'match',
    created_by: state.profile.id,
  });
  if (error) return showToast(error.message, 'err');
  closeModal();
  showToast('Notification sent to match players!');
  logActivity('notify', `Sent match notification: ${title}`, 'Tournaments');
  syncAllData(false);
}

function openResultsForTournament(tourId) {
  state.tmResultMatchId = tourId;
  state.tmTab = 'results';
  navigate('tournament-mgmt');
}

function renderTournamentMgmtPage(el) {
  const tab = state.tmTab;
  let body = '';

  if (tab === 'registrations') {
    const filtered = state.tmMatchFilter === 'ALL'
      ? state.entries
      : state.entries.filter((e) => e.tournament_id === state.tmMatchFilter);

    body = `
      <div class="group-controls">
        <strong style="font-size:12.5px;">Filter Match:</strong>
        <select class="select-field" style="width:auto;min-width:220px;" onchange="state.tmMatchFilter=this.value;renderPage()">
          <option value="ALL" ${state.tmMatchFilter === 'ALL' ? 'selected' : ''}>All Matches (${state.entries.length})</option>
          ${state.tournaments.map((t) => `<option value="${t.id}" ${state.tmMatchFilter === t.id ? 'selected' : ''}>${esc(t.title)} (${t.filled_slots}/${t.total_slots})</option>`).join('')}
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Player IGN</th><th>Account</th><th>Slot</th><th>Tournament</th><th>Paid</th><th>Group</th><th>Joined</th><th>Action</th></tr></thead>
          <tbody>
            ${filtered.length === 0
              ? `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:26px;">No registrations found.</td></tr>`
              : filtered.map((e, i) => {
                  const t = getTourById(e.tournament_id);
                  const p = getProfileById(e.user_id);
                  return `
                    <tr>
                      <td>${i + 1}</td>
                      <td style="color:var(--purple-2);">${esc(e.in_game_name)}</td>
                      <td style="font-size:11.5px;color:var(--text-muted);">${esc(p?.email || '—')}</td>
                      <td><span class="kpi-badge b-purple">${esc(e.slot_label)}</span></td>
                      <td>${esc(t?.title || '—')}</td>
                      <td>${e.entry_fee_paid} C</td>
                      <td>${e.group_name ? `<span class="kpi-badge b-blue">${esc(e.group_name)}</span>` : '—'}</td>
                      <td style="font-size:11.5px;color:var(--text-muted);">${fmtDateTime(e.created_at)}</td>
                      <td><button class="btn-purple btn-xs btn-red" onclick="deleteRow('tournament_entries','${e.id}','Registration')">Remove</button></td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>`;
  } else if (tab === 'grouping') {
    const filtered = state.tmMatchFilter === 'ALL'
      ? state.entries
      : state.entries.filter((e) => e.tournament_id === state.tmMatchFilter);
    const size = Math.max(1, Number(state.groupSize) || 4);
    const groups = [];
    for (let i = 0; i < filtered.length; i += size) groups.push(filtered.slice(i, i + size));

    body = `
      <div class="group-controls">
        <strong style="font-size:12.5px;">🧩 Battlin Grouping:</strong>
        <select class="select-field" style="width:auto;min-width:200px;" onchange="state.tmMatchFilter=this.value;renderPage()">
          <option value="ALL" ${state.tmMatchFilter === 'ALL' ? 'selected' : ''}>All Matches (${state.entries.length})</option>
          ${state.tournaments.map((t) => `<option value="${t.id}" ${state.tmMatchFilter === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}
        </select>
        <label style="font-size:12px;color:var(--text-muted);">Lobby Size:</label>
        <input type="number" class="input-field" min="1" max="100" value="${size}" style="width:74px;" onchange="state.groupSize=Math.max(1,parseInt(this.value,10)||4);renderPage()" />
        <button class="btn-purple btn-sm" onclick="shuffleEntries()">🔀 Shuffle</button>
        <span style="font-size:11.5px;color:var(--text-muted);margin-left:auto;"><strong>${filtered.length}</strong> players → <strong>${groups.length}</strong> Group(s)</span>
      </div>

      ${groups.length === 0
        ? `<div style="text-align:center;color:var(--text-muted);padding:26px;">No players found for this filter.</div>`
        : `<div class="groups-grid">
            ${groups.map((grp, idx) => {
              const gName = `GROUP ${String.fromCharCode(65 + (idx % 26))}`;
              const ids = grp.map((p) => p.id).join(',');
              return `
                <div class="group-box">
                  <div class="group-box-head"><span>${gName} (Lobby #${idx + 1})</span><span>${grp.length}/${size}</span></div>
                  <div class="group-room-bar">
                    <input id="grp-rid-${idx}" placeholder="Room ID" value="${esc(grp[0]?.group_room_id || '')}" />
                    <input id="grp-rpass-${idx}" placeholder="Pass" value="${esc(grp[0]?.group_room_pass || '')}" />
                    <button class="btn-purple btn-xs" onclick="saveGroupRoom(${idx},'${gName}','${ids}')">Save</button>
                    <button class="btn-purple btn-xs btn-outline" onclick="copyGroupShare(${idx},'${gName}','${ids}')">Copy</button>
                  </div>
                  ${grp.map((p, pi) => `
                    <div class="group-member">
                      <span><strong>#${pi + 1}</strong> ${esc(p.in_game_name)}</span>
                      <span class="kpi-badge b-purple">${esc(p.slot_label)}</span>
                    </div>`).join('')}
                </div>`;
            }).join('')}
          </div>`
      }`;
  } else {
    if (!state.tmResultMatchId && state.tournaments.length > 0) {
      state.tmResultMatchId = state.tournaments[0].id;
    }
    const tour = getTourById(state.tmResultMatchId);
    const perKill = tour ? Number(tour.per_kill) || 0 : 0;
    const rows = state.entries.filter((e) => e.tournament_id === state.tmResultMatchId);

    body = `
      <div class="group-controls">
        <strong style="font-size:12.5px;">🏆 Select Tournament:</strong>
        <select class="select-field" style="width:auto;min-width:230px;" onchange="state.tmResultMatchId=this.value;renderPage()">
          ${state.tournaments.length === 0
            ? `<option value="">No tournaments</option>`
            : state.tournaments.map((t) => `<option value="${t.id}" ${state.tmResultMatchId === t.id ? 'selected' : ''}>${esc(t.title)} (${esc(t.status)})</option>`).join('')
          }
        </select>
        ${tour ? `<span class="kpi-badge b-purple">Per Kill: ${perKill} C</span><span class="kpi-badge b-green">Prize Pool: ${tour.prize_pool} C</span>` : ''}
        <button class="btn-purple btn-sm btn-green" style="margin-left:auto;" onclick="saveAndCreditResults('${state.tmResultMatchId}')">💾 Save &amp; Credit Prizes</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Player IGN</th><th>Slot</th><th>Per Kill</th><th>Kills</th><th>Extra / Rank Prize</th><th>Rank</th><th>Total Prize</th><th>Status</th></tr></thead>
          <tbody>
            ${rows.length === 0
              ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:26px;">No players joined this tournament.</td></tr>`
              : rows.map((r) => {
                  const total = r.kills * perKill + r.extra_amount;
                  return `
                    <tr data-entry-id="${r.id}">
                      <td style="color:var(--purple-2);">${esc(r.in_game_name)}</td>
                      <td><span class="kpi-badge b-purple">${esc(r.slot_label)}</span></td>
                      <td>${perKill} C</td>
                      <td><input id="rk-k-${r.id}" type="number" min="0" class="mini-input" value="${r.kills}" oninput="recalcRes('${r.id}',${perKill})" /></td>
                      <td><input id="rk-e-${r.id}" type="number" min="0" class="mini-input" value="${r.extra_amount}" oninput="recalcRes('${r.id}',${perKill})" /></td>
                      <td><input id="rk-r-${r.id}" type="number" min="0" class="mini-input" value="${r.rank_pos}" /></td>
                      <td><span id="rk-t-${r.id}" class="kpi-badge b-green" style="font-size:12px;">${total} C</span></td>
                      <td><span class="kpi-badge ${r.prize_credited ? 'b-green' : 'b-slate'}">${r.prize_credited ? 'Credited' : 'Pending'}</span></td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>`;
  }

  el.innerHTML = `
    <div class="sub-tabs">
      <button class="sub-tab ${tab === 'registrations' ? 'active' : ''}" onclick="state.tmTab='registrations';renderPage()">📋 Registrations (${state.entries.length})</button>
      <button class="sub-tab ${tab === 'grouping' ? 'active' : ''}" onclick="state.tmTab='grouping';renderPage()">🧩 Battlin Group Manager</button>
      <button class="sub-tab ${tab === 'results' ? 'active' : ''}" onclick="state.tmTab='results';renderPage()">🏅 Results &amp; Prize Credit</button>
    </div>
    <div class="panel-card">${body}</div>`;
}

function shuffleEntries() {
  for (let i = state.entries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.entries[i], state.entries[j]] = [state.entries[j], state.entries[i]];
  }
  renderPage();
}

async function saveGroupRoom(idx, gName, idsStr) {
  const ids = idsStr.split(',').filter(Boolean);
  const group_room_id = document.getElementById(`grp-rid-${idx}`).value.trim();
  const group_room_pass = document.getElementById(`grp-rpass-${idx}`).value.trim();
  const { error } = await sb
    .from('tournament_entries')
    .update({ group_name: gName, group_room_id, group_room_pass })
    .in('id', ids);
  if (error) return showToast(error.message, 'err');
  showToast(`${gName} Room ID saved!`);
  logActivity('group_room', `Assigned ${gName} Room ID to ${ids.length} players`, 'Tournament Management');
  syncAllData(false);
}

function copyGroupShare(idx, gName, idsStr) {
  const ids = idsStr.split(',');
  const rid = document.getElementById(`grp-rid-${idx}`).value.trim() || 'TBA';
  const rpass = document.getElementById(`grp-rpass-${idx}`).value.trim() || 'TBA';
  const members = state.entries.filter((e) => ids.includes(e.id));
  const text = [
    `🏆 ${state.settings.brand_name || 'SCRIMZONE'} — ${gName}`,
    `🔑 Room ID: ${rid} | Pass: ${rpass}`,
    `-------------------------`,
    ...members.map((m, i) => `${i + 1}. ${m.in_game_name} (${m.slot_label})`),
  ].join('\n');
  navigator.clipboard.writeText(text).then(() => showToast(`${gName} copied!`));
}

function recalcRes(id, perKill) {
  const k = parseInt(document.getElementById(`rk-k-${id}`).value, 10) || 0;
  const e = parseInt(document.getElementById(`rk-e-${id}`).value, 10) || 0;
  const badge = document.getElementById(`rk-t-${id}`);
  if (badge) badge.textContent = `${k * perKill + e} C`;
}

async function saveAndCreditResults(tourId) {
  if (!tourId) return;
  const rows = Array.from(document.querySelectorAll('tr[data-entry-id]'));
  if (rows.length === 0) return showToast('No players to update.', 'err');

  const results = rows.map((tr) => {
    const id = tr.getAttribute('data-entry-id');
    return {
      entry_id: id,
      kills: parseInt(document.getElementById(`rk-k-${id}`).value, 10) || 0,
      extra_amount: parseInt(document.getElementById(`rk-e-${id}`).value, 10) || 0,
      rank_pos: parseInt(document.getElementById(`rk-r-${id}`).value, 10) || 0,
    };
  });

  const { data, error } = await sb.rpc('credit_match_results', {
    p_tournament_id: tourId,
    p_results: results,
  });
  if (error) return showToast(error.message, 'err');
  showToast(`Results saved & prizes credited for ${data?.entries_updated || 0} entries!`);
  logActivity('results', `Credited match results for tournament ${tourId}`, 'Tournament Management');
  syncAllData(false);
}
