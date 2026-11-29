// ============================================================================
// SCRIMZONE ADMIN CORE — AUTH, PERMISSIONS, REALTIME SYNC & ROUTER
// ============================================================================

const PERMISSION_GROUPS = [
  {
    title: 'Core & Content',
    items: [
      { key: 'dashboard_view', label: 'View Dashboard & KPIs' },
      { key: 'banners_manage', label: 'Manage Banners' },
      { key: 'games_manage', label: 'Manage Game Cards & Modes' },
      { key: 'rewards_manage', label: 'Manage Reward Banners' },
      { key: 'community_manage', label: 'Manage Live Community' },
      { key: 'notifications_send', label: 'Send Global Notifications' },
      { key: 'support_manage', label: 'Handle Support Tickets' },
    ],
  },
  {
    title: 'Tournaments (Granular)',
    items: [
      { key: 'tournaments_view', label: 'View Tournaments' },
      { key: 'tournaments_add', label: 'Add Matches' },
      { key: 'tournaments_edit_details', label: 'Edit Match Details' },
      { key: 'tournaments_room_only', label: 'Room ID / Password Only' },
      { key: 'tournaments_status_only', label: 'Update Match Status Only' },
      { key: 'tournaments_cancel', label: 'Cancel Match & Auto-Refund' },
      { key: 'tournaments_notify', label: 'Notify Joined Players' },
      { key: 'tournament_mgmt', label: 'Registrations, Groups & Results' },
      { key: 'all_game_modes', label: 'Access ALL Game Modes' },
    ],
  },
  {
    title: 'Users & Finance',
    items: [
      { key: 'users_view', label: 'View Users & Wallets' },
      { key: 'users_edit_profile', label: 'Edit User Profile / KYC' },
      { key: 'users_adjust_wallet', label: 'Adjust User Coins' },
      { key: 'users_ban', label: 'Ban / Unban Players' },
      { key: 'users_delete', label: 'Delete Players' },
      { key: 'deposits_manage', label: 'Approve / Reject Deposits' },
      { key: 'withdrawals_manage', label: 'Approve / Reject UPI Withdrawals' },
      { key: 'bank_transfers_manage', label: 'Approve / Reject Bank Transfers' },
    ],
  },
];

const MENU_ITEMS = [
  // 1. DASHBOARD
  { section: '1. OVERVIEW', id: 'dashboard', label: 'Dashboard', icon: '📊', sub: 'LIVE KPI ANALYTICS & SYSTEM HEALTH', perms: ['dashboard_view'] },

  // 2. TOURNAMENTS HUB
  { section: '2. TOURNAMENTS', id: 'tournaments', label: 'Matches & Rooms', icon: '🏆', sub: 'CREATE MATCHES, SLOTS, ROOM IDS & REFUNDS', perms: ['tournaments_view', 'tournaments_add', 'tournaments_edit_details', 'tournaments_room_only', 'tournaments_status_only', 'tournaments_cancel'] },
  { section: '2. TOURNAMENTS', id: 'tournament-mgmt', label: 'Registrations & Results', icon: '🧩', sub: 'GROUPS, PARTICIPANTS & PRIZE DISTRIBUTION', perms: ['tournament_mgmt'] },

  // 3. FINANCE & PAYOUTS HUB
  { section: '3. FINANCE & PAYOUTS', id: 'deposits', label: 'Deposits', icon: '💰', sub: 'APPROVE & VERIFY PLAYER DEPOSITS', perms: ['deposits_manage'] },
  { section: '3. FINANCE & PAYOUTS', id: 'withdrawals', label: 'Withdrawals', icon: '💸', sub: 'PROCESS & AUDIT PLAYER PAYOUTS', perms: ['withdrawals_manage', 'bank_transfers_manage'] },
  { section: '3. FINANCE & PAYOUTS', id: 'transactions', label: 'Ledger & Transactions', icon: '⇄', sub: 'UNIFIED FINANCIAL LEDGER & EXPORTS', perms: ['dashboard_view', 'deposits_manage', 'withdrawals_manage'] },

  // 4. USERS & RANKINGS HUB
  { section: '4. USERS & RANKINGS', id: 'users', label: 'Players & Wallets', icon: '👥', sub: 'PLAYER PROFILES, COIN ADJUSTMENTS & BANS', perms: ['users_view', 'users_edit_profile', 'users_adjust_wallet', 'users_ban'] },
  { section: '4. USERS & RANKINGS', id: 'leaderboard', label: 'Leaderboard', icon: '🥇', sub: 'TOP PLAYERS & SEASONAL RANKINGS', perms: ['dashboard_view', 'tournament_mgmt'] },

  // 5. SUPPORT & COMMUNITY HUB
  { section: '5. SUPPORT & COMMUNITY', id: 'support', label: 'Support Desk', icon: '🎧', sub: 'LIVE PLAYER TICKETS & RESOLUTION', perms: ['support_manage'] },
  { section: '5. SUPPORT & COMMUNITY', id: 'community', label: 'Community Moderation', icon: '💬', sub: 'POSTS, BANS & CHAT MODERATION', perms: ['community_manage'] },

  // 6. GAME & APP SETUP HUB
  { section: '6. GAME & APP SETUP', id: 'banners', label: 'Home Banners', icon: '🖼️', sub: 'PROMOTIONAL SLIDERS & ANNOUNCEMENTS', perms: ['banners_manage'] },
  { section: '6. GAME & APP SETUP', id: 'game-cards', label: 'Game Cards', icon: '🎮', sub: 'HOME ARENA GAME CARDS', perms: ['games_manage'] },
  { section: '6. GAME & APP SETUP', id: 'game-modes', label: 'Game Modes & Maps', icon: '📚', sub: 'ARENA MODES, MAPS & FORMATS', perms: ['games_manage'] },
  { section: '6. GAME & APP SETUP', id: 'rewards', label: 'Rewards & Tasks', icon: '🎁', sub: 'DAILY BONUS TASKS & REWARD BANNERS', perms: ['rewards_manage'] },

  // 7. NOTIFICATIONS HUB
  { section: '7. NOTIFICATIONS', id: 'notifications', label: 'Push Notifications', icon: '🔔', sub: 'BROADCAST ALERTS TO ALL PLAYERS', perms: ['notifications_send', 'tournaments_notify'] },

  // 8. SYSTEM, AI & SECURITY HUB
  { section: '8. SYSTEM & AI', id: 'settings', label: 'App Settings', icon: '⚙️', sub: 'GLOBAL CONFIG, UPI, MAINTENANCE & UPDATES', superOnly: true },
  { section: '8. SYSTEM & AI', id: 'auri-ai', label: 'Ai Voice Copilot', icon: '🎙️', sub: 'AI VOICE ASSISTANT CONFIGURATION', superOnly: true },
  { section: '8. SYSTEM & AI', id: 'staff-control', label: 'Staff & Permissions', icon: '🛡️', sub: 'STAFF ROLES & GRANULAR ACCESS', superOnly: true },
  { section: '8. SYSTEM & AI', id: 'staff-activity', label: 'Audit & Activity Logs', icon: '📡', sub: 'LIVE STAFF STATUS & ACTION LOGS', superOnly: true },
  { section: '8. SYSTEM & AI', id: 'security', label: 'Security & 2FA', icon: '🔐', sub: 'AUTHENTICATOR 2FA & PASSWORD', always: true },
];


const SZ_SVG = {
  edit: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`,
  toggleOn: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="6" width="22" height="12" rx="6" fill="currentColor"/><circle cx="17" cy="12" r="3.5" fill="#fff"/></svg>`,
  toggleOff: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="1" y="6" width="22" height="12" rx="6" fill="currentColor" opacity="0.3"/><circle cx="7" cy="12" r="3.5" fill="currentColor"/></svg>`,
  trash: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  shield: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  gamepad: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="5"/><path d="M6 12h4"/><path d="M8 10v4"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/><circle cx="17.5" cy="13" r="1" fill="currentColor"/></svg>`,
  image: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
  cloud: `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>`,
  checkCircle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>`,
  minusCircle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  editBox: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
  link: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  layers: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  shuffle: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
  search: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  sliders: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>`,
  trophy: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  clock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`,
  calendar: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  users: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  userCheck: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>`,
  userX: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="18" y1="8" x2="23" y2="13"/><line x1="23" y1="8" x2="18" y2="13"/></svg>`,
  copy: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  key: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`,
  lock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  rotate: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  target: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>`,
  ticket: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>`,
  door: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/></svg>`,
  wallet: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>`,
  gift: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>`,
  userPlus: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`,
  userMinus: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`,
  mail: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
  phone: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  flag: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  share: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
  bell: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  ban: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>`,
  scale: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>`,
  arrowDown: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`,
  arrowUp: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`,
  barChart: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  history: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>`,
  idCard: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4"/><path d="M14 14h4"/></svg>`,
  filterFunnel: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M3 4h18l-7 8v6l-4 2v-8L3 4z"/></svg>`,
  bag: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  save: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
  userSingle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  chatBubble: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>`,
  gear: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  megaphone: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>`,
  send: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
  clockSolid: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 11h-4a1 1 0 0 1 0-2h3V7a1 1 0 0 1 2 0v5a1 1 0 0 1-1 1z"/></svg>`,
  userBan: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><circle cx="19" cy="11" r="3"/><line x1="17" y1="9" x2="21" y2="13"/></svg>`,
  bolt: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>`,
  xCircle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
  inbox: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>`,
  alertTri: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  handPay: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
  headset: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`,
  noteLock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>`,
  star: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  spark: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`,
  bank: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M12 12h.01"/><path d="M17 12h.01"/><path d="M7 12h.01"/></svg>`,
  swapArrows: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  circleDown: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="8 12 12 16 16 12"/><line x1="12" y1="8" x2="12" y2="16"/></svg>`,
  circleUp: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="16 12 12 8 8 12"/><line x1="12" y1="16" x2="12" y2="8"/></svg>`,
  landmark: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>`,
  handCoins: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><circle cx="16" cy="5" r="3"/></svg>`,
  fileDoc: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  globe: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14.5 14.5 0 0 1 0 18 14.5 14.5 0 0 1 0-18"/></svg>`,
  percent: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>`,
  smartphone: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  mic: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
  volume: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  googleG: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg>`,
};

const state = {
  session: null,
  profile: null,
  staffRecord: null,
  isSuperAdmin: false,
  permissions: {},
  allowedGameModes: [],
  pendingMfaFactorId: null,

  activePage: 'dashboard',
  tmTab: 'registrations',
  tmMatchFilter: 'ALL',
  tmResultMatchId: '',
  groupSize: 4,
  depositFilter: 'pending',
  depositMethodFilter: 'all',
  depositSearch: '',
  withdrawFilter: 'pending',
  withdrawMethodFilter: 'all',
  walletTransactions: [],
  txnDepTrendRange: '7d',
  txnWdTrendRange: '7d',
  txnPeriodFilter: 'all',
  txnTypeFilter: 'all',
  txnStatusFilter: 'all',
  txnSearch: '',
  userSearch: '',
  lbPeriod: 'fulltime',
  activityFilter: 'ALL',

  editingTourId: null,
  editingBannerId: null,
  editingCardId: null,
  editingModeId: null,
  selectedModeGameId: null,
  tourSelectedGameId: null,
  tourView: 'list',
  tourPlayersMatchId: null,
  tourPlayersSlotFilter: 'all',
  tourPlayersSearch: '',
  tmRegSearch: '',
  tourSearch: '',
  tourFilterOpen: false,
  tourStatusFilter: 'ALL',
  tourModeTypeFilter: 'ALL',
  tourDateFrom: '',
  tourDateTo: '',
  tourSelectedIds: [],
  usersView: 'list',
  selectedUserId: null,
  usersSearch: '',
  usersDateFilter: '',
  usersSortDir: 'desc',
  usersFilterOpen: false,
  usersBalanceFilter: 'all',
  usersStatusFilter: 'all',
  userActivityTab: 'tournaments',
  userActivityPageSize: 10,
  userActivityPage: 1,
  editingTaskId: null,
  editingRewardBannerId: null,

  settings: {},
  profiles: [],
  banners: [],
  gameCards: [],
  gameModes: [],
  tournaments: [],
  entries: [],
  deposits: [],
  withdrawals: [],
  bonusTasks: [],
  rewardBanners: [],
  notifications: [],
  communityPosts: [],
  communityBans: [],
  communitySettings: {
    chat_enabled: true,
    ai_moderation_enabled: true,
    slow_mode_seconds: 0,
    blocked_words: 'scam,hack,cheat,abuse',
    allow_links: false,
  },
  supportTickets: [],
  supportMessages: [],
  supportCannedReplies: [],
  supportSelectedTicketId: null,
  supportStatusFilter: 'active',
  supportCatFilter: 'all',
  supportPrioFilter: 'all',
  supportSearch: '',
  supportReplyMode: 'reply',
  staffAccounts: [],
  activityLogs: [],

  realtimeStarted: false,
  realtimeStatus: 'CONNECTING',
  realtimeChannel: null,
  realtimeTimer: null,
  realtimeReconnectTimer: null,
  pollTimer: null,
  syncInFlight: false,
  heartbeatTimer: null,
};

// -------------------- Shared Helpers --------------------
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg, type = 'ok') {
  const box = document.getElementById('toastBox');
  box.textContent = msg;
  box.className = `toast show ${type}`;
  clearTimeout(window._tTimer);
  window._tTimer = setTimeout(() => box.classList.remove('show'), 2800);
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(iso + 'T00:00:00')
    : new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
}

function fmtFullDate(iso) {
  if (!iso) return '—';
  const d = typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(iso + 'T00:00:00')
    : new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function fmtTime12(val) {
  if (!val) return '—';
  const s = String(val).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m) {
    let h = parseInt(m[1], 10);
    const min = m[2];
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${min} ${ap}`;
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  return s;
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return `${fmtFullDate(d)} • ${fmtTime12(d)}`;
}

function getAutoId(row, list) {
  if (!row) return 0;
  if (row.display_id != null && row.display_id !== '') return Number(row.display_id);
  if (!Array.isArray(list) || list.length === 0) return 1;
  const sorted = [...list].sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
  const idx = sorted.findIndex((x) => x.id === row.id);
  return idx >= 0 ? idx + 1 : 1;
}

function isOnlineNow(lastSeenIso) {
  if (!lastSeenIso) return false;
  return Date.now() - new Date(lastSeenIso).getTime() < 15 * 60 * 1000;
}

function can(permKey) {
  if (state.isSuperAdmin) return true;
  return Boolean(state.permissions && state.permissions[permKey]);
}

function canAny(permList) {
  if (state.isSuperAdmin) return true;
  return (permList || []).some((k) => Boolean(state.permissions[k]));
}

function canGameMode(modeId) {
  if (state.isSuperAdmin || can('all_game_modes') || !modeId) return true;
  return state.allowedGameModes.includes(modeId);
}

function canAccessPage(item) {
  if (item.always) return true;
  if (item.superOnly) return state.isSuperAdmin;
  return canAny(item.perms);
}

function getProfileById(uid) {
  return state.profiles.find((p) => p.id === uid) || null;
}

function getTourById(tid) {
  return state.tournaments.find((t) => t.id === tid) || null;
}

function jumpToUserProfile(userId, activityTab = 'tournaments') {
  if (!userId) return;
  if (!canAny(['users_view', 'users_edit_profile', 'users_adjust_wallet', 'users_ban'])) {
    return showToast('Permission denied to view user profile.', 'err');
  }
  state.activePage = 'users';
  state.selectedUserId = userId;
  state.usersView = 'profile';
  state.userActivityTab = activityTab || 'tournaments';
  state.userActivityPage = 1;
  toggleSidebar(false);
  renderSidebar();
  renderPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function restoreDefaultModalShell() {
  const modal = document.getElementById('adminModal');
  const box = modal?.querySelector('.modal-box');
  if (box && !document.getElementById('adminModalTitle')) {
    box.innerHTML = `
      <div class="modal-head">
        <span id="adminModalTitle">Modal</span>
        <button style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer;" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body" id="adminModalBody"></div>
    `;
  }
}

function openModal(title, html) {
  restoreDefaultModalShell();
  document.getElementById('adminModalTitle').textContent = title;
  document.getElementById('adminModalBody').innerHTML = html;
  document.getElementById('adminModal').classList.add('open');
}

function openCustomModal(boxHtml) {
  const modal = document.getElementById('adminModal');
  const box = modal.querySelector('.modal-box');
  box.innerHTML = boxHtml;
  modal.classList.add('open');
}

function closeModal() {
  const modal = document.getElementById('adminModal');
  modal.classList.remove('open');
  restoreDefaultModalShell();
}

async function uploadMediaImage(file, folder = 'uploads') {
  if (!file) return '';
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image (JPG, PNG, GIF, WEBP).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size must be under 5 MB.');
  }
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const filePath = `${folder}/${folder.replace(/[^a-z0-9]/g, '')}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await sb.storage
    .from('media')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });
  if (upErr) {
    throw new Error(
      upErr.message.includes('Bucket not found')
        ? 'Supabase "media" storage bucket not found. Run the Storage SQL first.'
        : upErr.message
    );
  }
  const { data: pubData } = sb.storage.from('media').getPublicUrl(filePath);
  return pubData.publicUrl;
}

function toggleSidebar(open) {
  document.getElementById('sidebar').classList.toggle('open', open);
  document.getElementById('sidebarOverlay').classList.toggle('open', open);
}

async function logActivity(actionType, activity, page) {
  if (!state.session?.access_token) return;
  try {
    await fetch('/api/activity', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.session.access_token}`,
      },
      body: JSON.stringify({ action_type: actionType, activity, page }),
    });
  } catch {
    // Non-blocking audit log
  }
}

const _TABLE_TO_STATE_KEY = {
  banners: 'banners',
  game_cards: 'gameCards',
  game_modes: 'gameModes',
  tournaments: 'tournaments',
  bonus_tasks: 'bonusTasks',
  reward_banners: 'rewardBanners',
  notifications: 'notifications',
  community_posts: 'communityPosts',
  support_canned_replies: 'supportCannedReplies',
};

async function toggleRowActive(table, id, nextVal) {
  const { error } = await sb.from(table).update({ is_active: nextVal }).eq('id', id);
  if (error) return showToast(error.message, 'err');
  const sKey = _TABLE_TO_STATE_KEY[table];
  if (sKey && Array.isArray(state[sKey])) {
    state[sKey] = state[sKey].map((row) => (row.id === id ? { ...row, is_active: nextVal } : row));
    renderPage();
  }
  showToast('Updated status!');
  syncAllData(false);
}

async function deleteRow(table, id, label) {
  if (!confirm(`Delete this ${label}?`)) return;
  const { error } = await sb.from(table).delete().eq('id', id);
  if (error) return showToast(error.message, 'err');
  const sKey = _TABLE_TO_STATE_KEY[table];
  if (sKey && Array.isArray(state[sKey])) {
    state[sKey] = state[sKey].filter((row) => row.id !== id);
    renderSidebar();
    renderPage();
  }
  showToast(`${label} deleted.`);
  syncAllData(false);
}

// -------------------- Auth, Role Verification & 2FA --------------------
async function handleAdminLogin() {
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPass').value;
  const btn = document.getElementById('loginBtn');

  if (!email || !password) return showToast('Enter email and password.', 'err');
  if (typeof window.sb === 'undefined' || !window.sb) {
    return showToast('Connection not ready. Please refresh the page (Ctrl + Shift + R).', 'err');
  }

  btn.disabled = true;
  btn.textContent = 'Verifying...';

  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    state.session = data.session;
    await checkMfaAndBoot();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Sign In Securely';
    showToast(err?.message || 'Sign in failed. Please try again.', 'err');
  }
}

async function checkMfaAndBoot() {
  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    const { data: factors } = await sb.auth.mfa.listFactors();
    const totp = (factors?.totp || []).find((f) => f.status === 'verified');
    if (totp) {
      state.pendingMfaFactorId = totp.id;
      document.getElementById('loginFormBox').classList.add('hidden');
      document.getElementById('mfaBox').classList.remove('hidden');
      document.getElementById('mfaCodeInput').focus();
      return;
    }
  }
  await bootAuthorizedShell();
}

async function verifyMfaChallenge() {
  const code = document.getElementById('mfaCodeInput').value.trim();
  const btn = document.getElementById('mfaVerifyBtn');
  if (code.length !== 6) return showToast('Enter the 6-digit code from your authenticator app.', 'err');

  btn.disabled = true;
  btn.textContent = 'Verifying...';
  try {
    const { data: challenge, error: chErr } = await sb.auth.mfa.challenge({
      factorId: state.pendingMfaFactorId,
    });
    if (chErr) throw chErr;

    const { error: verErr } = await sb.auth.mfa.verify({
      factorId: state.pendingMfaFactorId,
      challengeId: challenge.id,
      code,
    });
    if (verErr) throw verErr;

    const { data: sessData } = await sb.auth.getSession();
    state.session = sessData.session;
    await bootAuthorizedShell();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Verify & Unlock';
    showToast(err.message || 'Invalid 2FA code.', 'err');
  }
}

async function bootAuthorizedShell() {
  const uid = state.session?.user?.id;
  if (!uid) return showLoginScreen();

  const { data: prof, error } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
  if (error || !prof || prof.is_banned || !['super_admin', 'staff'].includes(prof.role)) {
    await sb.auth.signOut({ scope: 'local' });
    showLoginScreen();
    return showToast('Access denied. Super Admin or active Staff account required.', 'err');
  }

  state.profile = prof;
  state.isSuperAdmin = prof.role === 'super_admin';

  if (!state.isSuperAdmin) {
    const { data: st } = await sb.from('staff_accounts').select('*').eq('user_id', uid).maybeSingle();
    if (!st || !st.is_active) {
      await sb.auth.signOut({ scope: 'local' });
      showLoginScreen();
      return showToast('Your staff account is inactive. Contact Super Admin.', 'err');
    }
    state.staffRecord = st;
    state.permissions = st.permissions || {};
    state.allowedGameModes = Array.isArray(st.allowed_game_modes) ? st.allowed_game_modes : [];
  } else {
    state.permissions = {};
    state.allowedGameModes = [];
  }

  const firstAllowed = MENU_ITEMS.find((m) => canAccessPage(m));
  if (!canAccessPage(MENU_ITEMS.find((m) => m.id === state.activePage) || MENU_ITEMS[0])) {
    state.activePage = firstAllowed ? firstAllowed.id : 'security';
  }

  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('adminShell').classList.remove('hidden');
  document.getElementById('footerEmail').textContent = prof.email || '—';
  document.getElementById('footerRole').textContent = state.isSuperAdmin ? 'Super Admin' : 'Staff Member';
  document.getElementById('sidebarRoleLabel').textContent = state.isSuperAdmin ? 'ADMIN PANEL' : 'STAFF PANEL';

  renderSidebar();
  await syncAllData(false);
  setupRealtime();
  logActivity('login', 'Opened ScrimZone Control Panel', 'Login');

  clearInterval(state.heartbeatTimer);
  state.heartbeatTimer = setInterval(() => {
    sb.rpc('staff_heartbeat');
  }, 4 * 60 * 1000);
  sb.rpc('staff_heartbeat');
}

function showLoginScreen() {
  document.getElementById('adminShell').classList.add('hidden');
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('loginFormBox').classList.remove('hidden');
  document.getElementById('mfaBox').classList.add('hidden');
  const btn = document.getElementById('loginBtn');
  if (btn) { btn.disabled = false; btn.textContent = 'Sign In Securely'; }
}

async function handleLogout() {
  clearInterval(state.heartbeatTimer);
  clearInterval(state.pollTimer);
  clearTimeout(state.realtimeTimer);
  clearTimeout(state.realtimeReconnectTimer);
  if (state.realtimeChannel) {
    try { await sb.removeChannel(state.realtimeChannel); } catch {}
    state.realtimeChannel = null;
  }
  state.realtimeStarted = false;
  state.realtimeStatus = 'OFFLINE';
  await sb.auth.signOut({ scope: 'local' });
  state.session = null;
  state.profile = null;
  showLoginScreen();
}

// -------------------- Live Supabase Sync & Realtime --------------------
function _isUserTypingOrModalOpen() {
  const modal = document.getElementById('adminModal');
  if (modal && modal.classList.contains('open')) return true;
  if (state.activePage === 'tournaments' && state.tourView === 'form') return true;
  const activeEl = document.activeElement;
  if (activeEl && document.getElementById('pageContent')?.contains(activeEl)) {
    const tag = (activeEl.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  }
  return false;
}

async function syncAllData(notify = false, opts = {}) {
  const isBg = Boolean(opts && opts.background);
  if (isBg && state.syncInFlight) return;
  state.syncInFlight = true;

  const prevPendingDep = (state.deposits || []).filter((d) => String(d.status || '').toLowerCase() === 'pending').length;
  const prevPendingWd = (state.withdrawals || []).filter((w) => String(w.status || '').toLowerCase() === 'pending').length;
  const prevUnreadSup = (state.supportTickets || []).filter((t) => t.unread_admin || String(t.status || '').toLowerCase() === 'open').length;
  const prevSupMsgCount = (state.supportMessages || []).length;
  const hadLoadedOnce = Boolean(state._initialSyncDone);

  try {
    const queries = [
      sb.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('banners').select('*').order('sort_order', { ascending: true }),
      sb.from('game_cards').select('*').order('sort_order', { ascending: true }),
      sb.from('game_modes').select('*').order('created_at', { ascending: true }),
      sb.from('tournaments').select('*').order('created_at', { ascending: false }),
      sb.from('tournament_entries').select('*').order('created_at', { ascending: false }),
      sb.from('profiles').select('*').order('created_at', { ascending: false }),
      sb.from('deposit_requests').select('*').order('created_at', { ascending: false }),
      sb.from('withdrawal_requests').select('*').order('created_at', { ascending: false }),
      sb.from('bonus_tasks').select('*').order('sort_order', { ascending: true }),
      sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
      sb.from('community_posts').select('*').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }),
      sb.from('support_tickets').select('*').order('created_at', { ascending: false }),
      sb.from('reward_banners').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
      sb.from('community_bans').select('*').order('created_at', { ascending: false }),
      sb.from('community_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('support_messages').select('*').order('created_at', { ascending: true }),
      sb.from('support_canned_replies').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
      sb.from('wallet_transactions').select('*').order('created_at', { ascending: false }).limit(500),
    ];

    const [
      setRes, banRes, cardRes, modeRes, tourRes, entRes,
      profRes, depRes, wdRes, taskRes, notRes, comRes, supRes, rewBanRes, comBanRes, comSetRes, supMsgRes, supCanRes, wTxnRes
    ] = await Promise.all(queries);

    if (setRes.data) {
      state.settings = setRes.data;
      document.getElementById('sidebarBrandName').textContent = setRes.data.brand_name || 'ScrimZone';
    }
    if (!banRes.error) state.banners = banRes.data || [];
    if (!cardRes.error) state.gameCards = cardRes.data || [];
    if (!modeRes.error) state.gameModes = modeRes.data || [];
    if (!tourRes.error) state.tournaments = tourRes.data || [];
    if (!entRes.error) state.entries = entRes.data || [];
    if (!profRes.error) state.profiles = profRes.data || [];
    if (!depRes.error) state.deposits = depRes.data || [];
    if (!wdRes.error) state.withdrawals = wdRes.data || [];
    if (!taskRes.error) state.bonusTasks = taskRes.data || [];
    if (!notRes.error) state.notifications = notRes.data || [];
    if (!comRes.error) state.communityPosts = comRes.data || [];
    if (!supRes.error) state.supportTickets = supRes.data || [];
    if (!rewBanRes.error) state.rewardBanners = rewBanRes.data || [];
    if (!comBanRes.error) state.communityBans = comBanRes.data || [];
    if (!comSetRes.error && comSetRes.data) state.communitySettings = { ...state.communitySettings, ...comSetRes.data };
    if (!supMsgRes.error) state.supportMessages = supMsgRes.data || [];
    if (!supCanRes.error) state.supportCannedReplies = supCanRes.data || [];
    if (!wTxnRes.error) state.walletTransactions = wTxnRes.data || [];

    if (state.isSuperAdmin) {
      const [stRes, logRes] = await Promise.all([
        sb.from('staff_accounts').select('*').order('created_at', { ascending: false }),
        sb.from('staff_activity_logs').select('*').order('created_at', { ascending: false }).limit(150),
      ]);
      if (!stRes.error) state.staffAccounts = stRes.data || [];
      if (!logRes.error) state.activityLogs = logRes.data || [];
    }

    state._initialSyncDone = true;

    const newPendingDep = (state.deposits || []).filter((d) => String(d.status || '').toLowerCase() === 'pending').length;
    const newPendingWd = (state.withdrawals || []).filter((w) => String(w.status || '').toLowerCase() === 'pending').length;
    const newUnreadSup = (state.supportTickets || []).filter((t) => t.unread_admin || String(t.status || '').toLowerCase() === 'open').length;
    const newSupMsgCount = (state.supportMessages || []).length;

    if (isBg && hadLoadedOnce) {
      if (newPendingDep > prevPendingDep) {
        showToast(`New Deposit Request received! (${newPendingDep} pending)`);
      } else if (newPendingWd > prevPendingWd) {
        showToast(`New Withdrawal Request received! (${newPendingWd} pending)`);
      } else if (newUnreadSup > prevUnreadSup || newSupMsgCount > prevSupMsgCount) {
        showToast('New Support Ticket / Player Reply received!');
      }
    }

    if (notify) showToast('Synced live data from Supabase!');
    renderSidebar();
    if (!isBg || !_isUserTypingOrModalOpen()) {
      renderPage();
    } else if (state.activePage === 'support' && typeof refreshSupportLivePanes === 'function') {
      const modalOpen = document.getElementById('adminModal')?.classList.contains('open');
      if (!modalOpen) refreshSupportLivePanes();
    }
  } finally {
    state.syncInFlight = false;
  }
}

function _startRealtimeChannel() {
  if (!state.session?.access_token) return;
  try {
    if (sb.realtime && typeof sb.realtime.setAuth === 'function') {
      sb.realtime.setAuth(state.session.access_token);
    }
  } catch {}

  if (state.realtimeChannel) {
    try { sb.removeChannel(state.realtimeChannel); } catch {}
    state.realtimeChannel = null;
  }

  const bump = () => {
    clearTimeout(state.realtimeTimer);
    state.realtimeTimer = setTimeout(() => syncAllData(false, { background: true }), 250);
  };

  const tables = [
    'tournaments',
    'tournament_entries',
    'profiles',
    'deposit_requests',
    'withdrawal_requests',
    'staff_activity_logs',
    'banners',
    'reward_banners',
    'game_cards',
    'game_modes',
    'community_posts',
    'community_bans',
    'community_settings',
    'support_tickets',
    'support_messages',
    'support_canned_replies',
    'notifications',
    'app_settings',
    'wallet_transactions',
  ];

  let ch = sb.channel('scrimzone-admin-realtime-' + Date.now());
  tables.forEach((tbl) => {
    ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: tbl }, bump);
  });

  state.realtimeChannel = ch.subscribe((status) => {
    state.realtimeStatus = status;
    if (status === 'SUBSCRIBED') {
      clearTimeout(state.realtimeReconnectTimer);
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      clearTimeout(state.realtimeReconnectTimer);
      state.realtimeReconnectTimer = setTimeout(() => {
        if (state.session) _startRealtimeChannel();
      }, 5000);
    }
  });
}

function setupRealtime() {
  if (state.realtimeStarted) return;
  state.realtimeStarted = true;

  _startRealtimeChannel();

  // Keep Realtime JWT token refreshed automatically
  if (!window._szAuthListenerBound) {
    window._szAuthListenerBound = true;
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        state.session = null;
        state.profile = null;
        showLoginScreen();
        return;
      }
      if (session?.access_token) {
        state.session = session;
        try { sb.realtime.setAuth(session.access_token); } catch {}
      }
    });

    // Instant sync when switching back to the Admin tab
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.session) {
        syncAllData(false, { background: true });
        if (state.realtimeStatus !== 'SUBSCRIBED') _startRealtimeChannel();
      }
    });
  }

  // Safety-net background sync: every 8s if WebSocket is blocked/dropped, every 25s if Subscribed
  clearInterval(state.pollTimer);
  let tick = 0;
  state.pollTimer = setInterval(() => {
    if (document.hidden || !state.session) return;
    tick++;
    if (state.realtimeStatus !== 'SUBSCRIBED') {
      syncAllData(false, { background: true });
    } else if (tick % 3 === 0) {
      syncAllData(false, { background: true });
    }
  }, 8000);
}

// -------------------- Sidebar & Router --------------------
function renderSidebar() {
  const pendingDep = state.deposits.filter((d) => d.status === 'pending').length;
  const pendingWd = state.withdrawals.filter((w) => w.status === 'pending').length;
  const openTickets = state.supportTickets.filter((s) => ['open', 'in_progress', 'waiting_user'].includes(String(s.status || 'open').toLowerCase())).length;

  let html = '';
  let lastSection = '';
  MENU_ITEMS.forEach((item) => {
    if (!canAccessPage(item)) return;
    if (item.section !== lastSection) {
      html += `<div class="nav-section-label">${item.section}</div>`;
      lastSection = item.section;
    }
    let badge = '';
    if (item.id === 'deposits' && pendingDep > 0) badge = `<span class="nav-count">${pendingDep}</span>`;
    if (item.id === 'withdrawals' && pendingWd > 0) badge = `<span class="nav-count">${pendingWd}</span>`;
    if (item.id === 'support' && openTickets > 0) badge = `<span class="nav-count">${openTickets}</span>`;

    html += `
      <button class="nav-btn ${state.activePage === item.id ? 'active' : ''}" onclick="navigate('${item.id}')">
        <span class="nav-btn-left">
          <span class="nav-icon">${item.icon}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${item.id === 'auri-ai' && state.settings?.auri_assistant_name ? esc(state.settings.auri_assistant_name) : item.label}</span>
        </span>
        ${badge}
      </button>`;
  });
  document.getElementById('sidebarNav').innerHTML = html;
}

function navigate(pageId) {
  const meta = MENU_ITEMS.find((m) => m.id === pageId);
  if (!meta || !canAccessPage(meta)) return showToast('Permission denied for this section.', 'err');
  state.activePage = pageId;
  if (pageId === 'tournaments') { state.tourView = 'list'; state.editingTourId = null; state.tourPlayersMatchId = null; }
  if (pageId === 'users') { state.usersView = 'list'; state.selectedUserId = null; }
  toggleSidebar(false);
  renderSidebar();
  renderPage();
  logActivity('view', `Opened ${meta.label}`, meta.label);
}

function renderPage() {
  const meta = MENU_ITEMS.find((m) => m.id === state.activePage) || MENU_ITEMS[0];
  document.getElementById('topIcon').textContent = meta.icon;
  document.getElementById('topTitle').textContent = (meta.pageTitle || meta.label).toUpperCase();
  document.getElementById('topSub').textContent = meta.sub;
  const topRight = document.getElementById('topbarRightActions');
  if (topRight) {
    const auriDock = (state.isSuperAdmin && state.settings?.auri_enabled && typeof renderAuriTopbarPill === 'function')
      ? renderAuriTopbarPill()
      : '';
    topRight.innerHTML = `
      ${auriDock}
      <a href="/" target="_blank" class="btn-purple btn-sm btn-outline" style="text-decoration:none;">↗ User App</a>
      <button class="btn-purple btn-sm" onclick="syncAllData(true)">↻ Sync</button>
    `;
  }

  const el = document.getElementById('pageContent');
  const map = {
    dashboard: renderDashboard,
    banners: renderBannersPage,
    'game-cards': renderGameCardsPage,
    'game-modes': renderGameModesPage,
    rewards: renderRewardsPage,
    tournaments: renderTournamentsPage,
    'tournament-mgmt': renderTournamentMgmtPage,
    leaderboard: renderLeaderboardPage,
    users: renderUsersPage,
    community: renderCommunityPage,
    notifications: renderNotificationsPage,
    deposits: renderDepositsPage,
    withdrawals: renderWithdrawalsPage,
    transactions: renderTransactionsPage,
    support: renderSupportPage,
    settings: renderSettingsPage,
    'staff-control': renderStaffControlPage,
    'staff-activity': renderStaffActivityPage,
    'auri-ai': renderAuriAiPage,
    security: renderSecurityPage,
  };
  (map[state.activePage] || renderDashboard)(el);

  // Clean static sub-tab switcher bar (header stays clean & non-sticky)
  const siblings = MENU_ITEMS.filter((m) => m.section === meta.section && canAccessPage(m));
  if (siblings.length > 1 && el) {
    const subBar = document.createElement('div');
    subBar.id = 'szHubSubTabBar';
    subBar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;padding:6px;background:#fff;border:1px solid #eef0f6;border-radius:12px;box-shadow:0 2px 8px rgba(15,23,42,0.03);';
    subBar.innerHTML = siblings.map((sItem) => {
      const isAct = sItem.id === state.activePage;
      const lbl = (sItem.id === 'auri-ai' && state.settings?.auri_assistant_name) ? esc(state.settings.auri_assistant_name) : esc(sItem.label);
      return `<button type="button" onclick="navigate('${sItem.id}')" style="display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:9px;border:none;cursor:pointer;font-size:11.5px;font-weight:800;transition:all .15s;background:${isAct ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : 'transparent'};color:${isAct ? '#fff' : '#64748b'};box-shadow:${isAct ? '0 3px 10px rgba(124,58,237,0.25)' : 'none'};"><span>${sItem.icon}</span><span>${lbl}</span></button>`;
    }).join('');
    el.insertBefore(subBar, el.firstChild);
  }

  // Inject live search bars, Results Pro Tools, User Activity Search, Removal Refund Ledger Hook & internal scroll containers
  if (el) {
    _injectProTournamentSearchBars(el);
    _injectResultsProTools(el);
    _injectUserActivitySearchBar(el);
    _hookSlotRemovalRefundTransparency(el);
    _applyInternalScrollBoxes(el);
    setTimeout(() => {
      _injectProTournamentSearchBars(el);
      _injectResultsProTools(el);
      _injectUserActivitySearchBar(el);
      _hookSlotRemovalRefundTransparency(el);
      _applyInternalScrollBoxes(el);
    }, 60);
  }
}

// -------------------- Bootstrap Session --------------------
window.addEventListener('DOMContentLoaded', async () => {
  try {
    if (typeof window.sb === 'undefined' || !window.sb) {
      showLoginScreen();
      return showToast('Supabase client failed to load. Refresh page.', 'err');
    }
    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      state.session = session;
      await checkMfaAndBoot();
    } else {
      showLoginScreen();
    }
  } catch (err) {
    showLoginScreen();
    showToast(err?.message || 'Session check failed.', 'err');
  }
});


function _injectProTournamentSearchBars(rootEl) {
  if (!rootEl) return;

  // 1. Tournament Players (Slots) Search Bar (detect by "PLAYER SLOTS" heading OR "Vacant" button, regardless of state.tourView)
  if (state.activePage === 'tournaments') {
    const vacantBtn = Array.from(rootEl.querySelectorAll('button')).find(
      (b) => /^vacant$/i.test(b.textContent.trim()) && b.parentElement
    );
    const filterWrap = vacantBtn ? vacantBtn.parentElement : null;
    if (filterWrap && !document.getElementById('szTourPlayerSearchInput')) {
      filterWrap.style.display = 'flex';
      filterWrap.style.alignItems = 'center';
      filterWrap.style.gap = '8px';
      filterWrap.style.flexWrap = 'wrap';

      const inp = document.createElement('input');
      inp.id = 'szTourPlayerSearchInput';
      inp.type = 'text';
      inp.className = 'input-field';
      inp.placeholder = 'Search IGN, User, or Slot #...';
      inp.value = state.tourPlayersSearch || '';
      inp.style.cssText = 'width:240px;max-width:100%;height:34px;padding:6px 11px;font-size:12px;border-radius:9px;background:#fff;';
      inp.oninput = function () {
        state.tourPlayersSearch = this.value;
        _filterTournamentSlotCards(rootEl, this.value);
      };
      filterWrap.insertBefore(inp, filterWrap.firstChild);
      if (state.tourPlayersSearch) {
        _filterTournamentSlotCards(rootEl, state.tourPlayersSearch);
      }
    }
  }

  // 2. Registrations & Results Table Search Bar
  if (state.activePage === 'tournament-mgmt') {
    const sel = rootEl.querySelector('select');
    const barWrap = sel ? sel.parentElement : null;
    if (barWrap && !document.getElementById('szTmRegSearchInput')) {
      barWrap.style.display = 'flex';
      barWrap.style.alignItems = 'center';
      barWrap.style.gap = '10px';
      barWrap.style.flexWrap = 'wrap';

      const inp = document.createElement('input');
      inp.id = 'szTmRegSearchInput';
      inp.type = 'text';
      inp.className = 'input-field';
      inp.placeholder = 'Search Player IGN, Email, or Slot...';
      inp.value = state.tmRegSearch || '';
      inp.style.cssText = 'width:260px;max-width:100%;height:36px;padding:7px 12px;font-size:12.5px;border-radius:9px;background:#fff;';
      inp.oninput = function () {
        state.tmRegSearch = this.value;
        _filterRegistrationsTableRows(rootEl, this.value);
      };
      barWrap.appendChild(inp);
      if (state.tmRegSearch) {
        _filterRegistrationsTableRows(rootEl, state.tmRegSearch);
      }
    }
  }
}

function _filterTournamentSlotCards(rootEl, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  const explicitCards = rootEl.querySelectorAll('[data-slot-card], .slot-card');
  if (explicitCards.length > 0) {
    explicitCards.forEach((card) => {
      card.style.display = !q || card.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
    return;
  }

  // Find each slot section header ("Slot 1", "Slot 2", ...) and hide/show its outer card container
  const candidates = Array.from(rootEl.querySelectorAll('div')).filter((d) => {
    const txt = d.textContent || '';
    const matches = txt.match(/\bSlot\s+\d+\b/gi) || [];
    return matches.length === 1 && /\b\d+\s*\/\s*\d+\s*filled\b/i.test(txt) && txt.length < 900;
  });

  // Deduplicate nested divs: keep only the outermost matching slot card container
  const slotCards = candidates.filter(
    (el) => !candidates.some((other) => other !== el && other.contains(el))
  );

  slotCards.forEach((card) => {
    card.style.display = !q || card.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

function _filterRegistrationsTableRows(rootEl, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  const rows = rootEl.querySelectorAll('table tbody tr');
  rows.forEach((tr) => {
    tr.style.display = !q || tr.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}


function _applyInternalScrollBoxes(rootEl) {
  if (!rootEl) return;
  const scrollPages = ['tournament-mgmt', 'tournaments', 'transactions', 'users', 'deposits', 'withdrawals', 'leaderboard'];
  if (!scrollPages.includes(state.activePage)) return;

  // 1. Any data table with > 8 rows gets an internal scroll box with pinned column headers inside
  rootEl.querySelectorAll('table').forEach((tbl) => {
    const rowCount = tbl.querySelectorAll('tbody tr').length;
    if (rowCount <= 8) return;
    const wrap = tbl.parentElement;
    if (!wrap || wrap.dataset.szScrollApplied) return;
    wrap.dataset.szScrollApplied = '1';
    wrap.style.maxHeight = 'calc(100vh - 305px)';
    wrap.style.minHeight = '320px';
    wrap.style.overflowY = 'auto';
    wrap.style.overflowX = 'auto';
    wrap.style.borderRadius = '10px';
    wrap.style.border = '1px solid #eef0f6';

    const thead = tbl.querySelector('thead');
    if (thead) {
      thead.style.position = 'sticky';
      thead.style.top = '0';
      thead.style.zIndex = '10';
      thead.style.background = '#f8fafc';
      thead.style.boxShadow = '0 1px 0 #e2e8f0';
    }
  });

  // 2. Tournament Players (Slots) list: wrap slot cards into an internal scrollable container
  if (state.activePage === 'tournaments') {
    const slotMarker = Array.from(rootEl.querySelectorAll('div,span,h3,h4')).find(
      (n) => /^PLAYER SLOTS\b/i.test((n.textContent || '').trim())
    );
    const headerRow = slotMarker ? slotMarker.closest('div[style*="justify-content"], div') : null;
    const slotsContainer = headerRow ? headerRow.nextElementSibling : null;
    if (slotsContainer && !slotsContainer.dataset.szScrollApplied && slotsContainer.children.length > 6) {
      slotsContainer.dataset.szScrollApplied = '1';
      slotsContainer.style.maxHeight = 'calc(100vh - 330px)';
      slotsContainer.style.minHeight = '320px';
      slotsContainer.style.overflowY = 'auto';
      slotsContainer.style.paddingRight = '6px';
    }
  }
}


// ============================================================================
// RESULTS & PRIZE CREDIT PRO TOOLS (Match ID Jump, Auto-Calculate, Reset, Status)
// ============================================================================
function _injectResultsProTools(rootEl) {
  if (!rootEl || state.activePage !== 'tournament-mgmt') return;

  // Detect if we are on the Results & Prize Credit tab (presence of "Save & Credit Prizes" button or "Select Tournament:" label)
  const saveBtn = Array.from(rootEl.querySelectorAll('button')).find(
    (b) => /save\s*&\s*credit\s*prizes/i.test((b.textContent || '').trim())
  );
  if (!saveBtn) return;

  const sel = rootEl.querySelector('select');
  const controlBar = sel ? sel.parentElement : null;
  if (!controlBar) return;

  // 1. Direct Match / Tournament ID Input Box (e.g. #1, #SZ281, or exact/partial ID/title)
  if (!document.getElementById('szDirectMatchIdInput')) {
    const idWrap = document.createElement('div');
    idWrap.id = 'szDirectMatchIdWrap';
    idWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:2px 6px;height:36px;';
    idWrap.innerHTML = `
      <span style="font-size:11px;font-weight:800;color:#6366f1;padding-left:4px;">ID:</span>
      <input id="szDirectMatchIdInput" type="text" placeholder="#1 or Match ID..."
        style="width:125px;border:none;background:transparent;outline:none;font-size:12px;font-weight:700;color:#0f172a;"
        onkeydown="if(event.key==='Enter'){ event.preventDefault(); _jumpToTournamentById(this.value); }" />
      <button type="button" onclick="_jumpToTournamentById(document.getElementById('szDirectMatchIdInput').value)"
        style="background:#6366f1;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:800;cursor:pointer;">Load</button>
    `;
    controlBar.insertBefore(idWrap, sel);
  }

  // 2. Pro Action Bar: Auto Calculate All, Reset Scores, Mark All Credited / Pending
  if (!document.getElementById('szResultsProActionBar')) {
    const actionBar = document.createElement('div');
    actionBar.id = 'szResultsProActionBar';
    actionBar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 6px 0;padding:8px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;';
    actionBar.innerHTML = `
      <span style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.4px;margin-right:4px;">⚡ Quick Tools:</span>
      <button type="button" onclick="_autoCalculateAllResults()"
        style="background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:11.5px;font-weight:800;cursor:pointer;box-shadow:0 2px 6px rgba(99,102,241,0.25);">
        🧮 Auto Calculate All
      </button>
      <button type="button" onclick="_resetAllResultScores()"
        style="background:#fff;color:#dc2626;border:1px solid #fecaca;border-radius:8px;padding:6px 12px;font-size:11.5px;font-weight:800;cursor:pointer;">
        ↺ Reset Scores
      </button>
      <button type="button" onclick="_toggleAllResultStatusBadges()"
        style="background:#fff;color:#059669;border:1px solid #a7f3d0;border-radius:8px;padding:6px 12px;font-size:11.5px;font-weight:800;cursor:pointer;">
        ✓ Toggle Credited / Pending
      </button>
      <span id="szResultsGrandTotalBadge" style="margin-left:auto;font-size:12px;font-weight:800;color:#0f172a;background:#eef2ff;border:1px solid #c7d2fe;padding:4px 10px;border-radius:8px;">
        Total Payout: 0 C
      </span>
    `;
    // Insert right above the table wrapper
    const tbl = rootEl.querySelector('table');
    const tblContainer = tbl ? tbl.parentElement : null;
    if (tblContainer && tblContainer.parentElement) {
      tblContainer.parentElement.insertBefore(actionBar, tblContainer);
    } else {
      controlBar.parentElement.appendChild(actionBar);
    }
  }

  // 3. Make individual STATUS badges clickable & attach live auto-recalc on Kills / Extra Prize inputs
  _wireResultsTableInteractiveRows(rootEl);
}

function _jumpToTournamentById(rawInput) {
  const q = String(rawInput || '').trim().replace(/^#/, '').toLowerCase();
  if (!q) return showToast('Enter a Tournament # or Match ID (e.g. 1 or SZ281).', 'err');

  const rootEl = document.getElementById('pageContent') || document.body;
  const sel = rootEl.querySelector('select');
  if (!sel) return;

  // Match against state.tournaments first (by numeric index+1, serial/match_number, id, or title)
  const tours = Array.isArray(state.tournaments) ? state.tournaments : [];
  let matchedTour = null;

  if (/^\d+$/.test(q)) {
    const num = parseInt(q, 10);
    matchedTour = tours.find((t, idx) =>
      Number(t.match_number) === num ||
      Number(t.serial_no) === num ||
      String(t.id) === q ||
      (idx + 1) === num
    );
  }
  if (!matchedTour) {
    matchedTour = tours.find((t) =>
      String(t.id || '').toLowerCase().includes(q) ||
      String(t.code || t.tournament_code || '').toLowerCase().includes(q) ||
      String(t.title || t.name || '').toLowerCase().includes(q)
    );
  }

  // Match option in <select>
  const opts = Array.from(sel.options);
  let targetOpt = null;
  if (matchedTour) {
    targetOpt = opts.find((o) => o.value === String(matchedTour.id)) ||
                opts.find((o) => o.text.toLowerCase().includes(String(matchedTour.title || '').toLowerCase()));
  }
  if (!targetOpt) {
    targetOpt = opts.find((o) => o.value.toLowerCase().includes(q) || o.text.toLowerCase().includes(q));
  }

  if (!targetOpt) {
    return showToast(`No tournament found matching "${rawInput}".`, 'err');
  }

  sel.value = targetOpt.value;
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  showToast(`Loaded: ${targetOpt.text}`, 'ok');
}

function _wireResultsTableInteractiveRows(rootEl) {
  const tbl = rootEl.querySelector('table');
  if (!tbl) return;

  tbl.querySelectorAll('tbody tr').forEach((tr) => {
    if (tr.dataset.szResultsWired) return;
    tr.dataset.szResultsWired = '1';

    const cells = tr.querySelectorAll('td');
    // Expected columns: [0]=PLAYER IGN, [1]=SLOT, [2]=PER KILL, [3]=KILLS, [4]=EXTRA/RANK PRIZE, [5]=RANK, [6]=TOTAL PRIZE, [7]=STATUS
    const inputs = tr.querySelectorAll('input[type="number"], input');
    inputs.forEach((inp) => {
      inp.addEventListener('input', () => {
        _recalculateSingleResultRow(tr);
        _updateResultsGrandTotal(tbl);
      });
    });

    // Make STATUS badge clickable for instant 1-click toggle
    const statusCell = cells[cells.length - 1];
    if (statusCell) {
      const badge = statusCell.querySelector('span, button, div') || statusCell;
      badge.style.cursor = 'pointer';
      badge.title = 'Click to toggle PENDING / CREDITED';
      badge.addEventListener('click', () => {
        const cur = (badge.textContent || '').trim().toUpperCase();
        const nextCredited = cur !== 'CREDITED';
        badge.textContent = nextCredited ? 'CREDITED' : 'PENDING';
        badge.style.background = nextCredited ? '#dcfce7' : '#f1f5f9';
        badge.style.color = nextCredited ? '#15803d' : '#475569';
        badge.style.borderColor = nextCredited ? '#86efac' : '#cbd5e1';
      });
    }
  });

  _updateResultsGrandTotal(tbl);
}

function _recalculateSingleResultRow(tr) {
  const cells = tr.querySelectorAll('td');
  if (cells.length < 7) return;
  const perKillMatch = (cells[2]?.textContent || '').match(/[\d.]+/);
  const perKill = perKillMatch ? parseFloat(perKillMatch[0]) : 0;

  const numInputs = tr.querySelectorAll('input');
  const kills = numInputs[0] ? (parseFloat(numInputs[0].value) || 0) : 0;
  const extraPrize = numInputs[1] ? (parseFloat(numInputs[1].value) || 0) : 0;
  const total = Math.round((kills * perKill + extraPrize) * 100) / 100;

  const totalCell = cells[6];
  if (totalCell) {
    const targetSpan = totalCell.querySelector('span, strong, div') || totalCell;
    targetSpan.textContent = `${total} C`;
  }
  return total;
}

function _updateResultsGrandTotal(tbl) {
  const badge = document.getElementById('szResultsGrandTotalBadge');
  if (!badge || !tbl) return;
  let sum = 0;
  tbl.querySelectorAll('tbody tr').forEach((tr) => {
    const cells = tr.querySelectorAll('td');
    const txt = cells[6]?.textContent || '0';
    const m = txt.match(/[\d.]+/);
    if (m) sum += parseFloat(m[0]);
  });
  badge.textContent = `Total Payout: ${Math.round(sum * 100) / 100} C`;
}

function _autoCalculateAllResults() {
  const rootEl = document.getElementById('pageContent') || document.body;
  const tbl = rootEl.querySelector('table');
  if (!tbl) return;
  let grandTotal = 0;
  tbl.querySelectorAll('tbody tr').forEach((tr) => {
    grandTotal += _recalculateSingleResultRow(tr) || 0;
  });
  _updateResultsGrandTotal(tbl);
  showToast(`Auto-calculated all rows! Total Payout: ${Math.round(grandTotal * 100) / 100} C`, 'ok');
}

function _resetAllResultScores() {
  const rootEl = document.getElementById('pageContent') || document.body;
  const tbl = rootEl.querySelector('table');
  if (!tbl) return;
  tbl.querySelectorAll('tbody tr').forEach((tr) => {
    tr.querySelectorAll('input').forEach((inp) => {
      inp.value = '0';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const cells = tr.querySelectorAll('td');
    const totalCell = cells[6];
    if (totalCell) {
      const targetSpan = totalCell.querySelector('span, strong, div') || totalCell;
      targetSpan.textContent = '0 C';
    }
  });
  _updateResultsGrandTotal(tbl);
  showToast('All kills, rank prizes, and ranks reset to 0.', 'ok');
}

function _toggleAllResultStatusBadges() {
  const rootEl = document.getElementById('pageContent') || document.body;
  const tbl = rootEl.querySelector('table');
  if (!tbl) return;
  const rows = Array.from(tbl.querySelectorAll('tbody tr'));
  const anyPending = rows.some((tr) => {
    const cells = tr.querySelectorAll('td');
    return (cells[cells.length - 1]?.textContent || '').trim().toUpperCase() !== 'CREDITED';
  });

  rows.forEach((tr) => {
    const cells = tr.querySelectorAll('td');
    const statusCell = cells[cells.length - 1];
    if (!statusCell) return;
    const badge = statusCell.querySelector('span, button, div') || statusCell;
    badge.textContent = anyPending ? 'CREDITED' : 'PENDING';
    badge.style.background = anyPending ? '#dcfce7' : '#f1f5f9';
    badge.style.color = anyPending ? '#15803d' : '#475569';
    badge.style.borderColor = anyPending ? '#86efac' : '#cbd5e1';
  });
  showToast(anyPending ? 'All rows marked CREDITED.' : 'All rows reset to PENDING.', 'ok');
}


// ============================================================================
// V35 PRO FEATURES:
// 1. User Profile -> Activity History Live Search & Status Filter Bar
// 2. Player Slot Removal -> Refund Ledger Entry + Removal Reason Transparency
// ============================================================================

function _injectUserActivitySearchBar(rootEl) {
  if (!rootEl || state.activePage !== 'users') return;

  // Detect User Profile view by "ACTIVITY HISTORY" marker
  const activityMarker = Array.from(rootEl.querySelectorAll('div,span,h3,h4')).find(
    (n) => /^ACTIVITY HISTORY\b/i.test((n.textContent || '').trim())
  );
  if (!activityMarker) return;

  const card = activityMarker.closest('div[style*="background"]') || activityMarker.parentElement;
  if (!card) return;

  // Find the tab row ("Tournaments", "Deposits", "Withdrawals")
  const tabBtn = Array.from(card.querySelectorAll('button')).find(
    (b) => /^(Tournaments|Deposits|Withdrawals)\b/i.test((b.textContent || '').trim())
  );
  const tabRow = tabBtn ? tabBtn.parentElement : null;
  if (!tabRow) return;

  // Bind tab clicks to re-run filter after render
  if (!tabRow.dataset.szActivityTabsWired) {
    tabRow.dataset.szActivityTabsWired = '1';
    tabRow.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        setTimeout(() => {
          _injectUserActivitySearchBar(document.getElementById('pageContent') || document.body);
          _filterUserActivityTable(card);
        }, 40);
      });
    });
  }

  if (!document.getElementById('szUserActivitySearchWrap')) {
    const wrap = document.createElement('div');
    wrap.id = 'szUserActivitySearchWrap';
    wrap.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 8px 0;padding:7px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;';
    wrap.innerHTML = `
      <span style="font-size:12px;color:#6366f1;font-weight:800;">🔍</span>
      <input id="szUserActivitySearchInput" type="text" class="input-field"
        placeholder="Search tournament, UTR, amount, status, or date..."
        value="${esc(state.userActivitySearch || '')}"
        style="flex:1;min-width:210px;height:34px;padding:6px 11px;font-size:12px;border-radius:8px;background:#fff;" />
      <select id="szUserActivityStatusFilter" class="input-field"
        style="width:145px;height:34px;padding:4px 9px;font-size:12px;border-radius:8px;background:#fff;">
        <option value="all">All Statuses</option>
        <option value="success">Success / Approved</option>
        <option value="pending">Pending</option>
        <option value="rejected">Rejected / Cancelled</option>
        <option value="refund">Refunded</option>
      </select>
      <button type="button" id="szUserActivityClearBtn"
        style="height:34px;padding:0 11px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#475569;font-size:11.5px;font-weight:700;cursor:pointer;">
        Clear
      </button>
      <span id="szUserActivityMatchCount" style="font-size:11px;font-weight:800;color:#64748b;padding:0 4px;"></span>
    `;

    // Insert right after the tab row (above the table)
    if (tabRow.parentElement) {
      tabRow.parentElement.insertBefore(wrap, tabRow.nextSibling);
    }

    const inp = document.getElementById('szUserActivitySearchInput');
    const sel = document.getElementById('szUserActivityStatusFilter');
    const clr = document.getElementById('szUserActivityClearBtn');
    if (sel && state.userActivityStatusFilter) sel.value = state.userActivityStatusFilter;

    if (inp) {
      inp.addEventListener('input', () => {
        state.userActivitySearch = inp.value;
        _filterUserActivityTable(card);
      });
    }
    if (sel) {
      sel.addEventListener('change', () => {
        state.userActivityStatusFilter = sel.value;
        _filterUserActivityTable(card);
      });
    }
    if (clr) {
      clr.addEventListener('click', () => {
        state.userActivitySearch = '';
        state.userActivityStatusFilter = 'all';
        if (inp) inp.value = '';
        if (sel) sel.value = 'all';
        _filterUserActivityTable(card);
      });
    }
  }

  _filterUserActivityTable(card);
}

function _filterUserActivityTable(cardEl) {
  if (!cardEl) return;
  const q = String(state.userActivitySearch || '').trim().toLowerCase();
  const st = String(state.userActivityStatusFilter || 'all').toLowerCase();
  const rows = Array.from(cardEl.querySelectorAll('table tbody tr'));
  let shown = 0;

  rows.forEach((tr) => {
    const txt = (tr.textContent || '').toLowerCase();
    const matchText = !q || txt.includes(q);
    let matchStatus = true;
    if (st === 'success') {
      matchStatus = /(success|approved|completed|credited|won|paid)/i.test(txt);
    } else if (st === 'pending') {
      matchStatus = /(pending|upcoming|processing|open)/i.test(txt);
    } else if (st === 'rejected') {
      matchStatus = /(rejected|failed|cancelled|removed|banned)/i.test(txt);
    } else if (st === 'refund') {
      matchStatus = /refund/i.test(txt);
    }

    const visible = matchText && matchStatus;
    tr.style.display = visible ? '' : 'none';
    if (visible) shown++;
  });

  const countEl = document.getElementById('szUserActivityMatchCount');
  if (countEl) {
    countEl.textContent = rows.length ? `${shown}/${rows.length} shown` : '';
  }
}

// ----------------------------------------------------------------------------
// 2. PLAYER REMOVAL & REFUND LEDGER TRANSPARENCY (WITH REMOVAL REASON)
// ----------------------------------------------------------------------------
// Intercepts slot/player removal buttons in Matches & Rooms (Slots) or Registrations
// so whenever an admin removes a player (with or without refund), we ensure:
//  (a) A transparent 'refund' entry is recorded in `wallet_transactions` with the
//      Tournament Title AND the exact Removal Reason (e.g. "UID not allowed").
//  (b) A direct player notification is inserted in `notifications` so the player
//      sees the exact removal reason in their User App.
function _hookSlotRemovalRefundTransparency(rootEl) {
  if (!rootEl) return;
  if (state.activePage !== 'tournaments' && state.activePage !== 'tournament-mgmt') return;

  // Watch for any Remove button clicks on player slot cards or registration rows
  if (!rootEl.dataset.szRemovalHooked) {
    rootEl.dataset.szRemovalHooked = '1';
    rootEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const label = (btn.textContent || '').trim();
      const titleAttr = (btn.getAttribute('title') || '').trim();
      if (!/\bremove\b/i.test(label) && !/\bremove\b/i.test(titleAttr)) return;

      // Capture context from the surrounding slot card or table row before DOM mutates
      const rowOrCard = btn.closest('tr') || btn.closest('[data-slot-card], .slot-card') || btn.parentElement?.parentElement;
      const contextText = rowOrCard ? rowOrCard.textContent.trim() : '';
      window._szPendingRemovalContext = {
        capturedAt: Date.now(),
        contextText,
        tourId: state.tourPlayersMatchId || state.tmResultMatchId || null,
      };
    }, true);
  }
}

// Wrap window.prompt once so when admin types a removal reason (e.g. "uid not allowed"),
// we capture that exact reason and sync it to wallet_transactions + notifications
(function _installRemovalReasonLedgerBridge() {
  if (window._szPromptBridgeInstalled) return;
  window._szPromptBridgeInstalled = true;
  const origPrompt = window.prompt;

  window.prompt = function (message, defaultValue) {
    const result = origPrompt.call(window, message, defaultValue);
    const msgLower = String(message || '').toLowerCase();

    // Check if this prompt is asking for a player removal / kick / refund reason
    if (result !== null && /(remove|kick|reason|refund|disqualif)/i.test(msgLower)) {
      const reasonText = String(result || '').trim() || 'Removed by Admin';
      const ctx = window._szPendingRemovalContext || {};
      if (ctx.capturedAt && (Date.now() - ctx.capturedAt) < 15000) {
        setTimeout(() => {
          _recordTransparentRemovalLedgerAndNotice(ctx, reasonText).catch((err) => {
            console.warn('[ScrimZone] Removal ledger transparency sync:', err);
          });
        }, 900);
      }
    }
    return result;
  };
})();

async function _recordTransparentRemovalLedgerAndNotice(ctx, reasonText) {
  if (!window.sb) return;
  const tour = (state.tournaments || []).find((t) => String(t.id) === String(ctx.tourId)) || null;
  const tourTitle = tour ? (tour.title || tour.name || 'Tournament') : 'Tournament';
  const entryFee = tour ? (Number(tour.entry_fee) || 0) : 0;

  // Try to locate the affected user from profiles / entries via IGN or text match
  const rawTxt = String(ctx.contextText || '').toLowerCase();
  let matchedEntry = null;
  if (tour) {
    matchedEntry = (state.entries || []).find((en) =>
      String(en.tournament_id) === String(tour.id) &&
      (
        (en.ign && rawTxt.includes(String(en.ign).toLowerCase())) ||
        (en.game_id && rawTxt.includes(String(en.game_id).toLowerCase()))
      )
    );
  }
  const userId = matchedEntry?.user_id || null;
  if (!userId) return;

  // Check if a refund transaction for this user & tournament was already logged in the last 15s
  const fifteenSecAgo = new Date(Date.now() - 15000).toISOString();
  const { data: recentTxns } = await sb
    .from('wallet_transactions')
    .select('*')
    .eq('user_id', userId)
    .gte('created_at', fifteenSecAgo);

  const existingRefund = (recentTxns || []).find((t) =>
    String(t.type || '').toLowerCase() === 'refund'
  );

  const transparentDesc = `Refund: ${tourTitle} — Reason: ${reasonText}`;

  if (existingRefund) {
    // Enrich the existing auto-refund ledger entry so the removal reason is clearly visible in Ledger!
    await sb
      .from('wallet_transactions')
      .update({
        description: transparentDesc,
        remark: reasonText,
      })
      .eq('id', existingRefund.id);
  } else if (entryFee > 0) {
    // Insert a transparent ledger record if only manual/status refund occurred without ledger row
    await sb.from('wallet_transactions').insert({
      user_id: userId,
      type: 'refund',
      amount: entryFee,
      status: 'success',
      description: transparentDesc,
      reference_id: tour ? String(tour.id) : null,
    });
  }

  // Send direct notification with the exact removal reason to the player
  await sb.from('notifications').insert({
    user_id: userId,
    title: `Slot Removed — ${tourTitle}`,
    message: `You were removed from ${tourTitle}. Reason: ${reasonText}. ${entryFee > 0 ? `Entry fee (${entryFee} C) refunded to your wallet.` : ''}`,
    type: 'tournament',
    created_by: state.session?.user?.id || null,
  });

  if (typeof syncAllData === 'function') {
    await syncAllData(false);
  }
}
