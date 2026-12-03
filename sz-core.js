// ============================================================================
// SCRIMZONE CORE MODULE — SHARED ENGINE METADATA, WALLET TAGS & HELPERS
// Strictly separates Core Platform utilities from per-game Engine UIs
// ============================================================================
(function () {
  function isAutomatedGame(gameType) {
    return String(gameType || '').toUpperCase().trim() === 'LUDO';
  }

  function getDefaultMapForGame(gameType) {
    const gt = String(gameType || '').toUpperCase().trim();
    if (gt === 'FREE FIRE') return 'Bermuda';
    if (gt === 'CODM') return 'Isolated';
    if (gt === 'LUDO') return 'Board';
    return 'Erangel';
  }

  function getTxEngineMeta(tx) {
    const hay = `${tx?.title || ''} ${tx?.description || ''} ${tx?.type || ''} ${tx?.reference_id || ''} ${tx?.ref_code || ''}`.toLowerCase();
    if (hay.includes('ludo')) {
      return { engine: 'LUDO', label: '🎲 Ludo', bg: 'rgba(16,185,129,0.16)', border: 'rgba(16,185,129,0.42)', color: '#6ee7b7' };
    }
    if (/(tournament|kill|rank|slot|match|bgmi|free fire|codm|entry)/.test(hay)) {
      return { engine: 'ESPORTS', label: '🎮 eSports', bg: 'rgba(124,58,237,0.20)', border: 'rgba(167,139,250,0.45)', color: '#ddd6fe' };
    }
    return { engine: 'WALLET', label: '💳 Wallet', bg: 'rgba(59,130,246,0.16)', border: 'rgba(96,165,250,0.4)', color: '#93c5fd' };
  }

  window.SzCore = {
    isAutomatedGame,
    getDefaultMapForGame,
    getTxEngineMeta,
  };
})();
