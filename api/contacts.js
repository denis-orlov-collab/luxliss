import { randomUUID } from "node:crypto";
import { readContacts, saveContact } from "../lib/contact-store.mjs";
import { normalizeContact } from "../lib/contact-validation.mjs";
import { appendContactToGoogleSheets } from "../lib/google-sheets.mjs";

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

  if (request.method === "GET") {
    if (!isAuthorized(request)) {
      sendJson(response, 401, { error: "Unauthorized" });
      return;
    }

    const contacts = await readContacts();
    sendJson(response, 200, { contacts });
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

  const { contact, errors } = normalizeContact(body.data);
  if (errors.length > 0) {
    sendJson(response, 422, { error: "Validation failed", details: errors });
    return;
  }

  const saved = await saveContact({
    ...contact,
    id: randomUUID(),
    createdAt: new Date().toISOString()
  });

  const sheetsResult = await appendContactToGoogleSheets(saved);
  const forwardResult = await forwardContact(saved);
  sendJson(response, 201, {
    ok: true,
    contact: saved,
    sheets: sheetsResult,
    forwarded: forwardResult.forwarded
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

async function forwardContact(contact) {
  const url = process.env.FORWARD_WEBHOOK_URL;
  if (!url) {
    return { forwarded: false };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.FORWARD_WEBHOOK_TOKEN
        ? { Authorization: `Bearer ${process.env.FORWARD_WEBHOOK_TOKEN}` }
        : {})
    },
    body: JSON.stringify({ event: "contact.created", contact })
  });

  if (!response.ok) {
    throw new Error(`Webhook forward failed with ${response.status}`);
  }

  return { forwarded: true };
}

function isAuthorized(request) {
  const token = process.env.CONTACT_API_TOKEN;
  if (!token) {
    return false;
  }

  const header = request.headers.authorization || request.headers.Authorization || "";
  return header === `Bearer ${token}`;
}

function sendJson(response, statusCode, payload) {
  response.status(statusCode).end(JSON.stringify(payload));
}
