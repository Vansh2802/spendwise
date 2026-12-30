import {android,device} from '../platform/device'
import { useState } from "react";
import { useApp, Check } from "../ui";
import { sum, money, calculate, pretty, shift, today, diff } from "../model";
import { pace } from "../engine/coach";
export function Wrapped() {
  const { a, d, m } = useApp(),
    [i, set] = useState(0),
    [include, share] = useState(false);
  const p = pace(a, d),
    prev = shift(m, -1),
    last = d.archives?.[prev] ? calculate(d, prev) : null;
  const groups = new Map<string, { name: string; n: number; amount: number }>();
  for (const t of a.tx.filter((t) => t.kind === "Expense")) {
    const g = groups.get(t.ref) || {
      name: a.plans.find((x) => x.id === t.ref)?.name || "General",
      n: 0,
      amount: 0,
    };
    g.n++;
    g.amount += t.amount;
    groups.set(t.ref, g);
  }
  const list = [...groups.values()],
    big = list.sort((x, y) => y.amount - x.amount)[0],
    often = list.sort((x, y) => y.n - x.n)[0];
  const avoided =
    d.wish?.filter(
      (w) =>
        w.when &&
        w.when >= a.start &&
        w.when < a.end &&
        w.decision === "Skipped",
    ) || [];
  const end = today() < a.end ? today() : a.end,
    start = d.joined && d.joined > a.start ? d.joined : a.start;
  const quiet = Math.max(
    0,
    diff(end, start) -
      new Set(
        p.optional
          .filter(
            (t) => t.kind === "Expense" && t.time < end && t.time >= start,
          )
          .map((t) => t.time.slice(0, 10)),
      ).size,
  );
  const improved = last?.plans
    .map((x) => ({
      name: x.name,
      n: x.spent - (a.plans.find((y) => y.id === x.id)?.spent ?? x.spent),
    }))
    .sort((x, y) => y.n - x.n)[0];
  const cards = [
    [
      "Monthly mission",
      money(a.saved) + " saved",
      a.target
        ? Math.floor((100 * a.total("Savings", "")) / a.target) +
          "% of your monthly cash goal."
        : "Set a target to measure progress.",
    ],
    [
      "Where it went",
      big ? big.name : "No expenses logged",
      often
        ? "Most frequent · " + often.name + " × " + often.n
        : "Your spending story starts with a logged expense.",
    ],
    [
      "Small wins",
      quiet + " quiet days",
      "No optional purchases logged on those days. " +
        avoided.length +
        " purchases skipped, worth " +
        money(sum(avoided, (x) => x.amount)) +
        ".",
    ],
    [
      "Next month",
      improved && improved.n > 0
        ? improved.name + " down " + money(improved.n)
        : "Build on this month",
      p.risk
        ? "Review flexible categories to avoid a repeat of the projected " +
          money(p.risk) +
          " overrun."
        : "Set aside your first savings transfer on payday.",
    ],
  ];
  function exportCard() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const c = canvas.getContext("2d")!;
    c.fillStyle = ["#c9f79b", "#c9b5ff", "#ffd3a1", "#e9e4ff"][i];
    c.fillRect(0, 0, 1080, 1080);
    c.fillStyle = "#161619";
    c.font = "bold 46px sans-serif";
    c.fillText("SpendWise   /   Money Wrapped", 80, 115);
    c.fillText(pretty(m, true), 80, 985);
    c.font = "bold 72px sans-serif";
    c.fillText(cards[i][0], 80, 435, 920);
    c.font = "bold 52px sans-serif";
    c.fillText(
      include
        ? cards[i][1]
        : [
            "My monthly mission",
            "My spending recap",
            quiet + " quiet days",
            "Ready for next month",
          ][i],
      80,
      570,
      920,
    );
    const link = document.createElement("a");
    link.download = "Wrapped-" + m + ".png";
    link.href = canvas.toDataURL();
    link.click();
  }
  return (
    <div className="stack">
      <article
        className="story"
        style={{ background: ["#c9f79b", "#c9b5ff", "#ffd3a1", "#e9e4ff"][i] }}
      >
        <b>
          {pretty(m, true)} · {i + 1}/4 {d.archives?.[m] ? "" : "· so far"}
        </b>
        <h2>{cards[i][0]}</h2>
        <h1>{cards[i][1]}</h1>
        <div>{cards[i][2]}</div>
      </article>
      <div className="row">
        <button disabled={!i} onClick={() => set(i - 1)}>
          Previous
        </button>
        <button className="primary" onClick={() => set((i + 1) % 4)}>
          {i === 3 ? "Replay" : "Next"}
        </button>
      </div>
      <Check
        label="Include private headlines and amounts in image"
        value={include}
        on={share}
      />
      <button className="tint" onClick={exportCard}>
        Download share card
      </button>
    </div>
  );
}
