// ============================================================================
// SCRIMZONE ZUPEE LUDO SUPREME — OPEN START, TIMED MATCH, STEP SCORING,
// CAPTURE WIPEOUT, CORNER TURN-RING PODS, 2-12 FRIENDS, CHAT & WEBRTC VOICE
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

  const ZUPEE_TABLES = [
    { id: 'free-3m-2p', type: 'free', fee: 0, maxP: 2, dur: 180, tag: 'FREE PRACTICE', title: '1v1 Speed Blitz', prizeLabel: 'Practice • XP & Ranks', sub: 'Open Start • Instant Match' },
    { id: 'free-5m-4p', type: 'free', fee: 0, maxP: 4, dur: 300, tag: 'FREE 4-PLAYER', title: '4-Player Supreme', prizeLabel: 'Practice • Top 2 Bragging', sub: 'Open Start • 5 Min Timer' },
    { id: 'paid-10-2p', type: 'paid', fee: 10, maxP: 2, dur: 300, tag: '1v1 BATTLE', title: 'Mini Supreme 5m', prizeLabel: 'Win 18 C', sub: '1 Winner • 5 Min Highest Score' },
    { id: 'paid-10-4p', type: 'paid', fee: 10, maxP: 4, dur: 300, tag: '4P • 2 WINNERS', title: 'Quad Supreme 5m', prizeLabel: 'Pool 36 C', sub: '#1: 25 C • #2: 11 C' },
    { id: 'paid-25-2p', type: 'paid', fee: 25, maxP: 2, dur: 300, tag: '1v1 POPULAR', title: 'Pro Duel 5m', prizeLabel: 'Win 45 C', sub: '1 Winner • 5 Min Highest Score' },
    { id: 'paid-25-4p', type: 'paid', fee: 25, maxP: 4, dur: 480, tag: '4P • 2 WINNERS', title: 'Grand Quad 8m', prizeLabel: 'Pool 90 C', sub: '#1: 64 C • #2: 26 C' },
    { id: 'paid-50-2p', type: 'paid', fee: 50, maxP: 2, dur: 300, tag: 'HIGH STAKES', title: 'Supreme Elite 5m', prizeLabel: 'Win 90 C', sub: '1 Winner • 5 Min Highest Score' },
    { id: 'paid-100-2p', type: 'paid', fee: 100, maxP: 2, dur: 480, tag: 'VIP DUEL', title: 'Champion Table 8m', prizeLabel: 'Win 180 C', sub: '1 Winner • 8 Min Marathon' },
  ];

  // Lightweight Web Audio Sound Engine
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
    roll() { [240, 330, 280, 420].forEach((f, i) => _playTone(f, 0.045, 'triangle', 0.07, i * 0.04)); },
    step() { _playTone(540, 0.04, 'sine', 0.065); },
    capture() { _playTone(340, 0.12, 'sawtooth', 0.09); _playTone(160, 0.18, 'sawtooth', 0.09, 0.08); },
    home() { [523, 659, 784].forEach((f, i) => _playTone(f, 0.14, 'triangle', 0.09, i * 0.07)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => _playTone(f, 0.25, 'triangle', 0.11, i * 0.1)); },
  };

  const BOARD_THEMES = {
    zupee: {
      label: 'Zupee Classic',
      frameBg: 'linear-gradient(145deg,#3b2d54,#171332)',
      frameBorder: 'rgba(251,191,36,0.65)',
      cellFill: '#ffffff',
      cellStroke: '#cbd5e1',
      starFill: '#ede9fe',
      starText: '#5b21b6',
      yardInner: '#ffffff',
      yardStroke: 'rgba(0,0,0,0.14)',
      centerFill: '#1e1b4b',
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
    pubFilter: 'ALL',
    frPlayers: 12,
    frType: 'free',
    frFee: 10,
    frDuration: 300,
    boardTheme: (() => {
      try {
        const saved = localStorage.getItem('sz_ludo_theme');
        return saved && BOARD_THEMES[saved] ? saved : 'zupee';
      } catch { return 'zupee'; }
    })(),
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
    timeOutSettling: false,
    roomChannel: null,
    tickTimer: null,
    roomSyncTimer: null,
    fetchPromise: null,
    visualTokens: {},
    prevScores: {},
    scorePopText: '',
    scorePopId: 0,
    animTimer: null,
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
    if (pos < 0) return dice === 6;
    return pos >= 0 && pos + dice <= 56;
  }

  function _fmtClock(secs) {
    const s = Math.max(0, Math.floor(secs));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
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
      <svg viewBox="0 0 100 100" width="38" height="38" style="display:block;">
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

  window.getActiveLudoRoom = function () {
    return lState.activeRoom || null;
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
    lState.timeOutSettling = false;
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
    lState.prevScores = {};
    lState.scorePopText = '';
    lState.unreadChat = 0;
    lState.lastMsgCount = 0;
  };

  window.openLudoArena = async function (card, silentRefresh = false) {
    lState.card = card || lState.card;
    document.body.classList.add('sz-ludo-open');
    const overlayOpen = document.getElementById('overlayScreen')?.classList.contains('open');
    if (!silentRefresh || !overlayOpen || !document.getElementById('ludoArenaRoot')) {
      openOverlay(card?.name || 'LUDO SUPREME', `<div id="ludoArenaRoot"><div class="skel-box" style="height:220px;"></div></div>`);
    }
    if (!state.session?.user?.id) {
      const root = document.getElementById('ludoArenaRoot');
      if (root) {
        root.innerHTML = `
          <div class="card" style="text-align:center;padding:30px 16px;background:linear-gradient(145deg,#312e81,#0f172a);border-color:rgba(251,191,36,0.45);">
            <div style="font-size:40px;">🎲</div>
            <div style="font-size:19px;font-weight:900;margin-top:8px;">Zupee-Style Ludo Supreme</div>
            <p class="text-xs text-muted mt-6">Open Start • 5-Min Timed Battles • +1/Step • +56 Home • Capture wipes opponent pts!</p>
            <button type="button" class="btn-primary mt-14" onclick="openAuthModal('login','Sign in to play Ludo Supreme')">Sign In / Play Now</button>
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

  window.openZupeeRulesModal = function () {
    openModal('⚡ Ludo Supreme Rules', `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
        <div class="card" style="background:linear-gradient(135deg,#312e81,#1e1b4b);padding:11px;border-color:rgba(251,191,36,0.4);">
          <div class="font-black text-gold">🏆 Highest Score Wins at 00:00!</div>
          <div class="text-xs text-muted mt-6">No waiting to get a 6 — all 4 pawns start OPEN on your Start Star!</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="card" style="padding:10px;"><strong class="text-gold">+1 Point</strong><div class="text-xs text-muted mt-6">For every box moved forward</div></div>
          <div class="card" style="padding:10px;"><strong class="text-green">+56 Bonus</strong><div class="text-xs text-muted mt-6">Each pawn reaching Home + Extra Roll</div></div>
          <div class="card" style="padding:10px;"><strong class="text-red">Capture Wipe</strong><div class="text-xs text-muted mt-6">Cutting wipes opponent pawn pts + Extra Roll</div></div>
          <div class="card" style="padding:10px;"><strong style="color:#a78bfa;">15s • 3 Skips</strong><div class="text-xs text-muted mt-6">3 missed turns or three 6s skips / outs</div></div>
        </div>
        <button type="button" class="btn-primary" onclick="closeModal()">Got It — Let's Play!</button>
      </div>
    `);
  };

  function _renderLudoLobby() {
    const root = document.getElementById('ludoArenaRoot');
    if (!root) return;
    const bal = getTotalCoins();
    const isPub = lState.lobbyTab === 'public';
    const frCount = (window.getAcceptedFriendsList ? window.getAcceptedFriendsList() : []).length;
    const badgeCnt = window.getFriendsBadgeCount ? window.getFriendsBadgeCount() : 0;
    const estFrNet = lState.frType === 'free' ? 0 : Math.floor(lState.frFee * lState.frPlayers * 0.9);
    const f = lState.pubFilter || 'ALL';

    const filteredTables = ZUPEE_TABLES.filter((t) => {
      if (f === 'FREE') return t.type === 'free';
      if (f === '3M') return t.dur === 180;
      if (f === '5M') return t.dur === 300;
      if (f === '2P') return t.maxP === 2;
      if (f === '4P') return t.maxP === 4;
      return true;
    });

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:11px;">
        <!-- Zupee Supreme Hero Header -->
        <div class="card" style="background:linear-gradient(135deg,#2e1065,#4c1d95 52%,#1e1b4b);border-color:rgba(251,191,36,0.5);padding:13px;">
          <div class="flex-between gap-10">
            <div>
              <span class="game-tag" style="background:rgba(251,191,36,0.2);color:#fde047;border:1px solid rgba(251,191,36,0.4);">⚡ ZUPEE SUPREME • OPEN START</span>
              <div style="font-size:18px;font-weight:900;margin-top:5px;letter-spacing:0.2px;">🎲 Ludo Supreme Arena</div>
              <div class="text-xs" style="color:#ddd6fe;margin-top:2px;">+1/Step • +56 Home • Cut Wipes Opponent Pts</div>
            </div>
            <div style="text-align:right;background:rgba(0,0,0,0.38);padding:7px 11px;border-radius:12px;border:1px solid rgba(251,191,36,0.35);">
              <div style="font-size:9px;color:#fde68a;font-weight:800;">WALLET</div>
              <div class="font-black text-gold" style="font-size:15px;">${bal} C</div>
            </div>
          </div>
          <div style="display:flex;gap:7px;margin-top:10px;">
            <button type="button" class="btn-ghost" style="flex:1;padding:7px 10px;font-size:11.5px;background:rgba(16,185,129,0.16);border-color:rgba(16,185,129,0.45);color:#a7f3d0;" onclick="openFriendsModal()">
              👥 Friends Hub (${frCount}) ${badgeCnt > 0 ? `<span style="background:#ef4444;color:#fff;border-radius:999px;padding:1px 6px;font-size:9.5px;margin-left:4px;">${badgeCnt}</span>` : ''}
            </button>
            <button type="button" class="btn-ghost" style="padding:7px 10px;font-size:11px;background:rgba(251,191,36,0.12);border-color:rgba(251,191,36,0.4);color:#fde047;" onclick="openZupeeRulesModal()">? Rules</button>
            <button type="button" class="btn-ghost" style="padding:7px 10px;font-size:12px;background:rgba(255,255,255,0.06);" onclick="_refreshPublicLudoLobby()">↻</button>
          </div>
        </div>

        <!-- Quick Room Code Join Strip -->
        <div class="card" style="padding:9px 11px;display:flex;gap:7px;align-items:center;">
          <input id="ludoJoinCodeInput" class="form-input" style="padding:7px 10px;font-size:12px;text-transform:uppercase;letter-spacing:1px;" placeholder="Enter Friend Room Code (e.g. SZ42TJ)" maxlength="10" />
          <button type="button" class="btn-purple" style="padding:8px 13px;font-size:11.5px;flex-shrink:0;" onclick="joinLudoFromInput()">Join</button>
        </div>

        <div class="seg-tabs">
          <button type="button" class="seg-btn ${isPub ? 'active' : ''}" onclick="setLudoLobbyTab('public')">🏆 Tournaments</button>
          <button type="button" class="seg-btn ${!isPub ? 'active' : ''}" onclick="setLudoLobbyTab('friends')">👥 Play with Friends</button>
        </div>

        ${isPub ? `
          <!-- Zupee Filter Pills -->
          <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
            ${[
              { k: 'ALL', l: 'All' },
              { k: 'FREE', l: '🆓 Free' },
              { k: '3M', l: '⚡ 3m Blitz' },
              { k: '5M', l: '⏱️ 5m Classic' },
              { k: '2P', l: '1v1' },
              { k: '4P', l: '4-Player' },
            ].map((c) => `
              <button type="button" onclick="setZupeeFilter('${c.k}')" style="
                padding:5px 11px;border-radius:999px;font-size:10.5px;font-weight:800;white-space:nowrap;flex-shrink:0;
                background:${f === c.k ? 'linear-gradient(135deg,#fbbf24,#f59e0b)' : 'var(--bg-card)'};
                border:1px solid ${f === c.k ? '#fbbf24' : 'var(--border-subtle)'};
                color:${f === c.k ? '#111827' : 'var(--text-secondary)'};
              ">${c.l}</button>`).join('')}
          </div>

          <!-- Zupee Tournament Offer Cards -->
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${filteredTables.map((t) => `
              <div class="card" style="padding:11px 12px;background:linear-gradient(135deg,#1e1b4b,#141424);border-color:${t.type === 'free' ? 'rgba(16,185,129,0.4)' : 'rgba(251,191,36,0.35)'};">
                <div class="flex-between gap-8">
                  <div style="min-width:0;">
                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                      <span class="game-tag" style="background:${t.type === 'free' ? 'rgba(16,185,129,0.2)' : 'rgba(251,191,36,0.18)'};color:${t.type === 'free' ? '#6ee7b7' : '#fde047'};">${t.tag}</span>
                      <span class="badge-mode">⏱ ${Math.round(t.dur / 60)}m</span>
                      <span class="text-xs text-muted">${t.maxP}P</span>
                    </div>
                    <div style="font-size:14.5px;font-weight:900;margin-top:5px;">${t.prizeLabel}</div>
                    <div class="text-xs text-muted mt-6">${t.title} • ${t.sub}</div>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
                    <button type="button" onclick="playZupeeTable('${t.type}',${t.fee},${t.maxP},${t.dur},false)" style="
                      padding:8px 14px;border-radius:10px;font-weight:900;font-size:12px;cursor:pointer;
                      background:${t.type === 'free' ? 'linear-gradient(135deg,#10b981,#059669)' : 'linear-gradient(135deg,#fbbf24,#f59e0b)'};
                      color:${t.type === 'free' ? '#fff' : '#111827'};
                      box-shadow:0 4px 12px rgba(0,0,0,0.35);
                    ">${t.fee === 0 ? 'PLAY FREE' : `JOIN ${t.fee} C`}</button>
                    ${t.type === 'free' ? `
                      <button type="button" onclick="playZupeeTable('free',0,${t.maxP},${t.dur},true)" style="
                        padding:4px 8px;border-radius:8px;font-weight:800;font-size:10px;cursor:pointer;
                        background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);color:#e2e8f0;
                      ">🤖 vs Bot</button>` : ''}
                  </div>
                </div>
              </div>`).join('')}
          </div>

          <div class="card" style="padding:11px;">
            <div class="flex-between" style="margin-bottom:7px;">
              <span class="text-xs font-bold text-muted">LIVE &amp; WAITING TABLES</span>
              <span class="text-xs text-gold">${lState.publicRooms.length}</span>
            </div>
            ${lState.publicRooms.length === 0
              ? `<div class="text-xs text-muted">Tap any table above to start or open a new match!</div>`
              : `<div style="display:flex;flex-direction:column;gap:6px;">
                  ${lState.publicRooms.map((r) => `
                    <div class="flex-between" style="background:var(--bg-app);padding:8px 10px;border-radius:10px;border:1px solid var(--border-subtle);">
                      <div>
                        <div class="font-bold" style="font-size:12px;">${esc(r.title)}</div>
                        <div class="text-xs text-muted">${r.active_players.length}/${r.max_players} Joined • ${r.status.toUpperCase()}</div>
                      </div>
                      ${r.status === 'waiting'
                        ? `<button type="button" class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="playZupeeTable('${escJs(r.match_type)}',${Number(r.entry_fee)},${Number(r.max_players)},${Number(r.duration_sec || 300)},false)">Join</button>`
                        : `<span class="game-tag">Playing</span>`}
                    </div>`).join('')}
                </div>`}
          </div>
        ` : `
          <div class="card" style="display:flex;flex-direction:column;gap:12px;padding:14px;">
            <div style="background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.3);border-radius:11px;padding:10px 12px;">
              <div class="font-bold" style="font-size:12.5px;color:#6ee7b7;">🎯 2–12 Friends Simultaneous Zupee Match</div>
              <div class="text-xs text-muted mt-6" style="line-height:1.4;">All friends play simultaneously on synced timers — highest scores at 00:00 win unified Rank #1, #2, #3, #4 payouts automatically!</div>
            </div>

            <div>
              <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">MATCH TIMER</div>
              <div class="seg-tabs seg-tabs-3">
                <button type="button" class="seg-btn ${lState.frDuration === 180 ? 'active' : ''}" onclick="setLudoFrOpt('frDuration',180)">⚡ 3 Min</button>
                <button type="button" class="seg-btn ${lState.frDuration === 300 ? 'active' : ''}" onclick="setLudoFrOpt('frDuration',300)">⏱️ 5 Min</button>
                <button type="button" class="seg-btn ${lState.frDuration === 480 ? 'active' : ''}" onclick="setLudoFrOpt('frDuration',480)">🏆 8 Min</button>
              </div>
            </div>

            <div class="seg-tabs">
              <button type="button" class="seg-btn ${lState.frType === 'free' ? 'active' : ''}" onclick="setLudoFrOpt('frType','free')">🆓 Free Room</button>
              <button type="button" class="seg-btn ${lState.frType === 'paid' ? 'active' : ''}" onclick="setLudoFrOpt('frType','paid')">💎 Paid Room</button>
            </div>

            ${lState.frType === 'paid' ? `
              <div>
                <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">ENTRY FEE (Full Pot ~${estFrNet} C)</div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                  ${[10, 25, 50, 100].map((fee) => `
                    <button type="button" onclick="setLudoFrOpt('frFee',${fee})" style="
                      padding:9px 4px;border-radius:10px;font-weight:900;font-size:12px;
                      background:${lState.frFee === fee ? 'rgba(251,191,36,0.24)' : 'var(--bg-app)'};
                      border:1.5px solid ${lState.frFee === fee ? '#fbbf24' : 'var(--border-subtle)'};
                      color:${lState.frFee === fee ? '#fde047' : '#fff'};
                    ">${fee} C</button>`).join('')}
                </div>
              </div>` : ''}

            <div>
              <div class="text-xs font-bold text-muted" style="margin-bottom:6px;">MAX FRIENDS (2 to 12)</div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                ${[2, 4, 8, 12].map((n) => `
                  <button type="button" onclick="setLudoFrOpt('frPlayers',${n})" style="
                    padding:8px 4px;border-radius:10px;font-weight:800;font-size:11.5px;
                    background:${lState.frPlayers === n ? 'rgba(16,185,129,0.22)' : 'var(--bg-app)'};
                    border:1.5px solid ${lState.frPlayers === n ? '#34d399' : 'var(--border-subtle)'};
                    color:#fff;
                  ">${n}P</button>`).join('')}
              </div>
            </div>

            <button type="button" class="btn-primary" style="padding:12px;" onclick="createFriendsLudoRoom()">
              Create Room &amp; Invite Friends (${lState.frType === 'paid' ? `${lState.frFee} C` : 'FREE'})
            </button>
          </div>
        `}
      </div>
    `;
  }

  window.setLudoLobbyTab = function (tab) { lState.lobbyTab = tab; _renderLudoLobby(); };
  window.setZupeeFilter = function (f) { lState.pubFilter = f; _renderLudoLobby(); };
  window.setLudoFrOpt = function (k, v) { lState[k] = v; _renderLudoLobby(); };
  window._refreshPublicLudoLobby = async function () {
    await _loadPublicWaitingRooms();
    _renderLudoLobby();
  };

  window.cycleLudoBoardTheme = function () {
    const keys = Object.keys(BOARD_THEMES);
    const idx = keys.indexOf(lState.boardTheme);
    lState.boardTheme = keys[(idx + 1) % keys.length];
    try { localStorage.setItem('sz_ludo_theme', lState.boardTheme); } catch {}
    showToast(`Theme: ${BOARD_THEMES[lState.boardTheme].label}`, 'info');
    _renderActiveRoom();
  };

  window.playZupeeTable = async function (matchType, fee, maxPlayers, durationSec, withBot) {
    if (!requireLogin('play Ludo Supreme')) return;
    try {
      const { data, error } = await sb.rpc('join_or_create_zupee_ludo', {
        p_match_type: matchType,
        p_entry_fee: matchType === 'paid' ? Number(fee) : 0,
        p_max_players: Number(maxPlayers) === 4 ? 4 : 2,
        p_with_bot: Boolean(withBot),
        p_duration_sec: Number(durationSec) || 300,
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
      const { data, error } = await sb.rpc('create_friend_zupee_room', {
        p_max_players: lState.frPlayers,
        p_match_type: lState.frType,
        p_entry_fee: lState.frType === 'paid' ? lState.frFee : 0,
        p_title: lState.frType === 'paid' ? `Friends Supreme (${lState.frFee} C)` : 'Friends Ludo Supreme',
        p_duration_sec: lState.frDuration || 300,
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
    document.body.classList.add('sz-ludo-open');
    if (!document.getElementById('ludoArenaRoot') || !document.getElementById('overlayScreen')?.classList.contains('open')) {
      openOverlay('LUDO SUPREME', `<div id="ludoArenaRoot"><div class="skel-box" style="height:220px;"></div></div>`);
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
      openOverlay('LUDO SUPREME', `<div id="ludoArenaRoot"><div class="skel-box" style="height:220px;"></div></div>`);
    }
    clearInterval(lState.tickTimer);
    clearInterval(lState.animTimer);
    if (lState.roomChannel) { try { sb.removeChannel(lState.roomChannel); } catch {} lState.roomChannel = null; }
    lState.activeTableId = null;
    lState.timeOutSettling = false;
    lState.visualTokens = {};
    lState.prevScores = {};
    lState.scorePopText = '';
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
      const curScore = Number(p.score) || 0;
      if (typeof lState.prevScores[p.id] === 'number' && curScore !== lState.prevScores[p.id]) {
        const diff = curScore - lState.prevScores[p.id];
        if (diff > 0) {
          lState.scorePopId++;
          lState.scorePopText = diff >= 56 ? `${p.display_name.split(' ')[0]} +${diff} HOME! 👑` : `+${diff} pts`;
        } else if (diff < 0) {
          lState.scorePopId++;
          lState.scorePopText = `✂️ CUT ${diff} pts!`;
        }
      }
      lState.prevScores[p.id] = curScore;

      const target = Array.isArray(p.tokens) ? p.tokens.map(Number) : [0, 0, 0, 0];
      const prev = lState.visualTokens[p.id];
      if (!prev) {
        lState.visualTokens[p.id] = [...target];
        return;
      }
      for (let i = 0; i < 4; i++) {
        if (prev[i] !== target[i]) {
          if (target[i] <= 0 && prev[i] > 0) {
            _sfx.capture();
            lState.visualTokens[p.id][i] = target[i];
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
      }, 75);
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
          if (expEl) expEl.textContent = _fmtClock(Math.ceil(leftMs / 1000));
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

      if (room.status !== 'playing') return;

      // Update Zupee Match Countdown Timer smoothly (zero DOM rebuild)
      if (room.match_ends_at) {
        const matchLeftMs = new Date(room.match_ends_at).getTime() - Date.now();
        const mSecs = Math.max(0, Math.ceil(matchLeftMs / 1000));
        const mEl = document.getElementById('zupMatchTimer');
        if (mEl) {
          mEl.textContent = `⏱ ${_fmtClock(mSecs)}`;
          if (mSecs <= 30) {
            mEl.style.background = 'rgba(239,68,68,0.28)';
            mEl.style.borderColor = '#ef4444';
            mEl.style.color = '#fecaca';
          }
        }
        if (matchLeftMs <= 0 && !lState.timeOutSettling) {
          lState.timeOutSettling = true;
          try {
            await sb.rpc('finish_zupee_ludo_on_timeout', { p_room_id: room.id });
            await _fetchRoomBundle(room.id);
            await syncAllData();
            _renderActiveRoom();
          } catch {} finally { lState.timeOutSettling = false; }
          return;
        }
      }

      const tbl = lState.tables.find((t) => t.id === lState.activeTableId);
      if (!tbl || tbl.status !== 'playing') return;

      // Update Circular Turn Ring without replacing DOM
      const msLeft = tbl.turn_deadline_at ? (new Date(tbl.turn_deadline_at).getTime() - Date.now()) : 15000;
      const pctLeft = Math.max(0, Math.min(100, (msLeft / 15000) * 100));
      const activeRing = document.getElementById('zupActiveTurnRing');
      if (activeRing) activeRing.style.setProperty('--ring-pct', pctLeft.toFixed(1));

      const curPlayer = lState.players.find((p) => p.table_id === tbl.id && p.seat_index === tbl.current_seat && !p.is_eliminated);
      if (!curPlayer || lState.botPending) return;

      const shouldAct = curPlayer.is_bot || msLeft <= -400;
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
    }, 450);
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
    const splitPreview = room.entry_fee > 0 ? _formatAdaptiveSplitLabel(joined.length, room.entry_fee * joined.length) : '';
    const durMins = Math.round(Number(room.duration_sec || 300) / 60);

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div class="card" style="background:linear-gradient(135deg,#2e1065,#064e3b);border-color:rgba(251,191,36,0.45);padding:13px;">
          <div class="flex-between gap-8">
            <div>
              <span class="game-tag">${esc(room.visibility.toUpperCase())} • ${room.entry_fee === 0 ? 'FREE' : `${room.entry_fee} C`} • ⏱ ${durMins}m ZUPEE</span>
              <div style="font-size:17px;font-weight:900;margin-top:6px;">${esc(room.title)}</div>
              <div class="text-xs text-muted mt-6">${joined.length} / ${room.max_players} Joined • Auto-refund in <strong id="ludoWaitExpiry">${_fmtClock(secsLeft)}</strong></div>
              ${splitPreview ? `<div class="text-xs text-gold mt-6">${splitPreview}</div>` : ''}
            </div>
            <button type="button" class="match-id-pill" style="font-size:14px;padding:8px 12px;" onclick="copyText('${escJs(room.room_code)}', 'Room Code ${escJs(room.room_code)} copied!')">${esc(room.room_code)} 📋</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            ${isHost && joined.length >= 2 ? `<button type="button" class="btn-primary" style="flex:1;" onclick="startFriendsLudoNow('${escJs(room.id)}')">🚀 Start Zupee Match (${joined.length}P)</button>` : ''}
            <button type="button" class="btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.4);" onclick="leaveWaitingLudo('${escJs(room.id)}')">Leave${room.entry_fee > 0 ? ' &amp; Refund' : ''}</button>
          </div>
        </div>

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

  function _renderPodHtml(player, colorIdx, isTurn, pctLeft, isLeader, myUid) {
    if (!player) {
      return `<div class="sz-zup-pod is-empty">Open Seat</div>`;
    }
    const cm = COLOR_META[colorIdx % 4];
    const skipsUsed = Math.min(3, Math.max(0, Number(player.missed_turns) || 0));
    const isMe = player.user_id && player.user_id === myUid;
    return `
      <div class="sz-zup-pod" style="
        border-color:${isTurn ? cm.hex : isMe ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)'};
        background:${isTurn ? cm.light : 'rgba(22,22,36,0.92)'};
        box-shadow:${isTurn ? `0 0 12px ${cm.light}` : 'none'};
        opacity:${player.is_eliminated ? '0.4' : '1'};
      ">
        <div ${isTurn ? 'id="zupActiveTurnRing"' : ''} class="sz-zup-ring" style="--ring-col:${cm.hex};--ring-pct:${isTurn ? pctLeft.toFixed(1) : 100};">
          <div class="sz-zup-ring-inner" style="background:linear-gradient(135deg,${cm.gradA},${cm.gradB});">
            ${esc((player.display_name || 'P')[0].toUpperCase())}
          </div>
        </div>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
            <span style="font-size:11px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${isLeader ? '🥇 ' : ''}${esc(player.display_name)}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:2px;">
            <span style="font-size:11px;font-weight:900;color:#fde047;">${player.is_eliminated ? 'OUT' : `${Number(player.score) || 0} pts`}</span>
            <div class="sz-zup-skips" title="Missed turn lives (3 = Out)">
              ${[0, 1, 2].map((i) => `<span class="sz-zup-skip-dot ${i < skipsUsed ? 'used' : ''}"></span>`).join('')}
            </div>
          </div>
        </div>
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
    const msLeft = tbl?.turn_deadline_at ? Math.max(0, new Date(tbl.turn_deadline_at).getTime() - Date.now()) : 15000;
    const pctLeft = Math.max(0, Math.min(100, (msLeft / 15000) * 100));

    const matchSecsLeft = room.match_ends_at
      ? Math.max(0, Math.ceil((new Date(room.match_ends_at).getTime() - Date.now()) / 1000))
      : Number(room.duration_sec || 300);
    const thMeta = BOARD_THEMES[lState.boardTheme] || BOARD_THEMES.zupee;

    const allRanked = [...lState.players]
      .filter((p) => Number(p.round_no) === 1)
      .sort((a, b) => {
        if (room.status === 'completed') return (a.rank_pos || 99) - (b.rank_pos || 99);
        return (Number(b.score) || 0) - (Number(a.score) || 0);
      });
    const topScore = allRanked[0] ? Number(allRanked[0].score || 0) : 0;

    // Map players to exact board corners: Top-Left=0(Red), Top-Right=1(Green), Bottom-Left=3(Blue), Bottom-Right=2(Yellow)
    const pByColor = {};
    tPlayers.forEach((p) => { pByColor[p.color_index % 4] = p; });

    const bracketHtml = lState.tables.length > 1 ? `
      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:1px;">
        ${lState.tables.map((t) => `
          <button type="button" onclick="selectLudoTable('${escJs(t.id)}')" style="
            padding:4px 9px;border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap;flex-shrink:0;
            background:${t.id === tbl?.id ? 'linear-gradient(135deg,#fbbf24,#f59e0b)' : 'var(--bg-card)'};
            color:${t.id === tbl?.id ? '#111827' : '#fff'};
          ">Board ${t.table_no}</button>`).join('')}
      </div>` : '';

    let bannerHtml = '';
    if (room.status === 'cancelled') {
      bannerHtml = `
        <div class="card" style="background:rgba(239,68,68,0.12);border-color:rgba(239,68,68,0.4);text-align:center;padding:12px;">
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
        <div class="card" style="position:relative;overflow:hidden;background:linear-gradient(135deg,${iWonPrize ? '#065f46,#047857' : '#2e1065,#1e1b4b'});border-color:${iWonPrize ? '#34d399' : '#fbbf24'};text-align:center;padding:14px;">
          ${iWonPrize ? confetti : ''}
          <div style="position:relative;z-index:2;">
            <div style="font-size:28px;">🏆</div>
            <div style="font-size:16.5px;font-weight:900;">${myRow?.rank_pos === 1 ? 'ZUPEE CHAMPION! YOU RANKED #1!' : iWonPrize ? `YOU FINISHED #${myRow.rank_pos} (+${myRow.prize_won} C)!` : `${esc(topWinner?.display_name || 'Champion')} Ranked #1 (${topWinner?.score || 0} pts)!`}</div>
            <div class="text-xs mt-6" style="color:#fde68a;">${room.prize_pool > 0 ? `${room.prize_pool} C Prize Pool automatically credited!` : 'Official score recorded on ScrimZone Leaderboard!'}</div>
            <div style="display:flex;gap:8px;margin-top:10px;">
              <button type="button" class="btn-primary" style="flex:1;" onclick="exitCompletedLudo()">Play Again</button>
            </div>
          </div>
        </div>
        <div class="card" style="padding:10px 11px;">
          <div class="flex-between" style="margin-bottom:6px;">
            <span class="text-xs font-bold text-gold">🏆 FINAL ZUPEE STANDINGS</span>
            <span class="text-xs text-muted">${allRanked.length} Players</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${allRanked.map((p, idx) => {
              const rk = p.rank_pos || idx + 1;
              return `
                <div class="flex-between text-xs" style="background:var(--bg-app);padding:6px 9px;border-radius:9px;border:1px solid ${rk === 1 ? 'rgba(251,191,36,0.5)' : 'var(--border-subtle)'};">
                  <div><strong>#${rk}</strong> ${esc(p.display_name)} ${p.user_id === uid ? '<span class="text-gold">(You)</span>' : ''}</div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="font-bold" style="color:#fde047;">${Number(p.score) || 0} pts</span>
                    ${Number(p.prize_won) > 0 ? `<span class="text-green font-bold">+${p.prize_won} C</span>` : ''}
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>`;
    }

    const peerIds = Object.keys(lState.peers);

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:5px;">
        <!-- Slim Zupee Top Control Strip -->
        <div class="flex-between gap-6">
          <div style="display:flex;gap:4px;align-items:center;">
            <button type="button" class="btn-ghost" style="padding:4px 7px;font-size:10.5px;" onclick="openZupeeRulesModal()" title="Zupee Rules">?</button>
            <button type="button" class="btn-ghost" style="padding:4px 7px;font-size:10.5px;" onclick="toggleLudoSfx()" title="Sound">${lState.sfxOn ? '🔔' : '🔕'}</button>
            <button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" onclick="cycleLudoBoardTheme()" title="Switch Theme">🎨 ${esc(thMeta.label.split(' ')[0])}</button>
          </div>
          ${room.status === 'playing' ? `
            <div id="zupMatchTimer" style="
              padding:4px 11px;border-radius:999px;font-size:12px;font-weight:900;letter-spacing:0.4px;
              background:${matchSecsLeft <= 30 ? 'rgba(239,68,68,0.28)' : 'rgba(251,191,36,0.16)'};
              border:1.5px solid ${matchSecsLeft <= 30 ? '#ef4444' : 'rgba(251,191,36,0.55)'};
              color:${matchSecsLeft <= 30 ? '#fecaca' : '#fde047'};
            ">⏱ ${_fmtClock(matchSecsLeft)}</div>` : `<span class="match-id-pill">${esc(room.room_code)}</span>`}
          <div style="display:flex;gap:4px;align-items:center;">
            <button type="button" class="btn-ghost" style="padding:4px 7px;font-size:10.5px;position:relative;" onclick="toggleLudoChatDrawer()">
              💬 ${lState.unreadChat > 0 ? `<span style="background:#ef4444;color:#fff;border-radius:999px;padding:0 4px;font-size:8.5px;">${lState.unreadChat}</span>` : ''}
            </button>
            <button type="button" class="btn-ghost" style="padding:4px 7px;font-size:10.5px;border-color:${lState.voiceActive ? '#10b981' : 'var(--border-subtle)'};color:${lState.voiceActive ? '#6ee7b7' : '#fff'};" onclick="${lState.voiceActive ? 'leaveLudoVoice()' : `joinLudoVoice('${escJs(room.id)}')`}" title="Voice Chat">${lState.voiceActive ? `🎙️${peerIds.length + 1}` : '🎧'}</button>
            ${tbl && tbl.status === 'playing' && me && !me.is_eliminated
              ? `<button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;color:#fca5a5;" onclick="forfeitActiveLudo('${escJs(tbl.id)}')">Exit</button>`
              : `<button type="button" class="btn-ghost" style="padding:4px 8px;font-size:10.5px;" onclick="exitCompletedLudo()">Lobby</button>`}
          </div>
        </div>

        ${bracketHtml}
        ${bannerHtml}
        ${lState.voiceActive ? _renderVoicePeerStrip() : ''}
        ${lState.chatOpen ? _renderLudoChatBoxHtml(room.id, tbl?.id || null, false) : ''}

        ${tbl && room.status === 'playing' ? `
          <!-- Top Corner Pods (Red TL, Green TR) -->
          <div class="sz-zup-pod-row">
            ${_renderPodHtml(pByColor[0], 0, Boolean(curPlayer && pByColor[0]?.id === curPlayer.id), pctLeft, Boolean(pByColor[0] && topScore > 0 && Number(pByColor[0].score) === topScore), uid)}
            ${_renderPodHtml(pByColor[1], 1, Boolean(curPlayer && pByColor[1]?.id === curPlayer.id), pctLeft, Boolean(pByColor[1] && topScore > 0 && Number(pByColor[1].score) === topScore), uid)}
          </div>

          <!-- 15x15 Zupee Ludo Board -->
          <div id="szLudoBoardSlot">
            ${_renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn)}
          </div>

          <!-- Bottom Corner Pods (Blue BL, Yellow BR) -->
          <div class="sz-zup-pod-row">
            ${_renderPodHtml(pByColor[3], 3, Boolean(curPlayer && pByColor[3]?.id === curPlayer.id), pctLeft, Boolean(pByColor[3] && topScore > 0 && Number(pByColor[3].score) === topScore), uid)}
            ${_renderPodHtml(pByColor[2], 2, Boolean(curPlayer && pByColor[2]?.id === curPlayer.id), pctLeft, Boolean(pByColor[2] && topScore > 0 && Number(pByColor[2].score) === topScore), uid)}
          </div>

          <!-- Compact Zupee Dice & Action Bar -->
          <div class="card" style="padding:8px 12px;max-width:390px;width:100%;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;background:linear-gradient(135deg,#1e1b4b,#141424);border-color:${isMyTurn ? 'rgba(251,191,36,0.6)' : 'var(--border-subtle)'};">
            <div style="min-width:0;flex:1;">
              <div class="text-xs font-black" style="color:#fde68a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(tbl.last_event || 'All pawns open — roll!')}</div>
              <div style="font-size:10.5px;color:var(--text-secondary);margin-top:2px;">
                ${isMyTurn
                  ? (tbl.turn_phase === 'roll' ? '👉 Your Turn! Tap Dice to roll' : `🎯 Rolled ${tbl.dice_value}! Tap a glowing pawn`)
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
        ` : (tbl && room.status === 'completed' ? `
          <div id="szLudoBoardSlot">
            ${_renderLudoBoardSvg(tbl, tPlayers, me, false)}
          </div>` : '')}
      </div>
    `;
  }

  function _renderVoicePeerStrip() {
    const peerIds = Object.keys(lState.peers);
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 9px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.4);">
        <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:10.5px;font-weight:800;color:#6ee7b7;">🎙️ Live (${peerIds.length + 1})</span>
          ${peerIds.map((pid) => {
            const pObj = lState.peers[pid];
            return `<button type="button" onclick="togglePeerMute('${escJs(pid)}')" class="chip" style="padding:2px 6px;font-size:9.5px;cursor:pointer;">${pObj.mutedByMe ? '🔇' : '🔊'} ${esc(pObj.name || 'P')}</button>`;
          }).join('')}
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;">
          <button type="button" class="btn-ghost" style="padding:3px 7px;font-size:10px;" onclick="toggleLudoVoiceMute()">${lState.voiceMuted ? 'Mic Off' : 'Mic On'}</button>
          <button type="button" class="btn-ghost" style="padding:3px 7px;font-size:10px;" onclick="toggleLudoVoiceDeafen()">${lState.voiceDeafened ? '🔇' : '🔊'}</button>
        </div>
      </div>`;
  }

  function _renderLudoBoardSvg(tbl, tPlayers, me, isMyTurn) {
    const th = BOARD_THEMES[lState.boardTheme] || BOARD_THEMES.zupee;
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
      const toks = lState.visualTokens[p.id] || (Array.isArray(p.tokens) ? p.tokens : [0, 0, 0, 0]);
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
        let dx = 0, dy = 0, sc = 1.0;
        if (count === 2) { dx = gi === 0 ? -2.0 : 2.0; sc = 0.78; }
        else if (count >= 3) {
          const offsets = [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]];
          const slot = offsets[gi % 4];
          dx = slot[0]; dy = slot[1]; sc = 0.68;
        }
        const cx = cc * 10 + 5 + dx;
        const cy = rr * 10 + 5 + dy;

        tokenEls.push(`
          <g transform="translate(${cx},${cy}) scale(${sc})" ${canMove ? `onclick="moveMyLudoToken('${escJs(tbl.id)}',${idx})" style="cursor:pointer;"` : ''}>
            ${canMove ? `<circle class="sz-pawn-halo" cx="0" cy="0" r="5.6" fill="rgba(253,224,71,0.26)" stroke="#fde047" stroke-width="1.4" />` : ''}
            <ellipse cx="0" cy="2.9" rx="3.4" ry="1.4" fill="rgba(0,0,0,0.42)" />
            <path d="M 0 -4.8 C 2.7 -4.8 4.1 -2.2 3.3 0.6 C 2.8 2.2 1.8 3.2 0 3.2 C -1.8 3.2 -2.8 2.2 -3.3 0.6 C -4.1 -2.2 -2.7 -4.8 0 -4.8 Z" fill="url(#szPawnGrad${cIdx})" stroke="#ffffff" stroke-width="0.95" />
            <circle cx="-0.9" cy="-2.2" r="1.1" fill="rgba(255,255,255,0.65)" />
            <circle cx="0" cy="-0.4" r="1.4" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.6" />
          </g>
        `);
      });
    });

    const popHtml = lState.scorePopText
      ? `<div key="${lState.scorePopId}" class="sz-zup-pop">${esc(lState.scorePopText)}</div>`
      : '';

    return `
      <div class="sz-ludo-board-frame" style="background:${th.frameBg};border-color:${th.frameBorder};">
        ${popHtml}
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
          <text x="30" y="32" text-anchor="middle" font-size="6.2" fill="#ef4444" font-weight="900" opacity="0.28">OPEN</text>

          <rect x="90" y="0" width="60" height="60" fill="url(#szBaseGrad1)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="98" y="8" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <text x="120" y="32" text-anchor="middle" font-size="6.2" fill="#10b981" font-weight="900" opacity="0.28">OPEN</text>

          <rect x="90" y="90" width="60" height="60" fill="url(#szBaseGrad2)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="98" y="98" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <text x="120" y="122" text-anchor="middle" font-size="6.2" fill="#d97706" font-weight="900" opacity="0.28">OPEN</text>

          <rect x="0" y="90" width="60" height="60" fill="url(#szBaseGrad3)" stroke="#1e293b" stroke-width="0.6" />
          <rect x="8" y="98" width="44" height="44" rx="8" fill="${th.yardInner}" stroke="${th.yardStroke}" stroke-width="0.8" />
          <text x="30" y="122" text-anchor="middle" font-size="6.2" fill="#3b82f6" font-weight="900" opacity="0.28">OPEN</text>

          <!-- Track & Home Stretches -->
          ${cells.join('')}

          <!-- Center Home Goal Triangles (+56 Pts) -->
          <polygon points="60,60 75,75 60,90" fill="url(#szBaseGrad0)" stroke="#1e293b" stroke-width="0.6" />
          <polygon points="60,60 90,60 75,75" fill="url(#szBaseGrad1)" stroke="#1e293b" stroke-width="0.6" />
          <polygon points="90,60 90,90 75,75" fill="url(#szBaseGrad2)" stroke="#1e293b" stroke-width="0.6" />
          <polygon points="60,90 90,90 75,75" fill="url(#szBaseGrad3)" stroke="#1e293b" stroke-width="0.6" />
          <circle cx="75" cy="75" r="7" fill="${th.centerFill}" stroke="${th.centerStroke}" stroke-width="1.2" />
          <text x="75" y="76.5" text-anchor="middle" font-size="4.4" fill="#fde047" font-weight="900">+56</text>

          <!-- Animated Open-Start Tokens -->
          ${tokenEls.join('')}
        </svg>
      </div>
    `;
  }

  function _renderLudoChatBoxHtml(roomId, tableId, alwaysOpen = false) {
    const uid = state.session?.user?.id;
    const msgs = (lState.messages || []).slice(-35);
    return `
      <div class="card" style="padding:9px 10px;display:flex;flex-direction:column;gap:7px;background:#121521;border-color:rgba(167,139,250,0.35);">
        <div class="flex-between">
          <span class="text-xs font-bold text-muted">💬 ROOM CHAT</span>
          <div style="display:flex;gap:4px;">
            ${['GG!', 'Nice! 🔥', 'Lucky 6 🎲', 'Hurry ⏱️'].map((q) => `
              <button type="button" onclick="sendQuickLudoMsg('${escJs(roomId)}','${tableId ? escJs(tableId) : ''}','${escJs(q)}')" style="padding:2px 7px;border-radius:999px;font-size:9.5px;background:var(--bg-app);border:1px solid var(--border-subtle);color:var(--text-secondary);">${esc(q)}</button>
            `).join('')}
            ${!alwaysOpen ? `<button type="button" onclick="toggleLudoChatDrawer()" style="padding:2px 6px;border-radius:6px;font-size:10px;background:rgba(255,255,255,0.08);color:#fff;">✕</button>` : ''}
          </div>
        </div>
        <div id="ludoChatList" class="sz-wa-bg" style="max-height:110px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding:8px;">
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
      if (data?.won || data?.time_up) await syncAllData();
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
    if (!confirm('Exit this Ludo match? Your opponents may win the match.')) return;
    try {
      const { error } = await sb.rpc('forfeit_ludo_match', { p_table_id: tableId });
      if (error) throw error;
      await syncAllData();
      await _fetchRoomBundle(lState.activeRoom.id);
      _renderActiveRoom();
    } catch (err) {
      showToast(err.message || 'Could not exit.', 'error');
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
        p_message: `🎲 Join my Ludo Supreme Room ${roomCode}!`,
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
      return showToast('Microphone permission denied.', 'error');
    }

    lState.voiceActive = true;
    lState.voiceMuted = false;
    lState.voiceDeafened = false;

    const myName = state.profile?.full_name || state.profile?.in_game_name || 'Player';
    const chan = sb.channel(`sz-ludo-voice-${roomId}`);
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
      lState.localStream.getTracks().forEach((tr) => tr.stop());
      lState.localStream = null;
    }
    lState.voiceActive = false;
    if (!silent) _renderActiveRoom();
  }

  window.leaveLudoVoice = function () { _leaveVoiceChat(false); showToast('Left Voice Chat.', 'info'); };
  window.toggleLudoVoiceMute = function () {
    if (!lState.localStream) return;
    lState.voiceMuted = !lState.voiceMuted;
    lState.localStream.getAudioTracks().forEach((tr) => { tr.enabled = !lState.voiceMuted; });
    _renderActiveRoom();
  };
  window.toggleLudoVoiceDeafen = function () {
    lState.voiceDeafened = !lState.voiceDeafened;
    Object.values(lState.peers).forEach((p) => { p.audioEl.muted = lState.voiceDeafened || p.mutedByMe; });
    _renderActiveRoom();
  };
  window.togglePeerMute = function (peerId) {
    const p = lState.peers[peerId];
    if (!p) return;
    p.mutedByMe = !p.mutedByMe;
    p.audioEl.muted = lState.voiceDeafened || p.mutedByMe;
    _renderActiveRoom();
  };
})();
