import { useState, useMemo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { formatRibuanInput, parseRibuanInput } from '../utils/formatCurrencyInput';
import { 
  TrendingUp, 
  TrendingDown,
  Wallet, 
  Receipt, 
  MoreHorizontal, 
  Info, 
  Activity,
  Award,
  CalendarDays,
  Users,
  ShieldAlert,
  ShieldCheck,
  Shield,
  Clock,
  Lock,
  Unlock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
  UserCheck,
  CheckCircle2,
  Download,
  Coins
} from 'lucide-react';
import { safeAddToQueue, clearActiveShift } from '../utils/storageEngine';
import { flushMutationQueue } from '../utils/syncEngine';
import { DEFAULT_CAPSTER_COMMISSION_RATE } from '../utils/dashboardSelectors';
import {
  BARBERSHOP_OPS_EVENT,
  getTodayPettyCashTotal,
  getTodayTipsTotal,
  getTodayPettyCashList,
  getTodayTipsList,
} from '../utils/barbershopOps';

interface DashboardViewProps {
  userRole: 'Owner/Manager' | 'Kasir/Front Desk' | 'Terapis';
  syncStatus?: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  queueCount?: number;
  totalSalesToday?: number;
  successTransactionsCount?: number;
  yesterdaySales?: number;
  yesterdayTransactionsCount?: number;
  guestRatio?: number;
  topServices?: Array<{
    name: string;
    percentage: number;
    count: number;
    color: string;
    textClass: string;
  }>;
  activityData?: Array<{
    label: string;
    value: number;
    raw: string;
    peak?: boolean;
  }>;
  averageTicketSize?: number;
  paymentMethodSplits?: { Cash: number; QRIS: number; BankTransfer: number };
  membershipTierCounts?: { Platinum: number; Gold: number; Silver: number };
  shiftSummary?: {
    id?: string;
    operatorName: string;
    shiftStatus: 'Open' | 'Closed';
    startingCash: number;
    expectedCash: number;
    shiftDuration: string;
  };
  bookingStats?: {
    total: number;
    done: number;
    inProgress: number;
    scheduled: number;
  };
  systemDiagnostics?: any | null;
  safeModeViewModel?: {
    isSafeModeActive: boolean;
    degradedBannerMessage: string;
  };
  isOnline?: boolean;
  hybridRevenue?: {
    finalRevenueSeries: Array<{ date: string; total: number }>;
    serverRevenueSeries: Array<{ date: string; total: number }>;
    offlineDeltaSeries: Array<{ date: string; total: number }>;
    conflictResolutionLog: Array<{ type: string; message: string; timestamp: string }>;
  };
  capsterCommissions?: Array<{
    capsterId: string;
    capsterName: string;
    serviceCount: number;
    grossRevenue: number;
    estimatedCommission: number;
  }>;
}

function getISOWeekString(dateStr: string): string {
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  
  const target = new Date(year, month, day);
  const dayNum = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNum + 3);
  const firstThursday = target.getTime();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
  }
  const weekNum = 1 + Math.ceil((firstThursday - target.getTime()) / 604800000);
  const weekYear = new Date(firstThursday).getFullYear();
  return `${weekYear}-W${weekNum.toString().padStart(2, '0')}`;
}

export default function DashboardView({ 
  userRole,
  syncStatus = 'HEALTHY',
  queueCount = 0,
  totalSalesToday = 0,
  successTransactionsCount = 0,
  yesterdaySales = 0,
  yesterdayTransactionsCount = 0,
  guestRatio = 0,
  topServices = [],
  activityData = [],
  averageTicketSize = 0,
  paymentMethodSplits = { Cash: 0, QRIS: 0, BankTransfer: 0 },
  membershipTierCounts = { Platinum: 0, Gold: 0, Silver: 0 },
  shiftSummary = {
    id: undefined,
    operatorName: '',
    shiftStatus: 'Closed',
    startingCash: 0,
    expectedCash: 0,
    shiftDuration: '00:00'
  },
  bookingStats = {
    total: 0,
    done: 0,
    inProgress: 0,
    scheduled: 0
  },
  systemDiagnostics = null,
  safeModeViewModel = {
    isSafeModeActive: false,
    degradedBannerMessage: ''
  },
  isOnline = true,
  hybridRevenue = {
    finalRevenueSeries: [],
    serverRevenueSeries: [],
    offlineDeltaSeries: [],
    conflictResolutionLog: []
  },
  capsterCommissions = []
}: DashboardViewProps) {
  const {
    finalRevenueSeries = [],
    serverRevenueSeries = [],
    offlineDeltaSeries = [],
    conflictResolutionLog = []
  } = hybridRevenue;

  // Dynamic Growth Calculations
  const revenueGrowthPercentage = useMemo(() => {
    if (yesterdaySales === 0) {
      return totalSalesToday > 0 ? 100.0 : 0.0;
    }
    return ((totalSalesToday - yesterdaySales) / yesterdaySales) * 100;
  }, [totalSalesToday, yesterdaySales]);

  const transactionGrowthDiff = useMemo(() => {
    return successTransactionsCount - yesterdayTransactionsCount;
  }, [successTransactionsCount, yesterdayTransactionsCount]);


  const [hoveredSlice, setHoveredSlice] = useState<number | null>(null);
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const closeShiftLockRef = useRef(false);
  const [isClosingShift, setIsClosingShift] = useState(false);
  const [closedShifts, setClosedShifts] = useState<Array<{
    id: string;
    operator_name: string;
    start_time: string;
    end_time: string | null;
    starting_cash: number;
    expected_cash: number;
    actual_cash: number;
  }>>([]);
  const [isLoadingShiftHistory, setIsLoadingShiftHistory] = useState(false);
  const [showAllShiftHistory, setShowAllShiftHistory] = useState(false);

  const fetchClosedShifts = async () => {
    if (userRole !== 'Owner/Manager' || !isOnline) return;
    setIsLoadingShiftHistory(true);
    try {
      const { supabase } = await import('../lib/supabaseClient');
      const { data, error } = await supabase
        .from('cash_shifts')
        .select('id, operator_name, start_time, end_time, starting_cash, expected_cash, actual_cash')
        .eq('status', 'Closed')
        .order('end_time', { ascending: false })
        .limit(20);

      if (!error && Array.isArray(data)) {
        setClosedShifts(
          data.map((row: any) => ({
            id: row.id,
            operator_name: row.operator_name || 'Kasir',
            start_time: row.start_time,
            end_time: row.end_time,
            starting_cash: Number(row.starting_cash) || 0,
            expected_cash: Number(row.expected_cash) || 0,
            actual_cash: row.actual_cash !== null && row.actual_cash !== undefined ? Number(row.actual_cash) : 0,
          }))
        );
      }
    } catch (err) {
      console.warn('Failed to fetch closed shift history:', err);
    } finally {
      setIsLoadingShiftHistory(false);
    }
  };

  useEffect(() => {
    fetchClosedShifts();
    const handleRefresh = () => {
      void fetchClosedShifts();
    };
    window.addEventListener('shift-updated', handleRefresh);
    window.addEventListener('global-sync-complete', handleRefresh);
    return () => {
      window.removeEventListener('shift-updated', handleRefresh);
      window.removeEventListener('global-sync-complete', handleRefresh);
    };
  }, [userRole, isOnline]);
  const [actualCashInput, setActualCashInput] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [isSystemDiagnosticsOpen, setIsSystemDiagnosticsOpen] = useState(false);
  const [opsTipsTotal, setOpsTipsTotal] = useState(() => getTodayTipsTotal());
  const [opsPettyTotal, setOpsPettyTotal] = useState(() => getTodayPettyCashTotal());
  const [opsTipsCount, setOpsTipsCount] = useState(() => getTodayTipsList().length);
  const [opsPettyCount, setOpsPettyCount] = useState(() => getTodayPettyCashList().length);

  useEffect(() => {
    const refreshOps = () => {
      setOpsTipsTotal(getTodayTipsTotal());
      setOpsPettyTotal(getTodayPettyCashTotal());
      setOpsTipsCount(getTodayTipsList().length);
      setOpsPettyCount(getTodayPettyCashList().length);
    };
    window.addEventListener(BARBERSHOP_OPS_EVENT, refreshOps);
    return () => window.removeEventListener(BARBERSHOP_OPS_EVENT, refreshOps);
  }, []);
  const [timeScale, setTimeScale] = useState<'keseluruhan' | 'harian' | 'mingguan' | 'bulanan' | 'tahunan'>('keseluruhan');

  // 1. Generate scale dataset dynamically based on selected timeScale using actual transaction data
  const activeScaleData = useMemo(() => {
    if (timeScale === 'harian') {
      // Daily: Use hourly activityData representing time of day
      return activityData.map(item => ({
        label: item.label,
        value: item.value,
        raw: item.value >= 1000000 
          ? `Rp ${(item.value / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`
          : item.value >= 1000 
            ? `Rp ${(item.value / 1000).toFixed(0)} rb` 
            : `Rp ${item.value}`
      }));
    }

    if (timeScale === 'mingguan') {
      // Weekly: Group the current week's dates (Monday to Sunday) in Asia/Jakarta timezone
      const weekDates = (() => {
        const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
        const parts = formatter.formatToParts(new Date());
        const m = parts.find(p => p.type === 'month')!.value;
        const d = parts.find(p => p.type === 'day')!.value;
        const y = parts.find(p => p.type === 'year')!.value;
        
        const today = new Date(`${y}-${m}-${d}T00:00:00`);
        const day = today.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(today);
        monday.setDate(diff);
        
        const dates: string[] = [];
        for (let i = 0; i < 7; i++) {
          const current = new Date(monday);
          current.setDate(monday.getDate() + i);
          const yr = current.getFullYear();
          const mo = (current.getMonth() + 1).toString().padStart(2, '0');
          const da = current.getDate().toString().padStart(2, '0');
          dates.push(`${yr}-${mo}-${da}`);
        }
        return dates;
      })();

      const revenueMap: Record<string, number> = {};
      finalRevenueSeries.forEach(item => {
        revenueMap[item.date] = item.total;
      });

      const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
      return weekDates.map((dateStr, idx) => {
        const total = revenueMap[dateStr] || 0;
        return {
          label: DAY_LABELS[idx],
          value: total,
          raw: total >= 1000000 
            ? `Rp ${(total / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`
            : total >= 1000 
              ? `Rp ${(total / 1000).toFixed(0)} rb` 
              : `Rp ${total}`
        };
      });
    }

    if (timeScale === 'bulanan') {
      // Monthly: YYYY-MM
      const monthMap: Record<string, number> = {};
      finalRevenueSeries.forEach(item => {
        const monthStr = item.date.slice(0, 7); // YYYY-MM
        monthMap[monthStr] = (monthMap[monthStr] || 0) + item.total;
      });

      const sortedMonths = Object.entries(monthMap).sort((a, b) => a[0].localeCompare(b[0]));
      const last6Months = sortedMonths.slice(-6);

      const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
      return last6Months.map(([month, total]) => {
        const [yr, mo] = month.split('-');
        const monthLabel = `${MONTH_LABELS[parseInt(mo, 10) - 1]} '${yr.slice(2)}`;
        return {
          label: monthLabel,
          value: total,
          raw: total >= 1000000 
            ? `Rp ${(total / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`
            : total >= 1000 
              ? `Rp ${(total / 1000).toFixed(0)} rb` 
              : `Rp ${total}`
        };
      });
    }

    if (timeScale === 'tahunan') {
      // Yearly: YYYY
      const yearMap: Record<string, number> = {};
      finalRevenueSeries.forEach(item => {
        const yearStr = item.date.slice(0, 4); // YYYY
        yearMap[yearStr] = (yearMap[yearStr] || 0) + item.total;
      });

      const sortedYears = Object.entries(yearMap).sort((a, b) => a[0].localeCompare(b[0]));

      return sortedYears.map(([yr, total]) => ({
        label: yr,
        value: total,
        raw: total >= 1000000 
          ? `Rp ${(total / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`
          : total >= 1000 
            ? `Rp ${(total / 1000).toFixed(0)} rb` 
            : `Rp ${total}`
      }));
    }

    // timeScale === 'keseluruhan' (default)
    const yearMap: Record<string, number> = {};
    finalRevenueSeries.forEach(item => {
      const yearStr = item.date.slice(0, 4);
      yearMap[yearStr] = (yearMap[yearStr] || 0) + item.total;
    });

    const currentYear = new Date().getFullYear();
    const years = [
      (currentYear - 3).toString(),
      (currentYear - 2).toString(),
      (currentYear - 1).toString(),
      currentYear.toString()
    ];

    return years.map(yr => {
      const total = yearMap[yr] || 0;
      return {
        label: yr,
        value: total,
        raw: total >= 1000000 
          ? `Rp ${(total / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`
          : total >= 1000 
            ? `Rp ${(total / 1000).toFixed(0)} rb` 
            : `Rp ${total}`
      };
    });
  }, [timeScale, finalRevenueSeries, activityData]);

  // 2. Check if there is data
  const hasRevenueData = useMemo(() => {
    return Array.isArray(activeScaleData) && activeScaleData.some(d => d.value > 0);
  }, [activeScaleData]);

  // 3. Calculate coordinates for line chart
  const lineChartPoints = useMemo(() => {
    if (!hasRevenueData || !activeScaleData || activeScaleData.length === 0) return { path: '', area: '', points: [] };
    
    const maxVal = Math.max(...activeScaleData.map(d => d.value), 1);
    const svgWidth = 500;
    const svgHeight = 135;
    const paddingLeft = 64;
    const paddingRight = 18;
    const paddingTop = 15;
    const paddingBottom = 25;

    const chartWidth = svgWidth - paddingLeft - paddingRight;
    const chartHeight = svgHeight - paddingTop - paddingBottom;
    const len = activeScaleData.length;

    const points = activeScaleData.map((bar, i) => {
      const x = len > 1 ? paddingLeft + (i / (len - 1)) * chartWidth : paddingLeft + chartWidth / 2;
      const y = paddingTop + chartHeight - (bar.value / maxVal) * chartHeight;
      return { x, y, raw: bar.raw, label: bar.label, value: bar.value };
    });

    // Generate SVG path d string
    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    
    // Generate SVG area path string
    const areaD = `${pathD} L ${points[len - 1].x.toFixed(1)} ${(paddingTop + chartHeight).toFixed(1)} L ${points[0].x.toFixed(1)} ${(paddingTop + chartHeight).toFixed(1)} Z`;

    return { path: pathD, area: areaD, points };
  }, [activeScaleData, hasRevenueData]);

  // 4. Trend Direction calculation
  const revenueTrend = useMemo(() => {
    if (!hasRevenueData || !activeScaleData || activeScaleData.length < 2) return 'Stable';
    const values = activeScaleData.map(d => d.value);
    const half = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, half);
    const secondHalf = values.slice(half);
    
    const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    if (avgSecond > avgFirst * 1.05) return 'Up';
    if (avgSecond < avgFirst * 0.95) return 'Down';
    return 'Stable';
  }, [activeScaleData, hasRevenueData]);

  const maxRevenueValue = useMemo(() => {
    if (!activeScaleData || activeScaleData.length === 0) return 0;
    return Math.max(...activeScaleData.map(d => d.value), 0);
  }, [activeScaleData]);

  const formatYLabel = (val: number) => {
    if (val <= 0) return 'Rp 0';
    if (maxRevenueValue >= 1000000) {
      return `Rp ${(val / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`;
    }
    if (maxRevenueValue >= 1000) {
      return `Rp ${Math.round(val / 1000)} rb`;
    }
    return `Rp ${Math.round(val)}`;
  };

  const trendBadge = useMemo(() => {
    if (revenueTrend === 'Up') {
      return (
        <span className="status-success border text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
          ▲ Tren meningkat
        </span>
      );
    }
    if (revenueTrend === 'Down') {
      return (
        <span className="status-error border text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
          ▼ Tren menurun
        </span>
      );
    }
    return (
      <span className="bg-[#22252C] border border-white/10 text-zinc-300 text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
        ■ Tren stabil
      </span>
    );
  }, [revenueTrend]);

  // SVG Chart Dimensions & Computations
  const size = 160;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Compute offset for donut slices
  let accumulatedPercentage = 0;

  // Variance calculation for shift closure
  const calculatedVariance = useMemo(() => {
    const actual = parseFloat(actualCashInput) || 0;
    const expected = shiftSummary?.expectedCash || 0;
    return actual - expected;
  }, [actualCashInput, shiftSummary]);

  const handleSyncQueue = async () => {
    if (isSyncingQueue || !isOnline) return;
    setIsSyncingQueue(true);
    try {
      await flushMutationQueue();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pos-queue-updated'));
      }
    } catch (err) {
      console.error('[Dashboard] Queue sync failed:', err);
    } finally {
      setIsSyncingQueue(false);
    }
  };

  const handleConfirmCloseShift = async () => {
    if (!shiftSummary?.id || closeShiftLockRef.current) return;
    const actualCash = parseFloat(actualCashInput);
    if (isNaN(actualCash)) return;

    closeShiftLockRef.current = true;
    setIsClosingShift(true);

    const payload = {
      id: shiftSummary.id,
      end_time: new Date().toISOString(),
      actual_cash: actualCash,
      expected_cash: shiftSummary.expectedCash,
      status: 'Closed'
    };

    try {
      let syncedDirectly = false;
      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { error } = await supabase
            .from('cash_shifts')
            .update({
              end_time: payload.end_time,
              actual_cash: payload.actual_cash,
              expected_cash: payload.expected_cash,
              status: 'Closed',
            })
            .eq('id', payload.id);
          if (!error) {
            syncedDirectly = true;
          }
        } catch {
          // Fallback to offline queue below
        }
      }

      if (!syncedDirectly) {
        await safeAddToQueue({ type: 'CLOSE_CASH_SHIFT', payload });
      }
      
      // 2. Clear local active shift cache
      await clearActiveShift();

      // 3. Close modal and clean up inputs
      setIsCloseShiftModalOpen(false);
      setActualCashInput('');
      setConfirmChecked(false);

      // 4. Dispatch shift update signals for hooks revalidation
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shift-updated'));
        window.dispatchEvent(new CustomEvent('pos-queue-updated'));
      }
    } catch (err) {
      console.error('Failed to close shift from dashboard:', err);
      alert('Gagal menutup shift. Silakan coba lagi.');
    } finally {
      closeShiftLockRef.current = false;
      setIsClosingShift(false);
    }
  };

  // Sync status configuration mapping
  const syncStatusConfig = {
    HEALTHY: {
      bg: 'status-success border border-l-4',
      icon: <ShieldCheck className="w-5 h-5 flex-shrink-0" />,
      title: 'Sistem Sinkronisasi Sehat',
      desc: 'Semua transaksi offline berhasil terunggah. Cloud database terintegrasi sempurna.'
    },
    WARNING: {
      bg: 'status-warning border border-l-4',
      icon: <Shield className="w-5 h-5 flex-shrink-0 animate-pulse" />,
      title: 'Menunggu Sinkronisasi',
      desc: `Sistem sedang offline atau terdapat ${queueCount} transaksi antrean lokal menunggu konektivitas pulih.`
    },
    CRITICAL: {
      bg: 'status-error border border-l-4',
      icon: <ShieldAlert className="w-5 h-5 flex-shrink-0 animate-bounce" />,
      title: 'Butuh Tindakan SRE',
      desc: 'Terdapat transaksi gagal (Quarantined / DLQ) yang membutuhkan perhatian Administrator sistem.'
    }
  }[syncStatus] || {
    bg: 'bg-[#22252C] border-white/10 border-l-4 text-zinc-100',
    icon: <Info className="w-5 h-5 text-zinc-300 font-semibold" />,
    title: 'Status Sinkronisasi',
    desc: 'Memuat status sinkronisasi sistem...'
  };

  return (
    <div className="space-y-5 font-sans bg-[#0F1012]" id="dashboard-view">
      
      {/* ── Page Header ── */}
      <div className="flex justify-between items-baseline">
        <div>
          <h2 className="text-xl font-bold text-zinc-100 tracking-tight">Dashboard</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Ringkasan operasional Noir Cut Barbershop</p>
        </div>
      </div>
      
      {/* ── Safe Mode Banner ── */}
      {safeModeViewModel.isSafeModeActive && (
        <div className="bg-red-600 text-white font-semibold text-xs px-5 py-3.5 rounded-xl flex items-center gap-3 select-none">
          <ShieldAlert className="w-5 h-5 text-white flex-shrink-0" />
          <div className="flex-1">
            <span className="block font-bold text-xs">Mode Aman Aktif</span>
            <p className="font-normal text-xs mt-0.5">{safeModeViewModel.degradedBannerMessage}</p>
          </div>
        </div>
      )}

      {/* ────────────────── 1. KPI ROW ────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        
        {/* KPI 1: Daily Revenue */}
        <div className="bg-[#181A1F] rounded-2xl p-5 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Pendapatan Hari Ini</span>
            <div className="w-7 h-7 rounded-lg bg-[#22252C] flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-[#D4AF37]" />
            </div>
          </div>
          <div className="text-xl font-bold text-zinc-100 tracking-tight leading-none tabular-nums">
            Rp {totalSalesToday.toLocaleString('id-ID')}
          </div>
          {revenueGrowthPercentage > 0 ? (
            <span className="text-xs font-medium text-emerald-500 flex items-center gap-1 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" /> +{revenueGrowthPercentage.toFixed(1)}% dari kemarin
            </span>
          ) : revenueGrowthPercentage < 0 ? (
            <span className="text-xs font-medium text-rose-500 flex items-center gap-1 tabular-nums">
              <TrendingDown className="w-3.5 h-3.5" /> {revenueGrowthPercentage.toFixed(1)}% dari kemarin
            </span>
          ) : (
            <span className="text-xs font-medium text-zinc-400 flex items-center gap-1 tabular-nums">
              <Activity className="w-3.5 h-3.5 text-zinc-400" /> +0% dari kemarin
            </span>
          )}
        </div>

        {/* KPI 2: Transaction Count */}
        <div className="bg-[#181A1F] rounded-2xl p-5 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Total Transaksi</span>
            <div className="w-7 h-7 rounded-lg bg-[#22252C] flex items-center justify-center">
              <Receipt className="w-3.5 h-3.5 text-[#D4AF37]" />
            </div>
          </div>
          <div className="text-xl font-bold text-zinc-100 tracking-tight leading-none tabular-nums">
            {successTransactionsCount}
          </div>
          {transactionGrowthDiff > 0 ? (
            <span className="text-xs font-medium text-emerald-500 flex items-center gap-1 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" /> +{transactionGrowthDiff} dari kemarin
            </span>
          ) : transactionGrowthDiff < 0 ? (
            <span className="text-xs font-medium text-rose-500 flex items-center gap-1 tabular-nums">
              <TrendingDown className="w-3.5 h-3.5" /> {transactionGrowthDiff} dari kemarin
            </span>
          ) : (
            <span className="text-xs font-medium text-zinc-400 flex items-center gap-1 tabular-nums">
              <Activity className="w-3.5 h-3.5 text-zinc-400" /> +0 dari kemarin
            </span>
          )}
        </div>

        {/* KPI 3: Average Ticket */}
        <div className="bg-[#181A1F] rounded-2xl p-5 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Rata-rata Kunjungan</span>
            <div className="w-7 h-7 rounded-lg bg-[#22252C] flex items-center justify-center">
              <Wallet className="w-3.5 h-3.5 text-[#D4AF37]" />
            </div>
          </div>
          <div className="text-xl font-bold text-zinc-100 tracking-tight leading-none tabular-nums">
            Rp {averageTicketSize.toLocaleString('id-ID')}
          </div>
          <span className="text-xs font-medium text-zinc-400">
            Per sesi checkout
          </span>
        </div>

        {/* KPI 4: Queue Health */}
        <div className="bg-[#181A1F] rounded-2xl p-5 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Antrean Mutasi</span>
            <div className="w-7 h-7 rounded-lg bg-[#22252C] flex items-center justify-center">
              <Database className="w-3.5 h-3.5 text-[#D4AF37]" />
            </div>
          </div>
          <div className="text-xl font-bold text-zinc-100 tracking-tight leading-none tabular-nums">
            {queueCount > 0 ? `${queueCount}` : '0'}
          </div>
          <span className={`text-xs font-medium flex items-center gap-1.5 ${
            syncStatus === 'HEALTHY' ? 'text-emerald-500' :
            syncStatus === 'WARNING' ? 'text-amber-500' : 'text-rose-500'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${
              syncStatus === 'HEALTHY' ? 'bg-emerald-500' :
              syncStatus === 'WARNING' ? 'bg-amber-500' : 'bg-rose-500'
            }`} />
            {syncStatus === 'HEALTHY' ? 'Sinkronisasi sehat' :
             syncStatus === 'WARNING' ? 'Menunggu sinkronisasi' : 'Perlu tindakan'}
          </span>
        </div>

        {/* KPI 5: Active Shift */}
        <div className="bg-[#181A1F] rounded-2xl p-5 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Shift Aktif</span>
            <div className="w-7 h-7 rounded-lg bg-[#22252C] flex items-center justify-center">
              <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
            </div>
          </div>
          <div className="text-base font-bold text-zinc-100 truncate leading-tight">
            {shiftSummary.shiftStatus === 'Open' ? shiftSummary.operatorName : 'Tutup'}
          </div>
          <span className="text-xs font-medium text-zinc-400 tabular-nums">
            {shiftSummary.shiftStatus === 'Open' ? `Durasi ${shiftSummary.shiftDuration}` : 'Tidak ada shift'}
          </span>
        </div>

      </div>

      {/* ────────────────── 2. REVENUE & PERFORMANCE ANALYTICS ────────────────── */}
      {userRole === 'Owner/Manager' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          
          {/* Revenue Trend Line Chart */}
          <div className="xl:col-span-2 bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[340px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarDays className="w-4 h-4 text-[#D4AF37] flex-shrink-0" />
                <h3 className="text-sm font-semibold text-zinc-100 whitespace-nowrap">
                  {timeScale === 'keseluruhan' ? 'Grafik Pendapatan' :
                   timeScale === 'harian' ? 'Grafik Pendapatan Hari Ini' :
                   timeScale === 'mingguan' ? 'Grafik Pendapatan Minggu Ini' :
                   timeScale === 'bulanan' ? 'Grafik Pendapatan Bulanan' :
                   'Grafik Pendapatan Tahunan'}
                </h3>
              </div>
              
              <div className="flex items-center gap-2 flex-wrap">
                {trendBadge}
                <div className="flex bg-[#22252C] p-0.5 rounded-lg border border-white/10">
                  {(['keseluruhan', 'harian', 'mingguan', 'bulanan', 'tahunan'] as const).map((scale) => {
                    const isActive = timeScale === scale;
                    return (
                      <button
                        type="button"
                        key={scale}
                        onClick={() => setTimeScale(scale)}
                        className={`relative text-[11px] font-medium px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[#0F1012] font-semibold'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
                        }`}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="dashboard-timescale-pill"
                            transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                            className="absolute inset-0 bg-[#D4AF37] rounded-md pointer-events-none"
                          />
                        )}
                        <span className="relative z-10">
                          {scale === 'keseluruhan' ? 'Semua' : scale === 'harian' ? 'Hari' : scale === 'mingguan' ? 'Minggu' : scale === 'bulanan' ? 'Bulan' : 'Tahun'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex-1 w-full h-44 pt-2 flex flex-col justify-between relative">
              {hasRevenueData ? (
                <div className="w-full h-full">
                  <svg viewBox="0 0 500 135" className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" style={{ stopColor: 'var(--nc-accent)', stopOpacity: 'var(--nc-chart-area-opacity)' }} />
                        <stop offset="100%" style={{ stopColor: 'var(--nc-accent)', stopOpacity: 0 }} />
                      </linearGradient>
                    </defs>

                    {/* Gridlines */}
                    {[0, 0.5, 1].map((ratio, idx) => {
                      const y = 15 + ratio * 95;
                      return (
                        <g key={idx}>
                          <line 
                            x1="64" 
                            y1={y} 
                            x2="482" 
                            y2={y} 
                            stroke="var(--nc-chart-grid)" 
                            strokeWidth="1" 
                            strokeDasharray="4,4" 
                            opacity="1"
                          />
                          <text 
                            x="54" 
                            y={y + 3} 
                            textAnchor="end" 
                            fill="var(--nc-chart-label)" 
                            className="text-[10px] font-medium tabular-nums opacity-90"
                          >
                            {formatYLabel(maxRevenueValue * (1 - ratio))}
                          </text>
                        </g>
                      );
                    })}

                    {/* Shaded Area under path */}
                    <path d={lineChartPoints.area} fill="url(#revenueAreaGrad)" />

                    {/* Smooth trendline */}
                    <path 
                      d={lineChartPoints.path} 
                      fill="none" 
                      stroke="var(--nc-accent)" 
                      strokeWidth="2.5" 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                    />

                    {/* Vertex point circles with interactive tooltips */}
                    {lineChartPoints.points.map((p, idx) => (
                      <g key={idx} className="group/dot cursor-pointer">
                        <circle 
                          cx={p.x} 
                          cy={p.y} 
                          r="3.5" 
                          fill="var(--nc-surface)" 
                          stroke="var(--nc-accent)" 
                          strokeWidth="2"
                          className="transition-colors duration-150 group-hover/dot:fill-[var(--nc-accent)]"
                        />
                        
                        <foreignObject 
                          x={p.x - 45} 
                          y={p.y - 34} 
                          width="90" 
                          height="30" 
                          className="pointer-events-none opacity-0 group-hover/dot:opacity-100 transition-opacity duration-150 z-50 overflow-visible"
                        >
                          <div className="bg-[#181A1F] border border-white/10 text-zinc-100 text-[10px] px-2 py-0.5 rounded-lg shadow-sm text-center leading-tight font-semibold tabular-nums">
                            <span className="block text-zinc-400">{p.label}</span>
                            <span className="block mt-0.5 text-[#D4AF37]">{p.raw}</span>
                          </div>
                        </foreignObject>
                      </g>
                    ))}

                    {/* X Axis Labels */}
                    {lineChartPoints.points.filter((_, idx) => lineChartPoints.points.length <= 8 || idx % 2 === 0).map((p, idx) => (
                      <text 
                        key={idx} 
                        x={p.x} 
                        y="128" 
                        textAnchor="middle" 
                        fill="var(--nc-chart-label)" 
                        className="text-[10px] font-medium tabular-nums opacity-90"
                      >
                        {p.label}
                      </text>
                    ))}
                  </svg>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 text-sm space-y-2 py-10">
                  <TrendingUp className="w-8 h-8 text-zinc-300" />
                  <span className="text-xs font-medium">
                    {timeScale === 'keseluruhan' ? 'Belum ada data pendapatan keseluruhan' :
                     timeScale === 'harian' ? 'Belum ada data pendapatan hari ini' :
                     timeScale === 'mingguan' ? 'Belum ada data pendapatan minggu ini' :
                     timeScale === 'bulanan' ? 'Belum ada data pendapatan bulan ini' :
                     'Belum ada data pendapatan tahun ini'}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400">
              <span>
                {timeScale === 'keseluruhan' ? 'Ikhtisar tren pendapatan tahunan keseluruhan.' :
                 timeScale === 'harian' ? 'Ikhtisar tren pendapatan kumulatif per jam.' :
                 timeScale === 'mingguan' ? 'Ikhtisar tren pendapatan harian minggu ini.' :
                 timeScale === 'bulanan' ? 'Ikhtisar tren pendapatan mingguan bulan ini.' :
                 'Ikhtisar tren pendapatan bulanan tahun ini.'}
              </span>
            </div>
          </div>

          {/* Donut Chart: Top Services */}
          <div className="bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-3">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#D4AF37]" />
                  Layanan Terfavorit
                </h3>
              </div>

              <div className="flex flex-col items-center justify-center">
                <div className="relative w-36 h-36 mb-4">
                  <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90 w-full h-full">
                    <circle
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      fill="transparent"
                      stroke="var(--nc-donut-empty)"
                      strokeWidth={strokeWidth}
                    />
                    {/* Reset accumulated percentage */}
                    {(() => { accumulatedPercentage = 0; return null; })()}
                    {topServices.map((item, idx) => {
                      const dashArray = (item.percentage / 100) * circumference;
                      const dashOffset = circumference - (accumulatedPercentage / 100) * circumference;
                      accumulatedPercentage += item.percentage;
                      
                      const isHovered = hoveredSlice === idx;

                      return (
                        <circle
                          key={idx}
                          cx={size / 2}
                          cy={size / 2}
                          r={radius}
                          fill="transparent"
                          stroke={item.color}
                          strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                          strokeDasharray={`${dashArray} ${circumference}`}
                          strokeDashoffset={dashOffset}
                          strokeLinecap="round"
                          className="transition-all duration-200 cursor-pointer"
                          onMouseEnter={() => setHoveredSlice(idx)}
                          onMouseLeave={() => setHoveredSlice(null)}
                          style={{
                            transformOrigin: 'center',
                            transform: isHovered ? 'scale(1.01)' : 'scale(1)',
                          }}
                        />
                      );
                    })}
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[11px] font-medium text-zinc-400 leading-none">Total</span>
                    <span className="text-2xl font-bold text-zinc-100 mt-1 tabular-nums">{successTransactionsCount}</span>
                  </div>
                </div>

                <div className="w-full space-y-1.5">
                  {topServices.slice(0, 3).map((item, idx) => (
                    <div 
                      key={idx} 
                      className={`flex items-center justify-between p-1.5 rounded-xl transition-colors duration-150 cursor-pointer ${
                        hoveredSlice === idx ? 'bg-[#14161A]' : 'hover:bg-[#22252C]/80'
                      }`}
                      onMouseEnter={() => setHoveredSlice(idx)}
                      onMouseLeave={() => setHoveredSlice(null)}
                    >
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2.5 h-2.5 rounded-full" 
                          style={{ backgroundColor: item.color }} 
                        />
                        <span className="text-xs font-medium text-zinc-300 truncate max-w-[120px]">{item.name}</span>
                      </div>
                      <div className="text-right text-xs tabular-nums">
                        <span className="font-semibold text-zinc-100">{item.percentage}%</span>
                        <span className="text-[11px] text-zinc-400 ml-1 font-normal">({item.count} sesi)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

        </div>
      ) : (
        <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-8 text-center space-y-4 max-w-lg mx-auto">
          <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
          <h3 className="text-base font-semibold text-zinc-100">Akses Analitik Dibatasi</h3>
          <p className="text-sm text-zinc-100/75 leading-relaxed font-normal">
            Hanya pengguna dengan peran <strong>Pemilik / Manajer</strong> yang diizinkan untuk melihat data analitik dan finansial.
          </p>
        </div>
      )}

      {/* ────────────────── 3. APPOINTMENTS + QUEUE HEALTH + SHIFT OPERATION ────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        
        {/* Active Shift Controls */}
        <div className="bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[210px]">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100 mb-4 flex items-center gap-2">
              <Unlock className="w-4 h-4 text-[#D4AF37]" />
              Shift Kasir Aktif
            </h3>
            {shiftSummary.shiftStatus === 'Open' ? (
              <div className="space-y-4 text-xs font-medium text-zinc-100">
                <div className="grid grid-cols-2 gap-3 border-y border-white/10 py-3">
                  <div>
                    <span className="text-xs text-zinc-400 block">Operator</span>
                    <span className="font-semibold">{shiftSummary.operatorName}</span>
                  </div>
                  <div>
                    <span className="text-xs text-zinc-400 block">Modal Awal</span>
                    <span className="font-semibold tabular-nums">Rp {shiftSummary.startingCash.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center bg-[#14161A] p-3.5 rounded-xl border border-white/10">
                  <div>
                    <span className="text-xs text-zinc-400 block">Laci Kas Ekspektasi</span>
                    <span className="text-sm font-bold text-primary tabular-nums">Rp {shiftSummary.expectedCash.toLocaleString('id-ID')}</span>
                  </div>
                  <button 
                    onClick={() => {
                      setActualCashInput('');
                      setConfirmChecked(false);
                      setIsCloseShiftModalOpen(true);
                    }}
                    className="bg-[#D4AF37] text-[#0F1012] hover:bg-opacity-90 text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                  >
                    Tutup Shift
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#14161A] border border-dashed border-white/10 p-6 rounded-xl text-center flex flex-col items-center justify-center gap-2">
                <Lock className="w-5 h-5 text-zinc-400" />
                <p className="text-xs text-zinc-300 font-medium">Shift kasir saat ini ditutup.</p>
                <p className="text-xs text-zinc-400">Buka shift kasir di menu Terminal POS untuk melayani transaksi.</p>
              </div>
            )}
          </div>
        </div>

        {/* Sync Status & Queue Health */}
        <div className="bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[210px]">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100 mb-4 flex items-center gap-2">
              <Database className="w-4 h-4 text-[#D4AF37]" />
              Antrean Sinkronisasi
            </h3>
            <div className="space-y-3.5">
              <div className="bg-[#14161A] p-3.5 rounded-xl border border-white/10 flex justify-between items-center">
                <div>
                  <span className="text-xs text-zinc-400 block">Antrean Lokal</span>
                  <span className="text-lg font-bold text-zinc-100 tabular-nums">{queueCount} data</span>
                </div>
                {queueCount > 0 && isOnline && (
                  <button 
                    type="button"
                    onClick={handleSyncQueue}
                    disabled={isSyncingQueue}
                    className="bg-[#181A1F] border border-white/10 text-zinc-100 hover:bg-[#14161A] text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingQueue ? 'animate-spin' : ''}`} />
                    {isSyncingQueue ? 'Menyinkronkan...' : 'Sinkronkan Antrean'}
                  </button>
                )}
              </div>

              {queueCount > 0 ? (
                <div className="text-xs font-medium text-[#D4A15A] bg-[#14161A] border border-white/10 rounded-xl p-3 leading-relaxed">
                  Ada {queueCount} data menunggu diunggah. Sinkronisasi otomatis berjalan di latar belakang.
                </div>
              ) : (
                <div className="text-xs font-medium text-[#4F8A6B] bg-[#14161A] border border-white/10 rounded-xl p-3 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#4F8A6B] flex-shrink-0" />
                  Semua transaksi tersinkronisasi penuh dengan cloud.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Appointments Booking Stats */}
        <div className="md:col-span-2 xl:col-span-1 bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[210px]">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100 mb-4 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#D4AF37]" />
              Reservasi Hari Ini
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-2 gap-2.5 text-xs font-medium text-zinc-100">
              <div className="bg-[#14161A] p-3 rounded-xl border border-white/10 flex flex-col justify-between">
                <span className="text-xs text-zinc-400">Total Reservasi</span>
                <span className="text-lg font-bold tabular-nums mt-1">{bookingStats.total}</span>
              </div>
              <div className="bg-[#14161A] p-3 rounded-xl border border-white/10 flex flex-col justify-between">
                <span className="text-xs text-zinc-400">Telah Selesai</span>
                <span className="text-lg font-bold tabular-nums mt-1 text-[#4F8A6B]">{bookingStats.done}</span>
              </div>
              <div className="bg-[#14161A] p-3 rounded-xl border border-white/10 col-span-2 md:col-span-1 xl:col-span-2 flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-xs text-zinc-400">Sedang Layanan &amp; Terjadwal</span>
                  <span className="text-sm font-bold tabular-nums mt-0.5">
                    {bookingStats.inProgress} Layanan · {bookingStats.scheduled} Terjadwal
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ────────────────── REKAP KOMISI KAPSTER (OWNER ONLY) ────────────────── */}
      {userRole === 'Owner/Manager' && (
        <section className="bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#D4AF37]" />
              Rekap Komisi Kapster
            </h3>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-[#22252C] text-zinc-300 border border-white/10 text-xs font-medium px-2.5 py-1 rounded-full tabular-nums">
                Estimasi Komisi {Math.round(DEFAULT_CAPSTER_COMMISSION_RATE * 100)}%
              </span>
              <button
                type="button"
                disabled={capsterCommissions.length === 0}
                onClick={() => {
                  const escapeCsv = (val: string | number) => {
                    let str = String(val ?? '');
                    if (typeof val === 'string' && /^[=+\-@]/.test(str)) {
                      str = `'${str}`;
                    }
                    return `"${str.replace(/"/g, '""')}"`;
                  };
                  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                  const header = ['Nama Kapster', 'Jumlah Layanan', 'Total Omzet (IDR)', 'Persentase Komisi', 'Estimasi Komisi (IDR)'];
                  const rows = capsterCommissions.map((c) => [
                    escapeCsv(c.capsterName),
                    escapeCsv(c.serviceCount),
                    escapeCsv(c.grossRevenue),
                    escapeCsv(`${Math.round(DEFAULT_CAPSTER_COMMISSION_RATE * 100)}%`),
                    escapeCsv(c.estimatedCommission),
                  ]);
                  const csvContent = '\uFEFF' + [header.map(escapeCsv).join(';'), ...rows.map((r) => r.join(';'))].join('\n');
                  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.setAttribute('download', `komisi-kapster-${todayStr}.csv`);
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  URL.revokeObjectURL(url);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-100 hover:border-[#D4AF37] hover:text-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                Unduh CSV
              </button>
            </div>
          </div>

          {capsterCommissions.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="bg-[#14161A] border-b border-white/10 text-xs font-semibold text-zinc-400">
                    <th className="py-3 px-4">Nama Kapster</th>
                    <th className="py-3 px-4 text-center">Jumlah Layanan</th>
                    <th className="py-3 px-4 text-right">Omzet Layanan</th>
                    <th className="py-3 px-4 text-right">Estimasi Komisi ({Math.round(DEFAULT_CAPSTER_COMMISSION_RATE * 100)}%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs tabular-nums">
                  {capsterCommissions.map((item) => (
                    <tr key={item.capsterId} className="nc-row-hover transition-colors">
                      <td className="py-3 px-4 font-semibold text-zinc-100">{item.capsterName}</td>
                      <td className="py-3 px-4 text-center text-zinc-200">{item.serviceCount}</td>
                      <td className="py-3 px-4 text-right text-zinc-200">
                        Rp {item.grossRevenue.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#D4AF37]">
                        Rp {item.estimatedCommission.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-[#14161A] border border-dashed border-white/10 rounded-xl p-5 text-center">
              <p className="text-xs font-medium text-zinc-400">
                Belum ada transaksi selesai yang tertaut ke Kapster hari ini. Pilih Kapster di keranjang POS saat checkout untuk melihat rekap komisi.
              </p>
            </div>
          )}
        </section>
      )}

      {/* ────────────────── TIP KAPSTER & KAS KELUAR HARI INI (OWNER ONLY) ────────────────── */}
      {userRole === 'Owner/Manager' && (
        <section className="bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#D4AF37]" />
              Tip Kapster &amp; Kas Keluar Hari Ini
            </h3>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs text-zinc-400">
                Terpisah dari omset penjualan
              </span>
              <button
                type="button"
                disabled={opsTipsCount === 0 && opsPettyCount === 0}
                onClick={() => {
                  const escapeCsv = (val: string | number) => {
                    let str = String(val ?? '');
                    if (typeof val === 'string' && /^[=+\-@]/.test(str)) {
                      str = `'${str}`;
                    }
                    return `"${str.replace(/"/g, '""')}"`;
                  };
                  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                  const header = ['Tipe', 'Waktu', 'Kategori / Kapster', 'Catatan', 'Pencatat', 'Nominal (IDR)'];
                  const pettyRows = getTodayPettyCashList().map((p) => [
                    escapeCsv('Kas Keluar'),
                    escapeCsv(new Date(p.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })),
                    escapeCsv(p.category),
                    escapeCsv(p.note),
                    escapeCsv(p.operatorName || 'Kasir'),
                    escapeCsv(p.amount),
                  ]);
                  const tipRows = getTodayTipsList().map((t) => [
                    escapeCsv('Tip Kapster'),
                    escapeCsv(new Date(t.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })),
                    escapeCsv(t.capsterName),
                    escapeCsv(t.note || '-'),
                    escapeCsv('-'),
                    escapeCsv(t.amount),
                  ]);
                  const csvContent = [header.join(','), ...pettyRows.map((r) => r.join(',')), ...tipRows.map((r) => r.join(','))].join('\n');
                  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `kas-keluar-tip-noircut-${todayStr}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#22252C] border border-white/10 text-zinc-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#14161A] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-zinc-400 block">
                  Total Tip Kapster
                </span>
                <span className="text-lg font-bold tabular-nums text-zinc-100 mt-1 block">
                  Rp {opsTipsTotal.toLocaleString('id-ID')}
                </span>
              </div>
              <span className="bg-[#22252C] text-zinc-300 border border-white/10 text-xs font-medium px-2.5 py-1 rounded-full tabular-nums">
                {opsTipsCount} catatan
              </span>
            </div>

            <div className="bg-[#14161A] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-zinc-400 block">
                  Total Kas Keluar (Petty Cash)
                </span>
                <span className="text-lg font-bold tabular-nums text-zinc-100 mt-1 block">
                  Rp {opsPettyTotal.toLocaleString('id-ID')}
                </span>
              </div>
              <span className="bg-[#22252C] text-zinc-300 border border-white/10 text-xs font-medium px-2.5 py-1 rounded-full tabular-nums">
                {opsPettyCount} pengeluaran
              </span>
            </div>
          </div>
        </section>
      )}

      {/* ────────────────── RIWAYAT KAS SHIFT & AUDIT SELISIH (OWNER ONLY) ────────────────── */}
      {userRole === 'Owner/Manager' && (
        <section className="bg-[#181A1F] rounded-2xl p-6 border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D4AF37]" />
                Riwayat Kas Shift &amp; Audit Selisih
              </h3>
              <span className="bg-[#22252C] text-zinc-300 border border-white/10 text-xs font-medium px-2.5 py-0.5 rounded-full tabular-nums">
                {closedShifts.length} shift
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={closedShifts.length === 0}
                onClick={() => {
                  const escapeCsv = (val: string | number) => {
                    let str = String(val ?? '');
                    if (typeof val === 'string' && /^[=+\-@]/.test(str)) {
                      str = `'${str}`;
                    }
                    return `"${str.replace(/"/g, '""')}"`;
                  };
                  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                  const header = [
                    'Operator',
                    'Waktu Buka',
                    'Waktu Tutup',
                    'Modal Awal (IDR)',
                    'Ekspektasi Laci (IDR)',
                    'Fisik Aktual (IDR)',
                    'Selisih (IDR)',
                    'Status',
                  ];
                  const rows = closedShifts.map((s) => {
                    const variance = s.actual_cash - s.expected_cash;
                    const statusLabel = variance === 0 ? 'Sesuai' : variance > 0 ? 'Surplus' : 'Defisit';
                    return [
                      escapeCsv(s.operator_name),
                      escapeCsv(new Date(s.start_time).toLocaleString('id-ID')),
                      escapeCsv(s.end_time ? new Date(s.end_time).toLocaleString('id-ID') : '-'),
                      escapeCsv(s.starting_cash),
                      escapeCsv(s.expected_cash),
                      escapeCsv(s.actual_cash),
                      escapeCsv(variance),
                      escapeCsv(statusLabel),
                    ];
                  });
                  const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
                  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `riwayat-kas-shift-noircut-${todayStr}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#22252C] border border-white/10 text-zinc-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh CSV
              </button>
            </div>
          </div>

          {isLoadingShiftHistory && closedShifts.length === 0 ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[#14161A] border border-white/10 animate-pulse" />
              ))}
            </div>
          ) : closedShifts.length === 0 ? (
            <div className="bg-[#14161A] border border-dashed border-white/10 rounded-xl p-5 text-center">
              <p className="text-xs font-medium text-zinc-400">
                Belum ada riwayat shift yang ditutup. Riwayat audit selisih laci akan muncul otomatis setelah kasir menutup shift.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-zinc-400">
                      <th className="py-2.5 px-3 font-medium">Operator</th>
                      <th className="py-2.5 px-3 font-medium">Waktu Shift</th>
                      <th className="py-2.5 px-3 font-medium text-right">Modal Awal</th>
                      <th className="py-2.5 px-3 font-medium text-right">Ekspektasi</th>
                      <th className="py-2.5 px-3 font-medium text-right">Fisik Aktual</th>
                      <th className="py-2.5 px-3 font-medium text-right">Selisih</th>
                      <th className="py-2.5 px-3 font-medium text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 tabular-nums">
                    {(showAllShiftHistory ? closedShifts : closedShifts.slice(0, 6)).map((shift) => {
                      const variance = shift.actual_cash - shift.expected_cash;
                      const startDate = new Date(shift.start_time).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                      });
                      const startClock = new Date(shift.start_time).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const endClock = shift.end_time
                        ? new Date(shift.end_time).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-';

                      return (
                        <tr key={shift.id} className="nc-row-hover transition-colors">
                          <td className="py-3 px-3 font-semibold text-zinc-100 whitespace-nowrap">
                            {shift.operator_name}
                          </td>
                          <td className="py-3 px-3 text-zinc-300 whitespace-nowrap">
                            {startDate} · {startClock} - {endClock}
                          </td>
                          <td className="py-3 px-3 text-right text-zinc-300 whitespace-nowrap">
                            Rp {shift.starting_cash.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-3 text-right text-zinc-200 font-medium whitespace-nowrap">
                            Rp {shift.expected_cash.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-3 text-right text-zinc-100 font-semibold whitespace-nowrap">
                            Rp {shift.actual_cash.toLocaleString('id-ID')}
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-semibold whitespace-nowrap ${
                              variance === 0
                                ? 'text-zinc-300'
                                : variance > 0
                                  ? 'text-emerald-500'
                                  : 'text-rose-500'
                            }`}
                          >
                            {variance === 0
                              ? 'Rp 0'
                              : variance > 0
                                ? `+Rp ${variance.toLocaleString('id-ID')}`
                                : `-Rp ${Math.abs(variance).toLocaleString('id-ID')}`}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                variance === 0
                                  ? 'status-success'
                                  : variance > 0
                                    ? 'status-info'
                                    : 'status-error'
                              }`}
                            >
                              {variance === 0 ? 'Sesuai' : variance > 0 ? 'Surplus' : 'Defisit'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {closedShifts.length > 6 && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAllShiftHistory((prev) => !prev)}
                    className="text-xs font-semibold text-zinc-300 hover:text-[#D4AF37] px-3 py-1.5 rounded-xl bg-[#14161A] border border-white/10 transition-colors cursor-pointer"
                  >
                    {showAllShiftHistory
                      ? 'Tampilkan lebih sedikit'
                      : `Tampilkan semua (${closedShifts.length} shift)`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ────────────────── SRE TELEMETRY COLLAPSIBLE PANEL ────────────────── */}
      {userRole === 'Owner/Manager' && systemDiagnostics !== null && (
        <section className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <button 
            onClick={() => setIsSystemDiagnosticsOpen(!isSystemDiagnosticsOpen)}
            className="w-full flex justify-between items-center text-xs font-semibold text-zinc-100 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C5A880]" />
              <span>Panel Diagnostik &amp; Telemetri Sistem</span>
            </div>
            <div className="flex items-center gap-2 bg-[#14161A] border border-white/10 px-2.5 py-1 rounded-xl text-[11px] font-medium text-zinc-300">
              Mode Pemilik
              {isSystemDiagnosticsOpen ? <ChevronUp className="w-3.5 h-3.5 text-[#C5A880]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#C5A880]" />}
            </div>
          </button>

          {isSystemDiagnosticsOpen && (
            <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-semibold text-zinc-200">
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-zinc-100 uppercase tracking-widest border-b border-white/10 pb-1">Circuit Breaker &amp; Clock Sync</h4>
                
                <div className="grid grid-cols-2 gap-3 font-mono">
                  <div className="bg-[#14161A] p-3 rounded-xl border border-white/10">
                    <span className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Breaker Status</span>
                    <span className={`text-xs font-bold ${systemDiagnostics.circuitBreakerStatus === 'CLOSED' ? 'text-[#4F8A6B]' : 'text-[#C85C5C]'}`}>
                      {systemDiagnostics.circuitBreakerStatus}
                    </span>
                  </div>
                  <div className="bg-[#14161A] p-3 rounded-xl border border-white/10">
                    <span className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Sync Failures</span>
                    <span className="text-xs font-bold text-[#C85C5C]">{systemDiagnostics.circuitBreakerFailures}</span>
                  </div>
                  <div className="bg-[#14161A] p-3 rounded-xl border border-white/10 col-span-2 flex justify-between items-center">
                    <div>
                      <span className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Clock Drift</span>
                      <span className="text-xs font-bold text-zinc-100">{systemDiagnostics.clockDriftMs} ms</span>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${Math.abs(systemDiagnostics.clockDriftMs) < 5000 ? 'status-success' : 'status-warning'}`}>
                      {Math.abs(systemDiagnostics.clockDriftMs) < 5000 ? 'NORMAL' : 'DRIFTED'}
                    </span>
                  </div>
                </div>

                <div className="bg-[#14161A] p-3 rounded-xl border border-white/10 flex justify-between items-center font-mono">
                  <span className="text-xs text-zinc-300">Integrity Checker Status</span>
                  <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${systemDiagnostics.integrityStatus === 'CLEAN' ? 'status-success' : 'status-error'}`}>
                    {systemDiagnostics.integrityStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-zinc-100 uppercase tracking-widest border-b border-white/10 pb-1">Dead Letter Queue (Quarantined)</h4>
                {systemDiagnostics.localIssues && systemDiagnostics.localIssues.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto space-y-2 border status-error p-2 rounded-xl">
                    {systemDiagnostics.localIssues.map((issue: any, index: number) => (
                      <div key={index} className="p-2.5 bg-[#181A1F] rounded-lg border border-white/10 font-mono text-xs leading-tight space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-zinc-100">{issue.type}</span>
                          <span className="text-zinc-400 text-[10px]">{issue.quarantinedAt?.split('T')[1]?.substring(0,8)}</span>
                        </div>
                        <p className="text-zinc-300 truncate">Err: {issue.errorLog}</p>
                        <span className="text-zinc-400 text-[10px] block select-all">Correlation: {issue.correlationId}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="status-success border p-4 rounded-xl text-center flex flex-col items-center justify-center gap-1 min-h-[120px]">
                    <Database className="w-6 h-6 mb-1" />
                    <p className="text-xs font-bold">Dead Letter Queue Clean</p>
                    <p className="text-[10px] opacity-85">No quarantined sync mutations detected.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ────────────────── SHIFT CLOSE DOUBLE CONFIRMATION MODAL ────────────────── */}
      {isCloseShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setIsCloseShiftModalOpen(false)} />
          
          <div className="relative bg-[#181A1F] border border-white/10 max-w-md w-full rounded-3xl p-6 shadow-premium-lg overflow-hidden">
            <div className="flex justify-between items-center pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#D4AF37]" />
                Konfirmasi Tutup Shift
              </h3>
              <button onClick={() => setIsCloseShiftModalOpen(false)} className="text-zinc-400 hover:text-zinc-300 font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="bg-[#14161A] p-4 rounded-2xl border border-white/10 space-y-3 text-xs font-semibold text-zinc-100">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-300 font-normal">Operator Sesi:</span>
                  <span className="font-bold">{shiftSummary.operatorName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-300 font-normal">Modal Awal:</span>
                  <span className="font-bold tabular-nums">Rp {shiftSummary.startingCash.toLocaleString('id-ID')}</span>
                </div>
                {(() => {
                  const shiftPetty = shiftSummary?.id ? getTodayPettyCashTotal(shiftSummary.id) : opsPettyTotal;
                  return shiftPetty > 0 ? (
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-300 font-normal">Kas Keluar Shift Ini:</span>
                      <span className="font-semibold tabular-nums text-rose-400">- Rp {shiftPetty.toLocaleString('id-ID')}</span>
                    </div>
                  ) : null;
                })()}
                <div className="flex justify-between items-center border-t border-white/10 pt-2">
                  <span className="text-zinc-300 font-bold">Ekspektasi Uang di Laci:</span>
                  <span className="font-bold text-[#D4AF37] tabular-nums text-sm">Rp {shiftSummary.expectedCash.toLocaleString('id-ID')}</span>
                </div>
              </div>

              {/* Input Actual Cash */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
                  Uang Tunai Fisik Aktual di Laci (Rupiah)
                </label>
                <div className="relative rounded-xl shadow-premium-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <span className="text-zinc-400 text-sm font-bold">Rp</span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatRibuanInput(actualCashInput)}
                    onChange={(e) => setActualCashInput(parseRibuanInput(e.target.value))}
                    className="w-full bg-[#22252C] border border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#D4AF37] font-mono text-zinc-100 tabular-nums"
                    placeholder="Masukkan jumlah fisik kas laci..."
                  />
                </div>
              </div>

              {/* Variance display */}
              {actualCashInput.trim() !== '' && (
                <div className="flex justify-between items-center p-3 rounded-xl border text-xs font-bold font-mono bg-[#14161A] border-white/10 text-zinc-100">
                  <span>Selisih (Variance):</span>
                  <span className={`${
                    calculatedVariance === 0 ? 'text-[#4F8A6B]' :
                    calculatedVariance > 0 ? 'text-[#4F8A6B]' : 'text-[#C85C5C]'
                  }`}>
                    {calculatedVariance === 0 ? 'Sesuai (Rp 0)' :
                     calculatedVariance > 0 ? `Surplus +Rp ${calculatedVariance.toLocaleString('id-ID')}` :
                     `Defisit -Rp ${Math.abs(calculatedVariance).toLocaleString('id-ID')}`}
                  </span>
                </div>
              )}

              {/* Checkbox Gate */}
              <div className="flex items-start gap-2.5 pt-2 select-none">
                <input
                  type="checkbox"
                  id="confirm-close-check"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="mt-0.5 rounded text-primary focus:ring-primary w-3.5 h-3.5 cursor-pointer"
                />
                <label htmlFor="confirm-close-check" className="text-xs font-semibold text-zinc-300 leading-tight cursor-pointer">
                  Saya mengonfirmasi bahwa penghitungan uang kas fisik aktual di laci kasir telah sesuai dengan isian di atas.
                </label>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="flex-1 bg-[#181A1F] border border-white/10 text-zinc-300 hover:bg-[#22252C]/80 text-xs font-bold uppercase tracking-wider py-3 rounded-xl transition-all cursor-pointer text-center"
              >
                Batalkan
              </button>
              <button
                onClick={handleConfirmCloseShift}
                disabled={!confirmChecked || actualCashInput.trim() === '' || isClosingShift}
                className={`flex-1 text-xs font-bold uppercase tracking-wider py-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                  confirmChecked && actualCashInput.trim() !== '' && !isClosingShift
                    ? 'bg-[#D4AF37] text-[#0F1012] hover:bg-opacity-95 shadow-premium-sm'
                    : 'bg-[#14161A] border border-white/10 text-zinc-300 cursor-not-allowed'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                {isClosingShift ? 'Menutup...' : 'Tutup Shift'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
