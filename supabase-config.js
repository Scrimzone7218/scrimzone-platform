const SUPABASE_URL = 'https://ksxykgrgmbirxnokyekb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5';

const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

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

async function loadLiveTournaments() {
  try {
    const [tourRes, entriesRes] = await Promise.all([
      sbClient
        .from('admin_tournaments')
        .select('*')
        .neq('status', 'Completed')
        .order('created_at', { ascending: true }),
      sbClient
        .from('match_entries')
        .select('match_title, slot_number')
    ]);

    if (tourRes.error) return;
    const data = tourRes.data || [];
    const allEntries = entriesRes.error ? [] : (entriesRes.data || []);

    Object.keys(MATCHES_BY_GAME).forEach((gId) => {
      MATCHES_BY_GAME[gId] = MATCHES_BY_GAME[gId].filter((m) => !String(m.id).startsWith('sb-'));
    });

    let localStateChanged = false;

    data.forEach((t) => {
      const targetGameId = resolveGameId(t);
      const gameObj = GAMES.find((g) => g.id === targetGameId);
      const list = MATCHES_BY_GAME[targetGameId];
      if (!gameObj || !list) return;

      const matchId = 'sb-' + t.id;
      const liveEntries = allEntries.filter((e) => e.match_title === t.title);
      const joinedIdx = state.joinedMatches.findIndex((jm) => jm.id === matchId);

      let booked = [];
      if (liveEntries.length === 0) {
        if (joinedIdx !== -1) {
          state.joinedMatches.splice(joinedIdx, 1);
          localStateChanged = true;
        }
      } else if (joinedIdx !== -1 && state.joinedMatches[joinedIdx].bookedSeatIds) {
        const liveSlotTexts = liveEntries.map((e) => String(e.slot_number || '').toLowerCase());
        const filteredSeats = state.joinedMatches[joinedIdx].bookedSeatIds.filter((seat) => {
          const s = String(seat).toLowerCase();
          return liveSlotTexts.some((txt) => txt.includes(s));
        });
        booked = filteredSeats.length > 0 ? filteredSeats : state.joinedMatches[joinedIdx].bookedSeatIds.slice(0, liveEntries.length);
        if (booked.length !== state.joinedMatches[joinedIdx].bookedSeatIds.length) {
          state.joinedMatches[joinedIdx].bookedSeatIds = booked;
          localStateChanged = true;
        }
      }

      const mode = (t.mode || 'SQUAD').toUpperCase();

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
        filled: liveEntries.length,
        total: Number(t.total_slots) || 48,
        bookedSeats: booked,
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
      if (typeof syncContestCountsUI === 'function') syncContestCountsUI();
    }

    GAMES.forEach((g) => {
      g.live = (MATCHES_BY_GAME[g.id] || []).length;
    });

    if (state.activeTab === 'home') renderHome();
  } catch (e) {
    console.log('Tournament fetch error:', e.message);
  }
}

function setupRealtimeListeners() {
  sbClient
    .channel('grind-battle-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'admin_tournaments' },
      () => {
        loadLiveTournaments();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'match_entries' },
      () => {
        loadLiveTournaments();
      }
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

    state.joinedMatches.forEach((jm) => {
      Object.values(MATCHES_BY_GAME).forEach((list) => {
        const m = list.find((x) => x.id === jm.id);
        if (m && jm.bookedSeatIds) {
          jm.bookedSeatIds.forEach((seat) => {
            if (!m.bookedSeats.includes(seat)) m.bookedSeats.push(seat);
          });
          m.filled = m.bookedSeats.length;
        }
      });
    });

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
