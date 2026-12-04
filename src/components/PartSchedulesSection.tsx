import React, { useState, useMemo } from 'react';
import {
  Cog,
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Sparkles,
  Search,
  Clock
} from 'lucide-react';
import { PartSchedule, PartCategory } from '../types';
import { PART_PRESETS } from '../data/initialData';
import { Language, translations } from '../lib/translations';
import { getPartHealth, sortPartSchedulesByUrgency, getPartCategoryLabel } from '../lib/partUtils';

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

const ALL_CATEGORIES: PartCategory[] = [
  'Fluids',
  'Filters',
  'Engine',
  'Brakes',
  'Transmission & Chain',
  'Electrical',
  'Tires & Wheels',
  'Other'
];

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

  const sortedSchedules = useMemo(
    () => sortPartSchedulesByUrgency(schedules, currentOdometer),
    [schedules, currentOdometer]
  );

  // Tally overall status
  const { overdueCount, dueSoonCount, attentionCount } = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    for (const s of schedules) {
      const h = getPartHealth(s, currentOdometer);
      if (h.status === 'overdue') overdue++;
      else if (h.status === 'dueSoon') dueSoon++;
    }
    return { overdueCount: overdue, dueSoonCount: dueSoon, attentionCount: overdue + dueSoon };
  }, [schedules, currentOdometer]);

  // Check if any standard presets can still be added
  const hasUnaddedPresets = useMemo(() => {
    const existingNames = new Set(schedules.map((s) => s.partName.toLowerCase()));
    return PART_PRESETS.some((p) => !existingNames.has(p.partName.toLowerCase()));
  }, [schedules]);

  // Filtered schedules (already sorted by urgency)
  const filteredSchedules = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return sortedSchedules.filter((s) => {
      const health = getPartHealth(s, currentOdometer);
      if (selectedFilter === 'Attention') {
        if (health.status === 'good') return false;
      } else if (selectedFilter !== 'All') {
        if (s.category !== selectedFilter) return false;
      }

      if (term) {
        const matchName = s.partName.toLowerCase().includes(term);
        const matchBrand = (s.recommendedBrand || '').toLowerCase().includes(term);
        const matchNotes = (s.notes || '').toLowerCase().includes(term);
        if (!matchName && !matchBrand && !matchNotes) return false;
      }

      return true;
    });
  }, [sortedSchedules, currentOdometer, selectedFilter, searchTerm]);

  return (
    <div className="space-y-5">
      {/* Top Status Banner */}
      {attentionCount > 0 ? (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? `${attentionCount}টি যন্ত্রাংশ পরিবর্তনের সময় হয়েছে বা পার হয়ে গেছে`
                  : `${attentionCount} Part(s) Need Attention or Replacement`}
              </h4>
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                {overdueCount > 0 &&
                  (lang === 'bn' ? `${overdueCount}টি ওভারডিউ` : `${overdueCount} overdue`)}
                {overdueCount > 0 && dueSoonCount > 0 && ' · '}
                {dueSoonCount > 0 &&
                  (lang === 'bn' ? `${dueSoonCount}টি শীঘ্রই প্রয়োজন` : `${dueSoonCount} due soon`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedFilter(selectedFilter === 'Attention' ? 'All' : 'Attention')}
            className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold shrink-0 hover:bg-rose-700 transition whitespace-nowrap self-start sm:self-auto"
          >
            {selectedFilter === 'Attention'
              ? lang === 'bn'
                ? 'সব দেখুন'
                : 'Show All'
              : lang === 'bn'
              ? 'জরুরি দেখুন'
              : 'Filter Urgent'}
          </button>
        </div>
      ) : schedules.length > 0 ? (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {t.allPartsInGoodShape}
            </h4>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
              {schedules.length}{' '}
              {lang === 'bn'
                ? 'টি পার্টস শিডিউল সক্রিয়ভাবে ট্র্যাক করা হচ্ছে · ওডোমিটার:'
                : 'parts tracked · Current odometer:'}{' '}
              <strong className="font-mono-nums">
                {currentOdometer.toLocaleString()} {t.km}
              </strong>
            </p>
          </div>
        </div>
      ) : null}

      {/* Action Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Cog className="w-5 h-5 text-[#FF5200]" />
            <span>{t.partSchedulesTitle}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {t.partSchedulesSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none sm:w-52">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              placeholder={lang === 'bn' ? 'পার্টসের নাম খুঁজুন...' : 'Search parts...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
            />
          </div>

          {schedules.length > 0 && hasUnaddedPresets && (
            <button
              type="button"
              onClick={onAddStandardPresets}
              className="px-3 py-2 rounded-xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 hover:border-emerald-500/50 text-emerald-600 dark:text-emerald-400 text-xs font-bold transition inline-flex items-center gap-1.5 whitespace-nowrap"
              title={t.addDefaultPresets}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'স্ট্যান্ডার্ড প্রিসেট' : 'Add Presets'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddSchedule}
            className="px-4 py-2 rounded-xl bg-[#FF5200] hover:bg-[#E04800] text-white text-xs font-bold shadow-sm transition inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t.addPartScheduleBtn}</span>
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      {schedules.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
          <button
            type="button"
            onClick={() => setSelectedFilter('All')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
              selectedFilter === 'All'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-white dark:bg-[#121214] text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 hover:border-[#FF5200]/30'
            }`}
          >
            {t.allCategories} ({schedules.length})
          </button>

          {attentionCount > 0 && (
            <button
              type="button"
              onClick={() => setSelectedFilter('Attention')}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                selectedFilter === 'Attention'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:border-rose-500/40'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'জরুরি প্রয়োজন' : 'Needs Replacement'} ({attentionCount})
              </span>
            </button>
          )}

          {ALL_CATEGORIES.map((cat) => {
            const count = schedules.filter((s) => s.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFilter(cat)}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
                  selectedFilter === cat
                    ? 'bg-[#FF5200] text-white'
                    : 'bg-white dark:bg-[#121214] text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 hover:border-[#FF5200]/30'
                }`}
              >
                {getPartCategoryLabel(cat, lang)} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Part Cards Grid */}
      {filteredSchedules.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSchedules.map((schedule) => {
            const health = getPartHealth(schedule, currentOdometer);
            const { kmRemaining, targetKm, progressPercent, daysRemaining, status } = health;

            return (
              <div
                key={schedule.id}
                className="m3-card p-5 hover:border-[#FF5200]/40 transition flex flex-col justify-between"
              >
                <div>
                  {/* Top Row: Part Name & Status */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {schedule.partName}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                        <span>{getPartCategoryLabel(schedule.category, lang)}</span>
                        {schedule.recommendedBrand && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-[#FF5200] font-semibold">
                              {schedule.recommendedBrand}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {/* Semantic Status Label with Icon (color + text) */}
                    <div className="shrink-0">
                      {status === 'overdue' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{t.statusOverdue}</span>
                        </span>
                      )}
                      {status === 'dueSoon' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{t.statusDueSoon}</span>
                        </span>
                      )}
                      {status === 'good' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.statusGood}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar & Mileage Status */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex justify-between items-baseline gap-2 text-xs">
                      <span className="text-slate-500 dark:text-zinc-400 text-[11px] tabular-nums">
                        {t.every}{' '}
                        <strong className="text-slate-900 dark:text-white font-bold font-mono-nums">
                          {schedule.intervalKm.toLocaleString()} {t.km}
                        </strong>
                        {schedule.intervalMonths
                          ? ` (${schedule.intervalMonths} ${lang === 'bn' ? 'মাস' : 'mo'})`
                          : ''}
                      </span>

                      <span className="font-extrabold text-xs font-mono-nums whitespace-nowrap">
                        {kmRemaining <= 0 ? (
                          <span className="text-rose-600 dark:text-rose-400">
                            {Math.abs(kmRemaining).toLocaleString()} {t.km}{' '}
                            {lang === 'bn' ? 'ওভারডিউ' : 'overdue'}
                          </span>
                        ) : (
                          <span
                            className={
                              status === 'dueSoon'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {kmRemaining.toLocaleString()} {t.km}{' '}
                            {lang === 'bn' ? 'বাকি' : 'left'}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          status === 'overdue'
                            ? 'bg-rose-500'
                            : status === 'dueSoon'
                            ? 'bg-gradient-to-r from-amber-500 to-[#FF5200]'
                            : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[11px] text-slate-400 dark:text-zinc-500 pt-0.5 font-mono-nums">
                      <span>
                        {t.replacedAt}: {schedule.lastChangedKm.toLocaleString()} {t.km}
                      </span>
                      <span>
                        {lang === 'bn' ? 'টার্গেট' : 'Due'}: {targetKm.toLocaleString()} {t.km}
                      </span>
                    </div>
                  </div>

                  {/* Last Changed Date, Time Remaining & Notes */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {schedule.lastChangedDate}
                      </span>
                      {daysRemaining !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              daysRemaining <= 0
                                ? 'text-rose-500'
                                : daysRemaining <= 14
                                ? 'text-amber-500'
                                : ''
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {daysRemaining <= 0
                              ? lang === 'bn'
                                ? `${Math.abs(daysRemaining)} দিন ওভারডিউ`
                                : `${Math.abs(daysRemaining)}d overdue`
                              : lang === 'bn'
                              ? `${daysRemaining} দিন বাকি`
                              : `${daysRemaining}d left`}
                          </span>
                        </>
                      )}
                    </div>
                    {schedule.notes && (
                      <span className="truncate max-w-[160px] text-[11px]" title={schedule.notes}>
                        {schedule.notes}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Actions Row */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenEditSchedule(schedule)}
                      className="p-2 rounded-xl text-slate-400 hover:text-[#FF5200] hover:bg-[#FF5200]/10 transition"
                      title={t.editPartScheduleTitle}
                      aria-label={t.editPartScheduleTitle}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {deletingId === schedule.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSchedule(schedule.id);
                            setDeletingId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                        >
                          {lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-[11px]"
                        >
                          {t.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingId(schedule.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                        title={t.delete}
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenRecordChange(schedule)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition inline-flex items-center gap-1.5 whitespace-nowrap"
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
            {lang === 'bn'
              ? 'এই ফিল্টারে কোন পার্টস খুঁজে পাওয়া যায়নি।'
              : 'No part schedules match your filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedFilter('All');
              setSearchTerm('');
            }}
            className="mt-3 px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold"
          >
            {lang === 'bn' ? 'ফিল্টার মুছুন' : 'Clear Filters'}
          </button>
        </div>
      ) : (
        <div className="m3-card p-10 text-center border-dashed border-2 border-slate-200 dark:border-zinc-800">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center">
            <Cog className="w-7 h-7 stroke-[2.2]" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {t.noPartSchedulesYet}
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mt-1.5 mb-6 leading-relaxed">
            {lang === 'bn'
              ? 'ইঞ্জিন অয়েল, ফিল্টার, ব্রেক প্যাড ও চেইন পরিবর্তনের নির্দিষ্ট ব্যবধান সেট করে গাড়ির পারফেক্ট কন্ডিশন বজায় রাখুন।'
              : 'Keep your bike in peak shape by tracking interval-based part replacements like engine oil, air filter, spark plug, and chain.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddStandardPresets}
              className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs tracking-wide shadow-md shadow-emerald-600/20 transition inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t.addDefaultPresets}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddSchedule}
              className="px-5 py-2.5 rounded-2xl bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-md shadow-[#FF5200]/20 transition inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{t.addPartScheduleBtn}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
