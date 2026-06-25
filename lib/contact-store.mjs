import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const storagePath = join(tmpdir(), "contact-submissions.json");

export async function saveContact(contact) {
  const existing = await readContacts();
  const stored = {
    id: contact.id,
    createdAt: contact.createdAt,
    event: contact.event || "",
    eventCode: contact.eventCode || "",
    name: contact.name,
    email: contact.email,
    phone: contact.phone || "",
    message: contact.message || "",
    source: contact.source || "api"
  };

  existing.push(stored);
  await fs.mkdir(dirname(storagePath), { recursive: true });
  await fs.writeFile(storagePath, JSON.stringify(existing, null, 2), "utf8");
  return stored;
}

export async function readContacts() {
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
