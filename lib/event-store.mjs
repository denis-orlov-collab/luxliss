import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  appendEventToGoogleSheets,
  canUseGoogleSheetsApi,
  readEventsFromGoogleSheets
} from "./google-sheets.mjs";

const storagePath = join(tmpdir(), "contact-events.json");

export async function createEvent(input) {
  const title = stringValue(input.title || input.event || input.name);
  if (title.length < 2) {
    return { ok: false, statusCode: 422, error: "title must contain at least 2 characters" };
  }
  if (title.length > 160) {
    return { ok: false, statusCode: 422, error: "title must be 160 characters or less" };
  }

  const event = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    title,
    code: makeEventCode(input.code || title),
    folderPath: stringValue(input.folderPath || input.folder || input.folderUrl),
    fileUrl: stringValue(input.fileUrl || input.file || input.attachmentUrl),
    fileName: stringValue(input.fileName || input.attachmentName) || title,
    status: stringValue(input.status) || "active",
    source: stringValue(input.source) || "admin"
  };

  const sheets = await appendEventToGoogleSheets(event);
  if (!canUseGoogleSheetsApi()) {
    await saveLocalEvent(event);
  }

  return { ok: true, event, sheets };
}

export async function listEvents() {
  if (canUseGoogleSheetsApi()) {
    const result = await readEventsFromGoogleSheets();
    return { events: result.events, sheets: { configured: true, readable: true } };
  }

  const events = await readLocalEvents();
  return { events, sheets: { configured: false, readable: false } };
}

export async function findEventByCode(code) {
  const normalizedCode = makeEventCode(code);
  if (!normalizedCode) {
    return null;
  }

  const { events } = await listEvents();
  return events.find((event) => makeEventCode(event.code || event.title) === normalizedCode) || null;
}

async function saveLocalEvent(event) {
  const existing = await readLocalEvents();
  existing.push(event);
  await fs.mkdir(dirname(storagePath), { recursive: true });
  await fs.writeFile(storagePath, JSON.stringify(existing, null, 2), "utf8");
}

async function readLocalEvents() {
  try {
    const raw = await fs.readFile(storagePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

function stringValue(value) {
  return typeof value === "string" ? value.trim() : "";
}

function makeEventCode(value) {
  return stringValue(value)
    .toLowerCase()
    .replace(/[^a-z0-9а-яёіїєґ]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
