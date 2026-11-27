const SUPABASE_URL = 'https://ksxykgrgmbirxnokyekb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5';

const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function saveAppData(joinedMatchId) {
  const payload = {
    user: state.user,
    joinedMatches: state.joinedMatches,
    transactions: state.transactions,
    completedTasks: state.completedTasks
  };
  localStorage.setItem('grind_battle_state', JSON.stringify(payload));

  if (joinedMatchId) {
    const match = state.joinedMatches.find((jm) => jm.id === joinedMatchId);
    if (match) {
      const { error } = await sbClient.from('match_entries').insert({
        in_game_name: match.ign,
        slot_number: match.slotLabel,
        match_title: match.title,
        entry_fee: match.entry
      });
      if (error) {
        showToast('DB Error: ' + error.message, 'error');
      }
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

  const _origJoin = window.confirmJoinMatch;
  window.confirmJoinMatch = function (gId, mId) {
    _origJoin(gId, mId);
    saveAppData(mId);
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
