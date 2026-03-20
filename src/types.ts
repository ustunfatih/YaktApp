export type DrivingMode = 'Eco' | 'Normal' | 'Sport';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  tankCapacity?: number;
  language?: 'tr' | 'en';
  currency?: string;
  unit?: 'L/100km' | 'MPG';
}

export interface FuelRecord {
  id: string;
  date: any; // Firestore Timestamp
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  odometer: number;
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
}
