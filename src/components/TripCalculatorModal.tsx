import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Calculator, Save, Check } from 'lucide-react';
import { FuelLog } from '../types';
import { Language, translations } from '../lib/translations';

interface TripCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveTripToFuelLogs: (log: Omit<FuelLog, 'id'>) => void;
  defaultFuelPrice?: number;
  defaultEfficiency?: number;
  lang?: Language;
}

type CalcMode = 'budget' | 'mileage';

export const TripCalculatorModal: React.FC<TripCalculatorModalProps> = ({
  isOpen,
  onClose,
  onSaveTripToFuelLogs,
  defaultFuelPrice = 145,
  defaultEfficiency = 0,
  lang = 'en'
}) => {
  const t = translations[lang];
  const [mode, setMode] = useState<CalcMode>('budget');
  const [fuelPricePerLiter, setFuelPricePerLiter] = useState<string>(defaultFuelPrice.toString());
  const [distanceKm, setDistanceKm] = useState<string>('');
  const [expectedMileage, setExpectedMileage] = useState<string>(
    defaultEfficiency > 0 ? defaultEfficiency.toFixed(1) : '40'
  );
  const [totalFuelPrice, setTotalFuelPrice] = useState<string>('');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  // Sync defaults when opening
  useEffect(() => {
    if (isOpen) {
      setFuelPricePerLiter(defaultFuelPrice > 0 ? defaultFuelPrice.toString() : '145');
      if (defaultEfficiency > 0) {
        setExpectedMileage(defaultEfficiency.toFixed(1));
      }
      setSavedSuccess(false);
    }
  }, [isOpen, defaultFuelPrice, defaultEfficiency]);

  // Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const P = parseFloat(fuelPricePerLiter) || 0;
  const D = parseFloat(distanceKm) || 0;
  const M = parseFloat(expectedMileage) || 0;
  const T = parseFloat(totalFuelPrice) || 0;

  // Compute outputs based on mode
  const fuelUsedLiters =
    mode === 'budget' ? (M > 0 ? D / M : 0) : P > 0 ? T / P : 0;
  const computedTotalCost =
    mode === 'budget' ? fuelUsedLiters * P : T;
  const computedMileage =
    mode === 'budget' ? M : fuelUsedLiters > 0 ? D / fuelUsedLiters : 0;
  const costPerKm = D > 0 ? computedTotalCost / D : 0;

  const canSave = D > 0 && P > 0 && computedTotalCost > 0 && fuelUsedLiters > 0;

  const handleSaveTrip = () => {
    if (!canSave) return;

    onSaveTripToFuelLogs({
      date: new Date().toISOString().split('T')[0],
      travelKm: D,
      perLiterCost: P,
      totalCost: Math.round(computedTotalCost),
      liters: fuelUsedLiters,
      efficiency: computedMileage,
      fuelGrade: lang === 'bn' ? 'ট্রিপ লগ' : 'Trip Log',
      notes: `Trip Calculator (${D} KM @ ৳${P}/L)`
    });

    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 900);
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
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                    {t.tripCalcTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {t.tripCalcDesc}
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

            {/* Dual-Mode Segmented Control */}
            <div className="flex p-1 rounded-2xl bg-slate-100 dark:bg-zinc-900 mb-5">
              <button
                type="button"
                onClick={() => setMode('budget')}
                className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl transition whitespace-nowrap ${
                  mode === 'budget'
                    ? 'bg-white dark:bg-[#1C1C20] text-[#FF5200] shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'ট্রিপ বাজেট হিসাব' : 'Plan Trip Cost'}
              </button>
              <button
                type="button"
                onClick={() => setMode('mileage')}
                className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl transition whitespace-nowrap ${
                  mode === 'mileage'
                    ? 'bg-white dark:bg-[#1C1C20] text-[#FF5200] shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'মাইলেজ বের করুন' : 'Calculate Mileage'}
              </button>
            </div>

            {/* Inputs */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      value={fuelPricePerLiter}
                      onChange={(e) => setFuelPricePerLiter(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-16 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.bdtSymbol}/L
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.tripDistance}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="1"
                      min="0"
                      placeholder="250"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-12 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.km}
                    </span>
                  </div>
                </div>
              </div>

              {mode === 'budget' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {lang === 'bn' ? 'আপনার গাড়ির গড় মাইলেজ (KM/L)' : 'Expected Vehicle Mileage (KM/L)'}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="40"
                      value={expectedMileage}
                      onChange={(e) => setExpectedMileage(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-16 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      {t.kmPerLiter}
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                    {t.totalCost} ({t.bdtSymbol})
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="10"
                      min="0"
                      placeholder="1450"
                      value={totalFuelPrice}
                      onChange={(e) => setTotalFuelPrice(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-16 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-bold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-semibold">
                      BDT {t.bdtSymbol}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Outputs Display */}
            <div className="mt-6 p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/90 border border-slate-200/80 dark:border-zinc-800/80 space-y-3">
              <p className="text-xs font-extrabold text-slate-700 dark:text-zinc-300">
                {lang === 'bn' ? 'হিসাবকৃত ফলাফল' : 'Calculated Trip Metrics'}
              </p>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-white dark:bg-[#121214] border border-slate-200/60 dark:border-zinc-800">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold">
                    {mode === 'budget' ? t.estFuelNeeded : t.liters}
                  </p>
                  <p className="text-base font-extrabold font-mono-nums text-slate-900 dark:text-white mt-1">
                    {fuelUsedLiters > 0 ? fuelUsedLiters.toFixed(1) : '0.0'}{' '}
                    <span className="text-[10px] font-sans font-normal text-slate-400">L</span>
                  </p>
                </div>

                {mode === 'budget' ? (
                  <div className="p-3 rounded-xl bg-white dark:bg-[#121214] border border-slate-200/60 dark:border-zinc-800">
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold">
                      {t.estTripCost}
                    </p>
                    <p className="text-base font-extrabold font-mono-nums text-[#FF5200] mt-1">
                      {t.bdtSymbol} {computedTotalCost > 0 ? Math.round(computedTotalCost).toLocaleString() : '0'}
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white dark:bg-[#121214] border border-slate-200/60 dark:border-zinc-800">
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold">
                      {t.efficiency}
                    </p>
                    <p className="text-base font-extrabold font-mono-nums text-[#FF5200] mt-1">
                      {computedMileage > 0 ? computedMileage.toFixed(1) : '0.0'}{' '}
                      <span className="text-[10px] font-sans font-normal">{t.kmPerLiter}</span>
                    </p>
                  </div>
                )}

                <div className="p-3 rounded-xl bg-white dark:bg-[#121214] border border-slate-200/60 dark:border-zinc-800">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold">
                    {t.costPerKm}
                  </p>
                  <p className="text-base font-extrabold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    {t.bdtSymbol} {costPerKm > 0 ? costPerKm.toFixed(2) : '0.00'}
                  </p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-bold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              >
                {t.cancel}
              </button>

              <button
                type="button"
                onClick={handleSaveTrip}
                disabled={savedSuccess || !canSave}
                className={`px-5 py-2.5 rounded-full text-xs font-bold text-white shadow-md transition inline-flex items-center gap-2 whitespace-nowrap ${
                  savedSuccess
                    ? 'bg-emerald-600'
                    : 'bg-[#FF5200] hover:bg-[#E04800] disabled:opacity-40'
                }`}
              >
                {savedSuccess ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'সেভ হয়েছে!' : 'Saved to Fuel Logs'}</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t.saveToFuelLogs}</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
