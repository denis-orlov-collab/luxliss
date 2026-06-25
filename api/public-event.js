import { findEventByCode } from "../lib/event-store.mjs";

export default async function handler(request, response) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Access-Control-Allow-Origin", "*");

  const url = new URL(request.url || "/api/public-event", "https://contact-collector-vercel.vercel.app");
  const code = url.searchParams.get("code");
  const event = await findEventByCode(code);

  if (!event) {
    response.status(404).end(JSON.stringify({ error: "Event not found" }));
    return;
  }

  response.status(200).end(
    JSON.stringify({
      event: {
        title: event.title,
        code: event.code
      }
    })
  );
}
