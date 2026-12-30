import {
  type Summary,
  type Data,
  sum,
  left,
  diff,
  today,
  dueIn,
  money,
} from "../model";
export function pace(a: Summary, d: Data, day = today()) {
  const start =
    d.joined && d.joined > a.start && d.joined < a.end ? d.joined : a.start;
  const length = diff(a.end, start),
    elapsed = Math.min(length, Math.max(1, length - a.days + 1));
  const optional = a.tx.filter(
    (t) =>
      ["Expense", "Refund"].includes(t.kind) &&
      !a.plans.find((p) => p.id === t.ref)?.essential,
  );
  const spent = left(
    sum(optional, (t) => (t.kind === "Refund" ? -1 : 1) * t.amount),
  );
  const limit = left(a.buffer + a.flex + spent),
    avg = spent / elapsed;
  const daily =
    d.carry === false ? Math.min(a.daily, Math.floor(limit / length)) : a.daily;
  const weekly = daily * Math.min(7, a.days);
  const risk = left(Math.round(avg * length - limit));
  const bills = [
    ...a.plans
      .filter((x) => x.fixed || x.essential || !x.repeat)
      .map((p) => ({
        name: p.name,
        due: p.due,
        rem: p.rem,
        ref: p.id,
        kind: "Expense" as const,
      })),
    ...a.debts.map((f) => ({
      name: f.name,
      due: dueIn(f.due, a.start.slice(0, 7), d.payday),
      rem: f.rem,
      ref: f.id,
      kind: "Repayment" as const,
    })),
  ]
    .filter((x) => x.rem)
    .sort((x, y) => x.due.localeCompare(y.due));
  const score =
    !a.known ||
    !a.tx.some((t) => t.kind !== "Transfer") ||
    !a.plans.length ||
    !a.target
      ? null
      : Math.round(
          20 *
            ((a.buffer >= 0 ? 1 : 0) +
              Math.min(
                1,
                ((a.total("Savings", "") / a.target) * length) / elapsed,
              ) +
              (risk === 0 ? 1 : 0) +
              (bills.some((b) => b.kind === "Expense" && b.due < day) ? 0 : 1) +
              (a.debts.some(
                (f) =>
                  f.rem && dueIn(f.due, a.start.slice(0, 7), d.payday) < day,
              )
                ? 0
                : 1)),
        );
  const insight = !a.known
    ? "Add your available cash to estimate a spending limit."
    : a.buffer < 0
      ? "Adjust your plan by " +
        money(-a.buffer) +
        " to protect your commitments."
      : risk
        ? "At this pace you may go over by " +
          money(risk) +
          ". Try staying under " +
          money(daily) +
          " a day."
        : bills[0]
          ? "Keep " + money(bills[0].rem) + " aside for " + bills[0].name + "."
          : "Check a purchase before paying to see how it affects your plans.";
  return {
    daily,
    weekly,
    spent,
    risk,
    limit,
    elapsed,
    length,
    bills,
    score,
    insight,
    optional,
  };
}
