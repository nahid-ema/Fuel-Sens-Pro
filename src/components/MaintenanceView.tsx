import React, { useState, useMemo } from 'react';
import { MaintenanceLog, PartSchedule } from '../types';
import { Language, translations } from '../lib/translations';
import { getPartHealth } from '../lib/partUtils';
import { PartSchedulesSection } from './PartSchedulesSection';
import {
  Wrench,
  Cog,
  Plus,
  Trash2,
  Pencil,
  Calendar,
  Gauge,
  Search,
  Clock
} from 'lucide-react';

interface MaintenanceViewProps {
  logs: MaintenanceLog[];
  onOpenAddMaintenance: () => void;
  onDeleteLog: (id: string) => void;
  onEditLog?: (log: MaintenanceLog) => void;
  partSchedules?: PartSchedule[];
  currentOdometer?: number;
  onOpenAddSchedule?: () => void;
  onOpenEditSchedule?: (part: PartSchedule) => void;
  onOpenRecordChange?: (part: PartSchedule) => void;
  onDeleteSchedule?: (id: string) => void;
  onAddStandardPresets?: () => void;
  activeSubTab?: 'schedules' | 'history';
  onChangeSubTab?: (tab: 'schedules' | 'history') => void;
  lang: Language;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  logs,
  onOpenAddMaintenance,
  onDeleteLog,
  onEditLog,
  partSchedules = [],
  currentOdometer = 0,
  onOpenAddSchedule,
  onOpenEditSchedule,
  onOpenRecordChange,
  onDeleteSchedule,
  onAddStandardPresets,
  activeSubTab: controlledSubTab,
  onChangeSubTab,
  lang
}) => {
  const t = translations[lang];

  const [internalSubTab, setInternalSubTab] = useState<'schedules' | 'history'>('schedules');
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: 'schedules' | 'history') => {
    setInternalSubTab(tab);
    if (onChangeSubTab) onChangeSubTab(tab);
  };

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Unified attention count (KM + time)
  const attentionCount = useMemo(
    () =>
      partSchedules.filter((s) => {
        const health = getPartHealth(s, currentOdometer);
        return health.status === 'overdue' || health.status === 'dueSoon';
      }).length,
    [partSchedules, currentOdometer]
  );

  const totalServiceSpend = useMemo(
    () => logs.reduce((acc, log) => acc + log.totalCost, 0),
    [logs]
  );

  const categories = [
    'All',
    'Master Service',
    'Engine Oil',
    'Brake Service',
    'General Service',
    'Tires',
    'Transmission',
    'Other'
  ];

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'All': return t.allCategories;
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

  const filteredLogs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesCategory = selectedCategory === 'All' || log.category === selectedCategory;
      const matchesSearch =
        !term ||
        log.serviceTitle.toLowerCase().includes(term) ||
        (log.notes && log.notes.toLowerCase().includes(term)) ||
        log.date.includes(term);

      return matchesCategory && matchesSearch;
    });
  }, [logs, selectedCategory, searchTerm]);

  return (
    <div className="space-y-6 pb-28">
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Wrench className="w-6 h-6 text-[#FF5200]" />
            <span>{t.maintenanceTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {t.maintenanceSubtitle}
          </p>
        </div>

        {/* Segmented Sub-Tab Control */}
        <div className="p-1 rounded-2xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 inline-flex items-center gap-1 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('schedules')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'schedules'
                ? 'bg-[#FF5200] text-white shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Cog className="w-3.5 h-3.5" />
            <span>{t.tabPartSchedules}</span>
            {attentionCount > 0 ? (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-mono-nums ${
                  activeSubTab === 'schedules'
                    ? 'bg-white text-[#FF5200]'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {attentionCount}
              </span>
            ) : partSchedules.length > 0 ? (
              <span
                className={`text-[11px] font-mono-nums opacity-80`}
              >
                ({partSchedules.length})
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'history'
                ? 'bg-[#FF5200] text-white shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{t.tabServiceLogs}</span>
            <span className="text-[11px] font-mono-nums opacity-80">({logs.length})</span>
          </button>
        </div>
      </div>

      {/* Sub-Tab 1: Part Replacement Schedules */}
      {activeSubTab === 'schedules' && (
        <PartSchedulesSection
          schedules={partSchedules}
          currentOdometer={currentOdometer}
          onOpenAddSchedule={onOpenAddSchedule || onOpenAddMaintenance}
          onOpenEditSchedule={onOpenEditSchedule || (() => {})}
          onOpenRecordChange={onOpenRecordChange || (() => {})}
          onDeleteSchedule={onDeleteSchedule || (() => {})}
          onAddStandardPresets={onAddStandardPresets || (() => {})}
          lang={lang}
        />
      )}

      {/* Sub-Tab 2: Service History Logs */}
      {activeSubTab === 'history' && (
        <div className="space-y-5">
          {/* Spend Summary Strip */}
          {logs.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="m3-card px-4 py-3.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'মোট সার্ভিস খরচ' : 'Total Service Spend'}
                </p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-nums mt-0.5">
                  {t.bdtSymbol} {totalServiceSpend.toLocaleString()}
                </p>
              </div>
              <div className="m3-card px-4 py-3.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'মোট সার্ভিস রেকর্ড' : 'Service Records'}
                </p>
                <p className="text-base font-extrabold text-[#FF5200] font-mono-nums mt-0.5">
                  {logs.length}
                </p>
              </div>
              <div className="m3-card px-4 py-3.5 col-span-2 sm:col-span-1">
                <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  {lang === 'bn' ? 'সর্বশেষ সার্ভিস' : 'Last Service'}
                </p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-nums mt-0.5">
                  {logs[0].date}
                </p>
              </div>
            </div>
          )}

          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#FF5200] text-white'
                        : 'bg-white dark:bg-[#121214] text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 hover:border-[#FF5200]/40'
                    }`}
                  >
                    {getCategoryLabel(cat)}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                placeholder={t.searchMaint}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-2xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
              />
            </div>
          </div>

          {/* Service Log Cards */}
          {filteredLogs.length > 0 ? (
            <div className="space-y-3">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="m3-card p-5 hover:border-[#FF5200]/40 transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center shrink-0 mt-0.5">
                        <Wrench className="w-4 h-4" />
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {log.serviceTitle}
                        </h3>

                        {/* Clean Unboxed Metadata Row */}
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mt-1 flex-wrap tabular-nums">
                          {log.category && (
                            <>
                              <span className="font-semibold text-slate-700 dark:text-zinc-300">
                                {getCategoryLabel(log.category)}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {log.date}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Gauge className="w-3 h-3 text-slate-400" />
                            {log.odometerKm.toLocaleString()} {t.km}
                          </span>
                        </div>

                        {log.notes && (
                          <p className="text-xs text-slate-600 dark:text-zinc-400 mt-2.5 leading-relaxed">
                            {log.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Cost & Actions */}
                    <div className="text-right shrink-0">
                      <span className="text-base font-extrabold text-slate-900 dark:text-white font-mono-nums">
                        {t.bdtSymbol} {log.totalCost.toLocaleString()}
                      </span>

                      <div className="mt-2.5 flex items-center justify-end gap-1">
                        {deletingId === log.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteLog(log.id);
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
                          <>
                            {onEditLog && (
                              <button
                                type="button"
                                onClick={() => onEditLog(log)}
                                className="p-2 rounded-xl text-slate-400 hover:text-[#FF5200] hover:bg-[#FF5200]/10 transition"
                                title={lang === 'bn' ? 'এডিট করুন' : 'Edit service log'}
                                aria-label={lang === 'bn' ? 'এডিট করুন' : 'Edit service log'}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeletingId(log.id)}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                              title={t.delete}
                              aria-label={t.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : logs.length > 0 ? (
            <div className="m3-card p-10 text-center border-dashed">
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {lang === 'bn'
                  ? 'এই ফিল্টারে কোন সার্ভিস লগ খুঁজে পাওয়া যায়নি।'
                  : 'No maintenance records match your current filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchTerm('');
                }}
                className="mt-3 px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-bold"
              >
                {lang === 'bn' ? 'ফিল্টার মুছুন' : 'Clear Filters'}
              </button>
            </div>
          ) : (
            <div className="m3-card p-12 text-center border-dashed border-2 border-slate-200 dark:border-zinc-800">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center">
                <Wrench className="w-7 h-7 stroke-[2.2]" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'কোন সার্ভিস রেকর্ড পাওয়া যায়নি' : 'No Maintenance Records Yet'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mt-1.5 mb-6 leading-relaxed">
                {lang === 'bn'
                  ? 'ইঞ্জিন অয়েল, ব্রেক সার্ভিস ও নিয়মিত মেরামতের ইতিহাস সংরক্ষণ করে গাড়ির পারফেক্ট কন্ডিশন বজায় রাখুন।'
                  : 'Keep your vehicle running smoothly by logging oil changes, brake repairs, engine checkups, and part replacements.'}
              </p>
              <button
                type="button"
                onClick={onOpenAddMaintenance}
                className="px-6 py-3 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/25 transition inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{lang === 'bn' ? 'প্রথম সার্ভিস রেকর্ড যোগ করুন' : 'Record First Service Entry'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating Add Button */}
      <button
        type="button"
        onClick={
          activeSubTab === 'schedules'
            ? onOpenAddSchedule || onOpenAddMaintenance
            : onOpenAddMaintenance
        }
        className="fixed bottom-20 right-5 z-30 w-13 h-13 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white flex items-center justify-center shadow-xl shadow-[#FF5200]/35 hover:scale-105 active:scale-95 transition-transform"
        aria-label={activeSubTab === 'schedules' ? t.addPartScheduleBtn : t.addMaintBtn}
        title={activeSubTab === 'schedules' ? t.addPartScheduleBtn : t.addMaintBtn}
      >
        <Plus className="w-6 h-6 stroke-[2.75]" />
      </button>
    </div>
  );
};
