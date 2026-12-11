import { useEffect, useMemo, useState } from "react";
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

const emptyForm = {
  subject: "",
  topic: "",
  minutes: "",
  note: "",
  nextTime: "",
  mistake: "",
  mistakeFixed: false,
};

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

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [filter, setFilter] = useState("");
  const [filterDraft, setFilterDraft] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [goal, setGoalForm] = useState({ subject: "", targetMinutes: "" });
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function rememberSubjects(list, nextSummary) {
    setSubjects((current) => {
      const names = new Set(current);
      for (const session of list) names.add(session.subject);
      for (const row of nextSummary?.bySubject || []) {
        if (row.subject) names.add(row.subject);
      }
      return [...names].sort((a, b) => a.localeCompare(b));
    });
  }

  async function load(nextFilter = filter) {
    setLoading(true);
    setError("");
    try {
      const [list, nextSummary] = await Promise.all([
        listSessions(nextFilter),
        getSummary(),
      ]);
      setSessions(list);
      setSummary(nextSummary);
      rememberSubjects(list, nextSummary);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load("");
    // The first load is intentionally once. Later actions call load() themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subjectOptions = useMemo(() => subjects, [subjects]);

  function updateField(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    try {
      if (editingId) {
        await updateSession(editingId, sessionBody(form));
        setStatus("Session updated.");
      } else {
        await createSession(sessionBody(form));
        setStatus("Session logged.");
      }
      setForm(emptyForm);
      setEditingId(null);
      await load(filter);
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
    document.getElementById("session-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onCancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function onDelete(session) {
    const ok = window.confirm(`Delete ${session.subject}: ${session.topic}?`);
    if (!ok) return;
    setError("");
    setStatus("");
    try {
      await deleteSession(session.id);
      if (editingId === session.id) onCancelEdit();
      setStatus("Session deleted.");
      await load(filter);
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function onToggleFixed(session) {
    setError("");
    try {
      await updateSession(session.id, { mistakeFixed: !session.mistakeFixed });
      await load(filter);
    } catch (err) {
      setError(errorText(err));
    }
  }

  function onFilter(event) {
    event.preventDefault();
    const next = filterDraft.trim();
    setFilter(next);
    load(next);
  }

  function onClearFilter() {
    setFilter("");
    setFilterDraft("");
    load("");
  }

  async function onSaveGoal(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    try {
      await setGoal({
        subject: goal.subject.trim(),
        targetMinutes: Number(goal.targetMinutes),
      });
      setStatus("Weekly goal saved.");
      setGoalForm({ subject: "", targetMinutes: "" });
      await load(filter);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <header className="masthead">
        <p className="eyebrow">Study Session Log</p>
        <h1>Remember what you studied.</h1>
        <p className="lede">
          After you study, you forget what you covered and how long it took, so the next session
          starts from zero. Write the session down before you close the book.
        </p>
      </header>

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

      <WeekPanel summary={summary} loading={loading} />

      <div className="layout">
        <section className="card" id="session-form">
          <h2>{editingId ? "Edit session" : "Log a session"}</h2>
          <form onSubmit={onSubmit}>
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
              Topic
              <input name="topic" value={form.topic} onChange={updateField} maxLength={160} required />
            </label>
            <label>
              Minutes
              <input
                name="minutes"
                type="number"
                min="1"
                max="600"
                step="1"
                value={form.minutes}
                onChange={updateField}
                required
              />
            </label>
            <label>
              Note
              <textarea name="note" value={form.note} onChange={updateField} maxLength={2000} rows={3} />
            </label>
            <label>
              Next time
              <input
                name="nextTime"
                value={form.nextTime}
                onChange={updateField}
                maxLength={300}
                placeholder="What to do next session"
              />
            </label>
            <label>
              Mistake
              <input name="mistake" value={form.mistake} onChange={updateField} maxLength={500} />
            </label>
            <label className="check">
              <input
                name="mistakeFixed"
                type="checkbox"
                checked={form.mistakeFixed}
                onChange={updateField}
              />
              Mistake is fixed
            </label>
            <div className="actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving…" : editingId ? "Save changes" : "Add session"}
              </button>
              {editingId ? (
                <button type="button" className="ghost" onClick={onCancelEdit}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <h2 className="section-gap">Weekly goal</h2>
          <p className="hint">Set target minutes for one subject. The week is Monday to Sunday, Asia/Kolkata.</p>
          <form onSubmit={onSaveGoal}>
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
            <button type="submit" disabled={saving}>
              Save goal
            </button>
          </form>
          <datalist id="subjects">
            {subjectOptions.map((subject) => (
              <option key={subject} value={subject} />
            ))}
          </datalist>
        </section>

        <section className="card log">
          <div className="log-head">
            <h2>Sessions</h2>
            <form className="filter" onSubmit={onFilter}>
              <label>
                Filter by subject
                <input
                  value={filterDraft}
                  onChange={(event) => setFilterDraft(event.target.value)}
                  list="subjects"
                />
              </label>
              <button type="submit">Show</button>
              {filter ? (
                <button type="button" className="ghost" onClick={onClearFilter}>
                  All
                </button>
              ) : null}
            </form>
          </div>
          {filter ? <p className="hint">Showing {filter}.</p> : null}
          {loading && sessions.length === 0 ? <p className="hint">Loading sessions…</p> : null}
          {!loading && sessions.length === 0 ? (
            <p className="empty">
              {filter
                ? "No sessions for that subject."
                : "No sessions yet. Log the subject, the topic, and the minutes before you forget them."}
            </p>
          ) : null}
          <ul className="sessions">
            {sessions.map((session) => (
              <li key={session.id} className="session">
                <div>
                  <p className="session-title">
                    <span>{session.subject}</span>
                    <span className="dot">·</span>
                    <span>{session.topic}</span>
                  </p>
                  <p className="meta">
                    {session.minutes} min
                    <span className="dot">·</span>
                    {formatHours(session.minutes)}
                    <span className="dot">·</span>
                    {formatWhen(session.createdAt)}
                  </p>
                  {session.note ? <p className="note">{session.note}</p> : null}
                  {session.nextTime ? (
                    <p className="detail">
                      <span>Next time</span> {session.nextTime}
                    </p>
                  ) : null}
                  {session.mistake ? (
                    <p className="detail">
                      <span>Mistake</span> {session.mistake}
                      <em className={session.mistakeFixed ? "fixed" : "open"}>
                        {session.mistakeFixed ? "Fixed" : "Not fixed"}
                      </em>
                    </p>
                  ) : null}
                </div>
                <div className="row-actions">
                  {session.mistake ? (
                    <button type="button" className="ghost" onClick={() => onToggleFixed(session)}>
                      {session.mistakeFixed ? "Mark not fixed" : "Mark fixed"}
                    </button>
                  ) : null}
                  <button type="button" className="ghost" onClick={() => onEdit(session)}>
                    Edit
                  </button>
                  <button type="button" className="danger" onClick={() => onDelete(session)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function WeekTotal({ summary }) {
  const rows = summary.bySubject || [];
  const logged = rows.filter((row) => row.minutesLogged > 0);
  const comparable = logged.length > 0 && logged.every((row) => row.targetMinutes != null);
  return (
    <p className="week-total">
      <strong>{formatHours(summary.minutesLogged) || "0 h"}</strong>
      {comparable ? (
        <>
          <span> done / {formatHours(summary.targetMinutes)} goal</span>
          <span className="minutes"> ({summary.minutesLogged} min of {summary.targetMinutes})</span>
        </>
      ) : (
        <>
          <span> logged</span>
          <span className="minutes"> ({summary.minutesLogged} min)</span>
        </>
      )}
    </p>
  );
}

function WeekPanel({ summary, loading }) {
  return (
    <section className="card week">
      <div className="week-head">
        <h2>This week</h2>
        <p>
          {summary
            ? `${formatWeekDate(summary.weekStart)} – ${formatWeekDate(summary.weekEnd)} · Asia/Kolkata`
            : loading
              ? "Loading the week…"
              : "Week unavailable"}
        </p>
      </div>
      {summary ? (
        <>
          <WeekTotal summary={summary} />
          {summary.bySubject?.length ? (
            <ul className="goals">
              {summary.bySubject.map((row) => {
                const ratio =
                  row.targetMinutes > 0 ? Math.min(100, Math.round((row.minutesLogged / row.targetMinutes) * 100)) : 0;
                return (
                  <li key={row.subject}>
                    <div className="goal-line">
                      <strong>{row.subject}</strong>
                      <span>
                        {formatHours(row.minutesLogged)} done
                        {row.targetMinutes != null ? ` / ${formatHours(row.targetMinutes)} goal` : " · no goal"}
                      </span>
                    </div>
                    {row.targetMinutes != null ? (
                      <div className="bar" aria-hidden="true">
                        <span style={{ width: `${ratio}%` }} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="hint">No minutes logged this week.</p>
          )}
        </>
      ) : null}
    </section>
  );
}
