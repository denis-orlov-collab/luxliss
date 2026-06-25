import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import test from "node:test";
import handler from "../api/contacts.js";
import eventsHandler from "../api/events.js";
import { normalizeContact } from "../lib/contact-validation.mjs";

test("normalizeContact validates required fields", () => {
  const result = normalizeContact({ name: "A", email: "bad-email" });
  assert.deepEqual(result.errors, [
    "name must contain at least 2 characters",
    "email must be valid"
  ]);
});

test("POST /api/contacts accepts valid JSON", async () => {
  const response = await invokeHandler("POST", {
    event: "Product demo",
    name: "Ivan Petrov",
    email: "ivan@example.com",
    phone: "+380501112233",
    message: "Need details",
    source: "test"
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.ok, true);
  assert.equal(response.body.contact.event, "Product demo");
  assert.equal(response.body.contact.email, "ivan@example.com");
  assert.equal(response.body.sheets.configured, false);
});

test("POST /api/contacts preserves event aliases", async () => {
  const response = await invokeHandler("POST", {
    eventTitle: "Alias Event",
    name: "Ivan Petrov",
    email: "ivan-alias@example.com"
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.contact.event, "Alias Event");
});

test("GET /api/contacts requires bearer token", async () => {
  process.env.CONTACT_API_TOKEN = "secret";
  const response = await invokeHandler("GET");
  delete process.env.CONTACT_API_TOKEN;

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.error, "Unauthorized");
});

test("GET /api/events requires bearer token", async () => {
  process.env.ADMIN_API_TOKEN = "admin-secret";
  const response = await invokeHandler(eventsHandler, "GET");
  delete process.env.ADMIN_API_TOKEN;

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.error, "Unauthorized");
});

test("POST /api/events persists event for admin reload", async () => {
  process.env.ADMIN_API_TOKEN = "admin-secret";
  const headers = { authorization: "Bearer admin-secret" };

  const created = await invokeHandler(
    eventsHandler,
    "POST",
    {
      title: "Reload Event",
      folderPath: "https://drive.google.com/drive/folders/example",
      fileUrl: "https://drive.google.com/file/d/example/view",
      fileName: "Reload Event"
    },
    headers
  );
  const listed = await invokeHandler(eventsHandler, "GET", null, headers);

  delete process.env.ADMIN_API_TOKEN;

  assert.equal(created.statusCode, 201);
  assert.equal(created.body.event.title, "Reload Event");
  assert.equal(created.body.event.code, "reload-event");
  assert.equal(created.body.event.folderPath, "https://drive.google.com/drive/folders/example");
  assert.equal(created.body.event.fileUrl, "https://drive.google.com/file/d/example/view");
  assert.equal(listed.statusCode, 200);
  assert.ok(listed.body.events.some((event) => event.title === "Reload Event"));
});

function invokeHandler(selectedHandler, method, body, headers = {}) {
  if (typeof selectedHandler === "string") {
    headers = body || {};
    body = method;
    method = selectedHandler;
    selectedHandler = handler;
  }

  return new Promise((resolve, reject) => {
    const request = new PassThrough();
    request.method = method;
    request.headers = headers;

    const response = {
      statusCode: 200,
      headers: {},
      setHeader(key, value) {
        this.headers[key] = value;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      end(payload = "") {
        try {
          resolve({
            statusCode: this.statusCode,
            headers: this.headers,
            body: payload ? JSON.parse(payload) : null
          });
        } catch (error) {
          reject(error);
        }
      }
    };

    selectedHandler(request, response).catch(reject);
    if (body) {
      request.end(JSON.stringify(body));
    } else {
      request.end();
    }
  });
}
