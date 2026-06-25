import { createEvent, findEventByCode, listEvents } from "../lib/event-store.mjs";

const jsonHeaders = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

export default async function handler(request, response) {
  Object.entries(jsonHeaders).forEach(([key, value]) => response.setHeader(key, value));

  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }

  if (!isAuthorized(request)) {
    sendJson(response, 401, { error: "Unauthorized" });
    return;
  }

  if (request.method === "GET") {
    const url = new URL(request.url || "/api/events", "https://contact-collector-vercel.vercel.app");
    const code = url.searchParams.get("code");
    if (code) {
      const event = await findEventByCode(code);
      if (!event) {
        sendJson(response, 404, { error: "Event not found" });
        return;
      }
      sendJson(response, 200, { event });
      return;
    }

    const result = await listEvents();
    sendJson(response, 200, result);
    return;
  }

  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed" });
    return;
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    sendJson(response, 400, { error: body.error });
    return;
  }

  const result = await createEvent(body.data);
  if (!result.ok) {
    sendJson(response, result.statusCode, { error: result.error });
    return;
  }

  sendJson(response, 201, {
    ok: true,
    event: result.event,
    sheets: result.sheets
  });
}

async function readJsonBody(request) {
  if (request.body && typeof request.body === "object") {
    return { ok: true, data: request.body };
  }

  const chunks = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) {
    return { ok: false, error: "JSON body is required" };
  }

  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, error: "Body must be valid JSON" };
  }
}

function isAuthorized(request) {
  const token = process.env.ADMIN_API_TOKEN || process.env.CONTACT_API_TOKEN;
  if (!token) {
    return false;
  }

  const header = request.headers.authorization || request.headers.Authorization || "";
  return header === `Bearer ${token}`;
}

function sendJson(response, statusCode, payload) {
  response.status(statusCode).end(JSON.stringify(payload));
}
