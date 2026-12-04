import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CheckCircle2, RotateCcw, Wrench, AlertCircle } from 'lucide-react';
import { PartSchedule } from '../types';
import { Language, translations } from '../lib/translations';

interface RecordPartChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  part: PartSchedule | null;
  currentOdometer?: number;
  onConfirmChange: (
    partId: string,
    newKm: number,
    newDate: string,
    cost?: number,
    notes?: string,
    createServiceLog?: boolean
  ) => void;
  lang?: Language;
}

export const RecordPartChangeModal: React.FC<RecordPartChangeModalProps> = ({
  isOpen,
  onClose,
  part,
  currentOdometer = 0,
  onConfirmChange,
  lang = 'en'
}) => {
  const t = translations[lang];

  const [odometerKm, setOdometerKm] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [totalCost, setTotalCost] = useState('');
  const [notes, setNotes] = useState('');
  const [createServiceLog, setCreateServiceLog] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && part) {
      setOdometerKm(currentOdometer > 0 ? currentOdometer.toString() : part.lastChangedKm.toString());
      setDate(new Date().toISOString().split('T')[0]);
      setTotalCost('');
      setNotes(part.recommendedBrand ? `Replaced with ${part.recommendedBrand}` : '');
      setCreateServiceLog(true);
      setError('');
    }
  }, [isOpen, part, currentOdometer]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!part) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const km = parseFloat(odometerKm);
    if (isNaN(km) || km < 0) {
      setError(lang === 'bn' ? 'সঠিক ওডোমিটার রিডিং লিখুন।' : 'Please enter a valid odometer reading.');
      return;
    }

    const costNum = totalCost.trim() ? parseFloat(totalCost) : undefined;
    if (totalCost.trim() && (isNaN(costNum!) || costNum! < 0)) {
      setError(lang === 'bn' ? 'সঠিক খরচের পরিমাণ লিখুন।' : 'Please enter a valid replacement cost.');
      return;
    }

    onConfirmChange(
      part.id,
      km,
      date || new Date().toISOString().split('T')[0],
      costNum,
      notes.trim() || undefined,
      createServiceLog
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-md bg-white dark:bg-[#121214] rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white my-8"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {t.recordReplacementTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {part.partName} • {t.every} {part.intervalKm.toLocaleString()} KM
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Info Notice */}
            <div className="mt-4 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800/80 text-xs text-slate-600 dark:text-zinc-300">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1">
                <RotateCcw className="w-3.5 h-3.5 text-[#FF5200]" />
                <span>{t.recordReplacementDesc}</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {t.replacedAt}: {part.lastChangedKm.toLocaleString()} KM ({part.lastChangedDate})
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              
              {/* Replacement Odometer KM */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {lang === 'bn' ? 'নতুন ওডোমিটার রিডিং (কিমি)' : 'New Replacement Odometer (KM)'} <span className="text-[#FF5200]">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    required
                    min="0"
                    value={odometerKm}
                    onChange={(e) => setOdometerKm(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                  />
                  <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">KM</span>
                </div>
              </div>

              {/* Replacement Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {lang === 'bn' ? 'পরিবর্তনের তারিখ' : 'Replacement Date'}
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                />
              </div>

              {/* Replacement Cost (Optional) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.replacementCost}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="e.g. 850"
                    value={totalCost}
                    onChange={(e) => setTotalCost(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                  />
                  <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">BDT (৳)</span>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.notes}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'ব্র্যান্ডের নাম বা মেকানিকের বিবরণ' : 'Brand name, shop, or mechanic details'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                />
              </div>

              {/* Checkbox: Add to Service & Maintenance History */}
              <div className="p-3.5 rounded-2xl bg-[#FF5200]/5 border border-[#FF5200]/20 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="createServiceLogCheck"
                  checked={createServiceLog}
                  onChange={(e) => setCreateServiceLog(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-[#FF5200] focus:ring-[#FF5200] accent-[#FF5200] cursor-pointer"
                />
                <label htmlFor="createServiceLogCheck" className="text-xs text-slate-700 dark:text-zinc-300 cursor-pointer select-none">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    {t.createServiceLogCheckbox}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400 block mt-0.5">
                    {lang === 'bn' 
                      ? 'সার্ভিস লগ ট্যাবে স্বয়ংক্রিয়ভাবে এই পার্টস পরিবর্তনের একটি হিসেব যুক্ত হবে' 
                      : 'Automatically logs this replacement with cost into your maintenance history tab'}
                  </span>
                </label>
              </div>

              {/* Submit and Cancel Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 transition flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'পরিবর্তন সম্পন্ন করুন' : 'Confirm Replacement'}</span>
                </button>
              </div>

            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
