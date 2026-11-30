// ============================================================================
// SCRIMZONE ADMIN MODULE — LIVE COMMUNITY (REAL-TIME MODERATION & MONITORING)
// Matches Reference Design: LIVE MONITOR + AI ON Badge, Message Count Pill,
// Pastel Chat Canvas, Cream Admin Announcement Bars, 4-Option Moderation Menu
// (Edit Message, Delete for All, Ban Temporary, Ban Permanent), Settings Modal
// ============================================================================

let _commMenuOpenId = null;
let _commSettingsTab = 'settings'; // 'settings' | 'bans'
let _pendingCommImgFile = null;

function _fmtCommTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();
}

function _isAdminPost(p) {
  if (!p) return false;
  if (p.is_admin === true || p.is_announcement === true || p.is_pinned === true) return true;
  if (p.author_role && ['super_admin', 'admin', 'staff'].includes(String(p.author_role).toLowerCase())) return true;
  const prof = p.author_id || p.user_id ? getProfileById(p.author_id || p.user_id) : null;
  if (prof && ['super_admin', 'staff'].includes(String(prof.role || '').toLowerCase())) return true;
  if (!p.author_id && !p.user_id && p.title) return true;
  return false;
}

function _getPostText(p) {
  const body = (p.content || p.body || p.message || '').trim().replace(/^(?:ADMIN\s*[—–-]\s*)+/i, '');
  const title = (p.title || '').trim();
  if (title && body && !['admin', 'admin announcement'].includes(title.toLowerCase())) {
    return `${title} — ${body}`;
  }
  return body || title || '';
}

function _getPostUser(p) {
  const uid = p.user_id || p.author_id || null;
  const prof = uid ? getProfileById(uid) : null;
  const displayName = (
    p.author_name ||
    prof?.in_game_name ||
    prof?.full_name ||
    prof?.username ||
    (prof?.email ? prof.email.split('@')[0] : '') ||
    'Player'
  ).trim();
  const handleRaw = (p.author_handle || displayName).replace(/^@/, '').replace(/[^a-zA-Z0-9_.-]/g, '') || 'Player';
  const userAutoId = prof ? getAutoId(prof, state.profiles || []) : null;
  return {
    uid,
    prof,
    userAutoId,
    displayName,
    handle: `@${handleRaw}`,
    avatarUrl: prof?.avatar_url || '',
  };
}

function _formatCommMentionsHtml(rawText, isAdminBanner = false) {
  const safe = esc(rawText || '');
  return safe.replace(/(^|[\s(])(@[A-Za-z0-9_.-]{2,32})/g, (_m, lead, mention) => {
    const bg = isAdminBanner ? 'rgba(180,83,9,0.16)' : '#ede9fe';
    const col = isAdminBanner ? '#92400e' : '#6d28d9';
    return `${lead}<span style="background:${bg};color:${col};font-weight:800;padding:0.5px 5px;border-radius:5px;">${mention}</span>`;
  });
}

function _tagUserInAdminAnnounce(handle) {
  _closeCommContextMenu();
  const inp = document.getElementById('commAnnounceInput');
  if (!inp) return;
  const cur = inp.value || '';
  const sep = cur && !cur.endsWith(' ') ? ' ' : '';
  inp.value = `${cur}${sep}${handle} `;
  inp.focus();
}

function _getActiveChatBans() {
  const now = Date.now();
  return (state.communityBans || []).filter((b) => {
    if (b.is_active === false) return false;
    if (b.ban_type === 'permanent' || !b.expires_at) return true;
    return new Date(b.expires_at).getTime() > now;
  });
}

function _closeCommContextMenu() {
  const pop = document.getElementById('commCtxMenu');
  if (pop) pop.remove();
  _commMenuOpenId = null;
}

if (!window._commDocClickBound) {
  window._commDocClickBound = true;
  document.addEventListener('click', (evt) => {
    if (!evt.target.closest('#commCtxMenu') && !evt.target.closest('[data-comm-msg-id]')) {
      _closeCommContextMenu();
    }
  });
}

// ==================== MAIN LIVE COMMUNITY PAGE ====================
function renderCommunityPage(el) {
  const cfg = state.communitySettings || { chat_enabled: true, ai_moderation_enabled: true };
  const aiOn = cfg.ai_moderation_enabled !== false;
  const chatOn = cfg.chat_enabled !== false;

  // Set Exact Topbar (LIVE COMMUNITY + purple gear settings icon)
  document.getElementById('topIcon').innerHTML = SZ_SVG.chatBubble;
  document.getElementById('topTitle').textContent = 'LIVE COMMUNITY';
  document.getElementById('topSub').textContent = 'REAL-TIME MODERATION & MONITORING';

  const topRight = document.getElementById('topbarRightActions');
  if (topRight) {
    topRight.innerHTML = `
      <button
        type="button"
        title="Live Community Settings & Banned Users"
        onclick="openCommunitySettingsModal('settings')"
        style="
          width:36px;height:36px;border:none;border-radius:10px;
          background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;
          display:inline-flex;align-items:center;justify-content:center;
          cursor:pointer;box-shadow:0 4px 12px rgba(124,58,237,0.32);
        "
      >${SZ_SVG.gear}</button>`;
  }

  // Sort chronologically (oldest top -> newest bottom like live chat)
  const posts = [...(state.communityPosts || [])].sort(
    (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0)
  );
  const activeBansCount = _getActiveChatBans().length;
  const prevInputVal = document.getElementById('commAnnounceInput')?.value || '';

  el.innerHTML = `
    <div style="
      background:#fff;border:1px solid var(--border);border-radius:16px;overflow:hidden;
      box-shadow:0 4px 18px rgba(109,40,217,0.06);
      display:flex;flex-direction:column;height:calc(100vh - 118px);min-height:520px;
    ">
      <!-- Top Monitor Bar -->
      <div style="
        display:flex;align-items:center;justify-content:space-between;gap:10px;
        padding:10px 16px;background:#fff;border-bottom:1px solid #eef0f6;flex-shrink:0;
      ">
        <div style="display:flex;align-items:center;gap:9px;flex-wrap:wrap;">
          <span style="width:8px;height:8px;border-radius:50%;background:${chatOn ? '#10b981' : '#ef4444'};box-shadow:0 0 0 3px ${chatOn ? 'rgba(16,185,129,0.22)' : 'rgba(239,68,68,0.22)'};display:inline-block;"></span>
          <span style="font-size:10.5px;font-weight:900;letter-spacing:0.6px;color:#334155;">${chatOn ? 'LIVE MONITOR' : 'CHAT PAUSED'}</span>
          <button
            type="button"
            onclick="openCommunitySettingsModal('settings')"
            title="Click to configure AI Auto-Moderation"
            style="
              border:none;border-radius:999px;padding:2.5px 9px;font-size:9.5px;font-weight:800;letter-spacing:0.4px;cursor:pointer;
              background:${aiOn ? '#dcfce7' : '#f1f5f9'};
              color:${aiOn ? '#059669' : '#64748b'};
            "
          >${aiOn ? 'AI ON' : 'AI OFF'}</button>
          ${activeBansCount > 0 ? `
            <button
              type="button"
              onclick="openCommunitySettingsModal('bans')"
              style="border:none;border-radius:999px;padding:2.5px 9px;font-size:9.5px;font-weight:800;cursor:pointer;background:#fef2f2;color:#dc2626;"
            >${activeBansCount} Chat Banned</button>` : ''}
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <span style="
            display:inline-flex;align-items:center;gap:5px;
            background:#f5f3ff;border:1px solid #ede9fe;color:#6d28d9;
            font-size:10.5px;font-weight:800;padding:3.5px 10px;border-radius:999px;
          ">
            <span style="display:inline-flex;width:12px;height:12px;align-items:center;">${SZ_SVG.chatBubble}</span>
            <span id="commMsgCountBadge">${posts.length}</span>
          </span>
        </div>
      </div>

      <!-- Pastel Lavender Scrollable Chat Feed -->
      <div
        id="commChatFeed"
        style="
          flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:11px;
          background:radial-gradient(circle at 20% 20%, #f5f0ff 0%, #f4f2fc 48%, #f8f7ff 100%);
        "
      >
        ${posts.length === 0
          ? `
            <div style="margin:auto;text-align:center;color:#94a3b8;padding:30px;">
              <div style="width:48px;height:48px;border-radius:14px;background:#ede9fe;color:#7c3aed;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;">${SZ_SVG.chatBubble}</div>
              <div style="font-size:14px;font-weight:800;color:#475569;">Live Community is quiet right now</div>
              <div style="font-size:11.5px;margin-top:4px;">Send an Admin Announcement below or wait for players to chat.</div>
            </div>`
          : posts.map((p) => _renderCommBubbleHtml(p, posts)).join('')
        }
      </div>

      <!-- Bottom Admin Announcement Bar -->
      <div style="
        padding:11px 16px 13px;background:#fff;border-top:1px solid #eef0f6;flex-shrink:0;
        display:flex;flex-direction:column;gap:7px;
      ">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="display:inline-flex;align-items:center;gap:6px;font-size:9.5px;font-weight:900;letter-spacing:0.6px;color:#64748b;text-transform:uppercase;">
            <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.megaphone}</span> ADMIN ANNOUNCEMENT
          </span>
          <span style="font-size:10px;color:#94a3b8;font-weight:600;">Click any message above to Edit, Delete or Ban</span>
        </div>

        <!-- Optional Attached Image Preview Strip (with ✕ Remove) -->
        <div id="commImgPreviewStrip" style="display:none;align-items:center;gap:10px;background:#faf7ff;border:1px solid #ddd6fe;border-radius:10px;padding:6px 10px;">
          <img id="commImgPreview" src="" alt="Attachment" style="width:44px;height:32px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;" />
          <span id="commImgName" style="font-size:11px;font-weight:700;color:#475569;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>
          <button type="button" onclick="removeCommAttachment()" style="border:none;background:#fee2e2;color:#dc2626;border-radius:6px;padding:3px 8px;font-size:10.5px;font-weight:800;cursor:pointer;">✕ Remove</button>
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <input type="file" id="commImgInput" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;" onchange="handleCommImgPick(event)" />
          <button
            type="button"
            title="Attach Image to Announcement"
            onclick="document.getElementById('commImgInput').click()"
            style="
              width:38px;height:38px;border:1px solid #e2e8f0;border-radius:10px;
              background:#f8fafc;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;
              cursor:pointer;flex-shrink:0;
            "
          >${SZ_SVG.image}</button>

          <input
            id="commAnnounceInput"
            type="text"
            class="input-field"
            value="${esc(prevInputVal)}"
            placeholder="Write an official admin announcement to broadcast live..."
            onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); sendAdminAnnouncement(); }"
            style="flex:1;background:#f8fafc;border-color:#e8eaf3;border-radius:10px;padding:9.5px 13px;font-size:12.5px;"
          />

          <button
            id="commSendBtn"
            type="button"
            onclick="sendAdminAnnouncement()"
            class="btn-purple btn-sm"
            style="padding:9.5px 18px;border-radius:10px;flex-shrink:0;"
          >${SZ_SVG.send} Send</button>
        </div>
      </div>
    </div>
  `;

  // Auto-scroll to latest message
  setTimeout(() => {
    const feed = document.getElementById('commChatFeed');
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, 20);
}

// Typing-safe live refresh for Admin Community feed (preserves #commAnnounceInput text & focus)
function refreshCommunityLivePane() {
  const feed = document.getElementById('commChatFeed');
  if (!feed) return;
  const posts = [...(state.communityPosts || [])].sort(
    (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0)
  );
  const wasAtBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 70;
  feed.innerHTML = posts.length === 0
    ? `
      <div style="margin:auto;text-align:center;color:#94a3b8;padding:30px;">
        <div style="width:48px;height:48px;border-radius:14px;background:#ede9fe;color:#7c3aed;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;">${SZ_SVG.chatBubble}</div>
        <div style="font-size:14px;font-weight:800;color:#475569;">Live Community is quiet right now</div>
        <div style="font-size:11.5px;margin-top:4px;">Send an Admin Announcement below or wait for players to chat.</div>
      </div>`
    : posts.map((p) => _renderCommBubbleHtml(p, posts)).join('');

  const badge = document.getElementById('commMsgCountBadge');
  if (badge) badge.textContent = String(posts.length);
  if (wasAtBottom) feed.scrollTop = feed.scrollHeight;
}

function _renderCommBubbleHtml(p, allPosts) {
  const autoId = getAutoId(p, allPosts);
  const text = _getPostText(p);
  const timeStr = _fmtCommTime(p.created_at);
  const isAdmin = _isAdminPost(p);
  const editedTag = p.is_edited
    ? `<span style="background:#f1f5f9;color:#64748b;font-size:8.5px;font-weight:800;font-style:italic;padding:1px 5px;border-radius:4px;">edited</span>`
    : '';
  const imgHtml = p.image_url
    ? `<img src="${esc(p.image_url)}" alt="Attachment" style="max-width:260px;max-height:160px;object-fit:cover;border-radius:9px;margin-top:6px;border:1px solid rgba(15,23,42,0.08);display:block;" />`
    : '';

  if (isAdmin) {
    return `
      <div
        data-comm-msg-id="${p.id}"
        onclick="openCommMsgMenu(event, '${p.id}')"
        title="Click to Edit or Delete announcement"
        style="
          width:100%;background:linear-gradient(90deg,#fefce8 0%,#fef9c3 100%);
          border:1px solid #fde68a;border-radius:12px;padding:10px 15px;cursor:pointer;
          display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
          box-shadow:0 2px 6px rgba(245,158,11,0.07);transition:transform 0.12s;
        "
      >
        <div style="min-width:0;flex:1;">
          <div style="font-size:12.5px;font-weight:700;color:#713f12;line-height:1.45;word-break:break-word;">${_formatCommMentionsHtml(text, true)}</div>
          ${imgHtml}
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-size:9.5px;font-weight:900;color:#b45309;letter-spacing:0.5px;">ADMIN</div>
          <div style="font-size:9.5px;color:#a16207;font-weight:600;margin-top:1px;display:flex;align-items:center;gap:5px;justify-content:flex-end;">
            <span>${timeStr} • Msg #${autoId}</span>
            ${p.is_edited ? `<span style="background:rgba(180,83,9,0.14);color:#92400e;font-size:8.5px;font-weight:800;font-style:italic;padding:1px 5px;border-radius:4px;">edited</span>` : ''}
          </div>
        </div>
      </div>`;
  }

  const u = _getPostUser(p);
  const activeBans = _getActiveChatBans();
  const isChatBanned = u.uid && activeBans.some((b) => b.user_id === u.uid);
  const userIdLabel = u.userAutoId ? `ID #${u.userAutoId}` : (u.uid ? `ID #${String(u.uid).slice(0, 6).toUpperCase()}` : '');

  const avatarInner = u.avatarUrl
    ? `<img src="${esc(u.avatarUrl)}" alt="${esc(u.displayName)}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex-shrink:0;border:2px solid #fff;box-shadow:0 2px 6px rgba(124,58,237,0.2);" />`
    : `<div style="width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 2px 7px rgba(124,58,237,0.28);">${SZ_SVG.userSingle}</div>`;

  const avatarEl = u.uid
    ? `<button type="button" onclick="event.stopPropagation(); jumpToUserProfile('${u.uid}','tournaments')" title="Open ${esc(u.displayName)}'s Profile (${esc(userIdLabel)})" style="border:none;background:none;padding:0;cursor:pointer;flex-shrink:0;">${avatarInner}</button>`
    : avatarInner;

  const replyQuoteHtml = (p.reply_to_preview || p.reply_to_name)
    ? `<div style="background:#f8f7ff;border-left:3px solid #7c3aed;border-radius:6px;padding:4px 8px;margin-bottom:5px;font-size:10.5px;color:#64748b;line-height:1.35;">
         <span style="font-weight:800;color:#6d28d9;">↩ ${esc(p.reply_to_name || 'Message')}</span>
         ${p.reply_to_preview ? `<div style="color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px;">${esc(p.reply_to_preview)}</div>` : ''}
       </div>`
    : '';

  return `
    <div style="display:flex;align-items:flex-end;gap:10px;max-width:82%;">
      ${avatarEl}
      <div
        data-comm-msg-id="${p.id}"
        onclick="openCommMsgMenu(event, '${p.id}')"
        title="Click to Moderate (Manage User / Edit / Delete / Ban)"
        style="
          background:#ffffff;border:1px solid #ece8fb;border-radius:14px;border-bottom-left-radius:4px;
          padding:8px 13px;cursor:pointer;min-width:160px;
          box-shadow:0 2px 8px rgba(109,40,217,0.06);transition:border-color 0.14s, box-shadow 0.14s;
        "
        onmouseover="this.style.borderColor='#c4b5fd'"
        onmouseout="this.style.borderColor='#ece8fb'"
      >
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
          ${u.uid
            ? `<button type="button" onclick="event.stopPropagation(); jumpToUserProfile('${u.uid}','tournaments')" title="Open User Profile" style="border:none;background:none;padding:0;cursor:pointer;font-size:11.5px;font-weight:800;color:#4c1d95;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">${esc(u.displayName)}</button>`
            : `<span style="font-size:11.5px;font-weight:800;color:#4c1d95;">${esc(u.displayName)}</span>`
          }
          <span style="font-size:10px;font-weight:600;color:#94a3b8;">${esc(u.handle)}</span>
          ${u.uid && userIdLabel ? `
            <button
              type="button"
              onclick="event.stopPropagation(); jumpToUserProfile('${u.uid}','tournaments')"
              title="Click to manage ${esc(u.displayName)} in Players & Wallets"
              style="border:1px solid #ddd6fe;background:#f5f3ff;color:#6d28d9;font-size:9px;font-weight:900;padding:1.5px 6px;border-radius:5px;cursor:pointer;display:inline-flex;align-items:center;gap:3px;"
              onmouseover="this.style.background='#7c3aed';this.style.color='#fff'"
              onmouseout="this.style.background='#f5f3ff';this.style.color='#6d28d9'"
            >${esc(userIdLabel)} ↗</button>` : ''}
          ${isChatBanned ? `<span style="background:#fee2e2;color:#dc2626;font-size:8.5px;font-weight:800;padding:1px 5px;border-radius:4px;">MUTED</span>` : ''}
        </div>
        ${replyQuoteHtml}
        <div style="font-size:12.5px;font-weight:600;color:#1e1b4b;line-height:1.45;white-space:pre-wrap;word-break:break-word;">${_formatCommMentionsHtml(text, false)}</div>
        ${imgHtml}
        <div style="font-size:9.5px;color:#94a3b8;font-weight:600;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span>${timeStr}</span>
          <span>Msg #${autoId}</span>
          ${editedTag}
        </div>
      </div>
    </div>
  `;
}

// ==================== EXACT 4-OPTION MESSAGE MODERATION POPUP ====================
function openCommMsgMenu(evt, postId) {
  evt.stopPropagation();
  const post = (state.communityPosts || []).find((p) => p.id === postId);
  if (!post) return;

  if (_commMenuOpenId === postId) {
    _closeCommContextMenu();
    return;
  }
  _closeCommContextMenu();
  _commMenuOpenId = postId;

  const isAdmin = _isAdminPost(post);
  const u = _getPostUser(post);

  const menu = document.createElement('div');
  menu.id = 'commCtxMenu';
  menu.style.cssText = `
    position:fixed;z-index:90;min-width:196px;background:#fff;
    border:1px solid #ece8fb;border-radius:14px;padding:6px;
    box-shadow:0 14px 36px rgba(30,27,75,0.18);display:flex;flex-direction:column;gap:2px;
  `;

  const itemStyle = `
    width:100%;border:none;background:transparent;border-radius:9px;padding:9px 11px;
    display:flex;align-items:center;gap:10px;font-size:12.5px;font-weight:700;
    color:#1e1b4b;cursor:pointer;text-align:left;transition:background 0.12s;
  `;

  const uIdTag = u.userAutoId ? `ID #${u.userAutoId}` : 'Profile';
  menu.innerHTML = `
    ${!isAdmin && u.uid ? `
      <button type="button" style="${itemStyle}" onmouseover="this.style.background='#f5f3ff'" onmouseout="this.style.background='transparent'" onclick="_closeCommContextMenu(); jumpToUserProfile('${u.uid}','tournaments')">
        <span style="color:#6d28d9;display:inline-flex;">${SZ_SVG.userSingle}</span>
        <span>Manage User (${esc(uIdTag)}) ↗</span>
      </button>
      <button type="button" style="${itemStyle}" onmouseover="this.style.background='#f5f3ff'" onmouseout="this.style.background='transparent'" onclick="_tagUserInAdminAnnounce('${escJs(u.handle)}')">
        <span style="color:#6d28d9;display:inline-flex;">${SZ_SVG.send}</span>
        <span>Tag ${esc(u.handle)}</span>
      </button>
      <div style="height:1px;background:#f1f5f9;margin:3px 6px;"></div>` : ''}
    <button type="button" style="${itemStyle}" onmouseover="this.style.background='#f5f3ff'" onmouseout="this.style.background='transparent'" onclick="openEditCommMsgModal('${postId}')">
      <span style="color:#6d28d9;display:inline-flex;">${SZ_SVG.editBox}</span>
      <span>Edit Message</span>
    </button>
    <button type="button" style="${itemStyle}" onmouseover="this.style.background='#fef2f2'" onmouseout="this.style.background='transparent'" onclick="deleteCommMessageForAll('${postId}')">
      <span style="color:#6d28d9;display:inline-flex;">${SZ_SVG.trash}</span>
      <span>Delete for All</span>
    </button>
    ${!isAdmin && u.uid ? `
      <div style="height:1px;background:#f1f5f9;margin:3px 6px;"></div>
      <button type="button" style="${itemStyle}" onmouseover="this.style.background='#f5f3ff'" onmouseout="this.style.background='transparent'" onclick="openCommBanModal('${postId}','temporary')">
        <span style="color:#6d28d9;display:inline-flex;">${SZ_SVG.clockSolid}</span>
        <span>Ban Temporary</span>
      </button>
      <button type="button" style="${itemStyle}" onmouseover="this.style.background='#fef2f2'" onmouseout="this.style.background='transparent'" onclick="openCommBanModal('${postId}','permanent')">
        <span style="color:#6d28d9;display:inline-flex;">${SZ_SVG.userBan}</span>
        <span>Ban Permanent</span>
      </button>` : ''}
  `;

  document.body.appendChild(menu);

  // Smart positioning so popup stays inside viewport
  const mw = menu.offsetWidth || 200;
  const mh = menu.offsetHeight || 170;
  let left = evt.clientX + 8;
  let top = evt.clientY - 12;
  if (left + mw > window.innerWidth - 12) left = Math.max(12, evt.clientX - mw - 8);
  if (top + mh > window.innerHeight - 12) top = Math.max(12, window.innerHeight - mh - 12);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

// ---------- 1. Send Admin Announcement (with Optional Image + Remove) ----------
function handleCommImgPick(evt) {
  const file = evt.target.files && evt.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) return showToast('Please pick a valid image (JPG, PNG, GIF, WEBP).', 'err');
  if (file.size > 5 * 1024 * 1024) return showToast('Image must be under 5 MB.', 'err');

  _pendingCommImgFile = file;
  document.getElementById('commImgPreview').src = URL.createObjectURL(file);
  document.getElementById('commImgName').textContent = file.name;
  document.getElementById('commImgPreviewStrip').style.display = 'flex';
}

function removeCommAttachment() {
  _pendingCommImgFile = null;
  const fi = document.getElementById('commImgInput');
  if (fi) fi.value = '';
  const strip = document.getElementById('commImgPreviewStrip');
  if (strip) strip.style.display = 'none';
}

async function sendAdminAnnouncement() {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  const inp = document.getElementById('commAnnounceInput');
  const text = (inp?.value || '').trim();
  if (!text && !_pendingCommImgFile) return showToast('Type an announcement or attach an image.', 'err');

  const btn = document.getElementById('commSendBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = _pendingCommImgFile ? 'Uploading...' : 'Sending...';
  }

  try {
    let imageUrl = '';
    if (_pendingCommImgFile) {
      imageUrl = await uploadMediaImage(_pendingCommImgFile, 'community');
    }

    const fullPayload = {
      title: 'ADMIN',
      content: text,
      is_pinned: true,
      is_admin: true,
      author_id: state.profile?.id || null,
      author_name: state.profile?.full_name || 'Admin',
      author_role: state.profile?.role || 'super_admin',
      image_url: imageUrl,
    };

    let { error } = await sb.from('community_posts').insert(fullPayload);
    if (error && /is_admin|author_id|author_name|author_role|image_url/i.test(error.message || '')) {
      const retry = await sb.from('community_posts').insert({
        title: 'ADMIN',
        content: text,
        is_pinned: true,
      });
      error = retry.error;
    }
    if (error) throw error;

    if (inp) inp.value = '';
    removeCommAttachment();
    showToast('Announcement sent live!');
    logActivity('community', `Broadcasted Live Community announcement`, 'Live Community');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to send announcement.', 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${SZ_SVG.send} Send`;
    }
  }
}

// ---------- 2. Edit Message Modal ----------
function openEditCommMsgModal(postId) {
  _closeCommContextMenu();
  const p = (state.communityPosts || []).find((x) => x.id === postId);
  if (!p) return;

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.editBox}</span>
        <span style="font-size:13px;font-weight:900;color:#1e1b4b;text-transform:uppercase;">EDIT MESSAGE</span>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>
    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div>
        <label class="field-label">MESSAGE CONTENT</label>
        <textarea id="editCommText" rows="4" class="textarea-field">${esc((p.content || p.body || p.message || '').trim().replace(/^(?:ADMIN\s*[—–-]\s*)+/i, ''))}</textarea>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" onclick="closeModal()" style="padding:8px 14px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;font-weight:700;cursor:pointer;">Cancel</button>
        <button id="saveEditCommBtn" type="button" class="btn-purple btn-sm" onclick="saveEditCommMessage('${postId}')">✓ Save Message</button>
      </div>
    </div>
  `);
}

async function saveEditCommMessage(postId) {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  const newText = (document.getElementById('editCommText')?.value || '').trim();
  if (!newText) return showToast('Message cannot be empty.', 'err');

  const btn = document.getElementById('saveEditCommBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    let { error } = await sb.rpc('admin_edit_community_message', {
      p_post_id: postId,
      p_content: newText,
    });
    if (error && /admin_edit_community_message/i.test(error.message || '')) {
      const retry = await sb
        .from('community_posts')
        .update({ content: newText, is_edited: true })
        .eq('id', postId)
        .select('id');
      if (retry.error) throw retry.error;
      if (!retry.data || retry.data.length === 0) throw new Error('Run the 1-time Live Community SQL first.');
      error = null;
    }
    if (error) throw error;

    closeModal();
    showToast('Message updated!');
    logActivity('community', `Edited community message ${postId}`, 'Live Community');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to edit message.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✓ Save Message'; }
  }
}

// ---------- 3. Delete for All ----------
async function deleteCommMessageForAll(postId) {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  _closeCommContextMenu();
  if (!confirm('Delete this message for everyone in Live Community?')) return;

  try {
    let { error } = await sb.rpc('admin_delete_community_message', { p_post_id: postId });
    if (error && /admin_delete_community_message/i.test(error.message || '')) {
      const retry = await sb.from('community_posts').delete().eq('id', postId).select('id');
      if (retry.error) throw retry.error;
      if (!retry.data || retry.data.length === 0) throw new Error('Run the 1-time Live Community SQL first.');
      error = null;
    }
    if (error) throw error;

    state.communityPosts = (state.communityPosts || []).filter((p) => p.id !== postId);
    renderPage();
    showToast('Message deleted for all.');
    logActivity('community', `Deleted community message ${postId}`, 'Live Community');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to delete message.', 'err');
  }
}

// ---------- 4. Ban Temporary / Ban Permanent Modal ----------
function openCommBanModal(postId, banType) {
  _closeCommContextMenu();
  const p = (state.communityPosts || []).find((x) => x.id === postId);
  if (!p) return;
  const u = _getPostUser(p);
  if (!u.uid) return showToast('No user account linked to this message.', 'err');

  const isTemp = banType === 'temporary';

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:30px;height:30px;border-radius:9px;background:${isTemp ? '#fffbeb' : '#fef2f2'};color:${isTemp ? '#d97706' : '#dc2626'};display:flex;align-items:center;justify-content:center;">
          ${isTemp ? SZ_SVG.clockSolid : SZ_SVG.userBan}
        </div>
        <div>
          <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">${isTemp ? 'Ban Temporary (Chat)' : 'Ban Permanent (Chat)'}</div>
          <div style="font-size:10.5px;color:#64748b;font-weight:600;">${esc(u.displayName)} (${esc(u.handle)})</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      ${isTemp ? `
        <div>
          <label class="field-label">MUTE / BAN DURATION</label>
          <select id="cbDuration" class="select-field">
            <option value="15">15 Minutes</option>
            <option value="60" selected>1 Hour</option>
            <option value="360">6 Hours</option>
            <option value="1440">24 Hours (1 Day)</option>
            <option value="10080">7 Days</option>
          </select>
        </div>` : `
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px 12px;font-size:11.5px;color:#991b1b;line-height:1.45;">
          This user will be <strong>permanently blocked</strong> from sending messages in Live Community (you can unban them anytime in ⚙️ Settings → Banned Users).
        </div>`}

      <div>
        <label class="field-label">REASON (OPTIONAL)</label>
        <input id="cbReason" class="input-field" placeholder="e.g. Spamming / abusive language" />
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#475569;cursor:pointer;">
        <input type="checkbox" id="cbDeleteMsg" checked style="width:15px;height:15px;accent-color:#7c3aed;" />
        Also delete this message for everyone
      </label>

      ${!isTemp ? `
        <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#dc2626;cursor:pointer;">
          <input type="checkbox" id="cbFullAccountBan" style="width:15px;height:15px;accent-color:#dc2626;" />
          Also ban full ScrimZone account (blocks app login)
        </label>` : ''}

      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
        <button type="button" onclick="closeModal()" style="padding:8px 14px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;font-weight:700;cursor:pointer;">Cancel</button>
        <button id="confirmCommBanBtn" type="button" class="btn-purple btn-sm" style="background:${isTemp ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#ef4444,#dc2626)'};" onclick="confirmCommunityBan('${u.uid}','${postId}','${banType}')">
          ${isTemp ? 'Apply Temporary Ban' : 'Apply Permanent Ban'}
        </button>
      </div>
    </div>
  `);
}

async function confirmCommunityBan(userId, postId, banType) {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  const isTemp = banType === 'temporary';
  const durationMins = isTemp ? (parseInt(document.getElementById('cbDuration')?.value, 10) || 60) : null;
  const reason = (document.getElementById('cbReason')?.value || '').trim();
  const deleteMsg = Boolean(document.getElementById('cbDeleteMsg')?.checked);
  const fullBan = !isTemp && Boolean(document.getElementById('cbFullAccountBan')?.checked);

  const btn = document.getElementById('confirmCommBanBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Applying...'; }

  try {
    const { error } = await sb.rpc('admin_community_ban_user', {
      p_user_id: userId,
      p_ban_type: banType,
      p_duration_minutes: durationMins,
      p_reason: reason,
      p_delete_post_id: deleteMsg ? postId : null,
      p_ban_full_account: fullBan,
    });
    if (error) {
      if (/admin_community_ban_user/i.test(error.message || '')) {
        throw new Error('Run the 1-time Live Community SQL in Supabase first.');
      }
      throw error;
    }

    closeModal();
    showToast(isTemp ? `User temporarily muted from Live Community (${durationMins} mins).` : 'User permanently banned from Live Community.');
    logActivity('community', `${banType} chat ban applied to user ${userId}`, 'Live Community');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to ban user.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = isTemp ? 'Apply Temporary Ban' : 'Apply Permanent Ban'; }
  }
}

// ==================== TOP-RIGHT ⚙️ SETTINGS & BANNED USERS MODAL ====================
function openCommunitySettingsModal(tab = 'settings') {
  _commSettingsTab = tab;
  const cfg = state.communitySettings || {
    chat_enabled: true,
    ai_moderation_enabled: true,
    slow_mode_seconds: 0,
    blocked_words: 'scam,hack,cheat,abuse',
    allow_links: false,
  };
  const bans = _getActiveChatBans();

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:9px;">
        <div style="width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;display:flex;align-items:center;justify-content:center;">${SZ_SVG.gear}</div>
        <div>
          <div style="font-size:14px;font-weight:900;color:#1e1b4b;">Live Community Settings</div>
          <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Moderation, AI filter &amp; chat bans</div>
        </div>
      </div>
      <button type="button" onclick="closeModal()" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div style="display:flex;gap:8px;padding:10px 18px 0;background:#fff;border-bottom:1px solid #eef0f6;">
      <button type="button" onclick="openCommunitySettingsModal('settings')" style="border:none;background:transparent;padding:7px 4px 9px;font-size:12px;font-weight:800;cursor:pointer;color:${tab === 'settings' ? '#6d28d9' : '#64748b'};border-bottom:2.5px solid ${tab === 'settings' ? '#7c3aed' : 'transparent'};">Moderation</button>
      <button type="button" onclick="openCommunitySettingsModal('bans')" style="border:none;background:transparent;padding:7px 4px 9px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;color:${tab === 'bans' ? '#6d28d9' : '#64748b'};border-bottom:2.5px solid ${tab === 'bans' ? '#7c3aed' : 'transparent'};">
        Banned Users
        <span style="background:${bans.length > 0 ? '#fee2e2' : '#f1f5f9'};color:${bans.length > 0 ? '#dc2626' : '#64748b'};font-size:10px;padding:1px 7px;border-radius:999px;">${bans.length}</span>
      </button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      ${tab === 'settings' ? `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <div>
            <div style="font-size:12px;font-weight:800;color:#1e1b4b;">Live Community Chat</div>
            <div style="font-size:10.5px;color:#64748b;">Allow players to send messages live</div>
          </div>
          <input type="checkbox" id="csChatOn" ${cfg.chat_enabled !== false ? 'checked' : ''} style="width:18px;height:18px;accent-color:#10b981;cursor:pointer;" />
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <div>
            <div style="font-size:12px;font-weight:800;color:#1e1b4b;">AI Auto-Moderation (AI ON)</div>
            <div style="font-size:10.5px;color:#64748b;">Instant server filter: blocks banned words, spaced bypasses, duplicate spam &amp; links (Free Tier safe)</div>
          </div>
          <input type="checkbox" id="csAiOn" ${cfg.ai_moderation_enabled !== false ? 'checked' : ''} style="width:18px;height:18px;accent-color:#7c3aed;cursor:pointer;" />
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <div>
            <div style="font-size:12px;font-weight:800;color:#1e1b4b;">Allow Links in Chat</div>
            <div style="font-size:10.5px;color:#64748b;">Keep OFF to stop players promoting external links</div>
          </div>
          <input type="checkbox" id="csLinks" ${cfg.allow_links ? 'checked' : ''} style="width:18px;height:18px;accent-color:#7c3aed;cursor:pointer;" />
        </div>

        <div>
          <label class="field-label">SLOW MODE COOLDOWN</label>
          <select id="csSlowMode" class="select-field">
            ${[
              { v: 0, l: 'Off (No cooldown)' },
              { v: 5, l: '5 seconds between messages' },
              { v: 15, l: '15 seconds between messages' },
              { v: 30, l: '30 seconds between messages' },
              { v: 60, l: '60 seconds between messages' },
            ].map((o) => `<option value="${o.v}" ${Number(cfg.slow_mode_seconds || 0) === o.v ? 'selected' : ''}>${o.l}</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="field-label">BLOCKED WORDS (COMMA SEPARATED)</label>
          <textarea id="csBlockedWords" rows="2" class="textarea-field" placeholder="scam, hack, cheat, abuse">${esc(cfg.blocked_words || '')}</textarea>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px;border-top:1px solid #f1f5f9;">
          <button type="button" class="act-pill act-delete" style="padding:8px 12px;" onclick="clearAllCommunityMessages()">${SZ_SVG.trash} Clear All Chat</button>
          <button id="saveCommSetBtn" type="button" class="btn-purple btn-sm" onclick="saveCommunitySettings()">✓ Save Settings</button>
        </div>
      ` : `
        ${bans.length === 0
          ? `<div style="text-align:center;color:#94a3b8;padding:26px 10px;font-size:12px;">No users are currently chat-banned from Live Community.</div>`
          : `<div style="display:flex;flex-direction:column;gap:8px;max-height:320px;overflow-y:auto;">
              ${bans.map((b) => {
                const prof = getProfileById(b.user_id);
                const uname = prof ? (prof.full_name || prof.email || 'User') : b.user_id;
                const expTxt = b.ban_type === 'permanent' || !b.expires_at
                  ? 'Permanent Ban'
                  : `Until ${fmtDateTime(b.expires_at)}`;
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
                    <div style="min-width:0;">
                      <div style="font-size:12px;font-weight:800;color:#1e1b4b;">${esc(uname)}</div>
                      <div style="font-size:10.5px;color:#dc2626;font-weight:700;margin-top:1px;">${expTxt}${b.reason ? ` • ${esc(b.reason)}` : ''}</div>
                    </div>
                    <button type="button" class="act-pill act-disable" onclick="unbanCommunityUser('${b.id}','${escJs(uname)}')">Unban</button>
                  </div>`;
              }).join('')}
            </div>`
        }
      `}
    </div>
  `);
}

async function saveCommunitySettings() {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  const btn = document.getElementById('saveCommSetBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  const payload = {
    chat_enabled: Boolean(document.getElementById('csChatOn')?.checked),
    ai_moderation_enabled: Boolean(document.getElementById('csAiOn')?.checked),
    allow_links: Boolean(document.getElementById('csLinks')?.checked),
    slow_mode_seconds: parseInt(document.getElementById('csSlowMode')?.value, 10) || 0,
    blocked_words: (document.getElementById('csBlockedWords')?.value || '').trim(),
  };

  try {
    const { error } = await sb.rpc('admin_save_community_settings', {
      p_chat_enabled: payload.chat_enabled,
      p_ai_moderation_enabled: payload.ai_moderation_enabled,
      p_allow_links: payload.allow_links,
      p_slow_mode_seconds: payload.slow_mode_seconds,
      p_blocked_words: payload.blocked_words,
    });
    if (error) {
      if (/admin_save_community_settings/i.test(error.message || '')) {
        throw new Error('Run the 1-time Live Community SQL in Supabase first.');
      }
      throw error;
    }

    state.communitySettings = { ...state.communitySettings, ...payload };
    closeModal();
    renderPage();
    showToast('Live Community settings saved!');
    logActivity('community', 'Updated Live Community moderation settings', 'Live Community');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save settings.', 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✓ Save Settings'; }
  }
}

async function unbanCommunityUser(banId, uname) {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  if (!confirm(`Unban "${uname}" from Live Community chat?`)) return;
  try {
    const { error } = await sb.rpc('admin_community_unban_user', { p_ban_id: banId });
    if (error) throw error;
    state.communityBans = (state.communityBans || []).filter((b) => b.id !== banId);
    showToast(`${uname} unbanned from Live Community.`);
    logActivity('community', `Unbanned ${uname} from Live Community`, 'Live Community');
    await syncAllData(false);
    openCommunitySettingsModal('bans');
  } catch (err) {
    showToast(err.message || 'Failed to unban user.', 'err');
  }
}

async function clearAllCommunityMessages() {
  if (!can('community_manage')) return showToast('Permission denied.', 'err');
  if (!confirm('Permanently delete ALL messages in Live Community chat?')) return;
  try {
    const { error } = await sb.rpc('admin_clear_community_chat');
    if (error) throw error;
    state.communityPosts = [];
    closeModal();
    renderPage();
    showToast('All Live Community messages cleared.');
    logActivity('community', 'Cleared all Live Community messages', 'Live Community');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to clear chat.', 'err');
  }
}
