const payloadExample = {
  event: "Webinar Luxliss",
  eventCode: "webinar-luxliss",
  name: "Ivan Petrov",
  email: "ivan@example.com",
  phone: "+380501112233",
  message: "Need details",
  source: "website"
};

export default function handler(request, response) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Access-Control-Allow-Origin", "*");

  response.status(200).end(
    JSON.stringify({
      endpoint: "/api/contacts",
      webhookAlias: "/api/webhook",
      method: "POST",
      contentType: "application/json",
      required: ["name", "email"],
      optional: ["event", "eventCode", "phone", "message", "source"],
      aliases: {
        event: ["event", "eventName", "eventTitle", "campaign"]
      },
      example: payloadExample
    })
  );
}
