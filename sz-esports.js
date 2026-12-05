// ============================================================================
// SCRIMZONE PLAYER MODULE — ESPORTS MATCHES, JOIN SLOTS & MATCH HUB
// ============================================================================

    // =========================================================================
    // 7. GAME MATCHES OVERLAY & ATOMIC 2-STEP SLOT SELECTION
    // =========================================================================
    function renderWatchMatchBtn(tour, fullWidth = false) {
      const url = String(tour?.watch_url || '').trim();
      if (!url || !/^https?:\/\//i.test(url)) return '';
      const isLive = String(tour?.status || '').toLowerCase() === 'ongoing';
      const label = isLive ? 'Watch Live' : 'Watch Match';
      if (fullWidth) {
        return `
          <button
            type="button"
            onclick="event.stopPropagation();openSafeUrl('${escJs(url)}')"
            style="
              width:100%;padding:9px 14px;border-radius:11px;font-size:12px;font-weight:800;
              background:linear-gradient(135deg,#ef4444,#b91c1c);color:#ffffff;
              display:inline-flex;align-items:center;justify-content:center;gap:7px;
              box-shadow:0 4px 12px rgba(239,68,68,0.34);
            "
          >${isLive ? '<span class="live-dot" style="background:#fff;"></span>' : '<span>▶</span>'}<span>${label}</span></button>`;
      }
      return `
        <button
          type="button"
          onclick="event.stopPropagation();openSafeUrl('${escJs(url)}')"
          style="
            padding:4px 9px;border-radius:8px;font-size:10.5px;font-weight:800;
            background:linear-gradient(135deg,#ef4444,#dc2626);color:#ffffff;
            display:inline-flex;align-items:center;gap:4px;
            box-shadow:0 2px 8px rgba(239,68,68,0.3);
          "
        >▶ ${label}</button>`;
    }

    function getMatchCountdownInfo(m) {
      if (!m) return null;
      const st = String(m.status || 'Upcoming');
      if (st === 'Ongoing') return { text: 'LIVE NOW', color: '#6ee7b7', bg: 'rgba(16,185,129,0.2)', border: 'rgba(16,185,129,0.45)' };
      if (st === 'Under Review') return { text: 'UNDER REVIEW', color: '#fde047', bg: 'rgba(251,191,36,0.18)', border: 'rgba(251,191,36,0.45)' };
      if (st !== 'Upcoming') return null;

      if (m.match_date && m.match_time) {
        const dt = new Date(`${String(m.match_date).slice(0, 10)}T${String(m.match_time).slice(0, 5)}:00`);
        if (!isNaN(dt.getTime())) {
          const diffMin = Math.round((dt.getTime() - Date.now()) / 60000);
          if (diffMin <= 0) return { text: 'STARTING SOON', color: '#fdba74', bg: 'rgba(249,115,22,0.2)', border: 'rgba(249,115,22,0.45)' };
          if (diffMin < 60) return { text: `Starts in ${diffMin}m`, color: '#fdba74', bg: 'rgba(249,115,22,0.18)', border: 'rgba(249,115,22,0.4)' };
          const hrs = Math.floor(diffMin / 60);
          const mins = diffMin % 60;
          if (hrs < 24) return { text: `Starts in ${hrs}h ${mins}m`, color: '#c4b5fd', bg: 'rgba(109,40,217,0.22)', border: 'rgba(167,139,250,0.4)' };
          const days = Math.floor(hrs / 24);
          return { text: `In ${days}d ${hrs % 24}h`, color: '#cbd5e1', bg: 'rgba(255,255,255,0.08)', border: 'rgba(255,255,255,0.18)' };
        }
      }
      return null;
    }

    function renderRoomCredBox(tour, entries) {
      const firstGrp = entries.find((e) => e.group_room_id || e.group_room_pass || e.group_name);
      const secureCred = state.roomCredsMap?.[String(tour.id)] || null;
      const roomId = firstGrp?.group_room_id || secureCred?.room_id || '';
      const canShowPass = firstGrp?.group_room_pass ? true : Boolean(secureCred ? secureCred.show_room_password : tour.show_room_password);
      const rawPass = firstGrp?.group_room_pass || secureCred?.room_password || '';
      const roomPass = canShowPass ? rawPass : '';
      const groupName = firstGrp?.group_name || '';

      if (!roomId && !rawPass) {
        return `
          <div class="text-xs text-muted" style="margin-top:6px;">
            ${groupName ? `<span class="badge-mode" style="margin-right:6px;">${esc(groupName)}</span>` : ''}
            Room ID &amp; Password will appear here 15 mins before match start.
          </div>`;
      }

      return `
        <div class="room-cred-box mt-6">
          <div class="flex-between">
            <span class="text-xs font-bold text-gold">${groupName ? `${esc(groupName)} • ` : ''}ROOM CREDENTIALS</span>
            <span class="status-pill st-approved">LIVE</span>
          </div>
          <div class="flex-between gap-6">
            <span class="text-xs">ID: <strong style="color:#fff;">${esc(roomId || 'TBA')}</strong></span>
            ${roomId ? `<button class="btn-ghost" style="padding:4px 8px;font-size:10px;" onclick="event.stopPropagation();copyText('${escJs(roomId)}', 'Room ID copied!')">Copy ID</button>` : ''}
          </div>
          <div class="flex-between gap-6">
            <span class="text-xs">Pass: <strong style="color:#fff;">${canShowPass ? esc(roomPass || 'TBA') : 'Hidden until start'}</strong></span>
            ${canShowPass && roomPass ? `<button class="btn-ghost" style="padding:4px 8px;font-size:10px;" onclick="event.stopPropagation();copyText('${escJs(roomPass)}', 'Password copied!')">Copy Pass</button>` : ''}
          </div>
        </div>
      `;
    }

    function setMatchModeFilter(modeKey) {
      state.matchModeFilter = modeKey;
      if (state.openGameCardId) openGameMatches(state.openGameCardId);
    }

    function setMatchGameModeFilter(gmId) {
      state.matchGameModeFilter = gmId;
      if (state.openGameCardId) openGameMatches(state.openGameCardId);
    }

    function openGameMatches(gameCardId, silentRefresh = false) {
      const card = state.gameCards.find((g) => g.id === gameCardId);
      if (!card) return;
      if (String(card.game_type || '').toUpperCase() === 'LUDO' && window.openLudoArena) {
        state.openGameCardId = gameCardId;
        window.openLudoArena(card, silentRefresh);
        return;
      }
      if (state.openGameCardId !== gameCardId) {
        state.matchModeFilter = 'ALL';
        state.matchGameModeFilter = 'ALL';
      }
      state.openGameCardId = gameCardId;

      const allMatches = getTournamentsForGameCard(card);
      const cardModes = (state.gameModes || []).filter((gm) => !gm.game_card_id || gm.game_card_id === card.id);
      const modeF = state.matchModeFilter || 'ALL';
      const gmF = state.matchGameModeFilter || 'ALL';

      const matches = allMatches.filter((m) => {
        if (modeF === 'FREE' && Number(m.entry_fee) !== 0) return false;
        if (modeF === 'MEGA' && Number(m.total_slots) !== 0) return false;
        if (['SOLO', 'DUO', 'SQUAD'].includes(modeF) && String(m.mode || '').toUpperCase() !== modeF) return false;
        if (gmF !== 'ALL' && String(m.game_mode_id || '') !== String(gmF)) return false;
        return true;
      });

      const iconSvg = SVG[card.icon_key] || SVG.crosshair;
      const hasMega = allMatches.some((m) => Number(m.total_slots) === 0);
      const freeCount = allMatches.filter((m) => Number(m.entry_fee) === 0).length;

      const chipBtn = (label, active, onclickStr) => `
        <button type="button" onclick="${onclickStr}" style="
          padding:5px 11px;border-radius:999px;font-size:10.5px;font-weight:800;white-space:nowrap;flex-shrink:0;
          background:${active ? 'linear-gradient(135deg,var(--orange-start),var(--orange-end))' : 'var(--bg-card)'};
          border:1px solid ${active ? 'var(--orange-start)' : 'var(--border-subtle)'};
          color:${active ? '#fff' : 'var(--text-secondary)'};
        ">${esc(label)}</button>`;

      const html = `
        <div class="card" style="background:${esc(card.gradient_css)};border-color:rgba(255,255,255,0.16);">
          <div class="flex-between">
            <div>
              <span class="game-tag">${esc(card.game_type)} &bull; ${esc(card.tag)}</span>
              <div style="font-size:16px;font-weight:900;margin-top:6px;">${esc(card.name)}</div>
              <div class="text-xs" style="color:rgba(255,255,255,0.85);margin-top:2px;">Room ID &amp; Pass unlock 15 mins before start</div>
            </div>
            <div style="color:${esc(card.accent_color || '#fbbf24')};">${iconSvg}</div>
          </div>
        </div>

        ${allMatches.length > 0 ? `
          <div style="display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
              ${chipBtn(`All (${allMatches.length})`, modeF === 'ALL', "setMatchModeFilter('ALL')")}
              ${chipBtn(freeCount > 0 ? `🆓 Free (${freeCount})` : '🆓 Free', modeF === 'FREE', "setMatchModeFilter('FREE')")}
              ${chipBtn('Solo', modeF === 'SOLO', "setMatchModeFilter('SOLO')")}
              ${chipBtn('Duo', modeF === 'DUO', "setMatchModeFilter('DUO')")}
              ${chipBtn('Squad', modeF === 'SQUAD', "setMatchModeFilter('SQUAD')")}
              ${hasMega ? chipBtn('Mega ∞', modeF === 'MEGA', "setMatchModeFilter('MEGA')") : ''}
            </div>
            ${cardModes.length > 1 ? `
              <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
                ${chipBtn('All Modes', gmF === 'ALL', "setMatchGameModeFilter('ALL')")}
                ${cardModes.map((gm) => chipBtn(gm.name, String(gmF) === String(gm.id), `setMatchGameModeFilter('${escJs(gm.id)}')`)).join('')}
              </div>` : ''}
          </div>` : ''}

        ${matches.length === 0
          ? `<div class="card" style="text-align:center;padding:30px 16px;">
               <div class="font-bold">No Matching Live Matches</div>
               <p class="text-xs text-muted mt-6">${allMatches.length > 0 ? 'Try switching the filter chips above.' : `New custom rooms for ${esc(card.name)} will be announced soon.`}</p>
             </div>`
          : matches.map((m) => {
              const myMatchEntries = state.myEntries.filter((e) => e.tournament_id === m.id);
              const spotsFilled = Number(m.filled_slots) || 0;
              const rawTotal = Number(m.total_slots);
              const isUnlimited = rawTotal === 0;
              const totalSlots = isUnlimited ? 0 : (rawTotal > 0 ? rawTotal : 48);
              const spotsLeft = isUnlimited ? 9999 : Math.max(0, totalSlots - spotsFilled);
              const pct = isUnlimited ? 100 : Math.min(100, Math.round((spotsFilled / totalSlots) * 100));
              const isUpcoming = m.status === 'Upcoming';
              const cd = getMatchCountdownInfo(m);
              const roomReady = Boolean(m.room_published || state.roomCredsMap?.[String(m.id)]?.room_id);
              const prizeDist = Array.isArray(m.prize_distribution) ? m.prize_distribution.filter((r) => Number(r.amount) > 0) : [];
              const hasDetails = prizeDist.length > 0 || Boolean((m.rules || '').trim());

              const hasAdminMsg = Boolean((m.admin_notice || '').trim());
              const hasWatchUrl = Boolean((m.watch_url || '').trim() && /^https?:\/\//i.test(m.watch_url));
              return `
                <div class="match-card" style="cursor:pointer;" onclick="openMatchDetailsModal('${escJs(m.id)}','scoreboard')">
                  ${m.banner_url ? `<img src="${esc(m.banner_url)}" alt="${esc(m.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid var(--border-subtle);margin-bottom:4px;" loading="lazy" />` : ''}
                  <div class="flex-between gap-8">
                    <div style="min-width:0;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-size:14px;font-weight:800;">${esc(m.title)}</span>
                        <button type="button" class="match-id-pill" onclick="event.stopPropagation();copyText('${esc(formatMatchIdTag(m))}', 'Match ID ${esc(formatMatchIdTag(m))} copied!')" title="Tap to copy Match ID">${esc(formatMatchIdTag(m))}</button>
                        ${isUnlimited ? `<span class="badge-mode">MEGA ∞</span>` : ''}
                        ${roomReady ? `<span style="font-size:9px;font-weight:800;color:#6ee7b7;background:rgba(16,185,129,0.18);border:1px solid rgba(16,185,129,0.4);padding:2px 6px;border-radius:6px;">ROOM LIVE</span>` : ''}
                        ${hasAdminMsg ? `<span style="font-size:9px;font-weight:800;color:#fde047;background:rgba(251,191,36,0.18);border:1px solid rgba(251,191,36,0.45);padding:2px 6px;border-radius:6px;">📢 MSG</span>` : ''}
                        ${hasWatchUrl ? `<span style="font-size:9px;font-weight:800;color:#fecaca;background:rgba(239,68,68,0.22);border:1px solid rgba(239,68,68,0.45);padding:2px 6px;border-radius:6px;">▶ WATCH</span>` : ''}
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;">
                        <span class="text-xs text-muted">${esc(m.match_time_label)}</span>
                        ${cd ? `<span style="font-size:9.5px;font-weight:800;color:${cd.color};background:${cd.bg};border:1px solid ${cd.border};padding:1.5px 7px;border-radius:999px;">${esc(cd.text)}</span>` : ''}
                      </div>
                    </div>
                    <span class="live-pill">${esc(m.perspective || 'TPP')} &bull; ${esc(m.mode)}</span>
                  </div>

                  <div class="match-stats-grid">
                    <div>
                      <div class="text-xs text-muted">PRIZE POOL</div>
                      <div class="flex-center gap-6 mt-6 font-black text-gold">
                        <span class="coin-badge coin-badge-sm">C</span>${m.prize_pool}
                      </div>
                    </div>
                    <div>
                      <div class="text-xs text-muted">PER KILL</div>
                      <div class="flex-center gap-6 mt-6 font-black text-green">
                        <span class="coin-badge coin-badge-sm">C</span>${m.per_kill}
                      </div>
                    </div>
                    <div>
                      <div class="text-xs text-muted">ENTRY FEE</div>
                      <div class="flex-center gap-6 mt-6 font-black" style="color:#fb923c;">
                        <span class="coin-badge coin-badge-sm">C</span>${m.entry_fee === 0 ? 'FREE' : m.entry_fee}
                      </div>
                    </div>
                  </div>

                  <div class="match-meta-chips">
                    <span class="chip">${esc(m.game_type)}</span>
                    <span class="chip">Map: ${esc(m.map || getDefaultMapForGame(m.game_type))}</span>
                    <span class="chip">Slots: ${isUnlimited ? `${spotsFilled} Joined (Unlimited)` : `${spotsFilled}/${totalSlots}`}</span>
                    ${!isUnlimited ? `<span class="chip">${spotsLeft} Left</span>` : `<span class="chip" style="color:var(--gold);">Auto-Grouped</span>`}
                    <span class="chip">${esc(m.status)}</span>
                  </div>
                  ${hasDetails ? `
                    <details onclick="event.stopPropagation()" style="background:rgba(255,255,255,0.03);border:1px solid var(--border-subtle);border-radius:9px;padding:7px 10px;">
                      <summary class="text-xs font-bold text-gold" style="cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;">
                        <span>Prize Breakdown &amp; Rules</span>
                        <span class="text-muted">View ▾</span>
                      </summary>
                      <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
                        ${prizeDist.length > 0 ? `
                          <div style="display:flex;flex-wrap:wrap;gap:5px;">
                            ${prizeDist.map((r, ri) => `<span class="chip" style="border-color:rgba(251,191,36,0.35);color:var(--gold);">Rank #${r.rank || ri + 1}: ${r.amount} C</span>`).join('')}
                          </div>` : ''}
                        ${(m.rules || '').trim() ? `<div class="text-xs text-muted" style="white-space:pre-wrap;line-height:1.45;">${esc(m.rules)}</div>` : ''}
                      </div>
                    </details>` : ''}

                  ${!isUnlimited ? `
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%;"></div>
                    </div>` : ''}

                  ${myMatchEntries.length > 0
                    ? `<div style="padding:10px;background:rgba(16,185,129,0.09);border:1px solid rgba(16,185,129,0.32);border-radius:10px;">
                         <div class="flex-between">
                           <span class="text-xs font-bold" style="color:#6ee7b7;">Your Booked Slots</span>
                           <span class="text-xs font-bold text-muted">${myMatchEntries.length} slot${myMatchEntries.length === 1 ? '' : 's'}</span>
                         </div>
                         <div class="slot-player-list">
                           ${myMatchEntries.map((e) => `
                             <div class="slot-player-row">
                               <span class="slot-confirmed-pill">${esc(e.slot_label)}</span>
                               <span class="slot-player-name">${esc(e.in_game_name)}</span>
                               ${e.group_name ? `<span class="badge-mode">${esc(e.group_name)}</span>` : ''}
                             </div>`).join('')}
                         </div>
                         ${renderRoomCredBox(m, myMatchEntries)}
                       </div>`
                    : ''
                  }

                  ${isUpcoming && spotsLeft > 0
                    ? `<button class="btn-primary w-full" onclick="event.stopPropagation();openJoinModal('${m.id}')">
                         ${myMatchEntries.length > 0
                           ? `+ Book More Slots (${m.entry_fee === 0 ? 'FREE' : m.entry_fee + ' C / slot'})`
                           : (isUnlimited
                             ? `Join Mega Contest (${m.entry_fee === 0 ? 'FREE' : m.entry_fee + ' PlayCoins'})`
                             : `Join Match (${m.entry_fee === 0 ? 'FREE' : m.entry_fee + ' PlayCoins'})`)}
                       </button>`
                    : ''
                  }
                  <div class="flex-between text-xs text-muted" style="padding-top:4px;border-top:1px solid var(--border-subtle);">
                    <span>${!isUpcoming ? `Status: <strong style="color:#fff;">${esc(m.status)}</strong>` : (spotsLeft <= 0 ? '<strong class="text-gold">Match Full</strong>' : 'Tap for Scoreboard &amp; Chat')}</span>
                    <span class="font-bold" style="color:#c4b5fd;">Open Match &rarr;</span>
                  </div>
                </div>`;
            }).join('')
        }
      `;

      if (silentRefresh && !document.getElementById('overlayScreen').classList.contains('open')) return;
      openOverlay(card.name, html);
    }

    function sortSeatIds(mode, seats) {
      const modeUpper = String(mode || 'SOLO').toUpperCase();
      if (modeUpper === 'SOLO') return [...seats].sort((a, b) => Number(a) - Number(b));
      return [...seats].sort((a, b) => {
        const [ta, la] = String(a).split('-');
        const [tb, lb] = String(b).split('-');
        const diff = Number((ta || '').replace('T', '')) - Number((tb || '').replace('T', ''));
        return diff !== 0 ? diff : String(la || '').localeCompare(String(lb || ''));
      });
    }

    function formatSeatDisplay(mode, seatId) {
      const modeUpper = String(mode || 'SOLO').toUpperCase();
      if (String(seatId).startsWith('AUTO-')) {
        const idx = String(seatId).replace('AUTO-', '');
        return modeUpper === 'SOLO' ? `Player #${idx} (Auto Slot)` : `Member #${idx} (Auto Team Slot)`;
      }
      if (modeUpper === 'SOLO') return `Slot ${seatId}`;
      const [tPart, letter] = String(seatId).split('-');
      return `Slot ${(tPart || '').replace('T', '')} ${letter || ''}`.trim();
    }

    function formatSlotLabel(mode, seats) {
      const modeUpper = String(mode || 'SOLO').toUpperCase();
      if (!seats.length) return '';
      if (seats.every((s) => String(s).startsWith('AUTO-'))) {
        return `${seats.length} Auto-Assigned ${modeUpper === 'SOLO' ? 'Slot' : 'Team Seat'}${seats.length === 1 ? '' : 's'}`;
      }
      if (modeUpper === 'SOLO') {
        const nums = sortSeatIds('SOLO', seats);
        return nums.length === 1 ? `Slot ${nums[0]}` : `Slots ${nums.join(', ')}`;
      }
      const byTeam = {};
      sortSeatIds(modeUpper, seats).forEach((s) => {
        const [tPart, letter] = String(s).split('-');
        const tNum = Number((tPart || '').replace('T', ''));
        if (!byTeam[tNum]) byTeam[tNum] = [];
        byTeam[tNum].push(letter);
      });
      return Object.keys(byTeam)
        .map(Number)
        .sort((a, b) => a - b)
        .map((tNum) => `Slot ${tNum} (${byTeam[tNum].join(', ')})`)
        .join(' • ');
    }

    function setMegaAutoSlotCount(count) {
      const sel = state.joinSelection;
      const m = state.tournaments.find((t) => t.id === sel.tournamentId);
      if (!m) return;
      const modeUpper = String(m.mode || 'SOLO').toUpperCase();
      const maxPerJoin = modeUpper === 'SOLO' ? 1 : (modeUpper === 'DUO' ? 2 : 4);
      const n = Math.min(maxPerJoin, Math.max(1, Number(count) || 1));
      const newSeats = [];
      for (let i = 1; i <= n; i++) newSeats.push(`AUTO-${i}`);
      sel.seats = newSeats;

      renderJoinSlotModalBody();
    }

    async function openJoinModal(tournamentId, preselectSeat = '') {
      if (!requireLogin('Sign in to pick your custom room slot and join this match.')) return;
      const m = state.tournaments.find((t) => t.id === tournamentId);
      if (!m) return;

      const isUnlimited = Number(m.total_slots) === 0;
      openModal(
        isUnlimited ? `Join Mega Contest (${formatMatchIdTag(m)} • ${m.mode})` : `Select Slot (${m.mode})`,
        `<div id="joinSlotModalContainer" style="text-align:center;padding:24px;" class="text-xs text-muted">Loading live slots...</div>`
      );

      let slotRows = [];
      let slotStateRes = await sb.rpc('get_tournament_slot_state', { p_tournament_id: tournamentId }).then((r) => r).catch(() => ({ data: null, error: true }));
      if (!slotStateRes?.error && Array.isArray(slotStateRes.data)) {
        slotRows = slotStateRes.data.map((r) => ({
          seat_id: r.seat_id,
          slot_status: r.slot_status,
          holder_name: r.holder_name || '',
          expires_at: r.expires_at || null,
          invite_id: r.invite_id || null,
        }));
      } else {
        const { data, error } = await sb.rpc('get_booked_seats', { p_tournament_id: tournamentId });
        if (error) {
          closeModal();
          return showToast('Could not load slots: ' + error.message, 'error');
        }
        slotRows = (data || []).map((r) => ({
          seat_id: r.seat_id,
          slot_status: r.is_mine ? 'mine' : 'booked',
          holder_name: '',
          expires_at: null,
          invite_id: null,
        }));
      }

      const bookedSeats = slotRows.filter((r) => r.slot_status === 'mine' || r.slot_status === 'booked').map((r) => r.seat_id);
      const mySeats = slotRows.filter((r) => r.slot_status === 'mine').map((r) => r.seat_id);
      const heldSeatsMap = {};
      slotRows.filter((r) => ['held', 'held_by_me', 'held_for_me'].includes(r.slot_status)).forEach((r) => {
        heldSeatsMap[r.seat_id] = r;
      });

      const canPreselect = Boolean(
        !isUnlimited &&
        preselectSeat &&
        !bookedSeats.includes(preselectSeat) &&
        (!heldSeatsMap[preselectSeat] || heldSeatsMap[preselectSeat].slot_status === 'held_for_me')
      );

      state.joinSelection = {
        tournamentId,
        isUnlimited,
        step: (isUnlimited || canPreselect) ? 2 : 1,
        bookedSeats,
        mySeats,
        heldSeatsMap,
        seats: isUnlimited ? ['AUTO-1'] : (canPreselect ? [preselectSeat] : []),
        names: {},
        assignedFriends: {},
        holds: [{ seatId: '', friendId: '' }, { seatId: '', friendId: '' }],
        busy: false,
      };

      document.getElementById('modalTitle').textContent = isUnlimited
        ? `Join Mega Contest (${formatMatchIdTag(m)} • ${m.mode})`
        : (canPreselect ? `Claim Held Slot (${preselectSeat})` : (mySeats.length > 0 ? `Book More Slots (${formatMatchIdTag(m)} • ${m.mode})` : `Select Slot (${formatMatchIdTag(m)} • ${m.mode})`));
      renderJoinSlotModalBody();
    }

    function toggleSlotSelection(seatId) {
      const sel = state.joinSelection;
      const m = state.tournaments.find((t) => t.id === sel.tournamentId);
      const h = sel.heldSeatsMap?.[seatId];
      const blockedByOtherHold = Boolean(h && h.slot_status !== 'held_for_me');
      if (!m || sel.bookedSeats.includes(seatId) || blockedByOtherHold) return;

      const idx = sel.seats.indexOf(seatId);
      if (idx !== -1) {
        sel.seats.splice(idx, 1);
      } else {
        sel.seats.push(seatId);
        sel.seats = sortSeatIds(m.mode, sel.seats);
      }

      if (Array.isArray(sel.holds)) {
        const modeUpper = String(m.mode || 'SOLO').toUpperCase();
        sel.holds.forEach((hold) => {
          if (!hold?.seatId) return;
          if (sel.seats.includes(hold.seatId)) {
            hold.seatId = '';
          } else if (modeUpper !== 'SOLO') {
            const holdTeam = String(hold.seatId).replace(/-[A-D]$/, '');
            const hasSameTeam = sel.seats.some((s) => String(s).startsWith(`${holdTeam}-`))
              || sel.mySeats.some((s) => String(s).startsWith(`${holdTeam}-`));
            if (!hasSameTeam) hold.seatId = '';
          } else if (sel.seats.length === 0 && sel.mySeats.length === 0) {
            hold.seatId = '';
          }
        });
      }

      const box = document.getElementById('slotScrollBox');
      const prevTop = box ? box.scrollTop : 0;
      renderJoinSlotModalBody();
      const newBox = document.getElementById('slotScrollBox');
      if (newBox) newBox.scrollTop = prevTop;
    }

    function setJoinStep(step) {
      const sel = state.joinSelection;
      const m = state.tournaments.find((t) => t.id === sel.tournamentId);
      if (!m) return;
      if (step === 2 && sel.seats.length === 0) return showToast('Tap at least 1 open slot first!', 'error');
      sel.step = step;
      document.getElementById('modalTitle').textContent =
        step === 1
          ? (sel.mySeats.length > 0 ? `Book More Slots (${m.mode})` : `Select Slot (${m.mode})`)
          : 'Enter In-Game Name';
      renderJoinSlotModalBody();
    }

    function updateJoinPlayerName(seatId, val) {
      state.joinSelection.names[seatId] = val;
    }

    function pickSavedGameIgn(seatId, ign) {
      state.joinSelection.names[seatId] = ign;
      const inp = document.getElementById(`joinIgnInput-${seatId}`);
      if (inp) inp.value = ign;
    }

    function pickFriendForPaidSeat(seatId, friendId) {
      const sel = state.joinSelection;
      if (!sel.assignedFriends) sel.assignedFriends = {};
      sel.assignedFriends[seatId] = friendId || '';
      if (!friendId) return;
      const friends = typeof szSocial !== 'undefined' ? (szSocial.friends || []) : [];
      const fr = friends.find((f) => String(f.friend_id) === String(friendId));
      if (fr) {
        const ign = String(fr.in_game_name || fr.full_name || '').trim();
        if (ign) pickSavedGameIgn(seatId, ign);
      }
    }

    function convertSeatToFriendHold(seatId) {
      const sel = state.joinSelection;
      const m = state.tournaments.find((t) => t.id === sel.tournamentId);
      if (!m || !sel.seats || sel.seats.length <= 1) return;
      if (!Array.isArray(sel.holds)) sel.holds = [{ seatId: '', friendId: '' }, { seatId: '', friendId: '' }];
      const emptyHold = sel.holds.find((h) => !h.seatId);
      if (!emptyHold) {
        showToast('Max 2 seat holds allowed per match.', 'error');
        return;
      }
      const idx = sel.seats.indexOf(seatId);
      if (idx === -1) return;
      sel.seats.splice(idx, 1);
      delete sel.names[seatId];
      if (sel.assignedFriends) delete sel.assignedFriends[seatId];
      emptyHold.seatId = seatId;
      renderJoinSlotModalBody();
    }

    function _renderStep2FriendIgnPickerHtml(seatId, index, sel, friends) {
      if (index === 0 || !friends.length) return '';
      const chosenFid = sel.assignedFriends?.[seatId] || '';
      return `
        <div style="margin-top:6px;">
          <select class="form-input" style="margin-top:0;padding:7px 9px;font-size:11px;" onchange="pickFriendForPaidSeat('${escJs(seatId)}', this.value)">
            <option value="">👥 Auto-fill &amp; notify friend (optional)...</option>
            ${friends.map((f) => `<option value="${esc(f.friend_id)}" ${String(chosenFid) === String(f.friend_id) ? 'selected' : ''}>${f.is_online ? '🟢 ' : ''}${esc(f.full_name)}${f.in_game_name ? ` (IGN: ${esc(f.in_game_name)})` : ''}</option>`).join('')}
          </select>
        </div>`;
    }

    function renderJoinSlotModalBody() {
      const container = document.getElementById('joinSlotModalContainer');
      const sel = state.joinSelection;
      const m = state.tournaments.find((t) => t.id === sel.tournamentId);
      if (!container || !m) return;

      const selectedCount = sel.seats.length;
      const totalFee = (Number(m.entry_fee) || 0) * selectedCount;
      const gtUpper = String(m.game_type || '').toUpperCase();
      const modeUpper = String(m.mode || 'SOLO').toUpperCase();
      const gameBadgeClass = gtUpper === 'BGMI' ? 'badge-bgmi' : gtUpper === 'LUDO' ? 'badge-ludo' : 'badge-ff';

      // MEGA CONTEST (total_slots === 0) AUTO-SLOT FLOW
      if (sel.isUnlimited) {
        const maxPerJoin = modeUpper === 'SOLO' ? 1 : (modeUpper === 'DUO' ? 2 : 4);
        const countOpts = [];
        for (let i = 1; i <= maxPerJoin; i++) countOpts.push(i);

        container.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="slot-top-bar">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="${gameBadgeClass}">${esc(m.game_type)}</span>
                <span class="badge-mode">MEGA • ${esc(m.mode)}</span>
              </div>
              <span class="text-xs font-bold text-green">Bal: ${getTotalCoins()} C</span>
            </div>

            <div style="background:rgba(109,40,217,0.16);border:1px solid rgba(167,139,250,0.4);border-radius:10px;padding:9px 11px;">
              <div class="text-xs font-bold" style="color:#ddd6fe;">Unlimited Mega Contest — Auto Slot &amp; Lobby Group</div>
              <div class="text-xs text-muted mt-6">Your slot number is assigned automatically upon joining. Teammates booked together stay in the same team &amp; group!</div>
            </div>

            <div>
              <label class="text-xs font-bold text-muted">HOW MANY ${m.mode === 'SOLO' ? 'PLAYERS / SLOTS' : 'TEAM MEMBERS'}?</label>
              <div style="display:grid;grid-template-columns:repeat(${countOpts.length},1fr);gap:6px;margin-top:6px;">
                ${countOpts.map((n) => `
                  <button type="button" onclick="setMegaAutoSlotCount(${n})" style="
                    padding:8px 6px;border-radius:9px;font-size:12px;font-weight:800;
                    background:${selectedCount === n ? 'linear-gradient(135deg,var(--orange-start),var(--orange-end))' : 'var(--bg-app)'};
                    border:1px solid ${selectedCount === n ? '#fdba74' : 'var(--border-strong)'};
                    color:#fff;
                  ">${n} ${n === 1 ? 'Slot' : 'Slots'}</button>`).join('')}
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:9px;">
              ${(() => {
                const savedIgns = getGameIgnHistory(m.game_type);
                const friends = typeof szSocial !== 'undefined' ? (szSocial.friends || []) : [];
                return sel.seats.map((seatId, index) => {
                  if (index === 0 && sel.names[seatId] === undefined && savedIgns[0]) {
                    sel.names[seatId] = savedIgns[0];
                  }
                  const val = sel.names[seatId] ?? '';
                  return `
                    <div>
                      <label class="text-xs font-bold text-muted">${esc(formatSeatDisplay(m.mode, seatId))} (${esc(m.game_type)} IGN)</label>
                      <input
                        id="joinIgnInput-${esc(seatId)}"
                        class="form-input"
                        type="text"
                        value="${esc(val)}"
                        oninput="updateJoinPlayerName('${esc(seatId)}', this.value)"
                        placeholder="Paste exact ${esc(m.game_type)} In-Game Name (NOT UID)"
                      />
                      ${_renderStep2FriendIgnPickerHtml(seatId, index, sel, friends)}
                      ${savedIgns.length > 0 ? `
                        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
                          ${savedIgns.map((ign) => `<button type="button" class="ign-chip" onclick="pickSavedGameIgn('${escJs(seatId)}','${escJs(ign)}')">${esc(ign)}</button>`).join('')}
                        </div>` : ''}
                    </div>`;
                }).join('');
              })()}
            </div>

            <button
              type="button"
              id="confirmJoinBtn"
              class="btn-primary w-full"
              ${sel.busy ? 'disabled' : ''}
              onclick="confirmJoinMatch()"
            >
              ${sel.busy ? 'Assigning Auto Slot...' : (totalFee === 0 ? `Confirm ${selectedCount} Free Slot(s)` : `Pay ${totalFee} PlayCoins & Confirm`)}
            </button>
          </div>
        `;
        return;
      }

      if (sel.step === 2) {
        container.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="slot-step-summary">
              <div>
                <div class="font-bold" style="font-size:13px;color:#fff;">${esc(formatSlotLabel(m.mode, sel.seats))}</div>
                <div class="text-xs text-muted mt-6">
                  Total: <strong class="text-gold">${totalFee === 0 ? 'FREE' : totalFee + ' PlayCoins'}</strong>
                </div>
              </div>
              <button type="button" class="btn-ghost" style="padding:6px 10px;font-size:11px;" onclick="setJoinStep(1)">Change</button>
            </div>

            <div style="display:flex;flex-direction:column;gap:10px;">
              ${(() => {
                const savedIgns = getGameIgnHistory(m.game_type);
                const friends = typeof szSocial !== 'undefined' ? (szSocial.friends || []) : [];
                const activeHoldsUsed = Object.values(sel.heldSeatsMap || {}).filter((h) => h.slot_status === 'held_by_me').length
                  + (Array.isArray(sel.holds) ? sel.holds.filter((h) => Boolean(h.seatId)).length : 0);
                return sel.seats.map((seatId, index) => {
                  if (index === 0 && sel.names[seatId] === undefined && savedIgns[0]) {
                    sel.names[seatId] = savedIgns[0];
                  }
                  const val = sel.names[seatId] ?? '';
                  const seatPrefix = String(seatId).replace(/-[A-D]$/, '-');
                  const hasOtherSameTeam = sel.seats.some((s) => s !== seatId && String(s).startsWith(seatPrefix))
                    || sel.mySeats.some((s) => String(s).startsWith(seatPrefix));
                  const canConvertHold = sel.seats.length > 1
                    && activeHoldsUsed < 2
                    && (modeUpper === 'SOLO' || hasOtherSameTeam);
                  return `
                    <div>
                      <div class="flex-between gap-6">
                        <label class="text-xs font-bold text-muted">${esc(formatSeatDisplay(m.mode, seatId))} (${esc(m.game_type)} IGN)</label>
                        ${canConvertHold
                          ? `<button type="button" class="btn-ghost" style="padding:2px 8px;font-size:10px;color:#c4b5fd;border-color:rgba(167,139,250,0.4);" onclick="convertSeatToFriendHold('${escJs(seatId)}')">🔒 Hold Instead (3m)</button>`
                          : ''}
                      </div>
                      <input
                        id="joinIgnInput-${esc(seatId)}"
                        class="form-input"
                        type="text"
                        value="${esc(val)}"
                        oninput="updateJoinPlayerName('${esc(seatId)}', this.value)"
                        placeholder="Paste exact ${esc(m.game_type)} In-Game Name (NOT UID)"
                      />
                      ${_renderStep2FriendIgnPickerHtml(seatId, index, sel, friends)}
                      ${savedIgns.length > 0 ? `
                        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
                          ${savedIgns.map((ign) => `<button type="button" class="ign-chip" onclick="pickSavedGameIgn('${escJs(seatId)}','${escJs(ign)}')">${esc(ign)}</button>`).join('')}
                        </div>` : ''}
                    </div>`;
                }).join('');
              })()}
            </div>

            ${(() => {
              const friends = typeof szSocial !== 'undefined' ? (szSocial.friends || []) : [];
              const totalSlots = Number(m.total_slots) || 48;
              const openHoldSeats = [];
              if (modeUpper === 'SOLO') {
                for (let i = 1; i <= totalSlots; i++) {
                  const sid = String(i);
                  if (!sel.seats.includes(sid) && !sel.bookedSeats.includes(sid) && !sel.heldSeatsMap?.[sid]) {
                    openHoldSeats.push(sid);
                  }
                }
              } else if (['DUO', 'SQUAD'].includes(modeUpper)) {
                const teamSize = modeUpper === 'DUO' ? 2 : 4;
                const letters = modeUpper === 'DUO' ? ['A', 'B'] : ['A', 'B', 'C', 'D'];
                const teamPrefixes = new Set(
                  [...sel.seats, ...sel.mySeats].filter((s) => /^T\d+-[A-D]$/.test(s)).map((s) => s.replace(/-[A-D]$/, ''))
                );
                teamPrefixes.forEach((tp) => {
                  const tNum = Number(tp.replace('T', ''));
                  letters.forEach((lt, lIdx) => {
                    if (((tNum - 1) * teamSize + lIdx + 1) > totalSlots) return;
                    const sid = `${tp}-${lt}`;
                    if (!sel.seats.includes(sid) && !sel.bookedSeats.includes(sid) && !sel.heldSeatsMap?.[sid]) {
                      openHoldSeats.push(sid);
                    }
                  });
                });
              }
              if (!Array.isArray(sel.holds)) sel.holds = [{ seatId: '', friendId: '' }, { seatId: '', friendId: '' }];
              const existingMyHolds = Object.values(sel.heldSeatsMap || {}).filter((h) => h.slot_status === 'held_by_me').length;
              const maxNewHolds = Math.max(0, 2 - existingMyHolds);
              const holdRowsToShow = Math.min(maxNewHolds, openHoldSeats.length, 2);

              return `
                <div style="background:rgba(109,40,217,0.14);border:1px solid rgba(167,139,250,0.35);border-radius:11px;padding:10px 11px;display:flex;flex-direction:column;gap:8px;">
                  <div class="text-xs font-bold" style="color:#ddd6fe;">🔒 Invite &amp; Hold Teammate Seats (3m Lock • Max 2/Match)</div>
                  ${friends.length === 0
                    ? `<div class="text-xs text-muted">Add friends in <button type="button" style="color:#c4b5fd;font-weight:800;text-decoration:underline;" onclick="closeModal(true);openSocialHubModal('find')">Social Hub</button> to reserve ${modeUpper === 'SOLO' ? 'a Solo slot' : 'teammate seats'}.</div>`
                    : (maxNewHolds <= 0
                        ? `<div class="text-xs text-gold">You already used your 2/2 holds in this match.</div>`
                        : (openHoldSeats.length === 0
                            ? `<div class="text-xs text-muted">All seats in this ${esc(modeUpper === 'SOLO' ? 'match' : 'team')} are already selected for you to pay. Tap <strong>🔒 Hold Instead (3m)</strong> on any extra slot above if you want your friend to pay &amp; claim it.</div>`
                            : `${Array.from({ length: holdRowsToShow }, (_, hIdx) => {
                                const h = sel.holds[hIdx] || { seatId: '', friendId: '' };
                                const otherSeat = sel.holds[hIdx === 0 ? 1 : 0]?.seatId || '';
                                const avail = openHoldSeats.filter((sid) => sid !== otherSeat);
                                return `
                                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
                                    <select class="form-input" style="margin-top:0;padding:8px;font-size:11.5px;" onchange="state.joinSelection.holds[${hIdx}].seatId=this.value">
                                      <option value="">Hold #${hIdx + 1} (Skip)</option>
                                      ${avail.map((sid) => `<option value="${esc(sid)}" ${h.seatId === sid ? 'selected' : ''}>Hold ${esc(formatSeatDisplay(m.mode, sid))}</option>`).join('')}
                                    </select>
                                    <select class="form-input" style="margin-top:0;padding:8px;font-size:11.5px;" onchange="state.joinSelection.holds[${hIdx}].friendId=this.value">
                                      <option value="">Select Friend...</option>
                                      ${friends.map((f) => `<option value="${esc(f.friend_id)}" ${h.friendId === f.friend_id ? 'selected' : ''}>${f.is_online ? '🟢 ' : ''}${esc(f.full_name)}</option>`).join('')}
                                    </select>
                                  </div>`;
                              }).join('')}
                               <div class="text-xs text-muted" style="font-size:10px;">Locks selected seat(s) for 3 mins so your friend(s) can pay &amp; join (strictly max 2 holds per match).</div>`
                          )
                      )
                  }
                </div>`;
            })()}

            <button
              type="button"
              id="confirmJoinBtn"
              class="btn-primary w-full"
              ${sel.busy ? 'disabled' : ''}
              onclick="confirmJoinMatch()"
            >
              ${sel.busy ? 'Booking Slot...' : (totalFee === 0 ? 'Confirm Free Slot' : `Pay ${totalFee} PlayCoins & Confirm`)}
            </button>
          </div>
        `;
        return;
      }

      let gridHtml = '';
      const totalSlots = Number(m.total_slots) || 48;
      const myHeldRows = Object.values(sel.heldSeatsMap || {}).filter((h) => h.slot_status === 'held_by_me');
      if (modeUpper === 'SOLO') {
        const btns = [];
        for (let i = 1; i <= totalSlots; i++) {
          const seatId = String(i);
          const isMine = sel.mySeats.includes(seatId);
          const isBooked = sel.bookedSeats.includes(seatId);
          const holdInfo = sel.heldSeatsMap?.[seatId];
          const isHeldForMe = holdInfo?.slot_status === 'held_for_me';
          const isHeldOther = Boolean(holdInfo && !isHeldForMe);
          const isSelected = sel.seats.includes(seatId);
          const cls = isMine ? 'mine' : isBooked ? 'booked' : isSelected ? 'selected' : isHeldOther ? 'booked' : '';
          const extraStyle = isHeldForMe
            ? 'border-color:#10b981;background:rgba(16,185,129,0.22);color:#6ee7b7;'
            : (isHeldOther ? 'border-color:rgba(251,191,36,0.5);background:rgba(245,158,11,0.16);color:#fde047;' : '');
          btns.push(`
            <button
              type="button"
              class="slot-btn ${cls}"
              style="${extraStyle}"
              title="${isHeldOther ? `Held for ${esc(holdInfo.holder_name || 'friend')}` : (isHeldForMe ? 'Held for you! Tap to claim' : '')}"
              ${isMine || isBooked || isHeldOther ? 'disabled' : `onclick="toggleSlotSelection('${seatId}')"`}
            >${isMine ? SVG.check : (isBooked || isHeldOther) ? SVG.lock : (isHeldForMe ? `🎁${i}` : i)}</button>`);
        }
        gridHtml = `<div class="solo-slot-grid">${btns.join('')}</div>`;
      } else {
        const teamSize = modeUpper === 'DUO' ? 2 : 4;
        const letters = teamSize === 2 ? ['A', 'B'] : ['A', 'B', 'C', 'D'];
        const totalTeams = Math.max(1, Math.ceil(totalSlots / teamSize));
        const rows = [];
        for (let t = 1; t <= totalTeams; t++) {
          const isTeamActive = sel.seats.some((s) => s.startsWith(`T${t}-`));
          const seatBtns = letters.map((letter, lIdx) => {
            if (((t - 1) * teamSize + lIdx + 1) > totalSlots) return '';
            const seatId = `T${t}-${letter}`;
            const isMine = sel.mySeats.includes(seatId);
            const isBooked = sel.bookedSeats.includes(seatId);
            const holdInfo = sel.heldSeatsMap?.[seatId];
            const isHeldForMe = holdInfo?.slot_status === 'held_for_me';
            const isHeldOther = Boolean(holdInfo && !isHeldForMe);
            const isSelected = sel.seats.includes(seatId);
            const cls = isMine ? 'mine' : isBooked ? 'booked' : isSelected ? 'selected' : isHeldOther ? 'booked' : '';
            const extraStyle = isHeldForMe
              ? 'border-color:#10b981;background:rgba(16,185,129,0.22);color:#6ee7b7;'
              : (isHeldOther ? 'border-color:rgba(251,191,36,0.5);background:rgba(245,158,11,0.16);color:#fde047;' : '');
            return `
              <button
                type="button"
                class="slot-btn ${cls}"
                style="${extraStyle}"
                title="${isHeldOther ? `Held for ${esc(holdInfo.holder_name || 'friend')}` : (isHeldForMe ? 'Held for you! Tap to claim' : '')}"
                ${isMine || isBooked || isHeldOther ? 'disabled' : `onclick="toggleSlotSelection('${seatId}')"`}
              >${isMine ? SVG.check : (isBooked || isHeldOther) ? SVG.lock : (isHeldForMe ? `🎁${letter}` : letter)}</button>`;
          }).join('');
          if (!seatBtns) continue;
          rows.push(`
            <div class="team-row ${isTeamActive ? 'team-active' : ''}">
              <span class="team-label">Slot ${t}</span>
              <div class="${modeUpper === 'DUO' ? 'team-seats-duo' : 'team-seats-squad'}">${seatBtns}</div>
            </div>`);
        }
        gridHtml = `<div class="team-slot-list">${rows.join('')}</div>`;
      }

      const myHoldsStripHtml = myHeldRows.length > 0 ? `
        <div style="background:rgba(245,158,11,0.12);border:1px solid rgba(251,191,36,0.4);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:5px;">
          <div class="text-xs font-bold text-gold">⏳ Your Locked Holds (${myHeldRows.length}/2 Max per Match)</div>
          ${myHeldRows.map((h) => {
            const rem = h.expires_at ? Math.max(0, Math.ceil((new Date(h.expires_at).getTime() - Date.now()) / 1000)) : 0;
            const mm = String(Math.floor(rem / 60)).padStart(2, '0');
            const ss = String(rem % 60).padStart(2, '0');
            return `
              <div class="flex-between gap-6" style="font-size:11px;">
                <span style="color:#fde68a;">${esc(formatSeatDisplay(m.mode, h.seat_id))} for <strong>${esc(h.holder_name || 'Friend')}</strong> (${mm}:${ss})</span>
                <button type="button" class="btn-ghost" style="padding:2px 8px;font-size:10px;color:#fca5a5;" onclick="releaseJoinModalSlotHold('${escJs(h.invite_id)}','${escJs(m.id)}')">Release</button>
              </div>`;
          }).join('')}
        </div>` : '';

      const hasAnyHeld = Object.keys(sel.heldSeatsMap || {}).length > 0;

      container.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="slot-top-bar">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="${gameBadgeClass}">${esc(m.game_type)}</span>
              <span class="badge-mode">${esc(modeUpper)}</span>
              <span class="text-xs font-bold text-gold">${m.entry_fee === 0 ? 'FREE' : m.entry_fee + ' C / slot'}</span>
            </div>
            <span class="text-xs font-bold text-green">Bal: ${getTotalCoins()} C</span>
          </div>

          <div class="slot-legend-row">
            <div class="slot-legend-items" style="flex-wrap:wrap;">
              <span class="legend-item"><span class="legend-dot avail"></span>Open</span>
              <span class="legend-item"><span class="legend-dot selected"></span>Picked</span>
              ${sel.mySeats.length > 0 ? `<span class="legend-item"><span class="legend-dot mine"></span>Yours</span>` : ''}
              ${hasAnyHeld ? `<span class="legend-item" style="color:#6ee7b7;">🎁 For You</span><span class="legend-item" style="color:#fde047;">🔒 Held</span>` : ''}
              <span class="legend-item"><span class="legend-dot booked"></span>Full</span>
            </div>
            <span class="text-xs font-bold" style="color:#c4b5fd;">Tap open slot(s)</span>
          </div>

          <div class="slot-scroll-box" id="slotScrollBox">${gridHtml}</div>
          ${myHoldsStripHtml}

          <div class="slot-footer-bar">
            <div style="min-width:0;">
              ${selectedCount > 0
                ? `<div class="font-bold text-xs" style="color:#fff;">${esc(formatSlotLabel(m.mode, sel.seats))}</div>
                   <div class="text-xs text-gold font-bold">Total: ${totalFee === 0 ? 'FREE' : totalFee + ' PlayCoins'}</div>`
                : `<div class="text-xs text-muted">${sel.mySeats.length > 0 ? 'Booked: ' + esc(formatSlotLabel(m.mode, sel.mySeats)) : 'No slot selected'}</div>`
              }
            </div>
            <button
              type="button"
              class="btn-primary"
              style="padding:10px 18px;flex-shrink:0;"
              ${selectedCount === 0 ? 'disabled' : ''}
              onclick="setJoinStep(2)"
            >Next ${SVG.arrowRight}</button>
          </div>
        </div>
      `;
    }

    async function confirmJoinMatch() {
      const sel = state.joinSelection;
      const m = state.tournaments.find((t) => t.id === sel.tournamentId);
      if (!m || sel.busy) return;

      const slotsPayload = [];
      for (const seatId of sel.seats) {
        const inputEl = document.getElementById(`joinIgnInput-${seatId}`);
        const ign = (inputEl ? inputEl.value : sel.names[seatId] || '').trim();
        if (!ign) {
          showToast(`Enter In-Game Name for ${formatSeatDisplay(m.mode, seatId)}!`, 'error');
          if (inputEl) inputEl.focus();
          return;
        }
        if (/^\d+$/.test(ign)) {
          showToast(`Please enter your exact ${m.game_type || 'Game'} In-Game Name (IGN) for ${formatSeatDisplay(m.mode, seatId)}, NOT numeric UID!`, 'error');
          if (inputEl) inputEl.focus();
          return;
        }
        slotsPayload.push({
          seat_id: seatId,
          slot_label: formatSeatDisplay(m.mode, seatId),
          in_game_name: ign,
        });
      }

      const pendingHolds = (Array.isArray(sel.holds) ? sel.holds : []).filter((h) => h && (h.seatId || h.friendId));
      for (const h of pendingHolds) {
        if ((h.seatId && !h.friendId) || (!h.seatId && h.friendId)) {
          showToast('Pick BOTH a seat and a friend for each hold, or clear it.', 'error');
          return;
        }
      }
      if (pendingHolds.length === 2 && pendingHolds[0].seatId === pendingHolds[1].seatId) {
        showToast('Pick two different seats for Hold #1 and Hold #2.', 'error');
        return;
      }

      sel.busy = true;
      renderJoinSlotModalBody();

      try {
        const { data, error } = await sb.rpc('join_tournament_slots', {
          p_tournament_id: m.id,
          p_slots: slotsPayload,
        });
        if (error) throw error;

        saveGameIgnHistoryLocalAndRemote(m.game_type, slotsPayload.map((s) => s.in_game_name));

        const heldLabels = [];
        const holdErrors = [];
        for (const h of pendingHolds) {
          if (!h.seatId || !h.friendId) continue;
          try {
            const hRes = await sb.rpc('hold_tournament_slot_for_friend', {
              p_tournament_id: m.id,
              p_seat_id: h.seatId,
              p_friend_id: h.friendId,
            });
            if (hRes.error) {
              holdErrors.push(hRes.error.message || `Could not hold ${h.seatId}`);
            } else {
              heldLabels.push(formatSeatDisplay(m.mode, h.seatId));
            }
          } catch (he) {
            holdErrors.push(he?.message || `Could not hold ${h.seatId}`);
          }
        }
        if (heldLabels.length > 0 && typeof refreshSocialHubState === 'function') {
          refreshSocialHubState(true);
        }

        const assignedEntries = Object.entries(sel.assignedFriends || {}).filter(([, fid]) => Boolean(fid));
        for (const [seatId, fid] of assignedEntries) {
          if (!sel.seats.includes(seatId)) continue;
          const label = formatSeatDisplay(m.mode, seatId);
          sb.rpc('send_friend_message', {
            p_friend_id: fid,
            p_body: `🎮 I booked ${label} for you in ${m.title} (${formatMatchIdTag(m)})! Check Match Hub before start.`,
          }).then(() => {}).catch(() => {});
        }

        const holdNotice = heldLabels.length > 0 ? ` & held ${heldLabels.join(', ')} for 3 mins!` : '';
        const holdErrMsg = holdErrors.join(' | ');

        closeModal();
        const assignedLabel = Array.isArray(data?.assigned_slots) && data.assigned_slots.length > 0
          ? data.assigned_slots.join(', ')
          : formatSlotLabel(m.mode, sel.seats);
        showToast(`Confirmed ${assignedLabel} in ${m.title}${holdNotice}`, 'success');
        if (holdErrMsg) {
          setTimeout(() => showToast(`Slot booked, but hold failed: ${holdErrMsg}`, 'error'), 350);
        }
        await syncAllData();
      } catch (err) {
        sel.busy = false;
        showToast(err.message || 'Slot booking failed.', 'error');
        if (String(err.message || '').toLowerCase().includes('just booked')) {
          openJoinModal(m.id);
        } else {
          renderJoinSlotModalBody();
        }
      }
    }

    function _teardownMatchHubRealtime() {
      if (state.matchHub?.realtimeCh) {
        try { sb.removeChannel(state.matchHub.realtimeCh); } catch {}
        state.matchHub.realtimeCh = null;
      }
    }

    function closeMatchHub() {
      _teardownMatchHubRealtime();
      state.matchHub.tourId = null;
      state.matchHub.ticketId = null;
      const scr = document.getElementById('matchHubScreen');
      if (scr) scr.classList.remove('open');
    }

    function _renderMatchHeadNoticeBox(tour, msgData) {
      const notice = String((msgData?.admin_notice ?? tour?.admin_notice) || '').trim();
      if (!notice) return '';
      const updatedAt = msgData?.notice_updated_at || tour?.notice_updated_at || null;

      return `
        <div style="
          background:linear-gradient(135deg, rgba(245,158,11,0.16), rgba(109,40,217,0.18));
          border:1.5px solid rgba(251,191,36,0.55);
          border-radius:12px;padding:12px 13px;display:flex;flex-direction:column;gap:7px;
        ">
          <div class="flex-between gap-6">
            <span class="text-xs font-bold text-gold" style="letter-spacing:0.35px;">📢 ADMIN NOTICE</span>
            ${updatedAt ? `<span style="font-size:9.5px;color:var(--text-secondary);">${formatDateTime(updatedAt)}</span>` : ''}
          </div>
          <div style="font-size:12.5px;color:#f8fafc;line-height:1.5;white-space:pre-wrap;word-break:break-word;background:rgba(0,0,0,0.24);border-radius:9px;padding:9px 11px;">${formatNoticeWithLinks(notice)}</div>
        </div>`;
    }

    function _getMyMatchTickets(tourId) {
      const tid = String(tourId || '');
      return (state.supportTickets || [])
        .filter((tk) => String(tk.linked_type || '').toLowerCase() === 'tournament' && String(tk.linked_id || '') === tid)
        .sort((a, b) => new Date(b.last_message_at || b.created_at || 0) - new Date(a.last_message_at || a.created_at || 0));
    }

    function _subscribeMatchHubTicketRealtime(ticketId) {
      _teardownMatchHubRealtime();
      if (!ticketId || !state.matchHub.tourId) return;
      state.matchHub.realtimeCh = sb
        .channel(`sz-mh-ticket-${ticketId}-${Date.now()}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `ticket_id=eq.${ticketId}` },
          async () => {
            if (!state.matchHub.tourId || String(state.matchHub.ticketId) !== String(ticketId)) return;
            await refreshMyTicketsOnly();
            await _loadMatchHubTicketMessages(ticketId);
            if (state.matchHub.tab === 'support') _renderMatchHubBody(true);
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'support_tickets', filter: `id=eq.${ticketId}` },
          async () => {
            if (!state.matchHub.tourId || String(state.matchHub.ticketId) !== String(ticketId)) return;
            await refreshMyTicketsOnly();
            if (state.matchHub.tab === 'support') _renderMatchHubBody(true);
          }
        )
        .subscribe();
    }

    async function _loadMatchHubTicketMessages(ticketId) {
      if (!ticketId) {
        state.matchHub.ticketMsgs = [];
        return;
      }
      const tk = (state.supportTickets || []).find((x) => String(x.id) === String(ticketId));
      const { data, error } = await sb
        .from('support_messages')
        .select('id,ticket_id,sender_id,sender_role,message,image_url,is_internal_note,created_at')
        .eq('ticket_id', ticketId)
        .eq('is_internal_note', false)
        .order('created_at', { ascending: true })
        .limit(80);

      let msgs = (!error && Array.isArray(data)) ? data.filter((m) => !m.is_internal_note) : [];
      if (tk) {
        const initBody = String(tk.message || '').trim();
        const hasInit = msgs.length > 0 && initBody && String(msgs[0].message || '').trim() === initBody;
        if (initBody && !hasInit) {
          msgs = [{
            id: `init-${tk.id}`,
            ticket_id: tk.id,
            sender_id: tk.user_id,
            sender_role: 'player',
            message: initBody,
            image_url: '',
            is_internal_note: false,
            created_at: tk.created_at,
          }, ...msgs];
        }
        if (tk.admin_reply && !msgs.some((m) => ['staff', 'super_admin', 'admin'].includes(String(m.sender_role || '').toLowerCase()))) {
          msgs.push({
            id: `legacy-${tk.id}`,
            ticket_id: tk.id,
            sender_id: null,
            sender_role: 'staff',
            message: tk.admin_reply,
            image_url: '',
            is_internal_note: false,
            created_at: tk.updated_at || tk.created_at,
          });
        }
      }
      state.matchHub.ticketMsgs = msgs;
    }

    async function switchMatchHubTab(tab) {
      state.matchHub.tab = tab;
      if (tab === 'support' && state.session?.user?.id && state.matchHub.tourId) {
        state.matchHub.ticketLoading = true;
        _renderMatchHubBody(false);
        await refreshMyTicketsOnly();
        const tks = _getMyMatchTickets(state.matchHub.tourId);
        const chosen = tks.find((x) => ['open', 'in_progress', 'waiting_user'].includes(String(x.status || 'open').toLowerCase())) || tks[0] || null;
        state.matchHub.ticketId = chosen?.id || null;
        await _loadMatchHubTicketMessages(state.matchHub.ticketId);
        state.matchHub.ticketLoading = false;
        if (state.matchHub.ticketId) _subscribeMatchHubTicketRealtime(state.matchHub.ticketId);
      }
      _renderMatchHubBody(false);
    }

    function selectMatchHubTicket(ticketId) {
      state.matchHub.ticketId = ticketId;
      state.matchHub.ticketLoading = true;
      _renderMatchHubBody(false);
      _loadMatchHubTicketMessages(ticketId).then(() => {
        state.matchHub.ticketLoading = false;
        _subscribeMatchHubTicketRealtime(ticketId);
        _renderMatchHubBody(false);
      });
    }

    function _renderMatchSupportTabHtml(tour) {
      if (!state.session || !state.profile) {
        return `
          <div class="card" style="text-align:center;padding:24px 16px;">
            <div class="font-bold" style="font-size:14px;">Sign In for Match Support</div>
            <p class="text-xs text-muted mt-6">Sign in to chat directly with Admin about this match.</p>
            <button type="button" class="btn-primary mt-14" onclick="openAuthModal('login','Sign in to access Match Support chat.')">Sign In</button>
          </div>`;
      }

      const myMatchEntries = (state.myEntries || []).filter((e) => String(e.tournament_id) === String(tour.id));
      if (myMatchEntries.length === 0) {
        return `
          <div class="card" style="text-align:center;padding:24px 16px;">
            <div class="font-bold" style="font-size:14px;">Joined Players Only</div>
            <p class="text-xs text-muted mt-6" style="line-height:1.5;">In-match support chat is exclusively for players who joined <strong>${esc(tour.title)}</strong>. For general questions, use Customer Support.</p>
            <button type="button" class="btn-purple mt-14" onclick="openContactModal('Question about Match ${escJs(formatMatchIdTag(tour))} (${escJs(tour.title)})', { category: 'general' })">Open General Support</button>
          </div>`;
      }

      if (state.matchHub.ticketLoading) {
        return `<div class="text-xs text-muted" style="text-align:center;padding:24px;">Loading match support chat...</div>`;
      }

      const tks = _getMyMatchTickets(tour.id);
      const activeTk = tks.find((x) => ['open', 'in_progress', 'waiting_user'].includes(String(x.status || 'open').toLowerCase())) || null;
      const selTk = tks.find((x) => String(x.id) === String(state.matchHub.ticketId)) || activeTk || tks[0] || null;
      const s = state.settings || {};
      const waLink = s.whatsapp_link || s.whatsapp_url || '';
      const tgLink = s.telegram_link || s.telegram_url || '';
      const tag = formatMatchIdTag(tour);

      const newTicketFormHtml = `
        <div class="card" style="display:flex;flex-direction:column;gap:9px;">
          <div class="font-bold text-xs text-gold">RAISE SUPPORT CHAT FOR MATCH ${esc(tag)}</div>
          <div class="text-xs text-muted">Your Slot: <strong style="color:#fff;">${esc(myMatchEntries.map((e) => `${e.in_game_name} (${e.slot_label})`).join(', '))}</strong></div>
          <div>
            <label class="text-xs text-muted font-bold">ISSUE TYPE</label>
            <select id="mhSupCat" class="form-input">
              <option value="match">Match / Room ID Issue</option>
              <option value="prize">Prize / Kills / Scoreboard Issue</option>
              <option value="hacker">Report Hacker / Fair-Play</option>
              <option value="general">Other Match Question</option>
            </select>
          </div>
          <div>
            <label class="text-xs text-muted font-bold">SUBJECT</label>
            <input id="mhSupSubject" class="form-input" value="Issue in Match ${esc(tag)} (${esc(tour.title)})" />
          </div>
          <div>
            <label class="text-xs text-muted font-bold">MESSAGE TO ADMIN</label>
            <textarea id="mhSupMsg" rows="3" maxlength="1000" class="form-input" placeholder="Explain your issue clearly (kills, rank, slot, or POV details)..."></textarea>
          </div>
          <button id="mhSupCreateBtn" type="button" class="btn-primary w-full" onclick="createInMatchTicket('${escJs(tour.id)}')">💬 Start Match Support Chat</button>
        </div>`;

      if (!selTk) {
        return newTicketFormHtml;
      }

      const st = _formatUserSupStatus(selTk.status);
      const normSt = String(selTk.status || 'open').toLowerCase();
      const isClosed = normSt === 'closed';
      const isResolvedOrClosed = normSt === 'resolved' || normSt === 'closed';
      const msgs = state.matchHub.ticketMsgs || [];

      return `
        ${tks.length > 1 ? `
          <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
            ${tks.map((tk) => `
              <button type="button" onclick="selectMatchHubTicket('${escJs(tk.id)}')" style="
                padding:5px 10px;border-radius:999px;font-size:10.5px;font-weight:800;white-space:nowrap;flex-shrink:0;
                background:${String(tk.id) === String(selTk.id) ? 'linear-gradient(135deg,var(--purple-start),var(--purple-end))' : 'var(--bg-card)'};
                border:1px solid ${String(tk.id) === String(selTk.id) ? '#a78bfa' : 'var(--border-subtle)'};
                color:#fff;
              ">Ticket #${esc(getEntityNumId(tk))} (${esc(_formatUserSupStatus(tk.status).label)})</button>`).join('')}
          </div>` : ''}

        <div class="card" style="padding:11px 12px;display:flex;flex-direction:column;gap:9px;">
          <div class="flex-between gap-6">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
              <span class="match-id-pill">Ticket #${esc(getEntityNumId(selTk))}</span>
              <span class="chip" style="padding:2px 6px;font-size:9.5px;">${esc(_catLabel(selTk.category))}</span>
            </div>
            <span class="status-pill ${st.cls}" style="flex-shrink:0;">${esc(st.label)}</span>
          </div>

          <div class="font-bold text-xs" style="color:#fff;">${esc(selTk.subject)}</div>

          <div id="mhTicketFeed" style="display:flex;flex-direction:column;gap:8px;max-height:280px;overflow-y:auto;background:var(--bg-app);border:1px solid var(--border-subtle);border-radius:11px;padding:10px;">
            ${msgs.length === 0
              ? `<div class="text-xs text-muted" style="text-align:center;padding:14px;">No messages yet.</div>`
              : msgs.map((m) => {
                  const isStaff = ['staff', 'super_admin', 'admin'].includes(String(m.sender_role || '').toLowerCase());
                  return `
                    <div style="display:flex;justify-content:${isStaff ? 'flex-start' : 'flex-end'};">
                      <div style="
                        max-width:86%;padding:8px 11px;border-radius:11px;
                        background:${isStaff ? 'rgba(109,40,217,0.22)' : 'rgba(249,115,22,0.18)'};
                        border:1px solid ${isStaff ? 'rgba(167,139,250,0.4)' : 'rgba(249,115,22,0.4)'};
                      ">
                        <div class="text-xs font-bold" style="color:${isStaff ? '#ddd6fe' : '#fdba74'};margin-bottom:2px;">${isStaff ? 'ScrimZone Admin' : 'You'}</div>
                        <div class="text-xs" style="color:#f8fafc;white-space:pre-wrap;word-break:break-word;line-height:1.45;">${formatNoticeWithLinks(m.message)}</div>
                        <div style="font-size:9px;color:var(--text-secondary);margin-top:4px;text-align:right;">${formatDateTime(m.created_at)}</div>
                      </div>
                    </div>`;
                }).join('')
            }
          </div>

          ${(waLink || tgLink) ? `
            <div style="background:rgba(16,185,129,0.09);border:1px solid rgba(16,185,129,0.28);border-radius:9px;padding:8px 10px;">
              <div class="text-xs font-bold" style="color:#6ee7b7;">Need to share POV / screenshot proof?</div>
              <div style="display:grid;grid-template-columns:${waLink && tgLink ? '1fr 1fr' : '1fr'};gap:7px;margin-top:6px;">
                ${waLink ? `<button type="button" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);box-shadow:none;padding:6px 8px;font-size:10.5px;" onclick="sendProofOnChannel('whatsapp','${escJs(selTk.id)}')">Send on WhatsApp</button>` : ''}
                ${tgLink ? `<button type="button" class="btn-purple" style="padding:6px 8px;font-size:10.5px;" onclick="sendProofOnChannel('telegram','${escJs(selTk.id)}')">Send on Telegram</button>` : ''}
              </div>
            </div>` : ''}

          ${isResolvedOrClosed ? `
            <div style="background:var(--bg-app);border:1px solid var(--border-subtle);border-radius:10px;padding:9px;text-align:center;">
              <div class="text-xs font-bold text-gold">${selTk.rating ? `Your Rating: ${'★'.repeat(selTk.rating)}${'☆'.repeat(5 - selTk.rating)} (${selTk.rating}/5)` : 'Rate Support Experience'}</div>
              <div style="display:flex;justify-content:center;gap:7px;margin-top:6px;">
                ${[1, 2, 3, 4, 5].map((star) => `
                  <button type="button" onclick="rateInMatchTicket('${escJs(selTk.id)}', ${star})" style="font-size:19px;line-height:1;padding:4px 6px;border-radius:8px;background:${(selTk.rating || 0) >= star ? 'rgba(251,191,36,0.2)' : 'var(--bg-elevated)'};color:${(selTk.rating || 0) >= star ? 'var(--gold)' : 'var(--text-muted)'};">★</button>
                `).join('')}
              </div>
            </div>` : ''}

          ${!isClosed
            ? `<div style="display:flex;gap:7px;align-items:flex-end;">
                 <textarea id="mhTicketReplyInput" rows="2" maxlength="1000" class="form-input" style="margin-top:0;flex:1;" placeholder="Type message to Admin..."></textarea>
                 <button id="mhTicketReplyBtn" type="button" class="btn-primary" style="padding:11px 14px;flex-shrink:0;" onclick="sendInMatchTicketReply('${escJs(selTk.id)}')">Send</button>
               </div>`
            : `<div class="text-xs text-muted" style="text-align:center;">This ticket is closed.</div>`
          }
        </div>

        ${!activeTk ? newTicketFormHtml : ''}
      `;
    }

    async function createInMatchTicket(tourId) {
      if (!requireLogin('Sign in to start Match Support chat.')) return;
      const category = document.getElementById('mhSupCat')?.value || 'match';
      const subject = (document.getElementById('mhSupSubject')?.value || '').trim();
      const message = (document.getElementById('mhSupMsg')?.value || '').trim();
      const btn = document.getElementById('mhSupCreateBtn');
      if (!subject || !message) return showToast('Enter subject and message.', 'error');
      if (btn) { btn.disabled = true; btn.textContent = 'Starting chat...'; }

      try {
        const { data, error } = await sb.rpc('create_support_ticket', {
          p_subject: subject,
          p_message: message,
          p_category: category,
          p_linked_type: 'tournament',
          p_linked_id: tourId,
        });
        if (error) throw error;
        showToast('Match support chat started!', 'success');
        await refreshMyTicketsOnly();
        state.matchHub.ticketId = data?.ticket_id || (_getMyMatchTickets(tourId)[0]?.id || null);
        await _loadMatchHubTicketMessages(state.matchHub.ticketId);
        if (state.matchHub.ticketId) _subscribeMatchHubTicketRealtime(state.matchHub.ticketId);
        _renderMatchHubBody(false);
      } catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = '💬 Start Match Support Chat'; }
        showToast(err.message || 'Could not start match support chat.', 'error');
      }
    }

    async function sendInMatchTicketReply(ticketId) {
      if (!requireLogin('Sign in to reply.')) return;
      const inp = document.getElementById('mhTicketReplyInput');
      const btn = document.getElementById('mhTicketReplyBtn');
      const msg = (inp?.value || '').trim();
      if (!msg) return showToast('Type a message first.', 'error');
      if (btn) { btn.disabled = true; btn.textContent = '...'; }

      try {
        const { error } = await sb.rpc('player_reply_support_ticket', {
          p_ticket_id: ticketId,
          p_message: msg,
        });
        if (error) throw error;
        if (inp) inp.value = '';
        await refreshMyTicketsOnly();
        await _loadMatchHubTicketMessages(ticketId);
        _renderMatchHubBody(false);
        showToast('Reply sent!', 'success');
      } catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
        showToast(err.message || 'Could not send reply.', 'error');
      }
    }

    async function rateInMatchTicket(ticketId, rating) {
      try {
        const { error } = await sb.rpc('rate_support_ticket', { p_ticket_id: ticketId, p_rating: rating });
        if (error) throw error;
        const tk = (state.supportTickets || []).find((x) => String(x.id) === String(ticketId));
        if (tk) tk.rating = rating;
        _renderMatchHubBody(false);
        showToast(`Thanks for rating ${rating}/5!`, 'success');
      } catch (err) {
        showToast(err.message || 'Could not save rating.', 'error');
      }
    }

    function _renderMatchHubBody(preserveInput = false) {
      const mh = state.matchHub;
      const tour = state.tournaments.find((t) => String(t.id) === String(mh.tourId));
      const bodyEl = document.getElementById('matchHubBody');
      if (!tour || !bodyEl) return;

      const prevDraft = preserveInput ? (document.getElementById('mhTicketReplyInput')?.value || '') : '';
      const hadFocus = preserveInput && document.activeElement?.id === 'mhTicketReplyInput';

      const tag = formatMatchIdTag(tour);
      document.getElementById('matchHubTitle').textContent = `${tag} • ${tour.title}`;
      document.getElementById('matchHubSub').textContent = `${tour.game_type} • ${tour.mode} • ${tour.map || getDefaultMapForGame(tour.game_type)} (${tour.perspective || 'TPP'})`;
      syncHeaderUI();

      const tab = mh.tab || 'scoreboard';
      const rows = mh.scoreboard || [];
      const msgData = mh.messages || {};
      const alerts = Array.isArray(msgData.alerts) ? msgData.alerts : [];
      const hasNotice = Boolean(String((msgData.admin_notice ?? tour.admin_notice) || '').trim());
      const msgBadgeCount = alerts.length + (hasNotice ? 1 : 0);
      const myTks = _getMyMatchTickets(tour.id);
      const st = String(tour.status || 'Upcoming');
      const headBoxHtml = _renderMatchHeadNoticeBox(tour, msgData);
      const myMatchEntries = (state.myEntries || []).filter((e) => String(e.tournament_id) === String(tour.id));

      let tabContentHtml = '';
      if (mh.loading) {
        tabContentHtml = `<div class="card text-xs text-muted" style="text-align:center;padding:28px;">Loading live match scoreboard &amp; updates...</div>`;
      } else if (tab === 'scoreboard') {
        const bannerText = st === 'Completed'
          ? { text: 'FINAL VERIFIED SCOREBOARD', color: '#6ee7b7', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.38)' }
          : st === 'Under Review'
            ? { text: 'PROVISIONAL SCOREBOARD • UNDER REVIEW', color: '#fde047', bg: 'rgba(251,191,36,0.14)', border: 'rgba(251,191,36,0.4)' }
            : st === 'Ongoing'
              ? { text: 'MATCH IN PROGRESS', color: '#93c5fd', bg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.4)' }
              : st === 'Cancelled'
                ? { text: 'MATCH CANCELLED', color: '#fca5a5', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.4)' }
                : { text: 'UPCOMING MATCH', color: '#c4b5fd', bg: 'rgba(109,40,217,0.18)', border: 'rgba(167,139,250,0.4)' };

        const slotHoldPanelHtml = _renderMatchHubSlotHoldHtml(tour, myMatchEntries, mh.slotStateRows || []);

        tabContentHtml = `
          ${headBoxHtml}
          ${slotHoldPanelHtml}
          <div style="text-align:center;font-size:10px;font-weight:900;letter-spacing:0.5px;color:${bannerText.color};background:${bannerText.bg};border:1px solid ${bannerText.border};border-radius:9px;padding:6px 10px;">
            ${bannerText.text}
          </div>
          ${rows.length === 0
            ? `<div class="card text-xs text-muted" style="text-align:center;padding:26px 16px;line-height:1.5;">
                 ${st === 'Upcoming'
                   ? 'Match has not started yet. Check the <strong>Messages</strong> tab for host notices &amp; rules!'
                   : st === 'Cancelled'
                     ? `This match was cancelled.${tour.cancel_reason ? ` Reason: ${esc(tour.cancel_reason)}` : ''}`
                     : 'Scoreboard list will appear here once Admin enters kills &amp; ranks after the match.'}
               </div>`
            : `<div class="sb-list-card">
                <div class="sb-list-head">
                  <span>RANK</span>
                  <span>PLAYER</span>
                  <span style="text-align:center;">KILLS</span>
                  <span style="text-align:right;">PRIZE</span>
                </div>
                ${rows.map((r, i) => {
                  const medal = r.rank_pos === 1 ? '🥇' : r.rank_pos === 2 ? '🥈' : r.rank_pos === 3 ? '🥉' : (r.rank_pos > 0 ? `#${r.rank_pos}` : `#${i + 1}`);
                  return `
                    <div class="sb-list-row ${r.is_mine ? 'is-mine' : ''}">
                      <span style="font-weight:900;color:var(--gold);font-size:13px;">${medal}</span>
                      <div style="min-width:0;">
                        <div class="font-bold" style="color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                          ${esc(r.in_game_name)}${r.is_mine ? ' <span class="text-gold">(You)</span>' : ''}
                        </div>
                        <div style="font-size:10px;color:var(--text-secondary);margin-top:1px;">
                          ${esc(r.slot_label)}${r.group_name ? ` • ${esc(r.group_name)}` : ''}
                        </div>
                      </div>
                      <span style="text-align:center;font-weight:800;color:#cbd5e1;">${Number(r.kills) || 0}</span>
                      <span class="font-black ${Number(r.total_prize) > 0 ? 'text-green' : 'text-muted'}" style="text-align:right;">
                        ${Number(r.total_prize) > 0 ? `+${Number(r.total_prize)} C` : '0 C'}
                      </span>
                    </div>`;
                }).join('')}
              </div>`
          }`;
      } else if (tab === 'messages') {
        tabContentHtml = `
          ${headBoxHtml || `<div class="card text-xs text-muted" style="text-align:center;padding:20px;">No custom Admin message posted for this match yet.</div>`}

          ${st === 'Cancelled' && tour.cancel_reason ? `
            <div class="card" style="background:rgba(239,68,68,0.12);border-color:rgba(239,68,68,0.38);padding:11px 13px;">
              <div class="text-xs font-bold text-red">Match Cancelled Notice</div>
              <div class="text-xs mt-6" style="color:#fecaca;">${esc(tour.cancel_reason)}</div>
            </div>` : ''}

          <div>
            <div class="text-xs font-bold text-muted" style="margin-bottom:8px;">HOST ALERTS &amp; MATCH UPDATES (${alerts.length})</div>
            ${alerts.length === 0
              ? `<div class="card text-xs text-muted" style="text-align:center;padding:18px;">No match alerts received yet.</div>`
              : `<div style="display:flex;flex-direction:column;gap:8px;">
                  ${alerts.map((al) => `
                    <div class="card" style="padding:11px 13px;">
                      <div class="flex-between gap-6">
                        <span class="font-bold text-gold text-xs">${esc(al.title)}</span>
                        <span style="font-size:9.5px;color:var(--text-secondary);flex-shrink:0;">${formatDateTime(al.created_at)}</span>
                      </div>
                      <div class="text-xs text-muted mt-6" style="white-space:pre-wrap;line-height:1.45;">${formatNoticeWithLinks(al.message)}</div>
                    </div>`).join('')}
                </div>`
            }
          </div>`;
      } else {
        tabContentHtml = _renderMatchSupportTabHtml(tour);
      }

      bodyEl.innerHTML = `
        <div class="card" style="padding:12px 13px;display:flex;flex-direction:column;gap:8px;">
          <div class="flex-between gap-6">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button type="button" class="match-id-pill" onclick="copyText('${esc(tag)}', 'Match ID ${esc(tag)} copied!')">${esc(tag)}</button>
              <span class="live-pill">${esc(st)}</span>
            </div>
            <span class="text-xs text-muted">${esc(tour.match_time_label)}</span>
          </div>
          <div class="match-stats-grid" style="padding:8px 6px;">
            <div>
              <div style="font-size:9.5px;color:var(--text-secondary);">PRIZE POOL</div>
              <div class="font-black text-gold mt-6">${tour.prize_pool} C</div>
            </div>
            <div>
              <div style="font-size:9.5px;color:var(--text-secondary);">PER KILL</div>
              <div class="font-black text-green mt-6">${tour.per_kill} C</div>
            </div>
            <div>
              <div style="font-size:9.5px;color:var(--text-secondary);">ENTRY</div>
              <div class="font-black mt-6" style="color:#fb923c;">${tour.entry_fee === 0 ? 'FREE' : tour.entry_fee + ' C'}</div>
            </div>
          </div>
          ${renderWatchMatchBtn({ ...tour, watch_url: msgData.watch_url || tour.watch_url || '' }, true)}
          ${myMatchEntries.length > 0 && (st === 'Upcoming' || st === 'Ongoing') ? renderRoomCredBox(tour, myMatchEntries) : ''}
        </div>

        <div class="seg-tabs seg-tabs-3">
          <button type="button" class="seg-btn ${tab === 'scoreboard' ? 'active' : ''}" onclick="switchMatchHubTab('scoreboard')">🏆 Scoreboard</button>
          <button type="button" class="seg-btn ${tab === 'messages' ? 'active' : ''}" onclick="switchMatchHubTab('messages')">📢 Messages${msgBadgeCount > 0 ? ` (${msgBadgeCount})` : ''}</button>
          <button type="button" class="seg-btn ${tab === 'support' ? 'active' : ''}" onclick="switchMatchHubTab('support')">💬 Support${myTks.length > 0 ? ` (${myTks.length})` : ''}</button>
        </div>

        ${tabContentHtml}
      `;

      const feed = document.getElementById('mhTicketFeed');
      if (feed) feed.scrollTop = feed.scrollHeight;
      if (preserveInput && prevDraft) {
        const inp = document.getElementById('mhTicketReplyInput');
        if (inp) {
          inp.value = prevDraft;
          if (hadFocus) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
          }
        }
      }
    }

    async function refreshMatchHubLive(silent = true) {
      const tourId = state.matchHub.tourId;
      if (!tourId) return;
      const tour = state.tournaments.find((t) => String(t.id) === String(tourId));
      if (!tour) return;

      const [sbRes, msgRes, slotStRes] = await Promise.all([
        sb.rpc('get_match_scoreboard', { p_tournament_id: tourId }).then((r) => r).catch(() => ({ data: [], error: true })),
        sb.rpc('get_match_messages', { p_tournament_id: tourId }).then((r) => r).catch(() => ({ data: null, error: true })),
        state.session?.user?.id
          ? sb.rpc('get_tournament_slot_state', { p_tournament_id: tourId }).then((r) => r).catch(() => ({ data: [], error: true }))
          : Promise.resolve({ data: [], error: false }),
      ]);

      if (String(state.matchHub.tourId) !== String(tourId)) return;

      state.matchHub.loading = false;
      state.matchHub.scoreboard = (!sbRes?.error && Array.isArray(sbRes.data)) ? sbRes.data : [];
      state.matchHub.slotStateRows = (!slotStRes?.error && Array.isArray(slotStRes.data)) ? slotStRes.data : [];
      state.matchHub.messages = (!msgRes?.error && msgRes?.data)
        ? msgRes.data
        : {
            watch_url: tour.watch_url || '',
            admin_notice: tour.admin_notice || '',
            notice_updated_at: tour.notice_updated_at || null,
            alerts: (state.notifications || []).filter((n) => String(n.tournament_id || '') === String(tourId)),
          };

      if (state.matchHub.tab === 'support' && state.session?.user?.id) {
        await refreshMyTicketsOnly();
        if (state.matchHub.ticketId) {
          await _loadMatchHubTicketMessages(state.matchHub.ticketId);
        }
      }

      _renderMatchHubBody(true);
      if (!silent) showToast('Match details refreshed!', 'info');
    }

    async function openMatchDetailsModal(tourId, initialTab = 'scoreboard') {
      const tour = state.tournaments.find((t) => String(t.id) === String(tourId));
      if (!tour) return;

      // Close Contest modal if user tapped from My Contest
      if (state.openContestStatus) {
        closeModal(true);
      }

      _teardownMatchHubRealtime();
      state.matchHub = {
        tourId,
        tab: initialTab || 'scoreboard',
        scoreboard: [],
        messages: null,
        loading: true,
        ticketId: null,
        ticketMsgs: [],
        ticketLoading: false,
        realtimeCh: null,
      };

      document.getElementById('matchHubScreen').classList.add('open');
      _renderMatchHubBody(false);

      await refreshMatchHubLive(true);

      if (state.matchHub.tab === 'support' && state.session?.user?.id) {
        await switchMatchHubTab('support');
      }
    }

    function _renderMatchHubSlotHoldHtml(tour, myMatchEntries, slotRows) {
      if (!state.session?.user?.id || !tour || tour.status !== 'Upcoming' || !myMatchEntries.length) return '';
      const mode = String(tour.mode || 'SOLO').toUpperCase();
      const totalSlots = Number(tour.total_slots) || 0;
      if (totalSlots <= 0) return '';

      const occupied = new Set((slotRows || []).map((r) => r.seat_id));
      const openSeats = [];
      if (mode === 'SOLO') {
        for (let i = 1; i <= totalSlots; i++) {
          const sid = String(i);
          if (!occupied.has(sid)) openSeats.push(sid);
        }
      } else if (['DUO', 'SQUAD'].includes(mode)) {
        const teamSize = mode === 'DUO' ? 2 : 4;
        const letters = mode === 'DUO' ? ['A', 'B'] : ['A', 'B', 'C', 'D'];
        const myPrefixes = new Set(myMatchEntries.map((e) => String(e.seat_id || '')).filter((s) => /^T\d+-[A-D]$/.test(s)).map((s) => s.replace(/-[A-D]$/, '')));
        if (!myPrefixes.size) return '';
        myPrefixes.forEach((tp) => {
          const tNum = Number(tp.replace('T', ''));
          letters.forEach((lt, lIdx) => {
            if (((tNum - 1) * teamSize + lIdx + 1) > totalSlots) return;
            const sid = `${tp}-${lt}`;
            if (!occupied.has(sid)) openSeats.push(sid);
          });
        });
      } else {
        return '';
      }

      const myHolds = (slotRows || []).filter((r) => r.slot_status === 'held_by_me');
      const friends = typeof szSocial !== 'undefined' ? (szSocial.friends || []) : [];
      if (!openSeats.length && !myHolds.length) return '';

      return `
        <div class="card" style="background:rgba(109,40,217,0.14);border-color:rgba(167,139,250,0.38);padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
          <div class="text-xs font-bold" style="color:#ddd6fe;">👥 ${mode === 'SOLO' ? 'Friend Slot Hold' : 'Squad Teammate Slot Hold'} (3m Lock • Max 2/Match)</div>
          ${myHolds.map((h) => `
            <div class="flex-between gap-6" style="background:var(--bg-app);border-radius:8px;padding:6px 9px;">
              <span class="text-xs text-gold font-bold">⏳ ${esc(formatSeatDisplay(mode, h.seat_id))} held for ${esc(h.holder_name || 'Friend')}</span>
              <button type="button" class="btn-ghost" style="padding:3px 8px;font-size:10px;color:#fca5a5;" onclick="releaseMatchHubSlotHold('${escJs(h.invite_id)}')">Release</button>
            </div>`).join('')}
          ${openSeats.length > 0 ? (
            friends.length === 0
              ? `<div class="text-xs text-muted">Connect friends in <button type="button" style="color:#c4b5fd;font-weight:800;text-decoration:underline;" onclick="closeMatchHub();openSocialHubModal('find')">Social Hub</button> to hold open seats.</div>`
              : `<div style="display:grid;grid-template-columns:1fr 1fr auto;gap:6px;align-items:center;">
                   <select id="mhHoldSeatSel" class="form-input" style="margin-top:0;padding:7px;font-size:11px;">
                     ${openSeats.map((s) => `<option value="${esc(s)}">${esc(formatSeatDisplay(mode, s))}</option>`).join('')}
                   </select>
                   <select id="mhHoldFriendSel" class="form-input" style="margin-top:0;padding:7px;font-size:11px;">
                     <option value="">Pick friend...</option>
                     ${friends.map((f) => `<option value="${esc(f.friend_id)}">${f.is_online ? '🟢 ' : ''}${esc(f.full_name)}</option>`).join('')}
                   </select>
                   <button type="button" class="btn-primary" style="padding:7px 10px;font-size:11px;white-space:nowrap;" onclick="holdMatchHubSeatNow('${escJs(tour.id)}')">Hold 3m</button>
                 </div>`
          ) : ''}
        </div>`;
    }

    async function releaseJoinModalSlotHold(inviteId, tourId) {
      if (!inviteId) return;
      try {
        const { error } = await sb.rpc('decline_or_cancel_game_invite', { p_invite_id: inviteId });
        if (error) throw error;
        showToast('Held seat released back to open.', 'info');
        if (typeof refreshSocialHubState === 'function') refreshSocialHubState(true);
        await openJoinModal(tourId);
      } catch (err) {
        showToast(err.message || 'Could not release hold.', 'error');
      }
    }

    async function holdMatchHubSeatNow(tourId) {
      const seat = document.getElementById('mhHoldSeatSel')?.value;
      const fid = document.getElementById('mhHoldFriendSel')?.value;
      if (!seat || !fid) return showToast('Select a teammate seat and friend.', 'error');
      try {
        const { error } = await sb.rpc('hold_tournament_slot_for_friend', {
          p_tournament_id: tourId,
          p_seat_id: seat,
          p_friend_id: fid,
        });
        if (error) throw error;
        showToast(`Held ${seat} for 3 mins & invited friend!`, 'success');
        if (typeof refreshSocialHubState === 'function') refreshSocialHubState(true);
        await refreshMatchHubLive(true);
      } catch (err) {
        showToast(err.message || 'Could not hold slot.', 'error');
      }
    }

    async function releaseMatchHubSlotHold(inviteId) {
      if (!inviteId) return;
      try {
        const { error } = await sb.rpc('decline_or_cancel_game_invite', { p_invite_id: inviteId });
        if (error) throw error;
        showToast('Held seat released back to open.', 'info');
        if (typeof refreshSocialHubState === 'function') refreshSocialHubState(true);
        await refreshMatchHubLive(true);
      } catch (err) {
        showToast(err.message || 'Could not release hold.', 'error');
      }
    }

    function openMatchScoreboardModal(tourId) {
      openMatchDetailsModal(tourId, 'scoreboard');
    }

