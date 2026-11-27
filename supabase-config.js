const SUPABASE_URL = 'https://ksxykgrgmbirxnokyekb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5';

const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentOpenGameId = null;
let currentContestModalStatus = null;
let realtimeRefreshTimer = null;

function resolveGameId(t) {
  const title = (t.title || '').toLowerCase();
  const map = (t.map || '').toLowerCase();
  if ((t.game_type || 'BGMI').toUpperCase() === 'BGMI') {
    if (title.includes('sniper') || title.includes('m24')) return 'sniper-tdm';
    if (title.includes('tdm') || map.includes('warehouse')) return 'bgmi-tdm';
    return 'classic-bgmi';
  } else {
    if (title.includes('lone wolf') || title.includes('1v1') || title.includes('2v2')) return 'lone-wolf';
    if (title.includes('clash') || title.includes('cs') || title.includes('4v4')) return 'clash-cs';
    if (map.includes('purgatory') || title.includes('purgatory')) return 'purgatory-ff';
    return 'bermuda-ff';
  }
}

function parseSlotNumberToSeatId(slotText, mode) {
  const text = String(slotText || '').trim();
  const teamMatch = text.match(/slot\s*(\d+)\s*([a-d])/i);
  if (teamMatch) {
    return `T${teamMatch[1]}-${teamMatch[2].toUpperCase()}`;
  }
  const soloMatch = text.match(/(\d+)/);
  if (soloMatch && String(mode || '').toUpperCase() === 'SOLO') {
    return String(soloMatch[1]);
  }
  return null;
}

function refreshActiveUI() {
  if (typeof syncCoinsUI === 'function') syncCoinsUI();
  if (typeof syncContestCountsUI === 'function') syncContestCountsUI();

  if (state.activeTab === 'home' && typeof renderHome === 'function') {
    renderHome();
  } else if (state.activeTab === 'history' && typeof renderHistory === 'function') {
    renderHistory();
  } else if (state.activeTab === 'me' && typeof renderMe === 'function') {
    renderMe();
  }

  const overlay = document.getElementById('overlayScreen');
  if (overlay && overlay.classList.contains('open') && currentOpenGameId && typeof openGameMatches === 'function') {
    openGameMatches(currentOpenGameId);
  }

  const modal = document.getElementById('modalBackdrop');
  if (modal && modal.classList.contains('open')) {
    if (currentContestModalStatus && typeof openContestModal === 'function') {
      openContestModal(currentContestModalStatus);
    } else if (
      document.getElementById('joinSlotModalContainer') &&
      state.joinSelection &&
      state.joinSelection.step === 1 &&
      typeof renderJoinSlotModalBody === 'function'
    ) {
      renderJoinSlotModalBody();
    }
  }
}

async function loadLiveTournaments() {
  try {
    const [tourRes, entriesRes] = await Promise.all([
      sbClient
        .from('admin_tournaments')
        .select('*')
        .order('created_at', { ascending: true }),
      sbClient
        .from('match_entries')
        .select('match_title, slot_number, in_game_name, total_prize')
    ]);

    if (tourRes.error) return;
    const allTours = tourRes.data || [];
    const activeTours = allTours.filter((t) => t.status !== 'Completed');
    const allEntries = entriesRes.error ? [] : (entriesRes.data || []);

    Object.keys(MATCHES_BY_GAME).forEach((gId) => {
      MATCHES_BY_GAME[gId] = MATCHES_BY_GAME[gId].filter((m) => !String(m.id).startsWith('sb-'));
    });

    const beforeSnapshot = JSON.stringify(state.joinedMatches);

    state.joinedMatches = state.joinedMatches.filter((jm) => {
      if (!String(jm.id).startsWith('sb-')) return true;

      const tour = allTours.find((t) => 'sb-' + t.id === jm.id || t.title === jm.title);
      if (tour && tour.status) {
        jm.status = tour.status;
      }

      const liveForMatch = allEntries.filter((e) => e.match_title === jm.title);
      if (liveForMatch.length === 0) return false;

      if (jm.slotAssignments && jm.slotAssignments.length > 0) {
        const remainingAssignments = jm.slotAssignments.filter((a) => {
          const aSlot = String(a.slot || '').trim().toLowerCase();
          return liveForMatch.some((e) => String(e.slot_number || '').trim().toLowerCase() === aSlot);
        });

        if (remainingAssignments.length === 0) return false;

        jm.slotAssignments = remainingAssignments;
        jm.bookedSeatIds = remainingAssignments.map((a) => a.seatId);
        jm.playerNames = remainingAssignments.map((a) => a.name);
        jm.ign = remainingAssignments[0].name;
        if (typeof formatSlotLabel === 'function') {
          jm.slotLabel = formatSlotLabel(jm.mode, jm.bookedSeatIds);
        }
      } else if (jm.ign) {
        const stillExists = liveForMatch.some(
          (e) => String(e.in_game_name || '').trim().toLowerCase() === String(jm.ign).trim().toLowerCase()
        );
        if (!stillExists) return false;
      }

      return true;
    });

    const localStateChanged = JSON.stringify(state.joinedMatches) !== beforeSnapshot;

    activeTours.forEach((t) => {
      const targetGameId = resolveGameId(t);
      const gameObj = GAMES.find((g) => g.id === targetGameId);
      const list = MATCHES_BY_GAME[targetGameId];
      if (!gameObj || !list) return;

      const matchId = 'sb-' + t.id;
      const mode = (t.mode || 'SQUAD').toUpperCase();
      const liveEntries = allEntries.filter((e) => e.match_title === t.title);

      const bookedSeats = [];
      liveEntries.forEach((e) => {
        const parsedId = parseSlotNumberToSeatId(e.slot_number, mode);
        if (parsedId && !bookedSeats.includes(parsedId)) {
          bookedSeats.push(parsedId);
        }
      });

      list.unshift({
        id: matchId,
        gameType: (t.game_type || 'BGMI').toUpperCase(),
        gameName: gameObj.name,
        title: t.title,
        mode: mode,
        entry: Number(t.entry_fee) || 0,
        perKill: Number(t.per_kill) || 0,
        prizePool: Number(t.prize_pool) || 0,
        map: t.map || 'Erangel',
        perspective: `TPP • ${mode}`,
        time: t.match_time || 'Today',
        filled: bookedSeats.length,
        total: Number(t.total_slots) || 48,
        bookedSeats: bookedSeats,
        roomId: t.room_id || '',
        roomPassword: t.room_password || ''
      });
    });

    if (localStateChanged) {
      const payload = {
        user: state.user,
        joinedMatches: state.joinedMatches,
        transactions: state.transactions,
        completedTasks: state.completedTasks
      };
      localStorage.setItem('grind_battle_state', JSON.stringify(payload));
    }

    GAMES.forEach((g) => {
      g.live = (MATCHES_BY_GAME[g.id] || []).length;
    });

    refreshActiveUI();
  } catch (e) {
    console.log('Tournament fetch error:', e.message);
  }
}

function scheduleRealtimeRefresh() {
  clearTimeout(realtimeRefreshTimer);
  realtimeRefreshTimer = setTimeout(() => {
    loadLiveTournaments();
  }, 250);
}

function setupRealtimeListeners() {
  sbClient
    .channel('grind-battle-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'admin_tournaments' },
      () => scheduleRealtimeRefresh()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'match_entries' },
      () => scheduleRealtimeRefresh()
    )
    .subscribe();
}

function captureSlotInputsFromModal() {
  const inputs = Array.from(document.querySelectorAll('input[type="text"], input:not([type])'))
    .filter((el) => el.offsetParent !== null && (el.placeholder || '').toLowerCase().includes('in-game name'));

  return inputs.map((el) => {
    const name = el.value.trim();
    const labelEl = el.previousElementSibling;
    const slotText = labelEl ? labelEl.textContent.trim() : '';
    return { slotText, name };
  });
}

async function saveAppData(joinedMatchId, capturedEntries) {
  const payload = {
    user: state.user,
    joinedMatches: state.joinedMatches,
    transactions: state.transactions,
    completedTasks: state.completedTasks
  };
  localStorage.setItem('grind_battle_state', JSON.stringify(payload));

  if (joinedMatchId) {
    const match = state.joinedMatches.find((jm) => jm.id === joinedMatchId);
    if (!match) return;

    let rowsToInsert = [];

    if (capturedEntries && capturedEntries.length > 0) {
      rowsToInsert = capturedEntries.map((item, idx) => ({
        in_game_name: item.name || match.ign || state.user.ign || `Player ${idx + 1}`,
        slot_number: item.slotText || `Slot ${idx + 1}`,
        match_title: match.title,
        entry_fee: Number(match.entry) || 0
      }));
    } else {
      rowsToInsert = [{
        in_game_name: match.ign || state.user.ign || 'Player',
        slot_number: match.slotLabel || 'Slot 1',
        match_title: match.title,
        entry_fee: Number(match.entry) || 0
      }];
    }

    const { error } = await sbClient.from('match_entries').insert(rowsToInsert);
    if (error) {
      showToast('DB Error: ' + error.message, 'error');
    }
  }
}

function loadAppData() {
  const saved = localStorage.getItem('grind_battle_state');
  if (!saved) return;
  try {
    const data = JSON.parse(saved);
    if (data.user) Object.assign(state.user, data.user);
    if (data.joinedMatches) state.joinedMatches = data.joinedMatches;
    if (data.transactions) state.transactions = data.transactions;
    if (data.completedTasks) state.completedTasks = data.completedTasks;

    syncCoinsUI();
    syncContestCountsUI();
    if (state.activeTab === 'home') renderHome();
  } catch (e) {
    console.log('Load error:', e);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  loadAppData();
  loadLiveTournaments();
  setupRealtimeListeners();

  const _origOpenGame = window.openGameMatches;
  window.openGameMatches = function (gameId) {
    currentOpenGameId = gameId;
    _origOpenGame(gameId);
  };

  const _origCloseOverlay = window.closeOverlay;
  window.closeOverlay = function () {
    currentOpenGameId = null;
    _origCloseOverlay();
  };

  const _origOpenContest = window.openContestModal;
  window.openContestModal = function (status) {
    currentContestModalStatus = status;
    _origOpenContest(status);
  };

  const _origCloseModal = window.closeModal;
  window.closeModal = function () {
    currentContestModalStatus = null;
    _origCloseModal();
  };

  const _origJoin = window.confirmJoinMatch;
  window.confirmJoinMatch = function (gId, mId) {
    const capturedEntries = captureSlotInputsFromModal();
    _origJoin(gId, mId);
    saveAppData(mId, capturedEntries);
  };

  const _origAdd = window.addCoins;
  window.addCoins = function (amt) {
    _origAdd(amt);
    saveAppData();
  };

  const _origRedeem = window.processRedeem;
  window.processRedeem = function () {
    _origRedeem();
    saveAppData();
  };

  const _origProfile = window.saveProfile;
  window.saveProfile = function () {
    _origProfile();
    saveAppData();
  };

  const _origTask = window.completeBonusTask;
  window.completeBonusTask = function (id, title, coins) {
    _origTask(id, title, coins);
    saveAppData();
  };
});
