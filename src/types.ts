export interface FuelLog {
  id: string;
  userId?: string;
  date: string;
  travelKm: number;
  perLiterCost: number; // in BDT (৳) - default 145 BDT/L
  totalCost: number; // in BDT (৳)
  liters: number; // totalCost / perLiterCost
  efficiency: number; // travelKm / liters (KM/L)
  fuelGrade: string; // "Fuel Log" or fuel description
  odometerKm?: number;
  notes?: string;
}

export interface MaintenanceLog {
  id: string;
  userId?: string;
  serviceTitle: string;
  date: string;
  odometerKm: number;
  totalCost: number; // in BDT (৳)
  notes?: string;
  category?: 'Master Service' | 'Engine Oil' | 'Brake Service' | 'Tires' | 'Transmission' | 'General Service' | 'Other';
}

export type PartCategory =
  | 'Engine'
  | 'Brakes'
  | 'Transmission & Chain'
  | 'Filters'
  | 'Electrical'
  | 'Tires & Wheels'
  | 'Fluids'
  | 'Other';

export interface PartSchedule {
  id: string;
  userId?: string;
  partName: string;
  category: PartCategory;
  intervalKm: number; // e.g. 2500 km
  intervalMonths?: number; // e.g. 4 months
  lastChangedKm: number; // odometer reading when last replaced
  lastChangedDate: string; // YYYY-MM-DD
  recommendedBrand?: string; // e.g. "Motul 7100 10W-40"
  notes?: string;
}

export interface User {
  email: string;
  name?: string;
  isGuest: boolean;
  uid?: string;
}

export type TabType = 'dashboard' | 'fuel' | 'maintenance';

export interface TripCalculation {
  fuelPricePerLiter: number;
  distanceKm: number;
  totalFuelPrice: number;
  fuelUsedLiters: number;
  mileageKmL: number;
  costPerKm: number;
}
