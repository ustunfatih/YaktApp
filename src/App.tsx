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
  Car,
  Camera,
  Upload,
  Loader2,
  Leaf,
  CalendarClock,
  TrendingDown,
  TreePine,
  Receipt
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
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
  PolarRadiusAxis,
  Brush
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
  <Card className="flex items-center gap-4 p-4 overflow-hidden">
    <div className={cn("p-3 rounded-xl shrink-0", color)}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-sm text-slate-500 font-medium truncate" title={title}>{title}</p>
      <h3 className="text-xl font-bold text-slate-900 truncate font-mono" title={`${value} ${unit || ''}`}>
        {value} <span className="text-sm font-normal text-slate-400 font-sans">{unit}</span>
      </h3>
    </div>
  </Card>
);

// --- Main Views ---

const Dashboard = ({ records, onDelete, onEdit }: { records: FuelRecord[], onDelete: (id: string) => void, onEdit: (record: FuelRecord) => void }) => {
  const { t, language } = useTranslation();
  const { profile } = useAuth();
  const stats = useMemo(() => calculateStats(records), [records]);
  const [timeRange, setTimeRange] = useState<'1m' | '3m' | '6m' | '1y' | 'ytd' | 'all'>('all');

  const chartData = useMemo(() => {
    let startDate = new Date(0);
    
    if (timeRange !== 'all') {
      startDate = new Date();
      switch (timeRange) {
        case '1m': startDate.setMonth(startDate.getMonth() - 1); break;
        case '3m': startDate.setMonth(startDate.getMonth() - 3); break;
        case '6m': startDate.setMonth(startDate.getMonth() - 6); break;
        case '1y': startDate.setFullYear(startDate.getFullYear() - 1); break;
        case 'ytd': startDate = new Date(startDate.getFullYear(), 0, 1); break;
      }
    }

    return [...records]
      .filter(r => r.date.toDate() >= startDate)
      .sort((a, b) => a.date.seconds - b.date.seconds)
      .map(r => ({
        date: format(r.date.toDate(), 'dd MMM', { locale: language === 'tr' ? tr : enUS }),
        liters: r.liters,
        price: r.pricePerLiter,
        cost: r.totalCost
      }));
  }, [records, language, timeRange]);

  const costPerKmData = useMemo(() => {
    const sorted = [...records].sort((a, b) => a.date.seconds - b.date.seconds);
    const allData = [];
    
    for (let i = 1; i < sorted.length; i++) {
      const curr = sorted[i];
      const prev = sorted[i - 1];
      const distance = curr.odometer - prev.odometer;
      
      if (distance > 0) {
        allData.push({
          dateObj: curr.date.toDate(),
          date: format(curr.date.toDate(), 'dd MMM', { locale: language === 'tr' ? tr : enUS }),
          costPerKm: curr.totalCost / distance
        });
      }
    }
    
    if (timeRange === 'all') return allData;

    let startDate = new Date();
    
    switch (timeRange) {
      case '1m': startDate.setMonth(startDate.getMonth() - 1); break;
      case '3m': startDate.setMonth(startDate.getMonth() - 3); break;
      case '6m': startDate.setMonth(startDate.getMonth() - 6); break;
      case '1y': startDate.setFullYear(startDate.getFullYear() - 1); break;
      case 'ytd': startDate = new Date(startDate.getFullYear(), 0, 1); break;
    }
    
    return allData.filter(d => d.dateObj >= startDate);
  }, [records, language, timeRange]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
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
          value={stats.totalCost.toLocaleString(undefined, { maximumFractionDigits: 2 })} 
          unit={profile?.currency || "₺"}
          icon={Wallet} 
          color="bg-blue-500" 
        />
        <StatCard 
          title={t('totalDistance')} 
          value={stats.totalDistance.toLocaleString(undefined, { maximumFractionDigits: 2 })} 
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
        <StatCard 
          title={t('co2Emissions')} 
          value={stats.co2Emissions.toFixed(0)} 
          unit="kg"
          icon={Leaf} 
          color="bg-teal-500" 
        />
        <StatCard 
          title={t('predictedRefuel')} 
          value={stats.predictedNextRefuel ? format(stats.predictedNextRefuel, 'dd MMM', { locale: language === 'tr' ? tr : enUS }) : '-'} 
          unit={stats.predictedNextRefuel ? `~${stats.predictedRefuelCost.toFixed(0)} ${profile?.currency || "₺"}` : ''}
          icon={CalendarClock} 
          color="bg-orange-500" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h3 className="text-lg font-bold">{t('consumptionTrend')}</h3>
            <div className="flex bg-slate-100 p-1 rounded-xl overflow-x-auto hide-scrollbar">
              {(['1m', '3m', '6m', '1y', 'ytd', 'all'] as const).map(range => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={cn(
                    "px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-all",
                    timeRange === range 
                      ? "bg-white text-slate-900 shadow-sm" 
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  {t(`range_${range}` as any)}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} tickFormatter={(val) => val.toFixed(2)} />
                <Tooltip 
                  contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}}
                  formatter={(value: number) => [value.toFixed(2), t('liters')]}
                />
                <Line type="monotone" dataKey="liters" stroke="#10b981" strokeWidth={3} dot={{r: 4, fill: '#10b981'}} activeDot={{r: 6}} />
                <Brush dataKey="date" height={30} stroke="#10b981" fill="#f8fafc" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h3 className="text-lg font-bold">{t('costPerKm')} Trend ({profile?.currency || "₺"}/km)</h3>
            <div className="flex bg-slate-100 p-1 rounded-xl overflow-x-auto hide-scrollbar">
              {(['1m', '3m', '6m', '1y', 'ytd', 'all'] as const).map(range => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={cn(
                    "px-3 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-all",
                    timeRange === range 
                      ? "bg-white text-slate-900 shadow-sm" 
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  {t(`range_${range}` as any)}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={costPerKmData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} tickFormatter={(val) => val.toFixed(2)} />
                <Tooltip 
                  contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}}
                  formatter={(value: number) => [value.toFixed(2), t('costPerKm')]}
                />
                <Line type="monotone" dataKey="costPerKm" stroke="#8b5cf6" strokeWidth={3} dot={{r: 4, fill: '#8b5cf6'}} activeDot={{r: 6}} />
                <Brush dataKey="date" height={30} stroke="#8b5cf6" fill="#f8fafc" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:row-span-2 lg:col-start-3 lg:row-start-1 flex flex-col min-h-0">
          <h3 className="text-lg font-bold mb-6 shrink-0">{t('lastRecords')}</h3>
          <div className="space-y-4 flex-1 overflow-y-auto pr-2 hide-scrollbar min-h-0">
            {records.slice(0, 10).map((record) => (
              <div key={record.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    record.drivingMode === 'Eco' ? 'bg-emerald-500' : 
                    record.drivingMode === 'Sport' ? 'bg-rose-500' : 'bg-blue-500'
                  )} />
                  <div>
                    <p className="text-sm font-bold">{record.liters.toFixed(2)} L</p>
                    <p className="text-xs text-slate-400">{format(record.date.toDate(), 'dd.MM.yyyy')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm font-medium">{record.totalCost.toFixed(2)} {profile?.currency || "₺"}</p>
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
  const [analyzingDashboard, setAnalyzingDashboard] = useState(false);
  const [analyzingPump, setAnalyzingPump] = useState(false);
  const [analyzingReceipt, setAnalyzingReceipt] = useState(false);
  const [dashboardSuccess, setDashboardSuccess] = useState(false);
  const [pumpSuccess, setPumpSuccess] = useState(false);
  const [receiptSuccess, setReceiptSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    liters: editRecord?.liters.toFixed(2) || '',
    pricePerLiter: editRecord?.pricePerLiter.toFixed(2) || '',
    odometer: editRecord?.odometer.toString() || '',
    isFullTank: editRecord?.isFullTank ?? true,
    drivingMode: editRecord?.drivingMode || 'Normal' as DrivingMode,
    notes: editRecord?.notes || '',
    date: editRecord ? format(editRecord.date.toDate(), "yyyy-MM-dd'T'HH:mm") : format(new Date(), "yyyy-MM-dd'T'HH:mm")
  });

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleDashboardPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzingDashboard(true);
    setDashboardSuccess(false);
    setError(null);

    try {
      const base64Data = await fileToBase64(file);
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType: file.type } },
            { text: "Extract the current odometer reading from this car dashboard image. Return only the number." }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              odometer: { type: Type.NUMBER, description: "The odometer reading as a number." }
            },
            required: ["odometer"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      if (result.odometer) {
        setFormData(prev => ({ ...prev, odometer: result.odometer.toString() }));
        setDashboardSuccess(true);
        setTimeout(() => setDashboardSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
      setError(t('analysisError'));
    } finally {
      setAnalyzingDashboard(false);
    }
  };

  const handlePumpPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzingPump(true);
    setPumpSuccess(false);
    setError(null);

    try {
      const base64Data = await fileToBase64(file);
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType: file.type } },
            { text: "Extract the total liters purchased and the total cost from this fuel pump display image." }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              liters: { type: Type.NUMBER, description: "Total liters purchased." },
              totalCost: { type: Type.NUMBER, description: "Total cost of the fuel." }
            },
            required: ["liters", "totalCost"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      if (result.liters && result.totalCost) {
        const pricePerLiter = (result.totalCost / result.liters).toFixed(2);
        setFormData(prev => ({ 
          ...prev, 
          liters: result.liters.toFixed(2),
          pricePerLiter: pricePerLiter.toString()
        }));
        setPumpSuccess(true);
        setTimeout(() => setPumpSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
      setError(t('analysisError'));
    } finally {
      setAnalyzingPump(false);
    }
  };

  const handleReceiptPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzingReceipt(true);
    setReceiptSuccess(false);
    setError(null);

    try {
      const base64Data = await fileToBase64(file);
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType: file.type } },
            { text: "Extract the total liters purchased, the price per liter, and the total cost from this fuel receipt image." }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              liters: { type: Type.NUMBER, description: "Total liters purchased." },
              pricePerLiter: { type: Type.NUMBER, description: "Price per liter." },
              totalCost: { type: Type.NUMBER, description: "Total cost of the fuel." }
            },
            required: ["liters", "pricePerLiter", "totalCost"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      if (result.liters && result.totalCost) {
        const pricePerLiter = result.pricePerLiter || (result.totalCost / result.liters);
        setFormData(prev => ({ 
          ...prev, 
          liters: result.liters.toFixed(2),
          pricePerLiter: pricePerLiter.toFixed(2)
        }));
        setReceiptSuccess(true);
        setTimeout(() => setReceiptSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
      setError(t('analysisError'));
    } finally {
      setAnalyzingReceipt(false);
    }
  };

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
        
        {!editRecord && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="relative group">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleDashboardPhoto}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                disabled={analyzingDashboard}
              />
              <div className={cn(
                "p-4 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-3 text-center relative overflow-hidden",
                analyzingDashboard ? "bg-blue-50 border-blue-200" : 
                dashboardSuccess ? "bg-emerald-50 border-emerald-200" :
                "bg-slate-50 border-slate-200 group-hover:border-blue-300 group-hover:bg-blue-50/30"
              )}>
                <AnimatePresence mode="wait">
                  {analyzingDashboard ? (
                    <motion.div
                      key="analyzing"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                    </motion.div>
                  ) : dashboardSuccess ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center">
                        <motion.svg 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="white" 
                          strokeWidth="3" 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                          className="w-5 h-5"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.5 }}
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </motion.svg>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Gauge className="w-8 h-8 text-slate-400 group-hover:text-blue-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div>
                  <p className="text-sm font-bold text-slate-700">{t('dashboardPhoto')}</p>
                  <p className={cn(
                    "text-xs font-medium",
                    dashboardSuccess ? "text-emerald-600" : "text-slate-400"
                  )}>
                    {analyzingDashboard ? t('analyzing') : dashboardSuccess ? t('analysisSuccess') : t('importPhoto')}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative group">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePumpPhoto}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                disabled={analyzingPump}
              />
              <div className={cn(
                "p-4 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-3 text-center relative overflow-hidden",
                analyzingPump ? "bg-blue-50 border-blue-200" : 
                pumpSuccess ? "bg-emerald-50 border-emerald-200" :
                "bg-slate-50 border-slate-200 group-hover:border-blue-300 group-hover:bg-blue-50/30"
              )}>
                <AnimatePresence mode="wait">
                  {analyzingPump ? (
                    <motion.div
                      key="analyzing"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                    </motion.div>
                  ) : pumpSuccess ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center">
                        <motion.svg 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="white" 
                          strokeWidth="3" 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                          className="w-5 h-5"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.5 }}
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </motion.svg>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Fuel className="w-8 h-8 text-slate-400 group-hover:text-blue-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div>
                  <p className="text-sm font-bold text-slate-700">{t('pumpPhoto')}</p>
                  <p className={cn(
                    "text-xs font-medium",
                    pumpSuccess ? "text-emerald-600" : "text-slate-400"
                  )}>
                    {analyzingPump ? t('analyzing') : pumpSuccess ? t('analysisSuccess') : t('importPhoto')}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative group">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleReceiptPhoto}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                disabled={analyzingReceipt}
              />
              <div className={cn(
                "p-4 rounded-2xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-3 text-center relative overflow-hidden",
                analyzingReceipt ? "bg-blue-50 border-blue-200" : 
                receiptSuccess ? "bg-emerald-50 border-emerald-200" :
                "bg-slate-50 border-slate-200 group-hover:border-blue-300 group-hover:bg-blue-50/30"
              )}>
                <AnimatePresence mode="wait">
                  {analyzingReceipt ? (
                    <motion.div
                      key="analyzing"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                    </motion.div>
                  ) : receiptSuccess ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center">
                        <motion.svg 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="white" 
                          strokeWidth="3" 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                          className="w-5 h-5"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.5 }}
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </motion.svg>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Receipt className="w-8 h-8 text-slate-400 group-hover:text-blue-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div>
                  <p className="text-sm font-bold text-slate-700">{t('receiptPhoto')}</p>
                  <p className={cn(
                    "text-xs font-medium",
                    receiptSuccess ? "text-emerald-600" : "text-slate-400"
                  )}>
                    {analyzingReceipt ? t('analyzing') : receiptSuccess ? t('analysisSuccess') : t('importPhoto')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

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

          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <div className="flex items-center gap-3">
              <div className={cn(
                "p-2 rounded-lg",
                formData.isFullTank ? "bg-blue-100 text-blue-600" : "bg-slate-200 text-slate-500"
              )}>
                <Fuel className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{t('fullTank')}</p>
                <p className="text-xs text-slate-500">{t('fullTankDesc')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFormData({...formData, isFullTank: !formData.isFullTank})}
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                formData.isFullTank ? "bg-blue-600" : "bg-slate-300"
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  formData.isFullTank ? "translate-x-6" : "translate-x-1"
                )}
              />
            </button>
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
  const { t, language } = useTranslation();
  const { profile } = useAuth();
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
      return ((stats.modeStats.Sport.avgConsumption / stats.modeStats.Eco.avgConsumption - 1) * 100).toFixed(2);
    }
    return null;
  }, [stats]);

  const lastDiff = useMemo(() => {
    if (stats.avgConsumption > 0 && stats.lastConsumption > 0) {
      const diff = ((stats.lastConsumption / stats.avgConsumption - 1) * 100);
      return {
        percent: Math.abs(diff).toFixed(2),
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

  const monthlyData = useMemo(() => {
    return stats.monthlyEfficiency.map(d => ({
      name: format(d.date, 'MMM yy', { locale: language === 'tr' ? tr : enUS }),
      consumption: d.avgConsumption
    }));
  }, [stats, language]);

  const dayOfWeekData = useMemo(() => {
    const days = t('daysOfWeek').split(',');
    return stats.dayOfWeekStats.map(d => ({
      name: days[d.day],
      price: d.avgPrice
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
                <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => val.toFixed(2)} />
                <Tooltip cursor={{fill: 'transparent'}} formatter={(value: number) => [value.toFixed(2), t('consumption')]} />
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
                <Tooltip formatter={(value: number) => [value.toLocaleString(undefined, { maximumFractionDigits: 2 }), t('distance')]} />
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
                <PolarRadiusAxis angle={30} domain={[0, 'auto']} tickFormatter={(val) => val.toFixed(2)} />
                <Radar
                  name={t('avgConsumption')}
                  dataKey="consumption"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.6}
                />
                <Tooltip formatter={(value: number) => [value.toFixed(2), t('avgConsumption')]} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('drivingModeRoi')}</h3>
          <div className="space-y-4">
            {(['Eco', 'Sport'] as DrivingMode[]).map(mode => {
              const roi = stats.modeRoi[mode];
              if (!roi) return null;
              const isSavings = roi.totalSavings > 0;
              return (
                <div key={mode} className={cn(
                  "flex gap-4 p-4 rounded-2xl border",
                  isSavings ? "bg-emerald-50 border-emerald-100" : "bg-rose-50 border-rose-100"
                )}>
                  <div className={cn(
                    "p-2 rounded-xl h-fit",
                    isSavings ? "bg-emerald-500" : "bg-rose-500"
                  )}>
                    {isSavings ? <TrendingDown className="w-5 h-5 text-white" /> : <TrendingUp className="w-5 h-5 text-white" />}
                  </div>
                  <div>
                    <p className={cn(
                      "font-bold",
                      isSavings ? "text-emerald-900" : "text-rose-900"
                    )}>{t(mode.toLowerCase() as any)} - {isSavings ? t('savings') : t('losses')}</p>
                    <p className={cn(
                      "text-sm",
                      isSavings ? "text-emerald-700" : "text-rose-700"
                    )}>
                      {Math.abs(roi.totalSavings).toFixed(2)} {profile?.currency || "₺"} {t('comparedToNormal')}
                    </p>
                  </div>
                </div>
              );
            })}
            
            <div className="flex gap-4 p-4 bg-teal-50 rounded-2xl border border-teal-100">
              <div className="p-2 bg-teal-500 rounded-xl h-fit">
                <TreePine className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-teal-900">{t('co2Emissions')}</p>
                <p className="text-sm text-teal-700">
                  {stats.co2Emissions.toFixed(0)} kg CO2 = ~{stats.treesEquivalent.toFixed(1)} {t('treesEquivalent')}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('monthlyEfficiency')} (L/100km)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => val.toFixed(2)} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip cursor={{fill: 'transparent'}} formatter={(value: number) => [value.toFixed(2), t('consumption')]} />
                <Bar dataKey="consumption" fill="#10b981" radius={[8, 8, 0, 0]} />
                <Brush dataKey="name" height={30} stroke="#10b981" fill="#f8fafc" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold mb-6">{t('dayOfWeek')} ({profile?.currency || "₺"}/L)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayOfWeekData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => val.toFixed(2)} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip cursor={{fill: 'transparent'}} formatter={(value: number) => [value.toFixed(2), t('pricePerLiter')]} />
                <Bar dataKey="price" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                <Brush dataKey="name" height={30} stroke="#8b5cf6" fill="#f8fafc" />
              </BarChart>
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
          {visibleRecords.map((record, index) => {
            const previousRecord = records[index + 1];
            return (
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
                    <p className="font-bold text-slate-900 font-mono">{record.liters.toFixed(2)} L</p>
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
                  <p className="font-bold text-slate-900 font-mono">{record.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {profile?.currency || "₺"}</p>
                  <div className="text-xs text-slate-400 flex flex-col items-end font-mono">
                    {previousRecord && (
                      <span><span className="font-sans">{t('before')}:</span> {previousRecord.odometer.toLocaleString(undefined, { maximumFractionDigits: 2 })} km</span>
                    )}
                    <span><span className="font-sans">{t('after')}:</span> {record.odometer.toLocaleString(undefined, { maximumFractionDigits: 2 })} km</span>
                  </div>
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
          )})}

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
  const [fontTheme, setFontTheme] = useState(localStorage.getItem('fontTheme') || 'theme-default');

  const handleFontThemeChange = (theme: string) => {
    setFontTheme(theme);
    localStorage.setItem('fontTheme', theme);
    document.documentElement.className = theme;
  };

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
              className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none font-mono"
              value={tankCapacity}
              onChange={e => setTankCapacity(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-600">{t('fontTheme')}</label>
            <div className="flex flex-col gap-2">
              <button 
                onClick={() => handleFontThemeChange('theme-default')}
                className={cn(
                  "p-3 rounded-xl border transition-all text-left",
                  fontTheme === 'theme-default' ? "bg-blue-50 border-blue-600 text-blue-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}
              >
                <div className="font-bold" style={{fontFamily: '"Inter", sans-serif'}}>Technical</div>
                <div className="text-xs text-slate-500 mt-1" style={{fontFamily: '"JetBrains Mono", monospace'}}>Text: Inter | Numbers: JetBrains Mono</div>
              </button>
              <button 
                onClick={() => handleFontThemeChange('theme-modern')}
                className={cn(
                  "p-3 rounded-xl border transition-all text-left",
                  fontTheme === 'theme-modern' ? "bg-blue-50 border-blue-600 text-blue-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}
              >
                <div className="font-bold" style={{fontFamily: '"Plus Jakarta Sans", sans-serif'}}>Modern</div>
                <div className="text-xs text-slate-500 mt-1" style={{fontFamily: '"Space Grotesk", sans-serif'}}>Text: Plus Jakarta Sans | Numbers: Space Grotesk</div>
              </button>
              <button 
                onClick={() => handleFontThemeChange('theme-professional')}
                className={cn(
                  "p-3 rounded-xl border transition-all text-left",
                  fontTheme === 'theme-professional' ? "bg-blue-50 border-blue-600 text-blue-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}
              >
                <div className="font-bold" style={{fontFamily: '"DM Sans", sans-serif'}}>Professional</div>
                <div className="text-xs text-slate-500 mt-1" style={{fontFamily: '"IBM Plex Mono", monospace'}}>Text: DM Sans | Numbers: IBM Plex Mono</div>
              </button>
            </div>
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

    const savedTheme = localStorage.getItem('fontTheme') || 'theme-default';
    document.documentElement.className = savedTheme;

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