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
const fresh = () => ({ v: 1, user: null, theme: '', grain: 'month', anchor: T0, f: { q: '', st: 'active', cust: '', mach: '' }, mf: { q: '', st: 'all', cust: '', mach: '' }, pend: [], w: JSON.parse(JSON.stringify(WOS)), iss: JSON.parse(JSON.stringify(ISSUES)), log: [], fin: { q: '', from: '', to: '', ready: false }, rollF: 'work', issF: 'active', per: '6m' });
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!(S && S.v === 1 && Array.isArray(S.w) && Array.isArray(S.iss) && S.f && S.fin)) S = fresh();
S.mf ||= fresh().mf; S.pend ||= []; // saved before these existed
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
const copyBtn = k => `<button class="btn q" data-copy="${k}" title="Copy as CSV for a spreadsheet">Export</button>`;
const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',')).join('\n');

/* ---------- shell: title lines, folder tabs, one panel that fills the window ---------- */
const NAV = [['plan', 'Production plan', 'Production plan'], ['machines', 'Machines', 'Machines'], ['maint', 'Maintenance', 'Maintenance job orders'], ['finish', 'Finish dates', 'Planned finish dates'], ['rolls', 'Rolls', 'Rolls information'], ['kpi', 'KPI report', 'KPI report']];
const route = () => location.hash.slice(1) || 'plan';
const tab = () => NAV.find(([h]) => h === route().split('-')[0]) || NAV[0];
const XP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>';
let full = false;
const panel = (inner, cls = '') => `<section class="panel ${cls}" aria-label="${tab()[1]}"><button class="ghost xp" data-act="expand" aria-pressed="${full}" aria-label="Full screen" title="Full screen">${XP}</button>${inner}</section>${demo}`;
const bar = (left, right, cls = '') => `<div class="tbar ${cls}"><div class="tb-l">${left}</div><div class="tb-r">${right}</div></div>`;
const shell = () => { applyDens();
  const u = me(), [on, , title] = tab(), last = S.log[0];
  $('#top').innerHTML = `<div class="hd1"><div class="grow"><h1>${title}</h1><p class="when">${new Date(T0 + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
    <p class="meta">${last ? `<span>Last change <b>${new Date(last.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</b> by <b>${esc(last.by.split(' ')[0])}</b></span>` : ''}<span>Signed in as <b>${esc(u.n)}</b></span><button class="link" data-act="signout">Switch account</button></p></div>
  <a class="logo" href="#plan" aria-label="Sagara RollPlan, production plan"><b></b><span class="dsk">RollPlan <small>Sagara Roll Works</small></span></a>
  <div class="ddw"><button class="dd" data-pop="me" aria-haspopup="true" aria-expanded="${pop === 'me'}" aria-label="Account and theme"><span class="av" style="--c:${u.c}">${u.n.split(' ').map(x => x[0]).join('')}</span><span class="dsk">${esc(u.n.split(' ')[0])}</span> ${CHEV}</button>${pop === 'me' ? `<div class="pop" role="menu">
    <div style="padding:8px 12px"><div class="strong">${esc(u.n)}</div><div class="s muted">${esc(u.role)}</div></div>
    ${densMenu()}<div class="over" style="padding:6px 12px">Theme</div>${[['', 'System'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => `<button role="menuitemradio" aria-checked="${S.theme === k}" data-theme="${k}">${l}</button>`).join('')}
    <div class="over" style="padding:6px 12px">Demo</div><button role="menuitem" data-act="signout">Switch account</button><button role="menuitem" data-act="reset">Reset demo data<small>Undo stays available for 6 seconds</small></button></div>` : ''}</div></div>
  <nav id="nav" aria-label="Main">${NAV.map(([h, l]) => `<a href="#${h}" ${on === h ? 'class="on" aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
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
const winCtl = (ds, info) => `<div class="when-row"><p class="s muted">${info}</p><div class="row" style="gap:2px"><button class="ghost" data-shiftwin="-1" aria-label="Previous">${L}</button><h2 class="num">${winTitle(ds)}</h2><button class="ghost" data-shiftwin="1" aria-label="Next">${R}</button></div><button class="btn q sm" data-act="today">Today</button></div>`;
const isWe = d => [0, 6].includes(new Date(d + 'T00:00:00').getDay());
const dayCls = d => `${isWe(d) ? 'we' : ''} ${d === T0 ? 'td' : ''}`;
const dayHead = ds => ds.map(d => `<div class="dh ${dayCls(d)}"><span>${wd(d)}</span><b class="num">${+d.slice(8)}</b></div>`).join('');
const bgCells = ds => ds.map((d, i) => `<i class="${dayCls(d)}" style="grid-column:${i + 1}"></i>`).join('');
// The last row is empty and stretches, so day columns always reach the bottom of the panel.
const grid = (ds, head, rows) => `<div class="scroll gscroll" tabindex="0" role="region" aria-label="${head} by day"><div class="gg" style="--n:${ds.length};grid-template-rows:auto repeat(${rows.length},auto) 1fr"><div class="gl hd">${head}</div><div class="gt hd">${dayHead(ds)}</div>${rows.join('')}<div class="gf"></div><div class="gt fill">${bgCells(ds)}</div></div></div>`;

/* ---------- toolbar shared by plan and machines ---------- */
const JOBF = { active: 'In workshop', late: 'Late', hold: 'On hold', ready: 'Ready to ship', all: 'All' };
const F = () => tab()[0] === 'machines' ? S.mf : S.f; // each page keeps its own filters
const inSt = (w, k) => k === 'all' || woSt(w)[0] === k || (k === 'active' && ['ontrack', 'late', 'hold'].includes(woSt(w)[0]));
const filtered = f => { const q = f.q.trim().toLowerCase(); return S.w.filter(w => (!q || (w.id + ' ' + CUST(w.cust).n + ' ' + w.roll).toLowerCase().includes(q)) && (!f.cust || w.cust === f.cust) && inSt(w, f.st)); };
const radio = (on, data, l, sub) => `<button type="button" role="menuitemradio" aria-checked="${on}" ${data}>${esc(l)}${sub != null ? `<small>${esc(sub)}</small>` : ''}</button>`;
const over = t => `<div class="over" style="padding:6px 12px">${t}</div>`;
const planBar = k => {
  if (S.pend.length) return bar(`<button class="btn q" data-act="discard">Discard</button><button class="btn" data-act="savepend">Save</button><span class="s" role="status">${S.pend.length} ${S.pend.length > 1 ? 'moves' : 'move'} not saved yet</span>`, '');
  const f = F(), wos = n => n + ' work order' + (n === 1 ? '' : 's');
  const job = over('Status') + Object.entries(JOBF).map(([v, l]) => radio(f.st === v, `data-chip="st" data-v="${v}"`, l, wos(S.w.filter(w => inSt(w, v)).length))).join('') + over('Customer') + radio(!f.cust, 'data-fcust=""', 'All customers') + CUSTOMERS.map(c => radio(f.cust === c.id, `data-fcust="${c.id}"`, c.n, wos(S.w.filter(w => w.cust === c.id).length))).join('');
  const mach = radio(!f.mach, 'data-fmach=""', 'All machines') + MACHINES.map(m => radio(f.mach === m.id, `data-fmach="${m.id}"`, m.n, PROCS[m.p].n)).join('');
  const jl = [f.st !== 'all' && JOBF[f.st], f.cust && CUST(f.cust).n].filter(Boolean).join(' · ') || 'all', gr = { month: 'Month', '2w': '2 weeks', week: 'Week' };
  return bar(`${k === 'plan' ? '<button class="btn" data-act="addstep">Add process</button>' : ''}<button class="btn" data-act="info">Information</button>`,
    `<input class="search" type="search" aria-label="Search work orders" placeholder="WO, customer or roll" value="${esc(f.q)}" data-in="fq">${ddw('job', `<span class="ell">Job: ${esc(jl)}</span>`, job, 'Job filter: ' + jl)}${ddw('mach', `<span class="ell">Machine: ${f.mach ? esc(MACH(f.mach).n) : 'all'}</span>`, mach, 'Machine filter: ' + (f.mach ? MACH(f.mach).n : 'all'))}${ddw('grain', gr[S.grain], Object.entries(gr).map(([g, l]) => radio(S.grain === g, `data-grain="${g}"`, l)).join(''), 'Period: ' + gr[S.grain])}${copyBtn(k)}`);
};
const mark = (cls, t) => `<span class="lg"><i class="blk ${cls}"></i>${t}</span>`;
const infoDlg = () => { const pl = tab()[0] === 'plan';
  dlg(`<div class="head"><h2>Information</h2>${closeX}</div>
  <h3>${pl ? 'Process colours and codes' : 'Machine colours by process group'}</h3><div class="legend">${Object.entries(GROUPS).map(([g, [n, c]]) => `<div class="lg"><i class="blk g-${c}"></i><b>${esc(n)}</b> <span class="muted">${Object.entries(PROCS).filter(([, p]) => p.g === g).map(([k, p]) => `<abbr title="${esc(p.n)}">${k}</abbr> ${esc(p.n.toLowerCase())}`).join(', ')}</span></div>`).join('')}</div>
  <h3>Marks</h3><div class="legend">${pl ? mark('g-blue done', 'Done') + mark('g-blue now', 'In progress') + mark('g-blue slip', 'Moved by a delay') + mark('g-blue pend', 'Moved, not saved yet') + mark('duek', 'Finish date promised to the customer') : mark('ld1', 'Rolls that day, within capacity') + mark('ld2', 'Over capacity, for example 3 of 2')}${mark('td', 'Today')}</div>
  <p class="s muted">${pl ? 'Tap a block to open the work order and move a step. With a mouse you can also drag a block to another day; later steps move with it. Then choose Save or Discard. The first column is tinted by the state written in it.' : 'Tap a number to see which rolls are on that machine that day.'}</p>
  <div class="row wrap"><button type="button" class="btn q" data-x>Close</button></div>`); };

/* ---------- page: production plan ---------- */
const planRows = (a, b) => filtered(S.f).filter(w => w.ops[0].s <= b && finishOf(w) >= a && (!S.f.mach || w.ops.some(o => o.m === S.f.mach && o.s <= b && dEnd(o) >= a)));
const plan = () => {
  const ds = windowDays(), a = ds[0], b = ds.at(-1), rows = planRows(a, b), n = ds.length;
  const row = w => {
    const blocks = w.ops.map((o, i) => {
      const s = Math.max(0, dTo(o.s) - dTo(a)), e = Math.min(n - 1, dTo(dEnd(o)) - dTo(a)); if (e < 0 || s > n - 1) return '';
      const p = PROCS[o.p], c = GROUPS[p.g][1], st = opSt(w, i), moved = w.slip && i >= w.slip.k, pd = S.pend.some(x => x.id === w.id && i >= x.i);
      return `<button class="op g-${c} ${st === 'done' ? 'done' : ''} ${moved ? 'slip' : ''} ${st === 'progress' ? 'now' : ''} ${pd ? 'pend' : ''}" style="grid-column:${s + 1}/span ${e - s + 1}" data-op="${w.id}:${i}" title="${esc(p.n)} · ${esc(MACH(o.m).n)} · ${fmtD(o.s)}–${fmtD(dEnd(o))}" aria-label="${w.id} ${esc(p.n)}, ${fmtD(o.s)} to ${fmtD(dEnd(o))}, ${st}${pd ? ', not saved' : ''}"><b>${o.p}</b>${S.grain === 'month' ? '' : `<span class="ell dsk">${esc(S.grain === 'week' ? p.n : MACH(o.m).n)}</span>`}</button>`;
    }).join('');
    const pl = dTo(w.planned) - dTo(a), [, t, c] = woSt(w);
    return `<div class="gl t-${c}"><span class="row" style="gap:6px">${lkWO(w.id)}${w.prio ? '<span class="pr" title="Priority">P</span>' : ''}</span><span class="ell">${esc(CUST(w.cust).n)}</span><span class="ell">${esc(t)}</span></div>
      <div class="gt">${bgCells(ds)}${pl >= 0 && pl < n ? `<span class="due" style="grid-column:${pl + 1}" title="Promised finish ${fmtD(w.planned)}"></span>` : ''}${blocks}</div>`;
  };
  const cnt = k => S.w.filter(w => inSt(w, k)).length;
  return panel(planBar('plan') + winCtl(ds, `${cnt('active')} rolls in the workshop · ${cnt('late')} running late`) + (rows.length ? grid(ds, 'Work order', rows.map(row)) : '<div class="empty"><p class="strong">No work orders in this period match the filters.</p><button class="btn sm" data-act="clearf">Clear filters</button></div>'), 'gantt');
};

/* ---------- page: machines ---------- */
const loadOn = (m, d) => S.w.filter(w => !w.hold).flatMap(w => w.ops.map((o, i) => ({ w, o, i }))).filter(x => x.o.m === m.id && x.o.s <= d && dEnd(x.o) >= d);
const machRows = () => Object.keys(PROCS).flatMap(p => MACHINES.filter(m => m.p === p && (!S.mf.mach || S.mf.mach === m.id)));
const machines = () => {
  const ds = windowDays(), hit = new Set(filtered(S.mf)), down = MACHINES.filter(m => machDown(m.id)); let overN = 0;
  const rows = machRows().map(m => `<div class="gl t-${GROUPS[PROCS[m.p].g][1]}">${lkM(m.id)}<span class="ell">${esc(PROCS[m.p].n)}</span><span class="ell">${machDown(m.id) ? '<b class="d-t">Down</b> · ' : ''}${m.cap} at a time</span></div>
    <div class="gt">${bgCells(ds)}${ds.map((d, i) => { const all = loadOn(m, d), k = all.filter(x => hit.has(x.w)).length, ov = all.length > m.cap; if (ov) overN++; const part = k < all.length ? ` (${all.length} in total)` : ''; return k ? `<button class="ld ${ov ? 'over' : ''}" style="grid-column:${i + 1}" data-cell="${m.id}:${d}" aria-label="${esc(m.n)} ${fmtD(d)}: ${k} rolls${part}${ov ? ', over capacity' : ''}"><b>${k}</b><span>${ov ? 'of ' + m.cap : 'WO'}</span></button>` : ''; }).join('')}</div>`);
  return panel(planBar('mach') + winCtl(ds, `${overN ? `<b class="d-t">${overN} machine-days over capacity</b>` : 'No machine is over capacity in this period.'}${down.length ? ` · Down now: ${down.map(m => lkM(m.id)).join(', ')}` : ''}`) + grid(ds, 'Machine', rows), 'gantt');
};

/* ---------- page: maintenance, board first, table behind "View all details" ---------- */
const issSum = () => { const n = s => S.iss.filter(x => x.st === s).length, dn = MACHINES.filter(m => machDown(m.id)).length;
  return `<span class="s muted issum">${n('open')} open · ${n('progress')} in repair · ${dn} machine${dn === 1 ? '' : 's'} down · <a class="link" href="#kpi-down">${S.iss.filter(x => dTo(x.rep) >= -30).reduce((t, x) => t + x.down, 0)} h downtime in 30 days</a></span>`; };
const maint = () => {
  const by = MACHINES.map(m => S.iss.filter(x => x.m === m.id && x.st !== 'resolved').sort((a, b) => a.rep.localeCompare(b.rep))), n = Math.max(12, ...by.map(x => x.length + 1));
  const card = x => `<button class="icard st-${SEV[x.sev][1]}" data-iss="${x.id}"><b>${esc(x.t)}</b><span>${SEV[x.sev][0].split(',')[0]} · ${ISS_ST[x.st][0]}</span></button>`;
  return panel(bar(`<button class="btn" data-act="newiss">Add new issue</button><a class="btn" href="#maint-all">View all details</a>${issSum()}`, copyBtn('iss')) +
    `<div class="scroll bscroll" tabindex="0" role="region" aria-label="Issue board by machine"><table class="board"><thead><tr><th scope="col">No</th>${MACHINES.map(m => `<th scope="col">${lkM(m.id)}${machDown(m.id) ? '<div class="d-t">Down</div>' : ''}</th>`).join('')}<th class="mx"><button class="ghost more" data-act="boardnext" aria-label="More machines" title="More machines">${R}</button></th></tr></thead><tbody>${Array.from({ length: n }, (_, i) => `<tr><th scope="row" class="num">${i + 1}</th>${by.map(c => `<td>${c[i] ? card(c[i]) : ''}</td>`).join('')}<td class="mx"></td></tr>`).join('')}</tbody></table></div>`);
};
const maintAll = () => {
  const n = k => S.iss.filter(x => k === 'all' || (k === 'active' ? x.st !== 'resolved' : x.st === k)), list = n(S.issF).sort((a, b) => b.rep.localeCompare(a.rep));
  const fl = { active: 'Not resolved', open: 'Open', progress: 'In repair', resolved: 'Resolved', all: 'All' };
  return panel(bar(`<a class="btn q" href="#maint">${L} Back to board</a><button class="btn" data-act="newiss">Add new issue</button>${issSum()}`, ddw('iss', 'Status: ' + fl[S.issF], Object.entries(fl).map(([k, l]) => radio(S.issF === k, `data-chip="issF" data-v="${k}"`, l, n(k).length + ' issues')).join(''), 'Status filter: ' + fl[S.issF]) + copyBtn('iss')) +
    (list.length ? `<div class="scroll tscroll"><table class="tbl stack"><thead><tr><th>No</th><th>Machine</th><th>Issue</th><th>Severity</th><th>Reported</th><th>Reported by</th><th>Status</th><th>Downtime</th><th>Resolved</th><th>Repair note</th><th>Action</th></tr></thead><tbody>${list.map(x => `<tr><td class="num">${x.id}</td><td>${lkM(x.m)}</td><td><button class="lk" data-iss="${x.id}">${esc(x.t)}</button></td><td>${badge(...SEV[x.sev])}</td><td class="num">${fmtD(x.rep)}</td><td>${esc(x.by)}</td><td>${badge(...ISS_ST[x.st])}</td><td class="num">${x.down ? x.down + ' h' : '—'}</td><td class="num">${fmtD(x.done)}</td><td>${esc(x.note) || '—'}</td><td><button class="btn q sm" data-iss="${x.id}" aria-label="${x.st === 'resolved' ? 'View' : 'Update'} ${x.id}">${x.st === 'resolved' ? 'View' : 'Update'}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><p class="strong">Nothing here.</p><p class="muted">No issues with this status.</p></div>'));
};

/* ---------- page: finish dates ---------- */
const finList = () => { const f = S.fin, q = f.q.trim().toLowerCase(); return S.w.filter(w => (!q || (w.id + ' ' + CUST(w.cust).n + ' ' + w.roll).toLowerCase().includes(q)) && (!f.from || finishOf(w) >= f.from) && (!f.to || finishOf(w) <= f.to) && (!f.ready || woSt(w)[0] === 'ready') && (f.all || woSt(w)[0] !== 'delivered')).sort((a, b) => finishOf(a).localeCompare(finishOf(b))); };
const finish = () => {
  const list = finList(), ready = S.w.filter(w => woSt(w)[0] === 'ready').length, f = S.fin;
  return panel(bar(`<label class="field"><span>Search ${list.length} work order${list.length === 1 ? '' : 's'}</span><input type="search" value="${esc(f.q)}" placeholder="WO, customer or roll" data-in="finq"></label>
    <div class="field" role="group" aria-label="Filter by finish date"><span>Filter by finish date</span><div class="rng"><input type="date" aria-label="Finish from" value="${f.from}" data-in="finfrom"><span aria-hidden="true">→</span><input type="date" aria-label="Finish to" value="${f.to}" data-in="finto"></div></div>
    <label class="chk"><input type="checkbox" ${f.ready ? 'checked' : ''} data-in="finready">Ready to ship (${ready})</label><label class="chk"><input type="checkbox" ${f.all ? 'checked' : ''} data-in="finall">With delivered</label>${f.q || f.from || f.to || f.ready || f.all ? '<button class="link clr" data-act="clearfin">Clear</button>' : ''}`,
    `<button class="btn" data-act="deliver" disabled>Deliver selected</button>${copyBtn('fin')}`, 'end') +
  (list.length ? `<div class="scroll tscroll"><table class="tbl stack"><thead><tr><th><input type="checkbox" class="ck" data-selall aria-label="Select all that are ready to ship"><span class="sr">Select</span></th><th>Work order</th><th>Customer</th><th>Cover</th><th>Size</th><th>Promised</th><th>Forecast finish</th><th>Status</th><th>Action</th></tr></thead><tbody>${list.map(w => { const rd = woSt(w)[0] === 'ready'; return `<tr><td>${rd ? `<input type="checkbox" class="ck" data-sel="${w.id}" aria-label="Select ${w.id}">` : `<input type="checkbox" class="ck" disabled aria-label="${w.id} is not ready to ship">`}</td><td>${lkWO(w.id)} <span class="s muted">${lkR(w)}</span></td><td>${lkC(w.cust)}</td><td>${esc(TYPES[w.type].n)}</td><td>${size(w)}</td><td class="num">${fmtD(w.planned)}</td><td class="num ${late(w) > 0 ? 'd-t' : ''}">${fmtD(finishOf(w))}${late(w) > 0 ? ` <span class="s">(+${late(w)})</span>` : ''}</td><td>${stBadge(w)}</td><td>${rd ? `<button class="btn sm" data-deliver1="${w.id}" aria-label="Mark ${w.id} as delivered">Delivered</button>` : `<button class="btn q sm" data-wo="${w.id}" aria-label="Details of ${w.id}">Details</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty"><p class="strong">No work orders match.</p><button class="btn sm" data-act="clearfin">Clear filters</button></div>'));
};

/* ---------- page: rolls ---------- */
const ROLLF = { work: ['In the workshop', w => ['ontrack', 'late'].includes(woSt(w)[0])], hold: ['On hold', w => woSt(w)[0] === 'hold'], ready: ['Ready to ship', w => woSt(w)[0] === 'ready'], expected: ['Arriving', w => woSt(w)[0] === 'expected'], delivered: ['Delivered', w => woSt(w)[0] === 'delivered'] };
const rolls = () => {
  const f = ROLLF[S.rollF] || ROLLF.work, list = S.w.filter(f[1]);
  return panel(bar(chips('rollF', S.rollF, Object.entries(ROLLF).map(([k, [l, fn]]) => [k, l, S.w.filter(fn).length])), copyBtn('rolls')) +
  (list.length ? `<div class="scroll tscroll"><table class="tbl stack"><thead><tr><th>Roll</th><th>Customer</th><th>Position</th><th>Cover</th><th>Hardness</th><th>Size</th><th>Where now</th><th>Work order</th><th>Status</th></tr></thead><tbody>${list.map(w => `<tr><td>${lkR(w)}</td><td>${lkC(w.cust)}</td><td>${esc(w.pos)}</td><td>${esc(TYPES[w.type].n)}</td><td class="num">${esc(w.hard || '—')}</td><td>${size(w)}</td><td>${esc(location_(w))}${w.hold ? `<div class="s w-t">${esc(w.hold)}</div>` : ''}</td><td>${lkWO(w.id)}</td><td>${stBadge(w)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><p class="strong">No rolls here right now.</p></div>'));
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
  delay: { n: 'Average delay', u: 'days', x: 'late work orders only', dec: 1, good: 'low',
    rec: ms => done().filter(w => late(w) > 0 && ms.includes(finishOf(w).slice(0, 7))), val: r => avg(r.map(late)),
    cols: ['Work order', 'Customer', 'Promised', 'Finished', 'Delay', 'Cause of delay'], row: w => [lkWO(w.id), lkC(w.cust), fmtD(w.planned), fmtD(finishOf(w)), days(late(w)), esc(w.slip?.why || '—')] },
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
// Horizontal bars: share of good records per group.
const hbars = (groups, good) => `<span class="hbs">${groups.map(([l, r]) => { const g = r.filter(good).length, p = r.length ? Math.round(100 * g / r.length) : null; return `<span class="hb"><span class="ell">${esc(l)}</span><span class="track"><i style="width:${p || 0}%"></i></span><b class="num">${p == null ? '—' : p + '%'}</b><span class="muted num">${r.length ? `${g} of ${r.length}` : 'none'}</span></span>`; }).join('')}</span>`;
const KTILES = ['lead', 'changes', 'acc', 'down', 'delay', 'rolls', 'res', 'fin'];
const kpi = () => {
  const [, ms] = PER[S.per];
  const extra = { acc: () => hbars(Object.entries(TYPES).map(([t, T]) => [T.n, KPIS.acc.rec(ms).filter(w => w.type === t)]), w => late(w) <= 0), res: () => hbars(Object.entries(SEV).map(([s, [l]]) => [l.split(',')[0] + ' severity', KPIS.res.rec(ms).filter(x => x.sev === s)]), x => x.st === 'resolved'), rolls: () => `<span class="badge st-orange"><i></i>${S.w.filter(w => woSt(w)[0] === 'hold').length} on hold</span>` };
  return panel(bar(chips('per', S.per, Object.entries(PER).map(([k, [l]]) => [k, l])) + `<span class="s muted">${mName(ms[0])}${ms.length > 1 ? '–' + mName(ms.at(-1)) : ''} ${ms.at(-1).slice(0, 4)}</span>`, copyBtn('kpi')) +
  `<div class="kwrap"><div class="kgrid">${KTILES.map(k => { const K = KPIS[k]; return `<a class="kpi k-${k}" href="#kpi-${k}"><span class="l">${esc(K.n)}</span><span class="v">${kv(k, ms)}<small> ${esc(K.u)}</small></span><span class="x">${esc(K.x)}</span>${extra[k] ? extra[k]() : ''}</a>`; }).join('')}</div></div>`);
};
const kpiDetail = k => {
  const K = KPIS[k]; if (!K) return kpi();
  const [pl, ms] = PER[S.per], r = K.now ? K.rec() : K.rec(ms);
  return panel(`<div class="tbar kt"><div class="tb-l"><a class="btn q" href="#kpi">${L} Back</a><h2>${esc(K.n)}</h2><span class="s muted">${esc(K.x)}${K.good !== 'none' ? ` · ${K.good === 'low' ? 'lower is better' : 'higher is better'}` : ''}</span></div></div>` +
  bar(K.now ? '<span class="s muted">Counted now, not over a period</span>' : chips('per', S.per, Object.entries(PER).map(([p, [l]]) => [p, l])), copyBtn('kpid')) +
  `<div class="kd"><section class="kcardx"><div class="head"><h3>By month</h3><span class="big num">${kv(k, ms)}<small> ${esc(K.u)}</small></span></div>${bars(k, K.now ? [T0.slice(0, 7)] : ms)}<p class="s muted">${K.now ? 'Month bars count rolls in the workshop on the last day of each month.' : `Highlighted: ${esc(pl.toLowerCase())}.`}</p></section>
  <section class="kdt" aria-label="${r.length} records behind the figure">${r.length ? `<div class="scroll tscroll"><table class="tbl stack"><thead><tr><th>No</th>${K.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${r.map((x, i) => `<tr><td class="num">${i + 1}</td>${K.row(x).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty"><p class="muted">No records in this period.</p></div>'}</section></div>`);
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
const upNext = id => { const up = S.w.flatMap(w => w.ops.map((o, i) => ({ w, o, i }))).filter(x => x.o.m === id && opSt(x.w, x.i) !== 'done' && dTo(dEnd(x.o)) >= 0 && dTo(x.o.s) <= 14).sort((a, b) => a.o.s.localeCompare(b.o.s));
  return up.length ? `<ul class="log">${up.map(x => `<li>${lkWO(x.w.id)} <span class="muted">· ${esc(CUST(x.w.cust).n)}</span><br><span class="s num">${fmtD(x.o.s)}${x.o.d > 1 ? '–' + fmtD(dEnd(x.o)) : ''}</span> ${x.w.hold ? '<span class="s w-t">held</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted">Nothing planned.</p>'; };
const machDlg = id => { const m = MACH(id), is = S.iss.filter(x => x.m === id).sort((a, b) => b.rep.localeCompare(a.rep));
  dlg(`<div class="head"><div><span class="over">Machine · ${esc(PROCS[m.p].n)}</span><h2>${esc(m.n)}</h2><p class="s">${machDown(id) ? badge('Down', 'red') : badge('Running', 'green')} <span class="muted">· ${m.cap} roll${m.cap > 1 ? 's' : ''} at a time</span></p></div>${closeX}</div>
  <h3>Next 14 days</h3>${upNext(id)}
  <h3>Issues</h3>${is.length ? `<ul class="log">${is.map(x => `<li><button type="button" class="lk" data-iss="${x.id}">${esc(x.t)}</button> ${badge(...ISS_ST[x.st])}<br><span class="s muted">${fmtD(x.rep)} · ${esc(x.by)}</span></li>`).join('')}</ul>` : '<p class="muted">No issues reported.</p>'}
  <div class="row wrap"><button type="button" class="btn" data-newiss="${id}">Report an issue</button><button type="button" class="btn q" data-x>Close</button></div>`); };
const rollDlg = id => { const w = W(id), past = S.w.filter(x => x.roll === w.roll && x.id !== id);
  dlg(`<div class="head"><div><span class="over">Roll</span><h2 class="num">${w.roll}</h2></div>${closeX}</div>
  <dl class="dl"><dt>Owner</dt><dd>${lkC(w.cust)}</dd><dt>Position</dt><dd>${esc(w.pos)}</dd><dt>Size</dt><dd>${size(w)}</dd><dt>Cover</dt><dd>${esc(TYPES[w.type].n)}${w.hard ? ' · ' + esc(w.hard) : ''}</dd><dt>Where now</dt><dd>${esc(location_(w))}</dd><dt>Work order</dt><dd>${lkWO(w.id)} ${stBadge(w)}</dd>${past.length ? `<dt>Earlier visits</dt><dd>${past.map(x => lkWO(x.id)).join(', ')}</dd>` : ''}</dl>
  <div class="row wrap"><button type="button" class="btn q" data-x>Close</button></div>`); };
const issDlg = id => { const x = S.iss.find(i => i.id === id);
  dlg(`<div class="head"><div><span class="over num">${x.id}</span><h2>${esc(x.t)}</h2></div>${closeX}</div>
  <dl class="dl"><dt>Machine</dt><dd>${lkM(x.m)}</dd><dt>Severity</dt><dd>${badge(...SEV[x.sev])}</dd><dt>Status</dt><dd>${badge(...ISS_ST[x.st])}</dd><dt>Reported</dt><dd>${fmtD(x.rep, 1)} by ${esc(x.by)}</dd>${x.desc ? `<dt>Details</dt><dd>${esc(x.desc)}</dd>` : ''}<dt>Downtime</dt><dd>${x.down ? x.down + ' hours' : 'none'}</dd>${x.done ? `<dt>Resolved</dt><dd>${fmtD(x.done, 1)} · ${esc(x.note)}</dd>` : ''}</dl>
  ${x.st !== 'resolved' ? `<h3>Work orders on this machine, next 14 days</h3>${upNext(x.m)}` : ''}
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
  if (tab()[0] !== 'maint') location.hash = 'maint'; else safe(); toast(`${id} reported.`, true);
});
const cellDlg = (mid, d) => { const m = MACH(mid), xs = S.w.filter(w => !w.hold).flatMap(w => w.ops.map((o, i) => ({ w, o, i }))).filter(x => x.o.m === mid && x.o.s <= d && dEnd(x.o) >= d);
  dlg(`<div class="head"><div><span class="over">${fmtD(d, 1)}</span><h2>${esc(m.n)}</h2><p class="s ${xs.length > m.cap ? 'd-t strong' : 'muted'}">${xs.length} roll${xs.length > 1 ? 's' : ''}, room for ${m.cap}${xs.length > m.cap ? '. Over capacity: move one of these.' : ''}</p></div>${closeX}</div>
  <ul class="log">${xs.map(x => `<li class="row" style="justify-content:space-between">${lkWO(x.w.id)}<span class="grow s muted">${esc(CUST(x.w.cust).n)} · ${fmtD(x.o.s)}${x.o.d > 1 ? '–' + fmtD(dEnd(x.o)) : ''}</span>${opSt(x.w, x.i) !== 'done' ? `<button type="button" class="btn q sm" data-move="${x.w.id}:${x.i}">Move</button>` : ''}</li>`).join('')}</ul>
  <div class="row wrap"><button type="button" class="btn q" data-mach="${mid}">Machine details</button><button type="button" class="btn q" data-x>Close</button></div>`); };

/* ---------- plan edits: add a process, drag a step, then Save or Discard ---------- */
const addStep = (w, mid, s, d) => { // goes after the step that starts before it; later steps make room
  const i = Math.max(1, w.ops.findLastIndex(o => o.s <= s) + 1), free = addD(dEnd(w.ops[i - 1]), 1); if (s < free) s = free;
  const push = w.ops[i] ? Math.max(0, dTo(s) + d - dTo(w.ops[i].s)) : 0;
  w.ops.slice(i).forEach(o => o.s = addD(o.s, push)); w.ops.splice(i, 0, { p: MACH(mid).p, m: mid, s, d }); if (w.slip && i <= w.slip.k) w.slip.k++; w.changes++;
  logIt(`Added ${PROCS[MACH(mid).p].n.toLowerCase()} on ${MACH(mid).n}, ${fmtD(s)}, ${days(d)}`, w.id);
};
const addStepDlg = () => { const ws = S.w.filter(w => ['ontrack', 'late', 'hold', 'expected'].includes(woSt(w)[0]));
  dlg(`<div class="head"><h2>Add a process</h2>${closeX}</div>
  <label class="field"><span class="req">Work order</span><select name="w">${ws.map(w => `<option value="${w.id}">${w.id} · ${esc(CUST(w.cust).n)}</option>`).join('')}</select></label>
  <label class="field"><span class="req">Machine and process</span><select name="m">${MACHINES.map(m => `<option value="${m.id}">${esc(m.n)} · ${esc(PROCS[m.p].n)}${machDown(m.id) ? ' (down)' : ''}</option>`).join('')}</select></label>
  <div class="g2"><label class="field"><span class="req">Start</span><input type="date" name="s" min="${T0}" value="${T0}" required></label><label class="field"><span class="req">Days</span><input type="number" name="d" min="1" max="14" value="1" required></label></div>
  <p class="s muted">If the step before it is still running, it starts right after. Later steps move to make room.</p>${dlgBtns('Add process')}`, f => {
    const s = f.elements.s.value, d = Math.round(+f.elements.d.value); if (!s || s < T0 || !(d >= 1 && d <= 14)) return false;
    const w = W(f.elements.w.value); snap(); addStep(w, f.elements.m.value, s, d); save(); safe(); toast(`Process added to ${w.id}. Finish now ${fmtD(finishOf(w))}.`, true);
  }); };
const shiftOps = (id, i, n) => W(id).ops.slice(i).forEach(o => o.s = addD(o.s, n));
const discardPend = () => { S.pend.forEach(p => shiftOps(p.id, p.i, -p.n)); S.pend = []; safe(); toast('Moves discarded.'); };
const savePend = () => {
  snap(); const sum = {}; S.pend.forEach(p => { const k = p.id + ':' + p.i; sum[k] = (sum[k] || 0) + p.n; }); S.pend = [];
  Object.entries(sum).filter(([, n]) => n).forEach(([k, n]) => { const [id, i] = k.split(':'), w = W(id); w.changes++; if (n > 0 && !w.slip) w.slip = { k: +i, n, why: 'Rescheduled by planner' }; logIt(`Moved ${PROCS[w.ops[i].p].n.toLowerCase()} ${n > 0 ? 'later' : 'earlier'} by ${days(Math.abs(n))}: rescheduled by planner`, id); });
  safe(); toast('Plan saved.', true);
};
let drag = null, dragged = false; // mouse and pen only: a finger scrolls the grid and uses Move in the work order
document.addEventListener('pointerdown', e => { const el = e.target.closest?.('.op:not(.done)'); if (!el || e.button || e.pointerType === 'touch') return;
  const [id, i] = el.dataset.op.split(':'), gt = el.closest('.gt'); drag = { id, i: +i, x: e.clientX, n: 0, on: false, col: gt.getBoundingClientRect().width / windowDays().length, els: [...gt.querySelectorAll('.op')].filter(o => +o.dataset.op.split(':')[1] >= +i) }; });
document.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (!drag.on && Math.abs(dx) < 6) return;
  drag.on = true; drag.n = Math.round(dx / drag.col) || 0; drag.els.forEach(o => { o.classList.add('drag'); o.style.transform = `translateX(${drag.n * drag.col}px)`; }); });
const dropDrag = keep => { const g = drag; drag = null; if (!g?.on) return; dragged = true; setTimeout(() => dragged = false); // the click that follows a drop must not open the work order
  g.els.forEach(o => { o.classList.remove('drag'); o.style.transform = ''; }); if (!keep || !g.n) return;
  const w = W(g.id), s = addD(w.ops[g.i].s, g.n), prev = w.ops[g.i - 1];
  if (g.n < 0 && dTo(s) < 0) return toast('A step cannot move into the past.');
  if (g.n < 0 && prev && s <= dEnd(prev)) return toast('The step before it is not finished by then.');
  shiftOps(g.id, g.i, g.n); S.pend.push({ id: g.id, i: g.i, n: g.n }); safe(); };
document.addEventListener('pointerup', () => dropDrag(true));
document.addEventListener('pointercancel', () => dropDrag(false));
document.addEventListener('click', e => { if (dragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

/* ---------- render ---------- */
let winKey = '';
const render = () => {
  applyTheme(); document.body.classList.toggle('app', !!me());
  if (!me()) { $('#top').innerHTML = ''; $('#view').innerHTML = signin(); return save(); }
  const r = route(), key = [r, S.grain, S.anchor].join(), old = key === winKey && $('.panel .scroll'), at = old && [old.scrollLeft, old.scrollTop]; winKey = key;
  const dd = document.activeElement?.closest?.('.ddw')?.querySelector('[data-pop]').dataset.pop; // focus stays on the dropdown that was used
  shell();
  $('#view').innerHTML = r === 'machines' ? machines() : r === 'maint' ? maint() : r === 'maint-all' ? maintAll() : r === 'finish' ? finish() : r === 'rolls' ? rolls() : r === 'kpi' ? kpi() : r.startsWith('kpi-') ? kpiDetail(r.slice(4)) : plan();
  labelCells(); if (dd) $(`[data-pop="${dd}"]`)?.focus();
  const sc = $('.panel .scroll'), t = $('.dh.td'), nav = $('#nav'), on = $('#nav .on');
  if (at && sc) [sc.scrollLeft, sc.scrollTop] = at; else if (t) sc.scrollLeft += t.getBoundingClientRect().left - sc.getBoundingClientRect().left - sc.clientWidth / 2;
  if (on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - 40;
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
  if (d.fcust != null) { F().cust = d.fcust; pop = null; return safe(); }
  if (d.fmach != null) { F().mach = d.fmach; pop = null; return safe(); }
  if (d.plancust) { S.f = { q: '', st: 'all', cust: d.plancust, mach: '' }; $('#dlg').close(); location.hash = 'plan'; return safe(); }
  if (d.chip) { if (d.chip === 'st') F().st = d.v; else S[d.chip] = d.v; pop = null; return safe(); }
  if (d.grain) { S.grain = d.grain; pop = null; return safe(); }
  if (d.shiftwin) { const n = +d.shiftwin, a = new Date(S.anchor + 'T00:00:00'); if (S.grain === 'month') { a.setDate(1); a.setMonth(a.getMonth() + n); } else a.setDate(a.getDate() + n * (S.grain === 'week' ? 7 : 14)); S.anchor = iso(a); return safe(); }
  if (d.hold) { const w = W(d.hold); snap(); w.hold = w.hold ? null : 'Put on hold by ' + me().n; logIt(w.hold ? 'Put on hold' : 'Hold released', w.id); save(); safe(); woDlg(w.id); return toast(`${w.id} ${w.hold ? 'on hold' : 'released'}.`, true); }
  if (d.deliver1) { const w = W(d.deliver1); snap(); w.delivered = T0; logIt('Marked as delivered', w.id); save(); safe(); $('#dlg').close(); return toast(`${w.id} delivered.`, true); }
  if (d.copy) { const k = d.copy; if (k === 'fin') return copy(csv([['Work order', 'Customer', 'Roll', 'Cover', 'Diameter mm', 'Face mm', 'Promised', 'Forecast finish', 'Status']].concat(finList().map(w => [w.id, CUST(w.cust).n, w.roll, TYPES[w.type].n, w.dia, w.face, w.planned, finishOf(w), woSt(w)[1]]))), 'Finish dates');
    if (k === 'iss') return copy(csv([['Issue', 'Machine', 'Severity', 'Reported', 'By', 'Status', 'Downtime h', 'Resolved']].concat(S.iss.map(x => [x.id + ' ' + x.t, MACH(x.m).n, x.sev, x.rep, x.by, x.st, x.down, x.done || '']))), 'Maintenance list');
    if (k === 'plan') { const ds = windowDays(); return copy(csv([['Work order', 'Customer', 'Status', 'Process', 'Machine', 'Start', 'End']].concat(planRows(ds[0], ds.at(-1)).flatMap(w => w.ops.map(o => [w.id, CUST(w.cust).n, woSt(w)[1], PROCS[o.p].n, MACH(o.m).n, o.s, dEnd(o)])))), 'Production plan'); }
    if (k === 'mach') return copy(csv([['Machine', 'Date', 'Rolls', 'Capacity']].concat(machRows().flatMap(m => windowDays().map(x => [m.n, x, loadOn(m, x).length, m.cap])))), 'Machine load');
    if (k === 'kpi') return copy(csv([['Figure', PER[S.per][0], 'Unit']].concat(KTILES.map(x => [KPIS[x].n, kv(x, PER[S.per][1]), KPIS[x].u]))), 'KPI report');
    if (k === 'kpid') return copy(csv([...($('.kdt table')?.rows || [])].map(r => [...r.cells].map(c => c.textContent.trim()))), 'Records');
    if (k === 'rolls') return copy(csv([['Roll', 'Customer', 'Position', 'Cover', 'Where now', 'Work order', 'Status']].concat(S.w.filter((ROLLF[S.rollF] || ROLLF.work)[1]).map(w => [w.roll, CUST(w.cust).n, w.pos, TYPES[w.type].n, location_(w), w.id, woSt(w)[1]]))), 'Roll list'); }
  const a = d.act;
  if (a === 'today') { S.anchor = T0; return safe(); }
  if (a === 'expand') return setFull(!full);
  if (a === 'info') return infoDlg();
  if (a === 'addstep') return addStepDlg();
  if (a === 'discard') return discardPend();
  if (a === 'savepend') return savePend();
  if (a === 'boardnext') { const s = $('.bscroll'), end = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4; s.scrollLeft = end ? 0 : s.scrollLeft + s.clientWidth * .7; return; }
  if (a === 'clearf') { S.f = { q: '', st: 'all', cust: '', mach: '' }; return safe(); }
  if (a === 'clearfin') { S.fin = { q: '', from: '', to: '', ready: false }; return safe(); }
  if (a === 'newiss') return newIssDlg();
  if (a === 'deliver') { const ids = $$('[data-sel]:checked').map(x => x.dataset.sel); if (!ids.length) return; snap(); ids.forEach(id => { W(id).delivered = T0; logIt('Marked as delivered', id); }); save(); safe(); return toast(`${ids.length} work order${ids.length > 1 ? 's' : ''} delivered.`, true); }
  if (a === 'signout') { S.user = null; pop = null; return safe(); }
  if (a === 'reset') { snap(); const th = S.theme, u = S.user; S = fresh(); S.theme = th; S.user = u; pop = null; save(); safe(); return toast('Demo data reset.', true); }
});
let qT;
document.addEventListener('input', e => { const k = e.target.dataset.in; if (k === 'fq' || k === 'finq') { clearTimeout(qT); qT = setTimeout(() => { if (k === 'fq') F().q = e.target.value; else S.fin.q = e.target.value; safe(); const el = $(`[data-in="${k}"]`); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }, 200); } });
document.addEventListener('change', e => { const el = e.target, k = el.dataset.in;
  if (k === 'finfrom') { S.fin.from = el.value; safe(); } if (k === 'finto') { S.fin.to = el.value; safe(); } if (k === 'finready') { S.fin.ready = el.checked; safe(); } if (k === 'finall') { S.fin.all = el.checked; safe(); }
  if ('selall' in el.dataset) $$('[data-sel]').forEach(x => x.checked = el.checked);
  if (el.dataset.sel || 'selall' in el.dataset) { const b = $('[data-act="deliver"]'); if (b) b.disabled = !$$('[data-sel]:checked').length; } });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (drag) dropDrag(false); else if (pop) { pop = null; safe(); } else if (full && !$('#dlg').open) setFull(false); });
// Full screen hides the title and tabs even where the browser refuses real full screen (embedded pages).
const setFull = v => { full = v; document.body.classList.toggle('full', v); $('.xp')?.setAttribute('aria-pressed', v); try { const p = v ? document.documentElement.requestFullscreen?.() : document.fullscreenElement && document.exitFullscreen(); p?.catch?.(() => { }); } catch (e) { } };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && full) setFull(false); });
addEventListener('hashchange', () => { pop = null; if ($('#dlg').open) $('#dlg').close(); safe(); scrollTo?.(0, 0); });
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme); } catch (e) { }
try { if (innerWidth < 700 && !localStorage.getItem(KEY)) S.grain = 'week'; } catch (e) { }
safe();
}
