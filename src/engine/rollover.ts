import {
  calculate,
  cycle,
  date,
  shift,
  left,
  today,
  type Data,
  type Plan,
} from "../model";
export function rollover(input: Data, day = today()) {
  if (!input.setup || input.demo) return input;
  let d = input;
  let m = d.active || d.start;
  const current = cycle(day, d.payday);
  while (m < current) {
    const a = calculate(d, m, day),
      next = shift(m, 1);
    const {
      income,
      plans,
      funds,
      target,
      sip,
      payday,
      irregular,
      sources,
      arrears,
    } = d;
    const archived = {
      income,
      plans,
      funds,
      target,
      sip,
      payday,
      irregular,
      sources,
      arrears,
      from: a.start,
      to: a.end,
    };
    const updated: Plan[] = plans.map((p) => {
      const item = a.plans.find((x) => x.id === p.id);
      if (!item || !p.repeat || p.overrides[next] !== undefined) return p;
      const adjustment =
        p.roll === "Unused"
          ? item.rem
          : p.roll === "Overspending"
            ? -left(item.spent - item.amount)
            : 0;
      return adjustment
        ? {
            ...p,
            overrides: {
              ...p.overrides,
              [next]: Math.max(p.min, p.amount + adjustment),
            },
          }
        : p;
    });
    for (const x of a.plans) {
      if (
        !x.rem ||
        x.roll === "Unused" ||
        !(x.fixed || x.arrears || (!x.repeat && x.essential))
      )
        continue;
      const original = plans.find((p) => p.id === x.id)!;
      const id = x.arrears ? x.id : "due-" + x.id + "-" + next;
      if (x.arrears)
        updated.splice(
          updated.findIndex((y) => y.id === x.id),
          1,
        );
      updated.push({
        ...original,
        id,
        name: original.name,
        start: next,
        end: undefined,
        repeat: false,
        amount: x.rem,
        min: Math.min(x.rem, x.min),
        overrides: {},
        due: x.due,
        arrears: true,
        paid: [],
      });
    }
    d = {
      ...d,
      active: next,
      review: true,
      from: a.end,
      plans: updated,
      archives: { ...d.archives, [m]: archived },
      arrears: Object.fromEntries(a.debts.map((f) => [f.id, f.rem])),
    };
    m = next;
  }
  return d;
}
export function setCycle(d: Data, n: number) {
  if (!d.setup) {
    const start = cycle(today(), n);
    return { ...d, payday: n, start, active: start, from: date(start, n) };
  }
  return {
    ...d,
    payday: n,
    from: d.from || date(d.active || d.start, d.payday),
  };
}
