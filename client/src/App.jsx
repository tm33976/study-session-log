import { useState } from "react";
import { createSession } from "./api.js";

const emptyForm = { subject: "", topic: "", minutes: "" };

export default function App() {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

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
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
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
      <section className="card" id="session-form">
        <h2>Log a session</h2>
        <form onSubmit={onSubmit}>
          <label>
            Subject
            <input name="subject" value={form.subject} onChange={updateField} maxLength={80} required />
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
          <button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Add session"}
          </button>
        </form>
      </section>
    </div>
  );
}
