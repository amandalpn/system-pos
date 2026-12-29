import { useState, useEffect, useMemo, useRef } from 'react';
import { 
  CloudOff, 
  RefreshCw, 
  Bell, 
  User, 
  Info, 
  HelpCircle,
  Database,
  Trash2,
  Lock,
  ChevronRight,
  Sparkles,
  Wifi,
  Sliders,
  AlertCircle,
  CheckCircle,
  Users,
  ShoppingBag,
  Calendar,
  Menu,
  LayoutDashboard,
  Bookmark,
  LogOut,
  Settings,
  Download,
  Smartphone,
  Sun,
  Moon,
  ListOrdered,
  X,
  UserCheck
} from 'lucide-react';

import Sidebar from './components/Sidebar';
import POSTerminalView from './components/POSTerminalView';
import LoginView from './components/LoginView';
import UpdateNotificationBanner from './components/UpdateNotificationBanner';
import OperatorLockModal, { ActiveOperator } from './components/OperatorLockModal';

import { lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AppShellSkeleton,
  DashboardSkeleton,
  QueueSkeleton,
  TransactionHistorySkeleton,
  CustomerDBSkeleton,
  ServiceCatalogSkeleton,
  AppointmentsSkeleton,
  UserManagementSkeleton,
  QueueInspectorSkeleton,
} from './components/Skeletons';

const DashboardView = lazy(() => import('./components/DashboardView'));
const QueueView = lazy(() => import('./components/QueueView'));
const TransactionHistoryView = lazy(() => import('./components/TransactionHistoryView'));
const CustomerDBView = lazy(() => import('./components/CustomerDBView'));
const ServiceCatalogView = lazy(() => import('./components/ServiceCatalogView'));
const AppointmentsView = lazy(() => import('./components/AppointmentsView'));
const UserManagementView = lazy(() => import('./components/UserManagementView'));
const QueueInspector = lazy(() => import('./components/QueueInspector'));

import { useAuth } from './hooks/useAuth';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDashboardData } from './hooks/useDashboardData';
import {
  selectRevenue,
  selectTransactionCount,
  selectYesterdayRevenue,
  selectYesterdayTransactionCount,
  selectGuestRatio,
  selectSyncStatus,
  selectTopServices,
  selectAverageTicketSize,
  selectPaymentMethodSplits,
  selectMembershipTierCounts,
  selectShiftSummary,
  selectBookingStatistics,
  selectSystemDiagnostics,
  selectHybridRevenueSeries,
  selectCapsterCommissions,
  HybridRevenueResult
} from './utils/dashboardSelectors';

import { Treatment, Customer, Appointment, Discount, SystemUser, Therapist } from './types';
import { getQueueCount, safeAddToQueue, getOfflineSalesAggregate, bootstrapPublicCredentials, openSecureDB } from './utils/storageEngine';
import { runCustomerIdRecovery, hasInvalidCustomerIds } from './utils/recoveryMigration';
import { runIntegrityCheck } from './utils/integrityChecker';
import { runAllAnomalyChecks, startOfflineTracking } from './utils/anomalyDetector';
import { getTodayPettyCashTotal, fetchTodayPettyCashFromCloud, fetchTodayTipsFromCloud, BARBERSHOP_OPS_EVENT } from './utils/barbershopOps';

// Strict Transformer: Mencegah undefined/null dari tabel services DB ke UI
const mapServiceToTreatment = (service: any): Treatment => ({
  id: service?.id || '',
  nama_layanan: service?.nama_layanan || 'Unknown Service',
  kategori: service?.kategori || 'Uncategorized',
  harga_jual: Number(service?.harga_jual) || 0,
  duration: Number(service?.duration_minutes) || 60,
  description: service?.description || '',
  availableOffline: Boolean(service?.available_offline ?? true),
  is_active: Boolean(service?.is_active ?? true),
  icon: service?.kategori?.toLowerCase().includes('hair') ? 'content_cut' :
        service?.kategori?.toLowerCase().includes('reflexology') ? 'spa' : 'face'
});

const getAsiaJakartaStartOfDay = () => {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
  const parts = formatter.formatToParts(new Date());
  const m = parts.find(p => p.type === 'month')!.value;
  const d = parts.find(p => p.type === 'day')!.value;
  const y = parts.find(p => p.type === 'year')!.value;
  return `${y}-${m}-${d}T00:00:00+07:00`;
};

const getAsiaJakartaYesterdayStart = (todayStartStr: string) => {
  const todayDate = new Date(todayStartStr);
  const yesterdayDate = new Date(todayDate.getTime() - 24 * 60 * 60 * 1000);
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
  const parts = formatter.formatToParts(yesterdayDate);
  const m = parts.find(p => p.type === 'month')!.value;
  const d = parts.find(p => p.type === 'day')!.value;
  const y = parts.find(p => p.type === 'year')!.value;
  return `${y}-${m}-${d}T00:00:00+07:00`;
};



export default function App() {
  // Connectivity Detection: Gunakan navigator.onLine + browser events.
  // Ping HTTP ke /rest/v1/ dihapus karena menyebabkan 'Fetch failed' akibat
  // CORS/HEAD blocking. navigator.onLine adalah Web API standar tanpa
  // network request tambahan dan tidak memblokir catalog fetch.
  const checkActualConnectivity = (): boolean => navigator.onLine;

  const { isLoggedIn, isCheckingAuth, currentUser: authUser, handleLogin, handleLogout: authLogout } = useAuth(checkActualConnectivity);
  const [activeOperator, setActiveOperator] = useState<ActiveOperator | null>(null);
  const [operatorModalMode, setOperatorModalMode] = useState<'lock' | 'switch' | null>(null);
  const { isInstallable, installed, showIOSPrompt, installApp } = usePWAInstall();
  const queryClient = useQueryClient();
  const [currentTab, setCurrentTab] = useState('pos');
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarDrawerOpen, setIsSidebarDrawerOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false
  );
  const [isScrolled, setIsScrolled] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('noircut_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'dark';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.remove('light', 'dark');
      root.classList.add(theme);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('noircut_theme', theme);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    let wasTabletOrSmaller = typeof window !== 'undefined' ? window.innerWidth <= 1024 : false;
    const handleResize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      const isTabletOrSmaller = width <= 1024;
      if (isTabletOrSmaller !== wasTabletOrSmaller) {
        setIsSidebarCollapsed(isTabletOrSmaller);
        wasTabletOrSmaller = isTabletOrSmaller;
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  // Derived quarantinedCount from useDashboardData hook

  // =========================================================================
  // currentUser: derivasi dinamis dari operator PIN aktif atau Supabase Auth session
  // =========================================================================
  useEffect(() => {
    if (!authUser?.id) {
      setActiveOperator(null);
      return;
    }
    try {
      const saved = sessionStorage.getItem(`noircut_active_operator_${authUser.id}`);
      if (saved) {
        const parsed = JSON.parse(saved) as ActiveOperator;
        if (parsed?.id && parsed?.nama_lengkap) {
          setActiveOperator(parsed);
        }
      }
      if (sessionStorage.getItem(`noircut_screen_locked_${authUser.id}`) === '1') {
        setOperatorModalMode('lock');
      }
    } catch {
      // Ignore malformed sessionStorage
    }
  }, [authUser?.id]);

  const currentUser: SystemUser = authUser ? {
    id: activeOperator?.id || authUser.id,
    email: authUser.email || '',
    username: activeOperator?.username || authUser.username || authUser.user_metadata?.username || '',
    nama_lengkap: activeOperator?.nama_lengkap
      || authUser.user_metadata?.nama_lengkap
      || authUser.user_metadata?.full_name
      || authUser.email
      || 'Kasir',
    role: (activeOperator?.role || authUser.user_metadata?.role || 'Kasir/Front Desk') as SystemUser['role'],
    is_active: true,
    created_at: authUser.created_at
  } : {
    id: '',
    email: '',
    username: '',
    nama_lengkap: '',
    role: 'Kasir/Front Desk',
    is_active: false
  };

  // userRole derivasi dari currentUser.role — tidak lagi hardcoded / dropdown manual
  const userRole = currentUser.role as 'Owner/Manager' | 'Kasir/Front Desk' | 'Terapis';

  // Pastikan operator non-Owner tidak tertinggal di tab khusus Owner setelah ganti kasir
  useEffect(() => {
    if (userRole !== 'Owner/Manager' && (currentTab === 'dashboard' || currentTab === 'users')) {
      setCurrentTab('pos');
    }
  }, [userRole, currentTab]);
  const [activeReceiptUrl, setActiveReceiptUrl] = useState<string | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [softAlert, setSoftAlert] = useState<any | null>(null);
  const [hardFailure, setHardFailure] = useState<any | null>(null);
  const [syncEngineState, setSyncEngineState] = useState<{ frozen: boolean; reason?: string } | null>(null);

  const handleViewReceipt = async (mediaPath: string) => {
    if (!mediaPath) return;
    if (mediaPath.startsWith('data:image')) {
      setActiveReceiptUrl(mediaPath);
      setIsReceiptModalOpen(true);
      return;
    }

    try {
      const { supabase } = await import('./lib/supabaseClient');
      const { data, error } = await supabase.storage
        .from('transaction-receipts')
        .createSignedUrl(mediaPath, 1800); // 30 minutes signed URL

      if (error) throw error;
      if (data?.signedUrl) {
        setActiveReceiptUrl(data.signedUrl);
        setIsReceiptModalOpen(true);
      }
    } catch (err) {
      console.error("Failed to generate signed URL for receipt:", err);
      // Fallback: if error or offline, try directly
      setActiveReceiptUrl(mediaPath);
      setIsReceiptModalOpen(true);
    }
  };

  const [notifications, setNotifications] = useState<Array<{ id: string; message: string; read: boolean; createdAt: string }>>([
    {
      id: 'welcome-notif',
      message: 'Selamat datang kembali di Noir Cut Barbershop! Sistem Kasir Siap Digunakan.',
      read: false,
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const notificationsCount = notifications.filter((n) => !n.read).length;

  const pushNotification = (message: string) => {
    setNotifications((prev) => [
      {
        id: crypto.randomUUID(),
        message,
        read: false,
        createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev,
    ]);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isNotificationsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotificationsOpen]);

  // Network connection state reading from native browser API
  const [isOnline, setIsOnline] = useState(typeof window !== 'undefined' ? navigator.onLine : true);
  const { offlineQueue, quarantinedCount: hookQuarantinedCount, activeShift, systemSnapshot, clockDrift, integrityReport, onlineSalesData, refetch: refetchDashboard } = useDashboardData(isOnline, userRole);
  const pendingSyncCount = offlineQueue.length;
  const quarantinedCount = hookQuarantinedCount;
  const syncStatus = selectSyncStatus(isOnline, pendingSyncCount, quarantinedCount);
  const [offlineTxs, setOfflineTxs] = useState<any[]>([]);
  const [offlineCusts, setOfflineCusts] = useState<Customer[]>([]);

  const [posDraft, setPosDraft] = useState<{
    customerId: string;
    customerName?: string;
    treatmentId?: string;
    capsterId?: string;
    capsterName?: string;
    appointmentId?: string;
  } | null>(null);

  // Decoupled states using IndexedDB caches
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [services, setServices] = useState<any[]>([]);

  const treatments: Treatment[] = useMemo(() => services.map(mapServiceToTreatment), [services]);

  const runIntegrityAndAnomalyChecks = async () => {
    try {
      const { supabase } = await import('./lib/supabaseClient');
      await runIntegrityCheck(supabase, { runDbChecks: isOnline, silent: false });
      await runAllAnomalyChecks(supabase, null);
    } catch (err) {
      console.error('[App] Error running integrity/anomaly checks:', err);
    }
  };

  useEffect(() => {
    const handleSoftAlert = (e: any) => {
      setSoftAlert(e.detail);
    };
    const handleHardFailure = (e: any) => {
      setHardFailure(e.detail);
    };
    const handleSyncEngineFrozen = (e: any) => {
      setSyncEngineState({ frozen: true, reason: e.detail?.reason });
    };

    window.addEventListener('fsrms-soft-alert' as any, handleSoftAlert);
    window.addEventListener('fsrms-hard-failure' as any, handleHardFailure);
    window.addEventListener('sync-engine-frozen' as any, handleSyncEngineFrozen);

    return () => {
      window.removeEventListener('fsrms-soft-alert' as any, handleSoftAlert);
      window.removeEventListener('fsrms-hard-failure' as any, handleHardFailure);
      window.removeEventListener('sync-engine-frozen' as any, handleSyncEngineFrozen);
    };
  }, []);

  useEffect(() => {
    let monitorId: any = null;
    if (!isOnline) {
      monitorId = startOfflineTracking();
    }
    return () => {
      if (monitorId) clearInterval(monitorId);
    };
  }, [isOnline]);

  const fetchServices = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('services')
          .select('*')
          .eq('is_active', true);
        if (error) throw error;
        if (data) {
          // Clear and save to IndexedDB cache
          const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
          const store = tx.objectStore('LOCAL_SERVICE_CACHE');
          await store.clear();
          for (const svc of data) {
            await store.put(svc);
          }
          await tx.done;
          
          setServices(data);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch services from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_SERVICE_CACHE');
      if (allCached && allCached.length > 0) {
        setServices(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline services from IndexedDB:", err);
    }
  };

  const fetchCustomers = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('customers')
          .select('*');
        if (error) throw error;
        if (data) {
          const mappedFromSupabase: Customer[] = data.map((c: any) => ({
            id: c.id,
            name: c.nama_lengkap,
            phone: c.nomor_telepon,
            totalVisits: Number(c.total_kunjungan) || 0,
            joinDate: c.created_at ? new Date(c.created_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : 'Unknown',
            tier: c.membership_tier || 'Silver',
            email: c.email || undefined,
            notes: c.catatan_khusus || undefined
          }));

          // FIX: Merge strategy — read existing local cache first, keep local-only customers
          // (those pending sync and not yet in Supabase), then overwrite with fresh Supabase data.
          const localTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readonly');
          const existingLocal: Customer[] = await localTx.objectStore('LOCAL_CUSTOMER_CACHE').getAll();
          
          const supabaseIds = new Set(mappedFromSupabase.map(c => c.id));
          const pendingLocalOnly = existingLocal.filter(c => !supabaseIds.has(c.id));
          const merged = [...mappedFromSupabase, ...pendingLocalOnly];

          // Write merged result back to cache
          const writeTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
          const store = writeTx.objectStore('LOCAL_CUSTOMER_CACHE');
          await store.clear();
          for (const cust of merged) {
            await store.put(cust);
          }
          await writeTx.done;

          setCustomers(merged);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch customers from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_CUSTOMER_CACHE');
      if (allCached && allCached.length > 0) {
        setCustomers(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline customers from IndexedDB:", err);
    }
  };



  const fetchAppointments = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('appointments')
          .select(`
            *,
            customers ( nama_lengkap ),
            therapists ( nama ),
            services:service_id ( id, nama_layanan, harga_jual, duration_minutes )
          `);
        if (error) throw error;
        if (data) {
          const mappedApps: Appointment[] = data.map((a: any) => {
            const startTs = new Date(a.appointment_ts);
            // Format start and end times in WIB (HH:MM)
            const startTime = startTs.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\./g, ':');
            
            // Safely retrieve the service object (could be an array or object, or undefined)
            const serviceData = Array.isArray(a.services) ? a.services[0] : a.services;
            const duration = serviceData?.duration_minutes || 60;
            const endTs = new Date(startTs.getTime() + duration * 60 * 1000);
            const endTime = endTs.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\./g, ':');

            // Safely retrieve therapist and customer objects
            const therapistData = Array.isArray(a.therapists) ? a.therapists[0] : a.therapists;
            const customerData = Array.isArray(a.customers) ? a.customers[0] : a.customers;

            return {
              id: a.id,
              customer_id: a.customer_id,
              therapist_id: a.therapist_id,
              therapistName: therapistData?.nama || 'Unknown',
              service_id: serviceData?.id || '00000000-0000-0000-0000-000000000000',
              patientName: customerData?.nama_lengkap || 'Walk-In Guest',
              startTime,
              endTime,
              label: serviceData?.nama_layanan || 'Layanan Barbershop',
              status: a.status || 'Scheduled'
            };
          });

          // Save to IndexedDB
          const tx = db.transaction('LOCAL_APPOINTMENT_CACHE', 'readwrite');
          const store = tx.objectStore('LOCAL_APPOINTMENT_CACHE');
          await store.clear();
          for (const app of mappedApps) {
            await store.put(app);
          }
          await tx.done;

          setAppointments(mappedApps);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch appointments from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_APPOINTMENT_CACHE');
      if (allCached && allCached.length > 0) {
        setAppointments(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline appointments from IndexedDB:", err);
    }
  };

  const fetchTherapists = async () => {
    try {
      const db = await openSecureDB();
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { data, error } = await supabase
          .from('therapists')
          .select('*')
          .eq('is_active', true);
        if (error) throw error;
        if (data) {
          // Save to IndexedDB
          const tx = db.transaction('LOCAL_THERAPIST_CACHE', 'readwrite');
          const store = tx.objectStore('LOCAL_THERAPIST_CACHE');
          await store.clear();
          for (const t of data) {
            await store.put(t);
          }
          await tx.done;

          setTherapists(data);
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch therapists from Supabase, loading from IndexedDB:", err);
    }

    try {
      const db = await openSecureDB();
      const allCached = await db.getAll('LOCAL_THERAPIST_CACHE');
      if (allCached && allCached.length > 0) {
        setTherapists(allCached);
      }
    } catch (err) {
      console.error("Failed to load offline therapists from IndexedDB:", err);
    }
  };

  // Derived state from useDashboardData and selectors
  const startOfDay = useMemo(() => getAsiaJakartaStartOfDay(), []);
  const startOfYesterday = useMemo(() => getAsiaJakartaYesterdayStart(startOfDay), [startOfDay]);

  const totalSalesToday = useMemo(() => selectRevenue(onlineSalesData.sum, offlineQueue, startOfDay), [onlineSalesData.sum, offlineQueue, startOfDay]);
  const successTransactionsCount = useMemo(() => selectTransactionCount(onlineSalesData.count, offlineQueue, startOfDay), [onlineSalesData.count, offlineQueue, startOfDay]);

  const yesterdaySales = useMemo(() => selectYesterdayRevenue(onlineSalesData.yesterdaySum || 0, offlineQueue, startOfYesterday, startOfDay), [onlineSalesData.yesterdaySum, offlineQueue, startOfYesterday, startOfDay]);
  const yesterdayTransactionsCount = useMemo(() => selectYesterdayTransactionCount(onlineSalesData.yesterdayCount || 0, offlineQueue, startOfYesterday, startOfDay), [onlineSalesData.yesterdayCount, offlineQueue, startOfYesterday, startOfDay]);

  const guestRatio = useMemo(() => selectGuestRatio(onlineSalesData.rawTxs, offlineQueue), [onlineSalesData.rawTxs, offlineQueue]);
  const topServices = useMemo(() => selectTopServices(onlineSalesData.serviceCounts, offlineQueue, treatments), [onlineSalesData.serviceCounts, offlineQueue, treatments]);

  const averageTicketSize = useMemo(() => selectAverageTicketSize(totalSalesToday, successTransactionsCount), [totalSalesToday, successTransactionsCount]);
  const paymentMethodSplits = useMemo(() => selectPaymentMethodSplits(onlineSalesData.rawTxs, offlineQueue), [onlineSalesData.rawTxs, offlineQueue]);
  const membershipTierCounts = useMemo(() => selectMembershipTierCounts(customers), [customers]);
  const [todayPettyCashTotal, setTodayPettyCashTotal] = useState(() => getTodayPettyCashTotal());

  useEffect(() => {
    const syncPettyCash = () => setTodayPettyCashTotal(getTodayPettyCashTotal());
    window.addEventListener(BARBERSHOP_OPS_EVENT, syncPettyCash);
    window.addEventListener('storage', syncPettyCash);
    if (isAuthReady && isOnline) {
      fetchTodayPettyCashFromCloud().then(() => {
        setTodayPettyCashTotal(getTodayPettyCashTotal());
      });
      fetchTodayTipsFromCloud();
    }
    return () => {
      window.removeEventListener(BARBERSHOP_OPS_EVENT, syncPettyCash);
      window.removeEventListener('storage', syncPettyCash);
    };
  }, [isAuthReady, isOnline]);

  const shiftPettyCashTotal = useMemo(
    () => (activeShift?.id ? getTodayPettyCashTotal(activeShift.id) : 0),
    [activeShift?.id, todayPettyCashTotal]
  );

  const shiftSummary = useMemo(
    () => selectShiftSummary(activeShift, onlineSalesData.rawTxs, offlineQueue, shiftPettyCashTotal),
    [activeShift, onlineSalesData.rawTxs, offlineQueue, shiftPettyCashTotal]
  );
  const capsterCommissions = useMemo(() => selectCapsterCommissions(onlineSalesData.rawTxs, offlineQueue, therapists), [onlineSalesData.rawTxs, offlineQueue, therapists]);
  const bookingStats = useMemo(() => selectBookingStatistics(appointments), [appointments]);
  const systemDiagnostics = useMemo(() => selectSystemDiagnostics(userRole, systemSnapshot, clockDrift, integrityReport), [userRole, systemSnapshot, clockDrift, integrityReport]);
  const safeModeViewModel = useMemo(() => ({
    isSafeModeActive: integrityReport?.overallStatus === 'CRITICAL',
    degradedBannerMessage: integrityReport?.overallStatus === 'CRITICAL' ? 'WARNING: Critical database integrity issues detected. Shift sync disabled.' : ''
  }), [integrityReport]);

  const hybridRevenue = useMemo(() => selectHybridRevenueSeries(onlineSalesData.serverRevenue, offlineQueue), [onlineSalesData.serverRevenue, offlineQueue]);

  // Combine hourly activity
  const activityData = useMemo(() => {
    const combinedHourly: Record<string, { value: number, amount: number }> = {};
    for (let i = 9; i <= 20; i++) {
      const label = `${i.toString().padStart(2, '0')}:00`;
      combinedHourly[label] = { value: 0, amount: 0 };
    }

    const mergeHourly = (source: Record<string, { value: number, amount: number }>) => {
      Object.entries(source || {}).forEach(([hour, data]) => {
         if (combinedHourly[hour]) {
           combinedHourly[hour].value += data.value;
           combinedHourly[hour].amount += data.amount;
         }
       });
    };

    mergeHourly(onlineSalesData.hourlyActivity || {});

    // Merge offline hourly from metadata
    offlineQueue
      .filter(item => item.type === 'CREATE_TRANSACTION' && item.metadata)
      .forEach(item => {
         const dateStr = item.created_at;
         if (dateStr) {
            const hour = new Date(dateStr).getHours();
            const label = `${hour.toString().padStart(2, '0')}:00`;
            if (combinedHourly[label]) {
               combinedHourly[label].value += 1;
               combinedHourly[label].amount += Number(item.metadata?.total_amount) || 0;
            }
         }
      });

    let maxHourlyAmount = 0;
    const activity = Object.entries(combinedHourly)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, data]) => {
        if (data.amount > maxHourlyAmount) maxHourlyAmount = data.amount;
        const rpFormatted = data.amount > 0 ? `Rp ${(data.amount / 1000).toFixed(0)}K` : 'Rp 0';
        return {
          label,
          value: data.amount,
          raw: rpFormatted,
          peak: false
        };
      });
      
    if (maxHourlyAmount > 0) {
      const peakIndex = activity.findIndex(d => d.value === maxHourlyAmount);
      if (peakIndex !== -1) activity[peakIndex].peak = true;
    }

    return activity;
  }, [onlineSalesData.hourlyActivity, offlineQueue]);

  const loadQueueCounts = async () => {
    refetchDashboard();
  };

  // Atomic Invalidation & CustomEvent Listener
  useEffect(() => {
    const handleQueueUpdated = () => {
      loadQueueCounts();
    };

    const handleSyncComplete = () => {
      loadQueueCounts();
      if (isOnline) {
        queryClient.invalidateQueries({ queryKey: ['dashboard-sales', getAsiaJakartaStartOfDay()] });
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        fetchServices();
        fetchCustomers(); // FIX: Refresh customers after sync so newly-synced records appear in the UI
        runIntegrityAndAnomalyChecks();
      }
    };

    const handleCustomerCreated = () => {
      fetchCustomers();
    };

    window.addEventListener('pos-queue-updated', handleQueueUpdated);
    window.addEventListener('global-sync-complete', handleSyncComplete);
    window.addEventListener('customer-created', handleCustomerCreated);
    return () => {
      window.removeEventListener('pos-queue-updated', handleQueueUpdated);
      window.removeEventListener('global-sync-complete', handleSyncComplete);
      window.removeEventListener('customer-created', handleCustomerCreated);
    };
  }, [isOnline, queryClient]);

  useEffect(() => {
    loadQueueCounts();
    runIntegrityAndAnomalyChecks();
  }, [isOnline]);

  useEffect(() => {
    const activeMigrationAndDestruction = async () => {
      try {
        const legacyDbName = 'fsrms_offline_db';
        const request = indexedDB.open(legacyDbName);
        request.onsuccess = async (event: any) => {
          const db = event.target.result;
          let hasPending = false;
          const stores = ['transactions', 'customers'];
          
          for (const storeName of stores) {
            if (db.objectStoreNames.contains(storeName)) {
              hasPending = true;
            }
          }

          if (hasPending) {
            console.log('Active Migration: Found legacy database, migrating data...');
            const readLegacyData = (storeName: string): Promise<any[]> => {
              return new Promise((resolve) => {
                if (!db.objectStoreNames.contains(storeName)) return resolve([]);
                const tx = db.transaction(storeName, 'readonly');
                const store = tx.objectStore(storeName);
                const getReq = store.getAll();
                getReq.onsuccess = () => resolve(getReq.result || []);
                getReq.onerror = () => resolve([]);
              });
            };

            const oldTxs = await readLegacyData('transactions');
            for (const tx of oldTxs) {
              await safeAddToQueue({ type: 'CREATE_TRANSACTION', payload: tx }, true);
            }

            const oldCusts = await readLegacyData('customers');
            for (const cust of oldCusts) {
              await safeAddToQueue({ type: 'CREATE_CUSTOMER', payload: cust }, true);
            }
          }
          
          db.close();
          // Absolut Destruction
          indexedDB.deleteDatabase(legacyDbName);
          console.log('Active Migration: Legacy fsrms_offline_db destroyed permanently.');
          loadQueueCounts();
        };
        request.onerror = () => {
          console.warn('Active Migration: Failed to open legacy db or not exists.');
        };
      } catch (e) {
        console.error('Active Migration Error:', e);
      }
    };
    activeMigrationAndDestruction();

    // Customer ID Recovery Migration
    // Repairs any customer whose id was generated with Math.random (short string)
    // instead of crypto.randomUUID(). Runs once on startup; skipped on clean systems.
    const runIdRecovery = async () => {
      try {
        const needsRepair = await hasInvalidCustomerIds();
        if (needsRepair) {
          console.warn('[App] Invalid customer IDs detected. Running recovery migration...');
          const stats = await runCustomerIdRecovery();
          console.log('[App] Recovery migration complete:', stats);
          // Refresh customer list so repaired customers appear immediately
          await fetchCustomers();
        }
      } catch (err) {
        console.error('[App] Recovery migration failed:', err);
      }
    };
    runIdRecovery();
  }, []);

  // Bootstrap: Simpan supabaseUrl & supabaseAnonKey ke IndexedDB saat mount.
  // WAJIB dilakukan dari main thread sebelum SW membutuhkan credentials.
  // import.meta.env tidak tersedia di Service Worker context, sehingga nilai ini
  // harus di-relay melalui IndexedDB oleh main thread.
  useEffect(() => {
    const bootstrapSWCredentials = async () => {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey) {
        console.error('Bootstrap: VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY tidak terbaca. Service Worker tidak akan bisa sync!');
        return;
      }

      try {
        await bootstrapPublicCredentials(supabaseUrl, supabaseAnonKey);
        setIsAuthReady(true);
      } catch (err) {
        console.error('Bootstrap: Gagal menyimpan public credentials ke IndexedDB.', err);
      }
    };
    bootstrapSWCredentials();
  }, []);


  const fetchDiscounts = async () => {
    localStorage.removeItem('fsrms_discounts');
    setDiscounts([]);
  };

  // Connectivity Detection via navigator.onLine + browser events
  // Menggantikan ping HTTP yang menyebabkan Fetch failed / CORS error.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Picu sinkronisasi otomatis saat internet kembali tersambung
      import('./utils/syncEngine')
        .then(({ flushMutationQueue }) => {
          if (typeof flushMutationQueue === 'function') flushMutationQueue();
        })
        .catch((err) => {
          console.error('Failed to dynamic import syncEngine in online event handler:', err);
        });
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (isOnline) {
      Promise.all([fetchCustomers(), fetchAppointments(), fetchTherapists(), fetchDiscounts(), fetchServices()])
        .then(() => { if (!isMounted) return; })
        .catch((err) => console.error("Batch fetch failed", err));
    } else {
      Promise.all([fetchCustomers(), fetchAppointments(), fetchTherapists(), fetchDiscounts(), fetchServices()])
        .then(() => { if (!isMounted) return; })
        .catch((err) => console.error("Batch offline load failed", err));
    }
    return () => { isMounted = false; };
  }, [isOnline]);

  // Sync Engine Trigger
  useEffect(() => {
    if (isOnline) {
      triggerManualSync();
    }
  }, [isOnline]);

  // Intelligent Idle-Time Prefetching of secondary views
  useEffect(() => {
    if (isLoggedIn) {
      const prefetchRoutes = () => {
        console.log('[Prefetch] App is idle, prefetching secondary views...');
        import('./components/DashboardView');
        import('./components/CustomerDBView');
        import('./components/AppointmentsView');
      };
      
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(() => prefetchRoutes());
      } else {
        setTimeout(prefetchRoutes, 3000); // 3s fallback
      }
    }
  }, [isLoggedIn]);

  const triggerManualSync = async () => {
    console.log('[SYNC-TRACE][6] triggerManualSync called.');
    try {
      const queueLength = await getQueueCount();
      console.log('[SYNC-TRACE][6a] Queue depth =', queueLength);
      if (queueLength > 0) {
        const hasSW = 'serviceWorker' in navigator;
        const hasController = !!navigator.serviceWorker?.controller;
        console.log('[SYNC-TRACE][6b] hasSW =', hasSW, '| hasController =', hasController);
        if (hasSW && hasController) {
          console.log('[SYNC-TRACE][6c] Posting BACKGROUND_SYNC_TRIGGER to Service Worker...');
          navigator.serviceWorker.controller.postMessage({ type: 'BACKGROUND_SYNC_TRIGGER' });
          console.log('[SYNC-TRACE][6d] postMessage sent. Waiting for SW to call backgroundSyncFlush().');
          return;
        }
        // Fallback: run on main thread only when Service Worker is not controlling
        console.warn('[SYNC-TRACE][6e] No SW controller — running flushMutationQueue() on MAIN THREAD as fallback.');
        const { flushMutationQueue } = await import('./utils/syncEngine');
        await flushMutationQueue();
      } else {
        console.log('[SYNC-TRACE][6f] Queue is empty — sync skipped.');
      }
    } catch (err) {
      console.error("Critical failure executing FIFO sync:", err);
    }
  };



  // State modification callbacks
  const handleAddTreatment = async (treatment: Treatment) => {
    const payload = {
      id: treatment.id,
      nama_layanan: treatment.nama_layanan,
      kategori: treatment.kategori,
      harga_jual: treatment.harga_jual,
      description: treatment.description || null,
      available_offline: Boolean(treatment.availableOffline ?? true),
      is_active: Boolean(treatment.is_active ?? true)
    };

    if (isOnline) {
      try {
        const { supabase } = await import('./lib/supabaseClient');
        const { data: newSvc, error } = await supabase
          .from('services')
          .insert([payload])
          .select();

        if (error) {
          console.error("Supabase Insert Failed:", error.message);
          throw new Error(error.message);
        }

        if (newSvc && newSvc[0]) {
          const db = await openSecureDB();
          const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
          await tx.objectStore('LOCAL_SERVICE_CACHE').put(newSvc[0]);
          await tx.done;

          setServices(prev => [...prev, newSvc[0]]);
          pushNotification(`Layanan baru "${treatment.nama_layanan}" disinkronkan ke Supabase.`);
          return;
        }
      } catch (err: any) {
        console.error("Failed to insert service on Supabase:", err);
        throw err;
      }
    } else {
      // 2. Jalur Offline Murni (Hanya dipicu jika jaringan benar-benar timeout/putus)
      console.log("Aplikasi offline, memasukkan ke antrean IndexedDB...");
      try {
        await safeAddToQueue({ type: 'CREATE_SERVICE', payload });

        const db = await openSecureDB();
        const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
        await tx.objectStore('LOCAL_SERVICE_CACHE').put(payload);
        await tx.done;

        // Masukkan data lokal temporer dengan flag pending ke UI
        setServices(prev => [...prev, { ...payload, isPending: true }]);
        
        pushNotification(`Layanan baru "${treatment.nama_layanan}" disimpan secara lokal (offline queue).`);
      } catch (err: any) {
        console.error("Failed to save offline service:", err);
        throw err;
      }
    }
  };

  const handleUpdateTreatment = async (treatment: Treatment) => {
    const updateFields = {
      nama_layanan: treatment.nama_layanan,
      kategori: treatment.kategori,
      harga_jual: treatment.harga_jual,
      description: treatment.description || null,
    };

    if (isOnline) {
      const { supabase } = await import('./lib/supabaseClient');
      const { data: updatedSvc, error } = await supabase
        .from('services')
        .update(updateFields)
        .eq('id', treatment.id)
        .select();

      if (error) {
        console.error('Supabase Update Failed:', error.message);
        throw new Error(error.message);
      }

      const finalRow = updatedSvc && updatedSvc[0] ? { ...treatment, ...updatedSvc[0] } : treatment;
      try {
        const db = await openSecureDB();
        const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
        await tx.objectStore('LOCAL_SERVICE_CACHE').put(finalRow);
        await tx.done;
      } catch {
        // Ignore IDB cache sync failure
      }

      setServices((prev) => prev.map((s) => (s.id === treatment.id ? { ...s, ...finalRow } : s)));
      pushNotification(`Layanan "${treatment.nama_layanan}" berhasil diperbarui.`);
    } else {
      throw new Error('Edit layanan membutuhkan koneksi internet untuk sinkronisasi ke Supabase.');
    }
  };

  const handleDeleteTreatment = async (id: string) => {
    if (isOnline) {
      try {
        const { supabase } = await import('./lib/supabaseClient');
        const { error } = await supabase.from('services').update({ is_active: false }).eq('id', id);
        if (error) {
          console.error("Failed to delete service on Supabase:", error);
        } else {
          const db = await openSecureDB();
          const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
          await tx.objectStore('LOCAL_SERVICE_CACHE').delete(id);
          await tx.done;

          setServices(prev => prev.filter(s => s.id !== id));
          pushNotification(`Layanan berhasil dinonaktifkan di Supabase.`);
          return;
        }
      } catch (err) {
        console.error("Failed to delete service:", err);
      }
    }

    // Offline fallback / direct local update
    try {
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_SERVICE_CACHE', 'readwrite');
      await tx.objectStore('LOCAL_SERVICE_CACHE').delete(id);
      await tx.done;

      setServices(prev => prev.filter(s => s.id !== id));
      pushNotification(`Layanan dinonaktifkan secara lokal.`);
    } catch (err) {
      console.error("Failed to delete local service:", err);
    }
  };

  const handleAddCustomer = async (customer: Customer) => {
    setCustomers(prev => [...prev, customer]);
    pushNotification(`Pelanggan baru "${customer.name}" terdaftar secara lokal.`);

    console.log('[SYNC-TRACE][1] handleAddCustomer fired.', {
      id: customer.id,
      name: customer.name,
      isOnline,
      hasSW: 'serviceWorker' in navigator,
      SWController: !!(navigator.serviceWorker?.controller)
    });

    try {
      // FIX: Persist customer to LOCAL_CUSTOMER_CACHE immediately so it survives page reload.
      // Without this, fetchCustomers() replaces the whole cache from Supabase on next load,
      // and since the customer hasn't synced yet it disappears from the UI.
      const db = await openSecureDB();
      const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
      await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').put(customer);
      await cacheTx.done;
      console.log('[SYNC-TRACE][2] Wrote customer to LOCAL_CUSTOMER_CACHE.');

      console.log('[SYNC-TRACE][3] Calling safeAddToQueue...');
      await safeAddToQueue({ type: 'CREATE_CUSTOMER', payload: customer });
      console.log('[SYNC-TRACE][4] safeAddToQueue returned (mutation encrypted and written to OFFLINE_MUTATION_QUEUE).');

      await loadQueueCounts();
      console.log('[SYNC-TRACE][5] isOnline =', isOnline, '— will triggerManualSync:', isOnline);
      if (isOnline) {
        triggerManualSync();
      } else {
        console.warn('[SYNC-TRACE][5] OFFLINE — triggerManualSync SKIPPED. Mutation will wait for online/heartbeat event.');
      }
    } catch (err) {
      console.error("Failed to queue customer creation:", err);
    }
  };

  const handleEditCustomer = async (customer: Customer) => {
    setCustomers(prev =>
      prev.map(c => (c.id === customer.id ? customer : c))
    );
    pushNotification(`Perubahan data pelanggan "${customer.name}" disimpan secara lokal.`);

    console.log('[SYNC-TRACE] handleEditCustomer fired.', {
      id: customer.id,
      name: customer.name,
      isOnline
    });

    try {
      const db = await openSecureDB();
      const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
      await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').put(customer);
      await cacheTx.done;
      console.log('[SYNC-TRACE] Wrote updated customer to LOCAL_CUSTOMER_CACHE.');

      await safeAddToQueue({ type: 'UPDATE_CUSTOMER', payload: customer });
      await loadQueueCounts();

      if (isOnline) {
        triggerManualSync();
      }
    } catch (err) {
      console.error("Failed to queue customer update:", err);
    }
  };


  const handleDeleteCustomer = async (id: string) => {
    // Check if there are any appointments in local cache for this customer
    const hasLocalAppointments = appointments.some(app => app.customer_id === id);
    if (hasLocalAppointments) {
      alert("Gagal menghapus pelanggan: Pelanggan ini memiliki reservasi/janji temu aktif.");
      return;
    }

    try {
      const db = await openSecureDB();

      // 1. Remove any pending CREATE_CUSTOMER or UPDATE_CUSTOMER mutations from OFFLINE_MUTATION_QUEUE
      // since the customer is being deleted, we cancel any unsynced creation/update.
      const queueTx = db.transaction('OFFLINE_MUTATION_QUEUE', 'readwrite');
      const queueStore = queueTx.objectStore('OFFLINE_MUTATION_QUEUE');
      const pendingMutation = await queueStore.get(id);
      if (pendingMutation && (pendingMutation.type === 'CREATE_CUSTOMER' || pendingMutation.type === 'UPDATE_CUSTOMER')) {
        await queueStore.delete(id);
        console.log(`Cancelled pending customer mutation in queue for ID: ${id}`);
      }
      await queueTx.done;

      // 2. Delete customer from local cache
      const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
      await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').delete(id);
      await cacheTx.done;

      // Update state
      setCustomers(prev => prev.filter(c => c.id !== id));
      pushNotification(`Pelanggan berhasil dihapus.`);

      // 3. Process remote deletion or queue it
      if (isOnline) {
        const { supabase } = await import('./lib/supabaseClient');
        const { error } = await supabase.from('customers').delete().eq('id', id);
        if (error) {
          console.error("Failed to delete customer on Supabase:", error);
          if (error.code === '23503') {
            alert("Gagal menghapus pelanggan: Pelanggan ini memiliki riwayat transaksi atau reservasi.");
          } else {
            alert(`Gagal menghapus pelanggan: ${error.message || 'Terjadi kesalahan sistem.'}`);
          }
          // Restore customer to local cache and state since server rejected the delete
          await fetchCustomers();
          return;
        }
      } else {
        // If offline, we queue the DELETE_CUSTOMER mutation
        await safeAddToQueue({ type: 'DELETE_CUSTOMER', payload: { id } });
      }

      await loadQueueCounts();
    } catch (err) {
      console.error("Failed to delete customer:", err);
    }
  };



  const updateAppointmentStatus = async (app: Appointment, newStatus: 'Scheduled' | 'In Progress' | 'Done' | 'Cancelled') => {
    const updatedApp = { ...app, status: newStatus };
    const dbPayload = {
      id: app.id,
      status: newStatus
    };

    try {
      // 1. Update local IndexedDB cache LOCAL_APPOINTMENT_CACHE
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_APPOINTMENT_CACHE', 'readwrite');
      const store = tx.objectStore('LOCAL_APPOINTMENT_CACHE');
      const cached = await store.get(app.id);
      if (cached) {
        cached.status = newStatus;
        await store.put(cached);
      } else {
        await store.put(updatedApp);
      }
      await tx.done;

      // 2. Update React memory state
      setAppointments(prev => prev.map(a => a.id === app.id ? updatedApp : a));

      // 3. Queue the UPDATE_APPOINTMENT status mutation
      await safeAddToQueue({ type: 'UPDATE_APPOINTMENT', payload: dbPayload });
      await loadQueueCounts();

      // 4. If online, trigger sync
      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error(`Failed to update appointment status to ${newStatus}:`, err);
    }
  };

  const handleAddAppointment = async (app: Appointment) => {
    // Determine target ISO timestamp
    const todayStr = new Date().toISOString().split('T')[0];
    const appointmentTs = `${todayStr}T${app.startTime}:00.000Z`;

    const dbPayload = {
      id: app.id,
      customer_id: app.customer_id || '00000000-0000-0000-0000-000000000000',
      therapist_id: app.therapist_id,
      service_id: app.service_id,
      appointment_ts: appointmentTs,
      status: app.status || 'Scheduled'
    };

    try {
      // 1. Save to local IndexedDB cache LOCAL_APPOINTMENT_CACHE
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_APPOINTMENT_CACHE', 'readwrite');
      await tx.objectStore('LOCAL_APPOINTMENT_CACHE').put(app);
      await tx.done;

      // 2. Add to React memory state
      setAppointments(prev => [...prev, app]);

      // 3. Queue the CREATE_APPOINTMENT mutation
      await safeAddToQueue({ type: 'CREATE_APPOINTMENT', payload: dbPayload });
      await loadQueueCounts();

      // 4. Notify system
      pushNotification(`Jadwal booking baru untuk "${app.patientName}" berhasil disimpan secara lokal (offline queue).`);

      // 5. If online, trigger sync
      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error("Failed to process appointment creation:", err);
    }
  };

  const handleNewTransaction = async (grandTotal: number, updatedCustomersList?: Customer[], appointmentId?: string) => {
    // Fire event instantly for < 1ms dashboard update reactivity
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pos-queue-updated'));
    }

    if (isOnline) {
      if (updatedCustomersList) {
        setCustomers(updatedCustomersList);
      }
      pushNotification(`Transaksi senilai Rp ${grandTotal.toLocaleString('id-ID')} disinkronkan ke Supabase.`);
    } else {
      pushNotification(`Transaksi baru tersimpan offline di antrean lokal (AES-GCM terenkripsi).`);
    }

    // If checkout is linked to an appointment, mark appointment as Done
    if (appointmentId) {
      const app = appointments.find(a => a.id === appointmentId);
      if (app) {
        await updateAppointmentStatus(app, 'Done');
      } else {
        setAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status: 'Done' } : a));
      }
      pushNotification(`Booking #${appointmentId.substring(0, 8)} lunas & diset 'Done'!`);
    }
  };

  const handleAddTherapist = async (therapist: Therapist) => {
    const payload = {
      id: therapist.id,
      nama: therapist.nama,
      is_active: Boolean(therapist.is_active ?? true),
      created_at: therapist.created_at || new Date().toISOString()
    };

    try {
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_THERAPIST_CACHE', 'readwrite');
      await tx.objectStore('LOCAL_THERAPIST_CACHE').put(payload);
      await tx.done;

      setTherapists(prev => [...prev, payload]);

      await safeAddToQueue({ type: 'CREATE_THERAPIST', payload });
      await loadQueueCounts();

      pushNotification(`Kapster baru "${therapist.nama}" didaftarkan secara lokal.`);

      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error("Failed to process therapist creation:", err);
    }
  };

  const handleUpdateTherapist = async (id: string, updates: Partial<Therapist>) => {
    try {
      const db = await openSecureDB();
      const tx = db.transaction('LOCAL_THERAPIST_CACHE', 'readwrite');
      const store = tx.objectStore('LOCAL_THERAPIST_CACHE');
      const cached = await store.get(id);

      if (!cached) {
        throw new Error(`Therapist with ID ${id} not found in cache.`);
      }

      const updated = { ...cached, ...updates };
      await store.put(updated);
      await tx.done;

      setTherapists(prev => prev.map(t => t.id === id ? updated : t));

      await safeAddToQueue({ type: 'UPDATE_THERAPIST', payload: { id, ...updates } });
      await loadQueueCounts();

      pushNotification(`Data kapster "${updated.nama}" diperbarui secara lokal.`);

      if (isOnline) {
        triggerManualSync();
      }
    } catch (err: any) {
      console.error("Failed to update therapist:", err);
    }
  };

  const handleSettleAppointment = async (app: Appointment) => {
    // Move status to 'In Progress' via unified helper
    await updateAppointmentStatus(app, 'In Progress');

    // Centralize preFilledCart draft details (align Guest Customer ID & include capster)
    const matchedTherapist = therapists.find((th) => th.id === app.therapist_id);
    setPosDraft({
      customerId: app.customer_id || '00000000-0000-0000-0000-000000000000',
      treatmentId: app.service_id,
      appointmentId: app.id,
      capsterId: app.therapist_id || undefined,
      capsterName: matchedTherapist?.nama || app.therapistName || undefined,
    });

    // Redirect to POS tab
    setCurrentTab('pos');

    // Notify kasir
    pushNotification(
      `Booking ${app.patientName} dipindahkan ke POS Terminal (Status: In Progress). Silakan selesaikan pembayaran.`
    );
  };

  const handleCancelAppointment = async (appId: string) => {
    const app = appointments.find(a => a.id === appId);
    if (!app) return;
    await updateAppointmentStatus(app, 'Cancelled');
    pushNotification(`Reservasi booking berhasil dibatalkan.`);
  };

  const handleLogout = () => {
    if (authUser?.id) {
      sessionStorage.removeItem(`noircut_active_operator_${authUser.id}`);
      sessionStorage.removeItem(`noircut_screen_locked_${authUser.id}`);
    }
    setActiveOperator(null);
    setOperatorModalMode(null);
    authLogout();
  };

  const handleLockScreen = () => {
    if (authUser?.id) {
      try {
        sessionStorage.setItem(`noircut_screen_locked_${authUser.id}`, '1');
      } catch {
        // Ignore storage quota errors
      }
    }
    setOperatorModalMode('lock');
  };

  const handleOperatorUnlockSuccess = async (operator: ActiveOperator) => {
    const wasLocked = operatorModalMode === 'lock';
    setActiveOperator(operator);
    setOperatorModalMode(null);
    if (authUser?.id) {
      try {
        sessionStorage.removeItem(`noircut_screen_locked_${authUser.id}`);
        sessionStorage.setItem(`noircut_active_operator_${authUser.id}`, JSON.stringify(operator));
      } catch {
        // Ignore storage quota errors
      }
    }
    try {
      const { supabase } = await import('./lib/supabaseClient');
      await supabase.rpc('set_current_operator', { p_operator_id: operator.id });
    } catch {
      // Non-blocking audit context update
    }
    pushNotification(
      wasLocked
        ? `Layar dibuka kembali oleh ${operator.nama_lengkap}.`
        : `Operator aktif diganti ke ${operator.nama_lengkap}.`
    );
  };

  const handleTabChange = (tab: string) => {
    setCurrentTab(tab);
    setIsSidebarDrawerOpen(false);
  };

  // Helper title strings
  const getTabTitle = () => {
    switch(currentTab) {
      case 'dashboard': return 'Dashboard';
      case 'pos': return 'POS Terminal';
      case 'queue': return 'Antrean Walk-in';
      case 'history': return 'Riwayat Transaksi';
      case 'customers': return 'Basis Data Pelanggan';
      case 'catalog': return 'Katalog Layanan';
      case 'appointments': return 'Jadwal Janji Temu';
      case 'users': return 'Manajemen Staf';
      case 'settings': return 'Pengaturan Sistem';
      default: return 'Noir Cut Barbershop';
    }
  };

  if (isCheckingAuth) {
    return <AppShellSkeleton />;
  }

  if (!isLoggedIn) {
    return (
      <LoginView
        onLogin={async (email, password) => {
          const result = await handleLogin(email, password);
          if (result.success) {
            setHardFailure(null);
            setSoftAlert(null);
            setCurrentTab('pos');
          }
          return result;
        }}
      />
    );
  }

  return (
    <div className="bg-background text-on-background font-sans antialiased overflow-hidden flex h-screen leading-relaxed">
      
      {/* SideNavBar Menu */}
      <Sidebar 
        currentTab={currentTab} 
        onTabChange={handleTabChange} 
        onLogout={handleLogout} 
        userRole={userRole}
        currentUser={currentUser}
        isDrawerOpen={isSidebarDrawerOpen}
        onCloseDrawer={() => setIsSidebarDrawerOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onLockScreen={handleLockScreen}
        onSwitchOperator={() => setOperatorModalMode('switch')}
      />

      {/* Main Content Workspace viewport */}
      <main className={`${isMobile ? 'pb-20' : ''} ${isSidebarCollapsed ? 'md:ml-[76px]' : 'md:ml-[260px]'} transition-[margin] duration-200 flex-1 min-w-0 flex flex-col h-screen bg-[#0F1012] relative z-0`}>
        
        {hardFailure && (
          <div className="bg-rose-700 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none z-20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-white flex-shrink-0 animate-bounce" />
              <span>
                CRITICAL SYSTEM HARD FAILURE: {hardFailure.reason || hardFailure.message || 'System corruption or queue overflow detected. Operations frozen.'}
              </span>
            </div>
            <button
              onClick={() => setHardFailure(null)}
              className="bg-white text-rose-800 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-rose-50 uppercase tracking-widest cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {softAlert && (
          <div className="bg-amber-600 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none z-20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-white flex-shrink-0" />
              <span>
                SYSTEM WARNING: {softAlert.reason || softAlert.message || 'Minor transaction mismatch or queue limit warning.'}
              </span>
            </div>
            <button
              onClick={() => setSoftAlert(null)}
              className="bg-white text-amber-800 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-amber-50 uppercase tracking-widest cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {syncEngineState?.frozen && (
          <div className="bg-rose-900 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none z-20">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-white flex-shrink-0" />
              <span>
                SYNC ENGINE FROZEN: {syncEngineState.reason || 'Sync engine has been locked due to safety anomaly check.'}
              </span>
            </div>
            {userRole === 'Owner/Manager' ? (
              <button
                onClick={async () => {
                  const { resumeSyncEngine } = await import('./utils/controlPlane');
                  try {
                    await resumeSyncEngine(currentUser);
                    setSyncEngineState(null);
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
                className="bg-white text-rose-955 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-rose-50 uppercase tracking-widest cursor-pointer"
              >
                Resume Engine
              </button>
            ) : (
              <span className="text-[10px] opacity-75 italic">Only Owner/Manager can resume</span>
            )}
          </div>
        )}

        {quarantinedCount > 0 && (
          <div className="bg-red-600 text-white font-semibold text-xs px-10 py-3 flex items-center justify-between shadow-md select-none anim-pulse z-20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-white flex-shrink-0 animate-bounce" />
              <span>⚠ PERINGATAN: Terdapat {quarantinedCount} transaksi terisolasi (Quarantine) yang gagal disinkronkan ke server. Hubungi Tim IT segera!</span>
            </div>
            <button
              onClick={() => setCurrentTab('settings')}
              className="bg-white text-red-700 px-3 py-1 rounded text-[10px] font-bold shadow hover:bg-red-50 uppercase tracking-widest cursor-pointer"
            >
              Buka Pengaturan IT
            </button>
          </div>
        )}

        {/* Floating Rounded TopNavBar */}
        <div className="px-4 sm:px-6 lg:px-8 pt-3 pb-1 flex-shrink-0 z-10 max-w-[1400px] mx-auto w-full">
          <header
            className={`bg-[#181A1F] border border-white/10 rounded-2xl flex justify-between items-center px-4 sm:px-5 h-14 w-full transition-shadow duration-200 ${
              isScrolled ? 'shadow-sm' : 'shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setIsSidebarDrawerOpen(true)}
                className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-zinc-800/80 border border-white/10 text-zinc-200 hover:text-[#D4AF37] hover:border-[#D4AF37]/40 transition-colors cursor-pointer"
                aria-label="Buka Menu Navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="text-sm font-bold text-[#D4AF37] select-none tracking-tight flex-shrink-0">Noir Cut</span>
              <div className="h-4 w-px bg-[var(--nc-border)] hidden sm:block flex-shrink-0" />
              <div className="hidden sm:flex items-center overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={currentTab}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="text-sm font-medium text-zinc-300 truncate"
                  >
                    {getTabTitle()}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
              {/* Compact Connection Status */}
              {isOnline ? (
                <div className="status-success font-medium text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 border select-none">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                  <span className="hidden sm:inline">Terhubung</span>
                  <span className="sm:hidden">Online</span>
                </div>
              ) : (
                <div className="status-error font-medium text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 border select-none">
                  <CloudOff className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{pendingSyncCount} Antrean Offline</span>
                </div>
              )}

              <div className="flex items-center gap-1 border-l border-white/10 pl-2.5 sm:pl-3">
                <button
                  type="button"
                  onClick={() => setOperatorModalMode('switch')}
                  className="min-w-[38px] min-h-[38px] px-2.5 flex md:hidden items-center justify-center gap-1.5 text-zinc-200 hover:text-[#D4AF37] transition-colors hover:bg-white/5 rounded-xl border border-white/10 cursor-pointer text-xs font-medium"
                  title="Ganti Kasir Cepat (PIN)"
                  aria-label="Ganti Kasir Cepat"
                >
                  <UserCheck className="w-4 h-4 text-[#D4AF37]" />
                  <span className="hidden sm:inline max-w-[110px] truncate">{currentUser.nama_lengkap}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLockScreen}
                  className="min-w-[38px] min-h-[38px] flex md:hidden items-center justify-center text-zinc-200 hover:text-[#D4AF37] transition-colors hover:bg-white/5 rounded-xl border border-white/10 cursor-pointer"
                  title="Kunci Layar Kasir"
                  aria-label="Kunci Layar Kasir"
                >
                  <Lock className="w-4 h-4 text-zinc-300" />
                </button>
                <button
                  onClick={toggleTheme}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center text-zinc-200 hover:text-[#D4AF37] transition-colors hover:bg-white/5 rounded-xl border border-white/10 cursor-pointer"
                  title={theme === 'dark' ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
                  aria-label="Toggle Dark atau Light Mode"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-[#D4AF37]" /> : <Moon className="w-4 h-4 text-[#B88E1A]" />}
                </button>
                <div ref={notificationsRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setIsNotificationsOpen((prev) => !prev)}
                    aria-expanded={isNotificationsOpen}
                    aria-haspopup="dialog"
                    className={`min-w-[38px] min-h-[38px] flex items-center justify-center transition-colors rounded-xl relative cursor-pointer ${
                      isNotificationsOpen
                        ? 'text-[#D4AF37] bg-white/10 border border-[#D4AF37]/40'
                        : 'text-zinc-300 hover:text-[#D4AF37] hover:bg-white/5 border border-transparent'
                    }`}
                    title="Notifikasi Sistem"
                    aria-label="Notifikasi Sistem"
                  >
                    <Bell className="w-4 h-4" />
                    {notificationsCount > 0 && (
                      <span className="absolute top-2 right-2 w-2 h-2 bg-[#D4AF37] rounded-full" />
                    )}
                  </button>

                  {isNotificationsOpen && (
                    <div
                      role="dialog"
                      aria-label="Daftar Notifikasi Sistem"
                      className="absolute right-0 top-full mt-2 w-[320px] sm:w-[360px] max-w-[calc(100vw-2rem)] bg-[#181A1F] border border-white/10 rounded-2xl shadow-sm p-3 z-40 space-y-2.5"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-white/10">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-100">Notifikasi</span>
                          {notificationsCount > 0 && (
                            <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                              {notificationsCount} baru
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {notificationsCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllNotificationsRead}
                              className="text-[11px] font-medium text-[#D4AF37] hover:underline cursor-pointer"
                            >
                              Tandai semua dibaca
                            </button>
                          )}
                          {notifications.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setNotifications([])}
                              className="text-[11px] font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer"
                            >
                              Bersihkan
                            </button>
                          )}
                        </div>
                      </div>

                      {notifications.length === 0 ? (
                        <div className="py-6 text-center text-xs text-zinc-400">
                          Belum ada notifikasi.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-0.5">
                          {notifications.map((notif) => (
                            <div
                              key={notif.id}
                              onClick={() => markNotificationRead(notif.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  markNotificationRead(notif.id);
                                }
                              }}
                              className={`rounded-xl px-3 py-2.5 border transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                                notif.read
                                  ? 'bg-[var(--nc-bg)] border-white/10 text-zinc-400'
                                  : 'bg-[#14161A] border-[#D4AF37]/30 text-zinc-100 hover:border-[#D4AF37]/50'
                              }`}
                            >
                              <div className="flex items-start gap-2 min-w-0 flex-1">
                                <span
                                  className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                                    notif.read ? 'bg-zinc-500/40' : 'bg-[#D4AF37]'
                                  }`}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className={`text-xs leading-relaxed ${notif.read ? 'font-normal' : 'font-medium'}`}>
                                    {notif.message}
                                  </p>
                                  <span className="text-[10px] text-zinc-400 tabular-nums mt-0.5 block">
                                    {notif.createdAt} {notif.read ? '· Dibaca' : '· Belum dibaca'}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeNotification(notif.id);
                                }}
                                aria-label="Hapus notifikasi ini"
                                title="Hapus notifikasi ini"
                                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors flex-shrink-0 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
        </div>

        {/* Dynamic Inner Tab Viewport Router block */}
        <div
          onScroll={(e) => setIsScrolled(e.currentTarget.scrollTop > 8)}
          className="flex-grow px-4 sm:px-6 lg:px-8 pt-3 pb-16 overflow-y-auto max-w-[1400px] mx-auto w-full"
        >
          
          {/* Compact Notification Strip */}
          {(() => {
            const latestUnread = notifications.find((n) => !n.read);
            if (!latestUnread) return null;
            return (
              <div className="mb-4 bg-[#181A1F] border border-white/10 border-l-2 border-l-[#D4AF37] rounded-xl px-4 py-2.5 flex items-center justify-between gap-4 anim-fade-in">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bell className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                  <p className="text-xs text-zinc-300 truncate">
                    {latestUnread.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => markNotificationRead(latestUnread.id)}
                  className="text-xs text-zinc-400 hover:text-zinc-200 font-medium flex-shrink-0 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            );
          })()}

          {currentTab === 'dashboard' && (
            userRole !== 'Terapis' ? (
              <Suspense fallback={<DashboardSkeleton />}>
                <DashboardView 
                  userRole={userRole}
                  syncStatus={syncStatus} 
                  queueCount={pendingSyncCount} 
                  totalSalesToday={totalSalesToday}
                  successTransactionsCount={successTransactionsCount}
                  yesterdaySales={yesterdaySales}
                  yesterdayTransactionsCount={yesterdayTransactionsCount}
                  guestRatio={guestRatio}
                  topServices={topServices}
                  activityData={activityData}
                  averageTicketSize={averageTicketSize}
                  paymentMethodSplits={paymentMethodSplits}
                  membershipTierCounts={membershipTierCounts}
                  shiftSummary={shiftSummary}
                  bookingStats={bookingStats}
                  systemDiagnostics={systemDiagnostics}
                  safeModeViewModel={safeModeViewModel}
                  isOnline={isOnline}
                  hybridRevenue={hybridRevenue}
                  capsterCommissions={capsterCommissions}
                />
              </Suspense>
            ) : (
              <div className="bg-[#181A1F] border border-white/10 rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
                <h3 className="text-base font-semibold text-zinc-100">Akses Dashboard Dibatasi</h3>
                <p className="text-sm text-zinc-300 leading-relaxed font-normal">
                  Sesuai kebijakan keamanan Row-Level Security (RLS) di database Supabase cloud, staf berstatus <strong className="font-semibold text-zinc-100">Kapster</strong> tidak diizinkan membaca data finansial atau analitik transaksi bulanan.
                </p>
                <p className="text-xs text-[#D4AF37] font-mono bg-[#D4AF37]/10 border border-[#D4AF37]/20 py-1.5 px-3 rounded-lg inline-block">
                  POLICY "get_current_user_role() = 'Owner/Manager'"
                </p>
              </div>
            )
          )}
          
          {currentTab === 'pos' && (
            userRole !== 'Terapis' ? (
              <POSTerminalView 
                treatments={treatments.filter(t => t.is_active !== false)} 
                onAddTransaction={handleNewTransaction}
                customers={customers}
                isOnline={isOnline}
                onRefreshQueues={loadQueueCounts}
                preFilledCart={posDraft}
                onClearPreFilledCart={() => setPosDraft(null)}
                discounts={discounts}
                currentUser={currentUser}
                isAuthReady={isAuthReady}
                offlineQueue={offlineQueue}
                therapists={therapists}
                userRole={userRole}
              />
            ) : (
              <div className="bg-[#181A1F] border border-white/10 rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
                <h3 className="text-base font-semibold text-zinc-100">Terminal Kasir (POS) Terkunci</h3>
                <p className="text-sm text-zinc-300 leading-relaxed font-normal">
                  Hanya staf dengan peran <strong className="font-semibold text-zinc-100">Owner/Manager</strong> atau <strong className="font-semibold text-zinc-100">Kasir/Front Desk</strong> yang diijinkan untuk mengoperasikan kasir dan memisahkan transaksi.
                </p>
                <div className="border border-white/10 rounded-lg p-3 bg-[#22252C] text-left text-xs space-y-1">
                  <span className="font-semibold text-zinc-100">Tips untuk Penguji (QA):</span>
                  <p className="font-normal text-zinc-300">Silakan ubah pilihan <strong className="font-semibold text-[#D4AF37]">"Role: Kapster"</strong> di header atas menjadi <strong className="font-semibold text-[#D4AF37]">"Kasir/Front Desk"</strong> untuk membuka akses terminal ini.</p>
                </div>
              </div>
            )
          )}
 
          {currentTab === 'queue' && (
            <Suspense fallback={<QueueSkeleton />}>
              <QueueView
                treatments={treatments}
                therapists={therapists}
                customers={customers}
                userRole={userRole}
                onGoToPOS={(item) => {
                  if (item) {
                    const matchedService = item.serviceName
                      ? treatments.find(
                          (t) => t.nama_layanan.toLowerCase() === item.serviceName!.toLowerCase()
                        )
                      : undefined;
                    const matchedTherapist = item.capsterName
                      ? therapists.find(
                          (th) => th.nama.toLowerCase() === item.capsterName!.toLowerCase()
                        )
                      : undefined;
                    setPosDraft({
                      customerId: item.customerId || '00000000-0000-0000-0000-000000000000',
                      customerName: item.customerId ? undefined : item.customerName,
                      treatmentId: matchedService?.id,
                      capsterId: matchedTherapist?.id,
                      capsterName: matchedTherapist?.nama || item.capsterName,
                    });
                    pushNotification(
                      `Antrean ${item.queueNumber} (${item.customerName}) dipindahkan ke Terminal POS.`
                    );
                  }
                  handleTabChange('pos');
                }}
              />
            </Suspense>
          )}

          {currentTab === 'history' && (
            userRole !== 'Terapis' ? (
              <Suspense fallback={<TransactionHistorySkeleton />}>
                <TransactionHistoryView
                  treatments={treatments}
                  therapists={therapists}
                  offlineQueue={offlineQueue}
                  isOnline={isOnline}
                  userRole={userRole}
                  currentUser={currentUser}
                />
              </Suspense>
            ) : (
              <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-8 text-center space-y-4 max-w-lg mx-auto">
                <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
                <h3 className="text-base font-semibold text-zinc-100">Akses Riwayat Dibatasi</h3>
                <p className="text-sm text-zinc-300 leading-relaxed font-normal">
                  Halaman riwayat transaksi hanya tersedia untuk Owner/Manager dan Kasir.
                </p>
              </div>
            )
          )}

          {currentTab === 'customers' && (
            <Suspense fallback={<CustomerDBSkeleton />}>
              <CustomerDBView 
                customers={customers} 
                onAddCustomer={handleAddCustomer} 
                onEditCustomer={handleEditCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                userRole={userRole}
              />
            </Suspense>
          )}
 
          {currentTab === 'catalog' && (
            <Suspense fallback={<ServiceCatalogSkeleton />}>
              <ServiceCatalogView 
                treatments={treatments} 
                onAddTreatment={handleAddTreatment} 
                onUpdateTreatment={handleUpdateTreatment}
                onDeleteTreatment={handleDeleteTreatment} 
                userRole={userRole}
              />
            </Suspense>
          )}
 
          {currentTab === 'appointments' && (
            <Suspense fallback={<AppointmentsSkeleton />}>
              <AppointmentsView 
                appointments={appointments} 
                customers={customers}
                treatments={treatments}
                therapistList={therapists}
                onAddAppointment={handleAddAppointment}
                onSettleAppointment={handleSettleAppointment}
                onCancelAppointment={handleCancelAppointment}
                userRole={userRole}
              />
            </Suspense>
          )}
 
          {currentTab === 'users' && (
            userRole === 'Owner/Manager' ? (
              <Suspense fallback={<UserManagementSkeleton />}>
                <UserManagementView 
                  therapists={therapists}
                  onAddTherapist={handleAddTherapist}
                  onUpdateTherapist={handleUpdateTherapist}
                  isOnline={isOnline}
                  currentUserId={currentUser.id}
                />
              </Suspense>
            ) : (
              <div className="bg-[#181A1F] border border-white/10 rounded-xl p-8 text-center space-y-4 max-w-lg mx-auto shadow-md">
                <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
                <h3 className="text-base font-semibold text-zinc-100">Akses Dibatasi</h3>
                <p className="text-sm text-zinc-300 leading-relaxed font-normal">
                  Hanya pengguna dengan peran <strong className="font-semibold text-zinc-100">Owner/Manager</strong> yang diizinkan untuk mengelola akun staff.
                </p>
              </div>
            )
          )}

          {currentTab === 'settings' && (
            <div className="space-y-6 w-full anim-fade-in" id="settings-tab">
              <div className="border-b border-white/10 pb-4">
                <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-[#D4AF37]" />
                  Pengaturan &amp; Sinkronisasi
                </h2>
                <p className="text-xs font-medium text-zinc-400 mt-1">Atur preferensi offline, pantau antrean IndexedDB lokal, dan status sinkronisasi Supabase.</p>
              </div>

              {/* Network, Role and General System state card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                
                <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
                  <h3 className="text-sm font-semibold text-zinc-100">Status Sinkronisasi Lokal</h3>
                  
                  <div className="flex justify-between items-center p-3 bg-[#22252C] rounded-xl border border-white/10">
                    <span className="text-xs font-medium text-zinc-300">Status Jaringan</span>
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${isOnline ? 'status-success' : 'status-error'}`}>
                      {isOnline ? 'Online (Langsung)' : 'Offline (Mengantre)'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 bg-[#22252C] rounded-xl border border-white/10">
                    <span className="text-xs font-medium text-zinc-300">Antrean Mutasi Terenkripsi</span>
                    <span className="text-xs font-bold tabular-nums text-[#D4AF37]">{pendingSyncCount} data</span>
                  </div>

                  {!isOnline && (
                    <button 
                      onClick={() => setIsOnline(true)}
                      className="w-full min-h-[44px] bg-[#D4AF37] text-[#0F1012] py-2.5 rounded-xl text-xs font-semibold hover:bg-[#E5C158] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Paksa Hubungkan ke Supabase (FIFO Sync)
                    </button>
                  )}
                </div>

                <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100">Kategori Keanggotaan (Loyalty Tiers)</h3>
                    <p className="text-sm text-zinc-300 leading-relaxed mt-2 font-normal">
                      Otomatisasi dijalankan di server Supabase via database trigger dari tabel <code>transactions</code> ketika berstatus <strong className="text-zinc-100">'Done'</strong>:
                    </p>
                    <ul className="text-sm mt-3 space-y-2 list-disc list-inside font-normal text-zinc-300">
                      <li><strong className="font-semibold text-zinc-100">Silver:</strong> Default tanpa minimal kriteria</li>
                      <li><strong className="font-semibold text-[#D4AF37]">Gold:</strong> Belanja &gt; Rp 2.000.000 ATAU &gt; 10 kunjungan</li>
                      <li><strong className="font-semibold text-zinc-100">Platinum:</strong> Belanja &gt; Rp 5.000.000 ATAU &gt; 25 kunjungan</li>
                    </ul>
                  </div>

                  <div className="bg-[#161B1A] border border-white/10 text-[#F2F0EB] text-xs font-mono p-2.5 rounded-lg leading-relaxed mt-2 max-h-24 overflow-y-auto">
                    -- Supabase Trigger code in triggers.sql<br />
                    CREATE TRIGGER trg_on_transaction_finished<br />
                    AFTER INSERT OR UPDATE ON transactions...
                  </div>
                </div>

              </div>

              {/* Kartu Integrasi PWA */}
              <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 flex items-center justify-center border border-[#D4AF37]/30">
                    <Download className="w-4 h-4 text-[#D4AF37]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100">Aplikasi Native Desktop &amp; Mobile (PWA)</h3>
                    <p className="text-[11px] font-medium text-zinc-400 mt-0.5">Jalankan Noir Cut POS langsung dari layar utama untuk kemudahan akses offline.</p>
                  </div>
                </div>

                {installed ? (
                  <div className="status-success border rounded-xl p-4 flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold">Aplikasi Terpasang (Standalone Mode)</h4>
                      <p className="text-xs font-normal opacity-90 mt-1 leading-relaxed">
                        Noir Cut POS saat ini berjalan sebagai aplikasi native terinstal. Anda mendapatkan performa optimal dan perlindungan sinkronisasi data offline terbaik.
                      </p>
                    </div>
                  </div>
                ) : isInstallable ? (
                  <div className="border border-[#D4AF37]/30 bg-[#D4AF37]/10 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-[#D4AF37]">Aplikasi Siap Diunduh</h4>
                      <p className="text-xs font-normal text-zinc-300 leading-relaxed max-w-lg">
                        Unduh Noir Cut POS untuk mendapatkan shortcut di desktop komputer atau handphone Anda. Nikmati transisi layar lebih cepat dan keandalan data 100% offline.
                      </p>
                    </div>
                    <button 
                      onClick={installApp}
                      className="min-h-[44px] bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] font-bold text-xs px-5 py-3 rounded-xl transition-all shadow-[0_4px_14px_rgba(212,175,55,0.25)] flex items-center gap-2 cursor-pointer flex-shrink-0 self-stretch sm:self-auto justify-center"
                    >
                      <Download className="w-4 h-4" />
                      Pasang Aplikasi
                    </button>
                  </div>
                ) : showIOSPrompt ? (
                  <div className="border border-[#D4AF37]/30 bg-[#D4AF37]/10 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#D4AF37]" />
                      <h4 className="text-xs font-bold text-[#D4AF37]">Petunjuk Instalasi untuk iOS Safari (iPhone / iPad)</h4>
                    </div>
                    <p className="text-xs font-normal text-zinc-300 leading-relaxed">
                      Browser iOS Safari tidak mendukung unduhan otomatis sekali klik. Silakan ikuti langkah manual berikut untuk memasang Noir Cut POS:
                    </p>
                    <ol className="text-xs font-normal text-zinc-300 space-y-2 pl-4 list-decimal leading-relaxed">
                      <li>
                        Ketuk tombol <strong>Bagikan (Share)</strong> <span className="bg-zinc-800 px-1.5 py-0.5 rounded border border-white/10 text-[10px] font-mono">📥</span> atau <span className="bg-zinc-800 px-1.5 py-0.5 rounded border border-white/10 text-[10px] font-mono">⎋</span> di bar bawah Safari Anda.
                      </li>
                      <li>
                        Gulir menu bagikan ke bawah, pilih opsi <strong>"Tambahkan ke Layar Utama" (Add to Home Screen)</strong> <span className="bg-zinc-800 px-1.5 py-0.5 rounded border border-white/10 text-[10px] font-mono">＋</span>.
                      </li>
                      <li>
                        Ketuk tombol <strong>"Tambah" (Add)</strong> di sudut kanan atas layar untuk mengonfirmasi.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="bg-[#22252C] border border-white/10 rounded-xl p-4 flex items-start gap-3">
                    <Info className="w-5 h-5 text-zinc-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold text-zinc-200">PWA Didukung oleh Browser Anda</h4>
                      <p className="text-xs font-normal text-zinc-400 mt-1 leading-relaxed">
                        Aplikasi PWA dapat berjalan optimal di browser modern seperti Google Chrome, Microsoft Edge, Safari, dan Opera. Pastikan Anda menggunakan salah satu browser tersebut untuk memasang Noir Cut POS sebagai aplikasi standalone.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Detailed IndexedDB Queue Inspector Dashboard (Owner/Manager only) */}
              {userRole === 'Owner/Manager' && (
                <Suspense fallback={<QueueInspectorSkeleton />}>
                  <QueueInspector userRole={userRole} />
                </Suspense>
              )}

              {/* Developer walkthrough hints */}
              <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
                <div className="flex items-center gap-1.5 text-[#D4AF37]">
                  <Info className="w-4 h-4 text-[#D4AF37]" />
                  <span className="font-semibold text-xs">Panduan Uji Coba Offline &amp; Sinkronisasi</span>
                </div>
                <div className="text-sm font-normal text-zinc-300 leading-relaxed space-y-1.5">
                  <p>1. <strong className="text-zinc-100">Uji Kasus Offline:</strong> Matikan jaringan untuk menguji mode offline.</p>
                  <p>2. <strong className="text-zinc-100">Proses POS Transaksi:</strong> Pilih menu Terminal POS, isi keranjang, lalu pilih pembayaran <strong className="text-zinc-100">Opsi B (Bukti Transfer)</strong>.</p>
                  <p>3. <strong className="text-zinc-100">Uji Kompresor Berkas:</strong> Unggah foto struk pada input berkas. Utilitas akan mengompres foto di bawah batas standar <strong className="text-zinc-100">&lt; 150KB</strong>.</p>
                  <p>4. <strong className="text-zinc-100">Selesaikan Transaksi:</strong> Selesaikan dan cetak struk. Transaksi akan masuk ke antrean lokal IndexedDB.</p>
                  <p>5. <strong className="text-zinc-100">Kembali Online:</strong> Aktifkan jaringan kembali untuk melihat sinkronisasi FIFO otomatis dan pembaruan rekap omset.</p>
                </div>
              </div>

            </div>
          )}
        </div>
      </main>

      {/* Receipts Secure Viewer Modal */}
      {isReceiptModalOpen && activeReceiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsReceiptModalOpen(false)} />
          <div className="relative bg-[#181A1F] border border-white/10 max-w-lg w-full rounded-2xl p-6 shadow-sm overflow-hidden anim-zoom-in">
            <div className="flex justify-between items-center pb-3 border-b border-white/10">
              <h3 className="text-sm font-semibold text-zinc-100">Bukti Pembayaran Terverifikasi</h3>
              <button onClick={() => setIsReceiptModalOpen(false)} className="text-zinc-400 hover:text-zinc-200 font-bold cursor-pointer">
                ✕
              </button>
            </div>
            <div className="mt-4 border border-white/10 bg-[#14161A] rounded-xl overflow-hidden max-h-[60vh] flex items-center justify-center">
              <img src={activeReceiptUrl} alt="Secure Receipt" className="object-contain w-full h-full max-h-[50vh]" referrerPolicy="no-referrer" />
            </div>
            <div className="mt-4 flex justify-between items-center text-xs text-zinc-400 font-medium">
              <span>Signed URL Aktif (Kedaluwarsa 30 Menit)</span>
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="bg-[#D4AF37] text-[#0F1012] font-semibold px-4 py-2 rounded-xl text-xs hover:bg-[#E5C158] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      {isMobile && (
        <div className="fixed bottom-0 left-0 right-0 h-16 bg-[#181A1F] border-t border-white/10 flex justify-around items-center z-40 shadow-lg px-2">
          <button 
            onClick={() => { setCurrentTab('pos'); setIsMobileMenuOpen(false); }}
            className={`flex flex-col items-center justify-center flex-1 py-1 ${currentTab === 'pos' && !isMobileMenuOpen ? 'text-[#D4AF37] font-bold' : 'text-zinc-400'}`}
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Terminal POS</span>
          </button>
          <button 
            onClick={() => { setCurrentTab('appointments'); setIsMobileMenuOpen(false); }}
            className={`flex flex-col items-center justify-center flex-1 py-1 ${currentTab === 'appointments' && !isMobileMenuOpen ? 'text-[#D4AF37] font-bold' : 'text-zinc-400'}`}
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Janji Temu</span>
          </button>
          <button 
            onClick={() => { setCurrentTab('customers'); setIsMobileMenuOpen(false); }}
            className={`flex flex-col items-center justify-center flex-1 py-1 ${currentTab === 'customers' && !isMobileMenuOpen ? 'text-[#D4AF37] font-bold' : 'text-zinc-400'}`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Pelanggan</span>
          </button>
          <button 
            onClick={() => setIsMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center flex-1 py-1 ${isMobileMenuOpen ? 'text-[#D4AF37] font-bold' : 'text-zinc-400'}`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Lainnya</span>
          </button>
        </div>
      )}

      {/* Drawer Menu Lainnya */}
      {isMobile && isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="relative bg-[#181A1F] border-t border-white/10 rounded-t-3xl p-6 shadow-2xl max-h-[70vh] overflow-y-auto space-y-5">
            <div className="flex justify-between items-center pb-2 border-b border-white/10">
              <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-wider">Noir Cut Menu</h3>
              <button onClick={() => setIsMobileMenuOpen(false)} className="text-zinc-400 hover:text-zinc-200 font-bold p-1">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {userRole === 'Owner/Manager' && (
                <button 
                  onClick={() => { setCurrentTab('dashboard'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center gap-3 p-3.5 border rounded-2xl ${currentTab === 'dashboard' ? 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37] font-bold' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#D4AF37]" />
                  <span>Dashboard</span>
                </button>
              )}
              <button 
                onClick={() => { setCurrentTab('queue'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 p-3.5 border rounded-2xl ${currentTab === 'queue' ? 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37] font-bold' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
              >
                <ListOrdered className="w-4 h-4 text-[#D4AF37]" />
                <span>Antrean Walk-in</span>
              </button>
              <button 
                onClick={() => { setCurrentTab('catalog'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 p-3.5 border rounded-2xl ${currentTab === 'catalog' ? 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37] font-bold' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
              >
                <Bookmark className="w-4 h-4 text-[#D4AF37]" />
                <span>Katalog Layanan</span>
              </button>
              {userRole === 'Owner/Manager' && (
                <button 
                  onClick={() => { setCurrentTab('users'); setIsMobileMenuOpen(false); }}
                  className={`flex items-center gap-3 p-3.5 border rounded-2xl ${currentTab === 'users' ? 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37] font-bold' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
                >
                  <Users className="w-4 h-4 text-[#D4AF37]" />
                  <span>Manajemen Staf</span>
                </button>
              )}
              <button 
                onClick={() => { setCurrentTab('settings'); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 p-3.5 border rounded-2xl ${currentTab === 'settings' ? 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37] font-bold' : 'border-white/10 text-zinc-300 hover:bg-white/5'}`}
              >
                <Settings className="w-4 h-4 text-[#D4AF37]" />
                <span>Pengaturan</span>
              </button>
            </div>

            <div className="border-t border-white/10 pt-4 flex flex-col gap-3.5">
              <div className="flex items-center gap-3 bg-[#22252C] p-3 rounded-2xl border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37] flex items-center justify-center text-[#0F1012]"><User className="w-4 h-4" /></div>
                <div>
                  <span className="text-xs font-bold text-zinc-100 block leading-tight">{currentUser.nama_lengkap}</span>
                  <span className="text-[9px] font-bold text-zinc-400 block uppercase mt-0.5">{userRole === 'Terapis' ? 'Kapster' : userRole}</span>
                </div>
              </div>
              <button 
                onClick={() => { handleLogout(); setIsMobileMenuOpen(false); }}
                className="w-full py-3 bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 font-bold rounded-2xl text-xs flex justify-center items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Keluar Sistem
              </button>
            </div>
          </div>
        </div>
      )}
      <UpdateNotificationBanner />
      <OperatorLockModal
        isOpen={operatorModalMode !== null}
        mode={operatorModalMode || 'lock'}
        currentOperatorId={currentUser.id}
        currentOperatorName={currentUser.nama_lengkap}
        currentOperatorRole={currentUser.role}
        currentOperatorUsername={currentUser.username}
        isOnline={isOnline}
        onUnlockSuccess={handleOperatorUnlockSuccess}
        onClose={() => setOperatorModalMode(null)}
        onFullLogout={handleLogout}
      />
    </div>
  );
}
