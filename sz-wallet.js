// ============================================================================
// SCRIMZONE PLAYER MODULE — WALLET, DEPOSIT PROOF & WITHDRAWALS
// ============================================================================

    function openWalletModal() {
      if (!requireLogin('Sign in to view your wallet and add/redeem PlayCoins.')) return;
      const p = state.profile;
      openModal('My Wallet', `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div style="text-align:center;">
            <div class="text-xs text-muted">TOTAL BALANCE</div>
            <div class="flex-center gap-8 mt-6" style="font-size:28px;font-weight:900;color:var(--gold);">
              <span class="coin-badge">C</span>${getTotalCoins()}
            </div>
          </div>
          <div class="wallet-grid">
            <div class="wallet-box"><div class="font-black text-gold">${p.deposited_coins}</div><div class="text-xs text-muted mt-6">Deposited</div><div style="font-size:9px;color:#94a3b8;margin-top:2px;">Play Only</div></div>
            <div class="wallet-box"><div class="font-black text-green">${p.winning_coins}</div><div class="text-xs text-muted mt-6">Winning</div><div style="font-size:9px;color:#6ee7b7;margin-top:2px;">Withdrawable</div></div>
            <div class="wallet-box"><div class="font-black" style="color:#c4b5fd;">${p.bonus_coins}</div><div class="text-xs text-muted mt-6">Bonus</div><div style="font-size:9px;color:#94a3b8;margin-top:2px;">Rewards</div></div>
          </div>
          ${Number(p.pending_recovery) > 0 ? `
            <div style="background:rgba(245,158,11,0.13);border:1px solid rgba(251,191,36,0.45);border-radius:10px;padding:9px 11px;">
              <div class="flex-between gap-6">
                <span class="text-xs font-bold text-gold">Pending Auto-Recovery</span>
                <span class="font-black text-red" style="font-size:12.5px;">₹${Number(p.pending_recovery)}</span>
              </div>
              <div class="text-xs mt-6" style="color:#fde68a;line-height:1.4;">
                ${esc(p.pending_recovery_reason || 'Previous match scoreboard prize reversal')}. Will auto-deduct from your next Deposit or Match Winning.
              </div>
            </div>` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button class="btn-primary" onclick="openDepositModal()">+ Add Coins</button>
            <button class="btn-purple" onclick="openWithdrawModal()">Redeem Coins</button>
          </div>
        </div>
      `);
    }

    let _depSelectedProofFile = null;

    function openDepositModal() {
      if (!requireLogin('Sign in to deposit PlayCoins.')) return;
      _depSelectedProofFile = null;
      const upi = state.settings.manual_upi_id || state.settings.upi_id || '';
      const qr = state.settings.manual_qr_url || state.settings.upi_qr_url || '';
      const minDep = Number(state.settings.min_deposit) || 10;
      const maxDep = Number(state.settings.max_deposit) || 0;
      const presets = [20, 50, 100, 200, 500, 1000].filter((a) => a >= minDep && (maxDep <= 0 || a <= maxDep));
      const latestDep = (state.deposits || [])[0];
      const latestStrip = latestDep && (latestDep.status === 'pending' || latestDep.status === 'rejected')
        ? `<div style="background:${latestDep.status === 'rejected' ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)'};border:1px solid ${latestDep.status === 'rejected' ? 'rgba(239,68,68,0.38)' : 'rgba(251,191,36,0.38)'};border-radius:10px;padding:9px 11px;">
             <div class="flex-between gap-6">
               <span class="text-xs font-bold" style="color:${latestDep.status === 'rejected' ? '#fca5a5' : '#fde047'};">Last Deposit (${latestDep.amount} C)</span>
               <span class="status-pill st-${esc(latestDep.status)}">${esc(latestDep.status)}</span>
             </div>
             ${latestDep.admin_note ? `<div class="text-xs mt-6" style="color:#fecaca;">Reason: ${esc(latestDep.admin_note)}</div>` : ''}
           </div>`
        : '';

      openModal('Add PlayCoins (UPI)', `
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${latestStrip}
          <div class="card" style="background:var(--bg-app);padding:12px;">
            <div class="text-xs text-muted font-bold">STEP 1: PAY VIA UPI / GPAY / PHONEPE</div>
            ${upi
              ? `<div class="flex-between mt-6">
                   <strong class="text-gold" style="font-size:13.5px;">${esc(upi)}</strong>
                   <button class="btn-ghost" style="padding:5px 10px;font-size:11px;" onclick="copyText('${escJs(upi)}', 'UPI ID copied!')">Copy UPI</button>
                 </div>`
              : `<div class="text-xs text-muted mt-6">Official UPI ID is being configured in Admin Settings.</div>`
            }
            ${qr ? `<div style="text-align:center;margin-top:10px;"><img src="${esc(qr)}" alt="UPI QR" style="max-width:170px;border-radius:10px;border:1px solid var(--border-strong);" /></div>` : ''}
          </div>

          <div class="text-xs text-muted font-bold">STEP 2: SUBMIT PAYMENT DETAILS</div>
          <div>
            <label class="text-xs text-muted font-bold">AMOUNT (MIN ₹${minDep}${maxDep > 0 ? ` • MAX ₹${maxDep}` : ''})</label>
            ${presets.length ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;margin-bottom:6px;">
                ${presets.map((a) => `
                  <button type="button" class="ign-chip" style="padding:5px 11px;" onclick="selectDepositPreset(${a})">₹${a}</button>
                `).join('')}
              </div>` : ''}
            <input id="depAmount" type="number" min="${minDep}" ${maxDep > 0 ? `max="${maxDep}"` : ''} class="form-input" placeholder="e.g. ${presets[0] || minDep}" />
            ${upi ? `<button type="button" class="btn-purple w-full mt-6" onclick="launchUpiPayApp()">⚡ Pay via UPI App (GPay / PhonePe / Paytm)</button>` : ''}
          </div>
          <div>
            <label class="text-xs text-muted font-bold">12-DIGIT UTR / REFERENCE NUMBER</label>
            <input id="depUtr" class="form-input" maxlength="24" placeholder="Enter 12-digit UTR (e.g. 432198765432)" oninput="onDepositUtrInput(this)" style="font-family:monospace;letter-spacing:0.5px;" />
            <div id="depUtrHint" class="text-xs text-muted mt-6">Enter your exact 12-digit UTR (min 10 alphanumeric chars).</div>
          </div>
          <div>
            <label class="text-xs text-muted font-bold">PAYMENT SCREENSHOT (RECOMMENDED FOR FAST APPROVAL)</label>
            <input id="depProofFile" type="file" accept="image/png,image/jpeg,image/webp" onchange="onDepositProofChange(this)" style="display:none;" />
            <div id="depProofBox" style="margin-top:6px;">
              <button type="button" class="btn-ghost w-full" style="border:1px dashed var(--border-strong);padding:10px;font-size:12px;" onclick="document.getElementById('depProofFile')?.click()">
                📸 Upload Payment Screenshot (Optional • Max 5 MB)
              </button>
            </div>
          </div>
          <button id="depSubmitBtn" class="btn-primary w-full" onclick="submitDepositRequest()">Submit Deposit Request</button>
          <p class="text-xs text-muted">Coins are credited to your Deposited Wallet once verified by Admin.</p>
        </div>
      `);
    }

    function selectDepositPreset(amt) {
      const inp = document.getElementById('depAmount');
      if (inp) inp.value = String(amt);
    }

    function onDepositUtrInput(inp) {
      if (!inp) return;
      const cleaned = String(inp.value || '').replace(/\s+/g, '').toUpperCase();
      if (inp.value !== cleaned) inp.value = cleaned;
      const hint = document.getElementById('depUtrHint');
      if (!hint) return;
      if (!cleaned) {
        hint.className = 'text-xs text-muted mt-6';
        hint.textContent = 'Enter your exact 12-digit UTR (min 10 alphanumeric chars).';
      } else if (/^\d{12}$/.test(cleaned)) {
        hint.className = 'text-xs text-green font-bold mt-6';
        hint.textContent = '✓ Valid 12-digit UPI UTR format';
      } else if (/^[A-Z0-9]{10,24}$/.test(cleaned)) {
        hint.className = 'text-xs text-gold font-bold mt-6';
        hint.textContent = '✓ Reference accepted (12-digit numeric UTR verifies fastest)';
      } else {
        hint.className = 'text-xs text-red font-bold mt-6';
        hint.textContent = 'Must be 10–24 letters/numbers with no spaces or symbols.';
      }
    }

    function onDepositProofChange(input) {
      const box = document.getElementById('depProofBox');
      const file = input?.files?.[0];
      if (!file) return;
      if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type || '')) {
        input.value = '';
        return showToast('Please select a JPG, PNG, or WEBP screenshot.', 'error');
      }
      if (file.size > 5 * 1024 * 1024) {
        input.value = '';
        return showToast('Screenshot must be 5 MB or smaller.', 'error');
      }
      _depSelectedProofFile = file;
      const url = URL.createObjectURL(file);
      if (box) {
        box.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px;border-radius:10px;border:1px solid var(--border-strong);background:var(--bg-app);">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;">
              <img src="${url}" alt="Proof preview" style="width:44px;height:44px;object-fit:cover;border-radius:8px;flex-shrink:0;" />
              <div style="min-width:0;">
                <div class="text-xs font-bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(file.name)}</div>
                <div class="text-xs text-green">Ready to upload</div>
              </div>
            </div>
            <button type="button" class="btn-ghost" style="padding:4px 9px;font-size:11px;color:#fca5a5;" onclick="clearDepositProof()">Remove</button>
          </div>`;
      }
    }

    function clearDepositProof() {
      _depSelectedProofFile = null;
      const inp = document.getElementById('depProofFile');
      if (inp) inp.value = '';
      const box = document.getElementById('depProofBox');
      if (box) {
        box.innerHTML = `
          <button type="button" class="btn-ghost w-full" style="border:1px dashed var(--border-strong);padding:10px;font-size:12px;" onclick="document.getElementById('depProofFile')?.click()">
            📸 Upload Payment Screenshot (Optional • Max 5 MB)
          </button>`;
      }
    }

    function launchUpiPayApp() {
      const upi = state.settings.manual_upi_id || state.settings.upi_id || '';
      if (!upi) return showToast('UPI ID not configured yet.', 'error');
      const amt = parseInt(document.getElementById('depAmount')?.value, 10) || (Number(state.settings.min_deposit) || 20);
      const brand = encodeURIComponent(state.settings.brand_name || 'ScrimZone');
      const uri = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${brand}&am=${amt}&cu=INR&tn=${encodeURIComponent('ScrimZone PlayCoins')}`;
      window.location.href = uri;
    }

    async function submitDepositRequest() {
      const amt = parseInt(document.getElementById('depAmount').value, 10);
      const utr = String(document.getElementById('depUtr').value || '').replace(/\s+/g, '').toUpperCase();
      const minDep = Number(state.settings.min_deposit) || 10;
      const maxDep = Number(state.settings.max_deposit) || 0;
      const btn = document.getElementById('depSubmitBtn');

      if (!amt || amt < minDep) return showToast(`Minimum deposit is ₹${minDep}.`, 'error');
      if (maxDep > 0 && amt > maxDep) return showToast(`Maximum single deposit is ₹${maxDep}.`, 'error');
      if (!/^[A-Z0-9]{10,24}$/.test(utr)) {
        return showToast('Enter a valid 10–24 char UTR / Reference number (no spaces).', 'error');
      }

      btn.disabled = true;
      btn.textContent = _depSelectedProofFile ? 'Uploading proof...' : 'Submitting...';

      let proofUrl = '';
      if (_depSelectedProofFile) {
        try {
          const rawExt = (_depSelectedProofFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
          const ext = ['png', 'jpg', 'jpeg', 'webp'].includes(rawExt) ? rawExt : 'jpg';
          const path = `deposit-proofs/${state.profile.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const upRes = await sb.storage.from('media').upload(path, _depSelectedProofFile, {
            cacheControl: '3600',
            upsert: false,
            contentType: _depSelectedProofFile.type || 'image/jpeg',
          });
          if (upRes.error) throw upRes.error;
          const pub = sb.storage.from('media').getPublicUrl(path);
          proofUrl = pub?.data?.publicUrl || '';
        } catch (upErr) {
          btn.disabled = false;
          btn.textContent = 'Submit Deposit Request';
          return showToast(`Could not upload screenshot: ${upErr.message || 'Try again'}`, 'error');
        }
      }

      btn.textContent = 'Submitting request...';
      const payload = {
        user_id: state.profile.id,
        amount: amt,
        utr_number: utr,
        payment_method: 'manual',
        status: 'pending',
      };
      if (proofUrl) {
        payload.screenshot_url = proofUrl;
        payload.proof_url = proofUrl;
      }

      const { error } = await sb.from('deposit_requests').insert(payload);

      if (error) {
        btn.disabled = false;
        btn.textContent = 'Submit Deposit Request';
        const msg = error.code === '23505' ? 'This UTR number was already submitted.' : error.message;
        return showToast(msg, 'error');
      }

      _depSelectedProofFile = null;
      closeModal();
      showToast(proofUrl ? 'Deposit & proof submitted! Pending Admin verification.' : 'Deposit submitted! Pending Admin verification.', 'success');
      await syncAllData();
    }

    function _getSavedWithdrawInfo() {
      const latestUpi = (state.withdrawals || []).find((w) => (w.upi_id || '').trim());
      const latestBank = (state.withdrawals || []).find((w) => w.bank_details && w.bank_details.account_no);
      let local = {};
      try { local = JSON.parse(localStorage.getItem('sz_saved_wd_v1') || '{}') || {}; } catch {}
      return {
        upi_id: local.upi_id || latestUpi?.upi_id || '',
        holder_name: local.holder_name || latestBank?.bank_details?.holder_name || '',
        account_no: local.account_no || latestBank?.bank_details?.account_no || '',
        ifsc: local.ifsc || latestBank?.bank_details?.ifsc || '',
      };
    }

    function openWithdrawModal() {
      if (!requireLogin('Sign in to redeem your Winning Coins.')) return;
      const win = Number(state.profile.winning_coins) || 0;
      const minWd = Number(state.settings.min_withdrawal) || 10;
      const maxWd = Number(state.settings.max_withdrawal) || 0;
      const cap = maxWd > 0 ? Math.min(win, maxWd) : win;
      const saved = _getSavedWithdrawInfo();
      const latestWd = (state.withdrawals || [])[0];
      const latestStrip = latestWd && (latestWd.status === 'pending' || latestWd.status === 'rejected')
        ? `<div style="background:${latestWd.status === 'rejected' ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)'};border:1px solid ${latestWd.status === 'rejected' ? 'rgba(239,68,68,0.38)' : 'rgba(251,191,36,0.38)'};border-radius:10px;padding:9px 11px;">
             <div class="flex-between gap-6">
               <span class="text-xs font-bold" style="color:${latestWd.status === 'rejected' ? '#fca5a5' : '#fde047'};">Last Payout (${latestWd.amount} C)</span>
               <span class="status-pill st-${esc(latestWd.status)}">${esc(latestWd.status)}</span>
             </div>
             ${latestWd.admin_note ? `<div class="text-xs mt-6" style="color:#fecaca;">Reason: ${esc(latestWd.admin_note)}</div>` : ''}
           </div>`
        : '';

      const wdChips = [...new Set([minWd, 100, 200, 500, cap].filter((v) => v >= minWd && v <= cap))];

      openModal('Redeem Winning Coins', `
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${latestStrip}
          <div class="flex-between text-xs text-muted">
            <span>Winning Balance: <strong class="text-green">${win} C</strong></span>
            <span>Min ₹${minWd}${maxWd > 0 ? ` • Max ₹${maxWd}` : ''}</span>
          </div>
          <div>
            <label class="text-xs text-muted font-bold">METHOD</label>
            <select id="wdMethod" class="form-input" onchange="toggleWdFields()">
              <option value="upi">Instant UPI Transfer</option>
              <option value="bank">Bank Transfer (IMPS/NEFT)</option>
            </select>
          </div>
          <div id="wdUpiWrap">
            <label class="text-xs text-muted font-bold">YOUR UPI ID</label>
            <input id="wdUpi" class="form-input" value="${esc(saved.upi_id)}" placeholder="e.g. player@okaxis" />
          </div>
          <div id="wdBankWrap" style="display:none;flex-direction:column;gap:8px;">
            <div>
              <label class="text-xs text-muted font-bold">ACCOUNT HOLDER NAME</label>
              <input id="wdBankName" class="form-input" value="${esc(saved.holder_name)}" placeholder="Full Name" />
            </div>
            <div>
              <label class="text-xs text-muted font-bold">ACCOUNT NUMBER</label>
              <input id="wdBankAcc" class="form-input" value="${esc(saved.account_no)}" placeholder="Bank Account Number" />
            </div>
            <div>
              <label class="text-xs text-muted font-bold">IFSC CODE</label>
              <input id="wdBankIfsc" class="form-input" value="${esc(saved.ifsc)}" placeholder="e.g. SBIN0001234" style="text-transform:uppercase;" />
            </div>
          </div>
          <div>
            <label class="text-xs text-muted font-bold">COINS TO REDEEM (MIN ${minWd}${maxWd > 0 ? ` • MAX ${maxWd}` : ''})</label>
            ${wdChips.length ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;margin-bottom:6px;">
                ${wdChips.map((v) => `
                  <button type="button" class="ign-chip" style="padding:5px 11px;" onclick="selectWithdrawPreset(${v})">₹${v}</button>
                `).join('')}
              </div>` : ''}
            <input id="wdAmount" type="number" min="${minWd}" ${cap > 0 ? `max="${cap}"` : ''} class="form-input" value="${win >= minWd ? minWd : ''}" placeholder="Enter amount" oninput="updateWithdrawPreview()" />
          </div>
          <div id="wdFeePreview" class="card" style="background:var(--bg-app);padding:10px 12px;"></div>
          <button id="wdSubmitBtn" class="btn-primary w-full" ${win < minWd ? 'disabled' : ''} onclick="submitWithdrawal()">
            ${win < minWd ? `Need at least ${minWd} Winning Coins` : 'Request Payout'}
          </button>
        </div>
      `);
      updateWithdrawPreview();
    }

    function selectWithdrawPreset(val) {
      const inp = document.getElementById('wdAmount');
      if (inp) inp.value = String(val);
      updateWithdrawPreview();
    }

    function updateWithdrawPreview() {
      const box = document.getElementById('wdFeePreview');
      if (!box) return;
      const amt = Math.max(0, parseInt(document.getElementById('wdAmount')?.value, 10) || 0);
      const taxOn = Boolean(state.settings.tax_commission_enabled);
      const feePct = taxOn ? (Number(state.settings.platform_commission_pct) || 0) : 0;
      const fee = Math.round((amt * feePct) / 100);
      const net = Math.max(0, amt - fee);
      box.innerHTML = `
        <div class="flex-between text-xs"><span class="text-muted">Requested Amount</span><strong>₹${amt}</strong></div>
        <div class="flex-between text-xs mt-6"><span class="text-muted">Platform Fee</span><strong class="${fee > 0 ? 'text-gold' : 'text-green'}">${fee > 0 ? `-₹${fee} (${feePct}%)` : '₹0 (Free)'}</strong></div>
        <div class="flex-between text-xs mt-6" style="padding-top:6px;border-top:1px solid var(--border-subtle);"><span class="font-bold">You Receive</span><strong class="text-green" style="font-size:13.5px;">₹${net}</strong></div>
      `;
    }

    function toggleWdFields() {
      const m = document.getElementById('wdMethod').value;
      document.getElementById('wdUpiWrap').style.display = m === 'upi' ? 'block' : 'none';
      document.getElementById('wdBankWrap').style.display = m === 'bank' ? 'flex' : 'none';
    }

    async function submitWithdrawal() {
      const method = document.getElementById('wdMethod').value;
      const amount = parseInt(document.getElementById('wdAmount').value, 10);
      const upi_id = (document.getElementById('wdUpi')?.value || '').trim().toLowerCase();
      const minWd = Number(state.settings.min_withdrawal) || 10;
      const maxWd = Number(state.settings.max_withdrawal) || 0;
      if (!amount || amount < minWd) return showToast(`Minimum withdrawal is ${minWd} C.`, 'error');
      if (maxWd > 0 && amount > maxWd) return showToast(`Maximum withdrawal is ${maxWd} C.`, 'error');
      if (state.settings.kyc_compliance_enabled && state.settings.require_kyc_withdrawal && String(state.profile?.kyc_status || '').toLowerCase() !== 'verified') {
        return showToast('KYC verification is required before withdrawing.', 'error');
      }
      if (method === 'upi' && !/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/i.test(upi_id)) {
        return showToast('Enter a valid UPI ID (e.g. name@okaxis).', 'error');
      }
      const bank_details = method === 'bank'
        ? {
            holder_name: (document.getElementById('wdBankName')?.value || '').trim(),
            account_no: (document.getElementById('wdBankAcc')?.value || '').replace(/\s+/g, '').trim(),
            ifsc: (document.getElementById('wdBankIfsc')?.value || '').replace(/\s+/g, '').trim().toUpperCase(),
          }
        : {};

      if (method === 'bank') {
        if (!bank_details.holder_name || bank_details.holder_name.length < 2) {
          return showToast('Enter valid account holder name.', 'error');
        }
        if (!/^\d{8,20}$/.test(bank_details.account_no)) {
          return showToast('Enter a valid 8–20 digit bank account number.', 'error');
        }
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank_details.ifsc)) {
          return showToast('Enter a valid 11-character IFSC code (e.g. SBIN0001234).', 'error');
        }
      }

      const btn = document.getElementById('wdSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Processing...';

      const { error } = await sb.rpc('request_withdrawal', {
        p_amount: amount,
        p_method: method,
        p_upi_id: method === 'upi' ? upi_id : '',
        p_bank_details: bank_details,
      });

      if (error) {
        btn.disabled = false;
        btn.textContent = 'Request Payout';
        return showToast(error.message, 'error');
      }

      try {
        const prev = JSON.parse(localStorage.getItem('sz_saved_wd_v1') || '{}') || {};
        localStorage.setItem('sz_saved_wd_v1', JSON.stringify({
          ...prev,
          ...(method === 'upi' ? { upi_id } : bank_details),
        }));
      } catch {}

      closeModal();
      showToast(`Withdrawal request for ${amount} C submitted!`, 'success');
      await syncAllData();
    }
