// ============================================================================
// SCRIMZONE ADMIN MODULE — AI VOICE ASSISTANT (GEMINI FUNCTION CALLING +
// HANDS-FREE VOICE CONFIRMATION ENGINE) — v4.6 SCHEMA-SYNCED
// True Full Control:
//  - Understands natural voice in English, Marathi, or Hinglish
//  - Uses Gemini Native Function Calling (tools)
//  - Every write/create/edit/delete action opens a visual Confirmation Popup,
//    asks aloud, and listens hands-free for "Confirm" / "Yes" / "Ho" or "Cancel".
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
let _auriThinking = false;
let _auriHistory = [];
let _auriSilenceTimer = null;
let _auriTranscriptBuffer = '';
let _auriLiveTranscript = '';
let _auriLastReply = '';

function _maskGeminiKey(k) {
  const s = String(k || '').trim();
  if (!s) return '';
  if (s.length <= 8) return s.slice(0, 2) + '••••••';
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

let _auriHydratedFromDb = false;

function _getBackupAuriKey() {
  try { return (localStorage.getItem('sz_auri_api_key') || '').trim(); } catch { return ''; }
}
function _setBackupAuriKey(k) {
  try {
    if (k && k.trim()) localStorage.setItem('sz_auri_api_key', k.trim());
    else localStorage.removeItem('sz_auri_api_key');
  } catch {}
}

function _initAuriDraft(forceReset = false) {
  const s = state.settings || {};
  const dbReady = Boolean(s && (s.id || s.auri_api_key || s.brand_name));
  const resolvedKey = (s.auri_api_key || _getBackupAuriKey() || '').trim();
  if (resolvedKey && !s.auri_api_key) {
    state.settings = { ...(state.settings || {}), auri_api_key: resolvedKey };
  }

  if (!_auriDraft || forceReset || (dbReady && !_auriHydratedFromDb)) {
    if (dbReady) _auriHydratedFromDb = true;
    _auriDraft = {
      auri_enabled: Boolean(s.auri_enabled),
      auri_assistant_name: s.auri_assistant_name || 'Ai',
      auri_api_key: resolvedKey,
      auri_new_key_input: _auriDraft?.auri_new_key_input || '',
      auri_model: (s.auri_model && !/native-audio|1\.5|3\.8|3\.0|live/i.test(s.auri_model)) ? s.auri_model : 'gemini-2.5-flash',
      auri_voice: s.auri_voice || 'Charon',
      auri_owner_name: s.auri_owner_name || state.profile?.full_name || 'Admin',
      auri_page_access: s.auri_page_access || 'all_pages',
      auri_mask_pii: Boolean(s.auri_mask_pii),
      auri_voice_actions_enabled: s.auri_voice_actions_enabled !== false,
      auri_voice_speed: Number(s.auri_voice_speed || 1.0),
      auri_shortcut_enabled: s.auri_shortcut_enabled !== false,
    };
  } else if (!_auriDraft.auri_api_key && resolvedKey) {
    _auriDraft.auri_api_key = resolvedKey;
  }
  return _auriDraft;
}

// ==================== MAIN AI VOICE ASSISTANT CONFIGURATION PAGE ====================
function renderAuriAiPage(el) {
  if (!state.isSuperAdmin) {
    el.innerHTML = `<div class="panel-card" style="text-align:center;padding:40px;color:#dc2626;font-weight:800;">Super Admin access required for AI Voice Assistant.</div>`;
    return;
  }

  const d = _initAuriDraft(false);
  const botName = (d.auri_assistant_name || 'Ai').trim();

  document.getElementById('topIcon').innerHTML = SZ_SVG.mic;
  document.getElementById('topTitle').textContent = botName.toUpperCase();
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
          ">${d.auri_enabled ? `● ${esc(botName.toUpperCase())} ACTIVE` : `○ ${esc(botName.toUpperCase())} INACTIVE`}</span>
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
            type="text"
            name="gemini_api_key_no_autofill"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            class="input-field"
            style="-webkit-text-security:disc;font-family:monospace;"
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
              ✕ Deactivate ${esc(botName)}
            </button>
          ` : `
            <button
              type="button"
              class="btn-purple btn-sm"
              style="padding:9px 16px;background:linear-gradient(135deg,#10b981,#059669);box-shadow:0 4px 10px rgba(16,185,129,0.24);display:inline-flex;align-items:center;gap:7px;"
              onclick="toggleAuriActivation(true)"
            >
              ✓ Activate ${esc(botName)}
            </button>
          `}
        </div>
      </div>

      <!-- ==================== CARD 2: VOICE, PAGE ACCESS & CONTROL ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.sliders}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Voice, Page Access &amp; Control</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">How ${esc(botName)} speaks, what it sees, and hands-free voice confirmation</div>
          </div>
        </div>

        <div class="form-grid-2" style="margin-bottom:13px;">
          <div>
            <label class="field-label">GEMINI MODEL</label>
            <select class="select-field" onchange="_auriDraft.auri_model=this.value">
              <option value="gemini-2.5-flash" ${d.auri_model === 'gemini-2.5-flash' ? 'selected' : ''}>gemini-2.5-flash (recommended • fast &amp; accurate)</option>
              <option value="gemini-2.5-flash-lite" ${d.auri_model === 'gemini-2.5-flash-lite' ? 'selected' : ''}>gemini-2.5-flash-lite (ultra-fast fallback)</option>
              <option value="gemini-2.0-flash" ${d.auri_model === 'gemini-2.0-flash' ? 'selected' : ''}>gemini-2.0-flash (stable fallback)</option>
            </select>
          </div>

          <div>
            <label class="field-label">ASSISTANT VOICE</label>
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
              placeholder="e.g. ScrimZone AI, Jarvis, AI"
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
            <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:4px;">Controls which modules the assistant can read</div>
          </div>
        </div>

        <!-- Safe Voice Full Control Box -->
        <div style="padding:12px 14px;border-radius:11px;border:1px solid ${d.auri_voice_actions_enabled ? '#ddd6fe' : '#eef0f6'};background:${d.auri_voice_actions_enabled ? '#faf8ff' : '#fafbff'};margin-bottom:13px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div>
              <div style="display:flex;align-items:center;gap:7px;">
                <span style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Safe Voice Full Control (AI Function Calling + Hands-Free Confirmation)</span>
                <span style="font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;background:${d.auri_voice_actions_enabled ? '#dcfce7' : '#f1f5f9'};color:${d.auri_voice_actions_enabled ? '#15803d' : '#64748b'};">
                  ${d.auri_voice_actions_enabled ? 'ENABLED' : 'READ-ONLY'}
                </span>
              </div>
              <div style="font-size:10.5px;color:#64748b;font-weight:600;margin-top:3px;line-height:1.45;">
                Speak naturally in English, Marathi, or Hinglish:<br/>
                • <em>"Create a BGMI Solo tournament tonight at 9 PM with 20 rupees entry and 500 prize pool"</em><br/>
                • <em>"Send notification Match room ID and password updated"</em> • <em>"Update room ID 12345 password 999 for match 1"</em><br/>
                • <em>"Open transactions and find 1000 entry"</em> • <em>"Approve deposit 1"</em> • <em>"Add 50 bonus coins to Rahul"</em> • <em>"Cancel tournament 1"</em>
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

// ==================== ACTIVATE / DEACTIVATE ====================
async function toggleAuriActivation(nextEnabled) {
  const d = _initAuriDraft(false);
  const effectiveKey = (d.auri_new_key_input || d.auri_api_key || '').trim();
  if (nextEnabled && !effectiveKey) {
    return showToast('Add and save a valid Gemini API Key before activating.', 'err');
  }
  d.auri_enabled = nextEnabled;
  if (!nextEnabled && _auriSessionActive) {
    stopAuriVoiceSession();
  }
  await saveAuriConfiguration();
}

// ==================== SAVE CONFIGURATION ====================
async function saveAuriConfiguration() {
  if (_auriSaving || !state.isSuperAdmin) return;
  const d = _initAuriDraft(false);
  const finalKey = (d.auri_new_key_input || d.auri_api_key || '').trim();

  if (d.auri_enabled && !finalKey) {
    return showToast('Gemini API Key is required to keep assistant active.', 'err');
  }

  _auriSaving = true;
  renderPage();

  const payload = {
    id: 1,
    auri_enabled: Boolean(d.auri_enabled),
    auri_assistant_name: (d.auri_assistant_name || 'Ai').trim(),
    auri_api_key: '', // Never store API keys in public app_settings
    auri_model: d.auri_model || 'gemini-2.5-flash',
    auri_voice: d.auri_voice || 'Charon',
    auri_owner_name: (d.auri_owner_name || 'Admin').trim(),
    auri_page_access: d.auri_page_access || 'all_pages',
    auri_mask_pii: Boolean(d.auri_mask_pii),
    auri_voice_actions_enabled: Boolean(d.auri_voice_actions_enabled),
    auri_voice_speed: Number(d.auri_voice_speed) || 1.0,
    auri_shortcut_enabled: Boolean(d.auri_shortcut_enabled),
  };

  try {
    const secRes = await sb.from('app_secrets').upsert({ id: 1, auri_api_key: finalKey, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (secRes.error) {
      throw new Error('Could not save Gemini API key securely to app_secrets. Run scrimzone-v4.0-pro-security-and-referrals.sql in Supabase first.');
    }

    const { error } = await sb.from('app_settings').upsert(payload, { onConflict: 'id' });
    if (error) throw error;

    _setBackupAuriKey(finalKey);
    state.secrets = { ...(state.secrets || {}), auri_api_key: finalKey };
    state.settings = { ...(state.settings || {}), ...payload, auri_api_key: finalKey };
    d.auri_api_key = finalKey;
    d.auri_new_key_input = '';
    showToast(payload.auri_enabled ? `${payload.auri_assistant_name} saved & active!` : 'Assistant settings saved.');
    logActivity('settings', `Updated Voice Assistant config (${payload.auri_enabled ? 'Active' : 'Inactive'})`, 'Voice Assistant');
    renderPage();
  } catch (err) {
    showToast(err.message || 'Failed to save settings. Run the SQL first.', 'err');
  } finally {
    _auriSaving = false;
    renderPage();
  }
}

// ==================== TEST VOICE PREVIEW ====================
function testAuriVoicePreview() {
  const d = _initAuriDraft(false);
  const botName = (d.auri_assistant_name || 'Ai').trim();
  const owner = (d.auri_owner_name || 'Admin').trim();
  const pendingDeps = (state.deposits || []).filter((x) => String(x.status || '').toLowerCase() === 'pending').length;
  const pendingWds = (state.withdrawals || []).filter((x) => String(x.status || '').toLowerCase() === 'pending').length;
  const openTickets = (state.supportTickets || []).filter((x) => ['open', 'in_progress', 'waiting_user'].includes(String(x.status || '').toLowerCase())).length;

  const sampleText = `Hello ${owner}! I am ${botName}, your ScrimZone assistant using the ${d.auri_voice} voice profile. Right now you have ${pendingDeps} pending deposits, ${pendingWds} pending withdrawals, and ${openTickets} active support tickets.`;
  _auriSpeakText(sampleText, d.auri_voice, d.auri_voice_speed);
  showToast(`Playing ${botName} (${d.auri_voice}) voice preview...`);
}

function _auriSpeakText(text, voicePref = 'Charon', rate = 1.0, onDoneCallback = null) {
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
    utter.onstart = () => { _auriSpeaking = true; _updateAuriPillUi(); _renderAuriFloatingHud(); };
    utter.onend = () => {
      _auriSpeaking = false;
      _updateAuriPillUi();
      _renderAuriFloatingHud();
      if (typeof onDoneCallback === 'function') onDoneCallback();
    };
    utter.onerror = () => {
      _auriSpeaking = false;
      _updateAuriPillUi();
      _renderAuriFloatingHud();
      if (typeof onDoneCallback === 'function') onDoneCallback();
    };
    window.speechSynthesis.speak(utter);
  } catch {
    if (typeof onDoneCallback === 'function') onDoneCallback();
  }
}

// ==================== TOPBAR LIVE VOICE COPILOT PILL ====================
function renderAuriTopbarPill() {
  const botName = (state.settings?.auri_assistant_name || 'Ai').trim();
  const active = _auriSessionActive || _auriAwaitingConfirm;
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
      title="Talk to ${esc(botName)} (Ctrl+Space)"
      style="
        display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;cursor:pointer;
        font-size:11px;font-weight:800;border:1px solid ${active ? '#8b5cf6' : '#ddd6fe'};
        background:${active ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : '#f5f3ff'};
        color:${active ? '#fff' : '#6d28d9'};
        box-shadow:${active ? '0 4px 12px rgba(124,58,237,0.3)' : 'none'};
      "
    >
      <span style="display:inline-flex;">${SZ_SVG.mic}</span>
      <span>${esc(label)}</span>
    </button>
  `;
}

function _updateAuriPillUi() {
  const btn = document.getElementById('auriTopbarPillBtn');
  if (!btn) return;
  const botName = (state.settings?.auri_assistant_name || 'Ai').trim();
  const active = _auriSessionActive || _auriAwaitingConfirm;
  const label = _auriAwaitingConfirm
    ? 'Say Confirm / Cancel'
    : _auriSpeaking
      ? `${botName} Speaking...`
      : _auriListening
        ? 'Listening...'
        : `Ask ${botName}`;
  btn.innerHTML = `<span style="display:inline-flex;">${SZ_SVG.mic}</span><span>${esc(label)}</span>`;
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
    owner_name: s.auri_owner_name || 'Admin',
    current_date_iso: new Date().toISOString(),
    current_open_tab: state.activePage,
    access_scope: access,
    available_games: (state.gameCards || []).map((c) => ({
      id: c.id,
      name: c.name,
      game_type: c.game_type,
      engine: isAutomatedGameType(c.game_type) ? 'standalone_ludo' : 'esports_custom_room',
    })),
    available_game_modes: (state.gameModes || []).map((m) => {
      const card = (state.gameCards || []).find((c) => c.id === m.game_card_id);
      return {
        id: m.id,
        name: m.name,
        game: card?.name || card?.game_type || '',
      };
    }),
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
    summary.tournaments = liveTours.slice(0, 8).map((t) => ({
      num: getAutoId(t, state.tournaments),
      title: t.title,
      status: t.status,
      mode: t.mode,
      entry_fee: t.entry_fee,
      prize_pool: t.prize_pool,
      slots: `${t.filled_slots || 0}/${t.total_slots || 0}`,
    }));
    summary.open_tickets = openTickets.slice(0, 5).map((t) => ({
      num: getAutoId(t, state.supportTickets),
      subject: t.subject,
      status: t.status,
    }));
  }

  return summary;
}

// ==================== GEMINI FUNCTION CALLING TOOL DECLARATIONS ====================
const AURI_GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'navigate_page',
        description: 'Open or switch to a specific page/tab in the ScrimZone Admin Panel.',
        parameters: {
          type: 'OBJECT',
          properties: {
            page_id: {
              type: 'STRING',
              enum: [
                'dashboard', 'banners', 'game-cards', 'game-modes', 'rewards',
                'tournaments', 'tournament-mgmt', 'leaderboard', 'users',
                'community', 'notifications', 'deposits', 'withdrawals',
                'transactions', 'support', 'settings', 'auri-ai',
                'staff-control', 'staff-activity', 'security'
              ],
            },
          },
          required: ['page_id'],
        },
      },
      {
        name: 'search_transactions',
        description: 'Open the Transactions page and search/filter ledger entries by amount (e.g. 1000), player name, email, UTR/reference, transaction type, status, or time period.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Search keyword such as amount (e.g. "1000"), player name, email, or reference ID' },
            type: { type: 'STRING', enum: ['all', 'winnings', 'tournament_entry', 'deposit', 'withdrawal', 'refund', 'bonus', 'adjustment'] },
            status: { type: 'STRING', enum: ['all', 'success', 'pending', 'rejected'] },
            period: { type: 'STRING', enum: ['all', 'today', '7d', '30d'] },
          },
        },
      },
      {
        name: 'create_tournament',
        description: 'Create a new tournament / match in ScrimZone.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Tournament title e.g. BGMI Evening Solo Cup' },
            game_mode_name: { type: 'STRING', description: 'Game or mode name e.g. BGMI, Free Fire, Solo, Squad' },
            match_type: { type: 'STRING', enum: ['Solo', 'Duo', 'Squad'], description: 'Team format' },
            map_name: { type: 'STRING', description: 'Map name e.g. Erangel, Bermuda, Livik' },
            entry_fee: { type: 'NUMBER', description: 'Entry fee in INR (0 for free match)' },
            prize_pool: { type: 'NUMBER', description: 'Total prize pool in INR' },
            per_kill: { type: 'NUMBER', description: 'Per kill reward in INR' },
            max_slots: { type: 'NUMBER', description: 'Maximum player/team slots e.g. 48 or 100' },
            match_date: { type: 'STRING', description: 'YYYY-MM-DD date string (default today)' },
            match_time: { type: 'STRING', description: 'HH:MM 24-hour time string e.g. 21:00' },
          },
          required: ['title'],
        },
      },
      {
        name: 'update_tournament_room',
        description: 'Set or update Room ID and Room Password for an existing tournament.',
        parameters: {
          type: 'OBJECT',
          properties: {
            tournament_num: { type: 'NUMBER', description: 'Tournament # number or 1 for latest upcoming match' },
            tournament_title: { type: 'STRING', description: 'Partial title if number not given' },
            room_id: { type: 'STRING', description: 'Custom Room ID' },
            room_password: { type: 'STRING', description: 'Custom Room Password' },
            show_room_password: { type: 'BOOLEAN', description: 'Make password visible to joined players immediately (default true)' },
          },
          required: ['room_id', 'room_password'],
        },
      },
      {
        name: 'cancel_tournament',
        description: 'Cancel an active or upcoming tournament and auto-refund all joined players.',
        parameters: {
          type: 'OBJECT',
          properties: {
            tournament_num: { type: 'NUMBER', description: 'Tournament # number' },
            tournament_title: { type: 'STRING', description: 'Partial title if number not given' },
            reason: { type: 'STRING', description: 'Reason for cancellation' },
          },
        },
      },
      {
        name: 'send_notification',
        description: 'Send a global push/in-app notification alert to all ScrimZone players.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Notification headline' },
            message: { type: 'STRING', description: 'Notification body message' },
            type: { type: 'STRING', enum: ['info', 'match', 'wallet', 'promo'] },
          },
          required: ['title', 'message'],
        },
      },
      {
        name: 'review_deposit',
        description: 'Approve or reject a pending player deposit request.',
        parameters: {
          type: 'OBJECT',
          properties: {
            deposit_num: { type: 'NUMBER', description: 'Deposit # number (defaults to latest pending)' },
            action: { type: 'STRING', enum: ['approve', 'reject'] },
            note: { type: 'STRING', description: 'Optional note or rejection reason' },
          },
          required: ['action'],
        },
      },
      {
        name: 'review_withdrawal',
        description: 'Approve or reject & refund a pending player withdrawal request.',
        parameters: {
          type: 'OBJECT',
          properties: {
            withdrawal_num: { type: 'NUMBER', description: 'Withdrawal # number (defaults to latest pending)' },
            action: { type: 'STRING', enum: ['approve', 'reject'] },
            note: { type: 'STRING', description: 'Optional note or rejection reason' },
          },
          required: ['action'],
        },
      },
      {
        name: 'adjust_user_wallet',
        description: 'Add or deduct coins in a player wallet (deposit, bonus, or winning coins).',
        parameters: {
          type: 'OBJECT',
          properties: {
            user_query: { type: 'STRING', description: 'Player name or email' },
            wallet_type: { type: 'STRING', enum: ['deposited_coins', 'bonus_coins', 'winning_coins'] },
            amount: { type: 'NUMBER', description: 'Positive to add, negative to deduct' },
            reason: { type: 'STRING', description: 'Reason for wallet adjustment' },
          },
          required: ['user_query', 'amount'],
        },
      },
      {
        name: 'set_user_ban',
        description: 'Ban or unban a player account by name or email.',
        parameters: {
          type: 'OBJECT',
          properties: {
            user_query: { type: 'STRING', description: 'Player name or email' },
            ban: { type: 'BOOLEAN', description: 'true to ban, false to unban' },
            reason: { type: 'STRING', description: 'Reason for ban/unban' },
          },
          required: ['user_query', 'ban'],
        },
      },
      {
        name: 'toggle_maintenance_mode',
        description: 'Turn global platform Maintenance Mode ON or OFF.',
        parameters: {
          type: 'OBJECT',
          properties: {
            enabled: { type: 'BOOLEAN', description: 'true to turn Maintenance Mode ON, false for OFF' },
            message: { type: 'STRING', description: 'Optional maintenance message shown to users' },
          },
          required: ['enabled'],
        },
      },
    ],
  },
];

// ==================== HANDS-FREE VOICE CONFIRMATION ENGINE ====================
function _triggerAuriVoiceConfirmation(actionPlan) {
  const s = state.settings || {};
  const botName = (s.auri_assistant_name || 'Ai').trim();
  _auriPendingAction = actionPlan;
  _auriAwaitingConfirm = true;
  _updateAuriPillUi();

  clearTimeout(_auriConfirmTimeout);
  _auriConfirmTimeout = setTimeout(() => {
    if (_auriAwaitingConfirm) {
      cancelAuriPendingAction(true);
    }
  }, 20000);

  openCustomModal(`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f1f5f9;background:#fff;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#7c3aed,#6366f1);color:#fff;display:flex;align-items:center;justify-content:center;">${SZ_SVG.mic}</div>
        <div>
          <div style="font-size:14px;font-weight:900;color:#1e1b4b;">${esc(botName)} Action Confirmation</div>
          <div style="font-size:10.5px;color:#7c3aed;font-weight:700;">🎙️ Say "Confirm" / "Yes" to execute or "Cancel" / "No"</div>
        </div>
      </div>
      <button type="button" onclick="cancelAuriPendingAction(false)" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;cursor:pointer;">✕</button>
    </div>

    <div class="modal-body" style="padding:16px 18px;gap:12px;background:#fff;">
      <div style="padding:13px 15px;border-radius:12px;background:#faf8ff;border:1.5px solid #ddd6fe;">
        <div style="font-size:10px;font-weight:900;color:#7c3aed;letter-spacing:0.5px;">${esc(actionPlan.badge)}</div>
        <div style="font-size:15px;font-weight:900;color:#1e1b4b;margin-top:4px;">${esc(actionPlan.title)}</div>
        <div style="font-size:12px;color:#475569;font-weight:600;margin-top:4px;line-height:1.45;">${esc(actionPlan.detail)}</div>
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

  _auriSpeakText(actionPlan.spokenPrompt, s.auri_voice || 'Charon', s.auri_voice_speed || 1.0, () => {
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
    s.auri_voice || 'Charon',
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
    _auriSpeakText(doneMsg, s.auri_voice || 'Charon', s.auri_voice_speed || 1.0);
    await syncAllData(false);
  } catch (err) {
    closeModal();
    const errMsg = err?.message || 'Action failed.';
    showToast(errMsg, 'err');
    _auriSpeakText(`Sorry, action failed. ${errMsg}`, s.auri_voice || 'Charon', s.auri_voice_speed || 1.0);
  }
}

// ==================== HANDLE GEMINI TOOL CALLS ====================
function _dispatchGeminiFunctionCall(fnCall) {
  const s = state.settings || {};
  const voiceName = s.auri_voice || 'Charon';
  const voiceSpeed = s.auri_voice_speed || 1.0;
  const actionsAllowed = s.auri_voice_actions_enabled !== false;
  const name = fnCall.name;
  const args = fnCall.args || {};

  if (name === 'navigate_page') {
    const pageId = args.page_id || 'dashboard';
    navigate(pageId);
    const meta = (typeof MENU_ITEMS !== 'undefined' ? MENU_ITEMS : []).find((m) => m.id === pageId);
    _auriSpeakText(`Opening ${meta?.label || pageId}.`, voiceName, voiceSpeed);
    return true;
  }

  if (name === 'search_transactions') {
    state.txnSearch = String(args.query || '').trim();
    state.txnTypeFilter = args.type || 'all';
    state.txnStatusFilter = args.status || 'all';
    state.txnPeriodFilter = args.period || 'all';
    navigate('transactions');
    let countMsg = '';
    if (typeof _getFilteredLedgerRows === 'function') {
      const { filtered } = _getFilteredLedgerRows();
      countMsg = ` Found ${filtered.length} matching ${filtered.length === 1 ? 'entry' : 'entries'}.`;
    }
    const qDesc = state.txnSearch ? ` for ${state.txnSearch}` : '';
    _auriLastReply = `Opened Transactions filtered${qDesc}.${countMsg}`;
    _auriSpeakText(_auriLastReply, voiceName, voiceSpeed, () => {
      if (_auriSessionActive && !_auriAwaitingConfirm) _startContinuousMicLoop();
    });
    return true;
  }

  if (!actionsAllowed) {
    _auriSpeakText('Voice actions are currently disabled in settings. Turn on Safe Voice Full Control to make changes.', voiceName, voiceSpeed);
    return true;
  }

  // 1. CREATE TOURNAMENT (Synced with exact DB schema)
  if (name === 'create_tournament') {
    const title = (args.title || 'ScrimZone Custom Match').trim();
    const modeQuery = (args.game_mode_name || title).toLowerCase();
    if (/\bludo\b/i.test(modeQuery)) {
      return { error: 'Ludo uses its own standalone instant-match engine (not Custom Room tournaments).' };
    }

    const customCards = (state.gameCards || []).filter(isCustomRoomGameCard);
    const matchedCard =
      customCards.find((c) =>
        `${c.name || ''} ${c.game_type || ''} ${c.slug || ''}`.toLowerCase().includes(modeQuery) ||
        modeQuery.includes(String(c.game_type || '').toLowerCase()) ||
        modeQuery.includes(String(c.name || '').toLowerCase())
      ) || customCards[0] || null;

    const matchedMode =
      (state.gameModes || []).find((m) =>
        (!matchedCard || !m.game_card_id || m.game_card_id === matchedCard.id) &&
        `${m.name || ''}`.toLowerCase().includes(modeQuery)
      ) ||
      (state.gameModes || []).find((m) => matchedCard && m.game_card_id === matchedCard.id) ||
      (state.gameModes || [])[0] || null;

    const entryFee = Math.max(0, Math.round(Number(args.entry_fee ?? 0)));
    const prizePool = Math.max(0, Math.round(Number(args.prize_pool ?? 0)));
    const perKill = Math.max(0, Math.round(Number(args.per_kill ?? 0)));
    const totalSlots = Math.max(0, Math.round(Number(args.max_slots ?? 48)));
    const rawType = String(args.match_type || 'SOLO').toUpperCase();
    const modType = ['SOLO', 'DUO', 'SQUAD'].includes(rawType) ? rawType : 'SOLO';
    const gameType = matchedCard?.game_type || (/free\s*fire|\bff\b/i.test(modeQuery) ? 'FREE FIRE' : 'BGMI');
    const engineMeta = getGameEngineMeta(gameType);
    const mapName = (args.map_name || engineMeta.defaultMap || 'Erangel').trim();
    const todayIso = new Date().toISOString().slice(0, 10);
    const matchDate = args.match_date || todayIso;
    const matchTime = args.match_time || '21:00';
    const matchTimeLabel = `${fmtFullDate(matchDate)}, ${fmtTime12(matchTime)}`;

    navigate('tournaments');
    _triggerAuriVoiceConfirmation({
      badge: 'CREATE NEW TOURNAMENT',
      title: `${title} (${modType})`,
      detail: `Game: ${matchedCard?.name || gameType} • Mode: ${matchedMode?.name || 'Default'} • Map: ${mapName} • Entry: ₹${entryFee} • Prize: ₹${prizePool} • Slots: ${totalSlots === 0 ? 'Unlimited' : totalSlots} • ${matchTimeLabel}`,
      spokenPrompt: `Create tournament ${title}, ${modType}, entry fee ${entryFee} rupees, prize pool ${prizePool} rupees, ${totalSlots} slots? Say Confirm or Cancel.`,
      run: async () => {
        const insertPayload = {
          title,
          game_card_id: matchedCard?.id || null,
          game_mode_id: matchedMode?.id || null,
          game_type: gameType,
          mode: modType,
          map: mapName,
          perspective: 'TPP',
          entry_fee: entryFee,
          prize_pool: prizePool,
          per_kill: perKill,
          total_slots: totalSlots,
          filled_slots: 0,
          match_date: matchDate,
          match_time: matchTime,
          match_time_label: matchTimeLabel,
          status: 'Upcoming',
          created_by: state.profile?.id || state.session?.user?.id || null,
        };
        const { error } = await sb.from('tournaments').insert(insertPayload);
        if (error) throw error;
        logActivity('tournament', `Voice AI created tournament "${title}"`, 'Tournaments');
        return `Tournament ${title} has been created and published live.`;
      },
    });
    return true;
  }

  // 2. UPDATE TOURNAMENT ROOM ID & PASSWORD
  if (name === 'update_tournament_room') {
    const activeTours = (state.tournaments || []).filter((t) => ['upcoming', 'live', 'ongoing'].includes(String(t.status || '').toLowerCase()));
    let targetTour = null;
    if (args.tournament_num) {
      targetTour = activeTours.find((t) => getAutoId(t, state.tournaments) === Number(args.tournament_num)) || activeTours[Number(args.tournament_num) - 1];
    } else if (args.tournament_title) {
      const q = String(args.tournament_title).toLowerCase();
      targetTour = activeTours.find((t) => (t.title || '').toLowerCase().includes(q));
    } else {
      targetTour = activeTours[0];
    }

    if (!targetTour) {
      _auriSpeakText('No active or upcoming tournament was found to update.', voiceName, voiceSpeed);
      return true;
    }

    const numId = getAutoId(targetTour, state.tournaments);
    const roomId = String(args.room_id || '').trim();
    const roomPass = String(args.room_password || '').trim();
    const showPass = args.show_room_password !== false;

    navigate('tournaments');
    _triggerAuriVoiceConfirmation({
      badge: 'PUBLISH ROOM ID & PASSWORD',
      title: `Update Room for #${numId} — ${targetTour.title}`,
      detail: `Room ID: ${roomId} • Password: ${roomPass} • Visible to players: ${showPass ? 'YES' : 'NO'}`,
      spokenPrompt: `Set Room ID ${roomId} and password ${roomPass} for ${targetTour.title}? Say Confirm or Cancel.`,
      run: async () => {
        let { error } = await sb.rpc('admin_set_tournament_room', {
          p_tournament_id: targetTour.id,
          p_room_id: roomId,
          p_room_password: roomPass,
          p_show_room_password: showPass,
          p_notify_players: showPass,
        });
        if (error && /admin_set_tournament_room/i.test(error.message || '')) {
          const retry = await sb
            .from('tournaments')
            .update({ room_id: roomId, room_password: roomPass, show_room_password: showPass })
            .eq('id', targetTour.id);
          error = retry.error;
        }
        if (error) throw error;
        logActivity('tournament', `Voice AI updated room credentials for #${numId} (${targetTour.title})`, 'Tournaments');
        return `Room ID and password updated for ${targetTour.title}.`;
      },
    });
    return true;
  }

  // 3. CANCEL TOURNAMENT (Full Auto-Refund of all joined entries)
  if (name === 'cancel_tournament') {
    const activeTours = (state.tournaments || []).filter((t) => ['upcoming', 'live', 'ongoing'].includes(String(t.status || '').toLowerCase()));
    let targetTour = null;
    if (args.tournament_num) {
      targetTour = activeTours.find((t) => getAutoId(t, state.tournaments) === Number(args.tournament_num)) || activeTours[Number(args.tournament_num) - 1];
    } else if (args.tournament_title) {
      const q = String(args.tournament_title).toLowerCase();
      targetTour = activeTours.find((t) => (t.title || '').toLowerCase().includes(q));
    }

    if (!targetTour) {
      navigate('tournaments');
      _auriSpeakText('Please mention which tournament number or title you want to cancel.', voiceName, voiceSpeed);
      return true;
    }

    const numId = getAutoId(targetTour, state.tournaments);
    const joinedEntries = (state.entries || []).filter((e) => e.tournament_id === targetTour.id);
    const refundItems = joinedEntries.map((e) => ({
      entry_id: e.id,
      user_id: e.user_id,
      amount: Number(e.entry_fee_paid) || 0,
    }));
    const totalRefundAmt = refundItems.reduce((sum, x) => sum + x.amount, 0);

    navigate('tournaments');
    _triggerAuriVoiceConfirmation({
      badge: 'CANCEL TOURNAMENT & AUTO-REFUND',
      title: `Cancel #${numId} — ${targetTour.title}`,
      detail: `Joined slots: ${joinedEntries.length} • Full Refund: ₹${totalRefundAmt} credited to players' Deposited Coins (permanently locked).`,
      spokenPrompt: `Cancel tournament ${targetTour.title} and refund ${totalRefundAmt} rupees to ${joinedEntries.length} joined slots? Say Confirm or Cancel.`,
      run: async () => {
        const { data, error } = await sb.rpc('cancel_tournament_custom', {
          p_tournament_id: targetTour.id,
          p_refund_mode: totalRefundAmt > 0 ? 'full' : 'none',
          p_reason: args.reason || 'Cancelled via Voice Assistant',
          p_refund_items: refundItems,
        });
        if (error) throw error;
        logActivity('tournament', `Voice AI cancelled tournament #${numId} (${targetTour.title}, refunded ₹${data?.total_refunded || 0})`, 'Tournaments');
        return `Tournament ${targetTour.title} cancelled and ₹${data?.total_refunded || 0} refunded.`;
      },
    });
    return true;
  }

  // 4. SEND GLOBAL NOTIFICATION
  if (name === 'send_notification') {
    const title = String(args.title || 'ScrimZone Alert').trim();
    const message = String(args.message || '').trim();
    const typeMap = { general: 'info', tournament: 'match', offer: 'promo', info: 'info', match: 'match', wallet: 'wallet', promo: 'promo' };
    const nType = typeMap[String(args.type || 'info').toLowerCase()] || 'info';

    navigate('notifications');
    _triggerAuriVoiceConfirmation({
      badge: 'SEND GLOBAL PLAYER NOTIFICATION',
      title,
      detail: message,
      spokenPrompt: `Send notification titled ${title} to all players? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.from('notifications').insert({
          title,
          message,
          type: nType,
          created_by: state.profile?.id || state.session?.user?.id || null,
        });
        if (error) throw error;
        logActivity('notification', `Voice AI sent notification: ${title}`, 'Notifications');
        return `Notification sent to all players.`;
      },
    });
    return true;
  }

  // 5. REVIEW DEPOSIT
  if (name === 'review_deposit') {
    const isApprove = args.action !== 'reject';
    const pendingDeps = (state.deposits || []).filter((d) => String(d.status || '').toLowerCase() === 'pending');
    const targetDep = args.deposit_num
      ? pendingDeps.find((d) => getAutoId(d, state.deposits) === Number(args.deposit_num)) || pendingDeps[Number(args.deposit_num) - 1]
      : pendingDeps[0];

    if (!targetDep) {
      _auriSpeakText('No matching pending deposit request found.', voiceName, voiceSpeed);
      return true;
    }

    const prof = getProfileById(targetDep.user_id);
    const uname = prof?.full_name || prof?.email || 'Player';
    const numId = getAutoId(targetDep, state.deposits);
    const utrVal = targetDep.utr_number || targetDep.utr || '—';

    navigate('deposits');
    _triggerAuriVoiceConfirmation({
      badge: isApprove ? 'APPROVE DEPOSIT REQUEST' : 'REJECT DEPOSIT REQUEST',
      title: `${isApprove ? 'Approve' : 'Reject'} Deposit #${numId} — ₹${targetDep.amount}`,
      detail: `Player: ${uname} • UTR: ${utrVal}`,
      spokenPrompt: `${isApprove ? 'Approve' : 'Reject'} deposit number ${numId} of ${targetDep.amount} rupees for ${uname}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('admin_review_deposit_v2', {
          p_deposit_id: targetDep.id,
          p_action: isApprove ? 'approve' : 'reject',
          p_note: args.note || (isApprove ? 'Approved via Voice AI' : 'Rejected via Voice AI'),
        });
        if (error) throw error;
        logActivity('deposit', `Voice AI ${isApprove ? 'approved' : 'rejected'} deposit #${numId} (₹${targetDep.amount})`, 'Deposits');
        return `Deposit number ${numId} of ${targetDep.amount} rupees ${isApprove ? 'approved' : 'rejected'}.`;
      },
    });
    return true;
  }

  // 6. REVIEW WITHDRAWAL
  if (name === 'review_withdrawal') {
    const isApprove = args.action !== 'reject';
    const pendingWds = (state.withdrawals || []).filter((w) => String(w.status || '').toLowerCase() === 'pending');
    const targetWd = args.withdrawal_num
      ? pendingWds.find((w) => getAutoId(w, state.withdrawals) === Number(args.withdrawal_num)) || pendingWds[Number(args.withdrawal_num) - 1]
      : pendingWds[0];

    if (!targetWd) {
      _auriSpeakText('No matching pending withdrawal request found.', voiceName, voiceSpeed);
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
          p_note: args.note || (isApprove ? 'Approved via Voice AI' : 'Rejected via Voice AI'),
          p_refund_wallet: true,
        });
        if (error) throw error;
        logActivity('withdrawal', `Voice AI ${isApprove ? 'approved' : 'rejected'} withdrawal #${numId} (₹${targetWd.amount})`, 'Withdrawals');
        return `Withdrawal number ${numId} of ${targetWd.amount} rupees ${isApprove ? 'approved' : 'rejected and refunded'}.`;
      },
    });
    return true;
  }

  // 7. ADJUST USER WALLET (Via Atomic RPC with Ledger Entry)
  if (name === 'adjust_user_wallet') {
    const q = String(args.user_query || '').toLowerCase().trim();
    const targetUser = (state.profiles || []).find((p) =>
      (p.full_name || '').toLowerCase().includes(q) ||
      (p.in_game_name || '').toLowerCase().includes(q) ||
      (p.username || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q)
    );
    if (!targetUser) {
      _auriSpeakText(`I could not find any player matching ${args.user_query}.`, voiceName, voiceSpeed);
      return true;
    }

    const amt = Math.round(Number(args.amount) || 0);
    if (amt === 0) {
      _auriSpeakText('Please specify a non-zero coin amount.', voiceName, voiceSpeed);
      return true;
    }
    const wType = args.wallet_type || 'bonus_coins';
    const fieldMap = { deposited_coins: 'wallet', bonus_coins: 'bonus', winning_coins: 'winnings' };
    const rpcField = fieldMap[wType] || 'bonus';
    const rpcAction = amt >= 0 ? 'add' : 'subtract';
    const absAmt = Math.abs(amt);
    const reason = (args.reason || 'Voice AI adjustment').trim();
    const uname = targetUser.full_name || targetUser.email || 'Player';

    navigate('users');
    _triggerAuriVoiceConfirmation({
      badge: amt >= 0 ? 'CREDIT PLAYER COINS' : 'DEDUCT PLAYER COINS',
      title: `${amt >= 0 ? 'Add' : 'Deduct'} ₹${absAmt} (${rpcField.toUpperCase()})`,
      detail: `Player: ${uname} • Reason: ${reason}`,
      spokenPrompt: `${amt >= 0 ? 'Add' : 'Deduct'} ${absAmt} rupees in ${rpcField} wallet for ${uname}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('admin_adjust_user_wallet', {
          p_user_id: targetUser.id,
          p_field: rpcField,
          p_action: rpcAction,
          p_amount: absAmt,
          p_reason: reason,
        });
        if (error) throw error;
        logActivity('wallet', `Voice AI adjusted ${rpcField} by ${amt >= 0 ? '+' : '-'}₹${absAmt} for ${uname}`, 'Users');
        return `Updated ${uname}'s ${rpcField} balance by ${amt >= 0 ? 'plus' : 'minus'} ${absAmt} rupees.`;
      },
    });
    return true;
  }

  // 8. BAN / UNBAN USER (Exact RPC params: p_is_banned, p_ban_reason)
  if (name === 'set_user_ban') {
    const q = String(args.user_query || '').toLowerCase().trim();
    const targetUser = (state.profiles || []).find((p) =>
      (p.full_name || '').toLowerCase().includes(q) ||
      (p.in_game_name || '').toLowerCase().includes(q) ||
      (p.username || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q)
    );
    if (!targetUser) {
      _auriSpeakText(`I could not find any player matching ${args.user_query}.`, voiceName, voiceSpeed);
      return true;
    }

    const shouldBan = Boolean(args.ban);
    const uname = targetUser.full_name || targetUser.email || 'Player';
    const banReason = args.reason || (shouldBan ? 'Banned via Voice AI' : '');

    navigate('users');
    _triggerAuriVoiceConfirmation({
      badge: shouldBan ? 'BAN PLAYER ACCOUNT' : 'UNBAN PLAYER ACCOUNT',
      title: `${shouldBan ? 'Ban' : 'Unban'} — ${uname}`,
      detail: `Email: ${targetUser.email || '—'}${shouldBan ? ` • Reason: ${banReason}` : ''}`,
      spokenPrompt: `${shouldBan ? 'Ban' : 'Unban'} player ${uname}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb.rpc('admin_set_user_ban', {
          p_user_id: targetUser.id,
          p_is_banned: shouldBan,
          p_ban_reason: banReason,
        });
        if (error) throw error;
        logActivity('user', `Voice AI ${shouldBan ? 'banned' : 'unbanned'} ${uname}`, 'Users');
        return `Player ${uname} has been ${shouldBan ? 'banned' : 'unbanned'}.`;
      },
    });
    return true;
  }

  // 9. TOGGLE MAINTENANCE MODE
  if (name === 'toggle_maintenance_mode') {
    const enable = Boolean(args.enabled);
    const msg = args.message || state.settings?.maintenance_message || 'Server under scheduled maintenance. Back in 30 mins.';

    navigate('settings');
    _triggerAuriVoiceConfirmation({
      badge: 'GLOBAL MAINTENANCE MODE',
      title: `Turn Maintenance Mode ${enable ? 'ON' : 'OFF'}`,
      detail: enable ? `Players will see: "${msg}"` : 'Platform will reopen for all players immediately.',
      spokenPrompt: `Turn Maintenance Mode ${enable ? 'ON' : 'OFF'}? Say Confirm or Cancel.`,
      run: async () => {
        const { error } = await sb
          .from('app_settings')
          .upsert({ id: 1, maintenance_mode: enable, maintenance_message: msg }, { onConflict: 'id' });
        if (error) throw error;
        logActivity('settings', `Voice AI turned Maintenance Mode ${enable ? 'ON' : 'OFF'}`, 'App Settings');
        return `Maintenance Mode is now ${enable ? 'ON' : 'OFF'}.`;
      },
    });
    return true;
  }

  return false;
}

// ==================== FLOATING LIVE VOICE HUD (CONVERSATIONAL MODE) ====================
function _renderAuriFloatingHud() {
  let hud = document.getElementById('auriLiveHud');
  if (!_auriSessionActive && !_auriAwaitingConfirm) {
    if (hud) hud.remove();
    return;
  }

  const botName = (state.settings?.auri_assistant_name || 'Ai').trim();
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'auriLiveHud';
    hud.style.cssText = [
      'position:fixed', 'right:18px', 'bottom:18px', 'z-index:9999',
      'width:330px', 'max-width:calc(100vw - 28px)',
      'background:#0f172a', 'color:#f8fafc', 'border:1px solid rgba(139,92,246,0.45)',
      'border-radius:16px', 'padding:13px 15px',
      'box-shadow:0 18px 42px rgba(15,23,42,0.45)',
      'font-family:inherit', 'display:flex', 'flex-direction:column', 'gap:8px'
    ].join(';');
    document.body.appendChild(hud);
  }

  const statusColor = _auriAwaitingConfirm
    ? '#f59e0b'
    : _auriThinking
      ? '#38bdf8'
      : _auriSpeaking
        ? '#a78bfa'
        : _auriListening
          ? '#22c55e'
          : '#94a3b8';

  const statusLabel = _auriAwaitingConfirm
    ? 'Waiting for Confirm / Cancel...'
    : _auriThinking
      ? 'Thinking...'
      : _auriSpeaking
        ? `${botName} Speaking...`
        : _auriListening
          ? 'Listening — speak naturally...'
          : 'Ready';

  const bodyText = _auriLiveTranscript
    ? `<div style="font-size:12px;color:#e2e8f0;background:rgba(255,255,255,0.06);padding:7px 10px;border-radius:9px;line-height:1.4;"><span style="color:#94a3b8;font-size:10px;font-weight:800;">YOU:</span> ${esc(_auriLiveTranscript)}</div>`
    : _auriLastReply
      ? `<div style="font-size:12px;color:#cbd5e1;background:rgba(139,92,246,0.12);padding:7px 10px;border-radius:9px;line-height:1.4;"><span style="color:#c4b5fd;font-size:10px;font-weight:800;">${esc(botName.toUpperCase())}:</span> ${esc(_auriLastReply)}</div>`
      : `<div style="font-size:11.5px;color:#94a3b8;">Say anything — e.g. "Open transactions", "How many pending deposits?", or "Stop" to end.</div>`;

  hud.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="width:9px;height:9px;border-radius:50%;background:${statusColor};box-shadow:0 0 10px ${statusColor};display:inline-block;"></span>
        <span style="font-size:12px;font-weight:800;color:#fff;">${esc(statusLabel)}</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        ${_auriSpeaking ? `<button type="button" onclick="_auriInterruptSpeech()" style="background:rgba(255,255,255,0.1);border:none;color:#e2e8f0;font-size:10px;font-weight:800;padding:4px 8px;border-radius:7px;cursor:pointer;">Interrupt</button>` : ''}
        <button type="button" onclick="stopAuriVoiceSession()" style="background:#ef4444;border:none;color:#fff;font-size:10.5px;font-weight:800;padding:4px 9px;border-radius:7px;cursor:pointer;">✕ End</button>
      </div>
    </div>
    ${bodyText}
  `;
}

function _auriInterruptSpeech() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  _auriSpeaking = false;
  if (_auriSessionActive && !_auriAwaitingConfirm) {
    _startContinuousMicLoop();
  }
  _updateAuriPillUi();
  _renderAuriFloatingHud();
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
  _auriThinking = false;
  _auriTranscriptBuffer = '';
  _auriLiveTranscript = '';
  clearTimeout(_auriSilenceTimer);
  if (_auriRecognition) {
    try { _auriRecognition.onend = null; _auriRecognition.stop(); } catch {}
    _auriRecognition = null;
  }
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  _updateAuriPillUi();
  _renderAuriFloatingHud();
}

async function startAuriVoiceSession() {
  const s = state.settings || {};
  const botName = (s.auri_assistant_name || 'Ai').trim();
  const liveKey = (s.auri_api_key || _getBackupAuriKey() || '').trim();
  if (!state.isSuperAdmin || !s.auri_enabled || !liveKey) {
    return showToast('Activate the Voice Assistant with a valid Gemini API key first.', 'err');
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    const q = prompt(`Ask ${botName} (${s.auri_owner_name || 'Admin'}):`);
    if (q && q.trim()) await _handleAuriSpokenInput(q.trim());
    return;
  }

  _auriSessionActive = true;
  _auriTranscriptBuffer = '';
  _auriLiveTranscript = '';
  _auriLastReply = '';
  _updateAuriPillUi();
  _renderAuriFloatingHud();
  _startContinuousMicLoop();
}

function _startContinuousMicLoop() {
  if (!_auriSessionActive || _auriAwaitingConfirm || _auriThinking || _auriSpeaking) return;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return;

  if (_auriRecognition) {
    try { _auriRecognition.onend = null; _auriRecognition.stop(); } catch {}
    _auriRecognition = null;
  }

  const rec = new SpeechRec();
  rec.lang = 'en-IN';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  _auriRecognition = rec;
  _auriTranscriptBuffer = '';
  _auriLiveTranscript = '';

  rec.onstart = () => {
    _auriListening = true;
    _updateAuriPillUi();
    _renderAuriFloatingHud();
  };

  rec.onresult = (event) => {
    if (!_auriSessionActive || _auriThinking || _auriSpeaking) return;
    let finalChunk = '';
    let interimChunk = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const txt = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalChunk += txt + ' ';
      } else {
        interimChunk += txt;
      }
    }
    if (finalChunk.trim()) {
      _auriTranscriptBuffer = (_auriTranscriptBuffer + ' ' + finalChunk).trim();
    }
    _auriLiveTranscript = (_auriTranscriptBuffer + ' ' + interimChunk).trim();
    _renderAuriFloatingHud();

    clearTimeout(_auriSilenceTimer);
    if (_auriLiveTranscript.length > 0) {
      _auriSilenceTimer = setTimeout(() => {
        const spoken = _auriLiveTranscript.trim();
        if (!spoken || !_auriSessionActive || _auriThinking) return;
        try { rec.onend = null; rec.stop(); } catch {}
        _auriRecognition = null;
        _auriListening = false;
        _auriTranscriptBuffer = '';
        _handleAuriSpokenInput(spoken);
      }, 1300);
    }
  };

  rec.onerror = (e) => {
    const errCode = e?.error || '';
    if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
      showToast('Microphone permission denied. Allow mic in browser settings.', 'err');
      stopAuriVoiceSession();
      return;
    }
    _auriListening = false;
    _updateAuriPillUi();
    _renderAuriFloatingHud();
  };

  rec.onend = () => {
    _auriListening = false;
    _updateAuriPillUi();
    _renderAuriFloatingHud();
    if (_auriSessionActive && !_auriAwaitingConfirm && !_auriThinking && !_auriSpeaking) {
      setTimeout(() => _startContinuousMicLoop(), 250);
    }
  };

  try {
    rec.start();
  } catch {
    setTimeout(() => {
      if (_auriSessionActive && !_auriListening && !_auriThinking && !_auriSpeaking) {
        _startContinuousMicLoop();
      }
    }, 400);
  }
}

// ==================== GEMINI AI REQUEST (LOW-LATENCY + AUTO DISCOVERY) ====================
let _auriDiscoveredModelsCache = { keyHash: '', models: [] };

function _geminiVersionScore(name) {
  const m = String(name || '').match(/gemini-(\d+)(?:\.(\d+))?/i);
  const major = m ? parseInt(m[1], 10) : 0;
  const minor = m && m[2] ? parseInt(m[2], 10) : 0;
  let score = major * 1000 + minor * 10;
  if (/flash/i.test(name) && !/lite/i.test(name)) score += 5;
  else if (/flash-lite/i.test(name)) score += 3;
  else if (/pro/i.test(name)) score += 1;
  if (/preview|exp/i.test(name)) score -= 2;
  return score;
}

async function _discoverLiveGeminiModels(apiKey) {
  const kh = apiKey.slice(-8);
  if (_auriDiscoveredModelsCache.keyHash === kh && _auriDiscoveredModelsCache.models.length) {
    return _auriDiscoveredModelsCache.models;
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.models)) return [];
    const valid = data.models
      .filter((m) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        /gemini/i.test(m.name) &&
        !/embedding|tts|image|audio|vision|aqa|robotics|computer-use/i.test(m.name)
      )
      .map((m) => String(m.name).replace(/^models\//, ''))
      .sort((a, b) => _geminiVersionScore(b) - _geminiVersionScore(a));
    _auriDiscoveredModelsCache = { keyHash: kh, models: valid };
    return valid;
  } catch {
    return [];
  }
}

async function _callGeminiWithFallback(apiKey, preferredModel, payload) {
  const cleanPref =
    preferredModel && !/native-audio|1\.5|3\.8|3\.0|live/i.test(preferredModel)
      ? preferredModel
      : 'gemini-2.5-flash';

  const candidates = [cleanPref, 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash']
    .filter((v, i, arr) => v && arr.indexOf(v) === i);

  const tried = new Set();
  const errors = [];

  async function tryModel(modelName) {
    if (!modelName || tried.has(modelName)) return null;
    tried.add(modelName);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok || data.error) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        if (/thinkingConfig|thinking_budget|thinkingBudget/i.test(msg) && payload.generationConfig?.thinkingConfig) {
          const retryPayload = JSON.parse(JSON.stringify(payload));
          delete retryPayload.generationConfig.thinkingConfig;
          const res2 = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(retryPayload),
            }
          );
          const data2 = await res2.json();
          if (res2.ok && !data2.error) return data2;
        }
        errors.push(`${modelName}: ${msg}`);
        if (res.status === 400 && /API key not valid/i.test(msg)) {
          throw new Error(`__FATAL_KEY__:${msg}`);
        }
        return null;
      }
      return data;
    } catch (e) {
      if (String(e.message || '').startsWith('__FATAL_KEY__:')) {
        throw new Error(e.message.replace('__FATAL_KEY__:', ''));
      }
      errors.push(`${modelName}: ${e.message}`);
      return null;
    }
  }

  for (const modelName of candidates) {
    const ok = await tryModel(modelName);
    if (ok) return ok;
  }

  const discovered = await _discoverLiveGeminiModels(apiKey);
  for (const modelName of discovered.slice(0, 6)) {
    const ok = await tryModel(modelName);
    if (ok) return ok;
  }

  throw new Error(errors[0] || 'All Gemini models failed.');
}

// Instant 0ms local fast-path for simple stop / pure tab-open commands
function _tryInstantLocalCommand(text, voiceName, voiceSpeed) {
  const q = text.toLowerCase().trim();
  if (/^(stop|bye|goodbye|close|shut up|exit|band kar|band kara)$/.test(q)) {
    _auriLastReply = 'Okay, talk to you later!';
    _auriSpeakText('Okay, talk to you later!', voiceName, voiceSpeed, () => stopAuriVoiceSession());
    return true;
  }
  const pureNav = q.match(/^(?:open|go to|show)\s+(dashboard|banners|game cards|game modes|rewards|tournaments|tournament management|leaderboard|users|community|notifications|deposits|withdrawals|transactions|support|settings|app settings|staff control|staff activity|security)$/);
  if (pureNav) {
    const map = {
      'dashboard': 'dashboard', 'banners': 'banners', 'game cards': 'game-cards',
      'game modes': 'game-modes', 'rewards': 'rewards', 'tournaments': 'tournaments',
      'tournament management': 'tournament-mgmt', 'leaderboard': 'leaderboard',
      'users': 'users', 'community': 'community', 'notifications': 'notifications',
      'deposits': 'deposits', 'withdrawals': 'withdrawals', 'transactions': 'transactions',
      'support': 'support', 'settings': 'settings', 'app settings': 'settings',
      'staff control': 'staff-control', 'staff activity': 'staff-activity', 'security': 'security'
    };
    const pid = map[pureNav[1]];
    if (pid) {
      navigate(pid);
      const reply = `Opened ${pureNav[1]}.`;
      _auriLastReply = reply;
      _auriLiveTranscript = '';
      _renderAuriFloatingHud();
      _auriSpeakText(reply, voiceName, voiceSpeed, () => {
        if (_auriSessionActive && !_auriAwaitingConfirm) _startContinuousMicLoop();
      });
      return true;
    }
  }
  return false;
}

async function _handleAuriSpokenInput(userQuestion) {
  const s = state.settings || {};
  const apiKey = (s.auri_api_key || _getBackupAuriKey() || '').trim();
  if (!apiKey) return;

  const botName = (s.auri_assistant_name || 'Ai').trim();
  const owner = s.auri_owner_name || 'Admin';
  const voiceName = s.auri_voice || 'Charon';
  const voiceSpeed = s.auri_voice_speed || 1.0;

  if (_tryInstantLocalCommand(userQuestion, voiceName, voiceSpeed)) return;

  _auriThinking = true;
  _updateAuriPillUi();
  _renderAuriFloatingHud();

  const snapshot = _buildAuriScopedSnapshot();
  const sysPrompt =
    `You are ${botName}, a fast, friendly, conversational voice assistant for ${owner}, Super Admin of ScrimZone. ` +
    `You understand English, Marathi, and Hinglish naturally. ` +
    `Reply like a real human teammate in 1-2 short spoken sentences (no markdown, no bullets). ` +
    `When asked to open a page, search/filter transactions, create/cancel a tournament, update room ID/password, send a notification, approve/reject deposits or withdrawals, adjust wallet coins, ban/unban a user, or toggle maintenance mode, ALWAYS call the matching tool function immediately.\n\n` +
    `LIVE SNAPSHOT:\n${JSON.stringify(snapshot)}`;

  _auriHistory.push({ role: 'user', parts: [{ text: userQuestion }] });
  if (_auriHistory.length > 10) _auriHistory = _auriHistory.slice(-10);

  try {
    const data = await _callGeminiWithFallback(apiKey, s.auri_model || 'gemini-2.5-flash', {
      systemInstruction: { parts: [{ text: sysPrompt }] },
      contents: _auriHistory,
      tools: AURI_GEMINI_TOOLS,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 320,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const fnPart = parts.find((p) => p.functionCall);

    _auriThinking = false;
    _auriLiveTranscript = '';

    if (fnPart && fnPart.functionCall) {
      _auriHistory.push({ role: 'model', parts: [{ text: `Executing ${fnPart.functionCall.name}.` }] });
      _dispatchGeminiFunctionCall(fnPart.functionCall);
      _updateAuriPillUi();
      _renderAuriFloatingHud();
      return;
    }

    const reply = parts.map((p) => p.text || '').join(' ').trim() || 'Got it.';
    _auriHistory.push({ role: 'model', parts: [{ text: reply }] });
    _auriLastReply = reply;
    _updateAuriPillUi();
    _renderAuriFloatingHud();

    _auriSpeakText(reply, voiceName, voiceSpeed, () => {
      if (_auriSessionActive && !_auriAwaitingConfirm) {
        _startContinuousMicLoop();
      }
    });
  } catch (err) {
    _auriThinking = false;
    const errMsg = err?.message || 'Gemini API error';
    _auriLastReply = `Error: ${errMsg}`;
    showToast(`AI Error: ${errMsg}`, 'err');
    _updateAuriPillUi();
    _renderAuriFloatingHud();
    _auriSpeakText(`Sorry ${owner}, I hit an error.`, voiceName, voiceSpeed, () => {
      if (_auriSessionActive && !_auriAwaitingConfirm) _startContinuousMicLoop();
    });
  }
}

// Global Ctrl + Space shortcut when Voice Assistant is active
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
