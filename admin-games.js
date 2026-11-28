// ============================================================================
// SCRIMZONE ADMIN MODULE — GAME CARDS, GAME MODES & REWARD BANNERS
// Compact Proportions + Drag/Drop Upload + Preview + 1-Click Remove Everywhere
// ============================================================================

let _pendingGameCardFile = null;
let _pendingRewardFile = null;

function _extractFilename(urlOrPath) {
  if (!urlOrPath) return '';
  try {
    const clean = urlOrPath.split('?')[0].split('#')[0];
    const parts = clean.split('/');
    return decodeURIComponent(parts[parts.length - 1] || clean);
  } catch {
    return urlOrPath;
  }
}

// ==================== GAME CARDS (EXACT ARENA GAMES + STATUS/ACTIONS + MODAL) ====================
function renderGameCardsPage(el) {
  const list = state.gameCards || [];
  const totalGames = list.length;
  const fairplayOnCount = list.filter((g) => g.fairplay_enabled !== false).length;

  el.innerHTML = `
    <div class="form-grid-2">
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#f3e8ff;color:#7c3aed;">${SZ_SVG.gamepad}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${totalGames}</div>
          <div class="kpi-label">TOTAL GAMES</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#fef3c7;color:#d97706;">${SZ_SVG.shield}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${fairplayOnCount}</div>
          <div class="kpi-label">FAIRPLAY ON</div>
        </div>
      </div>
    </div>

    <div class="panel-head" style="margin-bottom:10px;">
      <div>
        <div class="section-heading">Arena Games</div>
        <div class="section-sub">ⓘ Customize arena cards, FairPlay shield &amp; visibility</div>
      </div>
      <button class="btn-purple btn-sm" onclick="openGameCardModal(null)">+ Add Game Card</button>
    </div>

    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="padding-left:16px;">IMAGE</th>
              <th>GAME</th>
              <th>SLUG</th>
              <th>FAIRPLAY</th>
              <th>STATUS</th>
              <th style="padding-right:16px;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            ${list.length === 0
              ? `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:30px;">No game cards yet. Click "+ Add Game Card" to add one.</td></tr>`
              : list.map((g) => {
                  const thumbHtml = g.image_url
                    ? `<img src="${esc(g.image_url)}" alt="${esc(g.name)}" style="width:62px;height:38px;object-fit:cover;border-radius:8px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:62px;height:38px;border-radius:8px;background:${esc(g.gradient_css || 'linear-gradient(135deg,#92400e,#1e1b4b)')};display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:800;">${esc((g.game_type || 'SZ').slice(0, 4))}</div>`;
                  const subtitleText = g.subtitle || g.tag || '';
                  const fpOn = g.fairplay_enabled !== false;
                  const isActive = g.is_active !== false;
                  return `
                    <tr>
                      <td style="padding:10px 10px 10px 16px;width:86px;">${thumbHtml}</td>
                      <td>
                        <div style="font-size:12px;font-weight:800;color:var(--text-dark);text-transform:uppercase;letter-spacing:0.2px;">${esc(g.name)}</div>
                        ${subtitleText ? `<div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:2px;">${esc(subtitleText)}</div>` : ''}
                      </td>
                      <td>
                        <span class="slug-pill">${esc(g.slug)}</span>
                      </td>
                      <td>
                        <span class="fairplay-pill ${fpOn ? 'fairplay-on' : 'fairplay-off'}">${SZ_SVG.shield} ${fpOn ? 'ON' : 'OFF'}</span>
                      </td>
                      <td>
                        <span class="status-pill ${isActive ? 'status-active' : 'status-inactive'}"><span class="status-dot"></span>${isActive ? 'ACTIVE' : 'INACTIVE'}</span>
                      </td>
                      <td style="padding-right:16px;white-space:nowrap;">
                        <div style="display:flex;gap:6px;align-items:center;">
                          <button class="act-pill act-edit" onclick="openGameCardModal('${g.id}')">${SZ_SVG.edit} Edit</button>
                          <button class="act-pill ${isActive ? 'act-disable' : 'act-enable'}" onclick="toggleRowActive('game_cards','${g.id}',${!isActive})">${isActive ? SZ_SVG.toggleOn + ' Disable' : SZ_SVG.toggleOff + ' Enable'}</button>
                          <button class="act-pill act-delete" onclick="deleteRow('game_cards','${g.id}','Game Card')">${SZ_SVG.trash} Delete</button>
                        </div>
                      </td>
                    </tr>`;
                }).join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openGameCardModal(cardId) {
  const ed = cardId ? state.gameCards.find((g) => g.id === cardId) : null;
  state.editingCardId = ed ? ed.id : null;
  _pendingGameCardFile = null;

  const currentUrl = ed?.image_url || '';
  const currentFileName = _extractFilename(currentUrl);
  const fpOn = ed ? ed.fairplay_enabled !== false : true;
  const isActive = ed ? ed.is_active !== false : true;
  const subtitleVal = ed ? (ed.subtitle || ed.tag || '') : '';
  const playText = ed?.play_button_text || 'PLAY';

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.editBox}</span>
        <span style="font-size:12.5px;font-weight:900;letter-spacing:0.4px;color:var(--text-dark);text-transform:uppercase;">${ed ? 'EDIT GAME CARD' : 'ADD GAME CARD'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:7px;">
        <button type="button" onclick="closeModal()" title="Close" style="width:28px;height:28px;border-radius:8px;border:none;background:#fee2e2;color:#ef4444;font-size:13px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
        <button id="saveGcBtn" class="btn-purple btn-sm" style="padding:7px 14px;" onclick="saveGameCard()">✓ SAVE CHANGES</button>
      </div>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div class="form-grid-2" style="margin-bottom:0;gap:10px;">
        <div>
          <label class="field-label"><span style="color:#7c3aed;">H</span> GAME TITLE</label>
          <input id="gcName" class="input-field" value="${esc(ed?.name || '')}" placeholder="FREE FIRE MAX" />
          <div class="field-help">Main title shown on the card</div>
        </div>
        <div>
          <label class="field-label"><span style="color:#7c3aed;">📶</span> SUBTITLE / STATUS</label>
          <input id="gcSub" class="input-field" value="${esc(subtitleVal)}" placeholder="9+ LIVE NOW" />
          <div class="field-help">Small text below title</div>
        </div>
      </div>

      <div
        id="gcUploadZone"
        onclick="document.getElementById('gcFileInput').click()"
        ondragover="handleGcDrag(event, true)"
        ondragleave="handleGcDrag(event, false)"
        ondrop="handleGcDrop(event)"
        style="border:1.6px dashed #cbd5e1;background:#f8fafc;border-radius:11px;padding:14px 12px;text-align:center;cursor:pointer;transition:all 0.15s;"
      >
        <input type="file" id="gcFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleGcFilePick(event)" />

        <div id="gcPreviewWrap" style="${currentUrl ? '' : 'display:none;'}position:relative;">
          <img id="gcPreviewImg" src="${esc(currentUrl)}" alt="Card Preview" style="width:100%;max-height:130px;object-fit:cover;border-radius:9px;border:1px solid var(--border);display:block;" />
          <button type="button" onclick="removeGcImage(event)" style="position:absolute;top:7px;right:7px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:7px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.22);">✕ Remove</button>
        </div>

        <div id="gcDropPrompt" style="${currentUrl ? 'display:none;' : ''}display:flex;align-items:center;justify-content:center;gap:10px;padding:4px 0;">
          <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.cloud}</span>
          <div style="text-align:left;">
            <div style="font-size:12.5px;font-weight:700;color:var(--text-dark);">Click or drag image to upload</div>
            <div style="font-size:10px;color:#94a3b8;margin-top:1px;">JPG, PNG, GIF, WEBP — upload overrides URL</div>
          </div>
        </div>
      </div>

      <div id="gcCurrentBar" style="${currentUrl ? 'display:flex;' : 'display:none;'}align-items:center;justify-content:space-between;gap:8px;background:#f1f5f9;border-radius:9px;padding:8px 11px;font-size:11px;color:#475569;font-weight:600;">
        <div style="display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden;">
          <span style="color:#64748b;display:inline-flex;flex-shrink:0;">${SZ_SVG.image}</span>
          <span id="gcCurrentText" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Current: ${esc(currentFileName)}</span>
        </div>
        <button type="button" onclick="removeGcImage(event)" style="border:none;background:#fee2e2;color:#dc2626;border-radius:6px;padding:3px 8px;font-size:10.5px;font-weight:700;cursor:pointer;flex-shrink:0;">✕ Remove</button>
      </div>

      <div style="display:flex;align-items:center;gap:10px;">
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
        <span style="font-size:9.5px;font-weight:800;color:#94a3b8;letter-spacing:0.6px;">OR PASTE URL</span>
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
      </div>

      <div>
        <label class="field-label"><span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.image}</span> BACKGROUND IMAGE URL</label>
        <input id="gcImg" class="input-field" value="${esc(currentUrl)}" placeholder="https://example.com/game-card.webp" oninput="previewGcUrl(this.value)" />
        <div class="field-help">Background image for the game card</div>
      </div>

      <div class="form-grid-3" style="margin-bottom:0;gap:9px;">
        <div>
          <label class="field-label"><span style="color:#7c3aed;">▶</span> PLAY BUTTON TEXT</label>
          <input id="gcPlayText" class="input-field" value="${esc(playText)}" placeholder="PLAY" />
        </div>
        <div>
          <label class="field-label">SLUG</label>
          <input id="gcSlug" class="input-field" value="${esc(ed?.slug || '')}" placeholder="bgmi / free-fire" />
        </div>
        <div>
          <label class="field-label">GAME TYPE</label>
          <input id="gcType" class="input-field" value="${esc(ed?.game_type || 'BGMI')}" placeholder="BGMI" />
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom:0;gap:9px;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <div style="display:flex;align-items:center;gap:7px;">
            <span style="color:#d97706;display:inline-flex;">${SZ_SVG.shield}</span>
            <div>
              <div style="font-size:11.5px;font-weight:800;color:var(--text-dark);">FairPlay</div>
              <div id="gcFpSub" style="font-size:10px;color:#94a3b8;">${fpOn ? 'Shield ON' : 'Shield OFF'}</div>
            </div>
          </div>
          <label style="position:relative;display:inline-block;width:38px;height:20px;cursor:pointer;flex-shrink:0;">
            <input type="checkbox" id="gcFairplay" ${fpOn ? 'checked' : ''} onchange="updateGcToggleUI('fp', this.checked)" style="opacity:0;width:0;height:0;" />
            <span id="gcFpTrack" style="position:absolute;inset:0;border-radius:999px;background:${fpOn ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
            <span id="gcFpThumb" style="position:absolute;top:2px;left:${fpOn ? '20px' : '2px'};width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
          </label>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <div style="display:flex;align-items:center;gap:7px;">
            <span style="color:#059669;display:inline-flex;">${SZ_SVG.eye}</span>
            <div>
              <div style="font-size:11.5px;font-weight:800;color:var(--text-dark);">Active</div>
              <div id="gcActSub" style="font-size:10px;color:#94a3b8;">${isActive ? 'Visible' : 'Disabled'}</div>
            </div>
          </div>
          <label style="position:relative;display:inline-block;width:38px;height:20px;cursor:pointer;flex-shrink:0;">
            <input type="checkbox" id="gcActive" ${isActive ? 'checked' : ''} onchange="updateGcToggleUI('act', this.checked)" style="opacity:0;width:0;height:0;" />
            <span id="gcActTrack" style="position:absolute;inset:0;border-radius:999px;background:${isActive ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
            <span id="gcActThumb" style="position:absolute;top:2px;left:${isActive ? '20px' : '2px'};width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
          </label>
        </div>
      </div>
    </div>
  `);
}

function updateGcToggleUI(kind, checked) {
  if (kind === 'fp') {
    document.getElementById('gcFpTrack').style.background = checked ? '#10b981' : '#cbd5e1';
    document.getElementById('gcFpThumb').style.left = checked ? '20px' : '2px';
    document.getElementById('gcFpSub').textContent = checked ? 'Shield ON' : 'Shield OFF';
  } else {
    document.getElementById('gcActTrack').style.background = checked ? '#10b981' : '#cbd5e1';
    document.getElementById('gcActThumb').style.left = checked ? '20px' : '2px';
    document.getElementById('gcActSub').textContent = checked ? 'Visible' : 'Disabled';
  }
}

function handleGcDrag(evt, over) {
  evt.preventDefault();
  const z = document.getElementById('gcUploadZone');
  if (z) {
    z.style.borderColor = over ? '#7c3aed' : '#cbd5e1';
    z.style.background = over ? '#f3e8ff' : '#f8fafc';
  }
}

function handleGcDrop(evt) {
  evt.preventDefault();
  handleGcDrag(evt, false);
  const file = evt.dataTransfer?.files?.[0];
  if (file) processGcFile(file);
}

function handleGcFilePick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (file) processGcFile(file);
}

function processGcFile(file) {
  if (!file.type.startsWith('image/')) return showToast('Please select a valid image.', 'err');
  if (file.size > 5 * 1024 * 1024) return showToast('Image size must be under 5 MB.', 'err');
  _pendingGameCardFile = file;
  document.getElementById('gcPreviewImg').src = URL.createObjectURL(file);
  document.getElementById('gcPreviewWrap').style.display = 'block';
  document.getElementById('gcDropPrompt').style.display = 'none';
  document.getElementById('gcCurrentText').textContent = `Selected: ${file.name}`;
  document.getElementById('gcCurrentBar').style.display = 'flex';
}

function removeGcImage(evt) {
  if (evt) { evt.preventDefault(); evt.stopPropagation(); }
  _pendingGameCardFile = null;
  const fi = document.getElementById('gcFileInput');
  const ui = document.getElementById('gcImg');
  if (fi) fi.value = '';
  if (ui) ui.value = '';
  document.getElementById('gcPreviewImg').src = '';
  document.getElementById('gcPreviewWrap').style.display = 'none';
  document.getElementById('gcDropPrompt').style.display = 'flex';
  document.getElementById('gcCurrentBar').style.display = 'none';
}

function previewGcUrl(val) {
  const url = val.trim();
  const img = document.getElementById('gcPreviewImg');
  const wrap = document.getElementById('gcPreviewWrap');
  const prompt = document.getElementById('gcDropPrompt');
  const bar = document.getElementById('gcCurrentBar');
  const txt = document.getElementById('gcCurrentText');
  if (url && !_pendingGameCardFile) {
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (prompt) prompt.style.display = 'none';
    if (txt) txt.textContent = `Current: ${_extractFilename(url)}`;
    if (bar) bar.style.display = 'flex';
  } else if (!url && !_pendingGameCardFile) {
    if (wrap) wrap.style.display = 'none';
    if (prompt) prompt.style.display = 'flex';
    if (bar) bar.style.display = 'none';
  }
}

async function saveGameCard() {
  const name = document.getElementById('gcName').value.trim();
  const slug = (document.getElementById('gcSlug').value.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  if (!name || !slug) return showToast('Game Title is required.', 'err');

  const btn = document.getElementById('saveGcBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingGameCardFile ? 'Uploading...' : 'Saving...';
  }

  try {
    let imageUrl = document.getElementById('gcImg').value.trim();
    if (_pendingGameCardFile) {
      imageUrl = await uploadMediaImage(_pendingGameCardFile, 'game-cards');
    }

    const existing = state.editingCardId ? state.gameCards.find((g) => g.id === state.editingCardId) : null;
    const subVal = document.getElementById('gcSub').value.trim();
    const playText = document.getElementById('gcPlayText').value.trim() || 'PLAY';
    const fpOn = document.getElementById('gcFairplay').checked;
    const isActive = document.getElementById('gcActive').checked;

    const fullPayload = {
      name,
      slug,
      game_type: document.getElementById('gcType').value.trim().toUpperCase() || 'BGMI',
      tag: subVal || existing?.tag || 'CUSTOM ROOM',
      subtitle: subVal,
      play_button_text: playText,
      fairplay_enabled: fpOn,
      icon_key: existing?.icon_key || 'crosshair',
      gradient_css: existing?.gradient_css || 'linear-gradient(135deg, #92400e, #1e1b4b)',
      image_url: imageUrl,
      sort_order: existing?.sort_order ?? (state.gameCards.length + 1),
      is_active: isActive,
    };

    let { error } = state.editingCardId
      ? await sb.from('game_cards').update(fullPayload).eq('id', state.editingCardId)
      : await sb.from('game_cards').insert(fullPayload);

    // Graceful fallback if optional columns haven't been added via SQL yet
    if (error && /subtitle|play_button_text|fairplay_enabled/i.test(error.message || '')) {
      const basePayload = { ...fullPayload };
      delete basePayload.subtitle;
      delete basePayload.play_button_text;
      delete basePayload.fairplay_enabled;
      const retry = state.editingCardId
        ? await sb.from('game_cards').update(basePayload).eq('id', state.editingCardId)
        : await sb.from('game_cards').insert(basePayload);
      error = retry.error;
      if (!error) {
        showToast('Saved! Run the 3-line Game Cards SQL to enable Play Text & FairPlay toggle.', 'ok');
      }
    }

    if (error) throw error;

    _pendingGameCardFile = null;
    state.editingCardId = null;
    closeModal();
    showToast('Game Card saved!');
    logActivity('content', `Saved game card: ${name}`, 'Game Cards');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save Game Card.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '✓ SAVE CHANGES';
    }
  }
}

// ==================== GAME MODES ====================
function renderGameModesPage(el) {
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">➕ Add Game Mode</div></div>
      <div class="form-grid-3">
        <div><label class="field-label">Mode Name</label><input id="gmName" class="input-field" placeholder="e.g. SOLO / DUO / SQUAD" /></div>
        <div><label class="field-label">Slug</label><input id="gmSlug" class="input-field" placeholder="e.g. solo-tpp" /></div>
        <div><label class="field-label">Team Size</label>
          <select id="gmSize" class="select-field"><option value="1">1 (SOLO)</option><option value="2">2 (DUO)</option><option value="4">4 (SQUAD)</option></select>
        </div>
      </div>
      <button class="btn-purple btn-sm" onclick="saveGameMode()">➕ Add Mode</button>
    </div>

    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap">
        <table>
          <thead><tr><th style="padding-left:16px;">NAME</th><th>SLUG</th><th>TEAM SIZE</th><th>STATUS</th><th style="padding-right:16px;">ACTION</th></tr></thead>
          <tbody>
            ${state.gameModes.map((m) => `
              <tr>
                <td style="padding-left:16px;"><strong>${esc(m.name)}</strong></td>
                <td><span class="slug-pill">${esc(m.slug)}</span></td>
                <td>${m.team_size} player(s)</td>
                <td><span class="status-pill ${m.is_active ? 'status-active' : 'status-inactive'}"><span class="status-dot"></span>${m.is_active ? 'ACTIVE' : 'DISABLED'}</span></td>
                <td style="padding-right:16px;">
                  <div style="display:flex;gap:6px;">
                    <button class="act-pill ${m.is_active ? 'act-disable' : 'act-enable'}" onclick="toggleRowActive('game_modes','${m.id}',${!m.is_active})">${m.is_active ? SZ_SVG.toggleOn + ' Disable' : SZ_SVG.toggleOff + ' Enable'}</button>
                    <button class="act-pill act-delete" onclick="deleteRow('game_modes','${m.id}','Game Mode')">${SZ_SVG.trash} Delete</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

async function saveGameMode() {
  const name = document.getElementById('gmName').value.trim().toUpperCase();
  const slug = document.getElementById('gmSlug').value.trim().toLowerCase() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const team_size = parseInt(document.getElementById('gmSize').value, 10) || 1;
  if (!name) return showToast('Enter a mode name.', 'err');
  const { error } = await sb.from('game_modes').insert({ name, slug, team_size });
  if (error) return showToast(error.message, 'err');
  showToast('Game mode added!');
  syncAllData(false);
}

// ==================== REWARDS -> EXACT REWARD BANNERS (COMPACT) ====================
function renderRewardsPage(el) {
  const list = state.rewardBanners || [];
  const totalCount = list.length;
  const activeCount = list.filter((r) => r.is_active).length;
  const hiddenCount = totalCount - activeCount;

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="kpi-ico" style="background:#f3e8ff;color:#7c3aed;">🎁</div>
        <div>
          <div class="section-heading">Reward Banners</div>
          <div class="section-sub">Create and manage promotional offers, tutorials &amp; reward cards for users</div>
        </div>
      </div>
      <button class="btn-purple btn-sm" onclick="openRewardBannerModal(null)">+ Add Reward Banner</button>
    </div>

    <div class="form-grid-3">
      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#f3e8ff;color:#7c3aed;">${SZ_SVG.image}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${totalCount}</div>
          <div class="kpi-label">TOTAL BANNERS</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#ecfdf5;color:#059669;">${SZ_SVG.checkCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${activeCount}</div>
          <div class="kpi-label">ACTIVE BANNERS</div>
        </div>
      </div>

      <div class="kpi-card kpi-card-row">
        <div class="kpi-ico" style="background:#eef2ff;color:#4f46e5;">${SZ_SVG.eyeOff}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${hiddenCount}</div>
          <div class="kpi-label">HIDDEN BANNERS</div>
        </div>
      </div>
    </div>

    ${list.length === 0
      ? `
        <div class="panel-card" style="text-align:center;padding:44px 20px;">
          <div style="width:52px;height:52px;border-radius:14px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-size:22px;margin:0 auto 12px;">🎁</div>
          <div style="font-size:15px;font-weight:800;color:var(--text-dark);margin-bottom:6px;">No Reward Banners Yet</div>
          <div style="font-size:12px;color:#94a3b8;max-width:390px;margin:0 auto 16px;line-height:1.5;">
            Create promotional reward banners to show tutorials, tournament guides, and bonus offers on the user Rewards page.
          </div>
          <button class="btn-purple btn-sm" onclick="openRewardBannerModal(null)">+ Add First Reward Banner</button>
        </div>`
      : `
        <div class="panel-card" style="padding:0;overflow:hidden;">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="padding-left:16px;">IMAGE</th>
                  <th>TITLE &amp; LINK</th>
                  <th>DATE</th>
                  <th>STATUS</th>
                  <th style="padding-right:16px;">ACTION</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((r) => {
                  const thumb = r.image_url
                    ? `<img src="${esc(r.image_url)}" alt="${esc(r.title)}" style="width:76px;height:40px;object-fit:cover;border-radius:7px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:76px;height:40px;border-radius:7px;background:linear-gradient(135deg,#7c3aed,#6366f1);display:flex;align-items:center;justify-content:center;color:#fff;font-size:15px;">🎁</div>`;
                  const linkHtml = r.action_link
                    ? `<a href="${esc(r.action_link)}" target="_blank" rel="noopener" style="color:var(--purple-2);text-decoration:none;font-size:11px;display:inline-flex;align-items:center;gap:4px;">${SZ_SVG.link} ${esc(r.action_link)}</a>`
                    : `<span style="color:#94a3b8;font-weight:500;font-size:11px;display:inline-flex;align-items:center;gap:4px;">${SZ_SVG.link} No link</span>`;
                  return `
                    <tr>
                      <td style="padding:10px 10px 10px 16px;width:102px;">${thumb}</td>
                      <td>
                        <div style="font-size:12px;font-weight:700;color:var(--text-dark);">${esc(r.title || 'Untitled Reward Banner')}</div>
                        <div style="margin-top:2px;">${linkHtml}</div>
                      </td>
                      <td style="color:#94a3b8;font-weight:500;white-space:nowrap;">${fmtFullDate(r.created_at)}</td>
                      <td>
                        <span class="status-pill ${r.is_active ? 'status-active' : 'status-hidden'}"><span class="status-dot"></span>${r.is_active ? 'ACTIVE' : 'HIDDEN'}</span>
                      </td>
                      <td style="padding-right:16px;white-space:nowrap;">
                        <div style="display:flex;gap:6px;align-items:center;">
                          <button class="act-pill act-edit" onclick="openRewardBannerModal('${r.id}')">${SZ_SVG.edit} Edit</button>
                          <button class="act-pill ${r.is_active ? 'act-disable' : 'act-enable'}" onclick="toggleRowActive('reward_banners','${r.id}',${!r.is_active})">${r.is_active ? SZ_SVG.toggleOn + ' Disable' : SZ_SVG.toggleOff + ' Enable'}</button>
                          <button class="act-pill act-delete" onclick="deleteRow('reward_banners','${r.id}','Reward Banner')">${SZ_SVG.trash} Delete</button>
                        </div>
                      </td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>`
    }
  `;
}

function openRewardBannerModal(rewardId) {
  const ed = rewardId ? (state.rewardBanners || []).find((r) => r.id === rewardId) : null;
  state.editingRewardBannerId = ed ? ed.id : null;
  _pendingRewardFile = null;
  const isActive = ed ? Boolean(ed.is_active) : true;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:26px;height:26px;border-radius:7px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;">${ed ? '✎' : '+'}</div>
        <span style="font-size:14px;font-weight:800;color:var(--text-dark);">${ed ? 'Edit Reward Banner' : 'Add Reward Banner'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:7px;">
        <button id="saveRewardBannerBtn" class="btn-purple btn-sm" style="padding:7px 14px;" onclick="saveRewardBanner()">✓ Save Banner</button>
        <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
      </div>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div>
        <label class="field-label">BANNER TITLE (OPTIONAL)</label>
        <input id="rbTitle" class="input-field" value="${esc(ed?.title || '')}" placeholder="e.g. ScrimZone Tournament Tutorial" />
      </div>

      <div>
        <label class="field-label">UPLOAD BANNER IMAGE</label>
        <div
          id="rbUploadZone"
          onclick="document.getElementById('rbFileInput').click()"
          ondragover="handleRbDrag(event, true)"
          ondragleave="handleRbDrag(event, false)"
          ondrop="handleRbDrop(event)"
          style="border:1.6px dashed #cbd5e1;background:#f8fafc;border-radius:11px;padding:15px 12px;text-align:center;cursor:pointer;transition:all 0.15s;"
        >
          <input type="file" id="rbFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleRbFilePick(event)" />

          <div id="rbPreviewWrap" style="${ed?.image_url ? '' : 'display:none;'}position:relative;">
            <img id="rbPreviewImg" src="${esc(ed?.image_url || '')}" alt="Preview" style="width:100%;max-height:140px;object-fit:cover;border-radius:9px;border:1px solid var(--border);display:block;" />
            <button type="button" onclick="removeRbImage(event)" style="position:absolute;top:7px;right:7px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:7px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.22);">✕ Remove</button>
          </div>

          <div id="rbDropPrompt" style="${ed?.image_url ? 'display:none;' : ''}">
            <div style="color:#7c3aed;display:flex;justify-content:center;margin-bottom:4px;">${SZ_SVG.cloud}</div>
            <div style="font-size:12.5px;font-weight:700;color:var(--text-dark);">Click or drag image file here</div>
            <div style="font-size:10px;color:#94a3b8;margin-top:2px;">Supports JPG, PNG, GIF, WEBP (Max 5MB)</div>
          </div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:10px;">
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
        <span style="font-size:9.5px;font-weight:800;color:#94a3b8;letter-spacing:0.6px;">OR PASTE IMAGE URL</span>
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
      </div>

      <div>
        <label class="field-label">IMAGE URL</label>
        <input id="rbImg" class="input-field" value="${esc(ed?.image_url || '')}" placeholder="https://example.com/banner.jpg" oninput="previewRbUrl(this.value)" />
      </div>

      <div>
        <label class="field-label">TAP ACTION LINK (OPTIONAL)</label>
        <input id="rbLink" class="input-field" value="${esc(ed?.action_link || '')}" placeholder="https://youtube.com/watch?v=... or wallet" />
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:flex;align-items:center;gap:9px;">
          <div id="rbVisIconBox" style="width:28px;height:28px;border-radius:8px;background:${isActive ? '#ecfdf5' : '#fef2f2'};color:${isActive ? '#059669' : '#dc2626'};display:flex;align-items:center;justify-content:center;">${SZ_SVG.eye}</div>
          <div>
            <div style="font-size:12px;font-weight:800;color:var(--text-dark);">Visibility Status</div>
            <div id="rbVisSubText" style="font-size:10.5px;color:#94a3b8;">${isActive ? 'Visible to all users in app' : 'Hidden from users in app'}</div>
          </div>
        </div>
        <label style="position:relative;display:inline-block;width:40px;height:22px;cursor:pointer;flex-shrink:0;">
          <input type="checkbox" id="rbVisible" ${isActive ? 'checked' : ''} onchange="updateRbVisibilityUI(this.checked)" style="opacity:0;width:0;height:0;" />
          <span id="rbVisTrack" style="position:absolute;inset:0;border-radius:999px;background:${isActive ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
          <span id="rbVisThumb" style="position:absolute;top:3px;left:${isActive ? '21px' : '3px'};width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
        </label>
      </div>
    </div>
  `);
}

function updateRbVisibilityUI(checked) {
  const track = document.getElementById('rbVisTrack');
  const thumb = document.getElementById('rbVisThumb');
  const iconBox = document.getElementById('rbVisIconBox');
  const sub = document.getElementById('rbVisSubText');
  if (track) track.style.background = checked ? '#10b981' : '#cbd5e1';
  if (thumb) thumb.style.left = checked ? '21px' : '3px';
  if (iconBox) {
    iconBox.style.background = checked ? '#ecfdf5' : '#fef2f2';
    iconBox.style.color = checked ? '#059669' : '#dc2626';
  }
  if (sub) sub.textContent = checked ? 'Visible to all users in app' : 'Hidden from users in app';
}

function handleRbDrag(evt, over) {
  evt.preventDefault();
  const z = document.getElementById('rbUploadZone');
  if (z) {
    z.style.borderColor = over ? '#7c3aed' : '#cbd5e1';
    z.style.background = over ? '#f3e8ff' : '#f8fafc';
  }
}

function handleRbDrop(evt) {
  evt.preventDefault();
  handleRbDrag(evt, false);
  const file = evt.dataTransfer?.files?.[0];
  if (file) processRbFile(file);
}

function handleRbFilePick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (file) processRbFile(file);
}

function processRbFile(file) {
  if (!file.type.startsWith('image/')) return showToast('Please select a valid image (JPG, PNG, GIF, WEBP).', 'err');
  if (file.size > 5 * 1024 * 1024) return showToast('Image size must be under 5 MB.', 'err');
  _pendingRewardFile = file;
  document.getElementById('rbPreviewImg').src = URL.createObjectURL(file);
  document.getElementById('rbPreviewWrap').style.display = 'block';
  document.getElementById('rbDropPrompt').style.display = 'none';
}

function removeRbImage(evt) {
  if (evt) { evt.preventDefault(); evt.stopPropagation(); }
  _pendingRewardFile = null;
  const fi = document.getElementById('rbFileInput');
  const ui = document.getElementById('rbImg');
  if (fi) fi.value = '';
  if (ui) ui.value = '';
  document.getElementById('rbPreviewImg').src = '';
  document.getElementById('rbPreviewWrap').style.display = 'none';
  document.getElementById('rbDropPrompt').style.display = 'block';
}

function previewRbUrl(val) {
  const url = val.trim();
  const img = document.getElementById('rbPreviewImg');
  const wrap = document.getElementById('rbPreviewWrap');
  const prompt = document.getElementById('rbDropPrompt');
  if (url && !_pendingRewardFile) {
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (prompt) prompt.style.display = 'none';
  } else if (!url && !_pendingRewardFile) {
    if (wrap) wrap.style.display = 'none';
    if (prompt) prompt.style.display = 'block';
  }
}

async function saveRewardBanner() {
  const btn = document.getElementById('saveRewardBannerBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingRewardFile ? 'Uploading...' : 'Saving...';
  }
  try {
    let imageUrl = document.getElementById('rbImg').value.trim();
    if (_pendingRewardFile) {
      imageUrl = await uploadMediaImage(_pendingRewardFile, 'reward-banners');
    }
    const titleVal = document.getElementById('rbTitle').value.trim();
    const actionLink = document.getElementById('rbLink').value.trim();
    const isVisible = document.getElementById('rbVisible').checked;

    if (!imageUrl && !titleVal) {
      throw new Error('Please upload an image, paste an Image URL, or enter a Banner Title.');
    }

    const existing = state.editingRewardBannerId
      ? (state.rewardBanners || []).find((r) => r.id === state.editingRewardBannerId)
      : null;

    const payload = {
      title: titleVal,
      image_url: imageUrl,
      action_link: actionLink,
      is_active: isVisible,
      sort_order: existing?.sort_order ?? ((state.rewardBanners || []).length + 1),
    };

    const { error } = state.editingRewardBannerId
      ? await sb.from('reward_banners').update(payload).eq('id', state.editingRewardBannerId)
      : await sb.from('reward_banners').insert(payload);

    if (error) {
      if (error.message && error.message.includes('reward_banners')) {
        throw new Error('Supabase "reward_banners" table not created yet. Run the 1-time SQL first.');
      }
      throw error;
    }

    _pendingRewardFile = null;
    state.editingRewardBannerId = null;
    closeModal();
    showToast('Reward Banner saved!');
    logActivity('content', `Saved reward banner: ${payload.title || 'Untitled'}`, 'Reward Banners');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save Reward Banner.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '✓ Save Banner';
    }
  }
}
