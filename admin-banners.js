// ============================================================================
// SCRIMZONE ADMIN MODULE — BANNERS (VIDEO LAYOUT + DIRECT IMAGE UPLOAD)
// Supports uploading images directly to Supabase Storage ('media' bucket)
// Includes instant preview & 1-click Remove Image button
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

  openModal(ed ? 'Edit Banner' : 'Add New Banner', `
    <div>
      <label class="field-label">Upload Banner Image</label>
      <div
        id="bannerUploadZone"
        onclick="document.getElementById('bFileInput').click()"
        style="border:2px dashed #c4b5fd;background:#faf8ff;border-radius:12px;padding:16px;text-align:center;cursor:pointer;transition:border-color 0.15s;"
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
        <div style="font-size:13px;font-weight:700;color:var(--purple-2);" id="bannerFileLabel">
          📤 Click to Choose Image from Device
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">
          PNG, JPG, WEBP (Recommended 16:9 • Max 5MB)
        </div>
      </div>
    </div>

    <div>
      <label class="field-label">Or Paste Image URL (Optional)</label>
      <input
        id="bImg"
        class="input-field"
        value="${esc(ed?.image_url || '')}"
        placeholder="https://... (auto-filled when you upload an image)"
        oninput="previewBannerUrl(this.value)"
      />
    </div>

    <div>
      <label class="field-label">Redirect Link (Optional)</label>
      <input id="bTarget" class="input-field" value="${esc(ed?.action_target || '')}" placeholder="https://... or leave blank for No link" />
    </div>

    <div class="form-grid-2" style="margin-bottom:0;">
      <div>
        <label class="field-label">Title</label>
        <input id="bTitle" class="input-field" value="${esc(ed?.title || '')}" placeholder="e.g. SUNDAY MEGA SCRIM" />
      </div>
      <div>
        <label class="field-label">Subtitle</label>
        <input id="bSub" class="input-field" value="${esc(ed?.subtitle || '')}" placeholder="Short subtitle" />
      </div>
    </div>

    <div class="form-grid-3" style="margin-bottom:0;">
      <div>
        <label class="field-label">Tag</label>
        <input id="bTag" class="input-field" value="${esc(ed?.tag || 'PROMO')}" />
      </div>
      <div>
        <label class="field-label">Action Type</label>
        <select id="bAction" class="select-field">
          ${['url', 'info', 'wallet', 'earn', 'support', 'game'].map((a) => `<option value="${a}" ${(ed?.action_type || 'url') === a ? 'selected' : ''}>${a.toUpperCase()}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="field-label">Sort Order</label>
        <input id="bOrder" type="number" class="input-field" value="${ed?.sort_order ?? state.banners.length + 1}" />
      </div>
    </div>

    <div>
      <label class="field-label">Fallback Gradient CSS</label>
      <input id="bGrad" class="input-field" value="${esc(ed?.gradient_css || 'linear-gradient(135deg, #f97316, #b91c1c)')}" />
    </div>

    <button id="saveBannerBtn" class="btn-purple" onclick="saveBanner()">${ed ? '💾 Update Banner' : '+ Add Banner'}</button>
  `);
}

function handleBannerFilePick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Please select a valid image file (PNG, JPG, WEBP).', 'err');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size must be under 5 MB.', 'err');
    return;
  }

  _pendingBannerFile = file;
  const previewUrl = URL.createObjectURL(file);
  const img = document.getElementById('bannerPreviewImg');
  const wrap = document.getElementById('bannerPreviewWrap');
  const label = document.getElementById('bannerFileLabel');
  if (img) img.src = previewUrl;
  if (wrap) wrap.style.display = 'block';
  if (label) label.textContent = `✓ Selected: ${file.name} (Click to change)`;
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
  const label = document.getElementById('bannerFileLabel');

  if (fileInput) fileInput.value = '';
  if (urlInput) urlInput.value = '';
  if (img) img.src = '';
  if (wrap) wrap.style.display = 'none';
  if (label) label.textContent = '📤 Click to Choose Image from Device';
}

function previewBannerUrl(val) {
  const url = val.trim();
  const img = document.getElementById('bannerPreviewImg');
  const wrap = document.getElementById('bannerPreviewWrap');
  if (url && !_pendingBannerFile) {
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
  } else if (!url && !_pendingBannerFile) {
    if (wrap) wrap.style.display = 'none';
  }
}

async function saveBanner() {
  const btn = document.getElementById('saveBannerBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingBannerFile ? 'Uploading image...' : 'Saving...';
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

    const target = document.getElementById('bTarget').value.trim();
    const actionVal = document.getElementById('bAction').value;
    const payload = {
      tag: document.getElementById('bTag').value.trim() || 'PROMO',
      title: document.getElementById('bTitle').value.trim() || 'Promo Banner',
      subtitle: document.getElementById('bSub').value.trim(),
      action_type: target ? actionVal : (actionVal === 'url' ? 'info' : actionVal),
      action_target: target,
      image_url: imageUrl,
      gradient_css: document.getElementById('bGrad').value.trim() || 'linear-gradient(135deg, #f97316, #b91c1c)',
      sort_order: parseInt(document.getElementById('bOrder').value, 10) || 1,
    };

    const { error } = state.editingBannerId
      ? await sb.from('banners').update(payload).eq('id', state.editingBannerId)
      : await sb.from('banners').insert(payload);

    if (error) throw error;

    _pendingBannerFile = null;
    state.editingBannerId = null;
    closeModal();
    showToast('Banner saved!');
    logActivity('content', `Saved banner: ${payload.title}`, 'Banners');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save banner.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = state.editingBannerId ? '💾 Update Banner' : '+ Add Banner';
    }
  }
}
