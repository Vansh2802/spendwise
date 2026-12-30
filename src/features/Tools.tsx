import { useEffect, useState, useMemo } from "react";
import { ArrowRight, Timer, ArrowUpRight, CheckCircle } from "lucide-react";
import {
  money,
  calculate,
  assess,
  pretty,
  sum,
  shift,
  uid,
  left,
  iso,
  today,
  type Wish,
  type Data,
  type Summary,
} from "../model";
import {
  useApp,
  Field,
  Amount,
  Header,
  Line,
  Pick,
  Check,
  upsert,
} from "../ui";
import { choices } from "../Home";
import { pace } from "../engine/coach";
import { scenarios, applyCuts } from "../engine/optimizer";
import { Wrapped } from "./Wrapped";
function Optimize() {
  const { d, m, a, update, notify } = useApp(),
    [n, set] = useState(d.target),
    [index, pick] = useState(1),
    [ignored, exclude] = useState<string[]>([]);
  const gap =
    left(n - a.total("Savings", "")) - left(d.target - a.total("Savings", ""));
  const base = (a.known ? a.buffer : a.scheduled - a.planned - a.commit) - gap;
  const options = scenarios(a, left(-base)),
    o = options[index];
  const active = o.cuts.filter((c) => !ignored.includes(c.id)),
    change = sum(active, (c) => c.reduction);
  return (
    <div className="stack">
      <section className="card stack">
        <Amount
          label="I want to save this month"
          value={n}
          on={(v) => {
            set(v);
            exclude([]);
          }}
        />
        <p>
          {a.known
            ? "Based on confirmed cash after remaining commitments."
            : "Opening balance unknown. Estimate uses planned income less planned costs."}{" "}
          {base >= 0
            ? "The target fits."
            : base + a.flex < 0
              ? "Even maximum cuts leave a gap of " +
                money(-base - a.flex) +
                "."
              : "Free up " + money(-base) + " to reach this target."}
        </p>
        <div className="chips">
          {options.map((s, i) => (
            <button
              key={s.name}
              className={index === i ? "selected" : ""}
              onClick={() => {
                pick(i);
                exclude([]);
              }}
            >
              {s.name} · {money(s.change)}
            </button>
          ))}
        </div>
      </section>
      <section className="card stack">
        <h2>{o.name}</h2>
        <p>
          {
            [
              "Keep most routines. Cut up to 25% of available flexibility.",
              "Trim up to 65% of available flexibility, starting with lower priorities.",
              "Give up all optional room above your minimums.",
            ][index]
          }{" "}
          Locked, fixed and essential amounts stay intact.
        </p>
        {o.cuts.map((c) => (
          <Check
            key={c.id}
            label={
              c.name +
              " · " +
              money(c.before) +
              " → " +
              money(c.after) +
              " (−" +
              money(c.reduction) +
              ")"
            }
            value={!ignored.includes(c.id)}
            on={(on) =>
              exclude(
                on ? ignored.filter((x) => x !== c.id) : [...ignored, c.id],
              )
            }
          />
        ))}
        {!o.cuts.length && <p>No reductions suggested for this scenario.</p>}
        <div>
          <Line label="Original plan" n={a.planned} />
          <Line label="Proposed plan" n={a.planned - change} />
          <Line
            label="Projected cash including savings"
            n={
              (a.known ? a.projected + a.saved : a.scheduled - a.planned) +
              change
            }
          />
          <Line label="After target & goal commitments" n={base + change} />
        </div>
        <button
          className="primary"
          onClick={() => {
            if (
              confirm(
                "Apply the selected allocations this cycle and set this monthly target?",
              )
            ) {
              update({
                plans: applyCuts(d, m, active),
                target: n,
                percent: undefined,
              });
              exclude([]);
              notify("Plan updated");
            }
          }}
        >
          Apply selected changes
        </button>
      </section>
    </div>
  );
}
function Buy() {
  const { d, a, go, open, update } = useApp(),
    [name, title] = useState(""),
    [price, set] = useState(0),
    [ref, choose] = useState("general"),
    [planned, plan] = useState(false),
    [necessary, need] = useState(false),
    [reason, why] = useState(""),
    [duration, hours] = useState("24"),
    [custom, delay] = useState(12);
  const r = assess(a, ref, price, planned),
    p = a.plans.find((x) => x.id === ref);
  const cuts = scenarios(
    { ...a, plans: a.plans.filter((x) => x.id !== ref) },
    left(-r.buffer),
  )[1];
  return (
    <div className="stack">
      <section className="card stack">
        <h2>Financial Time Machine</h2>
        <div className="two">
          <Field label="What are you considering?" value={name} on={title} />
          <Amount label="Price" value={price} on={set} />
        </div>
        <Pick label="Category" options={choices(a)} value={ref} on={choose} />
        <div className="row wrap">
          <Check label="Necessary" value={necessary} on={need} />
          <Check label="Already planned" value={planned} on={plan} />
        </div>
      </section>
      {price > 0 && (
        <>
          {!a.known ? (
            <p>Add your opening cash in You to compare your futures.</p>
          ) : (
            <>
              <h2
                style={{
                  color: ["var(--green)", "var(--muted)", "var(--red)"][
                    r.status
                  ],
                }}
              >
                {
                  [
                    "Within budget",
                    "Adjust another category",
                    "Commitments or savings at risk",
                  ][r.status]
                }
              </h2>
              <div className="pair">
                {[true, false].map((buy) => (
                  <section className="card" key={String(buy)}>
                    <h2>{buy ? "If I buy it" : "If I skip it"}</h2>
                    <Line
                      label="Projected cash incl. transfers"
                      n={a.projected + a.saved - (buy ? r.extra : 0)}
                    />
                    <Line
                      label="After savings target"
                      n={buy ? r.buffer : a.buffer}
                    />
                    <Line
                      label="Category left"
                      n={(p?.rem || 0) - (buy ? r.covered : 0)}
                    />
                    <Line
                      label="Discretionary left"
                      n={buy ? r.free : a.free}
                    />
                    <Line label="Daily allowance" n={buy ? r.daily : a.daily} />
                    <Line
                      label="Remaining commitments"
                      n={a.reserve - (buy ? r.covered : 0)}
                    />
                    <Line
                      label="Cuts needed"
                      n={left(-(buy ? r.buffer : a.buffer))}
                    />
                  </section>
                ))}
              </div>
              <section className="card">
                <p>
                  {money(price)} − {money(r.covered)} already reserved ={" "}
                  {money(r.extra)} additional cost. Skipping keeps the
                  allocation available.{" "}
                  {r.status
                    ? "Wait for next cycle or save " +
                      money(Math.ceil(price / 3)) +
                      " monthly for three months."
                    : "Your plan can cover this purchase."}
                </p>
                {cuts.cuts.map((c) => (
                  <p key={c.id}>
                    Reduce {c.name} by {money(c.reduction)} to {money(c.after)}.
                  </p>
                ))}
                {!!cuts.gap && (
                  <p>These changes still leave {money(cuts.gap)} to cover.</p>
                )}
                <div className="chips">
                  <button onClick={() => go("Optimizer")}>Review cuts</button>
                  <button onClick={() => go("Goals")}>Save gradually</button>
                </div>
              </section>
            </>
          )}
          <button
            className="primary"
            onClick={() =>
              open({
                type: "Confirm purchase",
                preset: { name, amount: price, ref, additional: !planned },
              })
            }
          >
            Record purchase
          </button>
          {!necessary && (
            <section className="card stack">
              <h2>
                <Timer />
                Think Twice
              </h2>
              <Field label="Why do you want it?" value={reason} on={why} />
              <Pick
                label="Waiting period"
                value={duration}
                on={hours}
                options={["1", "24", "48", "168", "custom"].map((x) => [
                  x,
                  x === "custom"
                    ? "Custom"
                    : x === "168"
                      ? "7 days"
                      : x + " hr",
                ])}
              />
              {duration === "custom" && (
                <Field
                  type="number"
                  min={1}
                  label="Hours"
                  value={custom}
                  on={(s) => delay(+s)}
                />
              )}
              <button
                className="tint"
                onClick={() => {
                  const h = duration === "custom" ? custom : +duration;
                  if (!name.trim() || h <= 0 || h > 87600)
                    return alert(
                      "Add a purchase name and a positive waiting time of up to 10 years.",
                    );
                  update({
                    wish: [
                      ...(d.wish || []),
                      {
                        id: uid(),
                        name,
                        amount: price,
                        ref,
                        reason,
                        planned,
                        until: Date.now() + h * 3600000,
                      },
                    ],
                  });
                  go("Think Twice");
                }}
              >
                Add to cooldown
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
function Cooldown() {
  const { a, d, update, open, go } = useApp(),
    [now, tick] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);
  const list = d.wish || [];
  const skipped = list.filter(
    (w) => w.decision === "Skipped" && w.when! >= a.start && w.when! < a.end,
  );
  function patch(w: Wish) {
    update({ wish: upsert(list, w) });
  }
  return (
    <div className="stack">
      <section className="card">
        <Line
          label={skipped.length + " skips this cycle · avoided spending"}
          n={sum(skipped, (w) => w.amount)}
        />
        <p>Avoided purchases don’t count as savings transfers.</p>
        <button className="link" onClick={() => go("Can I Buy It?")}>
          Consider a purchase <ArrowUpRight />
        </button>
      </section>
      {list.map((w) => (
        <section className="card" key={w.id}>
          <Line label={w.name} n={w.amount} />
          <p>{w.reason}</p>
          {w.decision ? (
            <b>
              {w.decision} · {w.when?.slice(0, 10)}
            </b>
          ) : (
            <>
              <h2>
                {now >= w.until
                  ? "Do you still want it?"
                  : Math.ceil((w.until - now) / 60000) + " minutes left"}
              </h2>
              <p>
                Review {new Date(w.until).toLocaleString()} · Additional cost{" "}
                {money(assess(a, w.ref, w.amount, w.planned).extra)}
              </p>
              <div className="chips">
                <button
                  onClick={() =>
                    open({
                      type: "Confirm purchase",
                      preset: {
                        name: w.name,
                        amount: w.amount,
                        ref: a.plans.some((x) => x.id === w.ref)
                          ? w.ref
                          : "general",
                        additional: !w.planned,
                        cooldown: w.id,
                      },
                    })
                  }
                >
                  Buy
                </button>
                <button
                  onClick={() =>
                    patch({
                      ...w,
                      decision: "Skipped",
                      when: d.demo ? a.start + "T12:00" : iso(),
                    })
                  }
                >
                  Skip
                </button>
                <button
                  onClick={() =>
                    patch({
                      ...w,
                      until: Math.max(Date.now(), w.until) + 86400000,
                    })
                  }
                >
                  Postpone 24h
                </button>
              </div>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
function Coach() {
  const { d, a, m, update, go } = useApp(),
    p = pace(a, d, d.demo ? "2031-01-01" : undefined),
    [q, ask] = useState(0);
  const plan = a.plans
      .filter((x) => x.amount)
      .sort((x, y) => y.spent / y.amount - x.spent / x.amount)[0],
    cut = scenarios(a, a.flex)[1].cuts[0];
  const qa = [
    [
      "Am I on track this month?",
      p.insight +
        " Confirmed cash " +
        money(a.cash) +
        " − commitments " +
        money(a.reserve) +
        " − savings due " +
        money(a.commit) +
        " = " +
        money(a.buffer) +
        ".",
      "Plan",
    ],
    [
      "Where can I save more?",
      cut
        ? "Trim " +
          cut.name +
          " from " +
          money(cut.before) +
          " to " +
          money(cut.after) +
          " to free " +
          money(cut.reduction) +
          "."
        : "No flexible cuts above your minimums. Review allocations before changing your target.",
      "Optimizer",
    ],
    [
      "Which category needs attention?",
      plan
        ? plan.name +
          " has used " +
          money(plan.spent) +
          " of " +
          money(plan.amount) +
          ". Keep further planned spending within " +
          money(plan.rem) +
          "."
        : "Add a plan to compare category usage.",
      "Plan",
    ],
    [
      "Can I increase my savings goal?",
      a.buffer > 0
        ? "Your unallocated buffer supports up to " +
          money(a.buffer) +
          " more, leaving no spare cash."
        : "Cover the current gap of " +
          money(-a.buffer) +
          " before increasing your target.",
      "Optimizer",
    ],
    [
      "How much can I safely spend this week?",
      money(p.daily) +
        " per day × " +
        Math.min(a.days, 7) +
        " days = " +
        money(p.weekly) +
        ". This protects remaining commitments.",
      "Plan",
    ],
    [
      "Can I afford this?",
      "Compare the purchase with " +
        money(a.free) +
        " remaining flexible funds and any reserved category budget.",
      "Can I Buy It?",
    ],
  ];
  const last = d.archives?.[shift(m, -1)]
    ? calculate(d, shift(m, -1))
    : undefined;
  return (
    <div className="stack">
      <section className="card stack">
        <h2>Spending pace</h2>
        <Pick
          label="Control period"
          value={d.pace || "Daily"}
          options={["Daily", "Weekly", "Monthly"]}
          on={(pace) => update({ pace })}
        />
        {a.known ? (
          <>
            <h3>
              {money(
                d.pace === "Monthly"
                  ? a.free
                  : d.pace === "Weekly"
                    ? p.weekly
                    : p.daily,
              )}{" "}
              available
            </h3>
            <p>
              {p.risk
                ? "At this pace you may exceed the plan by " + money(p.risk)
                : "Within the current pace"}{" "}
              · {money(p.spent)} optional spending ÷ {p.elapsed} elapsed days ×{" "}
              {p.length} tracked days against {money(p.limit)}. Fixed bills are
              reserved separately.
            </p>
            <Line label="Suggested daily" n={p.daily} />
            <Line label="Suggested weekly" n={p.weekly} />
            <Line label="Remaining flexible" n={a.free} />
          </>
        ) : (
          <p>Enter opening cash to see allowances.</p>
        )}
        <Check
          label="Spread unused allowance over remaining days"
          value={d.carry !== false}
          on={(carry) => update({ carry })}
        />
        {last && (
          <Line
            label="Expense change since last month"
            n={a.expenses - last.expenses}
          />
        )}
      </section>
      <section className="card stack">
        <Header title="Private Money Coach" />
        <p>Local rules use your recorded figures.</p>
        <div className="chips">
          {qa.map(([s], i) => (
            <button
              key={s}
              className={i === q ? "selected" : ""}
              onClick={() => ask(i)}
            >
              {s}
            </button>
          ))}
        </div>
        <p>
          {!a.known
            ? "Confirm opening cash to calculate personal recommendations."
            : qa[q][1]}
        </p>
        <button className="tint" onClick={() => go(qa[q][2])}>
          {qa[q][2]} <ArrowRight />
        </button>
      </section>
    </div>
  );
}
function Accounts() {
  const { a, d, update, open } = useApp(),
    [name, title] = useState(""),
    [amount, set] = useState(0),
    [saving, toggle] = useState(false);
  return (
    <section className="card stack">
      {a.accounts.map((x) => (
        <Line
          key={x.id}
          label={x.name + (x.saving ? " · saved" : " · spending")}
          n={x.id === "main" && !a.known ? NaN : x.amount}
        />
      ))}
      <button
        className="primary"
        onClick={() => open({ type: "Transfer", preset: { kind: "Transfer" } })}
      >
        Internal transfer
      </button>
      <h2>Add account</h2>
      <Field label="Account nickname" value={name} on={title} />
      <Amount negative label="Opening balance" value={amount} on={set} />
      <Check label="Savings account" value={saving} on={toggle} />
      <button
        className="tint"
        disabled={!name.trim()}
        onClick={() => {
          update({
            accounts: [
              ...(d.accounts || []),
              { id: uid(), name, amount, saving },
            ],
          });
          title("");
          set(0);
        }}
      >
        Add account
      </button>
    </section>
  );
}
export default function Tools({ page }: { page: string }) {
  const { d, select, go } = useApp();
  switch (page) {
    case "Can I Buy It?":
      return <Buy />;
    case "Optimizer":
      return <Optimize />;
    case "Money Coach":
      return <Coach />;
    case "Think Twice":
      return <Cooldown />;
    case "Accounts":
      return <Accounts />;
    case "Money Wrapped":
      return <Wrapped />;
    default:
      return (
        <div className="stack">
          {Object.keys(d.archives || {}).length === 0 && (
            <p>Monthly recaps will appear after your first cycle.</p>
          )}
          {Object.keys(d.archives || {})
            .reverse()
            .map((m) => {
              const a = calculate(d, m);
              return (
                <section className="card" key={m}>
                  <h2>{pretty(m, true)}</h2>
                  <Line label="Expenses" n={a.expenses} />
                  <Line label="Savings" n={a.saved} />
                  <div className="chips">
                    {["Plan", "Money Wrapped", "Reports"].map((s) => (
                      <button
                        key={s}
                        onClick={() => {
                          select(m);
                          go(s);
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
        </div>
      );
  }
}
