import { calculate, left, sum, type Data, type Summary } from "../model";
export function scenarios(a: Summary, need = left(-a.buffer)) {
  const rank = ["Low", "Normal", "High"];
  const candidates = a.plans
    .filter((p) => p.cut)
    .sort(
      (x, y) =>
        rank.indexOf(x.priority || "Normal") -
        rank.indexOf(y.priority || "Normal"),
    );
  return ["Comfortable", "Balanced", "Aggressive"].map((name, i) => {
    let gap = need;
    const cuts = candidates
      .map((p) => {
        const reduction =
          i === 2 ? p.cut : Math.min(gap, Math.floor(p.cut * [0.25, 0.65][i]));
        gap = left(gap - reduction);
        return {
          id: p.id,
          name: p.name,
          before: p.amount,
          after: p.amount - reduction,
          reduction,
        };
      })
      .filter((c) => c.reduction);
    return { name, cuts, change: sum(cuts, (c) => c.reduction), gap };
  });
}
export function applyCuts(
  d: Data,
  m: string,
  cuts: ReturnType<typeof scenarios>[number]["cuts"],
) {
  return d.plans.map((p) => {
    const c = cuts.find((c) => c.id === p.id);
    return c && !p.locked
      ? { ...p, overrides: { ...p.overrides, [m]: c.after } }
      : p;
  });
}
export function planning(d: Data, m: string) {
  const a = calculate(d, m);
  const capacity = a.scheduled - a.planned - a.commit;
  return { a, capacity, options: scenarios(a, left(-capacity)) };
}
