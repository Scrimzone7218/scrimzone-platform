// ============================================================================
// SCRIMZONE ADMIN MODULE — USERS (EXACT REFERENCE MATCH)
// Covers: Users Directory, User Profile, Full Details, Wallet Card,
// Dual Deposits/Withdrawals SVG Analytics Charts, Activity History,
// Edit User Modal (Photo Upload + Remove), Adjust Balance Modal (Wallet/Bonus/Winnings)
// ============================================================================

let _pendingUserPhotoFile = null;
let _editUserPhotoRemoved = false;
let _adjustBalanceState = {
  userId: null,
  field: 'wallet', // 'wallet' | 'bonus' | 'winnings'
  action: 'add',   // 'add' | 'subtract'
};

function _fmtMoney2(val) {
  const n = Number(val) || 0;
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function _fmtMoneyShort(val) {
  const n = Number(val) || 0;
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

function _fmtUserDateOnly(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function _fmtUserDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const datePart = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${datePart}, ${timePart}`;
}

function _getUserBalances(u) {
  const wallet = Number(u?.deposited_coins) || 0;
  const bonus = Number(u?.bonus_coins) || 0;
  const winnings = Number(u?.winning_coins) || 0;
  const total = wallet + bonus + winnings;
  return { wallet, bonus, winnings, total };
}

function _getUserName(u) {
  return (u?.full_name || u?.username || (u?.email ? u.email.split('@')[0] : '') || 'Player').trim();
}

function _normalizeKycStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'verified') return 'Verified';
  if (s === 'pending') return 'Pending';
  return 'Unverified';
}

function _kycBadgeHtml(raw) {
  const st = _normalizeKycStatus(raw);
  if (st === 'Verified') return `<span style="display:inline-block;background:#dcfce7;color:#15803d;font-size:9px;font-weight:800;padding:2px 7px;border-radius:6px;">✓ KYC VERIFIED</span>`;
  if (st === 'Pending') return `<span style="display:inline-block;background:#fef3c7;color:#b45309;font-size:9px;font-weight:800;padding:2px 7px;border-radius:6px;">⏳ KYC PENDING</span>`;
  return `<span style="display:inline-block;background:#f1f5f9;color:#64748b;font-size:9px;font-weight:800;padding:2px 7px;border-radius:6px;">UNVERIFIED</span>`;
}

function _fmtBankDetails(w) {
  if (!w) return '—';
  if (w.upi_id && String(w.upi_id).trim()) return `UPI: ${String(w.upi_id).trim()}`;
  const raw = w.bank_details || w.payout_details;
  if (!raw) return '—';
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '{}') return '—';
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        const parts = [parsed.holder_name, parsed.account_no ? `A/C ${parsed.account_no}` : '', parsed.ifsc].filter(Boolean);
        return parts.length ? parts.join(' • ') : '—';
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }
  if (typeof raw === 'object') {
    const parts = [raw.holder_name, raw.account_no ? `A/C ${raw.account_no}` : '', raw.ifsc].filter(Boolean);
    return parts.length ? parts.join(' • ') : '—';
  }
  return String(raw);
}

function exportUsersCsv() {
  const all = state.profiles || [];
  const rows = _getFilteredUsers();
  if (!rows.length) return showToast('No users to export.', 'err');
  const headers = ['ID', 'Name', 'IGN', 'Email', 'Phone', 'Referral Code', 'KYC', 'Partner', 'Wallet', 'Bonus', 'Winnings', 'Total', 'Status', 'Joined'];
  const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map(csvCell).join(',')];
  rows.forEach((u) => {
    const { wallet, bonus, winnings, total } = _getUserBalances(u);
    lines.push([
      `#${getAutoId(u, all)}`,
      _getUserName(u),
      u.in_game_name || '',
      u.email || '',
      u.phone || '',
      u.referral_code || '',
      _normalizeKycStatus(u.kyc_status),
      u.is_partner ? 'Yes' : 'No',
      wallet,
      bonus,
      winnings,
      total,
      u.is_banned ? 'Banned' : 'Active',
      _fmtUserDateOnly(u.created_at),
    ].map(csvCell).join(','));
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `scrimzone-users-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`Exported ${rows.length} users to CSV!`);
}

function _getUserAvatarHtml(u, size = 34, radius = 10, fontSize = 13) {
  const name = _getUserName(u);
  const initial = (name[0] || 'U').toUpperCase();
  if (u?.avatar_url) {
    return `<img src="${esc(u.avatar_url)}" alt="${esc(name)}" style="width:${size}px;height:${size}px;border-radius:${radius}px;object-fit:cover;display:block;flex-shrink:0;border:2px solid #fff;box-shadow:0 4px 12px rgba(109,40,217,0.16);" />`;
  }
  return `<div style="width:${size}px;height:${size}px;border-radius:${radius}px;background:linear-gradient(135deg,#7c3aed,#5b21b6);color:#fff;font-weight:800;font-size:${fontSize}px;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 10px rgba(109,40,217,0.22);">${esc(initial)}</div>`;
}

function _buildFraudRiskRadarMap() {
  const profiles = state.profiles || [];
  const withdrawals = state.withdrawals || [];
  const deposits = state.deposits || [];

  const payoutUsers = {};
  const utrCounts = {};
  const phoneUsers = {};
  const depApprovedByUid = {};
  const wdTotalByUid = {};

  withdrawals.forEach((w) => {
    const upi = String(w?.upi_id || '').trim().toLowerCase();
    const acc = w?.bank_details && typeof w.bank_details === 'object' ? String(w.bank_details.account_no || '').replace(/\s+/g, '') : '';
    const key = upi ? `upi:${upi}` : (acc ? `acc:${acc}` : '');
    if (key && w.user_id) {
      if (!payoutUsers[key]) payoutUsers[key] = new Set();
      payoutUsers[key].add(w.user_id);
    }
    const st = String(w.status || '').toLowerCase();
    if (st !== 'rejected' && w.user_id) {
      wdTotalByUid[w.user_id] = (wdTotalByUid[w.user_id] || 0) + (Number(w.amount) || 0);
    }
  });

  deposits.forEach((d) => {
    const utr = String(d?.utr_number || d?.utr || '').trim().toLowerCase();
    if (utr && utr.length >= 6) {
      utrCounts[utr] = (utrCounts[utr] || 0) + 1;
    }
    const st = String(d.status || '').toLowerCase();
    if ((st === 'approved' || st === 'completed') && d.user_id) {
      depApprovedByUid[d.user_id] = (depApprovedByUid[d.user_id] || 0) + (Number(d.amount) || 0);
    }
  });

  profiles.forEach((u) => {
    const ph = String(u.phone || '').replace(/\D/g, '').slice(-10);
    if (ph.length === 10) {
      if (!phoneUsers[ph]) phoneUsers[ph] = new Set();
      phoneUsers[ph].add(u.id);
    }
  });

  const byUserId = {};
  let flaggedCount = 0;

  profiles.forEach((u) => {
    if (u.role && u.role !== 'player') return;
    const flags = [];

    const myWds = withdrawals.filter((w) => w.user_id === u.id);
    const sharedPayout = myWds.some((w) => {
      const upi = String(w?.upi_id || '').trim().toLowerCase();
      const acc = w?.bank_details && typeof w.bank_details === 'object' ? String(w.bank_details.account_no || '').replace(/\s+/g, '') : '';
      const key = upi ? `upi:${upi}` : (acc ? `acc:${acc}` : '');
      return key && payoutUsers[key] && payoutUsers[key].size > 1;
    });
    if (sharedPayout) flags.push({ label: 'SHARED PAYOUT', bg: '#fee2e2', color: '#dc2626', tip: 'Same UPI/Bank used by multiple accounts' });

    const myDeps = deposits.filter((d) => d.user_id === u.id);
    const hasDupUtr = myDeps.some((d) => {
      const utr = String(d?.utr_number || d?.utr || '').trim().toLowerCase();
      return utr && (utrCounts[utr] || 0) > 1;
    });
    if (hasDupUtr) flags.push({ label: 'DUP UTR', bg: '#fee2e2', color: '#b91c1c', tip: 'Submitted a duplicate/reused UTR' });

    const ph = String(u.phone || '').replace(/\D/g, '').slice(-10);
    if (ph.length === 10 && phoneUsers[ph] && phoneUsers[ph].size > 1) {
      flags.push({ label: 'SHARED PHONE', bg: '#ffedd5', color: '#c2410c', tip: 'Duplicate 10-digit mobile number' });
    }

    if ((depApprovedByUid[u.id] || 0) === 0 && (wdTotalByUid[u.id] || 0) > 0 && u.referred_by) {
      flags.push({ label: '0-DEP CASHOUT', bg: '#fef3c7', color: '#b45309', tip: 'Referred account withdrawing with ₹0 deposits' });
    }

    if (flags.length > 0) {
      flaggedCount += 1;
      byUserId[u.id] = { flags, score: flags.length };
    }
  });

  return { byUserId, flaggedCount };
}

function _getFilteredUsers() {
  const list = state.profiles || [];
  const q = (state.usersSearch || '').trim().toLowerCase();
  const dateFilter = state.usersDateFilter || '';
  const balFilter = state.usersBalanceFilter || 'all';
  const stFilter = state.usersStatusFilter || 'all';
  const kycFilter = state.usersKycFilter || 'all';
  const riskOnly = Boolean(state.usersRiskOnly);
  const riskMap = riskOnly ? _buildFraudRiskRadarMap().byUserId : null;

  let filtered = list.filter((u) => {
    if (riskOnly && !riskMap[u.id]) return false;
    const { total } = _getUserBalances(u);
    if (balFilter === 'zero' && total > 0) return false;
    if (balFilter === 'positive' && total <= 0) return false;
    if (stFilter === 'banned' && !u.is_banned) return false;
    if (stFilter === 'active' && u.is_banned) return false;
    if (kycFilter !== 'all' && _normalizeKycStatus(u.kyc_status).toLowerCase() !== kycFilter) return false;

    if (dateFilter && u.created_at) {
      const d = new Date(u.created_at);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      if (`${y}-${m}-${day}` !== dateFilter) return false;
    }

    if (q) {
      const autoId = String(getAutoId(u, list));
      const hay = [
        `#${autoId}`,
        autoId,
        _getUserName(u),
        u.email || '',
        u.phone || '',
        u.referral_code || '',
        u.in_game_name || u.game_name || '',
        u.game_uid || '',
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = state.usersSortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => (new Date(a.created_at || 0) - new Date(b.created_at || 0)) * dir);
  return filtered;
}

// ==================== ROUTER INSIDE USERS TAB ====================
function renderUsersPage(el) {
  if (state.usersView === 'profile' && state.selectedUserId) {
    renderUserProfileView(el, state.selectedUserId);
    return;
  }
  renderUsersListView(el);
}

// ==================== 1. USERS DIRECTORY LIST VIEW (EXACT SCREENSHOT 1) ====================
function renderUsersListView(el) {
  document.getElementById('topIcon').innerHTML = SZ_SVG.users;
  document.getElementById('topTitle').textContent = 'USERS';
  document.getElementById('topSub').textContent = 'MANAGE ALL REGISTERED USERS';

  const all = state.profiles || [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const totalUsers = all.length;
  const todaysUsers = all.filter((u) => {
    if (!u.created_at) return false;
    const d = new Date(u.created_at);
    const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return local === todayLocal || String(u.created_at).slice(0, 10) === todayStr;
  }).length;

  let totalWalletBalance = 0;
  let zeroBalanceUsers = 0;
  all.forEach((u) => {
    const { total } = _getUserBalances(u);
    totalWalletBalance += total;
    if (total <= 0) zeroBalanceUsers++;
  });

  const filtered = _getFilteredUsers();
  const riskData = _buildFraudRiskRadarMap();
  const riskOnly = Boolean(state.usersRiskOnly);
  const hasFilters = Boolean(riskOnly || state.usersSearch || state.usersDateFilter || state.usersBalanceFilter !== 'all' || state.usersStatusFilter !== 'all' || (state.usersKycFilter && state.usersKycFilter !== 'all'));

  el.innerHTML = `
    <!-- 4 Pastel Gradient KPI Cards (Exact Colors) -->
    <div class="form-grid" style="gap:12px;margin-bottom:14px;">
      <div style="background:linear-gradient(135deg,#f5f3ff 0%,#ede9fe 65%,#e9d5ff 100%);border:1px solid #e9d5ff;border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:12px;box-shadow:0 2px 8px rgba(124,58,237,0.06);">
        <div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 10px rgba(124,58,237,0.28);">${SZ_SVG.users}</div>
        <div>
          <div style="font-size:20px;font-weight:900;color:#1e1b4b;line-height:1.15;">${totalUsers.toLocaleString('en-IN')}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;margin-top:2px;">TOTAL USERS</div>
        </div>
      </div>

      <div style="background:linear-gradient(135deg,#ecfdf5 0%,#d1fae5 100%);border:1px solid #a7f3d0;border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:12px;box-shadow:0 2px 8px rgba(16,185,129,0.06);">
        <div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 10px rgba(16,185,129,0.28);">${SZ_SVG.userPlus}</div>
        <div>
          <div style="font-size:20px;font-weight:900;color:#1e1b4b;line-height:1.15;">${todaysUsers.toLocaleString('en-IN')}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;margin-top:2px;">TODAY'S USERS</div>
        </div>
      </div>

      <div style="background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%);border:1px solid #fde68a;border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:12px;box-shadow:0 2px 8px rgba(245,158,11,0.06);">
        <div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 10px rgba(245,158,11,0.28);">${SZ_SVG.wallet}</div>
        <div>
          <div style="font-size:20px;font-weight:900;color:#1e1b4b;line-height:1.15;">${_fmtMoneyShort(totalWalletBalance)}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;margin-top:2px;">TOTAL WALLET BALANCE</div>
        </div>
      </div>

      <div style="background:linear-gradient(135deg,#f8fafc 0%,#e2e8f0 100%);border:1px solid #cbd5e1;border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:12px;box-shadow:0 2px 8px rgba(71,85,105,0.06);">
        <div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#64748b,#475569);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 10px rgba(71,85,105,0.25);">${SZ_SVG.userMinus}</div>
        <div>
          <div style="font-size:20px;font-weight:900;color:#1e1b4b;line-height:1.15;">${zeroBalanceUsers.toLocaleString('en-IN')}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;margin-top:2px;">ZERO BALANCE USERS</div>
        </div>
      </div>
    </div>

    <!-- Search, Date & Filter Bar -->
    <div class="panel-card" style="padding:11px 14px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:240px;background:#f8fafc;border:1px solid #eef0f6;border-radius:10px;padding:4px 5px 4px 12px;">
          <span style="color:#94a3b8;display:inline-flex;">${SZ_SVG.search}</span>
          <input
            id="usersSearchInput"
            type="text"
            value="${esc(state.usersSearch)}"
            placeholder="Search name, email, phone, ID or referral..."
            oninput="onUsersSearchInput(this.value)"
            onkeydown="if(event.key==='Enter') onUsersSearchInput(this.value)"
            style="border:none;outline:none;width:100%;font-size:12.5px;color:var(--text-dark);background:transparent;padding:5px 0;"
          />
          ${state.usersSearch ? `<button type="button" onclick="clearUsersSearch()" style="border:none;background:#e2e8f0;color:#475569;width:22px;height:22px;border-radius:6px;font-size:11px;cursor:pointer;">✕</button>` : ''}
          <button type="button" onclick="onUsersSearchInput(document.getElementById('usersSearchInput').value)" style="width:28px;height:28px;border:none;border-radius:8px;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;font-size:13px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">→</button>
        </div>

        <input
          type="date"
          value="${esc(state.usersDateFilter)}"
          onchange="state.usersDateFilter=this.value;renderPage()"
          style="padding:7.5px 11px;border:1px solid #e2e8f0;border-radius:10px;font-size:12px;color:#475569;background:#fff;outline:none;"
        />

        <button
          type="button"
          onclick="state.usersFilterOpen=!state.usersFilterOpen;renderPage()"
          class="btn-purple btn-sm"
          style="padding:8px 15px;border-radius:10px;"
        >${SZ_SVG.filterFunnel} Filter</button>

        <button
          type="button"
          onclick="state.usersRiskOnly=!state.usersRiskOnly;renderPage()"
          style="padding:8px 13px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${riskOnly ? '#dc2626' : (riskData.flaggedCount > 0 ? '#fecaca' : '#e2e8f0')};background:${riskOnly ? '#dc2626' : (riskData.flaggedCount > 0 ? '#fef2f2' : '#f8fafc')};color:${riskOnly ? '#fff' : (riskData.flaggedCount > 0 ? '#dc2626' : '#475569')};"
        >🛡️ Risk Radar (${riskData.flaggedCount})</button>

        <button
          type="button"
          onclick="exportUsersCsv()"
          class="btn-purple btn-sm btn-outline"
          style="padding:8px 13px;border-radius:10px;"
        >${SZ_SVG.fileDoc} Export CSV</button>

        ${hasFilters ? `<button type="button" class="act-pill" style="background:#f1f5f9;color:#475569;padding:8px 11px;" onclick="resetUsersFilters()">${SZ_SVG.rotate} Clear</button>` : ''}
      </div>

      ${state.usersFilterOpen ? `
        <div style="border-top:1px solid #f1f5f9;margin-top:10px;padding-top:10px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:10px;font-weight:800;color:#94a3b8;text-transform:uppercase;">BALANCE:</span>
            ${[
              { k: 'all', lbl: 'All' },
              { k: 'positive', lbl: 'Has Balance' },
              { k: 'zero', lbl: 'Zero Balance' },
            ].map((o) => `
              <button type="button" onclick="state.usersBalanceFilter='${o.k}';renderPage()" style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${state.usersBalanceFilter === o.k ? '#7c3aed' : '#e2e8f0'};background:${state.usersBalanceFilter === o.k ? '#7c3aed' : '#f8fafc'};color:${state.usersBalanceFilter === o.k ? '#fff' : '#475569'};">${o.lbl}</button>`).join('')}
          </div>

          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:10px;font-weight:800;color:#94a3b8;text-transform:uppercase;">ACCOUNT:</span>
            ${[
              { k: 'all', lbl: 'All' },
              { k: 'active', lbl: 'Active' },
              { k: 'banned', lbl: 'Banned' },
            ].map((o) => `
              <button type="button" onclick="state.usersStatusFilter='${o.k}';renderPage()" style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${state.usersStatusFilter === o.k ? '#7c3aed' : '#e2e8f0'};background:${state.usersStatusFilter === o.k ? '#7c3aed' : '#f8fafc'};color:${state.usersStatusFilter === o.k ? '#fff' : '#475569'};">${o.lbl}</button>`).join('')}
          </div>

          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:10px;font-weight:800;color:#94a3b8;text-transform:uppercase;">KYC:</span>
            ${[
              { k: 'all', lbl: 'All' },
              { k: 'verified', lbl: 'Verified' },
              { k: 'pending', lbl: 'Pending' },
              { k: 'unverified', lbl: 'Unverified' },
            ].map((o) => `
              <button type="button" onclick="state.usersKycFilter='${o.k}';renderPage()" style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${(state.usersKycFilter || 'all') === o.k ? '#7c3aed' : '#e2e8f0'};background:${(state.usersKycFilter || 'all') === o.k ? '#7c3aed' : '#f8fafc'};color:${(state.usersKycFilter || 'all') === o.k ? '#fff' : '#475569'};">${o.lbl}</button>`).join('')}
          </div>

          <button type="button" class="act-pill" style="margin-left:auto;background:#f1f5f9;color:#475569;" onclick="resetUsersFilters()">${SZ_SVG.rotate} Reset Filters</button>
        </div>` : ''}
    </div>

    <!-- Users Table -->
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap" id="usersTableWrap">
        ${_renderUsersTableHtml(filtered)}
      </div>
    </div>
  `;
}

function _renderUsersTableHtml(filtered) {
  const all = state.profiles || [];
  const riskByUid = _buildFraudRiskRadarMap().byUserId;
  return `
    <table>
      <thead>
        <tr>
          <th style="padding-left:16px;">ID</th>
          <th>USER</th>
          <th>PHONE</th>
          <th>REFERRAL CODE</th>
          <th>WALLET</th>
          <th>BONUS</th>
          <th>WINNINGS</th>
          <th style="cursor:pointer;user-select:none;" onclick="toggleUsersJoinSort()">JOINED ${state.usersSortDir === 'asc' ? '▲' : '▼'}</th>
          <th style="padding-right:16px;">ACTIONS</th>
        </tr>
      </thead>
      <tbody>
        ${filtered.length === 0
          ? `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:34px;">No users match your search or filter.</td></tr>`
          : filtered.map((u) => {
              const autoId = getAutoId(u, all);
              const name = _getUserName(u);
              const { wallet, bonus, winnings } = _getUserBalances(u);
              const uFlags = riskByUid[u.id]?.flags || [];
              return `
                <tr>
                  <td style="padding-left:16px;white-space:nowrap;">
                    <span style="display:inline-block;background:#f3e8ff;color:#7c3aed;font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;">#${autoId}</span>
                  </td>
                  <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                      ${_getUserAvatarHtml(u, 32, 9, 12.5)}
                      <div style="min-width:0;">
                        <div style="display:flex;align-items:center;gap:6px;">
                          <span style="font-size:12.5px;font-weight:800;color:#1e1b4b;">${esc(name)}</span>
                          ${u.is_banned ? `<span class="status-pill status-inactive" style="padding:1.5px 6px;font-size:8.5px;">BANNED</span>` : ''}
                          ${u.role === 'player' && (u.profile_completed === false || !u.phone) ? `<span style="background:#fef3c7;color:#b45309;font-size:8.5px;font-weight:800;padding:1.5px 6px;border-radius:5px;">PENDING SETUP</span>` : ''}
                          ${Number(u.pending_recovery) > 0 ? `<span style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-size:8.5px;font-weight:900;padding:1.5px 6px;border-radius:5px;" title="${esc(u.pending_recovery_reason || 'Pending Recovery')}">DUE ₹${Number(u.pending_recovery)}</span>` : ''}
                          ${uFlags.map((fl) => `<span title="${esc(fl.tip)}" style="background:${fl.bg};color:${fl.color};font-size:8.5px;font-weight:900;padding:1.5px 6px;border-radius:5px;">⚠ ${fl.label}</span>`).join('')}
                        </div>
                        <div style="font-size:10.5px;color:#94a3b8;font-weight:500;">${esc(u.email || '—')}</div>
                      </div>
                    </div>
                  </td>
                  <td style="color:#64748b;font-weight:600;white-space:nowrap;">${esc(u.phone || '-')}</td>
                  <td>
                    ${u.referral_code
                      ? `<span style="display:inline-block;background:#fef9c3;color:#a16207;font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;letter-spacing:0.4px;">${esc(u.referral_code)}</span>`
                      : `<span style="color:#94a3b8;">-</span>`
                    }
                  </td>
                  <td style="font-weight:800;color:${wallet > 0 ? '#059669' : '#475569'};white-space:nowrap;">${_fmtMoney2(wallet)}</td>
                  <td style="font-weight:800;color:#6366f1;white-space:nowrap;">${_fmtMoney2(bonus)}</td>
                  <td style="font-weight:800;color:#0891b2;white-space:nowrap;">${_fmtMoney2(winnings)}</td>
                  <td style="color:#94a3b8;font-weight:600;white-space:nowrap;">${_fmtUserDateOnly(u.created_at)}</td>
                  <td style="padding-right:16px;white-space:nowrap;">
                    <button
                      type="button"
                      onclick="openUserProfile('${u.id}')"
                      style="display:inline-flex;align-items:center;gap:5px;border:none;border-radius:8px;padding:6px 13px;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 3px 10px rgba(124,58,237,0.28);"
                    >${SZ_SVG.eye} View</button>
                  </td>
                </tr>`;
            }).join('')
        }
      </tbody>
    </table>
  `;
}

function onUsersSearchInput(val) {
  state.usersSearch = val;
  const wrap = document.getElementById('usersTableWrap');
  if (wrap) wrap.innerHTML = _renderUsersTableHtml(_getFilteredUsers());
}

function clearUsersSearch() {
  state.usersSearch = '';
  renderPage();
  setTimeout(() => document.getElementById('usersSearchInput')?.focus(), 20);
}

function toggleUsersJoinSort() {
  state.usersSortDir = state.usersSortDir === 'desc' ? 'asc' : 'desc';
  renderPage();
}

function resetUsersFilters() {
  state.usersRiskOnly = false;
  state.usersSearch = '';
  state.usersDateFilter = '';
  state.usersBalanceFilter = 'all';
  state.usersStatusFilter = 'all';
  state.usersKycFilter = 'all';
  renderPage();
}

// ==================== 2. USER PROFILE VIEW (EXACT SCREENSHOTS 2-7) ====================
function openUserProfile(userId) {
  state.selectedUserId = userId;
  state.usersView = 'profile';
  state.userActivityTab = 'tournaments';
  state.userActivityPage = 1;
  renderPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToUsersList() {
  state.usersView = 'list';
  state.selectedUserId = null;
  renderPage();
}

function _buildMonthlySeries(rows, isApprovedFn, amountFn) {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    months.push({ key, label, value: 0 });
  }
  const map = Object.fromEntries(months.map((m) => [m.key, m]));
  rows.forEach((r) => {
    if (!r.created_at || !isApprovedFn(r)) return;
    const d = new Date(r.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (map[key]) map[key].value += amountFn(r);
  });
  return months;
}

function _renderSmoothAnalyticsChart(id, series, strokeColor, gradId) {
  const W = 440;
  const H = 185;
  const padL = 42;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const maxRaw = Math.max(...series.map((s) => s.value), 0);
  const maxY = maxRaw > 0 ? Math.ceil(maxRaw / 10) * 10 : 1;
  const midY = maxRaw > 0 ? Math.round(maxY / 2) : null;

  const pts = series.map((s, idx) => {
    const x = padL + (series.length > 1 ? (idx / (series.length - 1)) * innerW : innerW / 2);
    const y = padT + innerH - (s.value / maxY) * innerH;
    return { x, y, label: s.label, value: s.value };
  });

  // Smooth monotone-like cubic bezier path
  let linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    linePath += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  return `
    <div class="chart-wrap" style="position:relative;">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;overflow:visible;">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.01"/>
          </linearGradient>
        </defs>

        <!-- Horizontal Grid Lines & Y Labels -->
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#f1f5f9" stroke-width="1"/>
        <text x="${padL - 8}" y="${padT + 4}" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">₹${maxY}</text>

        ${midY !== null ? `
          <line x1="${padL}" y1="${padT + innerH / 2}" x2="${W - padR}" y2="${padT + innerH / 2}" stroke="#f1f5f9" stroke-width="1"/>
          <text x="${padL - 8}" y="${padT + innerH / 2 + 4}" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">₹${midY}</text>
        ` : ''}

        <line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" stroke="#e2e8f0" stroke-width="1"/>
        <text x="${padL - 8}" y="${padT + innerH + 4}" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">₹0</text>

        <!-- Area + Smooth Line -->
        <path d="${areaPath}" fill="url(#${gradId})"/>
        <path d="${linePath}" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round"/>

        <!-- X Labels & Interactive Dots -->
        ${pts.map((p) => `
          <text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10.5" fill="#94a3b8" font-weight="600">${p.label}</text>
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#fff" stroke="${strokeColor}" stroke-width="2.2">
            <title>${p.label}: ${_fmtMoney2(p.value)}</title>
          </circle>
        `).join('')}
      </svg>
    </div>
  `;
}

function renderUserProfileView(el, userId) {
  const u = getProfileById(userId);
  if (!u) {
    backToUsersList();
    return;
  }

  const all = state.profiles || [];
  const autoId = getAutoId(u, all);
  const name = _getUserName(u);
  const { wallet, bonus, winnings, total } = _getUserBalances(u);

  // Set Exact Topbar (USER PROFILE + Back to Users button)
  document.getElementById('topIcon').innerHTML = SZ_SVG.users;
  document.getElementById('topTitle').textContent = 'USER PROFILE';
  document.getElementById('topSub').textContent = 'COMPLETE USER DETAILS, HISTORY & MANAGEMENT';
  const topRight = document.getElementById('topbarRightActions');
  if (topRight) {
    topRight.innerHTML = `
      <button type="button" onclick="backToUsersList()" style="padding:7.5px 14px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
        ← Back to Users
      </button>`;
  }

  // User's related records
  const userEntries = (state.entries || []).filter((e) => e.user_id === u.id);
  const userDeposits = (state.deposits || []).filter((d) => d.user_id === u.id);
  const userWithdrawals = (state.withdrawals || []).filter((w) => w.user_id === u.id);
  const userLedger = (state.walletTransactions || []).filter((tx) => tx.user_id === u.id);

  const isApproved = (r) => ['approved', 'completed', 'paid', 'success'].includes(String(r.status || '').toLowerCase());
  const totalDeposited = userDeposits.filter(isApproved).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const totalWithdrawn = userWithdrawals.filter(isApproved).reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

  const referralsMade = all.filter((other) => {
    if (other.id === u.id || !other.referred_by) return false;
    return other.referred_by === u.id || (u.referral_code && String(other.referred_by).toUpperCase() === String(u.referral_code).toUpperCase());
  }).length;

  const referrer = u.referred_by
    ? all.find((p) => p.id === u.referred_by || (p.referral_code && String(p.referral_code).toUpperCase() === String(u.referred_by).toUpperCase()))
    : null;
  const referredByText = referrer ? `${_getUserName(referrer)} (${referrer.referral_code || '#' + getAutoId(referrer, all)})` : (u.referred_by || '');

  const gameName = u.game_name || u.in_game_name || '';
  const gameUid = u.game_uid || '';
  const countryCode = u.country_code || '+91';
  const devices = Array.isArray(u.notification_devices) ? u.notification_devices : [];

  // Analytics 6-month series
  const depSeries = _buildMonthlySeries(userDeposits, isApproved, (r) => Number(r.amount) || 0);
  const wdSeries = _buildMonthlySeries(userWithdrawals, isApproved, (r) => Number(r.amount) || 0);

  el.innerHTML = `
    <!-- Hero User Card (Exact Lavender Glow + 4 Action Buttons) -->
    <div style="background:linear-gradient(110deg,#ffffff 0%,#faf7ff 58%,#f3e8ff 100%);border:1px solid #ece8fb;border-radius:16px;padding:18px 20px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;box-shadow:0 4px 16px rgba(109,40,217,0.06);">
      <div style="display:flex;align-items:center;gap:16px;min-width:0;">
        ${_getUserAvatarHtml(u, 68, 16, 26)}
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:20px;font-weight:900;color:#1e1b4b;line-height:1.15;">${esc(name)}</span>
            <span style="background:#f3e8ff;color:#7c3aed;font-size:10px;font-weight:800;padding:2.5px 8px;border-radius:6px;">#${autoId}</span>
            ${_kycBadgeHtml(u.kyc_status)}
            ${u.is_partner ? `<span style="background:#fef3c7;color:#b45309;font-size:9px;font-weight:900;padding:2px 7px;border-radius:6px;">★ PARTNER</span>` : ''}
            ${u.role === 'player' && (u.profile_completed === false || !u.phone) ? `<span style="background:#fef3c7;color:#b45309;font-size:9px;font-weight:900;padding:2px 7px;border-radius:6px;">⏳ SETUP PENDING</span>` : ''}
            ${u.is_banned ? `<span class="status-pill status-inactive">● BANNED</span>` : ''}
            ${Number(u.pending_recovery) > 0 ? `<span style="background:#fef2f2;color:#dc2626;border:1px solid #fca5a5;font-size:9.5px;font-weight:900;padding:2.5px 8px;border-radius:6px;">RECOVERY DUE: ₹${Number(u.pending_recovery)}</span>` : ''}
          </div>
          ${u.is_banned && u.ban_reason ? `<div style="margin-top:5px;font-size:11px;font-weight:700;color:#dc2626;background:#fef2f2;border:1px solid #fecaca;padding:3px 9px;border-radius:7px;display:inline-block;">Ban Reason: ${esc(u.ban_reason)}</div>` : ''}
          ${Number(u.pending_recovery) > 0 ? `
            <div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#fff7ed;border:1px solid #fed7aa;padding:6px 10px;border-radius:8px;font-size:11px;color:#9a3412;">
              <span><strong>Auto-Recovery Pending (₹${Number(u.pending_recovery)}):</strong> ${esc(u.pending_recovery_reason || 'Will auto-deduct from next Deposit or Match Winning.')}</span>
              ${can('users_adjust_wallet') ? `<button type="button" class="act-pill" style="background:#fff;border:1px solid #fdba74;color:#c2410c;padding:2px 8px;font-size:10px;" onclick="openClearUserRecoveryModal('${u.id}')">✓ Clear Due</button>` : ''}
            </div>` : ''}
          ${(() => {
            const profFlags = _buildFraudRiskRadarMap().byUserId[u.id]?.flags || [];
            if (!profFlags.length) return '';
            return `
              <div style="margin-top:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;background:#fef2f2;border:1px solid #fecaca;padding:6px 10px;border-radius:8px;font-size:11px;color:#991b1b;">
                <strong>🛡️ Risk Radar Alerts:</strong>
                ${profFlags.map((fl) => `<span style="background:#fff;border:1px solid #fecaca;color:${fl.color};font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:6px;" title="${esc(fl.tip)}">⚠ ${fl.label}: ${esc(fl.tip)}</span>`).join('')}
              </div>`;
          })()}
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:6px;font-size:11.5px;color:#64748b;font-weight:600;">
            <span style="display:inline-flex;align-items:center;gap:5px;"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.mail}</span> ${esc(u.email || 'Not provided')}</span>
            <span style="display:inline-flex;align-items:center;gap:5px;"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.phone}</span> ${esc(u.phone || 'Not provided')}</span>
            <span style="display:inline-flex;align-items:center;gap:5px;"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.calendar}</span> Joined ${_fmtUserDateTime(u.created_at)}</span>
          </div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${can('users_edit_profile') ? `
          <button type="button" onclick="openEditUserModal('${u.id}')" style="display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:10px;border:1px solid #e2e8f0;background:#fff;color:#1e1b4b;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(15,23,42,0.04);">
            ${SZ_SVG.edit} Edit
          </button>` : ''}
        ${can('users_adjust_wallet') ? `
          <button type="button" onclick="openAdjustBalanceModal('${u.id}','wallet')" style="display:inline-flex;align-items:center;gap:6px;padding:8px 15px;border-radius:10px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(16,185,129,0.28);">
            ${SZ_SVG.wallet} Adjust Wallet
          </button>` : ''}
        ${(can('users_delete') || state.isSuperAdmin) ? `
          <button type="button" onclick="deleteUserAccount('${u.id}')" style="display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:10px;border:1px solid #fecaca;background:#fff;color:#dc2626;font-size:12px;font-weight:700;cursor:pointer;">
            ${SZ_SVG.trash} Delete
          </button>` : ''}
        ${can('users_ban') ? `
          <button type="button" onclick="toggleUserBanStatus('${u.id}', ${!u.is_banned})" style="display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:10px;border:1px solid ${u.is_banned ? '#bbf7d0' : '#e2e8f0'};background:${u.is_banned ? '#ecfdf5' : '#fff'};color:${u.is_banned ? '#059669' : '#475569'};font-size:12px;font-weight:700;cursor:pointer;">
            ${SZ_SVG.ban} ${u.is_banned ? 'Unban' : 'Ban'}
          </button>` : ''}
      </div>
    </div>

    <!-- 4 Pastel Summary KPI Cards -->
    <div class="form-grid" style="gap:12px;margin-bottom:14px;">
      <div style="background:linear-gradient(135deg,#faf5ff 0%,#f3e8ff 100%);border:1px solid #ede9fe;border-radius:14px;padding:13px 15px;display:flex;align-items:center;gap:12px;">
        <div style="width:36px;height:36px;border-radius:10px;background:#ede9fe;color:#7c3aed;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${SZ_SVG.arrowDown}</div>
        <div>
          <div style="font-size:17px;font-weight:900;color:#1e1b4b;">${_fmtMoney2(totalDeposited)}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.4px;margin-top:1px;">TOTAL DEPOSITED</div>
        </div>
      </div>

      <div style="background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%);border:1px solid #fde68a;border-radius:14px;padding:13px 15px;display:flex;align-items:center;gap:12px;">
        <div style="width:36px;height:36px;border-radius:10px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${SZ_SVG.arrowUp}</div>
        <div>
          <div style="font-size:17px;font-weight:900;color:#1e1b4b;">${_fmtMoney2(totalWithdrawn)}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.4px;margin-top:1px;">TOTAL WITHDRAWN</div>
        </div>
      </div>

      <div style="background:linear-gradient(135deg,#fff1f2 0%,#ffe4e6 100%);border:1px solid #fecdd3;border-radius:14px;padding:13px 15px;display:flex;align-items:center;gap:12px;">
        <div style="width:36px;height:36px;border-radius:10px;background:#ffe4e6;color:#e11d48;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${SZ_SVG.trophy}</div>
        <div>
          <div style="font-size:17px;font-weight:900;color:#1e1b4b;">${userEntries.length}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.4px;margin-top:1px;">TOURNAMENTS JOINED</div>
        </div>
      </div>

      <div style="background:linear-gradient(135deg,#ecfdf5 0%,#d1fae5 100%);border:1px solid #a7f3d0;border-radius:14px;padding:13px 15px;display:flex;align-items:center;gap:12px;">
        <div style="width:36px;height:36px;border-radius:10px;background:#d1fae5;color:#059669;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${SZ_SVG.users}</div>
        <div>
          <div style="font-size:17px;font-weight:900;color:#1e1b4b;">${referralsMade}</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.4px;margin-top:1px;">REFERRALS MADE</div>
        </div>
      </div>
    </div>

    <!-- 2-Column FULL DETAILS + WALLET Section -->
    <div style="display:grid;grid-template-columns:1.58fr 1fr;gap:14px;align-items:start;margin-bottom:14px;" class="user-profile-grid">
      <!-- LEFT: FULL DETAILS -->
      <div class="panel-card" style="margin-bottom:0;padding:16px 18px;">
        <div style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:900;color:#1e1b4b;letter-spacing:0.45px;margin-bottom:13px;">
          <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.idCard}</span> FULL DETAILS
        </div>

        <div class="form-grid-2" style="gap:10px;margin-bottom:10px;">
          ${_detailTile('#7c3aed', 'linear-gradient(110deg,#faf5ff 0%,#ede9fe 100%)', '<span style="font-weight:900;font-size:14px;">#</span>', 'USER ID', `<strong style="color:#1e1b4b;">#${autoId}</strong>`)}
          ${_detailTile('#0891b2', 'linear-gradient(110deg,#f0f9ff 0%,#cffafe 100%)', SZ_SVG.userSingle, 'USERNAME', `<strong style="color:#1e1b4b;">${esc(name)}</strong>`)}
          ${_detailTile('#e11d48', 'linear-gradient(110deg,#fff1f2 0%,#ffe4e6 100%)', SZ_SVG.mail, 'EMAIL', `<strong style="color:#1e1b4b;word-break:break-all;">${esc(u.email || '—')}</strong>`)}
          ${_detailTile('#10b981', 'linear-gradient(110deg,#ecfdf5 0%,#d1fae5 100%)', SZ_SVG.phone, 'PHONE', u.phone ? `<strong style="color:#1e1b4b;">${esc(u.phone)}</strong>` : `<span style="display:inline-block;background:#fff;color:#94a3b8;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:999px;">• Not provided</span>`)}
          ${_detailTile('#f59e0b', 'linear-gradient(110deg,#fffbeb 0%,#fef3c7 100%)', SZ_SVG.flag, 'COUNTRY CODE', `<strong style="color:#1e1b4b;">${esc(countryCode)}</strong>`)}
          ${_detailTile('#8b5cf6', 'linear-gradient(110deg,#f5f3ff 0%,#e9d5ff 100%)', SZ_SVG.gamepad, 'GAME NAME', gameName ? `<strong style="color:#1e1b4b;">${esc(gameName)}</strong>` : `<span style="display:inline-block;background:#fff;color:#94a3b8;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:999px;">• Not set</span>`)}
          ${_detailTile('#0ea5e9', 'linear-gradient(110deg,#f0f9ff 0%,#e0f2fe 100%)', SZ_SVG.shield, 'KYC & TIER', `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">${_kycBadgeHtml(u.kyc_status)}${u.is_partner ? `<span style="background:#fef3c7;color:#b45309;font-size:9px;font-weight:900;padding:2px 6px;border-radius:5px;">★ PARTNER</span>` : ''}</div>`)}
          ${_detailTile('#f59e0b', 'linear-gradient(110deg,#fffbeb 0%,#fef3c7 100%)', SZ_SVG.share, 'REFERRAL CODE', u.referral_code ? `<span style="display:inline-block;background:#fef08a;color:#854d0e;font-size:11px;font-weight:900;padding:2px 9px;border-radius:6px;letter-spacing:0.4px;">${esc(u.referral_code)}</span>` : `<span style="color:#94a3b8;">Not set</span>`)}
          ${_detailTile('#10b981', 'linear-gradient(110deg,#ecfdf5 0%,#d1fae5 100%)', SZ_SVG.userPlus, 'REFERRED BY', referrer ? `<button type="button" onclick="openUserProfile('${referrer.id}')" style="border:none;background:none;padding:0;cursor:pointer;font-size:12px;font-weight:800;color:#065f46;text-decoration:underline;">${esc(referredByText)} ↗</button>` : (referredByText ? `<strong style="color:#065f46;">${esc(referredByText)}</strong>` : `<span style="display:inline-block;background:#fff;color:#64748b;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:999px;">• Organic signup</span>`))}
          ${_detailTile('#7c3aed', 'linear-gradient(110deg,#faf5ff 0%,#ede9fe 100%)', SZ_SVG.calendar, 'SIGNUP DATE', `<strong style="color:#1e1b4b;">${_fmtUserDateTime(u.created_at)}</strong>`)}
        </div>

        <!-- Full-width NOTIFICATIONS Tile -->
        <div style="background:linear-gradient(110deg,#f0f9ff 0%,#e0f2fe 100%);border-left:3.5px solid #0284c7;border-radius:11px;padding:11px 13px;display:flex;align-items:flex-start;gap:11px;margin-bottom:10px;">
          <div style="width:32px;height:32px;border-radius:9px;background:#0ea5e9;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px;">${SZ_SVG.bell}</div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;text-transform:uppercase;">NOTIFICATIONS</div>
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:4px;">
              ${devices.length > 0
                ? `<span style="background:#fef9c3;color:#a16207;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:6px;">Allowed + subscribed</span>
                   <span style="background:#dcfce7;color:#15803d;font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;">• ${devices.length} eligible device(s)</span>`
                : `<span style="background:#fff;color:#64748b;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:6px;">Web / In-App Alerts Active</span>
                   <span style="background:#dcfce7;color:#15803d;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;">• Synced</span>`
              }
            </div>
            ${devices.length > 0
              ? devices.map((dv) => `<div style="font-size:10.5px;color:#334155;font-weight:600;margin-top:4px;">${esc(dv.platform || 'Device')} • ref ${esc(dv.ref || 'default')} • permission ${esc(dv.permission || 'granted')} • ${dv.updated_at ? _fmtUserDateTime(dv.updated_at) : ''}</div>`).join('')
              : `<div style="font-size:10.5px;color:#475569;font-weight:600;margin-top:4px;">In-app push &amp; tournament notifications enabled for ${esc(u.email || name)}</div>`
            }
          </div>
        </div>

        <!-- Full-width PROFILE PHOTO Tile -->
        <div style="background:linear-gradient(110deg,#fff1f2 0%,#ffe4e6 100%);border-left:3.5px solid #e11d48;border-radius:11px;padding:10px 13px;display:flex;align-items:center;justify-content:space-between;gap:11px;">
          <div style="display:flex;align-items:center;gap:11px;">
            <div style="width:32px;height:32px;border-radius:9px;background:#f43f5e;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${SZ_SVG.image}</div>
            <div>
              <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;text-transform:uppercase;">PROFILE PHOTO</div>
              <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;margin-top:2px;">${u.avatar_url ? 'Uploaded' : 'Not uploaded'}</div>
            </div>
          </div>
          ${u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="Photo" style="width:36px;height:36px;border-radius:8px;object-fit:cover;border:2px solid #fff;" />` : ''}
        </div>
      </div>

      <!-- RIGHT: WALLET CARD -->
      <div class="panel-card" style="margin-bottom:0;padding:16px 18px;display:flex;flex-direction:column;gap:11px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:900;color:#1e1b4b;letter-spacing:0.45px;">
            <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.wallet}</span> WALLET
          </div>
          ${can('users_adjust_wallet') ? `
            <button type="button" onclick="openAdjustBalanceModal('${u.id}','wallet')" style="border:none;border-radius:8px;padding:5.5px 13px;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 3px 8px rgba(124,58,237,0.26);">Adjust</button>` : ''}
        </div>

        <!-- TOTAL BALANCE -->
        <div style="background:linear-gradient(135deg,#f8fafc 0%,#f3e8ff 100%);border:1px solid #ede9fe;border-radius:12px;padding:14px 15px;display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:9.5px;font-weight:800;color:#64748b;letter-spacing:0.45px;">TOTAL BALANCE</div>
            <div style="font-size:22px;font-weight:900;color:#1e1b4b;margin-top:3px;">${_fmtMoney2(total)}</div>
          </div>
          <div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(124,58,237,0.28);">${SZ_SVG.bag}</div>
        </div>

        <!-- WALLET (MAIN) -->
        <div onclick="${can('users_adjust_wallet') ? `openAdjustBalanceModal('${u.id}','wallet')` : ''}" style="background:linear-gradient(110deg,#ecfdf5 0%,#d1fae5 100%);border:1px solid #bbf7d0;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;cursor:${can('users_adjust_wallet') ? 'pointer' : 'default'};">
          <div style="display:flex;align-items:center;gap:11px;">
            <div style="width:34px;height:34px;border-radius:10px;background:#10b981;color:#fff;display:flex;align-items:center;justify-content:center;">${SZ_SVG.wallet}</div>
            <div>
              <div style="font-size:9px;font-weight:800;color:#059669;letter-spacing:0.4px;">WALLET</div>
              <div style="font-size:15.5px;font-weight:900;color:#065f46;margin-top:1px;">${_fmtMoney2(wallet)}</div>
            </div>
          </div>
          <span style="background:rgba(255,255,255,0.75);color:#059669;font-size:9px;font-weight:800;padding:3px 8px;border-radius:6px;letter-spacing:0.4px;">MAIN</span>
        </div>

        <!-- BONUS (REWARD) -->
        <div onclick="${can('users_adjust_wallet') ? `openAdjustBalanceModal('${u.id}','bonus')` : ''}" style="background:linear-gradient(110deg,#f5f3ff 0%,#ede9fe 100%);border:1px solid #ddd6fe;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;cursor:${can('users_adjust_wallet') ? 'pointer' : 'default'};">
          <div style="display:flex;align-items:center;gap:11px;">
            <div style="width:34px;height:34px;border-radius:10px;background:#7c3aed;color:#fff;display:flex;align-items:center;justify-content:center;">${SZ_SVG.gift}</div>
            <div>
              <div style="font-size:9px;font-weight:800;color:#7c3aed;letter-spacing:0.4px;">BONUS</div>
              <div style="font-size:15.5px;font-weight:900;color:#4c1d95;margin-top:1px;">${_fmtMoney2(bonus)}</div>
            </div>
          </div>
          <span style="background:rgba(255,255,255,0.75);color:#6d28d9;font-size:9px;font-weight:800;padding:3px 8px;border-radius:6px;letter-spacing:0.4px;">REWARD</span>
        </div>

        <!-- WINNINGS (PRIZE) -->
        <div onclick="${can('users_adjust_wallet') ? `openAdjustBalanceModal('${u.id}','winnings')` : ''}" style="background:linear-gradient(110deg,#ecfeff 0%,#cffafe 100%);border:1px solid #a5f3fc;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;cursor:${can('users_adjust_wallet') ? 'pointer' : 'default'};">
          <div style="display:flex;align-items:center;gap:11px;">
            <div style="width:34px;height:34px;border-radius:10px;background:#0891b2;color:#fff;display:flex;align-items:center;justify-content:center;">${SZ_SVG.trophy}</div>
            <div>
              <div style="font-size:9px;font-weight:800;color:#0891b2;letter-spacing:0.4px;">WINNINGS</div>
              <div style="font-size:15.5px;font-weight:900;color:#155e75;margin-top:1px;">${_fmtMoney2(winnings)}</div>
            </div>
          </div>
          <span style="background:rgba(255,255,255,0.75);color:#0e7490;font-size:9px;font-weight:800;padding:3px 8px;border-radius:6px;letter-spacing:0.4px;">PRIZE</span>
        </div>
      </div>
    </div>

    <!-- ANALYTICS SECTION (Dual Smooth SVG Charts) -->
    <div class="panel-card" style="padding:16px 18px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:900;color:#1e1b4b;letter-spacing:0.45px;margin-bottom:13px;">
        <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.barChart}</span> ANALYTICS
      </div>

      <div class="form-grid-2" style="gap:14px;margin-bottom:0;">
        <div style="border:1px solid #eef0f6;border-radius:13px;padding:14px 15px;background:#fff;">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
            <div style="width:32px;height:32px;border-radius:9px;background:#ecfdf5;color:#10b981;display:flex;align-items:center;justify-content:center;">${SZ_SVG.arrowDown}</div>
            <div>
              <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.4px;">TOTAL DEPOSITS</div>
              <div style="font-size:16px;font-weight:900;color:#1e1b4b;">${_fmtMoney2(totalDeposited)}</div>
            </div>
          </div>
          ${_renderSmoothAnalyticsChart('depChart', depSeries, '#10b981', 'userDepGrad')}
        </div>

        <div style="border:1px solid #eef0f6;border-radius:13px;padding:14px 15px;background:#fff;">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
            <div style="width:32px;height:32px;border-radius:9px;background:#fef2f2;color:#ef4444;display:flex;align-items:center;justify-content:center;">${SZ_SVG.arrowUp}</div>
            <div>
              <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.4px;">TOTAL WITHDRAWALS</div>
              <div style="font-size:16px;font-weight:900;color:#1e1b4b;">${_fmtMoney2(totalWithdrawn)}</div>
            </div>
          </div>
          ${_renderSmoothAnalyticsChart('wdChart', wdSeries, '#ef4444', 'userWdGrad')}
        </div>
      </div>
    </div>

    <!-- ACTIVITY HISTORY SECTION -->
    <div class="panel-card" style="padding:16px 18px 0;overflow:hidden;">
      <div style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:900;color:#1e1b4b;letter-spacing:0.45px;margin-bottom:12px;">
        <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.history}</span> ACTIVITY HISTORY
      </div>

      ${_renderUserActivityHistoryHtml(userEntries, userDeposits, userWithdrawals, userLedger)}
    </div>
  `;
}

function _detailTile(accentColor, bgGradient, iconHtml, label, valueHtml) {
  return `
    <div style="background:${bgGradient};border-left:3.5px solid ${accentColor};border-radius:11px;padding:10px 12px;display:flex;align-items:center;gap:10px;min-width:0;">
      <div style="width:32px;height:32px;border-radius:9px;background:${accentColor};color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${iconHtml}</div>
      <div style="min-width:0;flex:1;">
        <div style="font-size:9px;font-weight:800;color:#64748b;letter-spacing:0.45px;text-transform:uppercase;">${label}</div>
        <div style="font-size:12px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;">${valueHtml}</div>
      </div>
    </div>
  `;
}

function _renderStatusChip(status) {
  const s = String(status || 'pending').toUpperCase();
  if (['APPROVED', 'COMPLETED', 'PAID', 'SUCCESS'].includes(s)) {
    return `<span class="status-pill status-active">${s}</span>`;
  }
  if (['REJECTED', 'FAILED', 'CANCELLED'].includes(s)) {
    return `<span class="status-pill status-inactive">${s}</span>`;
  }
  return `<span class="status-pill" style="background:#fffbeb;color:#d97706;">${s}</span>`;
}

function _renderUserActivityHistoryHtml(entries, deposits, withdrawals, ledger = []) {
  const tab = state.userActivityTab || 'tournaments';
  const pageSize = Number(state.userActivityPageSize) || 10;
  const activeRows = tab === 'deposits' ? deposits : tab === 'withdrawals' ? withdrawals : tab === 'ledger' ? ledger : entries;
  const totalRows = activeRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const page = Math.min(Math.max(1, Number(state.userActivityPage) || 1), totalPages);
  state.userActivityPage = page;

  const startIdx = (page - 1) * pageSize;
  const paged = activeRows.slice(startIdx, startIdx + pageSize);
  const showingText = totalRows === 0 ? 'Showing 0 of 0' : `Showing ${startIdx + paged.length} of ${totalRows}`;

  const tabBtn = (key, iconHtml, label, count) => {
    const active = tab === key;
    return `
      <button type="button" onclick="setUserActivityTab('${key}')" style="
        border:none;background:transparent;cursor:pointer;padding:8px 4px 10px;
        display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:800;
        color:${active ? '#6d28d9' : '#64748b'};
        border-bottom:2.5px solid ${active ? '#7c3aed' : 'transparent'};
        margin-bottom:-1px;
      ">
        <span style="display:inline-flex;">${iconHtml}</span>
        <span>${label}</span>
        <span style="background:${active ? '#7c3aed' : '#f1f5f9'};color:${active ? '#fff' : '#64748b'};font-size:10px;font-weight:800;padding:1.5px 7px;border-radius:999px;">${count}</span>
      </button>`;
  };

  let tableHtml = '';
  if (tab === 'tournaments') {
    tableHtml = `
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">TOURNAMENT</th>
            <th>SLOT / IGN</th>
            <th>ENTRY FEE</th>
            <th>KILLS / RANK</th>
            <th>PRIZE</th>
            <th style="padding-right:18px;">DATE</th>
          </tr>
        </thead>
        <tbody>
          ${paged.length === 0
            ? `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:28px;">No tournaments joined yet.</td></tr>`
            : paged.map((e) => {
                const t = getTourById(e.tournament_id);
                const prize = Number(e.total_prize) || ((Number(e.kills) || 0) * (Number(t?.per_kill) || 0) + (Number(e.extra_amount) || 0));
                return `
                  <tr>
                    <td style="padding-left:18px;font-weight:800;color:#1e1b4b;">${esc(t?.title || 'Tournament')}</td>
                    <td style="color:#64748b;">${esc(e.slot_label || '—')} • ${esc(e.in_game_name || '—')}</td>
                    <td style="font-weight:800;color:#1e1b4b;">${_fmtMoney2(e.entry_fee_paid)}</td>
                    <td style="color:#475569;">${Number(e.kills) || 0} Kills • #${Number(e.rank_pos) || '-'}</td>
                    <td style="font-weight:800;color:${prize > 0 ? '#059669' : '#64748b'};">${_fmtMoney2(prize)}</td>
                    <td style="padding-right:18px;color:#64748b;white-space:nowrap;">${_fmtUserDateTime(e.created_at)}</td>
                  </tr>`;
              }).join('')
          }
        </tbody>
      </table>`;
  } else if (tab === 'deposits') {
    tableHtml = `
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">AMOUNT</th>
            <th>STATUS</th>
            <th>UTR / TRANSACTION ID</th>
            <th style="padding-right:18px;">DATE</th>
          </tr>
        </thead>
        <tbody>
          ${paged.length === 0
            ? `<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:28px;">No deposit requests found.</td></tr>`
            : paged.map((d) => `
                <tr>
                  <td style="padding-left:18px;font-weight:800;color:#1e1b4b;">${_fmtMoney2(d.amount)}</td>
                  <td>${_renderStatusChip(d.status)}</td>
                  <td style="font-family:monospace;font-size:11.5px;color:#475569;">${esc(d.utr || d.utr_number || d.transaction_id || d.reference_id || '—')}</td>
                  <td style="padding-right:18px;color:#64748b;white-space:nowrap;">${_fmtUserDateTime(d.created_at)}</td>
                </tr>`).join('')
          }
        </tbody>
      </table>`;
  } else if (tab === 'withdrawals') {
    tableHtml = `
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">AMOUNT</th>
            <th>STATUS</th>
            <th>PAYOUT DETAILS</th>
            <th style="padding-right:18px;">DATE</th>
          </tr>
        </thead>
        <tbody>
          ${paged.length === 0
            ? `<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:28px;">No withdrawal requests found.</td></tr>`
            : paged.map((w) => `
                <tr>
                  <td style="padding-left:18px;font-weight:800;color:#1e1b4b;">${_fmtMoney2(w.amount)}</td>
                  <td>${_renderStatusChip(w.status)}</td>
                  <td style="color:#475569;font-size:11.5px;">${esc(_fmtBankDetails(w))}</td>
                  <td style="padding-right:18px;color:#64748b;white-space:nowrap;">${_fmtUserDateTime(w.created_at)}</td>
                </tr>`).join('')
          }
        </tbody>
      </table>`;
  } else {
    tableHtml = `
      <table>
        <thead>
          <tr>
            <th style="padding-left:18px;">TYPE</th>
            <th>DESCRIPTION / REASON</th>
            <th>AMOUNT</th>
            <th>STATUS</th>
            <th style="padding-right:18px;">DATE</th>
          </tr>
        </thead>
        <tbody>
          ${paged.length === 0
            ? `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:28px;">No wallet ledger entries found.</td></tr>`
            : paged.map((tx) => {
                const amt = Number(tx.amount) || 0;
                const tType = String(tx.type || 'txn').toLowerCase();
                const isDebit = amt < 0 || ['tournament_entry', 'withdrawal', 'debit', 'deduct'].includes(tType);
                return `
                  <tr>
                    <td style="padding-left:18px;"><span class="kpi-badge b-purple" style="text-transform:uppercase;">${esc(tType.replace(/_/g, ' '))}</span></td>
                    <td style="color:#334155;font-size:11.5px;max-width:260px;">
                      <div style="font-weight:700;">${esc(tx.description || tx.title || '—')}</div>
                      ${tx.remark ? `<div style="font-size:10.5px;color:#64748b;">Note: ${esc(tx.remark)}</div>` : ''}
                    </td>
                    <td style="font-weight:900;color:${isDebit ? '#dc2626' : '#059669'};white-space:nowrap;">${isDebit ? '−' : '+'}${_fmtMoney2(Math.abs(amt))}</td>
                    <td>${_renderStatusChip(tx.status || 'success')}</td>
                    <td style="padding-right:18px;color:#64748b;white-space:nowrap;">${_fmtUserDateTime(tx.created_at)}</td>
                  </tr>`;
              }).join('')
          }
        </tbody>
      </table>`;
  }

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #eef0f6;margin-bottom:0;">
      <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
        ${tabBtn('tournaments', SZ_SVG.trophy, 'Tournaments', entries.length)}
        ${tabBtn('deposits', SZ_SVG.arrowDown, 'Deposits', deposits.length)}
        ${tabBtn('withdrawals', SZ_SVG.arrowUp, 'Withdrawals', withdrawals.length)}
        ${tabBtn('ledger', SZ_SVG.swapArrows, 'Wallet Ledger', ledger.length)}
      </div>

      <div style="display:flex;align-items:center;gap:10px;padding-bottom:8px;">
        <span style="font-size:11px;font-weight:600;color:#94a3b8;">${showingText}</span>
        <div style="display:inline-flex;align-items:center;background:#f8fafc;border:1px solid #eef0f6;border-radius:8px;padding:2px;">
          ${[10, 25, 50].map((n) => `
            <button type="button" onclick="setUserActivityPageSize(${n})" style="
              border:none;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:800;cursor:pointer;
              background:${pageSize === n ? '#ede9fe' : 'transparent'};
              color:${pageSize === n ? '#6d28d9' : '#64748b'};
            ">${n}</button>`).join('')}
        </div>
        ${totalPages > 1 ? `
          <div style="display:inline-flex;gap:4px;">
            <button type="button" ${page <= 1 ? 'disabled' : ''} onclick="setUserActivityPage(${page - 1})" class="act-pill" style="background:#f1f5f9;color:#475569;padding:3px 8px;">‹</button>
            <button type="button" ${page >= totalPages ? 'disabled' : ''} onclick="setUserActivityPage(${page + 1})" class="act-pill" style="background:#f1f5f9;color:#475569;padding:3px 8px;">›</button>
          </div>` : ''}
      </div>
    </div>

    <div class="table-wrap" style="margin:0 -18px;">
      ${tableHtml}
    </div>
  `;
}

function setUserActivityTab(tab) {
  state.userActivityTab = tab;
  state.userActivityPage = 1;
  renderPage();
}

function setUserActivityPageSize(size) {
  state.userActivityPageSize = size;
  state.userActivityPage = 1;
  renderPage();
}

function setUserActivityPage(p) {
  state.userActivityPage = p;
  renderPage();
}

// ==================== 3. EDIT USER MODAL (EXACT SCREENSHOT 8 + PHOTO UPLOAD/REMOVE) ====================
function openEditUserModal(userId) {
  const u = getProfileById(userId);
  if (!u) return;
  _pendingUserPhotoFile = null;
  _editUserPhotoRemoved = false;

  const name = _getUserName(u);
  const { wallet, bonus, winnings } = _getUserBalances(u);

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:30px;height:30px;border-radius:9px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.edit}</div>
        <div>
          <div style="font-size:14px;font-weight:900;color:#1e1b4b;">Edit User</div>
          <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Update ${esc(name)}'s profile details</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
    </div>

    <div class="modal-body" style="padding:18px 20px;gap:14px;background:#fff;">
      <!-- Profile Photo Upload + Live Preview + Remove -->
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:#f8fafc;border:1px solid #eef0f6;border-radius:12px;padding:11px 13px;">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;">
          <div id="euAvatarWrap" style="position:relative;flex-shrink:0;">
            ${_getUserAvatarHtml(u, 48, 12, 18)}
          </div>
          <div>
            <div style="font-size:11.5px;font-weight:800;color:#1e1b4b;">Profile Photo</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:1px;">JPG / PNG / WEBP · max 3 MB</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <input type="file" id="euPhotoInput" accept="image/png,image/jpeg,image/webp" style="display:none;" onchange="handleEditUserPhotoPick(event)" />
          <button type="button" class="act-pill act-edit" onclick="document.getElementById('euPhotoInput').click()">Upload</button>
          <button type="button" id="euRemovePhotoBtn" class="act-pill act-delete" style="${u.avatar_url ? '' : 'display:none;'}" onclick="removeEditUserPhoto('${escJs(name)}')">✕ Remove</button>
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom:0;gap:12px;">
        <div>
          <label class="field-label">USERNAME</label>
          <input id="euName" class="input-field" value="${esc(name)}" placeholder="Username" />
        </div>
        <div>
          <label class="field-label">EMAIL</label>
          <input id="euEmail" class="input-field" value="${esc(u.email || '')}" placeholder="email@example.com" />
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom:0;gap:12px;">
        <div>
          <label class="field-label">IN-GAME NAME (IGN)</label>
          <input id="euIgn" class="input-field" value="${esc(u.in_game_name || '')}" placeholder="Exact BGMI IGN" />
        </div>
        <div>
          <label class="field-label">KYC VERIFICATION STATUS</label>
          <select id="euKyc" class="select-field">
            ${['Unverified', 'Pending', 'Verified'].map((k) => `<option value="${k}" ${_normalizeKycStatus(u.kyc_status) === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom:0;gap:12px;">
        <div>
          <label class="field-label">PHONE</label>
          <input id="euPhone" class="input-field" value="${esc(u.phone || '')}" placeholder="Not provided" />
        </div>
        <div>
          <label class="field-label">REFERRAL CODE (CUSTOM CREATOR CODE)</label>
          <input id="euRef" class="input-field" style="text-transform:uppercase;" value="${esc(u.referral_code || '')}" placeholder="e.g. KIRANPRO" />
        </div>
      </div>

      ${state.isSuperAdmin ? `
      <div style="background:#faf7ff;border:1px solid #e9d5ff;border-radius:11px;padding:11px 13px;display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:11.5px;font-weight:800;color:#5b21b6;">
          <input type="checkbox" id="euIsPartner" ${u.is_partner ? 'checked' : ''} style="width:15px;height:15px;accent-color:#7c3aed;" />
          <span>Creator / Partner Tier (Unlimited Referrals)</span>
        </label>
        <div>
          <label class="field-label" style="margin-bottom:4px;">CUSTOM REFERRAL BONUS (₹, BLANK = DEFAULT)</label>
          <input id="euRefBonusOverride" type="number" min="0" class="input-field" value="${u.referral_bonus_override != null ? esc(u.referral_bonus_override) : ''}" placeholder="Default (${Number(state.settings?.referral_bonus ?? 15)} C)" />
        </div>
      </div>` : ''}

      <!-- Read-Only Balances (Exact Screenshot 8) -->
      <div class="form-grid-2" style="margin-bottom:0;gap:12px;">
        <div>
          <label class="field-label">WALLET BALANCE</label>
          <input class="input-field" value="${_fmtMoney2(wallet)}" disabled style="background:#f8fafc;color:#475569;font-weight:700;cursor:not-allowed;" />
        </div>
        <div>
          <label class="field-label">BONUS BALANCE</label>
          <input class="input-field" value="${_fmtMoney2(bonus)}" disabled style="background:#f8fafc;color:#475569;font-weight:700;cursor:not-allowed;" />
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom:0;gap:12px;">
        <div>
          <label class="field-label">WINNING BALANCE</label>
          <input class="input-field" value="${_fmtMoney2(winnings)}" disabled style="background:#f8fafc;color:#475569;font-weight:700;cursor:not-allowed;" />
        </div>
        <div></div>
      </div>

      <!-- Read-only notice -->
      <div style="font-size:11px;line-height:1.5;color:#64748b;">
        <div style="font-size:10px;font-weight:900;color:#475569;letter-spacing:0.4px;text-transform:uppercase;margin-bottom:3px;">BALANCES ARE READ-ONLY HERE</div>
        Use <strong style="color:#1e1b4b;">Wallet Adjust</strong> to add / remove money. Every adjustment needs a reason and is written to the user's ledger and the audit log.
      </div>

      <div style="display:flex;align-items:center;gap:10px;margin-top:4px;">
        <button id="euSaveBtn" type="button" class="btn-purple btn-sm" style="padding:9px 18px;border-radius:10px;" onclick="saveEditUserProfile('${u.id}')">${SZ_SVG.save} Save Changes</button>
        <button type="button" onclick="closeModal()" style="padding:9px 16px;border-radius:10px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;font-weight:700;cursor:pointer;">Cancel</button>
      </div>
    </div>
  `);
}

function handleEditUserPhotoPick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) return showToast('Please select a JPG, PNG, or WEBP image.', 'err');
  if (file.size > 3 * 1024 * 1024) return showToast('Profile photo must be under 3 MB.', 'err');

  _pendingUserPhotoFile = file;
  _editUserPhotoRemoved = false;
  const url = URL.createObjectURL(file);
  const wrap = document.getElementById('euAvatarWrap');
  if (wrap) {
    wrap.innerHTML = `<img src="${url}" alt="Preview" style="width:48px;height:48px;border-radius:12px;object-fit:cover;display:block;border:2px solid #fff;box-shadow:0 4px 10px rgba(109,40,217,0.16);" />`;
  }
  const remBtn = document.getElementById('euRemovePhotoBtn');
  if (remBtn) remBtn.style.display = 'inline-flex';
}

function removeEditUserPhoto(fallbackName) {
  _pendingUserPhotoFile = null;
  _editUserPhotoRemoved = true;
  const fi = document.getElementById('euPhotoInput');
  if (fi) fi.value = '';
  const initial = ((fallbackName || 'U')[0] || 'U').toUpperCase();
  const wrap = document.getElementById('euAvatarWrap');
  if (wrap) {
    wrap.innerHTML = `<div style="width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,#7c3aed,#5b21b6);color:#fff;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;">${esc(initial)}</div>`;
  }
  const remBtn = document.getElementById('euRemovePhotoBtn');
  if (remBtn) remBtn.style.display = 'none';
}

async function saveEditUserProfile(userId) {
  if (!can('users_edit_profile')) return showToast('Permission denied to edit user profiles.', 'err');
  const u = getProfileById(userId);
  if (!u) return;

  const btn = document.getElementById('euSaveBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingUserPhotoFile ? 'Uploading...' : 'Saving...';
  }

  try {
    let avatarUrl = _editUserPhotoRemoved ? '' : (u.avatar_url || '');
    if (_pendingUserPhotoFile) {
      avatarUrl = await uploadMediaImage(_pendingUserPhotoFile, 'avatars');
    }

    const partnerEl = document.getElementById('euIsPartner');
    const overrideEl = document.getElementById('euRefBonusOverride');
    const overrideRaw = overrideEl ? overrideEl.value.trim() : '';
    const refBonusOverride = overrideRaw === '' ? null : Math.max(0, parseInt(overrideRaw, 10) || 0);

    const ignVal = (document.getElementById('euIgn')?.value || '').trim();
    const kycVal = _normalizeKycStatus(document.getElementById('euKyc')?.value || u.kyc_status);
    let rawPhone = document.getElementById('euPhone').value.trim();
    let cleanPhone = rawPhone.replace(/\D/g, '');
    if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) cleanPhone = cleanPhone.slice(2);
    else if (cleanPhone.length === 11 && cleanPhone.startsWith('0')) cleanPhone = cleanPhone.slice(1);
    if (rawPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
      throw new Error('Mobile number must be a valid 10-digit Indian number (or leave blank).');
    }

    const payload = {
      full_name: document.getElementById('euName').value.trim() || u.full_name,
      in_game_name: ignVal || u.in_game_name || '',
      email: document.getElementById('euEmail').value.trim() || u.email,
      phone: rawPhone ? cleanPhone : '',
      referral_code: document.getElementById('euRef').value.trim().toUpperCase(),
      kyc_status: kycVal,
      avatar_url: avatarUrl,
    };
    if (state.isSuperAdmin && partnerEl) {
      payload.is_partner = Boolean(partnerEl.checked);
      payload.referral_bonus_override = refBonusOverride;
    }

    // Primary: SECURITY DEFINER RPC (bypasses RLS silent-0-row trap)
    let rpcParams = {
      p_user_id: userId,
      p_full_name: payload.full_name,
      p_email: payload.email,
      p_phone: payload.phone,
      p_referral_code: payload.referral_code,
      p_avatar_url: payload.avatar_url,
      p_kyc_status: payload.kyc_status,
      p_in_game_name: payload.in_game_name,
    };
    if (state.isSuperAdmin && partnerEl) {
      rpcParams.p_is_partner = payload.is_partner;
      rpcParams.p_referral_bonus_override = payload.referral_bonus_override;
    }

    let { data: rpcData, error: rpcErr } = await sb.rpc('admin_update_user_profile', rpcParams);
    if (rpcErr && /p_kyc_status|p_in_game_name|p_is_partner|p_referral_bonus_override|function.*admin_update_user_profile/i.test(rpcErr.message || '')) {
      const { p_kyc_status, p_in_game_name, p_is_partner, p_referral_bonus_override, ...baseRpc } = rpcParams;
      const retryRpc = await sb.rpc('admin_update_user_profile', baseRpc);
      rpcData = retryRpc.data;
      rpcErr = retryRpc.error;
    }

    if (rpcErr && /admin_update_user_profile/i.test(rpcErr.message || '')) {
      // Fallback to direct update with .select() verification so 0-row RLS blocks throw a real error
      const { data: rows, error } = await sb
        .from('profiles')
        .update(payload)
        .eq('id', userId)
        .select('id');
      if (error) throw error;
      if (!rows || rows.length === 0) {
        throw new Error('Database blocked this update (RLS). Run the 1-time Ban & Profile Fix SQL in Supabase.');
      }
    } else if (rpcErr) {
      throw rpcErr;
    }

    Object.assign(u, payload);
    _pendingUserPhotoFile = null;
    _editUserPhotoRemoved = false;
    closeModal();
    renderPage();
    showToast('User profile updated!');
    logActivity('users', `Updated profile for ${payload.full_name}`, 'Users');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to update user.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${SZ_SVG.save} Save Changes`;
    }
  }
}

// ==================== 4. ADJUST BALANCE MODAL (EXACT SCREENSHOT 9) ====================
function openAdjustBalanceModal(userId, initialField = 'wallet') {
  const u = getProfileById(userId);
  if (!u) return;

  _adjustBalanceState = {
    userId,
    field: initialField || 'wallet',
    action: 'add',
  };

  _renderAdjustBalanceModal(u);
}

function _renderAdjustBalanceModal(u) {
  const s = _adjustBalanceState;
  const name = _getUserName(u);
  const { wallet, bonus, winnings } = _getUserBalances(u);
  const prevAmt = document.getElementById('abAmount')?.value || '';
  const prevReason = document.getElementById('abReason')?.value || '';

  const fields = [
    {
      key: 'wallet',
      label: 'WALLET',
      val: wallet,
      icon: SZ_SVG.wallet,
      selBg: '#ecfdf5',
      selBorder: '#10b981',
      selColor: '#059669',
    },
    {
      key: 'bonus',
      label: 'BONUS',
      val: bonus,
      icon: SZ_SVG.gift,
      selBg: '#f5f3ff',
      selBorder: '#7c3aed',
      selColor: '#6d28d9',
    },
    {
      key: 'winnings',
      label: 'WINNINGS',
      val: winnings,
      icon: SZ_SVG.trophy,
      selBg: '#ecfeff',
      selBorder: '#0891b2',
      selColor: '#0e7490',
    },
  ];

  openCustomModal(`
    <!-- Soft Lavender Header -->
    <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;background:linear-gradient(110deg,#f5f3ff 0%,#faf7ff 60%,#ffffff 100%);border-bottom:1px solid #f1f5f9;">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(124,58,237,0.3);">${SZ_SVG.scale}</div>
        <div>
          <div style="font-size:15px;font-weight:900;color:#1e1b4b;">Adjust Balance</div>
          <div style="font-size:11.5px;color:#64748b;font-weight:500;margin-top:1px;">Add or deduct ${esc(name)}'s balance</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:30px;height:30px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#64748b;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
    </div>

    <div class="modal-body" style="padding:18px 20px;gap:15px;background:#fff;">
      <!-- WALLET FIELD (3 Selectable Cards) -->
      <div>
        <label class="field-label" style="margin-bottom:8px;">WALLET FIELD</label>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          ${fields.map((f) => {
            const active = s.field === f.key;
            return `
              <button
                type="button"
                onclick="selectAdjustField('${f.key}')"
                style="
                  padding:13px 8px;border-radius:12px;cursor:pointer;text-align:center;transition:all 0.14s;
                  border:1.6px solid ${active ? f.selBorder : '#eef0f6'};
                  background:${active ? f.selBg : '#f8fafc'};
                  color:${active ? f.selColor : '#64748b'};
                "
              >
                <div style="display:flex;justify-content:center;margin-bottom:5px;">${f.icon}</div>
                <div style="font-size:10px;font-weight:800;letter-spacing:0.45px;">${f.label}</div>
                <div style="font-size:13px;font-weight:900;margin-top:2px;color:${active ? f.selColor : '#475569'};">${_fmtMoney2(f.val)}</div>
              </button>`;
          }).join('')}
        </div>
      </div>

      <!-- AMOUNT (₹) -->
      <div>
        <label class="field-label">AMOUNT (₹)</label>
        <input id="abAmount" type="number" min="0" step="0.01" class="input-field" value="${esc(prevAmt)}" placeholder="0.00" style="background:#f8fafc;border-color:#eef0f6;font-size:13.5px;font-weight:700;padding:10px 12px;" />
      </div>

      <!-- ACTION (+ Add / - Subtract) -->
      <div>
        <label class="field-label">ACTION</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0;background:#f1f5f9;border-radius:10px;padding:3px;">
          <button
            type="button"
            onclick="selectAdjustAction('add')"
            style="
              padding:9px 12px;border:none;border-radius:8px;font-size:12.5px;font-weight:800;cursor:pointer;transition:all 0.14s;
              background:${s.action === 'add' ? 'linear-gradient(135deg,#22c55e,#16a34a)' : 'transparent'};
              color:${s.action === 'add' ? '#fff' : '#475569'};
              box-shadow:${s.action === 'add' ? '0 3px 10px rgba(22,163,74,0.28)' : 'none'};
            "
          >+ Add</button>
          <button
            type="button"
            onclick="selectAdjustAction('subtract')"
            style="
              padding:9px 12px;border:none;border-radius:8px;font-size:12.5px;font-weight:800;cursor:pointer;transition:all 0.14s;
              background:${s.action === 'subtract' ? 'linear-gradient(135deg,#ef4444,#dc2626)' : 'transparent'};
              color:${s.action === 'subtract' ? '#fff' : '#475569'};
              box-shadow:${s.action === 'subtract' ? '0 3px 10px rgba(220,38,38,0.28)' : 'none'};
            "
          >− Subtract</button>
        </div>
      </div>

      <!-- REASON (REQUIRED) -->
      <div>
        <label class="field-label">REASON (REQUIRED)</label>
        <input id="abReason" class="input-field" value="${esc(prevReason)}" placeholder="e.g. Refund for failed entry / corrected over-credit" style="background:#f8fafc;border-color:#eef0f6;padding:10px 12px;" />
      </div>

      <!-- Apply & Cancel -->
      <div style="display:flex;align-items:center;gap:10px;margin-top:2px;">
        <button
          id="abApplyBtn"
          type="button"
          onclick="applyUserWalletAdjustment()"
          style="padding:9.5px 20px;border:none;border-radius:10px;background:linear-gradient(135deg,#22c55e,#16a34a);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(22,163,74,0.28);"
        >✓ Apply</button>
        <button
          type="button"
          onclick="closeModal()"
          style="padding:9.5px 18px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;color:#475569;font-size:12.5px;font-weight:700;cursor:pointer;"
        >Cancel</button>
      </div>
    </div>
  `);
}

function selectAdjustField(field) {
  _adjustBalanceState.field = field;
  const u = getProfileById(_adjustBalanceState.userId);
  if (u) _renderAdjustBalanceModal(u);
}

function selectAdjustAction(action) {
  _adjustBalanceState.action = action;
  const u = getProfileById(_adjustBalanceState.userId);
  if (u) _renderAdjustBalanceModal(u);
}

async function applyUserWalletAdjustment() {
  if (!can('users_adjust_wallet')) return showToast('Permission denied to adjust wallets.', 'err');
  const { userId, field, action } = _adjustBalanceState;
  const amount = parseFloat(document.getElementById('abAmount')?.value || '0');
  const reason = (document.getElementById('abReason')?.value || '').trim();

  if (!amount || amount <= 0) return showToast('Enter a valid amount greater than 0.', 'err');
  if (!reason) return showToast('Reason is required for every wallet adjustment.', 'err');

  const btn = document.getElementById('abApplyBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Applying...';
  }

  try {
    const { data, error } = await sb.rpc('admin_adjust_user_wallet', {
      p_user_id: userId,
      p_field: field,
      p_action: action,
      p_amount: amount,
      p_reason: reason,
    });

    if (error) {
      if (/admin_adjust_user_wallet/i.test(error.message || '')) {
        throw new Error('Run the 1-time Users Wallet SQL in Supabase first.');
      }
      throw error;
    }

    closeModal();
    const sign = action === 'add' ? '+' : '−';
    showToast(`Balance updated (${sign}${_fmtMoney2(amount)} in ${field.toUpperCase()})!`);
    logActivity('wallet_adjust', `${sign}${_fmtMoney2(amount)} ${field} for user ${userId}: ${reason}`, 'Users');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Wallet adjustment failed.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '✓ Apply';
    }
  }
}

// ==================== 5. BAN / UNBAN & DELETE USER ====================
async function toggleUserBanStatus(userId, banFlag) {
  if (!can('users_ban')) return showToast('Permission denied to ban/unban users.', 'err');
  const u = getProfileById(userId);
  if (!u) return;
  if (u.id === state.profile?.id) return showToast('You cannot ban your own account.', 'err');
  if (u.role === 'super_admin') return showToast('Cannot ban a Super Admin account.', 'err');

  const desiredBan = Boolean(banFlag);
  const verb = desiredBan ? 'Ban' : 'Unban';
  let banReason = '';

  if (desiredBan) {
    const entered = prompt(`Enter reason for banning "${_getUserName(u)}" (shown to the player):`, u.ban_reason || 'Violation of Fair Play / Terms');
    if (entered === null) return;
    banReason = String(entered || '').trim() || 'Violation of Fair Play / Terms';
  } else {
    if (!confirm(`Unban user "${_getUserName(u)}" and restore full access?`)) return;
  }

  try {
    let { data: rpcData, error: rpcErr } = await sb.rpc('admin_set_user_ban', {
      p_user_id: userId,
      p_is_banned: desiredBan,
      p_ban_reason: desiredBan ? banReason : '',
    });

    if (rpcErr && /p_ban_reason|function.*admin_set_user_ban/i.test(rpcErr.message || '')) {
      const retryRpc = await sb.rpc('admin_set_user_ban', {
        p_user_id: userId,
        p_is_banned: desiredBan,
      });
      rpcData = retryRpc.data;
      rpcErr = retryRpc.error;
    }

    if (rpcErr && /admin_set_user_ban/i.test(rpcErr.message || '')) {
      const { data: rows, error } = await sb
        .from('profiles')
        .update({ is_banned: desiredBan, ban_reason: desiredBan ? banReason : '' })
        .eq('id', userId)
        .select('id, is_banned');

      if (error) throw error;
      if (!rows || rows.length === 0) {
        throw new Error('Status NOT updated: Supabase RLS blocked the change. Run the v4.4 SQL first.');
      }
    } else if (rpcErr) {
      throw rpcErr;
    }

    u.is_banned = desiredBan;
    u.ban_reason = desiredBan ? banReason : '';
    renderPage();
    showToast(`User ${desiredBan ? 'banned' : 'unbanned'} successfully.`);
    logActivity('users', `${verb}ned user ${_getUserName(u)}${banReason ? ` (${banReason})` : ''}`, 'Users');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || `Failed to ${verb.toLowerCase()} user.`, 'err');
  }
}

async function deleteUserAccount(userId) {
  if (!can('users_delete') && !state.isSuperAdmin) {
    return showToast('Permission denied: Delete Players permission required.', 'err');
  }
  const u = getProfileById(userId);
  if (!u) return;
  if (u.id === state.profile?.id) return showToast('You cannot delete your own account.', 'err');
  if (u.role === 'super_admin') return showToast('Cannot delete a Super Admin account.', 'err');

  const { total } = _getUserBalances(u);
  const warn = total > 0
    ? `User "${_getUserName(u)}" still has ${_fmtMoney2(total)} balance. Permanently delete this user profile?`
    : `Permanently delete user "${_getUserName(u)}"? This cannot be undone.`;
  if (!confirm(warn)) return;

  try {
    let { error: rpcErr } = await sb.rpc('admin_delete_user', { p_user_id: userId });

    if (rpcErr && /admin_delete_user/i.test(rpcErr.message || '')) {
      const { data: rows, error } = await sb
        .from('profiles')
        .delete()
        .eq('id', userId)
        .select('id');
      if (error) throw error;
      if (!rows || rows.length === 0) {
        throw new Error('User NOT deleted: Supabase RLS blocked delete. Run the v4.4 SQL first.');
      }
    } else if (rpcErr) {
      throw rpcErr;
    }

    state.profiles = state.profiles.filter((p) => p.id !== userId);
    state.usersView = 'list';
    state.selectedUserId = null;
    renderPage();
    showToast('User deleted.');
    logActivity('users', `Deleted user ${_getUserName(u)}`, 'Users');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to delete user.', 'err');
  }
}


// ---------- Clear / Waive User Pending Recovery Due Modal ----------
function openClearUserRecoveryModal(userId) {
  const u = getProfileById(userId);
  if (!u || !(Number(u.pending_recovery) > 0)) return;
  const due = Number(u.pending_recovery) || 0;
  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="font-size:13px;font-weight:900;color:var(--text-dark);">CLEAR PENDING RECOVERY DUE</div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;">✕</button>
    </div>
    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:10px 12px;font-size:12px;color:#9a3412;">
        <div><strong>Player:</strong> ${esc(_getUserName(u))} • <strong>Pending Due:</strong> ₹${due}</div>
        ${u.pending_recovery_reason ? `<div style="margin-top:3px;font-size:11px;"><strong>Original Reason:</strong> ${esc(u.pending_recovery_reason)}</div>` : ''}
      </div>
      <div>
        <label class="field-label">REASON FOR CLEARING / WAIVING DUE</label>
        <input id="clearRecReason" class="input-field" value="Waived by Admin after verification" placeholder="Enter exact reason shown to player..." />
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn-purple btn-sm btn-outline" onclick="closeModal()">Cancel</button>
        <button id="clearRecConfirmBtn" type="button" class="btn-purple btn-sm btn-green" onclick="confirmClearUserRecovery('${u.id}')">✓ Clear ₹${due} Due</button>
      </div>
    </div>
  `);
}

async function confirmClearUserRecovery(userId) {
  const reason = (document.getElementById('clearRecReason')?.value || '').trim();
  const btn = document.getElementById('clearRecConfirmBtn');
  if (!reason) return showToast('Enter a reason for clearing the due.', 'err');
  if (btn) { btn.disabled = true; btn.textContent = 'Clearing...'; }
  try {
    const { data, error } = await sb.rpc('admin_clear_user_recovery', {
      p_user_id: userId,
      p_reason: reason,
    });
    if (error) throw error;
    closeModal();
    showToast(`Cleared ₹${data?.cleared_amount || 0} pending recovery due!`);
    logActivity('wallet', `Cleared pending recovery due for user ${userId}: ${reason}`, 'Users');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to clear recovery due.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✓ Clear Due'; }
  }
}
