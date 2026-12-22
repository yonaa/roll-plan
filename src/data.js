/* ---------- fictional data library: Sagara Roll Works, a roll-cover workshop ----------
   Every company, person, machine, roll and number here is made up. Seeded, so every load gives the same data. */
const TODAY = new Date(2026, 11, 22); // Tue 22 Dec 2026, the demo's "today"
const DAY = 864e5;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addD = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const T0 = iso(TODAY);
const dTo = s => Math.round((new Date(s + 'T00:00:00') - new Date(T0 + 'T00:00:00')) / DAY);
const rnd = (() => { let a = 20261222; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
const pick = a => a[Math.floor(rnd() * a.length)];
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const COMPANY = { n: 'Sagara Roll Works', short: 'Sagara', city: 'Cikarang' };
const USERS = [
  { id: 'u1', n: 'Dimas Pranata', role: 'Production planner', c: '#2b7b77' },
  { id: 'u2', n: 'Sari Wulandari', role: 'Maintenance lead', c: '#8441a5' },
  { id: 'u3', n: 'Bayu Hartono', role: 'Workshop manager', c: '#0c5eb0' },
];
const TECHS = ['Sari Wulandari', 'Eko Saputra', 'Rina Marlina', 'Agus Setiadi', 'Fajar Nugroho'];

const CUSTOMERS = [
  ['c1', 'Kertas Nusa Mill', 'Karawang'], ['c2', 'Bumi Pulp & Board', 'Riau'], ['c3', 'Lembah Tissue', 'Serang'], ['c4', 'Samudra Kraft', 'Gresik'],
  ['c5', 'Pelita Paperboard', 'Bekasi'], ['c6', 'Arunika Packaging', 'Tangerang'], ['c7', 'Mega Lestari Paper', 'Mojokerto'], ['c8', 'Cahaya Corrugated', 'Cikarang'],
  ['c9', 'Tirta Board Mills', 'Purwakarta'], ['c10', 'Sinar Kertas Prima', 'Medan'], ['c11', 'Gading Pulp', 'Jambi'], ['c12', 'Rimba Fibre', 'Palembang'],
].map(([id, n, city]) => ({ id, n, city }));

/* Process steps. g = colour group shown in the plan legend. */
const PROCS = {
  IN: { n: 'Incoming inspection', g: 'prep' }, DS: { n: 'Disassembly', g: 'prep' }, ST: { n: 'Strip old cover', g: 'prep' },
  EX: { n: 'Extrude rubber', g: 'cover' }, PC: { n: 'PU casting', g: 'cover' }, AC: { n: 'Autoclave cure', g: 'cover' },
  LT: { n: 'Lathe turning', g: 'mach' }, GF: { n: 'Finish grinding', g: 'mach' }, DR: { n: 'Drilling', g: 'mach' },
  BA: { n: 'Balancing', g: 'fin' }, AS: { n: 'Assembly', g: 'fin' },
  FI: { n: 'Final inspection', g: 'qa' }, PK: { n: 'Packing', g: 'qa' },
};
const GROUPS = { prep: ['Preparation', 'grey'], cover: ['Cover build and cure', 'orange'], mach: ['Machining', 'blue'], fin: ['Balance and assembly', 'green'], qa: ['Inspection and packing', 'purple'] };
const MACHINES = [
  ['m1', 'Inspection bay', 'IN', 2], ['m2', 'Strip-down stand', 'DS', 2], ['m3', 'Cover stripper', 'ST', 1],
  ['m4', 'Extruder E-1', 'EX', 1], ['m5', 'PU caster P-1', 'PC', 1], ['m6', 'Autoclave A-1', 'AC', 2], ['m7', 'Autoclave A-2', 'AC', 2],
  ['m8', 'Lathe S-1 (small)', 'LT', 1], ['m9', 'Lathe M-2 (medium)', 'LT', 1], ['m10', 'Lathe L-3 (large)', 'LT', 1],
  ['m11', 'Grinder G-1', 'GF', 1], ['m12', 'Grinder G-2', 'GF', 1], ['m13', 'Drill D-1', 'DR', 1],
  ['m14', 'Balancer B-1', 'BA', 1], ['m15', 'Assembly stand', 'AS', 2], ['m16', 'QA bench', 'FI', 2], ['m17', 'Packing line', 'PK', 2],
].map(([id, n, p, cap]) => ({ id, n, p, cap }));

/* Roll cover types and their route. d = planned days per step. */
const TYPES = {
  rubber: { n: 'Rubber cover', route: [['IN', 1], ['DS', 1], ['ST', 1], ['EX', 2], ['AC', 2], ['LT', 1], ['GF', 1], ['BA', 1], ['AS', 1], ['FI', 1], ['PK', 1]] },
  pu: { n: 'Polyurethane cover', route: [['IN', 1], ['DS', 1], ['ST', 1], ['PC', 2], ['AC', 1], ['LT', 1], ['GF', 1], ['BA', 1], ['AS', 1], ['FI', 1], ['PK', 1]] },
  comp: { n: 'Composite cover', route: [['IN', 1], ['DS', 1], ['ST', 1], ['EX', 2], ['AC', 3], ['GF', 2], ['DR', 1], ['BA', 1], ['FI', 1], ['PK', 1]] },
  regrind: { n: 'Regrind only', route: [['IN', 1], ['DS', 1], ['GF', 1], ['BA', 1], ['FI', 1], ['PK', 1]] },
};
const POSITIONS = ['Press roll', 'Suction press roll', 'Size press roll', 'Calender roll', 'Guide roll', 'Lump breaker roll', 'Reel drum'];
const DELAYS = ['Cover material arrived late', 'Machine breakdown', 'Customer changed the hardness spec', 'Failed hardness check, re-cure', 'Waiting for customer approval', 'Priority job inserted ahead'];
const HOLDS = ['Waiting for customer approval of the quote', 'Bearing housing damaged, waiting for parts', 'Customer asked to store until shutdown'];

/* Work orders: about 110 over the last 5 months plus a few booked ahead. */
const WOS = [];
for (let i = 0; i < 112; i++) {
  const type = pick(['rubber', 'rubber', 'rubber', 'pu', 'pu', 'comp', 'regrind']), cust = pick(CUSTOMERS);
  const received = addD(T0, i < 104 ? -168 + Math.floor(i * 1.6) + ri(0, 2) : ri(1, 10));
  const dia = pick([250, 320, 400, 480, 560, 640, 800, 960]), face = pick([1800, 2400, 3200, 4100, 5200, 6300]);
  let cur = addD(received, 1);
  const ops = TYPES[type].route.map(([p, d]) => {
    const ms = MACHINES.filter(m => m.p === p), m = p === 'LT' ? (dia <= 400 ? ms[0] : dia <= 640 ? ms[1] : ms[2]) : pick(ms);
    const o = { p, m: m.id, s: cur, d }; cur = addD(cur, d + (rnd() < .35 ? 1 : 0)); return o; // some steps wait a day in the queue
  });
  const planned = addD(ops.at(-1).s, ops.at(-1).d - 1);
  // About a third slip once: a cause and 1–4 days, from one step onwards.
  let slip = null;
  if (rnd() < .24) { const k = ri(2, ops.length - 2), n = ri(1, 4); slip = { k, n, why: pick(DELAYS) }; ops.slice(k).forEach(o => o.s = addD(o.s, n)); }
  const finish = addD(ops.at(-1).s, ops.at(-1).d - 1);
  WOS.push({
    id: 'WO-' + String(2601 + i), cust: cust.id, type, pos: pick(POSITIONS), dia, face, hard: type === 'regrind' ? null : (type === 'pu' ? ri(20, 40) + ' Shore A' : ri(8, 30) + ' P&J'),
    roll: 'R-' + cust.id.slice(1).padStart(2, '0') + '-' + String(100 + ri(1, 899)), received, planned, finish, ops, slip,
    prio: rnd() < .12, changes: slip ? 1 + (rnd() < .3 ? 1 : 0) : (rnd() < .1 ? 1 : 0),
  });
}
// Delivered two days after packing if packing ended more than 3 days ago; a few left waiting at the gate.
WOS.forEach((w, i) => { if (dTo(w.finish) < -3 && i % 9 !== 4) w.delivered = addD(w.finish, ri(1, 3)); });
// A few rolls are on hold before work starts.
WOS.filter(w => dTo(w.received) > -6 && dTo(w.received) <= 0).slice(0, 2).forEach((w, i) => w.hold = HOLDS[i]);
WOS.filter(w => dTo(w.received) > 0).slice(0, 1).forEach(w => w.hold = HOLDS[2]);

/* Machine issues over the last 5 months. */
const ISSUE_TXT = {
  IN: ['Hardness tester out of calibration'], DS: ['Hoist chain worn'], ST: ['Stripper blade chipped', 'Dust extraction weak'],
  EX: ['Screw barrel temperature drifting', 'Die heater zone 3 failed'], PC: ['Mixing head leaking', 'Dosing pump pressure unstable'],
  AC: ['Door seal leaking steam', 'Pressure sensor fault', 'Safety valve due for test'], LT: ['Tailstock bearing noise', 'Chuck jaw worn', 'Coolant pump failed'],
  GF: ['Spindle vibration high', 'Wheel dresser misaligned', 'Hydraulic oil leak'], DR: ['Drill head overheating'], BA: ['Sensor reading unstable'],
  AS: ['Torque wrench out of calibration'], FI: ['Profile gauge damaged'], PK: ['Strapping machine jammed'],
};
const ISSUES = [];
for (let i = 0; i < 30; i++) {
  const m = pick(MACHINES), txt = pick(ISSUE_TXT[m.p]), rep = addD(T0, i < 26 ? -150 + Math.floor(i * 5.6) + ri(0, 3) : -ri(0, 3));
  const sev = pick(['low', 'low', 'medium', 'medium', 'high']), age = -dTo(rep);
  const st = age > 12 ? 'resolved' : age > 4 ? pick(['resolved', 'progress']) : pick(['open', 'progress', 'open']);
  ISSUES.push({ id: 'MI-' + String(301 + i), m: m.id, t: txt, sev, rep, by: pick(TECHS), st, down: sev === 'high' ? ri(6, 30) : sev === 'medium' ? ri(1, 8) : 0, done: st === 'resolved' ? addD(rep, Math.min(age, ri(0, 5))) : null, note: st === 'resolved' ? pick(['Part replaced', 'Adjusted and tested', 'Recalibrated', 'Cleaned and resealed']) : '' });
}

const CUST = id => CUSTOMERS.find(c => c.id === id);
const MACH = id => MACHINES.find(m => m.id === id);
