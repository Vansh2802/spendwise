import { it, expect } from "vitest";
import { calculate, seed, cycle, assess, type Tx } from "../src/model.ts";
const m = "2031-01";
function record(kind: Tx["kind"], amount: number, ref = ""): Tx {
  return {
    kind,
    amount,
    ref,
    time: m + "-05T14:00",
    id: kind,
    method: "UPI",
    name: "",
    merchant: "",
    notes: "",
  };
}
it("reconciles the January budget and isolates conditional cash", () => {
  const d = seed(),
    a = calculate(d, m, m + "-01");
  expect(a.planned - 570000).toBe(3715000);
  expect(a.projected + 570000).toBe(935000);
  expect(a.buffer + 570000).toBe(215000);
  expect(a.buffer).toBe(-355000);
  expect(a.forecast).toBe(985000);
  expect(a.daily).toBe(Math.floor(675000 / 31));
  d.tx = [record("Received", 620000, "refund")];
  const b = calculate(d, m);
  expect(b.buffer).toBe(265000);
  expect(b.expected).toBe(0);
  expect(b.forecast).toBe(a.forecast);
});
it("reduces reserved payments exactly once", () => {
  const d = seed(),
    a = calculate(d, m);
  d.tx = [
    record("Repayment", 90000, "loan"),
    record("Investment", 520000),
    record("Savings", 720000),
    record("Expense", 980000, "p0"),
  ];
  const b = calculate(d, m);
  expect(b.buffer).toBe(a.buffer);
  expect(b.debt).toBe(874000);
  expect(b.cash).toBe(2340000);
  expect(b.repay + b.commit + b.sip).toBe(0);
});
it("carries cash, resets recurring plans and drops one-time expenses", () => {
  const d = seed();
  d.tx = [record("Expense", 3000, "p7")];
  const b = calculate(d, "2031-02");
  expect(b.cash).toBe(4647000);
  expect(b.planned).toBe(3715000);
  expect(b.expenses).toBe(0);
  expect(b.income).toBe(0);
  expect(cycle("2031-02-28", 31)).toBe("2031-02");
});
it("supports zero days and negative cash", () => {
  const d = seed();
  d.opening = -12;
  const a = calculate(d, m, "2031-03-01");
  expect(a.days).toBe(0);
  expect(a.daily).toBe(0);
  expect(a.cash).toBe(-12);
});
it("counts covered purchases once and protects minimums", () => {
  const d = seed();
  d.tx = [record("Received", 620000, "refund")];
  const a = calculate(d, m);
  expect(assess(a, "p0", 980000, true).buffer).toBe(a.buffer);
  expect(assess(a, "p0", 980000, true).status).toBe(0);
  expect(assess(a, "", 322500, false).status).toBe(1);
  expect(assess(a, "", 1600000, false).status).toBe(2);
  d.plans[7].min = 180000;
  expect(calculate(d, m).flex).toBe(850000);
});

it("keeps unexpected extras separate from money reserved for a bill", () => {
  const d = seed(),
    a = calculate(d, m);
  const quote = assess(a, "p0", 25000, false);
  d.tx.push({ ...record("Expense", 25000, "p0"), additional: true });
  const b = calculate(d, m);
  expect(b.buffer).toBe(quote.buffer);
  expect(b.bills).toBe(a.bills);
  expect(b.expenses).toBe(25000);
});
it("uses the payday boundary and clamps short months", () => {
  const d = seed();
  d.payday = 31;
  d.tx.push({ ...record("Income", 4650000), time: "2031-02-28T00:00" });
  expect(calculate(d, m, "2031-02-27").days).toBe(1);
  expect(calculate(d, m).cash).toBe(4650000);
  expect(calculate(d, "2031-02").cash).toBe(9300000);
});
it("borrowing never replaces salary and goal transfers release only their own commitment", () => {
  const d = seed();
  d.funds.push({
    id: "goal",
    start: m,
    type: "Goal",
    name: "Travel",
    monthly: 22500,
    amount: 100000,
    initial: 0,
    due: "2031-05-01",
  });
  const a = calculate(d, m);
  d.tx.push(record("Savings", 22500, "goal"), record("Borrowed", 12345));
  const b = calculate(d, m);
  expect(b.income).toBe(a.income);
  expect(b.commit).toBe(720000);
  expect(b.buffer).toBe(a.buffer + 12345);
});
import { rollover } from "../src/engine/rollover";
import { applyCuts, scenarios } from "../src/engine/optimizer";
import { pace } from "../src/engine/coach";
import { fresh, balances } from "../src/model";
it("never starts with a salary or allocations", () => {
  const d = fresh(),
    a = calculate(d, d.start);
  expect(a.known).toBe(false);
  expect(a.cash + a.planned + a.income).toBe(0);
  expect(pace(a, d).score).toBeNull();
});
it("keeps scheduled and irregular income separate from cash", () => {
  const d = seed();
  d.included = false;
  d.sources = [{ name: "Part-time", amount: 30000 }];
  const a = calculate(d, m);
  expect(a.income).toBe(0);
  expect(a.forecast - a.projected).toBe(5300000);
  d.irregular = true;
  expect(calculate(d, m).forecast - a.projected).toBe(620000);
});
it("receives one payment, buys one pass, and does not repeat either", () => {
  const d = seed();
  d.demo = false;
  d.tx = [
    record("Expense", 570000, "p11"),
    record("Received", 620000, "refund"),
  ];
  const next = rollover(d, "2031-02-01"),
    a = calculate(next, "2031-02");
  expect(a.cash).toBe(4700000);
  expect(a.expected).toBe(0);
  expect(a.plans.some((p) => p.name === "Concert pass")).toBe(false);
  expect(a.income + a.expenses).toBe(0);
  expect(calculate(next, m).expenses).toBe(570000);
});
it("resets optional one-time plans and carries unpaid obligations just once", () => {
  const d = seed();
  d.demo = false;
  const next = rollover(d, "2031-02-01"),
    a = calculate(next, "2031-02");
  expect(a.plans.some((p) => p.name === "Concert pass")).toBe(false);
  expect(a.plans.filter((p) => p.name === "Studio lease")).toHaveLength(2);
  expect(a.repay).toBe(180000);
  expect(a.expected).toBe(620000);
  expect(rollover(next, "2031-02-12")).toBe(next);
});
it("processes missed cycles across a leap year and keeps archived budgets", () => {
  const d = seed();
  d.demo = false;
  const next = rollover(d, "2032-03-02");
  expect(Object.keys(next.archives!)).toHaveLength(14);
  expect(calculate(next, "2032-02").length).toBe(29);
  next.target = 0;
  expect(calculate(next, m).target).toBe(720000);
  expect(rollover(next, "2032-03-03")).toBe(next);
});
it("rolls unused and overspent variable allocations as configured", () => {
  const d = seed();
  d.demo = false;
  d.plans[7].roll = "Unused";
  d.tx = [record("Expense", 22500, "p7")];
  expect(
    calculate(rollover(d, "2031-02-01"), "2031-02").plans.find(
      (p) => p.id === "p7",
    )!.amount,
  ).toBe(897500);
  d.plans[7].roll = "Overspending";
  d.tx[0].amount = 510000;
  expect(
    calculate(rollover(d, "2031-02-01"), "2031-02").plans.find(
      (p) => p.id === "p7",
    )!.amount,
  ).toBe(410000);
});
it("allows partial repayments and leaves a final balance after ten partial payments", () => {
  const d = seed();
  d.tx = Array.from({ length: 10 }, (_, i) => ({
    ...record("Repayment", 90000, "loan"),
    id: String(i),
    time: "2031-" + String(i + 1).padStart(2, "0") + "-05T14:00",
  }));
  expect(calculate(d, "2031-10").debt).toBe(64000);
  expect(calculate(d, "2031-11").repay).toBe(64000);
});
it("internal transfers and refunds are not income", () => {
  const d = seed();
  d.accounts = [{ id: "bank", name: "Bank", amount: 0, saving: false }];
  d.tx = [
    { ...record("Transfer", 30000), destination: "bank" },
    record("Expense", 10000, "p7"),
    record("Refund", 5000, "p7"),
  ];
  const a = calculate(d, m);
  expect(a.cash).toBe(4645000);
  expect(a.accounts[2].amount).toBe(30000);
  expect(a.income).toBe(4650000);
  expect(a.expenses).toBe(5000);
  expect(a.buffer).toBe(-355000);
  expect(d.accounts[0].amount).toBe(0);
});
it("optimizer previews are immutable and honour locks, minimums and priorities", () => {
  const d = seed();
  d.plans[11].locked = true;
  d.plans[7].min = 50000;
  const a = calculate(d, m),
    options = scenarios(a);
  expect(options.map((x) => x.change)).toEqual([102500, 266500, 410000]);
  expect(options[2].gap).toBe(0);
  expect(applyCuts(d, m, options[2].cuts)[7].overrides[m]).toBe(50000);
  expect(d.plans[7].overrides[m]).toBeUndefined();
  d.plans[11].locked = false;
  d.plans[11].priority = "Low";
  expect(scenarios(calculate(d, m))[0].cuts[0].id).toBe("p11");
});
it("does not extrapolate rent as optional daily spending", () => {
  const d = seed();
  d.tx = [record("Expense", 980000, "p0")];
  const a = calculate(d, m, "2031-01-06"),
    p = pace(a, d, "2031-01-06");
  expect(p.spent).toBe(0);
  expect(p.risk).toBe(0);
  expect(p.elapsed).toBe(6);
});
import { backup } from "../src/engine/validation";
it("rejects invalid, duplicate and fractional records before restore", () => {
  const d = fresh();
  d.tx = [record("Expense", 125)];
  expect(backup.safeParse(d).success).toBe(true);
  expect(backup.safeParse({ ...d, tx: [...d.tx, ...d.tx] }).success).toBe(
    false,
  );
  expect(backup.safeParse({ ...d, opening: 1.25 }).success).toBe(false);
  expect(backup.safeParse({ ...d, payday: 0 }).success).toBe(false);
});
it("keeps deposits outside the SIP reservation and savings outside spending", () => {
  const d = seed();
  d.tx = [
    { ...record("Investment", 10000), tags: "Fixed deposit" },
    record("Savings", 5000),
    { ...record("Transfer", 10000), destination: "vault" },
  ];
  const a = calculate(d, m);
  expect(a.sip).toBe(520000);
  expect(a.saved).toBe(5000);
  expect(a.expenses).toBe(0);
  expect(a.cash).toBe(4625000);
  expect(a.accounts[1].amount).toBe(15000);
});

import {makeSchedule} from '../src/platform/reminders'
import {decodeBackup} from '../src/platform/backup'
import {encrypt} from '../src/store'
it('round trips a protected backup and rejects tampering and incorrect passwords',async()=>{
 const data=seed();data.demo=false
 const password=crypto.randomUUID()
 const raw=await encrypt(JSON.stringify(data),password)
 expect(raw.includes(password)).toBe(false)
 expect((await decodeBackup(raw,password)).income).toBe(data.income)
 await expect(decodeBackup(raw,crypto.randomUUID())).rejects.toThrow()
 const changed=JSON.parse(raw);changed.data[1]^=1
 await expect(decodeBackup(JSON.stringify(changed),password)).rejects.toThrow()
 await expect(decodeBackup(JSON.stringify({v:999}),password)).rejects.toThrow()
})
it('schedules only selected reminders with no private payloads',()=>{
 const d=seed()
 const now=new Date(2031,0,1)
 expect(makeSchedule(d,{time:'17:30',enabled:[]},now)).toHaveLength(0)
 const list=makeSchedule(d,{time:'17:30',enabled:['daily','debt','backup','bills','reset','incoming','sip']},now)
 expect(list.length).toBeGreaterThan(8)
 expect(new Set(list.map(x=>x.id)).size).toBe(list.length)
 expect(list.every(x=>!x.isExactNotification&&!/\d|₹|Demo|lease|Pet care/.test(x.body))).toBe(true)
})
