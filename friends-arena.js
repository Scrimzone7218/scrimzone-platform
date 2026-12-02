// ============================================================================
// SCRIMZONE FRIENDS SYSTEM — PLAYER ID-ONLY ADD, PROFILES & REAL-TIME CHAT
// ============================================================================
(function () {
  const fState = {
    bundle: { friends: [], incoming: [], outgoing: [] },
    searchResult: null,
    searchQuery: '',
    searching: false,
    activeChatFriend: null,
    chatMessages: [],
    chatChannel: null,
    globalChannel: null,
    modalMode: 'list', // 'list' | 'profile' | 'chat'
    activeProfileData: null,
  };

  function _cleanId(raw) {
    const digits = String(raw || '').replace(/[^0-9]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function _avatarHtml(url, size = 40) {
    if (url) {
      return `<img src="${esc(url)}" alt="Avatar" style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.3)}px;object-fit:cover;border:1.5px solid rgba(255,255,255,0.2);flex-shrink:0;" />`;
    }
    return `<div style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.3)}px;background:linear-gradient(135deg,var(--orange-start),var(--purple-start));display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;">${SVG.user}</div>`;
  }

  window.getFriendsBadgeCount = function () {
    const inc = (fState.bundle?.incoming || []).length;
    const unread = (fState.bundle?.friends || []).reduce((s, f) => s + (Number(f.unread_count) || 0), 0);
    return inc + unread;
  };

  window.getAcceptedFriendsList = function () {
    return fState.bundle?.friends || [];
  };

  window.refreshFriendsBundle = async function (silent = true) {
    if (!state.session?.user?.id) {
      fState.bundle = { friends: [], incoming: [], outgoing: [] };
      return fState.bundle;
    }
    try {
      const { data, error } = await sb.rpc('get_my_friends_bundle');
      if (error) throw error;
      fState.bundle = {
        friends: Array.isArray(data?.friends) ? data.friends : [],
        incoming: Array.isArray(data?.incoming) ? data.incoming : [],
        outgoing: Array.isArray(data?.outgoing) ? data.outgoing : [],
      };
      _updateFriendsBadgesInDom();
      if (!silent && document.getElementById('friendsModalRoot')) {
        _renderFriendsModalBody();
      }
      return fState.bundle;
    } catch (err) {
      if (!silent) showToast(err.message || 'Could not load friends.', 'error');
      return fState.bundle;
    }
  };

  function _updateFriendsBadgesInDom() {
    const cnt = window.getFriendsBadgeCount();
    document.querySelectorAll('[data-friends-badge]').forEach((el) => {
      el.textContent = cnt > 9 ? '9+' : String(cnt);
      el.style.display = cnt > 0 ? 'inline-flex' : 'none';
    });
  }

  window.setupFriendsRealtime = function () {
    if (!state.session?.user?.id || fState.globalChannel) return;
    const uid = state.session.user.id;
    fState.globalChannel = sb
      .channel(`sz-friends-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => {
        window.refreshFriendsBundle(false);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_messages', filter: `receiver_id=eq.${uid}` }, (payload) => {
        window.refreshFriendsBundle(false);
        if (fState.modalMode === 'chat' && fState.activeChatFriend && payload?.new?.sender_id === fState.activeChatFriend.user_id) {
          _loadFriendMessages(fState.activeChatFriend.user_id);
        } else {
          showToast('New message from a friend!', 'info');
        }
      })
      .subscribe();
  };

  window.teardownFriendsChat = function () {
    if (fState.chatChannel) {
      try { sb.removeChannel(fState.chatChannel); } catch {}
      fState.chatChannel = null;
    }
    fState.modalMode = 'list';
    fState.activeChatFriend = null;
    fState.activeProfileData = null;
  };

  window.openFriendsModal = async function (initialFriend = null) {
    if (!requireLogin('access Friends & Chat')) return;
    fState.modalMode = initialFriend ? 'chat' : 'list';
    fState.activeChatFriend = initialFriend || null;
    fState.searchResult = null;
    openModal('Friends & Chat', `<div id="friendsModalRoot"><div class="skel-box" style="height:140px;"></div></div>`);
    await window.refreshFriendsBundle(true);
    if (initialFriend) {
      await _openFriendChatView(initialFriend);
    } else {
      _renderFriendsModalBody();
    }
  };

  function _renderFriendsModalBody() {
    const root = document.getElementById('friendsModalRoot');
    if (!root) return;
    if (fState.modalMode === 'profile' && fState.activeProfileData) {
      root.innerHTML = _renderFriendProfileHtml(fState.activeProfileData);
      return;
    }
    if (fState.modalMode === 'chat' && fState.activeChatFriend) {
      root.innerHTML = _renderFriendChatHtml();
      const box = document.getElementById('friendChatScroll');
      if (box) box.scrollTop = box.scrollHeight;
      return;
    }

    const myId = getEntityNumId(state.profile);
    const { friends, incoming, outgoing } = fState.bundle;
    const sr = fState.searchResult;

    let searchCardHtml = '';
    if (sr) {
      if (!sr.found) {
        searchCardHtml = `<div class="card text-xs text-muted" style="text-align:center;padding:12px;">No player found with ID #${esc(fState.searchQuery)}. Double-check the numeric Player ID.</div>`;
      } else if (sr.is_self) {
        searchCardHtml = `<div class="card text-xs text-gold" style="text-align:center;padding:12px;">That's your own Player ID (#${sr.display_id})! Share it with friends so they can add you.</div>`;
      } else {
        let actionBtn = '';
        if (sr.friendship_status === 'accepted') {
          actionBtn = `
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn-ghost" style="padding:6px 10px;font-size:11px;" onclick="viewFriendProfile('${escJs(sr.id)}')">Profile</button>
              <button type="button" class="btn-purple" style="padding:6px 10px;font-size:11px;" onclick="openFriendChatById('${escJs(sr.id)}')">Chat</button>
            </div>`;
        } else if (sr.friendship_status === 'pending_sent') {
          actionBtn = `<span class="game-tag" style="background:rgba(251,191,36,0.18);color:#fde047;">Request Sent</span>`;
        } else if (sr.friendship_status === 'pending_received') {
          actionBtn = `<button type="button" class="btn-primary" style="padding:6px 12px;font-size:11px;" onclick="respondFriendReq('${escJs(sr.friendship_id)}','accept')">Accept</button>`;
        } else {
          actionBtn = `<button type="button" class="btn-primary" style="padding:6px 12px;font-size:11px;" onclick="sendFriendRequestById(${Number(sr.display_id)})">+ Add Friend</button>`;
        }

        searchCardHtml = `
          <div class="card" style="background:rgba(109,40,217,0.14);border-color:rgba(167,139,250,0.4);padding:11px;">
            <div class="flex-between gap-10">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                ${_avatarHtml(sr.avatar_url, 42)}
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span class="font-bold" style="font-size:13px;">${esc(sr.full_name)}</span>
                    <span class="match-id-pill">ID #${sr.display_id}</span>
                  </div>
                  <div class="text-xs text-muted mt-6">${sr.in_game_name ? `IGN: ${esc(sr.in_game_name)} • ` : ''}${sr.wins_count || 0} Wins • ${sr.matches_played || 0} Matches</div>
                </div>
              </div>
              ${actionBtn}
            </div>
          </div>`;
      }
    }

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card" style="background:var(--bg-app);padding:11px 12px;">
          <div class="flex-between gap-8">
            <span class="text-xs text-muted">Your Player ID (share to add):</span>
            <button type="button" class="match-id-pill" onclick="copyText('${esc(String(myId))}', 'Player ID #${esc(String(myId))} copied!')">ID #${esc(String(myId))} • Copy</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:9px;">
            <input id="friendIdSearchInput" class="form-input" inputmode="numeric" value="${esc(fState.searchQuery)}" placeholder="Enter Friend Player ID (e.g. 13)" onkeydown="if(event.key==='Enter') searchPlayerById()" />
            <button type="button" class="btn-primary" style="padding:0 14px;flex-shrink:0;" onclick="searchPlayerById()" ${fState.searching ? 'disabled' : ''}>${fState.searching ? '...' : 'Find'}</button>
          </div>
          <div class="text-xs text-muted mt-6" style="font-size:10.5px;">Friends can only be added using their exact numeric Player ID.</div>
        </div>

        ${searchCardHtml}

        ${incoming.length > 0 ? `
          <div>
            <div class="text-xs font-bold text-gold" style="margin-bottom:6px;">INCOMING REQUESTS (${incoming.length})</div>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${incoming.map((r) => `
                <div class="card flex-between gap-8" style="padding:10px;">
                  <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                    ${_avatarHtml(r.avatar_url, 36)}
                    <div style="min-width:0;">
                      <div class="font-bold" style="font-size:12.5px;">${esc(r.full_name)} <span class="match-id-pill">ID #${r.display_id}</span></div>
                      <div class="text-xs text-muted">${r.in_game_name ? `IGN: ${esc(r.in_game_name)}` : 'Wants to connect'}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-shrink:0;">
                    <button type="button" class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="respondFriendReq('${escJs(r.friendship_id)}','accept')">Accept</button>
                    <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="respondFriendReq('${escJs(r.friendship_id)}','reject')">✕</button>
                  </div>
                </div>`).join('')}
            </div>
          </div>` : ''}

        <div>
          <div class="flex-between" style="margin-bottom:6px;">
            <span class="text-xs font-bold text-muted">MY FRIENDS (${friends.length})</span>
            ${outgoing.length > 0 ? `<span class="text-xs text-muted">${outgoing.length} pending sent</span>` : ''}
          </div>
          ${friends.length === 0
            ? `<div class="card text-xs text-muted" style="text-align:center;padding:22px;">No friends yet. Enter a friend's Player ID above to send a request!</div>`
            : `<div style="display:flex;flex-direction:column;gap:8px;">
                ${friends.map((fr) => `
                  <div class="card" style="padding:10px 11px;">
                    <div class="flex-between gap-8">
                      <div style="display:flex;align-items:center;gap:9px;min-width:0;cursor:pointer;" onclick="viewFriendProfile('${escJs(fr.user_id)}')">
                        ${_avatarHtml(fr.avatar_url, 38)}
                        <div style="min-width:0;">
                          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                            <span class="font-bold" style="font-size:13px;">${esc(fr.full_name)}</span>
                            <span class="match-id-pill">ID #${fr.display_id}</span>
                          </div>
                          <div class="text-xs text-muted">${fr.ludo_wins || 0} Ludo Wins • ${fr.total_winnings || 0} C Won</div>
                        </div>
                      </div>
                      <div style="display:flex;gap:5px;flex-shrink:0;">
                        <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="viewFriendProfile('${escJs(fr.user_id)}')">Profile</button>
                        <button type="button" class="btn-purple" style="padding:5px 10px;font-size:11px;position:relative;" onclick="openFriendChatById('${escJs(fr.user_id)}')">
                          Chat${Number(fr.unread_count) > 0 ? ` (${fr.unread_count})` : ''}
                        </button>
                      </div>
                    </div>
                  </div>`).join('')}
              </div>`}
        </div>

        ${outgoing.length > 0 ? `
          <div>
            <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">SENT REQUESTS (${outgoing.length})</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${outgoing.map((r) => `
                <div class="card flex-between gap-8" style="padding:8px 10px;opacity:0.85;">
                  <div class="text-xs"><strong>${esc(r.full_name)}</strong> <span class="match-id-pill">ID #${r.display_id}</span></div>
                  <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" onclick="respondFriendReq('${escJs(r.friendship_id)}','cancel')">Cancel</button>
                </div>`).join('')}
            </div>
          </div>` : ''}
      </div>
    `;
  }

  window.searchPlayerById = async function () {
    const inp = document.getElementById('friendIdSearchInput');
    const raw = (inp ? inp.value : fState.searchQuery).trim();
    const numId = _cleanId(raw);
    if (!numId) return showToast('Enter a valid numeric Player ID (e.g. 13).', 'error');
    fState.searchQuery = String(numId);
    fState.searching = true;
    _renderFriendsModalBody();
    try {
      const { data, error } = await sb.rpc('find_player_by_display_id', { p_display_id: numId });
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

  window.respondFriendReq = async function (friendshipId, action) {
    try {
      const { error } = await sb.rpc('respond_friend_request', { p_friendship_id: friendshipId, p_action: action });
      if (error) throw error;
      showToast(action === 'accept' ? 'Friend added!' : 'Updated.', 'success');
      await window.refreshFriendsBundle(true);
      if (fState.searchQuery) {
        const { data } = await sb.rpc('find_player_by_display_id', { p_display_id: Number(fState.searchQuery) });
        if (data) fState.searchResult = data;
      }
      _renderFriendsModalBody();
    } catch (err) {
      showToast(err.message || 'Action failed.', 'error');
    }
  };

  window.backToFriendsList = function () {
    if (fState.chatChannel) {
      try { sb.removeChannel(fState.chatChannel); } catch {}
      fState.chatChannel = null;
    }
    fState.modalMode = 'list';
    fState.activeChatFriend = null;
    fState.activeProfileData = null;
    _renderFriendsModalBody();
  };

  window.viewFriendProfile = async function (friendUserId) {
    if (!document.getElementById('friendsModalRoot')) {
      openModal('Player Profile', `<div id="friendsModalRoot"><div class="skel-box" style="height:140px;"></div></div>`);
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
    return `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <button type="button" class="btn-ghost" style="align-self:flex-start;padding:5px 10px;font-size:11px;" onclick="backToFriendsList()">&larr; Back to Friends</button>

        <div class="card" style="background:linear-gradient(135deg,#272736,#1e1e2a);display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;align-items:center;gap:12px;">
            ${_avatarHtml(p.avatar_url, 54)}
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:16px;font-weight:900;">${esc(p.full_name)}</span>
                <span class="match-id-pill">ID #${p.display_id}</span>
              </div>
              <div class="text-xs text-muted mt-6">${p.in_game_name ? `In-Game Name: ${esc(p.in_game_name)}` : 'ScrimZone Player'}</div>
              <div class="text-xs text-muted" style="font-size:10px;margin-top:2px;">Joined ${formatDateTime(p.created_at)}</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;background:rgba(18,18,24,0.6);border:1px solid var(--border-subtle);border-radius:12px;padding:9px 6px;text-align:center;">
            <div><div class="font-black" style="font-size:14px;">${Number(p.br_matches || 0) + Number(p.ludo_matches || 0)}</div><div style="font-size:9.5px;color:var(--text-secondary);">Matches</div></div>
            <div><div class="font-black text-gold" style="font-size:14px;">${Number(p.br_wins || 0) + Number(p.ludo_wins || 0)}</div><div style="font-size:9.5px;color:var(--text-secondary);">Wins</div></div>
            <div><div class="font-black" style="font-size:14px;color:#6ee7b7;">${p.ludo_wins || 0}</div><div style="font-size:9.5px;color:var(--text-secondary);">Ludo Wins</div></div>
            <div><div class="font-black text-green" style="font-size:14px;">${p.total_winnings || 0} C</div><div style="font-size:9.5px;color:var(--text-secondary);">Won</div></div>
          </div>

          ${p.is_friend ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="btn-purple" onclick="openFriendChatById('${escJs(p.id)}')">💬 Chat Now</button>
              <button type="button" class="btn-primary" onclick="inviteFriendToNewLudo('${escJs(p.id)}')">🎲 Challenge Ludo</button>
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

        ${fr ? `
          <button type="button" class="btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.35);" onclick="if(confirm('Remove ${escJs(p.full_name)} from friends?')) respondFriendReq('${escJs(fr.friendship_id)}','remove').then(backToFriendsList)">Remove Friend</button>
        ` : ''}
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
    if (fState.chatChannel) {
      try { sb.removeChannel(fState.chatChannel); } catch {}
    }
    const uid = state.session?.user?.id;
    fState.chatChannel = sb
      .channel(`sz-dm-${uid}-${friendObj.user_id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_messages' }, (payload) => {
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
      .limit(80);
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
    return `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div class="flex-between gap-8" style="padding-bottom:8px;border-bottom:1px solid var(--border-subtle);">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="backToFriendsList()">&larr;</button>
            ${_avatarHtml(fr.avatar_url, 32)}
            <div style="min-width:0;cursor:pointer;" onclick="viewFriendProfile('${escJs(fr.user_id)}')">
              <div class="font-bold" style="font-size:13px;">${esc(fr.full_name)} <span class="match-id-pill">ID #${fr.display_id}</span></div>
              <div class="text-xs text-muted" style="font-size:10px;">Tap name to view profile</div>
            </div>
          </div>
          <button type="button" class="btn-primary" style="padding:6px 10px;font-size:11px;flex-shrink:0;" onclick="inviteFriendToNewLudo('${escJs(fr.user_id)}')">🎲 Invite Ludo</button>
        </div>

        <div id="friendChatScroll" style="height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:8px;background:var(--bg-app);border:1px solid var(--border-subtle);border-radius:12px;">
          ${msgs.length === 0
            ? `<div class="text-xs text-muted" style="text-align:center;margin:auto;">Say hi to ${esc(fr.full_name)} or send a Ludo challenge!</div>`
            : msgs.map((m) => {
                const mine = m.sender_id === uid;
                return `
                  <div style="align-self:${mine ? 'flex-end' : 'flex-start'};max-width:82%;background:${mine ? 'linear-gradient(135deg,#6d28d9,#4c1d95)' : '#232333'};border:1px solid ${mine ? 'rgba(167,139,250,0.4)' : 'var(--border-subtle)'};padding:8px 10px;border-radius:12px;">
                    ${m.message ? `<div style="font-size:12px;line-height:1.4;white-space:pre-wrap;word-break:break-word;">${esc(m.message)}</div>` : ''}
                    ${m.invite_room_code ? `
                      <button type="button" class="btn-primary" style="margin-top:6px;padding:6px 10px;font-size:11px;width:100%;" onclick="joinLudoInviteFromChat('${escJs(m.invite_room_code)}')">🎲 Join Ludo Room ${esc(m.invite_room_code)}</button>
                    ` : ''}
                    <div style="font-size:9px;color:rgba(255,255,255,0.55);margin-top:3px;text-align:right;">${formatDateTime(m.created_at)}</div>
                  </div>`;
              }).join('')}
        </div>

        <div style="display:flex;gap:8px;">
          <input id="friendDmInput" class="form-input" placeholder="Message ${esc(fr.full_name)}..." maxlength="500" onkeydown="if(event.key==='Enter') sendActiveFriendDm()" />
          <button type="button" class="btn-primary" style="padding:0 14px;flex-shrink:0;" onclick="sendActiveFriendDm()">Send</button>
        </div>
      </div>
    `;
  }

  window.sendActiveFriendDm = async function () {
    const fr = fState.activeChatFriend;
    const inp = document.getElementById('friendDmInput');
    if (!fr || !inp) return;
    const msg = inp.value.trim();
    if (!msg) return;
    inp.value = '';
    try {
      const { error } = await sb.rpc('send_friend_dm', { p_friend_user_id: fr.user_id, p_message: msg, p_invite_room_code: '' });
      if (error) throw error;
      await _loadFriendMessages(fr.user_id);
    } catch (err) {
      showToast(err.message || 'Could not send message.', 'error');
    }
  };

  window.inviteFriendToNewLudo = async function (friendUserId) {
    try {
      const { data, error } = await sb.rpc('create_friend_ludo_room', {
        p_max_players: 2,
        p_match_type: 'free',
        p_entry_fee: 0,
        p_title: '1v1 Friends Ludo',
      });
      if (error) throw error;
      await sb.rpc('send_friend_dm', {
        p_friend_user_id: friendUserId,
        p_message: `🎲 Let's play 1v1 Automated Ludo! Join Room ${data.room_code}`,
        p_invite_room_code: data.room_code,
      });
      closeModal();
      showToast(`Invited! Opening Ludo Room ${data.room_code}...`, 'success');
      if (window.openLudoRoomById) await window.openLudoRoomById(data.room_id);
    } catch (err) {
      showToast(err.message || 'Could not create Ludo invite.', 'error');
    }
  };

  window.joinLudoInviteFromChat = async function (roomCode) {
    closeModal();
    if (window.joinLudoWithCode) {
      await window.joinLudoWithCode(roomCode);
    }
  };
})();
