import { useState, useEffect, useMemo } from "react";
import { Icon } from "@iconify/react";
import {
  fetchMyDutySchedule,
  MyDutyDaySchedule,
} from "../../lib/myDutyApi";

// Integrated verbatim from the standalone Duty-Times app
// (`my-duty/src/components/MainPage.jsx`): same layout, cards, colors,
// Bengali labels, day rail, live clock and fallback routine. Only the
// data source changed (`/data.json` → admin-only API) and the ambient
// layer fills the dashboard pane instead of the whole viewport.
const WEEK_ORDER = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const FALLBACK_DATA: MyDutyDaySchedule[] = [
  {
    _id: "sun",
    day: "Sunday",
    sessions: [{ name: "Morning" }, { name: "Afternoon" }],
    groupMonitoring: "04:00 PM – 05:00 PM",
    doubleSession: false,
  },
  {
    _id: "mon",
    day: "Monday",
    sessions: [{ name: "Morning" }],
    groupMonitoring: "10:00 AM – 11:00 AM",
    doubleSession: false,
  },
  {
    _id: "tue",
    day: "Tuesday",
    sessions: [{ name: "Morning" }, { name: "Afternoon" }],
    groupMonitoring: "05:00 PM – 06:30 PM",
    doubleSession: true,
  },
  {
    _id: "wed",
    day: "Wednesday",
    sessions: [{ name: "Afternoon" }],
    groupMonitoring: "03:00 PM – 04:00 PM",
    doubleSession: false,
  },
  {
    _id: "thu",
    day: "Thursday",
    sessions: [{ name: "Morning" }, { name: "Afternoon" }],
    groupMonitoring: "05:00 PM – 06:30 PM",
    doubleSession: true,
  },
  {
    _id: "fri",
    day: "Friday",
    sessions: [],
    groupMonitoring: "No class",
    doubleSession: false,
  },
  {
    _id: "sat",
    day: "Saturday",
    sessions: [{ name: "Morning" }],
    groupMonitoring: "09:00 AM – 10:00 AM",
    doubleSession: false,
  },
];

function SessionIcon({ name }: { name: string }) {
  if (name === "Morning")
    return (
      <Icon
        icon="lucide:sun"
        width={15}
        height={15}
        className="ct-icon ct-icon-morning"
      />
    );
  if (name === "Afternoon")
    return (
      <Icon
        icon="lucide:moon"
        width={15}
        height={15}
        className="ct-icon ct-icon-afternoon"
      />
    );
  return (
    <Icon
      icon="lucide:clock"
      width={15}
      height={15}
      className="ct-icon ct-icon-other"
    />
  );
}

export default function MainPage() {
  const [data, setData] = useState<MyDutyDaySchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    fetchMyDutySchedule()
      .then((json) => {
        setData(json && json.length ? json : FALLBACK_DATA);
        setLoading(false);
      })
      .catch(() => {
        setError(null);
        setData(FALLBACK_DATA);
        setLoading(false);
      });
  }, []);

  const todayName = now.toLocaleDateString("en-US", { weekday: "long" });

  const byDay = useMemo(() => {
    const map: Record<string, MyDutyDaySchedule> = {};
    data.forEach((item) => {
      map[item.day] = item;
    });
    return map;
  }, [data]);

  useEffect(() => {
    if (!selectedDay && data.length) {
      setSelectedDay(byDay[todayName] ? todayName : data[0].day);
    }
  }, [data, todayName, selectedDay, byDay]);

  const featured = byDay[selectedDay || ""] || byDay[todayName] || data[0];
  const todayIndex = WEEK_ORDER.indexOf(todayName);

  if (loading) {
    return (
      <div className="ct-state-screen">
        <style>{CSS}</style>
        <div className="ct-ambient" aria-hidden="true" />
        <div className="ct-state-text">সময় গোনা হচ্ছে…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ct-state-screen">
        <style>{CSS}</style>
        <div className="ct-ambient" aria-hidden="true" />
        <div className="ct-state-text ct-state-error">
          রুটিন লোড করা যায়নি — {error}
        </div>
      </div>
    );
  }

  return (
    <div className="ct-root">
      <style>{CSS}</style>
      <div className="ct-ambient" aria-hidden="true" />

      <div className="ct-container">
        <div className="ct-header">
          <div className="ct-eyebrow">
            <Icon icon="lucide:calendar-days" width={14} height={14} />
            <span>সাপ্তাহিক রুটিন</span>
          </div>
          <div className="ct-clock">
            {now.toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </div>
        </div>

        {featured && (
          <div className="ct-card" key={featured._id || featured.day}>
            <div className="ct-ribbon" aria-hidden="true">
              {String(WEEK_ORDER.indexOf(featured.day) + 1).padStart(2, "0")}
            </div>

            <div className="ct-card-top">
              <h1 className="ct-card-day">{featured.day}</h1>
              {featured.day === todayName && (
                <span className="ct-badge-today">আজ</span>
              )}
            </div>

            {featured.sessions && featured.sessions.length > 0 ? (
              <div className="ct-sessions">
                {featured.sessions.map((s, i) => (
                  <div className="ct-session" key={i}>
                    <SessionIcon name={s.name} />
                    <span>{s.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="ct-sessions ct-sessions-empty">ক্লাস নেই</div>
            )}

            <div className="ct-monitoring">
              <Icon
                icon="lucide:clock"
                width={14}
                height={14}
                className="ct-icon-mono"
              />
              <span className="ct-monitoring-time">
                {featured.groupMonitoring}
              </span>
            </div>

            {featured.doubleSession && (
              <div className="ct-double">
                <Icon icon="lucide:zap" width={13} height={13} />
                <span>Double Session</span>
              </div>
            )}
          </div>
        )}

        <div className="ct-rail-wrap">
          <div className="ct-rail" role="tablist" aria-label="সপ্তাহের দিন">
            <div className="ct-rail-line" />
            {WEEK_ORDER.map((day, idx) => {
              const item = byDay[day];
              if (!item) return null;
              const isToday = day === todayName;
              const isSelected = day === selectedDay;
              const isPast = todayIndex >= 0 && idx < todayIndex;
              return (
                <button
                  key={day}
                  role="tab"
                  aria-selected={isSelected}
                  className={`ct-node${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}${isPast ? " is-past" : ""}`}
                  onClick={() => setSelectedDay(day)}
                >
                  <span className="ct-node-dot" />
                  <span className="ct-node-label">{day.slice(0, 3)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const CSS = `

@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');

.ct-root, .ct-state-screen {
  --ink: #0a0a0a;
  --ink-2: #141414;
  --ink-3: #1f1f1f;
  --gold: #fafafa;
  --gold-deep: #d4d4d4;
  --gold-soft: rgba(217,164,65,0.16);
  --teal: #a3a3a3;
  --parchment: #f5f5f5;
  --muted: #8a8a8a;
  --font-display: 'Fraunces', serif;
  --font-body: 'Inter', -apple-system, sans-serif;
  --font-mono: 'IBM Plex Mono', monospace;

  position: relative;
  min-height: 100%;
  background: var(--ink);
  color: var(--parchment);
  font-family: var(--font-body);
  overflow-x: hidden;
}

.ct-state-screen {
  display: flex;
  align-items: center;
  justify-content: center;
}

.ct-state-text {
  position: relative;
  z-index: 1;
  font-family: var(--font-mono);
  font-size: 0.9rem;
  letter-spacing: 0.04em;
  color: var(--gold);
}

.ct-state-error {
  color: #e5e5e5;
}

.ct-ambient {
  position: absolute;
  inset: 0;
  z-index: 0;
  background:
    radial-gradient(ellipse 800px 500px at 12% -10%, rgba(217,164,65,0.14), transparent 60%),
    radial-gradient(ellipse 700px 600px at 108% 8%, rgba(91,140,137,0.16), transparent 55%),
    radial-gradient(ellipse 900px 700px at 50% 115%, rgba(217,164,65,0.07), transparent 60%),
    repeating-radial-gradient(circle at 100% 0%, transparent 0 58px, rgba(244,239,230,0.025) 58px 59px, transparent 59px 128px),
    var(--ink);
  animation: ct-drift 24s ease-in-out infinite alternate;
}

@keyframes ct-drift {
  0% { background-position: 0 0, 0 0, 0 0, 0 0, 0 0; }
  100% { background-position: 2% 1%, -2% -1%, 0 -1%, 0 0, 0 0; }
}

.ct-container {
  position: relative;
  z-index: 1;
  max-width: 720px;
  margin: 0 auto;
  padding: 3.5rem 1.5rem 4rem;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ct-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2.5rem;
}

.ct-eyebrow {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--gold);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  font-weight: 500;
}

.ct-clock {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--muted);
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.ct-card {
  position: relative;
  width: 100%;
  max-width: 420px;
  background: linear-gradient(160deg, var(--ink-3) 0%, var(--ink-2) 100%);
  border: 1px solid rgba(217,164,65,0.18);
  border-radius: 18px;
  padding: 2.4rem 2rem 1.9rem;
  box-shadow: 0 24px 60px -20px rgba(0,0,0,0.55);
  animation: ct-card-in 320ms ease;
}

@keyframes ct-card-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

.ct-ribbon {
  position: absolute;
  top: -3px;
  left: 30px;
  width: 32px;
  height: 44px;
  background: linear-gradient(180deg, var(--gold), var(--gold-deep));
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--ink);
  box-shadow: 0 6px 14px -4px rgba(0,0,0,0.5);
}

.ct-card-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1.4rem;
}

.ct-card-day {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 2.1rem;
  letter-spacing: -0.01em;
  color: var(--parchment);
  margin: 0;
}

.ct-badge-today {
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 0.65rem;
  letter-spacing: 0.08em;
  color: var(--ink);
  background: var(--gold);
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  font-weight: 600;
}

.ct-sessions {
  display: flex;
  gap: 1.2rem;
  margin-bottom: 1.3rem;
}

.ct-sessions-empty {
  font-size: 0.85rem;
  color: var(--muted);
  font-style: italic;
}

.ct-session {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.86rem;
  color: rgba(244,239,230,0.85);
}

.ct-icon-morning { color: #fafafa; }
.ct-icon-afternoon { color: var(--teal); }
.ct-icon-other { color: var(--muted); }

.ct-monitoring {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-top: 1.1rem;
  border-top: 1px solid rgba(244,239,230,0.1);
  color: var(--muted);
}

.ct-icon-mono { color: var(--gold); flex-shrink: 0; }

.ct-monitoring-time {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  color: rgba(244,239,230,0.75);
  letter-spacing: 0.01em;
}

.ct-double {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.9rem;
  padding: 0.3rem 0.65rem;
  background: var(--gold-soft);
  border: 1px solid rgba(217,164,65,0.35);
  border-radius: 999px;
  color: var(--gold);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  width: fit-content;
}

.ct-rail-wrap {
  width: 100%;
  margin-top: 3rem;
  overflow-x: auto;
  scrollbar-width: none;
}

.ct-rail-wrap::-webkit-scrollbar { display: none; }

.ct-rail {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  min-width: 480px;
  padding-top: 0.4rem;
}

.ct-rail-line {
  position: absolute;
  top: 6px;
  left: 6px;
  right: 6px;
  height: 1px;
  background: linear-gradient(90deg, rgba(143,163,184,0.15), rgba(143,163,184,0.35));
}

.ct-node {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  background: none;
  border: none;
  padding: 0.2rem 0.3rem 0.4rem;
  cursor: pointer;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
  transition: color 180ms ease, transform 180ms ease;
}

.ct-node-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--ink-3);
  border: 1.5px solid var(--muted);
  transition: all 180ms ease;
}

.ct-node.is-past .ct-node-dot { opacity: 0.45; }
.ct-node.is-past .ct-node-label { opacity: 0.45; }

.ct-node.is-today .ct-node-dot {
  border-color: var(--teal);
  box-shadow: 0 0 0 3px rgba(91,140,137,0.2);
}

.ct-node.is-selected {
  color: var(--gold);
  transform: translateY(-2px);
}

.ct-node.is-selected .ct-node-dot {
  background: var(--gold);
  border-color: var(--gold);
  box-shadow: 0 0 0 4px var(--gold-soft);
}

.ct-node.is-selected .ct-node-label {
  opacity: 1;
  font-weight: 600;
}

.ct-node:hover .ct-node-dot {
  border-color: var(--gold);
}

.ct-node:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 3px;
  border-radius: 6px;
}

@media (max-width: 560px) {
  .ct-container { padding: 2.5rem 1.1rem 3rem; }
  .ct-card-day { font-size: 1.7rem; }
  .ct-card { padding: 2.2rem 1.4rem 1.6rem; }
  .ct-sessions { gap: 0.9rem; flex-wrap: wrap; }
}

@media (prefers-reduced-motion: reduce) {
  .ct-ambient { animation: none; }
  .ct-card { animation: none; }
  .ct-node, .ct-node-dot { transition: none; }
}
`;
