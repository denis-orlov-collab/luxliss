import { BloggerContact, BloggerEvent } from './types';

/**
 * Creates a new Google Spreadsheet titled "Blogger Contacts" on the user's Drive.
 * If folderId is provided, it is created inside that folder.
 * Initializes the first sheet with a clean header row.
 */
export async function createBloggerSpreadsheet(accessToken: string, folderId?: string, title: string = 'Blogger Contacts'): Promise<{ id: string; url: string }> {
  if (folderId) {
    try {
      // Create via Google Drive API inside the folder
      const driveUrl = 'https://www.googleapis.com/drive/v3/files';
      const driveBody = {
        name: title,
        mimeType: 'application/vnd.google-apps.spreadsheet',
        parents: [folderId]
      };
      
      const driveResponse = await fetch(driveUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(driveBody)
      });

      if (!driveResponse.ok) {
        const errorText = await driveResponse.text();
        throw new Error(`Failed to create spreadsheet in folder: ${errorText}`);
      }

      const driveResult = await driveResponse.json();
      const spreadsheetId = driveResult.id;
      const spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

      // Initialize the sheet title and headers
      try {
        // Fetch sheets to find default sheet properties
        const getUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`;
        const getResponse = await fetch(getUrl, {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        });
        
        let defaultSheetTitle = 'Sheet1';
        let defaultSheetId = 0;
        
        if (getResponse.ok) {
          const spreadsheetMeta = await getResponse.json();
          if (spreadsheetMeta.sheets && spreadsheetMeta.sheets.length > 0) {
            defaultSheetTitle = spreadsheetMeta.sheets[0].properties.title;
            defaultSheetId = spreadsheetMeta.sheets[0].properties.sheetId;
          }
        }

        // Rename first sheet to "Submissions" and add "Events" sheet
        const batchUpdateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`;
        const batchUpdateBody = {
          requests: [
            {
              updateSheetProperties: {
                properties: {
                  sheetId: defaultSheetId,
                  title: 'Submissions'
                },
                fields: 'title'
              }
            },
            {
              addSheet: {
                properties: {
                  title: 'Events'
                }
              }
            }
          ]
        };

        await fetch(batchUpdateUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(batchUpdateBody)
        });

        // Write headers to Submissions sheet
        const valuesUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Submissions!A1:F1?valueInputOption=USER_ENTERED`;
        const headersBody = {
          values: [
            ['Blogger Name', 'Blogger Phone', 'Manager Name', 'Manager Phone', 'Event Code', 'Submitted At']
          ]
        };

        await fetch(valuesUrl, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(headersBody)
        });

        // Write headers to Events sheet
        const eventValuesUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Events!A1:F1?valueInputOption=USER_ENTERED`;
        const eventHeadersBody = {
          values: [
            ['Event Name', 'City', 'Start Date', 'End Date', 'Event Code', 'Created At']
          ]
        };

        await fetch(eventValuesUrl, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(eventHeadersBody)
        });
      } catch (e) {
        console.error('Error setting up folder-based sheet headers, but file was created successfully:', e);
      }

      return {
        id: spreadsheetId,
        url: spreadsheetUrl
      };
    } catch (folderErr) {
      console.warn('Could not create spreadsheet inside custom folder (expected if drive.file permissions are restricted). Falling back to creating in root...', folderErr);
    }
  }

  // Fallback: standard Sheets API creation in the root of Drive
  const url = 'https://sheets.googleapis.com/v4/spreadsheets';
  const body = {
    properties: {
      title: title
    },
    sheets: [
      {
        properties: {
          title: 'Submissions',
          gridProperties: {
            frozenRowCount: 1
          }
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              {
                values: [
                  { 
                    userEnteredValue: { stringValue: 'Blogger Name' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Blogger Phone' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Manager Name' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Manager Phone' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Event Code' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Submitted At' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        properties: {
          title: 'Events',
          gridProperties: {
            frozenRowCount: 1
          }
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              {
                values: [
                  { 
                    userEnteredValue: { stringValue: 'Event Name' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'City' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Start Date' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'End Date' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Event Code' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  },
                  { 
                    userEnteredValue: { stringValue: 'Created At' },
                    userEnteredFormat: { textFormat: { bold: true } }
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create spreadsheet: ${errorText}`);
  }

  const result = await response.json();
  return {
    id: result.spreadsheetId,
    url: result.spreadsheetUrl
  };
}

/**
 * Appends a list of blogger contacts to the Google Spreadsheet.
 */
export async function appendBloggerContacts(
  accessToken: string,
  spreadsheetId: string,
  contacts: BloggerContact[]
): Promise<void> {
  const range = 'Submissions!A1';
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`;

  const values = contacts.map(contact => [
    contact.bloggerName,
    contact.bloggerPhone,
    contact.managerName || '',
    contact.managerPhone || '',
    contact.eventCode || '',
    new Date(contact.submittedAt).toLocaleString()
  ]);

  const body = {
    values
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to append contact rows: ${errorText}`);
  }
}

/**
 * Validates if the spreadsheet with the given ID exists and is accessible.
 */
export async function validateSpreadsheet(accessToken: string, spreadsheetId: string): Promise<boolean> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetId`;

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });
    
    if (response.status === 401) {
      throw new Error('AUTH_EXPIRED');
    }
    
    return response.ok;
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
      throw err;
    }
    console.error('Error validating spreadsheet:', err);
    return false;
  }
}

/**
 * Appends a list of events to the Google Spreadsheet's "Events" sheet.
 */
export async function appendBloggerEvents(
  accessToken: string,
  spreadsheetId: string,
  events: BloggerEvent[]
): Promise<void> {
  if (events.length === 0) return;
  const range = 'Events!A1';
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`;

  const values = events.map(evt => [
    evt.name,
    evt.city,
    evt.startDate,
    evt.endDate,
    evt.eventCode,
    evt.createdAt ? new Date(evt.createdAt).toLocaleString() : ''
  ]);

  const body = {
    values
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text();
    
    // If the Events sheet tab doesn't exist, let's try to automatically create it and retry!
    if (errorText.includes('range') || errorText.includes('Events') || response.status === 400) {
      try {
        console.log('Events sheet tab might be missing. Attempting to create it...');
        const batchUpdateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`;
        const batchUpdateBody = {
          requests: [
            {
              addSheet: {
                properties: {
                  title: 'Events',
                  gridProperties: {
                    frozenRowCount: 1
                  }
                }
              }
            }
          ]
        };

        const addResponse = await fetch(batchUpdateUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(batchUpdateBody)
        });

        if (addResponse.ok) {
          // Write headers to the new Events sheet tab
          const eventValuesUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Events!A1:F1?valueInputOption=USER_ENTERED`;
          const eventHeadersBody = {
            values: [
              ['Event Name', 'City', 'Start Date', 'End Date', 'Event Code', 'Created At']
            ]
          };

          await fetch(eventValuesUrl, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(eventHeadersBody)
          });

          // Retry the original append request!
          const retryResponse = await fetch(url, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
          });

          if (retryResponse.ok) {
            return; // Success on retry!
          }
        }
      } catch (createErr) {
        console.error('Failed to auto-create Events sheet on fallback:', createErr);
      }
    }
    
    throw new Error(`Failed to append event rows: ${errorText}`);
  }
}
