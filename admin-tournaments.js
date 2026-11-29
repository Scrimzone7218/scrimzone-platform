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
  refundMode: 'full', // 'full' | 'partial_percent' | 'partial_fixed' | 'partial_manual'
  percentVal: 50,
  fixedVal: 0,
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
  if (s === 'COMPLETED') return `<span class="status-pill status-hidden"><span class="status-dot"></span>COMPLETED</span>`;
  if (s === 'CANCELLED') return `<span class="status-pill status-inactive"><span class="status-dot"></span>CANCELLED</span>`;
  return `<span class="status-pill" style="background:#fffbeb;color:#d97706;"><span class="status-dot"></span>UPCOMING</span>`;
}

function _fmtRefundModeLabel(mode) {
  const map = {
    none: 'No Refund',
    full: 'Full Refund (100%)',
    partial_percent: 'Partial Refund (%)',
    partial_fixed: 'Partial Refund (Fixed ₹)',
    partial_manual: 'Manual Per-Player Refund',
  };
  return map[mode] || 'No Refund';
}

function _getFilteredTournamentsForSelectedGame() {
  const cards = state.gameCards || [];
  const activeCard = state.tourSelectedGameId === 'ALL'
    ? { id: 'ALL', name: 'All Matches' }
    : cards.find((c) => c.id === state.tourSelectedGameId) || null;
  const base = state.tournaments.filter((t) => canGameMode(t.game_mode_id) && (!activeCard || _tourMatchesGameCard(t, activeCard)));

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

  const cards = state.gameCards || [];
  if (state.tourSelectedGameId === undefined || state.tourSelectedGameId === null) {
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

  const allMatchesCount = state.tournaments.filter((t) => canGameMode(t.game_mode_id)).length;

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
        const cnt = state.tournaments.filter((t) => canGameMode(t.game_mode_id) && _tourMatchesGameCard(t, c)).length;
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
  const statuses = ['ALL', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled'];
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
                    <span style="display:inline-block;background:#ede9fe;color:#7c3aed;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:5px;margin-bottom:2px;">#${autoId}</span>
                    <div style="font-size:12.5px;font-weight:800;color:var(--text-dark);line-height:1.25;">${esc(t.title)}</div>
                    <div style="font-size:10.5px;color:#94a3b8;font-weight:600;margin-top:2px;">${esc(_getTourModeLabel(t))}</div>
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
                    <div style="display:flex;gap:5px;align-items:center;">
                      <button class="act-pill" style="background:#f3e8ff;color:#7c3aed;" onclick="openTournamentPlayers('${t.id}')">${SZ_SVG.users} Players</button>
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
  const msg = joinedCount > 0 && !_isTourLocked(t)
    ? `"${t?.title}" has ${joinedCount} joined player(s). Delete permanently without refund? (Tip: Use Edit → Status → Cancelled to refund players.)`
    : `Delete tournament "${t?.title}" permanently?`;
  if (!confirm(msg)) return;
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
  if (!confirm(`Permanently delete ${ids.length} selected tournament${ids.length === 1 ? '' : 's'}?`)) return;
  const { error } = await sb.from('tournaments').delete().in('id', ids);
  if (error) return showToast(error.message, 'err');
  state.tourSelectedIds = [];
  showToast(`Deleted ${ids.length} tournament${ids.length === 1 ? '' : 's'}.`);
  logActivity('tournament', `Bulk deleted ${ids.length} tournament(s)`, 'Tournaments');
  syncAllData(false);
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
  const slotCount = totalSlots > 0 ? Math.ceil(totalSlots / teamSize) : Math.max(filledCount, 1);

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
        <button class="act-pill" style="background:${locked ? '#f1f5f9' : '#eff6ff'};color:${locked ? '#64748b' : '#2563eb'};padding:7px 12px;" onclick="openTournamentForm('${t.id}')">
          ${locked ? SZ_SVG.lock + ' View Locked Details' : SZ_SVG.edit + ' Edit Tournament'}
        </button>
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
          placeholder="Search IGN, Game ID, User, or Slot #..."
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
                          <div style="font-size:12.5px;font-weight:800;color:var(--text-dark);">${esc(e.in_game_name || 'Player')} <span style="font-size:10.5px;color:#059669;font-weight:700;">• Paid ₹${Number(e.entry_fee_paid) || 0}</span></div>
                          <div style="font-size:11px;color:#475569;margin-top:2px;">Game ID: <strong style="color:#4f46e5;">${esc(gameId)}</strong></div>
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
    fixedVal: ed ? Math.floor((Number(ed.entry_fee) || 0) / 2) : 0,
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

  const cards = state.gameCards || [];
  const defaultGameId = ed?.game_card_id || (state.tourSelectedGameId !== 'ALL' ? state.tourSelectedGameId : '') || (cards[0]?.id || '');
  const modesForGame = (state.gameModes || []).filter((m) => (!m.game_card_id || m.game_card_id === defaultGameId) && canGameMode(m.id));

  const dateVal = ed?.match_date ? String(ed.match_date).slice(0, 10) : '';
  const timeVal = ed?.match_time || '';
  const modTypeVal = (ed?.mode || 'SOLO').toUpperCase();
  const statusVal = ed?.status || 'Upcoming';
  const bannerUrl = ed?.banner_url || '';
  const showPass = Boolean(ed?.show_room_password);
  const hasPrizeDist = _tourPrizeRows.length > 0;
  const statusChoices = isEdit ? ['Upcoming', 'Ongoing', 'Completed', 'Cancelled'] : ['Upcoming', 'Ongoing', 'Completed'];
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
            <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.users}</span> MAX SLOTS <span style="color:#94a3b8;font-weight:700;">(0=UNLIMITED)</span></label>
            <input id="tfSlots" type="number" min="0" class="input-field" ${dis} value="${ed?.total_slots ?? 48}" />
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
      } else if (_cancelState.refundMode === 'partial_fixed') {
        amt = Math.max(0, Math.round(Number(_cancelState.fixedVal) || 0));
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
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
            ${[
              { k: 'full', lbl: 'Full (100%)' },
              { k: 'partial_percent', lbl: 'Partial (%)' },
              { k: 'partial_fixed', lbl: 'Fixed / Manual (₹)' },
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

          ${s.refundMode === 'partial_fixed' ? `
            <div>
              <label class="field-label">FIXED / MANUAL REFUND PER PLAYER (₹ / COINS)</label>
              <input type="number" min="0" class="input-field" style="max-width:180px;" value="${s.fixedVal}" oninput="onCancelRefundParam('fixed', this.value)" />
              <div class="field-help">Every joined player receives this exact ₹ amount into their Deposited Coins.</div>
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
  if (kind === 'fixed') _cancelState.fixedVal = num;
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
  const sel = document.getElementById('tfMode');
  if (!sel) return;
  const modes = (state.gameModes || []).filter((m) => (!m.game_card_id || m.game_card_id === gameCardId) && canGameMode(m.id));
  sel.innerHTML = `<option value="">-- Select Mode --</option>` +
    modes.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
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

    const fullPayload = {
      title,
      game_card_id: cardId,
      game_mode_id: modeId,
      game_type: card?.game_type || existing?.game_type || 'BGMI',
      mode: modType,
      map: existing?.map || 'Erangel',
      perspective: existing?.perspective || 'TPP',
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
      prize_distribution: prizeDist,
      room_id: document.getElementById('tfRoomId').value.trim(),
      room_password: document.getElementById('tfRoomPass').value.trim(),
      show_room_password: document.getElementById('tfShowPass').checked,
    };

    if (!state.editingTourId) {
      fullPayload.created_by = state.profile.id;
    }

    let res = state.editingTourId
      ? await sb.from('tournaments').update(fullPayload).eq('id', state.editingTourId)
      : await sb.from('tournaments').insert(fullPayload);

    if (res.error && /match_date|match_time|banner_url|rules|prize_distribution|show_room_password/i.test(res.error.message || '')) {
      const { match_date, match_time, banner_url, rules, prize_distribution, show_room_password, ...basePayload } = fullPayload;
      res = state.editingTourId
        ? await sb.from('tournaments').update(basePayload).eq('id', state.editingTourId)
        : await sb.from('tournaments').insert(basePayload);
      if (!res.error) {
        showToast('Saved! Run the 1-time Tournaments SQL to store banner, date/time, rules & room toggle.');
      }
    }

    if (res.error) throw res.error;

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
  state.tmTab = 'results';
  navigate('tournament-mgmt');
}

function renderTournamentMgmtPage(el) {
  const tab = state.tmTab;
  let body = '';

  if (tab === 'registrations') {
    const regQ = (state.tmRegSearch || '').trim().toLowerCase();
    const baseEntries = state.tmMatchFilter === 'ALL'
      ? state.entries
      : state.entries.filter((e) => e.tournament_id === state.tmMatchFilter);
    const filtered = regQ
      ? baseEntries.filter((e) => {
          const p = getProfileById(e.user_id);
          const t = getTourById(e.tournament_id);
          const tId = t ? getAutoId(t, state.tournaments) : '';
          const pId = p ? getAutoId(p, state.profiles || []) : '';
          const hay = `#${tId} ${tId} #${pId} ${e.in_game_name || ''} ${p?.email || ''} ${e.slot_label || ''} ${t?.title || ''}`.toLowerCase();
          return hay.includes(regQ);
        })
      : baseEntries;

    body = `
      <div class="group-controls">
        <strong style="font-size:12.5px;">Filter Match:</strong>
        <select class="select-field" style="width:auto;min-width:220px;" onchange="state.tmMatchFilter=this.value;renderPage()">
          <option value="ALL" ${state.tmMatchFilter === 'ALL' ? 'selected' : ''}>All Matches (${state.entries.length})</option>
          ${state.tournaments.map((t) => `<option value="${t.id}" ${state.tmMatchFilter === t.id ? 'selected' : ''}>#${getAutoId(t, state.tournaments)} • ${esc(t.title)} (${t.filled_slots}/${t.total_slots})</option>`).join('')}
        </select>
        <input
          id="tmRegSearchInput"
          type="text"
          class="input-field"
          style="max-width:280px;"
          value="${esc(state.tmRegSearch || '')}"
          placeholder="Search #Match ID, IGN, Email, or Slot..."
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
                      <td><button class="btn-purple btn-xs btn-red" onclick="openRemovePlayerModal('${e.id}','${e.tournament_id}')">Remove</button></td>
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
          ${state.tournaments.map((t) => `<option value="${t.id}" ${state.tmMatchFilter === t.id ? 'selected' : ''}>#${getAutoId(t, state.tournaments)} • ${esc(t.title)}</option>`).join('')}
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
            : state.tournaments.map((t) => `<option value="${t.id}" ${state.tmResultMatchId === t.id ? 'selected' : ''}>#${getAutoId(t, state.tournaments)} • ${esc(t.title)} (${esc(t.status)})</option>`).join('')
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
