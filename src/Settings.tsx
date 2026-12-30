import {useState} from 'react'
import {Check,Field,useApp} from './ui'
import {wipe,lock} from './store'
import {android} from './platform/device'
import {NativeSettings} from './platform/NativeSettings'
import {schedule} from './platform/reminders'
import {Backups} from './features/Backups'
export function Preferences() {
  const { d, update, open, notify } = useApp(),

    [value, set] = useState("");
  if (d.demo)
    return (
      <section className="card">
        <h2>Temporary demo</h2>
        <p>
          Demo changes disappear on exit. Set up a personal plan to use backups,
          reminders and the PIN.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Exit demo
        </button>
      </section>
    );
  return (
    <div className="stack">
      <section className="card stack">
        <h2>Profile & preferences</h2>
        <button
          className="tint"
          onClick={() => open({ type: "Set up SpendWise" })}
        >
          Edit income, balance & monthly plan
        </button>
        <button onClick={() => update({ dark: !d.dark })}>
          Switch to {d.dark ? "light" : "dark"} mode
        </button>
        <h2>Today preferences</h2>
        <Check
          label="Show monthly mission"
          value={!d.hideMission}
          on={(b) => update({ hideMission: !b })}
        />
        <Check
          label="Show coming up"
          value={!d.hideBills}
          on={(b) => update({ hideBills: !b })}
        />
        <Check
          label="Show recent activity"
          value={!d.hideActivity}
          on={(b) => update({ hideActivity: !b })}
        />
        {!android&&<><Field
          type="time"
          label="Daily logging reminder while the app is open"
          value={d.reminder}
          on={async (reminder) => {
            if (!reminder) return update({ reminder });
            if (
              !("Notification" in window) ||
              !("serviceWorker" in navigator) ||
              (await Notification.requestPermission()) !== "granted"
            )
              return alert("Notifications unavailable or denied.");
            update({ reminder });
          }}
        />
        <p>
          Requires an installed service worker and notification permission.
          Background tabs may pause reminders. Clear the time to disable.
        </p></>}</section>{android&&<NativeSettings/>}<Backups/><section className="card stack"><h2>Privacy</h2>
        <p>
          {android?'Android uses encrypted SQLite with a device-bound key. The optional app PIN is a separate screen gate.':'The PIN hides the screen on reload. Browser storage is not an encrypted vault. Keep a backup in case you forget your PIN.'} SpendWise cannot read or block UPI payments. Never enter banking
          credentials.
        </p>
        <Field
          label="New app PIN (4–12 digits)"
          type="password"
          value={value}
          on={set}
        />
        <div className="row">
          <button
            className="tint"
            disabled={!/^\d{4,12}$/.test(value)}
            onClick={async () => {
              await lock(value);
              set("");
              notify("PIN set for next launch");
            }}
          >
            Set PIN
          </button>
          <button
            onClick={async () => {
              await lock("");
              notify("PIN removed");
            }}
          >
            Remove PIN
          </button>
        </div>
        <button
          className="red"
          onClick={async () => {
            if (
              confirm(
                "Permanently erase all local SpendWise records and PIN?",
              ) &&
              prompt("Type DELETE to erase") === "DELETE"
            ) {
              if(android)await schedule().catch(()=>{});await wipe();
              localStorage.removeItem("reminded");
              location.reload();
            }
          }}
        >
          Delete all data
        </button>
      </section>
    </div>
  );
}
