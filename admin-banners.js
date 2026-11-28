// ============================================================================
// SCRIMZONE ADMIN MODULE — HOME BANNERS (COMPACT REFERENCE MATCH)
// Features: Drag & Drop Upload, Live Preview + 1-Click Remove, Visibility Toggle
// ============================================================================

let _pendingBannerFile = null;

function renderBannersPage(el) {
  const totalCount = state.banners.length;
  const activeCount = state.banners.filter((b) => b.is_active).length;
  const inactiveCount = totalCount - activeCount;

  el.innerHTML = `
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
        <div class="kpi-ico" style="background:#fef2f2;color:#dc2626;">${SZ_SVG.minusCircle}</div>
        <div>
          <div class="kpi-value" style="margin-top:0;">${inactiveCount}</div>
          <div class="kpi-label">INACTIVE BANNERS</div>
        </div>
      </div>
    </div>

    <div class="panel-head" style="margin-bottom:10px;">
      <div class="section-heading">All Banners</div>
      <button class="btn-purple btn-sm" onclick="openBannerModal(null)">+ Add Banner</button>
    </div>

    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="padding-left:16px;">IMAGE</th>
              <th>LINK</th>
              <th>DATE</th>
              <th>STATUS</th>
              <th style="padding-right:16px;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            ${state.banners.length === 0
              ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:30px;">No banners yet. Click "+ Add Banner" to add one.</td></tr>`
              : state.banners.map((b) => {
                  const thumbHtml = b.image_url
                    ? `<img src="${esc(b.image_url)}" alt="Banner" style="width:76px;height:40px;object-fit:cover;border-radius:7px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:76px;height:40px;border-radius:7px;background:${esc(b.gradient_css || 'linear-gradient(135deg,#7c3aed,#f97316)')};display:flex;align-items:center;justify-content:center;padding:3px 5px;color:#fff;font-size:9px;font-weight:800;text-align:center;line-height:1.15;overflow:hidden;">${esc(b.title || 'Banner')}</div>`;
                  const linkText = b.action_target
                    ? `<a href="${esc(b.action_target)}" target="_blank" rel="noopener" style="color:var(--purple-2);text-decoration:none;display:inline-flex;align-items:center;gap:5px;">${SZ_SVG.link} ${esc(b.action_target)}</a>`
                    : `<span style="color:#94a3b8;font-weight:500;display:inline-flex;align-items:center;gap:5px;">${SZ_SVG.link} No link</span>`;
                  return `
                    <tr>
                      <td style="padding:10px 10px 10px 16px;width:102px;">${thumbHtml}</td>
                      <td>${linkText}</td>
                      <td style="color:#94a3b8;font-weight:500;white-space:nowrap;">${fmtFullDate(b.created_at)}</td>
                      <td>
                        <span class="status-pill ${b.is_active ? 'status-active' : 'status-inactive'}"><span class="status-dot"></span>${b.is_active ? 'ACTIVE' : 'INACTIVE'}</span>
                      </td>
                      <td style="padding-right:16px;white-space:nowrap;">
                        <div style="display:flex;gap:6px;align-items:center;">
                          <button class="act-pill act-edit" onclick="openBannerModal('${b.id}')">${SZ_SVG.edit} Edit</button>
                          <button class="act-pill ${b.is_active ? 'act-disable' : 'act-enable'}" onclick="toggleRowActive('banners','${b.id}',${!b.is_active})">${b.is_active ? SZ_SVG.toggleOn + ' Disable' : SZ_SVG.toggleOff + ' Enable'}</button>
                          <button class="act-pill act-delete" onclick="deleteRow('banners','${b.id}','Banner')">${SZ_SVG.trash} Delete</button>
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

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.image}</span>
        <span style="font-size:12.5px;font-weight:900;letter-spacing:0.4px;color:var(--text-dark);text-transform:uppercase;">${ed ? 'EDIT BANNER' : 'ADD NEW BANNER'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:7px;">
        <button type="button" onclick="closeModal()" title="Close" style="width:28px;height:28px;border-radius:8px;border:none;background:#fee2e2;color:#ef4444;font-size:13px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
        <button id="saveBannerBtn" class="btn-purple btn-sm" style="padding:7px 14px;" onclick="saveBanner()">+ SAVE</button>
      </div>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div
        id="bannerUploadZone"
        onclick="document.getElementById('bFileInput').click()"
        ondragover="handleBannerDrag(event, true)"
        ondragleave="handleBannerDrag(event, false)"
        ondrop="handleBannerDrop(event)"
        style="border:1.6px dashed #c4b5fd;background:#faf7ff;border-radius:11px;padding:16px 12px;text-align:center;cursor:pointer;transition:all 0.15s;"
      >
        <input type="file" id="bFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleBannerFilePick(event)" />

        <div id="bannerPreviewWrap" style="${ed?.image_url ? '' : 'display:none;'}position:relative;">
          <img id="bannerPreviewImg" src="${esc(ed?.image_url || '')}" alt="Banner Preview" style="width:100%;max-height:140px;object-fit:cover;border-radius:9px;border:1px solid var(--border);display:block;" />
          <button type="button" onclick="removeBannerImage(event)" style="position:absolute;top:7px;right:7px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:7px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.22);">✕ Remove</button>
        </div>

        <div id="bannerDropPrompt" style="${ed?.image_url ? 'display:none;' : ''}">
          <div style="color:#7c3aed;display:flex;justify-content:center;margin-bottom:4px;">${SZ_SVG.cloud}</div>
          <div style="font-size:12.5px;font-weight:700;color:#6d28d9;">Click or drag image here</div>
          <div style="font-size:10px;font-weight:600;color:#94a3b8;margin-top:2px;">JPG, PNG, GIF, WEBP</div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:10px;">
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
        <span style="font-size:9.5px;font-weight:800;color:#94a3b8;letter-spacing:0.6px;">OR PASTE URL</span>
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
      </div>

      <div>
        <label class="field-label">IMAGE URL</label>
        <input id="bImg" class="input-field" value="${esc(ed?.image_url || '')}" placeholder="https://example.com/banner.jpg" oninput="previewBannerUrl(this.value)" />
        <div class="field-help">Direct link to the banner image</div>
      </div>

      <div>
        <label class="field-label">REDIRECT LINK (OPTIONAL)</label>
        <input id="bTarget" class="input-field" value="${esc(ed?.action_target || '')}" placeholder="https://example.com/page" />
        <div class="field-help">Where users go when they tap the banner</div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:flex;align-items:center;gap:9px;">
          <div id="bVisIconBox" style="width:28px;height:28px;border-radius:8px;background:${isActive ? '#ecfdf5' : '#fef2f2'};color:${isActive ? '#059669' : '#dc2626'};display:flex;align-items:center;justify-content:center;">${SZ_SVG.eye}</div>
          <div>
            <div style="font-size:12px;font-weight:800;color:var(--text-dark);">Visible on Homepage</div>
            <div id="bVisSubText" style="font-size:10.5px;color:#94a3b8;">${isActive ? 'Users will see this banner' : 'Hidden from homepage'}</div>
          </div>
        </div>
        <label style="position:relative;display:inline-block;width:40px;height:22px;cursor:pointer;flex-shrink:0;">
          <input type="checkbox" id="bVisible" ${isActive ? 'checked' : ''} onchange="updateBannerVisibilityUI(this.checked)" style="opacity:0;width:0;height:0;" />
          <span id="bVisTrack" style="position:absolute;inset:0;border-radius:999px;background:${isActive ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
          <span id="bVisThumb" style="position:absolute;top:3px;left:${isActive ? '21px' : '3px'};width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
        </label>
      </div>
    </div>
  `);
}

function updateBannerVisibilityUI(checked) {
  const track = document.getElementById('bVisTrack');
  const thumb = document.getElementById('bVisThumb');
  const iconBox = document.getElementById('bVisIconBox');
  const sub = document.getElementById('bVisSubText');
  if (track) track.style.background = checked ? '#10b981' : '#cbd5e1';
  if (thumb) thumb.style.left = checked ? '21px' : '3px';
  if (iconBox) {
    iconBox.style.background = checked ? '#ecfdf5' : '#fef2f2';
    iconBox.style.color = checked ? '#059669' : '#dc2626';
  }
  if (sub) sub.textContent = checked ? 'Users will see this banner' : 'Hidden from homepage';
}

function handleBannerDrag(evt, over) {
  evt.preventDefault();
  const zone = document.getElementById('bannerUploadZone');
  if (zone) {
    zone.style.borderColor = over ? '#7c3aed' : '#c4b5fd';
    zone.style.background = over ? '#f3e8ff' : '#faf7ff';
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
  if (!file.type.startsWith('image/')) return showToast('Please select a valid image (JPG, PNG, GIF, WEBP).', 'err');
  if (file.size > 5 * 1024 * 1024) return showToast('Image size must be under 5 MB.', 'err');
  _pendingBannerFile = file;
  document.getElementById('bannerPreviewImg').src = URL.createObjectURL(file);
  document.getElementById('bannerPreviewWrap').style.display = 'block';
  document.getElementById('bannerDropPrompt').style.display = 'none';
}

function removeBannerImage(evt) {
  if (evt) { evt.preventDefault(); evt.stopPropagation(); }
  _pendingBannerFile = null;
  const fi = document.getElementById('bFileInput');
  const ui = document.getElementById('bImg');
  if (fi) fi.value = '';
  if (ui) ui.value = '';
  document.getElementById('bannerPreviewImg').src = '';
  document.getElementById('bannerPreviewWrap').style.display = 'none';
  document.getElementById('bannerDropPrompt').style.display = 'block';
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
      imageUrl = await uploadMediaImage(_pendingBannerFile, 'banners');
    }
    const existing = state.editingBannerId ? state.banners.find((b) => b.id === state.editingBannerId) : null;
    if (!imageUrl && !existing?.gradient_css) {
      throw new Error('Please upload a banner image or paste an Image URL.');
    }
    const target = document.getElementById('bTarget').value.trim();
    const isVisible = document.getElementById('bVisible').checked;

    const payload = {
      title: existing?.title || 'Banner',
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
    closeModal();
    showToast('Banner saved!');
    logActivity('content', 'Saved homepage banner', 'Banners');
    syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save banner.', 'err');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '+ SAVE';
    }
  }
}
