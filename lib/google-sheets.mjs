import { createSign } from "node:crypto";

const tokenUrl = "https://oauth2.googleapis.com/token";
const sheetsScope = "https://www.googleapis.com/auth/spreadsheets";

export async function appendContactToGoogleSheets(contact) {
  if (process.env.GOOGLE_SHEETS_WEBHOOK_URL) {
    return appendViaWebhook(contact);
  }

  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_SHEET_ID) {
    return appendViaSheetsApi(contact);
  }

  return { configured: false, saved: false };
}

export function canUseGoogleSheetsApi() {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_SHEET_ID);
}

export async function appendEventToGoogleSheets(event) {
  if (!canUseGoogleSheetsApi()) {
    return { configured: false, saved: false };
  }

  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const accessToken = await getAccessToken(credentials);
  const sheetName = process.env.GOOGLE_EVENTS_SHEET_TAB || "Events";
  const range = encodeURIComponent(`${sheetName}!A:J`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${process.env.GOOGLE_SHEET_ID}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      values: [
        [
          event.createdAt,
          event.id,
          event.title,
          event.code || "",
          event.folderPath || "",
          event.fileUrl || "",
          event.fileName || "",
          event.status,
          event.source
        ]
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Google Events sheet append failed with ${response.status}: ${await response.text()}`);
  }

  return { configured: true, saved: true, mode: "sheets-api" };
}

export async function readEventsFromGoogleSheets() {
  if (!canUseGoogleSheetsApi()) {
    return { configured: false, events: [] };
  }

  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const accessToken = await getAccessToken(credentials);
  const sheetName = process.env.GOOGLE_EVENTS_SHEET_TAB || "Events";
  const range = encodeURIComponent(`${sheetName}!A2:I`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${process.env.GOOGLE_SHEET_ID}/values/${range}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!response.ok) {
    throw new Error(`Google Events sheet read failed with ${response.status}: ${await response.text()}`);
  }

  const payload = await response.json();
  const events = (payload.values || [])
    .map(([createdAt, id, title, code, folderPath, fileUrl, fileName, status, source]) => ({
      createdAt: createdAt || "",
      id: id || title,
      title: title || "",
      code: code || "",
      folderPath: folderPath || "",
      fileUrl: fileUrl || "",
      fileName: fileName || title || "",
      status: status || "active",
      source: source || "google-sheets"
    }))
    .filter((event) => event.title);

  return { configured: true, events };
}

async function appendViaWebhook(contact) {
  const response = await fetch(process.env.GOOGLE_SHEETS_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.GOOGLE_SHEETS_WEBHOOK_TOKEN
        ? { Authorization: `Bearer ${process.env.GOOGLE_SHEETS_WEBHOOK_TOKEN}` }
        : {})
    },
    body: JSON.stringify({ event: "contact.created", contact })
  });

  if (!response.ok) {
    throw new Error(`Google Sheets webhook failed with ${response.status}`);
  }

  return { configured: true, saved: true, mode: "webhook" };
}

async function appendViaSheetsApi(contact) {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const accessToken = await getAccessToken(credentials);
  const sheetName = process.env.GOOGLE_SHEET_TAB || "Contacts";
  const range = encodeURIComponent(`${sheetName}!A:I`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${process.env.GOOGLE_SHEET_ID}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      values: [
        [
          contact.createdAt,
          contact.id,
          contact.event || "",
          contact.eventCode || "",
          contact.name,
          contact.email,
          contact.phone || "",
          contact.message || "",
          contact.source || "",
          "contact.created"
        ]
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Google Sheets API failed with ${response.status}: ${await response.text()}`);
  }

  return { configured: true, saved: true, mode: "sheets-api" };
}

async function getAccessToken(credentials) {
  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt(
    {
      alg: "RS256",
      typ: "JWT"
    },
    {
      iss: credentials.client_email,
      scope: sheetsScope,
      aud: tokenUrl,
      exp: now + 3600,
      iat: now
    },
    credentials.private_key
  );

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });

  if (!response.ok) {
    throw new Error(`Google OAuth failed with ${response.status}: ${await response.text()}`);
  }

  const token = await response.json();
  return token.access_token;
}

function signJwt(header, payload, privateKey) {
  const encodedHeader = base64Url(JSON.stringify(header));
  const encodedPayload = base64Url(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(privateKey.replaceAll("\\n", "\n"));
  return `${signingInput}.${base64Url(signature)}`;
}

function base64Url(value) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return buffer.toString("base64").replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
