import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Cog,
  Plus,
  Trash2,
  Pencil,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Gauge,
  Sparkles,
  Tag,
  Search,
  Check,
  ChevronDown
} from 'lucide-react';
import { PartSchedule, PartCategory } from '../types';
import { PART_PRESETS } from '../data/initialData';
import { Language, translations } from '../lib/translations';

interface PartSchedulesSectionProps {
  schedules: PartSchedule[];
  currentOdometer: number;
  onOpenAddSchedule: () => void;
  onOpenEditSchedule: (part: PartSchedule) => void;
  onOpenRecordChange: (part: PartSchedule) => void;
  onDeleteSchedule: (id: string) => void;
  onAddStandardPresets: () => void;
  lang: Language;
}

export const PartSchedulesSection: React.FC<PartSchedulesSectionProps> = ({
  schedules,
  currentOdometer,
  onOpenAddSchedule,
  onOpenEditSchedule,
  onOpenRecordChange,
  onDeleteSchedule,
  onAddStandardPresets,
  lang
}) => {
  const t = translations[lang];

  const [selectedFilter, setSelectedFilter] = useState<'All' | 'Attention' | PartCategory>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Health and calculation helper for each schedule
  const getPartStatus = (schedule: PartSchedule) => {
    const kmTraveled = Math.max(0, currentOdometer - schedule.lastChangedKm);
    const kmRemaining = (schedule.lastChangedKm + schedule.intervalKm) - currentOdometer;
    const progressPercent = Math.min(100, Math.max(0, Math.round((kmTraveled / schedule.intervalKm) * 100)));
    const lifeRemainingPercent = Math.max(0, 100 - progressPercent);

    let status: 'good' | 'dueSoon' | 'overdue' = 'good';
    if (kmRemaining <= 0) {
      status = 'overdue';
    } else if (kmRemaining <= 350 || lifeRemainingPercent <= 15) {
      status = 'dueSoon';
    }

    return {
      kmTraveled,
      kmRemaining,
      progressPercent,
      lifeRemainingPercent,
      status
    };
  };

  // Tally overall status
  const overdueCount = schedules.filter((s) => getPartStatus(s).status === 'overdue').length;
  const dueSoonCount = schedules.filter((s) => getPartStatus(s).status === 'dueSoon').length;
  const attentionCount = overdueCount + dueSoonCount;

  // Filtered schedules
  const filteredSchedules = schedules.filter((s) => {
    const stat = getPartStatus(s);
    if (selectedFilter === 'Attention') {
      if (stat.status === 'good') return false;
    } else if (selectedFilter !== 'All') {
      if (s.category !== selectedFilter) return false;
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchName = s.partName.toLowerCase().includes(term);
      const matchBrand = (s.recommendedBrand || '').toLowerCase().includes(term);
      const matchNotes = (s.notes || '').toLowerCase().includes(term);
      if (!matchName && !matchBrand && !matchNotes) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">

      {/* Top Banner / Attention Alert if any parts are due */}
      {attentionCount > 0 ? (
        <div className="p-4 rounded-3xl bg-rose-500/10 border border-rose-500/25 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/30">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? `${attentionCount}টি যন্ত্রাংশ পরিবর্তনের সময় হয়েছে বা পার হয়ে গেছে!` : `${attentionCount} Part(s) Need Attention or Replacement!`}
              </h4>
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
                {overdueCount > 0 && `${overdueCount} overdue`}
                {overdueCount > 0 && dueSoonCount > 0 && ' • '}
                {dueSoonCount > 0 && `${dueSoonCount} due soon`}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedFilter('Attention')}
            className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold shrink-0 hover:bg-rose-700 shadow-sm transition"
          >
            {lang === 'bn' ? 'দেখুন' : 'Filter Urgent'}
          </button>
        </div>
      ) : schedules.length > 0 ? (
        <div className="p-4 rounded-3xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/30">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                {t.allPartsInGoodShape}
              </h4>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                {schedules.length} {lang === 'bn' ? 'টি পার্টস শিডিউল সক্রিয়ভাবে ট্র্যাক করা হচ্ছে' : 'components actively tracked with current odometer'}: <strong>{currentOdometer.toLocaleString()} KM</strong>
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Action Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Cog className="w-5 h-5 text-[#FF5200]" />
            <span>{t.partSchedulesTitle}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {t.partSchedulesSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Search Box */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              placeholder={lang === 'bn' ? 'পার্টসের নাম খুঁজুন...' : 'Search parts...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-2xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
            />
          </div>

          {/* Add Part Schedule Button */}
          <button
            onClick={onOpenAddSchedule}
            className="px-4 py-2 rounded-2xl bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-bold shadow-md shadow-[#FF5200]/25 transition flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{t.addPartScheduleBtn}</span>
          </button>
        </div>
      </div>

      {/* Filter Chips */}
      {schedules.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs">
          <button
            onClick={() => setSelectedFilter('All')}
            className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-all ${
              selectedFilter === 'All'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                : 'bg-white dark:bg-[#121214] text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 hover:border-[#FF5200]/30'
            }`}
          >
            {t.allCategories} ({schedules.length})
          </button>

          {attentionCount > 0 && (
            <button
              onClick={() => setSelectedFilter('Attention')}
              className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                selectedFilter === 'Attention'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:border-rose-500/40'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'জরুরি প্রয়োজন' : 'Needs Replacement'} ({attentionCount})</span>
            </button>
          )}

          {(['Fluids', 'Filters', 'Brakes', 'Transmission & Chain', 'Electrical', 'Tires & Wheels'] as PartCategory[]).map((cat) => {
            const count = schedules.filter((s) => s.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                onClick={() => setSelectedFilter(cat)}
                className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-all ${
                  selectedFilter === cat
                    ? 'bg-[#FF5200] text-white shadow-md shadow-[#FF5200]/30'
                    : 'bg-white dark:bg-[#121214] text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 hover:border-[#FF5200]/30'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Part Cards Grid */}
      {filteredSchedules.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSchedules.map((schedule) => {
            const { kmTraveled, kmRemaining, progressPercent, lifeRemainingPercent, status } = getPartStatus(schedule);

            return (
              <div
                key={schedule.id}
                className="m3-card p-5 relative overflow-hidden group hover:border-[#FF5200]/40 transition flex flex-col justify-between"
              >
                <div>
                  {/* Top Row: Part Name + Status Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                          {schedule.partName}
                        </h4>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200/80 dark:border-zinc-700/80">
                          {schedule.category}
                        </span>
                      </div>
                      {schedule.recommendedBrand && (
                        <p className="text-[11px] text-[#FF5200] font-semibold mt-0.5">
                          {schedule.recommendedBrand}
                        </p>
                      )}
                    </div>

                    {/* Status Pill Badge */}
                    <div className="shrink-0">
                      {status === 'overdue' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-[11px] font-extrabold animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{t.statusOverdue}</span>
                        </span>
                      )}
                      {status === 'dueSoon' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[11px] font-extrabold">
                          <AlertCircle className="w-3 h-3" />
                          <span>{t.statusDueSoon}</span>
                        </span>
                      )}
                      {status === 'good' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{t.statusGood}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar & Mileage Status */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex justify-between items-baseline text-xs">
                      <span className="text-slate-500 dark:text-zinc-400 text-[11px]">
                        {t.every} <strong className="text-slate-900 dark:text-white font-bold">{schedule.intervalKm.toLocaleString()} KM</strong>
                        {schedule.intervalMonths && ` (${schedule.intervalMonths} mo)`}
                      </span>
                      <span className="font-extrabold text-xs">
                        {status === 'overdue' ? (
                          <span className="text-rose-600 dark:text-rose-400">
                            {Math.abs(kmRemaining).toLocaleString()} KM {lang === 'bn' ? 'ওভারডিউ' : 'Overdue'}
                          </span>
                        ) : (
                          <span className={status === 'dueSoon' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                            {kmRemaining.toLocaleString()} KM {lang === 'bn' ? 'বাকি' : 'remaining'}
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          status === 'overdue'
                            ? 'bg-rose-500'
                            : status === 'dueSoon'
                            ? 'bg-gradient-to-r from-amber-500 to-[#FF5200]'
                            : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[10px] text-slate-400 dark:text-zinc-500 pt-0.5">
                      <span>{t.replacedAt}: {schedule.lastChangedKm.toLocaleString()} KM</span>
                      <span>Target: {(schedule.lastChangedKm + schedule.intervalKm).toLocaleString()} KM</span>
                    </div>
                  </div>

                  {/* Notes / Last Date */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {schedule.lastChangedDate}
                    </span>
                    {schedule.notes && (
                      <span className="truncate max-w-[180px] italic text-[10px]">
                        {schedule.notes}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Actions Row */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onOpenEditSchedule(schedule)}
                      className="p-1.5 rounded-full text-slate-400 hover:text-[#FF5200] hover:bg-[#FF5200]/10 transition"
                      title={t.editPartScheduleTitle}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {deletingId === schedule.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => onDeleteSchedule(schedule.id)}
                          className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setDeletingId(null)}
                          className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-[10px]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeletingId(schedule.id)}
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                        title="Delete Schedule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Primary "Record Replacement / অংশ পরিবর্তন সম্পন্ন" Button */}
                  <button
                    onClick={() => onOpenRecordChange(schedule)}
                    className="px-3.5 py-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/25 transition flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t.replacePartBtn}</span>
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      ) : schedules.length > 0 ? (
        <div className="p-8 text-center border border-dashed border-slate-200 dark:border-zinc-800 rounded-3xl">
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {lang === 'bn' ? 'এই ফিল্টারে কোন পার্টস খুঁজে পাওয়া যায়নি।' : 'No part schedules match your filter.'}
          </p>
          <button
            onClick={() => {
              setSelectedFilter('All');
              setSearchTerm('');
            }}
            className="mt-3 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        /* Empty State with One-Click Preset Loader */
        <div className="m3-card p-10 text-center border-dashed border-2 border-slate-200 dark:border-zinc-800">
          <div className="w-16 h-16 mx-auto mb-4 rounded-3xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center shadow-inner">
            <Cog className="w-8 h-8 stroke-[2.2]" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {t.noPartSchedulesYet}
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mt-1 mb-6">
            {lang === 'bn' 
              ? 'ইঞ্জিন অয়েল, ফিল্টার, ব্রেক প্যাড ও চেইন পরিবর্তনের নির্দিষ্ট ব্যবধান সেট করে গাড়ির পারফেক্ট কন্ডিশন বজায় রাখুন।' 
              : 'Keep your motorcycle or vehicle in peak shape by tracking interval-based part replacements like engine oil, air filter, and chain.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onAddStandardPresets}
              className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs tracking-wide shadow-lg shadow-emerald-600/30 transition inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t.addDefaultPresets}</span>
            </button>
            <button
              onClick={onOpenAddSchedule}
              className="px-5 py-2.5 rounded-2xl bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/30 transition inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{t.addPartScheduleBtn}</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
