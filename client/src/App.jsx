import { useEffect, useState } from "react";
import { createSession, deleteSession, listSessions } from "./api.js";

const emptyForm = { subject: "", topic: "", minutes: "" };

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setSessions(await listSessions());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    try {
      await createSession({
        subject: form.subject.trim(),
        topic: form.topic.trim(),
        minutes: Number(form.minutes),
      });
      setStatus("Session logged.");
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(session) {
    if (!window.confirm(`Delete ${session.subject}: ${session.topic}?`)) return;
    setError("");
    try {
      await deleteSession(session.id);
      setStatus("Session deleted.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <header className="masthead">
        <p className="eyebrow">Study Session Log</p>
        <h1>Remember what you studied.</h1>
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
      <div className="layout">
        <section className="card">
          <h2>Log a session</h2>
          <form onSubmit={onSubmit}>
            <label>
              Subject
              <input name="subject" value={form.subject} onChange={updateField} required />
            </label>
            <label>
              Topic
              <input name="topic" value={form.topic} onChange={updateField} required />
            </label>
            <label>
              Minutes
              <input name="minutes" type="number" min="1" max="600" value={form.minutes} onChange={updateField} required />
            </label>
            <button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Add session"}
            </button>
          </form>
        </section>
        <section className="card log">
          <h2>Sessions</h2>
          {loading && sessions.length === 0 ? <p className="hint">Loading sessions…</p> : null}
          {!loading && sessions.length === 0 ? (
            <p className="empty">No sessions yet. Log the subject, the topic, and the minutes.</p>
          ) : null}
          <ul className="sessions">
            {sessions.map((session) => (
              <li key={session.id} className="session">
                <p className="session-title">
                  <span>{session.subject}</span>
                  <span className="dot">·</span>
                  <span>{session.topic}</span>
                </p>
                <p className="meta">{session.minutes} min</p>
                <button type="button" className="danger" onClick={() => onDelete(session)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
