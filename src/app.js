{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const L = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';
const R = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
const fmtD = (s, y) => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) }) : '—';
const wd = s => new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short' });
const days = n => n + (Math.abs(n) === 1 ? ' day' : ' days');
const dEnd = o => addD(o.s, o.d - 1);

/* ---------- state: a working copy of the data library, kept in this browser ---------- */
const KEY = 'sagara-rollplan-v1';
const fresh = () => ({ v: 1, user: null, theme: '', grain: 'month', anchor: T0, f: { q: '', st: 'active', cust: '' }, w: JSON.parse(JSON.stringify(WOS)), iss: JSON.parse(JSON.stringify(ISSUES)), log: [], fin: { q: '', from: '', to: '', ready: false }, rollF: 'work', issF: 'active', per: '6m' });
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!(S && S.v === 1 && Array.isArray(S.w) && Array.isArray(S.iss) && S.f && S.fin)) S = fresh();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
let pop = null, undoSnap = null;
const me = () => USERS.find(u => u.id === S.user);
const W = id => S.w.find(w => w.id === id);
const finishOf = w => dEnd(w.ops.at(-1));

/* ---------- derived status ---------- */
const opSt = (w, i) => { const o = w.ops[i]; if (o.done || dTo(dEnd(o)) < 0) return 'done'; if (dTo(o.s) <= 0) return w.hold ? 'hold' : 'progress'; return 'planned'; };
const late = w => dTo(finishOf(w)) - dTo(w.planned);
const woSt = w => {
  if (w.delivered) return ['delivered', 'Delivered', 'grey'];
  if (w.hold) return ['hold', 'On hold', 'orange'];
  if (w.ops.every((_, i) => opSt(w, i) === 'done')) return ['ready', 'Ready to ship', 'green'];
  if (dTo(w.received) > 0) return ['expected', 'Arriving ' + fmtD(w.received), 'indigo'];
  return late(w) > 0 ? ['late', 'Late ' + days(late(w)), 'red'] : ['ontrack', 'On track', 'blue'];
};
const badge = (t, c) => `<span class="badge st-${c}"><i></i>${esc(t)}</span>`;
const stBadge = w => { const [, t, c] = woSt(w); return badge(t, c); };
const curOp = w => w.ops.findIndex((_, i) => opSt(w, i) !== 'done');
const location_ = w => {
  const st = woSt(w)[0];
  if (st === 'delivered') return 'Delivered ' + fmtD(w.delivered);
  if (st === 'ready') return 'Shipping area';
  if (st === 'expected') return 'Not yet received';
  const i = curOp(w), o = w.ops[i];
  return st === 'hold' ? 'Incoming bay (held)' : dTo(o.s) <= 0 ? MACH(o.m).n : 'Queue for ' + MACH(o.m).n;
};
const machDown = id => S.iss.some(x => x.m === id && x.st !== 'resolved' && x.sev === 'high');
const ISS_ST = { open: ['Open', 'red'], progress: ['In repair', 'orange'], resolved: ['Resolved', 'green'] };
const SEV = { low: ['Low', 'grey'], medium: ['Medium', 'orange'], high: ['High, machine down', 'red'] };

/* ---------- small UI helpers ---------- */
const lkWO = id => `<button class="lk num" data-wo="${id}">${id}</button>`;
const lkC = id => `<button class="lk" data-cust="${id}">${esc(CUST(id).n)}</button>`;
const lkM = id => `<button class="lk" data-mach="${id}">${esc(MACH(id).n)}</button>`;
const lkR = w => `<button class="lk num" data-roll="${w.id}">${w.roll}</button>`;
const size = w => `<span class="num">Ø${w.dia} × ${w.face}</span> mm`;
const ddw = (k, label, items, aria) => `<div class="ddw"><button type="button" class="dd" data-pop="${k}" aria-haspopup="true" aria-expanded="${pop === k}" aria-label="${esc(aria)}">${label} ${CHEV}</button>${pop === k ? `<div class="pop" role="menu">${items}</div>` : ''}</div>`;
const chips = (key, cur, items) => `<div class="chips" role="group">${items.map(([k, l, n]) => `<button class="chip" aria-pressed="${cur === k}" data-chip="${key}" data-v="${k}">${esc(l)}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
let tT;
const toast = (msg, undo) => { const el = $('#toast'); el.hidden = false; el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button class="link" id="undo">Undo</button>' : ''}`; if (undo) $('#undo').onclick = () => { if (undoSnap) S = JSON.parse(undoSnap); undoSnap = null; save(); el.hidden = true; safe(); }; clearTimeout(tT); tT = setTimeout(() => el.hidden = true, 6000); };
const snap = () => { undoSnap = JSON.stringify(S); };
const logIt = (t, wo) => S.log.unshift({ at: new Date().toISOString(), by: me()?.n || 'Demo', t, wo });
const dlg = (html, onOk) => {
  const d = $('#dlg'); d.innerHTML = `<form method="dialog">${html}</form>`; const f = d.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); if (!onOk || onOk(f, e.submitter) !== false) d.close(); };
  if (!d.open) d.showModal(); labelCells(); f.querySelector('input,textarea,select')?.focus();
};
const closeX = '<button type="button" class="ghost" data-x aria-label="Close" style="margin:-10px -10px 0 0">✕</button>';
const dlgBtns = (ok, cls = '') => `<div class="row wrap"><button class="btn ${cls}">${esc(ok)}</button><button type="button" class="btn q" data-x>Cancel</button></div>`;
const applyTheme = () => { const a = document.documentElement.dataset.theme, th = S.theme || a || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); document.body.classList.toggle('light', th === 'light'); };
const demo = '<p class="demo">Demo data. Sagara Roll Works, its customers, people, machines, rolls and numbers are all fictional.</p>';
const copyBtn = (k, l = 'Copy as CSV') => `<button class="btn q sm" data-copy="${k}">${l}</button>`;
const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',')).join('\n');

/* ---------- shell ---------- */
const NAV = [['plan', 'Production plan'], ['machines', 'Machines'], ['maint', 'Maintenance'], ['finish', 'Finish dates'], ['rolls', 'Rolls'], ['kpi', 'KPI report']];
const route = () => location.hash.slice(1) || 'plan';
const shell = () => { applyDens();
  const u = me(), r = route(), last = S.log[0];
  $('#top').innerHTML = `<a class="logo" href="#plan" style="text-decoration:none" aria-label="Sagara RollPlan, production plan"><b></b>RollPlan <small>Sagara Roll Works</small></a>
  <span class="sp"></span><span class="s muted dsk">Today <b class="num strong">${fmtD(T0, 1)}</b>${last ? ` · last change ${new Date(last.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} by ${esc(last.by.split(' ')[0])}` : ''}</span>
  <div class="ddw"><button class="dd" data-pop="me" aria-haspopup="true" aria-expanded="${pop === 'me'}" aria-label="Account and theme"><span class="av" style="--c:${u.c}">${u.n.split(' ').map(x => x[0]).join('')}</span><span class="dsk">${esc(u.n.split(' ')[0])}</span> ${CHEV}</button>${pop === 'me' ? `<div class="pop" role="menu">
    <div style="padding:8px 12px"><div class="strong">${esc(u.n)}</div><div class="s muted">${esc(u.role)}</div></div>
    ${densMenu()}<div class="over" style="padding:6px 12px">Theme</div>${[['', 'System'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => `<button role="menuitemradio" aria-checked="${S.theme === k}" data-theme="${k}">${l}</button>`).join('')}
    <div class="over" style="padding:6px 12px">Demo</div><button role="menuitem" data-act="signout">Switch account</button><button role="menuitem" data-act="reset">Reset demo data<small>Undo stays available for 6 seconds</small></button></div>` : ''}</div>
  <nav class="tabs" id="nav" aria-label="Main" style="flex-basis:100%;border:0;margin:0 -6px">${NAV.map(([h, l]) => `<a href="#${h}" class="${r.split('-')[0] === h ? 'on' : ''}" ${r.split('-')[0] === h ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
};
const signin = () => `<div class="card signin"><div class="logo"><b></b>RollPlan <small>Sagara Roll Works</small></div><h1 style="font-size:26px">Sign in</h1><p class="muted">Production planning for the roll-cover workshop. Pick a demo account; no password needed.</p>
  <div class="col">${USERS.map(u => `<button class="acct" data-signin="${u.id}"><span class="av lg" style="--c:${u.c}">${u.n.split(' ').map(x => x[0]).join('')}</span><span class="col" style="gap:2px;align-items:flex-start"><b class="strong">${esc(u.n)}</b><span class="s muted">${esc(u.role)}</span></span>${R}</button>`).join('')}</div>${demo}</div>`;

/* ---------- time window shared by plan and machines ---------- */
const mon = s => addD(s, -((new Date(s + 'T00:00:00').getDay() + 6) % 7));
const windowDays = () => {
  const g = S.grain, a = S.anchor;
  if (g === 'month') { const d = new Date(a + 'T00:00:00'), first = iso(new Date(d.getFullYear(), d.getMonth(), 1)), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => addD(first, i)); }
  const st = mon(a); return Array.from({ length: g === '2w' ? 14 : 7 }, (_, i) => addD(st, i));
};
const winTitle = ds => S.grain === 'month' ? new Date(ds[0] + 'T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : `${fmtD(ds[0])} – ${fmtD(ds.at(-1), 1)}`;
const winCtl = ds => `<div class="row wrap" style="gap:8px"><div class="row" style="gap:2px"><button class="ghost" data-shiftwin="-1" aria-label="Previous">${L}</button><h2 class="num" style="font-size:18px;min-width:9.5em;text-align:center">${winTitle(ds)}</h2><button class="ghost" data-shiftwin="1" aria-label="Next">${R}</button></div>
  <button class="btn q sm" data-act="today">Today</button><div class="sg" role="group" aria-label="Time span">${[['month', 'Month'], ['2w', '2 weeks'], ['week', 'Week']].map(([k, l]) => `<button aria-pressed="${S.grain === k}" data-grain="${k}">${l}</button>`).join('')}</div></div>`;
const dayHead = ds => ds.map(d => { const we = [0, 6].includes(new Date(d + 'T00:00:00').getDay()); return `<div class="dh ${we ? 'we' : ''} ${d === T0 ? 'td' : ''}"><span>${wd(d).slice(0, 2)}</span><b class="num">${+d.slice(8)}</b></div>`; }).join('');
const bgCells = ds => ds.map((d, i) => `<i class="${[0, 6].includes(new Date(d + 'T00:00:00').getDay()) ? 'we' : ''} ${d === T0 ? 'td' : ''}" style="grid-column:${i + 1}"></i>`).join('');

/* ---------- page: production plan ---------- */
const filtered = () => {
  const f = S.f, q = f.q.trim().toLowerCase();
  return S.w.filter(w => (!q || (w.id + ' ' + CUST(w.cust).n + ' ' + w.roll).toLowerCase().includes(q)) && (!f.cust || w.cust === f.cust) && (f.st === 'all' || woSt(w)[0] === f.st || (f.st === 'active' && ['ontrack', 'late', 'hold'].includes(woSt(w)[0]))));
};
const legend = () => `<details class="key" ${innerWidth >= 700 ? 'open' : ''}><summary class="s strong">Colour key ${CHEV}</summary><div class="legend">${Object.entries(GROUPS).map(([g, [n, c]]) => `<span class="lg"><i class="blk g-${c}"></i><b>${esc(n)}</b> <span class="muted">${Object.entries(PROCS).filter(([, p]) => p.g === g).map(([k, p]) => `<abbr title="${esc(p.n)}">${k}</abbr> ${esc(p.n.toLowerCase())}`).join(', ')}</span></span>`).join('')}
  <span class="lg"><i class="blk g-blue done"></i>Done</span><span class="lg"><i class="blk g-blue slip"></i>Moved by a delay</span><span class="lg"><i class="blk td"></i>Today</span></div></details>`;
const plan = () => {
  const ds = windowDays(), a = ds[0], b = ds.at(-1), rows = filtered().filter(w => w.ops[0].s <= b && finishOf(w) >= a), n = ds.length;
  const cnt = k => S.w.filter(w => k === 'all' || woSt(w)[0] === k || (k === 'active' && ['ontrack', 'late', 'hold'].includes(woSt(w)[0]))).length;
  const custItems = `<button role="menuitemradio" aria-checked="${!S.f.cust}" data-fcust="">All customers</button>` + CUSTOMERS.map(c => `<button role="menuitemradio" aria-checked="${S.f.cust === c.id}" data-fcust="${c.id}">${esc(c.n)}<small>${S.w.filter(w => w.cust === c.id).length} work orders</small></button>`).join('');
  const row = w => {
    const blocks = w.ops.map((o, i) => {
      const s = Math.max(0, dTo(o.s) - dTo(a)), e = Math.min(n - 1, dTo(dEnd(o)) - dTo(a)); if (e < 0 || s > n - 1) return '';
      const p = PROCS[o.p], c = GROUPS[p.g][1], st = opSt(w, i), moved = w.slip && i >= w.slip.k;
      return `<button class="op g-${c} ${st === 'done' ? 'done' : ''} ${moved ? 'slip' : ''} ${st === 'progress' ? 'now' : ''}" style="grid-column:${s + 1}/span ${e - s + 1}" data-op="${w.id}:${i}" title="${esc(p.n)} · ${esc(MACH(o.m).n)} · ${fmtD(o.s)}–${fmtD(dEnd(o))}" aria-label="${w.id} ${esc(p.n)}, ${fmtD(o.s)} to ${fmtD(dEnd(o))}, ${st}">${o.p}</button>`;
    }).join('');
    const pl = dTo(w.planned) - dTo(a);
    return `<div class="gl"><span class="row" style="gap:6px">${lkWO(w.id)}${w.prio ? '<span class="pr" title="Priority">P</span>' : ''}</span><span class="s muted ell">${esc(CUST(w.cust).n)}</span></div>
      <div class="gt" style="--n:${n}">${bgCells(ds)}${pl >= 0 && pl < n ? `<span class="due" style="grid-column:${pl + 1}" title="Promised finish ${fmtD(w.planned)}"></span>` : ''}${blocks}</div>`;
  };
  return `<div class="title"><div><h1>Production plan</h1><p class="muted">${S.w.filter(w => ['ontrack', 'late', 'hold'].includes(woSt(w)[0])).length} rolls in the workshop · ${S.w.filter(w => woSt(w)[0] === 'late').length} running late</p></div>${winCtl(ds)}</div>
  <div class="row wrap" style="justify-content:space-between">${chips('st', S.f.st, [['active', 'In workshop', cnt('active')], ['late', 'Late', cnt('late')], ['hold', 'On hold', cnt('hold')], ['ready', 'Ready to ship', cnt('ready')], ['all', 'All', cnt('all')]])}
    <div class="row wrap"><input class="search" type="search" aria-label="Search work orders" placeholder="WO, customer or roll" value="${esc(S.f.q)}" data-in="fq">${ddw('cust', S.f.cust ? esc(CUST(S.f.cust).n) : 'Customer', custItems, 'Filter by customer')}</div></div>
  ${legend()}
  <section class="card gantt" aria-label="Plan grid">${rows.length ? `<div class="scroll"><div class="gg" style="--n:${n}"><div class="gl hd"><span class="over">Work order</span></div><div class="gt hd" style="--n:${n}">${dayHead(ds)}</div>${rows.map(row).join('')}</div></div>
    <p class="s muted">Tap a block to see the step and move it. The thin line marks the finish date promised to the customer.</p>` : `<div class="empty"><p class="strong">No work orders in this period match the filters.</p><button class="btn sm" data-act="clearf">Clear filters</button></div>`}</section>${demo}`;
};

/* ---------- page: machines ---------- */
const machines = () => {
  const ds = windowDays(), n = ds.length, load = (m, d) => S.w.filter(w => !w.hold).flatMap(w => w.ops.map((o, i) => ({ w, o, i }))).filter(x => x.o.m === m.id && x.o.s <= d && dEnd(x.o) >= d);
  const down = MACHINES.filter(m => machDown(m.id));
  const rows = Object.keys(PROCS).map(p => MACHINES.filter(m => m.p === p).map(m => `<div class="gl"><span>${lkM(m.id)}</span><span class="s muted">${machDown(m.id) ? '<span class="d-t strong">Down</span> · ' : ''}${esc(PROCS[p].n)} · ${m.cap} at a time</span></div>
    <div class="gt" style="--n:${n}">${bgCells(ds)}${ds.map((d, i) => { const k = load(m, d).length; return k ? `<button class="ld ${k > m.cap ? 'over' : ''}" style="grid-column:${i + 1}" data-cell="${m.id}:${d}" aria-label="${esc(m.n)} ${fmtD(d)}: ${k} rolls${k > m.cap ? ', over capacity' : ''}">${k}</button>` : ''; }).join('')}</div>`).join('')).join('');
  const over = MACHINES.reduce((t, m) => t + ds.filter(d => load(m, d).length > m.cap).length, 0);
  return `<div class="title"><div><h1>Machines</h1><p class="muted">Rolls on each machine per day. ${over ? `<b class="d-t">${over} machine-days over capacity</b> in this period.` : 'No machine is over capacity in this period.'}</p></div>${winCtl(ds)}</div>
  ${down.length ? `<div class="note d"><span><b>Down now:</b> ${down.map(m => lkM(m.id)).join(', ')}. Work planned on ${down.length > 1 ? 'them' : 'it'} will slip unless it is moved.</span></div>` : ''}
  <div class="legend"><span class="lg"><i class="blk ld1"></i>Within capacity</span><span class="lg"><i class="blk ld2"></i>Over capacity</span><span class="lg"><i class="blk td"></i>Today</span></div>
  <section class="card gantt"><div class="scroll"><div class="gg" style="--n:${n}"><div class="gl hd"><span class="over">Machine</span></div><div class="gt hd" style="--n:${n}">${dayHead(ds)}</div>${rows}</div></div><p class="s muted">Tap a number to see which rolls are on that machine that day.</p></section>${demo}`;
};

/* ---------- page: maintenance ---------- */
const maint = () => {
  const act = S.iss.filter(x => x.st !== 'resolved'), d30 = S.iss.filter(x => dTo(x.rep) >= -30);
  const list = S.iss.filter(x => S.issF === 'all' || (S.issF === 'active' ? x.st !== 'resolved' : x.st === S.issF)).sort((a, b) => b.rep.localeCompare(a.rep));
  return `<div class="title"><div><h1>Maintenance job orders</h1><p class="muted">Machine issues reported by the workshop, and their repair.</p></div><div class="row wrap">${copyBtn('iss')}<button class="btn" data-act="newiss">Report an issue</button></div></div>
  <div class="kpis"><div class="kpi st"><span class="v">${act.filter(x => x.st === 'open').length}</span><span class="l">Open</span><span class="x">waiting for a technician</span></div><div class="kpi st"><span class="v">${act.filter(x => x.st === 'progress').length}</span><span class="l">In repair</span></div>
    <div class="kpi st"><span class="v">${MACHINES.filter(m => machDown(m.id)).length}</span><span class="l">Machines down</span><span class="x">${MACHINES.filter(m => machDown(m.id)).map(m => esc(m.n)).join(', ') || 'none'}</span></div><a class="kpi" href="#kpi-down"><span class="v">${d30.reduce((t, x) => t + x.down, 0)}<small> h</small></span><span class="l">Downtime, 30 days</span><span class="x">see the trend</span></a></div>
  ${chips('issF', S.issF, [['active', 'Not resolved', act.length], ['open', 'Open', act.filter(x => x.st === 'open').length], ['progress', 'In repair', act.filter(x => x.st === 'progress').length], ['resolved', 'Resolved', S.iss.length - act.length], ['all', 'All', S.iss.length]])}
  <section class="card">${list.length ? `<table class="tbl stack"><thead><tr><th>Issue</th><th>Machine</th><th>Severity</th><th>Reported</th><th>Status</th><th>Downtime</th></tr></thead><tbody>${list.map(x => `<tr><td><button class="lk" data-iss="${x.id}">${esc(x.t)}</button><div class="s muted num">${x.id}</div></td><td>${lkM(x.m)}</td><td>${badge(...SEV[x.sev])}</td><td>${fmtD(x.rep)}<div class="s muted">${esc(x.by)}</div></td><td>${badge(...ISS_ST[x.st])}${x.done ? `<div class="s muted">${fmtD(x.done)}</div>` : ''}</td><td class="num">${x.down ? x.down + ' h' : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty"><p class="strong">Nothing here.</p><p class="muted">No issues with this status.</p></div>'}</section>${demo}`;
};

/* ---------- page: finish dates ---------- */
const finList = () => { const f = S.fin, q = f.q.trim().toLowerCase(); return S.w.filter(w => (!q || (w.id + ' ' + CUST(w.cust).n + ' ' + w.roll).toLowerCase().includes(q)) && (!f.from || finishOf(w) >= f.from) && (!f.to || finishOf(w) <= f.to) && (!f.ready || woSt(w)[0] === 'ready') && (f.all || woSt(w)[0] !== 'delivered')).sort((a, b) => finishOf(a).localeCompare(finishOf(b))); };
const finish = () => {
  const list = finList(), ready = S.w.filter(w => woSt(w)[0] === 'ready');
  return `<div class="title"><div><h1>Planned finish dates</h1><p class="muted">When each roll will be ready, against the date promised to the customer. ${ready.length} ${ready.length === 1 ? 'roll is' : 'rolls are'} ready to ship.</p></div><div class="row wrap">${copyBtn('fin')}</div></div>
  <div class="card filters-row"><label class="field"><span>Search</span><input type="search" value="${esc(S.fin.q)}" placeholder="WO, customer or roll" data-in="finq"></label>
    <label class="field"><span>Finish from</span><input type="date" value="${S.fin.from}" data-in="finfrom"></label><label class="field"><span>to</span><input type="date" value="${S.fin.to}" data-in="finto"></label>
    <label class="chk" style="align-self:end"><input type="checkbox" ${S.fin.ready ? 'checked' : ''} data-in="finready">Ready to ship only</label><label class="chk" style="align-self:end"><input type="checkbox" ${S.fin.all ? 'checked' : ''} data-in="finall">Include delivered</label>${S.fin.q || S.fin.from || S.fin.to || S.fin.ready || S.fin.all ? '<button class="link" data-act="clearfin" style="align-self:end;padding:10px 0">Clear</button>' : ''}</div>
  <section class="card"><div class="head"><span class="s muted">${list.length} work orders</span><button class="btn sm" data-act="deliver" ${$$('[data-sel]:checked').length ? '' : 'disabled'}>Mark selected as delivered</button></div>
  ${list.length ? `<table class="tbl stack"><thead><tr><th><span class="sr">Select</span></th><th>Work order</th><th>Customer</th><th>Cover</th><th>Size</th><th>Promised</th><th>Forecast finish</th><th>Status</th></tr></thead><tbody>${list.map(w => { const st = woSt(w)[0]; return `<tr><td>${st === 'ready' ? `<input type="checkbox" class="ck" data-sel="${w.id}" aria-label="Select ${w.id}">` : ''}</td><td>${lkWO(w.id)}<div class="s muted">${lkR(w)}</div></td><td>${lkC(w.cust)}</td><td>${esc(TYPES[w.type].n)}</td><td>${size(w)}</td><td class="num">${fmtD(w.planned)}</td><td class="num ${late(w) > 0 ? 'd-t' : ''}">${fmtD(finishOf(w))}${late(w) > 0 ? ` <span class="s">(+${late(w)})</span>` : ''}</td><td>${stBadge(w)}</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty"><p class="strong">No work orders match.</p><button class="btn sm" data-act="clearfin">Clear filters</button></div>'}</section>${demo}`;
};

/* ---------- page: rolls ---------- */
const ROLLF = { work: ['In the workshop', w => ['ontrack', 'late'].includes(woSt(w)[0])], hold: ['On hold', w => woSt(w)[0] === 'hold'], ready: ['Ready to ship', w => woSt(w)[0] === 'ready'], expected: ['Arriving', w => woSt(w)[0] === 'expected'], delivered: ['Delivered', w => woSt(w)[0] === 'delivered'] };
const rolls = () => {
  const f = ROLLF[S.rollF] || ROLLF.work, list = S.w.filter(f[1]);
  return `<div class="title"><div><h1>Rolls information</h1><p class="muted">Every customer roll we hold or have handled: where it is now and what is done to it.</p></div>${copyBtn('rolls')}</div>
  ${chips('rollF', S.rollF, Object.entries(ROLLF).map(([k, [l, fn]]) => [k, l, S.w.filter(fn).length]))}
  <section class="card">${list.length ? `<table class="tbl stack"><thead><tr><th>Roll</th><th>Customer</th><th>Position</th><th>Cover</th><th>Size</th><th>Where now</th><th>Work order</th></tr></thead><tbody>${list.map(w => `<tr><td>${lkR(w)}</td><td>${lkC(w.cust)}</td><td>${esc(w.pos)}</td><td>${esc(TYPES[w.type].n)}${w.hard ? `<div class="s muted">${esc(w.hard)}</div>` : ''}</td><td>${size(w)}</td><td>${esc(location_(w))}${w.hold ? `<div class="s w-t">${esc(w.hold)}</div>` : ''}</td><td>${lkWO(w.id)}<div>${stBadge(w)}</div></td></tr>`).join('')}</tbody></table>` : '<div class="empty"><p class="strong">No rolls here right now.</p></div>'}</section>${demo}`;
};

/* ---------- KPI report ---------- */
const MONTHS = Array.from({ length: 6 }, (_, i) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - 5 + i, 1); return iso(d).slice(0, 7); });
const PER = { '6m': ['Last 6 months', MONTHS], tm: ['This month', MONTHS.slice(-1)], lm: ['Last month', MONTHS.slice(-2, -1)] };
const mName = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' });
const done = () => S.w.filter(w => ['ready', 'delivered'].includes(woSt(w)[0]));
const lead = w => dTo(finishOf(w)) - dTo(w.received);
const avg = a => a.length ? a.reduce((t, x) => t + x, 0) / a.length : null;
const KPIS = {
  lead: { n: 'Production lead time', u: 'days', x: 'average, roll received to packed', dec: 1, good: 'low',
    rec: ms => done().filter(w => ms.includes(finishOf(w).slice(0, 7))), val: r => avg(r.map(lead)),
    cols: ['Work order', 'Customer', 'Received', 'Packed', 'Lead time'], row: w => [lkWO(w.id), lkC(w.cust), fmtD(w.received), fmtD(finishOf(w)), days(lead(w))] },
  acc: { n: 'Planning accuracy', u: '%', x: 'finished on or before the promised date', dec: 0, good: 'high',
    rec: ms => done().filter(w => ms.includes(finishOf(w).slice(0, 7))), val: r => r.length ? 100 * r.filter(w => late(w) <= 0).length / r.length : null,
    cols: ['Work order', 'Customer', 'Promised', 'Finished', 'Result', 'Cause of delay'], row: w => [lkWO(w.id), lkC(w.cust), fmtD(w.planned), fmtD(finishOf(w)), late(w) > 0 ? badge('Late ' + days(late(w)), 'red') : badge('On time', 'green'), esc(w.slip && late(w) > 0 ? w.slip.why : '—')] },
  changes: { n: 'Plan changes', u: '', x: 'times a step was moved', dec: 0, good: 'low',
    rec: ms => S.w.filter(w => w.changes && ms.includes(w.received.slice(0, 7))), val: r => r.reduce((t, w) => t + w.changes, 0),
    cols: ['Work order', 'Customer', 'Changes', 'Last reason'], row: w => [lkWO(w.id), lkC(w.cust), w.changes, esc(w.slip?.why || 'Rescheduled by planner')] },
  rolls: { n: 'Rolls in the workshop', u: '', x: 'now, with on hold', dec: 0, good: 'none', now: true,
    rec: () => S.w.filter(w => ['ontrack', 'late', 'hold'].includes(woSt(w)[0])), val: r => r.length,
    month: m => { const end = m === T0.slice(0, 7) ? T0 : addD(m + '-01', new Date(+m.slice(0, 4), +m.slice(5), 0).getDate() - 1); return S.w.filter(w => w.received <= end && finishOf(w) >= end).length; },
    cols: ['Roll', 'Customer', 'Where now', 'Work order'], row: w => [lkR(w), lkC(w.cust), esc(location_(w)), lkWO(w.id) + ' ' + stBadge(w)] },
  fin: { n: 'Finished work orders', u: '', x: 'packed and ready to ship', dec: 0, good: 'high',
    rec: ms => done().filter(w => ms.includes(finishOf(w).slice(0, 7))), val: r => r.length,
    cols: ['Work order', 'Customer', 'Cover', 'Packed', 'Delivered'], row: w => [lkWO(w.id), lkC(w.cust), esc(TYPES[w.type].n), fmtD(finishOf(w)), fmtD(w.delivered)] },
  res: { n: 'Machine issues resolved', u: '%', x: 'of issues reported in the period', dec: 0, good: 'high',
    rec: ms => S.iss.filter(x => ms.includes(x.rep.slice(0, 7))), val: r => r.length ? 100 * r.filter(x => x.st === 'resolved').length / r.length : null,
    cols: ['Issue', 'Machine', 'Reported', 'Status', 'Resolved'], row: x => [`<button class="lk" data-iss="${x.id}">${esc(x.t)}</button>`, lkM(x.m), fmtD(x.rep), badge(...ISS_ST[x.st]), fmtD(x.done)] },
  down: { n: 'Machine downtime', u: 'h', x: 'hours lost to breakdowns', dec: 0, good: 'low',
    rec: ms => S.iss.filter(x => ms.includes(x.rep.slice(0, 7)) && x.down), val: r => r.reduce((t, x) => t + x.down, 0),
    cols: ['Issue', 'Machine', 'Reported', 'Downtime'], row: x => [`<button class="lk" data-iss="${x.id}">${esc(x.t)}</button>`, lkM(x.m), fmtD(x.rep), x.down + ' h'] },
};
const kv = (k, ms) => { const K = KPIS[k], v = K.now ? K.val(K.rec()) : K.val(K.rec(ms)); return v == null ? '—' : v.toFixed(K.dec); };
const series = k => MONTHS.map(m => { const K = KPIS[k]; return [m, K.month ? K.month(m) : K.val(K.rec([m]))]; });
const bars = (k, sel) => { const s = series(k), mx = Math.max(...s.map(x => x[1] || 0), 1); return `<div class="vb" role="img" aria-label="${esc(KPIS[k].n)} by month: ${s.map(([m, v]) => mName(m) + ' ' + (v == null ? 'no data' : v.toFixed(KPIS[k].dec))).join(', ')}">${s.map(([m, v]) => `<div class="vc ${sel.includes(m) ? 'on' : ''}"><span class="num s">${v == null ? '—' : v.toFixed(KPIS[k].dec)}</span><i style="height:${(v || 0) / mx * 100}%"></i><span class="s muted">${mName(m)}</span></div>`).join('')}</div>`; };
const kpi = () => {
  const [pl, ms] = PER[S.per];
  return `<div class="title"><div><h1>KPI report</h1><p class="muted">${esc(pl)}: ${mName(ms[0])}${ms.length > 1 ? '–' + mName(ms.at(-1)) : ''} ${ms.at(-1).slice(0, 4)}. Tap a figure for the trend and the work behind it.</p></div>${chips('per', S.per, Object.entries(PER).map(([k, [l]]) => [k, l]))}</div>
  <div class="kgrid">${Object.entries(KPIS).map(([k, K]) => `<a class="kpi" href="#kpi-${k}"><span class="l">${esc(K.n)}</span><span class="v">${kv(k, ms)}<small> ${K.u === '%' ? '%' : esc(K.u)}</small></span><span class="x">${esc(K.x)}${k === 'rolls' ? ` · <b>${S.w.filter(w => w.hold).length} on hold</b>` : ''}</span>${bars(k, ms)}</a>`).join('')}</div>${demo}`;
};
const kpiDetail = k => {
  const K = KPIS[k]; if (!K) return kpi();
  const [pl, ms] = PER[S.per], r = K.now ? K.rec() : K.rec(ms);
  return `<div class="title"><div><a class="link s" href="#kpi">${L} KPI report</a><h1>${esc(K.n)}</h1><p class="muted">${esc(K.x)}${K.good !== 'none' ? ` · ${K.good === 'low' ? 'lower is better' : 'higher is better'}` : ''}</p></div>${K.now ? '' : chips('per', S.per, Object.entries(PER).map(([k, [l]]) => [k, l]))}</div>
  <div class="g2 kd"><section class="card"><div class="head"><h2>By month</h2><span class="big num">${kv(k, ms)}<small> ${esc(K.u)}</small></span></div>${bars(k, K.now ? [T0.slice(0, 7)] : ms)}<p class="s muted">${K.now ? 'Month bars count rolls in the workshop on the last day of each month.' : `Highlighted: ${esc(pl.toLowerCase())}.`}</p></section>
  <section class="card"><div class="head"><h2>${K.now ? 'Rolls now' : 'Behind the figure'}</h2><span class="s muted">${r.length} records</span></div>${r.length ? `<div class="tw"><table class="tbl stack"><thead><tr>${K.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${K.row(x).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty"><p class="muted">No records in this period.</p></div>'}</section></div>${demo}`;
};

/* ---------- detail dialogs: everything links to everything ---------- */
const woDlg = id => {
  const w = W(id), st = woSt(w)[0], c = CUST(w.cust);
  dlg(`<div class="head"><div><span class="over">Work order</span><h2 class="num">${w.id}</h2></div><div class="row">${stBadge(w)}${closeX}</div></div>
  <dl class="dl"><dt>Customer</dt><dd>${lkC(w.cust)} · ${esc(c.city)}</dd><dt>Roll</dt><dd>${lkR(w)} · ${esc(w.pos)}</dd><dt>Cover</dt><dd>${esc(TYPES[w.type].n)}${w.hard ? ' · ' + esc(w.hard) : ''}</dd><dt>Size</dt><dd>${size(w)}</dd>
  <dt>Received</dt><dd>${fmtD(w.received, 1)}</dd><dt>Promised</dt><dd>${fmtD(w.planned, 1)}</dd><dt>Forecast finish</dt><dd class="${late(w) > 0 ? 'd-t strong' : ''}">${fmtD(finishOf(w), 1)}${late(w) > 0 ? ` (${days(late(w))} late)` : ''}</dd>${w.delivered ? `<dt>Delivered</dt><dd>${fmtD(w.delivered, 1)}</dd>` : ''}${w.slip ? `<dt>Delay</dt><dd>${esc(w.slip.why)}</dd>` : ''}${w.hold ? `<dt>On hold</dt><dd class="w-t">${esc(w.hold)}</dd>` : ''}</dl>
  <h3>Steps</h3><ol class="wsteps">${w.ops.map((o, i) => { const s = opSt(w, i); return `<li class="${s}"><span class="blk g-${GROUPS[PROCS[o.p].g][1]} ${s === 'done' ? 'done' : ''}"></span><span class="grow"><b>${esc(PROCS[o.p].n)}</b><span class="s muted"> · ${lkM(o.m)}</span><br><span class="s num">${fmtD(o.s)}${o.d > 1 ? ' – ' + fmtD(dEnd(o)) : ''}</span> <span class="s muted">${s === 'done' ? 'done' : s === 'progress' ? 'in progress' : s === 'hold' ? 'held' : 'planned'}</span></span>${s !== 'done' ? `<button type="button" class="btn q sm" data-move="${w.id}:${i}">Move</button>` : ''}</li>`; }).join('')}</ol>
  ${S.log.filter(l => l.wo === w.id).length ? `<h3>History</h3><ul class="log">${S.log.filter(l => l.wo === w.id).map(l => `<li><span class="s muted">${new Date(l.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(l.by)}</span><br>${esc(l.t)}</li>`).join('')}</ul>` : ''}
  <div class="row wrap">${st === 'ready' ? `<button type="button" class="btn" data-deliver1="${w.id}">Mark as delivered</button>` : ''}${['ontrack', 'late', 'expected', 'hold'].includes(st) ? `<button type="button" class="btn q" data-hold="${w.id}">${w.hold ? 'Release hold' : 'Put on hold'}</button>` : ''}<button type="button" class="btn q" data-x>Close</button></div>`, null);
};
const moveDlg = (id, i) => {
  const w = W(id), o = w.ops[i];
  dlg(`<div class="head"><div><span class="over">${w.id} · step ${i + 1} of ${w.ops.length}</span><h2>Move ${esc(PROCS[o.p].n.toLowerCase())}</h2></div>${closeX}</div>
  <p class="muted">Now ${fmtD(o.s)}${o.d > 1 ? '–' + fmtD(dEnd(o)) : ''} on ${esc(MACH(o.m).n)}. Every later step moves with it.</p>
  <label class="field"><span class="req">Move by</span><select name="n">${[-3, -2, -1, 1, 2, 3, 5, 7].map(n => `<option value="${n}" ${n === 1 ? 'selected' : ''}>${n > 0 ? 'Later' : 'Earlier'} by ${days(Math.abs(n))}</option>`).join('')}</select></label>
  <label class="field"><span class="req">Reason</span><select name="why">${DELAYS.concat(['Capacity balancing', 'Customer asked for it earlier']).map(d => `<option>${esc(d)}</option>`).join('')}</select></label>
  <label class="field"><span>Machine</span><select name="m">${MACHINES.filter(m => m.p === o.p).map(m => `<option value="${m.id}" ${m.id === o.m ? 'selected' : ''}>${esc(m.n)}${machDown(m.id) ? ' (down)' : ''}</option>`).join('')}</select></label>
  <p class="s muted" id="mvx"></p>${dlgBtns('Move step')}`, f => {
    const n = +f.elements.n.value; if (n < 0 && dTo(addD(o.s, n)) < 0) { $('#mvx').textContent = 'A step cannot move into the past.'; $('#mvx').className = 's d-t'; return false; }
    snap(); w.ops.slice(i).forEach(x => x.s = addD(x.s, n)); o.m = f.elements.m.value; w.changes++; if (n > 0 && !w.slip) w.slip = { k: i, n, why: f.elements.why.value }; else if (w.slip) w.slip.why = f.elements.why.value;
    logIt(`Moved ${PROCS[o.p].n.toLowerCase()} ${n > 0 ? 'later' : 'earlier'} by ${days(Math.abs(n))} on ${MACH(o.m).n}: ${f.elements.why.value}`, w.id); save(); safe(); toast(`${w.id} moved. Finish now ${fmtD(finishOf(w))}.`, true);
  });
};
const custDlg = id => { const c = CUST(id), ws = S.w.filter(w => w.cust === id).sort((a, b) => b.received.localeCompare(a.received));
  dlg(`<div class="head"><div><span class="over">Customer</span><h2>${esc(c.n)}</h2><p class="s muted">${esc(c.city)} · ${ws.length} work orders · ${ws.filter(w => late(w) > 0 && w.ops.every((_, i) => opSt(w, i) === 'done')).length} finished late</p></div>${closeX}</div>
  <div class="tw"><table class="tbl stack"><thead><tr><th>Work order</th><th>Roll</th><th>Finish</th><th>Status</th></tr></thead><tbody>${ws.map(w => `<tr><td>${lkWO(w.id)}</td><td>${lkR(w)}</td><td class="num">${fmtD(finishOf(w))}</td><td>${stBadge(w)}</td></tr>`).join('')}</tbody></table></div>
  <div class="row wrap"><button type="button" class="btn q" data-plancust="${id}">Show in plan</button><button type="button" class="btn q" data-x>Close</button></div>`); };
const machDlg = id => { const m = MACH(id), up = S.w.flatMap(w => w.ops.map((o, i) => ({ w, o, i }))).filter(x => x.o.m === id && dTo(dEnd(x.o)) >= 0 && dTo(x.o.s) <= 14).sort((a, b) => a.o.s.localeCompare(b.o.s)), is = S.iss.filter(x => x.m === id).sort((a, b) => b.rep.localeCompare(a.rep));
  dlg(`<div class="head"><div><span class="over">Machine · ${esc(PROCS[m.p].n)}</span><h2>${esc(m.n)}</h2><p class="s">${machDown(id) ? badge('Down', 'red') : badge('Running', 'green')} <span class="muted">· ${m.cap} roll${m.cap > 1 ? 's' : ''} at a time</span></p></div>${closeX}</div>
  <h3>Next 14 days</h3>${up.length ? `<ul class="log">${up.map(x => `<li>${lkWO(x.w.id)} <span class="muted">· ${esc(CUST(x.w.cust).n)}</span><br><span class="s num">${fmtD(x.o.s)}${x.o.d > 1 ? '–' + fmtD(dEnd(x.o)) : ''}</span> ${x.w.hold ? '<span class="s w-t">held</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted">Nothing planned.</p>'}
  <h3>Issues</h3>${is.length ? `<ul class="log">${is.map(x => `<li><button type="button" class="lk" data-iss="${x.id}">${esc(x.t)}</button> ${badge(...ISS_ST[x.st])}<br><span class="s muted">${fmtD(x.rep)} · ${esc(x.by)}</span></li>`).join('')}</ul>` : '<p class="muted">No issues reported.</p>'}
  <div class="row wrap"><button type="button" class="btn" data-newiss="${id}">Report an issue</button><button type="button" class="btn q" data-x>Close</button></div>`); };
const rollDlg = id => { const w = W(id), past = S.w.filter(x => x.roll === w.roll && x.id !== id);
  dlg(`<div class="head"><div><span class="over">Roll</span><h2 class="num">${w.roll}</h2></div>${closeX}</div>
  <dl class="dl"><dt>Owner</dt><dd>${lkC(w.cust)}</dd><dt>Position</dt><dd>${esc(w.pos)}</dd><dt>Size</dt><dd>${size(w)}</dd><dt>Cover</dt><dd>${esc(TYPES[w.type].n)}${w.hard ? ' · ' + esc(w.hard) : ''}</dd><dt>Where now</dt><dd>${esc(location_(w))}</dd><dt>Work order</dt><dd>${lkWO(w.id)} ${stBadge(w)}</dd>${past.length ? `<dt>Earlier visits</dt><dd>${past.map(x => lkWO(x.id)).join(', ')}</dd>` : ''}</dl>
  <div class="row wrap"><button type="button" class="btn q" data-x>Close</button></div>`); };
const issDlg = id => { const x = S.iss.find(i => i.id === id);
  dlg(`<div class="head"><div><span class="over num">${x.id}</span><h2>${esc(x.t)}</h2></div>${closeX}</div>
  <dl class="dl"><dt>Machine</dt><dd>${lkM(x.m)}</dd><dt>Severity</dt><dd>${badge(...SEV[x.sev])}</dd><dt>Status</dt><dd>${badge(...ISS_ST[x.st])}</dd><dt>Reported</dt><dd>${fmtD(x.rep, 1)} by ${esc(x.by)}</dd>${x.desc ? `<dt>Details</dt><dd>${esc(x.desc)}</dd>` : ''}<dt>Downtime</dt><dd>${x.down ? x.down + ' hours' : 'none'}</dd>${x.done ? `<dt>Resolved</dt><dd>${fmtD(x.done, 1)} · ${esc(x.note)}</dd>` : ''}</dl>
  ${x.st !== 'resolved' ? `<label class="field"><span>Repair note</span><input name="note" placeholder="What was done"></label><label class="field"><span>Downtime so far (hours)</span><input name="down" type="number" min="0" max="500" value="${x.down}" inputmode="numeric"></label>` : ''}
  <div class="row wrap">${x.st === 'open' ? '<button class="btn" value="progress">Start repair</button>' : ''}${x.st !== 'resolved' ? '<button class="btn" value="resolved">Mark resolved</button>' : ''}<button type="button" class="btn q" data-x>Close</button></div>`, (f, sub) => {
    if (!sub?.value) return; snap(); x.st = sub.value; x.down = Math.max(0, Math.min(500, +f.elements.down.value || 0)); if (sub.value === 'resolved') { x.done = T0; x.note = f.elements.note.value.trim() || 'Repaired'; } logIt(`${x.id} ${sub.value === 'resolved' ? 'resolved' : 'repair started'} on ${MACH(x.m).n}`); save(); safe(); toast(`${x.id} ${sub.value === 'resolved' ? 'resolved' : 'in repair'}.`, true);
  }); };
const newIssDlg = mid => dlg(`<div class="head"><h2>Report a machine issue</h2>${closeX}</div>
  <label class="field"><span class="req">Machine</span><select name="m">${MACHINES.map(m => `<option value="${m.id}" ${m.id === mid ? 'selected' : ''}>${esc(m.n)}</option>`).join('')}</select></label>
  <label class="field"><span class="req">What is wrong</span><input name="t" maxlength="80" placeholder="For example: spindle vibration high"><span class="em" hidden>Describe the issue in a few words.</span></label>
  <label class="field"><span class="req">Severity</span><select name="sev">${Object.entries(SEV).map(([k, [l]]) => `<option value="${k}" ${k === 'medium' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label class="field"><span>Details</span><textarea name="desc" maxlength="500"></textarea></label>${dlgBtns('Report issue')}`, f => {
  const t = f.elements.t.value.trim(); if (t.length < 3) { f.elements.t.closest('.field').classList.add('err'); f.elements.t.closest('.field').querySelector('.em').hidden = false; f.elements.t.focus(); return false; }
  snap(); const id = 'MI-' + (301 + S.iss.length); S.iss.push({ id, m: f.elements.m.value, t, sev: f.elements.sev.value, rep: T0, by: me().n, st: 'open', down: 0, done: null, note: '', desc: f.elements.desc.value.trim() }); logIt(`${id} reported on ${MACH(f.elements.m.value).n}: ${t}`); save();
  if (route() !== 'maint') location.hash = 'maint'; else safe(); toast(`${id} reported.`, true);
});
const cellDlg = (mid, d) => { const m = MACH(mid), xs = S.w.filter(w => !w.hold).flatMap(w => w.ops.map((o, i) => ({ w, o, i }))).filter(x => x.o.m === mid && x.o.s <= d && dEnd(x.o) >= d);
  dlg(`<div class="head"><div><span class="over">${fmtD(d, 1)}</span><h2>${esc(m.n)}</h2><p class="s ${xs.length > m.cap ? 'd-t strong' : 'muted'}">${xs.length} roll${xs.length > 1 ? 's' : ''}, room for ${m.cap}${xs.length > m.cap ? '. Over capacity: move one of these.' : ''}</p></div>${closeX}</div>
  <ul class="log">${xs.map(x => `<li class="row" style="justify-content:space-between">${lkWO(x.w.id)}<span class="grow s muted">${esc(CUST(x.w.cust).n)} · ${fmtD(x.o.s)}${x.o.d > 1 ? '–' + fmtD(dEnd(x.o)) : ''}</span>${opSt(x.w, x.i) !== 'done' ? `<button type="button" class="btn q sm" data-move="${x.w.id}:${x.i}">Move</button>` : ''}</li>`).join('')}</ul>
  <div class="row wrap"><button type="button" class="btn q" data-mach="${mid}">Machine details</button><button type="button" class="btn q" data-x>Close</button></div>`); };

/* ---------- render ---------- */
const render = () => {
  applyTheme();
  if (!me()) { $('#top').innerHTML = ''; $('#view').innerHTML = signin(); return save(); }
  shell(); const r = route();
  $('#view').innerHTML = r === 'machines' ? machines() : r === 'maint' ? maint() : r === 'finish' ? finish() : r === 'rolls' ? rolls() : r === 'kpi' ? kpi() : r.startsWith('kpi-') ? kpiDetail(r.slice(4)) : plan();
  labelCells(); const t = $('.gantt .dh.td'), sc = $('.gantt .scroll'); if (t && sc) sc.scrollLeft += t.getBoundingClientRect().left - sc.getBoundingClientRect().left - sc.clientWidth / 2;
  save();
};
const labelCells = () => $$('.stack td:not([data-l])').forEach(c => { c.dataset.l = c.closest('table').tHead?.rows[0].cells[c.cellIndex]?.textContent || ''; });
const safe = () => { try { render(); } catch (e) { $('#view').innerHTML = `<div class="note d">Something went wrong: ${esc(e.message)} <button class="link" data-act="reset">Reset demo data</button></div>`; console.error(e); } };

/* ---------- events ---------- */
const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); toast(`${what} copied. Paste it into a spreadsheet.`); } catch (e) { dlg(`<div class="head"><h2>Copy ${esc(what)}</h2>${closeX}</div><p class="muted">Copying is blocked here. Select the text and copy it.</p><textarea class="field" readonly style="min-height:200px;font:12px monospace;padding:8px">${esc(text)}</textarea>`); } };
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'), d = b?.dataset || {};
  if (pop && !e.target.closest('.pop') && d.pop !== pop) { pop = null; if (!d.pop) { safe(); if (!b) return; } }
  if (!b) return;
  if (b.hasAttribute('data-x')) { e.preventDefault(); $('#dlg').close(); return; }
  if (d.pop) { pop = pop === d.pop ? null : d.pop; return safe(); }
  if (d.signin) { S.user = d.signin; return safe(); }
  if (d.theme != null) { S.theme = d.theme; pop = null; return safe(); }
  if (d.wo) return woDlg(d.wo);
  if (d.cust) return custDlg(d.cust);
  if (d.mach) return machDlg(d.mach);
  if (d.roll) return rollDlg(d.roll);
  if (d.iss) return issDlg(d.iss);
  if (d.newiss) return newIssDlg(d.newiss);
  if (d.op) { const [id, i] = d.op.split(':'); return woDlg(id, +i); }
  if (d.move) { const [id, i] = d.move.split(':'); return moveDlg(id, +i); }
  if (d.cell) { const [m, dd] = d.cell.split(':'); return cellDlg(m, dd); }
  if (d.fcust != null) { S.f.cust = d.fcust; pop = null; return safe(); }
  if (d.plancust) { S.f = { q: '', st: 'all', cust: d.plancust }; $('#dlg').close(); location.hash = 'plan'; return safe(); }
  if (d.chip) { if (d.chip === 'st') S.f.st = d.v; else S[d.chip] = d.v; return safe(); }
  if (d.grain) { S.grain = d.grain; return safe(); }
  if (d.shiftwin) { const n = +d.shiftwin, a = new Date(S.anchor + 'T00:00:00'); if (S.grain === 'month') { a.setDate(1); a.setMonth(a.getMonth() + n); } else a.setDate(a.getDate() + n * (S.grain === 'week' ? 7 : 14)); S.anchor = iso(a); return safe(); }
  if (d.hold) { const w = W(d.hold); snap(); w.hold = w.hold ? null : 'Put on hold by ' + me().n; logIt(w.hold ? 'Put on hold' : 'Hold released', w.id); save(); safe(); woDlg(w.id); return toast(`${w.id} ${w.hold ? 'on hold' : 'released'}.`, true); }
  if (d.deliver1) { const w = W(d.deliver1); snap(); w.delivered = T0; logIt('Marked as delivered', w.id); save(); safe(); $('#dlg').close(); return toast(`${w.id} delivered.`, true); }
  if (d.copy) { const k = d.copy; if (k === 'fin') return copy(csv([['Work order', 'Customer', 'Roll', 'Cover', 'Diameter mm', 'Face mm', 'Promised', 'Forecast finish', 'Status']].concat(finList().map(w => [w.id, CUST(w.cust).n, w.roll, TYPES[w.type].n, w.dia, w.face, w.planned, finishOf(w), woSt(w)[1]]))), 'Finish dates');
    if (k === 'iss') return copy(csv([['Issue', 'Machine', 'Severity', 'Reported', 'By', 'Status', 'Downtime h', 'Resolved']].concat(S.iss.map(x => [x.id + ' ' + x.t, MACH(x.m).n, x.sev, x.rep, x.by, x.st, x.down, x.done || '']))), 'Maintenance list');
    if (k === 'rolls') return copy(csv([['Roll', 'Customer', 'Position', 'Cover', 'Where now', 'Work order', 'Status']].concat(S.w.filter((ROLLF[S.rollF] || ROLLF.work)[1]).map(w => [w.roll, CUST(w.cust).n, w.pos, TYPES[w.type].n, location_(w), w.id, woSt(w)[1]]))), 'Roll list'); }
  const a = d.act;
  if (a === 'today') { S.anchor = T0; return safe(); }
  if (a === 'clearf') { S.f = { q: '', st: 'all', cust: '' }; return safe(); }
  if (a === 'clearfin') { S.fin = { q: '', from: '', to: '', ready: false }; return safe(); }
  if (a === 'newiss') return newIssDlg();
  if (a === 'deliver') { const ids = $$('[data-sel]:checked').map(x => x.dataset.sel); if (!ids.length) return; snap(); ids.forEach(id => { W(id).delivered = T0; logIt('Marked as delivered', id); }); save(); safe(); return toast(`${ids.length} work order${ids.length > 1 ? 's' : ''} delivered.`, true); }
  if (a === 'signout') { S.user = null; pop = null; return safe(); }
  if (a === 'reset') { snap(); const th = S.theme, u = S.user; S = fresh(); S.theme = th; S.user = u; pop = null; save(); safe(); return toast('Demo data reset.', true); }
});
let qT;
document.addEventListener('input', e => { const k = e.target.dataset.in; if (k === 'fq' || k === 'finq') { clearTimeout(qT); qT = setTimeout(() => { if (k === 'fq') S.f.q = e.target.value; else S.fin.q = e.target.value; safe(); const el = $(`[data-in="${k}"]`); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }, 200); } });
document.addEventListener('change', e => { const el = e.target, k = el.dataset.in;
  if (k === 'finfrom') { S.fin.from = el.value; safe(); } if (k === 'finto') { S.fin.to = el.value; safe(); } if (k === 'finready') { S.fin.ready = el.checked; safe(); } if (k === 'finall') { S.fin.all = el.checked; safe(); }
  if (el.dataset.sel) { const b = $('[data-act="deliver"]'); if (b) b.disabled = !$$('[data-sel]:checked').length; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { pop = null; safe(); } });
addEventListener('hashchange', () => { pop = null; if ($('#dlg').open) $('#dlg').close(); safe(); scrollTo?.(0, 0); });
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme); } catch (e) { }
try { if (innerWidth < 700 && !localStorage.getItem(KEY)) S.grain = 'week'; } catch (e) { }
safe();
}
