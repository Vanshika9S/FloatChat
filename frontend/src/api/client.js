const BASE = "/api"; // proxied to http://localhost:8000 in dev (see vite.config.js)

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed with ${res.status}`);
  }
  return res.json();
}

export async function sendChatMessage(message, history = []) {
  const res = await fetch(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });
  return handle(res);
}

export async function listFloats(params = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null)
  ).toString();
  const res = await fetch(`${BASE}/floats${qs ? `?${qs}` : ""}`);
  return handle(res);
}

export async function getFloatProfile(floatId, cycleNumber) {
  const qs = cycleNumber ? `?cycle_number=${cycleNumber}` : "";
  const res = await fetch(`${BASE}/floats/${floatId}/profile${qs}`);
  return handle(res);
}

export async function getFloatTrajectory(floatId) {
  const res = await fetch(`${BASE}/floats/${floatId}/trajectory`);
  return handle(res);
}