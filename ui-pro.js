/* UI Pro: paneli i ri i ngjarjeve + regjistrimi i shpejtë (zgjidh skuadrën → lojtarin → ruaj).
 * Nuk ndryshon të dhënat: përdor të njëjtat veprime (data-action) dhe formën ekzistuese. */
(() => {
  'use strict';
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const escH = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = {
    sub: '<svg class="ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v14M3 14l4 4 4-4"/><path d="M17 20V6M13 10l4-4 4 4"/></svg>',
    undo: '<svg class="ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    note: '<svg class="ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>'
  };

  /* ---------- Header i ri (nav blu si në portalin kryesor) ---------- */
  window.header = function () {
    return `<header class="topbar"><div class="top-brand"><img class="brand-logo" src="logo-ffk-wide.png" alt="FFK Futsall"><span class="top-sep"></span><span class="top-title">Procesverbali i ndeshjes</span></div><div class="top-actions"><span class="who">Seancë e përkohshme</span><button class="btn btn-light btn-small" data-action="import-json">Hap ruajtjen</button></div></header>`;
  };

  /* ---------- Paneli i ngjarjeve (live) ---------- */
  window.actionPanelHtml = function () {
    if (data.phase === 'finished') return `<section class="action-panel closed"><div class="ap-head">Regjistrimi i ngjarjeve është mbyllur <small>Ndeshja përfundoi</small></div></section>`;
    const h = currentHalfKey(), hl = h === 'p2' ? 'P2' : 'P1';
    const last = [...data.timeline].filter(e => !e.auto).pop();
    const lastTxt = last ? `${eventTitle(last)} · ${escH(data.teams[last.team]?.name || '')} · ${escH(last.minute || '')}'` : '';
    const col = side => {
      const name = data.teams[side].name || ('Skuadra ' + side.toUpperCase());
      const f = foulCount(side, h), cls = f >= 5 ? 'bonus' : f === 4 ? 'warn4' : '';
      return `<div class="ap-col ap-${side}"><div class="ap-team"><i class="ap-badge">${side === 'a' ? 'VENDAS' : 'MYSAFIR'}</i>${escH(name)}</div>
        <button type="button" class="ap-btn goal" data-action="add-goal" data-side="${side}"><span>${ICON.goal} Gol</span></button>
        <div class="ap-foul ${cls}"><button type="button" class="ap-btn foul" data-action="add-foul" data-side="${side}"><span>${ICON.foul} Faul <em>${hl}</em></span><b>${f}</b></button><button type="button" class="ap-undo" data-action="undo-foul" data-side="${side}" title="Zhbëj faullin e fundit" aria-label="Zhbëj faullin e fundit">−</button></div>
        <div class="ap-two"><button type="button" class="ap-btn card" data-action="add-card" data-side="${side}"><span>${ICON.card} Karton</span></button><button type="button" class="ap-btn timeout" data-action="add-timeout" data-side="${side}"><span>${ICON.timeout} Time-out</span></button></div>
        <button type="button" class="ap-btn sub" data-action="add-sub" data-side="${side}"><span>${ico.sub} Zëvendësim</span></button></div>`;
    };
    const hint = data.phase === 'setup' ? `<div class="ap-hint">Shtyp “Fillo pjesën e parë” lart që ora të nisë. Pastaj regjistro ngjarjet me një prekje.</div>` : '';
    return `<section class="action-panel" aria-label="Regjistro ngjarje"><div class="ap-head">Regjistro ngjarje <small>faullat e ${hl} · minuta ${currentMatchMinute()}'</small></div>${hint}<div class="ap-grid">${col('a')}${col('b')}</div>
      <div class="ap-foot"><button type="button" class="ap-link" data-action="add-note">${ico.note} Shto shënim</button>${last ? `<button type="button" class="ap-link undo" data-action="delete-event" data-id="${escH(last.id)}" title="Fshi ngjarjen e fundit">${ico.undo} Zhbëj të fundit: ${lastTxt}</button>` : ''}</div></section>`;
  };

  /* Zëvendësimi nga paneli: skuadra e zgjedhur është e para */
  const baseAction = window.action;
  window.action = function (name, button) {
    if (name === 'add-sub') { renderEventModal('substitution', null, button && button.dataset.side); return; }
    return baseAction.apply(this, arguments);
  };

  /* ---------- Modal i shpejtë ---------- */
  const baseModal = window.renderEventModal;
  window.renderEventModal = function (kind, existing, presetSide) {
    baseModal.apply(this, arguments);
    try { enhance(kind, existing, presetSide); } catch (e) { console.warn('ui-pro', e); }
  };

  function sideName(s) { return data.teams[s].name || ('Skuadra ' + s.toUpperCase()); }
  function fire(el) { el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); }

  function enhance(kind, existing, presetSide) {
    const form = q('#eventForm'); if (!form) return;
    form.classList.add('qe', 'qe-' + kind);
    const body = q('.modal-body', form), team = q('#eventTeam', form);
    const titles = { goal: 'Gol', card: 'Karton', substitution: 'Zëvendësim', foul: 'Faul', timeout: 'Time-out', note: 'Shënim' };
    const submit = q('button[type=submit]', form);
    if (submit && !existing) submit.textContent = 'Ruaj: ' + (titles[kind] || 'ngjarjen');

    /* 1) Skuadra: dy buton të mëdhenj */
    if (team) {
      const lab = team.closest('label'); if (lab) lab.classList.add('qe-hide');
      const seg = document.createElement('div'); seg.className = 'qe-seg qe-teams';
      seg.innerHTML = ['a', 'b'].map(s => `<button type="button" data-qt="${s}" class="${team.value === s ? 'on' : ''}"><small>${s === 'a' ? 'Vendas' : 'Mysafir'}</small>${escH(sideName(s))}</button>`).join('');
      body.prepend(seg);
      seg.addEventListener('click', e => {
        const b = e.target.closest('[data-qt]'); if (!b) return;
        team.value = b.dataset.qt; fire(team);
        qa('[data-qt]', seg).forEach(x => x.classList.toggle('on', x === b));
        buildGrid();
      });
    }

    /* 2) Zgjedhja e lojtarit me numra (gol, karton) */
    const choice = q('#playerChoice', form);
    let gridHost = null;
    function buildGrid() {
      if (!choice) return;
      const s = team ? team.value : 'a';
      const players = data.teams[s].players.map((p, i) => ({ p, i })).filter(x => x.p.shirtNo || x.p.name);
      const offs = kind === 'card' ? (data.teams[s].officials || []).map((o, i) => ({ o, i })).filter(x => x.o && x.o.enabled !== false && String(x.o.name || '').trim()) : [];
      const sel = form.elements.shirtNo ? String(form.elements.shirtNo.value || '') : '';
      const nm = form.elements.playerName ? String(form.elements.playerName.value || '') : '';
      const blocked = (sh, n) => (kind === 'goal' || kind === 'card') && typeof isRedBlocked === 'function' && isRedBlocked(s, sh, n, modalEventId);
      const btn = (val, num, name, bl, off) => `<button type="button" class="qe-p${off ? ' off' : ''}${bl ? ' red' : ''}${(sel && sel === String(num) && (!nm || nm === name)) ? ' on' : ''}" data-pv="${val}" ${bl ? 'disabled' : ''}><b>${escH(num || '—')}</b><span>${escH(name || 'Pa emër')}</span>${bl ? '<i>KARTON I KUQ</i>' : ''}</button>`;
      const html = players.map(({ p, i }) => btn(i, p.shirtNo, p.name, blocked(p.shirtNo, p.name))).join('') + offs.map(({ o, i }) => btn('o' + i, officialCode(o.role), o.name, blocked(officialCode(o.role), o.name), true)).join('');
      if (!gridHost) { gridHost = document.createElement('div'); gridHost.className = 'qe-block'; const seg = q('.qe-teams', form); (seg || body).after(gridHost); }
      gridHost.innerHTML = `<div class="qe-label">${kind === 'goal' ? 'Kush e shënoi?' : 'Kush e mori kartonin?'} <small>prek numrin</small></div>${html ? `<div class="qe-grid">${html}</div>` : '<div class="qe-empty">Nuk ka lojtarë në listë. Shkruaj manualisht më poshtë ose shto lojtarët te “Edito ndeshjen”.</div>'}`;
    }
    if (choice && (kind === 'goal' || kind === 'card')) {
      buildGrid();
      form.addEventListener('click', e => {
        const b = e.target.closest('[data-pv]'); if (!b || b.disabled) return;
        choice.value = b.dataset.pv; fire(choice);
        qa('[data-pv]', form).forEach(x => x.classList.toggle('on', x === b));
        const m = q('[name=minute]', form); if (m && kind === 'goal') m.scrollIntoView({ block: 'nearest' });
      });
      /* Fusha manuale futen në një seksion të palosur */
      const det = document.createElement('details'); det.className = 'qe-manual';
      det.innerHTML = '<summary>Nuk është në listë? Shkruaj manualisht</summary><div class="qe-manual-in"></div>';
      const host = q('.qe-manual-in', det);
      if (kind === 'goal') {
        [choice.closest('label'), form.elements.shirtNo?.closest('label'), form.elements.playerName?.closest('label')].filter(Boolean).forEach(n => host.appendChild(n));
      } else {
        const wrap = choice.closest('.field'); if (wrap) host.appendChild(wrap);
      }
      const mark = gridHost || body; mark.after(det);
      if (existing) det.open = true;
      form.addEventListener('invalid', () => { det.open = true; }, true);
    }

    /* 3) Lloji i kartonit: verdhë / kuq si butona */
    const ct = form.elements.cardType;
    if (ct) {
      const lab = ct.closest('label'); if (lab) lab.classList.add('qe-hide');
      const seg = document.createElement('div'); seg.className = 'qe-seg qe-cards';
      seg.innerHTML = `<button type="button" data-ct="yellow" class="y ${ct.value === 'yellow' ? 'on' : ''}"><i></i>Karton i verdhë</button><button type="button" data-ct="red" class="r ${ct.value === 'red' ? 'on' : ''}"><i></i>Karton i kuq</button>`;
      (gridHost || body).before(seg);
      seg.addEventListener('click', e => {
        const b = e.target.closest('[data-ct]'); if (!b) return;
        ct.value = b.dataset.ct; fire(ct);
        qa('[data-ct]', seg).forEach(x => x.classList.toggle('on', x === b));
      });
    }

    /* 4) Minuta me + / − (jo për kartonat me kohë të semaforit) */
    const mi = form.elements.minute;
    if (mi && mi.type === 'number') {
      const lab = mi.closest('label'); if (lab) lab.classList.add('qe-minute');
      const st = document.createElement('div'); st.className = 'qe-step';
      st.innerHTML = '<button type="button" data-d="-1" aria-label="Minus 1">−</button><span>minuta</span><button type="button" data-d="1" aria-label="Plus 1">+</button>';
      mi.after(st);
      st.addEventListener('click', e => {
        const b = e.target.closest('[data-d]'); if (!b) return;
        const v = Math.max(0, Math.min(120, (parseInt(mi.value, 10) || 0) + Number(b.dataset.d)));
        mi.value = v; fire(mi);
      });
    }

    /* 5) Zëvendësimi: lojtarët që dalin/hyjnë nga lista */
    if (kind === 'substitution' && team) {
      const so = form.elements.shirtOut, si = form.elements.shirtIn, on = form.elements.outgoingName, inn = form.elements.incomingName;
      const mk = (title, numEl, nameEl) => {
        const s = team.value;
        const html = data.teams[s].players.filter(p => p.shirtNo || p.name).map(p => `<button type="button" class="qe-p" data-n="${escH(p.shirtNo)}" data-nm="${escH(p.name)}"><b>${escH(p.shirtNo || '—')}</b><span>${escH(p.name || 'Pa emër')}</span></button>`).join('');
        return `<div class="qe-label">${title}</div><div class="qe-grid">${html || '<div class="qe-empty">Nuk ka lojtarë në listë.</div>'}</div>`;
      };
      const out = document.createElement('div'); out.className = 'qe-block qe-out';
      const inb = document.createElement('div'); inb.className = 'qe-block qe-in';
      const fill = () => { out.innerHTML = mk('Kush del nga fusha?', so, on); inb.innerHTML = mk('Kush hyn në fushë?', si, inn); };
      fill();
      q('.qe-teams', form).after(out); out.after(inb);
      q('.qe-teams', form).addEventListener('click', () => setTimeout(fill, 0));
      const pick = (host, numEl, nameEl) => host.addEventListener('click', e => {
        const b = e.target.closest('[data-n]'); if (!b) return;
        numEl.value = b.dataset.n; nameEl.value = b.dataset.nm;
        qa('[data-n]', host).forEach(x => x.classList.toggle('on', x === b));
      });
      pick(out, so, on); pick(inb, si, inn);
      const det = document.createElement('details'); det.className = 'qe-manual';
      det.innerHTML = '<summary>Fusha të detajuara (numra, emra, rreshti i protokollit)</summary><div class="qe-manual-in"></div>';
      const grid = q('.form-grid', form); if (grid) { q('.qe-manual-in', det).appendChild(grid); inb.after(det); }
      form.addEventListener('invalid', () => { det.open = true; }, true);
    }

    const first = q('.qe-teams button.on', form); if (first && !existing) first.focus({ preventScroll: true });
  }
})();

/* ---------- Ngjarjet e palosshme (mbyllen vetë pas 20 sekondash pa veprim) ---------- */
(() => {
  'use strict';
  const IDLE_MS = 20000;
  let open = false, timer = null;
  const q = (s, r = document) => r.querySelector(s);
  const last = () => { const l = [...(data.timeline || [])].filter(e => !e.auto).pop(); return l ? `${eventTitle(l)} · ${(data.teams[l.team] && data.teams[l.team].name) || ''} · ${l.minute || ''}'` : 'Nuk ka ngjarje ende'; };
  function set(box, on) {
    open = on; clearTimeout(timer);
    box.classList.toggle('ev-open', on);
    const b = q('.ev-toggle', box); if (b) { b.setAttribute('aria-expanded', on); b.querySelector('em').textContent = on ? 'Mbyll' : 'Hap'; }
    if (on) timer = setTimeout(() => set(box, false), IDLE_MS);
  }
  const baseLive = window.renderLive;
  window.renderLive = function () {
    baseLive.apply(this, arguments);
    const box = q('.live-events'); if (!box) return;
    const head = q('.live-section-head', box); if (!head) return;
    const n = (data.timeline || []).length;
    box.classList.add('ev-box');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ev-toggle'; btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `<span class="ev-count">${n}</span><span class="ev-last">${escHtml(last())}</span><em>Hap</em><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
    head.after(btn);
    btn.addEventListener('click', () => set(box, !box.classList.contains('ev-open')));
    /* Çdo veprim brenda seksionit e rinis kohëmatësin 20-sekondësh */
    const bump = () => { if (box.classList.contains('ev-open')) { clearTimeout(timer); timer = setTimeout(() => set(box, false), IDLE_MS); } };
    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'focusin', 'scroll'].forEach(t => box.addEventListener(t, bump, { passive: true, capture: true }));
    /* Pas shtimit të një ngjarjeje seksioni mbetet i hapur dhe kohëmatësi fillon nga e para */
    set(box, open);
  };
  function escHtml(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
})();
