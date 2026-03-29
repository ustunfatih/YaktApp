import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  PlusCircle, 
  BarChart3, 
  Settings, 
  LogOut, 
  Fuel, 
  Gauge, 
  TrendingUp, 
  Wallet,
  Globe,
  Trash2,
  Edit2,
  ChevronRight,
  Info,
  Car
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  Cell,
  PieChart,
  Pie,
  Legend,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis
} from 'recharts';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  Timestamp,
  updateDoc
} from 'firebase/firestore';
import { format } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';
import { db } from './firebase';
import { useAuth, AuthProvider } from './components/AuthContext';
import { useTranslation, LanguageProvider } from './components/LanguageContext';
import { FuelRecord, DrivingMode } from './types';
import { calculateStats } from './services/statsService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("bg-white rounded-2xl p-6 shadow-sm border border-slate-100", className)}>
    {children}
  </div>
);

const StatCard = ({ title, value, icon: Icon, color, unit }: { title: string; value: string | number; icon: any; color: string; unit?: string }) => (
  <Card className="flex items-center gap-4">
    <div className={cn("p-3 rounded-xl", color)}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div>
      <p className="text-sm text-slate-500 font-medium">{title}</p>
      <h3 className="text-2xl font-bold text-slate-900">
        {value} <span className="text-sm font-normal text-slate-400">{unit}</span>
      </h3>
    </div>
  </Card>
);

// --- Main Views ---

const Dashboard = ({ records, onDelete, onEdit }: { records: FuelRecord[], onDelete: (id: string) => void, onEdit: (record: FuelRecord) => void }) => {
  const { t, language } = useTranslation();
  const { profile } = useAuth();
  const stats = useMemo(() => calculateStats(records), [records]);

  const chartData = useMemo(() => {
    return [...records]
      .sort((a, b) => a.date.seconds - b.date.seconds)
      .slice(-10)
      .map(r => ({
        date: format(r.date.toDate(), 'dd MMM', { locale: language === 'tr' ? tr : enUS }),
        liters: r.liters,
        price: r.pricePerLiter,
        cost: r.totalCost
      }));
  }, [records, language]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard 
          title={t('lastConsumption')} 
          value={stats.lastConsumption.toFixed(2)} 
          unit={profile?.unit || "L/100km"}
          icon={Fuel} 
          color="bg-amber-500" 
        />
        <StatCard 
          title={t('avgConsumption')} 
          value={stats.avgConsumption.toFixed(2)} 
          unit={profile?.unit || "L/100km"}
          icon={Fuel} 
          color="bg-emerald-500" 
        />
        <StatCard 
          title={t('totalCost')} 
          value={stats.totalCost.toLocaleString()} 
          unit={profile?.currency || "₺"}
          icon={Wallet} 
          color="bg-blue-500" 
        />
        <StatCard 
          title={t('totalDistance')} 
          value={stats.totalDistance.toLocaleString()} 
          unit="km"
          icon={Gauge} 
          color="bg-indigo-500" 
        />
        <StatCard 
          title={t('costPerKm')} 
          value={stats.costPerKm.toFixed(2)} 
          unit={profile?.currency || "₺"}
          icon={TrendingUp} 
          color="bg-violet-500" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <h3 className="text-lg font-bold mb-6">{t('consumptionTrend')}</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip 
                  contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}}
                />
                <Line type="monotone" dataKey="liters" stroke="#10b981" strokeWidth={3} dot={{r: 4, fill: '#10b981'}} activeDot={{r: 6}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('lastRecords')}</h3>
          <div className="space-y-4">
            {records.slice(0, 5).map((record) => (
              <div key={record.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    record.drivingMode === 'Eco' ? 'bg-emerald-500' : 
                    record.drivingMode === 'Sport' ? 'bg-rose-500' : 'bg-blue-500'
                  )} />
                  <div>
                    <p className="text-sm font-bold">{record.liters} L</p>
                    <p className="text-xs text-slate-400">{format(record.date.toDate(), 'dd.MM.yyyy')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-medium">{record.totalCost} {profile?.currency || "₺"}</p>
                    <p className="text-xs text-slate-400">{record.drivingMode}</p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <button
                      onClick={() => onEdit(record)}
                      className="p-2 text-slate-300 hover:text-blue-500"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDelete(record.id)}
                      className="p-2 text-slate-300 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {records.length === 0 && (
              <div className="text-center py-8 text-slate-400">
                <Info className="w-8 h-8 mx-auto mb-2 opacity-20" />
                <p>{t('noRecords')}</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

const AddRecord = ({ onComplete, lastOdometer, editRecord }: { onComplete: () => void, lastOdometer: number, editRecord?: FuelRecord }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    liters: editRecord?.liters.toString() || '',
    pricePerLiter: editRecord?.pricePerLiter.toString() || '',
    odometer: editRecord?.odometer.toString() || '',
    isFullTank: editRecord?.isFullTank ?? true,
    drivingMode: editRecord?.drivingMode || 'Normal' as DrivingMode,
    notes: editRecord?.notes || '',
    date: editRecord ? format(editRecord.date.toDate(), "yyyy-MM-dd'T'HH:mm") : format(new Date(), "yyyy-MM-dd'T'HH:mm")
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const liters = parseFloat(formData.liters);
    const price = parseFloat(formData.pricePerLiter);
    const odometer = parseFloat(formData.odometer);

    if (isNaN(liters) || isNaN(price) || isNaN(odometer)) {
      setError(t('error'));
      return;
    }

    if (!editRecord && odometer <= lastOdometer) {
      setError(t('odometerError'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = {
        liters,
        pricePerLiter: price,
        totalCost: liters * price,
        odometer,
        isFullTank: formData.isFullTank,
        drivingMode: formData.drivingMode,
        notes: formData.notes,
        date: Timestamp.fromDate(new Date(formData.date))
      };

      if (editRecord) {
        await updateDoc(doc(db, 'users', user.uid, 'fuelRecords', editRecord.id), data);
      } else {
        await addDoc(collection(db, 'users', user.uid, 'fuelRecords'), data);
      }
      onComplete();
    } catch (err) {
      console.error(err);
      setError(t('error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="max-w-2xl mx-auto">
        <h3 className="text-xl font-bold mb-6">{editRecord ? t('edit') : t('addRecord')}</h3>
        {error && (
          <div className="p-4 mb-6 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl text-sm font-medium">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-600">{t('date')}</label>
              <input 
                type="datetime-local" 
                required
                className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                value={formData.date}
                onChange={e => setFormData({...formData, date: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-600">{t('liters')}</label>
              <input 
                type="number" 
                step="0.01"
                required
                placeholder="0.00"
                className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                value={formData.liters}
                onChange={e => setFormData({...formData, liters: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-600">{t('pricePerLiter')}</label>
              <input 
                type="number" 
                step="0.01"
                required
                placeholder="0.00"
                className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                value={formData.pricePerLiter}
                onChange={e => setFormData({...formData, pricePerLiter: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-600">{t('odometer')}</label>
              <input 
                type="number" 
                required
                placeholder="0"
                className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                value={formData.odometer}
                onChange={e => setFormData({...formData, odometer: e.target.value})}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-600">{t('drivingModes')}</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Eco', 'Normal', 'Sport'] as DrivingMode[]).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFormData({...formData, drivingMode: mode})}
                  className={cn(
                    "p-3 rounded-xl border text-sm font-medium transition-all",
                    formData.drivingMode === mode 
                      ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200" 
                      : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                  )}
                >
                  {t(mode.toLowerCase() as any)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl">
            <input 
              type="checkbox" 
              id="fullTank"
              className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              checked={formData.isFullTank}
              onChange={e => setFormData({...formData, isFullTank: e.target.checked})}
            />
            <label htmlFor="fullTank" className="text-sm font-medium text-slate-700">{t('fullTank')}</label>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-600">{t('notes')}</label>
            <textarea 
              className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none min-h-[100px]"
              value={formData.notes}
              onChange={e => setFormData({...formData, notes: e.target.value})}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button 
              type="button"
              onClick={onComplete}
              className="flex-1 p-4 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              {t('cancel')}
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="flex-1 p-4 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 disabled:opacity-50"
            >
              {loading ? "..." : t('save')}
            </button>
          </div>
        </form>
      </Card>
    </motion.div>
  );
};

const Analysis = ({ records }: { records: FuelRecord[] }) => {
  const { t } = useTranslation();
  const stats = useMemo(() => calculateStats(records), [records]);

  const modeData = useMemo(() => {
    return (Object.entries(stats.modeStats) as [DrivingMode, any][]).map(([name, data]) => ({
      name: t(name.toLowerCase() as any),
      consumption: data.avgConsumption,
      color: name === 'Eco' ? '#10b981' : name === 'Sport' ? '#f43f5e' : '#3b82f6'
    }));
  }, [stats, t]);

  const sportDiff = useMemo(() => {
    if (stats.modeStats.Eco.avgConsumption > 0 && stats.modeStats.Sport.avgConsumption > 0) {
      return ((stats.modeStats.Sport.avgConsumption / stats.modeStats.Eco.avgConsumption - 1) * 100).toFixed(1);
    }
    return null;
  }, [stats]);

  const lastDiff = useMemo(() => {
    if (stats.avgConsumption > 0 && stats.lastConsumption > 0) {
      const diff = ((stats.lastConsumption / stats.avgConsumption - 1) * 100);
      return {
        percent: Math.abs(diff).toFixed(1),
        isBetter: diff < 0
      };
    }
    return null;
  }, [stats]);

  const pieData = useMemo(() => {
    return (Object.entries(stats.modeStats) as [DrivingMode, any][]).map(([name, data]) => ({
      name: t(name.toLowerCase() as any),
      value: data.totalDistance,
      color: name === 'Eco' ? '#10b981' : name === 'Sport' ? '#f43f5e' : '#3b82f6'
    }));
  }, [stats, t]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-bold mb-6">{t('modeComparison')} (L/100km)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip cursor={{fill: 'transparent'}} />
                <Bar dataKey="consumption" radius={[8, 8, 0, 0]}>
                  {modeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('distanceByMode')} (km)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('avgConsumptionByMode')}</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={modeData}>
                <PolarGrid stroke="#f1f5f9" />
                <PolarAngleAxis dataKey="name" />
                <PolarRadiusAxis angle={30} domain={[0, 'auto']} />
                <Radar
                  name={t('avgConsumption')}
                  dataKey="consumption"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.6}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('insights')}</h3>
          <div className="space-y-4">
            {lastDiff && (
              <div className={cn(
                "flex gap-4 p-4 rounded-2xl border",
                lastDiff.isBetter ? "bg-emerald-50 border-emerald-100" : "bg-amber-50 border-amber-100"
              )}>
                <div className={cn(
                  "p-2 rounded-xl h-fit",
                  lastDiff.isBetter ? "bg-emerald-500" : "bg-amber-500"
                )}>
                  <Fuel className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className={cn(
                    "font-bold",
                    lastDiff.isBetter ? "text-emerald-900" : "text-amber-900"
                  )}>{t('lastConsumption')}</p>
                  <p className={cn(
                    "text-sm",
                    lastDiff.isBetter ? "text-emerald-700" : "text-amber-700"
                  )}>
                    {t(lastDiff.isBetter ? 'insightLastBetter' : 'insightLastWorse', { percent: lastDiff.percent })}
                  </p>
                </div>
              </div>
            )}

            <div className="flex gap-4 p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
              <div className="p-2 bg-emerald-500 rounded-xl h-fit">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-emerald-900">{t('eco')}</p>
                <p className="text-sm text-emerald-700">{t('insightEco')}</p>
              </div>
            </div>

            {sportDiff && (
              <div className="flex gap-4 p-4 bg-rose-50 rounded-2xl border border-rose-100">
                <div className="p-2 bg-rose-500 rounded-xl h-fit">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-bold text-rose-900">{t('sport')}</p>
                  <p className="text-sm text-rose-700">{t('insightSport', { percent: sportDiff })}</p>
                </div>
              </div>
            )}

            <div className="flex gap-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
              <div className="p-2 bg-blue-500 rounded-xl h-fit">
                <Info className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-blue-900">{t('normal')}</p>
                <p className="text-sm text-blue-700">{t('insightNormal')}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

const RecordsList = ({ records, onDelete, onEdit }: { records: FuelRecord[], onDelete: (id: string) => void, onEdit: (record: FuelRecord) => void }) => {
  const { t, language } = useTranslation();
  const { profile } = useAuth();
  const [displayCount, setDisplayCount] = useState(20);

  const visibleRecords = records.slice(0, displayCount);
  const hasMore = displayCount < records.length;

  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-4">
          {visibleRecords.map((record) => (
            <div key={record.id} className="flex items-center justify-between p-4 rounded-xl hover:bg-slate-50 transition-colors group border-b border-slate-50 last:border-0">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center",
                  record.drivingMode === 'Eco' ? 'bg-emerald-100 text-emerald-600' :
                  record.drivingMode === 'Sport' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-600'
                )}>
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900">{record.liters} L</p>
                    <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full font-medium">
                      {record.drivingMode}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400">
                    {format(record.date.toDate(), 'dd MMMM yyyy HH:mm', { locale: language === 'tr' ? tr : enUS })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right hidden sm:block">
                  <p className="font-bold text-slate-900">{record.totalCost.toLocaleString()} {profile?.currency || "₺"}</p>
                  <p className="text-xs text-slate-400">{record.odometer.toLocaleString()} km</p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => onEdit(record)}
                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => onDelete(record.id)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {hasMore && (
            <button
              onClick={() => setDisplayCount(prev => prev + 20)}
              className="w-full py-3 text-sm font-bold text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
            >
              {t('loadMore')}
            </button>
          )}

          {!hasMore && records.length > 0 && (
            <p className="text-center py-4 text-sm text-slate-400">{t('noMoreRecords')}</p>
          )}

          {records.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              <Info className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>{t('noRecords')}</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

const SettingsView = () => {
  const { t, setLanguage, language } = useTranslation();
  const { profile, updateProfile, logout } = useAuth();
  const [tankCapacity, setTankCapacity] = useState(profile?.tankCapacity?.toString() || '');

  const handleSave = async () => {
    await updateProfile({
      tankCapacity: parseFloat(tankCapacity)
    });
    alert(t('success'));
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <h3 className="text-xl font-bold mb-6">{t('settings')}</h3>
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-600">{t('language')}</label>
            <div className="flex gap-2">
              <button 
                onClick={() => setLanguage('tr')}
                className={cn(
                  "flex-1 p-3 rounded-xl border font-medium transition-all",
                  language === 'tr' ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                )}
              >
                Türkçe
              </button>
              <button 
                onClick={() => setLanguage('en')}
                className={cn(
                  "flex-1 p-3 rounded-xl border font-medium transition-all",
                  language === 'en' ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                )}
              >
                English
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-600">{t('tankCapacity')}</label>
            <input 
              type="number" 
              className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
              value={tankCapacity}
              onChange={e => setTankCapacity(e.target.value)}
            />
          </div>

          <button 
            onClick={handleSave}
            className="w-full p-4 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
          >
            {t('save')}
          </button>
        </div>
      </Card>

      <button 
        onClick={logout}
        className="w-full p-4 rounded-xl font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors flex items-center justify-center gap-2"
      >
        <LogOut className="w-5 h-5" />
        {t('logout')}
      </button>
    </div>
  );
};

// --- Main App ---

const MainApp = () => {
  const { t } = useTranslation();
  const { user, loading: authLoading, login } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'add' | 'analysis' | 'settings' | 'records'>('dashboard');
  const [records, setRecords] = useState<FuelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingRecord, setEditingRecord] = useState<FuelRecord | undefined>(undefined);

  const handleEdit = (record: FuelRecord) => {
    setEditingRecord(record);
    setActiveTab('add');
  };

  const deleteRecord = async (id: string) => {
    if (!user) return;
    if (!window.confirm(t('confirmDelete'))) return;

    try {
      await deleteDoc(doc(db, 'users', user.uid, 'fuelRecords', id));
    } catch (err) {
      console.error(err);
      alert(t('error'));
    }
  };

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'users', user.uid, 'fuelRecords'),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as FuelRecord[];
      setRecords(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  if (authLoading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }} 
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full"
        >
          <div className="w-20 h-20 bg-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl shadow-blue-200">
            <Fuel className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-black text-slate-900 mb-4">{t('appTitle')}</h1>
          <p className="text-slate-500 mb-12">{t('appDesc')}</p>
          <button 
            onClick={login}
            className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 flex items-center justify-center gap-3 hover:bg-slate-50 transition-all shadow-sm"
          >
            <Globe className="w-5 h-5 text-blue-600" />
            {t('loginWithGoogle')}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 lg:pb-0 lg:pl-64">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex flex-col fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-100 p-6">
        <div className="flex items-center gap-3 mb-12 px-2">
          <div className="p-2 bg-blue-600 rounded-xl">
            <Fuel className="w-6 h-6 text-white" />
          </div>
          <h1 className="font-black text-xl tracking-tight">{t('appTitle')}</h1>
        </div>

        <nav className="space-y-2 flex-1">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: t('dashboard') },
            { id: 'records', icon: Fuel, label: t('records') },
            { id: 'add', icon: PlusCircle, label: t('addRecord') },
            { id: 'analysis', icon: BarChart3, label: t('analysis') },
            { id: 'settings', icon: Settings, label: t('settings') },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id as any);
                if (item.id !== 'add') setEditingRecord(undefined);
              }}
              className={cn(
                "w-full flex items-center gap-3 p-4 rounded-2xl font-bold transition-all",
                activeTab === item.id 
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-200" 
                  : "text-slate-500 hover:bg-slate-50"
              )}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 bg-slate-50 rounded-2xl flex items-center gap-3">
          <img src={user.photoURL || ''} className="w-10 h-10 rounded-full" alt="" />
          <div className="overflow-hidden">
            <p className="text-sm font-bold truncate">{user.displayName}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
      </aside>

      {/* Bottom Nav (Mobile) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 py-4 flex justify-between items-center z-50">
        {[
          { id: 'dashboard', icon: LayoutDashboard },
          { id: 'records', icon: Fuel },
          { id: 'add', icon: PlusCircle },
          { id: 'analysis', icon: BarChart3 },
          { id: 'settings', icon: Settings },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setActiveTab(item.id as any);
              if (item.id !== 'add') setEditingRecord(undefined);
            }}
            className={cn(
              "p-3 rounded-2xl transition-all",
              activeTab === item.id ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : "text-slate-400"
            )}
          >
            <item.icon className="w-6 h-6" />
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="p-6 lg:p-12 max-w-7xl mx-auto">
        <header className="mb-12 flex justify-between items-end">
          <div>
            <h2 className="text-3xl font-black text-slate-900 mb-2">
              {activeTab === 'dashboard' ? t('dashboard') : 
               activeTab === 'records' ? t('records') :
               activeTab === 'add' ? (editingRecord ? t('edit') : t('addRecord')) :
               activeTab === 'analysis' ? t('analysis') : t('settings')}
            </h2>
            <p className="text-slate-500">
              {activeTab === 'dashboard' ? t('welcome') + ", " + user.displayName : ""}
            </p>
          </div>
          {activeTab === 'dashboard' && (
            <button 
              onClick={() => setActiveTab('add')}
              className="p-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-blue-200 flex items-center gap-2"
            >
              <PlusCircle className="w-5 h-5" />
              <span className="hidden sm:inline">{t('addRecord')}</span>
            </button>
          )}
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'dashboard' && <Dashboard records={records} onDelete={deleteRecord} onEdit={handleEdit} />}
            {activeTab === 'add' && (
              <AddRecord
                onComplete={() => {
                  setEditingRecord(undefined);
                  setActiveTab('dashboard');
                }}
                lastOdometer={records[0]?.odometer || 0}
                editRecord={editingRecord}
              />
            )}
            {activeTab === 'analysis' && <Analysis records={records} />}
            {activeTab === 'records' && <RecordsList records={records} onDelete={deleteRecord} onEdit={handleEdit} />}
            {activeTab === 'settings' && <SettingsView />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </LanguageProvider>
  );
}
