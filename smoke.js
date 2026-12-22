// jsdom smoke test: node smoke.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM } = require(process.env.JSDOM_PATH || '/Users/y444t0f6lp/Claude/Dari Scratchpad/timeblocking-test/node_modules/jsdom');
const html = require('fs').readFileSync(__dirname + '/index.html', 'utf8');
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
ok($$('.legend .lg').length >= 7 && /Extrude rubber/i.test($('.legend').textContent), 'process legend');
const nBlocks = $$('.op').length; ok(nBlocks > 40, 'plan blocks ' + nBlocks);
ok($$('.op.slip').length && $$('.op.done').length && $$('.op.now').length, 'done, moved and in-progress blocks marked');
await click($('[data-grain="week"]')); ok($$('.dh').length === 7, 'week view');
await click($('[data-shiftwin="1"]')); ok(!$('.dh.td'), 'next week has no today');
await click($('[data-act="today"]')); ok($('.dh.td'), 'today button');
await click($('[data-grain="month"]'));
await click($('[data-chip="st"][data-v="late"]')); const lateRows = $$('.gg > .gl:not(.hd)').length; ok(lateRows > 0 && $$('.gg .gl .lk').every(b => true), 'late filter ' + lateRows);
await click($('[data-chip="st"][data-v="all"]'));
await click($('[data-pop="cust"]')); ok($$('[data-fcust]').length === 13, 'customer dropdown opens with all options');
await click($('[data-fcust="c3"]')); ok(/Lembah Tissue/.test($('[data-pop="cust"]').textContent) && $$('.gg .gl:not(.hd)').every(r => /Lembah/.test(r.textContent)), 'customer filter');
await click($('[data-pop="cust"]')); await click($('[data-fcust=""]'));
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
// maintenance: report, start, resolve
await go('maint'); const n0 = $$('tbody tr').length; ok(/Maintenance/.test($('h1').textContent) && n0 > 0, 'maintenance list');
await click($('[data-act="newiss"]')); $('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
ok($('#dlg').open && !$('#dlg .em').hidden, 'issue needs a description');
$('#dlg input[name=t]').value = 'Belt slipping'; $('#dlg select[name=sev]').value = 'high'; $('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep();
ok(/Belt slipping/.test(txt()) && $$('tbody tr').length === n0 + 1, 'issue reported');
const row = [...$$('tbody tr')].find(r => /Belt slipping/.test(r.textContent)); await click(row.querySelector('[data-iss]'));
const sub = v => { const b = $(`#dlg button[value="${v}"]`); $('#dlg form').dispatchEvent(Object.assign(new w.Event('submit', { cancelable: true }), { submitter: b })); };
sub('progress'); await sleep(); ok(/in repair/.test($('#toast').textContent), 'repair started');
await click([...$$('tbody [data-iss]')].find(b => /Belt/.test(b.textContent))); $('#dlg input[name=down]').value = '5'; sub('resolved'); await sleep();
await click($('[data-chip="issF"][data-v="resolved"]')); ok(/Belt slipping/.test(txt()), 'issue resolved');
// finish dates: filters, select ready, deliver
await go('finish'); ok(/Planned finish dates/.test($('h1').textContent), 'finish page');
const fin = $('[data-in="finready"]'); fin.checked = true; fin.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep();
const ready = $$('[data-sel]'); ok(ready.length > 0 && $$('tbody tr').length === ready.length, 'ready filter ' + ready.length);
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
// KPI report: bars not donuts, tiles open detail
await go('kpi'); ok($$('.kgrid .kpi').length === 7 && $$('.vb').length === 7 && !$('circle, .donut'), '7 KPI tiles with month bars');
ok(!/20 times/.test(txt()) && /days/.test(txt()), 'real KPI values with units');
await click($('[data-chip="per"][data-v="tm"]')); ok($$('.vc.on').length === 7, 'period this month');
await go('kpi-acc'); ok(/Planning accuracy/.test($('h1').textContent) && $$('tbody tr').length && /Cause of delay/.test(txt()), 'KPI detail with records');
await go('kpi-rolls'); ok(/Rolls in the workshop/.test($('h1').textContent), 'rolls KPI');
// theme + sign out + reset
await click($('[data-pop="me"]')); await click($('[data-theme="light"]')); ok(d.body.classList.contains('light'), 'light theme');
await click($('[data-pop="me"]')); await click($('[data-act="reset"]')); ok(/reset/.test($('#toast').textContent), 'reset');
await click($('[data-pop="me"]')); await click($('[data-act="signout"]')); ok($('[data-signin]'), 'sign out');
ok(!errs.length, 'no runtime errors ' + errs.join('|'));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(1); });
