const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.details = data?.details || [];
    error.status = response.status;
    throw error;
  }
  return data;
}

export function listSessions(subject) {
  const trimmed = subject?.trim();
  const query = trimmed ? `?subject=${encodeURIComponent(trimmed)}` : "";
  return request(`/api/sessions${query}`);
}

export function createSession(body) {
  return request("/api/sessions", { method: "POST", body: JSON.stringify(body) });
}

export function updateSession(id, body) {
  return request(`/api/sessions/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function deleteSession(id) {
  return request(`/api/sessions/${id}`, { method: "DELETE" });
}

export function setGoal(body) {
  return request("/api/goals", { method: "PUT", body: JSON.stringify(body) });
}

export function getSummary(subject) {
  const trimmed = subject?.trim();
  const query = trimmed ? `?subject=${encodeURIComponent(trimmed)}` : "";
  return request(`/api/summary${query}`);
}

export function formatHours(minutes) {
  if (minutes == null) return "";
  const rounded = Math.round((minutes / 60) * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} h` : `${rounded.toFixed(1)} h`;
}

export function formatWhen(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatWeekDate(ymd) {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
