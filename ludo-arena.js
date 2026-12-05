// ============================================================================
// PLAY STORE ZUPEE LUDO — EXACT REPLICA UI & GAMEPLAY ENGINE
// Open Start • 02:30 Timed Match • Score Circles in Corners • 3D Conical Pins
// Turn Miss 3-Hearts • My Profile • Settings Drawer • Crown Spotlight Result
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
  const STAR_GLOBALS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const ENTRY_ARROWS = [
    { r: 7, c: 0, dir: 'right', color: '#1474db' },
    { r: 0, c: 7, dir: 'down', color: '#e53935' },
    { r: 7, c: 14, dir: 'left', color: '#109c44' },
    { r: 14, c: 7, dir: 'up', color: '#e6a100' },
  ];

  // Exact Play Store Corner Map:
  // 0 = Blue (TL), 1 = Red (TR), 2 = Green (BR), 3 = Yellow (BL)
  const COLOR_META = [
    { name: 'Blue', hex: '#1474db', gradA: '#3b82f6', gradB: '#1d4ed8', dark: '#0f4c9c', light: '#dbeafe' },
    { name: 'Red', hex: '#e53935', gradA: '#ff5252', gradB: '#b71c1c', dark: '#991b1b', light: '#fee2e2' },
    { name: 'Green', hex: '#109c44', gradA: '#22c55e', gradB: '#047857', dark: '#065f46', light: '#d1fae5' },
    { name: 'Yellow', hex: '#f8b90e', gradA: '#fde047', gradB: '#d97706', dark: '#926000', light: '#fef3c7' },
  ];

  const HOME_STRETCH = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  ];
  const HOME_FINISH_POS = [
    [7, 6.2],
    [6.2, 7],
    [7, 7.8],
    [7.8, 7],
  ];
  const YARD_SLOTS = [
    [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
    [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
    [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
    [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
  ];
  const YARD_CENTER = [
    { x: 3, y: 3 },
    { x: 12, y: 3 },
    { x: 12, y: 12 },
    { x: 3, y: 12 },
  ];

  const OPP_CITIES = ['Jabalpur', 'Meerut', 'Jaipur', 'Indore', 'Pune', 'Lucknow'];
  const FAKE_SPIN_NAMES = ['A', 'R', 'M', 'K', 'S', 'V'];

  // Sound / Music / Vibration engine
  let _audioCtx = null;
  let _musicTimer = null;
  function _getCtx(force) {
    if (!force && !lState.sfxOn && !lState.musicOn) return null;
    try {
      if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (_audioCtx.state === 'suspended') _audioCtx.resume();
      return _audioCtx;
    } catch { return null; }
  }
  function _tone(freq, dur = 0.08, type = 'sine', vol = 0.08, delay = 0, isMusic = false) {
    if (isMusic ? !lState.musicOn : !lState.sfxOn) return;
    const ctx = _getCtx(true);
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
  function _vib(ms) {
    if (!lState.vibOn) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch {}
  }
  const _sfx = {
    roll() {
      [220, 310, 260, 380, 440].forEach((f, i) => _tone(f, 0.036, 'triangle', 0.06, i * 0.032));
      _vib(18);
    },
    step() { _tone(620, 0.032, 'sine', 0.055); _tone(930, 0.025, 'triangle', 0.025, 0.01); _vib(10); },
    six() { [523, 659, 784].forEach((f, i) => _tone(f, 0.09, 'triangle', 0.065, i * 0.045)); _vib(25); },
    capture() {
      _tone(420, 0.09, 'sawtooth', 0.09);
      _tone(240, 0.14, 'sawtooth', 0.09, 0.06);
      _tone(140, 0.2, 'triangle', 0.1, 0.14);
      _vib([35, 25, 55]);
    },
    home() { [523, 659, 784, 1046].forEach((f, i) => _tone(f, 0.14, 'triangle', 0.085, i * 0.06)); _vib(40); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => _tone(f, 0.25, 'triangle', 0.1, i * 0.09)); _vib([45, 30, 70]); },
    miss() { _tone(240, 0.13, 'sine', 0.08); _tone(165, 0.22, 'sine', 0.085, 0.1); _vib([35, 35]); },
  };
  function _syncMusicLoop() {
    if (_musicTimer) { clearInterval(_musicTimer); _musicTimer = null; }
    if (!lState.musicOn || !lState.activeRoom || lState.activeRoom.status !== 'playing') return;
    const notes = [392, 440, 523, 440, 392, 330, 392, 523];
    let step = 0;
    _musicTimer = setInterval(() => {
      if (!lState.musicOn || !lState.activeRoom || lState.activeRoom.status !== 'playing') {
        clearInterval(_musicTimer); _musicTimer = null; return;
      }
      _tone(notes[step % notes.length], 0.28, 'sine', 0.025, 0, true);
      step++;
    }, 520);
  }

  let lState = {
    card: null,
    myRooms: [],
    liveCount: 0,
    activeRoom: null,
    players: [],
    tables: [],
    rolling: false,
    moving: false,
    selectedTableId: null,
    pollTimer: null,
    tickTimer: null,
    lobbySlotTimer: null,
    channel: null,
    sfxOn: true,
    musicOn: false,
    vibOn: true,
    settingsOpen: false,
    profileOpen: false,
    lobbyCountdown: 48,
    livePlayingMap: {},
    // Pre-game transition flow: null | { phase: 'joined'|'countdown'|'vs'|'connecting', sec: 3, oppName, oppCity, roomId, spinIdx }
    preFlow: null,
    preTimer: null,
    // Miss popup state
    missPopup: null, // { seat, count, name, expiresAt }
    missBanner: null, // { text, expiresAt }
    cutSpark: null, // { text, expiresAt }
    reactions: {}, // { [seatIndex]: { emoji, expiresAt } }
    lastReactAt: 0,
    lastPlayedVariant: null,
    connLost: false,
    onlineBound: false,
    friendFee: 0,
    friendPlayers: 2,
    friendCodeInput: '',
    waitingUntil: 0,
    lastSeenEvent: '',
    lastSeenTurnKey: '',
    lastPosByPlayer: {},
    animPos: {},
    animating: false,
    botBusy: false,
    timeoutBusy: false,
    myStats: { played: 0, won: 0, lost: 0 },
    presets: null,
    ludoCommEnabled: true,
    ludoCommPct: 10,
    botFallbackEnabled: true,
  };

  async function _refreshMyStats(renderAfter = false) {
    const { sb, uid } = _app();
    if (!sb || !uid) return;
    try {
      const { data } = await sb
        .from('ludo_players')
        .select('rank_pos, ludo_rooms!inner(status, winner_user_id)')
        .eq('user_id', uid)
        .eq('ludo_rooms.status', 'completed')
        .limit(100);
      const rows = data || [];
      const played = rows.length;
      const won = rows.filter((r) => Number(r.rank_pos) === 1 || r.ludo_rooms?.winner_user_id === uid).length;
      lState.myStats = { played, won, lost: Math.max(0, played - won) };
      if (renderAfter && lState.profileOpen) _renderCurrentView();
    } catch {}
  }

  function _app() {
    const _sb = typeof sb !== 'undefined' ? sb : window._sb;
    const _st = typeof state !== 'undefined' ? state : (window._appState || {});
    const uid = _st.session?.user?.id || _st.user?.id || null;
    const toast = typeof showToast === 'function' ? showToast : (window._showToast || function (m) { console.log(m); });
    const _esc = typeof esc === 'function' ? esc : ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const fmt = (n) => Number(n || 0).toLocaleString('en-IN');
    const syncAll = typeof syncAllData === 'function' ? syncAllData : (window._syncAllData || (async () => {}));
    const myProfile = _st.profile || null;
    const myCoinVal = typeof getTotalCoins === 'function'
      ? getTotalCoins()
      : (Number(myProfile?.coins_deposited || 0) + Number(myProfile?.coins_winning || 0) + Number(myProfile?.coins_bonus || 0));
    const openAuth = typeof openAuthModal === 'function' ? openAuthModal : window.openAuthModal;
    return { sb: _sb, st: _st, uid, toast, esc: _esc, fmt, syncAll, myProfile, myCoinVal, openAuth };
  }

  function _clearPreFlow() {
    if (lState.preTimer) { clearInterval(lState.preTimer); lState.preTimer = null; }
    lState.preFlow = null;
  }

  window.getLudoLiveCount = function () { return lState.liveCount || 0; };
  window.getActiveLudoRoom = function () { return lState.activeRoom || null; };
  window.teardownLudoArena = function () {
    document.body.classList.remove('sz-ludo-open');
    _clearPreFlow();
    if (_musicTimer) { clearInterval(_musicTimer); _musicTimer = null; }
    if (lState.pollTimer) { clearInterval(lState.pollTimer); lState.pollTimer = null; }
    if (lState.tickTimer) { clearInterval(lState.tickTimer); lState.tickTimer = null; }
    if (lState.lobbySlotTimer) { clearInterval(lState.lobbySlotTimer); lState.lobbySlotTimer = null; }
    const { sb: _sbInst } = _app();
    if (lState.channel && _sbInst) {
      try { _sbInst.removeChannel(lState.channel); } catch {}
      lState.channel = null;
    }
    lState.activeRoom = null;
    lState.players = [];
    lState.tables = [];
    lState.selectedTableId = null;
    lState.settingsOpen = false;
    lState.profileOpen = false;
    lState.missPopup = null;
    lState.missBanner = null;
    lState.lastPosByPlayer = {};
    lState.animPos = {};
    lState.animating = false;
    lState.botBusy = false;
    lState.timeoutBusy = false;
  };

  function _ludoOverlayOpen() {
    const ov = document.getElementById('overlayScreen');
    return !!(ov && ov.classList.contains('open') && document.body.classList.contains('sz-ludo-open'));
  }

  function _coordForToken(colorIdx, pos, pawnIdx, allSameCellCount, stackIdx) {
    if (pos < 0) {
      return YARD_SLOTS[colorIdx]?.[pawnIdx] || [1, 1];
    }
    let baseR = 7, baseC = 7;
    if (pos <= 50) {
      const gIdx = (COLOR_OFFSETS[colorIdx] + pos) % 52;
      [baseR, baseC] = TRACK_52[gIdx];
    } else if (pos <= 55) {
      [baseR, baseC] = HOME_STRETCH[colorIdx][pos - 51];
    } else {
      [baseR, baseC] = HOME_FINISH_POS[colorIdx];
    }
    if (allSameCellCount > 1) {
      const offsets = allSameCellCount === 2
        ? [[-0.17, -0.1], [0.17, 0.1]]
        : allSameCellCount === 3
          ? [[-0.17, -0.14], [0.17, -0.14], [0, 0.16]]
          : [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]];
      const off = offsets[stackIdx % offsets.length];
      return [baseR + off[0], baseC + off[1]];
    }
    return [baseR, baseC];
  }

  function _renderDiceSvg(val, size = 34) {
    const dotsMap = {
      1: [[50, 50]],
      2: [[28, 28], [72, 72]],
      3: [[26, 26], [50, 50], [74, 74]],
      4: [[28, 28], [72, 28], [28, 72], [72, 72]],
      5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
      6: [[28, 23], [72, 23], [28, 50], [72, 50], [28, 77], [72, 77]],
    };
    const pts = dotsMap[val] || dotsMap[5];
    const dotColor = val === 6 ? '#dc2626' : '#0f172a';
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}">
      ${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10.2" fill="${dotColor}"/>`).join('')}
    </svg>`;
  }

  // Crisp 3D Conical Goti Pin SVG
  function _render3DPawnSvg(cx, cy, colorIdx, scale, clickable, ringPct) {
    const meta = COLOR_META[colorIdx] || COLOR_META[3];
    const rHead = 0.24 * scale;
    const wBase = 0.31 * scale;
    const hPin = 0.56 * scale;
    return `
      <g>
        ${clickable ? `<circle cx="${cx}" cy="${cy + 0.04}" r="${0.5 * scale}" fill="none" stroke="#ffffff" stroke-width="0.1" class="sz-pawn-halo"/><circle cx="${cx}" cy="${cy + 0.04}" r="${0.46 * scale}" fill="rgba(255,255,255,0.28)" class="sz-pawn-halo"/>` : ''}
        <ellipse cx="${cx}" cy="${cy + 0.22 * scale}" rx="${wBase * 0.92}" ry="${0.11 * scale}" fill="rgba(0,0,0,0.34)"/>
        <path d="M ${cx - wBase},${cy + 0.18 * scale} Q ${cx},${cy + 0.3 * scale} ${cx + wBase},${cy + 0.18 * scale} L ${cx + rHead * 0.62},${cy - hPin * 0.42} Q ${cx},${cy - hPin * 0.54} ${cx - rHead * 0.62},${cy - hPin * 0.42} Z"
          fill="url(#pinGrad_${colorIdx})" stroke="#ffffff" stroke-width="0.045"/>
        <circle cx="${cx}" cy="${cy - hPin * 0.58}" r="${rHead}" fill="url(#pinHead_${colorIdx})" stroke="#ffffff" stroke-width="0.045"/>
        <circle cx="${cx - rHead * 0.3}" cy="${cy - hPin * 0.68}" r="${rHead * 0.28}" fill="rgba(255,255,255,0.65)"/>
      </g>
    `;
  }

  function _rotPt(x, y, rotSteps) {
    let rx = x, ry = y;
    const steps = ((Number(rotSteps) || 0) % 4 + 4) % 4;
    for (let i = 0; i < steps; i++) {
      const nx = 15 - ry;
      const ny = rx;
      rx = nx;
      ry = ny;
    }
    return [rx, ry];
  }

  function _renderCornerScorePod(colorIdx, player, isCurrentTurn, deadlineAt, myId, esc, rotSteps = 0) {
    const baseC = YARD_CENTER[colorIdx];
    const [x, y] = _rotPt(baseC.x, baseC.y, rotSteps);
    const meta = COLOR_META[colorIdx];
    if (!player) return '';
    const isMe = player.user_id && player.user_id === myId;
    const isFirst = Number(player.seat_index) === 0;
    const moverLabel = isFirst ? 'First Mover' : 'Second Mover';
    const moverBg = meta.dark || 'rgba(0,0,0,0.45)';
    const score = Number(player.score || 0);

    // Turn progress arc around score circle
    const circ = 2 * Math.PI * 2.18;
    let dashOffset = circ;
    if (isCurrentTurn && deadlineAt) {
      const rem = Math.max(0, Math.min(15, (new Date(deadlineAt).getTime() - Date.now()) / 1000));
      dashOffset = circ * (1 - rem / 15);
    }

    return `
      <g>
        ${isCurrentTurn ? `
          <circle cx="${x}" cy="${y - 0.15}" r="2.18" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="0.28"/>
          <circle id="psTurnRingSvg" cx="${x}" cy="${y - 0.15}" r="2.18" fill="none" stroke="#ff6b00" stroke-width="0.34"
            stroke-linecap="round"
            stroke-dasharray="${circ.toFixed(3)}"
            stroke-dashoffset="${dashOffset.toFixed(3)}"
            transform="rotate(-90 ${x} ${y - 0.15})"/>
        ` : `<circle cx="${x}" cy="${y - 0.15}" r="2.04" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="0.16"/>`}
        <circle cx="${x}" cy="${y - 0.15}" r="1.94" fill="#ffffff"/>
        <text x="${x}" y="${y - 0.55}" text-anchor="middle" font-size="0.64" font-weight="800" fill="#1e293b">Score</text>
        <text x="${x}" y="${y + 0.55}" text-anchor="middle" font-size="1.22" font-weight="900" fill="#0f172a">${score}</text>
        <rect x="${x - 2.25}" y="${y + 2.08}" width="4.5" height="0.72" rx="0.34" fill="${moverBg}" opacity="0.9"/>
        <text x="${x}" y="${y + 2.57}" text-anchor="middle" font-size="0.48" font-weight="800" fill="#ffffff">${moverLabel}</text>
      </g>
    `;
  }

  function _renderBoardSvg(table, players, myPlayer) {
    const { uid, esc } = _app();
    const isMyTurn = table && table.status === 'playing' && myPlayer && Number(table.current_seat) === Number(myPlayer.seat_index) && table.turn_phase === 'move';
    const diceVal = Number(table?.dice_value || 0);
    const activePlayer = players.find((p) => Number(p.seat_index) === Number(table?.current_seat));
    // Always rotate board so current viewer's color sits at Bottom-Left (color_index 3)
    const myColorIdx = myPlayer ? Number(myPlayer.color_index ?? 3) : 3;
    const rotSteps = (3 - myColorIdx + 4) % 4;

    // Helper: arrow path for 4 outer entries
    function arrowShape(r, c, dir, col) {
      const cx = c + 0.5, cy = r + 0.5;
      const pts = dir === 'right' ? `${cx - 0.18},${cy - 0.22} ${cx + 0.2},${cy} ${cx - 0.18},${cy + 0.22}`
        : dir === 'down' ? `${cx - 0.22},${cy - 0.18} ${cx},${cy + 0.2} ${cx + 0.22},${cy - 0.18}`
        : dir === 'left' ? `${cx + 0.18},${cy - 0.22} ${cx - 0.2},${cy} ${cx + 0.18},${cy + 0.22}`
        : `${cx - 0.22},${cy + 0.18} ${cx},${cy - 0.2} ${cx + 0.22},${cy + 0.18}`;
      return `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="0.16" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    function starShape(cx, cy, fill, stroke) {
      const r1 = 0.34, r2 = 0.14;
      let d = '';
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const r = i % 2 === 0 ? r1 : r2;
        d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(ang)).toFixed(3)},${(cy + r * Math.sin(ang)).toFixed(3)} `;
      }
      return `<path d="${d}Z" fill="${fill}" stroke="${stroke}" stroke-width="0.06"/>`;
    }

    let cells = '';
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8) || (r >= 6 && r <= 8 && c >= 6 && c <= 8)) continue;
        let fill = '#ffffff';
        let icon = '';
        if (r === 7 && c >= 1 && c <= 5) fill = COLOR_META[0].hex;
        else if (r === 6 && c === 1) { fill = COLOR_META[0].hex; icon = starShape(c + 0.5, r + 0.5, 'none', '#ffffff'); }
        else if (c === 7 && r >= 1 && r <= 5) fill = COLOR_META[1].hex;
        else if (r === 1 && c === 8) { fill = COLOR_META[1].hex; icon = starShape(c + 0.5, r + 0.5, 'none', '#ffffff'); }
        else if (r === 7 && c >= 9 && c <= 13) fill = COLOR_META[2].hex;
        else if (r === 8 && c === 13) { fill = COLOR_META[2].hex; icon = starShape(c + 0.5, r + 0.5, 'none', '#ffffff'); }
        else if (c === 7 && r >= 9 && r <= 13) fill = COLOR_META[3].hex;
        else if (r === 13 && c === 6) { fill = COLOR_META[3].hex; icon = starShape(c + 0.5, r + 0.5, 'none', '#ffffff'); }
        else if ((r === 2 && c === 6) || (r === 6 && c === 12) || (r === 12 && c === 8) || (r === 8 && c === 2)) {
          icon = starShape(c + 0.5, r + 0.5, 'none', '#cbd5e1');
        }
        cells += `<rect x="${c}" y="${r}" width="1" height="1" fill="${fill}" stroke="#d5dbe6" stroke-width="0.045"/>${icon}`;
      }
    }

    const arrows = ENTRY_ARROWS.map((a) => arrowShape(a.r, a.c, a.dir, a.color)).join('');

    // Map players by color_index (0=Blue, 1=Red, 2=Green, 3=Yellow)
    const pByColor = {};
    players.forEach((p) => { pByColor[Number(p.color_index)] = p; });

    const yardBoxes = [
      { idx: 0, x: 0, y: 0 },
      { idx: 1, x: 9, y: 0 },
      { idx: 2, x: 9, y: 9 },
      { idx: 3, x: 0, y: 9 },
    ].map(({ idx, x, y }) => {
      const m = COLOR_META[idx];
      return `<rect x="${x}" y="${y}" width="6" height="6" rx="0.45" fill="${m.hex}" stroke="#d5dbe6" stroke-width="0.05"/>`;
    }).join('');

    const scorePods = [0, 1, 2, 3].map((idx) => {
      const pl = pByColor[idx] || null;
      const isActive = activePlayer && pl && activePlayer.id === pl.id && table?.status === 'playing';
      return _renderCornerScorePod(idx, pl, isActive, table?.turn_deadline_at, uid, esc, rotSteps);
    }).join('');

    // Center 4-triangle home + upright white House icon
    const centerHome = `
      <polygon points="6,6 9,6 7.5,7.5" fill="${COLOR_META[1].hex}" stroke="#ffffff" stroke-width="0.05"/>
      <polygon points="9,6 9,9 7.5,7.5" fill="${COLOR_META[2].hex}" stroke="#ffffff" stroke-width="0.05"/>
      <polygon points="9,9 6,9 7.5,7.5" fill="${COLOR_META[3].hex}" stroke="#ffffff" stroke-width="0.05"/>
      <polygon points="6,9 6,6 7.5,7.5" fill="${COLOR_META[0].hex}" stroke="#ffffff" stroke-width="0.05"/>
    `;
    const centerHouse = `<path d="M7.5 6.95 L8.02 7.38 L8.02 7.92 L7.65 7.92 L7.65 7.58 L7.35 7.58 L7.35 7.92 L6.98 7.92 L6.98 7.38 Z" fill="#f1f5f9" stroke="#475569" stroke-width="0.05"/>`;

    // Gather all tokens to stack cleanly
    const cellGroups = {};
    players.forEach((pl) => {
      if (pl.is_eliminated) return;
      const toks = Array.isArray(pl.tokens) ? pl.tokens : [0, 0, 0, 0];
      const animToks = lState.animPos[pl.id];
      const cIdx = Number(pl.color_index || 0);
      toks.forEach((rawPos, tIdx) => {
        const pos = Number(animToks && animToks[tIdx] !== undefined ? animToks[tIdx] : rawPos);
        if (pos >= 56) return; // Finished tokens tucked cleanly
        const key = pos < 0 ? `yard_${cIdx}_${tIdx}` : pos <= 50 ? `g_${(COLOR_OFFSETS[cIdx] + pos) % 52}` : `h_${cIdx}_${pos}`;
        if (!cellGroups[key]) cellGroups[key] = [];
        cellGroups[key].push({ pl, cIdx, tIdx, pos });
      });
    });

    const pawnsSvg = Object.values(cellGroups).map((group) => {
      return group.map((item, sIdx) => {
        const { pl, cIdx, tIdx, pos } = item;
        const [r, c] = _coordForToken(cIdx, pos, tIdx, group.length, sIdx);
        const [cx, cy] = _rotPt(c + 0.5, r + 0.5, rotSteps);
        const canClick = isMyTurn && pl.id === myPlayer.id && !lState.moving && !lState.animating && ((pos < 0 && diceVal === 6) || (pos >= 0 && pos + diceVal <= 56));
        const scale = group.length > 1 ? 0.66 : 0.96;
        return `
          <g style="cursor:${canClick ? 'pointer' : 'default'};" ${canClick ? `onclick="moveMyLudoToken(${tIdx})"` : ''}>
            ${_render3DPawnSvg(cx, cy, cIdx, scale, canClick)}
            ${canClick ? `<circle cx="${cx}" cy="${cy}" r="${group.length > 1 ? 0.28 : 0.56}" fill="transparent"/>` : ''}
          </g>
        `;
      }).join('');
    }).join('');

    const pinDefs = COLOR_META.map((m, idx) => `
      <linearGradient id="pinGrad_${idx}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${m.gradA}"/>
        <stop offset="65%" stop-color="${m.hex}"/>
        <stop offset="100%" stop-color="${m.gradB}"/>
      </linearGradient>
      <radialGradient id="pinHead_${idx}" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/>
        <stop offset="35%" stop-color="${m.gradA}"/>
        <stop offset="100%" stop-color="${m.gradB}"/>
      </radialGradient>
    `).join('');

    return `
      <svg viewBox="0 0 15 15" style="width:100%;height:auto;display:block;border-radius:10px;overflow:hidden;user-select:none;">
        <defs>${pinDefs}</defs>
        <g transform="rotate(${rotSteps * 90} 7.5 7.5)">
          ${cells}
          ${arrows}
          ${yardBoxes}
          ${centerHome}
        </g>
        ${centerHouse}
        ${scorePods}
        ${pawnsSvg}
      </svg>
    `;
  }

  function _renderDockAvatar(player, isMe, esc) {
    const initial = esc((player?.display_name || 'P').charAt(0).toUpperCase());
    if (player?.avatar_url) {
      return `<img src="${esc(player.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;">`;
    }
    return `<span>${initial}</span>`;
  }

  function _renderReactionBubble(seatIdx) {
    const r = lState.reactions && lState.reactions[seatIdx];
    if (!r || r.expiresAt <= Date.now()) return '';
    return `<div style="position:absolute;top:-24px;left:50%;background:#ffffff;border:2px solid #93c5fd;border-radius:999px;padding:2px 8px;font-size:16px;line-height:1.2;box-shadow:0 4px 12px rgba(0,0,0,0.28);pointer-events:none;z-index:35;animation:szReactFloat 2.4s ease-out forwards;">${r.emoji}</div>`;
  }

  // ---- LOBBY SCREEN (EXACT MEDIA_1796281028037) ----
  function _renderLobby() {
    const { myCoinVal, fmt, esc } = _app();
    const ob = document.getElementById('overlayBody');
    if (!ob) return;
    const remSec = Math.max(0, lState.lobbyCountdown);
    const slotStr = `00m ${String(remSec).padStart(2, '0')}s`;

    // Mini 4-color badge next to LUDO header
    const miniBoard = `<span style="width:28px;height:28px;border-radius:999px;background:#fff;padding:4px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.3);">
      <svg viewBox="0 0 20 20" width="20" height="20">
        <rect x="0" y="0" width="9" height="9" rx="2" fill="#1474db"/>
        <rect x="11" y="0" width="9" height="9" rx="2" fill="#e53935"/>
        <rect x="0" y="11" width="9" height="9" rx="2" fill="#f8b90e"/>
        <rect x="11" y="11" width="9" height="9" rx="2" fill="#109c44"/>
      </svg>
    </span>`;

    // 3D tilted LUDO SVG emblem (Play Store style)
    const ludoWordmarkSvg = `
      <svg viewBox="0 0 112 34" width="96" height="29" style="display:block;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
        <defs>
          <linearGradient id="psLudoTxt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7dd3fc"/>
            <stop offset="55%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#0284c7"/>
          </linearGradient>
        </defs>
        <text x="56" y="27" text-anchor="middle" font-size="27" font-weight="900" font-style="italic" letter-spacing="1.5"
          fill="#0f172a" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round" transform="translate(0,2)">LUDO</text>
        <text x="56" y="27" text-anchor="middle" font-size="27" font-weight="900" font-style="italic" letter-spacing="1.5"
          fill="url(#psLudoTxt)" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round">LUDO</text>
      </svg>`;

    // Rich 3D perspective board peeking up below blue hero
    const perspectiveBoardSvg = `
      <div style="width:94%;max-width:348px;margin:4px auto 0;height:68px;overflow:hidden;display:flex;justify-content:center;">
        <svg viewBox="0 0 320 96" width="340" height="90" style="display:block;">
          <polygon points="44,6 276,6 316,94 4,94" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
          <!-- Track grids -->
          <polygon points="128,6 192,6 202,94 118,94" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <polygon points="24,38 296,38 306,58 14,58" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <!-- 4 Yards -->
          <polygon points="48,10 128,10 116,42 28,42" fill="#1474db"/>
          <polygon points="192,10 272,10 292,42 204,42" fill="#e53935"/>
          <polygon points="22,52 114,52 100,90 8,90" fill="#f8b90e"/>
          <polygon points="206,52 298,52 312,90 220,90" fill="#109c44"/>
          <!-- Home stretch highlights -->
          <polygon points="150,14 170,14 174,40 146,40" fill="#e53935" opacity="0.85"/>
          <polygon points="145,54 175,54 180,90 140,90" fill="#f8b90e" opacity="0.88"/>
          <polygon points="56,43 128,43 124,52 50,52" fill="#1474db" opacity="0.85"/>
          <polygon points="192,43 264,43 270,52 196,52" fill="#109c44" opacity="0.85"/>
          <!-- White score circles -->
          <ellipse cx="66" cy="70" rx="28" ry="13" fill="#ffffff" stroke="rgba(0,0,0,0.12)" stroke-width="1"/>
          <ellipse cx="254" cy="70" rx="28" ry="13" fill="#ffffff" stroke="rgba(0,0,0,0.12)" stroke-width="1"/>
          <!-- Center home -->
          <polygon points="126,41 194,41 160,26" fill="#e53935"/>
          <polygon points="126,41 194,41 198,54 122,54" fill="#ffffff" opacity="0.25"/>
          <polygon points="122,54 198,54 160,72" fill="#f8b90e"/>
        </svg>
      </div>`;

    const superQuickBadge = `<span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:900;font-style:italic;color:#0f172a;letter-spacing:0.2px;">
      <span>SUPER<br style="line-height:0.8">QUICK</span>
      <svg viewBox="0 0 28 24" width="24" height="20">
        <path d="M2 8 H10 M1 12 H9 M3 16 H10" stroke="#f97316" stroke-width="2" stroke-linecap="round"/>
        <circle cx="18" cy="12" r="8" fill="#fff7ed" stroke="#f97316" stroke-width="2"/>
        <path d="M18 8 V12 L21 14" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      </svg>
    </span>`;

    const quickBadge = `<span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:900;font-style:italic;color:#0f172a;letter-spacing:0.2px;">
      <span>QUICK</span>
      <svg viewBox="0 0 28 24" width="24" height="20">
        <path d="M2 8 H10 M1 12 H9 M3 16 H10" stroke="#10b981" stroke-width="2" stroke-linecap="round"/>
        <circle cx="18" cy="12" r="8" fill="#ecfdf5" stroke="#10b981" stroke-width="2"/>
        <path d="M18 8 V12 L21 14" fill="none" stroke="#059669" stroke-width="2" stroke-linecap="round"/>
      </svg>
    </span>`;

    const presetList = Array.isArray(lState.presets) && lState.presets.length > 0
      ? lState.presets
      : [
          { id: 'super_quick', title: '2 PLAYERS', variant_key: 'super_quick', match_type: 'free', entry_fee: 0, max_players: 2, duration_sec: 150, badge_text: 'SUPER QUICK', power_up_text: '⚡ Power-up Game!' },
          { id: 'quick', title: '2 PLAYERS', variant_key: 'quick', match_type: 'free', entry_fee: 0, max_players: 2, duration_sec: 180, badge_text: 'QUICK', power_up_text: '' },
        ];

    const renderPresetBadge = (p) => {
      const bText = String(p.badge_text || p.variant_key || 'QUICK').toUpperCase();
      if (bText.includes('SUPER') || p.variant_key === 'super_quick') return superQuickBadge;
      if (bText === 'QUICK' && (!p.match_type || p.match_type === 'free')) return quickBadge;
      return `<span style="display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:900;font-style:italic;color:#0f172a;letter-spacing:0.2px;"><span>${esc(bText)}</span></span>`;
    };

    const cardsHtml = presetList.map((p) => {
      const isPaid = String(p.match_type || 'free').toLowerCase() === 'paid' && Number(p.entry_fee) > 0;
      const fee = isPaid ? (Number(p.entry_fee) || 0) : 0;
      const nPl = Number(p.max_players) || 2;
      const durSec = Number(p.duration_sec) || 150;
      const liveKey = `${isPaid ? 'paid' : 'free'}:${fee}:${durSec}:${nPl}`;
      const livePlaying = Number(lState.livePlayingMap?.[liveKey] || 0);
      const commPct = lState.ludoCommEnabled ? Math.min(30, Math.max(0, Number(lState.ludoCommPct) || 0)) : 0;
      const pool = fee * nPl;
      const winAmt = Math.max(0, pool - Math.floor((pool * commPct) / 100));
      const keyArg = esc(String(p.id || p.variant_key || 'super_quick'));
      const durMins = Math.floor(durSec / 60);
      const durSecs = durSec % 60;
      const durChip = isPaid ? `⏱ ${durMins}m${durSecs ? ` ${durSecs}s` : ''}` : '';
      return `
        <div class="sz-ps-tcard">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 14px 4px;border-bottom:1px solid #f1f5f9;">
            <span class="ps-live-playing" data-live-key="${liveKey}" style="font-size:11px;font-weight:800;color:#047857;display:inline-flex;align-items:center;gap:4px;">
              🟢 ${livePlaying} Playing
            </span>
            ${renderPresetBadge(p)}
          </div>
          <div style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div style="font-size:16px;font-weight:900;color:#0f172a;letter-spacing:0.2px;">${esc(p.title || `${nPl} PLAYERS`)}</div>
              <div style="font-size:10px;font-weight:700;color:#64748b;margin-top:2px;">${isPaid ? `WIN C ${fmt(winAmt)} • ${durChip}` : '1 WINNER'}</div>
            </div>
            <span style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:999px;padding:4px 9px;font-size:10.5px;font-weight:800;white-space:nowrap;">
              🕒 <span class="ps-slot-timer">${slotStr}</span>
            </span>
            <button onclick="playZupeePlayStore('${keyArg}')" style="background:#16a34a;color:#ffffff;border:none;border-radius:999px;padding:9px 18px;font-size:12.5px;font-weight:900;box-shadow:0 3px 10px rgba(22,163,74,0.28);cursor:pointer;white-space:nowrap;">
              ${isPaid ? `C ${fee}` : 'Play Now'}
            </button>
          </div>
          ${p.power_up_text ? `
            <div style="background:#fef8e6;padding:6px 14px;font-size:11px;font-weight:800;color:#92400e;display:flex;align-items:center;justify-content:flex-end;gap:4px;border-top:1px solid #fef3c7;">
              <span>${esc(p.power_up_text)}</span>
            </div>` : ''}
        </div>
      `;
    }).join('');

    ob.innerHTML = `
      <div class="sz-ps-lobby-wrap" id="psLobbyScroll">
        <div style="position:sticky;top:0;z-index:25;background:linear-gradient(180deg,#04135e 0%,#08238c 100%);padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;box-shadow:0 2px 10px rgba(2,10,50,0.35);">
          <button onclick="closeOverlay()" style="position:relative;z-index:5;flex-shrink:0;display:flex;align-items:center;gap:6px;background:none;border:none;color:#ffffff;font-size:15px;font-weight:800;padding:6px 4px;cursor:pointer;">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>
            <span>${esc(lState.card?.name || 'Ludo')}</span>
          </button>
          <div style="display:flex;align-items:center;gap:5px;pointer-events:none;">
            ${ludoWordmarkSvg}
            ${miniBoard}
          </div>
          <div style="background:#ffffff;color:#1e3a8a;border-radius:999px;padding:5px 13px;font-size:12px;font-weight:900;box-shadow:0 3px 10px rgba(0,0,0,0.22);flex-shrink:0;">
            C ${fmt(myCoinVal)}
          </div>
        </div>
        <div class="sz-ps-lobby-hero" style="padding-top:2px;">
          ${perspectiveBoardSvg}
        </div>

        <div class="sz-ps-lobby-sheet">
          <div style="font-size:16px;font-weight:900;color:#0f172a;margin-bottom:12px;">Tournaments</div>

          ${cardsHtml}

          <div class="sz-ps-tcard" style="margin-top:16px;border-color:#c4b5fd;">
            <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:linear-gradient(135deg,#ede9fe,#f5f3ff);border-bottom:1px solid #e9d5ff;">
              <div>
                <div style="font-size:13.5px;font-weight:900;color:#4c1d95;">👥 Play With Friends (Private Room)</div>
                <div style="font-size:10px;font-weight:700;color:#6d28d9;">Create room &amp; invite friends OR join with Room Code</div>
              </div>
            </div>
            <div style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${[0, 10, 25, 50, 100].map((fee) => `
                  <button type="button" onclick="setFriendLudoFee(${fee})" style="
                    padding:5px 10px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;
                    border:1px solid ${lState.friendFee === fee ? '#7c3aed' : '#e2e8f0'};
                    background:${lState.friendFee === fee ? '#7c3aed' : '#f8fafc'};
                    color:${lState.friendFee === fee ? '#fff' : '#334155'};
                  ">${fee === 0 ? 'FREE' : `C ${fee}`}</button>`).join('')}
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="display:flex;gap:6px;">
                  ${[2, 4].map((np) => `
                    <button type="button" onclick="setFriendLudoPlayers(${np})" style="
                      padding:6px 12px;border-radius:9px;font-size:11.5px;font-weight:800;cursor:pointer;
                      border:1px solid ${lState.friendPlayers === np ? '#16a34a' : '#e2e8f0'};
                      background:${lState.friendPlayers === np ? '#dcfce7' : '#f8fafc'};
                      color:${lState.friendPlayers === np ? '#15803d' : '#475569'};
                    ">${np} Players</button>`).join('')}
                </div>
                <button type="button" onclick="createFriendLudoRoom()" style="background:linear-gradient(135deg,#7c3aed,#5b21b6);color:#fff;border:none;border-radius:999px;padding:8px 16px;font-size:12px;font-weight:900;cursor:pointer;">
                  + Create Room
                </button>
              </div>
              <div style="display:flex;gap:7px;padding-top:8px;border-top:1px dashed #e2e8f0;">
                <input
                  id="friendLudoCodeInp"
                  type="text"
                  maxlength="12"
                  value="${esc(lState.friendCodeInput || '')}"
                  oninput="this.value=this.value.toUpperCase();lState.friendCodeInput=this.value"
                  placeholder="Enter Room Code"
                  style="flex:1;padding:8px 10px;border:1px solid #cbd5e1;border-radius:9px;font-size:12px;font-weight:800;font-family:monospace;text-transform:uppercase;color:#0f172a;background:#f8fafc;"
                />
                <button type="button" onclick="joinFriendLudoByCode()" style="background:#0f172a;color:#fff;border:none;border-radius:9px;padding:8px 14px;font-size:12px;font-weight:800;cursor:pointer;">
                  Join Code
                </button>
              </div>
            </div>
          </div>

          <div style="text-align:center;margin-top:26px;">
            <button onclick="document.getElementById('overlayBody')?.scrollTo({top:0,behavior:'smooth'})" style="background:none;border:none;cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;gap:2px;">
              <span style="font-size:26px;">🚀</span>
              <span style="font-size:12px;font-weight:800;font-style:italic;color:#1e293b;">take me up</span>
            </button>
          </div>
        </div>

        ${lState.preFlow && (lState.preFlow.phase === 'joined' || lState.preFlow.phase === 'countdown') ? _renderJoinedDrawer() : ''}
      </div>
    `;
  }

  function _renderJoinedDrawer() {
    const pf = lState.preFlow;
    if (!pf) return '';
    const isJoined = pf.phase === 'joined';
    const secStr = `00m:${String(Math.max(0, pf.sec)).padStart(2, '0')}s`;
    return `
      <div class="sz-ps-drawer-backdrop">
        <div class="sz-ps-drawer-card" style="text-align:center;padding:28px 20px 36px;">
          <button onclick="cancelPreFlow()" aria-label="Close" style="position:absolute;top:14px;right:14px;width:30px;height:30px;border-radius:999px;background:#f1f5f9;border:none;font-size:16px;font-weight:900;color:#475569;cursor:pointer;">×</button>
          ${isJoined ? `
            <div style="width:68px;height:68px;border-radius:999px;background:#0f8a42;color:#ffffff;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:900;box-shadow:0 6px 18px rgba(15,138,66,0.3);">✓</div>
            <div style="font-size:20px;font-weight:900;color:#0f172a;">Game Joined</div>
          ` : `
            <div style="width:52px;height:52px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;animation:szHourglassTurn 1.4s infinite ease-in-out;">
              <svg viewBox="0 0 36 44" width="40" height="48">
                <path d="M6 4 H30 L18 22 L30 40 H6 L18 22 Z" fill="#0f7640" stroke="#064e3b" stroke-width="2" stroke-linejoin="round"/>
              </svg>
            </div>
            <div style="font-size:19px;font-weight:900;color:#0f172a;">Game starting in...</div>
            <div style="display:inline-block;margin-top:14px;background:#065f30;color:#ffffff;font-size:14px;font-weight:900;padding:7px 20px;border-radius:999px;font-family:ui-monospace,monospace;">
              ${secStr}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function _renderVsSpotlight() {
    const { myProfile, uid, esc } = _app();
    const ob = document.getElementById('overlayBody');
    if (!ob || !lState.preFlow) return;
    const pf = lState.preFlow;
    const myName = esc(myProfile?.in_game_name || myProfile?.full_name || 'You');
    const myInit = esc((myProfile?.in_game_name || myProfile?.full_name || 'Y').charAt(0).toUpperCase());
    const locked = pf.phase === 'connecting' || pf.phase === 'locked';
    const spinChar = FAKE_SPIN_NAMES[pf.spinIdx % FAKE_SPIN_NAMES.length];
    const oppInit = esc((pf.oppName || 'W').charAt(0).toUpperCase());

    ob.innerHTML = `
      <div class="sz-ps-royal-bg" style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 16px;min-height:100%;position:relative;">
        <div style="display:flex;align-items:center;justify-content:center;gap:22px;width:100%;max-width:340px;">
          <!-- Left: You -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:105px;">
            <div style="width:76px;height:76px;border-radius:999px;border:3px solid #60a5fa;background:#0f2a70;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#fff;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.4);">
              ${myProfile?.avatar_url ? `<img src="${esc(myProfile.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;">` : myInit}
            </div>
            <div style="background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.22);border-radius:999px;padding:3px 14px;font-size:11.5px;font-weight:800;white-space:nowrap;">You</div>
          </div>

          <!-- Center VS -->
          <div style="font-size:32px;font-weight:900;font-style:italic;background:linear-gradient(180deg,#fde047,#d97706);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.5));">
            VS
          </div>

          <!-- Right: Opponent -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:105px;">
            <div style="width:76px;height:76px;border-radius:999px;border:3px solid #60a5fa;background:linear-gradient(135deg,#0f172a,#1e3a8a);display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#fde047;box-shadow:0 8px 24px rgba(0,0,0,0.4);">
              ${locked ? oppInit : spinChar}
            </div>
            <div style="background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.22);border-radius:999px;padding:3px 12px;font-size:11.5px;font-weight:800;white-space:nowrap;">
              ${locked ? esc(pf.oppName) : 'Searching...'}
            </div>
            ${locked ? `<div style="font-size:10px;color:#cbd5e1;font-weight:700;">📍 ${esc(pf.oppCity)}</div>` : ''}
          </div>
        </div>

        <div style="position:absolute;bottom:92px;left:0;right:0;text-align:center;">
          ${pf.phase === 'connecting' ? `
            <div style="font-size:30px;margin-bottom:6px;">✨</div>
            <div style="font-size:14px;font-weight:800;color:#ffffff;">Connecting...</div>
          ` : `
            <div style="font-size:14px;font-weight:800;color:#e2e8f0;">${locked ? 'Opponent Found!' : 'Searching for players...'}</div>
          `}
        </div>
      </div>
    `;
  }

  function _renderWaitingRoom(room) {
    const { esc, fmt } = _app();
    const ob = document.getElementById('overlayBody');
    if (!ob) return;
    const joinedCnt = lState.players.length || 1;
    const maxP = Number(room.max_players) || 2;
    const isPaid = room.match_type === 'paid' && Number(room.entry_fee) > 0;
    let remWait = 180;
    if (room.expires_at) {
      remWait = Math.max(0, Math.ceil((new Date(room.expires_at).getTime() - Date.now()) / 1000));
    }
    const wm = String(Math.floor(remWait / 60)).padStart(2, '0');
    const ws = String(remWait % 60).padStart(2, '0');

    ob.innerHTML = `
      <div class="sz-ps-royal-bg" style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 18px;min-height:100%;text-align:center;">
        <div style="width:100%;max-width:340px;background:rgba(15,23,42,0.82);border:1.5px solid rgba(96,165,250,0.45);border-radius:20px;padding:24px 18px;box-shadow:0 14px 36px rgba(0,0,0,0.4);">
          <div style="font-size:34px;margin-bottom:8px;">⏳</div>
          <div style="font-size:18px;font-weight:900;color:#ffffff;">Finding Opponent...</div>
          <div style="font-size:12px;color:#bfdbfe;margin-top:4px;">${esc(room.title || 'Ludo Match')} • Room <strong>${esc(room.room_code || '')}</strong></div>

          <div style="display:flex;justify-content:center;gap:10px;margin:16px 0;">
            <span style="background:rgba(59,130,246,0.22);border:1px solid #60a5fa;color:#fff;font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px;">
              👥 ${joinedCnt} / ${maxP} Joined
            </span>
            ${isPaid ? `<span style="background:rgba(16,185,129,0.22);border:1px solid #34d399;color:#6ee7b7;font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px;">Entry: C ${fmt(room.entry_fee)}</span>` : ''}
          </div>

          <div id="psWaitTimer" style="font-family:ui-monospace,monospace;font-size:14px;font-weight:900;color:#fde047;margin-bottom:14px;">
            Auto-refund if unmatched in ${wm}:${ws}
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            ${lState.players.map((pl) => `
              <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.08);border-radius:10px;padding:8px 12px;font-size:12px;font-weight:800;color:#fff;">
                <span>✓ ${esc(pl.display_name || 'Player')}</span>
                <span style="color:#4ade80;">Ready</span>
              </div>
            `).join('')}
          </div>

          ${room.visibility === 'friends' ? (() => {
            const friends = typeof szSocial !== 'undefined' ? (szSocial.friends || []) : [];
            return `
              <div style="margin-top:14px;padding-top:12px;border-top:1px dashed rgba(255,255,255,0.18);text-align:left;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                  <span style="font-size:11px;font-weight:800;color:#fde047;">INVITE FRIENDS TO THIS ROOM</span>
                  <button type="button" onclick="copyText('${esc(room.room_code || '')}','Room Code copied!')" style="background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.3);color:#fff;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:999px;cursor:pointer;">📋 ${esc(room.room_code || '')}</button>
                </div>
                ${friends.length === 0
                  ? `<div style="font-size:11px;color:#94a3b8;">Share Room Code above with friends, or connect friends in Chat Hub!</div>`
                  : `<div style="display:flex;flex-direction:column;gap:6px;max-height:130px;overflow-y:auto;">
                      ${friends.map((fr) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.06);border-radius:8px;padding:6px 10px;">
                          <span style="font-size:12px;font-weight:700;color:#fff;">${fr.is_online ? '🟢 ' : ''}${esc(fr.full_name)}</span>
                          <button type="button" onclick="inviteFriendToLudo('${room.id}','${fr.friend_id}')" style="background:#16a34a;color:#fff;border:none;border-radius:999px;padding:4px 10px;font-size:10.5px;font-weight:800;cursor:pointer;">Invite</button>
                        </div>`).join('')}
                     </div>`}
              </div>`;
          })() : ''}

          <button onclick="leaveWaitingLudoRoom('${room.id}')" style="margin-top:18px;width:100%;padding:12px;border-radius:999px;border:none;background:linear-gradient(135deg,#ef4444,#b91c1c);color:#ffffff;font-size:13.5px;font-weight:900;cursor:pointer;box-shadow:0 4px 12px rgba(239,68,68,0.35);">
            ${isPaid ? `Cancel & Refund C ${fmt(room.entry_fee)}` : 'Leave Lobby'}
          </button>
        </div>
      </div>
    `;
  }

  // ---- ACTIVE GAME BOARD (EXACT SKY BLUE PLAY STORE UI) ----
  function _renderActiveGame() {
    const { uid, esc } = _app();
    const ob = document.getElementById('overlayBody');
    if (!ob) return;
    const room = lState.activeRoom;
    if (!room) return _renderLobby();

    if (room.status === 'completed') return _renderWinnerScreen(room);
    if (room.status === 'waiting') return _renderWaitingRoom(room);
    if (room.status === 'cancelled') {
      lState.activeRoom = null;
      return _renderLobby();
    }

    const table = lState.tables.find((t) => t.id === lState.selectedTableId) || lState.tables[0] || null;
    if (!table) return _renderLobby();

    const players = lState.players.filter((p) => p.table_id === table.id).sort((a, b) => a.seat_index - b.seat_index);
    const myPlayer = players.find((p) => p.user_id === uid) || players[0] || null;
    const pByColor = {};
    players.forEach((p) => { pByColor[Number(p.color_index)] = p; });
    const myColorIdx = myPlayer ? Number(myPlayer.color_index ?? 3) : 3;
    const isMultiOpp = players.length > 2;
    const tlPlayer = isMultiOpp ? (pByColor[(myColorIdx + 1) % 4] || null) : null;
    const trPlayer = isMultiOpp
      ? (pByColor[(myColorIdx + 2) % 4] || null)
      : (players.find((p) => p.id !== myPlayer?.id) || players[1] || null);
    const brPlayer = isMultiOpp ? (pByColor[(myColorIdx + 3) % 4] || null) : null;

    const oppPlayer = trPlayer;
    const isMyRoll = table.status === 'playing' && myPlayer && Number(table.current_seat) === Number(myPlayer.seat_index) && table.turn_phase === 'roll';
    const isMyMove = table.status === 'playing' && myPlayer && Number(table.current_seat) === Number(myPlayer.seat_index) && table.turn_phase === 'move';
    const isSeatTurn = (pl) => Boolean(table.status === 'playing' && pl && Number(table.current_seat) === Number(pl.seat_index));
    const rerollsLeft = Number(myPlayer?.free_rerolls_left || 0);
    const canReroll = isMyMove && rerollsLeft > 0 && !lState.rolling && !lState.moving;
    const isSuperQuick = String(room.title || '').toLowerCase().includes('super') || Number(room.duration_sec || 150) <= 150;

    // Top match countdown string
    let remMatch = Number(room.duration_sec || 150);
    if (room.match_ends_at) {
      remMatch = Math.max(0, Math.ceil((new Date(room.match_ends_at).getTime() - Date.now()) / 1000));
    }
    const mm = String(Math.floor(remMatch / 60)).padStart(2, '0');
    const ss = String(remMatch % 60).padStart(2, '0');

    // Miss Popup card HTML (near corner of player who missed)
    let missPopupHtml = '';
    if (lState.missPopup && lState.missPopup.expiresAt > Date.now()) {
      const m = lState.missPopup;
      const isTL = tlPlayer && Number(m.seat) === Number(tlPlayer.seat_index);
      const isTR = trPlayer && Number(m.seat) === Number(trPlayer.seat_index);
      const isBR = brPlayer && Number(m.seat) === Number(brPlayer.seat_index);
      const posStyle = isTL ? 'top:116px;left:14px;' : isTR ? 'top:116px;right:14px;' : isBR ? 'bottom:116px;right:14px;' : 'bottom:116px;left:14px;';
      missPopupHtml = `
        <div style="position:absolute;${posStyle}z-index:25;background:#ffffff;border-radius:12px;padding:10px 12px;box-shadow:0 10px 26px rgba(15,23,42,0.32);min-width:174px;color:#0f172a;border:1px solid #e2e8f0;animation:szFadeIn 0.16s ease-out;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <span style="font-size:10.5px;font-weight:900;color:#1e3a8a;letter-spacing:0.3px;">TURN MISSED</span>
            <button onclick="dismissMissPopup()" style="background:#e0f2fe;border:none;width:18px;height:18px;border-radius:5px;font-size:12px;font-weight:900;color:#0284c7;cursor:pointer;">×</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;">
            <div>
              <div style="font-size:18px;">${m.count >= 1 ? '❤️' : '🤍'}</div>
              <div style="font-size:8.5px;font-weight:800;color:#334155;">1st<br>MISS</div>
            </div>
            <div>
              <div style="font-size:18px;">${m.count >= 2 ? '❤️' : '🤍'}</div>
              <div style="font-size:8.5px;font-weight:800;color:#334155;">2nd<br>MISS</div>
            </div>
            <div>
              <div style="font-size:18px;">${m.count >= 3 ? '💔' : '🩶'}</div>
              <div style="font-size:8.5px;font-weight:800;color:#334155;">GAME<br>OVER</div>
            </div>
          </div>
        </div>
      `;
    }

    const missBannerHtml = lState.missBanner && lState.missBanner.expiresAt > Date.now()
      ? `<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:26;background:linear-gradient(90deg,transparent,rgba(37,99,235,0.94),transparent);color:#ffffff;padding:8px 26px;font-size:14px;font-weight:900;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,0.45);pointer-events:none;">❤️ ${esc(lState.missBanner.text)}</div>`
      : '';

    const waitingHtml = lState.waitingUntil > Date.now()
      ? `<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:24;background:#ffffff;border:2px solid #2563eb;border-radius:10px;padding:12px 26px;font-size:14px;font-weight:900;color:#1e3a8a;box-shadow:0 12px 28px rgba(0,0,0,0.32);white-space:nowrap;">Waiting for Players</div>`
      : '';

    const cutSparkHtml = lState.cutSpark && lState.cutSpark.expiresAt > Date.now()
      ? `<div style="position:absolute;top:48%;left:50%;z-index:27;background:linear-gradient(135deg,#fbbf24,#ef4444);color:#ffffff;border:2px solid #ffffff;border-radius:999px;padding:7px 20px;font-size:15px;font-weight:900;white-space:nowrap;box-shadow:0 8px 22px rgba(239,68,68,0.55);pointer-events:none;animation:szCutSpark 1.1s ease-out forwards;">💥 ${esc(lState.cutSpark.text)}</div>`
      : '';

    const _renderMiniOppDock = (pl, alignRight) => {
      if (!pl) return '<div></div>';
      const active = isSeatTurn(pl);
      const diceShown = active ? (table.dice_value || 5) : 5;
      const avatarEl = `<div style="position:relative;">
        ${_renderReactionBubble(pl.seat_index)}
        <div class="sz-ps-avatar-ring">
          <div class="sz-ps-avatar-inner">${_renderDockAvatar(pl, false, esc)}</div>
        </div>
        ${pl.is_eliminated ? `<div style="position:absolute;top:-5px;right:-6px;background:#0f172a;color:#facc15;font-size:8px;font-weight:900;padding:2px 6px;border-radius:999px;border:1px solid #fff;">LEFT</div>` : ''}
      </div>`;
      const diceEl = `<div class="sz-ps-dice-bubble ${alignRight ? 'tail-right' : 'tail-left'} ${active ? 'is-active-turn' : ''}">
        <button disabled class="sz-ps-dice-box" style="opacity:${active ? 1 : 0.72};">${_renderDiceSvg(diceShown, 32)}</button>
      </div>`;
      return `
        <div style="display:flex;flex-direction:column;align-items:${alignRight ? 'flex-end' : 'flex-start'};">
          <div style="display:flex;align-items:center;gap:10px;">
            ${alignRight ? `${diceEl}${avatarEl}` : `${avatarEl}${diceEl}`}
          </div>
          <div style="background:#0c4ca3;color:#ffffff;font-size:10.5px;font-weight:800;padding:2px 10px;border-radius:8px 8px 0 0;margin-top:3px;box-shadow:0 2px 6px rgba(0,0,0,0.16);max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${esc(pl.display_name || 'Player')}
          </div>
        </div>`;
    };

    ob.innerHTML = `
      <div class="sz-ps-sky-bg">
        <!-- TOP BAR -->
        <div style="display:flex;align-items:center;justify-content:space-between;padding:2px 4px;">
          <div style="display:flex;align-items:center;gap:7px;">
            <button onclick="openSettingsDrawer()" aria-label="Settings" style="width:32px;height:32px;border-radius:999px;background:#0b4ea2;border:2px solid rgba(255,255,255,0.45);color:#ffffff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,0.2);">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>
            </button>
            <div style="width:32px;height:32px;border-radius:999px;background:#ffffff;border:2px solid ${lState.connLost ? '#f59e0b' : '#93c5fd'};display:flex;align-items:center;justify-content:center;color:${lState.connLost ? '#d97706' : '#16a34a'};box-shadow:0 3px 8px rgba(0,0,0,0.12);" title="${lState.connLost ? 'Reconnecting...' : 'Connected'}">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg>
            </div>
            ${lState.connLost ? `<span style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;font-size:10px;font-weight:900;padding:3px 9px;border-radius:999px;">Reconnecting...</span>` : ''}
          </div>

          <div id="psMatchTimer" style="background:#ffffff;border:2px solid #93c5fd;border-radius:999px;padding:3px 14px;font-family:ui-monospace,monospace;font-size:15px;font-weight:900;color:#0f3a96;display:inline-flex;align-items:center;gap:5px;box-shadow:0 3px 10px rgba(0,0,0,0.12);">
            <span style="font-size:14px;">⏱</span><span>${mm}:${ss}</span>
          </div>

          <div style="display:flex;align-items:center;gap:4px;background:rgba(11,78,162,0.75);border:1.5px solid rgba(255,255,255,0.4);border-radius:999px;padding:2px 5px;box-shadow:0 3px 8px rgba(0,0,0,0.18);">
            ${['🔥', '👍', '😂', '🍀'].map((em) => `<button type="button" onclick="sendLudoReaction('${em}')" aria-label="React ${em}" style="background:none;border:none;font-size:14px;line-height:1;padding:3px;cursor:pointer;">${em}</button>`).join('')}
          </div>
        </div>

        <!-- TOP OPPONENT DOCK(S) -->
        <div style="width:min(94vw,50vh,388px);margin:0 auto;display:flex;align-items:flex-end;justify-content:${isMultiOpp ? 'space-between' : 'flex-end'};gap:8px;">
          ${isMultiOpp ? _renderMiniOppDock(tlPlayer, false) : ''}
          ${_renderMiniOppDock(trPlayer, true)}
        </div>

        <!-- FULL-WIDTH EDGE-TO-EDGE BOARD -->
        <div class="sz-ps-board-card">
          ${_renderBoardSvg(table, players, myPlayer)}
          ${waitingHtml}
          ${missBannerHtml}
          ${cutSparkHtml}
        </div>

        <!-- BOTTOM PLAYER DOCK (+ BOTTOM-RIGHT OPPONENT IN 4P) -->
        <div style="width:min(94vw,50vh,388px);margin:0 auto;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
          <div style="display:flex;flex-direction:column;align-items:flex-start;">
            <div style="background:#0c4ca3;color:#ffffff;font-size:10.5px;font-weight:800;padding:2px 12px;border-radius:0 0 8px 8px;margin-bottom:4px;box-shadow:0 2px 6px rgba(0,0,0,0.16);">
              ${esc(myPlayer?.display_name || 'You')}
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <button onclick="openMyLudoProfile()" aria-label="My Profile" style="background:none;border:none;padding:0;cursor:pointer;position:relative;">
                ${_renderReactionBubble(myPlayer?.seat_index)}
                <div class="sz-ps-avatar-ring">
                  <div class="sz-ps-avatar-inner">${_renderDockAvatar(myPlayer, true, esc)}</div>
                </div>
              </button>

              <div class="sz-ps-dice-bubble tail-left ${isMyRoll ? 'is-active-turn' : ''}">
                <button id="psMyDiceBtn" class="sz-ps-dice-box ${isMyRoll ? 'my-roll' : ''} ${lState.rolling ? 'rolling' : ''}"
                  ${isMyRoll && !lState.rolling ? '' : 'disabled'} onclick="rollMyLudoDice('${table.id}')">
                  ${_renderDiceSvg((table.current_seat === myPlayer?.seat_index && table.dice_value) ? table.dice_value : 5, 32)}
                </button>
              </div>

              ${isSuperQuick ? `
                <div style="display:flex;flex-direction:column;align-items:center;gap:2px;position:relative;">
                  <button onclick="rerollMyLudoDice('${table.id}')" ${canReroll ? '' : 'disabled'} aria-label="Free Reroll"
                    style="width:38px;height:38px;border-radius:999px;border:2px solid rgba(255,255,255,0.45);background:${canReroll ? '#1d4ed8' : 'rgba(29,78,216,0.45)'};color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;cursor:${canReroll ? 'pointer' : 'default'};box-shadow:0 3px 10px rgba(0,0,0,0.2);">
                    ↻
                  </button>
                  <span style="background:${canReroll ? '#1d4ed8' : 'rgba(29,78,216,0.65)'};color:#ffffff;font-size:8.5px;font-weight:900;padding:1.5px 7px;border-radius:6px;white-space:nowrap;border:1px solid rgba(255,255,255,0.28);">
                    🪙 FREE (${rerollsLeft})
                  </span>
                </div>
              ` : ''}
            </div>
          </div>

          ${isMultiOpp && brPlayer ? `
            <div style="display:flex;flex-direction:column;align-items:flex-end;">
              <div style="background:#0c4ca3;color:#ffffff;font-size:10.5px;font-weight:800;padding:2px 10px;border-radius:0 0 8px 8px;margin-bottom:4px;box-shadow:0 2px 6px rgba(0,0,0,0.16);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${esc(brPlayer.display_name || 'Player 4')}
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <div class="sz-ps-dice-bubble tail-right ${isSeatTurn(brPlayer) ? 'is-active-turn' : ''}">
                  <button disabled class="sz-ps-dice-box" style="opacity:${isSeatTurn(brPlayer) ? 1 : 0.72};">${_renderDiceSvg(isSeatTurn(brPlayer) ? (table.dice_value || 5) : 5, 32)}</button>
                </div>
                <div class="sz-ps-avatar-ring" style="position:relative;">
                  ${_renderReactionBubble(brPlayer.seat_index)}
                  <div class="sz-ps-avatar-inner">${_renderDockAvatar(brPlayer, false, esc)}</div>
                </div>
              </div>
            </div>` : ''}
        </div>

        ${missPopupHtml}
        ${lState.settingsOpen ? _renderSettingsDrawer() : ''}
        ${lState.profileOpen ? _renderMyProfileModal(myPlayer) : ''}
      </div>
    `;
  }

  function _renderSettingsDrawer() {
    function sw(val, fn) {
      return `<div class="sz-ps-switch" onclick="${fn}">
        <span class="${!val ? 'active' : ''}">Off</span>
        <span class="${val ? 'active' : ''}">On</span>
      </div>`;
    }
    return `
      <div class="sz-ps-drawer-backdrop" onclick="if(event.target===this)closeSettingsDrawer()">
        <div class="sz-ps-drawer-card">
          <button onclick="closeSettingsDrawer()" aria-label="Close Settings" style="position:absolute;top:14px;right:14px;width:30px;height:30px;border-radius:999px;background:#f1f5f9;border:none;font-size:17px;font-weight:900;color:#475569;cursor:pointer;">×</button>
          <div style="display:flex;flex-direction:column;gap:18px;max-width:290px;margin:16px auto 10px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:10px;">🎵 Music</span>
              ${sw(lState.musicOn, 'togglePsMusic()')}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:10px;">🔊 Sound</span>
              ${sw(lState.sfxOn, 'togglePsSfx()')}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:10px;">📳 Vibration</span>
              ${sw(lState.vibOn, 'togglePsVib()')}
            </div>
          </div>
          <div style="border-top:1px solid #e2e8f0;margin:18px 0 12px;"></div>
          <div style="text-align:center;">
            <button onclick="exitPlayStoreGame()" style="background:none;border:none;font-size:14px;font-weight:800;color:#0f172a;cursor:pointer;padding:6px 14px;">
              Exit Game &nbsp; &rsaquo;
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function _renderMyProfileModal(myPlayer) {
    const { myProfile, esc } = _app();
    const played = Number(lState.myStats?.played || 0);
    const won = Number(lState.myStats?.won || 0);
    const lost = Number(lState.myStats?.lost || 0);
    const name = esc(myPlayer?.display_name || myProfile?.in_game_name || myProfile?.full_name || 'Player');
    const init = esc((myPlayer?.display_name || 'P').charAt(0).toUpperCase());

    return `
      <div class="sz-ps-drawer-backdrop" style="align-items:center;padding:18px;" onclick="if(event.target===this)closeMyLudoProfile()">
        <div style="width:100%;max-width:340px;background:#ffffff;border-radius:20px;padding:42px 18px 22px;color:#0f172a;position:relative;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.4);">
          <button onclick="closeMyLudoProfile()" style="position:absolute;top:-10px;right:-10px;width:30px;height:30px;border-radius:999px;background:#ffffff;border:2px solid #cbd5e1;font-size:17px;font-weight:900;color:#0f172a;cursor:pointer;">×</button>
          <div style="position:absolute;top:-34px;left:50%;transform:translateX(-50%);width:68px;height:68px;border-radius:999px;border:4px solid #ffffff;background:linear-gradient(135deg,#1e3a8a,#0f172a);color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900;box-shadow:0 6px 16px rgba(0,0,0,0.28);overflow:hidden;">
            ${myPlayer?.avatar_url ? `<img src="${esc(myPlayer.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;">` : init}
          </div>
          <div style="font-size:18px;font-weight:900;color:#1e293b;">My Profile</div>
          <div style="font-size:11px;font-weight:700;color:#64748b;margin-top:2px;">${name}</div>

          <svg viewBox="0 0 180 86" width="170" height="82" style="margin:10px auto 0;display:block;">
            <polygon points="30,42 90,14 150,42 90,74" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
            <polygon points="36,42 86,18 90,42 62,56" fill="#1474db"/>
            <polygon points="90,18 144,42 118,56 90,42" fill="#e53935"/>
            <polygon points="62,56 90,42 90,70 36,42" fill="#f8b90e" opacity="0.85"/>
            <polygon points="90,42 118,56 144,42 90,70" fill="#109c44" opacity="0.9"/>
            <circle cx="74" cy="30" r="11" fill="#e53935" stroke="#fff" stroke-width="1.5"/>
            <circle cx="106" cy="30" r="11" fill="#facc15" stroke="#fff" stroke-width="1.5"/>
          </svg>

          <div style="background:#eaecf0;border:1px solid #cbd5e1;border-radius:14px;padding:16px 12px;margin-top:-10px;">
            <div style="font-size:16px;font-weight:900;color:#0f172a;">${played}</div>
            <div style="font-size:13px;font-weight:800;color:#1e293b;margin-top:2px;">Games Played</div>
            <div style="display:flex;justify-content:center;gap:24px;margin-top:14px;">
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:34px;height:34px;border-radius:999px;background:#cbd5e1;display:inline-flex;align-items:center;justify-content:center;font-size:17px;">🏆</span>
                <div style="text-align:left;">
                  <div style="font-size:13px;font-weight:900;">${won}</div>
                  <div style="font-size:11px;font-weight:700;color:#475569;">Won</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:34px;height:34px;border-radius:999px;background:#cbd5e1;display:inline-flex;align-items:center;justify-content:center;font-size:17px;">👎</span>
                <div style="text-align:left;">
                  <div style="font-size:13px;font-weight:900;">${lost}</div>
                  <div style="font-size:11px;font-weight:700;color:#475569;">Lost</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---- EXACT WINNER / RESULT SCREEN (MEDIA_1796281589040) ----
  function _renderWinnerScreen(room) {
    const { uid, esc } = _app();
    const ob = document.getElementById('overlayBody');
    if (!ob) return;
    const ranked = [...lState.players].sort((a, b) => {
      if (a.rank_pos && b.rank_pos) return a.rank_pos - b.rank_pos;
      if (!!a.is_eliminated !== !!b.is_eliminated) return a.is_eliminated ? 1 : -1;
      return Number(b.score || 0) - Number(a.score || 0);
    });
    const myRank = ranked.findIndex((p) => p.user_id === uid) + 1;
    const iWon = myRank === 1 || room.winner_user_id === uid;
    const ribbonText = iWon ? 'You Won' : 'You Lost';

    ob.innerHTML = `
      <div class="sz-ps-royal-bg" style="display:flex;flex-direction:column;justify-content:space-between;padding:44px 16px 24px;min-height:100%;">
        <div>
          <!-- Golden Ruby Crown + 3D Folded-Tail Red Ribbon -->
          <div style="text-align:center;position:relative;margin-bottom:-18px;z-index:3;">
            <svg viewBox="0 0 240 105" width="210" height="92" style="display:block;margin:0 auto;filter:drop-shadow(0 5px 12px rgba(0,0,0,0.45));">
              <defs>
                <linearGradient id="psCrownG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#fef08a"/>
                  <stop offset="55%" stop-color="#f59e0b"/>
                  <stop offset="100%" stop-color="#b45309"/>
                </linearGradient>
                <linearGradient id="psRibbonG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#f87171"/>
                  <stop offset="50%" stop-color="#dc2626"/>
                  <stop offset="100%" stop-color="#991b1b"/>
                </linearGradient>
              </defs>
              <!-- Crown -->
              <path d="M84 48 L74 20 L101 34 L120 12 L139 34 L166 20 L156 48 Z" fill="url(#psCrownG)" stroke="#fde68a" stroke-width="1.5" stroke-linejoin="round"/>
              <circle cx="74" cy="18" r="4" fill="#fde047"/>
              <circle cx="120" cy="10" r="4.5" fill="#fde047"/>
              <circle cx="166" cy="18" r="4" fill="#fde047"/>
              <polygon points="120,28 126,35 120,42 114,35" fill="#ef4444" stroke="#ffffff" stroke-width="1"/>
              <!-- Ribbon folded tails -->
              <polygon points="18,62 56,56 56,88 18,92 30,77" fill="#7f1d1d"/>
              <polygon points="222,62 184,56 184,88 222,92 210,77" fill="#7f1d1d"/>
              <polygon points="44,54 56,56 56,88 44,82" fill="#450a0a"/>
              <polygon points="196,54 184,56 184,88 196,82" fill="#450a0a"/>
              <!-- Main ribbon banner -->
              <rect x="44" y="46" width="152" height="36" rx="5" fill="url(#psRibbonG)" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
              <text x="120" y="70" text-anchor="middle" font-size="18" font-weight="900" fill="#ffffff">${ribbonText}</text>
            </svg>
          </div>

          <!-- Blue Translucent Standings Card -->
          <div style="background:rgba(20,76,184,0.88);border-radius:16px;padding:28px 12px 24px;box-shadow:0 12px 32px rgba(0,0,0,0.35);min-height:300px;">
            <div style="text-align:right;font-size:11px;font-weight:700;color:#bfdbfe;padding:0 12px 6px;">Score</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${ranked.map((p, idx) => {
                const isFirst = idx === 0;
                const isMe = p.user_id === uid;
                const label = isMe ? 'You' : esc(p.display_name || `Player ${idx + 1}`);
                const init = esc((p.display_name || 'P').charAt(0).toUpperCase());
                const ord = idx === 0 ? '1st' : idx === 1 ? '2nd' : idx === 2 ? '3rd' : `${idx + 1}th`;
                const rightText = p.is_eliminated ? 'Left' : `${Number(p.score || 0)}`;
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 14px;border-radius:10px;background:${isFirst ? '#19a7f4' : '#0d368f'};box-shadow:${isFirst ? '0 4px 12px rgba(25,167,244,0.35)' : 'none'};">
                    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                      <span style="font-size:13px;font-weight:900;font-style:italic;color:${isFirst ? '#fde047' : '#cbd5e1'};min-width:26px;">${ord}</span>
                      <span style="width:32px;height:32px;border-radius:999px;background:#0f172a;border:2px solid #ffffff;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;color:#fff;overflow:hidden;flex-shrink:0;">
                        ${p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover;">` : init}
                      </span>
                      <span style="font-size:13.5px;font-weight:900;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${label}</span>
                    </div>
                    <span style="font-size:14px;font-weight:900;color:#ffffff;">${rightText}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <button onclick="playAgainCompletedLudo()" style="width:100%;padding:14px 10px;border-radius:999px;border:none;background:linear-gradient(180deg,#ffd43b,#f59f00);color:#3b1e00;font-size:14.5px;font-weight:900;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,0.35);">
            🔄 Play Again
          </button>
          <button onclick="exitCompletedLudo()" style="width:100%;padding:14px 10px;border-radius:999px;border:2px solid rgba(255,255,255,0.45);background:rgba(15,23,42,0.55);color:#ffffff;font-size:14.5px;font-weight:900;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,0.28);">
            Go to lobby
          </button>
        </div>
      </div>
    `;
  }

  function _renderCurrentView() {
    if (!_ludoOverlayOpen()) return;
    if (lState.preFlow) {
      if (lState.preFlow.phase === 'joined' || lState.preFlow.phase === 'countdown') {
        return _renderLobby();
      }
      return _renderVsSpotlight();
    }
    if (!lState.activeRoom) return _renderLobby();
    return _renderActiveGame();
  }

  // ---- DATA FETCH, STEP ANIMATION & MISS DETECTION ----
  async function _fetchRoomState(roomId, silent = false) {
    const { sb, uid } = _app();
    if (!sb || !roomId) return;
    let rRes, pRes, tRes;
    try {
      [rRes, pRes, tRes] = await Promise.all([
        sb.from('ludo_rooms').select('*').eq('id', roomId).maybeSingle(),
        sb.from('ludo_players').select('*').eq('room_id', roomId).eq('round_no', 1).order('seat_index', { ascending: true }),
        sb.from('ludo_tables').select('*').eq('room_id', roomId).eq('round_no', 1).order('table_no', { ascending: true }),
      ]);
    } catch {
      lState.connLost = true;
      if (!silent) _renderCurrentView();
      return;
    }
    if (rRes.error || !rRes.data) {
      if (rRes.error) { lState.connLost = true; if (!silent) _renderCurrentView(); }
      return;
    }
    lState.connLost = false;
    const prevStatus = lState.activeRoom?.status;
    lState.activeRoom = rRes.data;
    const newPlayers = pRes.data || [];
    const newTables = tRes.data || [];
    const activeTable = newTables.find((t) => t.id === lState.selectedTableId) || newTables[0];

    // Check MISS / CUT events from backend
    if (activeTable && activeTable.last_event && activeTable.last_event !== lState.lastSeenEvent) {
      lState.lastSeenEvent = activeTable.last_event;
      if (activeTable.last_event.startsWith('MISS|')) {
        const [, seatStr, cntStr, mName] = activeTable.last_event.split('|');
        const seatNum = Number(seatStr);
        const cntNum = Number(cntStr);
        const ord = cntNum === 1 ? '1st TURN MISS' : cntNum === 2 ? '2nd TURN MISS' : '3rd MISS — GAME OVER';
        lState.missPopup = { seat: seatNum, count: cntNum, name: mName, expiresAt: Date.now() + 3400 };
        lState.missBanner = { text: ord, expiresAt: Date.now() + 2000 };
        _sfx.miss();
      } else if (activeTable.last_event.includes('CUT ')) {
        lState.cutSpark = { text: 'CUT! Points Wiped!', expiresAt: Date.now() + 1400 };
        _sfx.capture();
      }
    }

    // Smooth step animation when a token moves forward
    const moveSteps = [];
    newPlayers.forEach((np) => {
      const oldArr = lState.lastPosByPlayer[np.id];
      const newArr = Array.isArray(np.tokens) ? np.tokens.map(Number) : [0, 0, 0, 0];
      if (oldArr && oldArr.length === 4) {
        newArr.forEach((toPos, tIdx) => {
          const fromPos = Number(oldArr[tIdx]);
          if (toPos > fromPos && fromPos >= 0 && toPos - fromPos <= 6) {
            moveSteps.push({ playerId: np.id, tIdx, fromPos, toPos });
          }
        });
      }
      lState.lastPosByPlayer[np.id] = newArr;
    });

    lState.players = newPlayers;
    lState.tables = newTables;
    if (!lState.selectedTableId || !lState.tables.some((t) => t.id === lState.selectedTableId)) {
      const mine = lState.tables.find((t) => lState.players.some((p) => p.table_id === t.id && p.user_id === uid));
      lState.selectedTableId = mine?.id || lState.tables[0]?.id || null;
    }

    if (prevStatus === 'playing' && rRes.data.status === 'completed') {
      _sfx.win();
      _syncMusicLoop();
    } else if (prevStatus !== 'playing' && rRes.data.status === 'playing') {
      _syncMusicLoop();
    }

    if (moveSteps.length > 0 && !lState.preFlow) {
      lState.animating = true;
      const ms = moveSteps[0];
      for (let p = ms.fromPos + 1; p <= ms.toPos; p++) {
        lState.animPos[ms.playerId] = [...(lState.lastPosByPlayer[ms.playerId] || [0, 0, 0, 0])];
        lState.animPos[ms.playerId][ms.tIdx] = p;
        _sfx.step();
        if (!silent) _renderCurrentView();
        await new Promise((res) => setTimeout(res, 115));
      }
      delete lState.animPos[ms.playerId];
      lState.animating = false;
      if (ms.toPos === 56) _sfx.home();
    }

    if (!silent && !lState.settingsOpen) _renderCurrentView();
    _maybeRunBotOrTimeout();
  }

  async function _maybeRunBotOrTimeout() {
    const { sb, uid } = _app();
    if (!sb || !uid || !lState.activeRoom || lState.activeRoom.status !== 'playing') return;
    if (lState.preFlow || lState.animating) return;

    if (lState.activeRoom.match_ends_at && Date.now() >= new Date(lState.activeRoom.match_ends_at).getTime()) {
      if (!lState.timeoutBusy) {
        lState.timeoutBusy = true;
        try {
          await sb.rpc('finish_zupee_ludo_on_timeout', { p_room_id: lState.activeRoom.id });
          await _fetchRoomState(lState.activeRoom.id);
        } catch {}
        lState.timeoutBusy = false;
      }
      return;
    }

    if (lState.botBusy) return;
    const t = lState.tables.find((tb) => tb.id === lState.selectedTableId) || lState.tables[0];
    if (!t || t.status !== 'playing') return;
    const cur = lState.players.find((p) => p.table_id === t.id && Number(p.seat_index) === Number(t.current_seat) && !p.is_eliminated);
    if (!cur) return;
    const expired = t.turn_deadline_at && Date.now() >= new Date(t.turn_deadline_at).getTime();
    if (!cur.is_bot && !expired) return;

    lState.botBusy = true;
    try {
      await new Promise((res) => setTimeout(res, cur.is_bot ? 650 : 200));
      if (!lState.activeRoom || lState.activeRoom.status !== 'playing') return;
      const { data } = await sb.rpc('play_ludo_bot_or_timeout', { p_table_id: t.id });
      if (data?.acted) {
        if (data.dice) _sfx.roll();
        await _fetchRoomState(lState.activeRoom.id);
      }
    } catch {} finally {
      lState.botBusy = false;
    }
  }

  function _subscribeRoom(roomId) {
    const { sb } = _app();
    if (!sb || !roomId) return;
    if (lState.channel) { try { sb.removeChannel(lState.channel); } catch {} lState.channel = null; }
    if (lState.pollTimer) clearInterval(lState.pollTimer);
    if (lState.tickTimer) clearInterval(lState.tickTimer);

    if (!lState.onlineBound) {
      lState.onlineBound = true;
      window.addEventListener('offline', () => { lState.connLost = true; if (lState.activeRoom) _renderCurrentView(); });
      window.addEventListener('online', () => { lState.connLost = false; if (lState.activeRoom?.id) _fetchRoomState(lState.activeRoom.id); });
    }

    lState.channel = sb.channel(`sz-ps-ludo-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_rooms', filter: `id=eq.${roomId}` }, () => _fetchRoomState(roomId))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_tables', filter: `room_id=eq.${roomId}` }, () => _fetchRoomState(roomId))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_players', filter: `room_id=eq.${roomId}` }, () => _fetchRoomState(roomId))
      .on('broadcast', { event: 'sync' }, () => _fetchRoomState(roomId))
      .on('broadcast', { event: 'react' }, ({ payload }) => {
        if (!payload || payload.seat === undefined || !payload.emoji) return;
        lState.reactions = { ...(lState.reactions || {}), [payload.seat]: { emoji: String(payload.emoji).slice(0, 4), expiresAt: Date.now() + 2500 } };
        _renderCurrentView();
        setTimeout(() => {
          const cur = lState.reactions?.[payload.seat];
          if (cur && cur.expiresAt <= Date.now()) {
            delete lState.reactions[payload.seat];
            _renderCurrentView();
          }
        }, 2550);
      })
      .subscribe();

    lState.pollTimer = setInterval(() => {
      if (!_ludoOverlayOpen() || !lState.activeRoom) return;
      if (lState.activeRoom.status === 'playing') _fetchRoomState(roomId);
    }, 3000);

    lState.tickTimer = setInterval(() => {
      if (!_ludoOverlayOpen() || !lState.activeRoom || lState.preFlow) return;
      const room = lState.activeRoom;
      if (room.status === 'waiting') {
        const wEl = document.getElementById('psWaitTimer');
        if (wEl && room.expires_at) {
          const remW = Math.max(0, Math.ceil((new Date(room.expires_at).getTime() - Date.now()) / 1000));
          const wm = String(Math.floor(remW / 60)).padStart(2, '0');
          const ws = String(remW % 60).padStart(2, '0');
          wEl.textContent = `Auto-refund if unmatched in ${wm}:${ws}`;
          if (remW <= 0) {
            const { sb } = _app();
            if (sb) sb.rpc('sync_ludo_lobby').then(() => _fetchRoomState(room.id)).catch(() => {});
          }
        }
        return;
      }
      if (room.status !== 'playing') return;
      // Match timer update
      if (room.match_ends_at) {
        const rem = Math.max(0, Math.ceil((new Date(room.match_ends_at).getTime() - Date.now()) / 1000));
        const el = document.getElementById('psMatchTimer');
        if (el) {
          const mm = String(Math.floor(rem / 60)).padStart(2, '0');
          const ss = String(rem % 60).padStart(2, '0');
          el.innerHTML = `<span style="font-size:15px;">⏱</span><span>${mm}:${ss}</span>`;
        }
        if (rem <= 0) _maybeRunBotOrTimeout();
      }
      // Corner score circle turn countdown ring
      const t = lState.tables.find((tb) => tb.id === lState.selectedTableId) || lState.tables[0];
      if (t && t.turn_deadline_at) {
        const remT = Math.max(0, (new Date(t.turn_deadline_at).getTime() - Date.now()) / 1000);
        const ringEl = document.getElementById('psTurnRingSvg');
        if (ringEl) {
          const circ = 2 * Math.PI * 2.18;
          ringEl.setAttribute('stroke-dashoffset', (circ * (1 - Math.min(1, remT / 15))).toFixed(3));
        }
        if (remT <= 0) _maybeRunBotOrTimeout();
      }
      // Auto-dismiss expired popups/banners/waiting card cleanly
      let needRender = false;
      if (lState.waitingUntil && Date.now() >= lState.waitingUntil) { lState.waitingUntil = 0; needRender = true; }
      if (lState.missPopup && Date.now() >= lState.missPopup.expiresAt) { lState.missPopup = null; needRender = true; }
      if (lState.missBanner && Date.now() >= lState.missBanner.expiresAt) { lState.missBanner = null; needRender = true; }
      if (lState.cutSpark && Date.now() >= lState.cutSpark.expiresAt) { lState.cutSpark = null; needRender = true; }
      if (needRender) _renderCurrentView();
    }, 250);
  }

  // ---- PUBLIC ENTRY POINTS ----
  window.openLudoArena = async function (card, silentRefresh = false) {
    lState.card = card || lState.card;
    document.body.classList.add('sz-ludo-open');
    if (!silentRefresh) {
      document.getElementById('overlayTitle').textContent = 'Ludo';
      document.getElementById('overlayScreen').classList.add('open');
    }

    async function _refreshLivePlayingCounts(updateDomOnly = false) {
      const { sb } = _app();
      if (!sb) return;
      try {
        const { data, error } = await sb.rpc('get_ludo_live_playing_counts');
        if (error || !Array.isArray(data)) return;
        const nextMap = {};
        data.forEach((row) => {
          const k = `${String(row.match_type || 'free').toLowerCase()}:${Number(row.entry_fee) || 0}:${Number(row.duration_sec) || 150}:${Number(row.max_players) || 2}`;
          nextMap[k] = Number(row.playing_players) || 0;
        });
        lState.livePlayingMap = nextMap;
        if (updateDomOnly) {
          document.querySelectorAll('.ps-live-playing[data-live-key]').forEach((el) => {
            const k = el.getAttribute('data-live-key');
            el.textContent = `🟢 ${Number(nextMap[k] || 0)} Playing`;
          });
        }
      } catch {}
    }

    // Lobby slot ticker
    let _liveTick = 0;
    if (lState.lobbySlotTimer) clearInterval(lState.lobbySlotTimer);
    lState.lobbySlotTimer = setInterval(() => {
      if (!_ludoOverlayOpen() || lState.activeRoom) return;
      lState.lobbyCountdown = lState.lobbyCountdown <= 1 ? 59 : lState.lobbyCountdown - 1;
      const str = `00m ${String(lState.lobbyCountdown).padStart(2, '0')}s`;
      document.querySelectorAll('.ps-slot-timer').forEach((el) => { el.textContent = str; });
      _liveTick++;
      if (_liveTick % 10 === 0) _refreshLivePlayingCounts(true);
    }, 1000);

    const { sb, uid } = _app();
    if (sb) {
      Promise.all([
        sb.from('ludo_table_presets').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
        sb.from('app_settings').select('ludo_commission_enabled,ludo_commission_pct,ludo_bot_fallback_enabled').eq('id', 1).maybeSingle(),
        _refreshLivePlayingCounts(false),
      ]).then(([preRes, cfgRes]) => {
        if (!preRes?.error && Array.isArray(preRes.data) && preRes.data.length > 0) {
          lState.presets = preRes.data;
        }
        if (cfgRes?.data) {
          lState.ludoCommEnabled = cfgRes.data.ludo_commission_enabled !== false;
          lState.ludoCommPct = Number(cfgRes.data.ludo_commission_pct ?? 10);
          lState.botFallbackEnabled = cfgRes.data.ludo_bot_fallback_enabled !== false;
        }
        if (_ludoOverlayOpen() && !lState.activeRoom && !lState.preFlow) _renderCurrentView();
      }).catch(() => {});
    }
    if (sb && uid) {
      _refreshMyStats(false);
      await sb.rpc('sync_ludo_lobby').then(() => {}).catch(() => {});
    }
    if (sb && uid && !lState.activeRoom && !lState.preFlow) {
      const { data: openMem } = await sb
        .from('ludo_players')
        .select('room_id, ludo_rooms!inner(id, status, created_at)')
        .eq('user_id', uid)
        .eq('is_eliminated', false)
        .gte('round_no', 1)
        .in('ludo_rooms.status', ['waiting', 'playing'])
        .order('joined_at', { ascending: false })
        .limit(1);
      if (openMem && openMem[0]?.room_id) {
        await window.openLudoRoomById(openMem[0].room_id);
        return;
      }
    }
    _renderCurrentView();
  };

  window.openLudoRoomById = async function (roomId) {
    document.body.classList.add('sz-ludo-open');
    document.getElementById('overlayScreen').classList.add('open');
    _clearPreFlow();
    await _fetchRoomState(roomId);
    _subscribeRoom(roomId);
    _syncMusicLoop();
  };

  // Exact Play Store Join -> Game Joined -> Game starting in... -> Spotlight VS -> Board!
  window.playZupeePlayStore = async function (variantOrId) {
    lState.lastPlayedVariant = variantOrId;
    const { sb, uid, toast, openAuth } = _app();
    if (!uid) { openAuth?.('login', 'Sign in to play Ludo.'); return; }
    const preset = (Array.isArray(lState.presets) ? lState.presets : []).find(
      (p) => String(p.id) === String(variantOrId) || p.variant_key === variantOrId
    );
    const matchType = preset ? String(preset.match_type || 'free').toLowerCase() : 'free';
    const entryFee = matchType === 'paid' ? Math.max(0, Number(preset?.entry_fee || 0)) : 0;
    const maxPlayers = Number(preset?.max_players) === 4 ? 4 : 2;
    const dur = preset ? (Number(preset.duration_sec) || 150) : (variantOrId === 'super_quick' ? 150 : 180);
    const useBot = matchType === 'free' && lState.botFallbackEnabled !== false;
    const city = OPP_CITIES[Math.floor(Math.random() * OPP_CITIES.length)];

    lState.lastPosByPlayer = {};
    lState.animPos = {};
    lState.lastSeenEvent = '';
    lState.missPopup = null;
    lState.missBanner = null;
    lState.cutSpark = null;

    if (matchType === 'paid') {
      try {
        const { data, error } = await sb.rpc('join_or_create_zupee_ludo', {
          p_match_type: 'paid',
          p_entry_fee: entryFee,
          p_max_players: maxPlayers,
          p_with_bot: false,
          p_duration_sec: dur,
        });
        if (error) throw error;
        const rid = data?.room_id;
        if (!rid) throw new Error('Could not join room.');
        await _fetchRoomState(rid, true);
        _subscribeRoom(rid);
        const opp = lState.players.find((p) => p.user_id !== uid);
        if (lState.activeRoom?.status === 'playing' && opp) {
          lState.preFlow = { phase: 'connecting', sec: 1, oppName: opp.display_name || 'Player 2', oppCity: city, roomId: rid, spinIdx: 0 };
          _renderCurrentView();
          setTimeout(() => {
            _clearPreFlow();
            _syncMusicLoop();
            _renderCurrentView();
          }, 1200);
        } else {
          _syncMusicLoop();
          _renderCurrentView();
        }
      } catch (err) {
        toast(err.message || 'Could not join paid Ludo table.', 'error');
      }
      return;
    }

    lState.preFlow = { phase: 'joined', sec: 3, oppName: 'Win1764', oppCity: city, roomId: null, spinIdx: 0 };
    _renderCurrentView();

    let rpcPromise = null;
    let rpcRoomId = null;
    const startRpc = () => {
      if (rpcPromise) return rpcPromise;
      rpcPromise = sb.rpc('join_or_create_zupee_ludo', {
        p_match_type: matchType,
        p_entry_fee: entryFee,
        p_max_players: maxPlayers,
        p_with_bot: useBot,
        p_duration_sec: dur,
      }).then(async ({ data, error }) => {
        if (error) throw error;
        rpcRoomId = data.room_id;
        await _fetchRoomState(rpcRoomId, true);
        const opp = lState.players.find((p) => p.user_id !== uid);
        if (lState.preFlow) {
          lState.preFlow.roomId = rpcRoomId;
          lState.preFlow.oppName = opp?.display_name || 'Win1764';
        }
        return rpcRoomId;
      }).catch((err) => {
        _clearPreFlow();
        _renderCurrentView();
        toast(err.message || 'Could not start Ludo.', 'error');
        return null;
      });
      return rpcPromise;
    };

    let elapsed = 0;
    if (lState.preTimer) clearInterval(lState.preTimer);
    lState.preTimer = setInterval(async () => {
      if (!lState.preFlow) { clearInterval(lState.preTimer); return; }
      elapsed += 250;
      if (elapsed >= 900 && elapsed < 3400) {
        lState.preFlow.phase = 'countdown';
        lState.preFlow.sec = Math.max(1, Math.ceil((3400 - elapsed) / 1000));
        _renderCurrentView();
      } else if (elapsed >= 3400 && elapsed < 5000) {
        if (!rpcPromise) startRpc();
        lState.preFlow.phase = 'vs';
        lState.preFlow.spinIdx++;
        _renderCurrentView();
      } else if (elapsed >= 5000 && elapsed < 5800) {
        lState.preFlow.phase = 'locked';
        _renderCurrentView();
      } else if (elapsed >= 5800 && elapsed < 6600) {
        lState.preFlow.phase = 'connecting';
        _renderCurrentView();
      } else if (elapsed >= 6600) {
        clearInterval(lState.preTimer); lState.preTimer = null;
        const rid = rpcRoomId || await startRpc();
        _clearPreFlow();
        if (rid) {
          lState.waitingUntil = Date.now() + 1100;
          await _fetchRoomState(rid);
          _subscribeRoom(rid);
          _syncMusicLoop();
        }
        _renderCurrentView();
      }
    }, 250);
  };

  window.setFriendLudoFee = function (f) { lState.friendFee = Number(f) || 0; _renderLobby(); };
  window.setFriendLudoPlayers = function (n) { lState.friendPlayers = Number(n) === 4 ? 4 : 2; _renderLobby(); };

  window.createFriendLudoRoom = async function () {
    const { sb, uid, toast, openAuth } = _app();
    if (!uid) { openAuth?.('login', 'Sign in to play Ludo with friends.'); return; }
    try {
      const fee = Number(lState.friendFee) || 0;
      const maxP = Number(lState.friendPlayers) === 4 ? 4 : 2;
      const { data, error } = await sb.rpc('create_friend_ludo_room', {
        p_match_type: fee > 0 ? 'paid' : 'free',
        p_entry_fee: fee,
        p_max_players: maxP,
        p_duration_sec: 150,
      });
      if (error) throw error;
      const rid = data?.room_id;
      if (!rid) throw new Error('Could not create room.');
      await _fetchRoomState(rid, true);
      _subscribeRoom(rid);
      _renderCurrentView();
      toast(`Friend Ludo Room ${data?.room_code || ''} ready!`, 'success');
    } catch (e) { toast(e.message || 'Could not create Friend Ludo room.', 'error'); }
  };

  window.inviteFriendToLudo = async function (roomId, friendId) {
    const { sb, toast } = _app();
    if (!sb || !roomId || !friendId) return;
    try {
      const { error } = await sb.rpc('invite_friend_to_ludo_room', { p_room_id: roomId, p_friend_id: friendId });
      if (error) throw error;
      toast('Ludo invite sent to friend!', 'success');
      if (typeof refreshSocialHubState === 'function') refreshSocialHubState(true);
    } catch (e) { toast(e.message || 'Could not send invite.', 'error'); }
  };

  window.joinFriendLudoByCode = async function (codeArg) {
    const { sb, uid, st, toast, openAuth } = _app();
    if (!uid) { openAuth?.('login', 'Sign in to join a Friend Ludo room.'); return; }
    const code = String(codeArg || lState.friendCodeInput || document.getElementById('friendLudoCodeInp')?.value || '').trim().toUpperCase();
    if (!code) return toast('Enter Room Code first.', 'error');
    try {
      if (!_ludoOverlayOpen()) {
        const ludoCard = (st.gameCards || []).find((g) => String(g.game_type || '').toUpperCase() === 'LUDO');
        if (ludoCard && typeof window.openLudoArena === 'function') {
          await window.openLudoArena(ludoCard, false);
        } else {
          document.body.classList.add('sz-ludo-open');
          const titleEl = document.getElementById('overlayTitle');
          if (titleEl) titleEl.textContent = 'Ludo';
          document.getElementById('overlayScreen')?.classList.add('open');
        }
      }
      const { data, error } = await sb.rpc('join_friend_ludo_room', { p_room_code_or_id: code });
      if (error) throw error;
      const rid = data?.room_id;
      if (!rid) throw new Error('Room not found.');
      await _fetchRoomState(rid, true);
      _subscribeRoom(rid);
      _syncMusicLoop();
      _renderCurrentView();
    } catch (e) { toast(e.message || 'Could not join Friend Ludo room.', 'error'); }
  };

  window.leaveWaitingLudoRoom = async function (roomId) {
    const { sb, toast, syncAll } = _app();
    if (!sb || !roomId) return;
    try {
      const { error } = await sb.rpc('leave_waiting_ludo_room', { p_room_id: roomId });
      if (error) throw error;
      if (lState.channel) { try { sb.removeChannel(lState.channel); } catch {} lState.channel = null; }
      if (lState.pollTimer) { clearInterval(lState.pollTimer); lState.pollTimer = null; }
      if (lState.tickTimer) { clearInterval(lState.tickTimer); lState.tickTimer = null; }
      lState.activeRoom = null;
      lState.players = [];
      lState.tables = [];
      await syncAll(true);
      _renderCurrentView();
      toast('Left waiting lobby.', 'info');
    } catch (e) { toast(e.message || 'Could not leave waiting lobby.', 'error'); }
  };

  window.cancelPreFlow = function () {
    _clearPreFlow();
    _renderCurrentView();
  };

  window.rollMyLudoDice = async function (tableId) {
    const { sb, toast } = _app();
    if (lState.rolling || lState.moving) return;
    lState.rolling = true;
    _sfx.roll();
    _renderCurrentView();
    try {
      const { data, error } = await sb.rpc('roll_ludo_dice', { p_table_id: tableId });
      if (error) throw error;
      if (data?.triple_six) toast('Three 6s in a row — turn skipped!', 'info');
      else if (Number(data?.dice) === 6) _sfx.six();
      try { if (lState.channel) lState.channel.send({ type: 'broadcast', event: 'sync', payload: { ts: Date.now() } }); } catch {}
      await _fetchRoomState(lState.activeRoom.id);
    } catch (e) { toast(e.message || 'Roll failed.', 'error'); }
    finally { lState.rolling = false; _renderCurrentView(); }
  };

  window.rerollMyLudoDice = async function (tableId) {
    const { sb, toast } = _app();
    if (lState.rolling || lState.moving) return;
    lState.rolling = true;
    _sfx.roll();
    _renderCurrentView();
    try {
      const { data, error } = await sb.rpc('reroll_ludo_dice', { p_table_id: tableId });
      if (error) throw error;
      if (data?.triple_six) toast('Three 6s in a row — turn skipped!', 'info');
      else if (Number(data?.dice) === 6) _sfx.six();
      try { if (lState.channel) lState.channel.send({ type: 'broadcast', event: 'sync', payload: { ts: Date.now() } }); } catch {}
      await _fetchRoomState(lState.activeRoom.id);
    } catch (e) { toast(e.message || 'Re-roll failed.', 'error'); }
    finally { lState.rolling = false; _renderCurrentView(); }
  };

  window.moveMyLudoToken = async function (tokenIdx) {
    const { sb, toast } = _app();
    if (lState.moving || lState.animating || !lState.selectedTableId) return;
    lState.moving = true;
    try {
      const { data, error } = await sb.rpc('move_ludo_token', { p_table_id: lState.selectedTableId, p_token_index: tokenIdx });
      if (error) throw error;
      if (data?.captured) _sfx.capture();
      try { if (lState.channel) lState.channel.send({ type: 'broadcast', event: 'sync', payload: { ts: Date.now() } }); } catch {}
      await _fetchRoomState(lState.activeRoom.id);
    } catch (e) { toast(e.message || 'Invalid move.', 'error'); }
    finally { lState.moving = false; _renderCurrentView(); }
  };

  // ---- POPUPS & SETTINGS ----
  window.openSettingsDrawer = function () { lState.settingsOpen = true; _renderCurrentView(); };
  window.closeSettingsDrawer = function () { lState.settingsOpen = false; _renderCurrentView(); };
  window.openMyLudoProfile = function () { lState.profileOpen = true; _renderCurrentView(); _refreshMyStats(true); };
  window.closeMyLudoProfile = function () { lState.profileOpen = false; _renderCurrentView(); };
  window.dismissMissPopup = function () { lState.missPopup = null; _renderCurrentView(); };
  window.togglePsMusic = function () { lState.musicOn = !lState.musicOn; _syncMusicLoop(); _renderCurrentView(); };
  window.togglePsSfx = function () { lState.sfxOn = !lState.sfxOn; _renderCurrentView(); };
  window.togglePsVib = function () { lState.vibOn = !lState.vibOn; if (lState.vibOn) _vib(25); _renderCurrentView(); };

  window.exitPlayStoreGame = async function () {
    const { sb, toast, syncAll } = _app();
    lState.settingsOpen = false;
    if (!lState.activeRoom) { _renderCurrentView(); return; }
    if (!confirm('Exit this game? You will forfeit and opponent wins.')) return;
    try {
      const tid = lState.selectedTableId || lState.tables[0]?.id;
      if (!tid) throw new Error('Table not found.');
      const { data, error } = await sb.rpc('forfeit_ludo_match', { p_table_id: tid });
      if (error) throw error;
      if (data?.finished) {
        await _fetchRoomState(lState.activeRoom.id);
        await syncAll(true);
      } else {
        await window.exitCompletedLudo();
        toast('You left the match.', 'info');
      }
    } catch (e) { toast(e.message || 'Could not exit game.', 'error'); }
  };

  window.sendLudoReaction = function (emoji) {
    const { uid } = _app();
    if (!uid || !lState.activeRoom || Date.now() - lState.lastReactAt < 1200) return;
    const mine = lState.players.find((p) => p.user_id === uid);
    if (!mine) return;
    lState.lastReactAt = Date.now();
    const safeEmoji = ['🔥', '👍', '😂', '🍀'].includes(emoji) ? emoji : '👍';
    lState.reactions = { ...(lState.reactions || {}), [mine.seat_index]: { emoji: safeEmoji, expiresAt: Date.now() + 2500 } };
    _renderCurrentView();
    try {
      if (lState.channel) {
        lState.channel.send({ type: 'broadcast', event: 'react', payload: { seat: mine.seat_index, emoji: safeEmoji } });
      }
    } catch {}
    setTimeout(() => {
      const cur = lState.reactions?.[mine.seat_index];
      if (cur && cur.expiresAt <= Date.now()) {
        delete lState.reactions[mine.seat_index];
        _renderCurrentView();
      }
    }, 2550);
  };

  window.playAgainCompletedLudo = async function () {
    const prevRoom = lState.activeRoom;
    let targetVariant = lState.lastPlayedVariant;
    if (!targetVariant && prevRoom && Array.isArray(lState.presets)) {
      const matchPreset = lState.presets.find((p) =>
        String(p.match_type || '').toLowerCase() === String(prevRoom.match_type || '').toLowerCase() &&
        Number(p.entry_fee || 0) === Number(prevRoom.entry_fee || 0) &&
        Number(p.max_players || 2) === Number(prevRoom.max_players || 2)
      );
      if (matchPreset) targetVariant = matchPreset.id || matchPreset.variant_key;
    }
    await window.exitCompletedLudo();
    await window.playZupeePlayStore(targetVariant || 'super_quick');
  };

  window.exitCompletedLudo = async function () {
    const { sb: _sbInst, syncAll } = _app();
    if (_musicTimer) { clearInterval(_musicTimer); _musicTimer = null; }
    if (lState.pollTimer) { clearInterval(lState.pollTimer); lState.pollTimer = null; }
    if (lState.tickTimer) { clearInterval(lState.tickTimer); lState.tickTimer = null; }
    if (lState.channel && _sbInst) { try { _sbInst.removeChannel(lState.channel); } catch {} lState.channel = null; }
    lState.activeRoom = null;
    lState.players = [];
    lState.tables = [];
    lState.selectedTableId = null;
    lState.lastPosByPlayer = {};
    lState.animPos = {};
    lState.reactions = {};
    lState.missPopup = null;
    lState.missBanner = null;
    lState.lastSeenEvent = '';
    _renderCurrentView();
    syncAll(true).catch(() => {});
  };
})();
