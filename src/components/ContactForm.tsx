import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Phone, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  QrCode, 
  Calendar, 
  MapPin, 
  Download, 
  Check, 
  ChevronDown, 
  ChevronUp,
  ExternalLink
} from 'lucide-react';
import { BloggerContact, BloggerEvent } from '../types';
import { db } from '../firebase';
import { collection, addDoc, query, where, getDocs, getDoc, doc } from 'firebase/firestore';
import QRCode from 'qrcode';

interface ContactFormProps {
  onSuccessSubmitted?: () => void;
  theme?: 'light' | 'dark';
  isAdmin?: boolean;
}

export default function ContactForm({ onSuccessSubmitted, theme = 'light', isAdmin = false }: ContactFormProps) {
  const [bloggerName, setBloggerName] = useState('');
  const [bloggerPhone, setBloggerPhone] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');
  const [eventCode, setEventCode] = useState('');
  
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  // Event validation & verification states
  const [associatedEvent, setAssociatedEvent] = useState<BloggerEvent | null>(null);
  const [isEventLoading, setIsEventLoading] = useState(false);
  const [allEvents, setAllEvents] = useState<BloggerEvent[]>([]);
  const [lastVerifiedCode, setLastVerifiedCode] = useState('');
  const [isCodeFromUrl, setIsCodeFromUrl] = useState(false);

  const isLight = theme === 'light';

  // Ukraine format: +380 (XX) XXX-XX-XX
  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';

    let phone = digits;
    if (phone.startsWith('380')) {
      phone = phone.substring(3);
    } else if (phone.startsWith('38')) {
      phone = phone.substring(2);
    } else if (phone.startsWith('0')) {
      phone = phone.substring(1);
    }

    phone = phone.substring(0, 9);

    let formatted = '+380';
    if (phone.length > 0) {
      formatted += ' (' + phone.substring(0, 2);
    }
    if (phone.length > 2) {
      formatted += ') ' + phone.substring(2, 5);
    }
    if (phone.length > 5) {
      formatted += '-' + phone.substring(5, 7);
    }
    if (phone.length > 7) {
      formatted += '-' + phone.substring(7, 9);
    }
    return formatted;
  };

  const handleBloggerPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBloggerPhone(formatPhone(e.target.value));
  };

  const handleManagerPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setManagerPhone(formatPhone(e.target.value));
  };

  // 1. Check URL parameters for preset event code
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('event');
    if (code) {
      const cleanCode = code.trim().toUpperCase();
      setEventCode(cleanCode);
      setIsCodeFromUrl(true);
      fetchEventDetails(cleanCode);
    } else {
      const savedCode = localStorage.getItem('last_used_event_code');
      if (savedCode) {
        setEventCode(savedCode);
        fetchEventDetails(savedCode);
      }
    }
    fetchAllEvents();
  }, []);

  // 2. Automatically validate typed/changed event code with a debounce
  useEffect(() => {
    const trimmed = eventCode.trim().toUpperCase();
    if (!trimmed) {
      setAssociatedEvent(null);
      setLastVerifiedCode('');
      return;
    }

    if (trimmed === lastVerifiedCode) {
      return;
    }

    const delayDebounce = setTimeout(() => {
      fetchEventDetails(trimmed);
    }, 500);

    return () => clearTimeout(delayDebounce);
  }, [eventCode]);

  // Fetch details of a single event code
  const fetchEventDetails = async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setAssociatedEvent(null);
      setLastVerifiedCode('');
      return;
    }
    setIsEventLoading(true);
    try {
      const q = query(collection(db, 'events'), where('eventCode', '==', cleanCode));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const docSnap = querySnapshot.docs[0];
        setAssociatedEvent({
          id: docSnap.id,
          ...docSnap.data()
        } as BloggerEvent);
        // Save to localStorage so it persists on reload immediately
        localStorage.setItem('last_used_event_code', cleanCode);
      } else {
        setAssociatedEvent(null);
      }
      setLastVerifiedCode(cleanCode);
    } catch (err) {
      console.error('Error fetching event:', err);
      setAssociatedEvent(null);
    } finally {
      setIsEventLoading(false);
    }
  };

  // Fetch all active events to populate the generator selector
  const fetchAllEvents = async () => {
    try {
      const q = collection(db, 'events');
      const querySnapshot = await getDocs(q);
      const loadedEvents: BloggerEvent[] = [];
      querySnapshot.forEach((docSnap) => {
        loadedEvents.push({ id: docSnap.id, ...docSnap.data() } as BloggerEvent);
      });
      setAllEvents(loadedEvents);
    } catch (err) {
      console.error('Error loading events:', err);
    }
  };

  // Handle Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bloggerName.trim()) {
      setStatus('error');
      setErrorMessage('Будь ласка, заповніть обов\'язкове поле: Нікнейм або Ім\'я.');
      return;
    }

    setStatus('submitting');

    try {
      const contactData: BloggerContact = {
        bloggerName: bloggerName.trim(),
        bloggerPhone: bloggerPhone.trim() || undefined,
        managerName: managerName.trim() || undefined,
        managerPhone: managerPhone.trim() || undefined,
        eventCode: eventCode.trim().toUpperCase() || undefined,
        submittedAt: new Date().toISOString(),
        syncedToSheets: false
      };

      // Store contact in Firestore
      await addDoc(collection(db, 'contacts'), contactData);
      
      // Save last used code to localStorage
      if (contactData.eventCode) {
        localStorage.setItem('last_used_event_code', contactData.eventCode);
      }
      
      setStatus('success');
      setBloggerName('');
      setBloggerPhone('');
      setManagerName('');
      setManagerPhone('');
      // Leave eventCode intact so sequential bloggers at same event don't have to re-enter it
      
      if (onSuccessSubmitted) {
        onSuccessSubmitted();
      }
    } catch (err: any) {
      console.error('Submission error:', err);
      setStatus('error');
      setErrorMessage(err?.message || 'Помилка при збереженні. Спробуйте ще раз.');
    }
  };

  return (
    <div className="w-full mx-auto max-w-xl">
      {/* Main Form Card */}
      <div 
        id="contact_form_container" 
        className={`rounded-sm p-6 sm:p-8 shadow-xl transition-all duration-300 border w-full ${
          isLight 
            ? 'bg-white border-[#e5e7eb] text-[#1f2937]' 
            : 'bg-[#0E0E0E] border-neutral-800 text-white'
        }`}
      >
        <AnimatePresence mode="wait">
          {status === 'success' ? (
            <motion.div
              key="success-card"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="text-center py-8"
            >
              <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-6 border transition-colors ${
                isLight ? 'bg-[#c08d3e]/10 border-[#c08d3e]/35' : 'bg-[#c08d3e]/10 border-[#c08d3e]/25'
              }`}>
                <CheckCircle2 className="w-6 h-6 text-[#c08d3e]" />
              </div>
              <h2 className={`text-2xl font-serif tracking-tight mb-2 transition-colors ${isLight ? 'text-[#111] font-bold' : 'text-white'}`}>Дякуємо за анкету!</h2>
              <p className={`text-xs font-mono leading-relaxed mb-8 max-w-sm mx-auto transition-colors ${isLight ? 'text-[#4b5563]' : 'text-neutral-300'}`}>
                Ваші контактні дані успішно внесено до реєстру. Менеджер зв'яжеться з вами найближчим часом.
              </p>
              <button
                onClick={() => setStatus('idle')}
                className={`inline-flex items-center gap-2 border font-mono text-[11px] uppercase tracking-wider px-6 py-3 transition-colors cursor-pointer rounded-sm ${
                  isLight 
                    ? 'border-[#c08d3e] bg-[#c08d3e]/10 hover:bg-[#c08d3e]/20 text-[#c08d3e]' 
                    : 'border-[#c08d3e] bg-[#c08d3e]/10 hover:bg-[#c08d3e]/20 text-[#c08d3e]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Надіслати ще одну анкету
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="form-card"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`px-2 py-0.5 text-[9px] font-mono uppercase tracking-widest rounded-sm border transition-colors ${
                    isLight 
                      ? 'bg-[#c08d3e]/10 text-[#c08d3e] border-[#c08d3e]/35' 
                      : 'bg-[#c08d3e]/20 text-amber-400 border-[#c08d3e]/40'
                  }`}>
                    Реєстрація інфлюенсера
                  </span>
                </div>
                <h1 className={`text-2xl font-serif tracking-tight transition-colors ${isLight ? 'text-[#111] font-bold' : 'text-white'}`}>Анкета партнерства</h1>
                <p className={`text-[11px] uppercase tracking-wide mt-1 leading-relaxed transition-colors ${isLight ? 'text-[#555]' : 'text-neutral-200 font-semibold'}`}>
                  Залиште актуальні контакти. Дані автоматично надходять у Google Таблиці.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Event Code Field */}
                {!associatedEvent ? (
                  <div className={`space-y-1.5 p-4 border rounded-sm transition-colors duration-300 ${
                    isLight ? 'bg-[#f9fafb] border-[#e5e7eb]' : 'bg-neutral-900/40 border-neutral-700'
                  }`}>
                    <label className={`text-[10px] uppercase tracking-widest font-mono flex justify-between transition-colors ${
                      isLight ? 'text-slate-600' : 'text-neutral-200'
                    }`}>
                      <span>Індивідуальний код заходу</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={eventCode}
                        onChange={(e) => setEventCode(e.target.value.toUpperCase())}
                        disabled={isCodeFromUrl}
                        readOnly={isCodeFromUrl}
                        placeholder="CONF2026"
                        className={`w-full px-3.5 py-2.5 border rounded-sm text-xs font-mono tracking-wider transition outline-none ${
                          isCodeFromUrl 
                            ? 'opacity-70 cursor-not-allowed bg-gray-50 dark:bg-neutral-950 text-neutral-400' 
                            : isLight 
                              ? 'bg-white border-[#ccc] text-[#111] placeholder-[#888] focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e]' 
                              : 'bg-neutral-950 border-neutral-700 focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e] text-white placeholder-neutral-500'
                        }`}
                      />
                    </div>

                    {/* Associated Event Details Badge */}
                    <AnimatePresence>
                      {associatedEvent ? (
                        <motion.div
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className={`mt-3 p-3 rounded-sm space-y-1.5 border transition-colors ${
                            isLight 
                              ? 'bg-[#c08d3e]/10 border-[#c08d3e]/35 text-[#c08d3e]' 
                              : 'bg-[#c08d3e]/5 border-[#c08d3e]/25 text-[#c08d3e]'
                          }`}
                        >
                          <div className={`flex items-center gap-1.5 text-xs font-serif italic transition-colors ${isLight ? 'text-[#111]' : 'text-white'}`}>
                            <Check className={`w-3.5 h-3.5 text-[#c08d3e]`} />
                            <span>Захід знайдено: {associatedEvent.name}</span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#888] font-mono">
                            <span className="flex items-center gap-1">
                              <MapPin className={`w-3 h-3 ${isLight ? 'text-[#555]' : 'text-[#666]'}`} />
                              {associatedEvent.city}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className={`w-3 h-3 ${isLight ? 'text-[#555]' : 'text-[#666]'}`} />
                              {new Date(associatedEvent.startDate).toLocaleDateString('uk-UA')} — {new Date(associatedEvent.endDate).toLocaleDateString('uk-UA')}
                            </span>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                ) : (
                  /* Passive registration notice for bloggers if event is linked in URL */
                  associatedEvent && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 border rounded-sm flex flex-col gap-2.5 transition-colors duration-300 ${
                        isLight 
                          ? 'bg-[#c08d3e]/10 border-[#c08d3e]/35 text-[#c08d3e]' 
                          : 'bg-[#c08d3e]/5 border-[#c08d3e]/20 text-[#c08d3e]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <MapPin className="w-5 h-5 shrink-0 text-[#c08d3e]" />
                        <div>
                          <div className="text-[10px] uppercase tracking-wider font-mono opacity-80">Ви реєструєтесь на захід</div>
                          <div className="text-xs font-serif italic font-bold">{associatedEvent.name} ({associatedEvent.city})</div>
                        </div>
                      </div>
                      {!isCodeFromUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssociatedEvent(null);
                            setEventCode('');
                          }}
                          className="text-[9px] font-mono text-amber-500 hover:text-amber-400 uppercase tracking-wider hover:underline self-end cursor-pointer"
                        >
                          Змінити або видалити код
                        </button>
                      )}
                    </motion.div>
                  )
                )}

                {/* Blogger Fields */}
                <div className="space-y-1.5">
                  <label className={`text-[10px] uppercase tracking-widest font-mono flex justify-between transition-colors ${
                    isLight ? 'text-slate-600' : 'text-neutral-200 font-medium'
                  }`}>
                    <span>Нікнейм або Ім'я блогера *</span>
                    <span className="text-[#c08d3e] text-[9px] font-bold">обов'язково</span>
                  </label>
                  <div className="relative">
                    <User className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${isLight ? 'text-slate-400' : 'text-neutral-400'}`} />
                    <input
                      type="text"
                      required
                      value={bloggerName}
                      onChange={(e) => setBloggerName(e.target.value)}
                      placeholder="@username або Творче Ім'я"
                      className={`w-full pl-11 pr-4 py-2.5 border rounded-sm text-xs font-mono transition outline-none ${
                        isLight 
                          ? 'bg-white border-[#ccc] text-[#111] placeholder-[#888] focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e]' 
                          : 'bg-neutral-950 border-neutral-700 focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e] text-white placeholder-neutral-400'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] uppercase tracking-widest font-mono flex justify-between transition-colors ${
                    isLight ? 'text-slate-600' : 'text-neutral-200 font-medium'
                  }`}>
                    <span>Телефон блогера</span>
                    <span className={`text-[9px] ${isLight ? 'text-slate-400' : 'text-neutral-400'}`}>опціонально</span>
                  </label>
                  <div className="relative">
                    <Phone className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${isLight ? 'text-slate-400' : 'text-neutral-400'}`} />
                    <input
                      type="tel"
                      value={bloggerPhone}
                      onChange={handleBloggerPhoneChange}
                      placeholder="+380 (XX) XXX-XX-XX"
                      className={`w-full pl-11 pr-4 py-2.5 border rounded-sm text-xs font-mono transition outline-none ${
                        isLight 
                          ? 'bg-white border-[#ccc] text-[#111] placeholder-[#888] focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e]' 
                          : 'bg-neutral-950 border-neutral-700 focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e] text-white placeholder-neutral-400'
                      }`}
                    />
                  </div>
                </div>

                <div className={`h-px my-4 transition-colors ${isLight ? 'bg-slate-200' : 'bg-[#1A1A1A]'}`} />

                {/* Manager Fields (Optional) */}
                <div className="space-y-1.5">
                  <label className={`text-[10px] uppercase tracking-widest font-mono flex justify-between transition-colors ${
                    isLight ? 'text-slate-500' : 'text-neutral-200 font-medium'
                  }`}>
                    <span>Ім'я менеджера</span>
                    <span className={`text-[9px] ${isLight ? 'text-slate-400' : 'text-neutral-400'}`}>опціонально</span>
                  </label>
                  <div className="relative">
                    <User className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${isLight ? 'text-slate-400' : 'text-neutral-400'}`} />
                    <input
                      type="text"
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      placeholder="Ім'я менеджера"
                      className={`w-full pl-11 pr-4 py-2.5 border rounded-sm text-xs font-mono transition outline-none ${
                        isLight 
                          ? 'bg-white border-[#ccc] text-[#111] placeholder-[#888] focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e]' 
                          : 'bg-neutral-950/60 border-neutral-700 focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e] text-white placeholder-neutral-400'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] uppercase tracking-widest font-mono flex justify-between transition-colors ${
                    isLight ? 'text-slate-500' : 'text-neutral-200 font-medium'
                  }`}>
                    <span>Телефон менеджера</span>
                    <span className={`text-[9px] ${isLight ? 'text-slate-400' : 'text-neutral-400'}`}>опціонально</span>
                  </label>
                  <div className="relative">
                    <Phone className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${isLight ? 'text-slate-400' : 'text-neutral-400'}`} />
                    <input
                      type="tel"
                      value={managerPhone}
                      onChange={handleManagerPhoneChange}
                      placeholder="+380 (XX) XXX-XX-XX"
                      className={`w-full pl-11 pr-4 py-2.5 border rounded-sm text-xs font-mono transition outline-none ${
                        isLight 
                          ? 'bg-white border-[#ccc] text-[#111] placeholder-[#888] focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e]' 
                          : 'bg-neutral-950/60 border-neutral-700 focus:border-[#c08d3e] focus:ring-1 focus:ring-[#c08d3e] text-white placeholder-neutral-400'
                      }`}
                    />
                  </div>
                </div>

                {/* Error Banner */}
                {status === 'error' && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 bg-rose-500/5 border border-rose-500/20 text-rose-400 text-xs font-mono rounded-sm flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span className="leading-relaxed">{errorMessage}</span>
                  </motion.div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className={`w-full py-3 px-4 border font-mono text-xs uppercase tracking-widest transition duration-200 cursor-pointer disabled:opacity-40 rounded-sm flex items-center justify-center gap-2 mt-4 ${
                    isLight 
                      ? 'border-[#c08d3e] hover:bg-[#c08d3e] text-[#c08d3e] hover:text-white bg-transparent' 
                      : 'border-[#333] hover:border-[#c08d3e] hover:text-[#c08d3e] text-white bg-transparent'
                  }`}
                >
                  {status === 'submitting' ? (
                    <div className="w-4 h-4 border-2 border-[#c08d3e]/20 border-t-[#c08d3e] rounded-full animate-spin" />
                  ) : (
                    'Надіслати анкету'
                  )}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
