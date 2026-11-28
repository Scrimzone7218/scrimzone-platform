// ============================================================================
// SCRIMZONE ADMIN MODULE — BANNERS (EXACT VIDEO LAYOUT + MODAL FORM)
// Preserves all existing Supabase banners untouched
// ============================================================================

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

  openModal(ed ? 'Edit Banner' : 'Add New Banner', `
    <div>
      <label class="field-label">Banner Image URL</label>
      <input id="bImg" class="input-field" value="${esc(ed?.image_url || '')}" placeholder="https://... (leave blank for gradient banner)" />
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
    <button class="btn-purple" onclick="saveBanner()">${ed ? '💾 Update Banner' : '+ Add Banner'}</button>
  `);
}

async function saveBanner() {
  const target = document.getElementById('bTarget').value.trim();
  const actionVal = document.getElementById('bAction').value;
  const payload = {
    tag: document.getElementById('bTag').value.trim() || 'PROMO',
    title: document.getElementById('bTitle').value.trim() || 'Promo Banner',
    subtitle: document.getElementById('bSub').value.trim(),
    action_type: target ? actionVal : (actionVal === 'url' ? 'info' : actionVal),
    action_target: target,
    image_url: document.getElementById('bImg').value.trim(),
    gradient_css: document.getElementById('bGrad').value.trim() || 'linear-gradient(135deg, #f97316, #b91c1c)',
    sort_order: parseInt(document.getElementById('bOrder').value, 10) || 1,
  };
  const { error } = state.editingBannerId
    ? await sb.from('banners').update(payload).eq('id', state.editingBannerId)
    : await sb.from('banners').insert(payload);
  if (error) return showToast(error.message, 'err');
  state.editingBannerId = null;
  closeModal();
  showToast('Banner saved!');
  logActivity('content', `Saved banner: ${payload.title}`, 'Banners');
  syncAllData(false);
}
