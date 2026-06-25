# Сбор контактов

Мини-проект для Vercel: форма на главной странице отправляет заявки в JSON API.

## API

### `POST /api/contacts`

Принимает JSON:

```json
{
  "event": "Webinar Luxliss",
  "name": "Ivan Petrov",
  "email": "ivan@example.com",
  "phone": "+380501112233",
  "message": "Need details",
  "source": "website"
}
```

Ответ `201`:

```json
{
  "ok": true,
  "contact": {
    "id": "...",
    "createdAt": "...",
    "event": "Webinar Luxliss",
    "name": "Ivan Petrov",
    "email": "ivan@example.com",
    "phone": "+380501112233",
    "message": "Need details",
    "source": "website"
  },
  "sheets": {
    "configured": false,
    "saved": false
  },
  "forwarded": false
}
```

### `GET /api/json`

Возвращает JSON-контракт интеграции: endpoint, обязательные поля и пример payload.

### `GET /api/events`

Возвращает список мероприятий для админки. Требует:

```text
Authorization: Bearer <ADMIN_API_TOKEN>
```

### `POST /api/events`

Создаёт мероприятие и сохраняет его в лист `Events`, если настроен прямой доступ к Google Sheets.

```json
{
  "title": "Webinar Luxliss",
  "folderPath": "https://drive.google.com/drive/folders/...",
  "fileUrl": "https://drive.google.com/file/d/.../view",
  "fileName": "Webinar Luxliss"
}
```

Админка доступна по `/admin.html`. Токен сохраняется в браузере, поэтому после перезагрузки повторный вход не нужен, если токен не изменился.

### `POST /api/webhook`

Алиас для `POST /api/contacts`, удобен для внешних интеграций.

### `GET /api/contacts`

Возвращает сохранённые заявки из временного хранилища. Требует:

```text
Authorization: Bearer <CONTACT_API_TOKEN>
```

## Переменные окружения

- `CONTACT_API_TOKEN` - токен для чтения заявок через `GET /api/contacts`.
- `ADMIN_API_TOKEN` - токен админки и `/api/events`. Если не задан, используется `CONTACT_API_TOKEN`.
- `GOOGLE_SHEETS_WEBHOOK_URL` - URL Google Apps Script Web App для записи строки в Google Sheets.
- `GOOGLE_SHEETS_WEBHOOK_TOKEN` - необязательный bearer-токен для Apps Script.
- `GOOGLE_SERVICE_ACCOUNT_JSON` - JSON service account Google Cloud, если пишем напрямую через Sheets API.
- `GOOGLE_SHEET_ID` - id Google таблицы для прямой записи через Sheets API.
- `GOOGLE_SHEET_TAB` - лист таблицы, по умолчанию `Contacts`.
- `GOOGLE_EVENTS_SHEET_TAB` - лист мероприятий, по умолчанию `Events`.
- `FORWARD_WEBHOOK_URL` - внешний URL, куда пересылать событие `contact.created`.
- `FORWARD_WEBHOOK_TOKEN` - необязательный bearer-токен для внешнего webhook.

## Команды

```bash
pnpm test
pnpm build
pnpm deploy
```

Для постоянного сохранения включите Google Sheets через `GOOGLE_SHEETS_WEBHOOK_URL` или через `GOOGLE_SERVICE_ACCOUNT_JSON` + `GOOGLE_SHEET_ID`. Текущее `/tmp`-хранилище остаётся только как локальная копия и не гарантирует долгую сохранность данных на serverless-платформе.
