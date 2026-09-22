import { FuelLog, MaintenanceLog, PartSchedule, PartCategory } from '../types';

export const INITIAL_FUEL_LOGS: FuelLog[] = [];

export const INITIAL_MAINTENANCE_LOGS: MaintenanceLog[] = [];

export interface PartPreset {
  partName: string;
  category: PartCategory;
  defaultIntervalKm: number;
  defaultIntervalMonths?: number;
  recommendedBrand?: string;
  notes?: string;
}

export const PART_PRESETS: PartPreset[] = [
  {
    partName: 'Engine Oil',
    category: 'Fluids',
    defaultIntervalKm: 2500,
    defaultIntervalMonths: 4,
    recommendedBrand: '10W-40 Synthetic / Semi-Synthetic',
    notes: 'Regular engine oil change keeps engine cool and friction-free'
  },
  {
    partName: 'Engine Oil Filter',
    category: 'Filters',
    defaultIntervalKm: 5000,
    defaultIntervalMonths: 6,
    notes: 'Change along with every alternate oil change'
  },
  {
    partName: 'Air Filter',
    category: 'Filters',
    defaultIntervalKm: 8000,
    defaultIntervalMonths: 12,
    notes: 'Clean regularly, replace when clogged for optimal mileage'
  },
  {
    partName: 'Spark Plug',
    category: 'Electrical',
    defaultIntervalKm: 10000,
    defaultIntervalMonths: 12,
    recommendedBrand: 'NGK / Denso Iridium',
    notes: 'Ensures crisp ignition and smooth acceleration'
  },
  {
    partName: 'Front Brake Pads',
    category: 'Brakes',
    defaultIntervalKm: 12000,
    notes: 'Inspect pad thickness and replace before rotor wear'
  },
  {
    partName: 'Rear Brake Shoes / Pads',
    category: 'Brakes',
    defaultIntervalKm: 12000,
    notes: 'Crucial for stopping power and safety'
  },
  {
    partName: 'Drive Chain & Sprockets',
    category: 'Transmission & Chain',
    defaultIntervalKm: 15000,
    notes: 'Lube and adjust tension every 500 KM, replace when teeth shark-fin'
  },
  {
    partName: 'Brake Fluid (DOT 3 / 4)',
    category: 'Fluids',
    defaultIntervalKm: 15000,
    defaultIntervalMonths: 12,
    notes: 'Flush and bleed lines to prevent spongy brakes'
  },
  {
    partName: 'Coolant / Radiator Fluid',
    category: 'Fluids',
    defaultIntervalKm: 20000,
    defaultIntervalMonths: 24,
    notes: 'Maintain optimal engine cooling temperature'
  },
  {
    partName: 'Rear Tire',
    category: 'Tires & Wheels',
    defaultIntervalKm: 20000,
    notes: 'Check tread depth and pressure weekly'
  },
  {
    partName: 'Front Tire',
    category: 'Tires & Wheels',
    defaultIntervalKm: 25000,
    notes: 'Inspect for cracks and proper grip'
  },
  {
    partName: 'Battery',
    category: 'Electrical',
    defaultIntervalKm: 30000,
    defaultIntervalMonths: 24,
    notes: 'Check terminal corrosion and voltage'
  }
];

export const INITIAL_PART_SCHEDULES: PartSchedule[] = [];

