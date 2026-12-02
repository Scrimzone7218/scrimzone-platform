// ============================================================================
// SCRIMZONE AUTOMATED LUDO ARENA + MULTI-TABLE FRIENDS + WEBRTC VOICE CHAT
// ============================================================================
(function () {
  const TRACK_52 = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    [0, 7], [0, 8],
    [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
    [7, 14], [8, 14],
    [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    [14, 7], [14, 6],
    [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    [7, 0], [6, 0],
  ];
  const COLOR_OFFSETS = [0, 13, 26, 39];
  const SAFE_GLOBALS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const STAR_GLOBALS = new Set([8, 21, 34, 47]);
  const COLOR_META = [
    { name: 'Red', hex: '#ef4444', light: 'rgba(239,68,68,0.2)', dark: '#991b1b' },
    { name: 'Green', hex: '#10b981', light: 'rgba(16,185,129,0.2)', dark: '#065f46' },
    { name: 'Yellow', hex: '#f59e0b', light: 'rgba(245,158,11,0.22)', dark: '#92400e' },
    { name: 'Blue', hex: '#3b82f6', light: 'rgba(59,130,246,0.2)', dark: '#1e40af' },
  ];
  const HOME_STRETCH = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  ];
  const HOME_FINISH_POS = [
    [7, 6.15],
    [6.15, 7],
    [7, 7.85],
    [7.85, 7],
  ];
  const YARD_SLOTS = [
    [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
    [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
    [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
    [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
  ];

  const lState = {
    card: null,
    lobbyTab: 'public', // 'public' | 'friends'
    pubType: 'free', // 'free' | 'paid'
    pubFee: 10,
    pubPlayers: 2,
    frPlayers: 12,
    frType: 'free',
    frFee: 10,
    publicRooms: [],
    activeRoom: null,
    tables: [],
    players: [],
    messages: [],
    activeTableId: null,
    chatOpen: false,
    rolling: false,
    moving: false,
    botPending: false,
    roomChannel: null,
    tickTimer: null,
    // WebRTC Voice state
    voiceActive: false,
    voiceMuted: false,
    voiceDeafened: false,
    voiceChannel: null,
    localStream: null,
    peers: {}, // peerUserId -> { pc, audioEl, mutedByMe, name }
    voicePeersOnline: new Set(),
  };

  function _getTokenRowCol(colorIdx, relPos, slotIdx) {
    if (relPos < 0) return YARD_SLOTS[colorIdx][slotIdx];
    if (relPos >= 0 && relPos <= 50) {
      const g = (COLOR_OFFSETS[colorIdx] + relPos) % 52;
      return TRACK_52[g];
    }
    if (relPos >= 51 && relPos <= 55) {
      return HOME_STRETCH[colorIdx][relPos - 51];
    }
    return HOME_FINISH_POS[colorIdx];
  }

  function _isTokenLegal(pos, dice) {
    if (dice == null) return false;
    if (pos === -1) return dice === 6;
    return pos >= 0 && pos + dice <= 56;
  }

  window.getLudoLiveCount = async function () {
    try {
      const { count } = await sb
        .from('ludo_rooms')
        .select('id', { count: 'exact', head: true })
        .in('status', ['waiting', 'playing']);
      return count || 0;
    } catch {
      return 0;
    }
  };

  window.teardownLudoArena = function () {
    clearInterval(lState.tickTimer);
    lState.tickTimer = null;
    if (lState.roomChannel) {
      try { sb.removeChannel(lState.roomChannel); } catch {}
      lState.roomChannel = null;
    }
    _leaveVoiceChat(true);
    lState.activeRoom = null;
    lState.tables = [];
    lState.players = [];
    lState.messages = [];
    lState.activeTableId = null;
  };

  window.openLudoArena = async function (card, silentRefresh = false) {
    lState.card = card || lState.card;
    if (!silentRefresh) {
      openOverlay(card?.name || 'LUDO ARENA', `<div id="ludoArenaRoot"><div class="skel-box" style="height:180px;"></div></div>`);
    }
    if (!state.session?.user?.id) {
      const root = document.getElementById('ludoArenaRoot');
      if (root) {
        root.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <div style="font-size:34px;">🎲</div>
            <div style="font-size:16px;font-weight:900;margin-top:6px;">Automated Ludo Arena</div>
            <p class="text-xs text-muted mt-6">Sign in with Google to play Free &amp; Paid Ludo matches, challenge 2–12 friends, and chat live on Voice!</p>
            <button type="button" class="btn-primary mt-14" onclick="openAuthModal('login','Sign in to play Automated Ludo')">Sign In / Play Ludo</button>
          </div>`;
      }
      return;
    }

    if (window.refreshFriendsBundle) await window.refreshFriendsBundle(true);

    // Check if player already has an active room to resume
    const uid = state.session.user.id;
    const { data: myActive } = await sb
      .from('ludo_players')
      .select('room_id, ludo_rooms!inner(id, status)')
      .eq('user_id', uid)
      .gte('round_no', 1)
      .in('ludo_rooms.status', ['waiting', 'playing'])
      .order('joined_at', { ascending: false })
      .limit(1);

    if (myActive && myActive.length > 0 && myActive[0].room_id) {
      await window.openLudoRoomById(myActive[0].room_id);
      return;
    }

    await _loadPublicWaitingRooms();
    _renderLudoLobby();
  };

  async function _loadPublicWaitingRooms() {
    try { await sb.rpc('sync_ludo_lobby'); } catch {}
    const { data } = await sb
      .from('ludo_rooms')
      .select('*, ludo_players(id, display_name, user_id, round_no)')
      .eq('visibility', 'public')
      .in('status', ['waiting', 'playing'])
      .order('created_at', { ascending: false })
      .limit(12);
    lState.publicRooms = (data || []).map((r) => ({
      ...r,
      active_players: (r.ludo_players || []).filter((p) => Number(p.round_no) >= 1),
    }));
  }

  function _renderLudoLobby() {
    const root = document.getElementById('ludoArenaRoot');
    if (!root) return;
    const bal = getTotalCoins();
    const isPub = lState.lobbyTab === 'public';
    const frCount = (window.getAcceptedFriendsList ? window.getAcceptedFriendsList() : []).length;
    const badgeCnt = window.getFriendsBadgeCount ? window.getFriendsBadgeCount() : 0;

    const estPubPrize = lState.pubType === 'free' ? 0 : Math.floor(lState.pubFee * lState.pubPlayers * 0.9);
    const estFrPrize = lState.frType === 'free' ? 0 : Math.floor(lState.frFee * lState.frPlayers * 0.9);

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card" style="background:linear-gradient(135deg,#064e3b,#312e81);border-color:rgba(16,185,129,0.35);">
          <div class="flex-between gap-8">
            <div>
              <span class="game-tag" style="background:rgba(16,185,129,0.22);color:#6ee7b7;">AUTO RESULT • VOICE CHAT</span>
              <div style="font-size:16px;font-weight:900;margin-top:6px;">🎲 Automated Ludo Arena</div>
              <div class="text-xs" style="color:rgba(255,255,255,0.82);margin-top:2px;">Instant dice, auto-payouts, text &amp; live voice chat</div>
            </div>
            <div style="text-align:right;">
              <div class="text-xs" style="color:#a7f3d0;">Balance</div>
              <div class="font-black text-gold" style="font-size:15px;">${bal} C</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button type="button" class="btn-ghost" style="flex:1;padding:7px 10px;font-size:11.5px;background:rgba(0,0,0,0.28);position:relative;" onclick="openFriendsModal()">
              👥 Friends (${frCount}) ${badgeCnt > 0 ? `<span style="background:#ef4444;color:#fff;border-radius:999px;padding:1px 6px;font-size:9.5px;margin-left:4px;">${badgeCnt}</span>` : ''}
            </button>
            <button type="button" class="btn-ghost" style="padding:7px 10px;font-size:11.5px;background:rgba(0,0,0,0.28);" onclick="_refreshPublicLudoLobby()">↻ Refresh</button>
          </div>
        </div>

        <div class="seg-tabs">
          <button type="button" class="seg-btn ${isPub ? 'active' : ''}" onclick="setLudoLobbyTab('public')">🌍 Public Tables</button>
          <button type="button" class="seg-btn ${!isPub ? 'active' : ''}" onclick="setLudoLobbyTab('friends')">👥 Play with Friends</button>
        </div>

        ${isPub ? `
          <div class="card" style="display:flex;flex-direction:column;gap:12px;">
            <div class="flex-between">
              <span class="font-bold" style="font-size:13.5px;">Choose Match Table</span>
              <span class="text-xs text-muted">${lState.pubType === 'free' ? 'Free Practice & Leaderboard' : `Winner gets ~${estPubPrize} C`}</span>
            </div>

            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.pubType === 'free' ? 'active' : ''}" onclick="setLudoPubOpt('pubType','free')">🆓 Free Matches</button>
              <button type="button" class="seg-btn ${lState.pubType === 'paid' ? 'active' : ''}" onclick="setLudoPubOpt('pubType','paid')">💰 Paid Matches</button>
            </div>

            <div>
              <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">PLAYERS PER TABLE</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                ${[2, 4].map((n) => `
                  <button type="button" onclick="setLudoPubOpt('pubPlayers',${n})" style="
                    padding:9px;border-radius:10px;font-weight:800;font-size:12px;
                    background:${lState.pubPlayers === n ? 'rgba(249,115,22,0.2)' : 'var(--bg-app)'};
                    border:1.5px solid ${lState.pubPlayers === n ? 'var(--orange-start)' : 'var(--border-subtle)'};
                    color:${lState.pubPlayers === n ? '#fff' : 'var(--text-secondary)'};
                  ">${n === 2 ? '1v1 (2 Players)' : '4 Players'}</button>`).join('')}
              </div>
            </div>

            ${lState.pubType === 'paid' ? `
              <div>
                <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">ENTRY FEE (LOW STAKES)</div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                  ${[10, 25, 50, 100].map((fee) => `
                    <button type="button" onclick="setLudoPubOpt('pubFee',${fee})" style="
                      padding:8px 4px;border-radius:10px;font-weight:900;font-size:12px;
                      background:${lState.pubFee === fee ? 'rgba(109,40,217,0.28)' : 'var(--bg-app)'};
                      border:1.5px solid ${lState.pubFee === fee ? '#a78bfa' : 'var(--border-subtle)'};
                      color:${lState.pubFee === fee ? '#fff' : 'var(--text-secondary)'};
                    ">${fee} C</button>`).join('')}
                </div>
              </div>
              <button type="button" class="btn-primary" onclick="startPublicLudoMatch(false)">
                🎲 Join ${lState.pubPlayers}P Paid Table (${lState.pubFee} C)
              </button>
              <div class="text-xs text-muted" style="text-align:center;">Real players only • Winner auto-credited to Winning Wallet</div>
            ` : `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button type="button" class="btn-purple" onclick="startPublicLudoMatch(false)">🌍 Find Human Match</button>
                <button type="button" class="btn-primary" onclick="startPublicLudoMatch(true)">🤖 Instant vs Bot</button>
              </div>
              <div class="text-xs text-muted" style="text-align:center;">100% Free • Wins count on Ludo Leaderboard!</div>
            `}
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:8px;">
            <div class="flex-between">
              <span class="text-xs font-bold text-muted">OPEN &amp; LIVE PUBLIC TABLES</span>
              <span class="text-xs text-muted">${lState.publicRooms.length}</span>
            </div>
            ${lState.publicRooms.length === 0
              ? `<div class="text-xs text-muted" style="text-align:center;padding:12px;">No waiting tables right now — create one above!</div>`
              : lState.publicRooms.map((r) => `
                  <div class="flex-between gap-8" style="background:var(--bg-app);padding:9px 10px;border-radius:10px;border:1px solid var(--border-subtle);">
                    <div>
                      <div class="font-bold" style="font-size:12.5px;">${esc(r.title)} <span class="match-id-pill">${esc(r.room_code)}</span></div>
                      <div class="text-xs text-muted mt-6">${r.active_players.length}/${r.max_players} Players • ${r.entry_fee === 0 ? 'FREE' : `${r.entry_fee} C`} • ${esc(r.status.toUpperCase())}</div>
                    </div>
                    ${r.status === 'waiting'
                      ? `<button type="button" class="btn-primary" style="padding:6px 11px;font-size:11px;" onclick="joinLudoWithCode('${escJs(r.room_code)}')">Join</button>`
                      : `<span class="game-tag" style="background:rgba(16,185,129,0.18);color:#6ee7b7;">LIVE</span>`}
                  </div>`).join('')}
          </div>
        ` : `
          <div class="card" style="display:flex;flex-direction:column;gap:12px;">
            <div class="font-bold" style="font-size:13.5px;">Join Friend's Ludo Room</div>
            <div style="display:flex;gap:8px;">
              <input id="ludoJoinCodeInput" class="form-input" style="text-transform:uppercase;letter-spacing:1.5px;font-weight:800;" placeholder="Enter Room Code (e.g. SZ4K9B)" maxlength="10" onkeydown="if(event.key==='Enter') joinLudoFromInput()" />
              <button type="button" class="btn-primary" style="padding:0 14px;flex-shrink:0;" onclick="joinLudoFromInput()">Join</button>
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px;">
            <div class="flex-between">
              <span class="font-bold" style="font-size:13.5px;">Create Friends Room</span>
              <span class="text-xs text-muted">Single Match • 2–12 Players</span>
            </div>

            <div>
              <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">MAX INVITE LIMIT (STARTS FOR WHOEVER JOINS!)</div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                ${[2, 4, 8, 12].map((n) => `
                  <button type="button" onclick="setLudoFrOpt('frPlayers',${n})" style="
                    padding:8px 4px;border-radius:10px;font-weight:800;font-size:11.5px;
                    background:${lState.frPlayers === n ? 'rgba(249,115,22,0.22)' : 'var(--bg-app)'};
                    border:1.5px solid ${lState.frPlayers === n ? 'var(--orange-start)' : 'var(--border-subtle)'};
                    color:${lState.frPlayers === n ? '#fff' : 'var(--text-secondary)'};
                  ">${n === 2 ? '1v1 (2)' : `Up to ${n}`}</button>`).join('')}
              </div>
              <div class="text-xs text-muted mt-6" style="line-height:1.4;">Invite any friends — whether <strong>2, 5, 8, or 12</strong> join, it starts automatically in <strong>one single match</strong> with 1, 2, 3, 4 rankings!</div>
            </div>

            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.frType === 'free' ? 'active' : ''}" onclick="setLudoFrOpt('frType','free')">🆓 Free Room</button>
              <button type="button" class="seg-btn ${lState.frType === 'paid' ? 'active' : ''}" onclick="setLudoFrOpt('frType','paid')">💰 Paid Room</button>
            </div>

            ${lState.frType === 'paid' ? `
              <div>
                <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">ENTRY FEE PER PLAYER (Est. Full Pot ~${estFrPrize} C)</div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                  ${[10, 25, 50, 100].map((fee) => `
                    <button type="button" onclick="setLudoFrOpt('frFee',${fee})" style="
                      padding:8px 4px;border-radius:10px;font-weight:900;font-size:12px;
                      background:${lState.frFee === fee ? 'rgba(109,40,217,0.28)' : 'var(--bg-app)'};
                      border:1.5px solid ${lState.frFee === fee ? '#a78bfa' : 'var(--border-subtle)'};
                      color:${lState.frFee === fee ? '#fff' : 'var(--text-secondary)'};
                    ">${fee} C</button>`).join('')}
                </div>
                <div class="text-xs text-muted mt-6">Auto-payout adapts to joined count • Auto-refund in 10 mins if unstarted</div>
              </div>` : ''}

            <button type="button" class="btn-primary" onclick="createFriendsLudoRoom()">
              🎲 Create Friends Room ${lState.frType === 'paid' ? `(${lState.frFee} C)` : '(FREE)'}
            </button>
          </div>
        `}
      </div>
    `;
  }

  window._refreshPublicLudoLobby = async function () {
    await _loadPublicWaitingRooms();
    _renderLudoLobby();
  };
  window.setLudoLobbyTab = function (t) { lState.lobbyTab = t; _renderLudoLobby(); };
  window.setLudoPubOpt = function (k, v) { lState[k] = v; _renderLudoLobby(); };
  window.setLudoFrOpt = function (k, v) { lState[k] = v; _renderLudoLobby(); };

  window.startPublicLudoMatch = async function (withBot) {
    if (!requireLogin('play Ludo')) return;
    try {
      const { data, error } = await sb.rpc('join_or_create_public_ludo', {
        p_match_type: lState.pubType,
        p_entry_fee: lState.pubType === 'paid' ? lState.pubFee : 0,
        p_max_players: lState.pubPlayers,
        p_with_bot: Boolean(withBot),
      });
      if (error) throw error;
      if (data?.resumed) showToast('Resuming your active Ludo match!', 'info');
      await syncAllData();
      await window.openLudoRoomById(data.room_id);
    } catch (err) {
      showToast(err.message || 'Could not start match.', 'error');
    }
  };

  window.createFriendsLudoRoom = async function () {
    if (!requireLogin('create a Ludo room')) return;
    try {
      const { data, error } = await sb.rpc('create_friend_ludo_room', {
        p_max_players: lState.frPlayers,
        p_match_type: lState.frType,
        p_entry_fee: lState.frType === 'paid' ? lState.frFee : 0,
        p_title: lState.frType === 'paid' ? `Friends Ludo (${lState.frFee} C)` : 'Friends Ludo (Free)',
      });
      if (error) throw error;
      await syncAllData();
      await window.openLudoRoomById(data.room_id);
    } catch (err) {
      showToast(err.message || 'Could not create room.', 'error');
    }
  };

  window.joinLudoFromInput = async function () {
    const inp = document.getElementById('ludoJoinCodeInput');
    const code = (inp ? inp.value : '').trim().toUpperCase();
    if (!code) return showToast('Enter a Room Code.', 'error');
    await window.joinLudoWithCode(code);
  };

  window.joinLudoWithCode = async function (roomCode) {
    if (!requireLogin('join Ludo room')) return;
    if (!document.getElementById('ludoArenaRoot')) {
      openOverlay('LUDO ARENA', `<div id="ludoArenaRoot"><div class="skel-box" style="height:180px;"></div></div>`);
    }
    try {
      const { data, error } = await sb.rpc('join_friend_ludo_room', { p_room_code: String(roomCode || '').trim().toUpperCase() });
      if (error) throw error;
      await syncAllData();
      await window.openLudoRoomById(data.room_id);
    } catch (err) {
      showToast(err.message || 'Could not join room.', 'error');
      await window.openLudoArena(lState.card, true);
    }
  };

  window.openLudoRoomById = async function (roomId) {
    if (!document.getElementById('ludoArenaRoot')) {
      openOverlay('LUDO ARENA', `<div id="ludoArenaRoot"><div class="skel-box" style="height:180px;"></div></div>`);
    }
    await _fetchRoomBundle(roomId);
    _subscribeRoomRealtime(roomId);
    _startTicker();
    _renderActiveRoom();
  };

  async function _fetchRoomBundle(roomId) {
    const [rRes, tRes, pRes, mRes] = await Promise.all([
      sb.from('ludo_rooms').select('*').eq('id', roomId).single(),
      sb.from('ludo_tables').select('*').eq('room_id', roomId).order('round_no').order('table_no'),
      sb.from('ludo_players').select('*').eq('room_id', roomId).gte('round_no', 1).order('round_no').order('seat_index').order('joined_at'),
      sb.from('ludo_messages').select('*').eq('room_id', roomId).order('created_at', { ascending: true }).limit(80),
    ]);
    if (rRes.error) return;
    lState.activeRoom = rRes.data;
    lState.tables = tRes.data || [];
    lState.players = pRes.data || [];
    lState.messages = mRes.data || [];

    const uid = state.session?.user?.id;
    const myHighest = [...lState.players]
      .filter((p) => p.user_id === uid && p.table_id)
      .sort((a, b) => (b.round_no || 1) - (a.round_no || 1))[0];

    if (myHighest && myHighest.table_id) {
      lState.activeTableId = myHighest.table_id;
    } else if (lState.tables.length > 0) {
      lState.activeTableId = lState.tables[lState.tables.length - 1].id;
    }
  }

  function _subscribeRoomRealtime(roomId) {
    if (lState.roomChannel) {
      try { sb.removeChannel(lState.roomChannel); } catch {}
    }
    lState.roomChannel = sb
      .channel(`sz-ludo-room-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_rooms', filter: `id=eq.${roomId}` }, () => _onRoomChange(roomId))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_tables', filter: `room_id=eq.${roomId}` }, () => _onRoomChange(roomId))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_players', filter: `room_id=eq.${roomId}` }, () => _onRoomChange(roomId))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ludo_messages', filter: `room_id=eq.${roomId}` }, () => _onRoomChange(roomId))
      .subscribe();
  }

  async function _onRoomChange(roomId) {
    if (!lState.activeRoom || lState.activeRoom.id !== roomId) return;
    const prevStatus = lState.activeRoom.status;
    await _fetchRoomBundle(roomId);
    if (prevStatus !== 'completed' && lState.activeRoom?.status === 'completed') {
      syncAllData();
    }
    _renderActiveRoom();
  }

  function _startTicker() {
    clearInterval(lState.tickTimer);
    lState.tickTimer = setInterval(async () => {
      const room = lState.activeRoom;
      if (!room) return;

      if (room.status === 'waiting') {
        const expEl = document.getElementById('ludoWaitExpiry');
        if (room.expires_at) {
          const leftMs = new Date(room.expires_at).getTime() - Date.now();
          const secs = Math.max(0, Math.ceil(leftMs / 1000));
          const mm = String(Math.floor(secs / 60)).padStart(2, '0');
          const ss = String(secs % 60).padStart(2, '0');
          if (expEl) expEl.textContent = `${mm}:${ss}`;
          if (leftMs <= -1000 && !lState.botPending) {
            lState.botPending = true;
            try {
              await sb.rpc('sync_ludo_lobby');
              await _fetchRoomBundle(room.id);
              if (lState.activeRoom?.status === 'cancelled') {
                showToast('Room expired — entry coins auto-refunded!', 'info');
                await syncAllData();
                await window.openLudoArena(lState.card, true);
              }
            } catch {} finally {
              lState.botPending = false;
            }
          }
        }
        return;
      }

      const tbl = lState.tables.find((t) => t.id === lState.activeTableId);
      if (!tbl || tbl.status !== 'playing') return;

      const cdEl = document.getElementById('ludoTurnTimer');
      const msLeft = tbl.turn_deadline_at ? (new Date(tbl.turn_deadline_at).getTime() - Date.now()) : 20000;
      const secs = Math.max(0, Math.ceil(msLeft / 1000));
      if (cdEl) cdEl.textContent = `${secs}s`;

      const curPlayer = lState.players.find((p) => p.table_id === tbl.id && p.seat_index === tbl.current_seat && !p.is_eliminated);
      if (!curPlayer || lState.botPending) return;

      const shouldAct = curPlayer.is_bot || msLeft <= -500;
      if (shouldAct) {
        lState.botPending = true;
        try {
          await sb.rpc('play_ludo_bot_or_timeout', { p_table_id: tbl.id });
          await _fetchRoomBundle(lState.activeRoom.id);
          _renderActiveRoom();
        } catch {} finally {
          lState.botPending = false;
        }
      }
    }, 900);
  }

  function _renderActiveRoom() {
    const root = document.getElementById('ludoArenaRoot');
    const room = lState.activeRoom;
    if (!root || !room) return;

    if (room.status === 'waiting') {
      _renderWaitingLobbyHtml(root, room);
      return;
    }

    _renderPlayingOrCompletedHtml(root, room);
  }

  function _renderVoiceBarHtml(roomId) {
    const peerIds = Object.keys(lState.peers);
    return `
      <div class="card" style="padding:9px 11px;background:rgba(15,23,42,0.85);border-color:${lState.voiceActive ? 'rgba(16,185,129,0.5)' : 'var(--border-subtle)'};">
        <div class="flex-between gap-8">
          <div style="display:flex;align-items:center;gap:7px;">
            <span style="font-size:15px;">${lState.voiceActive ? '🎙️' : '🔇'}</span>
            <div>
              <div class="font-bold" style="font-size:11.5px;">${lState.voiceActive ? 'Voice Chat Live' : 'Live Voice Chat'}</div>
              <div class="text-xs text-muted" style="font-size:10px;">${lState.voiceActive ? `${peerIds.length + 1} connected on voice` : 'Talk with random players or friends'}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            ${lState.voiceActive ? `
              <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;border-color:${lState.voiceMuted ? 'rgba(239,68,68,0.5)' : 'rgba(16,185,129,0.45)'};color:${lState.voiceMuted ? '#fca5a5' : '#6ee7b7'};" onclick="toggleLudoVoiceMute()">${lState.voiceMuted ? 'Mic Off' : 'Mic On'}</button>
              <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="toggleLudoVoiceDeafen()">${lState.voiceDeafened ? '🔇' : '🔊'}</button>
              <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11px;color:#fca5a5;" onclick="leaveLudoVoice()">Leave</button>
            ` : `
              <button type="button" class="btn-purple" style="padding:5px 11px;font-size:11px;" onclick="joinLudoVoice('${escJs(roomId)}')">🎙️ Join Voice</button>
            `}
          </div>
        </div>
        ${lState.voiceActive && peerIds.length > 0 ? `
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:7px;">
            ${peerIds.map((pid) => {
              const pObj = lState.peers[pid];
              return `<button type="button" onclick="togglePeerMute('${escJs(pid)}')" class="chip" style="cursor:pointer;border-color:${pObj.mutedByMe ? 'rgba(239,68,68,0.45)' : 'rgba(16,185,129,0.45)'};color:${pObj.mutedByMe ? '#fca5a5' : '#a7f3d0'};">${pObj.mutedByMe ? '🔇' : '🔊'} ${esc(pObj.name || 'Player')}</button>`;
            }).join('')}
          </div>` : ''}
      </div>
    `;
  }

  function _formatAdaptiveSplitLabel(n, totalPool) {
    if (totalPool <= 0 || n < 2) return '';
    const estNet = Math.floor(totalPool * 0.9);
    if (n <= 2) return `Winner #1: ~${estNet} C`;
    if (n <= 4) return `#1: ~${Math.floor(estNet * 0.72)} C • #2: ~${Math.floor(estNet * 0.28)} C`;
    if (n <= 7) return `#1: ~${Math.floor(estNet * 0.55)} C • #2: ~${Math.floor(estNet * 0.30)} C • #3: ~${Math.floor(estNet * 0.15)} C`;
    return `#1: ~${Math.floor(estNet * 0.50)} C • #2: ~${Math.floor(estNet * 0.28)} C • #3: ~${Math.floor(estNet * 0.13)} C • #4: ~${Math.floor(estNet * 0.09)} C`;
  }

  function _renderWaitingLobbyHtml(root, room) {
    const uid = state.session?.user?.id;
    const isHost = room.host_user_id === uid;
    const joined = lState.players.filter((p) => Number(p.round_no) === 1);
    const friends = window.getAcceptedFriendsList ? window.getAcceptedFriendsList() : [];
    const invitableFriends = friends.filter((f) => !joined.some((j) => j.user_id === f.user_id));
    const secsLeft = room.expires_at ? Math.max(0, Math.ceil((new Date(room.expires_at).getTime() - Date.now()) / 1000)) : 600;
    const mm = String(Math.floor(secsLeft / 60)).padStart(2, '0');
    const ss = String(secsLeft % 60).padStart(2, '0');
    const splitPreview = room.entry_fee > 0 ? _formatAdaptiveSplitLabel(joined.length, room.entry_fee * joined.length) : '';

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:11px;">
        <div class="card" style="background:linear-gradient(135deg,#1e1b4b,#064e3b);border-color:rgba(167,139,250,0.4);">
          <div class="flex-between gap-8">
            <div>
              <span class="game-tag">${esc(room.visibility.toUpperCase())} • ${room.entry_fee === 0 ? 'FREE' : `${room.entry_fee} C ENTRY`}</span>
              <div style="font-size:16px;font-weight:900;margin-top:6px;">${esc(room.title)}</div>
              <div class="text-xs text-muted mt-6">${joined.length} / ${room.max_players} Joined • Auto-refund in <strong id="ludoWaitExpiry">${mm}:${ss}</strong></div>
              ${splitPreview ? `<div class="text-xs text-gold mt-6">${splitPreview}</div>` : ''}
            </div>
            <button type="button" class="match-id-pill" style="font-size:13px;padding:7px 11px;" onclick="copyText('${escJs(room.room_code)}', 'Room Code ${escJs(room.room_code)} copied!')">${esc(room.room_code)} 📋</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:11px;">
            ${isHost && joined.length >= 2 ? `<button type="button" class="btn-primary" style="flex:1;" onclick="startFriendsLudoNow('${escJs(room.id)}')">🚀 Start Match Now (${joined.length}P)</button>` : ''}
            <button type="button" class="btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.4);" onclick="leaveWaitingLudo('${escJs(room.id)}')">Leave${room.entry_fee > 0 ? ' &amp; Refund' : ''}</button>
          </div>
        </div>

        ${_renderVoiceBarHtml(room.id)}

        <div class="card" style="padding:11px;">
          <div class="text-xs font-bold text-muted" style="margin-bottom:8px;">PLAYERS IN LOBBY (${joined.length}/${room.max_players})</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            ${joined.map((p, idx) => `
              <div style="display:flex;align-items:center;gap:8px;background:var(--bg-app);padding:7px 9px;border-radius:10px;border:1px solid var(--border-subtle);">
                <span style="width:10px;height:10px;border-radius:50%;background:${COLOR_META[idx % 4].hex};flex-shrink:0;"></span>
                <div style="min-width:0;">
                  <div class="font-bold" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.display_name)}</div>
                  <div style="font-size:9.5px;color:var(--text-muted);">${p.user_id === room.host_user_id ? '👑 Host' : 'Ready'}</div>
                </div>
              </div>`).join('')}
          </div>
        </div>

        ${invitableFriends.length > 0 ? `
          <div class="card" style="padding:11px;">
            <div class="text-xs font-bold text-muted" style="margin-bottom:7px;">INVITE YOUR FRIENDS</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${invitableFriends.map((f) => `
                <button type="button" class="btn-purple" style="padding:5px 10px;font-size:11px;" onclick="sendLudoInviteToFriend('${escJs(f.user_id)}','${escJs(room.room_code)}')">+ Invite ${esc(f.full_name)}</button>
              `).join('')}
            </div>
          </div>` : ''}

        ${_renderLudoChatBoxHtml(room.id, null)}
      </div>
    `;
  }

  function _renderPlayingOrCompletedHtml(root, room) {
    const uid = state.session?.user?.id;
    const tbl = lState.tables.find((t) => t.id === lState.activeTableId) || lState.tables[0];
    const tPlayers = tbl ? lState.players.filter((p) => p.table_id === tbl.id).sort((a, b) => a.seat_index - b.seat_index) : [];
    const me = tPlayers.find((p) => p.user_id === uid);
    const curPlayer = tbl ? tPlayers.find((p) => p.seat_index === tbl.current_seat && !p.is_eliminated) : null;
    const isMyTurn = Boolean(tbl && tbl.status === 'playing' && me && curPlayer && me.id === curPlayer.id && !me.is_eliminated);
    const msLeft = tbl?.turn_deadline_at ? Math.max(0, Math.ceil((new Date(tbl.turn_deadline_at).getTime() - Date.now()) / 1000)) : 20;

    // Single-Match Board Switcher for 5-12 player rooms (all in one match!)
    const bracketHtml = lState.tables.length > 1 ? `
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
        ${lState.tables.map((t) => `
          <button type="button" onclick="selectLudoTable('${escJs(t.id)}')" style="
            padding:5px 10px;border-radius:999px;font-size:10.5px;font-weight:800;white-space:nowrap;flex-shrink:0;
            background:${t.id === tbl?.id ? 'linear-gradient(135deg,var(--orange-start),var(--orange-end))' : 'var(--bg-card)'};
            border:1px solid ${t.id === tbl?.id ? 'var(--orange-start)' : 'var(--border-subtle)'};
            color:#fff;
          ">Board ${t.table_no} (${t.status === 'completed' ? 'Done' : 'Live'})</button>`).join('')}
      </div>` : '';

    // Unified Single-Match Standings (#1, #2, #3, #4...)
    const allRanked = [...lState.players]
      .filter((p) => Number(p.round_no) === 1)
      .sort((a, b) => {
        if (room.status === 'completed') return (a.rank_pos || 99) - (b.rank_pos || 99);
        return (Number(b.score) || 0) - (Number(a.score) || 0);
      });

    const standingsHtml = (room.status === 'completed' || lState.tables.length > 1) ? `
      <div class="card" style="padding:10px 11px;">
        <div class="flex-between" style="margin-bottom:6px;">
          <span class="text-xs font-bold text-muted">${room.status === 'completed' ? '🏆 FINAL STANDINGS (1, 2, 3, 4...)' : '📊 LIVE MATCH STANDINGS'}</span>
          <span class="text-xs text-muted">${allRanked.length} Players</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          ${allRanked.map((p, idx) => {
            const rk = room.status === 'completed' ? (p.rank_pos || idx + 1) : (idx + 1);
            return `
              <div class="flex-between text-xs" style="background:var(--bg-app);padding:6px 9px;border-radius:8px;border:1px solid ${rk <= 4 && p.prize_won > 0 ? 'rgba(16,185,129,0.4)' : 'var(--border-subtle)'};">
                <div><strong>#${rk}</strong> ${esc(p.display_name)} ${p.user_id === uid ? '<span class="text-gold">(You)</span>' : ''}</div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-muted">${Number(p.score) || 0} pts</span>
                  ${Number(p.prize_won) > 0 ? `<span class="text-green font-bold">+${p.prize_won} C</span>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>` : '';

    // Room winner / cancelled banner
    let bannerHtml = '';
    if (room.status === 'cancelled') {
      bannerHtml = `
        <div class="card" style="background:rgba(239,68,68,0.12);border-color:rgba(239,68,68,0.4);text-align:center;">
          <div style="font-size:15px;font-weight:900;">Room Expired / Cancelled</div>
          <div class="text-xs text-muted mt-6">Any paid entry fee was automatically refunded to your wallet.</div>
          <button type="button" class="btn-primary mt-10" style="width:100%;" onclick="exitCompletedLudo()">Back to Ludo Lobby</button>
        </div>`;
    } else if (room.status === 'completed') {
      const myRow = allRanked.find((p) => p.user_id === uid);
      const topWinner = allRanked[0];
      const iWonPrize = Number(myRow?.prize_won || 0) > 0 || (room.winner_user_id && room.winner_user_id === uid);
      bannerHtml = `
        <div class="card" style="background:linear-gradient(135deg,${iWonPrize ? '#065f46,#047857' : '#312e81,#1e1b4b'});border-color:${iWonPrize ? '#34d399' : '#a78bfa'};text-align:center;">
          <div style="font-size:26px;">🏆</div>
          <div style="font-size:16px;font-weight:900;">${myRow?.rank_pos === 1 ? 'YOU FINISHED #1!' : iWonPrize ? `YOU FINISHED #${myRow.rank_pos} (+${myRow.prize_won} C)!` : `${esc(topWinner?.display_name || 'Champion')} Finished #1!`}</div>
          <div class="text-xs mt-6" style="color:#fde68a;">${room.prize_pool > 0 ? `${room.prize_pool} C Prize Pool automatically credited!` : 'Win recorded on Ludo Leaderboard!'}</div>
          <button type="button" class="btn-primary mt-10" style="width:100%;" onclick="exitCompletedLudo()">Back to Ludo Lobby</button>
        </div>`;
    }

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:9px;">
        <div class="flex-between gap-8">
          <div>
            <span class="font-bold" style="font-size:13px;">${esc(room.title)}</span>
            <span class="match-id-pill" style="margin-left:5px;">${esc(room.room_code)}</span>
            ${room.prize_pool > 0 ? `<span class="badge-mode" style="margin-left:4px;">🏆 ${room.prize_pool} C</span>` : ''}
          </div>
          ${tbl && tbl.status === 'playing' && me && !me.is_eliminated
            ? `<button type="button" class="btn-ghost" style="padding:4px 9px;font-size:10.5px;color:#fca5a5;" onclick="forfeitActiveLudo('${escJs(tbl.id)}')">Forfeit</button>`
            : `<button type="button" class="btn-ghost" style="padding:4px 9px;font-size:10.5px;" onclick="exitCompletedLudo()">Lobby</button>`}
        </div>

        ${bracketHtml}
        ${bannerHtml}
        ${standingsHtml}
        ${_renderVoiceBarHtml(room.id)}

        ${tbl ? `
          <!-- Player turn strip -->
          <div style="display:grid;grid-template-columns:repeat(${Math.max(2, tPlayers.length)},1fr);gap:6px;">
            ${tPlayers.map((p) => {
              const cm = COLOR_META[p.color_index % 4];
              const isTurn = tbl.status === 'playing' && curPlayer && curPlayer.id === p.id;
              const finishedCnt = (Array.isArray(p.tokens) ? p.tokens : []).filter((v) => Number(v) === 56).length;
              return `
                <div style="
                  padding:7px 6px;border-radius:10px;background:${isTurn ? cm.light : 'var(--bg-card)'};
                  border:1.5px solid ${isTurn ? cm.hex : 'var(--border-subtle)'};
                  opacity:${p.is_eliminated ? '0.45' : '1'};text-align:center;
                ">
                  <div style="display:flex;align-items:center;justify-content:center;gap:4px;">
                    <span style="width:9px;height:9px;border-radius:50%;background:${cm.hex};"></span>
                    <span style="font-size:11px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.display_name)}</span>
                  </div>
                  <div style="font-size:9.5px;color:var(--text-secondary);margin-top:2px;">
                    ${p.is_eliminated ? 'Out' : p.rank_pos === 1 ? '🏆 #1' : `🏠 ${finishedCnt}/4${isTurn ? ` • <strong id="ludoTurnTimer">${msLeft}s</strong>` : ''}`}
                  </div>
                </div>`;
            }).join('')}
          </div>

          <!-- 15x15 Interactive Ludo Board -->
          ${_renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn)}

          <!-- Dice & Action Controls -->
          <div class="card" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="min-width:0;">
              <div class="text-xs font-bold" style="color:#fde68a;">${esc(tbl.last_event || 'Roll the dice')}</div>
              <div class="text-xs text-muted mt-6" style="font-size:10.5px;">
                ${tbl.status !== 'playing'
                  ? 'Table completed.'
                  : isMyTurn
                    ? (tbl.turn_phase === 'roll' ? 'Your turn! Tap Roll Dice.' : `Rolled ${tbl.dice_value}! Tap a glowing token.`)
                    : `Waiting for ${esc(curPlayer?.display_name || 'opponent')}...`}
              </div>
            </div>
            <button type="button" onclick="rollMyLudoDice('${escJs(tbl.id)}')"
              ${isMyTurn && tbl.turn_phase === 'roll' && !lState.rolling ? '' : 'disabled'}
              style="
                min-width:86px;padding:10px 12px;border-radius:12px;font-weight:900;font-size:14px;flex-shrink:0;
                background:${isMyTurn && tbl.turn_phase === 'roll' ? 'linear-gradient(135deg,var(--orange-start),var(--orange-end))' : 'var(--bg-app)'};
                border:1.5px solid ${isMyTurn && tbl.turn_phase === 'roll' ? '#fbbf24' : 'var(--border-subtle)'};
                color:#fff;cursor:${isMyTurn && tbl.turn_phase === 'roll' ? 'pointer' : 'default'};
              ">
              ${tbl.dice_value ? `🎲 ${tbl.dice_value}` : (lState.rolling ? '...' : '🎲 ROLL')}
            </button>
          </div>
        ` : ''}

        ${_renderLudoChatBoxHtml(room.id, tbl?.id || null)}
      </div>
    `;
  }

  function _renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn) {
    const cells = [];
    // 15x15 grid background cells
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        // Skip yards & center 3x3 (drawn cleanly as blocks)
        if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8) || (r >= 6 && r <= 8 && c >= 6 && c <= 8)) {
          continue;
        }
        let fill = '#f8fafc';
        let label = '';
        if (r === 7 && c >= 1 && c <= 5) fill = '#fecaca';
        else if (c === 7 && r >= 1 && r <= 5) fill = '#bbf7d0';
        else if (r === 7 && c >= 9 && c <= 13) fill = '#fde68a';
        else if (c === 7 && r >= 9 && r <= 13) fill = '#bfdbfe';
        else if (r === 6 && c === 1) { fill = '#ef4444'; label = '★'; }
        else if (r === 1 && c === 8) { fill = '#10b981'; label = '★'; }
        else if (r === 8 && c === 13) { fill = '#f59e0b'; label = '★'; }
        else if (r === 13 && c === 6) { fill = '#3b82f6'; label = '★'; }

        const gIdx = TRACK_52.findIndex(([tr, tc]) => tr === r && tc === c);
        if (STAR_GLOBALS.has(gIdx)) {
          fill = '#e2e8f0';
          label = '★';
        }
        cells.push(`<rect x="${c * 10}" y="${r * 10}" width="10" height="10" fill="${fill}" stroke="#334155" stroke-width="0.45" />`);
        if (label) {
          cells.push(`<text x="${c * 10 + 5}" y="${r * 10 + 6.8}" text-anchor="middle" font-size="6" fill="${fill === '#e2e8f0' ? '#475569' : '#ffffff'}" font-weight="bold">${label}</text>`);
        }
      }
    }

    // Group tokens by coordinate so stacked tokens stay visible & clickable
    const coordMap = {};
    tPlayers.forEach((p) => {
      if (p.is_eliminated) return;
      const toks = Array.isArray(p.tokens) ? p.tokens : [-1, -1, -1, -1];
      toks.forEach((pos, idx) => {
        const [rr, cc] = _getTokenRowCol(p.color_index, Number(pos), idx);
        const key = `${rr.toFixed(1)},${cc.toFixed(1)}`;
        if (!coordMap[key]) coordMap[key] = [];
        coordMap[key].push({ p, pos: Number(pos), idx, rr, cc });
      });
    });

    const tokenEls = [];
    Object.values(coordMap).forEach((group) => {
      const count = group.length;
      group.forEach((item, gi) => {
        const { p, pos, idx, rr, cc } = item;
        const cm = COLOR_META[p.color_index % 4];
        const canMove = Boolean(isMyTurn && me && me.id === p.id && tbl.turn_phase === 'move' && _isTokenLegal(pos, tbl.dice_value));
        const dx = count > 1 ? ((gi % 2 === 0 ? -1 : 1) * 1.7) : 0;
        const dy = count > 2 ? (gi < 2 ? -1.7 : 1.7) : 0;
        const cx = cc * 10 + 5 + dx;
        const cy = rr * 10 + 5 + dy;
        const rad = count > 1 ? 3.2 : 3.9;

        tokenEls.push(`
          <g ${canMove ? `onclick="moveMyLudoToken('${escJs(tbl.id)}',${idx})" style="cursor:pointer;"` : ''}>
            ${canMove ? `<circle cx="${cx}" cy="${cy}" r="${rad + 2.2}" fill="none" stroke="#fde047" stroke-width="1.3" stroke-dasharray="2 1" />` : ''}
            <circle cx="${cx}" cy="${cy}" r="${rad}" fill="${cm.hex}" stroke="#ffffff" stroke-width="1.1" />
            <circle cx="${cx}" cy="${cy}" r="${rad * 0.45}" fill="#ffffff" opacity="0.88" />
          </g>
        `);
      });
    });

    return `
      <div style="width:100%;max-width:390px;margin:0 auto;border-radius:14px;overflow:hidden;border:2px solid rgba(255,255,255,0.18);box-shadow:0 8px 24px rgba(0,0,0,0.45);background:#0f172a;">
        <svg viewBox="0 0 150 150" style="width:100%;height:auto;display:block;">
          <!-- 4 Corner Yards -->
          <rect x="0" y="0" width="60" height="60" fill="#ef4444" stroke="#1e293b" stroke-width="0.6" />
          <rect x="8" y="8" width="44" height="44" rx="6" fill="#ffffff" />
          <circle cx="20" cy="20" r="6" fill="#fecaca" /><circle cx="40" cy="20" r="6" fill="#fecaca" />
          <circle cx="20" cy="40" r="6" fill="#fecaca" /><circle cx="40" cy="40" r="6" fill="#fecaca" />

          <rect x="90" y="0" width="60" height="60" fill="#10b981" stroke="#1e293b" stroke-width="0.6" />
          <rect x="98" y="8" width="44" height="44" rx="6" fill="#ffffff" />
          <circle cx="110" cy="20" r="6" fill="#bbf7d0" /><circle cx="130" cy="20" r="6" fill="#bbf7d0" />
          <circle cx="110" cy="40" r="6" fill="#bbf7d0" /><circle cx="130" cy="40" r="6" fill="#bbf7d0" />

          <rect x="90" y="90" width="60" height="60" fill="#f59e0b" stroke="#1e293b" stroke-width="0.6" />
          <rect x="98" y="98" width="44" height="44" rx="6" fill="#ffffff" />
          <circle cx="110" cy="110" r="6" fill="#fde68a" /><circle cx="130" cy="110" r="6" fill="#fde68a" />
          <circle cx="110" cy="130" r="6" fill="#fde68a" /><circle cx="130" cy="130" r="6" fill="#fde68a" />

          <rect x="0" y="90" width="60" height="60" fill="#3b82f6" stroke="#1e293b" stroke-width="0.6" />
          <rect x="8" y="98" width="44" height="44" rx="6" fill="#ffffff" />
          <circle cx="20" cy="110" r="6" fill="#bfdbfe" /><circle cx="40" cy="110" r="6" fill="#bfdbfe" />
          <circle cx="20" cy="130" r="6" fill="#bfdbfe" /><circle cx="40" cy="130" r="6" fill="#bfdbfe" />

          <!-- Track & Home Stretches -->
          ${cells.join('')}

          <!-- Center Home Goal Triangles -->
          <polygon points="60,60 75,75 60,90" fill="#ef4444" stroke="#1e293b" stroke-width="0.5" />
          <polygon points="60,60 90,60 75,75" fill="#10b981" stroke="#1e293b" stroke-width="0.5" />
          <polygon points="90,60 90,90 75,75" fill="#f59e0b" stroke="#1e293b" stroke-width="0.5" />
          <polygon points="60,90 90,90 75,75" fill="#3b82f6" stroke="#1e293b" stroke-width="0.5" />
          <circle cx="75" cy="75" r="5" fill="#ffffff" opacity="0.9" />
          <text x="75" y="77" text-anchor="middle" font-size="5.5" font-weight="bold" fill="#0f172a">🏆</text>

          <!-- Live Tokens -->
          ${tokenEls.join('')}
        </svg>
      </div>
    `;
  }

  function _renderLudoChatBoxHtml(roomId, tableId) {
    const uid = state.session?.user?.id;
    const msgs = (lState.messages || []).slice(-35);
    return `
      <div class="card" style="padding:10px 11px;display:flex;flex-direction:column;gap:8px;">
        <div class="flex-between">
          <span class="text-xs font-bold text-muted">💬 ROOM CHAT</span>
          <div style="display:flex;gap:4px;">
            ${['GG!', 'Nice! 🔥', 'Lucky 6 🎲', 'Hurry ⏱️'].map((q) => `
              <button type="button" onclick="sendQuickLudoMsg('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}','${escJs(q)}')" style="padding:2px 6px;border-radius:6px;font-size:9.5px;background:var(--bg-app);border:1px solid var(--border-subtle);color:var(--text-secondary);">${esc(q)}</button>
            `).join('')}
          </div>
        </div>
        <div id="ludoChatList" style="max-height:115px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;background:var(--bg-app);border-radius:9px;padding:7px 8px;border:1px solid var(--border-subtle);">
          ${msgs.length === 0
            ? `<div class="text-xs text-muted">Say hi to players in this room...</div>`
            : msgs.map((m) => `
                <div style="font-size:11px;line-height:1.35;color:${m.is_system ? '#fde047' : '#e2e8f0'};">
                  ${m.is_system ? '' : `<strong style="color:${m.user_id === uid ? '#6ee7b7' : '#c4b5fd'};">${esc(m.sender_name)}:</strong> `}
                  <span>${esc(m.message)}</span>
                </div>`).join('')}
        </div>
        <div style="display:flex;gap:7px;">
          <input id="ludoChatInput" class="form-input" style="padding:8px 10px;font-size:12px;" placeholder="Type chat message..." maxlength="300" onkeydown="if(event.key==='Enter') sendLudoChatFromInput('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}')" />
          <button type="button" class="btn-purple" style="padding:0 12px;font-size:11.5px;flex-shrink:0;" onclick="sendLudoChatFromInput('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}')">Send</button>
        </div>
      </div>
    `;
  }

  window.selectLudoTable = function (tableId) { lState.activeTableId = tableId; _renderActiveRoom(); };

  window.rollMyLudoDice = async function (tableId) {
    if (lState.rolling) return;
    lState.rolling = true;
    try {
      const { error } = await sb.rpc('roll_ludo_dice', { p_table_id: tableId });
      if (error) throw error;
      await _fetchRoomBundle(lState.activeRoom.id);
      _renderActiveRoom();
    } catch (err) {
      showToast(err.message || 'Could not roll dice.', 'error');
    } finally {
      lState.rolling = false;
    }
  };

  window.moveMyLudoToken = async function (tableId, tokenIdx) {
    if (lState.moving) return;
    lState.moving = true;
    try {
      const { data, error } = await sb.rpc('move_ludo_token', { p_table_id: tableId, p_token_index: tokenIdx });
      if (error) throw error;
      if (data?.won) await syncAllData();
      await _fetchRoomBundle(lState.activeRoom.id);
      _renderActiveRoom();
    } catch (err) {
      showToast(err.message || 'Invalid move.', 'error');
    } finally {
      lState.moving = false;
    }
  };

  window.startFriendsLudoNow = async function (roomId) {
    try {
      const { error } = await sb.rpc('start_friend_ludo_room', { p_room_id: roomId });
      if (error) throw error;
      await _fetchRoomBundle(roomId);
      _renderActiveRoom();
    } catch (err) {
      showToast(err.message || 'Could not start match.', 'error');
    }
  };

  window.leaveWaitingLudo = async function (roomId) {
    try {
      const { error } = await sb.rpc('leave_waiting_ludo_room', { p_room_id: roomId });
      if (error) throw error;
      window.teardownLudoArena();
      await syncAllData();
      await window.openLudoArena(lState.card, true);
    } catch (err) {
      showToast(err.message || 'Could not leave room.', 'error');
    }
  };

  window.forfeitActiveLudo = async function (tableId) {
    if (!confirm('Forfeit this Ludo match? You will be eliminated from this table.')) return;
    try {
      const { error } = await sb.rpc('forfeit_ludo_match', { p_table_id: tableId });
      if (error) throw error;
      await syncAllData();
      await _fetchRoomBundle(lState.activeRoom.id);
      _renderActiveRoom();
    } catch (err) {
      showToast(err.message || 'Could not forfeit.', 'error');
    }
  };

  window.exitCompletedLudo = async function () {
    const card = lState.card;
    window.teardownLudoArena();
    await window.openLudoArena(card, true);
  };

  window.sendLudoInviteToFriend = async function (friendUserId, roomCode) {
    try {
      await sb.rpc('send_friend_dm', {
        p_friend_user_id: friendUserId,
        p_message: `🎲 Join my Ludo Room ${roomCode}!`,
        p_invite_room_code: roomCode,
      });
      showToast('Invite sent to friend!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not send invite.', 'error');
    }
  };

  window.sendQuickLudoMsg = async function (roomId, tableId, text) {
    try {
      await sb.rpc('send_ludo_message', { p_room_id: roomId, p_table_id: tableId || null, p_message: text });
      await _fetchRoomBundle(roomId);
      _renderActiveRoom();
      const cl = document.getElementById('ludoChatList');
      if (cl) cl.scrollTop = cl.scrollHeight;
    } catch {}
  };

  window.sendLudoChatFromInput = async function (roomId, tableId) {
    const inp = document.getElementById('ludoChatInput');
    if (!inp) return;
    const msg = inp.value.trim();
    if (!msg) return;
    inp.value = '';
    await window.sendQuickLudoMsg(roomId, tableId, msg);
  };

  // ============================================================================
  // WEBRTC PEER-TO-PEER VOICE CHAT (FREE VIA SUPABASE REALTIME BROADCAST)
  // ============================================================================
  const RTC_CFG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  window.joinLudoVoice = async function (roomId) {
    if (lState.voiceActive) return;
    const uid = state.session?.user?.id;
    if (!uid) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      return showToast('Voice chat is not supported in this browser.', 'error');
    }
    try {
      lState.localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
    } catch (err) {
      return showToast('Microphone permission denied. Enable mic access to use Voice Chat.', 'error');
    }

    lState.voiceActive = true;
    lState.voiceMuted = false;
    lState.voiceDeafened = false;

    const myName = state.profile?.full_name || state.profile?.in_game_name || 'Player';
    const chan = sb.channel(`sz-ludo-voice-${roomId}`, { config: { broadcast: { self: false } } });
    lState.voiceChannel = chan;

    chan
      .on('broadcast', { event: 'voice-hello' }, async ({ payload }) => {
        if (!payload?.from || payload.from === uid || !lState.voiceActive) return;
        await _ensurePeerConnection(payload.from, payload.name, uid < payload.from);
        chan.send({ type: 'broadcast', event: 'voice-welcome', payload: { from: uid, to: payload.from, name: myName } });
      })
      .on('broadcast', { event: 'voice-welcome' }, async ({ payload }) => {
        if (!payload?.from || payload.to !== uid || !lState.voiceActive) return;
        await _ensurePeerConnection(payload.from, payload.name, uid < payload.from);
      })
      .on('broadcast', { event: 'voice-signal' }, async ({ payload }) => {
        if (!payload?.from || payload.to !== uid || !lState.voiceActive) return;
        const pc = await _ensurePeerConnection(payload.from, payload.name, false);
        if (!pc) return;
        try {
          if (payload.sdp) {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            if (payload.sdp.type === 'offer') {
              const ans = await pc.createAnswer();
              await pc.setLocalDescription(ans);
              chan.send({ type: 'broadcast', event: 'voice-signal', payload: { from: uid, to: payload.from, name: myName, sdp: pc.localDescription } });
            }
          } else if (payload.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          }
        } catch {}
      })
      .on('broadcast', { event: 'voice-bye' }, ({ payload }) => {
        if (payload?.from) _closePeer(payload.from);
        _renderActiveRoom();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          chan.send({ type: 'broadcast', event: 'voice-hello', payload: { from: uid, name: myName } });
        }
      });

    showToast('Joined Voice Chat! 🎙️', 'success');
    _renderActiveRoom();
  };

  async function _ensurePeerConnection(peerId, peerName, shouldOffer) {
    if (lState.peers[peerId]?.pc) return lState.peers[peerId].pc;
    const uid = state.session?.user?.id;
    const myName = state.profile?.full_name || 'Player';
    const pc = new RTCPeerConnection(RTC_CFG);

    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    document.body.appendChild(audioEl);

    lState.peers[peerId] = { pc, audioEl, mutedByMe: false, name: peerName || 'Player' };

    if (lState.localStream) {
      lState.localStream.getTracks().forEach((tr) => pc.addTrack(tr, lState.localStream));
    }

    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        audioEl.srcObject = ev.streams[0];
        audioEl.muted = lState.voiceDeafened || lState.peers[peerId]?.mutedByMe;
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && lState.voiceChannel) {
        lState.voiceChannel.send({
          type: 'broadcast',
          event: 'voice-signal',
          payload: { from: uid, to: peerId, name: myName, candidate: ev.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
        _closePeer(peerId);
        _renderActiveRoom();
      }
    };

    if (shouldOffer) {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        lState.voiceChannel?.send({
          type: 'broadcast',
          event: 'voice-signal',
          payload: { from: uid, to: peerId, name: myName, sdp: pc.localDescription },
        });
      } catch {}
    }

    _renderActiveRoom();
    return pc;
  }

  function _closePeer(peerId) {
    const p = lState.peers[peerId];
    if (!p) return;
    try { p.pc.close(); } catch {}
    try { p.audioEl.remove(); } catch {}
    delete lState.peers[peerId];
  }

  function _leaveVoiceChat(silent = false) {
    const uid = state.session?.user?.id;
    if (lState.voiceChannel && uid) {
      try { lState.voiceChannel.send({ type: 'broadcast', event: 'voice-bye', payload: { from: uid } }); } catch {}
      try { sb.removeChannel(lState.voiceChannel); } catch {}
    }
    lState.voiceChannel = null;
    Object.keys(lState.peers).forEach(_closePeer);
    if (lState.localStream) {
      lState.localStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      lState.localStream = null;
    }
    lState.voiceActive = false;
    lState.voiceMuted = false;
    lState.voiceDeafened = false;
    if (!silent) {
      showToast('Left Voice Chat.', 'info');
      _renderActiveRoom();
    }
  }

  window.leaveLudoVoice = function () { _leaveVoiceChat(false); };

  window.toggleLudoVoiceMute = function () {
    lState.voiceMuted = !lState.voiceMuted;
    if (lState.localStream) {
      lState.localStream.getAudioTracks().forEach((t) => { t.enabled = !lState.voiceMuted; });
    }
    _renderActiveRoom();
  };

  window.toggleLudoVoiceDeafen = function () {
    lState.voiceDeafened = !lState.voiceDeafened;
    Object.values(lState.peers).forEach((p) => {
      if (p.audioEl) p.audioEl.muted = lState.voiceDeafened || p.mutedByMe;
    });
    _renderActiveRoom();
  };

  window.togglePeerMute = function (peerId) {
    const p = lState.peers[peerId];
    if (!p) return;
    p.mutedByMe = !p.mutedByMe;
    if (p.audioEl) p.audioEl.muted = lState.voiceDeafened || p.mutedByMe;
    _renderActiveRoom();
  };
})();
