// ============================================================================
// SCRIMZONE ADMIN MODULE — DEPOSITS (EXACT REFERENCE + FRAUD PROTECTION)
// Features: 3 Compact KPIs, All/Manual/ZapUPI + Pending/Rejected/Completed
// Dual Filter Rows, Fast Live Search, Duplicate UTR Fraud Warning,
// 1-Click Copy UTR, Proof Screenshot Viewer, User Profile Shortcut,
// Atomic Approve RPC + Reject Reason Preset Modal
// ============================================================================

let _depositActionBusy = new Set();

function _normalizeDepositStatus(st) {
  const s = String(st || 'pending').toLowerCase().trim();
  if (['approved', 'completed', 'paid', 'success'].includes(s)) return 'completed';
  if (['rejected', 'failed', 'cancelled', 'declined'].includes(s)) return 'rejected';
  return 'pending';
}

function _normalizeDepositMethod(d) {
  const raw = String(d?.payment_method || d?.method || d?.gateway || '').toLowerCase().trim();
  if (raw.includes('zap') || raw.includes('auto') || raw.includes('gateway')) return 'zapupi';
  const txn = String(d?.transaction_id || d?.reference_id || '').toUpperCase();
  if (txn.startsWith('ZAP')) return 'zapupi';
  return 'manual';
}

function _getDepositUtr(d) {
  return String(d?.utr || d?.utr_number || '').trim();
}

function _getDepositTxnId(d) {
  const explicit = String(d?.transaction_id || d?.reference_id || '').trim();
  if (explicit) return explicit.toUpperCase();
  const prefix = _normalizeDepositMethod(d) === 'zapupi' ? 'ZAP' : 'DEP';
  const compact = String(d?.id || '').replace(/-/g, '').slice(0, 12).toUpperCase();
  return `${prefix}${compact}`;
}

function _fmtDepositMoney(val) {
  const n = Number(val) || 0;
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function _fmtDepositDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const datePart = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${datePart}, ${timePart}`;
}

function _buildDuplicateUtrMap(allDeposits) {
  const counts = {};
  (allDeposits || []).forEach((d) => {
    const u = _getDepositUtr(d).toLowerCase();
    if (!u || u.length < 4) return;
    counts[u] = (counts[u] || 0) + 1;
  });
  return counts;
}

function _getFilteredDeposits() {
  const all = state.deposits || [];
  const mFilter = state.depositMethodFilter || 'all';
  const sFilter = state.depositFilter || 'pending';
  const q = (state.depositSearch || '').trim().toLowerCase();

  const methodScoped = all.filter((d) => {
    if (mFilter === 'all') return true;
    return _normalizeDepositMethod(d) === mFilter;
  });

  const filtered = methodScoped.filter((d) => {
    if (_normalizeDepositStatus(d.status) !== sFilter) return false;
    if (!q) return true;
    const prof = getProfileById(d.user_id);
    const uname = (prof?.full_name || prof?.username || '').toLowerCase();
    const uemail = (prof?.email || '').toLowerCase();
    const utr = _getDepositUtr(d).toLowerCase();
    const txn = _getDepositTxnId(d).toLowerCase();
    const amt = String(d.amount ?? '');
    return `${uname} ${uemail} ${utr} ${txn} ${amt}`.includes(q);
  });

  return { all, methodScoped, filtered };
}

// ==================== MAIN DEPOSITS PAGE ====================
function renderDepositsPage(el) {
  document.getElementById('topIcon').innerHTML = SZ_SVG.wallet;
  document.getElementById('topTitle').textContent = 'DEPOSITS';
  document.getElementById('topSub').textContent = 'MANAGE DEPOSIT REQUESTS';

  const { all, methodScoped, filtered } = _getFilteredDeposits();

  // Global KPI counts
  const pendingAll = all.filter((d) => _normalizeDepositStatus(d.status) === 'pending').length;
  const completedRows = all.filter((d) => _normalizeDepositStatus(d.status) === 'completed');
  const completedAll = completedRows.length;
  const rejectedAll = all.filter((d) => _normalizeDepositStatus(d.status) === 'rejected').length;
  const totalApprovedAmt = completedRows.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  // Method row counts
  const manualAll = all.filter((d) => _normalizeDepositMethod(d) === 'manual').length;
  const zapAll = all.filter((d) => _normalizeDepositMethod(d) === 'zapupi').length;

  // Status row counts (scoped by selected method)
  const pendingScoped = methodScoped.filter((d) => _normalizeDepositStatus(d.status) === 'pending').length;
  const rejectedScoped = methodScoped.filter((d) => _normalizeDepositStatus(d.status) === 'rejected').length;
  const completedScoped = methodScoped.filter((d) => _normalizeDepositStatus(d.status) === 'completed').length;

  const mFilter = state.depositMethodFilter || 'all';
  const sFilter = state.depositFilter || 'pending';
  const dupMap = _buildDuplicateUtrMap(all);

  el.innerHTML = `
    <!-- 3 Compact KPI Cards (Exact Reference Layout) -->
    <div class="form-grid-3">
      <div class="kpi-card kpi-card-row" style="cursor:pointer;" onclick="setDepositStatusFilter('pending')">
        <div class="kpi-ico" style="background:#fef3c7;color:#d97706;">${SZ_SVG.clock}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${pendingAll}</div>
          <div class="kpi-label">PENDING</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;" onclick="setDepositStatusFilter('completed')">
        <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">${SZ_SVG.checkCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${completedAll}</div>
          <div class="kpi-label">COMPLETED</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;" onclick="setDepositStatusFilter('rejected')">
        <div class="kpi-ico" style="background:#fef2f2;color:#dc2626;">${SZ_SVG.xCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${rejectedAll}</div>
          <div class="kpi-label">REJECTED</div>
        </div>
      </div>
    </div>

    <!-- Section Title -->
    <div class="panel-head" style="margin-bottom:10px;">
      <div class="section-heading">Deposit Requests</div>
      <span style="font-size:11px;font-weight:800;color:#059669;background:#ecfdf5;border:1px solid #bbf7d0;padding:4px 10px;border-radius:999px;">
        Total Approved: ${_fmtDepositMoney(totalApprovedAmt)}
      </span>
    </div>

    <!-- Main Deposit Card -->
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <!-- Dual Filter Rows + Compact Search -->
      <div style="padding:14px 16px 12px;border-bottom:1px solid #eef0f6;display:flex;flex-direction:column;gap:10px;background:#fff;">
        <!-- Row 1: Payment Method Tabs + Search -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${_renderMethodPill('all', SZ_SVG.layers, `All (${all.length})`, mFilter === 'all')}
            ${_renderMethodPill('manual', SZ_SVG.handPay, `Manual (${manualAll})`, mFilter === 'manual')}
            ${_renderMethodPill('zapupi', SZ_SVG.bolt, `ZapUPI (${zapAll})`, mFilter === 'zapupi')}
          </div>

          <div style="display:flex;align-items:center;gap:7px;background:#f8fafc;border:1px solid #e8eaf3;border-radius:9px;padding:4px 10px;min-width:220px;max-width:300px;flex:1;">
            <span style="color:#94a3b8;display:inline-flex;">${SZ_SVG.search}</span>
            <input
              id="depositSearchInput"
              type="text"
              value="${esc(state.depositSearch || '')}"
              placeholder="Search user, email, UTR, TXN..."
              oninput="onDepositSearchInput(this.value)"
              style="border:none;outline:none;background:transparent;width:100%;font-size:12px;color:var(--text-dark);padding:3px 0;"
            />
            ${state.depositSearch ? `<button type="button" onclick="clearDepositSearch()" style="border:none;background:#e2e8f0;color:#475569;width:19px;height:19px;border-radius:5px;font-size:10px;cursor:pointer;">✕</button>` : ''}
          </div>
        </div>

        <!-- Row 2: Status Filter Pills (Pending / Rejected / Completed) -->
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${_renderStatusPill('pending', `Pending (${pendingScoped})`, sFilter === 'pending')}
          ${_renderStatusPill('rejected', `Rejected (${rejectedScoped})`, sFilter === 'rejected')}
          ${_renderStatusPill('completed', `Completed (${completedScoped})`, sFilter === 'completed')}
        </div>
      </div>

      <!-- Table or Empty State -->
      <div id="depositsTableWrap">
        ${_renderDepositsTableOrEmptyHtml(filtered, sFilter, dupMap)}
      </div>
    </div>
  `;
}

function _renderMethodPill(key, iconHtml, label, active) {
  return `
    <button
      type="button"
      onclick="setDepositMethodFilter('${key}')"
      style="
        display:inline-flex;align-items:center;gap:6px;padding:6.5px 13px;border-radius:9px;
        font-size:11.5px;font-weight:700;cursor:pointer;border:none;transition:all 0.14s;
        background:${active ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : 'transparent'};
        color:${active ? '#fff' : '#475569'};
        box-shadow:${active ? '0 4px 10px rgba(124,58,237,0.28)' : 'none'};
      "
    >
      <span style="display:inline-flex;opacity:${active ? '1' : '0.7'};">${iconHtml}</span>
      <span>${label}</span>
    </button>`;
}

function _renderStatusPill(key, label, active) {
  return `
    <button
      type="button"
      onclick="setDepositStatusFilter('${key}')"
      style="
        padding:6px 14px;border-radius:9px;font-size:11.5px;font-weight:700;cursor:pointer;transition:all 0.14s;
        border:1px solid ${active ? '#c4b5fd' : 'transparent'};
        background:${active ? '#ede9fe' : 'transparent'};
        color:${active ? '#6d28d9' : '#64748b'};
      "
    >${label}</button>`;
}

function _renderDepositsTableOrEmptyHtml(rows, sFilter, dupMap) {
  if (!rows.length) {
    const emptyMsg = state.depositSearch
      ? 'No matching deposits found'
      : `No ${sFilter} deposits`;
    return `
      <div style="text-align:center;padding:54px 20px;color:#64748b;">
        <div style="display:inline-flex;align-items:center;justify-content:center;color:#475569;margin-bottom:8px;">${SZ_SVG.inbox}</div>
        <div style="font-size:12.5px;font-weight:700;color:#64748b;">${emptyMsg}</div>
      </div>`;
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">USER</th>
            <th>AMOUNT</th>
            <th>TRANSACTION</th>
            <th>DATE</th>
            <th style="padding-right:18px;">ACTION</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((d) => {
            const prof = getProfileById(d.user_id);
            const uname = (prof?.full_name || prof?.username || (prof?.email ? prof.email.split('@')[0] : '') || 'Player').trim();
            const uemail = prof?.email || '—';
            const initial = (uname[0] || 'U').toUpperCase();
            const method = _normalizeDepositMethod(d);
            const methodLabel = method === 'zapupi' ? 'ZAPUPI' : 'MANUAL';
            const utr = _getDepositUtr(d);
            const isDupUtr = Boolean(utr && (dupMap[utr.toLowerCase()] || 0) > 1);
            const txnId = _getDepositTxnId(d);
            const normStatus = _normalizeDepositStatus(d.status);
            const proofUrl = d.proof_url || d.screenshot_url || '';
            const busy = _depositActionBusy.has(d.id);

            const avatarHtml = prof?.avatar_url
              ? `<img src="${esc(prof.avatar_url)}" alt="${esc(uname)}" style="width:34px;height:34px;border-radius:10px;object-fit:cover;flex-shrink:0;display:block;" />`
              : `<div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#8b5cf6,#6366f1);color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initial)}</div>`;

            const statusBadge = normStatus === 'completed'
              ? `<span style="display:inline-block;margin-top:4px;background:#ecfdf5;color:#059669;font-size:9px;font-weight:800;padding:2.5px 8px;border-radius:6px;letter-spacing:0.4px;">COMPLETED</span>`
              : normStatus === 'rejected'
                ? `<span style="display:inline-block;margin-top:4px;background:#fef2f2;color:#dc2626;font-size:9px;font-weight:800;padding:2.5px 8px;border-radius:6px;letter-spacing:0.4px;">REJECTED</span>`
                : `<span style="display:inline-block;margin-top:4px;background:#fffbeb;color:#d97706;font-size:9px;font-weight:800;padding:2.5px 8px;border-radius:6px;letter-spacing:0.4px;">PENDING</span>`;

            return `
              <tr style="${isDupUtr && normStatus === 'pending' ? 'background:#fff8f8;' : ''}">
                <!-- USER -->
                <td style="padding:12px 12px 12px 18px;">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <div onclick="jumpToUserProfile('${d.user_id}','deposits')" style="cursor:pointer;" title="View User Profile">${avatarHtml}</div>
                    <div style="min-width:0;">
                      <button
                        type="button"
                        onclick="jumpToUserProfile('${d.user_id}','deposits')"
                        title="Open ${esc(uname)}'s User Profile"
                        style="border:none;background:none;padding:0;cursor:pointer;font-size:12px;font-weight:800;color:#1e1b4b;text-align:left;"
                        onmouseover="this.style.color='#7c3aed';this.style.textDecoration='underline'"
                        onmouseout="this.style.color='#1e1b4b';this.style.textDecoration='none'"
                      >${esc(uname)}</button>
                      <div style="font-size:10.5px;color:#94a3b8;font-weight:500;">${esc(uemail)}</div>
                      <span style="display:inline-block;margin-top:3px;background:${method === 'zapupi' ? '#f3e8ff' : '#eff6ff'};color:${method === 'zapupi' ? '#7c3aed' : '#2563eb'};font-size:8.5px;font-weight:800;padding:1.5px 6px;border-radius:5px;letter-spacing:0.35px;">${methodLabel}</span>
                    </div>
                  </div>
                </td>

                <!-- AMOUNT + UTR + DUPLICATE CHECK -->
                <td>
                  <div style="font-size:12.5px;font-weight:900;color:#059669;">${_fmtDepositMoney(d.amount)}</div>
                  <div style="font-size:9px;font-weight:800;color:#94a3b8;letter-spacing:0.35px;margin-top:1px;">${methodLabel}</div>
                  ${utr ? `
                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:4px;">
                      <button
                        type="button"
                        onclick="copyDepositUtr('${escJs(utr)}')"
                        title="Click to copy UTR"
                        style="border:none;background:#f3e8ff;color:#7c3aed;font-size:10px;font-weight:800;padding:2px 7px;border-radius:6px;cursor:pointer;font-family:monospace;display:inline-flex;align-items:center;gap:4px;"
                      ># ${esc(utr)}</button>
                    </div>` : ''}
                  ${isDupUtr ? `
                    <div style="display:inline-flex;align-items:center;gap:4px;margin-top:4px;background:#fee2e2;color:#dc2626;font-size:9px;font-weight:800;padding:2px 7px;border-radius:6px;">
                      ${SZ_SVG.alertTri} DUPLICATE UTR
                    </div>` : ''}
                  ${proofUrl ? `
                    <div style="display:inline-flex;align-items:center;gap:4px;margin-top:4px;background:#ecfdf5;color:#059669;font-size:9px;font-weight:800;padding:2px 7px;border-radius:6px;">
                      📸 SCREENSHOT ATTACHED
                    </div>` : ''}
                </td>

                <!-- TRANSACTION -->
                <td>
                  <div style="font-family:monospace;font-size:11px;font-weight:700;color:#334155;letter-spacing:0.2px;">${esc(txnId)}</div>
                  ${d.admin_note ? `<div style="font-size:10px;color:${normStatus === 'rejected' ? '#dc2626' : '#64748b'};font-weight:600;margin-top:3px;max-width:220px;">Note: ${esc(d.admin_note)}</div>` : ''}
                </td>

                <!-- DATE + STATUS -->
                <td style="white-space:nowrap;">
                  <div style="font-size:11px;color:#64748b;font-weight:600;">${_fmtDepositDate(d.created_at)}</div>
                  <div>${statusBadge}</div>
                </td>

                <!-- ACTION -->
                <td style="padding-right:18px;white-space:nowrap;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    ${normStatus === 'pending' && can('deposits_manage') ? `
                      <button
                        type="button"
                        ${busy ? 'disabled' : ''}
                        onclick="approveDepositRequest('${d.id}')"
                        style="
                          border:none;border-radius:8px;padding:6px 11px;font-size:11px;font-weight:800;cursor:pointer;
                          background:linear-gradient(135deg,#10b981,#059669);color:#fff;
                          box-shadow:0 3px 8px rgba(16,185,129,0.24);opacity:${busy ? '0.6' : '1'};
                        "
                      >✓ Approve</button>
                      <button
                        type="button"
                        ${busy ? 'disabled' : ''}
                        onclick="openRejectDepositModal('${d.id}')"
                        class="act-pill act-delete"
                        style="padding:6px 11px;"
                      >✕ Reject</button>
                    ` : ''}
                    ${proofUrl ? `
                      <button
                        type="button"
                        onclick="openDepositReviewModal('${d.id}')"
                        class="act-pill act-edit"
                        style="padding:6px 10px;"
                      >${SZ_SVG.image} Review &amp; Proof</button>
                    ` : `
                      <button
                        type="button"
                        onclick="openDepositReviewModal('${d.id}')"
                        class="act-pill"
                        style="padding:6px 10px;background:#f8fafc;border:1px solid #e2e8f0;color:#475569;"
                      >🔍 Inspect</button>
                    `}
                  </div>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ==================== FILTER & SEARCH HANDLERS ====================
function setDepositMethodFilter(method) {
  state.depositMethodFilter = method;
  renderPage();
}

function setDepositStatusFilter(st) {
  state.depositFilter = st;
  renderPage();
}

function onDepositSearchInput(val) {
  state.depositSearch = val;
  const { all, filtered } = _getFilteredDeposits();
  const wrap = document.getElementById('depositsTableWrap');
  if (wrap) {
    wrap.innerHTML = _renderDepositsTableOrEmptyHtml(filtered, state.depositFilter || 'pending', _buildDuplicateUtrMap(all));
  }
}

function clearDepositSearch() {
  state.depositSearch = '';
  renderPage();
  setTimeout(() => document.getElementById('depositSearchInput')?.focus(), 20);
}

function copyDepositUtr(utr) {
  if (!utr) return;
  navigator.clipboard.writeText(utr).then(() => showToast(`Copied UTR: ${utr}`));
}

// ==================== SIDE-BY-SIDE DEPOSIT REVIEW & PROOF VIEWER ====================
function openDepositReviewModal(depositId) {
  const d = (state.deposits || []).find((x) => x.id === depositId);
  if (!d) return;
  const prof = getProfileById(d.user_id);
  const uname = (prof?.full_name || prof?.username || (prof?.email ? prof.email.split('@')[0] : '') || 'Player').trim();
  const uemail = prof?.email || '—';
  const utr = _getDepositUtr(d);
  const txnId = _getDepositTxnId(d);
  const proofUrl = d.proof_url || d.screenshot_url || '';
  const normStatus = _normalizeDepositStatus(d.status);
  const dupCount = utr ? (state.deposits || []).filter((x) => _getDepositUtr(x).toLowerCase() === utr.toLowerCase()).length : 0;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div>
        <div style="font-size:14px;font-weight:900;color:#1e1b4b;">Deposit Review — ${esc(uname)}</div>
        <div style="font-size:11px;color:#64748b;font-weight:600;">${esc(_fmtDepositMoney(d.amount))} • ${esc(txnId)} • ${_fmtDepositDate(d.created_at)}</div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>
    <div class="modal-body" style="padding:16px;background:#f8fafc;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;align-items:start;">
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;text-align:center;">
        <div style="font-size:10px;font-weight:800;color:#64748b;letter-spacing:0.4px;margin-bottom:8px;text-align:left;">PAYMENT PROOF SCREENSHOT</div>
        ${proofUrl
          ? `<img src="${esc(proofUrl)}" alt="Payment Proof" style="max-width:100%;max-height:52vh;border-radius:10px;border:1px solid #e2e8f0;display:block;margin:0 auto;" />
             <a href="${esc(proofUrl)}" target="_blank" rel="noopener" class="btn-purple btn-sm btn-outline" style="text-decoration:none;margin-top:10px;display:inline-flex;">↗ Open Full Image</a>`
          : `<div style="padding:36px 14px;color:#94a3b8;font-size:12px;font-weight:600;border:1px dashed #cbd5e1;border-radius:10px;background:#f8fafc;">No screenshot attached (UTR-only deposit)</div>`}
      </div>

      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:10px;font-weight:800;color:#64748b;letter-spacing:0.4px;">VERIFICATION DETAILS</div>
        <div>
          <div style="font-size:12px;font-weight:800;color:#1e1b4b;">${esc(uname)}</div>
          <div style="font-size:11px;color:#64748b;">${esc(uemail)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;background:#ecfdf5;border:1px solid #bbf7d0;">
          <span style="font-size:11px;font-weight:700;color:#065f46;">Deposit Amount</span>
          <strong style="font-size:15px;font-weight:900;color:#059669;">${_fmtDepositMoney(d.amount)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;">
          <span style="font-size:11px;font-weight:700;color:#475569;">UTR / Ref</span>
          ${utr
            ? `<button type="button" onclick="copyDepositUtr('${escJs(utr)}')" style="border:none;background:#f3e8ff;color:#7c3aed;font-size:11.5px;font-weight:800;padding:3px 9px;border-radius:6px;cursor:pointer;font-family:monospace;">📋 ${esc(utr)}</button>`
            : `<span style="font-size:11px;color:#94a3b8;">—</span>`}
        </div>
        ${dupCount > 1 ? `
          <div style="display:flex;align-items:center;gap:6px;background:#fee2e2;color:#dc2626;font-size:11px;font-weight:800;padding:8px 10px;border-radius:8px;">
            ${SZ_SVG.alertTri} WARNING: Duplicate UTR appears ${dupCount} times!
          </div>` : ''}
        ${d.admin_note ? `<div style="font-size:11px;color:#64748b;"><strong>Note:</strong> ${esc(d.admin_note)}</div>` : ''}
        ${normStatus === 'pending' && can('deposits_manage') ? `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;">
            <button type="button" onclick="closeModal();approveDepositRequest('${d.id}')" style="border:none;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;background:linear-gradient(135deg,#10b981,#059669);color:#fff;">✓ Approve</button>
            <button type="button" onclick="closeModal();openRejectDepositModal('${d.id}')" style="border:1px solid #fecaca;border-radius:9px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;background:#fff5f5;color:#dc2626;">✕ Reject</button>
          </div>` : `
          <div style="font-size:11px;font-weight:800;color:${normStatus === 'completed' ? '#059669' : '#dc2626'};padding-top:4px;">Status: ${normStatus.toUpperCase()}</div>`}
      </div>
    </div>
  `);
}

function openDepositProofModal(url, uname, amtText, utr) {
  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div>
        <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Payment Proof — ${esc(uname)}</div>
        <div style="font-size:11px;color:#64748b;font-weight:600;">${esc(amtText)}${utr ? ` • UTR: ${esc(utr)}` : ''}</div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>
    <div class="modal-body" style="padding:16px;background:#f8fafc;align-items:center;">
      <img src="${esc(url)}" alt="Payment Proof" style="max-width:100%;max-height:64vh;border-radius:10px;border:1px solid #e2e8f0;display:block;background:#fff;" />
      <a href="${esc(url)}" target="_blank" rel="noopener" class="btn-purple btn-sm btn-outline" style="text-decoration:none;">↗ Open Full Image</a>
    </div>
  `);
}

// ==================== APPROVE DEPOSIT (ATOMIC DOUBLE-CLICK SAFE RPC) ====================
async function approveDepositRequest(depositId) {
  if (_depositActionBusy.has(depositId)) return;
  const d = (state.deposits || []).find((x) => x.id === depositId);
  if (!d) return;

  const prof = getProfileById(d.user_id);
  const uname = prof?.full_name || prof?.email || 'Player';
  const utr = _getDepositUtr(d);
  const dupCount = utr ? (state.deposits || []).filter((x) => _getDepositUtr(x).toLowerCase() === utr.toLowerCase()).length : 0;

  const warnMsg = dupCount > 1
    ? `⚠ WARNING: UTR "${utr}" appears ${dupCount} times in your deposits!\n\nStill approve ${_fmtDepositMoney(d.amount)} for ${uname} and credit Deposited Coins?`
    : `Approve deposit of ${_fmtDepositMoney(d.amount)} for ${uname}?\n\nCoins will be credited to their Deposited Coins wallet.`;

  if (!confirm(warnMsg)) return;

  _depositActionBusy.add(depositId);
  renderPage();

  try {
    let { error } = await sb.rpc('admin_review_deposit_v2', {
      p_deposit_id: depositId,
      p_action: 'approve',
      p_note: '',
    });

    // Backward-compatible fallback to original review_deposit RPC if v2 SQL not run yet
    if (error && /admin_review_deposit_v2/i.test(error.message || '')) {
      const retry = await sb.rpc('review_deposit', {
        p_deposit_id: depositId,
        p_action: 'approve',
        p_note: '',
      });
      error = retry.error;
    }

    if (error) throw error;

    d.status = 'approved';
    showToast(`Approved! ${_fmtDepositMoney(d.amount)} credited to ${uname}'s Deposited Coins.`);
    logActivity('deposit', `Approved deposit ${_fmtDepositMoney(d.amount)} for ${uname} (UTR: ${utr || '—'})`, 'Deposits');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to approve deposit.', 'err');
  } finally {
    _depositActionBusy.delete(depositId);
    renderPage();
  }
}

// ==================== REJECT DEPOSIT MODAL WITH PRESET REASONS ====================
function openRejectDepositModal(depositId) {
  const d = (state.deposits || []).find((x) => x.id === depositId);
  if (!d) return;
  const prof = getProfileById(d.user_id);
  const uname = prof?.full_name || prof?.email || 'Player';
  const utr = _getDepositUtr(d);

  const presets = [
    'UTR not found in bank statement',
    'Amount mismatch',
    'Duplicate UTR / reused screenshot',
    'Invalid or unclear payment proof',
  ];

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:30px;height:30px;border-radius:9px;background:#fef2f2;color:#dc2626;display:flex;align-items:center;justify-content:center;">${SZ_SVG.xCircle}</div>
        <div>
          <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Reject Deposit Request</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${esc(uname)} • ${_fmtDepositMoney(d.amount)}${utr ? ` • #${esc(utr)}` : ''}</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div>
        <label class="field-label">QUICK PRESET REASONS</label>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${presets.map((p) => `
            <button
              type="button"
              onclick="document.getElementById('rejDepReason').value='${escJs(p)}'"
              style="padding:5px 10px;border-radius:999px;border:1px solid #fecaca;background:#fff5f5;color:#b91c1c;font-size:11px;font-weight:700;cursor:pointer;"
            >${esc(p)}</button>`).join('')}
        </div>
      </div>

      <div>
        <label class="field-label">REJECTION REASON (SHOWN TO PLAYER)</label>
        <input id="rejDepReason" class="input-field" placeholder="e.g. UTR not found in bank statement" />
      </div>

      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
        <button type="button" onclick="closeModal()" style="padding:8px 14px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;font-weight:700;cursor:pointer;">Cancel</button>
        <button
          id="confirmRejDepBtn"
          type="button"
          onclick="confirmRejectDeposit('${d.id}')"
          class="btn-purple btn-sm"
          style="background:linear-gradient(135deg,#ef4444,#dc2626);box-shadow:0 4px 10px rgba(239,68,68,0.25);"
        >✕ Confirm Reject</button>
      </div>
    </div>
  `);

  setTimeout(() => document.getElementById('rejDepReason')?.focus(), 40);
}

async function confirmRejectDeposit(depositId) {
  if (_depositActionBusy.has(depositId)) return;
  const d = (state.deposits || []).find((x) => x.id === depositId);
  if (!d) return;

  const reason = (document.getElementById('rejDepReason')?.value || '').trim() || 'Payment verification failed';
  const btn = document.getElementById('confirmRejDepBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Rejecting...'; }

  _depositActionBusy.add(depositId);

  try {
    let { error } = await sb.rpc('admin_review_deposit_v2', {
      p_deposit_id: depositId,
      p_action: 'reject',
      p_note: reason,
    });

    if (error && /admin_review_deposit_v2/i.test(error.message || '')) {
      const retry = await sb.rpc('review_deposit', {
        p_deposit_id: depositId,
        p_action: 'reject',
        p_note: reason,
      });
      error = retry.error;
    }

    if (error) throw error;

    d.status = 'rejected';
    d.admin_note = reason;
    closeModal();
    showToast('Deposit request rejected.');
    logActivity('deposit', `Rejected deposit ${_fmtDepositMoney(d.amount)} (${reason})`, 'Deposits');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to reject deposit.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✕ Confirm Reject'; }
  } finally {
    _depositActionBusy.delete(depositId);
  }
}
