// ============================================================================
// SCRIMZONE ADMIN MODULE — GAME CARDS, GAME MODES & REWARDS
// ============================================================================

function renderGameCardsPage(el) {
  const ed = state.editingCardId ? state.gameCards.find((g) => g.id === state.editingCardId) : null;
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
        <div><label class="field-label">Image URL (Optional)</label><input id="gcImg" class="input-field" value="${esc(ed?.image_url || '')}" /></div>
        <div><label class="field-label">Sort Order</label><input id="gcOrder" type="number" class="input-field" value="${ed?.sort_order ?? state.gameCards.length + 1}" /></div>
      </div>
      <button class="btn-purple btn-sm" onclick="saveGameCard()">${ed ? '💾 Update Card' : '➕ Save Game Card'}</button>
    </div>

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">🎮 All Game Cards (${state.gameCards.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Name</th><th>Type</th><th>Tag</th><th>Status</th><th>Manage</th></tr></thead>
          <tbody>
            ${state.gameCards.map((g) => `
              <tr>
                <td>#${g.sort_order}</td>
                <td><strong>${esc(g.name)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(g.slug)}</div></td>
                <td><span class="kpi-badge b-purple">${esc(g.game_type)}</span></td>
                <td>${esc(g.tag)}</td>
                <td><span class="kpi-badge ${g.is_active ? 'b-green' : 'b-slate'}">${g.is_active ? 'Active' : 'Hidden'}</span></td>
                <td style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn-purple btn-xs btn-outline" onclick="state.editingCardId='${g.id}';renderPage()">Edit</button>
                  <button class="btn-purple btn-xs btn-amber" onclick="toggleRowActive('game_cards','${g.id}',${!g.is_active})">${g.is_active ? 'Hide' : 'Show'}</button>
                  <button class="btn-purple btn-xs btn-red" onclick="deleteRow('game_cards','${g.id}','Game Card')">Delete</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

async function saveGameCard() {
  const name = document.getElementById('gcName').value.trim();
  const slug = (document.getElementById('gcSlug').value.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  if (!name || !slug) return showToast('Name and slug are required.', 'err');
  const payload = {
    name,
    slug,
    game_type: document.getElementById('gcType').value.trim().toUpperCase() || 'BGMI',
    tag: document.getElementById('gcTag').value.trim() || 'CUSTOM ROOM',
    icon_key: document.getElementById('gcIcon').value,
    gradient_css: document.getElementById('gcGrad').value.trim(),
    image_url: document.getElementById('gcImg').value.trim(),
    sort_order: parseInt(document.getElementById('gcOrder').value, 10) || 1,
  };
  const { error } = state.editingCardId
    ? await sb.from('game_cards').update(payload).eq('id', state.editingCardId)
    : await sb.from('game_cards').insert(payload);
  if (error) return showToast(error.message, 'err');
  state.editingCardId = null;
  showToast('Game Card saved!');
  syncAllData(false);
}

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

function renderRewardsPage(el) {
  const ed = state.editingTaskId ? state.bonusTasks.find((t) => t.id === state.editingTaskId) : null;
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <div class="panel-title">${ed ? '✏️ Edit Bonus Task' : '➕ Add Bonus Task'}</div>
        ${ed ? `<button class="btn-purple btn-xs btn-outline" onclick="state.editingTaskId=null;renderPage()">Cancel</button>` : ''}
      </div>
      <div class="form-grid">
        <div><label class="field-label">Task Title</label><input id="tkTitle" class="input-field" value="${esc(ed?.title || '')}" placeholder="e.g. Join Official Telegram" /></div>
        <div><label class="field-label">Subtitle</label><input id="tkSub" class="input-field" value="${esc(ed?.subtitle || '')}" placeholder="Daily room alerts" /></div>
        <div><label class="field-label">Reward Coins</label><input id="tkCoins" type="number" class="input-field" value="${ed?.reward_coins ?? 10}" /></div>
        <div><label class="field-label">Action URL (Optional)</label><input id="tkUrl" class="input-field" value="${esc(ed?.action_url || '')}" placeholder="https://t.me/..." /></div>
      </div>
      <button class="btn-purple btn-sm" onclick="saveBonusTask()">${ed ? '💾 Update Task' : '➕ Save Task'}</button>
    </div>

    <div class="panel-card">
      <div class="panel-head"><div class="panel-title">🎁 Bonus Tasks (${state.bonusTasks.length})</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Reward</th><th>Link</th><th>Status</th><th>Manage</th></tr></thead>
          <tbody>
            ${state.bonusTasks.map((t) => `
              <tr>
                <td><strong>${esc(t.title)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(t.subtitle)}</div></td>
                <td><span class="kpi-badge b-green">+${t.reward_coins} C</span></td>
                <td style="font-size:11px;color:var(--text-muted);">${esc(t.action_url || '—')}</td>
                <td><span class="kpi-badge ${t.is_active ? 'b-green' : 'b-slate'}">${t.is_active ? 'Active' : 'Hidden'}</span></td>
                <td style="display:flex;gap:6px;">
                  <button class="btn-purple btn-xs btn-outline" onclick="state.editingTaskId='${t.id}';renderPage()">Edit</button>
                  <button class="btn-purple btn-xs btn-amber" onclick="toggleRowActive('bonus_tasks','${t.id}',${!t.is_active})">${t.is_active ? 'Hide' : 'Show'}</button>
                  <button class="btn-purple btn-xs btn-red" onclick="deleteRow('bonus_tasks','${t.id}','Bonus Task')">Delete</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

async function saveBonusTask() {
  const payload = {
    title: document.getElementById('tkTitle').value.trim(),
    subtitle: document.getElementById('tkSub').value.trim(),
    reward_coins: parseInt(document.getElementById('tkCoins').value, 10) || 5,
    action_url: document.getElementById('tkUrl').value.trim(),
  };
  if (!payload.title) return showToast('Enter a task title.', 'err');
  const { error } = state.editingTaskId
    ? await sb.from('bonus_tasks').update(payload).eq('id', state.editingTaskId)
    : await sb.from('bonus_tasks').insert(payload);
  if (error) return showToast(error.message, 'err');
  state.editingTaskId = null;
  showToast('Bonus task saved!');
  syncAllData(false);
}
