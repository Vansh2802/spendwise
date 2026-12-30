export let currency = "INR",
  privateMode = false;
export function display(code = "INR", hidden = false) {
  currency = code;
  privateMode = hidden;
}
export const money = (n: number) =>
  privateMode
    ? "••••"
    : !Number.isFinite(n)
      ? "Unknown"
      : new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
          style: "currency",
          currency,
          minimumFractionDigits: n % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        }).format(n / 100);
export const paise = (s: unknown) => Math.round(Number(s) * 100);
export const uid = () => crypto.randomUUID();
export function iso(d = new Date()) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export const today = () => iso().slice(0, 10);
export const shift = (m: string, i: number) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + i, 1))
    .toISOString()
    .slice(0, 7);
export const date = (m: string, n: number) =>
  m +
  "-" +
  String(
    Math.min(n, new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()),
  ).padStart(2, "0");
export const diff = (a: string, b: string) =>
  (Date.parse(a) - Date.parse(b)) / 86400000;
export const pretty = (s: string, month = false) =>
  new Date(s + (month ? "-01" : "") + "T12:00").toLocaleDateString(
    "en-GB",
    month
      ? { month: "long", year: "numeric" }
      : { day: "numeric", month: "short" },
  );
export const sum = <T>(a: T[], fn: (v: T) => number) =>
  a.reduce((s, x) => s + fn(x), 0);
export type Kind =
  | "Expense"
  | "Income"
  | "Savings"
  | "Investment"
  | "Repayment"
  | "Received"
  | "Borrowed"
  | "Transfer"
  | "Refund";
export type Tx = {
  id: string;
  kind: Kind;
  amount: number;
  ref: string;
  time: string;
  name: string;
  method: string;
  merchant: string;
  notes: string;
  additional?: boolean;
  account?: string;
  destination?: string;
  tags?: string;
  cooldown?: string;
};
export type Plan = {
  id: string;
  name: string;
  amount: number;
  min: number;
  start: string;
  end?: string;
  due: string;
  repeat: boolean;
  fixed: boolean;
  essential: boolean;
  icon?: string;
  color?: string;
  priority?: string;
  roll?: string;
  locked?: boolean;
  arrears?: boolean;
  overrides: Record<string, number>;
  paid: string[];
};
export type Fund = {
  id: string;
  name: string;
  amount: number;
  initial: number;
  interest?: number;
  priority?: string;
  icon?: string;
  monthly: number;
  due: string;
  type: "Goal" | "Debt" | "Receivable";
  start: string;
};
export type Account = {
  id: string;
  name: string;
  amount: number;
  saving: boolean;
};
export type Wish = {
  id: string;
  name: string;
  ref: string;
  amount: number;
  reason: string;
  until: number;
  planned: boolean;
  decision?: string;
  when?: string;
};
export type Snapshot = Pick<
  Data,
  | "income"
  | "plans"
  | "funds"
  | "target"
  | "sip"
  | "payday"
  | "irregular"
  | "sources"
> & { from: string; to: string };
export type Data = {
  hideMission?: boolean;
  hideActivity?: boolean;
  hideBills?: boolean;
  name?: string;
  currency?: string;
  known?: boolean;
  salaryDay?: number;
  included?: boolean;
  irregular?: boolean;
  percent?: number;
  sources?: { name: string; amount: number }[];
  accounts?: Account[];
  hidden?: boolean;
  pace?: string;
  carry?: boolean;
  wish?: Wish[];
  active?: string;
  archives?: Record<string, Snapshot>;
  review?: boolean;
  demo?: boolean;
  joined?: string;
  from?: string;
  arrears?: Record<string, number>;
  income: number;
  opening: number;
  payday: number;
  target: number;
  sip: number;
  start: string;
  setup: boolean;
  plans: Plan[];
  funds: Fund[];
  tx: Tx[];
  templates: Tx[];
  dark: boolean;
  reminder: string;
};
export function seed(): Data {
  const start = "2031-01";
  const list: [string, number, number][] = [
    ["Studio lease",9800,3],["Pet care",1850,5],["Music lessons",2750,7],["Cloud storage",650,9],["Produce",1250,12],["Groceries",5150,10],["Metro",1680,15],["Hobbies",4600,28],["Gym",1350,24],["Art supplies",1120,10],["Book club",850,20],["Concert pass",5700,22],
  ];
  return {
    income: 4650000,
    opening: 4650000,
    payday: 1,
    target: 720000,
    sip: 520000,
    start,
    setup: true,
    demo: true,
    known: true,
    included: true,
    active: start,
    dark: true,
    reminder: "",
    templates: [],
    tx: [],
    plans: list.map(([name, n, d], i) => ({
      id: "p" + i,
      name,
      amount: n * 100,
      min: i === 7 || i === 11 ? 0 : n * 100,
      start,
      due: date(start, d),
      repeat: i !== 11,
      fixed: i < 4 || i === 10,
      essential: i !== 7 && i !== 11,
      paid: [],
      overrides: {},
    })),
    funds: [
      {
        id: "loan",
        type: "Debt",
        name: "Demo lender",
        amount: 964000,
        monthly: 90000,
        initial: 0,
        due: "2031-01-15",
        start,
      },
      {
        id: "refund",
        type: "Receivable",
        name: "Club refund",
        amount: 620000,
        initial: 0,
        monthly: 0,
        due: "2031-01-18",
        start,
      },
    ],
  };
}
export const cycle = (s: string, p: number) =>
  shift(s.slice(0, 7), s.slice(0, 10) < date(s.slice(0, 7), p) ? -1 : 0);
export function dueIn(s: string, m: string, p: number) {
  const d = date(m, +s.slice(8));
  return d < date(m, p) ? date(shift(m, 1), +s.slice(8)) : d;
}
export const sign = (t: Tx) =>
  t.kind === "Transfer"
    ? 0
    : ["Income", "Received", "Borrowed", "Refund"].includes(t.kind)
      ? 1
      : -1;
export function fresh(): Data {
  const start = today().slice(0, 7);
  return {
    start,
    joined: today(),
    known: false,
    active: start,
    setup: false,
    income: 0,
    opening: 0,
    target: 0,
    payday: 1,
    sip: 0,
    dark: true,
    reminder: "",
    tx: [],
    funds: [],
    plans: [],
    templates: [],
  };
}
export const expectedIncome = (d: Data) =>
  d.income + sum(d.sources || [], (x) => x.amount);
export function balances(d: Data, history: Tx[]) {
  const accounts = [
    { id: "main", name: "Everyday", saving: false, amount: d.opening },
    { id: "vault", name: "Savings", saving: true, amount: 0 },
    ...(d.accounts || []).map((x) => ({ ...x })),
  ];
  for (const t of history) {
    const source = accounts.find((x) => x.id === t.account) || accounts[0];
    const dest = accounts.find((x) => x.id === t.destination) || accounts[1];
    if (t.kind === "Transfer" || t.kind === "Savings") {
      source.amount -= t.amount;
      dest.amount += t.amount;
    } else source.amount += sign(t) * t.amount;
  }
  return accounts;
}
export const left = (n: number) => Math.max(0, n);
export function calculate(d: Data, m: string, now = today()) {
  const snapshot = d.archives?.[m];
  if (snapshot) d = { ...d, ...snapshot };
  const start =
      snapshot?.from || (m === d.active && d.from) || date(m, d.payday),
    end = snapshot?.to || date(shift(m, 1), d.payday);
  const days = left(diff(end, now < start ? start : now)),
    length = diff(end, start);
  const history = d.tx.filter((t) => t.time < end),
    tx = history.filter((t) => t.time >= start);
  const total = (kind: Kind, ref?: string, ls = tx) =>
    sum(
      ls.filter((t) => t.kind === kind && (ref === undefined || t.ref === ref)),
      (t) => t.amount,
    );
  const accounts = balances(d, history);
  const cash = sum(
    accounts.filter((x) => !x.saving),
    (x) => x.amount,
  );
  const plans = d.plans
    .filter(
      (p) =>
        p.start <= m && (!p.end || m < p.end) && (p.repeat || p.start === m),
    )
    .map((p) => {
      const amount = p.overrides[m] ?? p.amount,
        spent = total("Expense", p.id) - total("Refund", p.id),
        applied = total(
          "Expense",
          p.id,
          tx.filter((t) => !t.additional),
        ),
        net = left(applied - total("Refund", p.id)),
        paid = p.paid.includes(m) || net >= amount;
      const rem = paid ? 0 : left(amount - net);
      return {
        ...p,
        amount,
        spent,
        paid,
        rem,
        cut:
          p.locked || p.arrears || p.fixed || p.essential
            ? 0
            : Math.min(rem, left(amount - Math.max(net, p.min))),
        due: !p.repeat ? p.due : dueIn(p.due, m, d.payday),
      };
    });
  const funds = d.funds
    .filter((f) => f.start <= m)
    .map((f) => {
      const kind: Kind =
        f.type === "Debt"
          ? "Repayment"
          : f.type === "Goal"
            ? "Savings"
            : "Received";
      const actual = total(kind, f.id),
        progress = f.initial + total(kind, f.id, history),
        remaining = left(f.amount + (f.interest || 0) - progress);
      return {
        ...f,
        kind,
        progress,
        remaining,
        actual,
        rem:
          f.type === "Debt" && f.due >= end
            ? 0
            : Math.min(
                remaining,
                left(f.monthly + (d.arrears?.[f.id] || 0) - actual),
              ),
      };
    });
  const debts = funds.filter((f) => f.type === "Debt"),
    incoming = funds.filter((f) => f.type === "Receivable");
  const debt = sum(debts, (f) => f.remaining),
    expected = sum(
      incoming.filter((f) => f.due < end),
      (f) => f.remaining,
    );
  const expenses = total("Expense") - total("Refund"),
    invested = total("Investment"),
    saved = total("Savings"),
    income =
      total("Income") + (m === d.start && d.included ? expectedIncome(d) : 0);
  const sip = left(
      d.sip -
        total(
          "Investment",
          undefined,
          tx.filter((t) => !t.tags || t.tags === "SIP"),
        ),
    ),
    repay = sum(debts, (f) => f.rem),
    bills = sum(plans, (p) => p.rem);
  const reserve = bills + sip + repay,
    commit =
      left(d.target - total("Savings", "")) +
      sum(
        funds.filter((f) => f.type === "Goal"),
        (f) => f.rem,
      );
  const projected = cash - reserve,
    forecast =
      projected +
      expected +
      left((d.irregular ? 0 : expectedIncome(d)) - income),
    buffer = projected - commit;
  const flex = sum(plans, (p) => p.cut),
    free = d.known === false ? 0 : left(buffer + flex),
    daily = days ? Math.floor(free / days) : 0;
  const planned =
    sum(plans, (p) => p.amount) +
    d.sip +
    sum(debts, (f) =>
      f.due >= end
        ? f.actual
        : Math.min(
            f.remaining + f.actual,
            f.monthly + (d.arrears?.[f.id] || 0),
          ),
    );
  return {
    accounts,
    known: d.known !== false,
    target: d.target,
    scheduled: expectedIncome(d),
    start,
    end,
    days,
    length,
    tx,
    total,
    cash,
    plans,
    funds,
    debts,
    incoming,
    debt,
    expected,
    expenses,
    invested,
    saved,
    income,
    sip,
    repay,
    bills,
    reserve,
    commit,
    projected,
    forecast,
    buffer,
    flex,
    free,
    daily,
    planned,
  };
}
export type Summary = ReturnType<typeof calculate>;
export function assess(a: Summary, ref: string, n: number, planned: boolean) {
  const p = a.plans.find((x) => x.id === ref),
    covered = planned ? Math.min(n, p?.rem || 0) : 0;
  const extra = n - covered,
    buffer = a.buffer - extra,
    other = a.flex - (p?.cut || 0);
  const free = left(buffer + a.flex - Math.min(covered, p?.cut || 0));
  const status =
    !a.known || n > a.cash || buffer + other < 0
      ? 2
      : buffer < 0 || (extra > 0 && planned) || (!!p && n > p.rem)
        ? 1
        : 0;
  return {
    status,
    extra,
    buffer,
    covered,
    free,
    daily: a.days ? Math.floor(free / a.days) : 0,
  };
}
