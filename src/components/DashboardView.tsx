import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FuelLog, MaintenanceLog, PartSchedule, TabType } from '../types';
import { Language, translations } from '../lib/translations';
import { getPartHealth, sortPartSchedulesByUrgency, getPartCategoryLabel } from '../lib/partUtils';
import {
  Droplets,
  Gauge,
  Plus,
  ChevronRight,
  Calendar,
  Wrench,
  Cog,
  Activity,
  Edit3,
  Info,
  RotateCcw,
  Check,
  X,
  TrendingUp
} from 'lucide-react';

interface DashboardViewProps {
  fuelLogs: FuelLog[];
  maintenanceLogs: MaintenanceLog[];
  partSchedules?: PartSchedule[];
  onChangeTab: (tab: TabType) => void;
  onOpenMaintenanceSubTab?: (subTab: 'schedules' | 'history') => void;
  onOpenAddFuel: () => void;
  onOpenAddMaintenance: () => void;
  onOpenAddPartSchedule?: () => void;
  onOpenRecordChange?: (part: PartSchedule) => void;
  lang: Language;
  customServiceTarget?: number | null;
  customCurrentOdometer?: number | null;
  onSaveCustomTarget?: (target: number | null) => void;
  onSaveCustomOdometer?: (odometer: number | null) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  fuelLogs,
  maintenanceLogs,
  partSchedules = [],
  onChangeTab,
  onOpenMaintenanceSubTab,
  onOpenAddFuel,
  onOpenAddMaintenance,
  onOpenAddPartSchedule,
  onOpenRecordChange,
  lang,
  customServiceTarget = null,
  customCurrentOdometer = null,
  onSaveCustomTarget,
  onSaveCustomOdometer
}) => {
  const t = translations[lang];

  // 1. Fuel Efficiency & Spend Aggregations
  const totalKm = fuelLogs.reduce((acc, log) => acc + log.travelKm, 0);
  const totalLiters = fuelLogs.reduce((acc, log) => acc + log.liters, 0);
  const totalFuelCost = fuelLogs.reduce((acc, log) => acc + log.totalCost, 0);

  const averageEfficiency = totalLiters > 0 ? (totalKm / totalLiters).toFixed(1) : '--';
  const averageCostPerKm = totalKm > 0 ? (totalFuelCost / totalKm).toFixed(2) : '--';

  // Efficiency trend (chronological last 8 fill-ups)
  const trendPoints = useMemo(() => {
    if (fuelLogs.length < 2) return [];
    const recent = [...fuelLogs].slice(0, 8).reverse();
    const values = recent.map((l) => l.efficiency);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = Math.max(1, maxVal - minVal);
    return recent.map((log, idx) => ({
      id: log.id,
      date: log.date.slice(5),
      efficiency: log.efficiency,
      x: recent.length > 1 ? (idx / (recent.length - 1)) * 100 : 50,
      y: 82 - ((log.efficiency - minVal) / range) * 60,
    }));
  }, [fuelLogs]);

  // 2. Last Fill Volume (fixed duplicate 'L' bug)
  const lastFuelLog = fuelLogs.length > 0 ? fuelLogs[0] : null;
  const lastFillValue = lastFuelLog ? lastFuelLog.liters.toFixed(1) : '0.0';

  // 3. Service Mileage Target & Current Odometer
  const [showEditServiceModal, setShowEditServiceModal] = useState<boolean>(false);
  const [showEditOdometerModal, setShowEditOdometerModal] = useState<boolean>(false);
  const [inputTargetKm, setInputTargetKm] = useState<string>('');
  const [inputOdometerKm, setInputOdometerKm] = useState<string>('');

  // Close inline modals on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEditServiceModal(false);
        setShowEditOdometerModal(false);
      }
    };
    if (showEditServiceModal || showEditOdometerModal) {
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  }, [showEditServiceModal, showEditOdometerModal]);

  const highestOdometerFromFuel = fuelLogs.reduce((max, log) => Math.max(max, log.odometerKm || 0), 0);
  const highestOdometerFromMaint = maintenanceLogs.reduce((max, log) => Math.max(max, log.odometerKm || 0), 0);
  const highestOdometerFromParts = partSchedules.reduce((max, p) => Math.max(max, p.lastChangedKm || 0), 0);
  const autoOdometer = Math.max(highestOdometerFromFuel, highestOdometerFromMaint, highestOdometerFromParts, 0);
  const currentOdometer = customCurrentOdometer !== null ? customCurrentOdometer : autoOdometer;

  const lastMaintenanceOdometer = maintenanceLogs.length > 0 ? maintenanceLogs[0].odometerKm : currentOdometer;
  const autoCalculatedTargetKm = lastMaintenanceOdometer + 5000;
  const nextServiceTargetKm = customServiceTarget !== null ? customServiceTarget : autoCalculatedTargetKm;
  const serviceDeltaKm = nextServiceTargetKm - currentOdometer;
  const isServiceOverdue = nextServiceTargetKm > 0 && serviceDeltaKm <= 0;
  const isServiceDueSoon = !isServiceOverdue && serviceDeltaKm <= 500;
  const serviceIntervalSpan = Math.max(1, nextServiceTargetKm - lastMaintenanceOdometer);
  const serviceProgressPct = isServiceOverdue
    ? 100
    : Math.min(100, Math.max(6, Math.round(((currentOdometer - lastMaintenanceOdometer) / serviceIntervalSpan) * 100)));

  // Dynamic quick presets based on current odometer
  const dynamicTargetPresets = useMemo(() => {
    const base = Math.max(0, currentOdometer);
    return [2500, 3000, 5000].map((offset) => ({
      offset,
      value: Math.ceil((base + offset) / 100) * 100
    }));
  }, [currentOdometer]);

  const handleSaveTarget = (target: number | null) => {
    if (onSaveCustomTarget) onSaveCustomTarget(target);
    setShowEditServiceModal(false);
  };

  const handleSaveOdometer = (odometer: number | null) => {
    if (onSaveCustomOdometer) onSaveCustomOdometer(odometer);
    setShowEditOdometerModal(false);
  };

  // Sort parts by urgency so overdue / due soon always appear first
  const topUrgentParts = useMemo(
    () => sortPartSchedulesByUrgency(partSchedules, currentOdometer).slice(0, 4),
    [partSchedules, currentOdometer]
  );

  // Recent 3 Maintenance Logs
  const recentMaintenance = maintenanceLogs.slice(0, 3);

  const goToMaintenance = (subTab: 'schedules' | 'history') => {
    if (onOpenMaintenanceSubTab) {
      onOpenMaintenanceSubTab(subTab);
    } else {
      onChangeTab('maintenance');
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Hero Efficiency Banner */}
      <section className="m3-hero-card p-6 md:p-8 text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-[#FF5200]/15 rounded-full blur-3xl pointer-events-none" />

        {/* Quiet Metadata Header Row */}
        <div className="flex items-center justify-between flex-wrap gap-2 mb-5 text-xs text-zinc-400">
          <div className="flex items-center gap-2 font-semibold text-zinc-300">
            <Activity className="w-3.5 h-3.5 text-[#FF5200]" />
            <span>{t.fuelEfficiency}</span>
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <span>
              {fuelLogs.length} {lang === 'bn' ? 'টি ফুয়েল লগ' : 'fill-ups'}
            </span>
            {totalFuelCost > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {t.bdtSymbol} {totalFuelCost.toLocaleString()} {lang === 'bn' ? 'মোট খরচ' : 'spent'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Hero Value + Optional Trend Sparkline */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end mb-6">
          <div className="md:col-span-7">
            <div className="flex items-baseline gap-3">
              <span className="text-5xl md:text-6xl font-extrabold tracking-tight text-white font-mono-nums">
                {averageEfficiency}
              </span>
              <span className="text-xl md:text-2xl font-bold text-[#FF5200]">
                {t.kmPerLiter}
              </span>
            </div>

            {/* Sub-Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-5 mt-5 border-t border-zinc-800/80">
              <div>
                <p className="text-[11px] font-medium text-zinc-400">{t.avgCostPerKm}</p>
                <p className="text-lg font-bold text-emerald-400 mt-0.5 font-mono-nums">
                  {t.bdtSymbol} {averageCostPerKm}{' '}
                  <span className="text-xs text-zinc-500 font-sans font-normal">/ {t.km}</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-zinc-400">{t.totalDistance}</p>
                <p className="text-lg font-bold text-white mt-0.5 font-mono-nums">
                  {totalKm.toLocaleString()}{' '}
                  <span className="text-xs text-zinc-500 font-sans font-normal">{t.km}</span>
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] font-medium text-zinc-400">{t.totalFuel}</p>
                <p className="text-lg font-bold text-zinc-200 mt-0.5 font-mono-nums">
                  {totalLiters.toFixed(1)}{' '}
                  <span className="text-xs text-zinc-500 font-sans font-normal">L</span>
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Efficiency Trend Sparkline (when >= 2 logs) or Quick CTA */}
          <div className="md:col-span-5 flex flex-col justify-between gap-4">
            {trendPoints.length >= 2 && (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-2">
                  <span className="flex items-center gap-1.5 font-semibold text-zinc-300">
                    <TrendingUp className="w-3.5 h-3.5 text-[#FF5200]" />
                    {lang === 'bn' ? 'মাইলেজ ট্রেন্ড' : 'Efficiency Trend'}
                  </span>
                  <span className="font-mono-nums text-[10px]">
                    {lang === 'bn' ? `সর্বশেষ ${trendPoints.length}টি` : `Last ${trendPoints.length}`}
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 92"
                  className="w-full h-16 overflow-visible"
                  role="img"
                  aria-label="Fuel efficiency trend chart"
                >
                  <defs>
                    <linearGradient id="effAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF5200" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#FF5200" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d={`M ${trendPoints[0].x} 90 L ${trendPoints.map((p) => `${p.x} ${p.y}`).join(' L ')} L ${trendPoints[trendPoints.length - 1].x} 90 Z`}
                    fill="url(#effAreaGrad)"
                  />
                  <polyline
                    fill="none"
                    stroke="#FF5200"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={trendPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  />
                  {trendPoints.map((pt) => (
                    <circle
                      key={pt.id}
                      cx={pt.x}
                      cy={pt.y}
                      r="2.4"
                      fill="#FFFFFF"
                      stroke="#FF5200"
                      strokeWidth="1.5"
                    >
                      <title>{`${pt.date}: ${pt.efficiency.toFixed(1)} KM/L`}</title>
                    </circle>
                  ))}
                </svg>
                <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono-nums mt-1">
                  <span>{trendPoints[0].date}</span>
                  <span>
                    {trendPoints[trendPoints.length - 1].efficiency.toFixed(1)} {t.kmPerLiter}
                  </span>
                  <span>{trendPoints[trendPoints.length - 1].date}</span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={onOpenAddFuel}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/25 transition whitespace-nowrap"
              >
                {t.addFuelBtn}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Metric Tiles Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Tile 1: Last Fill Volume */}
        <div className="m3-card p-6 hover:border-[#FF5200]/40 transition">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                {lang === 'bn' ? 'সর্বশেষ ফুয়েল পরিমাণ' : 'Last Fill Volume'}
              </p>
              <p className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
                {lastFillValue} <span className="text-base font-bold text-slate-400 font-sans">L</span>
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span className="tabular-nums">
              {lastFuelLog ? `${lastFuelLog.date} · ${lastFuelLog.fuelGrade}` : t.noLogsYet}
            </span>
            {lastFuelLog && (
              <span className="font-semibold text-slate-700 dark:text-zinc-300 font-mono-nums whitespace-nowrap">
                {t.bdtSymbol} {lastFuelLog.perLiterCost} / L
              </span>
            )}
          </div>
        </div>

        {/* Tile 2: Next Service Mileage Target */}
        <div className="m3-card p-6 hover:border-[#FF5200]/40 transition">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                {lang === 'bn' ? 'পরবর্তী সার্ভিস টার্গেট' : 'Next Service Target'}
              </p>
              <p className="text-3xl font-extrabold text-[#FF5200] font-mono-nums">
                {nextServiceTargetKm.toLocaleString()}{' '}
                <span className="text-base font-bold text-slate-500 dark:text-zinc-400 font-sans">
                  {t.km}
                </span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="w-10 h-10 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center">
                <Gauge className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setInputTargetKm(nextServiceTargetKm.toString());
                  setShowEditServiceModal(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF5200]/10 hover:bg-[#FF5200] text-[#FF5200] hover:text-white text-[11px] font-bold transition whitespace-nowrap"
              >
                <Edit3 className="w-3 h-3" />
                <span>{lang === 'bn' ? 'টার্গেট ফিক্স' : 'Set Target'}</span>
              </button>
            </div>
          </div>

          {/* Service Progress */}
          <div className="mt-4 space-y-2">
            <div className="flex justify-between items-center gap-2 text-xs text-slate-600 dark:text-zinc-400 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span>
                  {lang === 'bn' ? 'ওডোমিটার' : 'Odometer'}:{' '}
                  <strong className="text-slate-900 dark:text-white font-bold font-mono-nums">
                    {currentOdometer.toLocaleString()} {t.km}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInputOdometerKm(currentOdometer.toString());
                    setShowEditOdometerModal(true);
                  }}
                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 hover:bg-[#FF5200] hover:text-white text-[10px] font-bold transition inline-flex items-center gap-1"
                  title={lang === 'bn' ? 'ওডোমিটার এডিট করুন' : 'Update Current Odometer'}
                >
                  <Edit3 className="w-2.5 h-2.5" />
                  <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                </button>
              </div>
              <span
                className={`font-bold font-mono-nums text-xs ${
                  isServiceOverdue
                    ? 'text-rose-600 dark:text-rose-400'
                    : isServiceDueSoon
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isServiceOverdue
                  ? lang === 'bn'
                    ? `${Math.abs(serviceDeltaKm).toLocaleString()} কিমি ওভারডিউ`
                    : `${Math.abs(serviceDeltaKm).toLocaleString()} KM overdue`
                  : lang === 'bn'
                  ? `${serviceDeltaKm.toLocaleString()} কিমি বাকি`
                  : `${serviceDeltaKm.toLocaleString()} KM left`}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isServiceOverdue
                    ? 'bg-rose-500'
                    : isServiceDueSoon
                    ? 'bg-amber-500'
                    : 'bg-gradient-to-r from-[#FF5200] to-amber-500'
                }`}
                style={{ width: `${serviceProgressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Specific Part Replacement Schedule & Health Preview */}
      <section className="m3-card p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Cog className="w-5 h-5 text-[#FF5200]" />
              <span>{t.partSchedulesTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {lang === 'bn'
                ? 'জরুরি পার্টসগুলো প্রথমে দেখানো হচ্ছে'
                : 'Most urgent part replacements shown first'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenAddPartSchedule && (
              <button
                type="button"
                onClick={onOpenAddPartSchedule}
                className="p-2 rounded-xl text-slate-500 hover:text-[#FF5200] hover:bg-[#FF5200]/10 transition"
                title={t.addPartScheduleBtn}
                aria-label={t.addPartScheduleBtn}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => goToMaintenance('schedules')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800/80 hover:bg-[#FF5200]/10 hover:text-[#FF5200] text-xs font-bold text-slate-700 dark:text-zinc-200 transition whitespace-nowrap"
            >
              <span>{t.viewAll}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {topUrgentParts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {topUrgentParts.map((part) => {
              const health = getPartHealth(part, currentOdometer);
              const isOverdue = health.status === 'overdue';
              const isDueSoon = health.status === 'dueSoon';

              return (
                <div
                  key={part.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800/80 flex flex-col justify-between hover:border-[#FF5200]/30 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {part.partName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {getPartCategoryLabel(part.category, lang)} · {t.every}{' '}
                        {part.intervalKm.toLocaleString()} {t.km}
                      </p>
                    </div>

                    <span
                      className={`text-[11px] font-bold font-mono-nums shrink-0 ${
                        isOverdue
                          ? 'text-rose-600 dark:text-rose-400'
                          : isDueSoon
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {health.kmRemaining <= 0
                        ? `${Math.abs(health.kmRemaining).toLocaleString()} ${t.km} ${
                            lang === 'bn' ? 'ওভারডিউ' : 'overdue'
                          }`
                        : `${health.kmRemaining.toLocaleString()} ${t.km} ${
                            lang === 'bn' ? 'বাকি' : 'left'
                          }`}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isOverdue
                            ? 'bg-rose-500'
                            : isDueSoon
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, health.progressPercent))}%` }}
                      />
                    </div>
                  </div>

                  {onOpenRecordChange && (
                    <div className="mt-2.5 pt-2.5 border-t border-slate-200/60 dark:border-zinc-800/60 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {part.recommendedBrand || `${t.replacedAt}: ${part.lastChangedKm.toLocaleString()} ${t.km}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenRecordChange(part)}
                        className="text-[11px] font-bold text-[#FF5200] hover:underline whitespace-nowrap shrink-0"
                      >
                        {lang === 'bn' ? 'পরিবর্তন রেকর্ড' : 'Record Change'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-900/50 border border-dashed border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                {lang === 'bn'
                  ? 'বাইকের নির্দিষ্ট পার্টস পরিবর্তন শিডিউল ট্র্যাক করুন'
                  : 'Track specific component change schedules'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {lang === 'bn'
                  ? 'ইঞ্জিন অয়েল, ফিল্টার, চেইন ও স্পার্ক প্লাগের সময়মত সতর্কবার্তা পান।'
                  : 'Get timely reminders for engine oil, filters, spark plug & chain maintenance.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => goToMaintenance('schedules')}
              className="px-4 py-2 rounded-xl bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-bold shrink-0 shadow-sm transition whitespace-nowrap"
            >
              {lang === 'bn' ? 'সেটআপ করুন' : 'Setup Parts'}
            </button>
          </div>
        )}
      </section>

      {/* Recent Maintenance Preview Section */}
      <section className="m3-card p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-[#FF5200]" />
              <span>{t.recentMaintenance}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {lang === 'bn' ? 'সার্ভিস ইতিহাস ও গাড়ির কন্ডিশন লগ' : 'Service history & vehicle health logs'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => goToMaintenance('history')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800/80 hover:bg-[#FF5200]/10 hover:text-[#FF5200] text-xs font-bold text-slate-700 dark:text-zinc-200 transition whitespace-nowrap shrink-0"
          >
            <span>{t.viewAll}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentMaintenance.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {recentMaintenance.map((maint) => (
              <div
                key={maint.id}
                className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center shrink-0">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {maint.serviceTitle}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {maint.date}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {maint.odometerKm.toLocaleString()} {t.km}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-nums">
                    {t.bdtSymbol} {maint.totalCost.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {lang === 'bn' ? 'এখনো কোন সার্ভিস রেকর্ড যোগ করা হয়নি।' : 'No maintenance records logged yet.'}
            </p>
            <button
              type="button"
              onClick={onOpenAddMaintenance}
              className="mt-3 px-4 py-2 rounded-full bg-[#FF5200]/10 text-[#FF5200] text-xs font-bold hover:bg-[#FF5200] hover:text-white transition"
            >
              {t.addMaintBtn}
            </button>
          </div>
        )}
      </section>

      {/* Quiet Footer */}
      <footer className="pt-4 pb-2 text-center border-t border-slate-200/60 dark:border-zinc-800/60">
        <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
          {t.developerCredit}
        </p>
        <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
          Fuel Flow © 2026 · {t.appSubtitle}
        </p>
      </footer>

      {/* Modal: Fix / Change Next Service Target */}
      <AnimatePresence>
        {showEditServiceModal && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowEditServiceModal(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="bg-white dark:bg-zinc-950 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center shrink-0">
                    <Gauge className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'পরবর্তী সার্ভিস টার্গেট ফিক্স করুন' : 'Set Next Service Target'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {lang === 'bn'
                        ? 'বাইকের পরবর্তী সার্ভিস ওডোমিটার (KM) সেট করুন'
                        : "Set your bike's target service odometer"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditServiceModal(false)}
                  aria-label={t.cancel}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-900 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {lang === 'bn' ? 'সার্ভিস টার্গেট কিভাবে হিসাব হয়?' : 'How Service Target Works'}
                  </p>
                  <p className="text-[11px] opacity-90 mt-0.5 leading-relaxed">
                    {lang === 'bn'
                      ? 'অ্যাপটি সর্বশেষ সার্ভিসিং এর সাথে ৫,০০০ কিমি যোগ করে টার্গেট দেয়। আপনি প্রয়োজন অনুযায়ী নতুন টার্গেট সেট করতে পারেন।'
                      : "Automatically adds 5,000 KM to your last service odometer, or set a custom target based on your manufacturer's manual."}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {lang === 'bn' ? 'পরবর্তী সার্ভিস ওডোমিটার টার্গেট (KM)' : 'Next Service Target Odometer (KM)'}
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  value={inputTargetKm}
                  onChange={(e) => setInputTargetKm(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-base font-extrabold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                />
              </div>

              {/* Dynamic Quick Presets relative to current odometer */}
              <div>
                <p className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 mb-2">
                  {lang === 'bn' ? 'বর্তমান ওডোমিটার থেকে দ্রুত সেট করুন' : 'Quick Presets From Current Odometer'}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {dynamicTargetPresets.map((preset) => (
                    <button
                      key={preset.offset}
                      type="button"
                      onClick={() => setInputTargetKm(preset.value.toString())}
                      className="py-2 px-2 rounded-xl bg-slate-100 dark:bg-zinc-900 hover:bg-[#FF5200]/10 hover:text-[#FF5200] text-xs font-bold text-slate-700 dark:text-zinc-300 transition flex flex-col items-center"
                    >
                      <span className="font-mono-nums">{preset.value.toLocaleString()}</span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        +{preset.offset.toLocaleString()} {t.km}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveTarget(null)}
                  className="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'অটো রিসেট' : 'Reset Auto'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const val = parseInt(inputTargetKm, 10);
                    if (!isNaN(val) && val > 0) handleSaveTarget(val);
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-extrabold shadow-lg shadow-[#FF5200]/25 transition flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'টার্গেট সেভ করুন' : 'Save Target'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Edit Current Odometer */}
      <AnimatePresence>
        {showEditOdometerModal && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowEditOdometerModal(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="bg-white dark:bg-zinc-950 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center shrink-0">
                    <Gauge className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'বর্তমান ওডোমিটার আপডেট করুন' : 'Update Current Odometer'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {lang === 'bn'
                        ? 'আপনার বাইকের আসল ওডোমিটার রিডিং বসান'
                        : "Set your bike's actual current odometer reading"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditOdometerModal(false)}
                  aria-label={t.cancel}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-900 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  {lang === 'bn'
                    ? 'বাইকের মিটারের আসল ওডোমিটার কিমি বসান। এর সাথে মিলিয়ে সকল সার্ভিস ও পার্টস পরিবর্তনের রিমাইন্ডার হিসাব হবে।'
                    : "Enter the exact odometer reading from your bike's dash to calculate accurate service and part replacement countdowns."}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-zinc-400 mb-1.5">
                  {lang === 'bn' ? 'বর্তমান ওডোমিটার (KM)' : 'Current Odometer (KM)'}
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={inputOdometerKm}
                  onChange={(e) => setInputOdometerKm(e.target.value)}
                  placeholder="e.g. 15000"
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-base font-extrabold font-mono-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200]"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveOdometer(null)}
                  className="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'অটো রিসেট' : 'Reset Auto'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const val = parseInt(inputOdometerKm, 10);
                    if (!isNaN(val) && val >= 0) handleSaveOdometer(val);
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-extrabold shadow-lg shadow-[#FF5200]/25 transition flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ওডোমিটার সেভ করুন' : 'Save Odometer'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
