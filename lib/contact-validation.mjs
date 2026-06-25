const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeContact(input) {
  const contact = {
    event: stringValue(input.event || input.eventName || input.eventTitle || input.campaign),
    eventCode: stringValue(input.eventCode || input.code),
    name: stringValue(input.name),
    email: stringValue(input.email).toLowerCase(),
    phone: stringValue(input.phone),
    message: stringValue(input.message),
    source: stringValue(input.source) || "api"
  };

  const errors = [];
  if (contact.name.length < 2) {
    errors.push("name must contain at least 2 characters");
  }
  if (!emailPattern.test(contact.email)) {
    errors.push("email must be valid");
  }
  if (contact.event.length > 160) {
    errors.push("event must be 160 characters or less");
  }
  if (contact.eventCode.length > 80) {
    errors.push("eventCode must be 80 characters or less");
  }
  if (contact.message.length > 1000) {
    errors.push("message must be 1000 characters or less");
  }

  return { contact, errors };
}

function stringValue(value) {
  return typeof value === "string" ? value.trim() : "";
}
