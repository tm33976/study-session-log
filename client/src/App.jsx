import { useEffect, useMemo, useRef, useState } from "react";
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

function subjectHue(subject) {
  let hash = 0;
  for (const char of subject) hash = (hash * 33 + char.charCodeAt(0)) % 360;
  return hash;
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
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef(null);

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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) dialog.showModal();
    if (!pendingDelete && dialog.open) dialog.close();
  }, [pendingDelete]);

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

  function onAskDelete(session) {
    setPendingDelete(session);
  }

  async function onConfirmDelete(event) {
    event.preventDefault();
    const session = pendingDelete;
    if (!session) return;
    setDeleting(true);
    setError("");
    setStatus("");
    try {
      await deleteSession(session.id);
      if (editingId === session.id) onCancelEdit();
      setPendingDelete(null);
      setStatus("Session deleted.");
      await load(filter);
    } catch (err) {
      setError(errorText(err));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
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

  function applyFilter(next) {
    setFilter(next);
    setFilterDraft(next);
    load(next);
  }

  function onFilter(event) {
    event.preventDefault();
    applyFilter(filterDraft.trim());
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
    <div className="shell">
      <header className="hero">
        <div>
          <p className="mark">Study Session Log</p>
          <h1>Remember what you studied.</h1>
          <p className="lede">
            Write the subject, the topic, and the minutes before you close the book. Next time starts from this note.
          </p>
        </div>
        <WeekStat summary={summary} loading={loading} />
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

      <div className="workspace">
        <section className="composer" id="session-form">
          <p className="kicker">{editingId ? "Editing" : "New entry"}</p>
          <h2>{editingId ? "Edit session" : "Log a session"}</h2>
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

          <form className="goal" onSubmit={onSaveGoal}>
            <p className="kicker">Monday–Sunday · Asia/Kolkata</p>
            <h2>Weekly goal</h2>
            <p className="hint">Set target minutes for one subject.</p>
            <div className="fields">
              <label className="span-2">
                Subject
                <input
                  value={goal.subject}
                  onChange={(event) => setGoalForm((current) => ({ ...current, subject: event.target.value }))}
                  list="subjects"
                  maxLength={80}
                  required
                />
              </label>
              <label className="span-2">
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
            </div>
            <button className="primary" type="submit" disabled={saving}>
              Save goal
            </button>
          </form>
          <datalist id="subjects">
            {subjectOptions.map((subject) => (
              <option key={subject} value={subject} />
            ))}
          </datalist>
        </section>

        <section className="feed">
          <div className="feed-head">
            <div>
              <p className="kicker">Log</p>
              <h2>Sessions</h2>
            </div>
            <form className="filter" onSubmit={onFilter}>
              <label>
                Filter by subject
                <input
                  value={filterDraft}
                  onChange={(event) => setFilterDraft(event.target.value)}
                  list="subjects"
                />
              </label>
              <button className="primary" type="submit">
                Show
              </button>
              {filter ? (
                <button type="button" className="ghost" onClick={() => applyFilter("")}>
                  All
                </button>
              ) : null}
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
          {!loading && sessions.length === 0 ? (
            <p className="empty">
              {filter
                ? "No sessions for that subject."
                : "No sessions yet. Log the subject, the topic, and the minutes before you forget them."}
            </p>
          ) : null}
          <div className="sessions">
            {sessions.map((session) => (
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
      </div>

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

function WeekStat({ summary, loading }) {
  const rows = summary?.bySubject || [];
  const logged = rows.filter((row) => row.minutesLogged > 0);
  const comparable = logged.length > 0 && logged.every((row) => row.targetMinutes != null);
  return (
    <div className="stat">
      <span>This week</span>
      <strong>{summary ? formatHours(summary.minutesLogged) || "0 h" : loading ? "…" : "0 h"}</strong>
      <small>
        {comparable
          ? `${summary.minutesLogged} min of ${summary.targetMinutes}`
          : summary
            ? `${summary.minutesLogged} min logged`
            : "Asia/Kolkata"}
      </small>
    </div>
  );
}

function WeekPanel({ summary, loading }) {
  return (
    <section className="panel">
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
      {summary?.bySubject?.length ? (
        <div className="subject-grid">
          {summary.bySubject.map((row) => {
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
    </section>
  );
}
