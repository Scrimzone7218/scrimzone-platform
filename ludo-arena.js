// ============================================================================
// SCRIMZONE PRO AUTOMATED LUDO ARENA — 3D SVG BOARD, STEP HOP ANIMATION,
// WEB AUDIO SFX, 2-12 FRIENDS SINGLE-MATCH, CHAT & WEBRTC VOICE CHAT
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
  const STAR_GLOBALS = new Set([8, 21, 34, 47]);
  const COLOR_META = [
    { name: 'Red', hex: '#ef4444', gradA: '#f87171', gradB: '#b91c1c', light: 'rgba(239,68,68,0.22)', tint: '#fee2e2' },
    { name: 'Green', hex: '#10b981', gradA: '#34d399', gradB: '#047857', light: 'rgba(16,185,129,0.22)', tint: '#d1fae5' },
    { name: 'Yellow', hex: '#f59e0b', gradA: '#fbbf24', gradB: '#b45309', light: 'rgba(245,158,11,0.24)', tint: '#fef3c7' },
    { name: 'Blue', hex: '#3b82f6', gradA: '#60a5fa', gradB: '#1d4ed8', light: 'rgba(59,130,246,0.22)', tint: '#dbeafe' },
  ];
  const HOME_STRETCH = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  ];
  const HOME_FINISH_POS = [
    [7, 6.18],
    [6.18, 7],
    [7, 7.82],
    [7.82, 7],
  ];
  const YARD_SLOTS = [
    [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
    [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
    [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
    [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
  ];

  // Lightweight Web Audio Sound Engine (100% Free, Zero Assets)
  let _audioCtx = null;
  function _getCtx() {
    if (!lState.sfxOn) return null;
    try {
      if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (_audioCtx.state === 'suspended') _audioCtx.resume();
      return _audioCtx;
    } catch { return null; }
  }
  function _playTone(freq, dur = 0.08, type = 'sine', vol = 0.09, delay = 0) {
    const ctx = _getCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(vol, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + dur);
    } catch {}
  }
  const _sfx = {
    roll() { [220, 310, 260, 390].forEach((f, i) => _playTone(f, 0.045, 'triangle', 0.07, i * 0.045)); },
    step() { _playTone(520, 0.045, 'sine', 0.07); },
    capture() { _playTone(320, 0.12, 'sawtooth', 0.09); _playTone(150, 0.18, 'sawtooth', 0.09, 0.08); },
    home() { [523, 659, 784].forEach((f, i) => _playTone(f, 0.14, 'triangle', 0.09, i * 0.07)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => _playTone(f, 0.25, 'triangle', 0.11, i * 0.1)); },
  };

  const BOARD_THEMES = {
    obsidian: {
      label: 'Obsidian Gold',
      frameBg: 'linear-gradient(145deg,#3b2d54,#141221)',
      frameBorder: 'rgba(251,191,36,0.45)',
      cellFill: '#f8fafc',
      cellStroke: '#94a3b8',
      starFill: '#e2e8f0',
      starText: '#475569',
      yardInner: '#ffffff',
      yardStroke: 'rgba(0,0,0,0.12)',
      centerFill: '#0f172a',
      centerStroke: '#fbbf24',
    },
    wood: {
      label: 'Royal Wood',
      frameBg: 'linear-gradient(145deg,#6b3410,#2b1105)',
      frameBorder: '#fbbf24',
      cellFill: '#fef3c7',
      cellStroke: '#92400e',
      starFill: '#fde68a',
      starText: '#78350f',
      yardInner: '#fffbeb',
      yardStroke: 'rgba(120,53,15,0.42)',
      centerFill: '#451a03',
      centerStroke: '#fde047',
    },
    cyber: {
      label: 'Neon Cyber',
      frameBg: 'linear-gradient(145deg,#0f172a,#020617)',
      frameBorder: '#22d3ee',
      cellFill: '#1e293b',
      cellStroke: '#38bdf8',
      starFill: '#312e81',
      starText: '#a5f3fc',
      yardInner: '#0f172a',
      yardStroke: 'rgba(34,211,238,0.45)',
      centerFill: '#020617',
      centerStroke: '#22d3ee',
    },
  };

  const lState = {
    card: null,
    lobbyTab: 'public',
    pubType: 'free',
    pubFee: 10,
    pubPlayers: 2,
    pubWinTokens: 4,
    frPlayers: 12,
    frType: 'free',
    frFee: 10,
    frWinTokens: 4,
    boardTheme: (() => { try { return localStorage.getItem('sz_ludo_theme') || 'obsidian'; } catch { return 'obsidian'; } })(),
    publicRooms: [],
    activeRoom: null,
    tables: [],
    players: [],
    messages: [],
    activeTableId: null,
    chatOpen: false,
    unreadChat: 0,
    lastMsgCount: 0,
    sfxOn: true,
    rolling: false,
    moving: false,
    botPending: false,
    roomChannel: null,
    tickTimer: null,
    roomSyncTimer: null,
    fetchPromise: null,
    // Step-by-step visual token animation cache
    visualTokens: {}, // playerId -> [t0, t1, t2, t3]
    animTimer: null,
    // WebRTC Voice state
    voiceActive: false,
    voiceMuted: false,
    voiceDeafened: false,
    voiceChannel: null,
    localStream: null,
    peers: {},
  };

  function _getTokenRowCol(colorIdx, relPos, slotIdx) {
    if (relPos < 0) return YARD_SLOTS[colorIdx][slotIdx];
    if (relPos >= 0 && relPos <= 50) {
      const g = (COLOR_OFFSETS[colorIdx] + relPos) % 52;
      return TRACK_52[g];
    }
    if (relPos >= 51 && relPos <= 55) return HOME_STRETCH[colorIdx][relPos - 51];
    return HOME_FINISH_POS[colorIdx];
  }

  function _isTokenLegal(pos, dice) {
    if (dice == null) return false;
    if (pos === -1) return dice === 6;
    return pos >= 0 && pos + dice <= 56;
  }

  function _renderDiceFaceSvg(val) {
    const pips = {
      1: [[50, 50]],
      2: [[28, 28], [72, 72]],
      3: [[28, 28], [50, 50], [72, 72]],
      4: [[28, 28], [72, 28], [28, 72], [72, 72]],
      5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
      6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
    };
    const dots = pips[val] || pips[6];
    const dotColor = val === 6 ? '#dc2626' : '#0f172a';
    return `
      <svg viewBox="0 0 100 100" width="44" height="44" style="display:block;">
        ${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.5" fill="${dotColor}" />`).join('')}
      </svg>
    `;
  }

  window.getLudoLiveCount = async function () {
    try {
      const { count } = await sb.from('ludo_rooms').select('id', { count: 'exact', head: true }).in('status', ['waiting', 'playing']);
      return count || 0;
    } catch { return 0; }
  };

  window.teardownLudoArena = function () {
    document.body.classList.remove('sz-ludo-open');
    clearInterval(lState.tickTimer);
    clearInterval(lState.animTimer);
    clearTimeout(lState.roomSyncTimer);
    lState.tickTimer = null;
    lState.animTimer = null;
    lState.roomSyncTimer = null;
    lState.fetchPromise = null;
    if (lState.roomChannel) {
      try { sb.removeChannel(lState.roomChannel); } catch {}
      lState.roomChannel = null;
    }
    _leaveVoiceChat(true);
    if (window.setMyPresenceStatus) window.setMyPresenceStatus('online', '');
    lState.activeRoom = null;
    lState.tables = [];
    lState.players = [];
    lState.messages = [];
    lState.activeTableId = null;
    lState.visualTokens = {};
    lState.unreadChat = 0;
    lState.lastMsgCount = 0;
  };

  window.openLudoArena = async function (card, silentRefresh = false) {
    lState.card = card || lState.card;
    document.body.classList.add('sz-ludo-open');
    const overlayOpen = document.getElementById('overlayScreen')?.classList.contains('open');
    if (!silentRefresh || !overlayOpen || !document.getElementById('ludoArenaRoot')) {
      openOverlay(card?.name || 'LUDO ARENA', `<div id="ludoArenaRoot"><div class="skel-box" style="height:220px;"></div></div>`);
    }
    if (!state.session?.user?.id) {
      const root = document.getElementById('ludoArenaRoot');
      if (root) {
        root.innerHTML = `
          <div class="card" style="text-align:center;padding:30px 16px;background:linear-gradient(145deg,#1e1b4b,#064e3b);">
            <div style="font-size:40px;">🎲</div>
            <div style="font-size:18px;font-weight:900;margin-top:8px;">Pro Automated Ludo Arena</div>
            <p class="text-xs text-muted mt-6">Sign in with Google to play Free &amp; Paid 1v1/4P Ludo, invite 2–12 friends, and chat live on Voice!</p>
            <button type="button" class="btn-primary mt-14" onclick="openAuthModal('login','Sign in to play Automated Ludo')">Sign In / Play Ludo</button>
          </div>`;
      }
      return;
    }

    if (window.refreshFriendsBundle) await window.refreshFriendsBundle(true);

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
    const estPubNet = lState.pubType === 'free' ? 0 : Math.floor(lState.pubFee * lState.pubPlayers * 0.9);
    const estFrNet = lState.frType === 'free' ? 0 : Math.floor(lState.frFee * lState.frPlayers * 0.9);

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <!-- Luxury Hero Header -->
        <div class="card" style="background:linear-gradient(135deg,#0f172a,#1e1b4b 55%,#064e3b);border-color:rgba(251,191,36,0.35);position:relative;overflow:hidden;padding:15px;">
          <div class="flex-between gap-10">
            <div>
              <span class="game-tag" style="background:rgba(251,191,36,0.18);color:#fde047;border:1px solid rgba(251,191,36,0.35);">⚡ AUTO MATCH • VOICE CHAT</span>
              <div style="font-size:18px;font-weight:900;margin-top:6px;letter-spacing:0.2px;">🎲 Ludo Pro Arena</div>
              <div class="text-xs" style="color:#cbd5e1;margin-top:2px;">Instant payouts • Auto-refund protection • 1v1 to 12P</div>
            </div>
            <div style="text-align:right;background:rgba(0,0,0,0.35);padding:8px 11px;border-radius:12px;border:1px solid rgba(251,191,36,0.3);">
              <div style="font-size:9.5px;color:#fde68a;font-weight:700;">WALLET</div>
              <div class="font-black text-gold" style="font-size:16px;">${bal} C</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-top:11px;">
            <button type="button" class="btn-ghost" style="flex:1;padding:8px 10px;font-size:11.5px;background:rgba(16,185,129,0.14);border-color:rgba(16,185,129,0.4);color:#a7f3d0;" onclick="openFriendsModal()">
              👥 Friends Hub (${frCount}) ${badgeCnt > 0 ? `<span style="background:#ef4444;color:#fff;border-radius:999px;padding:1px 6px;font-size:9.5px;margin-left:4px;">${badgeCnt}</span>` : ''}
            </button>
            <button type="button" class="btn-ghost" style="padding:8px 12px;font-size:12px;background:rgba(255,255,255,0.06);" onclick="_refreshPublicLudoLobby()">↻</button>
          </div>
        </div>

        <div class="seg-tabs">
          <button type="button" class="seg-btn ${isPub ? 'active' : ''}" onclick="setLudoLobbyTab('public')">🌍 Public Arena</button>
          <button type="button" class="seg-btn ${!isPub ? 'active' : ''}" onclick="setLudoLobbyTab('friends')">👥 Friends Room</button>
        </div>

        ${isPub ? `
          <div class="card" style="display:flex;flex-direction:column;gap:13px;padding:14px;">
            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.pubType === 'free' ? 'active' : ''}" onclick="setLudoPubOpt('pubType','free')">🆓 Free Matches</button>
              <button type="button" class="seg-btn ${lState.pubType === 'paid' ? 'active' : ''}" onclick="setLudoPubOpt('pubType','paid')">💎 Paid Matches</button>
            </div>

            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.pubWinTokens === 2 ? 'active' : ''}" onclick="setLudoPubOpt('pubWinTokens',2)">⚡ Quick (2 Home)</button>
              <button type="button" class="seg-btn ${lState.pubWinTokens === 4 ? 'active' : ''}" onclick="setLudoPubOpt('pubWinTokens',4)">👑 Classic (4 Home)</button>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
              ${[
                { n: 2, title: '1v1 Duel', sub: '1 Opponent', ico: '⚔️' },
                { n: 4, title: '4-Player', sub: '3 Opponents', ico: '👑' },
              ].map((opt) => {
                const active = lState.pubPlayers === opt.n;
                return `
                  <button type="button" onclick="setLudoPubOpt('pubPlayers',${opt.n})" style="
                    padding:12px 10px;border-radius:14px;text-align:left;cursor:pointer;transition:all 0.15s;
                    background:${active ? 'linear-gradient(135deg,rgba(249,115,22,0.22),rgba(109,40,217,0.22))' : 'var(--bg-app)'};
                    border:2px solid ${active ? '#f97316' : 'var(--border-subtle)'};
                    box-shadow:${active ? '0 4px 16px rgba(249,115,22,0.2)' : 'none'};
                  ">
                    <div style="font-size:20px;">${opt.ico}</div>
                    <div class="font-black" style="font-size:13.5px;color:#fff;margin-top:4px;">${opt.title}</div>
                    <div style="font-size:10.5px;color:${active ? '#fde68a' : 'var(--text-secondary)'};">${opt.sub}</div>
                  </button>`;
              }).join('')}
            </div>

            ${lState.pubType === 'paid' ? `
              <div>
                <div class="flex-between" style="margin-bottom:6px;">
                  <span class="text-xs font-bold text-muted">SELECT ENTRY STAKE</span>
                  <span class="text-xs font-bold text-green">${lState.pubPlayers === 2 ? `Win: ${estPubNet} C` : `#1: ${Math.floor(estPubNet * 0.72)} C • #2: ${Math.floor(estPubNet * 0.28)} C`}</span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                  ${[10, 25, 50, 100].map((fee) => `
                    <button type="button" onclick="setLudoPubOpt('pubFee',${fee})" style="
                      padding:10px 4px;border-radius:11px;font-weight:900;font-size:12.5px;
                      background:${lState.pubFee === fee ? 'linear-gradient(135deg,#6d28d9,#4c1d95)' : 'var(--bg-app)'};
                      border:1.5px solid ${lState.pubFee === fee ? '#c4b5fd' : 'var(--border-subtle)'};
                      color:#fff;
                    ">${fee} C</button>`).join('')}
                </div>
              </div>
              <button type="button" class="btn-primary" style="padding:12px;font-size:13.5px;" onclick="startPublicLudoMatch(false)">
                🎲 Play ${lState.pubPlayers === 2 ? '1v1' : '4P'} Paid Match (${lState.pubFee} C)
              </button>
              <div class="text-xs text-muted" style="text-align:center;">Real players • Auto-refund in 3 mins if unfilled</div>
            ` : `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button type="button" class="btn-purple" style="padding:11px;" onclick="startPublicLudoMatch(false)">🌍 Find Opponent</button>
                <button type="button" class="btn-primary" style="padding:11px;" onclick="startPublicLudoMatch(true)">🤖 Instant vs Bot</button>
              </div>
              <div class="text-xs text-muted" style="text-align:center;">100% Free • Wins rank on Ludo Leaderboard</div>
            `}
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:8px;">
            <div class="flex-between">
              <span class="text-xs font-bold text-muted">LIVE &amp; WAITING TABLES</span>
              <span class="live-pill"><span class="live-dot"></span>${lState.publicRooms.length}</span>
            </div>
            ${lState.publicRooms.length === 0
              ? `<div class="text-xs text-muted" style="text-align:center;padding:12px;">No waiting tables right now — start one above!</div>`
              : lState.publicRooms.map((r) => `
                  <div class="flex-between gap-8" style="background:var(--bg-app);padding:9px 11px;border-radius:11px;border:1px solid var(--border-subtle);">
                    <div>
                      <div class="font-bold" style="font-size:12.5px;">${esc(r.title)} <span class="match-id-pill">${esc(r.room_code)}</span></div>
                      <div class="text-xs text-muted mt-6">${r.active_players.length}/${r.max_players} Players • ${r.entry_fee === 0 ? 'FREE' : `${r.entry_fee} C`}</div>
                    </div>
                    ${r.status === 'waiting'
                      ? `<button type="button" class="btn-primary" style="padding:6px 12px;font-size:11px;" onclick="joinLudoWithCode('${escJs(r.room_code)}')">Join</button>`
                      : `<span class="game-tag" style="background:rgba(16,185,129,0.2);color:#6ee7b7;">LIVE</span>`}
                  </div>`).join('')}
          </div>
        ` : `
          <div class="card" style="display:flex;flex-direction:column;gap:10px;padding:13px;">
            <div class="font-bold" style="font-size:13.5px;">🔑 Join Friend's Room Code</div>
            <div style="display:flex;gap:8px;">
              <input id="ludoJoinCodeInput" class="form-input" style="text-transform:uppercase;letter-spacing:1.8px;font-weight:900;" placeholder="E.G. SZ4K9B" maxlength="10" onkeydown="if(event.key==='Enter') joinLudoFromInput()" />
              <button type="button" class="btn-primary" style="padding:0 16px;flex-shrink:0;" onclick="joinLudoFromInput()">Join</button>
            </div>
          </div>

          <div class="card" style="display:flex;flex-direction:column;gap:12px;padding:14px;">
            <div class="flex-between">
              <span class="font-bold" style="font-size:13.5px;">✨ Create Friends Room</span>
              <span class="game-tag" style="background:rgba(109,40,217,0.25);color:#ddd6fe;">Single Match • #1–#4 Rank</span>
            </div>

            <div>
              <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">MAX INVITE CAP (STARTS WITH WHOEVER JOINS!)</div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                ${[2, 4, 8, 12].map((n) => `
                  <button type="button" onclick="setLudoFrOpt('frPlayers',${n})" style="
                    padding:9px 4px;border-radius:10px;font-weight:800;font-size:11.5px;
                    background:${lState.frPlayers === n ? 'rgba(249,115,22,0.22)' : 'var(--bg-app)'};
                    border:1.5px solid ${lState.frPlayers === n ? 'var(--orange-start)' : 'var(--border-subtle)'};
                    color:#fff;
                  ">${n === 2 ? '1v1 (2)' : `Up to ${n}`}</button>`).join('')}
              </div>
              <div class="text-xs text-muted mt-6" style="line-height:1.4;">Invite up to 12 friends — whether <strong>2, 5, 8, or 12</strong> join, tap Start and everyone finishes in <strong>1 single match</strong> with 1, 2, 3, 4 rankings!</div>
            </div>

            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.frType === 'free' ? 'active' : ''}" onclick="setLudoFrOpt('frType','free')">🆓 Free Room</button>
              <button type="button" class="seg-btn ${lState.frType === 'paid' ? 'active' : ''}" onclick="setLudoFrOpt('frType','paid')">💎 Paid Room</button>
            </div>

            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.frWinTokens === 2 ? 'active' : ''}" onclick="setLudoFrOpt('frWinTokens',2)">⚡ Quick (2 Home)</button>
              <button type="button" class="seg-btn ${lState.frWinTokens === 4 ? 'active' : ''}" onclick="setLudoFrOpt('frWinTokens',4)">👑 Classic (4 Home)</button>
            </div>

            ${lState.frType === 'paid' ? `
              <div>
                <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">ENTRY FEE (Full Pot ~${estFrNet} C)</div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                  ${[10, 25, 50, 100].map((fee) => `
                    <button type="button" onclick="setLudoFrOpt('frFee',${fee})" style="
                      padding:9px 4px;border-radius:10px;font-weight:900;font-size:12px;
                      background:${lState.frFee === fee ? 'rgba(109,40,217,0.3)' : 'var(--bg-app)'};
                      border:1.5px solid ${lState.frFee === fee ? '#c4b5fd' : 'var(--border-subtle)'};
                      color:#fff;
                    ">${fee} C</button>`).join('')}
                </div>
              </div>` : ''}

            <button type="button" class="btn-primary" style="padding:12px;" onclick="createFriendsLudoRoom()">
              🎲 Create Friends Room ${lState.frType === 'paid' ? `(${lState.frFee} C)` : '(FREE)'}
            </button>
          </div>
        `}
      </div>
    `;
  }

  window._refreshPublicLudoLobby = async function () { await _loadPublicWaitingRooms(); _renderLudoLobby(); };
  window.setLudoLobbyTab = function (t) { lState.lobbyTab = t; _renderLudoLobby(); };
  window.setLudoPubOpt = function (k, v) { lState[k] = v; _renderLudoLobby(); };
  window.setLudoFrOpt = function (k, v) { lState[k] = v; _renderLudoLobby(); };

  window.getActiveLudoRoom = function () {
    return lState.activeRoom || null;
  };

  window.cycleLudoBoardTheme = function () {
    const keys = Object.keys(BOARD_THEMES);
    const idx = keys.indexOf(lState.boardTheme);
    lState.boardTheme = keys[(idx + 1) % keys.length];
    try { localStorage.setItem('sz_ludo_theme', lState.boardTheme); } catch {}
    showToast(`Board Theme: ${BOARD_THEMES[lState.boardTheme].label}`, 'info');
    _renderActiveRoom();
  };

  window.startPublicLudoMatch = async function (withBot) {
    if (!requireLogin('play Ludo')) return;
    try {
      const { data, error } = await sb.rpc('join_or_create_public_ludo_v2', {
        p_match_type: lState.pubType,
        p_entry_fee: lState.pubType === 'paid' ? lState.pubFee : 0,
        p_max_players: lState.pubPlayers,
        p_with_bot: Boolean(withBot),
        p_win_tokens: lState.pubWinTokens,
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
      const { data, error } = await sb.rpc('create_friend_ludo_room_v2', {
        p_max_players: lState.frPlayers,
        p_match_type: lState.frType,
        p_entry_fee: lState.frType === 'paid' ? lState.frFee : 0,
        p_title: lState.frType === 'paid' ? `Friends Ludo (${lState.frFee} C)` : 'Friends Ludo (Free)',
        p_win_tokens: lState.frWinTokens,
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
      openOverlay('LUDO ARENA', `<div id="ludoArenaRoot"><div class="skel-box" style="height:220px;"></div></div>`);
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
    document.body.classList.add('sz-ludo-open');
    const overlayOpen = document.getElementById('overlayScreen')?.classList.contains('open');
    if (!document.getElementById('ludoArenaRoot') || !overlayOpen) {
      openOverlay('LUDO ARENA', `<div id="ludoArenaRoot"><div class="skel-box" style="height:220px;"></div></div>`);
    }
    clearInterval(lState.tickTimer);
    clearInterval(lState.animTimer);
    if (lState.roomChannel) { try { sb.removeChannel(lState.roomChannel); } catch {} lState.roomChannel = null; }
    lState.activeTableId = null;
    lState.visualTokens = {};
    lState.lastMsgCount = 0;
    lState.unreadChat = 0;
    await _fetchRoomBundle(roomId);
    const st = lState.activeRoom?.status;
    if (st === 'waiting' || st === 'playing') {
      if (window.setMyPresenceStatus && lState.activeRoom) {
        window.setMyPresenceStatus('in_ludo', lState.activeRoom.room_code);
      }
      _subscribeRoomRealtime(roomId);
      _startTicker();
    }
    _renderActiveRoom();
  };

  function _syncVisualTokensAndAnimate(newPlayers) {
    let anyMoved = false;
    let movedStep = null;

    newPlayers.forEach((p) => {
      const target = Array.isArray(p.tokens) ? p.tokens.map(Number) : [-1, -1, -1, -1];
      const prev = lState.visualTokens[p.id];
      if (!prev) {
        lState.visualTokens[p.id] = [...target];
        return;
      }
      for (let i = 0; i < 4; i++) {
        if (prev[i] !== target[i]) {
          if (target[i] === -1 && prev[i] >= 0) {
            _sfx.capture();
            lState.visualTokens[p.id][i] = -1;
          } else if (prev[i] === -1 && target[i] === 0) {
            _sfx.step();
            lState.visualTokens[p.id][i] = 0;
          } else if (target[i] > prev[i] && target[i] - prev[i] <= 6) {
            anyMoved = true;
            movedStep = { pid: p.id, idx: i, from: prev[i], to: target[i] };
          } else {
            lState.visualTokens[p.id][i] = target[i];
          }
        }
      }
    });

    if (anyMoved && movedStep) {
      clearInterval(lState.animTimer);
      let cur = movedStep.from;
      lState.animTimer = setInterval(() => {
        cur++;
        if (lState.visualTokens[movedStep.pid]) {
          lState.visualTokens[movedStep.pid][movedStep.idx] = cur;
        }
        _sfx.step();
        if (cur === 56) _sfx.home();
        _renderActiveRoom(true);
        if (cur >= movedStep.to) {
          clearInterval(lState.animTimer);
          lState.animTimer = null;
        }
      }, 85);
    }
  }

  async function _fetchRoomBundle(roomId) {
    if (lState.fetchPromise) return lState.fetchPromise;
    lState.fetchPromise = (async () => {
    try {
    const [rRes, tRes, pRes, mRes] = await Promise.all([
      sb.from('ludo_rooms').select('*').eq('id', roomId).single(),
      sb.from('ludo_tables').select('*').eq('room_id', roomId).order('round_no').order('table_no'),
      sb.from('ludo_players').select('*').eq('room_id', roomId).gte('round_no', 1).order('round_no').order('seat_index').order('joined_at'),
      sb.from('ludo_messages').select('*').eq('room_id', roomId).order('created_at', { ascending: true }).limit(80),
    ]);
    if (rRes.error) return;
    const prevRoomStatus = lState.activeRoom?.status;
    lState.activeRoom = rRes.data;
    lState.tables = tRes.data || [];
    lState.players = pRes.data || [];
    const nextMsgs = mRes.data || [];

    if (lState.lastMsgCount > 0 && nextMsgs.length > lState.lastMsgCount) {
      const latest = nextMsgs[nextMsgs.length - 1];
      if (latest && !latest.is_system && latest.user_id !== state.session?.user?.id) {
        if (!lState.chatOpen) lState.unreadChat++;
        showToast(`💬 ${latest.sender_name}: ${latest.message}`, 'info');
      }
    }
    lState.messages = nextMsgs;
    lState.lastMsgCount = nextMsgs.length;

    _syncVisualTokensAndAnimate(lState.players);
    if (prevRoomStatus === 'playing' && lState.activeRoom?.status === 'completed') {
      _sfx.win();
    }

    const uid = state.session?.user?.id;
    const myTbl = lState.players.find((p) => p.user_id === uid && p.table_id);
    if (myTbl && !lState.activeTableId) {
      lState.activeTableId = myTbl.table_id;
    } else if (!lState.activeTableId && lState.tables.length > 0) {
      lState.activeTableId = lState.tables[0].id;
    }
    } finally {
      lState.fetchPromise = null;
    }
    })();
    return lState.fetchPromise;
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

  function _onRoomChange(roomId) {
    if (!lState.activeRoom || lState.activeRoom.id !== roomId) return;
    clearTimeout(lState.roomSyncTimer);
    lState.roomSyncTimer = setTimeout(async () => {
      if (!lState.activeRoom || lState.activeRoom.id !== roomId) return;
      const prevStatus = lState.activeRoom.status;
      await _fetchRoomBundle(roomId);
      if (prevStatus !== 'completed' && lState.activeRoom?.status === 'completed') {
        syncAllData();
      }
      _renderActiveRoom();
    }, 90);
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
            } catch {} finally { lState.botPending = false; }
          }
        }
        return;
      }

      const tbl = lState.tables.find((t) => t.id === lState.activeTableId);
      if (!tbl || tbl.status !== 'playing') return;

      const cdEl = document.getElementById('ludoTurnTimer');
      const barEl = document.getElementById('ludoTurnProgress');
      const msLeft = tbl.turn_deadline_at ? (new Date(tbl.turn_deadline_at).getTime() - Date.now()) : 20000;
      const secs = Math.max(0, Math.ceil(msLeft / 1000));
      if (cdEl) cdEl.textContent = `${secs}s`;
      if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, (secs / 22) * 100))}%`;

      const curPlayer = lState.players.find((p) => p.table_id === tbl.id && p.seat_index === tbl.current_seat && !p.is_eliminated);
      if (!curPlayer || lState.botPending) return;

      const shouldAct = curPlayer.is_bot || msLeft <= -500;
      if (shouldAct) {
        lState.botPending = true;
        try {
          const prevStatus = lState.activeRoom?.status;
          await sb.rpc('play_ludo_bot_or_timeout', { p_table_id: tbl.id });
          await _fetchRoomBundle(lState.activeRoom.id);
          if (prevStatus !== 'completed' && lState.activeRoom?.status === 'completed') {
            syncAllData();
          }
          _renderActiveRoom();
        } catch {} finally { lState.botPending = false; }
      }
    }, 850);
  }

  function _renderActiveRoom(boardOnly = false) {
    const root = document.getElementById('ludoArenaRoot');
    const room = lState.activeRoom;
    if (!root || !room) return;

    if (boardOnly) {
      const slot = document.getElementById('szLudoBoardSlot');
      const tbl = lState.tables.find((t) => t.id === lState.activeTableId) || lState.tables[0];
      if (slot && tbl) {
        const tPlayers = lState.players.filter((p) => p.table_id === tbl.id).sort((a, b) => a.seat_index - b.seat_index);
        const me = tPlayers.find((p) => p.user_id === state.session?.user?.id);
        const curPlayer = tPlayers.find((p) => p.seat_index === tbl.current_seat && !p.is_eliminated);
        const isMyTurn = Boolean(tbl.status === 'playing' && me && curPlayer && me.id === curPlayer.id && !me.is_eliminated);
        slot.innerHTML = _renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn);
        return;
      }
    }

    const chatInp = document.getElementById('ludoChatInput');
    const hadFocus = chatInp && document.activeElement === chatInp;
    const chatDraft = chatInp ? chatInp.value : '';
    const chatSelStart = hadFocus ? chatInp.selectionStart : null;
    const chatSelEnd = hadFocus ? chatInp.selectionEnd : null;

    if (room.status === 'waiting') {
      _renderWaitingLobbyHtml(root, room);
    } else {
      _renderPlayingOrCompletedHtml(root, room);
    }

    if (chatDraft || hadFocus) {
      const nextInp = document.getElementById('ludoChatInput');
      if (nextInp) {
        if (chatDraft) nextInp.value = chatDraft;
        if (hadFocus) {
          try {
            nextInp.focus({ preventScroll: true });
            if (typeof chatSelStart === 'number' && typeof nextInp.setSelectionRange === 'function') {
              nextInp.setSelectionRange(chatSelStart, chatSelEnd ?? chatSelStart);
            }
          } catch {}
        }
      }
    }
  }

  function _renderVoiceBarHtml(roomId) {
    const peerIds = Object.keys(lState.peers);
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 9px;border-radius:11px;background:rgba(15,23,42,0.9);border:1px solid ${lState.voiceActive ? 'rgba(16,185,129,0.55)' : 'var(--border-subtle)'};">
        <div style="display:flex;align-items:center;gap:7px;min-width:0;">
          <span style="font-size:15px;">${lState.voiceActive ? '🎙️' : '🎧'}</span>
          <div style="min-width:0;">
            <div class="font-bold" style="font-size:11px;">${lState.voiceActive ? `Voice Live (${peerIds.length + 1})` : 'Voice Chat'}</div>
            <div style="font-size:9.5px;color:var(--text-muted);">${lState.voiceActive ? 'Tap peer badge to mute' : 'Talk with players'}</div>
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;">
          <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:11px;" onclick="toggleLudoSfx()" title="Game Sound">${lState.sfxOn ? '🔔' : '🔕'}</button>
          ${lState.voiceActive ? `
            <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;border-color:${lState.voiceMuted ? 'rgba(239,68,68,0.5)' : 'rgba(16,185,129,0.5)'};color:${lState.voiceMuted ? '#fca5a5' : '#6ee7b7'};" onclick="toggleLudoVoiceMute()">${lState.voiceMuted ? 'Mic Off' : 'Mic On'}</button>
            <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" onclick="toggleLudoVoiceDeafen()">${lState.voiceDeafened ? '🔇' : '🔊'}</button>
            <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;color:#fca5a5;" onclick="leaveLudoVoice()">End</button>
          ` : `
            <button type="button" class="btn-purple" style="padding:4px 10px;font-size:10.5px;" onclick="joinLudoVoice('${escJs(roomId)}')">🎙️ Join</button>
          `}
        </div>
      </div>
      ${lState.voiceActive && peerIds.length > 0 ? `
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          ${peerIds.map((pid) => {
            const pObj = lState.peers[pid];
            return `<button type="button" onclick="togglePeerMute('${escJs(pid)}')" class="chip" style="cursor:pointer;border-color:${pObj.mutedByMe ? 'rgba(239,68,68,0.45)' : 'rgba(16,185,129,0.45)'};color:${pObj.mutedByMe ? '#fca5a5' : '#a7f3d0'};">${pObj.mutedByMe ? '🔇' : '🔊'} ${esc(pObj.name || 'Player')}</button>`;
          }).join('')}
        </div>` : ''}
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
        <div class="card" style="background:linear-gradient(135deg,#1e1b4b,#064e3b);border-color:rgba(251,191,36,0.4);padding:14px;">
          <div class="flex-between gap-8">
            <div>
              <span class="game-tag">${esc(room.visibility.toUpperCase())} • ${room.entry_fee === 0 ? 'FREE' : `${room.entry_fee} C ENTRY`} • ${Number(room.win_tokens) === 2 ? '⚡ 2 PAWNS' : '👑 4 PAWNS'}</span>
              <div style="font-size:17px;font-weight:900;margin-top:6px;">${esc(room.title)}</div>
              <div class="text-xs text-muted mt-6">${joined.length} / ${room.max_players} Joined • Auto-refund in <strong id="ludoWaitExpiry">${mm}:${ss}</strong></div>
              ${splitPreview ? `<div class="text-xs text-gold mt-6">${splitPreview}</div>` : ''}
            </div>
            <button type="button" class="match-id-pill" style="font-size:14px;padding:8px 12px;" onclick="copyText('${escJs(room.room_code)}', 'Room Code ${escJs(room.room_code)} copied!')">${esc(room.room_code)} 📋</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            ${isHost && joined.length >= 2 ? `<button type="button" class="btn-primary" style="flex:1;" onclick="startFriendsLudoNow('${escJs(room.id)}')">🚀 Start Match Now (${joined.length}P)</button>` : ''}
            <button type="button" class="btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.4);" onclick="leaveWaitingLudo('${escJs(room.id)}')">Leave${room.entry_fee > 0 ? ' &amp; Refund' : ''}</button>
          </div>
        </div>

        ${_renderVoiceBarHtml(room.id)}

        <div class="card" style="padding:11px;">
          <div class="text-xs font-bold text-muted" style="margin-bottom:8px;">PLAYERS IN LOBBY (${joined.length}/${room.max_players})</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            ${joined.map((p, idx) => {
              const cm = COLOR_META[idx % 4];
              return `
                <div style="display:flex;align-items:center;gap:8px;background:var(--bg-app);padding:8px 10px;border-radius:11px;border:1px solid var(--border-subtle);">
                  <div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,${cm.gradA},${cm.gradB});display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;color:#fff;flex-shrink:0;">${esc((p.display_name || 'P')[0].toUpperCase())}</div>
                  <div style="min-width:0;">
                    <div class="font-bold" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.display_name)}</div>
                    <div style="font-size:9.5px;color:var(--text-muted);">${p.user_id === room.host_user_id ? '👑 Host' : '✓ Ready'}</div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>

        ${invitableFriends.length > 0 ? `
          <div class="card" style="padding:11px;">
            <div class="text-xs font-bold text-muted" style="margin-bottom:7px;">INVITE FRIENDS (1-TAP)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${invitableFriends.map((f) => `
                <button type="button" class="btn-purple" style="padding:5px 10px;font-size:11px;" onclick="sendLudoInviteToFriend('${escJs(f.user_id)}','${escJs(room.room_code)}')">+ ${esc(f.full_name)}</button>
              `).join('')}
            </div>
          </div>` : ''}

        ${_renderLudoChatBoxHtml(room.id, null, true)}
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
    const pctLeft = Math.max(0, Math.min(100, (msLeft / 22) * 100));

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

    const allRanked = [...lState.players]
      .filter((p) => Number(p.round_no) === 1)
      .sort((a, b) => {
        if (room.status === 'completed') return (a.rank_pos || 99) - (b.rank_pos || 99);
        return (Number(b.score) || 0) - (Number(a.score) || 0);
      });
    const winGoal = Number(room.win_tokens) === 2 ? 2 : 4;
    const thMeta = BOARD_THEMES[lState.boardTheme] || BOARD_THEMES.obsidian;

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
              <div class="flex-between text-xs" style="background:var(--bg-app);padding:6px 9px;border-radius:9px;border:1px solid ${rk <= 4 && p.prize_won > 0 ? 'rgba(16,185,129,0.45)' : 'var(--border-subtle)'};">
                <div><strong>#${rk}</strong> ${esc(p.display_name)} ${p.user_id === uid ? '<span class="text-gold">(You)</span>' : ''}</div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="text-muted">${Number(p.score) || 0} pts</span>
                  ${Number(p.prize_won) > 0 ? `<span class="text-green font-bold">+${p.prize_won} C</span>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>` : '';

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
      const confetti = ['#fbbf24', '#10b981', '#f97316', '#38bdf8', '#c084fc'].map((col, idx) =>
        `<span style="position:absolute;top:0;left:${12 + idx * 19}%;width:8px;height:12px;border-radius:2px;background:${col};animation:szConfettiFall ${1.3 + idx * 0.2}s ease-out infinite;"></span>`
      ).join('');
      bannerHtml = `
        <div class="card" style="position:relative;overflow:hidden;background:linear-gradient(135deg,${iWonPrize ? '#065f46,#047857' : '#312e81,#1e1b4b'});border-color:${iWonPrize ? '#34d399' : '#a78bfa'};text-align:center;">
          ${iWonPrize ? confetti : ''}
          <div style="position:relative;z-index:2;">
            <div style="font-size:30px;">🏆</div>
            <div style="font-size:17px;font-weight:900;">${myRow?.rank_pos === 1 ? 'VICTORY! YOU FINISHED #1!' : iWonPrize ? `YOU FINISHED #${myRow.rank_pos} (+${myRow.prize_won} C)!` : `${esc(topWinner?.display_name || 'Champion')} Finished #1!`}</div>
            <div class="text-xs mt-6" style="color:#fde68a;">${room.prize_pool > 0 ? `${room.prize_pool} C Prize Pool automatically credited!` : 'Official win recorded on Ludo Leaderboard!'}</div>
            <button type="button" class="btn-primary mt-10" style="width:100%;" onclick="exitCompletedLudo()">Play Again / Lobby</button>
          </div>
        </div>`;
    }

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div class="flex-between gap-8">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="font-black" style="font-size:13px;">${esc(room.title)}</span>
            <span class="match-id-pill">${esc(room.room_code)}</span>
            <span class="badge-mode" title="Pawns needed Home to win">${winGoal === 2 ? '⚡ 2 Home Wins' : '👑 4 Home Wins'}</span>
            ${room.prize_pool > 0 ? `<span class="badge-mode">🏆 ${room.prize_pool} C</span>` : ''}
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" onclick="cycleLudoBoardTheme()" title="Switch Board Theme">🎨 ${esc(thMeta.label.split(' ')[0])}</button>
            <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:10.5px;position:relative;" onclick="toggleLudoChatDrawer()">
              💬 Chat ${lState.unreadChat > 0 ? `<span style="background:#ef4444;color:#fff;border-radius:999px;padding:0 5px;font-size:9px;margin-left:3px;">${lState.unreadChat}</span>` : ''}
            </button>
            ${tbl && tbl.status === 'playing' && me && !me.is_eliminated
              ? `<button type="button" class="btn-ghost" style="padding:4px 9px;font-size:10.5px;color:#fca5a5;" onclick="forfeitActiveLudo('${escJs(tbl.id)}')">Forfeit</button>`
              : `<button type="button" class="btn-ghost" style="padding:4px 9px;font-size:10.5px;" onclick="exitCompletedLudo()">Lobby</button>`}
          </div>
        </div>

        ${bracketHtml}
        ${bannerHtml}
        ${_renderVoiceBarHtml(room.id)}

        ${lState.chatOpen ? _renderLudoChatBoxHtml(room.id, tbl?.id || null, false) : ''}

        ${tbl ? `
          <!-- Pro Player HUD Strip -->
          <div style="display:grid;grid-template-columns:repeat(${Math.max(2, tPlayers.length)},1fr);gap:6px;">
            ${tPlayers.map((p) => {
              const cm = COLOR_META[p.color_index % 4];
              const isTurn = tbl.status === 'playing' && curPlayer && curPlayer.id === p.id;
              const finishedCnt = (Array.isArray(p.tokens) ? p.tokens : []).filter((v) => Number(v) === 56).length;
              return `
                <div style="
                  padding:7px 6px;border-radius:12px;background:${isTurn ? cm.light : 'var(--bg-card)'};
                  border:1.5px solid ${isTurn ? cm.hex : 'var(--border-subtle)'};
                  box-shadow:${isTurn ? `0 0 14px ${cm.light}` : 'none'};
                  opacity:${p.is_eliminated ? '0.42' : '1'};position:relative;overflow:hidden;
                ">
                  <div style="display:flex;align-items:center;gap:5px;justify-content:center;">
                    <span style="width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,${cm.gradA},${cm.gradB});display:inline-flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:900;color:#fff;flex-shrink:0;">${esc((p.display_name || 'P')[0].toUpperCase())}</span>
                    <span style="font-size:11px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.display_name)}</span>
                  </div>
                  <div style="font-size:9.5px;color:var(--text-secondary);margin-top:3px;text-align:center;">
                    ${p.is_eliminated ? 'Out' : p.rank_pos === 1 ? '🏆 #1' : `🏠 ${finishedCnt}/${winGoal} • ${Number(p.score) || 0}p${isTurn ? ` • <strong id="ludoTurnTimer" style="color:#fde047;">${msLeft}s</strong>` : ''}`}
                  </div>
                  ${isTurn ? `<div style="position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,0.1);"><div id="ludoTurnProgress" style="height:100%;width:${pctLeft}%;background:${cm.hex};transition:width 0.8s linear;"></div></div>` : ''}
                </div>`;
            }).join('')}
          </div>

          <!-- 3D-Styled Interactive 15x15 Ludo Board -->
          <div id="szLudoBoardSlot">
            ${_renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn)}
          </div>

          <!-- Pro Dice & Action Tray -->
          <div class="card" style="padding:10px 13px;display:flex;align-items:center;justify-content:space-between;gap:12px;background:linear-gradient(135deg,#1e1b2e,#141422);border-color:${isMyTurn ? 'rgba(251,191,36,0.55)' : 'var(--border-subtle)'};">
            <div style="min-width:0;flex:1;">
              <div class="text-xs font-black" style="color:#fde68a;">${esc(tbl.last_event || 'Roll the dice!')}</div>
              <div class="text-xs text-muted mt-6" style="font-size:10.5px;">
                ${tbl.status !== 'playing'
                  ? 'Table finished!'
                  : isMyTurn
                    ? (tbl.turn_phase === 'roll' ? '👉 Your Turn! Tap the Dice to roll.' : `🎯 Rolled ${tbl.dice_value}! Tap any glowing pawn.`)
                    : `⏳ ${esc(curPlayer?.display_name || 'Opponent')}'s turn...`}
              </div>
            </div>
            <button type="button" onclick="rollMyLudoDice('${escJs(tbl.id)}')"
              ${isMyTurn && tbl.turn_phase === 'roll' && !lState.rolling ? '' : 'disabled'}
              class="sz-ludo-dice-box ${isMyTurn && tbl.turn_phase === 'roll' ? 'my-roll' : ''} ${lState.rolling ? 'rolling' : ''}"
              aria-label="Roll Dice">
              ${_renderDiceFaceSvg(tbl.dice_value || 6)}
            </button>
          </div>
        ` : ''}

        ${standingsHtml}
      </div>
    `;
  }

  function _renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn) {
    const th = BOARD_THEMES[lState.boardTheme] || BOARD_THEMES.obsidian;
    const cells = [];
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8) || (r >= 6 && r <= 8 && c >= 6 && c <= 8)) {
          continue;
        }
        let fill = th.cellFill;
        let label = '';
        let labelCol = th.starText;
        if (r === 7 && c >= 1 && c <= 5) fill = '#fecaca';
        else if (c === 7 && r >= 1 && r <= 5) fill = '#a7f3d0';
        else if (r === 7 && c >= 9 && c <= 13) fill = '#fde68a';
        else if (c === 7 && r >= 9 && r <= 13) fill = '#bfdbfe';
        else if (r === 6 && c === 1) { fill = '#ef4444'; label = '★'; labelCol = '#ffffff'; }
        else if (r === 1 && c === 8) { fill = '#10b981'; label = '★'; labelCol = '#ffffff'; }
        else if (r === 8 && c === 13) { fill = '#f59e0b'; label = '★'; labelCol = '#ffffff'; }
        else if (r === 13 && c === 6) { fill = '#3b82f6'; label = '★'; labelCol = '#ffffff'; }

        // Entry arrows into home stretch
        if (r === 7 && c === 0) { label = '➜'; labelCol = '#dc2626'; }
        else if (r === 0 && c === 7) { label = '⬇'; labelCol = '#059669'; }
        else if (r === 7 && c === 14) { label = '⬅'; labelCol = '#d97706'; }
        else if (r === 14 && c === 7) { label = '⬆'; labelCol = '#2563eb'; }

        const gIdx = TRACK_52.findIndex(([tr, tc]) => tr === r && tc === c);
        if (STAR_GLOBALS.has(gIdx)) {
          fill = th.starFill;
          label = '✦';
          labelCol = th.starText;
        }
        cells.push(`<rect x="${c * 10}" y="${r * 10}" width="10" height="10" fill="${fill}" stroke="${th.cellStroke}" stroke-width="0.38" />`);
        if (label) {
          cells.push(`<text x="${c * 10 + 5}" y="${r * 10 + 6.9}" text-anchor="middle" font-size="6.2" fill="${labelCol}" font-weight="900">${label}</text>`);
        }
      }
    }

    const coordMap = {};
    tPlayers.forEach((p) => {
      if (p.is_eliminated) return;
      const toks = lState.visualTokens[p.id] || (Array.isArray(p.tokens) ? p.tokens : [-1, -1, -1, -1]);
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
        const cIdx = p.color_index % 4;
        const canMove = Boolean(isMyTurn && me && me.id === p.id && tbl.turn_phase === 'move' && _isTokenLegal(pos, tbl.dice_value));
        const dx = count > 1 ? ((gi % 2 === 0 ? -1 : 1) * 1.8) : 0;
        const dy = count > 2 ? (gi < 2 ? -1.8 : 1.8) : 0;
        const cx = cc * 10 + 5 + dx;
        const cy = rr * 10 + 5 + dy;
        const sc = count > 1 ? 0.8 : 1.0;

        tokenEls.push(`
          <g transform="translate(${cx},${cy}) scale(${sc})" ${canMove ? `onclick="moveMyLudoToken('${escJs(tbl.id)}',${idx})" style="cursor:pointer;"` : ''}>
            ${canMove ? `<circle class="sz-pawn-halo" cx="0" cy="0" r="5.6" fill="rgba(253,224,71,0.22)" stroke="#fde047" stroke-width="1.4" />` : ''}
            <ellipse cx="0" cy="2.9" rx="3.4" ry="1.4" fill="rgba(0,0,0,0.42)" />
            <path d="M 0 -4.8 C 2.7 -4.8 4.1 -2.2 3.3 0.6 C 2.8 2.2 1.8 3.2 0 3.2 C -1.8 3.2 -2.8 2.2 -3.3 0.6 C -4.1 -2.2 -2.7 -4.8 0 -4.8 Z" fill="url(#szPawnGrad${cIdx})" stroke="#ffffff" stroke-width="0.95" />
            <circle cx="-0.9" cy="-2.2" r="1.1" fill="rgba(255,255,255,0.65)" />
            <circle cx="0" cy="-0.4" r="1.4" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.6" />
          </g>
        `);
      });
    });

    return `
      <div class="sz-ludo-board-frame" style="background:${th.frameBg};border-color:${th.frameBorder};">
        <svg viewBox="0 0 150 150" style="width:100%;height:auto;display:block;border-radius:12px;">
          <defs>
            ${COLOR_META.map((cm, idx) => `
              <radialGradient id="szPawnGrad${idx}" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stop-color="${cm.gradA}" />
                <stop offset="100%" stop-color="${cm.gradB}" />
              </radialGradient>
              <linearGradient id="szBaseGrad${idx}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${cm.gradA}" />
                <stop offset="100%" stop-color="${cm.gradB}" />
              </linearGradient>
            `).join('')}
          </defs>

          <!-- 4 Corner Luxury Yards -->
          <rect x="0" y="0" width="60" height="60" fill="url(#szBaseGrad0)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="8" y="8" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <circle cx="20" cy="20" r="6.3" fill="#fee2e2" stroke="#ef4444" stroke-width="1" /><circle cx="40" cy="20" r="6.3" fill="#fee2e2" stroke="#ef4444" stroke-width="1" />
          <circle cx="20" cy="40" r="6.3" fill="#fee2e2" stroke="#ef4444" stroke-width="1" /><circle cx="40" cy="40" r="6.3" fill="#fee2e2" stroke="#ef4444" stroke-width="1" />

          <rect x="90" y="0" width="60" height="60" fill="url(#szBaseGrad1)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="98" y="8" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <circle cx="110" cy="20" r="6.3" fill="#d1fae5" stroke="#10b981" stroke-width="1" /><circle cx="130" cy="20" r="6.3" fill="#d1fae5" stroke="#10b981" stroke-width="1" />
          <circle cx="110" cy="40" r="6.3" fill="#d1fae5" stroke="#10b981" stroke-width="1" /><circle cx="130" cy="40" r="6.3" fill="#d1fae5" stroke="#10b981" stroke-width="1" />

          <rect x="90" y="90" width="60" height="60" fill="url(#szBaseGrad2)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="98" y="98" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <circle cx="110" cy="110" r="6.3" fill="#fef3c7" stroke="#f59e0b" stroke-width="1" /><circle cx="130" cy="110" r="6.3" fill="#fef3c7" stroke="#f59e0b" stroke-width="1" />
          <circle cx="110" cy="130" r="6.3" fill="#fef3c7" stroke="#f59e0b" stroke-width="1" /><circle cx="130" cy="130" r="6.3" fill="#fef3c7" stroke="#f59e0b" stroke-width="1" />

          <rect x="0" y="90" width="60" height="60" fill="url(#szBaseGrad3)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="8" y="98" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <circle cx="20" cy="110" r="6.3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" /><circle cx="40" cy="110" r="6.3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />
          <circle cx="20" cy="130" r="6.3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" /><circle cx="40" cy="130" r="6.3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />

          <!-- Track & Home Stretches -->
          ${cells.join('')}

          <!-- Center Home Goal Triangles -->
          <polygon points="60,60 75,75 60,90" fill="url(#szBaseGrad0)" stroke="#1e293b" stroke-width="0.6" />
          <polygon points="60,60 90,60 75,75" fill="url(#szBaseGrad1)" stroke="#1e293b" stroke-width="0.6" />
          <polygon points="90,60 90,90 75,75" fill="url(#szBaseGrad2)" stroke="#1e293b" stroke-width="0.6" />
          <polygon points="60,90 90,90 75,75" fill="url(#szBaseGrad3)" stroke="#1e293b" stroke-width="0.6" />
          <circle cx="75" cy="75" r="6.5" fill="${th.centerFill}" stroke="${th.centerStroke}" stroke-width="1.2" />
          <text x="75" y="77.2" text-anchor="middle" font-size="6.2">👑</text>

          <!-- Animated 3D Tokens -->
          ${tokenEls.join('')}
        </svg>
      </div>
    `;
  }

  function _renderLudoChatBoxHtml(roomId, tableId, alwaysOpen = false) {
    const uid = state.session?.user?.id;
    const msgs = (lState.messages || []).slice(-35);
    return `
      <div class="card" style="padding:10px 11px;display:flex;flex-direction:column;gap:8px;background:#121521;border-color:rgba(167,139,250,0.35);">
        <div class="flex-between">
          <span class="text-xs font-bold text-muted">💬 ROOM CHAT</span>
          <div style="display:flex;gap:4px;">
            ${['GG!', 'Nice! 🔥', 'Lucky 6 🎲', 'Hurry ⏱️'].map((q) => `
              <button type="button" onclick="sendQuickLudoMsg('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}','${escJs(q)}')" style="padding:2px 7px;border-radius:999px;font-size:9.5px;background:var(--bg-app);border:1px solid var(--border-subtle);color:var(--text-secondary);">${esc(q)}</button>
            `).join('')}
            ${!alwaysOpen ? `<button type="button" onclick="toggleLudoChatDrawer()" style="padding:2px 6px;border-radius:6px;font-size:10px;background:rgba(255,255,255,0.08);color:#fff;">✕</button>` : ''}
          </div>
        </div>
        <div id="ludoChatList" class="sz-wa-bg" style="max-height:125px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding:8px;">
          ${msgs.length === 0
            ? `<div class="text-xs text-muted">Say hi to players in this room...</div>`
            : msgs.map((m) => `
                <div style="font-size:11.5px;line-height:1.35;color:${m.is_system ? '#fde047' : '#e2e8f0'};">
                  ${m.is_system ? '' : `<strong style="color:${m.user_id === uid ? '#6ee7b7' : '#c4b5fd'};">${esc(m.sender_name)}:</strong> `}
                  <span>${esc(m.message)}</span>
                </div>`).join('')}
        </div>
        <div style="display:flex;gap:7px;align-items:center;">
          <input id="ludoChatInput" class="form-input" style="height:36px;box-sizing:border-box;border-radius:999px;padding:0 13px;font-size:12px;" placeholder="Type chat message..." maxlength="300" onkeydown="if(event.key==='Enter') sendLudoChatFromInput('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}')" />
          <button type="button" class="btn-purple" style="height:36px;box-sizing:border-box;padding:0 14px;border-radius:999px;font-size:11.5px;flex-shrink:0;" onclick="sendLudoChatFromInput('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}')">Send</button>
        </div>
      </div>
    `;
  }

  window.toggleLudoSfx = function () { lState.sfxOn = !lState.sfxOn; _renderActiveRoom(); };
  window.toggleLudoChatDrawer = function () {
    lState.chatOpen = !lState.chatOpen;
    if (lState.chatOpen) lState.unreadChat = 0;
    _renderActiveRoom();
    const cl = document.getElementById('ludoChatList');
    if (cl) cl.scrollTop = cl.scrollHeight;
  };
  window.selectLudoTable = function (tableId) { lState.activeTableId = tableId; _renderActiveRoom(); };

  window.rollMyLudoDice = async function (tableId) {
    if (lState.rolling) return;
    lState.rolling = true;
    _sfx.roll();
    _renderActiveRoom();
    try {
      const { error } = await sb.rpc('roll_ludo_dice', { p_table_id: tableId });
      if (error) throw error;
      await _fetchRoomBundle(lState.activeRoom.id);
    } catch (err) {
      showToast(err.message || 'Could not roll dice.', 'error');
    } finally {
      lState.rolling = false;
      _renderActiveRoom();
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
    await syncAllData();
    await window.openLudoArena(card, true);
  };

  window.sendLudoInviteToFriend = async function (friendUserId, roomCode) {
    try {
      const room = lState.activeRoom;
      await sb.rpc('send_friend_dm_v2', {
        p_friend_user_id: friendUserId,
        p_message: `🎲 Join my Ludo Room ${roomCode}!`,
        p_invite_room_code: roomCode,
        p_tour_id: null,
      });
      if (window.sendLiveLobbyBroadcast) {
        await window.sendLiveLobbyBroadcast(friendUserId, roomCode, Number(room?.entry_fee || 0));
      }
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

  // ==========================================================================
  // WEBRTC PEER-TO-PEER VOICE CHAT (FREE VIA SUPABASE REALTIME BROADCAST)
  // ==========================================================================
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
    } catch {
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
    if (lState.localStream) lState.localStream.getAudioTracks().forEach((t) => { t.enabled = !lState.voiceMuted; });
    _renderActiveRoom();
  };
  window.toggleLudoVoiceDeafen = function () {
    lState.voiceDeafened = !lState.voiceDeafened;
    Object.values(lState.peers).forEach((p) => { if (p.audioEl) p.audioEl.muted = lState.voiceDeafened || p.mutedByMe; });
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
