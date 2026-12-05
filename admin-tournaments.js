// ============================================================================
// SCRIMZONE ADMIN MODULE — TOURNAMENTS (EXACT REFERENCE + CANCEL/REFUND) & MGMT
// Features: Selectable Game Card Tabs, Instant #ID Search, Expandable Filters,
// Multi-Select Duplicate/Delete, Players Slot Inspector with No/Full/Partial/
// Custom Refund on Remove, Full Add/Edit Form, Banner Upload + Remove,
// Rank-Wise Prizes, Room Password Toggle, Permanent Cancel Lock + Partial/Manual Refund
// ============================================================================

let _pendingTourBannerFile = null;
let _tourPrizeRows = [];
let _cancelState = {
  refundEnabled: false,
  refundMode: 'full', // 'full' | 'partial_percent' | 'partial_manual'
  percentVal: 50,
  manualMap: {}, // entryId -> number
};
let _removePlayerState = {
  entryId: null,
  tourId: null,
  paid: 0,
  mode: 'none', // 'none' | 'full' | 'partial'
  partialKind: 'manual', // 'manual' | 'percent'
  manualAmt: 0,
  percentVal: 50,
};

function _isTourLocked(t) {
  return Boolean(t && (t.is_locked || (t.status || '').toLowerCase() === 'cancelled'));
}

function _tourMatchesGameCard(t, card) {
  if (!card || card.id === 'ALL') return true;
  if (t.game_card_id) return t.game_card_id === card.id;
  const tg = (t.game_type || '').toUpperCase().trim();
  const cg = (card.game_type || '').toUpperCase().trim();
  const cn = (card.name || '').toUpperCase().trim();
  return Boolean(tg && (tg === cg || cn.includes(tg) || tg.includes(cg)));
}

function _getTourDateStr(t) {
  if (t.match_date) return String(t.match_date).slice(0, 10);
  if (t.created_at) return String(t.created_at).slice(0, 10);
  return '';
}

function _getTourDisplayDate(t) {
  if (t.match_date) return fmtFullDate(t.match_date);
  if (t.created_at) return fmtFullDate(t.created_at);
  return '—';
}

function _getTourDisplayTime(t) {
  if (t.match_time) return fmtTime12(t.match_time);
  if (t.match_time_label) {
    const m = String(t.match_time_label).match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
    if (m) return m[1].toUpperCase();
    return t.match_time_label;
  }
  return '—';
}

function _getTourModeLabel(t) {
  const gm = t.game_mode_id ? (state.gameModes || []).find((m) => m.id === t.game_mode_id) : null;
  const modeName = gm ? gm.name : 'No Mode';
  const modType = (t.mode || 'SOLO').toUpperCase();
  return `${modeName} • ${modType}`;
}

function _getTourThumb(t) {
  if (t.banner_url) return t.banner_url;
  const gc = t.game_card_id ? (state.gameCards || []).find((c) => c.id === t.game_card_id) : null;
  return gc?.image_url || '';
}

function _getTourStatusBadge(status) {
  const s = (status || 'Upcoming').toUpperCase();
  if (s === 'ONGOING') return `<span class="status-pill status-active"><span class="status-dot"></span>ONGOING</span>`;
  if (s === 'UNDER REVIEW') return `<span class="status-pill" style="background:#fef3c7;color:#b45309;"><span class="status-dot"></span>UNDER REVIEW</span>`;
  if (s === 'COMPLETED') return `<span class="status-pill status-hidden"><span class="status-dot"></span>COMPLETED</span>`;
  if (s === 'CANCELLED') return `<span class="status-pill status-inactive"><span class="status-dot"></span>CANCELLED</span>`;
  return `<span class="status-pill" style="background:#fffbeb;color:#d97706;"><span class="status-dot"></span>UPCOMING</span>`;
}

function _fmtRefundModeLabel(mode) {
  const map = {
    none: 'No Refund',
    full: 'Full Refund (100%)',
    partial_percent: 'Partial Refund (%)',
    partial_manual: 'Manual Per-Player Refund',
  };
  return map[mode] || 'No Refund';
}

function _isCustomRoomTournament(t) {
  return Boolean(t && !isAutomatedGameType(t.game_type));
}

function _getCustomRoomTournaments() {
  return (state.tournaments || []).filter(_isCustomRoomTournament);
}

function _getFilteredTournamentsForSelectedGame() {
  const cards = (state.gameCards || []).filter(isCustomRoomGameCard);
  const activeCard = state.tourSelectedGameId === 'ALL'
    ? { id: 'ALL', name: 'All Matches' }
    : cards.find((c) => c.id === state.tourSelectedGameId) || null;
  if (state.tourSelectedGameId !== 'ALL' && !activeCard) {
    state.tourSelectedGameId = 'ALL';
  }
  const base = _getCustomRoomTournaments().filter((t) => canGameMode(t.game_mode_id) && (!activeCard || _tourMatchesGameCard(t, activeCard)));

  const q = (state.tourSearch || '').trim().toLowerCase();
  const stFilter = state.tourStatusFilter || 'ALL';
  const modeFilter = state.tourModeTypeFilter || 'ALL';
  const dFrom = state.tourDateFrom || '';
  const dTo = state.tourDateTo || '';

  const filtered = base.filter((t) => {
    if (stFilter !== 'ALL' && (t.status || '').toLowerCase() !== stFilter.toLowerCase()) return false;
    if (modeFilter !== 'ALL' && (t.mode || '').toUpperCase() !== modeFilter.toUpperCase()) return false;
    const tDate = _getTourDateStr(t);
    if (dFrom && tDate && tDate < dFrom) return false;
    if (dTo && tDate && tDate > dTo) return false;
    if (q) {
      const autoId = String(getAutoId(t, state.tournaments));
      const modeLabel = _getTourModeLabel(t).toLowerCase();
      const hay = `#${autoId} ${autoId} ${(t.title || '').toLowerCase()} ${modeLabel} ${(t.status || '').toLowerCase()} ${(t.map || '').toLowerCase()}`;
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { base, filtered, activeCard };
}

function _activeTourFilterCount() {
  let c = 0;
  if (state.tourStatusFilter !== 'ALL') c++;
  if (state.tourModeTypeFilter !== 'ALL') c++;
  if (state.tourDateFrom) c++;
  if (state.tourDateTo) c++;
  return c;
}

// ==================== ROUTER INSIDE TOURNAMENTS TAB ====================
function renderTournamentsPage(el) {
  if (state.tourView === 'players' && state.tourPlayersMatchId) {
    renderTournamentPlayersView(el, state.tourPlayersMatchId);
    return;
  }
  if (state.tourView === 'form') {
    renderTournamentFormView(el, state.editingTourId);
    return;
  }
  renderTournamentsListView(el);
}

// ==================== 1. MAIN TOURNAMENTS LIST VIEW ====================
function renderTournamentsListView(el) {
  document.getElementById('topIcon').textContent = '🏆';
  document.getElementById('topTitle').textContent = 'TOURNAMENTS';
  document.getElementById('topSub').textContent = 'MANAGE GAME TOURNAMENTS AND PLAYERS';

  const cards = (state.gameCards || []).filter(isCustomRoomGameCard);
  if (state.tourSelectedGameId === undefined || state.tourSelectedGameId === null || (state.tourSelectedGameId !== 'ALL' && !cards.some((c) => c.id === state.tourSelectedGameId))) {
    state.tourSelectedGameId = 'ALL';
  }

  const { base, filtered, activeCard } = _getFilteredTournamentsForSelectedGame();
  const totalCount = base.length;
  const upcomingCount = base.filter((t) => (t.status || '').toLowerCase() === 'upcoming').length;
  const completedCount = base.filter((t) => (t.status || '').toLowerCase() === 'completed').length;
  const filterCount = _activeTourFilterCount();

  const validIds = new Set(base.map((t) => t.id));
  state.tourSelectedIds = (state.tourSelectedIds || []).filter((id) => validIds.has(id));
  const selCount = state.tourSelectedIds.length;

  const customTours = _getCustomRoomTournaments();
  const allMatchesCount = customTours.filter((t) => canGameMode(t.game_mode_id)).length;

  el.innerHTML = `
    <!-- Selectable Game Card Pill Tabs (Starting with All Matches Default) -->
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      <button
        type="button"
        onclick="selectTourGameTab('ALL')"
        style="
          display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:9px;
          font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.3px;cursor:pointer;border:none;transition:all 0.14s;
          background:${state.tourSelectedGameId === 'ALL' ? 'linear-gradient(135deg,#7c3aed,#6d28d9)' : '#fff'};
          color:${state.tourSelectedGameId === 'ALL' ? '#fff' : '#64748b'};
          box-shadow:${state.tourSelectedGameId === 'ALL' ? '0 4px 12px rgba(124,58,237,0.3)' : '0 1px 4px rgba(15,23,42,0.05)'};
        "
      >
        <span>All Matches</span>
        <span style="background:${state.tourSelectedGameId === 'ALL' ? 'rgba(255,255,255,0.22)' : '#f1f5f9'};color:${state.tourSelectedGameId === 'ALL' ? '#fff' : '#64748b'};padding:1.5px 6px;border-radius:6px;font-size:10px;">${allMatchesCount}</span>
      </button>

      ${cards.map((c) => {
        const isSel = c.id === state.tourSelectedGameId;
        const cnt = customTours.filter((t) => canGameMode(t.game_mode_id) && _tourMatchesGameCard(t, c)).length;
        return `
          <button
            type="button"
            onclick="selectTourGameTab('${c.id}')"
            style="
              display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:9px;
              font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.3px;cursor:pointer;border:none;transition:all 0.14s;
              background:${isSel ? 'linear-gradient(135deg,#7c3aed,#6d28d9)' : '#fff'};
              color:${isSel ? '#fff' : '#64748b'};
              box-shadow:${isSel ? '0 4px 12px rgba(124,58,237,0.3)' : '0 1px 4px rgba(15,23,42,0.05)'};
            "
          >
            <span>${esc(c.name)}</span>
            <span style="background:${isSel ? 'rgba(255,255,255,0.22)' : '#f1f5f9'};color:${isSel ? '#fff' : '#64748b'};padding:1.5px 6px;border-radius:6px;font-size:10px;">${cnt}</span>
          </button>`;
      }).join('')}
    </div>

    <!-- 3 Compact KPI Cards -->
    <div class="form-grid-3">
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#fef3c7;color:#d97706;">${SZ_SVG.trophy}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${totalCount}</div>
          <div class="kpi-label">TOTAL</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">${SZ_SVG.clock}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${upcomingCount}</div>
          <div class="kpi-label">UPCOMING</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#f1f5f9;color:#475569;">${SZ_SVG.checkCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${completedCount}</div>
          <div class="kpi-label">COMPLETED</div>
        </div>
      </div>
    </div>

    <!-- Section Header + Multi-Select Action Buttons -->
    <div class="panel-head" style="margin-bottom:10px;">
      <div class="section-heading" style="text-transform:uppercase;font-size:13.5px;letter-spacing:0.4px;">
        ${esc(activeCard ? activeCard.name : 'ALL')} TOURNAMENTS
      </div>
      <div id="tourHeaderActions" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${_renderTourHeaderActionsHtml(selCount)}
      </div>
    </div>

    <!-- Fast Search + Filter Bar -->
    <div class="panel-card" style="padding:10px 14px;margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:210px;">
          <span style="width:28px;height:28px;border-radius:8px;background:#f3e8ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${SZ_SVG.search}</span>
          <input
            id="tourSearchInput"
            type="text"
            value="${esc(state.tourSearch)}"
            placeholder="Search by #ID, title, mode, status..."
            oninput="onTourSearchInput(this.value)"
            style="border:none;outline:none;width:100%;font-size:12.5px;color:var(--text-dark);background:transparent;"
          />
          ${state.tourSearch ? `<button type="button" onclick="clearTourSearch()" style="border:none;background:#f1f5f9;color:#64748b;width:22px;height:22px;border-radius:6px;font-size:11px;cursor:pointer;">✕</button>` : ''}
        </div>

        <div style="display:flex;align-items:center;gap:8px;margin-left:auto;">
          <span style="font-size:10px;font-weight:800;color:#94a3b8;letter-spacing:0.4px;">SHOWING</span>
          <span id="tourShowingPill" style="background:#7c3aed;color:#fff;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:999px;">${filtered.length}/${totalCount}</span>
          <button
            type="button"
            onclick="toggleTourFilterPanel()"
            style="
              display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9px;
              font-size:11.5px;font-weight:700;cursor:pointer;
              border:1px solid ${state.tourFilterOpen || filterCount > 0 ? '#c4b5fd' : '#e2e8f0'};
              background:${state.tourFilterOpen || filterCount > 0 ? '#f3e8ff' : '#f8fafc'};
              color:${state.tourFilterOpen || filterCount > 0 ? '#6d28d9' : '#475569'};
            "
          >${SZ_SVG.sliders} Filter${filterCount > 0 ? ` (${filterCount})` : ''}</button>
        </div>
      </div>

      ${state.tourFilterOpen ? _renderTourFilterDrawerHtml() : ''}
    </div>

    <!-- Tournaments Table -->
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap" id="tourTableWrap">
        ${_renderTournamentsTableHtml(filtered)}
      </div>
    </div>
  `;
}

function _renderTourHeaderActionsHtml(selCount) {
  return `
    ${can('tournaments_add') ? `<button class="btn-purple btn-sm" onclick="openTournamentForm(null)">+ Add Tournament</button>` : ''}
    ${selCount > 0 && can('tournaments_add') ? `
      <button class="btn-purple btn-sm btn-green" onclick="duplicateSelectedTournaments()">
        ${SZ_SVG.copy} Duplicate Selected${selCount > 1 ? ` (${selCount})` : ''}
      </button>` : ''}
    ${selCount > 0 && (can('tournaments_cancel') || state.isSuperAdmin) ? `
      <button class="btn-purple btn-sm" style="background:linear-gradient(135deg,#ef4444,#dc2626);box-shadow:0 4px 10px rgba(239,68,68,0.25);" onclick="deleteSelectedTournaments()">
        ${SZ_SVG.trash} Delete Selected${selCount > 1 ? ` (${selCount})` : ''}
      </button>` : ''}
  `;
}

function _renderTourFilterDrawerHtml() {
  const statuses = ['ALL', 'Upcoming', 'Ongoing', 'Under Review', 'Completed', 'Cancelled'];
  const modes = ['ALL', 'SOLO', 'DUO', 'SQUAD'];
  return `
    <div style="border-top:1px solid #f1f5f9;margin-top:11px;padding-top:12px;display:flex;flex-direction:column;gap:12px;">
      <div class="form-grid-2" style="margin-bottom:0;">
        <div>
          <label class="field-label">STATUS</label>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${statuses.map((st) => {
              const active = state.tourStatusFilter === st;
              return `
                <button type="button" onclick="setTourStatusFilter('${st}')" style="
                  padding:5px 11px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;
                  border:1px solid ${active ? '#7c3aed' : '#e2e8f0'};
                  background:${active ? '#7c3aed' : '#f8fafc'};
                  color:${active ? '#fff' : '#475569'};
                  display:inline-flex;align-items:center;gap:5px;
                "><span style="width:6px;height:6px;border-radius:50%;background:${active ? '#fff' : '#7c3aed'};opacity:${st === 'ALL' ? '0.6' : '1'};"></span>${st === 'ALL' ? 'All' : st}</button>`;
            }).join('')}
          </div>
        </div>

        <div>
          <label class="field-label">${SZ_SVG.gamepad} MODE TYPE</label>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${modes.map((m) => {
              const active = state.tourModeTypeFilter === m;
              const label = m === 'ALL' ? 'All' : m.charAt(0) + m.slice(1).toLowerCase();
              return `
                <button type="button" onclick="setTourModeTypeFilter('${m}')" style="
                  padding:5px 11px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;
                  border:1px solid ${active ? '#7c3aed' : '#e2e8f0'};
                  background:${active ? '#7c3aed' : '#f8fafc'};
                  color:${active ? '#fff' : '#475569'};
                ">${label}</button>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom:0;">
        <div>
          <label class="field-label">${SZ_SVG.calendar} DATE FROM</label>
          <input type="date" class="input-field" value="${esc(state.tourDateFrom)}" onchange="setTourDateFilter('from', this.value)" />
        </div>
        <div>
          <label class="field-label">${SZ_SVG.calendar} DATE TO</label>
          <input type="date" class="input-field" value="${esc(state.tourDateTo)}" onchange="setTourDateFilter('to', this.value)" />
        </div>
      </div>

      <div style="display:flex;justify-content:flex-end;">
        <button type="button" class="act-pill" style="background:#f1f5f9;color:#475569;" onclick="resetAllTourFilters()">${SZ_SVG.rotate} Reset All</button>
      </div>
    </div>
  `;
}

function _renderTournamentsTableHtml(filtered) {
  const allChecked = filtered.length > 0 && filtered.every((t) => state.tourSelectedIds.includes(t.id));
  return `
    <table>
      <thead>
        <tr>
          <th style="padding-left:14px;width:40px;">
            <input type="checkbox" ${allChecked ? 'checked' : ''} onchange="toggleSelectAllTours(this.checked)" style="width:14px;height:14px;accent-color:#7c3aed;cursor:pointer;" title="Select All" />
          </th>
          <th style="width:86px;">IMAGE</th>
          <th>TOURNAMENT</th>
          <th>DATE &amp; TIME</th>
          <th>FEE</th>
          <th>PRIZE</th>
          <th style="min-width:115px;">SLOTS</th>
          <th>STATUS</th>
          <th style="padding-right:16px;">ACTIONS</th>
        </tr>
      </thead>
      <tbody>
        ${filtered.length === 0
          ? `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:34px;">No tournaments match your filter. Click <strong>+ Add Tournament</strong> or <strong>Reset All</strong>.</td></tr>`
          : filtered.map((t) => {
              const autoId = getAutoId(t, state.tournaments);
              const thumb = _getTourThumb(t);
              const isChecked = state.tourSelectedIds.includes(t.id);
              const locked = _isTourLocked(t);
              const filled = state.entries.filter((e) => e.tournament_id === t.id).length || Number(t.filled_slots) || 0;
              const maxSlots = Number(t.total_slots) || 0;
              const pct = maxSlots > 0 ? Math.min(100, Math.round((filled / maxSlots) * 100)) : 0;
              const slotText = maxSlots > 0 ? `${filled} / ${maxSlots} filled` : `${filled} / ∞ filled`;

              return `
                <tr style="${isChecked ? 'background:#faf7ff;' : ''}">
                  <td style="padding-left:14px;">
                    <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleSelectTour('${t.id}', this.checked)" style="width:14px;height:14px;accent-color:#7c3aed;cursor:pointer;" />
                  </td>
                  <td>
                    ${thumb
                      ? `<img src="${esc(thumb)}" alt="${esc(t.title)}" style="width:66px;height:38px;object-fit:cover;border-radius:7px;border:1px solid var(--border);display:block;" />`
                      : `<div style="width:66px;height:38px;border-radius:7px;background:linear-gradient(135deg,#7c3aed,#f97316);display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:800;">#${autoId}</div>`
                    }
                  </td>
                  <td>
                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:2px;">
                      <span style="display:inline-block;background:#ede9fe;color:#7c3aed;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:5px;">#${autoId}</span>
                      ${maxSlots === 0 ? `<span style="background:#fef3c7;color:#b45309;font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;">MEGA ∞</span>` : ''}
                      ${(t.room_id || t.room_published) ? `<span style="background:#ecfdf5;color:#059669;font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;">🔑 ROOM LIVE</span>` : ''}
                      ${(t.admin_notice || '').trim() ? `<span style="background:#fffbeb;color:#b45309;font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;">📢 MSG</span>` : ''}
                      ${(t.watch_url || '').trim() ? `<span style="background:#fef2f2;color:#dc2626;font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;">▶ WATCH</span>` : ''}
                    </div>
                    <div style="font-size:12.5px;font-weight:800;color:var(--text-dark);line-height:1.25;">${esc(t.title)}</div>
                    <div style="font-size:10.5px;color:#94a3b8;font-weight:600;margin-top:2px;">${esc(_getTourModeLabel(t))} • ${esc(t.map || 'Erangel')} (${esc(t.perspective || 'TPP')})</div>
                  </td>
                  <td style="white-space:nowrap;">
                    <div style="display:flex;align-items:center;gap:4px;font-size:11.5px;color:#475569;font-weight:700;">${SZ_SVG.calendar} ${_getTourDisplayDate(t)}</div>
                    <div style="display:flex;align-items:center;gap:4px;font-size:10.5px;color:#94a3b8;font-weight:600;margin-top:2px;">${SZ_SVG.clock} ${_getTourDisplayTime(t)}</div>
                  </td>
                  <td style="font-weight:800;color:var(--text-dark);white-space:nowrap;">₹${Number(t.entry_fee) || 0}</td>
                  <td style="font-weight:800;color:var(--text-dark);white-space:nowrap;">₹${Number(t.prize_pool) || 0}</td>
                  <td>
                    <div style="width:92px;height:5px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:4px;">
                      <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#7c3aed,#10b981);border-radius:999px;"></div>
                    </div>
                    <div style="font-size:10.5px;color:#64748b;font-weight:700;white-space:nowrap;">${slotText}</div>
                  </td>
                  <td>${_getTourStatusBadge(t.status)}</td>
                  <td style="padding-right:16px;white-space:nowrap;">
                    <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
                      <button class="act-pill" style="background:#f3e8ff;color:#7c3aed;" onclick="openTournamentPlayers('${t.id}')">${SZ_SVG.users} Players</button>
                      ${!locked && (can('tournaments_room_only') || can('tournaments_edit_details'))
                        ? `<button class="act-pill" style="background:#ecfdf5;color:#059669;" onclick="openQuickRoomModal('${t.id}')" title="Quick Room ID &amp; Notify">${SZ_SVG.key} Room</button>` : ''}
                      ${!locked && (can('tournament_mgmt') || can('tournaments_edit_details') || can('tournaments_room_only') || can('tournaments_notify'))
                        ? `<button class="act-pill" style="background:#fef2f2;color:#dc2626;" onclick="openWatchLinkModal('${t.id}')" title="Add / Edit Live Stream or Recorded Match Video Link">▶ Watch</button>` : ''}
                      ${!locked && (can('tournament_mgmt') || can('tournaments_edit_details') || can('tournaments_notify'))
                        ? `<button class="act-pill" style="background:#f5f3ff;color:#6d28d9;" onclick="openMatchNoticeModal('${t.id}')" title="Set Custom Admin Message (Shown at Scoreboard Head)">${SZ_SVG.megaphone} Message</button>` : ''}
                      ${_renderMatchTicketsBtnHtml(t.id, false)}
                      ${!locked && can('tournament_mgmt')
                        ? `<button class="act-pill" style="background:#fef3c7;color:#b45309;" onclick="openResultsForTournament('${t.id}')" title="Manual Scoreboard &amp; Prize Credit">${SZ_SVG.trophy} Results</button>` : ''}
                      ${can('tournaments_add')
                        ? `<button class="act-pill" style="background:#eff6ff;color:#2563eb;" onclick="_duplicateTournamentsByIds(['${t.id}'])" title="1-Click Clone Match Schedule">📋 Clone</button>` : ''}
                      ${locked
                        ? `<button class="act-pill" style="background:#f1f5f9;color:#64748b;" onclick="openTournamentForm('${t.id}')" title="Cancelled &amp; Locked">${SZ_SVG.lock} Locked</button>`
                        : (can('tournaments_edit_details') || can('tournaments_room_only') || can('tournaments_status_only'))
                          ? `<button class="act-pill" style="background:#eff6ff;color:#2563eb;" onclick="openTournamentForm('${t.id}')">${SZ_SVG.edit} Edit</button>`
                          : ''
                      }
                      ${can('tournaments_add')
                        ? `<button class="act-pill act-disable" onclick="duplicateSingleTournament('${t.id}')">${SZ_SVG.copy} Copy</button>` : ''}
                      ${(can('tournaments_cancel') || state.isSuperAdmin)
                        ? `<button class="act-pill act-delete" style="padding:5px 8px;" title="Delete Tournament" onclick="deleteSingleTournament('${t.id}')">${SZ_SVG.trash}</button>` : ''}
                    </div>
                  </td>
                </tr>`;
            }).join('')
        }
      </tbody>
    </table>
  `;
}

function onTourSearchInput(val) {
  state.tourSearch = val;
  const { base, filtered } = _getFilteredTournamentsForSelectedGame();
  const wrap = document.getElementById('tourTableWrap');
  const pill = document.getElementById('tourShowingPill');
  if (wrap) wrap.innerHTML = _renderTournamentsTableHtml(filtered);
  if (pill) pill.textContent = `${filtered.length}/${base.length}`;
}

function clearTourSearch() {
  state.tourSearch = '';
  renderPage();
  setTimeout(() => document.getElementById('tourSearchInput')?.focus(), 20);
}

function selectTourGameTab(cardId) {
  state.tourSelectedGameId = cardId;
  state.tourSelectedIds = [];
  renderPage();
}

function toggleTourFilterPanel() {
  state.tourFilterOpen = !state.tourFilterOpen;
  renderPage();
}

function setTourStatusFilter(st) {
  state.tourStatusFilter = st;
  renderPage();
}

function setTourModeTypeFilter(m) {
  state.tourModeTypeFilter = m;
  renderPage();
}

function setTourDateFilter(which, val) {
  if (which === 'from') state.tourDateFrom = val;
  else state.tourDateTo = val;
  renderPage();
}

function resetAllTourFilters() {
  state.tourSearch = '';
  state.tourStatusFilter = 'ALL';
  state.tourModeTypeFilter = 'ALL';
  state.tourDateFrom = '';
  state.tourDateTo = '';
  renderPage();
}

function toggleSelectTour(id, checked) {
  const set = new Set(state.tourSelectedIds || []);
  if (checked) set.add(id);
  else set.delete(id);
  state.tourSelectedIds = Array.from(set);
  _refreshTourSelectionUI();
}

function toggleSelectAllTours(checked) {
  const { filtered } = _getFilteredTournamentsForSelectedGame();
  state.tourSelectedIds = checked ? filtered.map((t) => t.id) : [];
  _refreshTourSelectionUI();
}

function _refreshTourSelectionUI() {
  const { filtered } = _getFilteredTournamentsForSelectedGame();
  const acts = document.getElementById('tourHeaderActions');
  const wrap = document.getElementById('tourTableWrap');
  if (acts) acts.innerHTML = _renderTourHeaderActionsHtml(state.tourSelectedIds.length);
  if (wrap) wrap.innerHTML = _renderTournamentsTableHtml(filtered);
}

async function _duplicateTournamentsByIds(ids) {
  const list = ids.map((id) => getTourById(id)).filter(Boolean);
  if (list.length === 0) return;

  const payloads = list.map((t) => ({
    title: `${t.title} (Copy)`,
    game_card_id: t.game_card_id || null,
    game_mode_id: t.game_mode_id || null,
    game_type: t.game_type || 'BGMI',
    mode: t.mode || 'SOLO',
    map: t.map || 'Erangel',
    perspective: t.perspective || 'TPP',
    entry_fee: t.entry_fee || 0,
    per_kill: t.per_kill || 0,
    prize_pool: t.prize_pool || 0,
    total_slots: t.total_slots ?? 48,
    filled_slots: 0,
    match_time_label: t.match_time_label || '',
    match_date: t.match_date || null,
    match_time: t.match_time || '',
    banner_url: t.banner_url || '',
    rules: t.rules || '',
    prize_distribution: Array.isArray(t.prize_distribution) ? t.prize_distribution : [],
    show_room_password: false,
    room_id: '',
    room_password: '',
    watch_url: '',
    status: 'Upcoming',
    is_locked: false,
    created_by: state.profile.id,
  }));

  let { error } = await sb.from('tournaments').insert(payloads);
  if (error && /match_date|match_time|banner_url|rules|prize_distribution|show_room_password|is_locked/i.test(error.message || '')) {
    const slim = payloads.map(({ match_date, match_time, banner_url, rules, prize_distribution, show_room_password, is_locked, ...rest }) => rest);
    const retry = await sb.from('tournaments').insert(slim);
    error = retry.error;
  }
  if (error) return showToast(error.message, 'err');
  state.tourSelectedIds = [];
  showToast(`Duplicated ${list.length} tournament${list.length === 1 ? '' : 's'}!`);
  logActivity('tournament', `Duplicated ${list.length} tournament(s)`, 'Tournaments');
  syncAllData(false);
}

function duplicateSingleTournament(id) {
  _duplicateTournamentsByIds([id]);
}

function duplicateSelectedTournaments() {
  if (!state.tourSelectedIds.length) return;
  _duplicateTournamentsByIds(state.tourSelectedIds);
}

async function deleteSingleTournament(id) {
  const t = getTourById(id);
  const joinedCount = state.entries.filter((e) => e.tournament_id === id).length;
  if (joinedCount > 0 && !_isTourLocked(t)) {
    showToast(`Cannot direct-delete "${t?.title}" (${joinedCount} joined players). Opening Cancel & Refund panel instead.`, 'err');
    openCancelRefundForTournament(id);
    return;
  }
  if (!confirm(`Delete tournament "${t?.title}" permanently?`)) return;
  const { error } = await sb.from('tournaments').delete().eq('id', id);
  if (error) return showToast(error.message, 'err');
  state.tourSelectedIds = state.tourSelectedIds.filter((x) => x !== id);
  showToast('Tournament deleted.');
  logActivity('tournament', `Deleted tournament: ${t?.title || id}`, 'Tournaments');
  syncAllData(false);
}

async function deleteSelectedTournaments() {
  const ids = [...state.tourSelectedIds];
  if (!ids.length) return;
  const blocked = ids.filter((id) => {
    const t = getTourById(id);
    const joined = state.entries.filter((e) => e.tournament_id === id).length;
    return joined > 0 && !_isTourLocked(t);
  });
  if (blocked.length > 0) {
    return showToast(`${blocked.length} selected match(es) have active joined players. Cancel & Refund them first before deleting.`, 'err');
  }
  if (!confirm(`Permanently delete ${ids.length} selected tournament${ids.length === 1 ? '' : 's'}?`)) return;
  const { error } = await sb.from('tournaments').delete().in('id', ids);
  if (error) return showToast(error.message, 'err');
  state.tourSelectedIds = [];
  showToast(`Deleted ${ids.length} tournament${ids.length === 1 ? '' : 's'}.`);
  logActivity('tournament', `Bulk deleted ${ids.length} tournament(s)`, 'Tournaments');
  syncAllData(false);
}

// ---------- 1-Click Quick Room ID & Targeted Notify Modal ----------
function openQuickRoomModal(tourId) {
  const t = getTourById(tourId);
  if (!t || _isTourLocked(t)) return;
  const autoId = getAutoId(t, state.tournaments);
  const joinedCount = state.entries.filter((e) => e.tournament_id === tourId).length;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:28px;height:28px;border-radius:8px;background:#ecfdf5;color:#059669;display:inline-flex;align-items:center;justify-content:center;">${SZ_SVG.key}</span>
        <div>
          <div style="font-size:13px;font-weight:900;color:var(--text-dark);">ROOM CREDENTIALS • #${autoId}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${esc(t.title)} (${joinedCount} joined)</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div class="form-grid-2" style="margin-bottom:0;">
        <div>
          <label class="field-label">${SZ_SVG.key} ROOM ID</label>
          <input id="qrRoomId" class="input-field" value="${esc(t.room_id || '')}" placeholder="Enter Custom Room ID" />
        </div>
        <div>
          <label class="field-label">${SZ_SVG.lock} ROOM PASSWORD</label>
          <input id="qrRoomPass" class="input-field" value="${esc(t.room_password || '')}" placeholder="Enter Room Password" />
        </div>
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#1e1b4b;cursor:pointer;background:#faf8ff;border:1px solid #ede9fe;padding:9px 11px;border-radius:9px;">
        <input type="checkbox" id="qrShowPass" ${t.show_room_password ? 'checked' : ''} style="width:15px;height:15px;accent-color:#7c3aed;" />
        Show Password to joined players immediately
      </label>

      <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#059669;cursor:pointer;background:#ecfdf5;border:1px solid #bbf7d0;padding:9px 11px;border-radius:9px;">
        <input type="checkbox" id="qrNotifyPlayers" ${joinedCount > 0 ? 'checked' : ''} style="width:15px;height:15px;accent-color:#059669;" />
        Send "Room ID Live" notification to all ${joinedCount} joined player(s)
      </label>

      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
        <button type="button" class="btn-purple btn-sm btn-outline" onclick="closeModal()">Cancel</button>
        <button id="qrSaveBtn" type="button" class="btn-purple btn-sm" onclick="saveQuickRoomCredentials('${t.id}')">✓ Save Room</button>
      </div>
    </div>
  `);
}

async function saveQuickRoomCredentials(tourId) {
  const btn = document.getElementById('qrSaveBtn');
  const roomId = (document.getElementById('qrRoomId')?.value || '').trim();
  const roomPass = (document.getElementById('qrRoomPass')?.value || '').trim();
  const showPass = Boolean(document.getElementById('qrShowPass')?.checked);
  const notifyPlayers = Boolean(document.getElementById('qrNotifyPlayers')?.checked);
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    let { data, error } = await sb.rpc('admin_set_tournament_room', {
      p_tournament_id: tourId,
      p_room_id: roomId,
      p_room_password: roomPass,
      p_show_room_password: showPass,
      p_notify_players: notifyPlayers,
    });
    if (error && /admin_set_tournament_room/i.test(error.message || '')) {
      const retry = await sb
        .from('tournaments')
        .update({ room_id: roomId, room_password: roomPass, show_room_password: showPass })
        .eq('id', tourId);
      error = retry.error;
    }
    if (error) throw error;
    closeModal();
    const nCnt = Number(data?.notified_players) || 0;
    showToast(nCnt > 0 ? `Room credentials saved & ${nCnt} player(s) notified!` : 'Room credentials saved securely!');
    logActivity('room', `Updated Room ID/Pass for tournament ${tourId}`, 'Tournaments');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save room credentials.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✓ Save Room'; }
  }
}

function openNotifyMatchModal(tourId, groupName = '') {
  const t = getTourById(tourId);
  if (!t) return;
  const autoId = getAutoId(t, state.tournaments);
  const targetPlayers = state.entries.filter(
    (e) => e.tournament_id === tourId && (!groupName || (e.group_name || '').toUpperCase() === groupName.toUpperCase())
  );
  const uniqueUsers = new Set(targetPlayers.map((e) => e.user_id)).size;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:28px;height:28px;border-radius:8px;background:#f3e8ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;">${SZ_SVG.bell}</span>
        <div>
          <div style="font-size:13px;font-weight:900;color:var(--text-dark);">NOTIFY ${groupName ? esc(groupName) : 'JOINED PLAYERS'}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">#${autoId} ${esc(t.title)} • ${uniqueUsers} player(s)</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div>
        <label class="field-label">ALERT TITLE</label>
        <input id="nmTitle" class="input-field" value="${esc(groupName ? `${groupName} Update — #${autoId} ${t.title}` : `Match Alert — #${autoId} ${t.title}`)}" />
      </div>
      <div>
        <label class="field-label">MESSAGE</label>
        <textarea id="nmMsg" rows="3" class="textarea-field" placeholder="e.g. Room ID is live! Join within 10 minutes or slot will be forfeited.">${groupName ? `${groupName} Room ID & Password are now live in My Contest. Please join your assigned lobby!` : ''}</textarea>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn-purple btn-sm btn-outline" onclick="closeModal()">Cancel</button>
        <button id="nmSendBtn" type="button" class="btn-purple btn-sm" onclick="sendNotifyMatchPlayers('${t.id}','${escJs(groupName)}')">🔔 Send Alert</button>
      </div>
    </div>
  `);
}

async function sendNotifyMatchPlayers(tourId, groupName = '') {
  const title = (document.getElementById('nmTitle')?.value || '').trim();
  const message = (document.getElementById('nmMsg')?.value || '').trim();
  const btn = document.getElementById('nmSendBtn');
  if (!title || !message) return showToast('Enter title and message.', 'err');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }

  try {
    const { data, error } = await sb.rpc('admin_notify_tournament_players', {
      p_tournament_id: tourId,
      p_title: title,
      p_message: message,
      p_group_name: groupName || null,
    });
    if (error) throw error;
    closeModal();
    showToast(`Sent alert to ${data?.notified_players || 0} joined player(s)!`);
    logActivity('notify', `Notified ${groupName || 'all'} players in tournament ${tourId}`, 'Tournaments');
  } catch (err) {
    showToast(err.message || 'Failed to send alert.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '🔔 Send Alert'; }
  }
}

function copyTournamentSlotList(tourId) {
  const t = getTourById(tourId);
  if (!t) return;
  const autoId = getAutoId(t, state.tournaments);
  const joined = state.entries
    .filter((e) => e.tournament_id === tourId)
    .sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
  if (joined.length === 0) return showToast('No joined players to copy.', 'err');

  const lines = [
    `🏆 ${state.settings.brand_name || 'SCRIMZONE'} — #${autoId} ${t.title}`,
    `🗺️ ${t.map || 'Erangel'} (${t.perspective || 'TPP'}) • ${t.mode || 'SOLO'} • ${_getTourDisplayDate(t)} ${_getTourDisplayTime(t)}`,
    `👥 Filled: ${joined.length}/${Number(t.total_slots) > 0 ? t.total_slots : '∞'}`,
    `--------------------------------`,
    ...joined.map((e, idx) => `${idx + 1}. [${e.slot_label}] ${e.in_game_name}${e.group_name ? ` (${e.group_name})` : ''}`),
  ];
  navigator.clipboard.writeText(lines.join('\n')).then(() => showToast('Lobby slot list copied to clipboard!'));
}

// ---------- 1-Click Watch Match (Live Stream / Recorded Replay) Link Modal ----------
function openWatchLinkModal(tourId) {
  const t = getTourById(tourId);
  if (!t || _isTourLocked(t)) return;
  const autoId = getAutoId(t, state.tournaments);
  const joinedCount = state.entries.filter((e) => e.tournament_id === tourId).length;
  const currentUrl = (t.watch_url || '').trim();
  const isLive = (t.status || '').toLowerCase() === 'ongoing';

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:28px;height:28px;border-radius:8px;background:#fef2f2;color:#dc2626;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">▶</span>
        <div>
          <div style="font-size:13px;font-weight:900;color:var(--text-dark);">WATCH MATCH LINK • #${autoId}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${esc(t.title)} • Live Stream or Uploaded Video</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:9px;padding:9px 11px;font-size:11.5px;color:#991b1b;line-height:1.45;">
        Paste your <strong>YouTube Live</strong>, <strong>Recorded Match Upload</strong>, <strong>Twitch</strong>, or <strong>Instagram</strong> URL. Players will see a <strong>▶ ${isLive ? 'Watch Live' : 'Watch Match'}</strong> button that redirects directly to this link.
      </div>

      <div>
        <label class="field-label">▶ WATCH MATCH / LIVE STREAM REDIRECT URL</label>
        <input id="wlUrlInput" type="url" class="input-field" value="${esc(currentUrl)}" placeholder="https://youtube.com/live/... or https://youtu.be/..." />
        <div class="field-help">Leave blank &amp; save to hide the Watch Match button from players.</div>
      </div>

      ${currentUrl ? `
        <div style="display:flex;align-items:center;justify-content:space-between;background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:8px 11px;font-size:11.5px;">
          <span style="color:#475569;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:250px;">${esc(currentUrl)}</span>
          <a href="${esc(currentUrl)}" target="_blank" rel="noopener" class="act-pill act-edit" style="text-decoration:none;flex-shrink:0;">↗ Test Link</a>
        </div>` : ''}

      <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#059669;cursor:pointer;background:#ecfdf5;border:1px solid #bbf7d0;padding:9px 11px;border-radius:9px;">
        <input type="checkbox" id="wlNotifyPlayers" style="width:15px;height:15px;accent-color:#059669;" />
        Notify all ${joinedCount} joined player(s) that the ${isLive ? 'Live Stream' : 'Match Video'} is live
      </label>

      <div style="display:flex;gap:8px;justify-content:space-between;margin-top:4px;">
        <button type="button" class="act-pill act-delete" onclick="document.getElementById('wlUrlInput').value=''">Clear URL</button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn-purple btn-sm btn-outline" onclick="closeModal()">Cancel</button>
          <button id="wlSaveBtn" type="button" class="btn-purple btn-sm" style="background:linear-gradient(135deg,#ef4444,#dc2626);" onclick="saveWatchMatchLink('${t.id}')">▶ Save Watch Link</button>
        </div>
      </div>
    </div>
  `);
}

async function saveWatchMatchLink(tourId) {
  const urlVal = (document.getElementById('wlUrlInput')?.value || '').trim();
  const notifyPlayers = Boolean(document.getElementById('wlNotifyPlayers')?.checked);
  if (urlVal && !/^https?:\/\//i.test(urlVal)) {
    return showToast('Enter a valid URL starting with https:// or http://', 'err');
  }
  const btn = document.getElementById('wlSaveBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    let { data, error } = await sb.rpc('admin_set_match_watch_url', {
      p_tournament_id: tourId,
      p_watch_url: urlVal,
      p_notify_players: notifyPlayers,
    });
    if (error && /admin_set_match_watch_url/i.test(error.message || '')) {
      const retry = await sb.from('tournaments').update({ watch_url: urlVal }).eq('id', tourId);
      error = retry.error;
    }
    if (error) throw error;

    const t = getTourById(tourId);
    if (t) t.watch_url = urlVal;
    closeModal();
    const nCnt = Number(data?.notified_players) || 0;
    showToast(
      !urlVal
        ? 'Watch Match link cleared.'
        : (nCnt > 0 ? `Watch link saved & ${nCnt} player(s) notified!` : 'Watch Match link saved live!')
    );
    logActivity('tournament', `${urlVal ? 'Updated' : 'Cleared'} Watch Match link for tournament ${tourId}`, 'Tournaments');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save Watch Match link. Run scrimzone-v4.8-all-in-one.sql first.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '▶ Save Watch Link'; }
  }
}

// ---------- 1-Click Custom Admin Message Box Modal (Shown at Scoreboard Head) ----------
function openMatchNoticeModal(tourId) {
  const t = getTourById(tourId);
  if (!t || _isTourLocked(t)) return;
  const autoId = getAutoId(t, state.tournaments);
  const joinedCount = state.entries.filter((e) => e.tournament_id === tourId).length;
  const currentNotice = t.admin_notice || '';

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:28px;height:28px;border-radius:8px;background:#fef3c7;color:#b45309;display:inline-flex;align-items:center;justify-content:center;">${SZ_SVG.megaphone}</span>
        <div>
          <div style="font-size:13px;font-weight:900;color:var(--text-dark);">CUSTOM MESSAGE BOX • #${autoId}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">Shown at the TOP (head) of Scoreboard &amp; Messages tab for players</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <label class="field-label" style="margin-bottom:0;">CUSTOM ADMIN MESSAGE (SHOWN AT SCOREBOARD HEAD)</label>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="act-pill act-edit" style="padding:2px 7px;font-size:10px;" onclick="applyMatchNoticePreset('mnNoticeInput','pov_ss')">📹 POV/Screenshot</button>
            <button type="button" class="act-pill" style="background:#fef3c7;color:#b45309;padding:2px 7px;font-size:10px;" onclick="applyMatchNoticePreset('mnNoticeInput','checking')">🔍 Checking</button>
            <button type="button" class="act-pill act-disable" style="padding:2px 7px;font-size:10px;" onclick="applyMatchNoticePreset('mnNoticeInput','cleared')">✅ Cleared</button>
          </div>
        </div>
        <textarea id="mnNoticeInput" rows="4" class="textarea-field" placeholder="Write any custom message, POV/Screenshot instructions, or paste a clickable https:// link for players...">${esc(currentNotice)}</textarea>
        <div class="field-help">Tip: Any <strong>https://</strong> link pasted here becomes automatically <strong>clickable</strong> in the User App.</div>
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#059669;cursor:pointer;background:#ecfdf5;border:1px solid #bbf7d0;padding:9px 11px;border-radius:9px;">
        <input type="checkbox" id="mnNotifyPlayers" ${joinedCount > 0 ? 'checked' : ''} style="width:15px;height:15px;accent-color:#059669;" />
        Also send bell notification alert to all ${joinedCount} joined player(s)
      </label>

      <div style="display:flex;gap:8px;justify-content:space-between;margin-top:4px;">
        <button type="button" class="act-pill act-delete" onclick="clearMatchNoticeInput('mnNoticeInput')">Clear Box</button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn-purple btn-sm btn-outline" onclick="closeModal()">Cancel</button>
          <button id="mnSaveBtn" type="button" class="btn-purple btn-sm" onclick="saveMatchNoticeFromModal('${t.id}')">✓ Save Message</button>
        </div>
      </div>
    </div>
  `);
}

function applyMatchNoticePreset(textareaId, preset) {
  const el = document.getElementById(textareaId);
  if (!el) return;
  if (preset === 'pov_ss') {
    el.value = 'POV / Screenshot Required: Players requested for verification must submit their match screen recording / result screenshot via Match Support or WhatsApp within 30 minutes before prize payout.';
  } else if (preset === 'checking') {
    el.value = 'Match is currently under verification review. Provisional kills & ranks are visible below. Winning Coins will be credited once review is completed.';
  } else if (preset === 'cleared') {
    el.value = 'Match verification completed! Verified Winning Coins have been credited to all eligible winners.';
  }
}

function clearMatchNoticeInput(noticeId) {
  const n = document.getElementById(noticeId);
  if (n) n.value = '';
}

async function _persistMatchNotice(tourId, noticeText, notifyPlayers, btnEl) {
  const origTxt = btnEl ? btnEl.textContent : '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Saving...'; }
  try {
    let { data, error } = await sb.rpc('admin_update_match_notice', {
      p_tournament_id: tourId,
      p_admin_notice: noticeText,
      p_notify_players: notifyPlayers,
    });
    if (error && /admin_update_match_notice/i.test(error.message || '')) {
      throw new Error('Run scrimzone-v4.9-all-in-one.sql in Supabase first to save Custom Message Box.');
    }
    if (error) throw error;
    const t = getTourById(tourId);
    if (t) {
      t.admin_notice = noticeText;
      t.notice_updated_at = noticeText ? new Date().toISOString() : null;
    }
    const nCnt = Number(data?.notified_players) || 0;
    showToast(nCnt > 0 ? `Custom message saved & ${nCnt} player(s) notified!` : 'Custom message saved live!');
    logActivity('tournament', `Updated Custom Message Box for tournament ${tourId}`, 'Tournaments');
    await syncAllData(false);
    return true;
  } catch (err) {
    showToast(err.message || 'Failed to save Custom Message Box.', 'err');
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = origTxt; }
    return false;
  }
}

async function saveMatchNoticeFromModal(tourId) {
  const noticeText = (document.getElementById('mnNoticeInput')?.value || '').trim();
  const notifyPlayers = Boolean(document.getElementById('mnNotifyPlayers')?.checked);
  const btn = document.getElementById('mnSaveBtn');
  const ok = await _persistMatchNotice(tourId, noticeText, notifyPlayers, btn);
  if (ok) closeModal();
}

async function saveMatchNoticeInline(tourId) {
  const noticeText = (document.getElementById('resAdminNoticeInput')?.value || '').trim();
  const notifyPlayers = Boolean(document.getElementById('resNoticeNotifyPlayers')?.checked);
  const btn = document.getElementById('saveInlineNoticeBtn');
  await _persistMatchNotice(tourId, noticeText, notifyPlayers, btn);
}

// ---------- In-Match Support Tickets Panel (Admin 2-Way Live Chat Inside Each Tournament) ----------
let _mtModalState = { tourId: null, ticketId: null };

function _getMatchTickets(tourId) {
  const tid = String(tourId || '');
  return (state.supportTickets || [])
    .filter((tk) => String(tk.linked_type || '').toLowerCase() === 'tournament' && String(tk.linked_id || '') === tid)
    .sort((a, b) => new Date(b.last_message_at || b.created_at || 0) - new Date(a.last_message_at || a.created_at || 0));
}

function _renderMatchTicketsBtnHtml(tourId, padded = false) {
  if (!(state.isSuperAdmin || can('support_view') || can('support_reply') || can('tournament_mgmt'))) return '';
  const tks = _getMatchTickets(tourId);
  const openCnt = tks.filter((x) => ['open', 'in_progress', 'waiting_user'].includes(String(x.status || 'open').toLowerCase())).length;
  const unreadCnt = tks.filter((x) => x.unread_admin).length;
  const bg = unreadCnt > 0 ? '#fef2f2' : openCnt > 0 ? '#fff7ed' : '#f1f5f9';
  const color = unreadCnt > 0 ? '#dc2626' : openCnt > 0 ? '#c2410c' : '#475569';
  const padStyle = padded ? 'padding:7px 11px;' : '';
  return `<button type="button" class="act-pill" style="background:${bg};color:${color};${padStyle}" onclick="openMatchTicketsModal('${tourId}')" title="View &amp; Reply to Player Support Tickets for this Match">💬 Tickets${tks.length > 0 ? ` (${openCnt > 0 ? openCnt + '/' : ''}${tks.length})` : ''}</button>`;
}

function _getPlayerSlotSummaryForMatch(userId, tourId) {
  const list = (state.entries || []).filter((e) => String(e.user_id) === String(userId) && String(e.tournament_id) === String(tourId));
  if (list.length === 0) return 'Not Joined';
  return list.map((e) => `${e.in_game_name} (${e.slot_label})`).join(', ');
}

function _getTicketThreadMessagesForMatch(tk) {
  const allMsgs = (state.supportMessages || [])
    .filter((m) => String(m.ticket_id) === String(tk.id) && !m.is_internal_note)
    .sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
  if (allMsgs.length > 0) return allMsgs;
  const fallback = [];
  if ((tk.message || '').trim()) {
    fallback.push({ id: `init-${tk.id}`, sender_role: 'player', message: tk.message, created_at: tk.created_at });
  }
  if ((tk.admin_reply || '').trim()) {
    fallback.push({ id: `rep-${tk.id}`, sender_role: 'staff', message: tk.admin_reply, created_at: tk.updated_at || tk.created_at });
  }
  return fallback;
}

function openMatchTicketsModal(tourId, selectedTicketId = null) {
  const t = getTourById(tourId);
  if (!t) return;
  const tks = _getMatchTickets(tourId);
  const chosenId = selectedTicketId && tks.some((x) => String(x.id) === String(selectedTicketId))
    ? selectedTicketId
    : (tks[0]?.id || null);

  _mtModalState = { tourId, ticketId: chosenId };

  // Mark selected ticket as read if unread
  const selTk = tks.find((x) => String(x.id) === String(chosenId)) || null;
  if (selTk && selTk.unread_admin) {
    selTk.unread_admin = false;
    sb.rpc('admin_update_support_ticket', { p_ticket_id: selTk.id, p_mark_read: true }).then(() => {
      if (typeof renderSidebar === 'function') renderSidebar();
    });
  }

  const autoId = getAutoId(t, state.tournaments);
  const statusPillStyle = (st) => {
    const s = String(st || 'open').toLowerCase();
    if (s === 'resolved' || s === 'closed') return 'background:#dcfce7;color:#15803d;';
    if (s === 'waiting_user') return 'background:#eff6ff;color:#2563eb;';
    if (s === 'in_progress') return 'background:#fef3c7;color:#b45309;';
    return 'background:#fee2e2;color:#dc2626;';
  };

  let chatHtml = '';
  if (!selTk) {
    chatHtml = `<div style="text-align:center;color:#94a3b8;padding:34px 14px;font-size:12.5px;">No player support tickets raised for <strong>#${autoId} ${esc(t.title)}</strong> yet.</div>`;
  } else {
    const prof = getProfileById(selTk.user_id);
    const slotInfo = _getPlayerSlotSummaryForMatch(selTk.user_id, tourId);
    const msgs = _getTicketThreadMessagesForMatch(selTk);
    const normSt = String(selTk.status || 'open').toLowerCase();
    const tkNum = selTk.display_id || String(selTk.id).slice(0, 8).toUpperCase();

    chatHtml = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="background:#ede9fe;color:#7c3aed;font-size:10px;font-weight:800;padding:1.5px 6px;border-radius:5px;">Ticket #${esc(tkNum)}</span>
              <span style="font-size:12.5px;font-weight:800;color:var(--text-dark);">${esc(selTk.subject)}</span>
            </div>
            <div style="font-size:11px;color:#475569;margin-top:3px;"><strong>Player:</strong> ${esc(prof?.full_name || prof?.email || 'Player')} • <strong>Slot:</strong> ${esc(slotInfo)}</div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${['in_progress', 'resolved', 'closed'].map((stKey) => `
              <button type="button" class="act-pill" style="${normSt === stKey ? 'background:#7c3aed;color:#fff;' : 'background:#fff;border:1px solid #cbd5e1;color:#475569;'}font-size:10px;padding:4px 8px;" onclick="updateMatchTicketStatus('${selTk.id}','${stKey}')">${stKey.replace('_', ' ').toUpperCase()}</button>
            `).join('')}
          </div>
        </div>

        <div id="mtChatFeed" style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
          ${msgs.map((m) => {
            const isStaff = ['staff', 'super_admin', 'admin'].includes(String(m.sender_role || '').toLowerCase());
            return `
              <div style="display:flex;justify-content:${isStaff ? 'flex-end' : 'flex-start'};">
                <div style="max-width:82%;padding:8px 11px;border-radius:10px;background:${isStaff ? '#ede9fe' : '#fff'};border:1px solid ${isStaff ? '#c4b5fd' : '#e2e8f0'};">
                  <div style="font-size:10px;font-weight:800;color:${isStaff ? '#6d28d9' : '#475569'};margin-bottom:2px;">${isStaff ? 'You (Admin)' : esc(prof?.in_game_name || prof?.full_name || 'Player')}</div>
                  <div style="font-size:12px;color:#1e293b;white-space:pre-wrap;word-break:break-word;line-height:1.45;">${esc(m.message)}</div>
                  <div style="font-size:9.5px;color:#94a3b8;margin-top:3px;text-align:right;">${fmtDateTime(m.created_at)}</div>
                </div>
              </div>`;
          }).join('')}
        </div>

        <div style="display:flex;gap:8px;align-items:flex-end;">
          <textarea id="mtReplyInput" rows="2" class="textarea-field" style="flex:1;" placeholder="Type reply to player for this match..." onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); sendAdminMatchTicketReply('${selTk.id}'); }"></textarea>
          <button id="mtReplyBtn" type="button" class="btn-purple btn-sm" style="height:40px;" onclick="sendAdminMatchTicketReply('${selTk.id}')">Send Reply</button>
        </div>
      </div>`;
  }

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:28px;height:28px;border-radius:8px;background:#fff7ed;color:#c2410c;display:inline-flex;align-items:center;justify-content:center;font-size:14px;">💬</span>
        <div>
          <div style="font-size:13px;font-weight:900;color:var(--text-dark);">MATCH SUPPORT TICKETS • #${autoId}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${esc(t.title)} (${tks.length} ticket${tks.length === 1 ? '' : 's'}) • Synced with Helpdesk</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button type="button" class="act-pill" style="background:#f1f5f9;color:#475569;" onclick="refreshMatchTicketsModal()">↻ Refresh</button>
        <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
      </div>
    </div>

    <div class="modal-body" style="padding:14px 16px;gap:12px;background:#fff;">
      ${tks.length > 0 ? `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;">
          ${tks.map((tk) => {
            const p = getProfileById(tk.user_id);
            const active = String(tk.id) === String(chosenId);
            const tkNum = tk.display_id || String(tk.id).slice(0, 6).toUpperCase();
            return `
              <button type="button" onclick="openMatchTicketsModal('${tourId}','${tk.id}')" style="
                padding:6px 10px;border-radius:9px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;
                border:1.5px solid ${active ? '#7c3aed' : '#e2e8f0'};
                background:${active ? '#f3e8ff' : '#fff'};
                color:${active ? '#6d28d9' : '#475569'};
                display:inline-flex;align-items:center;gap:6px;
              ">
                <span>#${esc(tkNum)} ${esc(p?.in_game_name || p?.full_name || 'Player')}</span>
                <span style="${statusPillStyle(tk.status)}font-size:9px;font-weight:800;padding:1.5px 5px;border-radius:5px;text-transform:uppercase;">${esc(String(tk.status || 'open').replace('_', ' '))}</span>
                ${tk.unread_admin ? `<span style="width:7px;height:7px;border-radius:50%;background:#dc2626;"></span>` : ''}
              </button>`;
          }).join('')}
        </div>` : ''}

      ${chatHtml}
    </div>
  `);

  setTimeout(() => {
    const f = document.getElementById('mtChatFeed');
    if (f) f.scrollTop = f.scrollHeight;
  }, 20);
}

async function refreshMatchTicketsModal() {
  if (!_mtModalState.tourId) return;
  await syncAllData(false);
  openMatchTicketsModal(_mtModalState.tourId, _mtModalState.ticketId);
  showToast('Match tickets refreshed!');
}

async function sendAdminMatchTicketReply(ticketId) {
  const inp = document.getElementById('mtReplyInput');
  const btn = document.getElementById('mtReplyBtn');
  const msg = (inp?.value || '').trim();
  if (!msg) return showToast('Type a reply message first.', 'err');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }

  try {
    const { error } = await sb.rpc('admin_reply_support_ticket', {
      p_ticket_id: ticketId,
      p_message: msg,
      p_image_url: '',
      p_is_internal: false,
      p_new_status: 'waiting_user',
    });
    if (error) throw error;
    showToast('Reply sent to player!');
    logActivity('support', `Replied to match ticket ${ticketId}`, 'Tournaments');
    await syncAllData(false);
    openMatchTicketsModal(_mtModalState.tourId, ticketId);
  } catch (err) {
    showToast(err.message || 'Failed to send reply.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = 'Send Reply'; }
  }
}

async function updateMatchTicketStatus(ticketId, newStatus) {
  try {
    const { error } = await sb.rpc('admin_update_support_ticket', {
      p_ticket_id: ticketId,
      p_status: newStatus,
      p_mark_read: true,
    });
    if (error) throw error;
    showToast(`Ticket marked ${newStatus.replace('_', ' ')}!`);
    await syncAllData(false);
    openMatchTicketsModal(_mtModalState.tourId, ticketId);
  } catch (err) {
    showToast(err.message || 'Failed to update status.', 'err');
  }
}

// ==================== 2. TOURNAMENT PLAYERS VIEW ====================
function openTournamentPlayers(tourId) {
  state.tourPlayersMatchId = tourId;
  state.tourPlayersSlotFilter = 'all';
  state.tourView = 'players';
  renderPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToTournamentsList() {
  state.tourView = 'list';
  state.editingTourId = null;
  state.tourPlayersMatchId = null;
  renderPage();
}

function renderTournamentPlayersView(el, tourId) {
  const t = getTourById(tourId);
  if (!t) {
    backToTournamentsList();
    return;
  }

  const autoId = getAutoId(t, state.tournaments);
  const locked = _isTourLocked(t);
  document.getElementById('topIcon').textContent = '👥';
  document.getElementById('topTitle').textContent = 'TOURNAMENT PLAYERS';
  document.getElementById('topSub').textContent = `${(t.title || '').toUpperCase()} • #${autoId}`;

  const joined = state.entries
    .filter((e) => e.tournament_id === tourId)
    .sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));

  const totalSlots = Number(t.total_slots) || 0;
  const filledCount = joined.length;
  const emptyCount = totalSlots > 0 ? Math.max(0, totalSlots - filledCount) : 0;
  const feesCollected = joined.reduce((sum, e) => sum + (Number(e.entry_fee_paid) || 0), 0);

  const teamSize = (t.mode || 'SOLO').toUpperCase() === 'SQUAD' ? 4 : (t.mode || 'SOLO').toUpperCase() === 'DUO' ? 2 : 1;
  const maxPlacedSlot = joined.reduce((mx, e) => {
    const m = String(e.slot_label || '').match(/(\d+)/);
    return Math.max(mx, m ? parseInt(m[1], 10) : 0);
  }, 0);
  const slotCount = totalSlots > 0 ? Math.ceil(totalSlots / teamSize) : Math.max(maxPlacedSlot, Math.ceil(filledCount / teamSize), 1);

  const slotMap = {};
  const unplaced = [];
  joined.forEach((e) => {
    const m = String(e.slot_label || '').match(/(\d+)/);
    const sNum = m ? parseInt(m[1], 10) : 0;
    if (sNum >= 1 && sNum <= slotCount) {
      if (!slotMap[sNum]) slotMap[sNum] = [];
      if (slotMap[sNum].length < teamSize) {
        slotMap[sNum].push(e);
        return;
      }
    }
    unplaced.push(e);
  });

  unplaced.forEach((e) => {
    for (let s = 1; s <= slotCount; s++) {
      if (!slotMap[s]) slotMap[s] = [];
      if (slotMap[s].length < teamSize) {
        slotMap[s].push(e);
        return;
      }
    }
    const extraSlot = Object.keys(slotMap).length + 1;
    slotMap[extraSlot] = [e];
  });

  const pSearch = (state.tourPlayersSearch || '').trim().toLowerCase();
  const displaySlots = [];
  for (let s = 1; s <= slotCount; s++) {
    const members = slotMap[s] || [];
    if (state.tourPlayersSlotFilter === 'filled' && members.length === 0) continue;
    if (state.tourPlayersSlotFilter === 'vacant' && members.length >= teamSize) continue;
    if (pSearch) {
      const slotMatch = `slot ${s} #${s}`.includes(pSearch);
      const memberMatch = members.some((e) => {
        const prof = getProfileById(e.user_id);
        const hay = `${e.in_game_name || ''} ${e.game_uid || ''} ${prof?.in_game_id || ''} ${prof?.game_uid || ''} ${prof?.referral_code || ''} ${prof?.full_name || ''} ${prof?.email || ''}`.toLowerCase();
        return hay.includes(pSearch);
      });
      if (!slotMatch && !memberMatch) continue;
    }
    displaySlots.push({ slotNum: s, members });
  }

  el.innerHTML = `
    <div style="margin-bottom:12px;">
      <button type="button" onclick="backToTournamentsList()" style="background:none;border:none;color:#7c3aed;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:4px 0;">
        ← Back to Tournaments
      </button>
    </div>

    ${locked ? `
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:12px 15px;margin-bottom:14px;display:flex;align-items:flex-start;gap:10px;">
        <span style="color:#dc2626;font-size:16px;line-height:1;">⊘</span>
        <div style="font-size:11.5px;color:#991b1b;line-height:1.45;">
          <strong>MATCH CANCELLED &amp; PERMANENTLY LOCKED</strong>
          <div>Refund: <strong>${esc(_fmtRefundModeLabel(t.cancel_refund_mode))}</strong> • Total Refunded: <strong>₹${Number(t.cancel_refund_total) || 0}</strong> (Deposited Coins)</div>
          ${t.cancel_reason ? `<div>Reason: ${esc(t.cancel_reason)}</div>` : ''}
        </div>
      </div>` : ''}

    <div class="panel-card" style="padding:18px;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="background:#ede9fe;color:#7c3aed;font-size:10px;font-weight:800;padding:2px 7px;border-radius:6px;">#${autoId}</span>
            <h2 style="font-size:18px;font-weight:900;color:var(--text-dark);">${esc(t.title)}</h2>
            ${_getTourStatusBadge(t.status)}
          </div>
          <div style="font-size:11.5px;color:#7c3aed;font-weight:700;margin-top:3px;">${esc(_getTourModeLabel(t))}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="act-pill" style="background:#f3e8ff;color:#6d28d9;padding:7px 11px;" onclick="copyTournamentSlotList('${t.id}')">${SZ_SVG.copy} Copy Slot List</button>
          ${!locked ? `<button class="act-pill" style="background:#ecfdf5;color:#059669;padding:7px 11px;" onclick="openQuickRoomModal('${t.id}')">${SZ_SVG.key} Room</button>` : ''}
          ${!locked ? `<button class="act-pill" style="background:#fef2f2;color:#dc2626;padding:7px 11px;" onclick="openWatchLinkModal('${t.id}')">▶ Watch</button>` : ''}
          ${!locked ? `<button class="act-pill" style="background:#f5f3ff;color:#6d28d9;padding:7px 11px;" onclick="openMatchNoticeModal('${t.id}')">${SZ_SVG.megaphone} Message</button>` : ''}
          ${_renderMatchTicketsBtnHtml(t.id, true)}
          ${!locked ? `<button class="act-pill" style="background:#eff6ff;color:#2563eb;padding:7px 11px;" onclick="openNotifyMatchModal('${t.id}')">${SZ_SVG.bell} Notify</button>` : ''}
          ${!locked && can('tournament_mgmt') ? `<button class="act-pill" style="background:#fef3c7;color:#b45309;padding:7px 11px;" onclick="openResultsForTournament('${t.id}')">${SZ_SVG.trophy} Results</button>` : ''}
          <button class="act-pill" style="background:${locked ? '#f1f5f9' : '#eff6ff'};color:${locked ? '#64748b' : '#2563eb'};padding:7px 12px;" onclick="openTournamentForm('${t.id}')">
            ${locked ? SZ_SVG.lock + ' View Locked Details' : SZ_SVG.edit + ' Edit'}
          </button>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
        <span class="t-chip" style="display:inline-flex;align-items:center;gap:5px;color:#475569;">${SZ_SVG.calendar} ${_getTourDisplayDate(t)}</span>
        <span class="t-chip" style="display:inline-flex;align-items:center;gap:5px;color:#475569;">${SZ_SVG.clock} ${_getTourDisplayTime(t)}</span>
        <span class="t-chip" style="display:inline-flex;align-items:center;gap:5px;color:#6d28d9;">${SZ_SVG.ticket} ₹${Number(t.entry_fee) || 0}</span>
        <span class="t-chip" style="display:inline-flex;align-items:center;gap:5px;color:#059669;">${SZ_SVG.trophy} ₹${Number(t.prize_pool) || 0}</span>
        <span class="t-chip" style="display:inline-flex;align-items:center;gap:5px;color:#2563eb;">${SZ_SVG.target} ₹${Number(t.per_kill) || 0}/kill</span>
      </div>

      <div class="form-grid" style="margin-bottom:0;">
        <div class="kpi-card kpi-card-row" style="background:#f8fafc;">
          <div class="kpi-ico" style="background:#ede9fe;color:#7c3aed;">${SZ_SVG.layers}</div>
          <div>
            <div class="kpi-value" style="margin-top:0;">${totalSlots > 0 ? totalSlots : '∞'}</div>
            <div class="kpi-label">TOTAL SLOTS</div>
          </div>
        </div>

        <div class="kpi-card kpi-card-row" style="background:#f8fafc;">
          <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">${SZ_SVG.userCheck}</div>
          <div>
            <div class="kpi-value" style="margin-top:0;">${filledCount}</div>
            <div class="kpi-label">FILLED</div>
          </div>
        </div>

        <div class="kpi-card kpi-card-row" style="background:#f8fafc;">
          <div class="kpi-ico" style="background:#fffbeb;color:#d97706;">${SZ_SVG.userX}</div>
          <div>
            <div class="kpi-value" style="margin-top:0;">${totalSlots > 0 ? emptyCount : '∞'}</div>
            <div class="kpi-label">EMPTY</div>
          </div>
        </div>

        <div class="kpi-card kpi-card-row" style="background:#f8fafc;">
          <div class="kpi-ico" style="background:#eff6ff;color:#2563eb;font-weight:900;">₹</div>
          <div>
            <div class="kpi-value" style="margin-top:0;">₹${feesCollected}</div>
            <div class="kpi-label">FEES COLLECTED</div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel-head" style="margin-bottom:10px;">
      <div style="display:flex;align-items:baseline;gap:8px;">
        <div class="section-heading" style="font-size:13.5px;letter-spacing:0.4px;text-transform:uppercase;">PLAYER SLOTS</div>
        <span style="font-size:11px;font-weight:700;color:#94a3b8;">${slotCount} SLOTS</span>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
        <input
          id="tourPlayersSearchInput"
          type="text"
          class="input-field"
          style="width:220px;padding:5px 10px;font-size:11.5px;"
          value="${esc(state.tourPlayersSearch || '')}"
          placeholder="Search IGN, User, or Slot #..."
          oninput="state.tourPlayersSearch=this.value;renderPage();setTimeout(()=>{const el=document.getElementById('tourPlayersSearchInput');if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}},0);"
        />
        ${['all', 'filled', 'vacant'].map((f) => `
          <button type="button" onclick="state.tourPlayersSlotFilter='${f}';renderPage()" style="
            padding:5px 11px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;text-transform:capitalize;
            border:1px solid ${state.tourPlayersSlotFilter === f ? '#7c3aed' : '#e2e8f0'};
            background:${state.tourPlayersSlotFilter === f ? '#7c3aed' : '#fff'};
            color:${state.tourPlayersSlotFilter === f ? '#fff' : '#64748b'};
          ">${f}</button>`).join('')}
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:10px;">
      ${displaySlots.length === 0
        ? `<div class="panel-card" style="text-align:center;color:#94a3b8;padding:28px;">No slots match this filter.</div>`
        : displaySlots.map(({ slotNum, members }) => `
            <div class="panel-card" style="padding:0;margin-bottom:0;overflow:hidden;">
              <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 14px;background:#f8fafc;border-bottom:1px solid #eef0f6;">
                <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:var(--text-dark);">
                  <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.users}</span> Slot ${slotNum}
                </span>
                <span style="font-size:11px;font-weight:700;color:#94a3b8;">${members.length}/${teamSize} filled</span>
              </div>

              <div style="padding:10px 14px;display:flex;flex-direction:column;gap:8px;">
                ${members.map((e, mIdx) => {
                  const prof = getProfileById(e.user_id);
                  const gameId = e.game_uid || prof?.in_game_id || prof?.game_uid || '—';
                  const userName = prof?.full_name || prof?.email || 'Player';
                  const txn = e.txn_ref || `TXN${String(e.id || '').replace(/-/g, '').slice(0, 14).toUpperCase()}`;
                  return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;background:#ecfdf5;border:1px solid #bbf7d0;">
                      <div style="display:flex;align-items:center;gap:11px;min-width:0;">
                        <div style="width:28px;height:28px;border-radius:8px;background:#d1fae5;color:#059669;font-size:11.5px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${mIdx + 1}</div>
                        <div style="min-width:0;">
                          <div style="font-size:12.5px;font-weight:800;color:var(--text-dark);">${esc(e.in_game_name || 'Player')} <span style="font-size:10.5px;color:#059669;font-weight:700;">• Paid ₹${Number(e.entry_fee_paid) || 0}</span> ${e.group_name ? `<span class="kpi-badge b-blue" style="font-size:9px;">${esc(e.group_name)}</span>` : ''} </div>
                          <div style="font-size:10.5px;color:#64748b;margin-top:1px;">User: ${prof ? `<strong>ID #${getAutoId(prof, state.profiles || [])}</strong> • ` : ''}${esc(userName)}</div>
                          <div style="font-size:10px;color:#94a3b8;margin-top:1px;font-family:monospace;">TXN: ${esc(txn)}</div>
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;gap:7px;">
                        <span class="status-pill status-active">FILLED</span>
                        ${!locked ? `<button type="button" class="act-pill act-delete" onclick="openRemovePlayerModal('${e.id}','${tourId}')">✕ Remove</button>` : ''}
                      </div>
                    </div>`;
                }).join('')}

                ${Array.from({ length: Math.max(0, teamSize - members.length) }).map((_, vIdx) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px dashed #e2e8f0;">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <div style="width:26px;height:26px;border-radius:8px;background:#eef2f7;color:#94a3b8;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;">${members.length + vIdx + 1}</div>
                      <span style="font-size:11.5px;color:#94a3b8;font-weight:600;">Open slot</span>
                    </div>
                    <span class="status-pill status-hidden">VACANT</span>
                  </div>`).join('')}
              </div>
            </div>`).join('')
      }
    </div>
  `;
}

// ---------- Single Player Remove with No / Full / Partial / Custom Refund Modal ----------
function openRemovePlayerModal(entryId, tourId) {
  const entry = state.entries.find((e) => e.id === entryId);
  if (!entry) return;
  const prof = getProfileById(entry.user_id);
  const tour = getTourById(tourId || entry.tournament_id);
  const tourAutoId = tour ? getAutoId(tour, state.tournaments) : '';
  const paid = Number(entry.entry_fee_paid) || 0;

  _removePlayerState = {
    entryId,
    tourId,
    paid,
    mode: paid > 0 ? 'full' : 'none',
    partialKind: 'manual',
    manualAmt: Math.floor(paid / 2),
    percentVal: 50,
  };

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:26px;height:26px;border-radius:7px;background:#fef2f2;color:#dc2626;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">✕</span>
        <span style="font-size:13px;font-weight:900;letter-spacing:0.3px;color:var(--text-dark);text-transform:uppercase;">REMOVE PLAYER &amp; REFUND</span>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${tourAutoId ? `<span style="background:#ede9fe;color:#7c3aed;font-size:10px;font-weight:800;padding:1.5px 6px;border-radius:5px;">#${tourAutoId}</span>` : ''}
            <span style="font-size:13px;font-weight:800;color:var(--text-dark);">${esc(entry.in_game_name || 'Player')}</span>
          </div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${tour ? esc(tour.title) + ' • ' : ''}${esc(entry.slot_label || 'Slot')} • ${esc(prof?.email || '—')}</div>
        </div>
        <span style="background:#ede9fe;color:#6d28d9;font-size:11px;font-weight:800;padding:4px 9px;border-radius:8px;white-space:nowrap;">Paid: ₹${paid}</span>
      </div>

      <div>
        <label class="field-label">REFUND OPTION (CREDITED TO DEPOSITED COINS)</label>
        <div id="rpModeBtns" style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;">
          ${_renderRpModeButtonsHtml()}
        </div>
      </div>

      <div id="rpPartialBox" style="display:${_removePlayerState.mode === 'partial' ? 'block' : 'none'};background:#faf7ff;border:1px solid #ddd6fe;border-radius:10px;padding:11px 12px;">
        ${_renderRpPartialInnerHtml()}
      </div>

      <div>
        <label class="field-label">REASON (OPTIONAL)</label>
        <input id="rpReason" class="input-field" placeholder="e.g. Wrong Game ID / Requested cancellation" />
      </div>

      <div id="rpSummaryBar"></div>

      <button id="rpConfirmBtn" class="btn-purple" style="background:linear-gradient(135deg,#ef4444,#dc2626);box-shadow:0 4px 12px rgba(239,68,68,0.28);" onclick="confirmRemovePlayerWithRefund()">
        ✕ Confirm Remove
      </button>
    </div>
  `);

  _updateRpSummary();
}

function _calcRpRefundAmount() {
  const s = _removePlayerState;
  if (s.mode === 'none') return 0;
  if (s.mode === 'full') return Math.max(0, Math.round(s.paid));
  if (s.partialKind === 'percent') {
    const pct = Math.min(100, Math.max(0, Number(s.percentVal) || 0));
    return Math.round((s.paid * pct) / 100);
  }
  return Math.max(0, Math.round(Number(s.manualAmt) || 0));
}

function _renderRpModeButtonsHtml() {
  const opts = [
    { key: 'none', label: 'No Refund', sub: '₹0' },
    { key: 'full', label: 'Full Refund', sub: `₹${_removePlayerState.paid}` },
    { key: 'partial', label: 'Partial / Custom', sub: '% or ₹' },
  ];
  return opts.map((o) => {
    const act = _removePlayerState.mode === o.key;
    return `
      <button type="button" onclick="setRpMode('${o.key}')" style="
        padding:8px 6px;border-radius:9px;cursor:pointer;text-align:center;
        border:1.6px solid ${act ? '#7c3aed' : '#e2e8f0'};
        background:${act ? '#f3e8ff' : '#fff'};
        color:${act ? '#6d28d9' : '#475569'};
      ">
        <div style="font-size:11.5px;font-weight:800;">${o.label}</div>
        <div style="font-size:10px;opacity:0.8;margin-top:2px;">${o.sub}</div>
      </button>`;
  }).join('');
}

function _renderRpPartialInnerHtml() {
  const s = _removePlayerState;
  return `
    <div style="display:flex;gap:6px;margin-bottom:9px;">
      <button type="button" onclick="setRpPartialKind('manual')" style="flex:1;padding:6px;border-radius:7px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid ${s.partialKind === 'manual' ? '#7c3aed' : '#ddd6fe'};background:${s.partialKind === 'manual' ? '#7c3aed' : '#fff'};color:${s.partialKind === 'manual' ? '#fff' : '#6d28d9'};">Manual Amount (₹)</button>
      <button type="button" onclick="setRpPartialKind('percent')" style="flex:1;padding:6px;border-radius:7px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid ${s.partialKind === 'percent' ? '#7c3aed' : '#ddd6fe'};background:${s.partialKind === 'percent' ? '#7c3aed' : '#fff'};color:${s.partialKind === 'percent' ? '#fff' : '#6d28d9'};">Percentage (%)</button>
    </div>
    ${s.partialKind === 'manual'
      ? `
        <div>
          <label class="field-label">CUSTOM REFUND AMOUNT (₹ / COINS)</label>
          <input id="rpManualInput" type="number" min="0" class="input-field" value="${s.manualAmt}" oninput="_removePlayerState.manualAmt=Math.max(0,parseInt(this.value,10)||0);_updateRpSummary()" />
          <div class="field-help">Player paid ₹${s.paid}. Enter any custom refund amount.</div>
        </div>`
      : `
        <div>
          <label class="field-label">REFUND PERCENTAGE (%)</label>
          <div style="display:flex;gap:6px;align-items:center;">
            <input id="rpPctInput" type="number" min="0" max="100" class="input-field" value="${s.percentVal}" oninput="_removePlayerState.percentVal=Math.min(100,Math.max(0,parseInt(this.value,10)||0));_updateRpSummary()" />
            ${[25, 50, 75].map((p) => `<button type="button" class="act-pill act-edit" onclick="_removePlayerState.percentVal=${p};document.getElementById('rpPctInput').value=${p};_updateRpSummary()">${p}%</button>`).join('')}
          </div>
          <div class="field-help">${s.percentVal}% of ₹${s.paid} = ₹${Math.round((s.paid * s.percentVal) / 100)}</div>
        </div>`
    }
  `;
}

function setRpMode(mode) {
  _removePlayerState.mode = mode;
  document.getElementById('rpModeBtns').innerHTML = _renderRpModeButtonsHtml();
  const box = document.getElementById('rpPartialBox');
  if (box) {
    box.style.display = mode === 'partial' ? 'block' : 'none';
    box.innerHTML = _renderRpPartialInnerHtml();
  }
  _updateRpSummary();
}

function setRpPartialKind(kind) {
  _removePlayerState.partialKind = kind;
  const box = document.getElementById('rpPartialBox');
  if (box) box.innerHTML = _renderRpPartialInnerHtml();
  _updateRpSummary();
}

function _updateRpSummary() {
  const amt = _calcRpRefundAmount();
  const bar = document.getElementById('rpSummaryBar');
  const btn = document.getElementById('rpConfirmBtn');
  if (bar) {
    bar.innerHTML = amt > 0
      ? `<div style="background:#ecfdf5;border:1px solid #bbf7d0;color:#065f46;border-radius:9px;padding:9px 11px;font-size:11.5px;font-weight:700;">✓ <strong>₹${amt}</strong> will be refunded to the player's <strong>Deposited Coins</strong> wallet.</div>`
      : `<div style="background:#f8fafc;border:1px solid #e2e8f0;color:#64748b;border-radius:9px;padding:9px 11px;font-size:11.5px;font-weight:600;">No coins will be refunded (₹0). Player slot will be freed.</div>`;
  }
  if (btn) {
    btn.textContent = amt > 0 ? `✕ Remove Player & Refund ₹${amt}` : '✕ Remove Player (No Refund)';
  }
}

async function confirmRemovePlayerWithRefund() {
  const btn = document.getElementById('rpConfirmBtn');
  const refundAmt = _calcRpRefundAmount();
  const reason = (document.getElementById('rpReason')?.value || '').trim();
  const { entryId, tourId } = _removePlayerState;

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Processing...';
  }

  try {
    const { data, error } = await sb.rpc('remove_player_with_refund', {
      p_entry_id: entryId,
      p_refund_amount: refundAmt,
      p_reason: reason,
    });
    if (error) {
      if (/remove_player_with_refund/i.test(error.message || '')) {
        throw new Error('Run the 1-time Refund RPC SQL in Supabase first.');
      }
      throw error;
    }

    closeModal();
    const credited = Number(data?.refunded_amount ?? refundAmt) || 0;
    showToast(credited > 0 ? `Player removed & ₹${credited} refunded to Deposited Coins!` : 'Player removed from tournament.');
    const rmTour = getTourById(tourId);
    const rmTag = rmTour ? `#${getAutoId(rmTour, state.tournaments)} ${rmTour.title}` : tourId;
    logActivity('tournament', `Removed player from ${rmTag} (Refund: ₹${credited}${reason ? ' | ' + reason : ''})`, 'Tournament Players');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to remove player.', 'err');
    if (btn) {
      btn.disabled = false;
      _updateRpSummary();
    }
  }
}

// ==================== 3. FULL-PAGE ADD / EDIT TOURNAMENT FORM ====================
function openTournamentForm(tourId) {
  state.editingTourId = tourId || null;
  state.tourView = 'form';
  _pendingTourBannerFile = null;

  const ed = tourId ? getTourById(tourId) : null;
  _tourPrizeRows = Array.isArray(ed?.prize_distribution) && ed.prize_distribution.length > 0
    ? ed.prize_distribution.map((r, i) => ({ rank: r.rank || (i + 1), amount: r.amount ?? 0 }))
    : [];

  // Initialize fresh cancel/refund UI state
  const joined = tourId ? state.entries.filter((e) => e.tournament_id === tourId) : [];
  const manualMap = {};
  joined.forEach((e) => { manualMap[e.id] = Number(e.entry_fee_paid) || 0; });
  _cancelState = {
    refundEnabled: false,
    refundMode: 'full',
    percentVal: 50,
    manualMap,
  };

  renderPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderTournamentFormView(el, tourId) {
  const ed = tourId ? getTourById(tourId) : null;
  const isEdit = Boolean(ed);
  const locked = _isTourLocked(ed);
  const autoId = ed ? getAutoId(ed, state.tournaments) : null;

  document.getElementById('topIcon').textContent = '🏆';
  document.getElementById('topTitle').textContent = 'TOURNAMENTS';
  document.getElementById('topSub').textContent = locked
    ? `TOURNAMENT #${autoId} — LOCKED (CANCELLED)`
    : isEdit
      ? `EDIT TOURNAMENT #${autoId}`
      : 'CREATE NEW TOURNAMENT';

  const cards = (state.gameCards || []).filter(isCustomRoomGameCard);
  const defaultGameId = ed?.game_card_id && cards.some((c) => c.id === ed.game_card_id)
    ? ed.game_card_id
    : (state.tourSelectedGameId !== 'ALL' && cards.some((c) => c.id === state.tourSelectedGameId) ? state.tourSelectedGameId : '') || (cards[0]?.id || '');
  const defaultGameCard = cards.find((c) => c.id === defaultGameId) || cards[0] || null;
  const defaultEngineMeta = getGameEngineMeta(defaultGameCard?.game_type || ed?.game_type);
  const dedicatedModes = (state.gameModes || []).filter((m) => m.game_card_id === defaultGameId && canGameMode(m.id));
  const modesForGame = dedicatedModes.length > 0
    ? ((ed?.game_mode_id && !dedicatedModes.some((m) => m.id === ed.game_mode_id))
        ? [...dedicatedModes, ...(state.gameModes || []).filter((m) => m.id === ed.game_mode_id && canGameMode(m.id))]
        : dedicatedModes)
    : (state.gameModes || []).filter((m) => (!m.game_card_id || m.game_card_id === defaultGameId) && canGameMode(m.id));

  const dateVal = ed?.match_date ? String(ed.match_date).slice(0, 10) : '';
  const timeVal = ed?.match_time || '';
  const modTypeVal = (ed?.mode || 'SOLO').toUpperCase();
  const statusVal = ed?.status || 'Upcoming';
  const bannerUrl = ed?.banner_url || '';
  const showPass = Boolean(ed?.show_room_password);
  const hasPrizeDist = _tourPrizeRows.length > 0;
  const statusChoices = isEdit ? ['Upcoming', 'Ongoing', 'Under Review', 'Completed', 'Cancelled'] : ['Upcoming', 'Ongoing', 'Under Review', 'Completed'];
  const dis = locked ? 'disabled' : '';

  el.innerHTML = `
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <!-- Form Header -->
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid #eef0f6;background:#fff;">
        <div style="display:flex;align-items:center;gap:9px;">
          <span style="color:${locked ? '#dc2626' : '#d97706'};display:inline-flex;">${locked ? SZ_SVG.lock : isEdit ? SZ_SVG.edit : SZ_SVG.trophy}</span>
          <span style="font-size:15px;font-weight:800;color:var(--text-dark);">${locked ? 'Cancelled Tournament (Locked)' : isEdit ? 'Edit Tournament' : 'Add Tournament'}</span>
          ${isEdit ? `<span style="background:#ede9fe;color:#7c3aed;font-size:10px;font-weight:800;padding:2px 7px;border-radius:6px;">#${autoId}</span>` : ''}
        </div>
        <button type="button" onclick="backToTournamentsList()" title="Close" style="width:30px;height:30px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:15px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
      </div>

      <!-- Form Body -->
      <div style="padding:20px 24px;max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:14px;">

        ${locked ? `
          <div style="background:#fff5f5;border:1.5px solid #fecaca;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;color:#dc2626;font-size:12.5px;font-weight:900;letter-spacing:0.3px;">
              <span>⊘</span> MATCH CANCELLED &amp; LOCKED PERMANENTLY
            </div>
            <div style="font-size:12px;color:#7f1d1d;line-height:1.5;">
              This tournament cannot be edited or reopened.
              <div style="margin-top:4px;"><strong>Refund Option:</strong> ${esc(_fmtRefundModeLabel(ed.cancel_refund_mode))} • <strong>Total Refunded:</strong> ₹${Number(ed.cancel_refund_total) || 0} (Deposited Coins)</div>
              ${ed.cancel_reason ? `<div style="margin-top:2px;"><strong>Reason:</strong> ${esc(ed.cancel_reason)}</div>` : ''}
              ${ed.cancelled_at ? `<div style="margin-top:2px;font-size:11px;color:#b91c1c;">Cancelled on ${fmtDateTime(ed.cancelled_at)}</div>` : ''}
            </div>
          </div>` : ''}

        <!-- Row 1: Select Game & Select Mode -->
        <div class="form-grid-2" style="margin-bottom:0;">
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.gamepad}</span> SELECT GAME</label>
            <select id="tfGame" class="select-field" ${dis} onchange="onTourFormGameChange(this.value)">
              ${cards.length === 0
                ? `<option value="">-- No Game Cards --</option>`
                : cards.map((c) => `<option value="${c.id}" ${defaultGameId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')
              }
            </select>
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.layers}</span> SELECT MODE</label>
            <select id="tfMode" class="select-field" ${dis}>
              <option value="">-- Select Mode --</option>
              ${modesForGame.map((m) => `<option value="${m.id}" ${ed?.game_mode_id === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Row 2: Tournament Name & Select Status -->
        <div style="display:grid;grid-template-columns:2fr 1fr;gap:12px;">
          <div>
            <label class="field-label"><span style="color:#7c3aed;">H</span> TOURNAMENT NAME</label>
            <input id="tfTitle" class="input-field" ${dis} value="${esc(ed?.title || '')}" placeholder="e.g. Weekly Solo Showdown" />
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;">📶</span> SELECT STATUS</label>
            <select id="tfStatus" class="select-field" ${dis} onchange="onTourFormStatusChange(this.value)">
              ${statusChoices.map((s) => `<option value="${s}" ${statusVal === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Exact Reference Cancel Match Card (Appears when Status = Cancelled on Edit) -->
        ${isEdit && !locked ? `<div id="tfCancelCardWrap" style="display:none;">${_renderCancelMatchCardHtml(ed)}</div>` : ''}

        <!-- Row 3: Date & Time -->
        <div class="form-grid-2" style="margin-bottom:0;">
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.calendar}</span> DATE</label>
            <input id="tfDate" type="date" class="input-field" ${dis} value="${esc(dateVal)}" />
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.clock}</span> TIME</label>
            <input id="tfTime" type="time" class="input-field" ${dis} value="${esc(timeVal)}" />
          </div>
        </div>

        <!-- Row 4: Entry Fee, Prize Pool, Per Kill -->
        <div class="form-grid-3" style="margin-bottom:0;">
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.ticket}</span> ENTRY FEE</label>
            <input id="tfFee" type="number" min="0" step="1" class="input-field" ${dis} value="${ed?.entry_fee ?? 0}" />
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.trophy}</span> PRIZE POOL</label>
            <input id="tfPrize" type="number" min="0" step="1" class="input-field" ${dis} value="${ed?.prize_pool ?? 0}" />
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.target}</span> PER KILL</label>
            <input id="tfPerKill" type="number" min="0" step="1" class="input-field" ${dis} value="${ed?.per_kill ?? 0}" />
          </div>
        </div>

        <!-- Row 5: Max Slots & Mod Type -->
        <div class="form-grid-2" style="margin-bottom:0;">
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.users}</span> MAX SLOTS <span style="color:#b45309;font-weight:800;">(0 = UNLIMITED MEGA CONTEST)</span></label>
            <input id="tfSlots" type="number" min="0" class="input-field" ${dis} value="${ed?.total_slots ?? 48}" />
            <div class="field-help">Set <strong>0</strong> for Unlimited Mega Contests (auto-assigns sequential slots &amp; splits in Battlin Group Manager).</div>
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.users}</span> MOD TYPE</label>
            <select id="tfModType" class="select-field" ${dis}>
              <option value="SOLO" ${modTypeVal === 'SOLO' ? 'selected' : ''}>Solo</option>
              <option value="DUO" ${modTypeVal === 'DUO' ? 'selected' : ''}>Duo</option>
              <option value="SQUAD" ${modTypeVal === 'SQUAD' ? 'selected' : ''}>Squad</option>
            </select>
          </div>
        </div>

        <!-- Row 5B: Map & Perspective (Per-Game Engine Presets) -->
        <div class="form-grid-2" style="margin-bottom:0;">
          <div>
            <label class="field-label"><span style="color:#7c3aed;">🗺️</span> MAP</label>
            <input id="tfMap" list="szMapPresets" class="input-field" ${dis} value="${esc(ed?.map || defaultEngineMeta.defaultMap || 'Erangel')}" placeholder="e.g. ${esc(defaultEngineMeta.defaultMap || 'Erangel')}" />
            <datalist id="szMapPresets">
              ${(defaultEngineMeta.maps || []).map((mp) => `<option value="${esc(mp)}"></option>`).join('')}
            </datalist>
          </div>
          <div>
            <label class="field-label"><span style="color:#7c3aed;">👁️</span> PERSPECTIVE</label>
            <select id="tfPerspective" class="select-field" ${dis}>
              ${((defaultEngineMeta.perspectives && defaultEngineMeta.perspectives.length > 0) ? defaultEngineMeta.perspectives : ['TPP', 'FPP']).map((p) =>
                `<option value="${esc(p)}" ${(ed?.perspective || 'TPP').toUpperCase() === p ? 'selected' : ''}>${esc(p)}</option>`
              ).join('')}
            </select>
          </div>
        </div>

        <!-- Row 6: Rank-Wise Prize Distribution -->
        <div style="border:1px solid #eef0f6;border-radius:11px;padding:11px 14px;background:#fafbff;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.35px;">
            <input type="checkbox" id="tfPrizeDistToggle" ${hasPrizeDist ? 'checked' : ''} ${dis} onchange="toggleTourPrizeDist(this.checked)" style="width:15px;height:15px;accent-color:#7c3aed;" />
            <span>PRIZE DISTRIBUTION <span style="color:#94a3b8;font-weight:600;">(OPTIONAL — RANK-WISE PRIZE AMOUNT)</span></span>
          </label>
          <div id="tfPrizeDistBox" style="${hasPrizeDist ? '' : 'display:none;'}margin-top:11px;">
            ${_renderTourPrizeRowsHtml(locked)}
          </div>
        </div>

        <!-- Row 7: Banner (16:9) URL + Drag/Drop Upload + Preview + Remove -->
        <div>
          <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.image}</span> BANNER (16:9)</label>
          <input id="tfBannerUrl" class="input-field" ${dis} value="${esc(bannerUrl)}" placeholder="Paste image URL: https://..." oninput="previewTourBannerUrl(this.value)" />

          ${!locked ? `
            <div style="display:flex;align-items:center;gap:10px;margin:10px 0;">
              <div style="flex:1;height:1px;background:#e2e8f0;"></div>
              <span style="font-size:9.5px;font-weight:800;color:#94a3b8;letter-spacing:0.6px;">OR</span>
              <div style="flex:1;height:1px;background:#e2e8f0;"></div>
            </div>

            <div
              id="tfBannerUploadZone"
              onclick="document.getElementById('tfBannerFile').click()"
              ondragover="handleTfBannerDrag(event, true)"
              ondragleave="handleTfBannerDrag(event, false)"
              ondrop="handleTfBannerDrop(event)"
              style="border:1.6px dashed #c4b5fd;background:#faf7ff;border-radius:11px;padding:16px 14px;text-align:center;cursor:pointer;transition:all 0.15s;"
            >
              <input type="file" id="tfBannerFile" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleTfBannerPick(event)" />

              <div id="tfBannerPreviewWrap" style="${bannerUrl ? '' : 'display:none;'}position:relative;">
                <img id="tfBannerPreviewImg" src="${esc(bannerUrl)}" alt="Tournament Banner" style="width:100%;max-height:175px;object-fit:cover;border-radius:9px;border:1px solid var(--border);display:block;" />
                <button type="button" onclick="removeTourBannerImage(event)" style="position:absolute;top:8px;right:8px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:7px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.22);">✕ Remove</button>
              </div>

              <div id="tfBannerPrompt" style="${bannerUrl ? 'display:none;' : ''}">
                <div style="color:#7c3aed;display:flex;justify-content:center;margin-bottom:4px;">${SZ_SVG.cloud}</div>
                <div style="font-size:12.5px;font-weight:700;color:#6d28d9;">Click or drag to upload an image</div>
                <div style="font-size:10px;color:#94a3b8;margin-top:2px;">Supports JPG, PNG, GIF, WEBP (16:9 • Max 5MB)</div>
              </div>
            </div>` : (bannerUrl ? `<img src="${esc(bannerUrl)}" alt="Banner" style="width:100%;max-height:175px;object-fit:cover;border-radius:9px;border:1px solid var(--border);margin-top:8px;display:block;" />` : '')}
        </div>

        <!-- Row 8: Rules -->
        <div>
          <label class="field-label"><span style="color:#7c3aed;">📜</span> RULES</label>
          <textarea id="tfRules" rows="3" class="textarea-field" ${dis} placeholder="Tournament rules...">${esc(ed?.rules || '')}</textarea>
        </div>

        <!-- Row 8B: Watch Match / Live Stream / Recorded Video Redirect URL -->
        <div>
          <label class="field-label"><span style="color:#dc2626;">▶</span> WATCH MATCH / LIVE STREAM LINK <span style="color:#94a3b8;font-weight:600;">(OPTIONAL — YOUTUBE LIVE OR UPLOADED VIDEO)</span></label>
          <input id="tfWatchUrl" type="url" class="input-field" ${dis} value="${esc(ed?.watch_url || '')}" placeholder="https://youtube.com/live/... or https://youtu.be/..." />
          <div class="field-help">Adds a <strong>▶ Watch Live / Watch Match</strong> redirect button for players. You can also add or update this link after the match ends.</div>
        </div>

        <!-- Row 9: Room Details Card -->
        <div style="background:#f8f7ff;border:1px solid #ede9fe;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:900;color:#6d28d9;letter-spacing:0.4px;text-transform:uppercase;">
            ${SZ_SVG.door} ROOM DETAILS
          </div>

          <div class="form-grid-2" style="margin-bottom:0;">
            <div>
              <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.key}</span> ROOM ID</label>
              <input id="tfRoomId" class="input-field" ${dis} value="${esc(ed?.room_id || '')}" placeholder="Enter Room ID" />
            </div>
            <div>
              <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.lock}</span> ROOM PASSWORD</label>
              <input id="tfRoomPass" class="input-field" ${dis} value="${esc(ed?.room_password || '')}" placeholder="Enter Room Password" />
            </div>
          </div>

          <div>
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.eye}</span> SHOW PASSWORD TO PLAYERS</label>
            <div style="display:flex;align-items:center;gap:10px;margin-top:4px;">
              <label style="position:relative;display:inline-block;width:42px;height:22px;cursor:${locked ? 'not-allowed' : 'pointer'};">
                <input type="checkbox" id="tfShowPass" ${showPass ? 'checked' : ''} ${dis} onchange="updateTfShowPassUI(this.checked)" style="opacity:0;width:0;height:0;" />
                <span id="tfShowPassTrack" style="position:absolute;inset:0;border-radius:999px;background:${showPass ? '#7c3aed' : '#cbd5e1'};transition:background 0.2s;"></span>
                <span id="tfShowPassThumb" style="position:absolute;top:3px;left:${showPass ? '23px' : '3px'};width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
              </label>
              <span id="tfShowPassLabel" style="font-size:12px;font-weight:700;color:${showPass ? '#6d28d9' : '#94a3b8'};">${showPass ? 'Visible' : 'Hidden'}</span>
            </div>
          </div>
        </div>

        <!-- Submit Button (Hidden if Locked) -->
        ${!locked ? `
          <button id="saveTourBtn" class="btn-purple" style="padding:12px 18px;font-size:13px;letter-spacing:0.5px;text-transform:uppercase;margin-top:4px;" onclick="saveTournamentForm()">
            ${isEdit ? '✓ UPDATE TOURNAMENT' : '+ ADD TOURNAMENT'}
          </button>` : `
          <button type="button" class="btn-purple btn-outline" onclick="backToTournamentsList()">← Back to Tournaments</button>`}
      </div>
    </div>
  `;
}

// ---------- Cancel Match + Partial / Manual Refund Box Logic ----------
function _computeCancelRefundPlan(tourId) {
  const joined = state.entries.filter((e) => e.tournament_id === tourId);
  const items = joined.map((e) => {
    const paid = Number(e.entry_fee_paid) || 0;
    let amt = 0;
    if (_cancelState.refundEnabled) {
      if (_cancelState.refundMode === 'full') {
        amt = paid;
      } else if (_cancelState.refundMode === 'partial_percent') {
        const pct = Math.min(100, Math.max(0, Number(_cancelState.percentVal) || 0));
        amt = Math.round((paid * pct) / 100);
      } else if (_cancelState.refundMode === 'partial_manual') {
        const raw = _cancelState.manualMap[e.id];
        amt = Math.max(0, Math.round(Number(raw ?? 0) || 0));
      }
    }
    return { entry: e, paid, refund: amt };
  });

  const totalRefund = items.reduce((sum, x) => sum + x.refund, 0);
  const refundedPlayers = items.filter((x) => x.refund > 0).length;
  return { joined, items, totalRefund, refundedPlayers };
}

function _renderCancelMatchCardHtml(tour) {
  const s = _cancelState;
  const plan = _computeCancelRefundPlan(tour.id);

  return `
    <div style="background:#fff5f5;border:1.4px solid #fecaca;border-radius:12px;padding:15px 16px;display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;align-items:center;gap:7px;color:#dc2626;font-size:12px;font-weight:900;letter-spacing:0.4px;text-transform:uppercase;">
        <span style="font-size:15px;">⊘</span> CANCEL MATCH
      </div>

      <div style="background:#fee2e2;border:1px solid #fca5a5;border-radius:9px;padding:10px 12px;display:flex;align-items:flex-start;gap:8px;font-size:11.5px;color:#b91c1c;line-height:1.45;">
        <span style="font-size:13px;flex-shrink:0;">▲</span>
        <span>Once you cancel this match, it will be <strong>LOCKED PERMANENTLY</strong>. You will NOT be able to edit it, change its status, or undo the cancellation. Choose the refund option carefully — it cannot be changed later.</span>
      </div>

      <div>
        <label class="field-label" style="color:#475569;">${SZ_SVG.rotate} REFUND ENTRY FEES TO PLAYERS</label>
        <div style="display:flex;align-items:center;gap:10px;margin-top:4px;">
          <label style="position:relative;display:inline-block;width:42px;height:22px;cursor:pointer;flex-shrink:0;">
            <input type="checkbox" id="tfCancelRefundToggle" ${s.refundEnabled ? 'checked' : ''} onchange="onCancelRefundToggle(this.checked)" style="opacity:0;width:0;height:0;" />
            <span style="position:absolute;inset:0;border-radius:999px;background:${s.refundEnabled ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
            <span style="position:absolute;top:3px;left:${s.refundEnabled ? '23px' : '3px'};width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
          </label>
          <span style="font-size:12px;font-weight:700;color:${s.refundEnabled ? '#059669' : '#64748b'};">
            ${s.refundEnabled ? 'Refund ON — credited to players\' Deposited Coins' : 'No refund - entry fees will NOT be refunded'}
          </span>
        </div>
      </div>

      ${s.refundEnabled ? `
        <div style="background:#fff;border:1px solid #fecaca;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            ${[
              { k: 'full', lbl: 'Full (100%)' },
              { k: 'partial_percent', lbl: 'Partial (%)' },
              { k: 'partial_manual', lbl: 'Per-Player Manual' },
            ].map((o) => {
              const act = s.refundMode === o.k;
              return `
                <button type="button" onclick="setCancelRefundMode('${o.k}')" style="
                  padding:7px 6px;border-radius:8px;font-size:10.5px;font-weight:800;cursor:pointer;
                  border:1.5px solid ${act ? '#7c3aed' : '#e2e8f0'};
                  background:${act ? '#f3e8ff' : '#f8fafc'};
                  color:${act ? '#6d28d9' : '#475569'};
                ">${o.lbl}</button>`;
            }).join('')}
          </div>

          ${s.refundMode === 'partial_percent' ? `
            <div>
              <label class="field-label">REFUND PERCENTAGE OF ENTRY FEE PAID (%)</label>
              <div style="display:flex;gap:6px;align-items:center;">
                <input type="number" min="1" max="100" class="input-field" style="max-width:120px;" value="${s.percentVal}" oninput="onCancelRefundParam('percent', this.value)" />
                ${[25, 50, 75].map((p) => `<button type="button" class="act-pill act-edit" onclick="onCancelRefundParam('percent', ${p}, true)">${p}%</button>`).join('')}
              </div>
            </div>` : ''}

          ${s.refundMode === 'partial_manual' ? `
            <div>
              <label class="field-label">MANUAL REFUND PER JOINED PLAYER (${plan.joined.length} PLAYERS)</label>
              ${plan.joined.length === 0
                ? `<div style="font-size:11.5px;color:#94a3b8;padding:6px 0;">No players have joined this tournament yet.</div>`
                : `<div style="max-height:185px;overflow-y:auto;border:1px solid #eef0f6;border-radius:8px;">
                    ${plan.items.map(({ entry, paid, refund }) => `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-bottom:1px solid #f1f5f9;">
                        <div style="min-width:0;">
                          <div style="font-size:12px;font-weight:700;color:var(--text-dark);">${esc(entry.in_game_name)} <span style="color:#94a3b8;font-size:10.5px;">(${esc(entry.slot_label || 'Slot')})</span></div>
                          <div style="font-size:10px;color:#64748b;">Paid: ₹${paid}</div>
                        </div>
                        <div style="display:flex;align-items:center;gap:5px;">
                          <span style="font-size:11px;font-weight:700;color:#64748b;">₹</span>
                          <input type="number" min="0" class="mini-input" value="${refund}" oninput="onCancelManualPlayer('${entry.id}', this.value)" />
                        </div>
                      </div>`).join('')}
                  </div>`
              }
            </div>` : ''}

          <div id="tfCancelSummary" style="background:#ecfdf5;border:1px solid #bbf7d0;border-radius:8px;padding:8px 11px;font-size:11.5px;color:#065f46;font-weight:700;">
            ${_renderCancelSummaryText(plan)}
          </div>
        </div>` : ''}

      <div>
        <label class="field-label" style="color:#475569;">💬 REASON (OPTIONAL)</label>
        <textarea id="tfCancelReason" rows="2" class="textarea-field" style="background:#fff;" placeholder="Why is this match being cancelled? (optional)">${esc(document.getElementById('tfCancelReason')?.value || '')}</textarea>
      </div>
    </div>
  `;
}

function _renderCancelSummaryText(plan) {
  if (plan.joined.length === 0) return '0 players joined — match will be cancelled & locked with ₹0 refund.';
  return `Summary: <strong>${plan.refundedPlayers}/${plan.joined.length}</strong> player(s) will receive total <strong>₹${plan.totalRefund}</strong> → credited to <strong>Deposited Coins</strong>.`;
}

function onTourFormStatusChange(status) {
  const wrap = document.getElementById('tfCancelCardWrap');
  const btn = document.getElementById('saveTourBtn');
  const isCancel = status === 'Cancelled';
  if (wrap) wrap.style.display = isCancel ? 'block' : 'none';
  if (btn) {
    if (isCancel) {
      btn.style.background = 'linear-gradient(135deg,#ef4444,#dc2626)';
      btn.textContent = '⊘ CONFIRM CANCEL & LOCK MATCH';
    } else {
      btn.style.background = '';
      btn.textContent = state.editingTourId ? '✓ UPDATE TOURNAMENT' : '+ ADD TOURNAMENT';
    }
  }
}

function _rerenderCancelCard() {
  const tour = getTourById(state.editingTourId);
  const wrap = document.getElementById('tfCancelCardWrap');
  if (tour && wrap) {
    const prevReason = document.getElementById('tfCancelReason')?.value || '';
    wrap.innerHTML = _renderCancelMatchCardHtml(tour);
    const reasonEl = document.getElementById('tfCancelReason');
    if (reasonEl && prevReason) reasonEl.value = prevReason;
  }
}

function onCancelRefundToggle(checked) {
  _cancelState.refundEnabled = checked;
  _rerenderCancelCard();
}

function setCancelRefundMode(mode) {
  _cancelState.refundMode = mode;
  _rerenderCancelCard();
}

function onCancelRefundParam(kind, val, rerender = false) {
  const num = Math.max(0, parseInt(val, 10) || 0);
  if (kind === 'percent') _cancelState.percentVal = Math.min(100, num);
  if (rerender) {
    _rerenderCancelCard();
    return;
  }
  const sumEl = document.getElementById('tfCancelSummary');
  if (sumEl && state.editingTourId) {
    sumEl.innerHTML = _renderCancelSummaryText(_computeCancelRefundPlan(state.editingTourId));
  }
}

function onCancelManualPlayer(entryId, val) {
  _cancelState.manualMap[entryId] = Math.max(0, parseInt(val, 10) || 0);
  const sumEl = document.getElementById('tfCancelSummary');
  if (sumEl && state.editingTourId) {
    sumEl.innerHTML = _renderCancelSummaryText(_computeCancelRefundPlan(state.editingTourId));
  }
}

function onTourFormGameChange(gameCardId) {
  const card = (state.gameCards || []).find((c) => c.id === gameCardId);
  const engineMeta = getGameEngineMeta(card?.game_type);

  const sel = document.getElementById('tfMode');
  if (sel) {
    const dedicated = (state.gameModes || []).filter((m) => m.game_card_id === gameCardId && canGameMode(m.id));
    const modes = dedicated.length > 0
      ? dedicated
      : (state.gameModes || []).filter((m) => (!m.game_card_id || m.game_card_id === gameCardId) && canGameMode(m.id));
    sel.innerHTML = `<option value="">-- Select Mode --</option>` +
      modes.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  }

  const mapPresets = document.getElementById('szMapPresets');
  if (mapPresets) {
    mapPresets.innerHTML = (engineMeta.maps || []).map((mp) => `<option value="${esc(mp)}"></option>`).join('');
  }
  const mapInput = document.getElementById('tfMap');
  if (mapInput && engineMeta.defaultMap) {
    const curVal = mapInput.value.trim();
    const allKnownMaps = Object.values(GAME_ENGINES).flatMap((e) => e.maps || []);
    if (!curVal || !state.editingTourId || (allKnownMaps.includes(curVal) && !(engineMeta.maps || []).includes(curVal))) {
      mapInput.value = engineMeta.defaultMap;
    }
    mapInput.placeholder = `e.g. ${engineMeta.defaultMap}`;
  }

  const perspSel = document.getElementById('tfPerspective');
  if (perspSel) {
    const opts = (engineMeta.perspectives && engineMeta.perspectives.length > 0) ? engineMeta.perspectives : ['TPP', 'FPP'];
    const curP = perspSel.value;
    perspSel.innerHTML = opts.map((p) => `<option value="${esc(p)}" ${curP === p ? 'selected' : ''}>${esc(p)}</option>`).join('');
  }
}

function _renderTourPrizeRowsHtml(locked = false) {
  return `
    <div style="display:flex;flex-direction:column;gap:7px;">
      ${_tourPrizeRows.map((r, idx) => `
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="min-width:66px;font-size:11px;font-weight:800;color:#6d28d9;background:#ede9fe;padding:6px 9px;border-radius:7px;text-align:center;">Rank #${idx + 1}</span>
          <input type="number" min="0" class="input-field" ${locked ? 'disabled' : ''} value="${r.amount}" placeholder="Prize amount (₹)" oninput="_tourPrizeRows[${idx}].amount = parseInt(this.value,10)||0" />
          ${!locked ? `<button type="button" class="act-pill act-delete" onclick="removeTourPrizeRow(${idx})">✕</button>` : ''}
        </div>`).join('')}
      ${!locked ? `<div><button type="button" class="act-pill act-edit" onclick="addTourPrizeRow()">+ Add Rank Prize</button></div>` : ''}
    </div>
  `;
}

function toggleTourPrizeDist(checked) {
  const box = document.getElementById('tfPrizeDistBox');
  if (checked && _tourPrizeRows.length === 0) {
    _tourPrizeRows = [{ rank: 1, amount: 0 }, { rank: 2, amount: 0 }, { rank: 3, amount: 0 }];
  }
  if (box) {
    box.style.display = checked ? 'block' : 'none';
    box.innerHTML = _renderTourPrizeRowsHtml(false);
  }
}

function addTourPrizeRow() {
  _tourPrizeRows.push({ rank: _tourPrizeRows.length + 1, amount: 0 });
  const box = document.getElementById('tfPrizeDistBox');
  if (box) box.innerHTML = _renderTourPrizeRowsHtml(false);
}

function removeTourPrizeRow(idx) {
  _tourPrizeRows.splice(idx, 1);
  _tourPrizeRows = _tourPrizeRows.map((r, i) => ({ rank: i + 1, amount: r.amount }));
  const box = document.getElementById('tfPrizeDistBox');
  if (box) box.innerHTML = _renderTourPrizeRowsHtml(false);
}

function updateTfShowPassUI(checked) {
  document.getElementById('tfShowPassTrack').style.background = checked ? '#7c3aed' : '#cbd5e1';
  document.getElementById('tfShowPassThumb').style.left = checked ? '23px' : '3px';
  const lbl = document.getElementById('tfShowPassLabel');
  if (lbl) {
    lbl.textContent = checked ? 'Visible' : 'Hidden';
    lbl.style.color = checked ? '#6d28d9' : '#94a3b8';
  }
}

function handleTfBannerDrag(evt, over) {
  evt.preventDefault();
  const z = document.getElementById('tfBannerUploadZone');
  if (z) {
    z.style.borderColor = over ? '#7c3aed' : '#c4b5fd';
    z.style.background = over ? '#f3e8ff' : '#faf7ff';
  }
}

function handleTfBannerDrop(evt) {
  evt.preventDefault();
  handleTfBannerDrag(evt, false);
  const file = evt.dataTransfer?.files?.[0];
  if (file) processTfBannerFile(file);
}

function handleTfBannerPick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (file) processTfBannerFile(file);
}

function processTfBannerFile(file) {
  if (!file.type.startsWith('image/')) return showToast('Please select a valid image (JPG, PNG, GIF, WEBP).', 'err');
  if (file.size > 5 * 1024 * 1024) return showToast('Image size must be under 5 MB.', 'err');
  _pendingTourBannerFile = file;
  document.getElementById('tfBannerPreviewImg').src = URL.createObjectURL(file);
  document.getElementById('tfBannerPreviewWrap').style.display = 'block';
  document.getElementById('tfBannerPrompt').style.display = 'none';
}

function removeTourBannerImage(evt) {
  if (evt) { evt.preventDefault(); evt.stopPropagation(); }
  _pendingTourBannerFile = null;
  const fi = document.getElementById('tfBannerFile');
  const ui = document.getElementById('tfBannerUrl');
  if (fi) fi.value = '';
  if (ui) ui.value = '';
  document.getElementById('tfBannerPreviewImg').src = '';
  document.getElementById('tfBannerPreviewWrap').style.display = 'none';
  document.getElementById('tfBannerPrompt').style.display = 'block';
}

function previewTourBannerUrl(val) {
  const url = val.trim();
  const img = document.getElementById('tfBannerPreviewImg');
  const wrap = document.getElementById('tfBannerPreviewWrap');
  const prompt = document.getElementById('tfBannerPrompt');
  if (url && !_pendingTourBannerFile) {
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (prompt) prompt.style.display = 'none';
  } else if (!url && !_pendingTourBannerFile) {
    if (wrap) wrap.style.display = 'none';
    if (prompt) prompt.style.display = 'block';
  }
}

async function saveTournamentForm() {
  const existing = state.editingTourId ? getTourById(state.editingTourId) : null;
  if (_isTourLocked(existing)) {
    return showToast('This tournament is cancelled and permanently locked.', 'err');
  }

  const status = document.getElementById('tfStatus').value || 'Upcoming';

  // Special Permanent Cancel & Refund Flow
  if (state.editingTourId && status === 'Cancelled') {
    const plan = _computeCancelRefundPlan(state.editingTourId);
    const reason = (document.getElementById('tfCancelReason')?.value || '').trim();
    const mode = _cancelState.refundEnabled ? _cancelState.refundMode : 'none';

    const confirmMsg = [
      `Permanently CANCEL & LOCK "${existing?.title}"?`,
      ``,
      `• Refund Option: ${_fmtRefundModeLabel(mode)}`,
      `• Total Refund: ₹${plan.totalRefund} to ${plan.refundedPlayers} player(s) (Deposited Coins)`,
      reason ? `• Reason: ${reason}` : '',
      ``,
      `This action CANNOT be undone.`,
    ].filter(Boolean).join('\n');

    if (!confirm(confirmMsg)) return;

    const btn = document.getElementById('saveTourBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Cancelling & Processing Refunds...';
    }

    try {
      const manualRefunds = plan.items.map((x) => ({
        entry_id: x.entry.id,
        user_id: x.entry.user_id,
        amount: x.refund,
      }));

      const { data, error } = await sb.rpc('cancel_tournament_custom', {
        p_tournament_id: state.editingTourId,
        p_refund_mode: mode,
        p_reason: reason,
        p_refund_items: manualRefunds,
      });

      if (error) {
        if (/cancel_tournament_custom/i.test(error.message || '')) {
          throw new Error('Run the 1-time Cancel & Refund SQL in Supabase first.');
        }
        throw error;
      }

      state.editingTourId = null;
      state.tourView = 'list';
      showToast(`Match cancelled & locked! Refunded ₹${data?.total_refunded || 0} to ${data?.refunded_users || 0} player(s).`);
      logActivity('cancel_refund', `Cancelled ${existing?.title} (${mode}, ₹${data?.total_refunded || 0})`, 'Tournaments');
      syncAllData(false);
    } catch (err) {
      showToast(err.message || 'Cancel failed.', 'err');
      if (btn) {
        btn.disabled = false;
        btn.textContent = '⊘ CONFIRM CANCEL & LOCK MATCH';
      }
    }
    return;
  }

  // Standard Create / Update Flow
  const title = document.getElementById('tfTitle').value.trim();
  if (!title) return showToast('Enter a Tournament Name.', 'err');

  const btn = document.getElementById('saveTourBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingTourBannerFile ? 'Uploading banner...' : 'Saving...';
  }

  try {
    let bannerUrl = document.getElementById('tfBannerUrl').value.trim();
    if (_pendingTourBannerFile) {
      bannerUrl = await uploadMediaImage(_pendingTourBannerFile, 'tournaments');
    }

    const cardId = document.getElementById('tfGame').value || null;
    const modeId = document.getElementById('tfMode').value || null;
    const card = (state.gameCards || []).find((c) => c.id === cardId);
    if (card && isAutomatedGameType(card.game_type)) {
      throw new Error(`${card.name} uses its own standalone instant-match engine, not Custom Room tournaments.`);
    }
    const matchDate = document.getElementById('tfDate').value || null;
    const matchTime = document.getElementById('tfTime').value || '';
    const modType = document.getElementById('tfModType').value || 'SOLO';
    const prizeDistEnabled = document.getElementById('tfPrizeDistToggle').checked;
    const prizeDist = prizeDistEnabled ? _tourPrizeRows.filter((r) => Number(r.amount) > 0) : [];

    const matchTimeLabel = matchDate && matchTime
      ? `${fmtFullDate(matchDate)}, ${fmtTime12(matchTime)}`
      : matchDate
        ? fmtFullDate(matchDate)
        : matchTime
          ? fmtTime12(matchTime)
          : 'TBA';

    const resolvedGameType = card?.game_type || existing?.game_type || 'BGMI';
    const defaultMapForGame = getGameEngineMeta(resolvedGameType).defaultMap || 'Erangel';

    const fullPayload = {
      title,
      game_card_id: cardId,
      game_mode_id: modeId,
      game_type: resolvedGameType,
      mode: modType,
      map: (document.getElementById('tfMap')?.value || existing?.map || defaultMapForGame).trim() || defaultMapForGame,
      perspective: (document.getElementById('tfPerspective')?.value || existing?.perspective || 'TPP').toUpperCase(),
      entry_fee: parseInt(document.getElementById('tfFee').value, 10) || 0,
      prize_pool: parseInt(document.getElementById('tfPrize').value, 10) || 0,
      per_kill: parseInt(document.getElementById('tfPerKill').value, 10) || 0,
      total_slots: parseInt(document.getElementById('tfSlots').value, 10) || 0,
      match_time_label: matchTimeLabel,
      match_date: matchDate,
      match_time: matchTime,
      status,
      banner_url: bannerUrl,
      rules: document.getElementById('tfRules').value.trim(),
      watch_url: (document.getElementById('tfWatchUrl')?.value || '').trim(),
      prize_distribution: prizeDist,
      show_room_password: document.getElementById('tfShowPass').checked,
    };

    if (fullPayload.watch_url && !/^https?:\/\//i.test(fullPayload.watch_url)) {
      throw new Error('Watch Match link must start with https:// or http://');
    }

    const formRoomId = document.getElementById('tfRoomId').value.trim();
    const formRoomPass = document.getElementById('tfRoomPass').value.trim();
    const formShowPass = document.getElementById('tfShowPass').checked;

    if (!state.editingTourId) {
      fullPayload.created_by = state.profile.id;
    }

    let res = state.editingTourId
      ? await sb.from('tournaments').update(fullPayload).eq('id', state.editingTourId).select('id').single()
      : await sb.from('tournaments').insert(fullPayload).select('id').single();

    if (res.error && /match_date|match_time|banner_url|rules|watch_url|prize_distribution|show_room_password/i.test(res.error.message || '')) {
      const { match_date, match_time, banner_url, rules, watch_url, prize_distribution, show_room_password, ...basePayload } = fullPayload;
      res = state.editingTourId
        ? await sb.from('tournaments').update(basePayload).eq('id', state.editingTourId).select('id').single()
        : await sb.from('tournaments').insert(basePayload).select('id').single();
      if (!res.error) {
        showToast('Saved! Run the 1-time Tournaments SQL to store banner, date/time, rules & room toggle.');
      }
    }

    if (res.error) throw res.error;

    const savedId = res.data?.id || state.editingTourId;
    if (savedId && (formRoomId || formRoomPass || existing?.room_id || existing?.room_password || formShowPass)) {
      const rmRes = await sb.rpc('admin_set_tournament_room', {
        p_tournament_id: savedId,
        p_room_id: formRoomId,
        p_room_password: formRoomPass,
        p_show_room_password: formShowPass,
        p_notify_players: false,
      });
      if (rmRes.error && /admin_set_tournament_room/i.test(rmRes.error.message || '')) {
        await sb.from('tournaments').update({
          room_id: formRoomId,
          room_password: formRoomPass,
          show_room_password: formShowPass,
        }).eq('id', savedId);
      }
    }

    if (cardId) state.tourSelectedGameId = cardId;
    _pendingTourBannerFile = null;
    state.editingTourId = null;
    state.tourView = 'list';
    showToast('Tournament saved!');
    logActivity('tournament', `Saved tournament: ${title}`, 'Tournaments');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save tournament.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = state.editingTourId ? '✓ UPDATE TOURNAMENT' : '+ ADD TOURNAMENT';
    }
  }
}

function openResultsForTournament(tourId) {
  state.tmResultMatchId = tourId;
  state.tmResultGroupFilter = 'ALL';
  state.tmResultSearch = '';
  state.tmTab = 'results';
  navigate('tournament-mgmt');
}

function openCancelRefundForTournament(tourId) {
  const t = getTourById(tourId);
  if (!t || _isTourLocked(t)) return showToast('This tournament is already cancelled & locked.', 'err');
  state.activePage = 'tournaments';
  openTournamentForm(tourId);
  setTimeout(() => {
    const sel = document.getElementById('tfStatus');
    if (sel) {
      sel.value = 'Cancelled';
      onTourFormStatusChange('Cancelled');
      document.getElementById('tfCancelCardWrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, 50);
}

function _buildBattlinGroups(entries, lobbySize, teamAware) {
  const size = Math.max(1, Number(lobbySize) || 48);
  if (!entries.length) return [];

  if (!teamAware) {
    const groups = [];
    for (let i = 0; i < entries.length; i += size) groups.push(entries.slice(i, i + size));
    return groups;
  }

  // Group Squad/Duo teammates together by tournament_id + team key (e.g. T1 from T1-A)
  const units = [];
  const unitMap = new Map();
  entries.forEach((e) => {
    const seat = String(e.seat_id || '');
    const m = seat.match(/^(T\d+)-/i);
    const key = m ? `${e.tournament_id}:${m[1].toUpperCase()}` : `SINGLE:${e.id}`;
    if (!unitMap.has(key)) {
      const arr = [];
      unitMap.set(key, arr);
      units.push(arr);
    }
    unitMap.get(key).push(e);
  });

  const groups = [];
  let current = [];
  units.forEach((unit) => {
    if (current.length > 0 && current.length + unit.length > size) {
      groups.push(current);
      current = [];
    }
    current.push(...unit);
  });
  if (current.length > 0) groups.push(current);
  return groups;
}

function _getOrderedEntriesForGrouping() {
  const key = state.tmMatchFilter || 'ALL';
  const base = key === 'ALL'
    ? [...state.entries]
    : state.entries.filter((e) => e.tournament_id === key);

  const customOrder = state.tmShuffledOrder && state.tmShuffledOrder[key];
  if (Array.isArray(customOrder) && customOrder.length > 0) {
    const posMap = new Map(customOrder.map((id, idx) => [id, idx]));
    base.sort((a, b) => (posMap.has(a.id) ? posMap.get(a.id) : 999999) - (posMap.has(b.id) ? posMap.get(b.id) : 999999));
  } else {
    base.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
  }
  return base;
}

function renderTournamentMgmtPage(el) {
  const tab = state.tmTab;
  let body = '';

  const customTours = _getCustomRoomTournaments();
  const customTourIdSet = new Set(customTours.map((t) => String(t.id)));

  if (tab === 'registrations') {
    const regQ = (state.tmRegSearch || '').trim().toLowerCase();
    const baseEntries = (state.tmMatchFilter === 'ALL'
      ? state.entries
      : state.entries.filter((e) => e.tournament_id === state.tmMatchFilter)
    ).filter((e) => customTourIdSet.has(String(e.tournament_id)));
    const filtered = regQ
      ? baseEntries.filter((e) => {
          const p = getProfileById(e.user_id);
          const t = getTourById(e.tournament_id);
          const tId = t ? getAutoId(t, state.tournaments) : '';
          const pId = p ? getAutoId(p, state.profiles || []) : '';
          const hay = `#${tId} ${tId} #${pId} ${e.in_game_name || ''} ${p?.email || ''} ${e.slot_label || ''} ${e.group_name || ''} ${t?.title || ''}`.toLowerCase();
          return hay.includes(regQ);
        })
      : baseEntries;

    body = `
      <div class="group-controls">
        <strong style="font-size:12.5px;">Filter Match:</strong>
        <select class="select-field" style="width:auto;min-width:220px;" onchange="state.tmMatchFilter=this.value;renderPage()">
          <option value="ALL" ${state.tmMatchFilter === 'ALL' ? 'selected' : ''}>All Matches (${baseEntries.length})</option>
          ${customTours.map((t) => `<option value="${t.id}" ${state.tmMatchFilter === t.id ? 'selected' : ''}>#${getAutoId(t, state.tournaments)} • ${esc(t.title)} (${t.filled_slots}/${Number(t.total_slots) > 0 ? t.total_slots : '∞'})</option>`).join('')}
        </select>
        <input
          id="tmRegSearchInput"
          type="text"
          class="input-field"
          style="max-width:280px;"
          value="${esc(state.tmRegSearch || '')}"
          placeholder="Search #Match ID, IGN, Email, Slot, Group..."
          oninput="state.tmRegSearch=this.value;renderPage();setTimeout(()=>{const el=document.getElementById('tmRegSearchInput');if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}},0);"
        />
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Player IGN</th><th>Account</th><th>Slot</th><th>Tournament</th><th>Paid</th><th>Group</th><th>Joined</th><th>Action</th></tr></thead>
          <tbody>
            ${filtered.length === 0
              ? `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:26px;">No registrations found.</td></tr>`
              : filtered.map((e, i) => {
                  const t = getTourById(e.tournament_id);
                  const locked = _isTourLocked(t);
                  const p = getProfileById(e.user_id);
                  const tId = t ? getAutoId(t, state.tournaments) : '';
                  const pId = p ? getAutoId(p, state.profiles || []) : '';
                  return `
                    <tr>
                      <td>${i + 1}</td>
                      <td style="color:var(--purple-2);">${esc(e.in_game_name)}</td>
                      <td style="font-size:11.5px;color:var(--text-muted);">${pId ? `<span style="background:#f1f5f9;color:#475569;font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:4px;margin-right:4px;">ID #${pId}</span>` : ''}${esc(p?.email || '—')}</td>
                      <td><span class="kpi-badge b-purple">${esc(e.slot_label)}</span></td>
                      <td>${tId ? `<span style="background:#ede9fe;color:#7c3aed;font-size:9.5px;font-weight:800;padding:1.5px 6px;border-radius:5px;margin-right:5px;">#${tId}</span>` : ''}${esc(t?.title || '—')}</td>
                      <td>${e.entry_fee_paid} C</td>
                      <td>${e.group_name ? `<span class="kpi-badge b-blue">${esc(e.group_name)}</span>` : '—'}</td>
                      <td style="font-size:11.5px;color:var(--text-muted);">${fmtDateTime(e.created_at)}</td>
                      <td>${!locked ? `<button class="btn-purple btn-xs btn-red" onclick="openRemovePlayerModal('${e.id}','${e.tournament_id}')">Remove</button>` : `<span style="font-size:11px;color:#94a3b8;">Locked</span>`}</td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>`;
  } else if (tab === 'grouping') {
    const filtered = _getOrderedEntriesForGrouping();
    const size = Math.max(1, Number(state.groupSize) || 48);
    const teamAware = state.tmTeamAwareGrouping !== false;
    const groups = _buildBattlinGroups(filtered, size, teamAware);

    body = `
      <div class="group-controls">
        <strong style="font-size:12.5px;">🧩 Battlin Grouping:</strong>
        <select class="select-field" style="width:auto;min-width:210px;" onchange="state.tmMatchFilter=this.value;renderPage()">
          <option value="ALL" ${state.tmMatchFilter === 'ALL' ? 'selected' : ''}>All Matches (${customTours.reduce((s, t) => s + (Number(t.filled_slots) || 0), 0)})</option>
          ${customTours.map((t) => `<option value="${t.id}" ${state.tmMatchFilter === t.id ? 'selected' : ''}>#${getAutoId(t, state.tournaments)} • ${esc(t.title)} (${t.filled_slots}/${Number(t.total_slots) > 0 ? t.total_slots : '∞'})</option>`).join('')}
        </select>
        <label style="font-size:12px;color:var(--text-muted);">Lobby Size:</label>
        <input type="number" class="input-field" min="1" max="100" value="${size}" style="width:74px;" onchange="state.groupSize=Math.max(1,parseInt(this.value,10)||48);renderPage()" />
        <label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;color:#475569;cursor:pointer;">
          <input type="checkbox" ${teamAware ? 'checked' : ''} onchange="state.tmTeamAwareGrouping=this.checked;renderPage()" style="accent-color:#7c3aed;" />
          Keep Squads Together
        </label>
        <button class="btn-purple btn-sm btn-outline" onclick="shuffleEntries()">🔀 Shuffle</button>
        ${groups.length > 0 ? `<button id="saveAllGroupsBtn" class="btn-purple btn-sm" onclick="saveAllBattlinGroups()">💾 Save All Groups (${groups.length})</button>` : ''}
        <span style="font-size:11.5px;color:var(--text-muted);margin-left:auto;"><strong>${filtered.length}</strong> players → <strong>${groups.length}</strong> Group(s)</span>
      </div>

      ${groups.length === 0
        ? `<div style="text-align:center;color:var(--text-muted);padding:26px;">No players found for this filter.</div>`
        : `<div class="groups-grid">
            ${groups.map((grp, idx) => {
              const gName = `GROUP ${String.fromCharCode(65 + (idx % 26))}${idx >= 26 ? Math.floor(idx / 26) + 1 : ''}`;
              const ids = grp.map((p) => p.id).join(',');
              const sampleTourId = grp[0]?.tournament_id || '';
              return `
                <div class="group-box" data-group-idx="${idx}" data-group-name="${esc(gName)}" data-group-ids="${ids}">
                  <div class="group-box-head"><span>${gName} (Lobby #${idx + 1})</span><span>${grp.length}/${size}</span></div>
                  <div class="group-room-bar">
                    <input id="grp-rid-${idx}" placeholder="Room ID" value="${esc(grp[0]?.group_room_id || '')}" />
                    <input id="grp-rpass-${idx}" placeholder="Pass" value="${esc(grp[0]?.group_room_pass || '')}" />
                    <button class="btn-purple btn-xs" onclick="saveGroupRoom(${idx},'${gName}','${ids}')">Save</button>
                    <button class="btn-purple btn-xs btn-outline" onclick="copyGroupShare(${idx},'${gName}','${ids}')">Copy</button>
                    ${sampleTourId ? `<button class="btn-purple btn-xs" style="background:#059669;" title="Notify this group" onclick="openNotifyMatchModal('${sampleTourId}','${gName}')">🔔</button>` : ''}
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
    // ==================== RESULTS & MANUAL SCOREBOARD (CLEAN v4.9) ====================
    if ((!state.tmResultMatchId || !customTourIdSet.has(String(state.tmResultMatchId))) && customTours.length > 0) {
      state.tmResultMatchId = customTours[0].id;
    }
    const tour = getTourById(state.tmResultMatchId);
    const locked = _isTourLocked(tour);
    const perKill = tour ? Number(tour.per_kill) || 0 : 0;
    const allMatchRows = state.entries
      .filter((e) => e.tournament_id === state.tmResultMatchId)
      .sort((a, b) => {
        const ra = Number(a.rank_pos) || 9999;
        const rb = Number(b.rank_pos) || 9999;
        if (ra !== rb) return ra - rb;
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      });

    const distinctGroups = [...new Set(allMatchRows.map((r) => (r.group_name || '').trim()).filter(Boolean))];
    const grpFilter = state.tmResultGroupFilter || 'ALL';
    const resQ = (state.tmResultSearch || '').trim().toLowerCase();

    const rows = allMatchRows.filter((r) => {
      if (grpFilter !== 'ALL' && (r.group_name || '').trim() !== grpFilter) return false;
      if (resQ) {
        const hay = `${r.in_game_name || ''} ${r.slot_label || ''} ${r.group_name || ''}`.toLowerCase();
        if (!hay.includes(resQ)) return false;
      }
      return true;
    });

    const totalPayout = rows.reduce((sum, r) => sum + ((Number(r.kills) || 0) * perKill + (Number(r.extra_amount) || 0)), 0);
    const hasPrizeDist = Array.isArray(tour?.prize_distribution) && tour.prize_distribution.some((p) => Number(p.amount) > 0);
    const isUnderReview = (tour?.status || '').toLowerCase() === 'under review';
    const isCompleted = (tour?.status || '').toLowerCase() === 'completed';

    body = `
      <!-- Row 1: Direct #ID Jump + Tournament Selector + Group Filter + Search -->
      <div class="group-controls" style="margin-bottom:10px;">
        <div style="display:inline-flex;align-items:center;gap:5px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:2px 6px;height:36px;">
          <span style="font-size:11px;font-weight:800;color:#6d28d9;">ID:</span>
          <input id="resMatchIdJump" type="text" placeholder="#1..." style="width:72px;border:none;outline:none;font-size:12px;font-weight:700;"
            onkeydown="if(event.key==='Enter'){ event.preventDefault(); jumpResultsByMatchId(this.value); }" />
          <button type="button" class="btn-purple btn-xs" onclick="jumpResultsByMatchId(document.getElementById('resMatchIdJump').value)">Go</button>
        </div>

        <select class="select-field" style="width:auto;min-width:230px;" onchange="state.tmResultMatchId=this.value;state.tmResultGroupFilter='ALL';renderPage()">
          ${customTours.length === 0
            ? `<option value="">No custom room tournaments</option>`
            : customTours.map((t) => `<option value="${t.id}" ${state.tmResultMatchId === t.id ? 'selected' : ''}>#${getAutoId(t, state.tournaments)} • ${esc(t.title)} (${esc(t.status)})</option>`).join('')
          }
        </select>

        ${distinctGroups.length > 0 ? `
          <select class="select-field" style="width:auto;min-width:130px;" onchange="state.tmResultGroupFilter=this.value;renderPage()">
            <option value="ALL" ${grpFilter === 'ALL' ? 'selected' : ''}>All Groups</option>
            ${distinctGroups.map((g) => `<option value="${esc(g)}" ${grpFilter === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
          </select>` : ''}

        <input
          id="tmResSearchInput"
          type="text"
          class="input-field"
          style="max-width:200px;"
          value="${esc(state.tmResultSearch || '')}"
          placeholder="Search IGN or Slot..."
          oninput="state.tmResultSearch=this.value;renderPage();setTimeout(()=>{const el=document.getElementById('tmResSearchInput');if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}},0);"
        />

        ${tour ? `<div style="margin-left:auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${_getTourStatusBadge(tour.status)}
          <span class="kpi-badge b-purple">Kill: ₹${perKill}</span>
          <span class="kpi-badge b-green">Pool: ₹${tour.prize_pool}</span>
        </div>` : ''}
      </div>

      <!-- Row 2: Manual Scoreboard Workflow Bar -->
      ${tour && !locked ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;margin-bottom:12px;border-radius:11px;background:${isUnderReview ? '#fffbeb' : '#f8fafc'};border:1px solid ${isUnderReview ? '#fde68a' : '#e2e8f0'};">
          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
            ${hasPrizeDist ? `<button type="button" class="act-pill act-edit" onclick="autoFillRankPrizes('${tour.id}')" title="Fill Extra Prize based on entered Rank #1, #2, #3">🧮 Auto-Fill Rank Prizes</button>` : ''}
            <button type="button" class="act-pill" style="background:#fef2f2;border:1px solid #fecaca;color:#dc2626;" onclick="openWatchLinkModal('${tour.id}')" title="Add or update YouTube Live / Recorded Match video link">▶ ${tour.watch_url ? 'Edit Watch Link' : 'Add Watch Link'}</button>
            ${_renderMatchTicketsBtnHtml(tour.id, false)}
            <button type="button" class="act-pill" style="background:#fff;border:1px solid #e2e8f0;color:#475569;" onclick="resetResultInputs()">↺ Reset Unsaved</button>
            ${can('tournaments_cancel') || state.isSuperAdmin ? `
              <button type="button" class="act-pill act-delete" onclick="openCancelRefundForTournament('${tour.id}')" title="Cancel match &amp; issue Full / Partial / Per-Player Refund">
                ⊘ Cancel / Partial or Full Refund
              </button>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span id="resGrandTotalBadge" class="kpi-badge b-green" style="font-size:11.5px;">Total Payout: ₹${totalPayout}</span>
          </div>
        </div>` : ''}

      ${locked ? `
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px 13px;margin-bottom:12px;font-size:12px;color:#991b1b;font-weight:700;">
          ⊘ This match is Cancelled &amp; Locked. Scoreboard edits and prize credits are disabled.
        </div>` : ''}

      <!-- Custom Admin Message Head Box (Visible to Players at TOP of Scoreboard & Messages Tab — Links are Clickable) -->
      ${tour && !locked ? `
        <div style="background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%);border:1.4px solid #fcd34d;border-radius:12px;padding:13px 15px;margin-bottom:13px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span style="color:#b45309;display:inline-flex;">${SZ_SVG.megaphone}</span>
              <span style="font-size:12px;font-weight:900;color:#92400e;letter-spacing:0.35px;">CUSTOM ADMIN MESSAGE (SHOWN AT SCOREBOARD HEAD)</span>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="act-pill" style="background:#fff;border:1px solid #fcd34d;color:#b45309;padding:3px 8px;font-size:10.5px;" onclick="applyMatchNoticePreset('resAdminNoticeInput','pov_ss')">📹 POV/Screenshot</button>
              <button type="button" class="act-pill" style="background:#fff;border:1px solid #fcd34d;color:#b45309;padding:3px 8px;font-size:10.5px;" onclick="applyMatchNoticePreset('resAdminNoticeInput','checking')">🔍 Checking</button>
              <button type="button" class="act-pill" style="background:#fff;border:1px solid #bbf7d0;color:#059669;padding:3px 8px;font-size:10.5px;" onclick="applyMatchNoticePreset('resAdminNoticeInput','cleared')">✅ Cleared</button>
            </div>
          </div>

          <div>
            <textarea id="resAdminNoticeInput" rows="2" class="textarea-field" style="background:#fff;" placeholder="Write custom message or paste a clickable https:// link (shown at top of Scoreboard &amp; Messages tab)...">${esc(tour.admin_notice || '')}</textarea>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#92400e;cursor:pointer;">
              <input type="checkbox" id="resNoticeNotifyPlayers" style="width:14px;height:14px;accent-color:#d97706;" />
              Send bell notification to joined players when saving this message
            </label>
            <div style="display:flex;gap:7px;">
              <button type="button" class="act-pill" style="background:#fff;color:#dc2626;border:1px solid #fecaca;" onclick="clearMatchNoticeInput('resAdminNoticeInput')">Clear</button>
              <button id="saveInlineNoticeBtn" type="button" class="btn-purple btn-xs" style="background:linear-gradient(135deg,#d97706,#b45309);" onclick="saveMatchNoticeInline('${tour.id}')">📢 Save Message</button>
            </div>
          </div>
        </div>` : ''}

      <!-- Clean Manual Scoreboard Table (With Inline Proof Viewer — 100% Manual Results) -->
      ${(() => {
        const tourAutoId = tour ? getAutoId(tour, state.tournaments) : '';
        const matchTickets = (state.supportTickets || []).filter((tk) => {
          if (tk.linked_id && tour && String(tk.linked_id) === String(tour.id)) return true;
          const hay = `${tk.subject || ''} ${tk.message || ''}`.toLowerCase();
          return tour && ((tourAutoId && hay.includes(`#${tourAutoId}`)) || (tour.title && hay.includes(tour.title.toLowerCase())));
        });
        const ticketsByUser = {};
        matchTickets.forEach((tk) => {
          if (!tk.user_id) return;
          if (!ticketsByUser[tk.user_id]) ticketsByUser[tk.user_id] = [];
          ticketsByUser[tk.user_id].push(tk);
        });
        window._resMatchTicketsCache = ticketsByUser;
        return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Player IGN</th>
              <th>Slot / Group</th>
              <th>Proof / Ticket</th>
              <th>Kills</th>
              <th>Rank #</th>
              <th>Extra / Rank ₹</th>
              <th>Total Prize</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length === 0
              ? `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:26px;">No players found for this tournament/filter.</td></tr>`
              : rows.map((r) => {
                  const total = (Number(r.kills) || 0) * perKill + (Number(r.extra_amount) || 0);
                  const disAttr = locked ? 'disabled' : '';
                  const uTks = ticketsByUser[r.user_id] || [];
                  const proofTk = uTks.find((x) => x.proof_url) || uTks[0] || null;
                  return `
                    <tr data-entry-id="${r.id}">
                      <td style="color:var(--purple-2);font-weight:800;">${esc(r.in_game_name)}</td>
                      <td style="white-space:nowrap;">
                        <span class="kpi-badge b-purple">${esc(r.slot_label)}</span>
                        ${r.group_name ? `<span class="kpi-badge b-blue" style="margin-left:3px;">${esc(r.group_name)}</span>` : ''}
                      </td>
                      <td>
                        ${proofTk
                          ? `<button type="button" class="act-pill" style="${proofTk.proof_url ? 'background:#fef3c7;color:#b45309;' : 'background:#eff6ff;color:#2563eb;'}" onclick="openResultProofModal('${escJs(proofTk.id)}','${escJs(r.in_game_name)}','${escJs(r.slot_label)}')">${proofTk.proof_url ? '📸 View Proof' : `🎫 Ticket (${uTks.length})`}</button>`
                          : `<span style="font-size:10.5px;color:#94a3b8;">—</span>`
                        }
                      </td>
                      <td><input id="rk-k-${r.id}" type="number" min="0" class="mini-input" ${disAttr} value="${r.kills || 0}" oninput="recalcRes('${r.id}',${perKill})" /></td>
                      <td><input id="rk-r-${r.id}" type="number" min="0" class="mini-input" ${disAttr} value="${r.rank_pos || 0}" oninput="recalcRes('${r.id}',${perKill})" /></td>
                      <td><input id="rk-e-${r.id}" type="number" min="0" class="mini-input" ${disAttr} value="${r.extra_amount || 0}" oninput="recalcRes('${r.id}',${perKill})" /></td>
                      <td><span id="rk-t-${r.id}" class="kpi-badge b-green" style="font-size:11.5px;">₹${total}</span></td>
                      <td>
                        ${r.prize_credited
                          ? `<span class="kpi-badge b-green">Credited</span>`
                          : `<span class="kpi-badge b-slate">Pending</span>`
                        }
                      </td>
                      <td>
                        ${!locked ? `<button type="button" class="act-pill act-delete" style="padding:4px 8px;font-size:10.5px;" onclick="openRemovePlayerModal('${r.id}','${tour.id}')" title="Remove &amp; optionally refund this player">Refund/Rem</button>` : '—'}
                      </td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>`;
      })()}

      <!-- Explicit 2-Step Footer: Save Draft vs Credit Prizes -->
      ${tour && !locked && rows.length > 0 ? `
        <div style="margin-top:14px;padding:13px 15px;border-radius:12px;background:#faf8ff;border:1px solid #ddd6fe;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;flex-direction:column;gap:6px;">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;color:#b45309;cursor:pointer;">
              <input type="checkbox" id="resDraftUnderReview" ${!isCompleted ? 'checked' : ''} style="width:15px;height:15px;accent-color:#d97706;" />
              On Draft Save: Set status to <strong>Under Review</strong>
            </label>
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;color:#1e1b4b;cursor:pointer;">
                <input type="checkbox" id="resMarkCompleted" style="width:15px;height:15px;accent-color:#7c3aed;" />
                Mark Match <strong>Completed</strong> (publishes final scoreboard)
              </label>
              <label style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;color:#059669;cursor:pointer;">
                <input type="checkbox" id="resNotifyWinners" checked style="width:15px;height:15px;accent-color:#059669;" />
                Notify Credited Winners
              </label>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button id="saveDraftResBtn" type="button" class="btn-purple btn-sm btn-amber" onclick="saveResultsDraft('${tour.id}')">
              📝 Save Draft (₹0 Payout)
            </button>
            <button id="creditResBtn" type="button" class="btn-purple btn-sm btn-green" onclick="saveAndCreditResults('${tour.id}')">
              💰 Save &amp; Credit Prizes
            </button>
          </div>
        </div>` : ''}
    `;
  }

  el.innerHTML = `
    <div class="sub-tabs">
      <button class="sub-tab ${tab === 'registrations' ? 'active' : ''}" onclick="state.tmTab='registrations';renderPage()">📋 Registrations (${state.entries.length})</button>
      <button class="sub-tab ${tab === 'grouping' ? 'active' : ''}" onclick="state.tmTab='grouping';renderPage()">🧩 Battlin Group Manager</button>
      <button class="sub-tab ${tab === 'results' ? 'active' : ''}" onclick="state.tmTab='results';renderPage()">🏅 Results &amp; Scoreboard</button>
    </div>
    <div class="panel-card">${body}</div>`;
}

function jumpResultsByMatchId(rawInput) {
  const q = String(rawInput || '').trim().replace(/^#/, '').toLowerCase();
  if (!q) return showToast('Enter a Match #ID (e.g. 1) or title.', 'err');

  let matched = null;
  if (/^\d+$/.test(q)) {
    const num = parseInt(q, 10);
    matched = state.tournaments.find((t) => getAutoId(t, state.tournaments) === num);
  }
  if (!matched) {
    matched = state.tournaments.find(
      (t) => String(t.id).toLowerCase().includes(q) || String(t.title || '').toLowerCase().includes(q)
    );
  }
  if (!matched) return showToast(`No tournament found for "${rawInput}".`, 'err');
  state.tmResultMatchId = matched.id;
  state.tmResultGroupFilter = 'ALL';
  renderPage();
  showToast(`Loaded #${getAutoId(matched, state.tournaments)} ${matched.title}`);
}

function shuffleEntries() {
  const key = state.tmMatchFilter || 'ALL';
  const list = _getOrderedEntriesForGrouping();
  const teamAware = state.tmTeamAwareGrouping !== false;

  if (teamAware) {
    const units = [];
    const unitMap = new Map();
    list.forEach((e) => {
      const m = String(e.seat_id || '').match(/^(T\d+)-/i);
      const uKey = m ? `${e.tournament_id}:${m[1].toUpperCase()}` : `SINGLE:${e.id}`;
      if (!unitMap.has(uKey)) {
        const arr = [];
        unitMap.set(uKey, arr);
        units.push(arr);
      }
      unitMap.get(uKey).push(e);
    });
    for (let i = units.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [units[i], units[j]] = [units[j], units[i]];
    }
    state.tmShuffledOrder[key] = units.flat().map((e) => e.id);
  } else {
    const ids = list.map((e) => e.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    state.tmShuffledOrder[key] = ids;
  }
  renderPage();
  showToast('Shuffled lobby groups! Click "Save All Groups" or individual "Save" to lock.');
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
  showToast(`${gName} saved (${ids.length} players)!`);
  logActivity('group_room', `Assigned ${gName} Room ID to ${ids.length} players`, 'Tournament Management');
  syncAllData(false);
}

async function saveAllBattlinGroups() {
  const boxes = Array.from(document.querySelectorAll('.group-box[data-group-idx]'));
  if (boxes.length === 0) return;
  const btn = document.getElementById('saveAllGroupsBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    for (const box of boxes) {
      const idx = box.getAttribute('data-group-idx');
      const gName = box.getAttribute('data-group-name');
      const ids = (box.getAttribute('data-group-ids') || '').split(',').filter(Boolean);
      if (!ids.length) continue;
      const group_room_id = (document.getElementById(`grp-rid-${idx}`)?.value || '').trim();
      const group_room_pass = (document.getElementById(`grp-rpass-${idx}`)?.value || '').trim();
      const { error } = await sb
        .from('tournament_entries')
        .update({ group_name: gName, group_room_id, group_room_pass })
        .in('id', ids);
      if (error) throw error;
    }
    showToast(`Saved all ${boxes.length} Battlin group(s)!`);
    logActivity('group_room', `Saved ${boxes.length} Battlin groups`, 'Tournament Management');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save groups.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = `💾 Save All Groups (${boxes.length})`; }
  }
}

function copyGroupShare(idx, gName, idsStr) {
  const ids = idsStr.split(',');
  const rid = document.getElementById(`grp-rid-${idx}`).value.trim() || 'TBA';
  const rpass = document.getElementById(`grp-rpass-${idx}`).value.trim() || 'TBA';
  const members = state.entries.filter((e) => ids.includes(e.id));
  const sampleTour = members[0] ? getTourById(members[0].tournament_id) : null;
  const matchTag = sampleTour ? ` (#${getAutoId(sampleTour, state.tournaments)} ${sampleTour.title})` : '';
  const text = [
    `🏆 ${state.settings.brand_name || 'SCRIMZONE'}${matchTag} — ${gName}`,
    `🔑 Room ID: ${rid} | Pass: ${rpass}`,
    `-------------------------`,
    ...members.map((m, i) => `${i + 1}. ${m.in_game_name} (${m.slot_label})`),
  ].join('\n');
  navigator.clipboard.writeText(text).then(() => showToast(`${gName} copied!`));
}

function _refreshResultsFooterTotals(perKill) {
  const rows = Array.from(document.querySelectorAll('tr[data-entry-id]'));
  let grandTotal = 0;
  rows.forEach((tr) => {
    const id = tr.getAttribute('data-entry-id');
    const k = parseInt(document.getElementById(`rk-k-${id}`)?.value, 10) || 0;
    const e = parseInt(document.getElementById(`rk-e-${id}`)?.value, 10) || 0;
    grandTotal += k * perKill + e;
  });
  const totEl = document.getElementById('resGrandTotalBadge');
  if (totEl) totEl.textContent = `Total Payout: ₹${grandTotal}`;
}

function recalcRes(id, perKill) {
  const k = parseInt(document.getElementById(`rk-k-${id}`)?.value, 10) || 0;
  const e = parseInt(document.getElementById(`rk-e-${id}`)?.value, 10) || 0;
  const badge = document.getElementById(`rk-t-${id}`);
  if (badge) {
    badge.textContent = `₹${k * perKill + e}`;
    badge.className = 'kpi-badge b-green';
  }
  _refreshResultsFooterTotals(perKill);
}

function autoFillRankPrizes(tourId) {
  const tour = getTourById(tourId);
  if (!tour || !Array.isArray(tour.prize_distribution) || tour.prize_distribution.length === 0) {
    return showToast('No rank-wise prize distribution configured on this match.', 'err');
  }
  const perKill = Number(tour.per_kill) || 0;
  const rankMap = new Map();
  tour.prize_distribution.forEach((p, idx) => {
    rankMap.set(Number(p.rank) || idx + 1, Number(p.amount) || 0);
  });

  let filled = 0;
  document.querySelectorAll('tr[data-entry-id]').forEach((tr) => {
    const id = tr.getAttribute('data-entry-id');
    const rankVal = parseInt(document.getElementById(`rk-r-${id}`)?.value, 10) || 0;
    const extraEl = document.getElementById(`rk-e-${id}`);
    if (rankVal > 0 && rankMap.has(rankVal) && extraEl) {
      extraEl.value = rankMap.get(rankVal);
      recalcRes(id, perKill);
      filled++;
    }
  });
  showToast(filled > 0 ? `Auto-filled rank prizes for ${filled} ranked player(s)!` : 'Enter Rank # (1, 2, 3...) first, then click Auto-Fill.');
}

function resetResultInputs() {
  renderPage();
  showToast('Reset unsaved scoreboard changes.');
}

function _collectResultsPayload() {
  return Array.from(document.querySelectorAll('tr[data-entry-id]')).map((tr) => {
    const id = tr.getAttribute('data-entry-id');
    return {
      entry_id: id,
      kills: parseInt(document.getElementById(`rk-k-${id}`)?.value, 10) || 0,
      extra_amount: parseInt(document.getElementById(`rk-e-${id}`)?.value, 10) || 0,
      rank_pos: parseInt(document.getElementById(`rk-r-${id}`)?.value, 10) || 0,
    };
  });
}

async function _syncInlineNoticeSilently(tourId) {
  const noticeEl = document.getElementById('resAdminNoticeInput');
  if (!noticeEl) return;
  const noticeText = (noticeEl.value || '').trim();
  const notifyPlayers = Boolean(document.getElementById('resNoticeNotifyPlayers')?.checked);
  try {
    await sb.rpc('admin_update_match_notice', {
      p_tournament_id: tourId,
      p_admin_notice: noticeText,
      p_notify_players: notifyPlayers,
    });
  } catch {}
}

async function saveResultsDraft(tourId) {
  if (!tourId) return;
  const results = _collectResultsPayload();
  if (results.length === 0) return showToast('No players to save.', 'err');
  const setUnderReview = Boolean(document.getElementById('resDraftUnderReview')?.checked);
  const btn = document.getElementById('saveDraftResBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving Draft...'; }

  try {
    await _syncInlineNoticeSilently(tourId);
    const { data, error } = await sb.rpc('save_match_results_draft', {
      p_tournament_id: tourId,
      p_results: results,
      p_set_under_review: setUnderReview,
    });
    if (error) {
      if (/save_match_results_draft/i.test(error.message || '')) {
        throw new Error('Run scrimzone-v4.9-all-in-one.sql in Supabase first to enable Draft Save.');
      }
      throw error;
    }
    showToast(`Draft saved for ${data?.entries_saved || results.length} players (₹0 credited). Status: ${data?.status || 'Saved'}.`);
    logActivity('results_draft', `Saved scoreboard draft for tournament ${tourId}`, 'Tournament Management');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save draft.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '📝 Save Draft (₹0 Payout)'; }
  }
}

async function saveAndCreditResults(tourId) {
  if (!tourId) return;
  const tour = getTourById(tourId);
  const results = _collectResultsPayload();
  if (results.length === 0) return showToast('No players to update.', 'err');

  const markCompleted = Boolean(document.getElementById('resMarkCompleted')?.checked);
  const notifyWinners = Boolean(document.getElementById('resNotifyWinners')?.checked);
  const perKill = Number(tour?.per_kill) || 0;
  const totalPayout = results.reduce((s, r) => s + (r.kills * perKill + r.extra_amount), 0);

  const confirmLines = [
    `Save & credit prizes for "${tour?.title || 'Tournament'}"?`,
    ``,
    `• Total Payout: ₹${totalPayout}`,
    `• Note: Any reduced prize on previously credited players auto-reverses (or queues Pending Recovery).`,
    `• Mark Match Completed: ${markCompleted ? 'YES (publishes final scoreboard)' : 'NO (stays open for review)'}`,
    `• Notify Winners: ${notifyWinners ? 'YES' : 'NO'}`,
  ];
  if (!confirm(confirmLines.join('\n'))) return;

  const btn = document.getElementById('creditResBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Crediting...'; }

  try {
    await _syncInlineNoticeSilently(tourId);
    let { data, error } = await sb.rpc('credit_match_results', {
      p_tournament_id: tourId,
      p_results: results,
      p_mark_completed: markCompleted,
      p_notify_winners: notifyWinners,
    });
    if (error && /p_mark_completed|credit_match_results/i.test(error.message || '')) {
      const retry = await sb.rpc('credit_match_results', {
        p_tournament_id: tourId,
        p_results: results,
      });
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    const revTxt = Number(data?.reversals) > 0 ? ` (${data.reversals} reversal adjusted)` : '';
    showToast(
      `Prizes processed for ${data?.entries_updated || 0} entries${revTxt}` +
      (data?.marked_completed ? ' & Match marked Completed!' : '!')
    );
    logActivity('results', `Credited match results for tournament ${tourId} (completed=${markCompleted})`, 'Tournament Management');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Prize credit failed.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '💰 Save & Credit Prizes'; }
  }
}

function openResultProofModal(ticketId, ign, slotLabel) {
  const tk = (state.supportTickets || []).find((t) => String(t.id) === String(ticketId));
  if (!tk) return showToast('Proof / Ticket not found.', 'err');
  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div>
        <div style="font-size:13px;font-weight:900;color:var(--text-dark);">📸 Manual Result Proof Check</div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">Player: <strong>${esc(ign || 'Player')}</strong> • Slot: <strong>${esc(slotLabel || '—')}</strong></div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#fee2e2;color:#ef4444;font-weight:800;cursor:pointer;">✕</button>
    </div>
    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
        <div style="font-size:11.5px;font-weight:800;color:#1e1b4b;">${esc(tk.subject || 'Match Proof / Query')}</div>
        <div style="font-size:12px;color:#475569;margin-top:4px;white-space:pre-wrap;">${esc(tk.message || '')}</div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:6px;">Status: ${esc(String(tk.status || 'open').toUpperCase())} • ${fmtDateTime(tk.created_at)}</div>
      </div>
      ${tk.proof_url
        ? `<div style="text-align:center;background:#0f172a;border-radius:10px;padding:10px;">
             <img src="${esc(tk.proof_url)}" alt="Player Proof" style="max-width:100%;max-height:360px;border-radius:8px;object-fit:contain;" />
             <div style="margin-top:8px;">
               <a href="${esc(tk.proof_url)}" target="_blank" rel="noopener" style="color:#93c5fd;font-size:11.5px;font-weight:700;text-decoration:none;">↗ Open Full Resolution Screenshot</a>
             </div>
           </div>`
        : `<div style="text-align:center;padding:18px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:11.5px;color:#92400e;">No image screenshot attached on this ticket.</div>`
      }
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn-purple btn-sm btn-outline" onclick="closeModal();navigate('support')">Open Full Ticket ↗</button>
        <button type="button" class="btn-purple btn-sm" onclick="closeModal()">Done Reviewing</button>
      </div>
    </div>
  `);
}
