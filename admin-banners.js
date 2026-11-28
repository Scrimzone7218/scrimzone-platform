// ============================================================================
// SCRIMZONE ADMIN MODULE — BANNERS (EXACT REFERENCE MODAL & TABLE)
// Features: Drag & Drop Upload, Live Preview + Remove, Visibility Toggle
// ============================================================================

let _pendingBannerFile = null;

function renderBannersPage(el) {
  const totalCount = state.banners.length;
  const activeCount = state.banners.filter((b) => b.is_active).length;
  const inactiveCount = totalCount - activeCount;

  el.innerHTML = `
    <div class="form-grid-3" style="margin-bottom:20px;">
      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#f3e8ff;color:#7c3aed;font-size:18px;">🖼️</div>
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
        <div class="kpi-ico" style="width:42px;height:42px;background:#fee2e2;color:#dc2626;font-size:18px;">⊘</div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${inactiveCount}</div>
          <div class="kpi-label" style="margin-top:2px;">INACTIVE BANNERS</div>
        </div>
      </div>
    </div>

    <div class="panel-head" style="margin-bottom:12px;">
      <div style="font-size:18px;font-weight:800;color:var(--text-dark);">All Banners</div>
      <button class="btn-purple btn-sm" style="padding:10px 18px;border-radius:11px;" onclick="openBannerModal(null)">+ Add Banner</button>
    </div>

    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="padding-left:18px;">IMAGE</th>
              <th>LINK</th>
              <th>DATE</th>
              <th>STATUS</th>
              <th style="padding-right:18px;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            ${state.banners.length === 0
              ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:32px;">No banners yet. Click "+ Add Banner" to add one.</td></tr>`
              : state.banners.map((b) => {
                  const thumbHtml = b.image_url
                    ? `<img src="${esc(b.image_url)}" alt="${esc(b.title)}" style="width:94px;height:48px;object-fit:cover;border-radius:8px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:94px;height:48px;border-radius:8px;background:${esc(b.gradient_css || 'linear-gradient(135deg,#7c3aed,#f97316)')};display:flex;align-items:center;justify-content:center;padding:4px 6px;color:#fff;font-size:10px;font-weight:800;text-align:center;line-height:1.15;overflow:hidden;">${esc(b.title || 'Banner')}</div>`;
                  const linkText = b.action_target
                    ? `<a href="${esc(b.action_target)}" target="_blank" rel="noopener" style="color:var(--purple-2);text-decoration:none;">🔗 ${esc(b.action_target)}</a>`
                    : `<span style="color:var(--text-muted);font-weight:500;">🔗 No link</span>`;
                  return `
                    <tr>
                      <td style="padding:14px 10px 14px 18px;width:120px;">${thumbHtml}</td>
                      <td>
                        <div style="font-size:12.5px;">${linkText}</div>
                        ${b.title ? `<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${esc(b.title)}</div>` : ''}
                      </td>
                      <td style="color:var(--text-muted);font-weight:500;white-space:nowrap;">${fmtFullDate(b.created_at)}</td>
                      <td>
                        <span class="kpi-badge ${b.is_active ? 'b-green' : 'b-red'}">● ${b.is_active ? 'ACTIVE' : 'INACTIVE'}</span>
                      </td>
                      <td style="padding-right:18px;white-space:nowrap;">
                        <div style="display:flex;gap:7px;align-items:center;">
                          <button class="btn-purple btn-xs" style="background:#f3e8ff;color:#7c3aed;box-shadow:none;padding:6px 11px;" onclick="openBannerModal('${b.id}')">✏️ Edit</button>
                          <button class="btn-purple btn-xs" style="background:${b.is_active ? '#d1fae5' : '#dbeafe'};color:${b.is_active ? '#059669' : '#2563eb'};box-shadow:none;padding:6px 11px;" onclick="toggleRowActive('banners','${b.id}',${!b.is_active})">${b.is_active ? '👁️ Disable' : '👁️ Enable'}</button>
                          <button class="btn-purple btn-xs btn-red" style="padding:6px 11px;" onclick="deleteRow('banners','${b.id}','Banner')">🗑️ Delete</button>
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

function openBannerModal(bannerId) {
  const ed = bannerId ? state.banners.find((b) => b.id === bannerId) : null;
  state.editingBannerId = ed ? ed.id : null;
  _pendingBannerFile = null;
  const isActive = ed ? Boolean(ed.is_active) : true;

  // Custom clean white modal matching exact reference layout
  const modal = document.getElementById('adminModal');
  const box = modal.querySelector('.modal-box');
  box.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:30px;height:30px;border-radius:8px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:16px;">${ed ? '✎' : '+'}</div>
        <span style="font-size:15.5px;font-weight:800;color:var(--text-dark);">${ed ? 'Edit Banner' : 'Add Banner'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <button id="saveBannerBtn" class="btn-purple btn-sm" style="padding:8px 16px;border-radius:10px;" onclick="saveBanner()">✓ Save Banner</button>
        <button type="button" onclick="closeBannerModal()" style="width:30px;height:30px;border-radius:8px;border:none;background:#f8fafc;color:#64748b;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
      </div>
    </div>

    <div class="modal-body" style="padding:20px;gap:15px;background:#fff;">
      <div>
        <label class="field-label">BANNER TITLE (OPTIONAL)</label>
        <input id="bTitle" class="input-field" value="${esc(ed?.title || '')}" placeholder="e.g. ScrimZone Tournament Tutorial" />
      </div>

      <div>
        <label class="field-label">UPLOAD BANNER IMAGE</label>
        <div
          id="bannerUploadZone"
          onclick="document.getElementById('bFileInput').click()"
          ondragover="handleBannerDrag(event, true)"
          ondragleave="handleBannerDrag(event, false)"
          ondrop="handleBannerDrop(event)"
          style="border:1.8px dashed #cbd5e1;background:#f8fafc;border-radius:12px;padding:18px 14px;text-align:center;cursor:pointer;transition:all 0.15s;"
        >
          <input
            type="file"
            id="bFileInput"
            accept="image/png,image/jpeg,image/webp,image/gif"
            style="display:none;"
            onchange="handleBannerFilePick(event)"
          />

          <div id="bannerPreviewWrap" style="${ed?.image_url ? '' : 'display:none;'}position:relative;margin-bottom:10px;">
            <img
              id="bannerPreviewImg"
              src="${esc(ed?.image_url || '')}"
              alt="Preview"
              style="width:100%;max-height:150px;object-fit:cover;border-radius:10px;border:1px solid var(--border);display:block;"
            />
            <button
              type="button"
              onclick="removeBannerImage(event)"
              style="position:absolute;top:8px;right:8px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.25);"
            >✕ Remove</button>
          </div>

          <div id="bannerDropPrompt" style="${ed?.image_url ? 'display:none;' : ''}">
            <div style="font-size:24px;color:#7c3aed;margin-bottom:4px;">☁️</div>
            <div style="font-size:13px;font-weight:700;color:var(--text-dark);" id="bannerFileLabel">Click or drag image file here</div>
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
        <input
          id="bImg"
          class="input-field"
          value="${esc(ed?.image_url || '')}"
          placeholder="https://example.com/banner.jpg"
          oninput="previewBannerUrl(this.value)"
        />
      </div>

      <div>
        <label class="field-label">TAP ACTION LINK (OPTIONAL)</label>
        <input
          id="bTarget"
          class="input-field"
          value="${esc(ed?.action_target || '')}"
          placeholder="https://youtube.com/watch?v=... or wallet"
        />
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div id="visIconBox" style="width:32px;height:32px;border-radius:9px;background:${isActive ? '#d1fae5' : '#fee2e2'};color:${isActive ? '#059669' : '#dc2626'};display:flex;align-items:center;justify-content:center;font-size:15px;">👁️</div>
          <div>
            <div style="font-size:13px;font-weight:800;color:var(--text-dark);">Visibility Status</div>
            <div id="visSubText" style="font-size:11px;color:var(--text-muted);">${isActive ? 'Visible to all users in app' : 'Hidden from users in app'}</div>
          </div>
        </div>
        <label style="position:relative;display:inline-block;width:44px;height:24px;cursor:pointer;flex-shrink:0;">
          <input type="checkbox" id="bVisible" ${isActive ? 'checked' : ''} onchange="updateVisibilityUI(this.checked)" style="opacity:0;width:0;height:0;" />
          <span id="visTrack" style="position:absolute;inset:0;border-radius:999px;background:${isActive ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
          <span id="visThumb" style="position:absolute;top:3px;left:${isActive ? '23px' : '3px'};width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
        </label>
      </div>
    </div>
  `;
  modal.classList.add('open');
}

function closeBannerModal() {
  const modal = document.getElementById('adminModal');
  modal.classList.remove('open');
  // Restore standard modal structure for other admin pages
  const box = modal.querySelector('.modal-box');
  box.innerHTML = `
    <div class="modal-head">
      <span id="adminModalTitle">Modal</span>
      <button style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer;" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body" id="adminModalBody"></div>
  `;
}

function updateVisibilityUI(checked) {
  const track = document.getElementById('visTrack');
  const thumb = document.getElementById('visThumb');
  const iconBox = document.getElementById('visIconBox');
  const sub = document.getElementById('visSubText');
  if (track) track.style.background = checked ? '#10b981' : '#cbd5e1';
  if (thumb) thumb.style.left = checked ? '23px' : '3px';
  if (iconBox) {
    iconBox.style.background = checked ? '#d1fae5' : '#fee2e2';
    iconBox.style.color = checked ? '#059669' : '#dc2626';
  }
  if (sub) sub.textContent = checked ? 'Visible to all users in app' : 'Hidden from users in app';
}

function handleBannerDrag(evt, over) {
  evt.preventDefault();
  const zone = document.getElementById('bannerUploadZone');
  if (zone) {
    zone.style.borderColor = over ? '#7c3aed' : '#cbd5e1';
    zone.style.background = over ? '#f3e8ff' : '#f8fafc';
  }
}

function handleBannerDrop(evt) {
  evt.preventDefault();
  handleBannerDrag(evt, false);
  const file = evt.dataTransfer?.files?.[0];
  if (file) processBannerFile(file);
}

function handleBannerFilePick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (file) processBannerFile(file);
}

function processBannerFile(file) {
  if (!file.type.startsWith('image/')) {
    return showToast('Please select a valid image (JPG, PNG, GIF, WEBP).', 'err');
  }
  if (file.size > 5 * 1024 * 1024) {
    return showToast('Image size must be under 5 MB.', 'err');
  }

  _pendingBannerFile = file;
  const previewUrl = URL.createObjectURL(file);
  const img = document.getElementById('bannerPreviewImg');
  const wrap = document.getElementById('bannerPreviewWrap');
  const prompt = document.getElementById('bannerDropPrompt');
  if (img) img.src = previewUrl;
  if (wrap) wrap.style.display = 'block';
  if (prompt) prompt.style.display = 'none';
}

function removeBannerImage(evt) {
  if (evt) {
    evt.preventDefault();
    evt.stopPropagation();
  }
  _pendingBannerFile = null;
  const fileInput = document.getElementById('bFileInput');
  const urlInput = document.getElementById('bImg');
  const img = document.getElementById('bannerPreviewImg');
  const wrap = document.getElementById('bannerPreviewWrap');
  const prompt = document.getElementById('bannerDropPrompt');

  if (fileInput) fileInput.value = '';
  if (urlInput) urlInput.value = '';
  if (img) img.src = '';
  if (wrap) wrap.style.display = 'none';
  if (prompt) prompt.style.display = 'block';
}

function previewBannerUrl(val) {
  const url = val.trim();
  const img = document.getElementById('bannerPreviewImg');
  const wrap = document.getElementById('bannerPreviewWrap');
  const prompt = document.getElementById('bannerDropPrompt');
  if (url && !_pendingBannerFile) {
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (prompt) prompt.style.display = 'none';
  } else if (!url && !_pendingBannerFile) {
    if (wrap) wrap.style.display = 'none';
    if (prompt) prompt.style.display = 'block';
  }
}

async function saveBanner() {
  const btn = document.getElementById('saveBannerBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingBannerFile ? 'Uploading...' : 'Saving...';
  }

  try {
    let imageUrl = document.getElementById('bImg').value.trim();

    if (_pendingBannerFile) {
      const ext = (_pendingBannerFile.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
      const filePath = `banners/banner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: upErr } = await sb.storage
        .from('media')
        .upload(filePath, _pendingBannerFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: _pendingBannerFile.type,
        });

      if (upErr) {
        throw new Error(
          upErr.message.includes('Bucket not found')
            ? 'Supabase "media" storage bucket not created yet. Run the 1-time Storage SQL first.'
            : upErr.message
        );
      }

      const { data: pubData } = sb.storage.from('media').getPublicUrl(filePath);
      imageUrl = pubData.publicUrl;
    }

    const existing = state.editingBannerId
      ? state.banners.find((b) => b.id === state.editingBannerId)
      : null;

    const target = document.getElementById('bTarget').value.trim();
    const titleVal = document.getElementById('bTitle').value.trim();
    const isVisible = document.getElementById('bVisible').checked;

    const payload = {
      title: titleVal || existing?.title || 'Promo Banner',
      subtitle: existing?.subtitle || '',
      tag: existing?.tag || 'PROMO',
      action_type: target ? (target.startsWith('http') ? 'url' : target.toLowerCase()) : 'info',
      action_target: target,
      image_url: imageUrl,
      gradient_css: existing?.gradient_css || 'linear-gradient(135deg, #7c3aed, #f97316)',
      sort_order: existing?.sort_order ?? (state.banners.length + 1),
      is_active: isVisible,
    };

    const { error } = state.editingBannerId
      ? await sb.from('banners').update(payload).eq('id', state.editingBannerId)
      : await sb.from('banners').insert(payload);

    if (error) throw error;

    _pendingBannerFile = null;
    state.editingBannerId = null;
    closeBannerModal();
    showToast('Banner saved!');
    logActivity('content', `Saved banner: ${payload.title}`, 'Banners');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save banner.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '✓ Save Banner';
    }
  }
}
