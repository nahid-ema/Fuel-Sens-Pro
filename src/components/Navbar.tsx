import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Sun,
  Moon,
  MoreVertical,
  Calculator,
  User as UserIcon,
  LogOut,
  Globe,
  RefreshCw,
  Download,
  Smartphone
} from 'lucide-react';
import { User } from '../types';
import { Language, translations } from '../lib/translations';
import { auth } from '../lib/firebase';

interface NavbarProps {
  user: User | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenTripCalculator: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onInstallApp?: () => void;
  onExportData?: () => void;
  canInstall?: boolean;
  lang: Language;
  onToggleLanguage: () => void;
  syncStatus?: 'synced' | 'syncing' | 'offline' | 'error';
  onManualSync?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  darkMode,
  onToggleDarkMode,
  onOpenTripCalculator,
  onOpenAuthModal,
  onSignOut,
  onInstallApp,
  onExportData,
  canInstall,
  lang,
  onToggleLanguage,
  syncStatus = 'synced',
  onManualSync
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const t = translations[lang];

  const isSignedIn = Boolean(user || (auth.currentUser && !auth.currentUser.isAnonymous));
  const accountLabel = isSignedIn
    ? user?.email || auth.currentUser?.email || user?.name || (lang === 'bn' ? 'সাইন ইন করা আছে' : 'Signed In')
    : lang === 'bn'
    ? 'লোকাল মোড (সাইন ইন নেই)'
    : 'Local Mode (Not Signed In)';

  // Close overflow menu on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 dark:bg-[#09090B]/85 border-b border-slate-200 dark:border-zinc-800 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/icon.svg"
            alt="FuelFlow Logo"
            className="w-9 h-9 rounded-xl object-contain"
            referrerPolicy="no-referrer"
          />
          <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Fuel<span className="text-[#FF5200]">Flow</span>
          </span>
        </div>

        {/* Right Actions: Prominent Top Calculator Button + Overflow Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenTripCalculator}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-bold shadow-sm transition-colors whitespace-nowrap shrink-0"
            title={t.tripCalculatorTitle}
          >
            <Calculator className="w-4 h-4 shrink-0" />
            <span>{t.calculator}</span>
          </motion.button>

          {/* 3-Dot Overflow Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setShowMenu((prev) => !prev)}
              className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5200]"
              aria-label={lang === 'bn' ? 'আরও অপশন' : 'More options'}
              aria-expanded={showMenu}
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {showMenu && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 shadow-2xl p-2 z-50">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-zinc-800/80 mb-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'ফুয়েল ফ্লো অপশনস' : 'Fuel Flow Options'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                    {accountLabel}
                  </p>
                </div>

                {/* Cloud Sync */}
                {onManualSync && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onManualSync();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <RefreshCw className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                      <span>{t.forceSync}</span>
                    </span>
                  </button>
                )}

                {/* Export CSV Backup */}
                {onExportData && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onExportData();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    <Download className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                    <span>{lang === 'bn' ? 'CSV ব্যাকআপ ডাউনলোড' : 'Export CSV Backup'}</span>
                  </button>
                )}

                {/* Language Switcher */}
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onToggleLanguage();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-emerald-500" />
                    <span>{lang === 'en' ? 'ভাষা: বাংলা' : 'Language: English'}</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                    {lang === 'en' ? 'BN' : 'EN'}
                  </span>
                </button>

                {/* Theme Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onToggleDarkMode();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  <span className="flex items-center gap-2.5">
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-indigo-500" />
                    )}
                    <span>{darkMode ? t.lightMode : t.darkMode}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {darkMode ? (lang === 'bn' ? 'ডার্ক' : 'Dark') : lang === 'bn' ? 'লাইট' : 'Light'}
                  </span>
                </button>

                {/* Install PWA */}
                {canInstall && onInstallApp && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onInstallApp();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                  >
                    <Smartphone className="w-4 h-4 text-[#FF5200]" />
                    <span>{t.installApp}</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-100 dark:border-zinc-800/80" />

                {/* Account Action: Strictly hide Sign In when already signed in */}
                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.signOut}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onOpenAuthModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-zinc-100 hover:bg-[#FF5200]/10 hover:text-[#FF5200] transition"
                  >
                    <UserIcon className="w-4 h-4 text-[#FF5200]" />
                    <span>{lang === 'bn' ? 'অ্যাকাউন্ট সাইন ইন' : 'Account & Sign In'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
