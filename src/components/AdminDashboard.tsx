import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Database, 
  FileSpreadsheet, 
  QrCode, 
  RefreshCw, 
  Search, 
  ExternalLink, 
  Copy, 
  Check, 
  LogOut, 
  Plus, 
  AlertCircle, 
  CheckCircle,
  FileDown,
  Calendar,
  MapPin,
  Trash2,
  X,
  Sparkles,
  Download
} from 'lucide-react';
import { BloggerContact, BloggerEvent, SheetsConfig } from '../types';
import { db, logout } from '../firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc,
  addDoc,
  deleteDoc
} from 'firebase/firestore';
import { createBloggerSpreadsheet, appendBloggerContacts, validateSpreadsheet, appendBloggerEvents } from '../sheets';
import QRCode from 'qrcode';

interface AdminDashboardProps {
  user: any;
  accessToken: string;
  theme?: 'light' | 'dark';
}

export default function AdminDashboard({ user, accessToken, theme = 'light' }: AdminDashboardProps) {
  const isLight = theme === 'light';
  // Database states
  const [contacts, setContacts] = useState<BloggerContact[]>([]);
  const [events, setEvents] = useState<BloggerEvent[]>([]);
  const [sheetsConfig, setSheetsConfig] = useState<SheetsConfig | null>(null);
  const [customDomain, setCustomDomain] = useState('');
  const [driveFolderInput, setDriveFolderInput] = useState('');
  const [isSavingDomain, setIsSavingDomain] = useState(false);

  // View & Nav states
  const [activeTab, setActiveTab] = useState<'contacts' | 'events' | 'sheets'>('contacts');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [isSpreadsheetValid, setIsSpreadsheetValid] = useState(true);
  const [isCreatingEventSheet, setIsCreatingEventSheet] = useState<string | null>(null);

  // Form states for creating events
  const [eventName, setEventName] = useState('');
  const [eventCity, setEventCity] = useState('');
  const [eventStartDate, setEventStartDate] = useState('');
  const [eventEndDate, setEventEndDate] = useState('');
  const [eventCode, setEventCode] = useState('');

  // Notifications
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  
  // Link copied triggers
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEventLink, setCopiedEventLink] = useState<string | null>(null);

  // Event QR Modal
  const [selectedEventForQr, setSelectedEventForQr] = useState<BloggerEvent | null>(null);

  const appUrl = window.location.origin;
  const modalQrCanvasRef = useRef<HTMLCanvasElement>(null);

  // 1. Fetch contacts in real-time from Firestore
  useEffect(() => {
    const q = query(collection(db, 'contacts'), orderBy('submittedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedContacts: BloggerContact[] = [];
      snapshot.forEach((doc) => {
        loadedContacts.push({ id: doc.id, ...doc.data() } as BloggerContact);
      });
      setContacts(loadedContacts);
    });

    return () => unsubscribe();
  }, []);

  // 2. Fetch events in real-time from Firestore
  useEffect(() => {
    const q = query(collection(db, 'events'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedEvents: BloggerEvent[] = [];
      snapshot.forEach((doc) => {
        loadedEvents.push({ id: doc.id, ...doc.data() } as BloggerEvent);
      });
      setEvents(loadedEvents);
    });

    return () => unsubscribe();
  }, []);

  // 3. Load Sheets Config from Firestore
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const configDoc = await getDoc(doc(db, 'config', 'sheets'));
        if (configDoc.exists()) {
          const data = configDoc.data() as SheetsConfig;
          if (data.customDomain) {
            setCustomDomain(data.customDomain);
          }
          if (data.folderIdOrUrl) {
            setDriveFolderInput(data.folderIdOrUrl);
          }
          
          if (data.spreadsheetId) {
            setSheetsConfig(data);
            // Verify if the sheet is still accessible/exists on Google Drive
            try {
              const isValid = await validateSpreadsheet(accessToken, data.spreadsheetId);
              setIsSpreadsheetValid(isValid);
              if (!isValid) {
                console.warn('Previously configured Google Sheet was not found or is inaccessible.');
              }
            } catch (err: any) {
              if (err.message === 'AUTH_EXPIRED') {
                logout();
                return;
              }
              setIsSpreadsheetValid(false);
            }
          } else {
            setSheetsConfig(data);
            setIsSpreadsheetValid(true);
          }
        }
      } catch (err) {
        console.error('Error loading sheets config:', err);
      }
    };

    if (accessToken) {
      loadConfig();
    }
  }, [accessToken]);

  // 4. Modal QR Renderer Trigger
  useEffect(() => {
    if (selectedEventForQr && modalQrCanvasRef.current) {
      const base = customDomain || appUrl;
      const targetUrl = `${base}?event=${encodeURIComponent(selectedEventForQr.eventCode)}`;
      QRCode.toCanvas(
        modalQrCanvasRef.current,
        targetUrl,
        {
          width: 220,
          margin: 2,
          color: {
            dark: '#000000',
            light: '#ffffff'
          }
        },
        (error) => {
          if (error) console.error('Failed to generate modal QR Code:', error);
        }
      );
    }
  }, [selectedEventForQr]);

  // 5. Auto-generate event code on name/city fill
  useEffect(() => {
    if (!eventName.trim()) {
      return;
    }
    
    const ukToLa: { [key: string]: string } = {
      'а':'A', 'б':'B', 'в':'V', 'г':'H', 'ґ':'G', 'д':'D', 'е':'E', 'є':'YE', 'ж':'ZH', 'з':'Z', 'и':'Y', 'і':'I', 'ї':'YI', 'й':'Y',
      'к':'K', 'л':'L', 'м':'M', 'н':'N', 'о':'O', 'п':'P', 'р':'R', 'с':'S', 'т':'T', 'у':'U', 'ф':'F', 'х':'KH', 'ц':'TS', 'ч':'CH',
      'ш':'SH', 'щ':'SHCH', 'ю':'YU', 'я':'YA', 'ь':'', 'ъ':'', '\'':'',
      'А':'A', 'Б':'B', 'В':'V', 'Г':'H', 'Ґ':'G', 'Д':'D', 'Е':'E', 'Є':'YE', 'Ж':'ZH', 'З':'Z', 'И':'Y', 'І':'I', 'Ї':'YI', 'Й':'Y',
      'К':'K', 'Л':'L', 'М':'M', 'Н':'N', 'О':'O', 'П':'P', 'Р':'R', 'С':'S', 'Т':'T', 'У':'U', 'Ф':'F', 'Х':'KH', 'Ц':'TS', 'Ч':'CH',
      'Ш':'SH', 'Щ':'SHCH', 'Ю':'YU', 'Я':'YA'
    };
    
    let convertedName = eventName.split('').map(char => ukToLa[char] || char).join('');
    let cleanName = convertedName.toUpperCase().replace(/[^A-Z0-9]/g, '');
    let namePart = cleanName.substring(0, 6);
    
    let cityPart = '';
    if (eventCity) {
      let convertedCity = eventCity.split('').map(char => ukToLa[char] || char).join('');
      cityPart = convertedCity.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 3);
    }
    
    const yearSuffix = new Date().getFullYear().toString().substring(2); // "26"
    const suggested = `${namePart}${cityPart ? '_' + cityPart : ''}_${yearSuffix}`;
    
    if (!eventCode || eventCode.length < 4 || eventCode.endsWith('_26')) {
      setEventCode(suggested);
    }
  }, [eventName, eventCity]);

  // Handle Event Creation
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !eventCity.trim() || !eventStartDate || !eventEndDate || !eventCode.trim()) {
      setActionError('Будь ласка, заповніть усі обов\'язкові поля для події.');
      return;
    }

    setIsCreatingEvent(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const formattedCode = eventCode.trim().toUpperCase();

      // Ensure code uniqueness in list
      const isDuplicate = events.some(evt => evt?.eventCode === formattedCode);
      if (isDuplicate) {
        setActionError(`Код заходу "${formattedCode}" вже використовується. Виберіть інший унікальний код.`);
        setIsCreatingEvent(false);
        return;
      }

      const eventData: Omit<BloggerEvent, 'id'> = {
        name: eventName.trim(),
        city: eventCity.trim(),
        startDate: eventStartDate,
        endDate: eventEndDate,
        eventCode: formattedCode,
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'events'), eventData);
      
      let eventSheetUrl = '';
      
      // Sync to Google Sheet if connected, and auto-create event sheet
      if (sheetsConfig?.spreadsheetId) {
        try {
          await appendBloggerEvents(accessToken, sheetsConfig.spreadsheetId, [{
            ...eventData
          }]);
          
          // Auto-create Event Sheet
          try {
            const folderId = sheetsConfig.folderIdOrUrl ? extractFolderId(sheetsConfig.folderIdOrUrl) : undefined;
            const title = `Blogger Contacts: ${eventData.name} (${eventData.eventCode})`;
            const result = await createBloggerSpreadsheet(accessToken, folderId || undefined, title);
            await updateDoc(docRef, {
              spreadsheetId: result.id,
              spreadsheetUrl: result.url
            });
            eventSheetUrl = result.url;
            setActionSuccess(`Захід "${eventName.trim()}" створено, автоматично згенеровано окрему Таблицю!`);
          } catch (sheetErr) {
             console.error('Error auto-creating event spreadsheet:', sheetErr);
             setActionSuccess(`Захід "${eventName.trim()}" створено в Спільній Базі, але окрему таблицю створити не вдалося.`);
          }
          
        } catch (sheetErr) {
          console.error('Error appending event to Google Sheet:', sheetErr);
          setActionSuccess(`Захід "${eventName.trim()}" створено в системі, але не вдалося додати до Google Таблиці.`);
        }
      } else {
        setActionSuccess(`Захід "${eventName.trim()}" успішно створено! (Google Таблиці не підключені)`);
      }

      setEventName('');
      setEventCity('');
      setEventStartDate('');
      setEventEndDate('');
      setEventCode('');
    } catch (err: any) {
      console.error('Error creating event:', err);
      setActionError(err?.message || 'Помилка при створенні події.');
    } finally {
      setIsCreatingEvent(false);
    }
  };

  // Generate random code for event
  const handleGenerateRandomCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setEventCode(result);
  };

  // Handle Event Deletion
  const handleDeleteEvent = async (eventId: string, name: string) => {
    if (!window.confirm(`Ви впевнені, що хочете видалити захід "${name}"?`)) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      await deleteDoc(doc(db, 'events', eventId));
      setActionSuccess(`Захід "${name}" успішно видалено.`);
    } catch (err: any) {
      console.error('Error deleting event:', err);
      setActionError(err?.message || 'Помилка при видаленні заходу.');
    }
  };

  // Count submissions for an event
  const getSubCount = (code: string) => {
    return contacts.filter(c => c.eventCode?.trim().toUpperCase() === code.trim().toUpperCase()).length;
  };

  // Helper to extract folder ID from Google Drive URL or ID
  const extractFolderId = (input: string): string => {
    const trimmed = input.trim();
    if (!trimmed) return '';
    const match = trimmed.match(/\/folders\/([a-zA-Z0-9-_]+)/);
    if (match && match[1]) {
      return match[1];
    }
    return trimmed;
  };

  // Handle Sheet Creation
  const handleCreateSheet = async () => {
    setIsCreatingSheet(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const folderId = extractFolderId(driveFolderInput);
      const title = 'Blogger Contacts: Спільна База';
      const result = await createBloggerSpreadsheet(accessToken, folderId || undefined, title);
      
      const configData: SheetsConfig = {
        spreadsheetId: result.id,
        spreadsheetUrl: result.url,
        lastSyncedAt: new Date().toISOString(),
        folderIdOrUrl: driveFolderInput.trim()
      };

      if (customDomain) {
        configData.customDomain = customDomain;
      }

      await setDoc(doc(db, 'config', 'sheets'), configData);
      setSheetsConfig(configData);
      setIsSpreadsheetValid(true);
      setActionSuccess('Google Таблицю створено та інтегровано!');

      if (contacts.length > 0) {
        await syncContactsToSheets(result.id, contacts);
      }

      if (events.length > 0) {
        try {
          await appendBloggerEvents(accessToken, result.id, events);
        } catch (eventErr) {
          console.error('Error syncing events to new Google Sheet:', eventErr);
        }
      }
    } catch (err: any) {
      console.error('Create sheet error:', err);
      setActionError(err?.message || 'Помилка при створенні Google Таблиці.');
    } finally {
      setIsCreatingSheet(false);
    }
  };

  // Helper to sync specific contacts
  const syncContactsToSheets = async (spreadsheetId: string, contactsToSync: BloggerContact[]) => {
    if (contactsToSync.length === 0) return;

    await appendBloggerContacts(accessToken, spreadsheetId, contactsToSync);

    for (const contact of contactsToSync) {
      if (contact.id) {
        await updateDoc(doc(db, 'contacts', contact.id), {
          syncedToSheets: true
        });
      }
    }
  };

  // Create dedicated spreadsheet for a specific event
  const handleCreateEventSheet = async (event: BloggerEvent) => {
    if (!event.id) return;
    setIsCreatingEventSheet(event.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      const folderId = sheetsConfig?.folderIdOrUrl ? extractFolderId(sheetsConfig.folderIdOrUrl) : undefined;
      const title = `Blogger Contacts: ${event.name} (${event.eventCode})`;
      
      const result = await createBloggerSpreadsheet(accessToken, folderId || undefined, title);

      // Save spreadsheet info to this specific Event in Firestore
      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        spreadsheetId: result.id,
        spreadsheetUrl: result.url
      });

      setActionSuccess(`Окрему Google Таблицю для заходу "${event.name}" створено!`);

      // Automatically sync any existing contacts for this specific event to its new sheet
      const eventContacts = contacts.filter(
        c => c.eventCode?.trim().toUpperCase() === event.eventCode.trim().toUpperCase()
      );

      if (eventContacts.length > 0) {
        try {
          await appendBloggerContacts(accessToken, result.id, eventContacts);
          
          for (const contact of eventContacts) {
            if (contact.id) {
              await updateDoc(doc(db, 'contacts', contact.id), {
                syncedToSheets: true
              });
            }
          }
          setActionSuccess(`Створено Google Таблицю для заходу "${event.name}" та автоматично імпортовано ${eventContacts.length} анкет(и)!`);
        } catch (syncErr) {
          console.error('Error syncing existing contacts to new event spreadsheet:', syncErr);
        }
      }
    } catch (err: any) {
      console.error('Error creating event sheet:', err);
      setActionError(err?.message || 'Помилка при створенні окремої Google Таблиці для заходу.');
    } finally {
      setIsCreatingEventSheet(null);
    }
  };

  // Trigger manual sync
  const handleSyncNow = async () => {
    if (!sheetsConfig) return;
    setIsSyncing(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const unsynced = contacts.filter(c => !c.syncedToSheets);
      
      if (unsynced.length === 0) {
        setActionSuccess('Усі поточні контакти вже синхронізовано з Google Таблицею!');
        return;
      }

      // Group unsynced contacts by spreadsheet ID:
      // - If a contact has an eventCode, and that event has a dedicated spreadsheetId, group it there.
      // - Otherwise, group it under the main global spreadsheet.
      const syncGroups: { [spreadsheetId: string]: BloggerContact[] } = {};
      const globalSpreadsheetId = sheetsConfig.spreadsheetId;

      for (const contact of unsynced) {
        let targetSpreadsheetId = globalSpreadsheetId;

        if (contact.eventCode) {
          const matchEvent = events.find(
            e => e.eventCode?.trim().toUpperCase() === contact.eventCode?.trim().toUpperCase()
          );
          if (matchEvent && matchEvent.spreadsheetId) {
            targetSpreadsheetId = matchEvent.spreadsheetId;
          }
        }

        if (targetSpreadsheetId) {
          if (!syncGroups[targetSpreadsheetId]) {
            syncGroups[targetSpreadsheetId] = [];
          }
          syncGroups[targetSpreadsheetId].push(contact);
        }
      }

      let totalSynced = 0;
      const errors: string[] = [];

      // Run sync for each spreadsheet group
      for (const [spreadsheetId, groupContacts] of Object.entries(syncGroups)) {
        try {
          await syncContactsToSheets(spreadsheetId, groupContacts);
          totalSynced += groupContacts.length;
        } catch (syncErr: any) {
          console.error(`Failed to sync to spreadsheet ${spreadsheetId}:`, syncErr);
          errors.push(syncErr?.message || `Помилка запису в таблицю (${spreadsheetId.substring(0, 8)}...)`);
        }
      }
      
      const updatedConfig = {
        ...sheetsConfig,
        lastSyncedAt: new Date().toISOString()
      };
      await setDoc(doc(db, 'config', 'sheets'), updatedConfig);
      setSheetsConfig(updatedConfig);
      
      if (errors.length > 0) {
        setActionError(`Синхронізація завершилась із помилками. Успішно додано анкет: ${totalSynced}. Помилки: ${errors.join(', ')}`);
      } else {
        setActionSuccess(`Успішно синхронізовано нових анкет: ${totalSynced}`);
      }
    } catch (err: any) {
      console.error('Sync error:', err);
      setActionError(err?.message || 'Помилка синхронізації.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveDomain = async (domainValue: string) => {
    setIsSavingDomain(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      let cleanDomain = domainValue.trim().replace(/\/$/, ''); // strip trailing slash
      if (cleanDomain && !/^https?:\/\//i.test(cleanDomain)) {
        cleanDomain = 'https://' + cleanDomain;
      }
      
      const configRef = doc(db, 'config', 'sheets');
      const configDoc = await getDoc(configRef);
      
      let configData: any = {
        customDomain: cleanDomain
      };

      if (configDoc.exists()) {
        configData = {
          ...configDoc.data(),
          customDomain: cleanDomain
        };
      } else {
        configData = {
          spreadsheetId: '',
          spreadsheetUrl: '',
          customDomain: cleanDomain
        };
      }

      await setDoc(configRef, configData);
      if (sheetsConfig) {
        setSheetsConfig({
          ...sheetsConfig,
          customDomain: cleanDomain
        });
      } else {
        setSheetsConfig(configData);
      }
      setCustomDomain(cleanDomain);
      setActionSuccess('Базовий домен успішно збережено!');
    } catch (err: any) {
      console.error('Save domain error:', err);
      setActionError(err?.message || 'Помилка при збереженні домену.');
    } finally {
      setIsSavingDomain(false);
    }
  };

  // Copy registration form link
  const handleCopyLink = () => {
    const base = customDomain || appUrl;
    navigator.clipboard.writeText(base);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Copy specific event link
  const handleCopyEventLink = (code: string) => {
    const base = customDomain || appUrl;
    const fullLink = `${base}?event=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(fullLink);
    setCopiedEventLink(code);
    setTimeout(() => setCopiedEventLink(null), 2000);
  };

  // Download QR code from modal
  const handleDownloadModalQr = (code: string) => {
    if (!modalQrCanvasRef.current) return;
    const dataUrl = modalQrCanvasRef.current.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `BloggerScout_EventQR_${code}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export CSV locally
  const handleExportCSV = () => {
    if (contacts.length === 0) return;
    
    const headers = ['Blogger Name', 'Blogger Phone', 'Manager Name', 'Manager Phone', 'Event Code', 'Submitted At'];
    const rows = contacts.map(c => [
      c.bloggerName,
      c.bloggerPhone,
      c.managerName || '',
      c.managerPhone || '',
      c.eventCode || '',
      new Date(c.submittedAt).toLocaleString()
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
      + [headers.join(','), ...rows.map(r => r.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n');
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Blogger_Contacts_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter contacts by query
  const filteredContacts = contacts.filter(contact => {
    const term = searchQuery.toLowerCase();
    return (
      contact.bloggerName.toLowerCase().includes(term) ||
      contact.bloggerPhone.toLowerCase().includes(term) ||
      (contact.managerName && contact.managerName.toLowerCase().includes(term)) ||
      (contact.managerPhone && contact.managerPhone.toLowerCase().includes(term)) ||
      (contact.eventCode && contact.eventCode.toLowerCase().includes(term))
    );
  });

  const unsyncedCount = contacts.filter(c => !c.syncedToSheets).length;

  return (
    <div className="space-y-6">
      {/* Top Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 bg-[#0A0A0A] border border-[#1A1A1A] rounded-sm">
        <div className="flex items-center gap-3.5">
          {user?.photoURL ? (
            <img src={user.photoURL} alt="Admin" className="w-10 h-10 rounded-full border border-[#c08d3e]/20" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-10 h-10 bg-[#c08d3e]/10 text-[#c08d3e] border border-[#c08d3e]/20 rounded-full flex items-center justify-center font-serif italic text-lg font-bold">
              {user?.displayName ? user.displayName[0] : 'A'}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-tight">{user?.displayName || 'Адміністратор системи'}</h2>
              <span className="px-1.5 py-0.5 bg-[#c08d3e]/5 text-[#c08d3e] text-[9px] font-mono uppercase tracking-widest rounded-sm border border-[#c08d3e]/15">Адміністратор</span>
            </div>
            <p className="text-[10px] text-neutral-300 font-mono mt-0.5">{user?.email}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className="flex items-center justify-center gap-2 px-4 py-2 border border-neutral-700 hover:border-rose-950 hover:bg-rose-950/20 text-xs text-white hover:text-rose-400 font-mono uppercase tracking-widest transition duration-200 cursor-pointer rounded-sm shrink-0 font-bold"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Вийти</span>
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-[#1A1A1A]">
        <button
          onClick={() => { setActiveTab('contacts'); setActionError(null); setActionSuccess(null); }}
          className={`px-5 py-3 text-xs uppercase tracking-wider font-mono font-bold border-b-2 transition cursor-pointer ${
            activeTab === 'contacts'
              ? 'border-[#c08d3e] text-[#c08d3e]'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          База контактів ({contacts.length})
        </button>
        <button
          onClick={() => { setActiveTab('events'); setActionError(null); setActionSuccess(null); }}
          className={`px-5 py-3 text-xs uppercase tracking-wider font-mono font-bold border-b-2 transition cursor-pointer ${
            activeTab === 'events'
              ? 'border-[#c08d3e] text-[#c08d3e]'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          Управління заходами ({events.length})
        </button>
        <button
          onClick={() => { setActiveTab('sheets'); setActionError(null); setActionSuccess(null); }}
          className={`px-5 py-3 text-xs uppercase tracking-wider font-mono font-bold border-b-2 transition cursor-pointer ${
            activeTab === 'sheets'
              ? 'border-[#c08d3e] text-[#c08d3e]'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          Google Sheets ({sheetsConfig ? 'ТАК' : 'НІ'})
        </button>
      </div>

      {/* Notifications banner inside workspace */}
      <AnimatePresence mode="wait">
        {actionError && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="p-3.5 bg-rose-500/5 border border-rose-500/20 text-rose-400 text-xs font-mono rounded-sm flex items-start gap-2 overflow-hidden"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </motion.div>
        )}
        {actionSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="p-3.5 bg-emerald-500/5 border border-emerald-500/20 text-emerald-400 text-xs font-mono rounded-sm flex items-start gap-2 overflow-hidden"
          >
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{actionSuccess}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Tab Area Container */}
      <div className="grid grid-cols-1 gap-6">
        {/* TAB 1: Contacts Database List */}
        {activeTab === 'contacts' && (
          <div className="space-y-4">
            <div className="p-6 bg-[#0A0A0A] border border-[#1A1A1A] rounded-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Реєстр анкет інфлюенсерів</h3>
                  <p className="text-[11px] text-neutral-400 uppercase mt-0.5 font-mono">База даних збережених контактів</p>
                </div>

                {contacts.length > 0 && (
                  <button
                    onClick={handleExportCSV}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-neutral-700 hover:border-neutral-500 bg-transparent text-white hover:text-white text-[10px] uppercase tracking-widest transition cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Експорт CSV</span>
                  </button>
                )}
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Пошук за ім'ям, менеджером, кодом заходу або номером телефона..."
                  className="w-full pl-11 pr-4 py-2.5 bg-black border border-[#222] focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e] rounded-sm text-white placeholder-neutral-500 text-xs font-mono transition outline-none"
                />
              </div>

              {/* Grid / Table list */}
              <div className="overflow-x-auto border border-[#1A1A1A]">
                <table className="w-full text-left text-xs text-neutral-200 font-mono">
                  <thead>
                    <tr className="bg-black border-b border-[#1A1A1A] text-neutral-300 text-[10px] uppercase tracking-wider">
                      <th className="px-4 py-3 font-medium">Блогер</th>
                      <th className="px-4 py-3 font-medium">Телефон</th>
                      <th className="px-4 py-3 font-medium">Ім'я Менеджера</th>
                      <th className="px-4 py-3 font-medium">Телефон (Менеджер)</th>
                      <th className="px-4 py-3 font-medium">Код заходу</th>
                      <th className="px-4 py-3 font-medium text-right">Статус Google</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#121212]">
                    {filteredContacts.length > 0 ? (
                      filteredContacts.map((contact) => (
                        <tr key={contact.id} className="hover:bg-[#0E0E0E] transition-colors">
                          <td className="px-4 py-3.5 text-white font-medium text-sm">{contact.bloggerName}</td>
                          <td className="px-4 py-3.5 text-[#c08d3e] font-semibold">{contact.bloggerPhone}</td>
                          <td className="px-4 py-3.5 text-white">
                            {contact.managerName ? (
                              <span>{contact.managerName}</span>
                            ) : (
                              <span className="text-neutral-500 italic">Прямий контакт</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-neutral-300">
                            {contact.managerPhone || <span className="text-neutral-500">—</span>}
                          </td>
                          <td className="px-4 py-3.5">
                            {contact.eventCode ? (
                              <span className="px-2 py-0.5 bg-[#c08d3e]/5 border border-[#c08d3e]/20 text-[#c08d3e] text-[10px] uppercase tracking-wider rounded-sm font-bold">
                                {contact.eventCode}
                              </span>
                            ) : (
                              <span className="text-neutral-500">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            {contact.syncedToSheets ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-500/5 px-2 py-0.5 border border-emerald-500/15 uppercase tracking-wide">
                                СИНХРОНІЗОВАНО
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-500 bg-amber-500/5 px-2 py-0.5 border border-amber-500/15 uppercase tracking-wide">
                                ТІЛЬКИ В БАЗІ
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-neutral-400 font-medium font-mono">
                          {searchQuery ? 'За вашим запитом нічого не знайдено' : 'Немає зареєстрованих контактів'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Events Management & QR Codes */}
        {activeTab === 'events' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Create Event Card */}
              <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-sm p-6 space-y-4">
                <div className="border-b border-[#1A1A1A] pb-3 mb-2">
                  <h3 className="text-xs uppercase tracking-widest text-[#c08d3e] font-mono font-bold">Створити Новий Захід</h3>
                  <p className="text-[10px] text-neutral-400 uppercase mt-0.5 font-mono">Для фільтрації та генерації QR</p>
                </div>

                <form onSubmit={handleCreateEvent} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] uppercase tracking-widest font-mono text-neutral-200 font-bold">Назва заходу *</label>
                    <input
                      type="text"
                      required
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                      placeholder="Наприклад: LUXLISS Masterclass 2026"
                      className="w-full px-3 py-2 bg-black border border-[#222] focus:border-[#c08d3e] rounded-sm text-xs font-mono text-white outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] uppercase tracking-widest font-mono text-neutral-200 font-bold">Місто проведення *</label>
                    <input
                      type="text"
                      required
                      value={eventCity}
                      onChange={(e) => setEventCity(e.target.value)}
                      placeholder="Наприклад: Київ, Львів, Одеса"
                      className="w-full px-3 py-2 bg-black border border-[#222] focus:border-[#c08d3e] rounded-sm text-xs font-mono text-white outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[9px] uppercase tracking-widest font-mono text-neutral-200 font-bold">Дата початку *</label>
                      <input
                        type="date"
                        required
                        value={eventStartDate}
                        onChange={(e) => setEventStartDate(e.target.value)}
                        className="w-full px-3 py-2 bg-black border border-[#222] focus:border-[#c08d3e] rounded-sm text-xs font-mono text-white outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] uppercase tracking-widest font-mono text-neutral-200 font-bold">Дата закінчення *</label>
                      <input
                        type="date"
                        required
                        value={eventEndDate}
                        onChange={(e) => setEventEndDate(e.target.value)}
                        className="w-full px-3 py-2 bg-black border border-[#222] focus:border-[#c08d3e] rounded-sm text-xs font-mono text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] uppercase tracking-widest font-mono text-neutral-200 font-bold flex justify-between">
                      <span>Унікальний код заходу *</span>
                      <button
                        type="button"
                        onClick={handleGenerateRandomCode}
                        className="text-[#c08d3e] hover:underline hover:text-white"
                      >
                        Згенерувати
                      </button>
                    </label>
                    <input
                      type="text"
                      required
                      value={eventCode}
                      onChange={(e) => setEventCode(e.target.value.toUpperCase())}
                      placeholder="CONF2026"
                      className="w-full px-3 py-2 bg-black border border-[#222] focus:border-[#c08d3e] rounded-sm text-xs font-mono text-white tracking-widest outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isCreatingEvent}
                    className="w-full py-2.5 px-4 border border-neutral-700 hover:border-[#c08d3e] hover:text-[#c08d3e] bg-transparent text-white font-mono text-xs uppercase tracking-widest transition duration-200 cursor-pointer disabled:opacity-40 rounded-sm flex items-center justify-center gap-2"
                  >
                    {isCreatingEvent ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>Створити Захід</span>
                  </button>
                </form>
              </div>

              {/* Domain Configuration Card */}
              <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-sm p-6 space-y-4">
                <div className="border-b border-[#1A1A1A] pb-3 mb-2">
                  <h3 className="text-xs uppercase tracking-widest text-[#c08d3e] font-mono font-bold">Налаштування Домену</h3>
                  <p className="text-[10px] text-neutral-400 uppercase mt-0.5 font-mono">Домен для генерації QR-кодів та посилань</p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-[9px] uppercase tracking-widest font-mono text-neutral-200 font-bold">Базовий URL / Домен сайту</label>
                    <input
                      type="url"
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                      placeholder={window.location.origin}
                      className="w-full px-3 py-2 bg-black border border-[#222] focus:border-[#c08d3e] rounded-sm text-xs font-mono text-white outline-none"
                    />
                    <p className="text-[9px] text-neutral-400 font-mono uppercase leading-relaxed">
                      Залиште пустим для використання поточного домену: {window.location.origin}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSaveDomain(customDomain)}
                    disabled={isSavingDomain}
                    className="w-full py-2 px-4 border border-neutral-700 hover:border-[#c08d3e] hover:text-[#c08d3e] bg-transparent text-white font-mono text-[10px] uppercase tracking-widest transition duration-200 cursor-pointer disabled:opacity-40 rounded-sm flex items-center justify-center"
                  >
                    {isSavingDomain ? 'Збереження...' : 'Зберегти Домен'}
                  </button>
                </div>
              </div>
            </div>

            {/* Events List Display (7 cols) */}
            <div className="lg:col-span-7 bg-[#0A0A0A] border border-[#1A1A1A] rounded-sm p-6 space-y-4">
              <div className="border-b border-[#1A1A1A] pb-3">
                <h3 className="text-xs uppercase tracking-widest text-white font-mono font-bold">Активні Заходи та Коди</h3>
                <p className="text-[10px] text-neutral-400 uppercase mt-0.5 font-mono">Генерація QR та відстеження реєстрацій</p>
              </div>

              {events.length > 0 ? (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                  {events.map((evt) => {
                    const submissionsCount = getSubCount(evt.eventCode);
                    const isCopied = copiedEventLink === evt.eventCode;
                    return (
                      <div
                        key={evt.id}
                        className="p-4 bg-black border border-[#151515] hover:border-[#c08d3e]/20 rounded-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4 transition-all"
                      >
                        <div className="space-y-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 bg-[#c08d3e]/5 border border-[#c08d3e]/20 text-[#c08d3e] text-[10px] font-bold uppercase tracking-widest rounded-sm font-mono">
                                {evt.eventCode}
                              </span>
                              <h4 className="text-sm font-serif italic text-white font-semibold">{evt.name}</h4>
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-neutral-300 font-mono mt-1">
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#c08d3e]" />
                                {evt.city}
                              </span>
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-[#c08d3e]" />
                                {new Date(evt.startDate).toLocaleDateString('uk-UA')} — {new Date(evt.endDate).toLocaleDateString('uk-UA')}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
                            <span className="text-[10px] text-neutral-200 font-mono uppercase tracking-wider font-semibold">
                              РЕЄСТРАЦІЙ ЗА КОДОМ: <span className="text-[#c08d3e] font-bold text-xs">{submissionsCount}</span>
                            </span>

                            {evt.spreadsheetUrl ? (
                              <a
                                href={evt.spreadsheetUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-mono border-b border-dashed border-emerald-400/50 hover:text-white hover:border-white transition-colors"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span>Google Таблиця заходу</span>
                              </a>
                            ) : (
                              sheetsConfig && sheetsConfig.spreadsheetId && (
                                <button
                                  onClick={() => handleCreateEventSheet(evt)}
                                  disabled={isCreatingEventSheet !== null}
                                  className="inline-flex items-center gap-1 text-[10px] text-[#c08d3e] hover:text-white font-mono border-b border-dashed border-[#c08d3e]/50 hover:border-white transition-colors cursor-pointer"
                                >
                                  {isCreatingEventSheet === evt.id ? (
                                    <RefreshCw className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Plus className="w-3 h-3" />
                                  )}
                                  <span>Створити окрему Google Таблицю</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {/* Event QR Action buttons */}
                        <div className="flex flex-wrap gap-2 md:self-center">
                          <button
                            onClick={() => setSelectedEventForQr(evt)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#c08d3e]/10 hover:bg-[#c08d3e]/25 border border-[#c08d3e]/30 text-[#c08d3e] font-mono text-[9px] uppercase tracking-widest transition cursor-pointer rounded-sm"
                            title="Показати QR-код події"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>QR Код</span>
                          </button>
                          <button
                            onClick={() => handleCopyEventLink(evt.eventCode)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-700 hover:border-neutral-500 text-white font-mono text-[9px] uppercase tracking-widest transition cursor-pointer rounded-sm"
                            title="Копіювати персональне посилання"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-400">Скопійовано</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-neutral-400" />
                                <span>Посилання</span>
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteEvent(evt.id!, evt.name)}
                            className="p-1.5 border border-transparent hover:border-rose-950 hover:text-rose-400 text-neutral-400 hover:text-rose-400 transition cursor-pointer rounded-sm"
                            title="Видалити захід"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-10 text-center border border-[#151515] bg-black/40 rounded-sm text-neutral-400 font-mono text-xs">
                  Заходи ще не створено. Використовуйте ліву форму, щоб додати унікальні події.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Google Sheets & Synchronization Settings */}
        {activeTab === 'sheets' && (
          <div className="max-w-2xl mx-auto w-full bg-[#0A0A0A] border border-[#1A1A1A] rounded-sm p-6 space-y-6">
            <div className="border-b border-[#1A1A1A] pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-xs uppercase tracking-widest text-[#c08d3e] font-mono font-bold">Інтеграція Google Sheets</h3>
                <p className="text-[10px] text-neutral-400 uppercase mt-0.5 font-mono">Автоматичний запис анкет на Google Диск</p>
              </div>

              {sheetsConfig && sheetsConfig.spreadsheetId ? (
                isSpreadsheetValid ? (
                  <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-500/5 px-2 py-0.5 border border-emerald-500/15 uppercase tracking-wider rounded-sm">
                    АКТИВНА
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[9px] font-bold text-amber-500 bg-amber-500/5 px-2 py-0.5 border border-amber-500/15 uppercase tracking-wider rounded-sm" title="Не вдалося отримати доступ до файлу таблиці. Перевірте підключення або увійдіть знову.">
                     ПОТРЕБУЄ УВАГИ
                  </span>
                )
              ) : (
                <span className="text-[9px] font-bold text-amber-500 bg-amber-500/5 px-2 py-0.5 border border-amber-500/15 uppercase tracking-wider rounded-sm">
                  НЕ ПІДКЛЮЧЕНО
                </span>
              )}
            </div>

            {/* Google Drive Folder ID/URL Input */}
            <div className="space-y-2 p-4 bg-black/60 border border-[#1A1A1A] rounded-sm">
              <label className="text-[10px] uppercase tracking-widest font-mono text-neutral-200 flex justify-between font-bold">
                <span>Посилання або ID папки Google Диску (Опціонально)</span>
                <span className="text-[9px] text-neutral-400 lowercase">якщо потрібно створити у певній папці</span>
              </label>
              <input
                type="text"
                value={driveFolderInput}
                onChange={(e) => setDriveFolderInput(e.target.value)}
                onBlur={async () => {
                  const trimmed = driveFolderInput.trim();
                  if (sheetsConfig) {
                    await setDoc(doc(db, 'config', 'sheets'), { folderIdOrUrl: trimmed }, { merge: true });
                    setSheetsConfig({ ...sheetsConfig, folderIdOrUrl: trimmed });
                  } else if (trimmed) {
                    await setDoc(doc(db, 'config', 'sheets'), { folderIdOrUrl: trimmed }, { merge: true });
                    // Re-fetch to get correct state if other fields exist in DB
                    const docSnap = await getDoc(doc(db, 'config', 'sheets'));
                    if (docSnap.exists()) {
                      setSheetsConfig(docSnap.data() as SheetsConfig);
                    }
                  }
                }}
                placeholder="https://drive.google.com/drive/folders/1A2B3C..."
                className="w-full px-3 py-2.5 bg-black border border-neutral-800 text-white font-mono text-xs focus:border-[#c08d3e] focus:outline-none placeholder-neutral-600 rounded-sm"
              />
              <p className="text-[10px] text-neutral-300 font-mono leading-relaxed">
                Якщо вказано посилання або ID папки, нова Google Таблиця буде автоматично створена <strong className="text-white">всередині цієї папки</strong> на вашому Google Диску, і в неї почнуть записуватися контакти.
              </p>
            </div>

            {sheetsConfig && sheetsConfig.spreadsheetId ? (
              <div className="space-y-6">
                <p className="text-xs text-neutral-200 leading-relaxed font-mono">
                  Записи автоматично додаються в хмару при заповненні форми, або ви можете зробити примусову синхронізацію в один клік нижче.
                </p>

                {!isSpreadsheetValid && (
                  <div className="p-3 bg-amber-500/5 border border-amber-500/20 rounded-sm flex items-start gap-2 text-[11px] text-amber-400 font-mono leading-relaxed">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                    <div>
                      <strong>Попередження:</strong> Не вдалося підтвердити доступність таблиці. Будь ласка, переконайтеся, що ваш обліковий запис Google авторизовано, або натисніть "Перестворити Таблицю".
                    </div>
                  </div>
                )}

                <div className="p-4 bg-black border border-[#151515] rounded-sm space-y-3 font-mono text-xs">
                  <div className="flex justify-between border-b border-[#111] pb-2">
                    <span className="text-neutral-400 font-bold">Назва файлу:</span>
                    <span className="text-white font-medium">Blogger Contacts</span>
                  </div>
                  <div className="flex justify-between border-b border-[#111] pb-2">
                    <span className="text-neutral-400 font-bold">ID таблиці:</span>
                    <span className="text-neutral-200 font-mono text-[10px] max-w-[220px] truncate select-all">{sheetsConfig.spreadsheetId}</span>
                  </div>
                  {sheetsConfig.folderIdOrUrl && (
                    <div className="flex justify-between border-b border-[#111] pb-2">
                      <span className="text-neutral-400 font-bold">ID папки Drive:</span>
                      <span className="text-neutral-200 font-mono text-[10px] max-w-[220px] truncate select-all">{extractFolderId(sheetsConfig.folderIdOrUrl)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1">
                    <span className="text-neutral-400 font-bold">Останнє оновлення:</span>
                    <span className="text-[#c08d3e] font-mono font-bold">{sheetsConfig.lastSyncedAt ? new Date(sheetsConfig.lastSyncedAt).toLocaleString('uk-UA') : '—'}</span>
                  </div>

                  <div className="pt-3 flex flex-wrap gap-x-6 gap-y-2">
                    <a
                      href={sheetsConfig.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#c08d3e] hover:text-white font-semibold text-xs border-b border-dashed border-[#c08d3e] hover:border-white transition-colors"
                    >
                      <span>Відкрити таблицю Google Sheets</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {sheetsConfig.folderIdOrUrl && (
                      <a
                        href={sheetsConfig.folderIdOrUrl.trim().startsWith('http') ? sheetsConfig.folderIdOrUrl.trim() : `https://drive.google.com/drive/folders/${extractFolderId(sheetsConfig.folderIdOrUrl)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#c08d3e] hover:text-white font-semibold text-xs border-b border-dashed border-[#c08d3e] hover:border-white transition-colors"
                      >
                        <span>Відкрити папку Google Диску</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    onClick={handleSyncNow}
                    disabled={isSyncing}
                    className="w-full py-2.5 px-4 bg-[#c08d3e]/10 hover:bg-[#c08d3e]/20 border border-[#c08d3e]/45 text-[#c08d3e] font-mono text-xs uppercase tracking-widest transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Синхронізувати ({unsyncedCount} нових)</span>
                  </button>
                  <button
                    onClick={handleCreateSheet}
                    disabled={isCreatingSheet}
                    className="w-full py-2.5 px-4 border border-neutral-700 hover:border-neutral-500 bg-transparent text-white font-mono text-xs uppercase tracking-widest transition cursor-pointer text-center"
                  >
                    {isCreatingSheet ? 'Створення...' : 'Перестворити Таблицю'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 space-y-4">
                <p className="text-xs text-neutral-200 font-mono leading-relaxed max-w-md mx-auto">
                  Система не підключена до Google Таблиці. Вкажіть папку (за бажанням) та створіть інтегровану таблицю на вашому Google Диску, щоб зберігати анкети.
                </p>
                <button
                  onClick={handleCreateSheet}
                  disabled={isCreatingSheet}
                  className="inline-flex items-center gap-2 px-6 py-3 border border-[#c08d3e] bg-[#c08d3e]/10 hover:bg-[#c08d3e]/20 text-[#c08d3e] font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer rounded-sm"
                >
                  {isCreatingSheet ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>Створити Google Таблицю</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* EVENT QR CODE MODAL OVERLAY */}
      <AnimatePresence>
        {selectedEventForQr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-sm bg-[#0A0A0A] border border-[#222] rounded-sm p-6 space-y-4"
            >
              {/* Close Button */}
              <button
                onClick={() => setSelectedEventForQr(null)}
                className="absolute top-4 right-4 p-1 text-[#666] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>

              <div className="text-center space-y-1.5 pb-2 border-b border-[#1A1A1A]">
                <h3 className="text-sm font-serif italic text-white font-bold">{selectedEventForQr.name}</h3>
                <p className="text-[10px] text-[#c08d3e] font-mono uppercase tracking-widest font-bold">
                  КОД: {selectedEventForQr.eventCode}
                </p>
              </div>

              {/* QR Code Canvas Frame */}
              <div className="flex flex-col items-center justify-center py-4">
                <div className="p-3 bg-white rounded-sm shadow-2xl mb-4">
                  <canvas ref={modalQrCanvasRef} className="w-48 h-48 object-contain" />
                </div>

                <p className="text-[11px] text-[#888] font-mono leading-relaxed px-4 text-center">
                  Блогери, які відсканують цей код, автоматично отримають прив'язку до події <span className="text-white font-bold">{selectedEventForQr.name} ({selectedEventForQr.city})</span>.
                </p>
              </div>

              {/* Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => handleDownloadModalQr(selectedEventForQr.eventCode)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#c08d3e]/10 hover:bg-[#c08d3e]/20 border border-[#c08d3e]/30 text-[#c08d3e] font-mono text-[10px] uppercase tracking-widest transition cursor-pointer rounded-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Скачати PNG</span>
                </button>
                <button
                  onClick={() => {
                    handleCopyEventLink(selectedEventForQr.eventCode);
                    setSelectedEventForQr(null);
                  }}
                  className="px-4 py-2.5 border border-[#333] hover:border-[#555] text-white font-mono text-[10px] uppercase tracking-widest transition cursor-pointer rounded-sm"
                >
                  Копіювати лінк
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
