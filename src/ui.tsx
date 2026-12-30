import {
  createContext,
  useContext,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import { X, ArrowRight } from "lucide-react";
import {
  money,
  currency,
  type Data,
  type Summary,
  type Tx,
  type Plan,
  type Fund,
} from "./model";
export type Modal = {
  type: string;
  t?: Tx;
  p?: Plan;
  f?: Fund;
  preset?: Partial<Tx>;
};
export const Context = createContext<{
  d: Data;
  a: Summary;
  m: string;
  update: (v: Partial<Data>) => void;
  open: (v: Modal | null) => void;
  go: (s: string) => void;
  notify: (s: string, undo?: () => void) => void;
  select: (m: string) => void;
}>(null!);
export const useApp = () => useContext(Context);
export function Field({
  label,
  value,
  on,
  type = "text",
  required = false,
  min,
  max,
  autoFocus = false,
}: {
  label: string;
  value: string | number;
  on: (s: string) => void;
  type?: string;
  required?: boolean;
  min?: number | string;
  max?: number | string;
  autoFocus?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        autoFocus={autoFocus}
        type={type}
        value={value}
        required={required}
        min={min}
        max={max}
        onChange={(e) => on(e.target.value)}
      />
    </label>
  );
}
export function Amount({
  label,
  value,
  on,
  negative = false,
  positive = false,
  focus = false,
}: {
  label: string;
  value: number;
  on: (v: number) => void;
  negative?: boolean;
  positive?: boolean;
  focus?: boolean;
}) {
  return (
    <label>
      {label} ({currency === "INR" ? "₹" : currency})
      <input
        type="number"
        inputMode="decimal"
        data-focus={focus}
        autoFocus={focus}
        min={negative ? undefined : positive ? 0.01 : 0}
        max={99999999999}
        step=".01"
        placeholder="0"
        required={positive}
        value={value ? value / 100 : ""}
        onChange={(e) =>
          on(
            Math.round(
              Math.max(
                negative ? -99999999999 : 0,
                Math.min(99999999999, +e.target.value),
              ) * 100,
            ),
          )
        }
      />
    </label>
  );
}
export function Pick({
  label,
  value,
  on,
  options,
}: {
  label: string;
  value: string;
  on: (s: string) => void;
  options: (string | string[])[];
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => on(e.target.value)}>
        {options.map((x) => {
          const [v, n] = typeof x === "string" ? [x, x] : x;
          return (
            <option key={v} value={v}>
              {n}
            </option>
          );
        })}
      </select>
    </label>
  );
}
export function Check({
  label,
  value,
  on,
}: {
  label: string;
  value: boolean;
  on: (b: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => on(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Dialog({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { open } = useApp(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLInputElement>("[data-focus=true]")?.focus();
  }, []);
  return (
    <dialog ref={ref} onCancel={() => open(null)}>
      <div className="row mb-5">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={() => open(null)}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Header({
  title,
  to,
  label = "View all",
}: {
  title: string;
  to?: string;
  label?: string;
}) {
  const { go } = useApp();
  return (
    <div className="row mb-4">
      <h2>{title}</h2>
      {to && (
        <button className="link" onClick={() => go(to)}>
          {label}
          <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
export function Line({ label, n }: { label: string; n: number }) {
  return (
    <div className="row py-2">
      <span>{label}</span>
      <b className={n < 0 ? "red" : ""}>{money(n)}</b>
    </div>
  );
}
export const colors = [
  "#049973",
  "#6175ed",
  "#f5ab47",
  "#a078e4",
  "#42b8cd",
  "#e87f87",
];
export function Progress({ value }: { value: number }) {
  return (
    <div className="track">
      <div
        style={{
          width: Math.min(100, value) + "%",
          background: value >= 100 ? "#ee9751" : undefined,
        }}
      />
    </div>
  );
}
export function upsert<T extends { id: string }>(list: T[], v: T) {
  return list.some((x) => x.id === v.id)
    ? list.map((x) => (x.id === v.id ? v : x))
    : [...list, v];
}
