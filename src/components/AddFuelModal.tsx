import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Fuel } from 'lucide-react';
import { FuelLog } from '../types';
import { Language, translations } from '../lib/translations';

interface AddFuelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddLog: (log: Omit<FuelLog, 'id'>) => void;
  onEditLog?: (log: FuelLog) => void;
  editItem?: FuelLog | null;
  latestOdometer?: number;
  defaultFuelPrice?: number;
  lang?: Language;
}

const FUEL_GRADES = ['Octane 95', 'Octane 92', 'Petrol', 'Diesel', 'CNG'];

export const AddFuelModal: React.FC<AddFuelModalProps> = ({
  isOpen,
  onClose,
  onAddLog,
  onEditLog,
  editItem,
  latestOdometer = 0,
  defaultFuelPrice = 145,
  lang = 'en'
}) => {
  const t = translations[lang];
  const [travelKm, setTravelKm] = useState<string>('');
  const [perLiterCost, setPerLiterCost] = useState<string>(defaultFuelPrice.toString());
  const [totalCost, setTotalCost] = useState<string>('');
  const [fuelGrade, setFuelGrade] = useState<string>('Octane 95');
  const [odometerKm, setOdometerKm] = useState<string>(latestOdometer > 0 ? latestOdometer.toString() : '');
  const [isManualOdometer, setIsManualOdometer] = useState<boolean>(false);
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');

  const getGradeLabel = (grade: string) => {
    switch (grade) {
      case 'Octane 95': return t.octane95;
      case 'Octane 92': return t.octane92;
      case 'Petrol': return lang === 'bn' ? 'পেট্রোল' : 'Petrol';
      case 'Diesel': return t.diesel;
      case 'CNG': return t.cng;
      default: return grade;
    }
  };

  useEffect(() => {
    if (editItem && isOpen) {
      setTravelKm(editItem.travelKm.toString());
      setPerLiterCost(editItem.perLiterCost.toString());
      setTotalCost(editItem.totalCost.toString());
      setFuelGrade(editItem.fuelGrade || 'Octane 95');
      setOdometerKm(editItem.odometerKm ? editItem.odometerKm.toString() : '');
      setDate(editItem.date);
      setNotes(editItem.notes || '');
      setIsManualOdometer(true);
      setError('');
    } else if (isOpen) {
      setTravelKm('');
      setPerLiterCost(defaultFuelPrice > 0 ? defaultFuelPrice.toString() : '145');
      setTotalCost('');
      setFuelGrade('Octane 95');
      setOdometerKm(latestOdometer > 0 ? latestOdometer.toString() : '');
      setDate(new Date().toISOString().split('T')[0]);
      setNotes('');
      setIsManualOdometer(false);
      setError('');
    }
  }, [isOpen, editItem, latestOdometer, defaultFuelPrice]);

  useEffect(() => {
    if (latestOdometer > 0 && !isManualOdometer && !editItem) {
      const travel = parseFloat(travelKm) || 0;
      setOdometerKm(Math.round(latestOdometer + travel).toString());
    }
  }, [travelKm, latestOdometer, isManualOdometer, editItem]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const numericTravelKm = parseFloat(travelKm) || 0;
  const numericPerLiterCost = parseFloat(perLiterCost) || 0;
  const numericTotalCost = parseFloat(totalCost) || 0;

  const litersFilled = numericPerLiterCost > 0 ? numericTotalCost / numericPerLiterCost : 0;
  const calculatedMileage = litersFilled > 0 ? numericTravelKm / litersFilled : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericTravelKm <= 0 || numericPerLiterCost <= 0 || numericTotalCost <= 0) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে দূরত্ব, প্রতি লিটার মূল্য এবং মোট খরচের সঠিক সংখ্যা দিন।'
          : 'Please enter valid positive values for Distance, Price per Liter, and Total Cost.'
      );
      return;
    }

    const parsedOdo = parseFloat(odometerKm);
    const payload = {
      date: date || new Date().toISOString().split('T')[0],
      travelKm: numericTravelKm,
      perLiterCost: numericPerLiterCost,
      totalCost: numericTotalCost,
      liters: litersFilled,
      efficiency: calculatedMileage,
      fuelGrade: fuelGrade || 'Octane 95',
      odometerKm: !isNaN(parsedOdo) && parsedOdo > 0 ? parsedOdo : undefined,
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
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                    {editItem
                      ? lang === 'bn'
                        ? 'ফুয়েল লগ এডিট করুন'
                        : 'Edit Fuel Log'
                      : t.addFuelTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {editItem
                      ? lang === 'bn'
                        ? 'সংরক্ষিত ফুয়েল তথ্য আপডেট করুন'
                        : 'Update your recorded fill-up'
                      : t.addFuelDesc}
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
              {/* Fuel Grade Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {t.fuelGrade}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FUEL_GRADES.map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setFuelGrade(grade)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                        fuelGrade === grade
                          ? 'bg-[#FF5200] text-white'
                          : 'bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 hover:border-[#FF5200]/40'
                      }`}
                    >
                      {getGradeLabel(grade)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.distance} ({t.km})
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="350"
                      value={travelKm}
                      onChange={(e) => {
                        setTravelKm(e.target.value);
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

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.pricePerLiter} ({t.bdtSymbol})
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="145"
                      value={perLiterCost}
                      onChange={(e) => {
                        setPerLiterCost(e.target.value);
                        setError('');
                      }}
                      className="w-full px-3.5 py-2.5 pr-12 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                      required
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.bdtSymbol}/L
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.totalCost} ({t.bdtSymbol})
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="1"
                      min="0"
                      placeholder="1450"
                      value={totalCost}
                      onChange={(e) => {
                        setTotalCost(e.target.value);
                        setError('');
                      }}
                      className="w-full px-3.5 py-2.5 pr-16 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                      required
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      BDT {t.bdtSymbol}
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
                        setIsManualOdometer(true);
                      }}
                      className="w-full px-3.5 py-2.5 pr-12 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.km}
                    </span>
                  </div>
                </div>
              </div>

              {/* Real-Time Calculated Outputs */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/90 border border-slate-200/80 dark:border-zinc-800/80 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {t.liters}
                  </p>
                  <p className="text-lg font-extrabold font-mono-nums text-slate-900 dark:text-white mt-0.5">
                    {litersFilled > 0 ? litersFilled.toFixed(2) : '0.00'}{' '}
                    <span className="text-xs font-sans text-slate-400">L</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    {t.efficiency}
                  </p>
                  <p className="text-lg font-extrabold font-mono-nums text-[#FF5200] mt-0.5">
                    {calculatedMileage > 0 ? calculatedMileage.toFixed(1) : '0.0'}{' '}
                    <span className="text-xs font-sans">{t.kmPerLiter}</span>
                  </p>
                </div>
              </div>

              {/* Date & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.notes}
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    placeholder={
                      lang === 'bn' ? 'যেমন: হাইওয়ে ট্রিপ, ফুল ট্যাংক' : 'e.g. Highway cruise, Full tank'
                    }
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                  />
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/25 transition flex items-center justify-center gap-2 mt-2"
              >
                <Fuel className="w-4 h-4" />
                <span>
                  {editItem
                    ? lang === 'bn'
                      ? 'ফুয়েল লগ আপডেট করুন'
                      : 'Update Fuel Log'
                    : lang === 'bn'
                    ? 'ফুয়েল লগ সেভ করুন'
                    : 'Save Fuel Fill-Up Log'}
                </span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
