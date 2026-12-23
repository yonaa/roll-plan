# RollPlan

Clickable demo of a production planner for a roll-cover workshop (paper-machine rolls), in the Time Blocking style: dark and light, teal outline buttons, Libre Franklin.

**Demo data.** Sagara Roll Works, its customers, people, machines, rolls and every number are fictional.

Introduction: https://yonaa.github.io/roll-plan/

Demo: https://yonaa.github.io/roll-plan/demo/

## Pages

| Tab | What it does |
| --- | --- |
| Production plan | Work orders by day (month, 2 weeks, week). Blocks per step, coloured by process group with a key. Done, in progress and delayed steps are marked; a dashed line shows the promised finish. Tap a block to open the work order and move a step (later steps follow, reason logged), or drag it with a mouse and choose Save or Discard. Add process puts an extra step in a work order. The colour key is under Information. |
| Machines | Rolls on each machine per day against its capacity; over-capacity days in red with the count, for example 3 of 2. Machines that are down are listed above the grid. |
| Maintenance | Board with machines across and open issues as cards; View all details opens the full table. Report, start repair, resolve with note and downtime. |
| Finish dates | Promised against forecast finish, date-range filter, ready to ship, mark selected as delivered, copy as CSV. |
| Rolls | Where every roll is now: in the workshop, on hold, ready, arriving, delivered. |
| KPI report | Eight figures computed from the data (lead time, planning accuracy, average delay, plan changes, rolls in the workshop, finished work orders, issues resolved, downtime). Each opens monthly bars and the records behind it. |

Every work order, customer, roll and machine name opens its details. Changes are kept in this browser; "Reset demo data" in the account menu starts over.

## Build and test

```sh
./build.sh        # src/* -> demo/index.html (single file)
node smoke.js     # jsdom smoke test
```

Source: `src/data.js` (seeded fictional data library), `src/app.js`, `src/plan.css`, `src/base.css` (Time Blocking tokens), `src/fonts.css` (embedded fonts).

claude.ai artifact: https://claude.ai/artifact/QYFAsTBxjZbhkYhghaweCs (slug be9efa8d-de07-4081-8e06-9ce4901bc224). Republish demo/index.html there after every push.

## Spacing

Comfort or Compact, in the same menu as the theme. Compact is the default with a mouse on a wide window; touch screens start on Comfort and phones always use it. Test: `node smoke-density.js`.
