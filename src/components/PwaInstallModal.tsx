import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, Smartphone, Monitor, CheckCircle, ExternalLink } from 'lucide-react';
import { Language, translations } from '../lib/translations';

interface PwaInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerInstall?: () => void;
  hasNativePrompt?: boolean;
  lang?: Language;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  isOpen,
  onClose,
  onTriggerInstall,
  hasNativePrompt,
  lang = 'en'
}) => {
  const t = translations[lang];

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-md bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-6 text-slate-900 dark:text-white max-h-[90vh] overflow-y-auto"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.dismiss}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3 mb-4">
              <img
                src="/icon.svg"
                alt="Fuel Flow Logo"
                className="w-11 h-11 rounded-2xl object-contain"
                referrerPolicy="no-referrer"
              />
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">{t.installTitle}</h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">{t.installDesc}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-zinc-300 mb-5 leading-relaxed">
              {lang === 'bn'
                ? 'অফলাইন অ্যাক্সেস ও দ্রুত ব্যবহারের জন্য আপনার মোবাইল বা কম্পিউটারের হোম স্ক্রিনে Fuel Flow ইনস্টল করুন।'
                : 'Install Fuel Flow on your phone or desktop for offline access, instant home screen launch, and a native app experience.'}
            </p>

            {/* Action Button if Native Prompt Available */}
            {hasNativePrompt && (
              <button
                type="button"
                onClick={() => {
                  if (onTriggerInstall) onTriggerInstall();
                  onClose();
                }}
                className="w-full mb-5 py-3 rounded-2xl bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/25 transition flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>{t.installNowBtn}</span>
              </button>
            )}

            {/* Step-by-Step Instructions */}
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-zinc-800">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-2">
                  <Monitor className="w-4 h-4 text-[#FF5200]" />
                  <span>{lang === 'bn' ? 'ডেস্কটপ ব্রাউজার (Chrome / Edge)' : 'Desktop Browser (Chrome / Edge)'}</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-zinc-400 text-[11px] leading-normal">
                  <li>
                    {lang === 'bn'
                      ? 'ব্রাউজারের অ্যাড্রেস বারের ডানদিকে Install আইকনে ক্লিক করুন।'
                      : 'Look at the right side of your browser address bar for the Install icon.'}
                  </li>
                  <li>
                    {lang === 'bn'
                      ? 'অথবা মেনু (⋮) থেকে "Install Fuel Flow" সিলেক্ট করুন।'
                      : 'Or open the browser menu (⋮) and choose "Install Fuel Flow".'}
                  </li>
                </ol>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-zinc-800">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-2">
                  <Smartphone className="w-4 h-4 text-[#FF5200]" />
                  <span>{lang === 'bn' ? 'মোবাইল (Android / iOS)' : 'Mobile (Android / iOS)'}</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-zinc-400 text-[11px] leading-normal">
                  <li>
                    {lang === 'bn'
                      ? 'ব্রাউজারের শেয়ার বা থ্রি-ডট মেনু (⋮) ট্যাপ করুন।'
                      : 'Tap the Share icon (iOS) or three-dots menu (Android).'}
                  </li>
                  <li>
                    {lang === 'bn'
                      ? '"Add to Home screen" বা "Install app" নির্বাচন করুন।'
                      : 'Select "Add to Home screen" or "Install app".'}
                  </li>
                </ol>
              </div>
            </div>

            {/* Open in standalone tab tip */}
            <div className="mt-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p>
                  {lang === 'bn'
                    ? 'ইনস্টল করতে অ্যাপটি একটি আলাদা ব্রাউজার ট্যাবে ওপেন করলে সবচেয়ে ভালো কাজ করে।'
                    : 'Tip: Installing works best when the app is opened in a standalone browser tab.'}
                </p>
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 font-bold text-[#FF5200] hover:underline inline-flex items-center gap-1"
                >
                  <span>{lang === 'bn' ? 'নতুন ট্যাবে ওপেন করুন' : 'Open in New Tab'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full mt-4 py-2.5 rounded-full bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs transition"
            >
              {lang === 'bn' ? 'বুঝেছি' : 'Got It'}
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
