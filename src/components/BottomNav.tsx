import React from 'react';
import { motion } from 'motion/react';
import { LayoutDashboard, Fuel, Wrench } from 'lucide-react';
import { TabType } from '../types';
import { Language, translations } from '../lib/translations';

interface BottomNavProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  fuelCount: number;
  maintenanceCount: number;
  partAttentionCount?: number;
  lang: Language;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  fuelCount,
  maintenanceCount,
  partAttentionCount = 0,
  lang
}) => {
  const t = translations[lang];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-30 pb-safe bg-white/92 dark:bg-[#09090B]/92 backdrop-blur-lg border-t border-slate-200 dark:border-zinc-800 transition-colors"
    >
      <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-around">
        {/* Dashboard Tab */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onChangeTab('dashboard')}
          className={`relative flex flex-col items-center justify-center py-1 px-4 rounded-2xl transition-colors whitespace-nowrap ${
            activeTab === 'dashboard'
              ? 'text-[#FF5200] font-bold'
              : 'text-slate-500 dark:text-zinc-400 font-medium hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-colors ${activeTab === 'dashboard' ? 'bg-[#FF5200]/10' : 'bg-transparent'}`}>
            <LayoutDashboard className={`w-5 h-5 ${activeTab === 'dashboard' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          </div>
          <span className="text-[11px] mt-0.5 tracking-tight">{t.dashboard}</span>
          {activeTab === 'dashboard' && (
            <motion.span
              layoutId="activeTabPill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute -bottom-1 w-8 h-1 rounded-full bg-[#FF5200]"
            />
          )}
        </motion.button>

        {/* Fuel Tab */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onChangeTab('fuel')}
          className={`relative flex flex-col items-center justify-center py-1 px-4 rounded-2xl transition-colors whitespace-nowrap ${
            activeTab === 'fuel'
              ? 'text-[#FF5200] font-bold'
              : 'text-slate-500 dark:text-zinc-400 font-medium hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-colors ${activeTab === 'fuel' ? 'bg-[#FF5200]/10' : 'bg-transparent'}`}>
            <Fuel className={`w-5 h-5 ${activeTab === 'fuel' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          </div>
          <span className="text-[11px] mt-0.5 tracking-tight">{t.fuel}</span>
          {activeTab === 'fuel' && (
            <motion.span
              layoutId="activeTabPill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute -bottom-1 w-8 h-1 rounded-full bg-[#FF5200]"
            />
          )}
          {fuelCount > 0 && (
            <span className="absolute top-0.5 right-1.5 px-1.5 py-0.5 text-[9px] leading-none font-bold font-mono-nums rounded-md bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
              {fuelCount}
            </span>
          )}
        </motion.button>

        {/* Maintenance Tab */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onChangeTab('maintenance')}
          className={`relative flex flex-col items-center justify-center py-1 px-4 rounded-2xl transition-colors whitespace-nowrap ${
            activeTab === 'maintenance'
              ? 'text-[#FF5200] font-bold'
              : 'text-slate-500 dark:text-zinc-400 font-medium hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-colors ${activeTab === 'maintenance' ? 'bg-[#FF5200]/10' : 'bg-transparent'}`}>
            <Wrench className={`w-5 h-5 ${activeTab === 'maintenance' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          </div>
          <span className="text-[11px] mt-0.5 tracking-tight">{t.maintenance}</span>
          {activeTab === 'maintenance' && (
            <motion.span
              layoutId="activeTabPill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute -bottom-1 w-8 h-1 rounded-full bg-[#FF5200]"
            />
          )}
          {partAttentionCount > 0 ? (
            <span className="absolute top-0.5 right-1.5 px-1.5 py-0.5 text-[9px] leading-none font-extrabold font-mono-nums rounded-md bg-rose-500 text-white">
              {partAttentionCount}
            </span>
          ) : maintenanceCount > 0 ? (
            <span className="absolute top-0.5 right-1.5 px-1.5 py-0.5 text-[9px] leading-none font-bold font-mono-nums rounded-md bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
              {maintenanceCount}
            </span>
          ) : null}
        </motion.button>
      </div>
    </nav>
  );
};
