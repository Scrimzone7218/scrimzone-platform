// ============================================================================
// SCRIMZONE ADMIN MODULE — SUPPORT TICKETS (3-COLUMN LIVE HELPDESK)
// Features: 4 KPIs, Split Inbox + Live 2-Way Thread + 360° Player Context,
// Internal Staff-Only Notes, Canned Replies Manager, Proof Image Zoom,
// Drag/Drop Attachment Upload + Remove, Staff Assignment, Auto-Priority & SLA Timer
// ============================================================================

let _pendingSupAttachFile = null;
let _supSendBusy = false;

const SUP_CATEGORIES = {
  deposit: { label: 'Deposit Issue', bg: '#eff6ff', color: '#2563eb' },
  withdrawal: { label: 'Withdrawal Issue', bg: '#ecfdf5', color: '#059669' },
  match: { label: 'Match / Room ID', bg: '#f3e8ff', color: '#7c3aed' },
  prize: { label: 'Prize / Kills Dispute', bg: '#fffbeb', color: '#d97706' },
  hacker: { label: 'Hacker / Cheater', bg: '#fef2f2', color: '#dc2626' },
  account: { label: 'Account / Ban', bg: '#fdf2f8', color: '#db2777' },
  general: { label: 'General', bg: '#f1f5f9', color: '#475569' },
};

const SUP_PRIORITIES = {
  urgent: { label: 'URGENT', bg: '#fee2e2', color: '#dc2626', dot: '#dc2626' },
  high: { label: 'HIGH', bg: '#fef3c7', color: '#d97706', dot: '#f59e0b' },
  normal: { label: 'NORMAL', bg: '#ede9fe', color: '#6d28d9', dot: '#7c3aed' },
  low: { label: 'LOW', bg: '#f1f5f9', color: '#64748b', dot: '#94a3b8' },
};

const SUP_STATUSES = {
  open: { label: 'OPEN', bg: '#fffbeb', color: '#d97706' },
  in_progress: { label: 'IN PROGRESS', bg: '#f3e8ff', color: '#7c3aed' },
  waiting_user: { label: 'WAITING PLAYER', bg: '#eff6ff', color: '#2563eb' },
  resolved: { label: 'RESOLVED', bg: '#ecfdf5', color: '#059669' },
  closed: { label: 'CLOSED', bg: '#f1f5f9', color: '#64748b' },
};

const DEFAULT_CANNED_REPLIES = [
  { id: 'def-1', title: 'UTR Verified & Credited', category: 'deposit', body: 'We have verified your UTR and credited the amount to your Deposited Coins wallet. Please refresh the app to see your updated balance.' },
  { id: 'def-2', title: 'Need Clear UTR Screenshot', category: 'deposit', body: 'Please upload a clear payment screenshot showing the 12-digit UTR / Reference number, amount, and date/time so we can verify immediately.' },
  { id: 'def-3', title: 'Withdrawal Processed', category: 'withdrawal', body: 'Your withdrawal has been approved and sent to your UPI ID. It usually reflects within 5–30 minutes.' },
  { id: 'def-4', title: 'Room ID Timing', category: 'match', body: 'Room ID & Password are released inside your My Matches card 10–15 minutes before the scheduled start time.' },
  { id: 'def-5', title: 'Refund Credited', category: 'match', body: 'Your entry fee refund has been credited to your Deposited Coins wallet. Apologies for the inconvenience!' },
  { id: 'def-6', title: 'Result Under Review', category: 'prize', body: 'Our match referee team is reviewing the room scoreboard and kill logs. Your winning prize will be credited shortly after verification.' },
];

function _normSupStatus(st) {
  const s = String(st || 'open').toLowerCase().trim();
  if (SUP_STATUSES[s]) return s;
  if (s === 'pending') return 'open';
  if (s === 'completed' || s === 'solved') return 'resolved';
  return 'open';
}

function _normSupPriority(p, cat) {
  const s = String(p || '').toLowerCase().trim();
  if (SUP_PRIORITIES[s]) return s;
  const c = String(cat || '').toLowerCase();
  if (c === 'deposit' || c === 'withdrawal' || c === 'match') return 'high';
  return 'normal';
}

function _normSupCategory(c) {
  const s = String(c || 'general').toLowerCase().trim();
  return SUP_CATEGORIES[s] ? s : 'general';
}

function _fmtWaitAge(iso) {
  if (!iso) return { text: '—', overdue: false };
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return { text: 'Just now', overdue: false };
  if (mins < 60) return { text: `${mins}m ago`, overdue: false };
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return { text: `${hrs}h ago`, overdue: hrs >= 2 };
  const days = Math.floor(hrs / 24);
  return { text: `${days}d ago`, overdue: true };
}

function _getCannedReplies() {
  if (Array.isArray(state.supportCannedReplies) && state.supportCannedReplies.length > 0) {
    return state.supportCannedReplies;
  }
  return DEFAULT_CANNED_REPLIES;
}

function _getTicketMessages(ticket) {
  if (!ticket) return [];
  const msgs = (state.supportMessages || [])
    .filter((m) => m.ticket_id === ticket.id)
    .sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));

  // Backward compatibility: if an older ticket has body/admin_reply columns but no rows in support_messages yet
  const synthetic = [];
  const initialBody = (ticket.message || ticket.description || '').trim();
  const hasMatchingInitial = msgs.length > 0 && initialBody && msgs[0].message && msgs[0].message.trim() === initialBody;

  if (initialBody && !hasMatchingInitial) {
    synthetic.push({
      id: `init-${ticket.id}`,
      ticket_id: ticket.id,
      sender_id: ticket.user_id,
      sender_role: 'player',
      message: initialBody,
      image_url: ticket.proof_url || '',
      is_internal_note: false,
      created_at: ticket.created_at,
    });
  }
  if (ticket.admin_reply && msgs.length === 0) {
    synthetic.push({
      id: `legacy-reply-${ticket.id}`,
      ticket_id: ticket.id,
      sender_id: ticket.assigned_to || null,
      sender_role: 'staff',
      message: ticket.admin_reply,
      image_url: '',
      is_internal_note: false,
      created_at: ticket.updated_at || ticket.created_at,
    });
  }
  return [...synthetic, ...msgs];
}

function _getFilteredTickets() {
  const all = [...(state.supportTickets || [])].sort((a, b) => {
    const aActive = ['open', 'in_progress', 'waiting_user'].includes(_normSupStatus(a.status));
    const bActive = ['open', 'in_progress', 'waiting_user'].includes(_normSupStatus(b.status));
    if (aActive !== bActive) return aActive ? -1 : 1;
    const pRank = { urgent: 0, high: 1, normal: 2, low: 3 };
    const pa = pRank[_normSupPriority(a.priority, a.category)] ?? 2;
    const pb = pRank[_normSupPriority(b.priority, b.category)] ?? 2;
    if (aActive && pa !== pb) return pa - pb;
    return new Date(b.last_message_at || b.created_at || 0) - new Date(a.last_message_at || a.created_at || 0);
  });

  const stF = state.supportStatusFilter || 'active';
  const catF = state.supportCatFilter || 'all';
  const prioF = state.supportPrioFilter || 'all';
  const q = (state.supportSearch || '').trim().toLowerCase();

  const filtered = all.filter((t) => {
    const st = _normSupStatus(t.status);
    const cat = _normSupCategory(t.category);
    const prio = _normSupPriority(t.priority, cat);

    if (stF === 'active' && !['open', 'in_progress', 'waiting_user'].includes(st)) return false;
    else if (stF === 'working' && !['in_progress', 'waiting_user'].includes(st)) return false;
    else if (stF === 'resolved' && !['resolved', 'closed'].includes(st)) return false;
    else if (!['active', 'working', 'resolved', 'all'].includes(stF) && st !== stF) return false;

    if (catF !== 'all' && cat !== catF) return false;
    if (prioF === 'high_urgent' && !['high', 'urgent'].includes(prio)) return false;
    else if (prioF !== 'all' && prioF !== 'high_urgent' && prio !== prioF) return false;

    if (q) {
      const prof = getProfileById(t.user_id);
      const autoId = String(getAutoId(t, state.supportTickets));
      const hay = [
        `#${autoId}`,
        autoId,
        t.subject || '',
        t.message || t.description || '',
        cat,
        st,
        prio,
        prof?.full_name || '',
        prof?.email || '',
        prof?.phone || '',
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { all, filtered };
}

function _getAssignableStaffList() {
  const staff = [];
  if (state.profile) {
    staff.push({ id: state.profile.id, label: `${state.profile.full_name || state.profile.email} (Me)` });
  }
  (state.profiles || [])
    .filter((p) => ['super_admin', 'staff'].includes(String(p.role || '').toLowerCase()) && !p.is_banned)
    .forEach((p) => {
      if (!staff.some((s) => s.id === p.id)) {
        staff.push({ id: p.id, label: p.full_name || p.email || 'Staff' });
      }
    });
  return staff;
}

// ==================== MAIN SUPPORT PAGE ====================
function renderSupportPage(el) {
  document.getElementById('topIcon').innerHTML = SZ_SVG.headset;
  document.getElementById('topTitle').textContent = 'SUPPORT TICKETS';
  document.getElementById('topSub').textContent = 'LIVE PLAYER HELP DESK & RESOLUTION';

  const topRight = document.getElementById('topbarRightActions');
  if (topRight) {
    topRight.innerHTML = `
      <button type="button" class="btn-purple btn-sm btn-outline" onclick="openCannedRepliesManager()">${SZ_SVG.spark} Canned Replies</button>
      <button type="button" class="btn-purple btn-sm" onclick="syncAllData(true)">↻ Sync</button>
    `;
  }

  const { all, filtered } = _getFilteredTickets();

  const openCount = all.filter((t) => _normSupStatus(t.status) === 'open').length;
  const inProgCount = all.filter((t) => ['in_progress', 'waiting_user'].includes(_normSupStatus(t.status))).length;
  const urgentHighCount = all.filter((t) =>
    ['open', 'in_progress', 'waiting_user'].includes(_normSupStatus(t.status)) &&
    ['urgent', 'high'].includes(_normSupPriority(t.priority, t.category))
  ).length;

  const todayStr = new Date().toISOString().slice(0, 10);
  const resolvedTodayCount = all.filter((t) => {
    const st = _normSupStatus(t.status);
    if (st !== 'resolved' && st !== 'closed') return false;
    const dt = String(t.resolved_at || t.updated_at || '').slice(0, 10);
    return dt === todayStr;
  }).length;

  // Ensure a valid selected ticket if any exist
  let selected = state.supportSelectedTicketId
    ? all.find((t) => t.id === state.supportSelectedTicketId)
    : null;
  if (!selected && filtered.length > 0) {
    selected = filtered[0];
    state.supportSelectedTicketId = selected.id;
  }

  el.innerHTML = `
    <!-- 4 Compact Pastel KPI Cards -->
    <div class="form-grid" style="gap:11px;margin-bottom:13px;">
      <div class="kpi-card kpi-card-row" style="cursor:pointer;background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%);border-color:#fde68a;" onclick="setSupQuickFilter('open','all')">
        <div class="kpi-ico" style="background:#f59e0b;color:#fff;">${SZ_SVG.clock}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${openCount}</div>
          <div class="kpi-label">OPEN TICKETS</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;background:linear-gradient(135deg,#f5f3ff 0%,#ede9fe 100%);border-color:#ddd6fe;" onclick="setSupQuickFilter('working','all')">
        <div class="kpi-ico" style="background:#7c3aed;color:#fff;">${SZ_SVG.chatBubble}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${inProgCount}</div>
          <div class="kpi-label">IN PROGRESS</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;background:linear-gradient(135deg,#fff1f2 0%,#fee2e2 100%);border-color:#fecaca;" onclick="setSupQuickFilter('active','high_urgent')">
        <div class="kpi-ico" style="background:#ef4444;color:#fff;">${SZ_SVG.alertTri}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${urgentHighCount}</div>
          <div class="kpi-label">HIGH / URGENT</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;background:linear-gradient(135deg,#ecfdf5 0%,#d1fae5 100%);border-color:#a7f3d0;" onclick="setSupQuickFilter('resolved','all')">
        <div class="kpi-ico" style="background:#10b981;color:#fff;">${SZ_SVG.checkCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${resolvedTodayCount}</div>
          <div class="kpi-label">RESOLVED TODAY</div>
        </div>
      </div>
    </div>

    <!-- 3-Column Split Live Helpdesk Workspace -->
    <div style="
      display:grid;
      grid-template-columns:285px minmax(0,1fr) 270px;
      gap:12px;
      height:calc(100vh - 205px);
      min-height:540px;
      align-items:stretch;
    " class="sup-split-grid">

      <!-- LEFT PANE: TICKET INBOX -->
      <div class="panel-card" style="padding:0;margin-bottom:0;display:flex;flex-direction:column;overflow:hidden;">
        <div style="padding:10px 11px;border-bottom:1px solid #eef0f6;display:flex;flex-direction:column;gap:8px;background:#fff;">
          <!-- Search -->
          <div style="display:flex;align-items:center;gap:6px;background:#f8fafc;border:1px solid #e8eaf3;border-radius:9px;padding:4px 9px;">
            <span style="color:#94a3b8;display:inline-flex;">${SZ_SVG.search}</span>
            <input
              id="supSearchInput"
              type="text"
              value="${esc(state.supportSearch || '')}"
              placeholder="Search #ID, user, subject..."
              oninput="onSupSearchInput(this.value)"
              style="border:none;outline:none;background:transparent;width:100%;font-size:11.5px;color:var(--text-dark);padding:3px 0;"
            />
            ${state.supportSearch ? `<button type="button" onclick="state.supportSearch='';renderPage()" style="border:none;background:#e2e8f0;color:#475569;width:18px;height:18px;border-radius:5px;font-size:10px;cursor:pointer;">✕</button>` : ''}
          </div>

          <!-- Status Mini Tabs -->
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${[
              { k: 'active', l: 'Active' },
              { k: 'open', l: 'Open' },
              { k: 'in_progress', l: 'Working' },
              { k: 'waiting_user', l: 'Waiting' },
              { k: 'resolved', l: 'Resolved' },
              { k: 'all', l: 'All' },
            ].map((tb) => {
              const act = (state.supportStatusFilter || 'active') === tb.k;
              return `
                <button type="button" onclick="state.supportStatusFilter='${tb.k}';renderPage()" style="
                  border:1px solid ${act ? '#7c3aed' : '#e8eaf3'};
                  background:${act ? '#7c3aed' : '#f8fafc'};
                  color:${act ? '#fff' : '#64748b'};
                  border-radius:7px;padding:3.5px 8px;font-size:10px;font-weight:800;cursor:pointer;
                ">${tb.l}</button>`;
            }).join('')}
          </div>

          <!-- Category + Priority Selects -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <select class="select-field" style="padding:5px 7px;font-size:11px;" onchange="state.supportCatFilter=this.value;renderPage()">
              <option value="all" ${state.supportCatFilter === 'all' ? 'selected' : ''}>All Categories</option>
              ${Object.entries(SUP_CATEGORIES).map(([k, v]) => `<option value="${k}" ${state.supportCatFilter === k ? 'selected' : ''}>${v.label}</option>`).join('')}
            </select>
            <select class="select-field" style="padding:5px 7px;font-size:11px;" onchange="state.supportPrioFilter=this.value;renderPage()">
              <option value="all" ${state.supportPrioFilter === 'all' ? 'selected' : ''}>All Priorities</option>
              <option value="high_urgent" ${state.supportPrioFilter === 'high_urgent' ? 'selected' : ''}>HIGH / URGENT</option>
              ${Object.entries(SUP_PRIORITIES).map(([k, v]) => `<option value="${k}" ${state.supportPrioFilter === k ? 'selected' : ''}>${v.label}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Scrollable Inbox List -->
        <div id="supInboxList" style="flex:1;overflow-y:auto;background:#fafbff;">
          ${_renderSupInboxListHtml(filtered, selected?.id)}
        </div>
      </div>

      <!-- CENTER PANE: LIVE 2-WAY CHAT + COMPOSER -->
      <div class="panel-card" style="padding:0;margin-bottom:0;display:flex;flex-direction:column;overflow:hidden;">
        ${selected ? _renderSupCenterChatHtml(selected) : _renderSupEmptyCenterHtml()}
      </div>

      <!-- RIGHT PANE: 360° PLAYER CONTEXT -->
      <div class="panel-card" style="padding:0;margin-bottom:0;display:flex;flex-direction:column;overflow:hidden;">
        ${selected ? _renderSupRightContextHtml(selected) : `
          <div style="margin:auto;text-align:center;color:#94a3b8;padding:20px;font-size:11.5px;">
            Select a ticket to inspect player wallet, linked deposit/match, and quick actions.
          </div>`}
      </div>
    </div>

    <style>
      @media (max-width: 1180px) {
        .sup-split-grid { grid-template-columns: 260px minmax(0,1fr) !important; height: auto !important; }
      }
      @media (max-width: 860px) {
        .sup-split-grid { grid-template-columns: 1fr !important; height: auto !important; }
      }
    </style>
  `;

  setTimeout(() => {
    const feed = document.getElementById('supMsgFeed');
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, 20);
}

// Typing-safe background live refresh (updates inbox & messages without clearing composer text)
function refreshSupportLivePanes() {
  const { all, filtered } = _getFilteredTickets();
  const selected = all.find((t) => t.id === state.supportSelectedTicketId) || null;
  const inboxEl = document.getElementById('supInboxList');
  if (inboxEl) inboxEl.innerHTML = _renderSupInboxListHtml(filtered, selected?.id);
  const feedEl = document.getElementById('supMsgFeed');
  if (feedEl && selected) {
    const wasAtBottom = feedEl.scrollHeight - feedEl.scrollTop - feedEl.clientHeight < 60;
    feedEl.innerHTML = _renderSupMessagesHtml(selected);
    if (wasAtBottom) feedEl.scrollTop = feedEl.scrollHeight;
  }
}

function _renderSupInboxListHtml(filtered, selectedId) {
  if (!filtered.length) {
    return `
      <div style="text-align:center;padding:42px 16px;color:#94a3b8;">
        <div style="display:inline-flex;margin-bottom:6px;">${SZ_SVG.inbox}</div>
        <div style="font-size:12px;font-weight:700;color:#64748b;">No support tickets here</div>
        <div style="font-size:10.5px;margin-top:3px;">Try switching status filter above.</div>
      </div>`;
  }

  return filtered.map((t) => {
    const isSel = t.id === selectedId;
    const autoId = getAutoId(t, state.supportTickets);
    const prof = getProfileById(t.user_id);
    const uname = (prof?.full_name || prof?.username || prof?.email || 'Player').trim();
    const cat = SUP_CATEGORIES[_normSupCategory(t.category)];
    const prio = SUP_PRIORITIES[_normSupPriority(t.priority, t.category)];
    const stKey = _normSupStatus(t.status);
    const st = SUP_STATUSES[stKey];
    const age = _fmtWaitAge(t.last_message_at || t.created_at);
    const isUnresolved = ['open', 'in_progress', 'waiting_user'].includes(stKey);
    const unread = Boolean(t.unread_admin);
    const assignee = t.assigned_to ? getProfileById(t.assigned_to) : null;

    return `
      <div
        onclick="selectSupportTicket('${t.id}')"
        style="
          padding:10px 12px;border-bottom:1px solid #eef0f6;cursor:pointer;transition:background 0.12s;
          background:${isSel ? '#f3e8ff' : unread ? '#ffffff' : '#fafbff'};
          border-left:3.5px solid ${isSel ? '#7c3aed' : unread ? '#8b5cf6' : 'transparent'};
        "
      >
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
          <div style="display:flex;align-items:center;gap:5px;">
            ${unread ? `<span style="width:7px;height:7px;border-radius:50%;background:#7c3aed;display:inline-block;"></span>` : ''}
            <span style="font-size:10px;font-weight:900;color:#6d28d9;">#${autoId}</span>
            <span style="background:${prio.bg};color:${prio.color};font-size:8.5px;font-weight:800;padding:1.5px 6px;border-radius:5px;">${prio.label}</span>
          </div>
          <span style="font-size:9.5px;font-weight:700;color:${isUnresolved && age.overdue ? '#dc2626' : '#94a3b8'};">${age.text}</span>
        </div>

        <div style="font-size:12px;font-weight:800;color:#1e1b4b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(t.subject || 'Support Request')}</div>
        <div style="font-size:10.5px;color:#64748b;font-weight:600;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(uname)}</div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px;flex-wrap:wrap;">
          <span style="background:${cat.bg};color:${cat.color};font-size:9px;font-weight:800;padding:2px 6px;border-radius:5px;">${cat.label}</span>
          <span style="background:${st.bg};color:${st.color};font-size:8.5px;font-weight:800;padding:2px 6px;border-radius:5px;">${st.label}</span>
        </div>

        ${assignee ? `<div style="font-size:9.5px;color:#7c3aed;font-weight:700;margin-top:4px;">Assigned: ${esc(assignee.full_name || assignee.email)}</div>` : ''}
      </div>`;
  }).join('');
}

function _renderSupEmptyCenterHtml() {
  return `
    <div style="margin:auto;text-align:center;color:#94a3b8;padding:34px 20px;">
      <div style="width:52px;height:52px;border-radius:15px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;">${SZ_SVG.headset}</div>
      <div style="font-size:15px;font-weight:800;color:#1e1b4b;">ScrimZone Live Helpdesk</div>
      <div style="font-size:12px;margin-top:4px;max-width:320px;line-height:1.5;">Select any ticket from the left inbox to view the 2-way chat thread, add internal staff notes, or send instant canned replies.</div>
    </div>`;
}

function _renderSupCenterChatHtml(t) {
  const autoId = getAutoId(t, state.supportTickets);
  const cat = SUP_CATEGORIES[_normSupCategory(t.category)];
  const stKey = _normSupStatus(t.status);
  const prioKey = _normSupPriority(t.priority, t.category);
  const staffList = _getAssignableStaffList();
  const canned = _getCannedReplies();
  const isNote = state.supportReplyMode === 'note';

  return `
    <!-- Ticket Top Control Bar -->
    <div style="padding:11px 14px;border-bottom:1px solid #eef0f6;background:#fff;display:flex;flex-direction:column;gap:8px;flex-shrink:0;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="background:#ede9fe;color:#6d28d9;font-size:10px;font-weight:900;padding:2px 7px;border-radius:6px;">#${autoId}</span>
            <span style="background:${cat.bg};color:${cat.color};font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:6px;">${cat.label}</span>
            ${t.rating ? `<span style="background:#fef3c7;color:#b45309;font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;">${SZ_SVG.star} ${t.rating}/5</span>` : ''}
          </div>
          <div style="font-size:14px;font-weight:900;color:#1e1b4b;margin-top:4px;line-height:1.25;">${esc(t.subject || 'Support Request')}</div>
        </div>

        <!-- Inline Controls: Status, Priority, Assignee -->
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <select class="select-field" style="width:auto;padding:5px 8px;font-size:11px;font-weight:700;" onchange="updateSupportTicketMeta('${t.id}',{status:this.value})" title="Ticket Status">
            ${Object.entries(SUP_STATUSES).map(([k, v]) => `<option value="${k}" ${stKey === k ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>

          <select class="select-field" style="width:auto;padding:5px 8px;font-size:11px;font-weight:700;" onchange="updateSupportTicketMeta('${t.id}',{priority:this.value})" title="Priority">
            ${Object.entries(SUP_PRIORITIES).map(([k, v]) => `<option value="${k}" ${prioKey === k ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>

          <select class="select-field" style="width:auto;max-width:145px;padding:5px 8px;font-size:11px;font-weight:700;" onchange="updateSupportTicketMeta('${t.id}',{assigned_to:this.value})" title="Assign Staff">
            <option value="">Unassigned</option>
            ${staffList.map((stf) => `<option value="${stf.id}" ${t.assigned_to === stf.id ? 'selected' : ''}>${esc(stf.label)}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <!-- Scrollable 2-Way Messages + Internal Notes Feed -->
    <div id="supMsgFeed" style="flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px;background:radial-gradient(circle at 20% 10%,#f8f6ff 0%,#f5f6fb 100%);">
      ${_renderSupMessagesHtml(t)}
    </div>

    <!-- Canned Replies Quick Strip -->
    <div style="padding:7px 12px;border-top:1px solid #eef0f6;background:#fafbff;display:flex;align-items:center;gap:6px;overflow-x:auto;flex-shrink:0;">
      <span style="font-size:9.5px;font-weight:900;color:#7c3aed;white-space:nowrap;display:inline-flex;align-items:center;gap:3px;">${SZ_SVG.spark} QUICK:</span>
      ${canned.map((c) => `
        <button
          type="button"
          onclick="insertCannedReply(${JSON.stringify(c.body).replace(/"/g, '&quot;')})"
          title="${esc(c.body)}"
          style="border:1px solid #ddd6fe;background:#fff;color:#5b21b6;font-size:10.5px;font-weight:700;padding:3.5px 9px;border-radius:999px;cursor:pointer;white-space:nowrap;flex-shrink:0;"
        >${esc(c.title)}</button>`).join('')}
    </div>

    <!-- Reply / Internal Note Composer -->
    <div style="padding:10px 13px 12px;border-top:1px solid #eef0f6;background:${isNote ? '#fffbeb' : '#fff'};flex-shrink:0;display:flex;flex-direction:column;gap:8px;">
      <!-- Mode Toggle: Public Reply vs Private Internal Note -->
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="display:inline-flex;background:#f1f5f9;border-radius:8px;padding:2px;">
          <button type="button" onclick="setSupReplyMode('reply')" style="border:none;border-radius:6px;padding:4px 10px;font-size:10.5px;font-weight:800;cursor:pointer;background:${!isNote ? '#7c3aed' : 'transparent'};color:${!isNote ? '#fff' : '#64748b'};">💬 Reply to Player</button>
          <button type="button" onclick="setSupReplyMode('note')" style="border:none;border-radius:6px;padding:4px 10px;font-size:10.5px;font-weight:800;cursor:pointer;background:${isNote ? '#f59e0b' : 'transparent'};color:${isNote ? '#fff' : '#64748b'};">🔒 Internal Note</button>
        </div>
        <span style="font-size:10px;color:${isNote ? '#b45309' : '#94a3b8'};font-weight:700;">
          ${isNote ? 'Private staff note — NEVER shown to player' : 'Ctrl + Enter to send'}
        </span>
      </div>

      <!-- Attachment Preview Strip (with ✕ Remove) -->
      <div id="supAttachPreviewStrip" style="display:${_pendingSupAttachFile ? 'flex' : 'none'};align-items:center;gap:9px;background:#faf7ff;border:1px solid #ddd6fe;border-radius:9px;padding:6px 10px;">
        <img id="supAttachPreviewImg" src="${_pendingSupAttachFile ? URL.createObjectURL(_pendingSupAttachFile) : ''}" alt="Preview" style="width:42px;height:30px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;" />
        <span id="supAttachFileName" style="font-size:11px;font-weight:700;color:#475569;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(_pendingSupAttachFile?.name || '')}</span>
        <button type="button" onclick="removeSupAttachment()" style="border:none;background:#fee2e2;color:#dc2626;border-radius:6px;padding:3px 8px;font-size:10.5px;font-weight:800;cursor:pointer;">✕ Remove</button>
      </div>

      <div style="display:flex;align-items:flex-end;gap:8px;">
        <input type="file" id="supAttachInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleSupAttachPick(event)" />
        <button
          type="button"
          title="Attach Screenshot / Image"
          onclick="document.getElementById('supAttachInput').click()"
          style="width:36px;height:36px;border:1px solid #e2e8f0;border-radius:9px;background:#f8fafc;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;"
        >${SZ_SVG.image}</button>

        <textarea
          id="supReplyInput"
          rows="2"
          class="textarea-field"
          placeholder="${isNote ? 'Write a private internal note for admin/staff...' : 'Type your reply to the player...'}"
          onkeydown="if(event.key==='Enter' && (event.ctrlKey || event.metaKey)){ event.preventDefault(); sendSupportReply('${t.id}', false); }"
          style="flex:1;resize:none;background:${isNote ? '#fff' : '#f8fafc'};font-size:12px;padding:8px 11px;"
        ></textarea>

        <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
          <button
            id="supSendBtn"
            type="button"
            onclick="sendSupportReply('${t.id}', false)"
            class="btn-purple btn-sm"
            style="padding:7.5px 13px;background:${isNote ? 'linear-gradient(135deg,#f59e0b,#d97706)' : ''};"
          >${isNote ? '🔒 Add Note' : `${SZ_SVG.send} Send`}</button>
          ${!isNote && stKey !== 'resolved' ? `
            <button
              id="supResolveBtn"
              type="button"
              onclick="sendSupportReply('${t.id}', true)"
              class="btn-purple btn-xs btn-green"
              style="padding:5px 10px;font-size:10.5px;"
            >✓ Send &amp; Resolve</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

function _renderSupMessagesHtml(ticket) {
  const msgs = _getTicketMessages(ticket);
  if (!msgs.length) {
    return `<div style="margin:auto;color:#94a3b8;font-size:12px;">No messages in this ticket yet.</div>`;
  }

  return msgs.map((m) => {
    const isInternal = Boolean(m.is_internal_note);
    const isStaff = ['staff', 'super_admin', 'admin'].includes(String(m.sender_role || '').toLowerCase());
    const senderProf = m.sender_id ? getProfileById(m.sender_id) : null;
    const senderName = senderProf ? (senderProf.full_name || senderProf.email) : (isStaff ? 'Support Team' : 'Player');
    const imgHtml = m.image_url
      ? `<img src="${esc(m.image_url)}" alt="Proof" onclick="openSupImageZoom('${escJs(m.image_url)}')" style="max-width:240px;max-height:150px;object-fit:cover;border-radius:8px;margin-top:6px;border:1px solid rgba(15,23,42,0.12);cursor:zoom-in;display:block;" />`
      : '';

    if (isInternal) {
      return `
        <div style="width:100%;background:#fffbeb;border:1px dashed #f59e0b;border-radius:11px;padding:9px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <span style="font-size:9.5px;font-weight:900;color:#b45309;letter-spacing:0.4px;">🔒 INTERNAL STAFF NOTE • ${esc(senderName)}</span>
            <span style="font-size:9.5px;color:#b45309;opacity:0.8;">${fmtDateTime(m.created_at)}</span>
          </div>
          <div style="font-size:12px;color:#78350f;font-weight:600;white-space:pre-wrap;word-break:break-word;">${esc(m.message)}</div>
          ${imgHtml}
        </div>`;
    }

    if (isStaff) {
      return `
        <div style="display:flex;justify-content:flex-end;">
          <div style="max-width:78%;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;border-radius:13px;border-bottom-right-radius:4px;padding:9px 13px;box-shadow:0 3px 10px rgba(124,58,237,0.22);">
            <div style="font-size:9.5px;font-weight:800;opacity:0.85;margin-bottom:3px;">${esc(senderName)} (Support)</div>
            <div style="font-size:12px;font-weight:500;line-height:1.45;white-space:pre-wrap;word-break:break-word;">${esc(m.message)}</div>
            ${imgHtml}
            <div style="font-size:9px;opacity:0.78;text-align:right;margin-top:4px;">${fmtDateTime(m.created_at)}</div>
          </div>
        </div>`;
    }

    return `
      <div style="display:flex;justify-content:flex-start;">
        <div style="max-width:78%;background:#fff;border:1px solid #e8eaf3;color:#1e1b4b;border-radius:13px;border-bottom-left-radius:4px;padding:9px 13px;box-shadow:0 2px 6px rgba(15,23,42,0.04);">
          <div style="font-size:10px;font-weight:800;color:#6d28d9;margin-bottom:3px;">${esc(senderName)}</div>
          <div style="font-size:12px;font-weight:600;line-height:1.45;white-space:pre-wrap;word-break:break-word;">${esc(m.message)}</div>
          ${imgHtml}
          <div style="font-size:9px;color:#94a3b8;margin-top:4px;">${fmtDateTime(m.created_at)}</div>
        </div>
      </div>`;
  }).join('');
}

// ==================== RIGHT PANE: 360° PLAYER CONTEXT ====================
function _renderSupRightContextHtml(ticket) {
  const u = getProfileById(ticket.user_id);
  if (!u) {
    return `<div style="padding:18px;color:#94a3b8;font-size:12px;">Player profile not found.</div>`;
  }

  const autoUserId = getAutoId(u, state.profiles);
  const uname = (u.full_name || u.username || u.email || 'Player').trim();
  const initial = (uname[0] || 'P').toUpperCase();
  const wallet = Number(u.deposited_coins) || 0;
  const bonus = Number(u.bonus_coins) || 0;
  const winnings = Number(u.winning_coins) || 0;
  const total = wallet + bonus + winnings;

  // Linked record lookup (Deposit / Withdrawal / Tournament)
  let linkedHtml = '';
  const lType = String(ticket.linked_type || '').toLowerCase();
  if (lType === 'deposit' && ticket.linked_id) {
    const dep = (state.deposits || []).find((d) => d.id === ticket.linked_id);
    if (dep) {
      const depUtr = String(dep.utr || dep.utr_number || '').trim();
      linkedHtml = `
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:9px 11px;">
          <div style="font-size:9px;font-weight:900;color:#2563eb;letter-spacing:0.4px;">LINKED DEPOSIT</div>
          <div style="font-size:13px;font-weight:900;color:#1e1b4b;margin-top:2px;">₹${Number(dep.amount) || 0} • ${esc(String(dep.status || 'pending').toUpperCase())}</div>
          ${depUtr ? `<div style="font-size:10.5px;color:#475569;font-family:monospace;margin-top:2px;">UTR: ${esc(depUtr)}</div>` : ''}
          <button type="button" class="act-pill act-enable" style="margin-top:6px;width:100%;justify-content:center;" onclick="state.depositSearch='${escJs(depUtr || u.email || '')}';navigate('deposits')">Open in Deposits →</button>
        </div>`;
    }
  } else if (lType === 'withdrawal' && ticket.linked_id) {
    const wd = (state.withdrawals || []).find((w) => w.id === ticket.linked_id);
    if (wd) {
      linkedHtml = `
        <div style="background:#ecfdf5;border:1px solid #bbf7d0;border-radius:10px;padding:9px 11px;">
          <div style="font-size:9px;font-weight:900;color:#059669;letter-spacing:0.4px;">LINKED WITHDRAWAL</div>
          <div style="font-size:13px;font-weight:900;color:#1e1b4b;margin-top:2px;">₹${Number(wd.amount) || 0} • ${esc(String(wd.status || 'pending').toUpperCase())}</div>
          ${wd.upi_id ? `<div style="font-size:10.5px;color:#475569;margin-top:2px;">UPI: ${esc(wd.upi_id)}</div>` : ''}
          <button type="button" class="act-pill act-disable" style="margin-top:6px;width:100%;justify-content:center;" onclick="navigate('withdrawals')">Open in Withdrawals →</button>
        </div>`;
    }
  } else if (lType === 'tournament' && ticket.linked_id) {
    const tr = getTourById(ticket.linked_id);
    if (tr) {
      linkedHtml = `
        <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;padding:9px 11px;">
          <div style="font-size:9px;font-weight:900;color:#7c3aed;letter-spacing:0.4px;">LINKED TOURNAMENT</div>
          <div style="font-size:12px;font-weight:900;color:#1e1b4b;margin-top:2px;">#${getAutoId(tr, state.tournaments)} ${esc(tr.title)}</div>
          <div style="font-size:10.5px;color:#64748b;margin-top:2px;">Fee ₹${tr.entry_fee || 0} • ${esc(tr.status)}</div>
          <button type="button" class="act-pill act-edit" style="margin-top:6px;width:100%;justify-content:center;" onclick="state.activePage='tournaments';openTournamentPlayers('${tr.id}')">Inspect Players →</button>
        </div>`;
    }
  }

  const recentDeps = (state.deposits || []).filter((d) => d.user_id === u.id).slice(0, 2);
  const recentTours = (state.entries || []).filter((e) => e.user_id === u.id).slice(0, 2);

  return `
    <div style="padding:12px 13px;border-bottom:1px solid #eef0f6;background:linear-gradient(135deg,#ffffff 0%,#faf7ff 100%);">
      <div style="display:flex;align-items:center;gap:10px;">
        ${u.avatar_url
          ? `<img src="${esc(u.avatar_url)}" alt="${esc(uname)}" style="width:40px;height:40px;border-radius:11px;object-fit:cover;flex-shrink:0;" />`
          : `<div style="width:40px;height:40px;border-radius:11px;background:linear-gradient(135deg,#7c3aed,#5b21b6);color:#fff;font-weight:900;font-size:15px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initial)}</div>`
        }
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span style="font-size:12.5px;font-weight:900;color:#1e1b4b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(uname)}</span>
            <span style="background:#ede9fe;color:#7c3aed;font-size:9px;font-weight:800;padding:1px 5px;border-radius:4px;">#${autoUserId}</span>
          </div>
          <div style="font-size:10px;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(u.email || '—')}</div>
          ${u.phone ? `<div style="font-size:10px;color:#64748b;">📞 ${esc(u.phone)}</div>` : ''}
          ${u.is_banned ? `<span class="status-pill status-inactive" style="margin-top:3px;font-size:8.5px;padding:1.5px 6px;">● BANNED</span>` : ''}
        </div>
      </div>
    </div>

    <div style="flex:1;overflow-y:auto;padding:11px 12px;display:flex;flex-direction:column;gap:10px;">
      <!-- Live Wallet Summary -->
      <div style="background:#f8fafc;border:1px solid #eef0f6;border-radius:11px;padding:10px 11px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
          <span style="font-size:9.5px;font-weight:900;color:#64748b;letter-spacing:0.4px;">WALLET BALANCE</span>
          <strong style="font-size:13px;color:#1e1b4b;">₹${total.toLocaleString('en-IN')}</strong>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;text-align:center;">
          <div style="background:#ecfdf5;border-radius:7px;padding:5px 3px;">
            <div style="font-size:8.5px;font-weight:800;color:#059669;">WALLET</div>
            <div style="font-size:11px;font-weight:900;color:#065f46;">₹${wallet}</div>
          </div>
          <div style="background:#f5f3ff;border-radius:7px;padding:5px 3px;">
            <div style="font-size:8.5px;font-weight:800;color:#7c3aed;">BONUS</div>
            <div style="font-size:11px;font-weight:900;color:#4c1d95;">₹${bonus}</div>
          </div>
          <div style="background:#ecfeff;border-radius:7px;padding:5px 3px;">
            <div style="font-size:8.5px;font-weight:800;color:#0891b2;">WIN</div>
            <div style="font-size:11px;font-weight:900;color:#155e75;">₹${winnings}</div>
          </div>
        </div>
      </div>

      <!-- Linked Record (if attached by player) -->
      ${linkedHtml}

      <!-- Quick Admin Shortcuts -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <button type="button" class="act-pill act-edit" style="justify-content:center;padding:7px 6px;" onclick="jumpToUserProfile('${u.id}','tournaments')">${SZ_SVG.userSingle} Profile</button>
        ${can('users_adjust_wallet') && typeof openAdjustBalanceModal === 'function'
          ? `<button type="button" class="act-pill act-disable" style="justify-content:center;padding:7px 6px;" onclick="openAdjustBalanceModal('${u.id}','wallet')">${SZ_SVG.wallet} Adjust</button>`
          : `<button type="button" class="act-pill act-enable" style="justify-content:center;padding:7px 6px;" onclick="jumpToUserProfile('${u.id}','deposits')">Deposits</button>`
        }
      </div>

      <!-- Recent Deposits Snapshot -->
      <div>
        <div style="font-size:9.5px;font-weight:900;color:#94a3b8;letter-spacing:0.45px;margin-bottom:5px;">RECENT DEPOSITS</div>
        ${recentDeps.length === 0
          ? `<div style="font-size:11px;color:#94a3b8;">No deposits yet.</div>`
          : recentDeps.map((d) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:8px;background:#f8fafc;border:1px solid #eef0f6;margin-bottom:5px;font-size:11px;">
                <div>
                  <strong style="color:#1e1b4b;">₹${Number(d.amount) || 0}</strong>
                  ${(d.utr || d.utr_number) ? `<div style="font-size:9.5px;color:#64748b;font-family:monospace;">#${esc(d.utr || d.utr_number)}</div>` : ''}
                </div>
                <span class="kpi-badge ${['approved','completed'].includes(String(d.status).toLowerCase()) ? 'b-green' : String(d.status).toLowerCase() === 'rejected' ? 'b-red' : 'b-amber'}">${esc(d.status || 'pending')}</span>
              </div>`).join('')
        }
      </div>

      <!-- Recent Matches Snapshot -->
      <div>
        <div style="font-size:9.5px;font-weight:900;color:#94a3b8;letter-spacing:0.45px;margin-bottom:5px;">RECENT MATCHES</div>
        ${recentTours.length === 0
          ? `<div style="font-size:11px;color:#94a3b8;">No matches joined yet.</div>`
          : recentTours.map((e) => {
              const tr = getTourById(e.tournament_id);
              return `
                <div style="padding:6px 8px;border-radius:8px;background:#f8fafc;border:1px solid #eef0f6;margin-bottom:5px;font-size:11px;">
                  <div style="font-weight:800;color:#1e1b4b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(tr?.title || 'Tournament')}</div>
                  <div style="font-size:9.5px;color:#64748b;margin-top:1px;">${esc(e.in_game_name || 'Player')} • Paid ₹${Number(e.entry_fee_paid) || 0}</div>
                </div>`;
            }).join('')
        }
      </div>
    </div>
  `;
}

// ==================== INTERACTIONS & ACTIONS ====================
function setSupQuickFilter(status, prio) {
  state.supportStatusFilter = status;
  state.supportPrioFilter = prio;
  renderPage();
}

function onSupSearchInput(val) {
  state.supportSearch = val;
  const { filtered } = _getFilteredTickets();
  const inbox = document.getElementById('supInboxList');
  if (inbox) inbox.innerHTML = _renderSupInboxListHtml(filtered, state.supportSelectedTicketId);
}

async function selectSupportTicket(ticketId) {
  state.supportSelectedTicketId = ticketId;
  _pendingSupAttachFile = null;
  const t = (state.supportTickets || []).find((x) => x.id === ticketId);
  if (t && t.unread_admin) {
    t.unread_admin = false;
    sb.rpc('admin_update_support_ticket', {
      p_ticket_id: ticketId,
      p_mark_read: true,
    }).then(() => renderSidebar());
  }
  renderPage();
}

function setSupReplyMode(mode) {
  state.supportReplyMode = mode;
  const prevText = document.getElementById('supReplyInput')?.value || '';
  renderPage();
  setTimeout(() => {
    const el = document.getElementById('supReplyInput');
    if (el) { el.value = prevText; el.focus(); }
  }, 20);
}

function insertCannedReply(bodyText) {
  if (state.supportReplyMode === 'note') {
    state.supportReplyMode = 'reply';
    renderPage();
  }
  setTimeout(() => {
    const el = document.getElementById('supReplyInput');
    if (el) {
      el.value = bodyText;
      el.focus();
    }
  }, 15);
}

function handleSupAttachPick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) return showToast('Select a valid image (JPG, PNG, GIF, WEBP).', 'err');
  if (file.size > 5 * 1024 * 1024) return showToast('Image size must be under 5 MB.', 'err');

  _pendingSupAttachFile = file;
  document.getElementById('supAttachPreviewImg').src = URL.createObjectURL(file);
  document.getElementById('supAttachFileName').textContent = file.name;
  document.getElementById('supAttachPreviewStrip').style.display = 'flex';
}

function removeSupAttachment() {
  _pendingSupAttachFile = null;
  const fi = document.getElementById('supAttachInput');
  if (fi) fi.value = '';
  const strip = document.getElementById('supAttachPreviewStrip');
  if (strip) strip.style.display = 'none';
}

function openSupImageZoom(url) {
  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <span style="font-size:13px;font-weight:900;color:#1e1b4b;">Attached Screenshot</span>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>
    <div class="modal-body" style="padding:14px;background:#f8fafc;align-items:center;">
      <img src="${esc(url)}" alt="Proof" style="max-width:100%;max-height:68vh;border-radius:10px;border:1px solid #e2e8f0;display:block;background:#fff;" />
      <a href="${esc(url)}" target="_blank" rel="noopener" class="btn-purple btn-sm btn-outline" style="text-decoration:none;">↗ Open Full Size</a>
    </div>
  `);
}

async function sendSupportReply(ticketId, resolveAfter = false) {
  if (!can('support_manage')) return showToast('Permission denied.', 'err');
  if (_supSendBusy) return;
  const inp = document.getElementById('supReplyInput');
  const msg = (inp?.value || '').trim();
  const isNote = state.supportReplyMode === 'note';

  if (!msg && !_pendingSupAttachFile) {
    return showToast(isNote ? 'Type an internal note first.' : 'Type a reply or attach an image.', 'err');
  }

  _supSendBusy = true;
  const btn = document.getElementById('supSendBtn');
  if (btn) { btn.disabled = true; btn.textContent = _pendingSupAttachFile ? 'Uploading...' : 'Sending...'; }

  try {
    let imageUrl = '';
    if (_pendingSupAttachFile) {
      imageUrl = await uploadMediaImage(_pendingSupAttachFile, 'support');
    }

    const newStatus = isNote ? null : (resolveAfter ? 'resolved' : 'waiting_user');

    const { error } = await sb.rpc('admin_reply_support_ticket', {
      p_ticket_id: ticketId,
      p_message: msg,
      p_image_url: imageUrl,
      p_is_internal: isNote,
      p_new_status: newStatus,
    });
    if (error) {
      if (/admin_reply_support_ticket/i.test(error.message || '')) {
        throw new Error('Run the 1-time Support Helpdesk SQL in Supabase first.');
      }
      throw error;
    }

    if (inp) inp.value = '';
    _pendingSupAttachFile = null;
    showToast(isNote ? 'Internal staff note saved!' : (resolveAfter ? 'Reply sent & ticket marked Resolved!' : 'Reply sent to player!'));
    logActivity('support', `${isNote ? 'Added internal note' : 'Replied'} on ticket ${ticketId}`, 'Support Tickets');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to send reply.', 'err');
  } finally {
    _supSendBusy = false;
    renderPage();
  }
}

async function updateSupportTicketMeta(ticketId, patch) {
  if (!can('support_manage')) return showToast('Permission denied.', 'err');
  try {
    const params = { p_ticket_id: ticketId };
    if (patch.status !== undefined) params.p_status = patch.status;
    if (patch.priority !== undefined) params.p_priority = patch.priority;
    if (patch.assigned_to !== undefined) {
      if (patch.assigned_to === '') params.p_clear_assignee = true;
      else params.p_assigned_to = patch.assigned_to;
    }

    const { error } = await sb.rpc('admin_update_support_ticket', params);
    if (error) {
      if (/admin_update_support_ticket/i.test(error.message || '')) {
        throw new Error('Run the 1-time Support Helpdesk SQL in Supabase first.');
      }
      throw error;
    }

    const t = (state.supportTickets || []).find((x) => x.id === ticketId);
    if (t) {
      if (patch.status) t.status = patch.status;
      if (patch.priority) t.priority = patch.priority;
      if (patch.assigned_to !== undefined) t.assigned_to = patch.assigned_to || null;
    }
    showToast('Ticket updated!');
    logActivity('support', `Updated support ticket ${ticketId}`, 'Support Tickets');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to update ticket.', 'err');
  }
}

// ==================== CANNED REPLIES MANAGER MODAL ====================
function openCannedRepliesManager(editId = null) {
  const list = state.supportCannedReplies || [];
  const ed = editId ? list.find((c) => c.id === editId) : null;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.spark}</span>
        <span style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Canned Replies (Quick Templates)</span>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="background:#f8fafc;border:1px solid #eef0f6;border-radius:11px;padding:12px;display:flex;flex-direction:column;gap:9px;">
        <div class="form-grid-2" style="margin-bottom:0;gap:8px;">
          <div>
            <label class="field-label">SHORT TITLE</label>
            <input id="crTitle" class="input-field" value="${esc(ed?.title || '')}" placeholder="e.g. UTR Verified" />
          </div>
          <div>
            <label class="field-label">CATEGORY</label>
            <select id="crCat" class="select-field">
              ${Object.entries(SUP_CATEGORIES).map(([k, v]) => `<option value="${k}" ${(ed?.category || 'general') === k ? 'selected' : ''}>${v.label}</option>`).join('')}
            </select>
          </div>
        </div>
        <div>
          <label class="field-label">REPLY MESSAGE</label>
          <textarea id="crBody" rows="2" class="textarea-field" placeholder="Type reusable reply text...">${esc(ed?.body || '')}</textarea>
        </div>
        <div style="display:flex;gap:7px;">
          <button id="saveCrBtn" type="button" class="btn-purple btn-sm" onclick="saveCannedReply('${ed?.id || ''}')">${ed ? '✓ Update Template' : '+ Save Template'}</button>
          ${ed ? `<button type="button" class="act-pill" style="background:#f1f5f9;color:#475569;" onclick="openCannedRepliesManager(null)">Cancel Edit</button>` : ''}
        </div>
      </div>

      <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;">
        ${list.length === 0
          ? `<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:14px;">Using built-in templates. Run Support SQL or add your own above.</div>`
          : list.map((c) => `
              <div style="padding:9px 11px;border-radius:9px;border:1px solid #eef0f6;background:#fff;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                <div style="min-width:0;">
                  <div style="font-size:12px;font-weight:800;color:#1e1b4b;">${esc(c.title)}</div>
                  <div style="font-size:11px;color:#64748b;margin-top:2px;line-height:1.35;">${esc(c.body)}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button type="button" class="act-pill act-edit" onclick="openCannedRepliesManager('${c.id}')">${SZ_SVG.edit}</button>
                  <button type="button" class="act-pill act-delete" onclick="deleteCannedReply('${c.id}')">${SZ_SVG.trash}</button>
                </div>
              </div>`).join('')
        }
      </div>
    </div>
  `);
}

async function saveCannedReply(id) {
  if (!can('support_manage')) return showToast('Permission denied.', 'err');
  const title = (document.getElementById('crTitle')?.value || '').trim();
  const category = document.getElementById('crCat')?.value || 'general';
  const body = (document.getElementById('crBody')?.value || '').trim();
  if (!title || !body) return showToast('Enter both title and reply message.', 'err');

  const btn = document.getElementById('saveCrBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    const { error } = await sb.rpc('admin_save_canned_reply', {
      p_id: id || null,
      p_title: title,
      p_category: category,
      p_body: body,
    });
    if (error) throw error;
    showToast('Canned reply saved!');
    await syncAllData(false);
    openCannedRepliesManager(null);
  } catch (err) {
    showToast(err.message || 'Failed to save template.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = id ? '✓ Update Template' : '+ Save Template'; }
  }
}

async function deleteCannedReply(id) {
  if (!can('support_manage')) return showToast('Permission denied.', 'err');
  if (!confirm('Delete this canned reply template?')) return;
  try {
    const { error } = await sb.rpc('admin_delete_canned_reply', { p_id: id });
    if (error) throw error;
    showToast('Template deleted.');
    await syncAllData(false);
    openCannedRepliesManager(null);
  } catch (err) {
    showToast(err.message || 'Failed to delete template.', 'err');
  }
}
