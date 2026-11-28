// ============================================================================
// SCRIMZONE ADMIN MODULE — AURI AI (VOICE ASSISTANT + HANDS-FREE VOICE CONFIRM)
// Features:
//  1. Google AI Key Card (Masked key badge, Paste NEW key, Test Connection,
//     Activate / Deactivate AURI)
//  2. Voice & Owner Card:
//     - Live Model & AURI Voice Selector + Owner Name
//     - 5 Granular Page Access Scopes + PII Masking Toggle (Hide Emails/Phones)
//     - Safe Voice Control Mode (Voice Actions with Hands-Free Voice Confirmation:
//       AURI opens Confirmation Popup, asks aloud, auto-listens for "Confirm"
//       or "Cancel", and executes safely)
//     - Speaking Speed Slider + Ctrl+Space Quick Shortcut + Test Voice
// ============================================================================

let _auriDraft = null;
let _auriTestingKey = false;
let _auriSaving = false;
let _auriSessionActive = false;
let _auriListening = false;
let _auriSpeaking = false;
let _auriAwaitingConfirm = false;
let _auriPendingAction = null;
let _auriConfirmTimeout = null;
let _auriRecognition = null;

function _maskGeminiKey(k) {
  const s = String(k || '').trim();
  if (!s) return '';
  if (s.length <= 8) return s.slice(0, 2) + '••••••';
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

function _initAuriDraft(forceReset = false) {
  const s = state.settings || {};
  if (!_auriDraft || forceReset) {
    _auriDraft = {
      auri_enabled: Boolean(s.auri_enabled),
      auri_api_key: s.auri_api_key || '',
      auri_new_key_input: '',
      auri_model: s.auri_model || 'gemini-2.5-flash-native-audio-preview-12-2025',
      auri_voice: s.auri_voice || 'Aoede',
      auri_assistant_name: s.auri_assistant_name || 'AURI AI',
      auri_owner_name: s.auri_owner_name || state.profile?.full_name || 'Kiran',
      auri_page_access: s.auri_page_access || 'all_pages',
      auri_mask_pii: Boolean(s.auri_mask_pii),
      auri_voice_actions_enabled: s.auri_voice_actions_enabled !== false,
      auri_voice_speed: Number(s.auri_voice_speed || 1.0),
      auri_shortcut_enabled: s.auri_shortcut_enabled !== false,
    };
  }
  return _auriDraft;
}

// ==================== MAIN AURI AI CONFIGURATION PAGE ====================
function renderAuriAiPage(el) {
  if (!state.isSuperAdmin) {
    el.innerHTML = `<div class="panel-card" style="text-align:center;padding:40px;color:#dc2626;font-weight:800;">Super Admin access required for AURI AI.</div>`;
    return;
  }

  const d = _initAuriDraft(false);

  document.getElementById('topIcon').innerHTML = SZ_SVG.mic;
  document.getElementById('topTitle').textContent = (d.auri_assistant_name || 'AURI AI').toUpperCase();
  document.getElementById('topSub').textContent = 'VOICE ASSISTANT CONFIGURATION';

  const maskedKey = _maskGeminiKey(d.auri_api_key);

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;padding-bottom:28px;">

      <!-- ==================== CARD 1: GOOGLE AI KEY ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
          <div style="display:flex;align-items:center;gap:11px;">
            <div style="width:34px;height:34px;border-radius:10px;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;">${SZ_SVG.googleG}</div>
            <div>
              <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Google AI Key</div>
              <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Stored securely for Super Admin only — never exposed to staff or players</div>
            </div>
          </div>

          <span style="
            font-size:10px;font-weight:800;padding:4px 11px;border-radius:999px;
            background:${d.auri_enabled ? '#dcfce7' : '#f1f5f9'};
            color:${d.auri_enabled ? '#15803d' : '#64748b'};
          ">${d.auri_enabled ? '● AURI ACTIVE' : '○ AURI INACTIVE'}</span>
        </div>

        <div style="margin-bottom:12px;">
          <label class="field-label">GEMINI API KEY (AI STUDIO)</label>

          ${maskedKey ? `
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:9px;font-size:12px;color:#475569;font-weight:600;">
              <span>Current key on file:</span>
              <span style="font-family:monospace;font-size:11.5px;font-weight:800;background:#f1f5f9;border:1px solid #e2e8f0;color:#1e1b4b;padding:3px 10px;border-radius:7px;">${esc(maskedKey)}</span>
            </div>
          ` : `
            <div style="font-size:11px;color:#d97706;font-weight:700;margin-bottom:8px;">No Gemini API key configured yet. Paste your free key from Google AI Studio below.</div>
          `}

          <input
            id="auriNewKeyInput"
            type="password"
            class="input-field"
            value="${esc(d.auri_new_key_input)}"
            placeholder="${maskedKey ? 'Paste a NEW key to replace the stored one (optional)' : 'Paste your Google AI Studio API Key (AIza... or AQ...)'}"
            oninput="_auriDraft.auri_new_key_input=this.value"
          />

          <div style="font-size:10.5px;color:#94a3b8;font-weight:600;margin-top:6px;">
            <a href="https://aistudio.google.com/apikey" target="_blank" style="color:#7c3aed;font-weight:700;text-decoration:none;">AI Studio</a> → API Keys → "Copy key". Both <code style="background:#f1f5f9;padding:1px 4px;border-radius:4px;">AIza...</code> and <code style="background:#f1f5f9;padding:1px 4px;border-radius:4px;">AQ...</code> key formats work.
          </div>
        </div>

        <div style="display:flex;flex-direction:column;align-items:flex-start;gap:9px;margin-top:14px;">
          <button
            id="auriTestConnBtn"
            type="button"
            class="btn-purple btn-sm"
            style="padding:9px 16px;display:inline-flex;align-items:center;gap:7px;"
            onclick="testAuriGeminiConnection()"
            ${_auriTestingKey ? 'disabled' : ''}
          >
            ${SZ_SVG.bolt} ${_auriTestingKey ? 'Testing Connection...' : 'Test Connection'}
          </button>

          ${d.auri_enabled ? `
            <button
              type="button"
              class="btn-purple btn-sm"
              style="padding:9px 16px;background:linear-gradient(135deg,#ef4444,#dc2626);box-shadow:0 4px 10px rgba(239,68,68,0.24);display:inline-flex;align-items:center;gap:7px;"
              onclick="toggleAuriActivation(false)"
            >
              ✕ Deactivate AURI
            </button>
          ` : `
            <button
              type="button"
              class="btn-purple btn-sm"
              style="padding:9px 16px;background:linear-gradient(135deg,#10b981,#059669);box-shadow:0 4px 10px rgba(16,185,129,0.24);display:inline-flex;align-items:center;gap:7px;"
              onclick="toggleAuriActivation(true)"
            >
              ✓ Activate AURI
            </button>
          `}
        </div>
      </div>

      <!-- ==================== CARD 2: VOICE, ACCESS & SAFE CONTROL ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.sliders}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Voice, Page Access &amp; Control</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">How AURI speaks, what she sees, and hands-free voice confirmation</div>
          </div>
        </div>

        <div class="form-grid-2" style="margin-bottom:13px;">
          <div>
            <label class="field-label">LIVE MODEL</label>
            <select class="select-field" onchange="_auriDraft.auri_model=this.value">
              <option value="gemini-2.5-flash-native-audio-preview-12-2025" ${d.auri_model === 'gemini-2.5-flash-native-audio-preview-12-2025' ? 'selected' : ''}>gemini-2.5-flash-live (recommended • free tier)</option>
              <option value="gemini-2.0-flash-live-001" ${d.auri_model === 'gemini-2.0-flash-live-001' ? 'selected' : ''}>gemini-2.0-flash-live (fast fallback)</option>
            </select>
          </div>

          <div>
            <label class="field-label">AURI VOICE</label>
            <select class="select-field" onchange="_auriDraft.auri_voice=this.value">
              <option value="Aoede" ${d.auri_voice === 'Aoede' ? 'selected' : ''}>Aoede — warm female (recommended)</option>
              <option value="Kore" ${d.auri_voice === 'Kore' ? 'selected' : ''}>Kore — crisp &amp; energetic female</option>
              <option value="Puck" ${d.auri_voice === 'Puck' ? 'selected' : ''}>Puck — friendly conversational</option>
              <option value="Charon" ${d.auri_voice === 'Charon' ? 'selected' : ''}>Charon — deep &amp; calm male</option>
              <option value="Fenrir" ${d.auri_voice === 'Fenrir' ? 'selected' : ''}>Fenrir — bold &amp; clear male</option>
            </select>
          </div>
        </div>

        <div class="form-grid-3" style="margin-bottom:13px;">
          <div>
            <label class="field-label">ASSISTANT NAME (CUSTOM BRANDING)</label>
            <input
              type="text"
              class="input-field"
              value="${esc(d.auri_assistant_name)}"
              placeholder="e.g. ScrimZone AI, Jarvis, AURI"
              oninput="_auriDraft.auri_assistant_name=this.value"
            />
            <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:4px;">Shown in sidebar, topbar &amp; voice greeting</div>
          </div>

          <div>
            <label class="field-label">YOUR NAME</label>
            <input
              type="text"
              class="input-field"
              value="${esc(d.auri_owner_name)}"
              placeholder="e.g. Kiran"
              oninput="_auriDraft.auri_owner_name=this.value"
            />
            <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:4px;">Assistant greets and talks to you with this name</div>
          </div>

          <div>
            <label class="field-label">PAGE ACCESS SCOPE</label>
            <select class="select-field" onchange="_auriDraft.auri_page_access=this.value">
              <option value="all_pages" ${d.auri_page_access === 'all_pages' ? 'selected' : ''}>All pages — full live operations view</option>
              <option value="dashboard_only" ${d.auri_page_access === 'dashboard_only' ? 'selected' : ''}>Dashboard only — KPI summary only</option>
              <option value="finance_only" ${d.auri_page_access === 'finance_only' ? 'selected' : ''}>Finance &amp; Payouts only (Deposits &amp; Withdrawals)</option>
              <option value="tournaments_support" ${d.auri_page_access === 'tournaments_support' ? 'selected' : ''}>Tournaments &amp; Support only (No finance data)</option>
            </select>
            <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:4px;">Controls which modules AURI can read and respond about</div>
          </div>
        </div>

        <!-- Safe Voice Full Control Box -->
        <div style="padding:12px 14px;border-radius:11px;border:1px solid ${d.auri_voice_actions_enabled ? '#ddd6fe' : '#eef0f6'};background:${d.auri_voice_actions_enabled ? '#faf8ff' : '#fafbff'};margin-bottom:13px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div>
              <div style="display:flex;align-items:center;gap:7px;">
                <span style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Safe Voice Full Control (Hands-Free Voice Confirmation)</span>
                <span style="font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;background:${d.auri_voice_actions_enabled ? '#dcfce7' : '#f1f5f9'};color:${d.auri_voice_actions_enabled ? '#15803d' : '#64748b'};">
                  ${d.auri_voice_actions_enabled ? 'ENABLED' : 'READ-ONLY'}
                </span>
              </div>
              <div style="font-size:10.5px;color:#64748b;font-weight:600;margin-top:2px;">
                Say <em>"Approve deposit 2"</em>, <em>"Reject withdrawal 1"</em>, <em>"Cancel tournament 3"</em>, or <em>"Ban user Rahul"</em> — AURI opens a confirmation popup, asks aloud, and listens for your <strong>"Confirm"</strong> or <strong>"Cancel"</strong> voice reply.
              </div>
            </div>
            <input type="checkbox" ${d.auri_voice_actions_enabled ? 'checked' : ''} onchange="_auriDraft.auri_voice_actions_enabled=this.checked;renderPage()" style="width:17px;height:17px;accent-color:#7c3aed;cursor:pointer;flex-shrink:0;" />
          </div>
        </div>

        <!-- Privacy Masking + Speed + Shortcut -->
        <div class="form-grid-3" style="margin-bottom:16px;">
          <label style="display:flex;align-items:center;gap:9px;background:#f8fafc;border:1px solid #eef0f6;border-radius:10px;padding:9px 12px;cursor:pointer;">
            <input type="checkbox" ${d.auri_mask_pii ? 'checked' : ''} onchange="_auriDraft.auri_mask_pii=this.checked" style="width:15px;height:15px;accent-color:#7c3aed;" />
            <div>
              <div style="font-size:11.5px;font-weight:800;color:#1e1b4b;">Mask Emails &amp; Phones</div>
              <div style="font-size:9.5px;color:#94a3b8;font-weight:600;">Hide player PII from AI</div>
            </div>
          </label>

          <label style="display:flex;align-items:center;gap:9px;background:#f8fafc;border:1px solid #eef0f6;border-radius:10px;padding:9px 12px;cursor:pointer;">
            <input type="checkbox" ${d.auri_shortcut_enabled ? 'checked' : ''} onchange="_auriDraft.auri_shortcut_enabled=this.checked" style="width:15px;height:15px;accent-color:#7c3aed;" />
            <div>
              <div style="font-size:11.5px;font-weight:800;color:#1e1b4b;">Shortcut (<code style="color:#7c3aed;">Ctrl + Space</code>)</div>
              <div style="font-size:9.5px;color:#94a3b8;font-weight:600;">Trigger mic anywhere</div>
            </div>
          </label>

          <div style="background:#f8fafc;border:1px solid #eef0f6;border-radius:10px;padding:8px 12px;">
            <label class="field-label" style="margin-bottom:3px;">VOICE SPEED (${d.auri_voice_speed.toFixed(2)}x)</label>
            <input
              type="range"
              min="0.8"
              max="1.35"
              step="0.05"
              value="${d.auri_voice_speed}"
              oninput="_auriDraft.auri_voice_speed=parseFloat(this.value);this.previousElementSibling.textContent='VOICE SPEED ('+parseFloat(this.value).toFixed(2)+'x)'"
              style="width:100%;accent-color:#7c3aed;"
            />
          </div>
        </div>

        <!-- Save & Test Voice Buttons -->
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button
            id="saveAuriSettingsBtn"
            type="button"
            class="btn-purple btn-sm"
            style="padding:9px 18px;display:inline-flex;align-items:center;gap:6px;"
            onclick="saveAuriConfiguration()"
            ${_auriSaving ? 'disabled' : ''}
          >
            ${SZ_SVG.save} ${_auriSaving ? 'Saving...' : 'Save'}
          </button>

          <button
            type="button"
            class="btn-purple btn-sm btn-outline"
            style="padding:9px 16px;display:inline-flex;align-items:center;gap:6px;"
            onclick="testAuriVoicePreview()"
          >
            ${SZ_SVG.volume} Test Voice
          </button>
        </div>
      </div>

      <!-- Privacy Footer Note -->
      <div style="text-align:center;font-size:10.5px;color:#94a3b8;font-weight:600;padding-top:2px;">
        Voice sessions use direct ephemeral connections only. Transcripts are never stored on this server.
      </div>

    </div>
  `;
}

// ==================== TEST GEMINI API KEY CONNECTION ====================
async function testAuriGeminiConnection() {
  if (_auriTestingKey) return;
  const d = _initAuriDraft(false);
  const keyToTest = (d.auri_new_key_input || d.auri_api_key || '').trim();
  if (!keyToTest) {
    return showToast('Paste your Google AI Studio API Key first.', 'err');
  }

  _auriTestingKey = true;
  renderPage();

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(keyToTest)}`
    );
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(data?.error?.message || `API returned HTTP ${res.status}`);
    }
    showToast('Connected! Google AI Studio key is valid & active.');
  } catch (err) {
    showToast(`Connection failed: ${err.message}`, 'err');
  } finally {
    _auriTestingKey = false;
    renderPage();
  }
}

// ==================== ACTIVATE / DEACTIVATE AURI ====================
async function toggleAuriActivation(nextEnabled) {
  const d = _initAuriDraft(false);
  const effectiveKey = (d.auri_new_key_input || d.auri_api_key || '').trim();
  if (nextEnabled && !effectiveKey) {
    return showToast('Add and save a valid Gemini API Key before activating AURI.', 'err');
  }
  d.auri_enabled = nextEnabled;
  if (!nextEnabled && _auriSessionActive) {
    stopAuriVoiceSession();
  }
  await saveAuriConfiguration();
}

// ==================== SAVE AURI CONFIGURATION ====================
async function saveAuriConfiguration() {
  if (_auriSaving || !state.isSuperAdmin) return;
  const d = _initAuriDraft(false);
  const finalKey = (d.auri_new_key_input || d.auri_api_key || '').trim();

  if (d.auri_enabled && !finalKey) {
    return showToast('Gemini API Key is required to keep AURI active.', 'err');
  }

  _auriSaving = true;
  renderPage();

  const payload = {
    id: 1,
    auri_enabled: Boolean(d.auri_enabled),
    auri_api_key: finalKey,
    auri_model: d.auri_model || 'gemini-2.5-flash-native-audio-preview-12-2025',
    auri_voice: d.auri_voice || 'Aoede',
    auri_assistant_name: (d.auri_assistant_name || 'AURI AI').trim(),
    auri_owner_name: (d.auri_owner_name || 'Kiran').trim(),
    auri_page_access: d.auri_page_access || 'all_pages',
    auri_mask_pii: Boolean(d.auri_mask_pii),
    auri_voice_actions_enabled: Boolean(d.auri_voice_actions_enabled),
    auri_voice_speed: Number(d.auri_voice_speed) || 1.0,
    auri_shortcut_enabled: Boolean(d.auri_shortcut_enabled),
  };

  try {
    const { error } = await sb.from('app_settings').upsert(payload, { onConflict: 'id' });
    if (error) throw error;

    state.settings = { ...(state.settings || {}), ...payload };
    d.auri_api_key = finalKey;
    d.auri_new_key_input = '';
    showToast(payload.auri_enabled ? 'AURI AI saved & active!' : 'AURI AI settings saved.');
    logActivity('settings', `Updated AURI AI config (${payload.auri_enabled ? 'Active' : 'Inactive'})`, 'AURI AI');
    renderPage();
  } catch (err) {
    showToast(err.message || 'Failed to save AURI settings. Run the AURI SQL first.', 'err');
  } finally {
    _auriSaving = false;
    renderPage();
  }
}

// ==================== TEST VOICE PREVIEW ====================
function testAuriVoicePreview() {
  const d = _initAuriDraft(false);
  const owner = (d.auri_owner_name || 'Kiran').trim();
  const pendingDeps = (state.deposits || []).filter((x) => String(x.status || '').toLowerCase() === 'pending').length;
  const pendingWds = (state.withdrawals || []).filter((x) => String(x.status || '').toLowerCase() === 'pending').length;
  const openTickets = (state.supportTickets || []).filter((x) => ['open', 'in_progress', 'waiting_user'].includes(String(x.status || '').toLowerCase())).length;

  const botName = (d.auri_assistant_name || 'AURI').trim();
  const sampleText = `Hello ${owner}! I am ${botName}, your ScrimZone assistant using the ${d.auri_voice} voice profile. Right now you have ${pendingDeps} pending deposits, ${pendingWds} pending withdrawals, and ${openTickets} active support tickets.`;
  _auriSpeakText(sampleText, d.auri_voice, d.auri_voice_speed);
  showToast(`Playing AURI (${d.auri_voice}) voice preview...`);
}

function _auriSpeakText(text, voicePref = 'Aoede', rate = 1.0, onDoneCallback = null) {
  if (!('speechSynthesis' in window)) {
    if (typeof onDoneCallback === 'function') onDoneCallback();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices() || [];
    const wantMale = ['Charon', 'Fenrir'].includes(voicePref);
    const matched = voices.find((v) =>
      wantMale
        ? /male|david|mark|daniel|ravi|english/i.test(v.name)
        : /female|zira|aria|jenny|samantha|heera|google uk english female/i.test(v.name)
    ) || voices.find((v) => /en/i.test(v.lang));
    if (matched) utter.voice = matched;
    utter.rate = Math.min(1.4, Math.max(0.75, Number(rate) || 1.0));
    utter.pitch = wantMale ? 0.92 : 1.08;
    utter.onstart = () => { _auriSpeaking = true; _updateAuriPillUi(); };
    utter.onend = () => {
      _auriSpeaking = false;
      _updateAuriPillUi();
      if (typeof onDoneCallback === 'function') onDoneCallback();
    };
    utter.onerror = () => {
      _auriSpeaking = false;
      _updateAuriPillUi();
      if (typeof onDoneCallback === 'function') onDoneCallback();
    };
    window.speechSynthesis.speak(utter);
  } catch {
    if (typeof onDoneCallback === 'function') onDoneCallback();
  }
}

// ==================== TOPBAR LIVE VOICE COPILOT PILL ====================
function renderAuriTopbarPill() {
  const active = _auriSessionActive || _auriAwaitingConfirm;
  const botName = (state.settings?.auri_assistant_name || 'AURI').trim();
  const label = _auriAwaitingConfirm
    ? 'Say Confirm / Cancel'
    : _auriSpeaking
      ? `${botName} Speaking...`
      : _auriListening
        ? 'Listening...'
        : `Ask ${botName}`;

  return `
    <button
      id="auriTopbarPillBtn"
      type="button"
      onclick="toggleAuriVoiceSession()"
      title="Talk to AURI AI (Ctrl+Space)"
      style="
        display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;cursor:pointer;
        font-size:11px;font-weight:800;border:1px solid ${active ? '#8b5cf6' : '#ddd6fe'};
        background:${active ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : '#f5f3ff'};
        color:${active ? '#fff' : '#6d28d9'};
        box-shadow:${active ? '0 4px 12px rgba(124,58,237,0.3)' : 'none'};
      "
    >
      <span style="display:inline-flex;">${SZ_SVG.mic}</span>
      <span>${label}</span>
    </button>
  `;
}

function _updateAuriPillUi() {
  const btn = document.getElementById('auriTopbarPillBtn');
  if (!btn) return;
  const active = _auriSessionActive || _auriAwaitingConfirm;
  const botName = (state.settings?.auri_assistant_name || 'AURI').trim();
  const label = _auriAwaitingConfirm
    ? 'Say Confirm / Cancel'
    : _auriSpeaking
      ? `${botName} Speaking...`
      : _auriListening
        ? 'Listening...'
        : `Ask ${botName}`;
  btn.innerHTML = `<span style="display:inline-flex;">${SZ_SVG.mic}</span><span>${label}</span>`;
  btn.style.background = active ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : '#f5f3ff';
  btn.style.color = active ? '#fff' : '#6d28d9';
}

// ==================== SCOPED LIVE SNAPSHOT BUILDER ====================
function _buildAuriScopedSnapshot() {
  const s = state.settings || {};
  const access = s.auri_page_access || 'all_pages';
  const maskPii = Boolean(s.auri_mask_pii);

  const pendingDeposits = (state.deposits || []).filter((d) => String(d.status || '').toLowerCase() === 'pending');
  const pendingWithdrawals = (state.withdrawals || []).filter((w) => String(w.status || '').toLowerCase() === 'pending');
  const approvedDepositsSum = (state.deposits || [])
    .filter((d) => ['approved', 'completed', 'success'].includes(String(d.status || '').toLowerCase()))
    .reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  const approvedWithdrawalsSum = (state.withdrawals || [])
    .filter((w) => ['approved', 'completed', 'success'].includes(String(w.status || '').toLowerCase()))
    .reduce((acc, w) => acc + (Number(w.amount) || 0), 0);

  const summary = {
    owner_name: s.auri_owner_name || 'Kiran',
    current_open_tab: state.activePage,
    access_scope: access,
    kpis: {
      total_registered_users: (state.profiles || []).length,
      banned_users: (state.profiles || []).filter((p) => p.is_banned).length,
      pending_deposits_count: pendingDeposits.length,
      pending_deposits_amount_inr: pendingDeposits.reduce((a, b) => a + (Number(b.amount) || 0), 0),
      pending_withdrawals_count: pendingWithdrawals.length,
      pending_withdrawals_amount_inr: pendingWithdrawals.reduce((a, b) => a + (Number(b.amount) || 0), 0),
      total_approved_deposits_inr: approvedDepositsSum,
      total_approved_withdrawals_inr: approvedWithdrawalsSum,
    },
  };

  if (access === 'dashboard_only') return summary;

  if (access === 'all_pages' || access === 'finance_only') {
    summary.pending_deposits_list = pendingDeposits.slice(0, 6).map((d) => {
      const p = getProfileById(d.user_id);
      return {
        num: getAutoId(d, state.deposits),
        player: p?.full_name || 'Player',
        email: maskPii ? '[hidden]' : (p?.email || ''),
        amount: d.amount,
      };
    });
    summary.pending_withdrawals_list = pendingWithdrawals.slice(0, 6).map((w) => {
      const p = getProfileById(w.user_id);
      return {
        num: getAutoId(w, state.withdrawals),
        player: p?.full_name || 'Player',
        email: maskPii ? '[hidden]' : (p?.email || ''),
        amount: w.amount,
      };
    });
  }

  if (access === 'all_pages' || access === 'tournaments_support') {
    const liveTours = (state.tournaments || []).filter((t) => ['upcoming', 'live', 'ongoing'].includes(String(t.status || '').toLowerCase()));
    const openTickets = (state.supportTickets || []).filter((t) => ['open', 'in_progress', 'waiting_user'].includes(String(t.status || '').toLowerCase()));
    summary.tournaments = liveTours.slice(0, 6).map((t) => ({
      num: getAutoId(t, state.tournaments),
      title: t.title,
      status: t.status,
      slots: `${t.joined_count || 0}/${t.max_slots || 0}`,
    }));
    summary.open_tickets = openTickets.slice(0, 5).map((t) => ({
      num: t.display_id || '',
      subject: t.subject,
      status: t.status,
    }));
  }

  return summary;
}

// ==================== HANDS-FREE VOICE CONFIRMATION ENGINE ====================
function _triggerAuriVoiceConfirmation(actionPlan) {
  const s = state.settings || {};
  _auriPendingAction = actionPlan;
  _auriAwaitingConfirm = true;
  _updateAuriPillUi();

  clearTimeout(_auriConfirmTimeout);
  _auriConfirmTimeout = setTimeout(() => {
    if (_auriAwaitingConfirm) {
      cancelAuriPendingAction(true);
    }
  }, 18000);

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;display:flex;align-items:center;justify-content:center;">${SZ_SVG.mic}</div>
        <div>
          <div style="font-size:14px;font-weight:900;color:#1e1b4b;">AURI Voice Action Confirmation</div>
          <div style="font-size:10.5px;color:#7c3aed;font-weight:700;">🎙️ Say "Confirm" / "Yes" to execute or "Cancel" / "No"</div>
        </div>
      </div>
      <button type="button" onclick="cancelAuriPendingAction(false)" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="padding:13px 15px;border-radius:12px;background:#faf8ff;border:1.5px solid #ddd6fe;">
        <div style="font-size:10px;font-weight:900;color:#7c3aed;letter-spacing:0.5px;">${esc(actionPlan.badge)}</div>
        <div style="font-size:15px;font-weight:900;color:#1e1b4b;margin-top:4px;">${esc(actionPlan.title)}</div>
        <div style="font-size:12px;color:#475569;font-weight:600;margin-top:4px;">${esc(actionPlan.detail)}</div>
      </div>

      <div id="auriConfirmListenBanner" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 12px;border-radius:9px;background:#f3e8ff;color:#6d28d9;font-size:11.5px;font-weight:800;">
        <span>🔊 Asking aloud... mic will open automatically for your voice reply</span>
      </div>

      <div style="display:flex;gap:9px;justify-content:flex-end;">
        <button type="button" onclick="cancelAuriPendingAction(false)" style="padding:9px 16px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:12px;font-weight:800;cursor:pointer;">
          ✕ Cancel
        </button>
        <button id="auriConfirmExecBtn" type="button" onclick="executeAuriPendingAction()" class="btn-purple btn-sm" style="padding:9px 18px;background:linear-gradient(135deg,#10b981,#059669);box-shadow:0 4px 12px rgba(16,185,129,0.28);">
          ✓ Confirm &amp; Execute
        </button>
      </div>
    </div>
  `);

  // Speak confirmation question, then automatically start listening for "Confirm" or "Cancel"
  _auriSpeakText(actionPlan.spokenPrompt, s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0, () => {
    if (!_auriAwaitingConfirm) return;
    const banner = document.getElementById('auriConfirmListenBanner');
    if (banner) {
      banner.style.background = '#dcfce7';
      banner.style.color = '#15803d';
      banner.innerHTML = '<span>🎙️ Listening now — Say "Confirm" or "Cancel"...</span>';
    }
    _listenForVoiceConfirmationReply();
  });
}

function _listenForVoiceConfirmationReply() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec || !_auriAwaitingConfirm) return;

  try {
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    _auriRecognition = rec;
    _auriListening = true;
    _updateAuriPillUi();

    rec.onresult = async (event) => {
      const reply = (event?.results?.[0]?.[0]?.transcript || '').toLowerCase().trim();
      _auriListening = false;
      _updateAuriPillUi();
      if (!_auriAwaitingConfirm) return;

      if (/\b(confirm|yes|yeah|yep|approve|do it|execute|ok|okay|sure|ho|kar|kara)\b/.test(reply)) {
        await executeAuriPendingAction();
      } else if (/\b(cancel|no|nope|stop|abort|reject|nako|rahude)\b/.test(reply)) {
        cancelAuriPendingAction(false);
      } else {
        const banner = document.getElementById('auriConfirmListenBanner');
        if (banner) banner.innerHTML = `<span>Heard "${esc(reply)}" — say "Confirm" or "Cancel"</span>`;
      }
    };

    rec.onerror = () => {
      _auriListening = false;
      _updateAuriPillUi();
    };

    rec.onend = () => {
      _auriListening = false;
      _updateAuriPillUi();
    };

    rec.start();
  } catch {}
}

function cancelAuriPendingAction(timedOut = false) {
  const s = state.settings || {};
  clearTimeout(_auriConfirmTimeout);
  _auriAwaitingConfirm = false;
  _auriPendingAction = null;
  _auriSessionActive = false;
  _auriListening = false;
  if (_auriRecognition) {
    try { _auriRecognition.stop(); } catch {}
    _auriRecognition = null;
  }
  _updateAuriPillUi();
  closeModal();
  _auriSpeakText(
    timedOut ? 'Confirmation timed out. Action cancelled.' : 'Action cancelled.',
    s.auri_voice || 'Aoede',
    s.auri_voice_speed || 1.0
  );
  showToast('Voice action cancelled.');
}

async function executeAuriPendingAction() {
  const plan = _auriPendingAction;
  const s = state.settings || {};
  clearTimeout(_auriConfirmTimeout);
  _auriAwaitingConfirm = false;
  _auriPendingAction = null;
  _auriSessionActive = false;
  _auriListening = false;
  if (_auriRecognition) {
    try { _auriRecognition.stop(); } catch {}
    _auriRecognition = null;
  }
  _updateAuriPillUi();

  const btn = document.getElementById('auriConfirmExecBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Executing...'; }

  if (!plan || typeof plan.run !== 'function') {
    closeModal();
    return;
  }

  try {
    const doneMsg = await plan.run();
    closeModal();
    showToast(doneMsg);
    _auriSpeakText(doneMsg, s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
    await syncAllData(false);
  } catch (err) {
    closeModal();
    const errMsg = err?.message || 'Action failed.';
    showToast(errMsg, 'err');
    _auriSpeakText(`Sorry, action failed. ${errMsg}`, s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
  }
}

// ==================== VOICE INTENT PARSER (ACTIONS + NAVIGATION) ====================
function _tryParseAuriVoiceCommand(qLow) {
  const s = state.settings || {};
  const actionsAllowed = s.auri_voice_actions_enabled !== false;

  // 1. Page Navigation Commands (Always allowed)
  const navKeywords = [
    { keys: ['dashboard'], id: 'dashboard', label: 'Dashboard' },
    { keys: ['banners'], id: 'banners', label: 'Banners' },
    { keys: ['game cards'], id: 'game-cards', label: 'Game Cards' },
    { keys: ['game modes'], id: 'game-modes', label: 'Game Modes' },
    { keys: ['rewards'], id: 'rewards', label: 'Rewards' },
    { keys: ['tournament management'], id: 'tournament-mgmt', label: 'Tournament Management' },
    { keys: ['tournaments', 'matches'], id: 'tournaments', label: 'Tournaments' },
    { keys: ['leaderboard'], id: 'leaderboard', label: 'Leaderboard' },
    { keys: ['users', 'players'], id: 'users', label: 'Users' },
    { keys: ['community'], id: 'community', label: 'Live Community' },
    { keys: ['notifications'], id: 'notifications', label: 'Notifications' },
    { keys: ['deposits'], id: 'deposits', label: 'Deposits' },
    { keys: ['withdrawals', 'payouts'], id: 'withdrawals', label: 'Withdrawals' },
    { keys: ['transactions', 'finance'], id: 'transactions', label: 'Transactions' },
    { keys: ['support', 'tickets'], id: 'support', label: 'Support Tickets' },
    { keys: ['app settings', 'settings'], id: 'settings', label: 'App Settings' },
    { keys: ['staff control'], id: 'staff-control', label: 'Staff Control' },
    { keys: ['staff activity'], id: 'staff-activity', label: 'Staff Activity' },
  ];

  for (const item of navKeywords) {
    if (item.keys.some((k) => qLow.includes(`open ${k}`) || qLow.includes(`go to ${k}`) || qLow.includes(`show ${k}`))) {
      navigate(item.id);
      _auriSpeakText(`Opening ${item.label}.`, s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
      return true;
    }
  }

  if (!actionsAllowed) return false;

  // 2. Approve / Reject Deposit #N
  if (qLow.includes('deposit') && (qLow.includes('approve') || qLow.includes('accept') || qLow.includes('reject'))) {
    const isApprove = qLow.includes('approve') || qLow.includes('accept');
    const m = qLow.match(/(\d+)/);
    const pendingDeps = (state.deposits || []).filter((d) => String(d.status || '').toLowerCase() === 'pending');
    const targetDep = m
      ? pendingDeps.find((d) => getAutoId(d, state.deposits) === parseInt(m[1], 10)) || pendingDeps[parseInt(m[1], 10) - 1]
      : pendingDeps[0];

    if (!targetDep) {
      _auriSpeakText('No matching pending deposit request was found.', s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
      return true;
    }

    const prof = getProfileById(targetDep.user_id);
    const uname = prof?.full_name || prof?.email || 'Player';
    const numId = getAutoId(targetDep, state.deposits);

    navigate('deposits');
    _triggerAuriVoiceConfirmation({
      badge: isApprove ? 'APPROVE DEPOSIT REQUEST' : 'REJECT DEPOSIT REQUEST',
      title: `${isApprove ? 'Approve' : 'Reject'} Deposit #${numId} — ₹${targetDep.amount}`,
      detail: `Player: ${uname} • UTR: ${targetDep.utr || '—'}`,
      spokenPrompt: `${isApprove ? 'Approve' : 'Reject'} deposit number ${numId} of ${targetDep.amount} rupees for ${uname}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('admin_review_deposit_v2', {
          p_deposit_id: targetDep.id,
          p_action: isApprove ? 'approve' : 'reject',
          p_note: isApprove ? 'Approved via AURI Voice' : 'Rejected via AURI Voice',
        });
        if (error) throw error;
        logActivity('deposit', `AURI Voice ${isApprove ? 'approved' : 'rejected'} deposit #${numId} (₹${targetDep.amount})`, 'Deposits');
        return `Deposit number ${numId} of ${targetDep.amount} rupees ${isApprove ? 'approved' : 'rejected'}.`;
      },
    });
    return true;
  }

  // 3. Approve / Reject Withdrawal #N
  if ((qLow.includes('withdrawal') || qLow.includes('payout')) && (qLow.includes('approve') || qLow.includes('accept') || qLow.includes('reject'))) {
    const isApprove = qLow.includes('approve') || qLow.includes('accept');
    const m = qLow.match(/(\d+)/);
    const pendingWds = (state.withdrawals || []).filter((w) => String(w.status || '').toLowerCase() === 'pending');
    const targetWd = m
      ? pendingWds.find((w) => getAutoId(w, state.withdrawals) === parseInt(m[1], 10)) || pendingWds[parseInt(m[1], 10) - 1]
      : pendingWds[0];

    if (!targetWd) {
      _auriSpeakText('No matching pending withdrawal request was found.', s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
      return true;
    }

    const prof = getProfileById(targetWd.user_id);
    const uname = prof?.full_name || prof?.email || 'Player';
    const numId = getAutoId(targetWd, state.withdrawals);

    navigate('withdrawals');
    _triggerAuriVoiceConfirmation({
      badge: isApprove ? 'APPROVE WITHDRAWAL PAYOUT' : 'REJECT & REFUND WITHDRAWAL',
      title: `${isApprove ? 'Approve' : 'Reject'} Withdrawal #${numId} — ₹${targetWd.amount}`,
      detail: `Player: ${uname}${isApprove ? '' : ' • Amount will be refunded to Winning Coins'}`,
      spokenPrompt: `${isApprove ? 'Approve' : 'Reject and refund'} withdrawal number ${numId} of ${targetWd.amount} rupees for ${uname}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('admin_review_withdrawal', {
          p_withdrawal_id: targetWd.id,
          p_action: isApprove ? 'approve' : 'reject',
          p_note: isApprove ? 'Approved via AURI Voice' : 'Rejected via AURI Voice',
          p_refund_wallet: true,
        });
        if (error) throw error;
        logActivity('withdrawal', `AURI Voice ${isApprove ? 'approved' : 'rejected'} withdrawal #${numId} (₹${targetWd.amount})`, 'Withdrawals');
        return `Withdrawal number ${numId} of ${targetWd.amount} rupees ${isApprove ? 'approved' : 'rejected and refunded'}.`;
      },
    });
    return true;
  }

  // 4. Cancel Tournament #N
  if (qLow.includes('cancel') && (qLow.includes('tournament') || qLow.includes('match'))) {
    const m = qLow.match(/(\d+)/);
    const activeTours = (state.tournaments || []).filter((t) => ['upcoming', 'live', 'ongoing'].includes(String(t.status || '').toLowerCase()));
    const targetTour = m
      ? activeTours.find((t) => getAutoId(t, state.tournaments) === parseInt(m[1], 10)) || activeTours[parseInt(m[1], 10) - 1]
      : null;

    if (!targetTour) {
      navigate('tournaments');
      _auriSpeakText('Please specify the tournament number, for example say Cancel tournament 1.', s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
      return true;
    }

    const numId = getAutoId(targetTour, state.tournaments);
    navigate('tournaments');
    _triggerAuriVoiceConfirmation({
      badge: 'CANCEL TOURNAMENT & AUTO-REFUND',
      title: `Cancel Tournament #${numId} — ${targetTour.title}`,
      detail: `All joined players (${targetTour.joined_count || 0}) will receive an automatic entry fee refund.`,
      spokenPrompt: `Cancel tournament number ${numId}, ${targetTour.title}, and refund all joined players? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('cancel_tournament_custom', {
          p_tournament_id: targetTour.id,
          p_reason: 'Cancelled via AURI Voice Control',
        });
        if (error) throw error;
        logActivity('tournament', `AURI Voice cancelled tournament #${numId} (${targetTour.title})`, 'Tournaments');
        return `Tournament ${targetTour.title} cancelled and entry fees refunded.`;
      },
    });
    return true;
  }

  // 5. Ban / Unban User by Name
  if ((qLow.includes('ban ') || qLow.includes('unban ')) && (qLow.includes('user ') || qLow.includes('player '))) {
    const isUnban = qLow.includes('unban ');
    const nameMatch = qLow.match(/(?:user|player)\s+([a-z0-9@._ -]+)/);
    const queryName = (nameMatch?.[1] || '').trim();
    const targetUser = queryName
      ? (state.profiles || []).find((p) =>
          (p.full_name || '').toLowerCase().includes(queryName) ||
          (p.username || '').toLowerCase().includes(queryName) ||
          (p.email || '').toLowerCase().includes(queryName)
        )
      : null;

    if (!targetUser) {
      navigate('users');
      _auriSpeakText(`I could not find a player matching ${queryName || 'that name'}.`, s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
      return true;
    }

    const uname = targetUser.full_name || targetUser.email || 'Player';
    navigate('users');
    _triggerAuriVoiceConfirmation({
      badge: isUnban ? 'UNBAN PLAYER ACCOUNT' : 'BAN PLAYER ACCOUNT',
      title: `${isUnban ? 'Unban' : 'Ban'} Player — ${uname}`,
      detail: `Email: ${targetUser.email || '—'}`,
      spokenPrompt: `${isUnban ? 'Unban' : 'Ban'} player ${uname}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('admin_set_user_ban', {
          p_user_id: targetUser.id,
          p_ban: !isUnban,
          p_reason: isUnban ? 'Unbanned via AURI Voice' : 'Banned via AURI Voice',
        });
        if (error) throw error;
        logActivity('user', `AURI Voice ${isUnban ? 'unbanned' : 'banned'} ${uname}`, 'Users');
        return `Player ${uname} has been ${isUnban ? 'unbanned' : 'banned'}.`;
      },
    });
    return true;
  }

  return false;
}

// ==================== VOICE SESSION START / STOP ====================
function toggleAuriVoiceSession() {
  if (_auriAwaitingConfirm) {
    cancelAuriPendingAction(false);
    return;
  }
  if (_auriSessionActive) {
    stopAuriVoiceSession();
  } else {
    startAuriVoiceSession();
  }
}

function stopAuriVoiceSession() {
  _auriSessionActive = false;
  _auriListening = false;
  _auriSpeaking = false;
  if (_auriRecognition) {
    try { _auriRecognition.stop(); } catch {}
    _auriRecognition = null;
  }
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  _updateAuriPillUi();
}

async function startAuriVoiceSession() {
  const s = state.settings || {};
  if (!state.isSuperAdmin || !s.auri_enabled || !s.auri_api_key) {
    return showToast('Activate AURI AI with a valid Gemini API key first.', 'err');
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    const q = prompt(`Ask AURI (${s.auri_owner_name || 'Admin'}):`);
    if (q && q.trim()) await _handleAuriSpokenInput(q.trim());
    return;
  }

  _auriSessionActive = true;
  _auriListening = true;
  _updateAuriPillUi();

  const rec = new SpeechRec();
  rec.lang = 'en-IN';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  _auriRecognition = rec;

  rec.onstart = () => {
    _auriListening = true;
    _updateAuriPillUi();
  };

  rec.onresult = async (event) => {
    const transcript = event?.results?.[0]?.[0]?.transcript || '';
    _auriListening = false;
    _updateAuriPillUi();
    if (transcript.trim()) {
      await _handleAuriSpokenInput(transcript.trim());
    }
  };

  rec.onerror = (e) => {
    _auriListening = false;
    _auriSessionActive = false;
    _updateAuriPillUi();
    if (e?.error !== 'aborted') {
      showToast(`Mic error: ${e?.error || 'Check microphone permission'}`, 'err');
    }
  };

  rec.onend = () => {
    _auriListening = false;
    if (!_auriSpeaking && !_auriAwaitingConfirm) _auriSessionActive = false;
    _updateAuriPillUi();
  };

  try {
    rec.start();
  } catch {
    stopAuriVoiceSession();
  }
}

async function _handleAuriSpokenInput(userQuestion) {
  const qLow = userQuestion.toLowerCase().trim();

  // First check if user spoke an Action or Navigation command
  const handledAsCommand = _tryParseAuriVoiceCommand(qLow);
  if (handledAsCommand) {
    _auriSessionActive = false;
    _updateAuriPillUi();
    return;
  }

  // Otherwise answer using Gemini AI with scoped live snapshot
  const s = state.settings || {};
  const apiKey = (s.auri_api_key || '').trim();
  if (!apiKey) return;

  const owner = s.auri_owner_name || 'Kiran';
  const snapshot = _buildAuriScopedSnapshot();

  const sysPrompt =
    `You are ${(s.auri_assistant_name || 'AURI').trim()}, a warm, concise voice assistant for ${owner}, the Super Admin of ScrimZone. ` +
    `Answer in 1 to 3 short spoken sentences using the exact live numbers in the snapshot below. Never use markdown or bullet points.\n\n` +
    `LIVE ADMIN SNAPSHOT:\n${JSON.stringify(snapshot)}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${sysPrompt}\n\nAdmin says: ${userQuestion}` }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 160 },
        }),
      }
    );
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'I could not read that right now.';
    _auriSpeakText(reply, s.auri_voice || 'Aoede', s.auri_voice_speed || 1.0);
  } catch (err) {
    showToast(`AURI error: ${err.message}`, 'err');
  } finally {
    _auriSessionActive = false;
    _updateAuriPillUi();
  }
}

// Global Ctrl + Space shortcut when AURI is active
if (!window._auriShortcutBound) {
  window._auriShortcutBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.code === 'Space') {
      const s = state?.settings || {};
      if (state?.isSuperAdmin && s.auri_enabled && s.auri_shortcut_enabled !== false) {
        e.preventDefault();
        toggleAuriVoiceSession();
      }
    }
  });
}
