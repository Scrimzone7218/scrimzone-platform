// 1. Tumcha Navin Supabase Connection
const SUPABASE_URL = 'https://ksxykgrgmbirxnokyekb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5';

const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// 2. Data Save karnyacha function (Refresh kelyavar data janar nahi)
async function saveAppData() {
  const payload = {
    user: state.user,
    joinedMatches: state.joinedMatches,
    transactions: state.transactions,
    completedTasks: state.completedTasks
  };
  localStorage.setItem('grind_battle_state', JSON.stringify(payload));

  // Supabase 'registrations' table madhe latest match sync kara
  try {
    if (state.joinedMatches.length > 0) {
      const latest = state.joinedMatches[0];
      await sbClient.from('registrations').upsert({
        in_game_name: latest.ign,
        slot_number: latest.slotLabel,
        match_title: latest.title
      });
    }
  } catch (e) {
    console.log('Supabase sync background error:', e.message);
  }
}

// 3. Page load hotana saved data parat anaycha function
function loadAppData() {
  const saved = localStorage.getItem('grind_battle_state');
  if (!saved) return;
  try {
    const data = JSON.parse(saved);
    if (data.user) Object.assign(state.user, data.user);
    if (data.joinedMatches) state.joinedMatches = data.joinedMatches;
    if (data.transactions) state.transactions = data.transactions;
    if (data.completedTasks) state.completedTasks = data.completedTasks;

    // Booked slots parat mark kara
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

// 4. Tumchya index.html madhlya functions la automatic connect kara
window.addEventListener('DOMContentLoaded', () => {
  loadAppData();

  const _origJoin = window.confirmJoinMatch;
  window.confirmJoinMatch = function (gId, mId) {
    _origJoin(gId, mId);
    saveAppData();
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
