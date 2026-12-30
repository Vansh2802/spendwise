import {
  ArrowUpRight,
  Plus,
  ShoppingBag,
  Sparkles,
  Target,
  HeartPulse,
  ChevronRight,
  CalendarDays,
  Timer,
} from "lucide-react";
import { money, sign, pretty, type Summary } from "./model";
import { useApp, Header, Progress } from "./ui";
import { pace } from "./engine/coach";
export const choices = (a: Summary) => [
  ["general", "General"],
  ...a.plans.map((p) => [p.id, p.name]),
];
export function Home() {
  const { d, m, a, go, open } = useApp();
  const p = pace(a, d, d.demo ? "2031-01-01" : undefined),
    saved = a.total("Savings", ""),
    pct = d.target ? Math.floor((saved * 100) / d.target) : 0;
  const recent = a.tx.slice().sort((x, y) => y.time.localeCompare(x.time));
  return (
    <div className="stack">
      <div className="row">
        <div>
          <h1>Hey{d.name ? ", " + d.name : " there"}!</h1>
          <p>Small decisions. Big savings.</p>
        </div>
        <small>{pretty(m, true)}</small>
      </div>
      <div className="pair">
        <section className="card health">
          <div className="row">
            <h2>
              <HeartPulse /> Money Health
            </h2>
            {p.score !== null && <b className="score">{p.score}/100</b>}
          </div>
          <h3>
            {p.score === null
              ? "Let’s get a clearer picture."
              : p.score >= 80
                ? "Looking good."
                : "A little planning can help."}
          </h3>
          <p>
            {p.score === null
              ? "To get started, add " +
                [
                  !a.known ? "your balance" : "",
                  !d.target ? "a savings target" : "",
                  !a.plans.length ? "a category" : "",
                  !a.tx.some((t) => t.kind !== "Transfer")
                    ? "a transaction"
                    : "",
                ]
                  .filter(Boolean)
                  .join(", ") +
                "."
              : "Your score reflects confirmed funds, upcoming bills and progress this cycle."}
          </p>
          <details>
            <summary>How it works</summary>
            <p>
              20 points each for covering your plan, keeping optional spending
              on pace, having no overdue bills and staying current on debt. The
              final 20 reflect monthly transfers against the portion of your
              goal due so far.
            </p>
          </details>
        </section>
        <div className="quick">
          <button onClick={() => go("Can I Buy It?")}>
            <ShoppingBag />
            Can I Buy It?
            <ArrowUpRight />
          </button>
          <button onClick={() => open({ type: "Quick Expense" })}>
            <Plus />
            Quick Expense
            <ArrowUpRight />
          </button>
        </div>
      </div>
      <div className="pair">
        {!d.hideMission && (
          <section className="card">
            <Header title="Monthly mission" to="Goals" label="Goals" />
            <h2>
              {d.target
                ? pct + "% of your cash goal"
                : "Choose your savings target"}
            </h2>
            <p>
              {d.target
                ? money(saved) + " of " + money(d.target) + " transferred"
                : "Set a monthly amount that works for you."}
            </p>
            <Progress value={pct} />
            {!d.target && (
              <button
                className="link"
                onClick={() => open({ type: "Set up SpendWise" })}
              >
                Set target <ChevronRight />
              </button>
            )}
          </section>
        )}
        <section className="card">
          <h2>
            <Sparkles /> Today’s insight
          </h2>
          <p>{d.hidden ? "Amounts are hidden." : p.insight}</p>
          <button className="link" onClick={() => go("Money Coach")}>
            Ask Money Coach <ArrowUpRight />
          </button>
        </section>
      </div>
      <div className="pair">
        {!d.hideBills && (
          <section className="card">
            <Header title="Coming up" to="Plan" label="View plan" />
            {p.bills.slice(0, 3).map((x) => (
              <button
                key={x.ref}
                className="row w-full"
                onClick={() =>
                  open({
                    type: "Confirm payment",
                    preset: {
                      amount: x.rem,
                      kind: x.kind,
                      ref: x.ref,
                      name: x.name,
                    },
                  })
                }
              >
                <CalendarDays size={18} />
                {d.hidden ? "Commitment" : x.name}
                <small className="ml-auto">{pretty(x.due)}</small>
                {money(x.rem)}
              </button>
            ))}
            {!p.bills.length && <p>No bills coming up this cycle.</p>}
            <button className="link" onClick={() => go("Think Twice")}>
              <Timer size={18} />
              Think Twice · {d.wish?.filter((w) => !w.decision).length ||
                0}{" "}
              waiting
            </button>
          </section>
        )}
        {!d.hideActivity && (
          <section className="card">
            <Header title="Recent activity" to="Transactions" />
            {!recent.length && <p>Log a payment to start seeing patterns.</p>}
            {recent.slice(0, 3).map((t) => (
              <button
                key={t.id}
                className="row w-full"
                onClick={() => open({ type: "Edit transaction", t })}
              >
                {d.hidden ? t.kind : t.name || t.kind}
                <b>{money(t.amount * (sign(t) || 1))}</b>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
