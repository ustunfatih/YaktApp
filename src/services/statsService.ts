import { FuelRecord, ConsumptionStats, DrivingMode } from '../types';

export const calculateStats = (records: FuelRecord[]): ConsumptionStats => {
  const sortedRecords = [...records].sort((a, b) => a.date.seconds - b.date.seconds);
  
  let totalLiters = 0;
  let totalCost = 0;
  let totalDistance = 0;
  let lastConsumption = 0;
  
  const modeStats: Record<DrivingMode, {
    avgConsumption: number;
    totalDistance: number;
    totalLiters: number;
    count: number;
  }> = {
    Eco: { avgConsumption: 0, totalDistance: 0, totalLiters: 0, count: 0 },
    Normal: { avgConsumption: 0, totalDistance: 0, totalLiters: 0, count: 0 },
    Sport: { avgConsumption: 0, totalDistance: 0, totalLiters: 0, count: 0 }
  };

  if (sortedRecords.length < 2) {
    return {
      avgConsumption: 0,
      lastConsumption: 0,
      totalCost: sortedRecords.reduce((acc, r) => acc + r.totalCost, 0),
      totalLiters: sortedRecords.reduce((acc, r) => acc + r.liters, 0),
      totalDistance: 0,
      costPerKm: 0,
      modeStats
    };
  }

  // Global totals
  totalCost = sortedRecords.reduce((acc, r) => acc + r.totalCost, 0);
  // We exclude the first record's liters for accurate average consumption calculation
  // because those liters were consumed BEFORE the tracked distance.
  const litersForAvg = sortedRecords.slice(1).reduce((acc, r) => acc + r.liters, 0);
  totalLiters = sortedRecords.reduce((acc, r) => acc + r.liters, 0);
  totalDistance = sortedRecords[sortedRecords.length - 1].odometer - sortedRecords[0].odometer;

  // Accurate consumption calculation logic based on user request
  let accumulatedLiters = 0;
  let lastFullTankOdometer = sortedRecords[0].odometer;

  for (let i = 1; i < sortedRecords.length; i++) {
    const prev = sortedRecords[i - 1];
    const curr = sortedRecords[i];
    const distSinceLast = curr.odometer - prev.odometer;
    
    // Mode specific stats
    const mode = curr.drivingMode;
    modeStats[mode].totalDistance += distSinceLast;
    modeStats[mode].totalLiters += curr.liters;
    modeStats[mode].count += 1;

    accumulatedLiters += curr.liters;

    if (curr.isFullTank) {
      const distSinceFull = curr.odometer - lastFullTankOdometer;
      if (distSinceFull > 0) {
        const consumption = (accumulatedLiters / distSinceFull) * 100;
        if (i === sortedRecords.length - 1) {
          lastConsumption = consumption;
        }
      }
      lastFullTankOdometer = curr.odometer;
      accumulatedLiters = 0;
    } else {
      // Partial fill-up: user requested to use distance since last record for "calculations"
      // This is an estimate for this specific segment
      if (distSinceLast > 0) {
        const estimate = (curr.liters / distSinceLast) * 100;
        if (i === sortedRecords.length - 1) {
          lastConsumption = estimate;
        }
      }
    }
  }

  const avgConsumption = totalDistance > 0 ? (litersForAvg / totalDistance) * 100 : 0;
  const costPerKm = totalDistance > 0 ? totalCost / totalDistance : 0;

  // Finalize mode stats
  Object.keys(modeStats).forEach((m) => {
    const mode = m as DrivingMode;
    if (modeStats[mode].totalDistance > 0) {
      modeStats[mode].avgConsumption = (modeStats[mode].totalLiters / modeStats[mode].totalDistance) * 100;
    }
  });

  return {
    avgConsumption,
    lastConsumption,
    totalCost,
    totalLiters,
    totalDistance,
    costPerKm,
    modeStats
  };
};
