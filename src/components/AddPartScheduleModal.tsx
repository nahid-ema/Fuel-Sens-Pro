import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Cog, Sparkles, AlertCircle } from 'lucide-react';
import { PartSchedule, PartCategory } from '../types';
import { PART_PRESETS, PartPreset } from '../data/initialData';
import { Language, translations } from '../lib/translations';

interface AddPartScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddSchedule: (schedule: Omit<PartSchedule, 'id'>) => void;
  onEditSchedule?: (schedule: PartSchedule) => void;
  editItem?: PartSchedule | null;
  currentOdometer?: number;
  lang?: Language;
}

export const AddPartScheduleModal: React.FC<AddPartScheduleModalProps> = ({
  isOpen,
  onClose,
  onAddSchedule,
  onEditSchedule,
  editItem,
  currentOdometer = 0,
  lang = 'en'
}) => {
  const t = translations[lang];

  const [isCustom, setIsCustom] = useState(false);
  const [partName, setPartName] = useState('');
  const [category, setCategory] = useState<PartCategory>('Fluids');
  const [intervalKm, setIntervalKm] = useState('2500');
  const [intervalMonths, setIntervalMonths] = useState('');
  const [lastChangedKm, setLastChangedKm] = useState(currentOdometer > 0 ? currentOdometer.toString() : '0');
  const [lastChangedDate, setLastChangedDate] = useState(new Date().toISOString().split('T')[0]);
  const [recommendedBrand, setRecommendedBrand] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const categories: PartCategory[] = [
    'Engine',
    'Brakes',
    'Transmission & Chain',
    'Filters',
    'Electrical',
    'Tires & Wheels',
    'Fluids',
    'Other'
  ];

  const getCategoryLabel = (cat: PartCategory) => {
    switch (cat) {
      case 'Engine': return t.catEngine;
      case 'Brakes': return t.catBrakes;
      case 'Transmission & Chain': return t.catTransmissionChain;
      case 'Filters': return t.catFilters;
      case 'Electrical': return t.catElectrical;
      case 'Tires & Wheels': return t.catTiresWheels;
      case 'Fluids': return t.catFluids;
      case 'Other': return t.catOther;
      default: return cat;
    }
  };

  useEffect(() => {
    if (editItem && isOpen) {
      setIsCustom(true);
      setPartName(editItem.partName);
      setCategory(editItem.category);
      setIntervalKm(editItem.intervalKm.toString());
      setIntervalMonths(editItem.intervalMonths ? editItem.intervalMonths.toString() : '');
      setLastChangedKm(editItem.lastChangedKm.toString());
      setLastChangedDate(editItem.lastChangedDate);
      setRecommendedBrand(editItem.recommendedBrand || '');
      setNotes(editItem.notes || '');
      setError('');
    } else if (isOpen) {
      setIsCustom(false);
      // Default to first preset
      const preset = PART_PRESETS[0];
      setPartName(preset.partName);
      setCategory(preset.category);
      setIntervalKm(preset.defaultIntervalKm.toString());
      setIntervalMonths(preset.defaultIntervalMonths ? preset.defaultIntervalMonths.toString() : '');
      setLastChangedKm(currentOdometer > 0 ? currentOdometer.toString() : '0');
      setLastChangedDate(new Date().toISOString().split('T')[0]);
      setRecommendedBrand(preset.recommendedBrand || '');
      setNotes(preset.notes || '');
      setError('');
    }
  }, [isOpen, editItem, currentOdometer]);

  const handleSelectPreset = (preset: PartPreset) => {
    setIsCustom(false);
    setPartName(preset.partName);
    setCategory(preset.category);
    setIntervalKm(preset.defaultIntervalKm.toString());
    setIntervalMonths(preset.defaultIntervalMonths ? preset.defaultIntervalMonths.toString() : '');
    setRecommendedBrand(preset.recommendedBrand || '');
    setNotes(preset.notes || '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partName.trim()) {
      setError(lang === 'bn' ? 'অনুগ্রহ করে পার্টসের নাম লিখুন।' : 'Please specify a part name.');
      return;
    }
    const interval = parseFloat(intervalKm);
    const lastKm = parseFloat(lastChangedKm);

    if (isNaN(interval) || interval <= 0) {
      setError(lang === 'bn' ? 'সঠিক পরিবর্তন ব্যবধান কিলোমিটার লিখুন।' : 'Please enter a valid change interval in KM.');
      return;
    }
    if (isNaN(lastKm) || lastKm < 0) {
      setError(lang === 'bn' ? 'সঠিক ওডোমিটার রিডিং লিখুন।' : 'Please enter a valid last changed odometer reading.');
      return;
    }

    const months = intervalMonths.trim() ? parseInt(intervalMonths.trim(), 10) : undefined;

    const payload = {
      partName: partName.trim(),
      category,
      intervalKm: interval,
      intervalMonths: months && months > 0 ? months : undefined,
      lastChangedKm: lastKm,
      lastChangedDate: lastChangedDate || new Date().toISOString().split('T')[0],
      recommendedBrand: recommendedBrand.trim() || undefined,
      notes: notes.trim() || undefined
    };

    if (editItem && onEditSchedule) {
      onEditSchedule({ ...payload, id: editItem.id, userId: editItem.userId });
    } else {
      onAddSchedule(payload);
    }

    onClose();
  };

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
            className="w-full max-w-lg bg-white dark:bg-[#121214] rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white my-8 max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center">
                  <Cog className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {editItem ? t.editPartScheduleTitle : t.addPartScheduleTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {lang === 'bn' ? 'নির্দিষ্ট পার্টসের পরিবর্তন ব্যবধান সেট করুন' : 'Set periodic replacement mileage & timeline'}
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

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              
              {/* Presets Selection (Only if adding new) */}
              {!editItem && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#FF5200]" />
                      <span>{t.selectPreset}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustom(true);
                        setPartName('');
                        setRecommendedBrand('');
                        setNotes('');
                      }}
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-lg transition ${
                        isCustom
                          ? 'bg-[#FF5200] text-white'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-[#FF5200]'
                      }`}
                    >
                      {t.customPart}
                    </button>
                  </div>

                  {!isCustom && (
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 border border-slate-200 dark:border-zinc-800 rounded-2xl bg-slate-50 dark:bg-zinc-900/40">
                      {PART_PRESETS.map((p) => {
                        const isSelected = partName === p.partName;
                        return (
                          <button
                            key={p.partName}
                            type="button"
                            onClick={() => handleSelectPreset(p)}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition ${
                              isSelected
                                ? 'bg-[#FF5200] text-white shadow-sm'
                                : 'bg-white dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300 hover:border-[#FF5200]/40 border border-transparent'
                            }`}
                          >
                            {p.partName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Part Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.partName} <span className="text-[#FF5200]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={lang === 'bn' ? 'যেমন: ইঞ্জিন অয়েল, এয়ার ফিল্টার, ব্রেক প্যাড' : 'e.g. Engine Oil, Air Filter, Front Brake Pads'}
                  value={partName}
                  onChange={(e) => {
                    setPartName(e.target.value);
                    setIsCustom(true);
                  }}
                  className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.category}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2 py-1.5 rounded-xl text-[11px] font-bold text-center border transition ${
                        category === cat
                          ? 'bg-[#FF5200]/10 border-[#FF5200] text-[#FF5200]'
                          : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                      }`}
                    >
                      {getCategoryLabel(cat)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interval KM & Interval Months */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    {t.changeIntervalKm} <span className="text-[#FF5200]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min="100"
                      step="50"
                      placeholder="2500"
                      value={intervalKm}
                      onChange={(e) => setIntervalKm(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">KM</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    {t.changeIntervalMonths}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="60"
                      placeholder={lang === 'bn' ? 'যেমন: ৪ মাস' : 'e.g. 4'}
                      value={intervalMonths}
                      onChange={(e) => setIntervalMonths(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">
                      {lang === 'bn' ? 'মাস' : 'Months'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Last Changed KM & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                      {t.lastChangedKm} <span className="text-[#FF5200]">*</span>
                    </label>
                    {currentOdometer > 0 && (
                      <button
                        type="button"
                        onClick={() => setLastChangedKm(currentOdometer.toString())}
                        className="text-[10px] text-[#FF5200] hover:underline font-semibold"
                      >
                        {lang === 'bn' ? 'বর্তমান' : 'Use Current'}: {currentOdometer.toLocaleString()}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min="0"
                      value={lastChangedKm}
                      onChange={(e) => setLastChangedKm(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">KM</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    {t.lastChangedDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={lastChangedDate}
                    onChange={(e) => setLastChangedDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                  />
                </div>
              </div>

              {/* Recommended Brand / Spec */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.recommendedBrand}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'যেমন: Motul 7100 10W-40 Synthetic / NGK Iridium' : 'e.g. Motul 7100 10W-40 / NGK Iridium'}
                  value={recommendedBrand}
                  onChange={(e) => setRecommendedBrand(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  {t.notes}
                </label>
                <textarea
                  rows={2}
                  placeholder={lang === 'bn' ? 'অতিরিক্ত বিবরণ বা গ্যারেজ নোট' : 'Any special instructions, specifications or workshop notes'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition resize-none"
                />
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
                  className="px-6 py-2.5 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-bold shadow-lg shadow-[#FF5200]/30 transition"
                >
                  {editItem ? (lang === 'bn' ? 'শিডিউল আপডেট করুন' : 'Update Schedule') : (lang === 'bn' ? 'শিডিউল সেভ করুন' : 'Save Schedule')}
                </button>
              </div>

            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
