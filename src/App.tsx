import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  Settings, 
  ArrowLeft, 
  Chrome, 
  Database, 
  Sparkles,
  Sun,
  Moon
} from 'lucide-react';
import { User } from 'firebase/auth';
import { googleSignIn, initAuth, testConnection } from './firebase';
import ContactForm from './components/ContactForm';
import AdminDashboard from './components/AdminDashboard';
import Logo from './components/Logo';

type ViewMode = 'form' | 'admin';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('form');
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Initialize auth state and run the initial connection check
  useEffect(() => {
    testConnection();

    const unsubscribe = initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setAccessToken(token);
        setIsAuthLoading(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setIsAuthLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleAdminAccess = async () => {
    if (user && accessToken) {
      setViewMode('admin');
      return;
    }

    setIsSigningIn(true);
    setErrorMsg(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        setViewMode('admin');
      }
    } catch (err: any) {
      console.error('Google Auth Login Failed:', err);
      setErrorMsg(
        err?.message?.includes('popup')
          ? 'Будь ласка, дозвольте спливаючі вікна для авторизації Google.'
          : 'Помилка авторизації. Переконайтеся, що ви обрали правильний акаунт Google.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const isLight = theme === 'light';

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-300 selection:bg-[#c08d3e]/20 ${
      isLight 
        ? 'bg-[#f7f8fa] text-[#1f2937] selection:text-[#c08d3e]' 
        : 'bg-[#050505] text-white selection:text-[#c08d3e]'
    }`}>
      {/* Subtle Sophisticated Background Glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className={`absolute top-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full blur-[140px] transition-all duration-300 ${
          isLight ? 'bg-[#c08d3e]/5' : 'bg-[#c08d3e]/3'
        }`} />
      </div>

      {/* Main Header / Navigation */}
      <header className={`relative z-10 border-b backdrop-blur-md px-6 py-5 transition-colors duration-300 ${
        isLight 
          ? 'border-[#e5e7eb] bg-white/80' 
          : 'border-[#222] bg-[#050505]/80'
      }`}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Logo theme={theme} />

          <div className="flex items-center gap-3">
            {/* Theme Toggle Switch */}
            <button
              onClick={() => setTheme(isLight ? 'dark' : 'light')}
              className={`p-2 border transition-colors duration-300 cursor-pointer rounded-sm flex items-center justify-center`}
              style={{
                borderColor: isLight ? '#d1d5db' : '#333',
                backgroundColor: isLight ? '#ffffff' : '#0A0A0A',
                color: isLight ? '#c08d3e' : '#c08d3e'
              }}
              title={isLight ? "Ввімкнути темну тему" : "Ввімкнути світлу тему"}
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {viewMode === 'admin' ? (
              <button
                onClick={() => setViewMode('form')}
                className={`inline-flex items-center gap-1.5 border px-3 sm:px-4 py-2 text-[10px] uppercase tracking-widest transition-colors duration-300 cursor-pointer rounded-sm ${
                  isLight 
                    ? 'border-[#d1d5db] hover:border-[#9ca3af] bg-white hover:bg-[#f3f4f6] text-[#374151]' 
                    : 'border-[#333] hover:border-[#555] bg-black/40 hover:bg-black text-[#ccc] hover:text-white'
                }`}
                title="Форма анкет"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Форма анкет</span>
              </button>
            ) : (
              <button
                onClick={handleAdminAccess}
                disabled={isSigningIn || isAuthLoading}
                className={`inline-flex items-center gap-1.5 border px-3 sm:px-4 py-2 text-[10px] uppercase tracking-widest transition-all duration-300 cursor-pointer disabled:opacity-50 rounded-sm ${
                  isLight 
                    ? 'border-[#c08d3e] bg-[#c08d3e]/5 hover:bg-[#c08d3e]/10 text-[#c08d3e]' 
                    : 'border-[#333] hover:border-[#c08d3e]/50 bg-[#0A0A0A] hover:bg-black text-[#c08d3e]'
                }`}
                title={user ? 'Панель керування' : 'Панель Власника'}
              >
                <Settings className={`w-3.5 h-3.5 ${isSigningIn || isAuthLoading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{user ? 'Панель керування' : 'Панель Власника'}</span>
              </button>
            )}
          </div>
        </div>
      </header>


      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 py-10 flex flex-col justify-center">
        {/* Error Banner */}
        {errorMsg && (
          <div className={`max-w-md mx-auto w-full mb-6 p-4 border text-xs rounded-sm font-mono flex items-start gap-2.5 transition-colors duration-300 ${
            isLight 
              ? 'bg-rose-50 border-rose-200 text-rose-700' 
              : 'bg-rose-500/5 border-rose-500/20 text-rose-400'
          }`}>
            <span>{errorMsg}</span>
          </div>
        )}

        <AnimatePresence mode="wait">
          {viewMode === 'form' ? (
            <motion.div
              key="form-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <ContactForm theme={theme} isAdmin={!!user} />
            </motion.div>
          ) : (
            <motion.div
              key="admin-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              {accessToken ? (
                <AdminDashboard user={user} accessToken={accessToken} theme={theme} />
              ) : (
                <div className={`text-center py-16 border rounded-sm max-w-md mx-auto w-full transition-colors duration-300 ${
                  isLight ? 'bg-white border-[#e5e7eb] shadow-lg' : 'bg-[#0A0A0A] border-[#1A1A1A]'
                }`}>
                  <Chrome className="w-10 h-10 text-[#c08d3e] mx-auto mb-4 animate-pulse" />
                  <h3 className={`text-sm uppercase tracking-widest mb-2 transition-colors duration-300 ${isLight ? 'text-[#111] font-bold' : 'text-white'}`}>Авторизація Системи</h3>
                  <p className={`text-xs px-8 leading-relaxed mb-6 font-mono transition-colors duration-300 ${isLight ? 'text-[#555]' : 'text-neutral-300'}`}>
                    Будь ласка, авторизуйтесь через Google акаунт для доступу до бази та керування інтегрованими Google Sheets.
                  </p>
                  <button
                    onClick={handleAdminAccess}
                    className="inline-flex items-center gap-2 border border-[#c08d3e] bg-[#c08d3e]/10 hover:bg-[#c08d3e]/20 text-[#c08d3e] font-mono text-[11px] uppercase tracking-wider px-6 py-2.5 transition-colors cursor-pointer rounded-sm"
                  >
                    Авторизуватись
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

    </div>
  );
}
