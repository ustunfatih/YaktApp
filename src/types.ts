export type DrivingMode = 'Eco' | 'Normal' | 'Sport';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  tankCapacity?: number;
  language?: 'tr' | 'en';
  currency?: string;
  unit?: 'L/100km' | 'MPG';
  sheetUrl?: string;
}

export interface FuelRecord {
  id: string;
  date: any; // Firestore Timestamp
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  odometer: number;
  previousOdometer?: number;
  isFullTank: boolean;
  drivingMode: DrivingMode;
  notes?: string;
}

export interface ConsumptionStats {
  avgConsumption: number;
  lastConsumption: number;
  totalCost: number;
  totalLiters: number;
  totalDistance: number;
  costPerKm: number;
  modeStats: Record<DrivingMode, {
    avgConsumption: number;
    totalDistance: number;
    totalLiters: number;
    count: number;
  }>;
  co2Emissions: number;
  treesEquivalent: number;
  predictedNextRefuel: Date | null;
  predictedRefuelCost: number;
  burnRateKmPerDay: number;
  monthlyEfficiency: { month: string; avgConsumption: number; date: Date }[];
  dayOfWeekStats: { day: number; avgPrice: number; count: number }[];
  modeRoi: Record<DrivingMode, { savingsPerKm: number; totalSavings: number }>;
}
