// ============================================================================
// SCRIMZONE ADMIN MODULE — APP SETTINGS (EXACT REFERENCE + PRO CONTROLS)
// Exact Reference Sections:
//  1. App Identity (App Name + Live Preview + App Logo Use URL / Upload Image)
//  2. Bonus Settings (Signup Bonus ₹ + Referral Bonus ₹)
//  3. Withdrawal Limits (Minimum Withdrawal ₹ + Maximum Withdrawal ₹)
//  4. Deposit Limits (Minimum Deposit ₹ + Maximum Deposit ₹)
//  5. Support Links & Social Channels (WhatsApp, Telegram, Email + Instagram, YouTube, Discord)
//  6. Payment Method (Manual UPI vs ZapUPI Active Selector + QR Upload / Webhook Copy)
//  7. Platform Controls (Maintenance Mode Switch + Force App Version Control)
//  8. Tax / Commission & Compliance Toggles (Default OFF — Platform Commission & TDS,
//     Mandatory KYC & 18+ Verification)
//  9. About Us & Privacy Policy Content Editors + Explicit Save Platform Settings Button
// ============================================================================

let _settingsLogoMode = 'upload';
let _settingsQrMode = 'url';
let _settingsDraft = null;
let _settingsSaving = false;

function _initSettingsDraft(forceReset = false) {
  const s = state.settings || {};
  if (!_settingsDraft || forceReset) {
    _settingsDraft = {
      brand_name: s.brand_name || 'ScrimZone',
      app_logo_url: s.app_logo_url || s.logo_url || '',
      signup_bonus: Number(s.signup_bonus ?? 2),
      referral_bonus: Number(s.referral_bonus ?? 0),
      min_withdrawal: Number(s.min_withdrawal ?? 60),
      max_withdrawal: Number(s.max_withdrawal ?? 500),
      min_deposit: Number(s.min_deposit ?? 1),
      max_deposit: Number(s.max_deposit ?? 1000),
      whatsapp_link: s.whatsapp_link || s.whatsapp_url || '',
      telegram_link: s.telegram_link || s.telegram_url || '',
      support_email: s.support_email || '',
      instagram_link: s.instagram_link || '',
      youtube_link: s.youtube_link || '',
      discord_link: s.discord_link || '',
      payment_gateway: (s.payment_gateway || 'manual').toLowerCase() === 'zapupi' ? 'zapupi' : 'manual',
      manual_upi_id: s.manual_upi_id || s.upi_id || '',
      manual_qr_url: s.manual_qr_url || s.upi_qr_url || '',
      zapupi_api_key: (state.secrets?.zapupi_api_key ?? s.zapupi_api_key) || '',
      zapupi_webhook_url: s.zapupi_webhook_url || `${window.location.origin}/api/zapupi-webhook`,
      // Pro Add-on 1: Maintenance Mode
      maintenance_mode: Boolean(s.maintenance_mode),
      maintenance_message: s.maintenance_message || 'Server under scheduled maintenance. Back in 30 mins!',
      // Pro Add-on 2: Force App Version Update Control
      force_update_enabled: Boolean(s.force_update_enabled),
      min_app_version: s.min_app_version || '1.0.0',
      app_update_url: s.app_update_url || '',
      // Pro Add-on 3: Tax / TDS & Commission Settings (Default OFF toggle)
      tax_commission_enabled: Boolean(s.tax_commission_enabled),
      platform_commission_pct: Number(s.platform_commission_pct ?? 5),
      tds_deduction_pct: Number(s.tds_deduction_pct ?? 30),
      // Pro Add-on 4: KYC & 18+ Age Verification (Default OFF toggle)
      kyc_compliance_enabled: Boolean(s.kyc_compliance_enabled),
      require_kyc_withdrawal: Boolean(s.require_kyc_withdrawal),
      require_age_18_popup: Boolean(s.require_age_18_popup),
      // Legal & Info
      about_us: s.about_us || '',
      privacy_policy: s.privacy_policy || '',
    };
  }
  return _settingsDraft;
}

function _renderSwitchToggleHtml(id, checked, onchangeJs) {
  return `
    <label style="position:relative;display:inline-flex;align-items:center;cursor:pointer;user-select:none;">
      <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} onchange="${onchangeJs}" style="sr-only;position:absolute;opacity:0;width:0;height:0;" />
      <span style="
        width:44px;height:24px;border-radius:999px;transition:all 0.18s;display:inline-flex;align-items:center;padding:2px;
        background:${checked ? 'linear-gradient(135deg,#7c3aed,#6366f1)' : '#cbd5e1'};
        box-shadow:${checked ? '0 3px 9px rgba(124,58,237,0.3)' : 'none'};
      ">
        <span style="
          width:20px;height:20px;border-radius:50%;background:#fff;transition:transform 0.18s;
          transform:${checked ? 'translateX(20px)' : 'translateX(0)'};
          box-shadow:0 1px 3px rgba(0,0,0,0.2);
        "></span>
      </span>
    </label>
  `;
}

// ==================== MAIN APP SETTINGS PAGE ====================
function renderSettingsPage(el) {
  if (!state.isSuperAdmin) {
    el.innerHTML = `<div class="panel-card" style="text-align:center;padding:40px;color:#dc2626;font-weight:800;">Super Admin access required for App Settings.</div>`;
    return;
  }

  const d = _initSettingsDraft(false);

  document.getElementById('topIcon').innerHTML = SZ_SVG.gear;
  document.getElementById('topTitle').textContent = 'APP SETTINGS';
  document.getElementById('topSub').textContent = 'CONFIGURE APP NAME, LOGO, BONUSES, SUPPORT LINKS & MORE';

  const topRight = document.getElementById('topbarRightActions');
  if (topRight) {
    topRight.innerHTML = `
      <a href="/" target="_blank" class="btn-purple btn-sm btn-outline" style="text-decoration:none;">↗ User App</a>
      <button type="button" class="btn-purple btn-sm" onclick="saveAllPlatformSettings()" ${ _settingsDisabledAttr() }>
        ${SZ_SVG.save} Save Platform Settings
      </button>
    `;
  }

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;padding-bottom:28px;">

      <!-- ==================== 1. APP IDENTITY ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.smartphone}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">App Identity</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">App name &amp; logo — visible everywhere</div>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <label class="field-label" style="display:flex;align-items:center;gap:5px;">
            <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.edit}</span> APP NAME
          </label>
          <input
            type="text"
            class="input-field"
            value="${esc(d.brand_name)}"
            placeholder="ScrimZone"
            oninput="_settingsDraft.brand_name=this.value;document.getElementById('appNameLivePreview').textContent=this.value||'ScrimZone'"
          />
          <div style="margin-top:7px;background:#f8fafc;border:1px solid #eef0f6;border-radius:9px;padding:7px 12px;font-size:11.5px;color:#64748b;display:flex;align-items:center;gap:6px;">
            <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.eye}</span>
            <span>Preview: <strong id="appNameLivePreview" style="color:#1e1b4b;">${esc(d.brand_name)}</strong></span>
          </div>
        </div>

        <div>
          <label class="field-label" style="display:flex;align-items:center;gap:5px;">
            <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.image}</span> APP LOGO
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
            <button
              type="button"
              onclick="_settingsLogoMode='url';renderPage()"
              style="
                padding:8.5px 12px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;
                display:flex;align-items:center;justify-content:center;gap:6px;
                border:1.5px solid ${_settingsLogoMode === 'url' ? '#8b5cf6' : '#e2e8f0'};
                background:${_settingsLogoMode === 'url' ? '#f5f3ff' : '#fff'};
                color:${_settingsLogoMode === 'url' ? '#6d28d9' : '#475569'};
              "
            >${SZ_SVG.link} Use URL</button>

            <button
              type="button"
              onclick="_settingsLogoMode='upload';renderPage()"
              style="
                padding:8.5px 12px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;
                display:flex;align-items:center;justify-content:center;gap:6px;
                border:1.5px solid ${_settingsLogoMode === 'upload' ? '#8b5cf6' : '#e2e8f0'};
                background:${_settingsLogoMode === 'upload' ? '#f5f3ff' : '#fff'};
                color:${_settingsLogoMode === 'upload' ? '#6d28d9' : '#475569'};
              "
            >${SZ_SVG.cloud} Upload Image</button>
          </div>

          ${_settingsLogoMode === 'url' ? `
            <input
              type="url"
              class="input-field"
              value="${esc(d.app_logo_url)}"
              placeholder="https://your-cdn.com/logo.png"
              oninput="_settingsDraft.app_logo_url=this.value"
              onblur="renderPage()"
            />
          ` : `
            <label style="
              display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
              border:1.5px dashed #cbd5e1;border-radius:12px;padding:20px 14px;cursor:pointer;background:#fafbff;
              text-align:center;transition:border-color 0.15s;
            " onmouseover="this.style.borderColor='#8b5cf6'" onmouseout="this.style.borderColor='#cbd5e1'">
              <span style="color:#6366f1;display:inline-flex;">${SZ_SVG.cloud}</span>
              <span style="font-size:11.5px;font-weight:700;color:#64748b;">Click to upload logo (JPG, PNG, GIF, WEBP — auto-optimized)</span>
              <input type="file" accept="image/*" style="display:none;" onchange="handleSettingsImageUpload(this.files[0], 'app_logo_url')" />
            </label>
          `}

          ${d.app_logo_url ? `
            <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#f8fafc;border:1px solid #eef0f6;border-radius:11px;padding:8px 12px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <img src="${esc(d.app_logo_url)}" alt="App Logo" style="width:38px;height:38px;border-radius:9px;object-fit:cover;background:#1e1b4b;" />
                <div>
                  <div style="font-size:11.5px;font-weight:800;color:#1e1b4b;">Current Logo</div>
                  <div style="font-size:10px;color:#94a3b8;font-weight:600;">Active brand icon</div>
                </div>
              </div>
              <button type="button" class="act-pill act-delete" onclick="_settingsDraft.app_logo_url='';renderPage()">✕ Remove</button>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- ==================== 2. BONUS SETTINGS ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;">${SZ_SVG.gift}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Bonus Settings</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Signup &amp; referral rewards</div>
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#059669;display:inline-flex;">${SZ_SVG.userPlus}</span> SIGNUP BONUS (₹)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              class="input-field"
              value="${esc(d.signup_bonus)}"
              oninput="_settingsDraft.signup_bonus=Number(this.value)||0"
            />
            <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:5px;">ⓘ Credited automatically on new registration</div>
          </div>

          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#059669;display:inline-flex;">${SZ_SVG.share}</span> REFERRAL BONUS (₹)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              class="input-field"
              value="${esc(d.referral_bonus)}"
              oninput="_settingsDraft.referral_bonus=Number(this.value)||0"
            />
            <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:5px;">ⓘ Credited to referrer when someone uses their code</div>
          </div>
        </div>
      </div>

      <!-- ==================== 3. WITHDRAWAL LIMITS ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;">${SZ_SVG.handPay}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Withdrawal Limits</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Min &amp; max withdrawal amounts for users</div>
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#2563eb;display:inline-flex;">${SZ_SVG.arrowDown}</span> MINIMUM WITHDRAWAL (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              class="input-field"
              value="${esc(d.min_withdrawal)}"
              oninput="_settingsDraft.min_withdrawal=Number(this.value)||0"
            />
          </div>

          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#2563eb;display:inline-flex;">${SZ_SVG.arrowUp}</span> MAXIMUM WITHDRAWAL (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              class="input-field"
              value="${esc(d.max_withdrawal)}"
              oninput="_settingsDraft.max_withdrawal=Number(this.value)||0"
            />
          </div>
        </div>
      </div>

      <!-- ==================== 4. DEPOSIT LIMITS ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;">${SZ_SVG.wallet}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Deposit Limits</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Min &amp; max deposit amounts for users</div>
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#059669;display:inline-flex;">${SZ_SVG.arrowDown}</span> MINIMUM DEPOSIT (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              class="input-field"
              value="${esc(d.min_deposit)}"
              oninput="_settingsDraft.min_deposit=Number(this.value)||0"
            />
          </div>

          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#059669;display:inline-flex;">${SZ_SVG.arrowUp}</span> MAXIMUM DEPOSIT (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              class="input-field"
              value="${esc(d.max_deposit)}"
              oninput="_settingsDraft.max_deposit=Number(this.value)||0"
            />
          </div>
        </div>
        <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:8px;">ⓘ Used by the user app on the Add Cash page and checked again on the server.</div>
      </div>

      <!-- ==================== 5. SUPPORT LINKS & SOCIAL CHANNELS ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#fff7ed;color:#ea580c;display:flex;align-items:center;justify-content:center;">${SZ_SVG.headset}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Support Links &amp; Social Channels</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">WhatsApp, Telegram, Email &amp; community links shown in user app</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:11px;">
          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#16a34a;display:inline-flex;">${SZ_SVG.phone}</span> WHATSAPP LINK
            </label>
            <input type="text" class="input-field" value="${esc(d.whatsapp_link)}" placeholder="https://wa.me/919876543210" oninput="_settingsDraft.whatsapp_link=this.value" />
          </div>

          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#0284c7;display:inline-flex;">${SZ_SVG.send}</span> TELEGRAM LINK
            </label>
            <input type="text" class="input-field" value="${esc(d.telegram_link)}" placeholder="https://t.me/yourchannel" oninput="_settingsDraft.telegram_link=this.value" />
          </div>

          <div>
            <label class="field-label" style="display:flex;align-items:center;gap:5px;">
              <span style="color:#e11d48;display:inline-flex;">${SZ_SVG.mail}</span> EMAIL / MAILTO LINK
            </label>
            <input type="text" class="input-field" value="${esc(d.support_email)}" placeholder="mailto:support@yourapp.com" oninput="_settingsDraft.support_email=this.value" />
          </div>

          <div class="form-grid-3" style="margin-top:2px;">
            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#db2777;display:inline-flex;">${SZ_SVG.globe}</span> INSTAGRAM URL
              </label>
              <input type="text" class="input-field" value="${esc(d.instagram_link)}" placeholder="https://instagram.com/scrimzone" oninput="_settingsDraft.instagram_link=this.value" />
            </div>

            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#dc2626;display:inline-flex;">${SZ_SVG.globe}</span> YOUTUBE CHANNEL
              </label>
              <input type="text" class="input-field" value="${esc(d.youtube_link)}" placeholder="https://youtube.com/@scrimzone" oninput="_settingsDraft.youtube_link=this.value" />
            </div>

            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#4f46e5;display:inline-flex;">${SZ_SVG.globe}</span> DISCORD SERVER
              </label>
              <input type="text" class="input-field" value="${esc(d.discord_link)}" placeholder="https://discord.gg/scrimzone" oninput="_settingsDraft.discord_link=this.value" />
            </div>
          </div>
        </div>
      </div>

      <!-- ==================== 6. PAYMENT METHOD ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;">${SZ_SVG.handPay}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Payment Method</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Deposit method (Manual UPI / QR / UTR or ZapUPI Auto-Credit)</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:9px;margin-bottom:14px;">
          <!-- Manual UPI Card -->
          <div
            onclick="_settingsDraft.payment_gateway='manual';renderPage()"
            style="
              display:flex;align-items:center;justify-content:space-between;padding:12px 15px;border-radius:12px;cursor:pointer;
              border:1.5px solid ${d.payment_gateway === 'manual' ? '#8b5cf6' : '#e2e8f0'};
              background:${d.payment_gateway === 'manual' ? '#faf8ff' : '#fff'};
            "
          >
            <div style="display:flex;align-items:center;gap:11px;">
              <div style="width:32px;height:32px;border-radius:9px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;">${SZ_SVG.wallet}</div>
              <div>
                <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Manual UPI</div>
                <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Manual UPI ID &amp; QR Code</div>
              </div>
            </div>
            ${d.payment_gateway === 'manual'
              ? `<span style="background:#dcfce7;color:#15803d;font-size:10px;font-weight:800;padding:3px 10px;border-radius:999px;">Active</span>`
              : `<span style="font-size:10.5px;color:#94a3b8;font-weight:700;">Select</span>`}
          </div>

          <!-- ZapUPI Card -->
          <div
            onclick="_settingsDraft.payment_gateway='zapupi';renderPage()"
            style="
              display:flex;align-items:center;justify-content:space-between;padding:12px 15px;border-radius:12px;cursor:pointer;
              border:1.5px solid ${d.payment_gateway === 'zapupi' ? '#8b5cf6' : '#e2e8f0'};
              background:${d.payment_gateway === 'zapupi' ? '#faf8ff' : '#fff'};
            "
          >
            <div style="display:flex;align-items:center;gap:11px;">
              <div style="width:32px;height:32px;border-radius:9px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.bolt}</div>
              <div>
                <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;">ZapUPI</div>
                <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Automatic UPI gateway · auto-credit</div>
              </div>
            </div>
            ${d.payment_gateway === 'zapupi'
              ? `<span style="background:#dcfce7;color:#15803d;font-size:10px;font-weight:800;padding:3px 10px;border-radius:999px;">Active</span>`
              : `<span style="font-size:10.5px;color:#94a3b8;font-weight:700;">Select</span>`}
          </div>
        </div>

        ${d.payment_gateway === 'manual' ? `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#059669;font-weight:900;">@</span> MANUAL UPI ID
              </label>
              <input
                type="text"
                class="input-field"
                value="${esc(d.manual_upi_id)}"
                placeholder="yourname@okicici"
                oninput="_settingsDraft.manual_upi_id=this.value"
              />
            </div>

            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#059669;display:inline-flex;">${SZ_SVG.image}</span> PAYMENT QR CODE
              </label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:9px;">
                <button
                  type="button"
                  onclick="_settingsQrMode='url';renderPage()"
                  style="
                    padding:8px 12px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;
                    display:flex;align-items:center;justify-content:center;gap:6px;
                    border:1.5px solid ${_settingsQrMode === 'url' ? '#8b5cf6' : '#e2e8f0'};
                    background:${_settingsQrMode === 'url' ? '#f5f3ff' : '#fff'};
                    color:${_settingsQrMode === 'url' ? '#6d28d9' : '#475569'};
                  "
                >${SZ_SVG.link} Use URL</button>

                <button
                  type="button"
                  onclick="_settingsQrMode='upload';renderPage()"
                  style="
                    padding:8px 12px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;
                    display:flex;align-items:center;justify-content:center;gap:6px;
                    border:1.5px solid ${_settingsQrMode === 'upload' ? '#8b5cf6' : '#e2e8f0'};
                    background:${_settingsQrMode === 'upload' ? '#f5f3ff' : '#fff'};
                    color:${_settingsQrMode === 'upload' ? '#6d28d9' : '#475569'};
                  "
                >${SZ_SVG.cloud} Upload Image</button>
              </div>

              ${_settingsQrMode === 'url' ? `
                <input
                  type="url"
                  class="input-field"
                  value="${esc(d.manual_qr_url)}"
                  placeholder="https://example.com/qr.png"
                  oninput="_settingsDraft.manual_qr_url=this.value"
                  onblur="renderPage()"
                />
              ` : `
                <label style="
                  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
                  border:1.5px dashed #cbd5e1;border-radius:12px;padding:18px 14px;cursor:pointer;background:#fafbff;
                  text-align:center;
                ">
                  <span style="color:#6366f1;display:inline-flex;">${SZ_SVG.cloud}</span>
                  <span style="font-size:11.5px;font-weight:700;color:#64748b;">Click to upload UPI QR code image</span>
                  <input type="file" accept="image/*" style="display:none;" onchange="handleSettingsImageUpload(this.files[0], 'manual_qr_url')" />
                </label>
              `}

              ${d.manual_qr_url ? `
                <div style="margin-top:9px;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;border:1px solid #eef0f6;border-radius:10px;padding:8px 12px;">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <img src="${esc(d.manual_qr_url)}" alt="QR" style="width:42px;height:42px;border-radius:8px;object-fit:contain;background:#fff;border:1px solid #e2e8f0;" />
                    <span style="font-size:11.5px;font-weight:800;color:#1e1b4b;">Active Payment QR Code</span>
                  </div>
                  <button type="button" class="act-pill act-delete" onclick="_settingsDraft.manual_qr_url='';renderPage()">✕ Remove</button>
                </div>
              ` : ''}
            </div>
            <div style="font-size:10px;color:#94a3b8;font-weight:600;">ⓘ Manual deposits still need a UPI ID or QR set above. Only one method is active at a time.</div>
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.key}</span> ZAP KEY
              </label>
              <input
                type="text"
                class="input-field"
                value="${esc(d.zapupi_api_key)}"
                placeholder="Enter ZapUPI API Key"
                oninput="_settingsDraft.zapupi_api_key=this.value"
              />
              <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:5px;">ⓘ Found in your ZapUPI dashboard under <strong>API Keys &amp; Webhook</strong>. Kept private on the server — never shown to users.</div>
            </div>

            <div>
              <label class="field-label" style="display:flex;align-items:center;gap:5px;">
                <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.link}</span> WEBHOOK URL
              </label>
              <div style="display:flex;gap:8px;align-items:center;">
                <input
                  type="text"
                  class="input-field"
                  value="${esc(d.zapupi_webhook_url)}"
                  oninput="_settingsDraft.zapupi_webhook_url=this.value"
                  style="font-family:monospace;font-size:11.5px;"
                />
                <button
                  type="button"
                  class="btn-purple btn-sm"
                  style="padding:9px 14px;white-space:nowrap;"
                  onclick="navigator.clipboard.writeText(_settingsDraft.zapupi_webhook_url).then(()=>showToast('Webhook URL copied!'))"
                >${SZ_SVG.copy} Copy</button>
              </div>
              <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:6px;line-height:1.5;">
                ⓘ Paste this exact URL into the <strong>Webhook</strong> field of your ZapUPI dashboard.<br/>
                ⚡ With ZapUPI active, users pay on the secure gateway page and their wallet is credited <strong>automatically</strong> — no manual UTR approval needed.
              </div>
            </div>
          </div>
        `}
      </div>

      <!-- ==================== 7. PLATFORM CONTROLS (MAINTENANCE & FORCE UPDATE) ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#fef2f2;color:#dc2626;display:flex;align-items:center;justify-content:center;">${SZ_SVG.shield}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Platform Controls &amp; Version Enforcement</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Maintenance lock switch &amp; minimum supported app version</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <!-- Maintenance Mode Switch -->
          <div style="padding:12px 14px;border-radius:11px;border:1px solid ${d.maintenance_mode ? '#fecaca' : '#eef0f6'};background:${d.maintenance_mode ? '#fff5f5' : '#fafbff'};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Maintenance Mode (Platform Lock)</div>
                <div style="font-size:10.5px;color:#64748b;font-weight:600;">Show a clean maintenance screen to players during updates</div>
              </div>
              ${_renderSwitchToggleHtml('togMaintenance', d.maintenance_mode, '_settingsDraft.maintenance_mode=this.checked;renderPage()')}
            </div>

            ${d.maintenance_mode ? `
              <div style="margin-top:11px;">
                <label class="field-label">MAINTENANCE MESSAGE SHOWN TO PLAYERS</label>
                <input
                  type="text"
                  class="input-field"
                  value="${esc(d.maintenance_message)}"
                  placeholder="Server under scheduled maintenance. Back in 30 mins."
                  oninput="_settingsDraft.maintenance_message=this.value"
                />
              </div>
            ` : ''}
          </div>

          <!-- Force App Version Update Control -->
          <div style="padding:12px 14px;border-radius:11px;border:1px solid ${d.force_update_enabled ? '#ddd6fe' : '#eef0f6'};background:${d.force_update_enabled ? '#faf8ff' : '#fafbff'};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <div style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Force App Version Update</div>
                <div style="font-size:10.5px;color:#64748b;font-weight:600;">Prompt players on older versions to update before joining matches</div>
              </div>
              ${_renderSwitchToggleHtml('togForceUpdate', d.force_update_enabled, '_settingsDraft.force_update_enabled=this.checked;renderPage()')}
            </div>

            ${d.force_update_enabled ? `
              <div class="form-grid-2" style="margin-top:11px;">
                <div>
                  <label class="field-label">MINIMUM SUPPORTED VERSION</label>
                  <input
                    type="text"
                    class="input-field"
                    value="${esc(d.min_app_version)}"
                    placeholder="e.g. 2.4.0"
                    oninput="_settingsDraft.min_app_version=this.value"
                  />
                </div>
                <div>
                  <label class="field-label">UPDATE DOWNLOAD / STORE URL</label>
                  <input
                    type="url"
                    class="input-field"
                    value="${esc(d.app_update_url)}"
                    placeholder="https://scrimzone.pages.dev"
                    oninput="_settingsDraft.app_update_url=this.value"
                  />
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- ==================== 8. OPTIONAL TAX / COMMISSION & KYC COMPLIANCE (DEFAULT OFF) ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:16px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;">${SZ_SVG.percent}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Tax, Commission &amp; Compliance Modules</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Optional toggles (OFF by default — turn ON anytime you need)</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <!-- #3: Tax / TDS Deduction & Platform Commission Toggle (Default OFF) -->
          <div style="padding:12px 14px;border-radius:11px;border:1px solid ${d.tax_commission_enabled ? '#ddd6fe' : '#eef0f6'};background:${d.tax_commission_enabled ? '#faf8ff' : '#fafbff'};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <div style="display:flex;align-items:center;gap:7px;">
                  <span style="font-size:12.5px;font-weight:800;color:#1e1b4b;">Tax / TDS Deduction &amp; Platform Commission</span>
                  <span style="font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;background:${d.tax_commission_enabled ? '#dcfce7' : '#f1f5f9'};color:${d.tax_commission_enabled ? '#15803d' : '#64748b'};">
                    ${d.tax_commission_enabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div style="font-size:10.5px;color:#64748b;font-weight:600;">Configure platform fee (%) and TDS deduction (%) on net winnings</div>
              </div>
              ${_renderSwitchToggleHtml('togTaxComm', d.tax_commission_enabled, '_settingsDraft.tax_commission_enabled=this.checked;renderPage()')}
            </div>

            ${d.tax_commission_enabled ? `
              <div class="form-grid-2" style="margin-top:11px;">
                <div>
                  <label class="field-label">PLATFORM COMMISSION FEE (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    class="input-field"
                    value="${esc(d.platform_commission_pct)}"
                    oninput="_settingsDraft.platform_commission_pct=Number(this.value)||0"
                  />
                  <div class="field-help">Applies to eSports settings (Ludo commission is managed in Ludo Engine)</div>
                </div>
                <div>
                  <label class="field-label">TDS DEDUCTION RATE ON WINNINGS (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    class="input-field"
                    value="${esc(d.tds_deduction_pct)}"
                    oninput="_settingsDraft.tds_deduction_pct=Number(this.value)||0"
                  />
                </div>
              </div>
            ` : ''}
          </div>

          <!-- #4: KYC & Age Verification Enforcement Toggle (Default OFF) -->
          <div style="padding:12px 14px;border-radius:11px;border:1px solid ${d.kyc_compliance_enabled ? '#ddd6fe' : '#eef0f6'};background:${d.kyc_compliance_enabled ? '#faf8ff' : '#fafbff'};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <div style="display:flex;align-items:center;gap:7px;">
                  <span style="font-size:12.5px;font-weight:800;color:#1e1b4b;">KYC &amp; 18+ Age Verification Enforcement</span>
                  <span style="font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;background:${d.kyc_compliance_enabled ? '#dcfce7' : '#f1f5f9'};color:${d.kyc_compliance_enabled ? '#15803d' : '#64748b'};">
                    ${d.kyc_compliance_enabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div style="font-size:10.5px;color:#64748b;font-weight:600;">Enforce PAN KYC before payouts &amp; 18+ confirmation on signup</div>
              </div>
              ${_renderSwitchToggleHtml('togKycComp', d.kyc_compliance_enabled, '_settingsDraft.kyc_compliance_enabled=this.checked;renderPage()')}
            </div>

            ${d.kyc_compliance_enabled ? `
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:11px;">
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#1e1b4b;cursor:pointer;background:#fff;border:1px solid #e2e8f0;padding:8px 11px;border-radius:9px;">
                  <input type="checkbox" ${d.require_kyc_withdrawal ? 'checked' : ''} onchange="_settingsDraft.require_kyc_withdrawal=this.checked" style="width:15px;height:15px;accent-color:#7c3aed;" />
                  Mandatory PAN KYC verification before withdrawal
                </label>
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#1e1b4b;cursor:pointer;background:#fff;border:1px solid #e2e8f0;padding:8px 11px;border-radius:9px;">
                  <input type="checkbox" ${d.require_age_18_popup ? 'checked' : ''} onchange="_settingsDraft.require_age_18_popup=this.checked" style="width:15px;height:15px;accent-color:#7c3aed;" />
                  Show 18+ Age Restriction confirmation pop-up on signup
                </label>
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- ==================== 9. ABOUT US ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:14px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#f3e8ff;color:#7c3aed;display:flex;align-items:center;justify-content:center;font-weight:900;">ⓘ</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">About Us</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Shown in user profile → About Us page</div>
          </div>
        </div>

        <label class="field-label" style="display:flex;align-items:center;gap:5px;">
          <span style="color:#7c3aed;display:inline-flex;">${SZ_SVG.editBox}</span> ABOUT US CONTENT
        </label>
        <textarea
          class="input-field"
          rows="4"
          placeholder="Write about your platform, mission, and what makes you special..."
          oninput="_settingsDraft.about_us=this.value"
          style="resize:vertical;"
        >${esc(d.about_us)}</textarea>
        <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:6px;">ⓘ Leave blank to keep it empty / hide content in user app</div>
      </div>

      <!-- ==================== 10. PRIVACY POLICY & TERMS ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:18px 20px;">
        <div style="display:flex;align-items:center;gap:11px;margin-bottom:14px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#fef3c7;color:#d97706;display:flex;align-items:center;justify-content:center;">${SZ_SVG.shield}</div>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:#1e1b4b;">Privacy Policy &amp; Terms</div>
            <div style="font-size:10.5px;color:#94a3b8;font-weight:600;">Shown in user profile → Privacy Policy page</div>
          </div>
        </div>

        <label class="field-label" style="display:flex;align-items:center;gap:5px;">
          <span style="color:#d97706;display:inline-flex;">${SZ_SVG.editBox}</span> PRIVACY POLICY CONTENT
        </label>
        <textarea
          class="input-field"
          rows="5"
          placeholder="Write your privacy policy, terms & rules here..."
          oninput="_settingsDraft.privacy_policy=this.value"
          style="resize:vertical;"
        >${esc(d.privacy_policy)}</textarea>
        <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-top:6px;">ⓘ Leave blank to keep it empty / hide content in user app</div>
      </div>

      <!-- ==================== EXPLICIT SAVE BAR ==================== -->
      <div class="panel-card" style="margin-bottom:0;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#faf8ff;border:1px solid #ddd6fe;">
        <div style="font-size:11.5px;color:#475569;font-weight:600;">
          Changes are only applied to the live User App after clicking <strong>Save Platform Settings</strong>.
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="btn-purple btn-sm btn-outline" onclick="_initSettingsDraft(true);renderPage();showToast('Reset unsaved changes.')">
            Reset
          </button>
          <button
            id="savePlatformSettingsBtn"
            type="button"
            class="btn-purple"
            style="width:auto;padding:10px 22px;display:inline-flex;align-items:center;gap:7px;"
            onclick="saveAllPlatformSettings()"
            ${_settingsSaving ? 'disabled' : ''}
          >
            ${SZ_SVG.save} ${_settingsSaving ? 'Saving Settings...' : 'Save Platform Settings'}
          </button>
        </div>
      </div>

    </div>
  `;
}

function _settingsDisabledAttr() {
  return _settingsSaving ? 'disabled' : '';
}

async function handleSettingsImageUpload(file, fieldKey) {
  if (!file) return;
  try {
    showToast('Uploading image...');
    const url = await uploadMediaImage(file, 'settings');
    _settingsDraft[fieldKey] = url;
    showToast('Image uploaded! Click Save Platform Settings to apply.');
    renderPage();
  } catch (err) {
    showToast(err.message || 'Upload failed.', 'err');
  }
}

async function saveAllPlatformSettings() {
  if (_settingsSaving || !state.isSuperAdmin) return;
  const d = _initSettingsDraft(false);

  if (d.min_withdrawal > d.max_withdrawal) {
    return showToast('Minimum withdrawal cannot exceed maximum withdrawal.', 'err');
  }
  if (d.min_deposit > d.max_deposit) {
    return showToast('Minimum deposit cannot exceed maximum deposit.', 'err');
  }

  _settingsSaving = true;
  renderPage();

  const payload = {
    id: 1,
    brand_name: (d.brand_name || 'ScrimZone').trim(),
    app_logo_url: (d.app_logo_url || '').trim(),
    signup_bonus: Number(d.signup_bonus) || 0,
    referral_bonus: Number(d.referral_bonus) || 0,
    min_withdrawal: Number(d.min_withdrawal) || 1,
    max_withdrawal: Number(d.max_withdrawal) || 500,
    min_deposit: Number(d.min_deposit) || 1,
    max_deposit: Number(d.max_deposit) || 1000,
    whatsapp_link: (d.whatsapp_link || '').trim(),
    whatsapp_url: (d.whatsapp_link || '').trim(),
    telegram_link: (d.telegram_link || '').trim(),
    telegram_url: (d.telegram_link || '').trim(),
    support_email: (d.support_email || '').trim(),
    instagram_link: (d.instagram_link || '').trim(),
    youtube_link: (d.youtube_link || '').trim(),
    discord_link: (d.discord_link || '').trim(),
    payment_gateway: d.payment_gateway === 'zapupi' ? 'zapupi' : 'manual',
    manual_upi_id: (d.manual_upi_id || '').trim(),
    upi_id: (d.manual_upi_id || '').trim(),
    manual_qr_url: (d.manual_qr_url || '').trim(),
    upi_qr_url: (d.manual_qr_url || '').trim(),
    zapupi_api_key: '', // Stored exclusively in Super-Admin app_secrets
    zapupi_webhook_url: (d.zapupi_webhook_url || '').trim(),
    maintenance_mode: Boolean(d.maintenance_mode),
    maintenance_message: (d.maintenance_message || '').trim(),
    force_update_enabled: Boolean(d.force_update_enabled),
    min_app_version: (d.min_app_version || '1.0.0').trim(),
    app_update_url: (d.app_update_url || '').trim(),
    tax_commission_enabled: Boolean(d.tax_commission_enabled),
    platform_commission_pct: Number(d.platform_commission_pct) || 0,
    tds_deduction_pct: Number(d.tds_deduction_pct) || 0,
    kyc_compliance_enabled: Boolean(d.kyc_compliance_enabled),
    require_kyc_withdrawal: Boolean(d.require_kyc_withdrawal),
    require_age_18_popup: Boolean(d.require_age_18_popup),
    about_us: d.about_us || '',
    privacy_policy: d.privacy_policy || '',
  };

  const zapKey = (d.zapupi_api_key || '').trim();

  try {
    if (zapKey || state.secrets?.zapupi_api_key) {
      const secRes = await sb.from('app_secrets').upsert({ id: 1, zapupi_api_key: zapKey, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (secRes.error) {
        throw new Error('Could not save ZapUPI key securely to app_secrets. Run scrimzone-v4.0-pro-security-and-referrals.sql in Supabase first.');
      }
      state.secrets = { ...(state.secrets || {}), zapupi_api_key: zapKey };
    }

    let { error } = await sb.from('app_settings').upsert(payload, { onConflict: 'id' });
    if (error && /upi_id|upi_qr_url|telegram_url|whatsapp_url/i.test(error.message || '')) {
      const { upi_id, upi_qr_url, telegram_url, whatsapp_url, ...fallbackPayload } = payload;
      const retry = await sb.from('app_settings').upsert(fallbackPayload, { onConflict: 'id' });
      error = retry.error;
    }
    if (error) throw error;

    state.settings = { ...(state.settings || {}), ...payload, zapupi_api_key: zapKey };
    document.getElementById('sidebarBrandName').textContent = payload.brand_name;
    _initSettingsDraft(true);
    showToast('Platform settings saved & applied live!');
    logActivity('settings', 'Updated global App Settings', 'App Settings');
    await syncAllData(false);
  } catch (err) {
    showToast(err.message || 'Failed to save settings. Run the App Settings SQL first.', 'err');
  } finally {
    _settingsSaving = false;
    renderPage();
  }
}
