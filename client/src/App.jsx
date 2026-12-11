import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  createSession,
  deleteSession,
  formatHours,
  formatWeekDate,
  formatWhen,
  getSummary,
  listSessions,
  setGoal,
  updateSession,
} from "./api.js";
import { getWeekRange } from "../../server/src/week.js";
import WeekCalendar from "./WeekCalendar.jsx";

const emptyForm = {
  subject: "",
  topic: "",
  minutes: "",
  note: "",
  nextTime: "",
  mistake: "",
  mistakeFixed: false,
};

const pages = [
  { id: "dashboard", label: "Dashboard", to: "/" },
  { id: "week", label: "This week", to: "/week" },
  { id: "log", label: "Log", to: "/log" },
  { id: "sessions", label: "Sessions", to: "/sessions" },
];

function errorText(error) {
  if (error.details?.length) return error.details.join(" ");
  return error.message;
}

function sessionBody(form) {
  return {
    subject: form.subject.trim(),
    topic: form.topic.trim(),
    minutes: Number(form.minutes),
    note: form.note.trim(),
    nextTime: form.nextTime.trim(),
    mistake: form.mistake.trim(),
    mistakeFixed: Boolean(form.mistakeFixed),
  };
}

function subjectHue(subject) {
  let hash = 0;
  for (const char of subject) hash = (hash * 33 + char.charCodeAt(0)) % 360;
  return hash;
}

function replaceSession(list, session) {
  const index = list.findIndex((item) => item.id === session.id);
  if (index === -1) return [session, ...list];
  const next = list.slice();
  next[index] = session;
  return next;
}

function Banners({ error, status }) {
  if (!error && !status) return null;
  return (
    <>
      {error ? (
        <p className="banner error" role="alert">
          {error}
        </p>
      ) : null}
      {status ? (
        <p className="banner ok" role="status">
          {status}
        </p>
      ) : null}
    </>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filter, setFilter] = useState("");
  const [filterDraft, setFilterDraft] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [goal, setGoalForm] = useState(() => ({
    subject: "",
    targetMinutes: "",
    weekStart: getWeekRange().weekStartDate,
  }));
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef(null);
  const dataEpoch = useRef(0);

  useEffect(() => {
    const epochAtStart = dataEpoch.current;
    let cancelled = false;
    Promise.all([listSessions(), getSummary()])
      .then(([list, nextSummary]) => {
        if (cancelled || dataEpoch.current !== epochAtStart) return;
        setSessions(list);
        setSummary(nextSummary);
      })
      .catch((err) => {
        if (!cancelled && dataEpoch.current === epochAtStart) setError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) dialog.showModal();
    if (!pendingDelete && dialog.open) dialog.close();
  }, [pendingDelete]);

  const subjectOptions = useMemo(() => {
    const names = new Set();
    for (const session of sessions) {
      if (session.subject) names.add(session.subject);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [sessions]);

  const visibleSessions = useMemo(() => {
    const subject = filter.trim().toLowerCase();
    if (!subject) return sessions;
    return sessions.filter((session) => session.subject.toLowerCase() === subject);
  }, [sessions, filter]);

  async function refreshSummary() {
    const epochAtStart = dataEpoch.current;
    const nextSummary = await getSummary();
    if (dataEpoch.current !== epochAtStart) return;
    setSummary(nextSummary);
  }

  function updateField(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    dataEpoch.current += 1;
    const epochAtStart = dataEpoch.current;
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const body = sessionBody(form);
      if (editingId) {
        const updated = await updateSession(editingId, body);
        if (dataEpoch.current !== epochAtStart) return;
        setSessions((list) => replaceSession(list, updated));
        setStatus("Session updated.");
      } else {
        const created = await createSession(body);
        const list = await listSessions();
        if (dataEpoch.current !== epochAtStart) return;
        const saved = list.some((item) => item.id === created.id) ? list : [created, ...list];
        setSessions(saved);
        setStatus("Session logged.");
      }
      setForm(emptyForm);
      setEditingId(null);
      await refreshSummary();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  function onEdit(session) {
    setEditingId(session.id);
    setForm({
      subject: session.subject,
      topic: session.topic,
      minutes: String(session.minutes),
      note: session.note || "",
      nextTime: session.nextTime || "",
      mistake: session.mistake || "",
      mistakeFixed: session.mistakeFixed,
    });
    setStatus("");
    navigate("/log");
  }

  function onCancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  function onAskDelete(session) {
    setPendingDelete(session);
  }

  async function onConfirmDelete(event) {
    event.preventDefault();
    const session = pendingDelete;
    if (!session) return;
    dataEpoch.current += 1;
    const epochAtStart = dataEpoch.current;
    setDeleting(true);
    setError("");
    setStatus("");
    try {
      await deleteSession(session.id);
      if (dataEpoch.current !== epochAtStart) return;
      if (editingId === session.id) onCancelEdit();
      setSessions((list) => list.filter((item) => item.id !== session.id));
      setPendingDelete(null);
      setStatus("Session deleted.");
      await refreshSummary();
    } catch (err) {
      setError(errorText(err));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function onToggleFixed(session) {
    dataEpoch.current += 1;
    setError("");
    const previous = session.mistakeFixed;
    setSessions((list) =>
      list.map((item) => (item.id === session.id ? { ...item, mistakeFixed: !previous } : item)),
    );
    try {
      const updated = await updateSession(session.id, { mistakeFixed: !previous });
      setSessions((list) => replaceSession(list, updated));
    } catch (err) {
      setSessions((list) =>
        list.map((item) => (item.id === session.id ? { ...item, mistakeFixed: previous } : item)),
      );
      setError(errorText(err));
    }
  }

  function applyFilter(next) {
    setFilter(next);
    setFilterDraft(next);
  }

  function onFilter(event) {
    event.preventDefault();
    applyFilter(filterDraft.trim());
  }

  async function onSaveGoal(event) {
    event.preventDefault();
    dataEpoch.current += 1;
    setSaving(true);
    setError("");
    setStatus("");
    try {
      await setGoal({
        subject: goal.subject.trim(),
        targetMinutes: Number(goal.targetMinutes),
        weekStart: goal.weekStart,
      });
      setStatus("Weekly goal saved.");
      setGoalForm({ subject: "", targetMinutes: "", weekStart: goal.weekStart });
      await refreshSummary();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const path = location.pathname.length > 1 ? location.pathname.replace(/\/+$/, "") : location.pathname;
  if (path !== location.pathname) {
    return <Navigate to={`${path}${location.search}`} replace />;
  }
  if (path === "/" && location.hash) {
    const page = pages.find((item) => item.id === location.hash.replace(/^#/, ""));
    if (page) return <Navigate to={page.to} replace />;
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <p className="mark">Study Session Log</p>
        </div>
        <nav className="nav" aria-label="Sections">
          {pages.map((item) => (
            <NavLink key={item.id} id={`nav-${item.id}`} to={item.to} end>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="main">
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Dashboard sessions={sessions} summary={summary} loading={loading} />
              <Banners error={error} status={status} />
            </>
          }
        />
        <Route
          path="/log"
          element={
            <>
              <Banners error={error} status={status} />
              <section className="composer" id="panel-log" aria-labelledby="nav-log">
          <p className="kicker">{editingId ? "Editing" : "New entry"}</p>
          <h2 id="session-form">{editingId ? "Edit session" : "Log a session"}</h2>
          <form onSubmit={onSubmit}>
            <div className="fields">
              <label>
                Subject
                <input
                  name="subject"
                  value={form.subject}
                  onChange={updateField}
                  list="subjects"
                  maxLength={80}
                  required
                />
              </label>
              <label>
                Minutes
                <input
                  name="minutes"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="600"
                  step="1"
                  value={form.minutes}
                  onChange={updateField}
                  required
                />
              </label>
              <label className="span-2">
                Topic
                <input name="topic" value={form.topic} onChange={updateField} maxLength={160} required />
              </label>
              <label className="span-2">
                Note
                <textarea name="note" value={form.note} onChange={updateField} maxLength={2000} rows={3} />
              </label>
              <label className="span-2">
                Next time
                <input
                  name="nextTime"
                  value={form.nextTime}
                  onChange={updateField}
                  maxLength={300}
                  placeholder="What to do next session"
                />
              </label>
              <label className="span-2">
                Mistake
                <input name="mistake" value={form.mistake} onChange={updateField} maxLength={500} />
              </label>
              <label className="switch span-2">
                <input
                  name="mistakeFixed"
                  type="checkbox"
                  checked={form.mistakeFixed}
                  onChange={updateField}
                />
                Mistake is fixed
              </label>
            </div>
            <div className="actions">
              <button className="primary" type="submit" disabled={saving}>
                {saving ? "Saving…" : editingId ? "Save changes" : "Add session"}
              </button>
              {editingId ? (
                <button type="button" className="ghost" onClick={onCancelEdit}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
              </section>
            </>
          }
        />
        <Route
          path="/sessions"
          element={
            <>
              <Banners error={error} status={status} />
              <section className="feed" id="panel-sessions" aria-labelledby="nav-sessions">
          <div className="feed-head">
            <div>
              <p className="kicker">Log</p>
              <h2>Sessions</h2>
            </div>
            <form className="filter" onSubmit={onFilter}>
              <label htmlFor="subject-filter">Filter by subject</label>
              <div className="filter-row">
                <input
                  id="subject-filter"
                  value={filterDraft}
                  onChange={(event) => setFilterDraft(event.target.value)}
                  list="subjects"
                />
                <button className="primary" type="submit">
                  Show
                </button>
                {filter ? (
                  <button type="button" className="ghost" onClick={() => applyFilter("")}>
                    All
                  </button>
                ) : null}
              </div>
            </form>
          </div>
          {subjectOptions.length ? (
            <div className="chips" aria-label="Subjects">
              {subjectOptions.map((subject) => (
                <button
                  key={subject}
                  type="button"
                  className="chip"
                  style={{ "--hue": subjectHue(subject) }}
                  aria-pressed={filter.toLowerCase() === subject.toLowerCase()}
                  onClick={() => applyFilter(subject)}
                >
                  {subject}
                </button>
              ))}
            </div>
          ) : null}
          {filter ? <p className="hint">Showing {filter}.</p> : null}
          {loading && sessions.length === 0 ? <p className="hint">Loading sessions…</p> : null}
          {!loading && visibleSessions.length === 0 ? (
            <p className="empty">
              {filter
                ? "No sessions for that subject."
                : "No sessions yet. Log the subject, the topic, and the minutes before you forget them."}
            </p>
          ) : null}
          <div className="sessions">
            {visibleSessions.map((session) => (
              <article key={session.id} className="session">
                <div className="session-top">
                  <span className="chip" style={{ "--hue": subjectHue(session.subject) }}>
                    {session.subject}
                  </span>
                  <span className="pill">{session.minutes} min</span>
                </div>
                <h3>{session.topic}</h3>
                <p className="when">
                  {formatWhen(session.createdAt)} · {formatHours(session.minutes)}
                </p>
                {session.note ? <p className="note">{session.note}</p> : null}
                {session.nextTime ? (
                  <div className="callout">
                    <span>Next time</span>
                    <p>{session.nextTime}</p>
                  </div>
                ) : null}
                {session.mistake ? (
                  <div className="callout mistake">
                    <span>Mistake</span>
                    <p>{session.mistake}</p>
                    <em className={session.mistakeFixed ? "state fixed" : "state open"}>
                      {session.mistakeFixed ? "Fixed" : "Not fixed"}
                    </em>
                  </div>
                ) : null}
                <div className="row-actions">
                  {session.mistake ? (
                    <button type="button" className="ghost" onClick={() => onToggleFixed(session)}>
                      {session.mistakeFixed ? "Mark not fixed" : "Mark fixed"}
                    </button>
                  ) : null}
                  <button type="button" className="ghost" onClick={() => onEdit(session)}>
                    Edit
                  </button>
                  <button type="button" className="danger" onClick={() => onAskDelete(session)}>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
              </section>
            </>
          }
        />
        <Route
          path="/week"
          element={
            <>
              <Banners error={error} status={status} />
              <section className="panel" id="panel-week" aria-labelledby="nav-week">
          <WeekPanel summary={summary} loading={loading} />
          <form className="goal" onSubmit={onSaveGoal}>
            <div className="goal-head">
              <h2>Weekly goal</h2>
              <p className="hint">Monday–Sunday, Asia/Kolkata. Target minutes for one subject.</p>
            </div>
            <div className="goal-fields">
              <div className="week-field">
                <span className="field-label">Week</span>
                <WeekCalendar
                  value={goal.weekStart}
                  onChange={(weekStart) => setGoalForm((current) => ({ ...current, weekStart }))}
                />
              </div>
              <label>
                Subject
                <input
                  value={goal.subject}
                  onChange={(event) => setGoalForm((current) => ({ ...current, subject: event.target.value }))}
                  list="subjects"
                  maxLength={80}
                  required
                />
              </label>
              <label>
                Target minutes
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="10080"
                  step="1"
                  value={goal.targetMinutes}
                  onChange={(event) =>
                    setGoalForm((current) => ({ ...current, targetMinutes: event.target.value }))
                  }
                  required
                />
              </label>
              <button className="primary" type="submit" disabled={saving}>
                Save goal
              </button>
            </div>
          </form>
              </section>
            </>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      </div>
      <datalist id="subjects">
        {subjectOptions.map((subject) => (
          <option key={subject} value={subject} />
        ))}
      </datalist>

      <dialog
        ref={dialogRef}
        className="confirm"
        aria-labelledby="delete-title"
        onClose={() => setPendingDelete(null)}
        onCancel={(event) => {
          if (deleting) event.preventDefault();
        }}
      >
        <form onSubmit={onConfirmDelete}>
          <h2 id="delete-title">Delete this session?</h2>
          <p>
            {pendingDelete
              ? `${pendingDelete.subject}: ${pendingDelete.topic} will be removed from the log.`
              : "This session will be removed from the log."}
          </p>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setPendingDelete(null)} disabled={deleting}>
              Keep it
            </button>
            <button className="danger" type="submit" disabled={deleting}>
              {deleting ? "Deleting…" : "Delete session"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function Dashboard({ sessions, summary, loading }) {
  const stats = useMemo(() => {
    const week = getWeekRange();
    const thisWeek = sessions.filter((session) => {
      const time = new Date(session.createdAt).getTime();
      return time >= week.weekStart.getTime() && time < week.weekEnd.getTime();
    });
    const totalMinutes = sessions.reduce((sum, session) => sum + session.minutes, 0);
    const subjects = new Map();
    for (const session of sessions) {
      const key = session.subject.toLowerCase();
      const row = subjects.get(key) || { subject: session.subject, minutes: 0 };
      row.minutes += session.minutes;
      subjects.set(key, row);
    }
    const mistakes = sessions.filter((session) => session.mistake);
    return {
      totalSessions: sessions.length,
      totalMinutes,
      weekSessions: thisWeek.length,
      weekMinutes: summary?.minutesLogged ?? thisWeek.reduce((sum, session) => sum + session.minutes, 0),
      weekGoal: summary?.targetMinutes ?? null,
      average: sessions.length ? Math.round(totalMinutes / sessions.length) : 0,
      subjects: [...subjects.values()].sort(
        (a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject),
      ),
      mistakes: mistakes.length,
      fixed: mistakes.filter((session) => session.mistakeFixed).length,
      recent: [...sessions]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.id.localeCompare(a.id))
        .slice(0, 8),
    };
  }, [sessions, summary]);

  return (
    <>
      <h2 className="dashboard-title" id="dashboard-heading">
        Remember what you studied
      </h2>
      <section className="panel" id="panel-dashboard" aria-labelledby="dashboard-heading">
      {loading && sessions.length === 0 ? <p className="hint">Loading…</p> : null}
      <div className="metrics">
        <article className="metric">
          <span>Total sessions</span>
          <strong>{stats.totalSessions}</strong>
        </article>
        <article className="metric">
          <span>Total time</span>
          <strong>{formatHours(stats.totalMinutes) || "0 h"}</strong>
          <small>{stats.totalMinutes} min</small>
        </article>
        <article className="metric">
          <span>This week</span>
          <strong>{formatHours(stats.weekMinutes) || "0 h"}</strong>
          <small>
            {stats.weekMinutes} min
            {stats.weekGoal != null ? ` of ${stats.weekGoal} goal` : " · no goal"}
          </small>
        </article>
        <article className="metric">
          <span>Sessions this week</span>
          <strong>{stats.weekSessions}</strong>
        </article>
        <article className="metric">
          <span>Average session</span>
          <strong>{stats.average} min</strong>
        </article>
        <article className="metric">
          <span>Mistakes</span>
          <strong>{stats.mistakes}</strong>
          <small>{stats.fixed} fixed</small>
        </article>
      </div>
      <h3>Subjects</h3>
      {stats.subjects.length ? (
        <ul className="dash-list">
          {stats.subjects.map((row) => (
            <li key={row.subject}>
              <span>{row.subject}</span>
              <span>
                {row.minutes} min · {formatHours(row.minutes)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">No subjects yet.</p>
      )}
      <h3>Recent activity</h3>
      {stats.recent.length ? (
        <ul className="dash-list">
          {stats.recent.map((session) => (
            <li key={session.id}>
              <span>
                <strong>{session.subject}</strong> · {session.topic}
              </span>
              <span>
                {session.minutes} min · {formatWhen(session.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">No sessions yet.</p>
      )}
      {stats.totalSessions > 0 && stats.mistakes === 0 ? <p className="hint">No mistakes logged.</p> : null}
      </section>
    </>
  );
}

function WeekPanel({ summary, loading }) {
  const rows = (summary?.bySubject || []).filter((row) => row.minutesLogged > 0);
  const comparable = rows.length > 0 && rows.every((row) => row.targetMinutes != null);
  const goalMinutes = comparable ? rows.reduce((sum, row) => sum + row.targetMinutes, 0) : null;
  return (
    <>
      <div className="panel-head">
        <h2>Hours against the goal</h2>
        <p>
          {summary
            ? `${formatWeekDate(summary.weekStart)} – ${formatWeekDate(summary.weekEnd)}`
            : loading
              ? "Loading the week…"
              : "Week unavailable"}
        </p>
      </div>
      <p className="week-total">
        <strong>{summary ? formatHours(summary.minutesLogged) || "0 h" : loading ? "…" : "0 h"}</strong>
        {comparable ? (
          <span>
            {" "}
            done / {formatHours(goalMinutes)} goal ({summary.minutesLogged} min of {goalMinutes})
          </span>
        ) : (
          <span> logged{summary ? ` (${summary.minutesLogged} min)` : ""}</span>
        )}
      </p>
      {rows.length ? (
        <div className="subject-grid">
          {rows.map((row) => {
            const ratio =
              row.targetMinutes > 0 ? Math.min(100, Math.round((row.minutesLogged / row.targetMinutes) * 100)) : 0;
            return (
              <article key={row.subject} className="subject-card">
                <div className="goal-line">
                  <strong>{row.subject}</strong>
                  <span>
                    {formatHours(row.minutesLogged)} done
                    {row.targetMinutes != null ? ` / ${formatHours(row.targetMinutes)}` : ""}
                  </span>
                </div>
                <p className="minutes">
                  {row.targetMinutes != null
                    ? `${row.minutesLogged} of ${row.targetMinutes} min`
                    : `${row.minutesLogged} min · no goal`}
                </p>
                {row.targetMinutes != null ? (
                  <div className="bar" aria-hidden="true">
                    <span style={{ width: `${ratio}%` }} />
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="hint">{summary ? "No minutes logged this week." : null}</p>
      )}
    </>
  );
}
