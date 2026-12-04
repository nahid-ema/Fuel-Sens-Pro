import { PartSchedule, PartCategory } from '../types';
import { Language, translations } from './translations';

export type PartHealthStatus = 'good' | 'dueSoon' | 'overdue';

export interface PartHealth {
  kmTraveled: number;
  kmRemaining: number;
  targetKm: number;
  progressPercent: number;
  lifeRemainingPercent: number;
  daysSinceChange: number | null;
  daysRemaining: number | null;
  isTimeOverdue: boolean;
  isTimeDueSoon: boolean;
  status: PartHealthStatus;
}

export function getPartHealth(schedule: PartSchedule, currentOdometer: number): PartHealth {
  const safeIntervalKm = Math.max(1, schedule.intervalKm || 1);
  const kmTraveled = Math.max(0, currentOdometer - schedule.lastChangedKm);
  const targetKm = schedule.lastChangedKm + safeIntervalKm;
  const kmRemaining = targetKm - currentOdometer;
  const rawProgress = Math.round((kmTraveled / safeIntervalKm) * 100);
  const progressPercent = Math.min(100, Math.max(0, rawProgress));
  const lifeRemainingPercent = Math.max(0, 100 - progressPercent);

  let daysSinceChange: number | null = null;
  let daysRemaining: number | null = null;
  let isTimeOverdue = false;
  let isTimeDueSoon = false;

  if (schedule.intervalMonths && schedule.intervalMonths > 0 && schedule.lastChangedDate) {
    const lastDate = new Date(schedule.lastChangedDate);
    if (!isNaN(lastDate.getTime())) {
      const now = new Date();
      const diffMs = now.getTime() - lastDate.getTime();
      daysSinceChange = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      const dueDate = new Date(lastDate);
      dueDate.setMonth(dueDate.getMonth() + schedule.intervalMonths);
      const remMs = dueDate.getTime() - now.getTime();
      daysRemaining = Math.ceil(remMs / (1000 * 60 * 60 * 24));

      if (daysRemaining <= 0) {
        isTimeOverdue = true;
      } else if (daysRemaining <= 14) {
        isTimeDueSoon = true;
      }
    }
  }

  let status: PartHealthStatus = 'good';
  if (kmRemaining <= 0 || isTimeOverdue) {
    status = 'overdue';
  } else if (kmRemaining <= 350 || lifeRemainingPercent <= 15 || isTimeDueSoon) {
    status = 'dueSoon';
  }

  return {
    kmTraveled,
    kmRemaining,
    targetKm,
    progressPercent,
    lifeRemainingPercent,
    daysSinceChange,
    daysRemaining,
    isTimeOverdue,
    isTimeDueSoon,
    status,
  };
}

export function sortPartSchedulesByUrgency(
  schedules: PartSchedule[],
  currentOdometer: number
): PartSchedule[] {
  const rank: Record<PartHealthStatus, number> = {
    overdue: 0,
    dueSoon: 1,
    good: 2,
  };

  return [...schedules].sort((a, b) => {
    const ha = getPartHealth(a, currentOdometer);
    const hb = getPartHealth(b, currentOdometer);
    if (rank[ha.status] !== rank[hb.status]) {
      return rank[ha.status] - rank[hb.status];
    }
    return ha.kmRemaining - hb.kmRemaining;
  });
}

export function getPartCategoryLabel(cat: PartCategory | string, lang: Language): string {
  const t = translations[lang];
  switch (cat) {
    case 'Engine':
      return t.catEngine;
    case 'Brakes':
      return t.catBrakes;
    case 'Transmission & Chain':
      return t.catTransmissionChain;
    case 'Filters':
      return t.catFilters;
    case 'Electrical':
      return t.catElectrical;
    case 'Tires & Wheels':
      return t.catTiresWheels;
    case 'Fluids':
      return t.catFluids;
    case 'Other':
      return t.catOther;
    default:
      return cat;
  }
}
