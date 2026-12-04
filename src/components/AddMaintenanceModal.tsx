import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Wrench } from 'lucide-react';
import { MaintenanceLog } from '../types';
import { Language, translations } from '../lib/translations';

interface AddMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddLog: (log: Omit<MaintenanceLog, 'id'>) => void;
  onEditLog?: (log: MaintenanceLog) => void;
  editItem?: MaintenanceLog | null;
  latestOdometer?: number;
  lang?: Language;
}

export const AddMaintenanceModal: React.FC<AddMaintenanceModalProps> = ({
  isOpen,
  onClose,
  onAddLog,
  onEditLog,
  editItem,
  latestOdometer = 0,
  lang = 'en'
}) => {
  const t = translations[lang];
  const [serviceTitle, setServiceTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceLog['category']>('Master Service');
  const [totalCost, setTotalCost] = useState('');
  const [odometerKm, setOdometerKm] = useState(latestOdometer > 0 ? latestOdometer.toString() : '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const categories: NonNullable<MaintenanceLog['category']>[] = [
    'Master Service',
    'Engine Oil',
    'Brake Service',
    'Tires',
    'Transmission',
    'General Service',
    'Other'
  ];

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'Master Service': return t.catMasterService;
      case 'Engine Oil': return t.catEngineOil;
      case 'Brake Service': return t.catBrakeService;
      case 'Tires': return t.catTires;
      case 'Transmission': return t.catTransmission;
      case 'General Service': return t.catGeneralService;
      case 'Other': return t.catOther;
      default: return cat;
    }
  };

  useEffect(() => {
    if (editItem && isOpen) {
      setServiceTitle(editItem.serviceTitle);
      setCategory(editItem.category || 'General Service');
      setTotalCost(editItem.totalCost.toString());
      setOdometerKm(editItem.odometerKm.toString());
      setDate(editItem.date);
      setNotes(editItem.notes || '');
      setError('');
    } else if (isOpen) {
      setServiceTitle('');
      setCategory('Master Service');
      setTotalCost('');
      setOdometerKm(latestOdometer > 0 ? latestOdometer.toString() : '');
      setDate(new Date().toISOString().split('T')[0]);
      setNotes('');
      setError('');
    }
  }, [isOpen, editItem, latestOdometer]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceTitle.trim()) {
      setError(lang === 'bn' ? 'অনুগ্রহ করে সার্ভিসের নাম লিখুন।' : 'Please provide a service title.');
      return;
    }
    const cost = parseFloat(totalCost);
    const odo = parseFloat(odometerKm);

    if (isNaN(cost) || cost < 0) {
      setError(lang === 'bn' ? 'সঠিক খরচের পরিমাণ (৳) লিখুন।' : 'Please enter a valid cost in BDT (৳).');
      return;
    }
    if (isNaN(odo) || odo < 0) {
      setError(lang === 'bn' ? 'সঠিক ওডোমিটার রিডিং লিখুন।' : 'Please enter a valid odometer reading.');
      return;
    }

    const payload = {
      serviceTitle: serviceTitle.trim(),
      category,
      totalCost: cost,
      odometerKm: odo,
      date: date || new Date().toISOString().split('T')[0],
      notes: notes.trim() || undefined
    };

    if (editItem && onEditLog) {
      onEditLog({ ...payload, id: editItem.id, userId: editItem.userId });
    } else {
      onAddLog(payload);
    }

    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-lg m3-card bg-white dark:bg-[#121214] p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80 pb-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FF5200] text-white flex items-center justify-center">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                    {editItem
                      ? lang === 'bn'
                        ? 'সার্ভিস লগ এডিট করুন'
                        : 'Edit Service Log'
                      : t.addMaintTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {editItem
                      ? lang === 'bn'
                        ? 'আপনার সার্ভিস রেকর্ড আপডেট করুন'
                        : 'Update your service record'
                      : t.addMaintDesc}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.cancel}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Service Title */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {t.serviceTitle}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: ইঞ্জিন অয়েল ও ফিল্টার পরিবর্তন'
                      : 'e.g. Synthetic Oil & Filter Change'
                  }
                  value={serviceTitle}
                  onChange={(e) => {
                    setServiceTitle(e.target.value);
                    setError('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                  required
                />
              </div>

              {/* Category Dropdown */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {t.category}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MaintenanceLog['category'])}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {getCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cost & Odometer Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.totalCost} ({t.bdtSymbol})
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      placeholder="1500"
                      value={totalCost}
                      onChange={(e) => {
                        setTotalCost(e.target.value);
                        setError('');
                      }}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                      required
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.bdtSymbol}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.odometer}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      placeholder="15000"
                      value={odometerKm}
                      onChange={(e) => {
                        setOdometerKm(e.target.value);
                        setError('');
                      }}
                      className="w-full px-3.5 py-2.5 pr-12 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                      required
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.km}
                    </span>
                  </div>
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {t.date}
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                  required
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {t.notes}
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: অয়েল ফিল্টার পরিবর্তন, ব্রেক চেক, চেইন লুব...'
                      : 'e.g. Replaced oil filter, checked tire pressure, adjusted chain...'
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] resize-none"
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/25 transition flex items-center justify-center gap-2 mt-2"
              >
                <Wrench className="w-4 h-4" />
                <span>
                  {editItem
                    ? lang === 'bn'
                      ? 'সার্ভিস রেকর্ড আপডেট করুন'
                      : 'Update Service Record'
                    : lang === 'bn'
                    ? 'সার্ভিস রেকর্ড সেভ করুন'
                    : 'Save Service Record'}
                </span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
