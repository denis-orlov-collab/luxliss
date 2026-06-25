import { access } from "node:fs/promises";

const requiredFiles = [
  "index.html",
  "admin.html",
  "app.js",
  "admin.js",
  "styles.css",
  "api/contacts.js",
  "api/events.js",
  "api/public-event.js",
  "api/json.js",
  "lib/event-store.mjs",
  "lib/google-sheets.mjs",
  "vercel.json"
];

await Promise.all(requiredFiles.map((file) => access(file)));
console.log("Build check passed");
