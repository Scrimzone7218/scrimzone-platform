// ============================================================================
// SCRIMZONE PLAYER MODULE — UNIFIED CHAT HUB, FRIENDS, PRIVACY SEARCH & INVITES
// ============================================================================

const szSocial = {
  modalOpen: false,
  tab: 'friends', // 'friends' | 'dm' | 'community' | 'find'
  friends: [],
  requests: [],
  invites: [],
  activeFriend: null,
  dmMessages: [],
  dmBusy: false,
  dmPollTimer: null,
  searchQuery: '',
  searchResults: null,
  searchBusy: false,
  lastPresenceAt: 0,
  inviteTimer: null,
  _initialized: false,
  _seenReqIds: new Set(),
  _seenInvIds: new Set(),
};

function getSocialUnreadBadgeCount() {
  if (!state.profile) return 0;
  const dmUnread = (szSocial.friends || []).reduce((s, f) => s + (Number(f.unread_count) || 0), 0);
  const reqIn = (szSocial.requests || []).filter((r) => r.direction === 'incoming').length;
  const invIn = (szSocial.invites || []).filter((i) => i.direction === 'incoming').length;
  return dmUnread + reqIn + invIn;
}

function updateSocialHeaderDot() {
  const dot = document.getElementById('socialDot');
  if (!dot) return;
  const cnt = getSocialUnreadBadgeCount();
  if (cnt > 0) {
    dot.textContent = cnt > 9 ? '9+' : String(cnt);
    dot.style.display = 'inline-flex';
  } else {
    dot.style.display = 'none';
  }
}

async function refreshSocialHubState(silent = true) {
  if (!state.session?.user?.id || !sb) {
    szSocial.friends = [];
    szSocial.requests = [];
    szSocial.invites = [];
    szSocial._initialized = false;
    szSocial._seenReqIds = new Set();
    szSocial._seenInvIds = new Set();
    updateSocialHeaderDot();
    return;
  }
  try {
    if (Date.now() - szSocial.lastPresenceAt > 75000) {
      szSocial.lastPresenceAt = Date.now();
      sb.rpc('touch_player_presence').then(() => {}).catch(() => {});
    }
    const { data, error } = await sb.rpc('get_social_hub_state');
    if (error || !data) {
      if (!silent && error) showToast(error.message || 'Could not load Friends & Chat.', 'error');
      return;
    }
    const newFriends = Array.isArray(data.friends) ? data.friends : [];
    const newReqs = Array.isArray(data.requests) ? data.requests : [];
    const newInvs = Array.isArray(data.invites) ? data.invites : [];

    const incomingReqs = newReqs.filter((r) => r.direction === 'incoming');
    const incomingInvs = newInvs.filter((i) => i.direction === 'incoming');
    if (szSocial._initialized) {
      const freshReq = incomingReqs.find((r) => !szSocial._seenReqIds.has(String(r.friendship_id)));
      if (freshReq) {
        showToast(`👥 ${freshReq.full_name || 'A player'} sent you a Friend Request! Tap 💬 to accept.`, 'info');
      } else {
        const freshInv = incomingInvs.find((i) => !szSocial._seenInvIds.has(String(i.id)));
        if (freshInv) {
          showToast(`🎮 ${freshInv.peer_name || 'Your friend'} invited you to ${freshInv.target_title || 'play'}!`, 'info');
        }
      }
    }
    szSocial._initialized = true;
    szSocial._seenReqIds = new Set(incomingReqs.map((r) => String(r.friendship_id)));
    szSocial._seenInvIds = new Set(incomingInvs.map((i) => String(i.id)));

    szSocial.friends = newFriends;
    szSocial.requests = newReqs;
    szSocial.invites = newInvs;
    updateSocialHeaderDot();

    if (szSocial.modalOpen) {
      if (szSocial.tab === 'dm' && szSocial.activeFriend) {
        const updatedFriend = newFriends.find((x) => String(x.friend_id) === String(szSocial.activeFriend.friend_id));
        if (updatedFriend) szSocial.activeFriend = updatedFriend;
        await loadFriendDmMessages(szSocial.activeFriend.friend_id, true);
      } else if (szSocial.tab !== 'community' && document.activeElement?.id !== 'socialSearchInput') {
        renderSocialModalBody();
      }
    }
    if (state.activeTab === 'home') {
      const strip = document.getElementById('homeIncomingInvitesSlot');
      if (strip) strip.innerHTML = renderHomeIncomingInvitesHtml();
    }
  } catch (e) {
    if (!silent) console.warn('Social refresh:', e);
  }
}

function renderHomeIncomingInvitesHtml() {
  if (!state.session?.user?.id) return '';
  const incomingInvs = (szSocial.invites || []).filter((i) => i.direction === 'incoming');
  const incomingReqs = (szSocial.requests || []).filter((r) => r.direction === 'incoming');
  if (!incomingInvs.length && !incomingReqs.length) return '';

  const invCards = incomingInvs.slice(0, 2).map((inv) => {
    const remSec = Math.max(0, Math.ceil((new Date(inv.hold_expires_at).getTime() - Date.now()) / 1000));
    if (remSec <= 0) return '';
    const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
    const ss = String(remSec % 60).padStart(2, '0');
    const isLudo = inv.game_engine === 'ludo';
    return `
      <div class="card" style="background:linear-gradient(135deg,rgba(16,185,129,0.16),rgba(109,40,217,0.2));border-color:rgba(16,185,129,0.5);padding:11px 13px;">
        <div class="flex-between gap-8">
          <span class="text-xs font-black text-green">${isLudo ? '🎲 LUDO INVITE' : `🎮 ${esc(String(inv.game_engine || 'GAME').toUpperCase())} SLOT HELD`}</span>
          <span style="font-size:10px;font-weight:900;background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(16,185,129,0.45);padding:2px 8px;border-radius:999px;font-family:monospace;">⏳ ${mm}:${ss}</span>
        </div>
        <div class="font-bold mt-6" style="font-size:13px;color:#fff;">
          ${esc(inv.peer_name)} invited you to ${esc(inv.target_title || (isLudo ? 'Friends Ludo' : 'Match'))}${inv.seat_id ? ` (Slot ${esc(inv.seat_id)})` : ''}
        </div>
        <div style="display:flex;gap:8px;margin-top:9px;">
          ${isLudo
            ? `<button type="button" class="btn-primary" style="flex:1;padding:7px 10px;font-size:11.5px;" onclick="acceptLudoFriendInvite('${escJs(inv.ludo_room_code || inv.target_id)}')">Accept &amp; Play ${Number(inv.entry_fee) > 0 ? `(${inv.entry_fee} C)` : '(Free)'}</button>`
            : `<button type="button" class="btn-primary" style="flex:1;padding:7px 10px;font-size:11.5px;" onclick="acceptTournamentSlotInvite('${escJs(inv.target_id)}','${escJs(inv.seat_id)}')">Accept &amp; Join ${Number(inv.entry_fee) > 0 ? `(${inv.entry_fee} C)` : '(Free)'}</button>`
          }
          <button type="button" class="btn-ghost" style="padding:7px 11px;font-size:11.5px;color:#fca5a5;" onclick="declineSocialInvite('${escJs(inv.id)}')">Decline</button>
        </div>
      </div>`;
  }).join('');

  const reqCards = incomingReqs.slice(0, 2).map((req) => `
    <div class="card" style="background:linear-gradient(135deg,rgba(124,58,237,0.22),rgba(249,115,22,0.14));border-color:rgba(167,139,250,0.55);padding:11px 13px;">
      <div class="flex-between gap-8">
        <span class="text-xs font-black" style="color:#ddd6fe;">👥 FRIEND REQUEST</span>
        <span style="font-size:10px;font-weight:800;color:#fde047;">#${esc(req.display_id || '')}</span>
      </div>
      <div class="font-bold mt-6" style="font-size:13px;color:#fff;">
        ${esc(req.full_name || 'Player')} wants to connect &amp; team up!
      </div>
      <div style="display:flex;gap:8px;margin-top:9px;">
        <button type="button" class="btn-primary" style="flex:1;padding:7px 10px;font-size:11.5px;" onclick="respondSocialRequest('${escJs(req.friendship_id)}','accept')">✓ Accept Friend</button>
        <button type="button" class="btn-ghost" style="padding:7px 11px;font-size:11.5px;color:#fca5a5;" onclick="respondSocialRequest('${escJs(req.friendship_id)}','decline')">Decline</button>
      </div>
    </div>`).join('');

  return `${invCards}${reqCards}`;
}

function openSocialHubModal(initialTab = 'friends') {
  if (!requireLogin('Sign in to chat, connect with friends, and send game invites.')) return;
  teardownSupportRealtime();
  state.activeTicketId = null;
  const unreadDm = (szSocial.friends || []).reduce((s, f) => s + (Number(f.unread_count) || 0), 0);
  const pendingInvOrReq = (szSocial.requests || []).filter((r) => r.direction === 'incoming').length
    + (szSocial.invites || []).filter((i) => i.direction === 'incoming').length;

  let chosen = initialTab || 'friends';
  if (initialTab === 'auto') {
    if (pendingInvOrReq > 0) chosen = 'find';
    else if (unreadDm > 0) chosen = 'friends';
    else chosen = 'friends';
  }
  szSocial.tab = chosen;
  szSocial.modalOpen = true;
  if (chosen !== 'dm') szSocial.activeFriend = null;

  openModal('Social & Chat Hub', `<div id="socialHubModalWrap"></div>`);
  refreshSocialHubState(true);
  renderSocialModalBody();
}

function openCommunityModal() {
  if (!state.profile) {
    teardownSupportRealtime();
    state.activeTicketId = null;
    openModal('Live Community Chat', `<div id="communityModalBody"></div>`);
    _subscribeCommunityRealtime();
    renderCommunityModalBody(false);
    refreshCommunityLive(true);
    return;
  }
  openSocialHubModal('community');
}

function switchSocialTab(tab) {
  szSocial.tab = tab;
  if (tab !== 'dm') szSocial.activeFriend = null;
  renderSocialModalBody();
}

function renderSocialModalBody() {
  const host = document.getElementById('socialHubModalWrap');
  if (!host) {
    szSocial.modalOpen = false;
    return;
  }

  const dmCnt = (szSocial.friends || []).reduce((s, f) => s + (Number(f.unread_count) || 0), 0);
  const findCnt = (szSocial.requests || []).filter((r) => r.direction === 'incoming').length
    + (szSocial.invites || []).filter((i) => i.direction === 'incoming').length;

  const isFriendsTab = szSocial.tab === 'friends' || szSocial.tab === 'dm';
  const isCommTab = szSocial.tab === 'community';
  const isFindTab = szSocial.tab === 'find';

  let bodyHtml = '';
  if (szSocial.tab === 'dm' && szSocial.activeFriend) {
    bodyHtml = _renderFriendDmThreadHtml();
  } else if (isFriendsTab) {
    bodyHtml = _renderFriendsListTabHtml();
  } else if (isCommTab) {
    bodyHtml = `<div id="communityModalBody"></div>`;
  } else {
    bodyHtml = _renderFindAndInvitesTabHtml();
  }

  host.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:11px;">
      <div class="seg-tabs seg-tabs-3">
        <button type="button" class="seg-btn ${isFriendsTab ? 'active' : ''}" onclick="switchSocialTab('friends')">
          👥 Friends${dmCnt > 0 ? ` (${dmCnt})` : ''}
        </button>
        <button type="button" class="seg-btn ${isCommTab ? 'active' : ''}" onclick="switchSocialTab('community')">
          🌐 Community
        </button>
        <button type="button" class="seg-btn ${isFindTab ? 'active' : ''}" onclick="switchSocialTab('find')">
          🔍 Add / Invites${findCnt > 0 ? ` (${findCnt})` : ''}
        </button>
      </div>
      <div>${bodyHtml}</div>
    </div>
  `;

  if (isCommTab) {
    _subscribeCommunityRealtime();
    renderCommunityModalBody(false);
    refreshCommunityLive(true);
  }
  if (szSocial.tab === 'dm' && szSocial.activeFriend) {
    const feed = document.getElementById('friendDmFeed');
    if (feed) feed.scrollTop = feed.scrollHeight;
  }
}

function _renderFriendsListTabHtml() {
  const list = szSocial.friends || [];
  const incomingReqs = (szSocial.requests || []).filter((r) => r.direction === 'incoming');

  const pendingBannerHtml = incomingReqs.length > 0 ? `
    <div style="background:rgba(109,40,217,0.16);border:1px solid rgba(167,139,250,0.45);border-radius:11px;padding:9px 10px;margin-bottom:9px;display:flex;flex-direction:column;gap:6px;">
      <div class="text-xs font-bold" style="color:#ddd6fe;">🔔 PENDING FRIEND REQUESTS (${incomingReqs.length})</div>
      ${incomingReqs.map((r) => `
        <div class="task-row" style="padding:7px 9px;background:var(--bg-app);">
          <div style="min-width:0;">
            <div class="font-bold" style="font-size:12px;color:#fff;">${esc(r.full_name)} <span class="text-xs text-muted">#${esc(r.display_id || '')}</span></div>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn-primary" style="padding:4px 9px;font-size:10.5px;" onclick="respondSocialRequest('${escJs(r.friendship_id)}','accept')">Accept</button>
            <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;color:#fca5a5;" onclick="respondSocialRequest('${escJs(r.friendship_id)}','decline')">✕</button>
          </div>
        </div>`).join('')}
    </div>` : '';

  if (!list.length) {
    return `
      ${pendingBannerHtml}
      <div class="card" style="background:var(--bg-app);text-align:center;padding:24px 14px;">
        <div class="font-bold" style="font-size:13.5px;color:#fff;">No Friends Connected Yet</div>
        <p class="text-xs text-muted mt-6">Find players by Name, #ID, 10-digit Mobile, or Email to chat, play Ludo together, and hold BGMI/FF squad slots!</p>
        <button type="button" class="btn-primary mt-14" style="padding:8px 16px;font-size:12px;" onclick="switchSocialTab('find')">🔍 Find Players &amp; Add Friend</button>
      </div>`;
  }

  return `
    ${pendingBannerHtml}
    <div style="display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto;">
      ${list.map((f) => {
        const init = esc((f.full_name || 'P')[0].toUpperCase());
        const unread = Number(f.unread_count) || 0;
        return `
          <div class="task-row" style="padding:9px 11px;align-items:center;gap:10px;cursor:pointer;" onclick="openFriendDmThread('${escJs(f.friend_id)}')">
            <div style="position:relative;flex-shrink:0;">
              ${f.avatar_url
                ? `<img src="${esc(f.avatar_url)}" alt="" style="width:38px;height:38px;border-radius:11px;object-fit:cover;display:block;" />`
                : `<div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#7c3aed,#f97316);color:#fff;font-weight:900;font-size:14px;display:flex;align-items:center;justify-content:center;">${init}</div>`}
              <span style="position:absolute;bottom:-2px;right:-2px;width:10px;height:10px;border-radius:999px;border:2px solid var(--bg-card);background:${f.is_online ? '#10b981' : '#64748b'};"></span>
            </div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="font-bold" style="font-size:13px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(f.full_name)}</span>
                <span style="font-size:9.5px;color:#94a3b8;font-weight:700;">#${esc(f.display_id || '')}</span>
                ${unread > 0 ? `<span style="background:#ef4444;color:#fff;font-size:9px;font-weight:900;padding:1.5px 6px;border-radius:999px;">${unread}</span>` : ''}
              </div>
              <div class="text-xs text-muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px;">
                ${f.last_message ? esc(f.last_message) : (f.is_online ? '🟢 Online now — Tap to chat' : 'Tap to message or invite')}
              </div>
            </div>
            <button type="button" class="btn-purple" style="padding:5px 10px;font-size:11px;border-radius:8px;flex-shrink:0;">Chat</button>
          </div>`;
      }).join('')}
    </div>`;
}

async function openFriendDmThread(friendId) {
  const f = (szSocial.friends || []).find((x) => String(x.friend_id) === String(friendId));
  if (!f) return;
  szSocial.activeFriend = f;
  szSocial.tab = 'dm';
  szSocial.dmMessages = [];
  renderSocialModalBody();
  await loadFriendDmMessages(friendId, false);
}

async function loadFriendDmMessages(friendId, silent = false) {
  const uid = state.session?.user?.id;
  if (!uid || !friendId) return;
  try {
    const { data, error } = await sb
      .from('friend_messages')
      .select('*')
      .or(`and(sender_id.eq.${uid},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${uid})`)
      .order('created_at', { ascending: true })
      .limit(80);
    if (error) {
      if (!silent) showToast(error.message || 'Could not load chat messages.', 'error');
      return;
    }
    szSocial.dmMessages = data || [];
    const hasUnread = szSocial.dmMessages.some((m) => m.sender_id === friendId && !m.is_read);
    if (hasUnread) {
      await sb.rpc('mark_friend_messages_read', { p_friend_id: friendId });
      const f = (szSocial.friends || []).find((x) => String(x.friend_id) === String(friendId));
      if (f) f.unread_count = 0;
      updateSocialHeaderDot();
    }
    const feed = document.getElementById('friendDmFeed');
    if (feed) {
      feed.innerHTML = _renderFriendDmMessagesHtml();
      feed.scrollTop = feed.scrollHeight;
    } else if (!silent) {
      renderSocialModalBody();
    }
  } catch {}
}

function _renderFriendDmMessagesHtml() {
  const uid = state.session?.user?.id;
  const msgs = szSocial.dmMessages || [];
  if (!msgs.length) {
    return `<div class="text-xs text-muted" style="text-align:center;padding:30px 10px;">Say hi to start a private squad chat!</div>`;
  }
  return msgs.map((m) => {
    const isMine = m.sender_id === uid;
    return `
      <div style="display:flex;justify-content:${isMine ? 'flex-end' : 'flex-start'};">
        <div style="
          max-width:84%;padding:8px 11px;border-radius:12px;font-size:12.5px;line-height:1.4;
          background:${isMine ? 'rgba(109,40,217,0.28)' : 'var(--bg-elevated)'};
          border:1px solid ${isMine ? 'rgba(167,139,250,0.45)' : 'var(--border-subtle)'};
          color:#f8fafc;word-break:break-word;
        ">
          <div>${esc(m.message || m.body || '')}</div>
          <div style="font-size:9px;color:#94a3b8;margin-top:3px;text-align:right;">${formatDateTime(m.created_at)}</div>
        </div>
      </div>`;
  }).join('');
}

function _renderFriendDmThreadHtml() {
  const f = szSocial.activeFriend;
  if (!f) return '';
  return `
    <div style="display:flex;flex-direction:column;gap:9px;">
      <div class="flex-between gap-8" style="background:var(--bg-app);border:1px solid var(--border-subtle);border-radius:10px;padding:8px 10px;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:11px;" onclick="switchSocialTab('friends')">←</button>
          <div style="min-width:0;">
            <div class="font-bold" style="font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(f.full_name)} <span style="font-size:10px;color:#94a3b8;">#${esc(f.display_id || '')}</span></div>
            <div class="text-xs" style="color:${f.is_online ? '#6ee7b7' : '#94a3b8'};font-size:10px;">${f.is_online ? '🟢 Online' : 'Offline'}</div>
          </div>
        </div>
        <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:10.5px;color:#fca5a5;" onclick="removeSocialFriendship('${escJs(f.friendship_id)}')">Unfriend</button>
      </div>

      <div id="friendDmFeed" style="display:flex;flex-direction:column;gap:7px;height:245px;overflow-y:auto;background:var(--bg-app);border:1px solid var(--border-subtle);border-radius:12px;padding:10px;">
        ${_renderFriendDmMessagesHtml()}
      </div>

      <div style="display:flex;gap:7px;align-items:center;">
        <input
          id="friendDmInput"
          type="text"
          maxlength="600"
          class="form-input"
          style="margin-top:0;flex:1;padding:10px 11px;font-size:12.5px;"
          placeholder="Message ${esc(f.full_name)}..."
          onkeydown="if(event.key==='Enter'){ event.preventDefault(); sendFriendDmNow(); }"
        />
        <button id="friendDmSendBtn" type="button" class="btn-primary" style="padding:10px 14px;flex-shrink:0;" ${szSocial.dmBusy ? 'disabled' : ''} onclick="sendFriendDmNow()">
          ${szSocial.dmBusy ? '...' : 'Send'}
        </button>
      </div>
    </div>`;
}

async function sendFriendDmNow() {
  const f = szSocial.activeFriend;
  const inp = document.getElementById('friendDmInput');
  const txt = String(inp?.value || '').trim();
  if (!f || !txt || szSocial.dmBusy) return;
  szSocial.dmBusy = true;
  const btn = document.getElementById('friendDmSendBtn');
  if (btn) btn.disabled = true;
  try {
    const { error } = await sb.rpc('send_friend_message', { p_friend_id: f.friend_id, p_body: txt });
    if (error) throw error;
    if (inp) inp.value = '';
    await loadFriendDmMessages(f.friend_id, true);
    refreshSocialHubState(true);
  } catch (err) {
    showToast(err.message || 'Could not send message.', 'error');
  } finally {
    szSocial.dmBusy = false;
    if (btn) btn.disabled = false;
  }
}

function _renderFindAndInvitesTabHtml() {
  const invites = szSocial.invites || [];
  const reqs = szSocial.requests || [];
  const results = szSocial.searchResults;

  const invitesHtml = invites.length > 0 ? `
    <div>
      <div class="text-xs font-bold text-gold" style="margin-bottom:6px;">ACTIVE GAME INVITES &amp; SLOT HOLDS</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${invites.map((inv) => {
          const isIn = inv.direction === 'incoming';
          const isLudo = inv.game_engine === 'ludo';
          const remSec = Math.max(0, Math.ceil((new Date(inv.hold_expires_at).getTime() - Date.now()) / 1000));
          const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
          const ss = String(remSec % 60).padStart(2, '0');
          return `
            <div class="card" style="background:var(--bg-app);padding:10px 11px;">
              <div class="flex-between gap-6">
                <span class="text-xs font-bold" style="color:#6ee7b7;">${isLudo ? '🎲 Ludo Room' : `🎮 ${esc(String(inv.game_engine || '').toUpperCase())} ${esc(inv.seat_id)}`}</span>
                <span class="text-xs text-gold" style="font-family:monospace;">⏳ ${mm}:${ss}</span>
              </div>
              <div class="text-xs mt-6" style="color:#fff;">
                ${isIn ? `From <strong>${esc(inv.peer_name)}</strong>` : `Sent to <strong>${esc(inv.peer_name)}</strong>`} • ${esc(inv.target_title || '')}
              </div>
              <div style="display:flex;gap:7px;margin-top:8px;">
                ${isIn ? (
                  isLudo
                    ? `<button type="button" class="btn-primary" style="flex:1;padding:6px 10px;font-size:11px;" onclick="acceptLudoFriendInvite('${escJs(inv.ludo_room_code || inv.target_id)}')">🎲 Join Table</button>`
                    : `<button type="button" class="btn-primary" style="flex:1;padding:6px 10px;font-size:11px;" onclick="acceptTournamentSlotInvite('${escJs(inv.target_id)}','${escJs(inv.seat_id)}')">✓ Join Held Slot</button>`
                ) : `<span class="text-xs text-muted" style="flex:1;align-self:center;">Waiting for friend...</span>`}
                <button type="button" class="btn-ghost" style="padding:6px 10px;font-size:11px;color:#fca5a5;" onclick="declineSocialInvite('${escJs(inv.id)}')">${isIn ? 'Decline' : 'Release'}</button>
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>` : '';

  const reqsHtml = reqs.length > 0 ? `
    <div>
      <div class="text-xs font-bold" style="color:#c4b5fd;margin-bottom:6px;">FRIEND REQUESTS (${reqs.length})</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${reqs.map((r) => `
          <div class="task-row" style="padding:8px 10px;">
            <div style="min-width:0;">
              <div class="font-bold" style="font-size:12.5px;color:#fff;">${esc(r.full_name)} <span class="text-xs text-muted">#${esc(r.display_id || '')}</span></div>
              <div class="text-xs text-muted">${r.direction === 'incoming' ? 'Wants to be your friend' : 'Request sent'}</div>
            </div>
            <div style="display:flex;gap:6px;">
              ${r.direction === 'incoming'
                ? `<button type="button" class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="respondSocialRequest('${escJs(r.friendship_id)}','accept')">Accept</button>
                   <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;color:#fca5a5;" onclick="respondSocialRequest('${escJs(r.friendship_id)}','decline')">✕</button>`
                : `<button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="respondSocialRequest('${escJs(r.friendship_id)}','cancel')">Cancel</button>`
              }
            </div>
          </div>`).join('')}
      </div>
    </div>` : '';

  return `
    <div style="display:flex;flex-direction:column;gap:12px;max-height:380px;overflow-y:auto;">
      ${invitesHtml}
      ${reqsHtml}
      <div>
        <label class="text-xs font-bold text-muted">FIND PLAYERS (NAME, #ID, 10-DIGIT MOBILE OR EMAIL)</label>
        <div style="display:flex;gap:7px;margin-top:6px;">
          <input
            id="socialSearchInput"
            type="text"
            class="form-input"
            style="margin-top:0;flex:1;padding:9px 11px;font-size:12.5px;"
            value="${esc(szSocial.searchQuery || '')}"
            placeholder="e.g. Rahul, 12, 9876543210, or email"
            oninput="szSocial.searchQuery=this.value"
            onkeydown="if(event.key==='Enter'){ event.preventDefault(); runSocialPlayerSearch(); }"
          />
          <button id="socialSearchBtn" type="button" class="btn-primary" style="padding:9px 14px;flex-shrink:0;" ${szSocial.searchBusy ? 'disabled' : ''} onclick="runSocialPlayerSearch()">
            ${szSocial.searchBusy ? '...' : 'Search'}
          </button>
        </div>
        <div class="text-xs text-muted mt-6" style="font-size:10px;">Privacy protected: other players' mobile numbers &amp; emails are never shown publicly.</div>
      </div>

      ${Array.isArray(results) ? `
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${results.length === 0
            ? `<div class="card text-xs text-muted" style="text-align:center;background:var(--bg-app);padding:16px;">No matching player found. Check exact spelling, #ID, 10-digit phone, or email.</div>`
            : results.map((p) => `
                <div class="task-row" style="padding:9px 11px;">
                  <div style="min-width:0;">
                    <div class="font-bold" style="font-size:12.5px;color:#fff;">
                      ${p.is_online ? '🟢 ' : ''}${esc(p.full_name)} <span class="text-xs text-muted">#${esc(p.display_id || '')}</span>
                    </div>
                    ${p.in_game_name ? `<div class="text-xs text-muted">IGN: ${esc(p.in_game_name)}</div>` : ''}
                  </div>
                  ${p.friendship_status === 'accepted'
                    ? `<button type="button" class="btn-purple" style="padding:5px 10px;font-size:11px;" onclick="openFriendDmThread('${escJs(p.id)}')">✓ Chat</button>`
                    : p.friendship_status === 'pending_sent'
                      ? `<span class="text-xs text-gold font-bold">Pending</span>`
                      : p.friendship_status === 'pending_received'
                        ? `<button type="button" class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="respondSocialRequest('${escJs(p.friendship_id)}','accept')">Accept</button>`
                        : `<button type="button" class="btn-primary" style="padding:5px 11px;font-size:11px;" onclick="sendSocialFriendRequest('${escJs(p.id)}')">+ Add Friend</button>`
                  }
                </div>`).join('')}
        </div>` : ''}
    </div>`;
}

async function runSocialPlayerSearch() {
  const inp = document.getElementById('socialSearchInput');
  const q = String(inp ? inp.value : szSocial.searchQuery || '').trim();
  szSocial.searchQuery = q;
  if (!q) return showToast('Enter Name, #ID, 10-digit Mobile, or Email.', 'error');
  szSocial.searchBusy = true;
  renderSocialModalBody();
  try {
    const { data, error } = await sb.rpc('find_players_for_friends', { p_query: q });
    if (error) throw error;
    szSocial.searchResults = Array.isArray(data?.results) ? data.results : [];
  } catch (err) {
    showToast(err.message || 'Search failed.', 'error');
  } finally {
    szSocial.searchBusy = false;
    renderSocialModalBody();
  }
}

async function sendSocialFriendRequest(targetId) {
  try {
    const { data, error } = await sb.rpc('send_friend_request', { p_target_id: targetId });
    if (error) throw error;
    showToast(data?.status === 'accepted' ? 'Friend added!' : 'Friend request sent!', 'success');
    await refreshSocialHubState(true);
    if (Array.isArray(szSocial.searchResults)) {
      szSocial.searchResults = szSocial.searchResults.map((r) =>
        String(r.id) === String(targetId) ? { ...r, friendship_status: data?.status || 'pending_sent', friendship_id: data?.friendship_id } : r
      );
    }
    renderSocialModalBody();
  } catch (err) {
    showToast(err.message || 'Could not send request.', 'error');
  }
}

async function respondSocialRequest(friendshipId, action) {
  try {
    const { error } = await sb.rpc('respond_friend_request', { p_friendship_id: friendshipId, p_action: action });
    if (error) throw error;
    showToast(action === 'accept' ? 'Friend connected!' : 'Updated.', 'success');
    await refreshSocialHubState(true);
    renderSocialModalBody();
  } catch (err) {
    showToast(err.message || 'Action failed.', 'error');
  }
}

async function removeSocialFriendship(friendshipId) {
  if (!confirm('Remove this player from your friends?')) return;
  try {
    const { error } = await sb.rpc('respond_friend_request', { p_friendship_id: friendshipId, p_action: 'remove' });
    if (error) throw error;
    szSocial.activeFriend = null;
    szSocial.tab = 'friends';
    showToast('Friend removed.', 'info');
    await refreshSocialHubState(true);
    renderSocialModalBody();
  } catch (err) {
    showToast(err.message || 'Could not remove friend.', 'error');
  }
}

async function declineSocialInvite(inviteId) {
  try {
    const { error } = await sb.rpc('decline_or_cancel_game_invite', { p_invite_id: inviteId });
    if (error) throw error;
    showToast('Invite released.', 'info');
    await refreshSocialHubState(true);
    renderSocialModalBody();
  } catch (err) {
    showToast(err.message || 'Could not update invite.', 'error');
  }
}

async function acceptTournamentSlotInvite(tournamentId, seatId) {
  szSocial.modalOpen = false;
  closeModal(true);
  if (typeof openJoinModal === 'function') {
    await openJoinModal(tournamentId, seatId);
  }
}

async function acceptLudoFriendInvite(roomCodeOrId) {
  szSocial.modalOpen = false;
  closeModal(true);
  if (typeof window.joinFriendLudoByCode === 'function') {
    await window.joinFriendLudoByCode(roomCodeOrId);
  }
}
