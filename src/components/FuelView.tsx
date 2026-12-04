import React, { useState, useMemo } from 'react';
import { FuelLog } from '../types';
import { Language, translations } from '../lib/translations';
import {
  Fuel,
  Plus,
  Trash2,
  Pencil,
  Search,
  Calendar,
  Gauge,
  TrendingUp,
  Droplet
} from 'lucide-react';

interface FuelViewProps {
  logs: FuelLog[];
  onOpenAddFuel: () => void;
  onDeleteLog: (id: string) => void;
  onEditLog?: (log: FuelLog) => void;
  lang: Language;
}

export const FuelView: React.FC<FuelViewProps> = ({
  logs,
  onOpenAddFuel,
  onDeleteLog,
  onEditLog,
  lang
}) => {
  const t = translations[lang];
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return logs;
    return logs.filter((log) => {
      return (
        log.date.includes(term) ||
        (log.notes && log.notes.toLowerCase().includes(term)) ||
        (log.fuelGrade && log.fuelGrade.toLowerCase().includes(term))
      );
    });
  }, [logs, searchTerm]);

  const summary = useMemo(() => {
    const totalSpent = logs.reduce((acc, l) => acc + l.totalCost, 0);
    const totalLiters = logs.reduce((acc, l) => acc + l.liters, 0);
    const totalKm = logs.reduce((acc, l) => acc + l.travelKm, 0);
    const avgEff = totalLiters > 0 ? totalKm / totalLiters : 0;
    const avgCostKm = totalKm > 0 ? totalSpent / totalKm : 0;
    return { totalSpent, totalLiters, avgEff, avgCostKm };
  }, [logs]);

  return (
    <div className="space-y-6 pb-28">
      {/* Top Header & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Fuel className="w-6 h-6 text-[#FF5200]" />
            <span>{t.fuelLogsTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            {t.fuelLogsSubtitle}
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            placeholder={t.searchFuel}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF5200] transition"
          />
        </div>
      </div>

      {/* Compact Fuel Summary Strip */}
      {logs.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="m3-card px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{t.totalSpent}</p>
            <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-nums mt-0.5">
              {t.bdtSymbol} {summary.totalSpent.toLocaleString()}
            </p>
          </div>
          <div className="m3-card px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{t.totalFuel}</p>
            <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-nums mt-0.5">
              {summary.totalLiters.toFixed(1)} L
            </p>
          </div>
          <div className="m3-card px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{t.fuelEfficiency}</p>
            <p className="text-base font-extrabold text-[#FF5200] font-mono-nums mt-0.5">
              {summary.avgEff.toFixed(1)} {t.kmPerLiter}
            </p>
          </div>
          <div className="m3-card px-4 py-3.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{t.avgCostPerKm}</p>
            <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 font-mono-nums mt-0.5">
              {t.bdtSymbol} {summary.avgCostKm.toFixed(2)}
            </p>
          </div>
        </div>
      )}

      {/* History List */}
      {filteredLogs.length > 0 ? (
        <div className="space-y-4">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="m3-card p-5 hover:border-[#FF5200]/40 transition"
            >
              {/* Card Header Row */}
              <div className="flex items-start justify-between gap-3 mb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center shrink-0">
                    <Fuel className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white flex-wrap">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {log.date}
                      </span>
                      <span className="text-slate-300 dark:text-zinc-700" aria-hidden="true">·</span>
                      <span className="text-[#FF5200] font-bold">
                        {log.fuelGrade || (lang === 'bn' ? 'ফুয়েল লগ' : 'Fuel Log')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums flex-wrap">
                      <span>
                        {t.bdtSymbol} {log.perLiterCost} / L
                      </span>
                      {log.odometerKm !== undefined && log.odometerKm > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Gauge className="w-3 h-3" />
                            {log.odometerKm.toLocaleString()} {t.km}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  {deletingId === log.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteLog(log.id);
                          setDeletingId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 transition"
                      >
                        {lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-[11px] font-semibold"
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
                          title={lang === 'bn' ? 'এডিট করুন' : 'Edit fuel log'}
                          aria-label={lang === 'bn' ? 'এডিট করুন' : 'Edit fuel log'}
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

              {/* Clean Metric Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-zinc-800/80 text-xs">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                    {t.distance}
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5 font-mono-nums">
                    {log.travelKm.toLocaleString()} {t.km}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                    {t.liters}
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5 font-mono-nums">
                    {log.liters.toFixed(2)} L
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                    {t.totalCost}
                  </p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5 font-mono-nums">
                    {t.bdtSymbol} {log.totalCost.toLocaleString()}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                    {t.efficiency}
                  </p>
                  <p className="font-bold text-[#FF5200] mt-0.5 font-mono-nums inline-flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {log.efficiency.toFixed(1)} {t.kmPerLiter}
                  </p>
                </div>
              </div>

              {log.notes && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800/60">
                  {log.notes}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : logs.length > 0 ? (
        <div className="m3-card p-10 text-center border-dashed">
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {lang === 'bn'
              ? `"${searchTerm}" দিয়ে কোন ফুয়েল লগ পাওয়া যায়নি।`
              : `No fuel logs match "${searchTerm}".`}
          </p>
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="mt-3 px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition"
          >
            {lang === 'bn' ? 'সার্চ মুছুন' : 'Clear Search'}
          </button>
        </div>
      ) : (
        <div className="m3-card p-12 text-center border-dashed border-2 border-slate-200 dark:border-zinc-800">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#FF5200]/10 text-[#FF5200] flex items-center justify-center">
            <Droplet className="w-7 h-7 stroke-[2.2]" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'এখনো কোন ফুয়েল লগ যোগ করা হয়নি' : 'No Fuel Logs Recorded Yet'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mt-1.5 mb-6 leading-relaxed">
            {lang === 'bn'
              ? 'প্রতিবার তেল নেওয়ার হিসাব যোগ করে লাইভ মাইলেজ (KM/L) এবং প্রতি কিলোমিটার খরচ ট্র্যাক করুন।'
              : 'Log your fill-ups to calculate live fuel efficiency (KM/L) and track your cost per kilometer in BDT (৳).'}
          </p>
          <button
            type="button"
            onClick={onOpenAddFuel}
            className="px-6 py-3 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white font-bold text-xs tracking-wide shadow-lg shadow-[#FF5200]/25 transition inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{lang === 'bn' ? 'প্রথম ফুয়েল লগ যোগ করুন' : 'Record First Fuel Fill-Up'}</span>
          </button>
        </div>
      )}

      {/* Floating Add Button */}
      <button
        type="button"
        onClick={onOpenAddFuel}
        className="fixed bottom-20 right-5 z-30 w-13 h-13 rounded-full bg-[#FF5200] hover:bg-[#E04800] text-white flex items-center justify-center shadow-xl shadow-[#FF5200]/35 hover:scale-105 active:scale-95 transition-transform"
        aria-label={t.addFuelBtn}
        title={t.addFuelBtn}
      >
        <Plus className="w-6 h-6 stroke-[2.75]" />
      </button>
    </div>
  );
};
