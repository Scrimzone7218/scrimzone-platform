// ============================================================================
// SCRIMZONE ADMIN MODULE — APP SETTINGS, STAFF CONTROL, ACTIVITY & SECURITY/2FA
// ============================================================================

function renderSettingsPage(el) {
  const s = state.settings;
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">⚙️ Global ScrimZone Settings</div></div>
      <div class="form-grid-3">
        <div><label class="field-label">Brand Name</label><input id="setBrand" class="input-field" value="${esc(s.brand_name || 'ScrimZone')}" /></div>
        <div><label class="field-label">Official Support Email</label><input id="setEmail" class="input-field" value="${esc(s.support_email || '')}" /></div>
        <div><label class="field-label">Support Hours</label><input id="setHours" class="input-field" value="${esc(s.support_hours || '')}" /></div>
        <div><label class="field-label">Official UPI ID (Deposits)</label><input id="setUpi" class="input-field" value="${esc(s.upi_id || '')}" placeholder="scrimzone@upi" /></div>
        <div><label class="field-label">UPI QR Image URL (Optional)</label><input id="setQr" class="input-field" value="${esc(s.upi_qr_url || '')}" placeholder="https://..." /></div>
        <div><label class="field-label">Min Deposit (Coins)</label><input id="setMinDep" type="number" class="input-field" value="${s.min_deposit ?? 10}" /></div>
        <div><label class="field-label">Min Withdrawal (Coins)</label><input id="setMinWd" type="number" class="input-field" value="${s.min_withdrawal ?? 10}" /></div>
        <div><label class="field-label">Referral Bonus (Coins)</label><input id="setRef" type="number" class="input-field" value="${s.referral_bonus ?? 15}" /></div>
        <div style="display:flex;align-items:flex-end;">
          <label class="perm-check" style="margin-bottom:8px;"><input type="checkbox" id="setMaint" ${s.maintenance_mode ? 'checked' : ''} /> Maintenance Mode</label>
        </div>
        <div><label class="field-label">Telegram Support URL</label><input id="setTg" class="input-field" value="${esc(s.telegram_url || '')}" placeholder="https://t.me/..." /></div>
        <div><label class="field-label">WhatsApp Support URL</label><input id="setWa" class="input-field" value="${esc(s.whatsapp_url || '')}" placeholder="https://wa.me/..." /></div>
      </div>
      <div style="margin-bottom:12px;"><label class="field-label">Home Marquee Ticker Text</label><input id="setMarquee" class="input-field" value="${esc(s.marquee_text || '')}" /></div>
      <div class="form-grid-2">
        <div><label class="field-label">Privacy Policy</label><textarea id="setPrivacy" rows="4" class="textarea-field">${esc(s.privacy_policy || '')}</textarea></div>
        <div><label class="field-label">Terms &amp; Conditions</label><textarea id="setTerms" rows="4" class="textarea-field">${esc(s.terms_conditions || '')}</textarea></div>
      </div>
      <button class="btn-purple btn-sm" onclick="saveAppSettings()">💾 Save All Settings</button>
    </div>`;
}

async function saveAppSettings() {
  const payload = {
    brand_name: document.getElementById('setBrand').value.trim() || 'ScrimZone',
    support_email: document.getElementById('setEmail').value.trim(),
    support_hours: document.getElementById('setHours').value.trim(),
    upi_id: document.getElementById('setUpi').value.trim(),
    upi_qr_url: document.getElementById('setQr').value.trim(),
    min_deposit: parseInt(document.getElementById('setMinDep').value, 10) || 10,
    min_withdrawal: parseInt(document.getElementById('setMinWd').value, 10) || 10,
    referral_bonus: parseInt(document.getElementById('setRef').value, 10) || 15,
    maintenance_mode: document.getElementById('setMaint').checked,
    telegram_url: document.getElementById('setTg').value.trim(),
    whatsapp_url: document.getElementById('setWa').value.trim(),
    marquee_text: document.getElementById('setMarquee').value.trim(),
    privacy_policy: document.getElementById('setPrivacy').value.trim(),
    terms_conditions: document.getElementById('setTerms').value.trim(),
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb.from('app_settings').update(payload).eq('id', 1);
  if (error) return showToast(error.message, 'err');
  showToast('App Settings saved live!');
  logActivity('settings', 'Updated global App Settings', 'App Settings');
  syncAllData(false);
}

function renderPermMatrixHtml(prefix, permsObj = {}, allowedModes = []) {
  return `
    <div class="perm-grid">
      ${PERMISSION_GROUPS.map((g) => `
        <div class="perm-group">
          <div class="perm-group-title">${g.title}</div>
          ${g.items.map((it) => `
            <label class="perm-check">
              <input type="checkbox" class="${prefix}-perm" data-key="${it.key}" ${permsObj[it.key] ? 'checked' : ''} />
              <span>${it.label}</span>
            </label>`).join('')}
        </div>`).join('')}
      <div class="perm-group">
        <div class="perm-group-title">Allowed Game Modes</div>
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">Applies if "Access ALL Game Modes" is unchecked:</div>
        ${state.gameModes.map((m) => `
          <label class="perm-check">
            <input type="checkbox" class="${prefix}-mode" value="${m.id}" ${allowedModes.includes(m.id) ? 'checked' : ''} />
            <span>${esc(m.name)} (${m.team_size}P)</span>
          </label>`).join('')}
      </div>
    </div>`;
}

function readPermMatrix(prefix) {
  const permissions = {};
  document.querySelectorAll(`.${prefix}-perm`).forEach((cb) => {
    permissions[cb.getAttribute('data-key')] = cb.checked;
  });
  const allowed_game_modes = [];
  document.querySelectorAll(`.${prefix}-mode:checked`).forEach((cb) => {
    allowed_game_modes.push(cb.value);
  });
  return { permissions, allowed_game_modes };
}

function renderStaffControlPage(el) {
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">🛡️ Create New Staff Member</div></div>
      <div class="form-grid-3">
        <div><label class="field-label">Staff Full Name</label><input id="stName" class="input-field" placeholder="e.g. Room Host 1" /></div>
        <div><label class="field-label">Staff Email</label><input id="stEmail" type="email" class="input-field" placeholder="host1@scrimzone.in" /></div>
        <div><label class="field-label">Initial Password (Min 6)</label><input id="stPass" type="password" class="input-field" placeholder="Strong password" /></div>
      </div>
      <label class="field-label">Granular Permissions</label>
      ${renderPermMatrixHtml('newst', { dashboard_view: true, tournaments_view: true, tournaments_room_only: true, all_game_modes: true }, [])}
      <button id="createStaffBtn" class="btn-purple btn-sm" style="margin-top:14px;" onclick="createStaffAccount()">➕ Create Staff Account</button>
    </div>

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">👥 Staff Accounts (${state.staffAccounts.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Staff Member</th><th>Presence</th><th>Status</th><th>Active Permissions</th><th>Manage</th></tr></thead>
          <tbody>
            ${state.staffAccounts.length === 0
              ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:26px;">No staff accounts created yet.</td></tr>`
              : state.staffAccounts.map((s) => {
                  const online = isOnlineNow(s.last_seen_at);
                  const permCount = Object.values(s.permissions || {}).filter(Boolean).length;
                  return `
                    <tr>
                      <td><strong>${esc(s.full_name)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(s.email)}</div></td>
                      <td>${online ? `<span class="kpi-badge b-green"><span class="online-dot"></span>Online</span>` : `<span class="kpi-badge b-slate"><span class="offline-dot"></span>${s.last_seen_at ? fmtDateTime(s.last_seen_at) : 'Never'}</span>`}</td>
                      <td><span class="kpi-badge ${s.is_active ? 'b-green' : 'b-red'}">${s.is_active ? 'Active' : 'Disabled'}</span></td>
                      <td><span class="kpi-badge b-purple">${permCount} permission${permCount === 1 ? '' : 's'}</span></td>
                      <td style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="btn-purple btn-xs btn-outline" onclick="openEditStaffModal('${s.user_id}')">Permissions / Pass</button>
                        <button class="btn-purple btn-xs btn-amber" onclick="toggleStaffActive('${s.user_id}',${!s.is_active})">${s.is_active ? 'Disable' : 'Enable'}</button>
                        <button class="btn-purple btn-xs btn-red" onclick="deleteStaffAccount('${s.user_id}','${esc(s.full_name)}')">Delete</button>
                      </td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>`;
}

async function createStaffAccount() {
  const full_name = document.getElementById('stName').value.trim();
  const email = document.getElementById('stEmail').value.trim().toLowerCase();
  const password = document.getElementById('stPass').value;
  const { permissions, allowed_game_modes } = readPermMatrix('newst');
  const btn = document.getElementById('createStaffBtn');

  if (!full_name || !email || password.length < 6) {
    return showToast('Enter name, valid email, and password (min 6 chars).', 'err');
  }

  btn.disabled = true;
  btn.textContent = 'Creating...';
  try {
    const res = await fetch('/api/staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.session.access_token}`,
      },
      body: JSON.stringify({ full_name, email, password, permissions, allowed_game_modes }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create staff.');
    showToast(`Staff account created for ${full_name}!`);
    await syncAllData(false);
  } catch (err) {
    showToast(err.message, 'err');
    btn.disabled = false;
    btn.textContent = '➕ Create Staff Account';
  }
}

function openEditStaffModal(uid) {
  const s = state.staffAccounts.find((x) => x.user_id === uid);
  if (!s) return;
  openModal(`Edit Staff — ${s.full_name}`, `
    <div class="form-grid-2" style="margin-bottom:4px;">
      <div><label class="field-label">Full Name</label><input id="edStName" class="input-field" value="${esc(s.full_name)}" /></div>
      <div><label class="field-label">Reset Password (Optional)</label><input id="edStPass" type="password" class="input-field" placeholder="Leave blank to keep" /></div>
    </div>
    ${renderPermMatrixHtml('edst', s.permissions || {}, Array.isArray(s.allowed_game_modes) ? s.allowed_game_modes : [])}
    <button id="saveEdStBtn" class="btn-purple" style="margin-top:8px;" onclick="saveEditStaff('${uid}')">Save Staff Permissions</button>
  `);
}

async function saveEditStaff(uid) {
  const full_name = document.getElementById('edStName').value.trim();
  const new_password = document.getElementById('edStPass').value;
  const { permissions, allowed_game_modes } = readPermMatrix('edst');
  const btn = document.getElementById('saveEdStBtn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    const res = await fetch('/api/staff', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.session.access_token}`,
      },
      body: JSON.stringify({ user_id: uid, full_name, new_password, permissions, allowed_game_modes }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Update failed.');
    closeModal();
    showToast('Staff permissions updated!');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message, 'err');
    btn.disabled = false;
    btn.textContent = 'Save Staff Permissions';
  }
}

async function toggleStaffActive(uid, is_active) {
  const res = await fetch('/api/staff', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.session.access_token}`,
    },
    body: JSON.stringify({ user_id: uid, is_active }),
  });
  const data = await res.json();
  if (!res.ok) return showToast(data.error || 'Failed.', 'err');
  showToast(is_active ? 'Staff enabled!' : 'Staff disabled!');
  syncAllData(false);
}

async function deleteStaffAccount(uid, name) {
  if (!confirm(`Permanently delete staff account "${name}"?`)) return;
  const res = await fetch('/api/staff', {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.session.access_token}`,
    },
    body: JSON.stringify({ user_id: uid }),
  });
  const data = await res.json();
  if (!res.ok) return showToast(data.error || 'Delete failed.', 'err');
  showToast('Staff account deleted.');
  syncAllData(false);
}

function renderStaffActivityPage(el) {
  const onlineStaff = state.staffAccounts.filter((s) => isOnlineNow(s.last_seen_at));
  const emails = [...new Set(state.activityLogs.map((l) => l.member_email).filter(Boolean))];
  const logs = state.activityFilter === 'ALL'
    ? state.activityLogs
    : state.activityLogs.filter((l) => l.member_email === state.activityFilter);

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <div class="panel-title">🟢 Online Now (&lt;15 min) — ${onlineStaff.length} Staff</div>
        <span class="kpi-badge b-green">LIVE TRACKING</span>
      </div>
      ${onlineStaff.length === 0
        ? `<div style="font-size:12.5px;color:var(--text-muted);">No staff members active in the last 15 minutes.</div>`
        : `<div style="display:flex;gap:10px;flex-wrap:wrap;">
            ${onlineStaff.map((s) => `<span class="kpi-badge b-green" style="padding:6px 12px;font-size:11.5px;"><span class="online-dot"></span>${esc(s.full_name)} (${esc(s.email)})</span>`).join('')}
          </div>`
      }
    </div>

    <div class="panel-card">
      <div class="panel-head">
        <div class="panel-title">📡 Audit &amp; IP Activity Logs (${logs.length})</div>
        <select class="select-field" style="width:auto;min-width:210px;" onchange="state.activityFilter=this.value;renderPage()">
          <option value="ALL">All Members</option>
          ${emails.map((em) => `<option value="${esc(em)}" ${state.activityFilter === em ? 'selected' : ''}>${esc(em)}</option>`).join('')}
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Time</th><th>Member</th><th>Action</th><th>Page</th><th>IP Address</th><th>Device</th></tr></thead>
          <tbody>
            ${logs.length === 0
              ? `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:26px;">No activity logs recorded yet.</td></tr>`
              : logs.map((l) => `
                  <tr>
                    <td style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;">${fmtDateTime(l.created_at)}</td>
                    <td><strong>${esc(l.member_name)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(l.member_email)}</div></td>
                    <td>${esc(l.activity)}</td>
                    <td><span class="kpi-badge b-purple">${esc(l.page || '—')}</span></td>
                    <td><code style="background:#f1f5f9;padding:2px 6px;border-radius:5px;font-size:11px;">${esc(l.ip_address || '—')}</code></td>
                    <td style="font-size:11.5px;color:var(--text-muted);">${esc(l.device_info || '—')}</td>
                  </tr>`).join('')
            }
          </tbody>
        </table>
      </div>
    </div>`;
}

async function renderSecurityPage(el) {
  el.innerHTML = `
    <div class="dash-bottom" style="grid-template-columns:1fr 1fr;">
      <div class="panel-card">
        <div class="panel-head"><div class="panel-title">🔐 Two-Factor Authentication (2FA)</div></div>
        <div id="mfaStatusBox" style="font-size:12.5px;color:var(--text-muted);">Checking 2FA status...</div>
      </div>

      <div class="panel-card">
        <div class="panel-head"><div class="panel-title">🔑 Change Password (Rate-Limited)</div></div>
        <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">Max 5 attempts per 15 minutes enforced server-side.</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div><label class="field-label">Current Password</label><input id="secCurPw" type="password" class="input-field" /></div>
          <div><label class="field-label">New Password (Min 8 chars)</label><input id="secNewPw" type="password" class="input-field" /></div>
          <button id="secPwBtn" class="btn-purple btn-sm" onclick="submitAdminChangePassword()">Update Password</button>
        </div>
      </div>
    </div>`;

  const { data: factors } = await sb.auth.mfa.listFactors();
  const verified = (factors?.totp || []).find((f) => f.status === 'verified');
  const box = document.getElementById('mfaStatusBox');
  if (!box) return;

  if (verified) {
    box.innerHTML = `
      <div class="kpi-badge b-green" style="margin-bottom:12px;">✓ 2FA ENABLED (TOTP)</div>
      <p style="margin-bottom:14px;">Your account is protected with Google Authenticator / Authy.</p>
      <button class="btn-purple btn-sm btn-red" onclick="disable2FA('${verified.id}')">Disable 2FA</button>`;
  } else {
    box.innerHTML = `
      <div class="kpi-badge b-amber" style="margin-bottom:12px;">2FA NOT ENABLED</div>
      <p style="margin-bottom:14px;">Protect your Admin panel by requiring a 6-digit Authenticator code on login.</p>
      <button class="btn-purple btn-sm" onclick="startEnroll2FA()">Enable Authenticator 2FA</button>`;
  }
}

async function startEnroll2FA() {
  const { data, error } = await sb.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'ScrimZone Authenticator',
  });
  if (error) return showToast(error.message, 'err');

  const qrHtml = data.totp.qr_code.startsWith('data:')
    ? `<img src="${data.totp.qr_code}" alt="2FA QR" style="width:190px;height:190px;margin:0 auto;display:block;border:1px solid var(--border);border-radius:12px;" />`
    : `<div style="width:190px;margin:0 auto;">${data.totp.qr_code}</div>`;

  openModal('Setup Authenticator 2FA', `
    <p style="font-size:12.5px;color:var(--text-muted);">Scan this QR code in Google Authenticator or Authy, then enter the 6-digit code below:</p>
    ${qrHtml}
    <div style="font-size:11.5px;text-align:center;color:var(--text-muted);">Manual Secret: <code>${esc(data.totp.secret)}</code></div>
    <div><label class="field-label">6-Digit Code</label><input id="enrollCode" maxlength="6" class="input-field" style="text-align:center;font-size:17px;letter-spacing:4px;font-weight:800;" placeholder="000000" /></div>
    <button class="btn-purple" onclick="confirmEnroll2FA('${data.id}')">Verify &amp; Activate 2FA</button>
  `);
}

async function confirmEnroll2FA(factorId) {
  const code = document.getElementById('enrollCode').value.trim();
  if (code.length !== 6) return showToast('Enter the 6-digit code.', 'err');
  const { data: ch, error: chErr } = await sb.auth.mfa.challenge({ factorId });
  if (chErr) return showToast(chErr.message, 'err');
  const { error: verErr } = await sb.auth.mfa.verify({ factorId, challengeId: ch.id, code });
  if (verErr) return showToast(verErr.message, 'err');
  closeModal();
  showToast('2FA enabled successfully!');
  logActivity('security', 'Enabled 2FA Authenticator', 'Security & 2FA');
  renderPage();
}

async function disable2FA(factorId) {
  if (!confirm('Disable Two-Factor Authentication on your account?')) return;
  const { error } = await sb.auth.mfa.unenroll({ factorId });
  if (error) return showToast(error.message, 'err');
  showToast('2FA disabled.');
  logActivity('security', 'Disabled 2FA Authenticator', 'Security & 2FA');
  renderPage();
}

async function submitAdminChangePassword() {
  const current_password = document.getElementById('secCurPw').value;
  const new_password = document.getElementById('secNewPw').value;
  const btn = document.getElementById('secPwBtn');
  if (!current_password || new_password.length < 8) {
    return showToast('Enter current password and new password (min 8 chars).', 'err');
  }
  btn.disabled = true;
  btn.textContent = 'Updating...';
  try {
    const res = await fetch('/api/activity', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.session.access_token}`,
      },
      body: JSON.stringify({ current_password, new_password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Password update failed.');
    document.getElementById('secCurPw').value = '';
    document.getElementById('secNewPw').value = '';
    showToast('Password updated securely!');
  } catch (err) {
    showToast(err.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Update Password';
  }
}
