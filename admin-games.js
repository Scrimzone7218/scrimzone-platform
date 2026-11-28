// ============================================================================
// SCRIMZONE ADMIN MODULE — GAME CARDS, GAME MODES & REWARD BANNERS
// Every Image URL field includes Drag & Drop Upload + Preview + Remove Button
// ============================================================================

let _pendingGameCardFile = null;
let _pendingRewardFile = null;

// -------------------- GAME CARDS --------------------
function renderGameCardsPage(el) {
  const ed = state.editingCardId ? state.gameCards.find((g) => g.id === state.editingCardId) : null;
  _pendingGameCardFile = null;

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <div class="panel-title">${ed ? '✏️ Edit Game Card' : '➕ Add Game Card'}</div>
        ${ed ? `<button class="btn-purple btn-xs btn-outline" onclick="state.editingCardId=null;renderPage()">Cancel</button>` : ''}
      </div>

      <div class="form-grid">
        <div><label class="field-label">Card Name</label><input id="gcName" class="input-field" value="${esc(ed?.name || '')}" placeholder="e.g. CLASSIC BGMI" /></div>
        <div><label class="field-label">Slug (Unique)</label><input id="gcSlug" class="input-field" value="${esc(ed?.slug || '')}" placeholder="e.g. classic-bgmi" /></div>
        <div><label class="field-label">Game Type</label><input id="gcType" class="input-field" value="${esc(ed?.game_type || 'BGMI')}" placeholder="BGMI / FREE FIRE" /></div>
        <div><label class="field-label">Badge Tag</label><input id="gcTag" class="input-field" value="${esc(ed?.tag || 'CUSTOM ROOM')}" /></div>
        <div><label class="field-label">Icon Key</label>
          <select id="gcIcon" class="select-field">
            ${['crosshair', 'flame', 'swords', 'bolt', 'trophy', 'gamepad'].map((ic) => `<option value="${ic}" ${ed?.icon_key === ic ? 'selected' : ''}>${ic}</option>`).join('')}
          </select>
        </div>
        <div><label class="field-label">Gradient CSS</label><input id="gcGrad" class="input-field" value="${esc(ed?.gradient_css || 'linear-gradient(135deg, #92400e, #1e1b4b)')}" /></div>
        <div><label class="field-label">Sort Order</label><input id="gcOrder" type="number" class="input-field" value="${ed?.sort_order ?? state.gameCards.length + 1}" /></div>
      </div>

      <div class="form-grid-2" style="align-items:start;">
        <div>
          <label class="field-label">Upload Game Card Image</label>
          <div
            id="gcUploadZone"
            onclick="document.getElementById('gcFileInput').click()"
            ondragover="handleGcDrag(event, true)"
            ondragleave="handleGcDrag(event, false)"
            ondrop="handleGcDrop(event)"
            style="border:1.8px dashed #cbd5e1;background:#f8fafc;border-radius:12px;padding:14px;text-align:center;cursor:pointer;transition:all 0.15s;"
          >
            <input type="file" id="gcFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleGcFilePick(event)" />
            <div id="gcPreviewWrap" style="${ed?.image_url ? '' : 'display:none;'}position:relative;">
              <img id="gcPreviewImg" src="${esc(ed?.image_url || '')}" alt="Card Preview" style="width:100%;max-height:130px;object-fit:cover;border-radius:10px;border:1px solid var(--border);display:block;" />
              <button type="button" onclick="removeGcImage(event)" style="position:absolute;top:8px;right:8px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.25);">✕ Remove</button>
            </div>
            <div id="gcDropPrompt" style="${ed?.image_url ? 'display:none;' : ''}">
              <div style="font-size:20px;color:#7c3aed;margin-bottom:2px;">☁️</div>
              <div style="font-size:12.5px;font-weight:700;color:var(--text-dark);">Click or drag image file here</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">JPG, PNG, GIF, WEBP (Max 5MB)</div>
            </div>
          </div>
        </div>

        <div>
          <label class="field-label">Or Paste Image URL (Optional)</label>
          <input id="gcImg" class="input-field" value="${esc(ed?.image_url || '')}" placeholder="https://example.com/game-card.jpg" oninput="previewGcUrl(this.value)" />
          <div style="font-size:11px;color:var(--text-muted);margin-top:6px;">Leave empty to use the fallback gradient card style.</div>
        </div>
      </div>

      <button id="saveGcBtn" class="btn-purple btn-sm" onclick="saveGameCard()">${ed ? '💾 Update Card' : '➕ Save Game Card'}</button>
    </div>

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">🎮 All Game Cards (${state.gameCards.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Image</th><th>Name</th><th>Type</th><th>Tag</th><th>Status</th><th>Manage</th></tr></thead>
          <tbody>
            ${state.gameCards.map((g) => `
              <tr>
                <td>#${g.sort_order}</td>
                <td>
                  ${g.image_url
                    ? `<img src="${esc(g.image_url)}" alt="${esc(g.name)}" style="width:64px;height:40px;object-fit:cover;border-radius:7px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:64px;height:40px;border-radius:7px;background:${esc(g.gradient_css || 'linear-gradient(135deg,#92400e,#1e1b4b)')};"></div>`
                  }
                </td>
                <td><strong>${esc(g.name)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(g.slug)}</div></td>
                <td><span class="kpi-badge b-purple">${esc(g.game_type)}</span></td>
                <td>${esc(g.tag)}</td>
                <td><span class="kpi-badge ${g.is_active ? 'b-green' : 'b-slate'}">${g.is_active ? 'Active' : 'Hidden'}</span></td>
                <td style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn-purple btn-xs btn-outline" onclick="state.editingCardId='${g.id}';renderPage();window.scrollTo({top:0,behavior:'smooth'})">Edit</button>
                  <button class="btn-purple btn-xs btn-amber" onclick="toggleRowActive('game_cards','${g.id}',${!g.is_active})">${g.is_active ? 'Hide' : 'Show'}</button>
                  <button class="btn-purple btn-xs btn-red" onclick="deleteRow('game_cards','${g.id}','Game Card')">Delete</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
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
  document.getElementById('gcDropPrompt').style.display = 'block';
}

function previewGcUrl(val) {
  const url = val.trim();
  const img = document.getElementById('gcPreviewImg');
  const wrap = document.getElementById('gcPreviewWrap');
  const prompt = document.getElementById('gcDropPrompt');
  if (url && !_pendingGameCardFile) {
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (prompt) prompt.style.display = 'none';
  } else if (!url && !_pendingGameCardFile) {
    if (wrap) wrap.style.display = 'none';
    if (prompt) prompt.style.display = 'block';
  }
}

async function saveGameCard() {
  const name = document.getElementById('gcName').value.trim();
  const slug = (document.getElementById('gcSlug').value.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  if (!name || !slug) return showToast('Name and slug are required.', 'err');

  const btn = document.getElementById('saveGcBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingGameCardFile ? 'Uploading image...' : 'Saving...';
  }

  try {
    let imageUrl = document.getElementById('gcImg').value.trim();
    if (_pendingGameCardFile) {
      imageUrl = await uploadMediaImage(_pendingGameCardFile, 'game-cards');
    }

    const payload = {
      name,
      slug,
      game_type: document.getElementById('gcType').value.trim().toUpperCase() || 'BGMI',
      tag: document.getElementById('gcTag').value.trim() || 'CUSTOM ROOM',
      icon_key: document.getElementById('gcIcon').value,
      gradient_css: document.getElementById('gcGrad').value.trim(),
      image_url: imageUrl,
      sort_order: parseInt(document.getElementById('gcOrder').value, 10) || 1,
    };

    const { error } = state.editingCardId
      ? await sb.from('game_cards').update(payload).eq('id', state.editingCardId)
      : await sb.from('game_cards').insert(payload);
    if (error) throw error;

    _pendingGameCardFile = null;
    state.editingCardId = null;
    showToast('Game Card saved!');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save Game Card.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = state.editingCardId ? '💾 Update Card' : '➕ Save Game Card';
    }
  }
}

// -------------------- GAME MODES --------------------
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

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">⚔️ Active Game Modes (${state.gameModes.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Slug</th><th>Team Size</th><th>Status</th><th>Manage</th></tr></thead>
          <tbody>
            ${state.gameModes.map((m) => `
              <tr>
                <td><strong>${esc(m.name)}</strong></td>
                <td>${esc(m.slug)}</td>
                <td>${m.team_size} player(s)</td>
                <td><span class="kpi-badge ${m.is_active ? 'b-green' : 'b-slate'}">${m.is_active ? 'Active' : 'Disabled'}</span></td>
                <td style="display:flex;gap:6px;">
                  <button class="btn-purple btn-xs btn-amber" onclick="toggleRowActive('game_modes','${m.id}',${!m.is_active})">${m.is_active ? 'Disable' : 'Enable'}</button>
                  <button class="btn-purple btn-xs btn-red" onclick="deleteRow('game_modes','${m.id}','Game Mode')">Delete</button>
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

// -------------------- REWARDS -> EXACT REWARD BANNERS PAGE & MODAL --------------------
function renderRewardsPage(el) {
  const list = state.rewardBanners || [];
  const totalCount = list.length;
  const activeCount = list.filter((r) => r.is_active).length;
  const hiddenCount = totalCount - activeCount;

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:18px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:42px;height:42px;border-radius:12px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">🎁</div>
        <div>
          <div style="font-size:18px;font-weight:800;color:var(--text-dark);line-height:1.2;">Reward Banners</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Create and manage promotional offers, tutorials &amp; reward cards for users</div>
        </div>
      </div>
      <button class="btn-purple btn-sm" style="padding:10px 18px;border-radius:11px;" onclick="openRewardBannerModal(null)">+ Add Reward Banner</button>
    </div>

    <div class="form-grid-3" style="margin-bottom:20px;">
      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#f3e8ff;color:#7c3aed;font-size:18px;">🗂️</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${totalCount}</div>
          <div class="kpi-label" style="margin-top:2px;">TOTAL BANNERS</div>
        </div>
      </div>

      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#d1fae5;color:#059669;font-size:18px;">✓</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${activeCount}</div>
          <div class="kpi-label" style="margin-top:2px;">ACTIVE BANNERS</div>
        </div>
      </div>

      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#e0e7ff;color:#4f46e5;font-size:18px;">🙈</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${hiddenCount}</div>
          <div class="kpi-label" style="margin-top:2px;">HIDDEN BANNERS</div>
        </div>
      </div>
    </div>

    ${list.length === 0
      ? `
        <div class="panel-card" style="text-align:center;padding:56px 24px;">
          <div style="width:62px;height:62px;border-radius:18px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-size:28px;margin:0 auto 16px;">🎁</div>
          <div style="font-size:17px;font-weight:800;color:var(--text-dark);margin-bottom:8px;">No Reward Banners Yet</div>
          <div style="font-size:12.5px;color:var(--text-muted);max-width:420px;margin:0 auto 20px;line-height:1.5;">
            Create promotional reward banners to show tutorials, tournament guides, and bonus offers on the user Rewards page.
          </div>
          <button class="btn-purple btn-sm" style="padding:11px 20px;border-radius:11px;" onclick="openRewardBannerModal(null)">+ Add First Reward Banner</button>
        </div>`
      : `
        <div class="panel-card" style="padding:0;overflow:hidden;">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="padding-left:18px;">IMAGE</th>
                  <th>TITLE &amp; TAP LINK</th>
                  <th>DATE</th>
                  <th>STATUS</th>
                  <th style="padding-right:18px;">ACTION</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((r) => {
                  const thumb = r.image_url
                    ? `<img src="${esc(r.image_url)}" alt="${esc(r.title)}" style="width:94px;height:48px;object-fit:cover;border-radius:8px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:94px;height:48px;border-radius:8px;background:linear-gradient(135deg,#7c3aed,#6366f1);display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;">🎁</div>`;
                  const linkHtml = r.action_link
                    ? `<a href="${esc(r.action_link)}" target="_blank" rel="noopener" style="color:var(--purple-2);text-decoration:none;font-size:11.5px;">🔗 ${esc(r.action_link)}</a>`
                    : `<span style="color:var(--text-muted);font-weight:500;font-size:11.5px;">🔗 No link</span>`;
                  return `
                    <tr>
                      <td style="padding:14px 10px 14px 18px;width:120px;">${thumb}</td>
                      <td>
                        <div style="font-size:13px;font-weight:700;color:var(--text-dark);">${esc(r.title || 'Untitled Reward Banner')}</div>
                        <div style="margin-top:2px;">${linkHtml}</div>
                      </td>
                      <td style="color:var(--text-muted);font-weight:500;white-space:nowrap;">${fmtFullDate(r.created_at)}</td>
                      <td>
                        <span class="kpi-badge ${r.is_active ? 'b-green' : 'b-slate'}">● ${r.is_active ? 'ACTIVE' : 'HIDDEN'}</span>
                      </td>
                      <td style="padding-right:18px;white-space:nowrap;">
                        <div style="display:flex;gap:7px;align-items:center;">
                          <button class="btn-purple btn-xs" style="background:#f3e8ff;color:#7c3aed;box-shadow:none;padding:6px 11px;" onclick="openRewardBannerModal('${r.id}')">✏️ Edit</button>
                          <button class="btn-purple btn-xs" style="background:${r.is_active ? '#d1fae5' : '#dbeafe'};color:${r.is_active ? '#059669' : '#2563eb'};box-shadow:none;padding:6px 11px;" onclick="toggleRowActive('reward_banners','${r.id}',${!r.is_active})">${r.is_active ? '👁️ Hide' : '👁️ Show'}</button>
                          <button class="btn-purple btn-xs btn-red" style="padding:6px 11px;" onclick="deleteRow('reward_banners','${r.id}','Reward Banner')">🗑️ Delete</button>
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
    <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:30px;height:30px;border-radius:8px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:16px;">${ed ? '✎' : '+'}</div>
        <span style="font-size:15.5px;font-weight:800;color:var(--text-dark);">${ed ? 'Edit Reward Banner' : 'Add Reward Banner'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <button id="saveRewardBannerBtn" class="btn-purple btn-sm" style="padding:8px 16px;border-radius:10px;" onclick="saveRewardBanner()">✓ Save Banner</button>
        <button type="button" onclick="closeModal()" style="width:30px;height:30px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
      </div>
    </div>

    <div class="modal-body" style="padding:20px;gap:15px;background:#fff;">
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
          style="border:1.8px dashed #cbd5e1;background:#f8fafc;border-radius:12px;padding:18px 14px;text-align:center;cursor:pointer;transition:all 0.15s;"
        >
          <input type="file" id="rbFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleRbFilePick(event)" />

          <div id="rbPreviewWrap" style="${ed?.image_url ? '' : 'display:none;'}position:relative;margin-bottom:8px;">
            <img id="rbPreviewImg" src="${esc(ed?.image_url || '')}" alt="Preview" style="width:100%;max-height:150px;object-fit:cover;border-radius:10px;border:1px solid var(--border);display:block;" />
            <button type="button" onclick="removeRbImage(event)" style="position:absolute;top:8px;right:8px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.25);">✕ Remove</button>
          </div>

          <div id="rbDropPrompt" style="${ed?.image_url ? 'display:none;' : ''}">
            <div style="font-size:24px;color:#7c3aed;margin-bottom:4px;">☁️</div>
            <div style="font-size:13px;font-weight:700;color:var(--text-dark);">Click or drag image file here</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">Supports JPG, PNG, GIF, WEBP (Max 5MB)</div>
          </div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:10px;margin:2px 0;">
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
        <span style="font-size:10px;font-weight:800;color:#94a3b8;letter-spacing:0.6px;">OR PASTE IMAGE URL</span>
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

      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div id="rbVisIconBox" style="width:32px;height:32px;border-radius:9px;background:${isActive ? '#d1fae5' : '#fee2e2'};color:${isActive ? '#059669' : '#dc2626'};display:flex;align-items:center;justify-content:center;font-size:15px;">👁️</div>
          <div>
            <div style="font-size:13px;font-weight:800;color:var(--text-dark);">Visibility Status</div>
            <div id="rbVisSubText" style="font-size:11px;color:var(--text-muted);">${isActive ? 'Visible to all users in app' : 'Hidden from users in app'}</div>
          </div>
        </div>
        <label style="position:relative;display:inline-block;width:44px;height:24px;cursor:pointer;flex-shrink:0;">
          <input type="checkbox" id="rbVisible" ${isActive ? 'checked' : ''} onchange="updateRbVisibilityUI(this.checked)" style="opacity:0;width:0;height:0;" />
          <span id="rbVisTrack" style="position:absolute;inset:0;border-radius:999px;background:${isActive ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
          <span id="rbVisThumb" style="position:absolute;top:3px;left:${isActive ? '23px' : '3px'};width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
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
  if (thumb) thumb.style.left = checked ? '23px' : '3px';
  if (iconBox) {
    iconBox.style.background = checked ? '#d1fae5' : '#fee2e2';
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
