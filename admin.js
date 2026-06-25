const tokenForm = document.querySelector("#token-form");
const eventForm = document.querySelector("#event-form");
const toolbar = document.querySelector("#admin-toolbar");
const statusNode = document.querySelector("#admin-status");
const listNode = document.querySelector("#events-list");
const refreshButton = document.querySelector("#refresh-button");
const logoutButton = document.querySelector("#logout-button");

let token = localStorage.getItem("contactCollectorAdminToken") || "";

function setStatus(message, isError = false) {
  statusNode.textContent = message;
  statusNode.classList.toggle("error", isError);
}

function setAuthenticated(isAuthenticated) {
  tokenForm.classList.toggle("hidden", isAuthenticated);
  eventForm.classList.toggle("hidden", !isAuthenticated);
  toolbar.classList.toggle("hidden", !isAuthenticated);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "API request failed");
  }

  return payload;
}

function renderEvents(events) {
  const origin = window.location.origin;
  listNode.innerHTML = "";
  for (const event of events) {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = event.title;
    item.append(title);

    if (event.code) {
      const publicLink = document.createElement("a");
      publicLink.href = `${origin}/?event=${encodeURIComponent(event.code)}`;
      publicLink.target = "_blank";
      publicLink.rel = "noreferrer";
      publicLink.textContent = `Ссылка анкеты: ${publicLink.href}`;
      item.append(publicLink);
    }

    if (event.folderPath) {
      const folder = document.createElement("span");
      folder.textContent = `Папка: ${event.folderPath}`;
      item.append(folder);
    }

    if (event.fileUrl) {
      const link = document.createElement("a");
      link.href = event.fileUrl;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = event.fileName || "Файл мероприятия";
      item.append(link);
    } else if (event.fileName) {
      const file = document.createElement("span");
      file.textContent = `Файл: ${event.fileName}`;
      item.append(file);
    }

    listNode.append(item);
  }
}

async function loadEvents() {
  const result = await api("/api/events");
  renderEvents(result.events);
  setAuthenticated(true);
  setStatus(result.sheets.configured ? "Список загружен из Google Sheets." : "Список загружен из временного хранилища.");
}

tokenForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  token = new FormData(tokenForm).get("token").trim();
  localStorage.setItem("contactCollectorAdminToken", token);

  try {
    await loadEvents();
  } catch (error) {
    localStorage.removeItem("contactCollectorAdminToken");
    setStatus(error.message, true);
  }
});

eventForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(eventForm);
  const title = formData.get("title").trim();
  const code = formData.get("code").trim();
  const folderPath = formData.get("folderPath").trim();
  const fileUrl = formData.get("fileUrl").trim();
  const fileName = formData.get("fileName").trim() || title;

  try {
    await api("/api/events", {
      method: "POST",
      body: JSON.stringify({ title, code, folderPath, fileUrl, fileName, source: "admin" })
    });
    eventForm.reset();
    await loadEvents();
    setStatus("Мероприятие сохранено.");
  } catch (error) {
    setStatus(error.message, true);
  }
});

refreshButton.addEventListener("click", () => {
  loadEvents().catch((error) => setStatus(error.message, true));
});

logoutButton.addEventListener("click", () => {
  token = "";
  localStorage.removeItem("contactCollectorAdminToken");
  renderEvents([]);
  setAuthenticated(false);
  setStatus("Вы вышли.");
});

if (token) {
  loadEvents().catch(() => {
    localStorage.removeItem("contactCollectorAdminToken");
    setAuthenticated(false);
  });
}
