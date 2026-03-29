import { FuelRecord, ConsumptionStats, DrivingMode } from '../types';
import { format } from 'date-fns';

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

  const monthlyData: Record<string, { liters: number; distance: number; date: Date }> = {};
  const dayOfWeekData: Record<number, { totalPrice: number; count: number }> = {};

  if (sortedRecords.length < 2) {
    return {
      avgConsumption: 0,
      lastConsumption: 0,
      totalCost: sortedRecords.reduce((acc, r) => acc + r.totalCost, 0),
      totalLiters: sortedRecords.reduce((acc, r) => acc + r.liters, 0),
      totalDistance: 0,
      costPerKm: 0,
      modeStats,
      co2Emissions: 0,
      treesEquivalent: 0,
      predictedNextRefuel: null,
      predictedRefuelCost: 0,
      burnRateKmPerDay: 0,
      monthlyEfficiency: [],
      dayOfWeekStats: [],
      modeRoi: {
        Eco: { savingsPerKm: 0, totalSavings: 0 },
        Normal: { savingsPerKm: 0, totalSavings: 0 },
        Sport: { savingsPerKm: 0, totalSavings: 0 }
      }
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
    const distSinceLast = curr.odometer - (curr.previousOdometer ?? prev.odometer);
    
    // Mode specific stats
    const mode = curr.drivingMode || 'Normal';
    if (modeStats[mode]) {
      modeStats[mode].totalDistance += distSinceLast;
      modeStats[mode].totalLiters += curr.liters;
      modeStats[mode].count += 1;
    }

    const monthKey = format(curr.date.toDate(), 'yyyy-MM');
    if (!monthlyData[monthKey]) monthlyData[monthKey] = { liters: 0, distance: 0, date: curr.date.toDate() };
    monthlyData[monthKey].liters += curr.liters;
    monthlyData[monthKey].distance += distSinceLast;

    const day = curr.date.toDate().getDay();
    if (!dayOfWeekData[day]) dayOfWeekData[day] = { totalPrice: 0, count: 0 };
    dayOfWeekData[day].totalPrice += curr.pricePerLiter;
    dayOfWeekData[day].count += 1;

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

  const co2Emissions = totalLiters * 2.31;
  const treesEquivalent = co2Emissions / 21;

  let predictedNextRefuel = null;
  let predictedRefuelCost = 0;
  let burnRateKmPerDay = 0;

  const firstDate = sortedRecords[0].date.toDate().getTime();
  const lastDate = sortedRecords[sortedRecords.length - 1].date.toDate().getTime();
  const daysTotal = (lastDate - firstDate) / (1000 * 60 * 60 * 24);
  
  if (daysTotal > 0) {
    burnRateKmPerDay = totalDistance / daysTotal;
    const avgDaysBetween = daysTotal / (sortedRecords.length - 1);
    predictedNextRefuel = new Date(lastDate + avgDaysBetween * 24 * 60 * 60 * 1000);
    predictedRefuelCost = totalCost / sortedRecords.length;
  }

  const monthlyEfficiency = Object.entries(monthlyData)
    .map(([key, data]) => ({
      month: key,
      sortKey: key,
      avgConsumption: data.distance > 0 ? (data.liters / data.distance) * 100 : 0,
      date: data.date
    }))
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .slice(-12);

  const dayOfWeekStats = Object.entries(dayOfWeekData).map(([day, data]) => ({
    day: parseInt(day),
    avgPrice: data.totalPrice / data.count,
    count: data.count
  }));

  const avgPricePerLiter = totalLiters > 0 ? totalCost / totalLiters : 0;
  const normalConsumption = modeStats['Normal'].avgConsumption || avgConsumption;
  const normalCostPerKm = (normalConsumption / 100) * avgPricePerLiter;

  const modeRoi = {
    Eco: { savingsPerKm: 0, totalSavings: 0 },
    Normal: { savingsPerKm: 0, totalSavings: 0 },
    Sport: { savingsPerKm: 0, totalSavings: 0 }
  };

  (['Eco', 'Normal', 'Sport'] as DrivingMode[]).forEach(m => {
    const mode = m as DrivingMode;
    const consumption = modeStats[mode].avgConsumption || avgConsumption;
    const modeCostPerKm = (consumption / 100) * avgPricePerLiter;
    const savingsPerKm = normalCostPerKm - modeCostPerKm;
    modeRoi[mode] = {
      savingsPerKm,
      totalSavings: savingsPerKm * modeStats[mode].totalDistance
    };
  });

  return {
    avgConsumption,
    lastConsumption,
    totalCost,
    totalLiters,
    totalDistance,
    costPerKm,
    modeStats,
    co2Emissions,
    treesEquivalent,
    predictedNextRefuel,
    predictedRefuelCost,
    burnRateKmPerDay,
    monthlyEfficiency,
    dayOfWeekStats,
    modeRoi
  };
};
