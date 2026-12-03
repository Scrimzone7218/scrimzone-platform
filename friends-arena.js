// ============================================================================
// SCRIMZONE FLOATING FRIENDS HUB — DRAGGABLE ORB, BGMI [+] LOBBY INVITES,
// WHATSAPP 1-ON-1 & GROUP CHATS, PLAYER PROFILES & MATCH SHARING
// ============================================================================
(function () {
  const fState = {
    bundle: { friends: [], incoming: [], outgoing: [] },
    groups: [],
    lastMsgByFriend: {},
    presenceMap: {},
    presenceChannel: null,
    inviteChannel: null,
    myStatus: 'online',
    myRoomCode: '',
    searchResult: null,
    searchQuery: '',
    searching: false,
    drawerTab: 'chats', // 'chats' | 'groups' | 'requests'
    activeChatFriend: null,
    activeGroup: null,
    chatMessages: [],
    groupMessages: [],
    chatChannel: null,
    groupChannel: null,
    globalChannel: null,
    modalMode: 'list', // 'list' | 'profile' | 'chat' | 'group_chat' | 'new_group' | 'invite_picker' | 'share_match'
    activeProfileData: null,
    inviteTargetFriend: null,
    shareTarget: null, // { type: 'dm' | 'group', id }
    newGroupSelected: new Set(),
    fabMounted: false,
    fabTucked: '',
    refreshInFlight: null,
    refreshTimer: null,
    globalUid: null,
  };

  function _cleanId(raw) {
    const digits = String(raw || '').replace(/[^0-9]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function _relTime(iso) {
    if (!iso) return '';
    const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diff < 60) return 'Now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return `${Math.floor(diff / 86400)}d`;
  }

  function _getRankTier(wins) {
    const w = Number(wins) || 0;
    if (w >= 50) return { label: '👑 Conqueror', bg: 'rgba(251,191,36,0.2)', color: '#fde047', border: 'rgba(251,191,36,0.5)' };
    if (w >= 25) return { label: '💎 Ace', bg: 'rgba(56,189,248,0.2)', color: '#7dd3fc', border: 'rgba(56,189,248,0.45)' };
    if (w >= 10) return { label: '🥇 Platinum', bg: 'rgba(167,139,250,0.2)', color: '#ddd6fe', border: 'rgba(167,139,250,0.45)' };
    if (w >= 3) return { label: '🥈 Contender', bg: 'rgba(16,185,129,0.2)', color: '#6ee7b7', border: 'rgba(16,185,129,0.4)' };
    return { label: '🥉 Rookie', bg: 'rgba(148,163,184,0.16)', color: '#cbd5e1', border: 'rgba(148,163,184,0.35)' };
  }

  function _avatarHtml(url, size = 42, userId = null, nameFallback = 'P') {
    const pres = userId ? fState.presenceMap[userId] : null;
    const isOnline = Boolean(pres);
    const isLudo = pres?.status === 'in_ludo';
    const initial = esc(String(nameFallback || 'P').trim().charAt(0).toUpperCase() || 'P');
    const core = url
      ? `<img src="${esc(url)}" alt="Avatar" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;border:2px solid ${isOnline ? '#22c55e' : 'rgba(255,255,255,0.22)'};display:block;" />`
      : `<div style="width:${size}px;height:${size}px;border-radius:50%;background:linear-gradient(135deg,var(--orange-start),var(--purple-start));border:2px solid ${isOnline ? '#22c55e' : 'rgba(255,255,255,0.22)'};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:${Math.round(size * 0.4)}px;">${initial}</div>`;
    return `
      <div style="position:relative;width:${size}px;height:${size}px;flex-shrink:0;">
        ${core}
        ${isOnline ? `<span class="sz-online-dot" style="position:absolute;right:0;bottom:0;background:${isLudo ? '#fbbf24' : '#22c55e'};" title="${isLudo ? 'In Ludo Match' : 'Online'}"></span>` : ''}
      </div>
    `;
  }

  window.getFriendsBadgeCount = function () {
    const inc = (fState.bundle?.incoming || []).length;
    const unread = (fState.bundle?.friends || []).reduce((s, f) => s + (Number(f.unread_count) || 0), 0);
    return inc + unread;
  };

  window.getAcceptedFriendsList = function () {
    return fState.bundle?.friends || [];
  };

  window.setMyPresenceStatus = async function (status = 'online', roomCode = '') {
    fState.myStatus = status;
    fState.myRoomCode = roomCode || '';
    if (fState.presenceChannel && state.session?.user?.id) {
      try {
        await fState.presenceChannel.track({
          user_id: state.session.user.id,
          status: fState.myStatus,
          room_code: fState.myRoomCode,
          at: Date.now(),
        });
      } catch {}
    }
  };

  // Live BGMI-style Lobby Invite Popup Banner
  function _showLiveLobbyInviteBanner(payload) {
    if (!payload?.room_code) return;
    let old = document.getElementById('szLobbyInvitePopup');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'szLobbyInvitePopup';
    box.style.cssText = 'position:fixed;top:66px;left:50%;transform:translateX(-50%);width:min(94vw,400px);z-index:85;background:linear-gradient(135deg,#064e3b,#1e1b4b);border:2px solid #34d399;border-radius:16px;padding:12px 13px;box-shadow:0 16px 36px rgba(0,0,0,0.65);display:flex;flex-direction:column;gap:8px;';
    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div style="font-size:11px;font-weight:900;color:#6ee7b7;">🎮 LOBBY INVITE</div>
          <div style="font-size:13.5px;font-weight:800;color:#fff;margin-top:2px;">${esc(payload.from_name || 'Friend')} invited you to Ludo!</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">Room <strong>${esc(payload.room_code)}</strong> • ${payload.entry_fee > 0 ? `${payload.entry_fee} C` : 'FREE'}</div>
        </div>
        <button type="button" onclick="this.closest('#szLobbyInvitePopup').remove()" style="background:rgba(255,255,255,0.12);border:none;color:#fff;width:26px;height:26px;border-radius:999px;cursor:pointer;">✕</button>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn-primary" style="flex:1;padding:8px;font-size:12px;" onclick="document.getElementById('szLobbyInvitePopup')?.remove();joinLudoInviteFromChat('${escJs(payload.room_code)}')">✓ Accept &amp; Enter Lobby</button>
        <button type="button" class="btn-ghost" style="padding:8px 12px;font-size:11.5px;" onclick="document.getElementById('szLobbyInvitePopup')?.remove()">Later</button>
      </div>
    `;
    document.body.appendChild(box);
    setTimeout(() => { try { box.remove(); } catch {} }, 18000);
  }

  window.sendLiveLobbyBroadcast = function (targetUserId, roomCode, entryFee = 0) {
    const uid = state.session?.user?.id;
    if (!uid || !targetUserId || !roomCode) return;
    const myName = state.profile?.full_name || state.profile?.in_game_name || 'Friend';
    const ch = sb.channel(`sz-lobby-inv-${targetUserId}`);
    ch.subscribe((st) => {
      if (st === 'SUBSCRIBED') {
        ch.send({
          type: 'broadcast',
          event: 'lobby-invite',
          payload: { from_id: uid, from_name: myName, room_code: roomCode, entry_fee: entryFee },
        }).finally(() => { setTimeout(() => { try { sb.removeChannel(ch); } catch {} }, 800); });
      }
    });
  };

  // ==========================================================================
  // FLOATING DRAGGABLE FRIENDS BUBBLE (EDGE-SNAP + TUCK)
  // ==========================================================================
  function _mountFloatingFab() {
    const uid = state.session?.user?.id;
    let fab = document.getElementById('szFriendFab');
    if (!uid) {
      if (fab) fab.remove();
      fState.fabMounted = false;
      return;
    }
    if (fab) {
      _updateFriendsBadgesInDom();
      return;
    }

    fab = document.createElement('button');
    fab.id = 'szFriendFab';
    fab.type = 'button';
    fab.className = 'sz-friend-fab';
    fab.setAttribute('aria-label', 'Friends & Lobby Chat');
    fab.innerHTML = `
      <span class="sz-friend-fab-ring" id="szFabPulseRing" style="display:none;"></span>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
      </svg>
      <span class="sz-friend-fab-badge" id="szFabBadge">0</span>
      <span class="sz-friend-fab-online" id="szFabOnline"></span>
    `;

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('sz_friend_fab_pos') || 'null'); } catch {}
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const initLeft = saved && typeof saved.left === 'number' ? Math.max(0, Math.min(vw - 54, saved.left)) : (vw - 64);
    const initTop = saved && typeof saved.top === 'number' ? Math.max(8, Math.min(vh - 62, saved.top)) : Math.max(80, vh - 160);
    fState.fabTucked = saved?.tucked || '';

    fab.style.left = `${initLeft}px`;
    fab.style.top = `${initTop}px`;
    if (fState.fabTucked === 'left') fab.classList.add('tucked-left');
    if (fState.fabTucked === 'right') fab.classList.add('tucked-right');

    let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0, justDraggedUntil = 0;

    fab.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = parseFloat(fab.style.left);
      if (Number.isNaN(origLeft)) origLeft = fab.getBoundingClientRect().left;
      origTop = parseFloat(fab.style.top);
      if (Number.isNaN(origTop)) origTop = fab.getBoundingClientRect().top;
      try { fab.setPointerCapture(e.pointerId); } catch {}
    });

    fab.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 10) {
        moved = true;
        fab.classList.add('is-dragging');
        fab.classList.remove('tucked-left', 'tucked-right');
        fState.fabTucked = '';
      }
      if (!moved) return;
      const maxX = window.innerWidth - 54;
      const maxY = window.innerHeight - 62;
      fab.style.left = `${Math.max(-18, Math.min(maxX + 18, origLeft + dx))}px`;
      fab.style.top = `${Math.max(8, Math.min(maxY, origTop + dy))}px`;
    });

    function _finishFabDrag(e, isCancel = false) {
      if (!dragging) return;
      dragging = false;
      try { if (e && fab.hasPointerCapture?.(e.pointerId)) fab.releasePointerCapture(e.pointerId); } catch {}
      fab.classList.remove('is-dragging');

      if (!moved || isCancel) {
        if (!isCancel) {
          justDraggedUntil = Date.now() + 260;
          if (fState.fabTucked) {
            fState.fabTucked = '';
            fab.classList.remove('tucked-left', 'tucked-right');
            const clampedL = Math.max(8, Math.min(window.innerWidth - 62, parseFloat(fab.style.left) || 8));
            fab.style.left = `${clampedL}px`;
            _saveFabPos(clampedL, parseFloat(fab.style.top), '');
          }
          window.openFriendsModal();
        }
        moved = false;
        return;
      }

      moved = false;
      justDraggedUntil = Date.now() + 260;
      const curLeft = parseFloat(fab.style.left) || 0;
      const curTop = Math.max(8, Math.min(window.innerHeight - 62, parseFloat(fab.style.top) || 120));
      const vwNow = window.innerWidth;
      let finalLeft = Math.max(8, Math.min(vwNow - 62, curLeft));
      let tuck = '';
      if (curLeft < -6) { finalLeft = 0; tuck = 'left'; }
      else if (curLeft > vwNow - 48) { finalLeft = vwNow - 54; tuck = 'right'; }

      fab.style.left = `${finalLeft}px`;
      fab.style.top = `${curTop}px`;
      fState.fabTucked = tuck;
      if (tuck === 'left') fab.classList.add('tucked-left');
      if (tuck === 'right') fab.classList.add('tucked-right');
      _saveFabPos(finalLeft, curTop, tuck);
    }

    fab.addEventListener('pointerup', (e) => {
      e.preventDefault();
      e.stopPropagation();
      _finishFabDrag(e, false);
    });
    fab.addEventListener('pointercancel', (e) => _finishFabDrag(e, true));
    fab.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() < justDraggedUntil) return;
      window.openFriendsModal();
    });

    if (!fState.resizeBound) {
      fState.resizeBound = true;
      window.addEventListener('resize', () => {
        const el = document.getElementById('szFriendFab');
        if (!el) return;
        const maxL = Math.max(8, window.innerWidth - 62);
        const maxT = Math.max(8, window.innerHeight - 62);
        const l = Math.max(0, Math.min(maxL, parseFloat(el.style.left) || maxL));
        const t = Math.max(8, Math.min(maxT, parseFloat(el.style.top) || 120));
        el.style.left = `${l}px`;
        el.style.top = `${t}px`;
      });
    }

    document.body.appendChild(fab);
    fState.fabMounted = true;
    _updateFriendsBadgesInDom();
  }

  function _saveFabPos(left, top, tucked) {
    try { localStorage.setItem('sz_friend_fab_pos', JSON.stringify({ left, top, tucked })); } catch {}
  }

  window.toggleFabTuck = function () {
    const fab = document.getElementById('szFriendFab');
    if (!fab) return;
    const vwNow = window.innerWidth;
    const curLeft = parseFloat(fab.style.left) || (vwNow - 64);
    const curTop = parseFloat(fab.style.top) || 140;
    const isLeft = curLeft + 27 < vwNow / 2;
    if (fState.fabTucked) {
      fState.fabTucked = '';
      fab.classList.remove('tucked-left', 'tucked-right');
      fab.style.left = isLeft ? '10px' : `${vwNow - 64}px`;
    } else {
      fState.fabTucked = isLeft ? 'left' : 'right';
      fab.style.left = isLeft ? '0px' : `${vwNow - 54}px`;
      fab.classList.add(isLeft ? 'tucked-left' : 'tucked-right');
    }
    _saveFabPos(parseFloat(fab.style.left), curTop, fState.fabTucked);
    closeModal();
  };

  window.refreshFriendsBundle = async function (silent = true) {
    _mountFloatingFab();
    const uid = state.session?.user?.id;
    if (!uid) {
      fState.bundle = { friends: [], incoming: [], outgoing: [] };
      fState.groups = [];
      fState.lastMsgByFriend = {};
      return fState.bundle;
    }
    if (fState.refreshInFlight) return fState.refreshInFlight;
    fState.refreshInFlight = (async () => {
    try {
      const [bundleRes, grpRes, recentMsgsRes] = await Promise.all([
        sb.rpc('get_my_friends_bundle'),
        sb.rpc('get_my_friend_groups').then((r) => r).catch(() => ({ data: [] })),
        sb.from('friend_messages')
          .select('id,sender_id,receiver_id,message,invite_room_code,tour_id,is_read,created_at')
          .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
          .order('created_at', { ascending: false })
          .limit(100),
      ]);
      if (bundleRes.error) throw bundleRes.error;
      const data = bundleRes.data;
      fState.bundle = {
        friends: Array.isArray(data?.friends) ? data.friends : [],
        incoming: Array.isArray(data?.incoming) ? data.incoming : [],
        outgoing: Array.isArray(data?.outgoing) ? data.outgoing : [],
      };
      fState.groups = Array.isArray(grpRes?.data) ? grpRes.data : [];

      const map = {};
      (recentMsgsRes.data || []).forEach((m) => {
        const peer = m.sender_id === uid ? m.receiver_id : m.sender_id;
        if (!map[peer]) map[peer] = m;
      });
      fState.lastMsgByFriend = map;

      _updateFriendsBadgesInDom();
      if (!silent && document.getElementById('friendsModalRoot')) {
        _renderFriendsModalBody();
      }
      return fState.bundle;
    } catch (err) {
      if (!silent) showToast(err.message || 'Could not load friends.', 'error');
      return fState.bundle;
    } finally {
      fState.refreshInFlight = null;
    }
    })();
    return fState.refreshInFlight;
  };

  function _scheduleFriendsRefresh(silent = false) {
    clearTimeout(fState.refreshTimer);
    fState.refreshTimer = setTimeout(() => window.refreshFriendsBundle(silent), 280);
  }

  function _updateFriendsBadgesInDom() {
    const cnt = window.getFriendsBadgeCount();
    const onlineCnt = (fState.bundle?.friends || []).filter((f) => Boolean(fState.presenceMap[f.user_id])).length;

    document.querySelectorAll('[data-friends-badge]').forEach((el) => {
      el.textContent = cnt > 9 ? '9+' : String(cnt);
      el.style.display = cnt > 0 ? 'inline-flex' : 'none';
    });

    const fabBadge = document.getElementById('szFabBadge');
    const fabOnline = document.getElementById('szFabOnline');
    const fabRing = document.getElementById('szFabPulseRing');
    if (fabBadge) { fabBadge.textContent = cnt > 9 ? '9+' : String(cnt); fabBadge.style.display = cnt > 0 ? 'flex' : 'none'; }
    if (fabOnline) { fabOnline.style.display = onlineCnt > 0 ? 'block' : 'none'; fabOnline.title = `${onlineCnt} online`; }
    if (fabRing) { fabRing.style.display = (cnt > 0 || onlineCnt > 0) ? 'block' : 'none'; }
  }

  window.setupFriendsRealtime = function () {
    _mountFloatingFab();
    const uid = state.session?.user?.id;
    if (!uid) return;
    if (fState.globalUid && fState.globalUid !== uid) {
      [fState.globalChannel, fState.inviteChannel, fState.presenceChannel].forEach((ch) => {
        if (ch) { try { sb.removeChannel(ch); } catch {} }
      });
      fState.globalChannel = null;
      fState.inviteChannel = null;
      fState.presenceChannel = null;
    }
    fState.globalUid = uid;

    if (!fState.globalChannel) {
      fState.globalChannel = sb
        .channel(`sz-friends-${uid}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `requester_id=eq.${uid}` }, () => _scheduleFriendsRefresh(false))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${uid}` }, () => _scheduleFriendsRefresh(false))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_group_members', filter: `user_id=eq.${uid}` }, () => _scheduleFriendsRefresh(false))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_messages', filter: `receiver_id=eq.${uid}` }, (payload) => {
          _scheduleFriendsRefresh(false);
          if (fState.modalMode === 'chat' && fState.activeChatFriend && payload?.new?.sender_id === fState.activeChatFriend.user_id) {
            _loadFriendMessages(fState.activeChatFriend.user_id);
          } else {
            showToast('💬 New message from a friend!', 'info');
          }
        })
        .subscribe();
    }

    if (!fState.inviteChannel) {
      fState.inviteChannel = sb
        .channel(`sz-lobby-inv-${uid}`)
        .on('broadcast', { event: 'lobby-invite' }, ({ payload }) => {
          _showLiveLobbyInviteBanner(payload);
        })
        .subscribe();
    }

    if (!fState.presenceChannel) {
      const pChan = sb.channel('sz-lobby-presence', { config: { presence: { key: uid } } });
      fState.presenceChannel = pChan;
      pChan
        .on('presence', { event: 'sync' }, () => {
          const stateMap = pChan.presenceState();
          const next = {};
          Object.keys(stateMap).forEach((k) => {
            const arr = stateMap[k];
            if (Array.isArray(arr) && arr.length > 0) next[k] = arr[arr.length - 1];
          });
          fState.presenceMap = next;
          _updateFriendsBadgesInDom();
          if (document.getElementById('friendsModalRoot') && fState.modalMode === 'list' && document.activeElement?.id !== 'friendIdSearchInput') {
            _renderFriendsModalBody();
          }
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') await window.setMyPresenceStatus(fState.myStatus, fState.myRoomCode);
        });
    }
  };

  window.teardownFriendsChat = function () {
    document.body.classList.remove('sz-friends-modal-open');
    if (fState.chatChannel) { try { sb.removeChannel(fState.chatChannel); } catch {} fState.chatChannel = null; }
    if (fState.groupChannel) { try { sb.removeChannel(fState.groupChannel); } catch {} fState.groupChannel = null; }
    fState.modalMode = 'list';
    fState.activeChatFriend = null;
    fState.activeGroup = null;
    fState.activeProfileData = null;
  };

  window.openFriendsModal = async function (initialFriend = null) {
    if (!requireLogin('access Friends & Chat')) return;
    document.body.classList.add('sz-friends-modal-open');
    fState.modalMode = initialFriend ? 'chat' : 'list';
    fState.activeChatFriend = initialFriend || null;
    fState.searchResult = null;
    openModal('ScrimZone Social Hub', `<div id="friendsModalRoot"><div class="skel-box" style="height:180px;"></div></div>`);
    await window.refreshFriendsBundle(true);
    if (initialFriend) await _openFriendChatView(initialFriend);
    else _renderFriendsModalBody();
  };

  window.setFriendsDrawerTab = function (tab) { fState.drawerTab = tab; _renderFriendsModalBody(); };

  function _renderFriendsModalBody() {
    const root = document.getElementById('friendsModalRoot');
    if (!root) return;
    const activeEl = document.activeElement;
    const activeId = activeEl && root.contains(activeEl) ? activeEl.id : '';
    const savedDrafts = {};
    ['friendIdSearchInput', 'friendDmInput', 'groupMsgInput', 'newGroupNameInput'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.value) savedDrafts[id] = el.value;
    });
    const selStart = activeEl?.selectionStart;
    const selEnd = activeEl?.selectionEnd;

    _paintFriendsModalBody(root);

    Object.keys(savedDrafts).forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (id !== 'friendIdSearchInput' || activeId === 'friendIdSearchInput') {
        el.value = savedDrafts[id];
      }
    });
    if (activeId) {
      const target = document.getElementById(activeId);
      if (target) {
        try {
          target.focus({ preventScroll: true });
          if (typeof selStart === 'number' && typeof target.setSelectionRange === 'function') {
            target.setSelectionRange(selStart, selEnd ?? selStart);
          }
        } catch {}
      }
    }
  }

  function _paintFriendsModalBody(root) {
    if (fState.modalMode === 'profile' && fState.activeProfileData) { root.innerHTML = _renderFriendProfileHtml(fState.activeProfileData); return; }
    if (fState.modalMode === 'chat' && fState.activeChatFriend) {
      root.innerHTML = _renderFriendChatHtml();
      const box = document.getElementById('friendChatScroll');
      if (box) box.scrollTop = box.scrollHeight;
      return;
    }
    if (fState.modalMode === 'group_chat' && fState.activeGroup) {
      root.innerHTML = _renderGroupChatHtml();
      const box = document.getElementById('groupChatScroll');
      if (box) box.scrollTop = box.scrollHeight;
      return;
    }
    if (fState.modalMode === 'new_group') { root.innerHTML = _renderNewGroupHtml(); return; }
    if (fState.modalMode === 'invite_picker' && fState.inviteTargetFriend) { root.innerHTML = _renderInvitePickerHtml(); return; }
    if (fState.modalMode === 'share_match' && fState.shareTarget) { root.innerHTML = _renderShareMatchHtml(); return; }

    const myId = getEntityNumId(state.profile);
    const { friends, incoming, outgoing } = fState.bundle;
    const sr = fState.searchResult;
    const sortedFriends = [...friends].sort((a, b) => {
      const uDiff = (Number(b.unread_count) || 0) - (Number(a.unread_count) || 0);
      if (uDiff !== 0) return uDiff;
      const aOn = fState.presenceMap[a.user_id] ? 1 : 0;
      const bOn = fState.presenceMap[b.user_id] ? 1 : 0;
      if (bOn !== aOn) return bOn - aOn;
      const aT = fState.lastMsgByFriend[a.user_id]?.created_at ? new Date(fState.lastMsgByFriend[a.user_id].created_at).getTime() : 0;
      const bT = fState.lastMsgByFriend[b.user_id]?.created_at ? new Date(fState.lastMsgByFriend[b.user_id].created_at).getTime() : 0;
      return bT - aT;
    });

    let searchCardHtml = '';
    if (sr) {
      if (!sr.found) {
        searchCardHtml = `<div class="card text-xs text-muted" style="text-align:center;padding:12px;">No player found matching <strong>${esc(fState.searchQuery)}</strong>.</div>`;
      } else if (sr.is_self) {
        searchCardHtml = `<div class="card text-xs text-gold" style="text-align:center;padding:12px;">That's your own account (Player ID #${sr.display_id})! Share it with friends to connect.</div>`;
      } else {
        let actionBtn = '';
        if (sr.friendship_status === 'accepted') {
          actionBtn = `
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn-ghost" style="padding:6px 10px;font-size:11px;" onclick="viewFriendProfile('${escJs(sr.id)}')">Profile</button>
              <button type="button" class="btn-purple" style="padding:6px 10px;font-size:11px;" onclick="openFriendChatById('${escJs(sr.id)}')">💬 Chat</button>
            </div>`;
        } else if (sr.friendship_status === 'pending_sent') {
          actionBtn = `<span class="game-tag" style="background:rgba(251,191,36,0.18);color:#fde047;">Pending</span>`;
        } else if (sr.friendship_status === 'pending_received') {
          actionBtn = `<button type="button" class="btn-primary" style="padding:6px 12px;font-size:11px;" onclick="respondFriendReq('${escJs(sr.friendship_id)}','accept')">Accept</button>`;
        } else {
          actionBtn = `<button type="button" class="btn-primary" style="padding:6px 12px;font-size:11px;" onclick="sendFriendRequestById(${Number(sr.display_id)})">+ Add</button>`;
        }
        searchCardHtml = `
          <div class="card" style="background:linear-gradient(135deg,rgba(16,185,129,0.14),rgba(109,40,217,0.18));border-color:rgba(16,185,129,0.45);padding:11px;">
            <div class="flex-between gap-10">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;cursor:pointer;" onclick="viewFriendProfile('${escJs(sr.id)}')">
                ${_avatarHtml(sr.avatar_url, 44, sr.id, sr.full_name)}
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span class="font-bold" style="font-size:13.5px;">${esc(sr.full_name)}</span>
                    <span class="match-id-pill">ID #${sr.display_id}</span>
                  </div>
                  <div class="text-xs text-muted mt-6">${sr.in_game_name ? `${esc(sr.in_game_name)} • ` : ''}${sr.wins_count || 0} Wins • ${sr.matches_played || 0} Matches</div>
                </div>
              </div>
              ${actionBtn}
            </div>
          </div>`;
      }
    }

    const onlineTotal = sortedFriends.filter((f) => Boolean(fState.presenceMap[f.user_id])).length;

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:11px;">
        <!-- BGMI Lobby Self Card -->
        <div class="card" style="background:linear-gradient(135deg,#064e3b,#312e81);border-color:rgba(16,185,129,0.4);padding:11px 12px;">
          <div class="flex-between gap-8">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              ${_avatarHtml(state.profile?.avatar_url, 40, state.session?.user?.id, state.profile?.full_name)}
              <div style="min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <span class="font-black" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(state.profile?.full_name || 'Player')}</span>
                  <button type="button" class="match-id-pill" onclick="copyText('${esc(String(myId))}', 'Player ID #${esc(String(myId))} copied!')">ID #${esc(String(myId))}</button>
                </div>
                <div class="text-xs" style="color:#a7f3d0;margin-top:2px;">🟢 Ready in Lobby • ${onlineTotal} Friend${onlineTotal === 1 ? '' : 's'} Online</div>
              </div>
            </div>
            <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:10.5px;background:rgba(0,0,0,0.28);" onclick="toggleFabTuck()" title="Dock / Show Bubble">📌 Edge</button>
          </div>
          <div style="display:flex;gap:7px;margin-top:10px;">
            <input id="friendIdSearchInput" class="form-input" style="padding:8px 10px;font-size:12px;background:rgba(9,9,13,0.75);" value="${esc(fState.searchQuery)}" placeholder="Player ID, Mobile Number, or Email" onkeydown="if(event.key==='Enter') searchPlayerById()" />
            <button type="button" class="btn-primary" style="padding:0 13px;font-size:12px;flex-shrink:0;" onclick="searchPlayerById()" ${fState.searching ? 'disabled' : ''}>${fState.searching ? '...' : 'Find'}</button>
          </div>
        </div>

        ${searchCardHtml}

        <div class="seg-tabs seg-tabs-3">
          <button type="button" class="seg-btn ${fState.drawerTab === 'chats' ? 'active' : ''}" onclick="setFriendsDrawerTab('chats')">Friends (${sortedFriends.length})</button>
          <button type="button" class="seg-btn ${fState.drawerTab === 'groups' ? 'active' : ''}" onclick="setFriendsDrawerTab('groups')">Groups (${fState.groups.length})</button>
          <button type="button" class="seg-btn ${fState.drawerTab === 'requests' ? 'active' : ''}" onclick="setFriendsDrawerTab('requests')">Requests (${incoming.length + outgoing.length})</button>
        </div>

        ${fState.drawerTab === 'chats' ? `
          ${sortedFriends.length === 0
            ? `<div class="card text-xs text-muted" style="text-align:center;padding:24px;">No friends yet. Search by <strong>Player ID</strong>, <strong>Mobile Number</strong>, or <strong>Email</strong> above!</div>`
            : `<div style="display:flex;flex-direction:column;gap:7px;">
                ${sortedFriends.map((fr) => {
                  const pres = fState.presenceMap[fr.user_id];
                  const last = fState.lastMsgByFriend[fr.user_id];
                  const unread = Number(fr.unread_count) || 0;
                  const snippet = last
                    ? (last.invite_room_code ? `🎲 Ludo Lobby ${last.invite_room_code}` : last.tour_id ? '🎮 Shared a Match' : last.message)
                    : (pres?.status === 'in_ludo' ? '🎲 In Ludo Match' : (pres ? '🟢 Online in Lobby' : `${fr.ludo_wins || 0} Ludo Wins • Tap to chat`));
                  const timeTag = last ? _relTime(last.created_at) : (pres ? 'LIVE' : '');
                  return `
                    <div class="card" style="padding:9px 10px;display:flex;align-items:center;gap:10px;border-color:${unread > 0 ? 'rgba(16,185,129,0.5)' : 'var(--border-subtle)'};background:${unread > 0 ? 'rgba(16,185,129,0.07)' : 'var(--bg-card)'};">
                      <div style="cursor:pointer;" onclick="viewFriendProfile('${escJs(fr.user_id)}')" title="View Profile">
                        ${_avatarHtml(fr.avatar_url, 44, fr.user_id, fr.full_name)}
                      </div>
                      <div style="flex:1;min-width:0;cursor:pointer;" onclick="openFriendChatById('${escJs(fr.user_id)}')">
                        <div class="flex-between gap-6">
                          <span class="font-bold" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(fr.full_name)} <span style="font-size:10px;color:var(--text-muted);">#${fr.display_id}</span></span>
                          <span style="font-size:10px;color:${unread > 0 ? '#22c55e' : 'var(--text-muted)'};font-weight:700;flex-shrink:0;">${esc(timeTag)}</span>
                        </div>
                        <div class="flex-between gap-6" style="margin-top:3px;">
                          <span style="font-size:11px;color:${unread > 0 ? '#e2e8f0' : 'var(--text-secondary)'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(snippet)}</span>
                          ${unread > 0 ? `<span style="background:#22c55e;color:#052e16;font-size:10px;font-weight:900;min-width:18px;height:18px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;padding:0 5px;flex-shrink:0;">${unread}</span>` : ''}
                        </div>
                      </div>
                      <!-- BGMI-style [+] Invite to Lobby Button -->
                      <button type="button" onclick="onFriendPlusInviteClick('${escJs(fr.user_id)}')" title="Invite to Lobby / Squad" style="
                        width:34px;height:34px;border-radius:10px;font-weight:900;font-size:17px;flex-shrink:0;
                        background:linear-gradient(135deg,rgba(16,185,129,0.22),rgba(109,40,217,0.25));
                        border:1.5px solid #34d399;color:#6ee7b7;display:flex;align-items:center;justify-content:center;cursor:pointer;
                      ">+</button>
                    </div>`;
                }).join('')}
              </div>`}
        ` : fState.drawerTab === 'groups' ? `
          <div style="display:flex;flex-direction:column;gap:9px;">
            <button type="button" class="btn-primary" style="padding:10px;font-size:12.5px;" onclick="openNewGroupBuilder()">+ Create New Squad / Group Chat</button>
            ${fState.groups.length === 0
              ? `<div class="card text-xs text-muted" style="text-align:center;padding:24px;">No groups yet! Create a WhatsApp-style Squad/Friends group to chat &amp; launch matches together.</div>`
              : fState.groups.map((g) => `
                  <div class="card" style="padding:10px 11px;display:flex;align-items:center;gap:10px;cursor:pointer;" onclick="openGroupChatById('${escJs(g.id)}')">
                    <div style="width:42px;height:42px;border-radius:14px;background:${esc(g.avatar_color || '#6d28d9')};display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;color:#fff;flex-shrink:0;">👥</div>
                    <div style="flex:1;min-width:0;">
                      <div class="flex-between gap-6">
                        <span class="font-bold" style="font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(g.name)}</span>
                        <span class="text-xs text-muted">${g.last_at ? _relTime(g.last_at) : `${g.member_count}M`}</span>
                      </div>
                      <div class="text-xs text-muted mt-6" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${g.last_message ? esc(g.last_message) : `${g.member_count} Members • Tap to chat`}</div>
                    </div>
                  </div>`).join('')}
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${incoming.length === 0 && outgoing.length === 0
              ? `<div class="card text-xs text-muted" style="text-align:center;padding:24px;">No pending friend requests.</div>`
              : ''}
            ${incoming.length > 0 ? `
              <div class="text-xs font-bold text-gold">INCOMING (${incoming.length})</div>
              ${incoming.map((r) => `
                <div class="card flex-between gap-8" style="padding:10px;">
                  <div style="display:flex;align-items:center;gap:9px;min-width:0;cursor:pointer;" onclick="viewFriendProfile('${escJs(r.user_id)}')">
                    ${_avatarHtml(r.avatar_url, 38, r.user_id, r.full_name)}
                    <div style="min-width:0;">
                      <div class="font-bold" style="font-size:12.5px;">${esc(r.full_name)} <span class="match-id-pill">ID #${r.display_id}</span></div>
                      <div class="text-xs text-muted">${r.in_game_name ? `IGN: ${esc(r.in_game_name)}` : 'Sent you a request'}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-shrink:0;">
                    <button type="button" class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="respondFriendReq('${escJs(r.friendship_id)}','accept')">Accept</button>
                    <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="respondFriendReq('${escJs(r.friendship_id)}','reject')">✕</button>
                  </div>
                </div>`).join('')}` : ''}
            ${outgoing.length > 0 ? `
              <div class="text-xs font-bold text-muted" style="margin-top:4px;">SENT (${outgoing.length})</div>
              ${outgoing.map((r) => `
                <div class="card flex-between gap-8" style="padding:9px 10px;opacity:0.85;">
                  <div class="text-xs"><strong>${esc(r.full_name)}</strong> <span class="match-id-pill">ID #${r.display_id}</span></div>
                  <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" onclick="respondFriendReq('${escJs(r.friendship_id)}','cancel')">Cancel</button>
                </div>`).join('')}` : ''}
          </div>
        `}
      </div>
    `;
  }

  // BGMI-style [+] Invite Handler
  window.onFriendPlusInviteClick = async function (friendUserId) {
    const fr = fState.bundle.friends.find((x) => x.user_id === friendUserId);
    if (!fr) return;
    const activeRoom = window.getActiveLudoRoom ? window.getActiveLudoRoom() : null;
    if (activeRoom && activeRoom.status === 'waiting') {
      try {
        await sb.rpc('send_friend_dm_v2', {
          p_friend_user_id: friendUserId,
          p_message: `🎲 Join my Lobby (${activeRoom.room_code})!`,
          p_invite_room_code: activeRoom.room_code,
          p_tour_id: null,
        });
        window.sendLiveLobbyBroadcast(friendUserId, activeRoom.room_code, activeRoom.entry_fee || 0);
        showToast(`Lobby invite sent to ${fr.full_name}!`, 'success');
      } catch (err) {
        showToast(err.message || 'Could not send invite.', 'error');
      }
      return;
    }
    fState.inviteTargetFriend = fr;
    fState.modalMode = 'invite_picker';
    _renderFriendsModalBody();
  };

  function _renderInvitePickerHtml() {
    const fr = fState.inviteTargetFriend;
    return `
      <div style="display:flex;flex-direction:column;gap:11px;">
        <button type="button" class="btn-ghost" style="align-self:flex-start;padding:5px 10px;font-size:11px;" onclick="backToFriendsList()">&larr; Back</button>
        <div class="card" style="background:linear-gradient(135deg,#064e3b,#1e1b4b);padding:13px;">
          <div style="display:flex;align-items:center;gap:10px;">
            ${_avatarHtml(fr.avatar_url, 42, fr.user_id, fr.full_name)}
            <div>
              <div class="font-black" style="font-size:14px;">Invite ${esc(fr.full_name)} to Lobby</div>
              <div class="text-xs text-muted">Choose a quick lobby to open &amp; invite!</div>
            </div>
          </div>
        </div>
        <button type="button" class="btn-primary" style="padding:12px;" onclick="launchLobbyInviteToFriend('${escJs(fr.user_id)}', 'free', 0, 180)">⚡ 3m Blitz Zupee Ludo (Free)</button>
        <button type="button" class="btn-purple" style="padding:12px;" onclick="launchLobbyInviteToFriend('${escJs(fr.user_id)}', 'free', 0, 300)">⏱️ 5m Friends Ludo Supreme (Free)</button>
        <button type="button" class="btn-ghost" style="padding:12px;border-color:rgba(251,191,36,0.45);color:#fde047;" onclick="launchLobbyInviteToFriend('${escJs(fr.user_id)}', 'paid', 10, 300)">💎 5m Paid Ludo Supreme (10 C)</button>
        <button type="button" class="btn-ghost" style="padding:12px;" onclick="openShareMatchPicker('dm','${escJs(fr.user_id)}')">🎮 Share BGMI / Free Fire Match</button>
      </div>
    `;
  }

  window.launchLobbyInviteToFriend = async function (friendUserId, matchType, fee, durationSec) {
    try {
      const { data, error } = await sb.rpc('create_friend_zupee_room', {
        p_max_players: 12,
        p_match_type: matchType,
        p_entry_fee: fee,
        p_title: matchType === 'paid' ? `Friends Supreme (${fee} C)` : 'Friends Ludo Supreme',
        p_duration_sec: durationSec || 300,
      });
      if (error) throw error;
      await sb.rpc('send_friend_dm_v2', {
        p_friend_user_id: friendUserId,
        p_message: `🎮 Join my ScrimZone Lobby! Room ${data.room_code}`,
        p_invite_room_code: data.room_code,
        p_tour_id: null,
      });
      window.sendLiveLobbyBroadcast(friendUserId, data.room_code, fee);
      closeModal();
      showToast(`Lobby ${data.room_code} created & invite sent!`, 'success');
      if (window.openLudoRoomById) await window.openLudoRoomById(data.room_id);
    } catch (err) {
      showToast(err.message || 'Could not create lobby.', 'error');
    }
  };

  // Match Sharing Picker (BGMI / Free Fire)
  window.openShareMatchPicker = function (targetType, targetId) {
    fState.shareTarget = { type: targetType, id: targetId };
    fState.modalMode = 'share_match';
    _renderFriendsModalBody();
  };

  function _renderShareMatchHtml() {
    const upcoming = (state.tournaments || []).filter((t) => ['Upcoming', 'Ongoing'].includes(t.status));
    return `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button" class="btn-ghost" style="align-self:flex-start;padding:5px 10px;font-size:11px;" onclick="backToChatAfterShare()">&larr; Back</button>
        <div class="font-bold" style="font-size:13.5px;">🎮 Share BGMI / Free Fire Match</div>
        ${upcoming.length === 0
          ? `<div class="card text-xs text-muted" style="text-align:center;padding:22px;">No Upcoming/Live BGMI or Free Fire matches right now.</div>`
          : upcoming.map((t) => `
              <div class="card flex-between gap-8" style="padding:10px;">
                <div>
                  <div class="font-bold" style="font-size:12.5px;">${esc(t.title)}</div>
                  <div class="text-xs text-muted mt-6">${esc(t.game_type)} • ${esc(t.mode)} • ${t.entry_fee === 0 ? 'FREE' : `${t.entry_fee} C`}</div>
                </div>
                <button type="button" class="btn-primary" style="padding:6px 11px;font-size:11px;" onclick="sendSharedMatchCard('${escJs(t.id)}','${escJs(t.title)}')">Share</button>
              </div>`).join('')}
      </div>
    `;
  }

  window.backToChatAfterShare = function () {
    if (fState.shareTarget?.type === 'group' && fState.activeGroup) fState.modalMode = 'group_chat';
    else if (fState.shareTarget?.type === 'dm' && fState.activeChatFriend) fState.modalMode = 'chat';
    else fState.modalMode = 'list';
    _renderFriendsModalBody();
  };

  window.sendSharedMatchCard = async function (tourId, tourTitle) {
    const tgt = fState.shareTarget;
    if (!tgt) return;
    try {
      if (tgt.type === 'group') {
        await sb.rpc('send_group_message', { p_group_id: tgt.id, p_message: `🎮 Let's play ${tourTitle} together!`, p_invite_room_code: '', p_tour_id: tourId });
        fState.modalMode = 'group_chat';
        await _loadGroupMessages(tgt.id);
      } else {
        await sb.rpc('send_friend_dm_v2', { p_friend_user_id: tgt.id, p_message: `🎮 Join ${tourTitle} with me!`, p_invite_room_code: '', p_tour_id: tourId });
        fState.modalMode = 'chat';
        await _loadFriendMessages(tgt.id);
      }
    } catch (err) {
      showToast(err.message || 'Could not share match.', 'error');
    }
  };

  window.openSharedMatchFromChat = function (tourId) {
    closeModal();
    if (typeof openMatchDetailsModal === 'function') openMatchDetailsModal(tourId, 'scoreboard');
  };

  // Group Chat Builder & Live Group Messaging
  window.openNewGroupBuilder = function () {
    fState.newGroupSelected = new Set();
    fState.modalMode = 'new_group';
    _renderFriendsModalBody();
  };

  window.toggleNewGroupMember = function (uid) {
    if (fState.newGroupSelected.has(uid)) fState.newGroupSelected.delete(uid);
    else fState.newGroupSelected.add(uid);
    _renderFriendsModalBody();
  };

  function _renderNewGroupHtml() {
    const friends = fState.bundle.friends || [];
    return `
      <div style="display:flex;flex-direction:column;gap:11px;">
        <button type="button" class="btn-ghost" style="align-self:flex-start;padding:5px 10px;font-size:11px;" onclick="backToFriendsList()">&larr; Back</button>
        <div class="font-black" style="font-size:15px;">👥 Create Squad / Friends Group</div>
        <input id="newGroupNameInput" class="form-input" placeholder="Group Name (e.g. Night Squad)" maxlength="40" />
        <div class="text-xs font-bold text-muted">SELECT FRIENDS (${fState.newGroupSelected.size} selected)</div>
        <div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
          ${friends.length === 0
            ? `<div class="text-xs text-muted">Add friends first using their Player ID.</div>`
            : friends.map((fr) => {
                const picked = fState.newGroupSelected.has(fr.user_id);
                return `
                  <button type="button" onclick="toggleNewGroupMember('${escJs(fr.user_id)}')" class="card flex-between gap-8" style="padding:9px 10px;text-align:left;cursor:pointer;border-color:${picked ? '#34d399' : 'var(--border-subtle)'};background:${picked ? 'rgba(16,185,129,0.12)' : 'var(--bg-card)'};">
                    <div style="display:flex;align-items:center;gap:9px;">
                      ${_avatarHtml(fr.avatar_url, 34, fr.user_id, fr.full_name)}
                      <div>
                        <div class="font-bold" style="font-size:12.5px;">${esc(fr.full_name)}</div>
                        <div class="text-xs text-muted">ID #${fr.display_id}</div>
                      </div>
                    </div>
                    <span style="font-size:15px;">${picked ? '✅' : '⬜'}</span>
                  </button>`;
              }).join('')}
        </div>
        <button type="button" class="btn-primary" onclick="submitCreateGroup()">Create Group</button>
      </div>
    `;
  }

  window.submitCreateGroup = async function () {
    const inp = document.getElementById('newGroupNameInput');
    const name = (inp ? inp.value : '').trim();
    if (name.length < 2) return showToast('Enter a group name (min 2 chars).', 'error');
    try {
      const { data, error } = await sb.rpc('create_friend_group', {
        p_name: name,
        p_member_ids: Array.from(fState.newGroupSelected),
      });
      if (error) throw error;
      await window.refreshFriendsBundle(true);
      await window.openGroupChatById(data.id);
    } catch (err) {
      showToast(err.message || 'Could not create group.', 'error');
    }
  };

  window.openGroupChatById = async function (groupId) {
    const grp = fState.groups.find((g) => g.id === groupId);
    if (!grp) return showToast('Group not found.', 'error');
    fState.activeGroup = grp;
    fState.modalMode = 'group_chat';
    await _loadGroupMessages(groupId);
    if (fState.groupChannel) { try { sb.removeChannel(fState.groupChannel); } catch {} }
    fState.groupChannel = sb
      .channel(`sz-grp-${groupId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_group_messages', filter: `group_id=eq.${groupId}` }, () => {
        _loadGroupMessages(groupId);
      })
      .subscribe();
  };

  async function _loadGroupMessages(groupId) {
    const { data } = await sb
      .from('friend_group_messages')
      .select('*')
      .eq('group_id', groupId)
      .order('created_at', { ascending: true })
      .limit(100);
    fState.groupMessages = data || [];
    _renderFriendsModalBody();
  }

  function _renderGroupChatHtml() {
    const grp = fState.activeGroup;
    const uid = state.session?.user?.id;
    const msgs = fState.groupMessages || [];
    const members = Array.isArray(grp.members) ? grp.members : [];
    return `
      <div style="display:flex;flex-direction:column;gap:9px;">
        <div class="flex-between gap-8" style="padding-bottom:8px;border-bottom:1px solid var(--border-subtle);">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="backToFriendsList()">&larr;</button>
            <div style="width:34px;height:34px;border-radius:11px;background:${esc(grp.avatar_color || '#6d28d9')};display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;">👥</div>
            <div style="min-width:0;">
              <div class="font-bold" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(grp.name)}</div>
              <div class="text-xs text-muted" style="font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${members.map((m) => m.full_name).join(', ')}</div>
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <button type="button" class="btn-ghost" style="padding:5px 8px;font-size:11px;" onclick="openShareMatchPicker('group','${escJs(grp.id)}')" title="Share BGMI/FF Match">🎮</button>
            <button type="button" class="btn-primary" style="padding:5px 9px;font-size:11px;" onclick="launchGroupLudo('${escJs(grp.id)}')" title="Launch Group Ludo">🎲 Play</button>
          </div>
        </div>

        <div id="groupChatScroll" class="sz-wa-bg" style="height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:10px;">
          ${msgs.length === 0
            ? `<div class="text-xs text-muted" style="text-align:center;margin:auto;">Say hi to the group or launch a Ludo match!</div>`
            : msgs.map((m) => {
                if (m.is_system) {
                  return `<div style="align-self:center;background:rgba(255,255,255,0.08);padding:4px 10px;border-radius:999px;font-size:10.5px;color:#fde68a;">${esc(m.message)}</div>`;
                }
                const mine = m.sender_id === uid;
                const timeStr = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return `
                  <div class="sz-wa-bubble ${mine ? 'me' : 'them'}">
                    ${!mine ? `<div style="font-size:10px;font-weight:800;color:#6ee7b7;margin-bottom:2px;">${esc(m.sender_name)}</div>` : ''}
                    ${m.message ? `<div style="font-size:12.5px;line-height:1.4;white-space:pre-wrap;word-break:break-word;color:#f8fafc;">${esc(m.message)}</div>` : ''}
                    ${m.invite_room_code ? `<button type="button" class="btn-primary" style="margin-top:6px;padding:7px 11px;font-size:11.5px;width:100%;" onclick="joinLudoInviteFromChat('${escJs(m.invite_room_code)}')">🎲 Join Group Ludo ${esc(m.invite_room_code)}</button>` : ''}
                    ${m.tour_id ? `<button type="button" class="btn-purple" style="margin-top:6px;padding:7px 11px;font-size:11.5px;width:100%;" onclick="openSharedMatchFromChat('${escJs(m.tour_id)}')">🎮 Open Shared Match</button>` : ''}
                    <div style="font-size:9px;color:rgba(255,255,255,0.6);margin-top:3px;text-align:right;">${esc(timeStr)}</div>
                  </div>`;
              }).join('')}
        </div>

        <div style="display:flex;gap:8px;">
          <input id="groupMsgInput" class="form-input" style="border-radius:999px;padding:9px 14px;" placeholder="Message ${esc(grp.name)}..." maxlength="500" onkeydown="if(event.key==='Enter') sendActiveGroupMsg()" />
          <button type="button" class="btn-primary" style="padding:0 16px;border-radius:999px;flex-shrink:0;" onclick="sendActiveGroupMsg()">Send</button>
        </div>
      </div>
    `;
  }

  window.sendActiveGroupMsg = async function () {
    const grp = fState.activeGroup;
    const inp = document.getElementById('groupMsgInput');
    if (!grp || !inp) return;
    const msg = inp.value.trim();
    if (!msg) return;
    inp.value = '';
    try {
      const { error } = await sb.rpc('send_group_message', { p_group_id: grp.id, p_message: msg, p_invite_room_code: '', p_tour_id: null });
      if (error) throw error;
      await _loadGroupMessages(grp.id);
    } catch (err) {
      showToast(err.message || 'Could not send message.', 'error');
    }
  };

  window.launchGroupLudo = async function (groupId) {
    const grp = fState.groups.find((g) => g.id === groupId);
    if (!grp) return;
    try {
      const { data, error } = await sb.rpc('create_friend_zupee_room', {
        p_max_players: 12,
        p_match_type: 'free',
        p_entry_fee: 0,
        p_title: `${grp.name} Supreme`,
        p_duration_sec: 300,
      });
      if (error) throw error;
      await sb.rpc('send_group_message', {
        p_group_id: groupId,
        p_message: `🎲 Group Ludo Lobby Open! Tap to join Room ${data.room_code}`,
        p_invite_room_code: data.room_code,
        p_tour_id: null,
      });
      (grp.members || []).forEach((m) => {
        if (m.user_id && m.user_id !== state.session?.user?.id) {
          window.sendLiveLobbyBroadcast(m.user_id, data.room_code, 0);
        }
      });
      closeModal();
      showToast(`Group Ludo ${data.room_code} launched!`, 'success');
      if (window.openLudoRoomById) await window.openLudoRoomById(data.room_id);
    } catch (err) {
      showToast(err.message || 'Could not start group Ludo.', 'error');
    }
  };

  // Search / Requests / Profile / 1-on-1 DM
  window.searchPlayerById = async function () {
    const inp = document.getElementById('friendIdSearchInput');
    const raw = (inp ? inp.value : fState.searchQuery).trim();
    if (!raw) return showToast('Enter a Player ID, Mobile Number, or Email.', 'error');
    const isEmail = raw.includes('@');
    const digits = raw.replace(/\D/g, '');
    if (!isEmail && !digits) {
      return showToast('Enter a valid Player ID, 10-digit Mobile Number, or Email.', 'error');
    }
    if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      return showToast('Enter a valid Email address.', 'error');
    }
    fState.searchQuery = raw;
    fState.searching = true;
    _renderFriendsModalBody();
    try {
      const { data, error } = await sb.rpc('find_player_by_query', { p_query: raw });
      if (error) throw error;
      fState.searchResult = data;
    } catch (err) {
      showToast(err.message || 'Search failed.', 'error');
    } finally {
      fState.searching = false;
      _renderFriendsModalBody();
    }
  };

  window.sendFriendRequestById = async function (numId) {
    try {
      const { data, error } = await sb.rpc('send_friend_request_by_id', { p_display_id: Number(numId) });
      if (error) throw error;
      showToast(data?.message || 'Friend request sent!', 'success');
      await window.refreshFriendsBundle(true);
      await window.searchPlayerById();
    } catch (err) {
      showToast(err.message || 'Failed to send request.', 'error');
    }
  };

  window.respondFriendReq = async function (friendshipId, action, skipSearchRefresh = false) {
    try {
      const { error } = await sb.rpc('respond_friend_request', { p_friendship_id: friendshipId, p_action: action });
      if (error) throw error;
      showToast(action === 'accept' ? 'Friend added!' : 'Updated.', 'success');
      await window.refreshFriendsBundle(true);
      if (!skipSearchRefresh && fState.searchQuery) {
        const { data } = await sb.rpc('find_player_by_query', { p_query: fState.searchQuery });
        if (data) fState.searchResult = data;
      }
      if (!skipSearchRefresh) _renderFriendsModalBody();
    } catch (err) {
      showToast(err.message || 'Action failed.', 'error');
    }
  };

  window.removeFriendFromProfile = async function (friendshipId, fullName) {
    if (!confirm(`Remove ${fullName} from friends?`)) return;
    fState.searchResult = null;
    await window.respondFriendReq(friendshipId, 'remove', true);
    window.backToFriendsList();
  };

  window.backToFriendsList = function () {
    if (fState.chatChannel) { try { sb.removeChannel(fState.chatChannel); } catch {} fState.chatChannel = null; }
    if (fState.groupChannel) { try { sb.removeChannel(fState.groupChannel); } catch {} fState.groupChannel = null; }
    fState.modalMode = 'list';
    fState.activeChatFriend = null;
    fState.activeGroup = null;
    fState.activeProfileData = null;
    fState.inviteTargetFriend = null;
    _renderFriendsModalBody();
  };

  window.viewFriendProfile = async function (friendUserId) {
    if (!document.getElementById('friendsModalRoot')) {
      openModal('Player Profile', `<div id="friendsModalRoot"><div class="skel-box" style="height:160px;"></div></div>`);
    }
    fState.modalMode = 'profile';
    try {
      const { data, error } = await sb.rpc('get_friend_profile_details', { p_friend_user_id: friendUserId });
      if (error) throw error;
      fState.activeProfileData = data;
      _renderFriendsModalBody();
    } catch (err) {
      showToast(err.message || 'Could not load profile.', 'error');
      window.backToFriendsList();
    }
  };

  function _renderFriendProfileHtml(p) {
    const recent = Array.isArray(p.recent_ludo) ? p.recent_ludo : [];
    const fr = fState.bundle.friends.find((x) => x.user_id === p.id);
    const totalMatches = Number(p.br_matches || 0) + Number(p.ludo_matches || 0);
    const totalWins = Number(p.br_wins || 0) + Number(p.ludo_wins || 0);
    const winRate = totalMatches > 0 ? Math.round((totalWins / totalMatches) * 100) : 0;
    const tier = _getRankTier(totalWins);
    const pres = fState.presenceMap[p.id];

    return `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <button type="button" class="btn-ghost" style="align-self:flex-start;padding:5px 10px;font-size:11px;" onclick="backToFriendsList()">&larr; Back</button>

        <div class="card" style="background:linear-gradient(145deg,#1e1b4b,#0f172a);border-color:rgba(167,139,250,0.45);display:flex;flex-direction:column;gap:13px;padding:14px;">
          <div style="display:flex;align-items:center;gap:13px;">
            ${_avatarHtml(p.avatar_url, 60, p.id, p.full_name)}
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:16px;font-weight:900;">${esc(p.full_name)}</span>
                <span class="match-id-pill">ID #${p.display_id}</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px;">
                <span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;background:${tier.bg};color:${tier.color};border:1px solid ${tier.border};">${tier.label}</span>
                <span style="font-size:10px;font-weight:700;color:${pres ? '#6ee7b7' : 'var(--text-muted)'};">${pres?.status === 'in_ludo' ? '🎲 In Ludo Match' : pres ? '🟢 Online' : '⚫ Offline'}</span>
              </div>
              ${p.in_game_name ? `<div class="text-xs text-muted mt-6">IGN: <strong>${esc(p.in_game_name)}</strong></div>` : ''}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;background:rgba(9,9,13,0.6);border:1px solid var(--border-subtle);border-radius:12px;padding:10px 6px;text-align:center;">
            <div><div class="font-black" style="font-size:14px;">${totalMatches}</div><div style="font-size:9.5px;color:var(--text-secondary);">Matches</div></div>
            <div><div class="font-black text-gold" style="font-size:14px;">${totalWins}</div><div style="font-size:9.5px;color:var(--text-secondary);">Wins</div></div>
            <div><div class="font-black" style="font-size:14px;color:#38bdf8;">${winRate}%</div><div style="font-size:9.5px;color:var(--text-secondary);">Win Rate</div></div>
            <div><div class="font-black text-green" style="font-size:14px;">${p.total_winnings || 0} C</div><div style="font-size:9.5px;color:var(--text-secondary);">Won</div></div>
          </div>

          ${p.is_friend ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="btn-purple" onclick="openFriendChatById('${escJs(p.id)}')">💬 WhatsApp Chat</button>
              <button type="button" class="btn-primary" onclick="onFriendPlusInviteClick('${escJs(p.id)}')">+ Invite Lobby</button>
            </div>` : ''}
        </div>

        <div class="card" style="padding:11px;">
          <div class="text-xs font-bold text-muted" style="margin-bottom:8px;">RECENT LUDO MATCHES</div>
          ${recent.length === 0
            ? `<div class="text-xs text-muted">No completed Ludo matches yet.</div>`
            : `<div style="display:flex;flex-direction:column;gap:6px;">
                ${recent.map((m) => `
                  <div class="flex-between text-xs" style="background:var(--bg-app);padding:7px 9px;border-radius:8px;border:1px solid var(--border-subtle);">
                    <div><strong>${esc(m.title)}</strong> <span class="text-muted">(${esc(m.room_code)})</span></div>
                    <span class="${m.won ? 'text-green font-bold' : 'text-muted'}">${m.won ? `🏆 Won${m.prize_pool > 0 ? ` +${m.prize_pool} C` : ''}` : 'Played'}</span>
                  </div>`).join('')}
              </div>`}
        </div>

        ${fr ? `<button type="button" class="btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.35);" onclick="removeFriendFromProfile('${escJs(fr.friendship_id)}','${escJs(p.full_name)}')">Remove Friend</button>` : ''}
      </div>
    `;
  }

  window.openFriendChatById = async function (friendUserId) {
    const fr = fState.bundle.friends.find((x) => x.user_id === friendUserId);
    if (!fr) return showToast('Friend not found.', 'error');
    await _openFriendChatView(fr);
  };

  async function _openFriendChatView(friendObj) {
    fState.modalMode = 'chat';
    fState.activeChatFriend = friendObj;
    await _loadFriendMessages(friendObj.user_id);
    if (fState.chatChannel) { try { sb.removeChannel(fState.chatChannel); } catch {} }
    const uid = state.session?.user?.id;
    fState.chatChannel = sb
      .channel(`sz-dm-${uid}-${friendObj.user_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_messages' }, (payload) => {
        const msg = payload?.new;
        if (!msg) return;
        const involvesPair = (msg.sender_id === uid && msg.receiver_id === friendObj.user_id) ||
          (msg.sender_id === friendObj.user_id && msg.receiver_id === uid);
        if (involvesPair) _loadFriendMessages(friendObj.user_id);
      })
      .subscribe();
  }

  async function _loadFriendMessages(friendUserId) {
    const uid = state.session?.user?.id;
    if (!uid) return;
    const { data } = await sb
      .from('friend_messages')
      .select('*')
      .or(`and(sender_id.eq.${uid},receiver_id.eq.${friendUserId}),and(sender_id.eq.${friendUserId},receiver_id.eq.${uid})`)
      .order('created_at', { ascending: true })
      .limit(100);
    fState.chatMessages = data || [];
    try { await sb.rpc('mark_friend_dms_read', { p_friend_user_id: friendUserId }); } catch {}
    const fr = fState.bundle.friends.find((x) => x.user_id === friendUserId);
    if (fr) fr.unread_count = 0;
    _updateFriendsBadgesInDom();
    _renderFriendsModalBody();
  }

  function _renderFriendChatHtml() {
    const fr = fState.activeChatFriend;
    const uid = state.session?.user?.id;
    const msgs = fState.chatMessages || [];
    const pres = fState.presenceMap[fr.user_id];
    return `
      <div style="display:flex;flex-direction:column;gap:9px;">
        <div class="flex-between gap-8" style="padding-bottom:8px;border-bottom:1px solid var(--border-subtle);">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="backToFriendsList()">&larr;</button>
            <div style="cursor:pointer;" onclick="viewFriendProfile('${escJs(fr.user_id)}')">
              ${_avatarHtml(fr.avatar_url, 36, fr.user_id, fr.full_name)}
            </div>
            <div style="min-width:0;cursor:pointer;" onclick="viewFriendProfile('${escJs(fr.user_id)}')">
              <div class="font-bold" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(fr.full_name)} <span style="font-size:10px;color:var(--text-muted);">#${fr.display_id}</span></div>
              <div style="font-size:10px;color:${pres ? '#6ee7b7' : 'var(--text-muted)'};">${pres?.status === 'in_ludo' ? '🎲 Playing Ludo' : pres ? '🟢 Online' : 'Tap to view profile'}</div>
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <button type="button" class="btn-ghost" style="padding:5px 8px;font-size:11px;" onclick="openShareMatchPicker('dm','${escJs(fr.user_id)}')" title="Share BGMI/FF Match">🎮</button>
            <button type="button" class="btn-primary" style="padding:5px 9px;font-size:11px;" onclick="onFriendPlusInviteClick('${escJs(fr.user_id)}')">+ Lobby</button>
          </div>
        </div>

        <div id="friendChatScroll" class="sz-wa-bg" style="height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:10px;">
          ${msgs.length === 0
            ? `<div class="text-xs text-muted" style="text-align:center;margin:auto;background:rgba(0,0,0,0.45);padding:8px 14px;border-radius:10px;">Say hi to ${esc(fr.full_name)} or tap + Lobby!</div>`
            : msgs.map((m) => {
                const mine = m.sender_id === uid;
                const timeStr = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return `
                  <div class="sz-wa-bubble ${mine ? 'me' : 'them'}">
                    ${m.message ? `<div style="font-size:12.5px;line-height:1.4;white-space:pre-wrap;word-break:break-word;color:#f8fafc;">${esc(m.message)}</div>` : ''}
                    ${m.invite_room_code ? `<button type="button" class="btn-primary" style="margin-top:6px;padding:7px 11px;font-size:11.5px;width:100%;" onclick="joinLudoInviteFromChat('${escJs(m.invite_room_code)}')">🎲 Join Ludo Room ${esc(m.invite_room_code)}</button>` : ''}
                    ${m.tour_id ? `<button type="button" class="btn-purple" style="margin-top:6px;padding:7px 11px;font-size:11.5px;width:100%;" onclick="openSharedMatchFromChat('${escJs(m.tour_id)}')">🎮 Open Shared Match</button>` : ''}
                    <div style="font-size:9px;color:rgba(255,255,255,0.62);margin-top:3px;text-align:right;">
                      ${esc(timeStr)} ${mine ? `<span style="color:${m.is_read ? '#38bdf8' : 'rgba(255,255,255,0.55)'};font-weight:900;">✓✓</span>` : ''}
                    </div>
                  </div>`;
              }).join('')}
        </div>

        <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:1px;">
          ${['Aaja Lobby 🎲', 'Ready?', 'Voice pe aa 🎙️', 'GG 🔥'].map((q) => `
            <button type="button" onclick="sendQuickFriendDm('${escJs(q)}')" style="padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:700;white-space:nowrap;flex-shrink:0;background:var(--bg-app);border:1px solid var(--border-subtle);color:var(--text-secondary);">${esc(q)}</button>
          `).join('')}
        </div>

        <div style="display:flex;gap:8px;">
          <input id="friendDmInput" class="form-input" style="border-radius:999px;padding:9px 14px;" placeholder="Message ${esc(fr.full_name)}..." maxlength="500" onkeydown="if(event.key==='Enter') sendActiveFriendDm()" />
          <button type="button" class="btn-primary" style="padding:0 16px;border-radius:999px;flex-shrink:0;" onclick="sendActiveFriendDm()">Send</button>
        </div>
      </div>
    `;
  }

  window.sendQuickFriendDm = async function (text) {
    const fr = fState.activeChatFriend;
    if (!fr) return;
    try {
      await sb.rpc('send_friend_dm_v2', { p_friend_user_id: fr.user_id, p_message: text, p_invite_room_code: '', p_tour_id: null });
      await _loadFriendMessages(fr.user_id);
    } catch {}
  };

  window.sendActiveFriendDm = async function () {
    const fr = fState.activeChatFriend;
    const inp = document.getElementById('friendDmInput');
    if (!fr || !inp) return;
    const msg = inp.value.trim();
    if (!msg) return;
    inp.value = '';
    try {
      const { error } = await sb.rpc('send_friend_dm_v2', { p_friend_user_id: fr.user_id, p_message: msg, p_invite_room_code: '', p_tour_id: null });
      if (error) throw error;
      await _loadFriendMessages(fr.user_id);
    } catch (err) {
      showToast(err.message || 'Could not send message.', 'error');
    }
  };

  window.inviteFriendToNewLudo = window.onFriendPlusInviteClick;

  window.joinLudoInviteFromChat = async function (roomCode) {
    closeModal();
    if (window.joinLudoWithCode) await window.joinLudoWithCode(roomCode);
  };
})();
