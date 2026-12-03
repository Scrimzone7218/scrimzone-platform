// ============================================================================
// SCRIMZONE ADMIN MODULE — STANDALONE LUDO ENGINE CONTROL CENTER
// Strictly isolated from Custom Room eSports (BGMI / Free Fire / CODM)
// Features: Independent Ludo Commission %, Bot Fallback Switch, Live Payout
// Preview, Ludo Table Presets Manager (Live Sync -> Player App), & Rooms Monitor
// ============================================================================

function _fmtLudoDuration(sec) {
  const s = Math.max(30, parseInt(sec, 10) || 150);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

function _calcLudoSamplePayout(entryFee, players, commEnabled, commPct) {
  const fee = Math.max(0, Number(entryFee) || 0);
  const n = Math.max(2, parseInt(players, 10) || 2);
  if (fee <= 0) return { pool: 0, platformFee: 0, prize: 0 };
  const pool = fee * n;
  const pct = commEnabled ? Math.min(30, Math.max(0, Number(commPct) || 0)) : 0;
  const platformFee = Math.floor((pool * pct) / 100);
  return { pool, platformFee, prize: Math.max(0, pool - platformFee) };
}

function renderLudoEnginePage(el) {
  const presets = state.ludoPresets || [];
  const rooms = state.ludoRoomsAll || state.ludoRooms || [];
  const s = state.settings || {};

  const commEnabled = s.ludo_commission_enabled !== false;
  const commPct = Number(s.ludo_commission_pct ?? 10);
  const botEnabled = s.ludo_bot_fallback_enabled !== false;

  const liveCount = rooms.filter((r) => r.status === 'playing' || r.status === 'waiting').length;
  const completedCount = rooms.filter((r) => r.status === 'completed').length;
  const totalCommission = rooms
    .filter((r) => r.status === 'completed')
    .reduce((sum, r) => sum + (Number(r.platform_fee) || 0), 0);
  const activePresetCount = presets.filter((p) => p.is_active !== false).length;

  const sample = _calcLudoSamplePayout(20, 2, commEnabled, commPct);

  el.innerHTML = `
    <div style="background:linear-gradient(135deg,#064e3b,#047857);color:#fff;border-radius:14px;padding:15px 18px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;box-shadow:0 6px 18px rgba(4,120,87,0.22);">
      <div>
        <div style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.16);padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:0.4px;">
          ⚡ STANDALONE LUDO ENGINE — ZERO MIXING WITH ESPORTS
        </div>
        <div style="font-size:17px;font-weight:900;margin-top:6px;">Ludo Control Center</div>
        <div style="font-size:11.5px;color:#d1fae5;margin-top:2px;">Manage Ludo lobby cards, paid tables, independent commission % &amp; live rooms without affecting BGMI / Free Fire.</div>
      </div>
      <button type="button" class="btn-purple btn-sm" style="background:#fff;color:#065f46;border:none;font-weight:900;" onclick="openLudoPresetModal(null)">+ Add Ludo Table</button>
    </div>

    <div class="form-grid" style="margin-bottom:14px;">
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">🎮</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${activePresetCount}/${presets.length}</div>
          <div class="kpi-label">ACTIVE LOBBY TABLES</div>
        </div>
      </div>
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#eff6ff;color:#2563eb;">🔴</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${liveCount}</div>
          <div class="kpi-label">LIVE / WAITING ROOMS</div>
        </div>
      </div>
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#f3e8ff;color:#7c3aed;">🏁</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${completedCount}</div>
          <div class="kpi-label">COMPLETED GAMES</div>
        </div>
      </div>
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#fef3c7;color:#d97706;">💰</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">₹${totalCommission}</div>
          <div class="kpi-label">COMMISSION EARNED</div>
        </div>
      </div>
    </div>

    <!-- Independent Ludo Commission & Bot Control Card -->
    <div class="panel-card" style="margin-bottom:14px;">
      <div class="panel-head" style="margin-bottom:10px;">
        <div>
          <div class="panel-title">⚙️ Ludo Engine Commission &amp; Matchmaking Rules</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">Applies ONLY to Ludo tables (isolated from eSports Tax/TDS settings)</div>
        </div>
        <button id="saveLudoCfgBtn" type="button" class="btn-purple btn-sm" onclick="saveLudoEngineConfig()">✓ Save Ludo Config</button>
      </div>

      <div class="form-grid-3" style="gap:12px;align-items:end;">
        <div style="padding:11px 13px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#1e1b4b;">Ludo Commission</div>
              <div style="font-size:10px;color:#64748b;">Charge platform % on Paid tables</div>
            </div>
            <input type="checkbox" id="ludoCfgCommOn" ${commEnabled ? 'checked' : ''} onchange="refreshLudoCalcPreview()" style="width:18px;height:18px;accent-color:#059669;" />
          </label>
        </div>

        <div>
          <label class="field-label">LUDO COMMISSION FEE (% • MAX 30%)</label>
          <input id="ludoCfgCommPct" type="number" min="0" max="30" step="0.5" class="input-field" value="${esc(commPct)}" oninput="refreshLudoCalcPreview()" />
        </div>

        <div style="padding:11px 13px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#1e1b4b;">Instant Practice Opponent (Free)</div>
              <div style="font-size:10px;color:#64748b;">Free tables start instantly with practice bot</div>
            </div>
            <input type="checkbox" id="ludoCfgBotOn" ${botEnabled ? 'checked' : ''} style="width:18px;height:18px;accent-color:#059669;" />
          </label>
        </div>
      </div>

      <div id="ludoCalcPreviewBar" style="margin-top:11px;padding:10px 13px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;font-size:11.5px;color:#065f46;font-weight:700;">
        Live Preview (2 Players × ₹20 Paid Table): Pool ₹${sample.pool} → Platform Fee ₹${sample.platformFee} → Winner Prize ₹${sample.prize}
      </div>
    </div>

    <!-- Ludo Lobby Table Presets (Synced Live to Player App) -->
    <div class="panel-card" style="padding:0;overflow:hidden;margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid #eef0f6;">
        <div>
          <div class="panel-title">🎲 Player App Ludo Lobby Cards (${presets.length})</div>
          <div style="font-size:11px;color:#64748b;">Changes here update Play Store Ludo Lobby in real time</div>
        </div>
        <button type="button" class="btn-purple btn-sm" onclick="openLudoPresetModal(null)">+ Add Ludo Table</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="padding-left:16px;">ORDER</th>
              <th>CARD / BADGE</th>
              <th>PLAYERS</th>
              <th>TYPE &amp; ENTRY</th>
              <th>EST. PRIZE</th>
              <th>DURATION</th>
              <th>STATUS</th>
              <th style="padding-right:16px;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            ${presets.length === 0
              ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:26px;">No Ludo table presets configured yet. Click "+ Add Ludo Table" to add one.</td></tr>`
              : presets.map((p) => {
                  const isPaid = String(p.match_type || 'free').toLowerCase() === 'paid' && Number(p.entry_fee) > 0;
                  const calc = _calcLudoSamplePayout(p.entry_fee, p.max_players, commEnabled, commPct);
                  const isAct = p.is_active !== false;
                  return `
                    <tr>
                      <td style="padding-left:16px;font-weight:800;color:#64748b;">#${p.sort_order ?? 1}</td>
                      <td>
                        <div style="font-weight:800;color:#1e1b4b;">${esc(p.title)}</div>
                        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:3px;">
                          <span class="kpi-badge b-purple" style="font-size:9.5px;">${esc(p.badge_text || 'QUICK')}</span>
                          ${p.power_up_text ? `<span class="kpi-badge b-amber" style="font-size:9.5px;">${esc(p.power_up_text)}</span>` : ''}
                        </div>
                      </td>
                      <td><strong>${p.max_players} Players</strong><div style="font-size:10px;color:#64748b;">1 Winner</div></td>
                      <td>
                        ${isPaid
                          ? `<span class="kpi-badge b-green">PAID • ₹${Number(p.entry_fee)}</span>`
                          : `<span class="kpi-badge b-blue">FREE PRACTICE</span>`
                        }
                      </td>
                      <td><strong>${isPaid ? `₹${calc.prize}` : 'Practice'}</strong>${isPaid ? `<div style="font-size:10px;color:#64748b;">Fee ₹${calc.platformFee}</div>` : ''}</td>
                      <td>${_fmtLudoDuration(p.duration_sec)}</td>
                      <td>
                        <span class="status-pill ${isAct ? 'status-active' : 'status-inactive'}"><span class="status-dot"></span>${isAct ? 'ACTIVE' : 'DISABLED'}</span>
                      </td>
                      <td style="padding-right:16px;white-space:nowrap;">
                        <div style="display:flex;gap:5px;">
                          <button type="button" class="act-pill act-edit" onclick="openLudoPresetModal('${p.id}')">${SZ_SVG.edit} Edit</button>
                          <button type="button" class="act-pill ${isAct ? 'act-disable' : 'act-enable'}" onclick="toggleLudoPresetActive('${p.id}', ${!isAct})">${isAct ? 'Disable' : 'Enable'}</button>
                          <button type="button" class="act-pill act-delete" onclick="deleteLudoPreset('${p.id}')">${SZ_SVG.trash}</button>
                        </div>
                      </td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Recent & Live Ludo Rooms Monitor -->
    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid #eef0f6;">
        <div class="panel-title">📡 Live &amp; Recent Ludo Rooms (${rooms.length})</div>
        <button type="button" class="btn-purple btn-xs btn-outline" onclick="syncAllData(true)">↻ Refresh</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="padding-left:16px;">ROOM CODE</th>
              <th>MODE</th>
              <th>TYPE</th>
              <th>ENTRY</th>
              <th>PRIZE POOL</th>
              <th>FEE EARNED</th>
              <th>STATUS</th>
              <th style="padding-right:16px;">CREATED</th>
            </tr>
          </thead>
          <tbody>
            ${rooms.length === 0
              ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:26px;">No Ludo matches played yet.</td></tr>`
              : rooms.slice(0, 40).map((r) => {
                  const st = String(r.status || '').toLowerCase();
                  const stCls = st === 'completed' ? 'b-green' : st === 'playing' ? 'b-blue' : st === 'waiting' ? 'b-amber' : 'b-slate';
                  return `
                    <tr>
                      <td style="padding-left:16px;font-weight:800;"><code>${esc(r.room_code || r.id.slice(0, 6))}</code></td>
                      <td>${esc(r.title || 'Ludo')} (${r.max_players || 2}P • ${_fmtLudoDuration(r.duration_sec)})</td>
                      <td><span class="kpi-badge ${r.match_type === 'paid' ? 'b-green' : 'b-slate'}">${String(r.match_type || 'free').toUpperCase()}</span></td>
                      <td>${Number(r.entry_fee) > 0 ? `₹${r.entry_fee}` : 'FREE'}</td>
                      <td><strong>₹${Number(r.prize_pool) || 0}</strong></td>
                      <td><span class="kpi-badge b-amber">₹${Number(r.platform_fee) || 0}</span></td>
                      <td><span class="kpi-badge ${stCls}">${st.toUpperCase()}</span></td>
                      <td style="padding-right:16px;font-size:11px;color:#64748b;white-space:nowrap;">${fmtDateTime(r.created_at)}</td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function refreshLudoCalcPreview() {
  const commOn = Boolean(document.getElementById('ludoCfgCommOn')?.checked);
  const commPct = Number(document.getElementById('ludoCfgCommPct')?.value || 0);
  const bar = document.getElementById('ludoCalcPreviewBar');
  if (!bar) return;
  const s = _calcLudoSamplePayout(20, 2, commOn, commPct);
  bar.textContent = `Live Preview (2 Players × ₹20 Paid Table): Pool ₹${s.pool} → Platform Fee ₹${s.platformFee} → Winner Prize ₹${s.prize}`;
}

async function saveLudoEngineConfig() {
  const btn = document.getElementById('saveLudoCfgBtn');
  const commOn = Boolean(document.getElementById('ludoCfgCommOn')?.checked);
  const commPct = Math.min(30, Math.max(0, Number(document.getElementById('ludoCfgCommPct')?.value) || 0));
  const botOn = Boolean(document.getElementById('ludoCfgBotOn')?.checked);
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    const { error } = await sb.from('app_settings').update({
      ludo_commission_enabled: commOn,
      ludo_commission_pct: commPct,
      ludo_bot_fallback_enabled: botOn,
    }).eq('id', 1);
    if (error) throw error;
    showToast('Ludo Engine config saved!');
    logActivity('settings', `Updated Ludo Engine config (Comm: ${commOn ? commPct + '%' : 'OFF'}, Bot: ${botOn ? 'ON' : 'OFF'})`, 'Ludo Engine');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save Ludo config.', 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '✓ Save Ludo Config'; }
  }
}

function openLudoPresetModal(presetId) {
  const ed = presetId ? (state.ludoPresets || []).find((p) => p.id === presetId) : null;
  state.editingLudoPresetId = ed ? ed.id : null;
  const matchType = ed?.match_type || 'free';
  const entryFee = Number(ed?.entry_fee ?? 0);

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="font-size:13px;font-weight:900;color:var(--text-dark);">${ed ? 'EDIT LUDO TABLE PRESET' : 'ADD LUDO TABLE PRESET'}</div>
      <div style="display:flex;gap:7px;">
        <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#fee2e2;color:#ef4444;font-weight:800;cursor:pointer;">✕</button>
        <button id="saveLudoPresetBtn" type="button" class="btn-purple btn-sm" onclick="saveLudoPreset()">✓ SAVE TABLE</button>
      </div>
    </div>
    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div class="form-grid-2" style="gap:10px;margin-bottom:0;">
        <div>
          <label class="field-label">TABLE TITLE</label>
          <input id="lpTitle" class="input-field" value="${esc(ed?.title || '2 PLAYERS')}" placeholder="2 PLAYERS" />
        </div>
        <div>
          <label class="field-label">TOP BADGE</label>
          <input id="lpBadge" class="input-field" value="${esc(ed?.badge_text || 'SUPER QUICK')}" placeholder="SUPER QUICK / CASH BATTLE" />
        </div>
      </div>

      <div class="form-grid-3" style="gap:10px;margin-bottom:0;">
        <div>
          <label class="field-label">MATCH TYPE</label>
          <select id="lpMatchType" class="select-field" onchange="onLudoPresetTypeChange(this.value)">
            <option value="free" ${matchType === 'free' ? 'selected' : ''}>Free Practice</option>
            <option value="paid" ${matchType === 'paid' ? 'selected' : ''}>Paid (Real Coins)</option>
          </select>
        </div>
        <div id="lpFeeWrap" style="${matchType === 'paid' ? '' : 'opacity:0.55;'}">
          <label class="field-label">ENTRY FEE (C)</label>
          <select id="lpEntryFee" class="select-field" ${matchType === 'free' ? 'disabled' : ''}>
            <option value="0" ${entryFee === 0 ? 'selected' : ''}>Free (0 C)</option>
            <option value="10" ${entryFee === 10 ? 'selected' : ''}>10 C</option>
            <option value="25" ${entryFee === 25 ? 'selected' : ''}>25 C</option>
            <option value="50" ${entryFee === 50 ? 'selected' : ''}>50 C</option>
            <option value="100" ${entryFee === 100 ? 'selected' : ''}>100 C</option>
          </select>
        </div>
        <div>
          <label class="field-label">MAX PLAYERS</label>
          <select id="lpMaxPlayers" class="select-field">
            <option value="2" ${Number(ed?.max_players ?? 2) === 2 ? 'selected' : ''}>2 Players</option>
            <option value="4" ${Number(ed?.max_players ?? 2) === 4 ? 'selected' : ''}>4 Players</option>
          </select>
        </div>
      </div>

      <div class="form-grid-3" style="gap:10px;margin-bottom:0;">
        <div>
          <label class="field-label">TIMER</label>
          <select id="lpDuration" class="select-field">
            <option value="150" ${Number(ed?.duration_sec ?? 150) === 150 ? 'selected' : ''}>2m 30s (Super Quick)</option>
            <option value="180" ${Number(ed?.duration_sec ?? 150) === 180 ? 'selected' : ''}>3m 00s (Quick)</option>
            <option value="300" ${Number(ed?.duration_sec ?? 150) === 300 ? 'selected' : ''}>5m 00s (Standard)</option>
            <option value="480" ${Number(ed?.duration_sec ?? 150) === 480 ? 'selected' : ''}>8m 00s (Classic)</option>
          </select>
        </div>
        <div>
          <label class="field-label">VARIANT</label>
          <select id="lpVariant" class="select-field">
            <option value="super_quick" ${(ed?.variant_key || 'super_quick') === 'super_quick' ? 'selected' : ''}>Super Quick (3 Re-rolls)</option>
            <option value="quick" ${ed?.variant_key === 'quick' ? 'selected' : ''}>Quick</option>
            <option value="classic" ${ed?.variant_key === 'classic' ? 'selected' : ''}>Classic</option>
          </select>
        </div>
        <div>
          <label class="field-label">SORT ORDER</label>
          <input id="lpOrder" type="number" min="1" class="input-field" value="${Number(ed?.sort_order ?? ((state.ludoPresets || []).length + 1))}" />
        </div>
      </div>

      <div>
        <label class="field-label">FOOTER PROMO NOTE (OPTIONAL)</label>
        <input id="lpPowerText" class="input-field" value="${esc(ed?.power_up_text || '')}" placeholder="e.g. ⚡ Power-up Game!" />
      </div>

      <label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:800;color:#1e1b4b;cursor:pointer;">
        <input type="checkbox" id="lpActive" ${ed ? (ed.is_active !== false ? 'checked' : '') : 'checked'} style="width:16px;height:16px;accent-color:#059669;" />
        Active (Visible inside Player App Ludo Lobby)
      </label>
    </div>
  `);
}

function onLudoPresetTypeChange(val) {
  const feeSel = document.getElementById('lpEntryFee');
  const feeWrap = document.getElementById('lpFeeWrap');
  if (!feeSel) return;
  if (val === 'free') {
    feeSel.value = '0';
    feeSel.disabled = true;
    if (feeWrap) feeWrap.style.opacity = '0.55';
  } else {
    feeSel.disabled = false;
    if (feeSel.value === '0') feeSel.value = '10';
    if (feeWrap) feeWrap.style.opacity = '1';
  }
}

async function saveLudoPreset() {
  const btn = document.getElementById('saveLudoPresetBtn');
  const title = document.getElementById('lpTitle')?.value.trim();
  if (!title) return showToast('Table title is required.', 'err');

  const match_type = document.getElementById('lpMatchType')?.value || 'free';
  const entry_fee = match_type === 'free' ? 0 : (parseInt(document.getElementById('lpEntryFee')?.value, 10) || 10);
  const payload = {
    title,
    badge_text: document.getElementById('lpBadge')?.value.trim() || 'QUICK',
    match_type,
    entry_fee,
    max_players: parseInt(document.getElementById('lpMaxPlayers')?.value, 10) || 2,
    duration_sec: parseInt(document.getElementById('lpDuration')?.value, 10) || 150,
    variant_key: document.getElementById('lpVariant')?.value || 'super_quick',
    power_up_text: document.getElementById('lpPowerText')?.value.trim() || '',
    sort_order: parseInt(document.getElementById('lpOrder')?.value, 10) || 1,
    is_active: Boolean(document.getElementById('lpActive')?.checked),
  };

  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    const { error } = state.editingLudoPresetId
      ? await sb.from('ludo_table_presets').update(payload).eq('id', state.editingLudoPresetId)
      : await sb.from('ludo_table_presets').insert(payload);
    if (error) throw error;
    state.editingLudoPresetId = null;
    closeModal();
    showToast('Ludo table preset saved!');
    logActivity('content', `Saved Ludo preset: ${title} (${match_type} ₹${entry_fee})`, 'Ludo Engine');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save Ludo preset.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✓ SAVE TABLE'; }
  }
}

async function toggleLudoPresetActive(id, nextVal) {
  const { error } = await sb.from('ludo_table_presets').update({ is_active: nextVal }).eq('id', id);
  if (error) return showToast(error.message, 'err');
  showToast(nextVal ? 'Ludo table enabled!' : 'Ludo table disabled!');
  logActivity('content', `${nextVal ? 'Enabled' : 'Disabled'} Ludo preset`, 'Ludo Engine');
  await syncAllData(false);
}

async function deleteLudoPreset(id) {
  if (!confirm('Delete this Ludo table preset?')) return;
  const { error } = await sb.from('ludo_table_presets').delete().eq('id', id);
  if (error) return showToast(error.message, 'err');
  showToast('Ludo table deleted.');
  logActivity('content', 'Deleted Ludo preset', 'Ludo Engine');
  await syncAllData(false);
}
