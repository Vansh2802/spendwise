import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { sum, money, shift, calculate, today, pretty } from "./model";
import { colors, useApp, Line, Header } from "./ui";
function Chart({
  title,
  data,
  keys,
}: {
  title: string;
  data: object[];
  keys: string[];
}) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <div style={{ height: 250 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 20 }}>
            <XAxis dataKey="label" fontSize={11} />
            <YAxis
              width={48}
              tickFormatter={(v) => String(v / 100)}
              fontSize={11}
            />
            <Tooltip formatter={(v) => money(Number(v))} />
            <Legend />
            {keys.map((k, i) => (
              <Bar
                isAnimationActive={false}
                key={k}
                dataKey={k}
                fill={colors[i]}
                radius={[4, 4, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
export function Reports() {
  const { a, d, m } = useApp();
  const days = Array.from({ length: a.length }, (_, i) => {
    const day = new Date(Date.parse(a.start) + 86400000 * i)
      .toISOString()
      .slice(0, 10);
    return {
      day,
      label: day.slice(8),
      Expenses: sum(
        a.tx.filter((t) => t.kind === "Expense" && t.time.startsWith(day)),
        (t) => t.amount,
      ),
    };
  });
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => ({
    label: "Week " + (i + 1),
    Expenses: sum(days.slice(i * 7, i * 7 + 7), (x) => x.Expenses),
  }));
  const months = Array.from({ length: 6 }, (_, i) => shift(m, i - 5))
    .filter((x) => x >= d.start)
    .map((x) => {
      const b = calculate(d, x);
      return {
        label: pretty(x, true).slice(0, 3),
        Income: b.income,
        Expenses: b.expenses,
        Savings: sum(
          d.tx.filter((t) => t.kind === "Savings" && t.time < b.end),
          (t) => t.amount,
        ),
        Debt: b.debt,
        Invested: b.invested,
        Repaid: b.total("Repayment"),
      };
    });
  const small = a.tx.filter((t) => t.kind === "Expense" && t.amount <= 10000),
    regular = days.filter(
      (x) => x.day < today() && x.day >= (d.joined || a.start),
    ),
    week = weeks[Math.min(weeks.length - 1, Math.floor(regular.length / 7))];
  const categories = a.plans
    .map((p) => ({ label: p.name, Actual: p.spent, Planned: p.amount }))
    .sort((x, y) => y.Actual - x.Actual);
  const optional = sum(
      a.plans.filter((p) => !p.essential),
      (p) => p.spent,
    ),
    essential = sum(
      a.plans.filter((p) => p.essential),
      (p) => p.spent,
    );
  return (
    <div className="stack">
      <div className="pair">
        <section className="card">
          <Header title="Spending calendar" />
          <div className="calendar">
            {days.map((x) => (
              <button
                className={
                  x.Expenses ? "spent" : x.day < today() ? "clear" : ""
                }
                key={x.day}
                title={money(x.Expenses)}
                onClick={() => alert(pretty(x.day) + " · " + money(x.Expenses))}
              >
                {x.label}
              </button>
            ))}
          </div>
          <p>
            {regular.filter((x) => !x.Expenses).length} completed days without
            logged expenses. Tap a day for details.
          </p>
        </section>
        <section className="card">
          <Header title="Weekly review" to="Money Coach" />
          <Line label={week.label + " spent"} n={week.Expenses} />
          <Line label="Next 7 days allowed" n={a.daily * Math.min(7, a.days)} />
          <Line
            label="UPI expenses"
            n={sum(
              a.tx.filter((t) => t.kind === "Expense" && t.method === "UPI"),
              (t) => t.amount,
            )}
          />
          <Line
            label={small.length + " purchases ≤ " + money(10000)}
            n={sum(small, (t) => t.amount)}
          />
          <p>
            At this pace, small purchases could total{" "}
            {money(
              Math.round(
                (sum(small, (t) => t.amount) * a.length) /
                  Math.min(a.length, regular.length + 1),
              ),
            )}{" "}
            over {a.length} days.
          </p>
        </section>
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Chart
          title="Income vs expenses · up to 6 months"
          data={months}
          keys={["Income", "Expenses"]}
        />
        <Chart
          title="Cumulative savings & outstanding debt"
          data={months}
          keys={["Savings", "Debt", "Repaid", "Invested"]}
        />
        <Chart title="Daily spending" data={days} keys={["Expenses"]} />
        <Chart title="Weekly spending" data={weeks} keys={["Expenses"]} />
      </div>
      <Chart
        title="Budget vs actual"
        data={categories}
        keys={["Planned", "Actual"]}
      />
      <section className="card">
        <Header title="Monthly expense distribution" />
        <Line label="Essential" n={essential} />
        <Line label="Optional • review for possible cuts" n={optional} />
        <Line label="Other" n={a.expenses - essential - optional} />
        {categories
          .filter((x) => x.Actual)
          .map((x) => (
            <Line
              key={x.label}
              label={
                x.label +
                " · " +
                Math.round((x.Actual * 100) / Math.max(1, a.expenses)) +
                "%"
              }
              n={x.Actual}
            />
          ))}
      </section>
    </div>
  );
}
