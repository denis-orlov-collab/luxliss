const form = document.querySelector("#contact-form");
const statusNode = document.querySelector("#status");
const eventInput = form.querySelector('[name="event"]');
const eventCodeInput = form.querySelector('[name="eventCode"]');

const eventCode = new URLSearchParams(window.location.search).get("event");
if (eventCode) {
  eventCodeInput.value = eventCode;
  loadEvent(eventCode).catch(() => {
    eventInput.value = eventCode;
  });
}

function setStatus(message, isError = false) {
  statusNode.textContent = message;
  statusNode.classList.toggle("error", isError);
}

async function loadEvent(code) {
  const response = await fetch(`/api/public-event?code=${encodeURIComponent(code)}`);
  if (!response.ok) {
    throw new Error("Event not found");
  }

  const result = await response.json();
  eventInput.value = result.event.title;
  eventInput.readOnly = true;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = form.querySelector("button");
  const payload = Object.fromEntries(new FormData(form).entries());

  submitButton.disabled = true;
  setStatus("Отправляем...");

  try {
    const response = await fetch("/api/contacts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Не удалось отправить заявку");
    }

    form.reset();
    setStatus("Заявка принята. Спасибо!");
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});
