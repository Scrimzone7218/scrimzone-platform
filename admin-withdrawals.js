// ============================================================================
// SCRIMZONE ADMIN MODULE — WITHDRAWALS (EXACT REFERENCE + PAYOUTS)
// Features: 3 Compact KPIs, All / UPI / Bank Method Tabs, Pending/Rejected/Completed
// Status Tabs, Fast Live Search, 1-Click Copy UPI/Bank Details, User Profile Shortcut,
// Atomic Approve RPC & Reject with Reason Modal + Optional Winning Coins Refund.
// ============================================================================

let _withdrawActionBusy = new Set();

function _normWdStatus(st) {
  const s = String(st || 'pending').toLowerCase().trim();
  if (['approved', 'completed', 'paid', 'success'].includes(s)) return 'completed';
  if (['rejected', 'failed', 'cancelled', 'declined'].includes(s)) return 'rejected';
  return 'pending';
}

function _hasBankObjectData(bd) {
  if (!bd) return false;
  if (typeof bd === 'string') {
    const s = bd.trim();
    if (!s || s === '{}' || s === 'null') return false;
    try {
      const parsed = JSON.parse(s);
      if (parsed && typeof parsed === 'object') return Object.values(parsed).some((v) => String(v ?? '').trim() !== '');
    } catch {}
    return true;
  }
  if (typeof bd === 'object') {
    return Object.values(bd).some((v) => String(v ?? '').trim() !== '');
  }
  return false;
}

function _formatBankObject(bd) {
  if (!bd) return '';
  let obj = bd;
  if (typeof bd === 'string') {
    const s = bd.trim();
    if (!s || s === '{}' || s === 'null') return '';
    try { obj = JSON.parse(s); } catch { return s; }
  }
  if (typeof obj !== 'object' || obj === null) return String(obj || '').trim();
  const holder = String(obj.holder_name || obj.account_holder || obj.name || '').trim();
  const acc = String(obj.account_no || obj.account_number || obj.acc_no || '').trim();
  const ifsc = String(obj.ifsc || obj.ifsc_code || '').trim().toUpperCase();
  const parts = [];
  if (holder) parts.push(holder);
  if (acc) parts.push(`A/C: ${acc}`);
  if (ifsc) parts.push(`IFSC: ${ifsc}`);
  if (parts.length > 0) return parts.join(' • ');
  return Object.entries(obj)
    .filter(([, v]) => String(v ?? '').trim() !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join(' • ');
}

function _normWdMethod(w) {
  const hasBank = _hasBankObjectData(w?.bank_details) || Boolean(String(w?.account_number || w?.account_no || '').trim());
  const hasUpi = Boolean(String(w?.upi_id || '').trim());
  if (hasBank && !hasUpi) return 'bank';
  const raw = String(w?.payout_method || w?.method || w?.gateway || w?.type || '').toLowerCase().trim();
  if (raw.includes('bank') || raw.includes('imps') || raw.includes('neft')) return 'bank';
  return 'upi';
}

function _getWdWdDetails(w) {
  const upi = String(w?.upi_id || '').trim();
  if (upi) return upi;
  const bankFmt = _formatBankObject(w?.bank_details);
  if (bankFmt) return bankFmt;
  const fallback = w?.payout_details || w?.account_info || '';
  if (typeof fallback === 'object') return _formatBankObject(fallback);
  return String(fallback || '').trim();
}

function _getWdTxnId(w) {
  const explicit = String(w?.transaction_id || w?.reference_id || '').trim();
  if (explicit) return explicit.toUpperCase();
  const prefix = _normWdMethod(w) === 'bank' ? 'BNK' : 'UPI';
  const compact = String(w?.id || '').replace(/-/g, '').slice(0, 12).toUpperCase();
  return `${prefix}${compact}`;
}

function _fmtWdMoney(val) {
  const n = Number(val) || 0;
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function _fmtWdDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const datePart = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${datePart}, ${timePart}`;
}

function _getFilteredWithdrawals() {
  const all = state.withdrawals || [];
  const mFilter = state.withdrawMethodFilter || 'all';
  const sFilter = state.withdrawFilter || 'pending';
  const q = (state.withdrawSearch || '').trim().toLowerCase();

  const methodScoped = all.filter((w) => {
    if (mFilter === 'all') return true;
    return _normWdMethod(w) === mFilter;
  });

  const filtered = methodScoped.filter((w) => {
    if (_normWdStatus(w.status) !== sFilter) return false;
    if (!q) return true;
    const prof = getProfileById(w.user_id);
    const uname = (prof?.full_name || prof?.username || '').toLowerCase();
    const uemail = (prof?.email || '').toLowerCase();
    const details = _getWdWdDetails(w).toLowerCase();
    const txn = _getWdTxnId(w).toLowerCase();
    const amt = String(w.amount ?? '');
    return `${uname} ${uemail} ${details} ${txn} ${amt}`.includes(q);
  });

  return { all, methodScoped, filtered };
}

// ==================== MAIN WITHDRAWALS PAGE ====================
function renderWithdrawalsPage(el) {
  document.getElementById('topIcon').innerHTML = SZ_SVG.wallet;
  document.getElementById('topTitle').textContent = 'WITHDRAWALS';
  document.getElementById('topSub').textContent = 'MANAGE WITHDRAWAL REQUESTS';

  const { all, methodScoped, filtered } = _getFilteredWithdrawals();

  // Global KPI counts
  const pendingAll = all.filter((w) => _normWdStatus(w.status) === 'pending').length;
  const completedRows = all.filter((w) => _normWdStatus(w.status) === 'completed');
  const completedAll = completedRows.length;
  const rejectedAll = all.filter((w) => _normWdStatus(w.status) === 'rejected').length;
  const totalPaidAmt = completedRows.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

  // Method row counts
  const upiAll = all.filter((w) => _normWdMethod(w) === 'upi').length;
  const bankAll = all.filter((w) => _normWdMethod(w) === 'bank').length;

  // Status row counts (scoped by method)
  const pendingScoped = methodScoped.filter((w) => _normWdStatus(w.status) === 'pending').length;
  const rejectedScoped = methodScoped.filter((w) => _normWdStatus(w.status) === 'rejected').length;
  const completedScoped = methodScoped.filter((w) => _normWdStatus(w.status) === 'completed').length;

  const mFilter = state.withdrawMethodFilter || 'all';
  const sFilter = state.withdrawFilter || 'pending';

  el.innerHTML = `
    <!-- 3 Compact KPI Cards (Exact Screenshot Layout) -->
    <div class="form-grid-3">
      <div class="kpi-card kpi-card-row" style="cursor:pointer;" onclick="setWithdrawStatusFilter('pending')">
        <div class="kpi-ico" style="background:#fef3c7;color:#d97706;">${SZ_SVG.clock}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${pendingAll}</div>
          <div class="kpi-label">PENDING</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;" onclick="setWithdrawStatusFilter('completed')">
        <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">${SZ_SVG.checkCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${completedAll}</div>
          <div class="kpi-label">COMPLETED</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row" style="cursor:pointer;" onclick="setWithdrawStatusFilter('rejected')">
        <div class="kpi-ico" style="background:#fef2f2;color:#dc2626;">${SZ_SVG.xCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${rejectedAll}</div>
          <div class="kpi-label">REJECTED</div>
        </div>
      </div>
    </div>

    <!-- Section Title -->
    <div class="panel-head" style="margin-bottom:10px;">
      <div class="section-heading">Withdrawal Requests</div>
      <span style="font-size:11px;font-weight:800;color:#059669;background:#ecfdf5;border:1px solid #bbf7d0;padding:4px 10px;border-radius:999px;">
        Total Paid Out: ${_fmtWdMoney(totalPaidAmt)}
      </span>
    </div>

    <!-- Main Withdrawal Card -->
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <!-- Dual Filter Rows + Live Search -->
      <div style="padding:14px 16px 12px;border-bottom:1px solid #eef0f6;display:flex;flex-direction:column;gap:10px;background:#fff;">
        <!-- Row 1: Method Tabs + Search -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${_renderWdMethodPill('all', SZ_SVG.layers, `All (${all.length})`, mFilter === 'all')}
            ${_renderWdMethodPill('upi', SZ_SVG.wallet, `UPI (${upiAll})`, mFilter === 'upi')}
            ${_renderWdMethodPill('bank', SZ_SVG.bank, `Bank Transfer (${bankAll})`, mFilter === 'bank')}
          </div>

          <div style="display:flex;align-items:center;gap:7px;background:#f8fafc;border:1px solid #e8eaf3;border-radius:9px;padding:4px 10px;min-width:220px;max-width:300px;flex:1;">
            <span style="color:#94a3b8;display:inline-flex;">${SZ_SVG.search}</span>
            <input
              id="withdrawSearchInput"
              type="text"
              value="${esc(state.withdrawSearch || '')}"
              placeholder="Search user, UPI, TXN..."
              oninput="onWithdrawSearchInput(this.value)"
              style="border:none;outline:none;background:transparent;width:100%;font-size:12px;color:var(--text-dark);padding:3px 0;"
            />
            ${state.withdrawSearch ? `<button type="button" onclick="clearWithdrawSearch()" style="border:none;background:#e2e8f0;color:#475569;width:19px;height:19px;border-radius:5px;font-size:10px;cursor:pointer;">✕</button>` : ''}
          </div>
        </div>

        <!-- Row 2: Status Filter Pills -->
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${_renderWdStatusPill('pending', `Pending (${pendingScoped})`, sFilter === 'pending')}
          ${_renderWdStatusPill('rejected', `Rejected (${rejectedScoped})`, sFilter === 'rejected')}
          ${_renderWdStatusPill('completed', `Completed (${completedScoped})`, sFilter === 'completed')}
        </div>
      </div>

      <!-- Table or Empty State -->
      <div id="withdrawalsTableWrap">
        ${_renderWithdrawalsTableOrEmptyHtml(filtered, sFilter)}
      </div>
    </div>
  `;
}

function _renderWdMethodPill(key, iconHtml, label, active) {
  return `
    <button
      type="button"
      onclick="setWithdrawMethodFilter('${key}')"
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

function _renderWdStatusPill(key, label, active) {
  return `
    <button
      type="button"
      onclick="setWithdrawStatusFilter('${key}')"
      style="
        padding:6px 14px;border-radius:9px;font-size:11.5px;font-weight:700;cursor:pointer;transition:all 0.14s;
        border:1px solid ${active ? '#c4b5fd' : 'transparent'};
        background:${active ? '#ede9fe' : 'transparent'};
        color:${active ? '#6d28d9' : '#64748b'};
      "
    >${label}</button>`;
}

function _getPayoutRiskKey(w) {
  const upi = String(w?.upi_id || '').trim().toLowerCase();
  if (upi) return `upi:${upi}`;
  const bd = w?.bank_details;
  if (bd && typeof bd === 'object' && bd.account_no) {
    return `acc:${String(bd.account_no).replace(/\s+/g, '').trim()}`;
  }
  return '';
}

function _buildSharedPayoutMap(allRows) {
  const map = {};
  (allRows || []).forEach((w) => {
    const k = _getPayoutRiskKey(w);
    if (!k || !w.user_id) return;
    if (!map[k]) map[k] = new Set();
    map[k].add(w.user_id);
  });
  return map;
}

function _buildUserCashflowMap() {
  const dep = {};
  const wd = {};
  (state.deposits || []).forEach((d) => {
    const s = String(d.status || '').toLowerCase();
    if (s === 'approved' || s === 'completed') dep[d.user_id] = (dep[d.user_id] || 0) + (Number(d.amount) || 0);
  });
  (state.withdrawals || []).forEach((w) => {
    if (_normWdStatus(w.status) === 'completed') wd[w.user_id] = (wd[w.user_id] || 0) + (Number(w.amount) || 0);
  });
  return { dep, wd };
}

function _renderWithdrawalsTableOrEmptyHtml(rows, sFilter) {
  if (!rows.length) {
    const emptyMsg = state.withdrawSearch
      ? 'No matching withdrawal requests found'
      : `No ${sFilter} withdrawals`;
    return `
      <div style="text-align:center;padding:54px 20px;color:#64748b;">
        <div style="display:inline-flex;align-items:center;justify-content:center;color:#475569;margin-bottom:8px;">${SZ_SVG.wallet}</div>
        <div style="font-size:12.5px;font-weight:700;color:#64748b;">${emptyMsg}</div>
      </div>`;
  }

  const sharedMap = _buildSharedPayoutMap(state.withdrawals || []);
  const cashflow = _buildUserCashflowMap();

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">USER</th>
            <th>AMOUNT</th>
            <th>PAYOUT DETAILS</th>
            <th>TRANSACTION &amp; DATE</th>
            <th style="padding-right:18px;">ACTION</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((w) => {
            const prof = getProfileById(w.user_id);
            const uname = (prof?.full_name || prof?.username || (prof?.email ? prof.email.split('@')[0] : '') || 'Player').trim();
            const uemail = prof?.email || '—';
            const initial = (uname[0] || 'U').toUpperCase();
            const method = _normWdMethod(w);
            const methodLabel = method === 'bank' ? 'BANK TRANSFER' : 'UPI PAYOUT';
            const payoutDetails = _getWdWdDetails(w);
            const riskKey = _getPayoutRiskKey(w);
            const sharedUsers = riskKey && sharedMap[riskKey] ? sharedMap[riskKey].size : 0;
            const userDep = cashflow.dep[w.user_id] || 0;
            const userPaid = cashflow.wd[w.user_id] || 0;
            const txnId = _getWdTxnId(w);
            const normStatus = _normWdStatus(w.status);
            const busy = _withdrawActionBusy.has(w.id);

            const avatarHtml = prof?.avatar_url
              ? `<img src="${esc(prof.avatar_url)}" alt="${esc(uname)}" style="width:34px;height:34px;border-radius:10px;object-fit:cover;flex-shrink:0;display:block;" />`
              : `<div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#8b5cf6,#6366f1);color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initial)}</div>`;

            const statusBadge = normStatus === 'completed'
              ? `<span style="display:inline-block;margin-top:4px;background:#ecfdf5;color:#059669;font-size:9px;font-weight:800;padding:2.5px 8px;border-radius:6px;letter-spacing:0.4px;">COMPLETED</span>`
              : normStatus === 'rejected'
                ? `<span style="display:inline-block;margin-top:4px;background:#fef2f2;color:#dc2626;font-size:9px;font-weight:800;padding:2.5px 8px;border-radius:6px;letter-spacing:0.4px;">REJECTED</span>`
                : `<span style="display:inline-block;margin-top:4px;background:#fffbeb;color:#d97706;font-size:9px;font-weight:800;padding:2.5px 8px;border-radius:6px;letter-spacing:0.4px;">PENDING</span>`;

            return `
              <tr style="${sharedUsers > 1 && normStatus === 'pending' ? 'background:#fff8f8;' : ''}">
                <!-- USER -->
                <td style="padding:12px 12px 12px 18px;">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <div onclick="jumpToUserProfile('${w.user_id}','withdrawals')" style="cursor:pointer;" title="View User Profile">${avatarHtml}</div>
                    <div style="min-width:0;">
                      <button
                        type="button"
                        onclick="jumpToUserProfile('${w.user_id}','withdrawals')"
                        title="Open ${esc(uname)}'s User Profile"
                        style="border:none;background:none;padding:0;cursor:pointer;font-size:12px;font-weight:800;color:#1e1b4b;text-align:left;"
                        onmouseover="this.style.color='#7c3aed';this.style.textDecoration='underline'"
                        onmouseout="this.style.color='#1e1b4b';this.style.textDecoration='none'"
                      >${esc(uname)}</button>
                      <div style="font-size:10.5px;color:#94a3b8;font-weight:500;">${esc(uemail)}</div>
                      <span style="display:inline-block;margin-top:3px;background:${method === 'bank' ? '#e0f2fe' : '#f3e8ff'};color:${method === 'bank' ? '#0284c7' : '#7c3aed'};font-size:8.5px;font-weight:800;padding:1.5px 6px;border-radius:5px;letter-spacing:0.35px;">${methodLabel}</span>
                    </div>
                  </div>
                </td>

                <!-- AMOUNT -->
                <td>
                  <div style="font-size:12.5px;font-weight:900;color:#dc2626;">-${_fmtWdMoney(w.amount)}</div>
                  <div style="font-size:9px;font-weight:800;color:#94a3b8;letter-spacing:0.35px;margin-top:1px;">WINNINGS PAYOUT</div>
                  <div style="font-size:9.5px;color:#64748b;font-weight:700;margin-top:2px;">Dep ₹${userDep} • Paid ₹${userPaid}</div>
                </td>

                <!-- PAYOUT DETAILS (1-Click Copy + Shared Risk Flag) -->
                <td>
                  ${payoutDetails ? `
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <button
                        type="button"
                        onclick="copyWithdrawDetails('${esc(payoutDetails)}')"
                        title="Click to copy UPI / Bank details"
                        style="border:none;background:#f8fafc;border:1px solid #e2e8f0;color:#1e1b4b;font-size:11px;font-weight:700;padding:3px 9px;border-radius:7px;cursor:pointer;font-family:monospace;display:inline-flex;align-items:center;gap:5px;"
                      >📋 ${esc(payoutDetails)}</button>
                    </div>` : '<span style="color:#94a3b8;font-size:11px;">—</span>'}
                  ${sharedUsers > 1 ? `
                    <div style="display:inline-flex;align-items:center;gap:4px;margin-top:4px;background:#fee2e2;color:#dc2626;font-size:9px;font-weight:800;padding:2px 7px;border-radius:6px;">
                      ${SZ_SVG.alertTri} SHARED PAYOUT (${sharedUsers} accounts)
                    </div>` : ''}
                </td>

                <!-- TRANSACTION & DATE -->
                <td style="white-space:nowrap;">
                  <div style="font-family:monospace;font-size:11px;font-weight:700;color:#334155;">${esc(txnId)}</div>
                  <div style="font-size:10.5px;color:#64748b;font-weight:600;margin-top:2px;">${_fmtWdDate(w.created_at)}</div>
                  ${w.admin_note ? `<div style="font-size:10px;color:${normStatus === 'rejected' ? '#dc2626' : '#64748b'};font-weight:600;margin-top:2px;">Note: ${esc(w.admin_note)}</div>` : ''}
                  <div>${statusBadge}</div>
                </td>

                <!-- ACTION -->
                <td style="padding-right:18px;white-space:nowrap;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    ${normStatus === 'pending' && can('withdrawals_manage') ? `
                      <button
                        type="button"
                        ${busy ? 'disabled' : ''}
                        onclick="approveWithdrawalRequest('${w.id}')"
                        style="
                          border:none;border-radius:8px;padding:6px 11px;font-size:11px;font-weight:800;cursor:pointer;
                          background:linear-gradient(135deg,#10b981,#059669);color:#fff;
                          box-shadow:0 3px 8px rgba(16,185,129,0.24);opacity:${busy ? '0.6' : '1'};
                        "
                      >✓ Approve</button>
                      <button
                        type="button"
                        ${busy ? 'disabled' : ''}
                        onclick="openRejectWithdrawalModal('${w.id}')"
                        class="act-pill act-delete"
                        style="padding:6px 11px;"
                      >✕ Reject</button>
                    ` : (normStatus !== 'pending' ? `<span style="color:#cbd5e1;font-size:11px;font-weight:700;">—</span>` : '')}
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
function setWithdrawMethodFilter(method) {
  state.withdrawMethodFilter = method;
  renderPage();
}

function setWithdrawStatusFilter(st) {
  state.withdrawFilter = st;
  renderPage();
}

function onWithdrawSearchInput(val) {
  state.withdrawSearch = val;
  const { filtered } = _getFilteredWithdrawals();
  const wrap = document.getElementById('withdrawalsTableWrap');
  if (wrap) {
    wrap.innerHTML = _renderWithdrawalsTableOrEmptyHtml(filtered, state.withdrawFilter || 'pending');
  }
}

function clearWithdrawSearch() {
  state.withdrawSearch = '';
  renderPage();
  setTimeout(() => document.getElementById('withdrawSearchInput')?.focus(), 20);
}

function copyWithdrawDetails(text) {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => showToast(`Copied details: ${text}`));
}

// ==================== APPROVE WITHDRAWAL (ATOMIC RPC) ====================
async function approveWithdrawalRequest(withdrawalId) {
  if (_withdrawActionBusy.has(withdrawalId)) return;
  const w = (state.withdrawals || []).find((x) => x.id === withdrawalId);
  if (!w) return;

  const prof = getProfileById(w.user_id);
  const uname = prof?.full_name || prof?.email || 'Player';
  const payoutDetails = _getWdWdDetails(w);
  const sharedMap = _buildSharedPayoutMap(state.withdrawals || []);
  const riskKey = _getPayoutRiskKey(w);
  const sharedUsers = riskKey && sharedMap[riskKey] ? sharedMap[riskKey].size : 0;

  const confirmText = sharedUsers > 1
    ? `⚠ WARNING: This UPI / Bank account is shared across ${sharedUsers} different player accounts!\n\nStill approve payout of ${_fmtWdMoney(w.amount)} for ${uname} (${payoutDetails || 'UPI'})?`
    : `Approve payout of ${_fmtWdMoney(w.amount)} for ${uname}?\n\nDetails: ${payoutDetails || 'UPI'}\n\nMake sure you have transferred the money via UPI/Bank before approving.`;

  if (!confirm(confirmText)) return;

  _withdrawActionBusy.add(withdrawalId);
  renderPage();

  try {
    let { error } = await sb.rpc('admin_review_withdrawal', {
      p_withdrawal_id: withdrawalId,
      p_action: 'approve',
      p_note: '',
    });

    if (error && /admin_review_withdrawal/i.test(error.message || '')) {
      const retry = await sb.rpc('review_withdrawal', {
        p_withdrawal_id: withdrawalId,
        p_action: 'approve',
        p_note: '',
      });
      error = retry.error;
    }

    if (error) throw error;

    w.status = 'approved';
    showToast(`Withdrawal approved! ${_fmtWdMoney(w.amount)} paid to ${uname}.`);
    logActivity('withdrawal', `Approved withdrawal ${_fmtWdMoney(w.amount)} for ${uname}`, 'Withdrawals');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to approve withdrawal.', 'err');
  } finally {
    _withdrawActionBusy.delete(withdrawalId);
    renderPage();
  }
}

// ==================== REJECT WITHDRAWAL MODAL (WITH REFUND OPTION) ====================
function openRejectWithdrawalModal(withdrawalId) {
  const w = (state.withdrawals || []).find((x) => x.id === withdrawalId);
  if (!w) return;
  const prof = getProfileById(w.user_id);
  const uname = prof?.full_name || prof?.email || 'Player';

  const presets = [
    'Invalid UPI ID or bank details',
    'KYC verification pending',
    'Suspicious gameplay / bonus abuse check',
    'Duplicate withdrawal request',
  ];

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:30px;height:30px;border-radius:9px;background:#fef2f2;color:#dc2626;display:flex;align-items:center;justify-content:center;">${SZ_SVG.xCircle}</div>
        <div>
          <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Reject Withdrawal Request</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${esc(uname)} • ${_fmtWdMoney(w.amount)}</div>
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
              onclick="document.getElementById('rejWdReason').value='${esc(p)}'"
              style="padding:5px 10px;border-radius:999px;border:1px solid #fecaca;background:#fff5f5;color:#b91c1c;font-size:11px;font-weight:700;cursor:pointer;"
            >${esc(p)}</button>`).join('')}
        </div>
      </div>

      <div>
        <label class="field-label">REJECTION REASON (SHOWN TO PLAYER)</label>
        <input id="rejWdReason" class="input-field" placeholder="e.g. Invalid UPI ID" />
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#059669;cursor:pointer;background:#ecfdf5;border:1px solid #bbf7d0;padding:9px 12px;border-radius:9px;">
        <input type="checkbox" id="rejWdRefund" checked style="width:16px;height:16px;accent-color:#059669;" />
        Refund ${_fmtWdMoney(w.amount)} back to player's Winning Coins wallet
      </label>

      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
        <button type="button" onclick="closeModal()" style="padding:8px 14px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;font-weight:700;cursor:pointer;">Cancel</button>
        <button
          id="confirmRejWdBtn"
          type="button"
          onclick="confirmRejectWithdrawal('${w.id}')"
          class="btn-purple btn-sm"
          style="background:linear-gradient(135deg,#ef4444,#dc2626);box-shadow:0 4px 10px rgba(239,68,68,0.25);"
        >✕ Confirm Reject</button>
      </div>
    </div>
  `);

  setTimeout(() => document.getElementById('rejWdReason')?.focus(), 40);
}

async function confirmRejectWithdrawal(withdrawalId) {
  if (_withdrawActionBusy.has(withdrawalId)) return;
  const w = (state.withdrawals || []).find((x) => x.id === withdrawalId);
  if (!w) return;

  const reason = (document.getElementById('rejWdReason')?.value || '').trim() || 'Withdrawal verification failed';
  const refund = Boolean(document.getElementById('rejWdRefund')?.checked);

  const btn = document.getElementById('confirmRejWdBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Rejecting...'; }

  _withdrawActionBusy.add(withdrawalId);

  try {
    let { error } = await sb.rpc('admin_review_withdrawal', {
      p_withdrawal_id: withdrawalId,
      p_action: 'reject',
      p_note: reason,
      p_refund_wallet: refund,
    });

    if (error && /admin_review_withdrawal/i.test(error.message || '')) {
      const retry = await sb.rpc('review_withdrawal', {
        p_withdrawal_id: withdrawalId,
        p_action: 'reject',
        p_note: reason,
      });
      error = retry.error;
    }

    if (error) throw error;

    w.status = 'rejected';
    w.admin_note = reason;
    closeModal();
    showToast(refund ? 'Withdrawal rejected & amount refunded to player!' : 'Withdrawal request rejected.');
    logActivity('withdrawal', `Rejected withdrawal ${_fmtWdMoney(w.amount)} (${reason})`, 'Withdrawals');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to reject withdrawal.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✕ Confirm Reject'; }
  } finally {
    _withdrawActionBusy.delete(withdrawalId);
  }
}
