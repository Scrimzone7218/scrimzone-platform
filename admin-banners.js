// ============================================================================
// SCRIMZONE ADMIN MODULE — HOME BANNERS (EXACT REFERENCE MATCH)
// Features: Drag & Drop Upload, Live Preview + 1-Click Remove, Visibility Toggle
// ============================================================================

let _pendingBannerFile = null;

function _openBannerModalShell(boxHtml) {
  if (typeof openCustomModal === 'function') {
    openCustomModal(boxHtml);
    return;
  }
  const modal = document.getElementById('adminModal');
  const box = modal.querySelector('.modal-box');
  box.innerHTML = boxHtml;
  modal.classList.add('open');
}

function _closeBannerModalShell() {
  if (typeof closeModal === 'function') {
    closeModal();
  } else {
    document.getElementById('adminModal')?.classList.remove('open');
  }
  const box = document.querySelector('#adminModal .modal-box');
  if (box && !document.getElementById('adminModalTitle')) {
    box.innerHTML = `
      <div class="modal-head">
        <span id="adminModalTitle">Modal</span>
        <button style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer;" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body" id="adminModalBody"></div>
    `;
  }
}

async function _uploadBannerFile(file) {
  if (typeof uploadMediaImage === 'function') {
    return await uploadMediaImage(file, 'banners');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image (JPG, PNG, GIF, WEBP).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size must be under 5 MB.');
  }
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const filePath = `banners/banner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await sb.storage
    .from('media')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });
  if (upErr) {
    throw new Error(
      upErr.message.includes('Bucket not found')
        ? 'Supabase "media" storage bucket not created yet. Run the Storage SQL first.'
        : upErr.message
    );
  }
  const { data: pubData } = sb.storage.from('media').getPublicUrl(filePath);
  return pubData.publicUrl;
}

function renderBannersPage(el) {
  const totalCount = state.banners.length;
  const activeCount = state.banners.filter((b) => b.is_active).length;
  const inactiveCount = totalCount - activeCount;

  el.innerHTML = `
    <div class="form-grid-3" style="margin-bottom:20px;">
      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#f3e8ff;color:#7c3aed;border-radius:11px;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
        </div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${totalCount}</div>
          <div class="kpi-label" style="margin-top:2px;">TOTAL BANNERS</div>
        </div>
      </div>

      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#d1fae5;color:#059669;border-radius:11px;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
        </div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${activeCount}</div>
          <div class="kpi-label" style="margin-top:2px;">ACTIVE BANNERS</div>
        </div>
      </div>

      <div class="kpi-card" style="display:flex;align-items:center;gap:14px;padding:18px;">
        <div class="kpi-ico" style="width:42px;height:42px;background:#fee2e2;color:#dc2626;border-radius:11px;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
        </div>
        <div>
          <div class="kpi-value" style="margin-top:0;font-size:22px;">${inactiveCount}</div>
          <div class="kpi-label" style="margin-top:2px;">INACTIVE BANNERS</div>
        </div>
      </div>
    </div>

    <div class="panel-head" style="margin-bottom:14px;">
      <div style="font-size:18px;font-weight:800;color:var(--text-dark);">All Banners</div>
      <button class="btn-purple btn-sm" style="padding:10px 18px;border-radius:11px;" onclick="openBannerModal(null)">+ Add Banner</button>
    </div>

    <div class="panel-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th style="padding-left:20px;">IMAGE</th>
              <th>LINK</th>
              <th>DATE</th>
              <th>STATUS</th>
              <th style="padding-right:20px;">ACTION</th>
            </tr>
          </thead>
          <tbody>
            ${state.banners.length === 0
              ? `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:36px;">No banners yet. Click "+ Add Banner" to add one.</td></tr>`
              : state.banners.map((b) => {
                  const thumbHtml = b.image_url
                    ? `<img src="${esc(b.image_url)}" alt="Banner" style="width:96px;height:50px;object-fit:cover;border-radius:8px;border:1px solid var(--border);display:block;" />`
                    : `<div style="width:96px;height:50px;border-radius:8px;background:${esc(b.gradient_css || 'linear-gradient(135deg,#7c3aed,#f97316)')};display:flex;align-items:center;justify-content:center;padding:4px 6px;color:#fff;font-size:10px;font-weight:800;text-align:center;line-height:1.15;overflow:hidden;">${esc(b.title || 'Banner')}</div>`;
                  const linkText = b.action_target
                    ? `<a href="${esc(b.action_target)}" target="_blank" rel="noopener" style="color:var(--purple-2);text-decoration:none;display:inline-flex;align-items:center;gap:5px;">🔗 ${esc(b.action_target)}</a>`
                    : `<span style="color:var(--text-muted);font-weight:500;display:inline-flex;align-items:center;gap:5px;">🔗 No link</span>`;
                  return `
                    <tr>
                      <td style="padding:14px 10px 14px 20px;width:124px;">${thumbHtml}</td>
                      <td style="font-size:12.5px;">${linkText}</td>
                      <td style="color:var(--text-muted);font-weight:500;white-space:nowrap;">${fmtFullDate(b.created_at)}</td>
                      <td>
                        <span class="kpi-badge ${b.is_active ? 'b-green' : 'b-red'}">● ${b.is_active ? 'ACTIVE' : 'INACTIVE'}</span>
                      </td>
                      <td style="padding-right:20px;white-space:nowrap;">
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

  _openBannerModalShell(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <span style="color:#7c3aed;display:inline-flex;align-items:center;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
        </span>
        <span style="font-size:13.5px;font-weight:900;letter-spacing:0.4px;color:var(--text-dark);text-transform:uppercase;">${ed ? 'EDIT BANNER' : 'ADD NEW BANNER'}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" onclick="_closeBannerModalShell()" title="Close" style="width:32px;height:32px;border-radius:9px;border:none;background:#fee2e2;color:#ef4444;font-size:14px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
        <button id="saveBannerBtn" class="btn-purple btn-sm" style="padding:8px 16px;border-radius:9px;font-size:12px;letter-spacing:0.4px;" onclick="saveBanner()">+ SAVE</button>
      </div>
    </div>

    <div class="modal-body" style="padding:20px;gap:14px;background:#fff;">
      <div>
        <div
          id="bannerUploadZone"
          onclick="document.getElementById('bFileInput').click()"
          ondragover="handleBannerDrag(event, true)"
          ondragleave="handleBannerDrag(event, false)"
          ondrop="handleBannerDrop(event)"
          style="border:1.8px dashed #c4b5fd;background:#faf7ff;border-radius:12px;padding:22px 14px;text-align:center;cursor:pointer;transition:all 0.15s;"
        >
          <input type="file" id="bFileInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleBannerFilePick(event)" />

          <div id="bannerPreviewWrap" style="${ed?.image_url ? '' : 'display:none;'}position:relative;">
            <img id="bannerPreviewImg" src="${esc(ed?.image_url || '')}" alt="Banner Preview" style="width:100%;max-height:160px;object-fit:cover;border-radius:10px;border:1px solid var(--border);display:block;" />
            <button type="button" onclick="removeBannerImage(event)" style="position:absolute;top:8px;right:8px;background:rgba(220,38,38,0.92);color:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.25);">✕ Remove</button>
          </div>

          <div id="bannerDropPrompt" style="${ed?.image_url ? 'display:none;' : ''}">
            <div style="color:#7c3aed;display:flex;justify-content:center;margin-bottom:6px;">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>
            </div>
            <div style="font-size:13px;font-weight:700;color:#6d28d9;">Click or drag image here</div>
            <div style="font-size:10.5px;font-weight:600;color:#94a3b8;margin-top:3px;">JPG, PNG, GIF, WEBP</div>
          </div>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:10px;margin:0;">
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
        <span style="font-size:10px;font-weight:800;color:#94a3b8;letter-spacing:0.6px;">OR PASTE URL</span>
        <div style="flex:1;height:1px;background:#e2e8f0;"></div>
      </div>

      <div>
        <label class="field-label">IMAGE URL</label>
        <input id="bImg" class="input-field" value="${esc(ed?.image_url || '')}" placeholder="https://example.com/banner.jpg" oninput="previewBannerUrl(this.value)" />
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px;">Direct link to the banner image</div>
      </div>

      <div>
        <label class="field-label">REDIRECT LINK (OPTIONAL)</label>
        <input id="bTarget" class="input-field" value="${esc(ed?.action_target || '')}" placeholder="https://example.com/page" />
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px;">Where users go when they tap the banner</div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div id="bVisIconBox" style="width:32px;height:32px;border-radius:9px;background:${isActive ? '#d1fae5' : '#fee2e2'};color:${isActive ? '#059669' : '#dc2626'};display:flex;align-items:center;justify-content:center;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
          <div>
            <div style="font-size:13px;font-weight:800;color:var(--text-dark);">Visible on Homepage</div>
            <div id="bVisSubText" style="font-size:11px;color:var(--text-muted);">${isActive ? 'Users will see this banner' : 'Hidden from homepage'}</div>
          </div>
        </div>
        <label style="position:relative;display:inline-block;width:44px;height:24px;cursor:pointer;flex-shrink:0;">
          <input type="checkbox" id="bVisible" ${isActive ? 'checked' : ''} onchange="updateBannerVisibilityUI(this.checked)" style="opacity:0;width:0;height:0;" />
          <span id="bVisTrack" style="position:absolute;inset:0;border-radius:999px;background:${isActive ? '#10b981' : '#cbd5e1'};transition:background 0.2s;"></span>
          <span id="bVisThumb" style="position:absolute;top:3px;left:${isActive ? '23px' : '3px'};width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);transition:left 0.2s;"></span>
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
  if (thumb) thumb.style.left = checked ? '23px' : '3px';
  if (iconBox) {
    iconBox.style.background = checked ? '#d1fae5' : '#fee2e2';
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
  const img = document.getElementById('bannerPreviewImg');
  if (img) img.src = '';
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
      imageUrl = await _uploadBannerFile(_pendingBannerFile);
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
    _closeBannerModalShell();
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
Exact Changes Applied
Banners Page & Table: 3 KPI cards (TOTAL BANNERS, ACTIVE BANNERS, INACTIVE BANNERS) with matching icons, All Banners + + Add Banner header, and clean 5-column table (IMAGE, LINK, DATE, STATUS, ACTION — without extra title clutter under No link).

ADD NEW BANNER Modal Header: Purple image icon + uppercase ADD NEW BANNER (EDIT BANNER on edit) on the left; soft-red ✕ close button followed by purple + SAVE button on the right.

Upload Zone (Top of Modal — No Title Field): Dashed lavender dropzone (Click or drag image here • JPG, PNG, GIF, WEBP) with live image preview and a red ✕ Remove button on the preview.

Inputs & Helper Text: — OR PASTE URL — divider, IMAGE URL (Direct link to the banner image), and REDIRECT LINK (OPTIONAL) (Where users go when they tap the banner).

Bottom Toggle Card: Eye icon + Visible on Homepage (Users will see this banner) with the working green toggle switch.   
image_30f760.jpg
+ 1

Upload (10 Seconds)
Download admin-banners.js above.

Upload just this file to your scrimzone-platform root folder on GitHub → Commit changes.

Wait 30 seconds and press Ctrl + Shift + R on [https://scrimzone.pages.dev/admin](https://scrimzone.pages.dev/admin).

Once you check Banners and confirm it matches, send the screenshots for the next tab (Game Cards or Game Modes) and we will do that one next.
