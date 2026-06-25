export interface BloggerContact {
  id?: string;
  bloggerName: string;
  bloggerPhone?: string;
  managerName?: string;
  managerPhone?: string;
  submittedAt: string;
  syncedToSheets?: boolean;
  eventCode?: string;
}

export interface BloggerEvent {
  id?: string;
  name: string;
  city: string;
  startDate: string;
  endDate: string;
  eventCode: string; // Unique alphanumeric code
  createdAt: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
}

export interface SheetsConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  lastSyncedAt?: string;
  customDomain?: string;
  folderIdOrUrl?: string;
}
