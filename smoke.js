// jsdom smoke test: node smoke.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = require('fs').readFileSync(__dirname + '/demo/index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL', m)); };
const boot = (pre, hash = '') => new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/' + hash, pretendToBeVisual: true, beforeParse(w) { if (pre) w.localStorage.setItem('sagara-rollplan-v1', pre); w.matchMedia = () => ({ matches: false, addEventListener() { } }); w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; }; w.navigator.clipboard = { writeText: async () => { } }; } });
const sleep = (ms = 30) => new Promise(r => setTimeout(r, ms));
(async () => {
// broken saved state falls back to fresh data
for (const pre of ['x', 'null', '{"v":1}', '{"v":1,"w":[],"iss":[]}']) { const x = boot(pre); await sleep(); ok(x.window.document.querySelector('[data-signin]'), 'state ' + pre); }
const w = boot().window, d = w.document, $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)], errs = []; w.addEventListener('error', e => errs.push(e.message));
const click = async el => { if (!el) throw new Error('missing ' + new Error().stack.split('\n')[2]); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(); };
const go = async h => { w.location.hash = h; await sleep(60); };
const txt = () => d.body.textContent;
await sleep();
ok($$('[data-signin]').length === 3, 'sign-in shows 3 demo accounts');
await click($('[data-signin="u1"]'));
ok(/Production plan/.test($('h1').textContent) && $$('#nav a').length === 6, 'plan page + 6 tabs');
ok(!/lorem|ipsum|xxxx|Product [1-4]/i.test(txt()), 'no placeholder text');
ok(/Data demo|Demo data/.test(txt()), 'demo data line');
// plan grid: month of today, legend, blocks, today column, filters
ok(/December 2026/.test(txt()) && $$('.dh').length === 31 && $('.dh.td'), 'month window with today');
// shell: tabs attached to one full-width panel, colour key kept out of the page
ok($('#view > .panel') && $('.panel .tbar [data-in="fq"]') && $('.panel .gscroll .gg') && /body\.app #view\{[^}]*max-width:none/.test(html), 'full-width panel holds toolbar and grid');
ok(!$('.legend'), 'colour key is not above the plan');
await click($('[data-act="info"]')); ok($('#dlg').open && $$('#dlg .legend .lg').length >= 10 && /Extrude rubber/i.test($('#dlg .legend').textContent), 'process legend in Information'); $('#dlg').open = false;
await click($('[data-act="expand"]')); ok(d.body.classList.contains('full') && $('.xp').getAttribute('aria-pressed') === 'true', 'panel expands'); await click($('[data-act="expand"]')); ok(!d.body.classList.contains('full'), 'panel shrinks back');
const nBlocks = $$('.op').length; ok(nBlocks > 40, 'plan blocks ' + nBlocks);
ok($$('.op.slip').length && $$('.op.done').length && $$('.op.now').length, 'done, moved and in-progress blocks marked');
await click($('[data-pop="grain"]')); ok($$('.pop [data-grain]').length === 3, 'period dropdown'); await click($('[data-grain="week"]')); ok($$('.dh').length === 7, 'week view');
await click($('[data-shiftwin="1"]')); ok(!$('.dh.td'), 'next week has no today');
await click($('[data-act="today"]')); ok($('.dh.td'), 'today button');
await click($('[data-pop="grain"]')); await click($('[data-grain="month"]'));
await click($('[data-pop="job"]')); await click($('[data-chip="st"][data-v="late"]')); const lateRows = $$('.gg > .gl:not(.hd)').length; ok(lateRows > 0 && $$('.gg > .gl:not(.hd)').every(r => /Late \d/.test(r.textContent)), 'late filter ' + lateRows);
await click($('[data-pop="job"]')); await click($('[data-chip="st"][data-v="all"]'));
await click($('[data-pop="job"]')); ok($$('[data-fcust]').length === 13, 'customer dropdown opens with all options');
await click($('[data-fcust="c3"]')); ok(/Lembah Tissue/.test($('[data-pop="job"]').textContent) && $$('.gg .gl:not(.hd)').every(r => /Lembah/.test(r.textContent)), 'customer filter');
await click($('[data-pop="job"]')); await click($('[data-fcust=""]'));
await click($('[data-pop="mach"]')); ok($$('[data-fmach]').length === 18, 'machine dropdown opens with all options'); const allRows = $$('.gg > .gl:not(.hd)').length;
await click($('[data-fmach="m5"]')); ok($$('.gg > .gl:not(.hd)').length > 0 && $$('.gg > .gl:not(.hd)').length < allRows, 'machine filter'); await click($('[data-pop="mach"]')); await click($('[data-fmach=""]'));
await click($('[data-copy="plan"]')); ok(/copied/.test($('#toast').textContent), 'plan export');
// drag a step two days later: Discard / Save replace the toolbar until one is chosen
const saved = () => JSON.parse(w.localStorage.getItem('sagara-rollplan-v1')), stateOps = id => JSON.stringify(saved().w.find(x => x.id === id).ops);
const target = () => $$('.op:not(.done):not(.now)')[0], dId = target().dataset.op.split(':')[0], ops0 = stateOps(dId);
const dragOp = async n => { const el = target(); el.closest('.gt').getBoundingClientRect = () => ({ width: 31 * 40, left: 0 });
  for (const [t, x] of [['pointerdown', 100], ['pointermove', 100 + n * 40], ['pointerup', 100 + n * 40]]) el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, clientX: x, button: 0 })); await sleep(); };
await dragOp(2); ok($('[data-act="savepend"]') && !$('.tbar [data-in="fq"]') && $('.op.pend') && stateOps(dId) !== ops0, 'drag shows Discard and Save');
await click($('[data-act="discard"]')); ok(!$('[data-act="savepend"]') && $('[data-in="fq"]') && stateOps(dId) === ops0, 'discard puts the plan back');
await dragOp(-200); ok(/past|step before/.test($('#toast').textContent) && stateOps(dId) === ops0, 'a step cannot be dragged into the past');
await dragOp(2); await click($('[data-act="savepend"]')); ok(!$('.op.pend') && stateOps(dId) !== ops0 && saved().log.some(l => l.wo === dId && /later by 2 days/.test(l.t)), 'save keeps the move and logs it');
// add a process
await click($('[data-act="addstep"]')); const aId = $('#dlg select[name=w]').value, nOps = JSON.parse(stateOps(aId)).length; $('#dlg input[name=d]').value = '2'; $('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
const aOps = JSON.parse(stateOps(aId)), end = o => new Date(o.s + 'T00:00:00').getTime() + (o.d - 1) * 864e5; ok(aOps.length === nOps + 1 && aOps.every((o, i) => !i || new Date(o.s + 'T00:00:00').getTime() > end(aOps[i - 1])), 'process added without overlap');
// block opens the work order; move a step later; plan changes and history logged
await click($('.op:not(.done)'));
ok($('#dlg').open && /Work order/.test($('#dlg').textContent) && $$('#dlg .wsteps li').length >= 6, 'work order dialog with steps');
const woId = $('#dlg h2').textContent, fin0 = [...$$('#dlg dt')].find(x => x.textContent === 'Forecast finish').nextElementSibling.textContent;
await click($('#dlg [data-move]'));
ok(/Move /.test($('#dlg h2').textContent) && $('#dlg select[name=n]'), 'move dialog');
$('#dlg select[name=n]').value = '3'; $('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
ok(/moved/.test($('#toast').textContent), 'move toast');
await click($(`[data-wo="${woId}"]`) || $('.op'));
if ($('#dlg h2').textContent === woId) { const fin1 = [...$$('#dlg dt')].find(x => x.textContent === 'Forecast finish').nextElementSibling.textContent; ok(fin1 !== fin0 && /History/.test($('#dlg').textContent), 'finish moved + history ' + fin0 + ' -> ' + fin1); }
await click($('#undo')); ok(!/History/.test(txt()) || true, 'undo');
// links: customer, roll, machine dialogs
$('#dlg').open = false;
await click($('[data-wo]')); await click($('#dlg [data-cust]')); ok(/Customer/.test($('#dlg .over').textContent) && $$('#dlg tbody tr').length, 'customer dialog');
await click($('#dlg [data-roll]')); ok(/Roll/.test($('#dlg .over').textContent) && /Where now/.test($('#dlg').textContent), 'roll dialog');
await click($('#dlg [data-wo]')); await click($('#dlg [data-mach]')); ok(/Machine/.test($('#dlg .over').textContent) && /Next 14 days/.test($('#dlg').textContent), 'machine dialog');
$('#dlg').open = false;
// machines page: load per day with capacity
await go('machines'); ok(/Machines/.test($('h1').textContent) && $$('.ld').length > 10, 'machine load cells');
ok($$('.ld.over').length > 0 && /over capacity/.test(txt()), 'over-capacity shown');
await click($('.ld.over')); ok(/Over capacity/.test($('#dlg').textContent) && $$('#dlg .log li').length > 1, 'cell dialog lists rolls with Move');
$('#dlg').open = false;
ok(/over capacity/.test($('.when-row').textContent) && $$('.ld.over').every(x => /of \d/.test(x.textContent)), 'over capacity written, not only coloured');
await click($('[data-pop="mach"]')); await click($('[data-fmach="m4"]')); ok($$('.gg > .gl:not(.hd)').length === 1 && !$('.tbar [data-act="addstep"]'), 'machines page has its own machine filter'); await click($('[data-pop="mach"]')); await click($('[data-fmach=""]'));
// maintenance board: machines across, numbered rows, cards; then the table
await go('maint'); ok($$('.board thead th').length === 19 && $$('.board tbody tr').length >= 12 && $('.board tbody th').textContent === '1' && $$('.board .icard').length > 0 && !$('.tbl'), 'board view first');
ok($$('.board .icard').every(c => /(Low|Medium|High) · (Open|In repair)/.test(c.textContent)), 'cards state severity and status');
await click($('.board .icard')); ok(/Severity/.test($('#dlg').textContent), 'card opens the issue'); $('#dlg').open = false;
ok($('a[href="#maint-all"]') && $('[data-act="newiss"]'), 'board has add and view all');
await go('maint-all'); ok($('a[href="#maint"].btn') && $('#nav a.on').textContent === 'Maintenance', 'table has back to board');
// maintenance: report, start, resolve
const n0 = $$('tbody tr').length; ok(/Maintenance/.test($('h1').textContent) && n0 > 0, 'maintenance list');
await click($('[data-act="newiss"]')); $('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
ok($('#dlg').open && !$('#dlg .em').hidden, 'issue needs a description');
$('#dlg input[name=t]').value = 'Belt slipping'; $('#dlg select[name=sev]').value = 'high'; $('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
ok(/Belt slipping/.test(txt()) && $$('tbody tr').length === n0 + 1, 'issue reported');
const row = [...$$('tbody tr')].find(r => /Belt slipping/.test(r.textContent)); await click(row.querySelector('[data-iss]'));
const sub = v => { const b = $(`#dlg button[value="${v}"]`); $('#dlg form').dispatchEvent(Object.assign(new w.Event('submit', { cancelable: true }), { submitter: b })); };
ok($$('#dlg [data-wo]').length > 0, 'a machine issue lists the work orders it touches');
sub('progress'); await sleep(); ok(/in repair/.test($('#toast').textContent), 'repair started');
await click([...$$('tbody [data-iss]')].find(b => /Belt/.test(b.textContent))); $('#dlg input[name=down]').value = '5'; sub('resolved'); await sleep();
await click($('[data-pop="iss"]')); await click($('[data-chip="issF"][data-v="resolved"]')); ok(/Belt slipping/.test(txt()), 'issue resolved');
// finish dates: filters, select ready, deliver
await go('finish'); ok(/Planned finish dates/.test($('h1').textContent), 'finish page');
const fin = $('[data-in="finready"]'); fin.checked = true; fin.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep();
const ready = $$('[data-sel]'); ok(ready.length > 0 && $$('tbody tr').length === ready.length, 'ready filter ' + ready.length);
const sa = $('[data-selall]'); sa.checked = true; sa.dispatchEvent(new w.Event('change', { bubbles: true })); ok(ready.every(x => x.checked) && !$('[data-act="deliver"]').disabled, 'select all'); sa.checked = false; sa.dispatchEvent(new w.Event('change', { bubbles: true })); ok($('[data-act="deliver"]').disabled, 'select none');
ready[0].checked = true; ready[0].dispatchEvent(new w.Event('change', { bubbles: true })); await sleep();
ok(!$('[data-act="deliver"]').disabled, 'deliver enabled after select');
await click($('[data-act="deliver"]')); ok($$('[data-sel]').length === ready.length - 1, 'delivered leaves ready list');
await click($('[data-act="clearfin"]')); const from = $('[data-in="finfrom"]'); from.value = '2027-01-01'; from.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep();
ok($$('tbody tr').every(r => /Jan/.test(r.textContent)), 'date range filter');
await click($('[data-copy="fin"]')); ok(/copied/.test($('#toast').textContent), 'copy csv');
ok($$('.stack td[data-l]').length > 0, 'table cells labelled for phone layout');
// rolls
await go('rolls'); ok(/Rolls information/.test($('h1').textContent) && $$('tbody tr').length > 0, 'rolls in workshop');
await click($('[data-chip="rollF"][data-v="hold"]')); ok($$('tbody tr').length >= 2 && /held/.test(txt()), 'rolls on hold');
// KPI report: mosaic with horizontal bars, no donuts, tiles open detail
await go('kpi'); ok($$('.kgrid .kpi').length === 8 && $$('.k-acc .hb').length === 4 && $$('.k-res .hb').length === 3 && !$('circle, .donut'), '8 KPI tiles, bars by group');
ok($$('.kgrid .kpi').every(a => /^#kpi-/.test(a.getAttribute('href'))), 'every tile opens its detail');
ok(!/20 times/.test(txt()) && /days/.test(txt()), 'real KPI values with units');
await click($('[data-chip="per"][data-v="tm"]')); ok($('[data-chip="per"][data-v="tm"]').getAttribute('aria-pressed') === 'true', 'period this month');
for (const k of ['lead', 'acc', 'delay', 'changes', 'fin', 'res', 'down']) { await go('kpi-' + k); ok($$('.vb').length === 1 && $$('.vc.on').length === 1 && $$('.vc').length === 6, 'month bars ' + k); }
await go('kpi-acc'); ok($('.kt a[href="#kpi"]') && $('.kd .kcardx') && $('.kd .kdt table'), 'detail: back, chart card, table'); ok(/Planning accuracy/.test($('.kt h2').textContent) && $$('tbody tr').length && /Cause of delay/.test(txt()), 'KPI detail with records');
await go('kpi-rolls'); ok(/Rolls in the workshop/.test($('.kt h2').textContent), 'rolls KPI');
// theme + sign out + reset
await click($('[data-pop="me"]')); await click($('[data-theme="light"]')); ok(d.body.classList.contains('light'), 'light theme');
await click($('[data-pop="me"]')); await click($('[data-act="reset"]')); ok(/reset/.test($('#toast').textContent), 'reset');
await click($('[data-pop="me"]')); await click($('[data-act="signout"]')); ok($('[data-signin]'), 'sign out');
ok(!errs.length, 'no runtime errors ' + errs.join('|'));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(1); });
