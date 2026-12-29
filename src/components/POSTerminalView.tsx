import React, { useState, useEffect, useMemo, useRef } from 'react';
import { RefreshCw, Banknote, AlertCircle, History, FileText, Ban, X, Wallet, Trash2, Plus, Coins } from 'lucide-react';
import { Treatment, CartItem, Customer, Discount, CashShift, OfflineTransaction, Therapist } from '../types';
import { safeAddToQueue, saveActiveShift, loadActiveShift, clearActiveShift, openSecureDB, updateQueuedTransactionCustomer } from '../utils/storageEngine';
import { compressImage } from '../lib/imageCompressor';
import { getFlag } from '../utils/featureFlags';
import { verifyOwnerVoidPin } from '../utils/voidPin';
import { formatRibuanInput, parseRibuanInput } from '../utils/formatCurrencyInput';
import {
  PettyCashCategory,
  PettyCashEntry,
  CapsterTipEntry,
  getTodayPettyCashList,
  addPettyCashEntry,
  deletePettyCashEntry,
  fetchTodayPettyCashFromCloud,
  syncPettyCashEntryToCloud,
  deletePettyCashEntryFromCloud,
  getTodayTipsList,
  addCapsterTipEntry,
  deleteCapsterTipEntry,
  fetchTodayTipsFromCloud,
  syncCapsterTipToCloud,
  deleteCapsterTipEntryFromCloud,
} from '../utils/barbershopOps';

// Import newly refactored subcomponents
import ProductCatalog from './pos/ProductCatalog';
import CartPanel from './pos/CartPanel';
import CustomerSelector from './pos/CustomerSelector';
import ReceiptModal from './pos/ReceiptModal';
import { POSTerminalSkeleton, Skeleton } from './Skeletons';

type PaymentMethod = 'Cash' | 'QRIS' | 'Bank Transfer';
type OfflineVerificationMode = 'sender' | 'photo';

interface POSTerminalViewProps {
  treatments: Treatment[];
  onAddTransaction: (amount: number, updatedCustomersList: Customer[], appointmentId?: string) => void;
  customers: Customer[];
  isOnline: boolean;
  onRefreshQueues: () => void;
  preFilledCart?: {
    customerId: string;
    customerName?: string;
    treatmentId?: string;
    capsterId?: string;
    capsterName?: string;
    appointmentId?: string;
  } | null;
  onClearPreFilledCart?: () => void;
  discounts: Discount[];
  currentUser?: {
    id: string;
    email: string;
    nama_lengkap: string;
  };
  isAuthReady: boolean;
  offlineQueue?: any[];
  isMobile?: boolean;
  therapists?: Therapist[];
  userRole?: string;
}

const MEANINGLESS_INPUTS = ['', '.', '-', 'test', 'xxx', 'asdf', '0', '00', 'n/a'];
function sanitizeCustomerInput(val: string): string | null {
  const trimmed = val.trim().toLowerCase();
  if (MEANINGLESS_INPUTS.includes(trimmed)) return null;
  if (trimmed.length < 2) return null;
  return val.trim();
}

export default function POSTerminalView({
  treatments,
  onAddTransaction,
  customers,
  isOnline,
  onRefreshQueues,
  preFilledCart,
  onClearPreFilledCart,
  discounts,
  currentUser,
  isAuthReady,
  offlineQueue = [],
  isMobile = false,
  therapists = [],
  userRole = 'Kasir/Front Desk',
}: POSTerminalViewProps) {
  const activeCapsters = useMemo(
    () => (therapists || []).filter((t) => t.is_active !== false),
    [therapists]
  );
  const cleanCashierId = (currentUser?.id && currentUser.id !== 'undefined' && currentUser.id !== 'null' && currentUser.id.trim() !== '')
    ? currentUser.id
    : 'd0000000-0000-0000-0000-000000000001';

  const CHECKOUT_V2_ENABLED = getFlag('CHECKOUT_V2_ENABLED');
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [checkoutCustomerMode, setCheckoutCustomerMode] = useState<'fast' | 'customer'>('fast');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState('');

  // Checkout V2 Post-Checkout Capture Modal state
  const [isCustomerCaptureOpen, setIsCustomerCaptureOpen] = useState(false);
  const [captureName, setCaptureName] = useState('');
  const [captureWA, setCaptureWA] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [capturedCustomerName, setCapturedCustomerName] = useState('Walk-in Guest');

  // --- Catalog & Cart ---
  const [searchTerm, setSearchTerm] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const backup = sessionStorage.getItem('fsrms_emergency_cart_backup');
      if (backup) {
        const parsed = JSON.parse(backup);
        if (parsed.cart && parsed.cart.length > 0) return parsed.cart;
      }
    } catch (e) { }
    return [];
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(() => {
    try {
      const backup = sessionStorage.getItem('fsrms_emergency_cart_backup');
      if (backup) {
        const parsed = JSON.parse(backup);
        if (parsed.selectedCustomerId) {
          sessionStorage.removeItem('fsrms_emergency_cart_backup');
          return parsed.selectedCustomerId;
        }
      }
    } catch (e) { }
    return '00000000-0000-0000-0000-000000000000';
  });

  useEffect(() => {
    if (cart.length > 0) {
      sessionStorage.setItem('fsrms_emergency_cart_backup', JSON.stringify({
        cart,
        selectedCustomerId
      }));
    } else {
      sessionStorage.removeItem('fsrms_emergency_cart_backup');
    }
  }, [cart, selectedCustomerId]);

  const [activeAppointmentId, setActiveAppointmentId] = useState<string | undefined>(undefined);

  // Void Flow States
  const [lastTransactionId, setLastTransactionId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);
  const [showVoidInput, setShowVoidInput] = useState(false);

  // Today's Transaction History & Reprint States
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [todayHistory, setTodayHistory] = useState<Array<{
    id: string;
    createdAt: string;
    customerName: string;
    paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
    totalAmount: number;
    discountAmount: number;
    status: string;
    isOfflineOnly?: boolean;
    items: CartItem[];
  }>>([]);
  const [reprintTx, setReprintTx] = useState<{
    id: string;
    createdAt?: string;
    customerName: string;
    paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
    subtotal: number;
    discountAmount: number;
    grandTotal: number;
    cart: CartItem[];
  } | null>(null);
  const [historyVoidTarget, setHistoryVoidTarget] = useState<{ id: string; shortId: string; customerName: string } | null>(null);
  const [historyVoidReason, setHistoryVoidReason] = useState('');
  const [historyVoidPin, setHistoryVoidPin] = useState('');
  const [historyVoidPinError, setHistoryVoidPinError] = useState('');
  const [isHistoryVoiding, setIsHistoryVoiding] = useState(false);

  // Petty Cash (Kas Keluar) & Tip Kapster Modal States
  const [isPettyCashModalOpen, setIsPettyCashModalOpen] = useState(false);
  const [opsModalTab, setOpsModalTab] = useState<'petty' | 'tips'>('petty');
  const [pettyCashList, setPettyCashList] = useState<PettyCashEntry[]>(() => getTodayPettyCashList());
  const [pettyAmount, setPettyAmount] = useState('');
  const [pettyCategory, setPettyCategory] = useState<PettyCashCategory>('Operasional');
  const [pettyNote, setPettyNote] = useState('');
  const [tipsList, setTipsList] = useState<CapsterTipEntry[]>(() => getTodayTipsList());
  const [tipCapsterName, setTipCapsterName] = useState('');
  const [tipAmountInput, setTipAmountInput] = useState('');
  const [tipNoteInput, setTipNoteInput] = useState('');

  const todayPettyCashTotal = useMemo(
    () => pettyCashList.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [pettyCashList]
  );

  const todayTipsTotal = useMemo(
    () => tipsList.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [tipsList]
  );

  const handleAddCapsterTip = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(tipAmountInput);
    if (isNaN(amt) || amt <= 0) return;

    const chosenName = tipCapsterName || activeCapsters[0]?.nama || 'Kapster';
    const createdTip = addCapsterTipEntry({
      capsterName: chosenName,
      amount: amt,
      note: tipNoteInput.trim() || undefined,
    });
    setTipsList(getTodayTipsList());
    setTipAmountInput('');
    setTipNoteInput('');
    if (createdTip && isOnline) {
      void syncCapsterTipToCloud(createdTip);
    }
  };

  const handleAddPettyCash = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(pettyAmount);
    if (isNaN(amt) || amt <= 0 || !pettyNote.trim()) return;

    const created = addPettyCashEntry({
      shiftId: activeShift?.id,
      category: pettyCategory,
      note: pettyNote.trim(),
      amount: amt,
      operatorName: activeShift?.operator_name || currentUser?.nama_lengkap || 'Kasir',
    });
    setPettyCashList(getTodayPettyCashList());
    setPettyAmount('');
    setPettyNote('');
    if (created && isOnline) {
      void syncPettyCashEntryToCloud(created);
    }
  };

  const handleDeletePettyCash = (id: string) => {
    if (userRole !== 'Owner/Manager') return;
    deletePettyCashEntry(id);
    setPettyCashList(getTodayPettyCashList());
    if (isOnline) {
      void deletePettyCashEntryFromCloud(id);
    }
  };

  const handleDeleteCapsterTip = (id: string) => {
    if (userRole !== 'Owner/Manager') return;
    deleteCapsterTipEntry(id);
    setTipsList(getTodayTipsList());
    if (isOnline) {
      void deleteCapsterTipEntryFromCloud(id);
    }
  };

  useEffect(() => {
    if (!isAuthReady || !isOnline) return;
    fetchTodayPettyCashFromCloud().then((items) => {
      setPettyCashList(items);
    });
    fetchTodayTipsFromCloud().then((tips) => {
      setTipsList(tips);
    });
  }, [isAuthReady, isOnline]);

  // --- Shift / Cash Harian ---
  const [activeShift, setActiveShift] = useState<CashShift | null>(null);
  const [isShiftLoading, setIsShiftLoading] = useState(true);

  const shiftPettyCashTotal = useMemo(
    () =>
      activeShift?.id
        ? pettyCashList
            .filter((item) => item.shiftId === activeShift.id)
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
        : 0,
    [pettyCashList, activeShift?.id]
  );

  const [startingCashInput, setStartingCashInput] = useState('');
  const [operatorNameInput, setOperatorNameInput] = useState('');
  const [actualCashInput, setActualCashInput] = useState('');
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);

  // Restore activeShift from IndexedDB
  useEffect(() => {
    const restoreShiftFromIDB = async () => {
      try {
        const restored = await loadActiveShift();
        if (restored) {
          setActiveShift(restored as CashShift);
        }
      } catch (err) {
        console.error('[ActiveShift] Failed to restore shift:', err);
      } finally {
        setIsShiftLoading(false);
      }
    };
    restoreShiftFromIDB();
  }, []);

  // Auto-fill operator name strictly from active user / PIN operator
  useEffect(() => {
    const name = currentUser?.nama_lengkap;
    if (name) {
      setOperatorNameInput(name);
    }
  }, [currentUser?.id, currentUser?.nama_lengkap]);

  // Sync Shift state (verify local shift OR restore active Open shift from Supabase for cross-browser consistency)
  const fetchCashShifts = async () => {
    if (!isOnline) return;
    try {
      const { supabase } = await import('../lib/supabaseClient');

      if (activeShift?.id) {
        const { data, error } = await supabase
          .from('cash_shifts')
          .select('*')
          .eq('id', activeShift.id)
          .maybeSingle();

        if (error) throw error;
        if (data) {
          if (data.status === 'Closed') {
            setActiveShift(null);
            await clearActiveShift();
          } else {
            setActiveShift(data as CashShift);
            await saveActiveShift(data);
          }
        }
        return;
      }

      if (!hasPendingClose) {
        const todayJakarta = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
        const startOfTodayJakarta = new Date(`${todayJakarta}T00:00:00+07:00`).toISOString();
        const { data: openShift, error: openErr } = await supabase
          .from('cash_shifts')
          .select('*')
          .eq('status', 'Open')
          .gte('start_time', startOfTodayJakarta)
          .order('start_time', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (openErr) throw openErr;
        if (openShift) {
          setActiveShift(openShift as CashShift);
          await saveActiveShift(openShift);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('shift-updated'));
          }
        }
      }
    } catch (err) {
      console.error('Failed to verify shift on server:', err);
    }
  };

  useEffect(() => {
    if (!isAuthReady) return;
    fetchCashShifts();
  }, [isAuthReady, activeShift?.id, isOnline]);

  const isOperatorNameValid = operatorNameInput.trim().length >= 3;
  const isOpenShiftReady = startingCashInput !== '' && isOperatorNameValid && !!isAuthReady;
  const shiftActionLockRef = useRef(false);
  const [isShiftSubmitting, setIsShiftSubmitting] = useState(false);

  const handleOpenShift = async () => {
    if (!isOpenShiftReady || shiftActionLockRef.current) return;
    shiftActionLockRef.current = true;
    setIsShiftSubmitting(true);
    try {
      const shiftId = crypto.randomUUID();
      const operatorName = operatorNameInput.trim();
      const startingCash = parseFloat(startingCashInput);

      const newShiftData: CashShift = {
        id: shiftId,
        cashier_id: cleanCashierId,
        operator_name: operatorName,
        starting_cash: isNaN(startingCash) ? 0 : startingCash,
        expected_cash: isNaN(startingCash) ? 0 : startingCash,
        status: 'Open',
        start_time: new Date().toISOString(),
      };

      setActiveShift(newShiftData);
      await saveActiveShift(newShiftData);

      const payload = {
        id: shiftId,
        cashier_id: cleanCashierId,
        operator_name: operatorName,
        starting_cash: newShiftData.starting_cash,
        expected_cash: newShiftData.expected_cash,
        status: 'Open',
        start_time: newShiftData.start_time
      };

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { error } = await supabase.from('cash_shifts').insert(payload);
          if (error) throw error;
        } catch (err: any) {
          console.error('Failed to open shift on server, queuing offline:', err);
          await safeAddToQueue({ type: 'CREATE_CASH_SHIFT', payload });
          onRefreshQueues();
        }
      } else {
        await safeAddToQueue({ type: 'CREATE_CASH_SHIFT', payload });
        onRefreshQueues();
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shift-updated'));
      }
    } finally {
      shiftActionLockRef.current = false;
      setIsShiftSubmitting(false);
    }
  };

  const [closeShiftSummary, setCloseShiftSummary] = useState<{
    startingCash: number;
    cashSales: number;
    pettyCash: number;
    expectedCash: number;
  } | null>(null);

  const computeShiftCashBreakdown = async (shift: CashShift | null) => {
    const startingCash = Number(shift?.starting_cash) || 0;
    const activeShiftPetty = shift?.id
      ? pettyCashList
          .filter((item) => item.shiftId === shift.id)
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
      : 0;

    if (!shift?.id) {
      return {
        startingCash,
        cashSales: 0,
        pettyCash: 0,
        expectedCash: startingCash,
      };
    }

    let onlineCashSum = 0;
    const onlineTxIds = new Set<string>();

    if (isOnline) {
      try {
        const { supabase } = await import('../lib/supabaseClient');
        const { data: shiftCashTxs, error: cashErr } = await supabase
          .from('transactions')
          .select('id, total_amount')
          .eq('shift_id', shift.id)
          .eq('status', 'Done')
          .eq('payment_method', 'Cash');

        if (!cashErr && Array.isArray(shiftCashTxs)) {
          shiftCashTxs.forEach((tx: any) => {
            onlineTxIds.add(tx.id);
            onlineCashSum += Number(tx.total_amount) || 0;
          });
        }
      } catch (err) {
        console.warn('Failed to fetch online shift cash transactions, using offline queue only:', err);
      }
    }

    const offlineCashSum = (offlineQueue || [])
      .filter((item: any) =>
        item.type === 'CREATE_TRANSACTION' &&
        !onlineTxIds.has(item.id) &&
        item.metadata?.payment_method === 'Cash' &&
        item.metadata?.shift_id === shift.id
      )
      .reduce((sum: number, item: any) => sum + (Number(item.metadata?.total_amount) || 0), 0);

    const cashSales = onlineCashSum + offlineCashSum;
    const expectedCash = startingCash + cashSales - activeShiftPetty;

    return {
      startingCash,
      cashSales,
      pettyCash: activeShiftPetty,
      expectedCash,
    };
  };

  useEffect(() => {
    if (!isCloseShiftModalOpen || !activeShift?.id) {
      setCloseShiftSummary(null);
      return;
    }
    let cancelled = false;
    computeShiftCashBreakdown(activeShift).then((summary) => {
      if (!cancelled) setCloseShiftSummary(summary);
    });
    return () => {
      cancelled = true;
    };
  }, [isCloseShiftModalOpen, activeShift?.id, shiftPettyCashTotal, offlineQueue, isOnline]);

  const handleCloseShift = async () => {
    if (!activeShift?.id || !actualCashInput || !isAuthReady || shiftActionLockRef.current) return;
    shiftActionLockRef.current = true;
    setIsShiftSubmitting(true);
    try {
      const actualCash = parseFloat(actualCashInput);
      const { expectedCash } = await computeShiftCashBreakdown(activeShift);

      const payload = {
        id: activeShift.id,
        end_time: new Date().toISOString(),
        actual_cash: isNaN(actualCash) ? 0 : actualCash,
        expected_cash: isNaN(expectedCash) ? 0 : expectedCash,
        status: 'Closed'
      };

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { error } = await supabase
            .from('cash_shifts')
            .update({
              end_time: payload.end_time,
              actual_cash: payload.actual_cash,
              expected_cash: payload.expected_cash,
              status: 'Closed'
            })
            .eq('id', payload.id);

          if (error) throw error;
        } catch (err: any) {
          console.error('Failed to close shift, queuing offline:', err);
          await safeAddToQueue({ type: 'CLOSE_CASH_SHIFT', payload });
          onRefreshQueues();
        }
      } else {
        await safeAddToQueue({ type: 'CLOSE_CASH_SHIFT', payload });
        onRefreshQueues();
      }

      await clearActiveShift();
      setActiveShift(null);
      setOperatorNameInput('');
      setActualCashInput('');
      setIsCloseShiftModalOpen(false);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shift-updated'));
      }
    } finally {
      shiftActionLockRef.current = false;
      setIsShiftSubmitting(false);
    }
  };

  // Auto-fill draft transaction from appointment or walk-in queue
  useEffect(() => {
    if (preFilledCart) {
      if (preFilledCart.treatmentId) {
        const treatment = treatments.find((t) => t.id === preFilledCart.treatmentId);
        if (treatment) {
          setCart([
            {
              treatment,
              quantity: 1,
              capster_id: preFilledCart.capsterId,
              capster_name: preFilledCart.capsterName,
            },
          ]);
        }
      }
      if (preFilledCart.customerId) {
        setSelectedCustomerId(preFilledCart.customerId);
      }
      if (preFilledCart.customerName) {
        setCheckoutCustomerMode('fast');
        setCustomerNameInput(preFilledCart.customerName);
      }
      if (preFilledCart.appointmentId) {
        setActiveAppointmentId(preFilledCart.appointmentId);
      }
      if (onClearPreFilledCart) {
        onClearPreFilledCart();
      }
    }
  }, [preFilledCart, treatments]);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [offlineVerificationMode, setOfflineVerificationMode] = useState<OfflineVerificationMode>('sender');
  const [senderName, setSenderName] = useState('');

  // Image upload compression
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressedImageMeta, setCompressedImageMeta] = useState<{
    originalSizeKB: number;
    sizeKB: number;
    base64: string;
  } | null>(null);

  const [isCheckoutSuccessOpen, setIsCheckoutSuccessOpen] = useState(false);

  const fallbackCustomer: Customer = {
    id: '00000000-0000-0000-0000-000000000000',
    name: 'Walk-in Customer/Guest',
    phone: '000000000000',
    totalVisits: 0,
    joinDate: '',
    tier: 'Silver'
  };

  const activeCustomer = useMemo(() => {
    if (CHECKOUT_V2_ENABLED) {
      if (checkoutCustomerMode === 'fast') {
        return {
          id: '00000000-0000-0000-0000-000000000000',
          name: 'Tamu/Guest',
          phone: '',
          totalVisits: 0,
          joinDate: '',
          tier: 'Silver' as const
        };
      } else {
        const sanitizedPhone = sanitizeCustomerInput(customerPhoneInput);
        const matched = sanitizedPhone ? customers.find((c) => c.phone === sanitizedPhone) : null;
        if (matched) return matched;

        const sanitizedName = sanitizeCustomerInput(customerNameInput);
        return {
          id: '00000000-0000-0000-0000-000000000000',
          name: sanitizedName || 'Tamu/Guest',
          phone: sanitizedPhone || '',
          totalVisits: 0,
          joinDate: '',
          tier: 'Silver' as const
        };
      }
    }
    return customers.find((c) => c.id === selectedCustomerId) || customers[0] || fallbackCustomer;
  }, [CHECKOUT_V2_ENABLED, checkoutCustomerMode, customerPhoneInput, customerNameInput, customers, selectedCustomerId, fallbackCustomer]);

  const requiresOfflineVerification = !isOnline && paymentMethod !== 'Cash';

  const isOfflineVerificationSatisfied = useMemo(() => {
    if (!requiresOfflineVerification) return true;
    if (offlineVerificationMode === 'sender') return senderName.trim().length > 0;
    if (offlineVerificationMode === 'photo') return compressedImageMeta !== null;
    return false;
  }, [requiresOfflineVerification, offlineVerificationMode, senderName, compressedImageMeta]);

  const hasPendingClose = useMemo(() => {
    if (!activeShift?.id || !Array.isArray(offlineQueue)) return false;
    return offlineQueue.some(
      (item) =>
        item.type === 'CLOSE_CASH_SHIFT' &&
        item.metadata?.shift_id === activeShift.id
    );
  }, [offlineQueue, activeShift?.id]);

  const hasMissingCapster = useMemo(() => {
    return activeCapsters.length > 0 && cart.some((item) => !item.capster_id);
  }, [activeCapsters.length, cart]);

  const isCheckoutDisabled = cart.length === 0 || !isOfflineVerificationSatisfied || hasPendingClose || hasMissingCapster;

  // Cart operations
  const addToCart = (treatment: Treatment) => {
    if (!treatment.availableOffline) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.treatment.id === treatment.id);
      if (existing) {
        return prev.map((item) =>
          item.treatment.id === treatment.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { treatment, quantity: 1 }];
    });
  };

  const removeFromCart = (treatmentId: string) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.treatment.id === treatmentId);
      if (existing && existing.quantity > 1) {
        return prev.map((item) =>
          item.treatment.id === treatmentId ? { ...item, quantity: item.quantity - 1 } : item
        );
      }
      return prev.filter((item) => item.treatment.id !== treatmentId);
    });
  };

  const updateCartItemCapster = (treatmentId: string, capsterId: string, capsterName: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.treatment.id === treatmentId
          ? {
              ...item,
              capster_id: capsterId || undefined,
              capster_name: capsterName || undefined,
            }
          : item
      )
    );
  };

  // Totals calculations
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.treatment.harga_jual * item.quantity, 0),
    [cart]
  );

  const activeDiscount = useMemo(() => {
    if (!activeCustomer.discount_id) return null;
    return discounts.find(d => d.id === activeCustomer.discount_id) || null;
  }, [activeCustomer, discounts]);

  const discountAmount = useMemo(() => {
    if (!activeDiscount) return 0;
    const rawDiscount = activeDiscount.tipe === 'percentage'
      ? (subtotal * activeDiscount.nilai) / 100
      : activeDiscount.nilai;
    return Math.round(rawDiscount);
  }, [subtotal, activeDiscount]);

  const grandTotal = useMemo(() => {
    const rawGrandTotal = subtotal - discountAmount;
    return Math.max(0, Math.round(rawGrandTotal));
  }, [subtotal, discountAmount]);

  const filteredTreatments = useMemo(
    () =>
      treatments.filter(
        (t) =>
          t.nama_layanan.toLowerCase().includes(searchTerm.toLowerCase()) ||
          t.kategori.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [treatments, searchTerm]
  );

  const triggerFileSelect = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    try {
      const result = await compressImage(file);
      setCompressedImageMeta({
        originalSizeKB: result.originalSizeKB,
        sizeKB: result.sizeKB,
        base64: result.base64,
      });
    } catch (err) {
      console.error('Compression failed:', err);
    } finally {
      setIsCompressing(false);
    }
  };

  const checkoutLockRef = useRef(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleCheckout = async () => {
    if (checkoutLockRef.current || isCheckoutDisabled) return;
    checkoutLockRef.current = true;
    setIsCheckingOut(true);

    try {
      const txId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const sessionId = crypto.randomUUID();

      const cartItems = cart.map((item) => ({
        service_id: item.treatment.id,
        nama_layanan: item.treatment.nama_layanan,
        harga_jual: item.treatment.harga_jual,
        quantity: item.quantity,
        capster_id: item.capster_id || undefined,
        capster_name: item.capster_name || undefined,
      }));

      const finalCustomerId = CHECKOUT_V2_ENABLED ? null : selectedCustomerId;
      const finalCustomerName = CHECKOUT_V2_ENABLED ? null : activeCustomer.name;
      const finalCustomerPhone = CHECKOUT_V2_ENABLED ? null : null;

      const tx: OfflineTransaction = {
        id: txId,
        session_id: sessionId,
        customer_id: finalCustomerId,
        customer_name: finalCustomerName,
        customer_phone: finalCustomerPhone,
        processed_by: cleanCashierId,
        shift_id: activeShift?.id || undefined,
        operator_name: activeShift?.operator_name || undefined,
        appointment_id: activeAppointmentId,
        discount_id: activeCustomer.discount_id || undefined,
        discount_amount: discountAmount,
        payment_method: paymentMethod,
        offline_sender: requiresOfflineVerification && offlineVerificationMode === 'sender' ? senderName.trim() : undefined,
        offline_media: requiresOfflineVerification && offlineVerificationMode === 'photo' && compressedImageMeta ? compressedImageMeta.base64 : undefined,
        status: 'Done',
        total_amount: grandTotal,
        created_at: nowIso,
        cart: cartItems,
        items: cartItems.map(item => ({
          service_id: item.service_id,
          price_at_sale: item.harga_jual,
          quantity: item.quantity,
          capster_id: item.capster_id,
          capster_name: item.capster_name,
        }))
      };

      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('fsrms_last_tx_debug', JSON.stringify(tx));
      }

      let updatedCusts = [...customers];

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { error: txErr } = await supabase.from('transactions').insert({
            id: tx.id,
            session_id: tx.session_id,
            customer_id: tx.customer_id,
            customer_name: tx.customer_name,
            customer_phone: tx.customer_phone,
            processed_by: tx.processed_by,
            shift_id: tx.shift_id || null,
            appointment_id: tx.appointment_id || null,
            discount_id: tx.discount_id || null,
            discount_amount: tx.discount_amount,
            payment_method: tx.payment_method,
            offline_sender: tx.offline_sender || null,
            offline_media: tx.offline_media || null,
            status: 'Draft',
            total_amount: tx.total_amount,
            created_at: tx.created_at
          });

          if (txErr) throw txErr;

          const itemsToInsert = tx.items.map(item => ({
            transaction_id: tx.id,
            service_id: item.service_id,
            price_at_sale: item.price_at_sale,
            quantity: item.quantity,
            capster_id: item.capster_id || null,
          }));

          const { error: itemsErr } = await supabase.from('transaction_items').insert(itemsToInsert);
          if (itemsErr) throw itemsErr;

          const { error: statusErr } = await supabase
            .from('transactions')
            .update({ status: 'Done' })
            .eq('id', tx.id);
          if (statusErr) throw statusErr;

          if (tx.appointment_id) {
            const payload = { status: 'Done' };
            await supabase.from('appointments').update(payload).eq('id', tx.appointment_id);
          }

          if (finalCustomerId) {
            updatedCusts = updatedCusts.map((c) => {
              if (c.id === finalCustomerId) {
                const visits = c.totalVisits + 1;
                const currentOmset = (c.totalOmset || 0) + grandTotal;
                let nextTier: 'Silver' | 'Gold' | 'Platinum' = 'Silver';
                if (currentOmset >= 5000000 && visits >= 25) nextTier = 'Platinum';
                else if (currentOmset >= 2000000 && visits >= 10) nextTier = 'Gold';
                else nextTier = 'Silver';
                return { ...c, totalVisits: visits, totalOmset: currentOmset, tier: nextTier };
              }
              return c;
            });
          }

          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('global-sync-complete'));
          }

        } catch (err) {
          console.error('Online checkout failed, queuing offline:', err);
          await safeAddToQueue({ type: 'CREATE_TRANSACTION', payload: tx });
          onRefreshQueues();
        }
      } else {
        await safeAddToQueue({ type: 'CREATE_TRANSACTION', payload: tx });
        onRefreshQueues();
      }

      onAddTransaction(grandTotal, updatedCusts, activeAppointmentId);
      setLastTransactionId(tx.id);
      if (CHECKOUT_V2_ENABLED) {
        setCapturedCustomerName('Walk-in Guest');
        setCaptureName('');
        setCaptureWA('');
        setCaptureError('');
        setIsCustomerCaptureOpen(true);
      } else {
        setIsCheckoutSuccessOpen(true);
      }
    } finally {
      checkoutLockRef.current = false;
      setIsCheckingOut(false);
    }
  };

  const handleSkipCapture = () => {
    setIsCustomerCaptureOpen(false);
    setIsCheckoutSuccessOpen(true);
  };

  const handleSaveCapture = async () => {
    setCaptureError('');
    const sanitizedName = sanitizeCustomerInput(captureName);
    const sanitizedWA = sanitizeCustomerInput(captureWA);
    const nameVal = sanitizedName || '';
    const waVal = sanitizedWA ? sanitizedWA.trim().replace(/\D/g, '') : '';

    if (!nameVal && !waVal) {
      handleSkipCapture();
      return;
    }

    if (sanitizedWA && !/^08\d{8,12}$/.test(waVal)) {
      setCaptureError('Format WhatsApp tidak valid (Gunakan format 08xxxxxxxxxx, 10-14 digit).');
      return;
    }

    try {
      let finalCustId: string | null = null;
      let finalCustName: string = '';
      let finalCustPhone: string | null = null;

      if (waVal) {
        const matched = customers.find((c) => c.phone.replace(/\D/g, '') === waVal);
        if (matched) {
          finalCustId = matched.id;
          finalCustName = matched.name;
          finalCustPhone = matched.phone;
        }
      }

      if (!finalCustId) {
        finalCustId = crypto.randomUUID();
        finalCustPhone = waVal || null;
        finalCustName = nameVal || 'WhatsApp Customer';
        const isPartial = !waVal;

        const newCustomer: Customer = {
          id: finalCustId,
          name: finalCustName,
          phone: finalCustPhone || '',
          totalVisits: 1,
          totalOmset: grandTotal,
          tier: 'Silver' as const,
          customer_type: isPartial ? 'PARTIAL' : 'STANDARD'
        };

        const db = await openSecureDB();
        const cacheTx = db.transaction('LOCAL_CUSTOMER_CACHE', 'readwrite');
        await cacheTx.objectStore('LOCAL_CUSTOMER_CACHE').put(newCustomer);
        await cacheTx.done;

        await safeAddToQueue({ type: 'CREATE_CUSTOMER', payload: newCustomer });
        window.dispatchEvent(new CustomEvent('customer-created'));
      }

      if (lastTransactionId) {
        await updateQueuedTransactionCustomer(lastTransactionId, finalCustId, finalCustName, finalCustPhone);

        if (typeof sessionStorage !== 'undefined') {
          const debugTxStr = sessionStorage.getItem('fsrms_last_tx_debug');
          if (debugTxStr) {
            const debugTx = JSON.parse(debugTxStr);
            if (debugTx.id === lastTransactionId) {
              debugTx.customer_id = finalCustId;
              debugTx.customer_name = finalCustName;
              debugTx.customer_phone = finalCustPhone;
              sessionStorage.setItem('fsrms_last_tx_debug', JSON.stringify(debugTx));
            }
          }
        }

        if (isOnline) {
          const { supabase } = await import('../lib/supabaseClient');
          await supabase
            .from('transactions')
            .update({
              customer_id: finalCustId,
              customer_name: finalCustName,
              customer_phone: finalCustPhone
            })
            .eq('id', lastTransactionId);
        }
      }

      setCapturedCustomerName(finalCustName);
      setIsCustomerCaptureOpen(false);
      setIsCheckoutSuccessOpen(true);

      if (isOnline) {
        window.dispatchEvent(new CustomEvent('global-sync-complete'));
      }
    } catch (err: any) {
      setCaptureError(err.message || 'Terjadi kesalahan saat menyimpan data pelanggan.');
    }
  };

  const handleCloseReceipt = () => {
    setIsCheckoutSuccessOpen(false);
    if (reprintTx) {
      setReprintTx(null);
      setVoidReason('');
      setShowVoidInput(false);
      return;
    }
    setCart([]);
    setSenderName('');
    setCompressedImageMeta(null);
    setActiveAppointmentId(undefined);
    setLastTransactionId(null);
    setVoidReason('');
    setShowVoidInput(false);
  };

  const loadTodayHistory = async () => {
    setIsHistoryLoading(true);
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const parts = formatter.formatToParts(new Date());
      const m = parts.find((p) => p.type === 'month')!.value;
      const d = parts.find((p) => p.type === 'day')!.value;
      const y = parts.find((p) => p.type === 'year')!.value;
      const startOfDayIso = `${y}-${m}-${d}T00:00:00+07:00`;
      const startOfDayMs = new Date(startOfDayIso).getTime();

      const treatmentMap = new Map(treatments.map((t) => [t.id, t]));
      const therapistMap = new Map(therapists.map((t) => [t.id, t.nama]));
      const onlineIds = new Set<string>();
      const combined: typeof todayHistory = [];

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { data: onlineTxs, error } = await supabase
            .from('transactions')
            .select(`
              id,
              total_amount,
              discount_amount,
              payment_method,
              status,
              customer_name,
              created_at,
              transaction_items (
                service_id,
                price_at_sale
              )
            `)
            .gte('created_at', startOfDayIso)
            .order('created_at', { ascending: false });

          if (!error && Array.isArray(onlineTxs)) {
            // Optional capster_id enrichment
            const capsterByTx = new Map<string, Array<{ capster_id?: string | null }>>();
            if (onlineTxs.length > 0) {
              try {
                const { data: capItems, error: capErr } = await supabase
                  .from('transaction_items')
                  .select('transaction_id, capster_id')
                  .in('transaction_id', onlineTxs.map((t: any) => t.id));
                if (!capErr && Array.isArray(capItems)) {
                  capItems.forEach((ci: any) => {
                    const list = capsterByTx.get(ci.transaction_id) || [];
                    list.push(ci);
                    capsterByTx.set(ci.transaction_id, list);
                  });
                }
              } catch {
                // Ignore safely if capster_id not yet migrated
              }
            }

            onlineTxs.forEach((tx: any) => {
              onlineIds.add(tx.id);
              const capList = capsterByTx.get(tx.id) || [];
              const mappedItems: CartItem[] = (tx.transaction_items || []).map((ti: any, idx: number) => {
                const foundTreatment = treatmentMap.get(ti.service_id);
                const capId = capList[idx]?.capster_id || undefined;
                return {
                  treatment: foundTreatment || {
                    id: ti.service_id,
                    nama_layanan: 'Layanan',
                    harga_jual: Number(ti.price_at_sale) || 0,
                    kategori: 'Barbershop',
                    description: '',
                    availableOffline: true,
                    is_active: true,
                  },
                  quantity: 1,
                  capster_id: capId,
                  capster_name: capId ? therapistMap.get(capId) : undefined,
                };
              });

              combined.push({
                id: tx.id,
                createdAt: tx.created_at,
                customerName: tx.customer_name || 'Walk-in Guest',
                paymentMethod: tx.payment_method || 'Cash',
                totalAmount: Number(tx.total_amount) || 0,
                discountAmount: Number(tx.discount_amount) || 0,
                status: tx.status || 'Done',
                items: mappedItems,
              });
            });
          }
        } catch (err) {
          console.warn('Failed to fetch today history from Supabase:', err);
        }
      }

      // Include offline queued transactions from today
      if (Array.isArray(offlineQueue)) {
        offlineQueue.forEach((qItem: any) => {
          if (qItem.type !== 'CREATE_TRANSACTION' || onlineIds.has(qItem.id)) return;
          const qTime = qItem.created_at ? new Date(qItem.created_at).getTime() : Date.now();
          if (qTime < startOfDayMs) return;

          const mappedItems: CartItem[] = (qItem.metadata?.cart_items || []).map((ci: any) => {
            const foundTreatment = treatmentMap.get(ci.service_id);
            return {
              treatment: foundTreatment || {
                id: ci.service_id,
                nama_layanan: 'Layanan',
                harga_jual: Number(ci.price_at_sale) || 0,
                kategori: 'Barbershop',
                description: '',
                availableOffline: true,
                is_active: true,
              },
              quantity: Number(ci.quantity) || 1,
              capster_id: ci.capster_id || undefined,
              capster_name: ci.capster_name || (ci.capster_id ? therapistMap.get(ci.capster_id) : undefined),
            };
          });

          combined.push({
            id: qItem.id,
            createdAt: qItem.created_at || new Date().toISOString(),
            customerName: 'Pelanggan (Offline)',
            paymentMethod: qItem.metadata?.payment_method || 'Cash',
            totalAmount: Number(qItem.metadata?.total_amount) || 0,
            discountAmount: 0,
            status: 'Antrean Offline',
            isOfflineOnly: true,
            items: mappedItems,
          });
        });
      }

      combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTodayHistory(combined);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const handleOpenTodayHistory = () => {
    setIsHistoryModalOpen(true);
    loadTodayHistory();
  };

  const handleConfirmHistoryVoid = async () => {
    if (!historyVoidTarget || !historyVoidReason.trim()) return;
    if (!verifyOwnerVoidPin(historyVoidPin)) {
      setHistoryVoidPinError('PIN Owner salah. Void dibatalkan.');
      return;
    }

    setIsHistoryVoiding(true);
    try {
      if (isOnline) {
        const { supabase } = await import('../lib/supabaseClient');
        const { error } = await supabase
          .from('transactions')
          .update({
            status: 'Voided',
            voided_by: currentUser?.id || 'd0000000-0000-0000-0000-000000000001',
            voided_at: new Date().toISOString(),
            void_reason: historyVoidReason.trim(),
          })
          .eq('id', historyVoidTarget.id);

        if (error) throw error;
        setHistoryVoidTarget(null);
        setHistoryVoidReason('');
        setHistoryVoidPin('');
        setHistoryVoidPinError('');
        await loadTodayHistory();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('global-sync-complete'));
        }
      } else {
        setHistoryVoidPinError('Anda sedang offline. Void hanya dapat dilakukan saat online.');
      }
    } catch (err) {
      console.error('Failed to void transaction from history:', err);
      setHistoryVoidPinError('Gagal melakukan void transaksi.');
    } finally {
      setIsHistoryVoiding(false);
    }
  };

  const handleVoidTransaction = async () => {
    const targetId = reprintTx?.id || lastTransactionId;
    if (!targetId || !voidReason.trim()) return;
    setIsVoiding(true);
    try {
      if (isOnline) {
        const { supabase } = await import('../lib/supabaseClient');
        const { error } = await supabase.from('transactions').update({
          status: 'Voided',
          voided_by: currentUser?.id || 'd0000000-0000-0000-0000-000000000001',
          voided_at: new Date().toISOString(),
          void_reason: voidReason
        }).eq('id', targetId);

        if (error) throw error;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('global-sync-complete'));
        }
        alert('Transaksi berhasil di-void.');
      } else {
        alert('Anda sedang offline. Void hanya dapat dilakukan secara online.');
      }
    } catch (err) {
      console.error('Failed to void transaction:', err);
      alert('Gagal melakukan void transaksi.');
    } finally {
      setIsVoiding(false);
      handleCloseReceipt();
    }
  };

  // Loading state
  if (isShiftLoading) {
    return <POSTerminalSkeleton />;
  }

  // Shift Gatekeeper
  if (!activeShift || hasPendingClose) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 h-full max-w-[1280px] mx-auto w-full font-sans bg-[#0F1012]">
        <div className="max-w-md w-full bg-[#181A1F] p-7 rounded-2xl shadow-sm border border-white/10 text-center space-y-5">
          <div className="w-14 h-14 bg-[#D4AF37] rounded-2xl flex items-center justify-center mx-auto text-[#0F1012] mb-1">
            <Banknote className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-100">Buka Shift Kasir</h2>
            <p className="text-xs text-zinc-300 font-medium leading-relaxed mt-1.5">
              Deklarasikan identitas kasir bertugas dan saldo kas awal laci sebelum melayani transaksi penjualan.
            </p>
          </div>

          {/* Cashier Name (Read-only from active account / PIN operator) */}
          <div className="space-y-1.5 text-left">
            <label htmlFor="operator-name-input" className="text-xs font-medium text-zinc-300 block">
              Nama Lengkap Kasir/Operator
            </label>
            <input
              type="text"
              id="operator-name-input"
              value={operatorNameInput}
              readOnly
              className="w-full bg-[#0F1012] border border-white/10 rounded-xl py-3 px-4 text-xs font-semibold text-zinc-100 cursor-not-allowed opacity-85 focus:outline-none"
            />
            <p className="text-[11px] text-zinc-400">
              Otomatis sesuai akun atau operator PIN yang sedang aktif.
            </p>
          </div>

          {/* Saldo Awal Kas Input */}
          <div className="space-y-1.5 text-left">
            <label htmlFor="starting-cash-input" className="text-xs font-medium text-zinc-300 block">
              Saldo Awal Kas Laci <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#D4AF37]">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                id="starting-cash-input"
                value={formatRibuanInput(startingCashInput)}
                onChange={(e) => setStartingCashInput(parseRibuanInput(e.target.value))}
                placeholder="0"
                className="w-full bg-[#22252C] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold tabular-nums text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[rgba(212,175,55,0.18)] transition-colors"
              />
            </div>
          </div>

          <button
            onClick={handleOpenShift}
            disabled={!isOpenShiftReady || isShiftSubmitting}
            id="open-shift-btn"
            className="w-full min-h-[46px] bg-[#D4AF37] text-[#0F1012] font-semibold text-xs py-3 rounded-xl hover:bg-[#E5C158] active:scale-[0.99] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isShiftSubmitting ? 'Membuka Shift...' : 'Buka Shift & Jualan'}
          </button>

          {!isOpenShiftReady && (
            <div className="p-2.5 rounded-xl border status-warning text-xs font-medium flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>
                {!isOperatorNameValid
                  ? 'Lengkapi nama operator kasir terlebih dahulu.'
                  : 'Isi modal awal laci terlebih dahulu (contoh: 0 atau 200000).'}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row gap-4 lg:gap-6 h-full min-h-0 max-w-[1400px] mx-auto w-full bg-[#0F1012] font-sans relative" id="pos-terminal-view">
      
      {/* Print stylesheet */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @media print {
          body * {
            visibility: hidden !important;
            background: none !important;
            box-shadow: none !important;
          }
          #thermal-receipt-area,
          #thermal-receipt-area * {
            visibility: visible !important;
          }
          #thermal-receipt-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 2mm !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            font-family: Georgia, serif !important;
          }
          #thermal-receipt-area * {
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          #thermal-receipt-area .font-mono,
          #thermal-receipt-area .font-mono * {
            font-family: 'Courier New', Courier, monospace !important;
          }
        }
      `}} />

      {/* Hidden File Upload Capturer */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        capture="environment"
        className="hidden"
      />

      {/* LEFT COLUMN: Product / Service Catalog */}
      <div className="flex-1 min-w-0 min-h-0 overflow-y-auto">
        <ProductCatalog
          filteredTreatments={filteredTreatments}
          cart={cart}
          addToCart={addToCart}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onOpenCloseShift={() => setIsCloseShiftModalOpen(true)}
          onOpenTodayHistory={handleOpenTodayHistory}
          onOpenPettyCash={() => {
            setPettyCashList(getTodayPettyCashList());
            setTipsList(getTodayTipsList());
            if (!tipCapsterName && activeCapsters[0]?.nama) {
              setTipCapsterName(activeCapsters[0].nama);
            }
            setIsPettyCashModalOpen(true);
          }}
        />
      </div>

      {/* RIGHT COLUMN: Cart Panel (Statis di tablet/desktop >= 768px, Bottom Sheet di mobile < 768px) */}
      <div className="hidden md:flex md:w-[320px] lg:w-[380px] flex-shrink-0 flex-col min-h-0 h-full">
        <CartPanel
          cart={cart}
          addToCart={addToCart}
          removeFromCart={removeFromCart}
          subtotal={subtotal}
          discountAmount={discountAmount}
          activeDiscount={activeDiscount}
          grandTotal={grandTotal}
          activeCustomer={activeCustomer}
          selectedCustomerId={selectedCustomerId}
          setSelectedCustomerId={setSelectedCustomerId}
          customers={customers}
          CHECKOUT_V2_ENABLED={CHECKOUT_V2_ENABLED}
          isCheckoutDisabled={isCheckoutDisabled}
          isCheckingOut={isCheckingOut}
          hasPendingClose={hasPendingClose}
          hasMissingCapster={hasMissingCapster}
          requiresOfflineVerification={requiresOfflineVerification}
          offlineVerificationMode={offlineVerificationMode}
          setOfflineVerificationMode={setOfflineVerificationMode}
          senderName={senderName}
          setSenderName={setSenderName}
          compressedImageMeta={compressedImageMeta}
          isCompressing={isCompressing}
          triggerFileSelect={triggerFileSelect}
          handleCheckout={handleCheckout}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          isOnline={isOnline}
          therapists={activeCapsters}
          updateCartItemCapster={updateCartItemCapster}
        />
      </div>

      {isMobileCartOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="absolute inset-0" onClick={() => setIsMobileCartOpen(false)} />
          <div className="relative bg-[#181A1F] border-t border-white/10 rounded-t-2xl shadow-sm flex flex-col h-[85vh] z-50">
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center flex-shrink-0 bg-[#14161A] rounded-t-2xl">
              <div>
                <h3 className="text-sm font-bold text-zinc-100">Keranjang Belanja</h3>
                <span className="text-[11px] text-zinc-400">Total: {cart.length} item layanan</span>
              </div>
              <button 
                onClick={() => setIsMobileCartOpen(false)} 
                className="text-zinc-300 hover:text-[#D4AF37] font-bold p-1 bg-[#22252C] border border-white/10 rounded-full w-9 h-9 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pb-20">
              <CartPanel
                cart={cart}
                addToCart={addToCart}
                removeFromCart={removeFromCart}
                subtotal={subtotal}
                discountAmount={discountAmount}
                activeDiscount={activeDiscount}
                grandTotal={grandTotal}
                activeCustomer={activeCustomer}
                selectedCustomerId={selectedCustomerId}
                setSelectedCustomerId={setSelectedCustomerId}
                customers={customers}
                CHECKOUT_V2_ENABLED={CHECKOUT_V2_ENABLED}
                isCheckoutDisabled={isCheckoutDisabled}
                isCheckingOut={isCheckingOut}
                hasPendingClose={hasPendingClose}
                hasMissingCapster={hasMissingCapster}
                requiresOfflineVerification={requiresOfflineVerification}
                offlineVerificationMode={offlineVerificationMode}
                setOfflineVerificationMode={setOfflineVerificationMode}
                senderName={senderName}
                setSenderName={setSenderName}
                compressedImageMeta={compressedImageMeta}
                isCompressing={isCompressing}
                triggerFileSelect={triggerFileSelect}
                handleCheckout={async () => {
                  await handleCheckout();
                  setIsMobileCartOpen(false);
                }}
                paymentMethod={paymentMethod}
                setPaymentMethod={setPaymentMethod}
                isOnline={isOnline}
                therapists={activeCapsters}
                updateCartItemCapster={updateCartItemCapster}
              />
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button (FAB) Keranjang di Mobile / Tablet Kecil */}
      {cart.length > 0 && !isMobileCartOpen && (
        <button 
          onClick={() => setIsMobileCartOpen(true)}
          className="md:hidden fixed bottom-20 right-5 z-40 min-h-[48px] bg-[#D4AF37] text-[#0F1012] font-bold py-3 px-5 rounded-full flex items-center gap-2 shadow-sm hover:bg-[#E5C158] active:scale-95 transition-colors text-xs cursor-pointer"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0F1012] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0F1012]"></span>
          </span>
          <span>Tinjau Keranjang ({cart.length})</span>
          <span className="tabular-nums bg-black/15 px-2 py-0.5 rounded-md">Rp {Math.round(grandTotal / 1000)} rb</span>
        </button>
      )}

      {/* Receipt success & thermal printer preview Modal */}
      <ReceiptModal
        isOpen={isCheckoutSuccessOpen || Boolean(reprintTx)}
        onClose={handleCloseReceipt}
        activeShift={activeShift}
        capturedCustomerName={reprintTx ? reprintTx.customerName : capturedCustomerName}
        activeCustomer={
          reprintTx
            ? { ...activeCustomer, name: reprintTx.customerName }
            : activeCustomer
        }
        CHECKOUT_V2_ENABLED={reprintTx ? true : CHECKOUT_V2_ENABLED}
        paymentMethod={reprintTx ? reprintTx.paymentMethod : paymentMethod}
        isOnline={isOnline}
        offlineVerificationMode={offlineVerificationMode}
        senderName={senderName}
        cart={reprintTx ? reprintTx.cart : cart}
        subtotal={reprintTx ? reprintTx.subtotal : subtotal}
        discountAmount={reprintTx ? reprintTx.discountAmount : discountAmount}
        activeDiscount={reprintTx ? null : activeDiscount}
        grandTotal={reprintTx ? reprintTx.grandTotal : grandTotal}
        showVoidInput={showVoidInput}
        setShowVoidInput={setShowVoidInput}
        voidReason={voidReason}
        setVoidReason={setVoidReason}
        handleVoidTransaction={handleVoidTransaction}
        isVoiding={isVoiding}
        transactionId={reprintTx ? reprintTx.id : lastTransactionId}
        defaultWhatsApp={reprintTx ? '' : (CHECKOUT_V2_ENABLED ? captureWA : '')}
        isReprint={Boolean(reprintTx)}
        transactionDate={reprintTx ? reprintTx.createdAt : null}
        allowVoid={!reprintTx}
      />

      {/* Riwayat Transaksi Hari Ini Modal */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsHistoryModalOpen(false)} />
          <div className="relative bg-[#181A1F] text-zinc-100 max-w-2xl w-full rounded-2xl p-6 shadow-sm border border-white/10 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-[#D4AF37]" />
                <div>
                  <h3 className="text-base font-bold text-zinc-100">Riwayat Transaksi Hari Ini</h3>
                  <p className="text-[11px] text-zinc-400">Cetak ulang struk atau lakukan Void (wajib PIN Owner).</p>
                </div>
              </div>
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#22252C] border border-white/10 text-zinc-300 hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {isHistoryLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="bg-[#14161A] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex gap-2">
                          <Skeleton className="w-16 h-4" />
                          <Skeleton className="w-12 h-4" />
                          <Skeleton className="w-28 h-4" />
                        </div>
                        <Skeleton className="w-2/3 h-3" />
                        <Skeleton className="w-24 h-3.5" />
                      </div>
                      <div className="flex gap-2">
                        <Skeleton className="w-16 h-10 rounded-xl" />
                        <Skeleton className="w-16 h-10 rounded-xl" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : todayHistory.length === 0 ? (
                <div className="py-12 text-center bg-[#14161A] border border-dashed border-white/10 rounded-2xl">
                  <p className="text-xs font-bold text-zinc-300">Belum ada transaksi hari ini</p>
                </div>
              ) : (
                todayHistory.map((tx) => {
                  const timeStr = new Date(tx.createdAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const shortId = `#${tx.id.slice(0, 8).toUpperCase()}`;
                  const isVoided = tx.status === 'Voided';

                  return (
                    <div
                      key={tx.id}
                      className="bg-[#14161A] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold tabular-nums text-[#D4AF37]">{shortId}</span>
                          <span className="text-xs tabular-nums text-zinc-400">{timeStr}</span>
                          <span className="text-xs font-bold text-zinc-100 truncate">{tx.customerName}</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                              isVoided
                                ? 'status-error'
                                : tx.isOfflineOnly
                                ? 'status-warning'
                                : 'status-success'
                            }`}
                          >
                            {isVoided ? 'Void' : tx.isOfflineOnly ? 'Antrean Offline' : 'Lunas'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {tx.items.length > 0
                            ? tx.items
                                .map(
                                  (it) =>
                                    `${it.treatment.nama_layanan}${it.capster_name ? ` (${it.capster_name})` : ''}`
                                )
                                .join(', ')
                            : 'Detail layanan'}
                        </p>
                        <p className="text-xs font-bold tabular-nums text-zinc-100">
                          Rp {tx.totalAmount.toLocaleString('id-ID')} · <span className="text-zinc-400 font-semibold">{tx.paymentMethod}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => {
                            const computedSubtotal = tx.items.reduce(
                              (sum, it) => sum + it.treatment.harga_jual * it.quantity,
                              0
                            );
                            setReprintTx({
                              id: tx.id,
                              createdAt: tx.createdAt,
                              customerName: tx.customerName,
                              paymentMethod: tx.paymentMethod,
                              subtotal: computedSubtotal > 0 ? computedSubtotal : tx.totalAmount + tx.discountAmount,
                              discountAmount: tx.discountAmount,
                              grandTotal: tx.totalAmount,
                              cart: tx.items,
                            });
                            setIsHistoryModalOpen(false);
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-100 hover:border-[#D4AF37] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#D4AF37]" />
                          Struk
                        </button>

                        {!isVoided && !tx.isOfflineOnly && (
                          <button
                            onClick={() => {
                              setHistoryVoidTarget({
                                id: tx.id,
                                shortId,
                                customerName: tx.customerName,
                              });
                              setHistoryVoidReason('');
                              setHistoryVoidPin('');
                              setHistoryVoidPinError('');
                            }}
                            className="min-h-[44px] px-3 py-2 rounded-xl status-error border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Void
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Owner PIN Void Confirmation Modal (from History) */}
      {historyVoidTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setHistoryVoidTarget(null)} />
          <div className="relative bg-[#181A1F] text-zinc-100 max-w-sm w-full rounded-2xl p-6 shadow-sm border border-white/10 space-y-4">
            <div>
              <h3 className="text-base font-bold text-red-400 flex items-center gap-2">
                <Ban className="w-5 h-5" />
                Void Transaksi {historyVoidTarget.shortId}
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Pelanggan: <strong className="text-zinc-200">{historyVoidTarget.customerName}</strong>. Masukkan alasan dan PIN Owner untuk melanjutkan.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300 block">
                  Alasan Void *
                </label>
                <input
                  type="text"
                  value={historyVoidReason}
                  onChange={(e) => setHistoryVoidReason(e.target.value)}
                  placeholder="Contoh: Salah input item / Batal..."
                  className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300 block">
                  PIN Owner * (Default: 123456)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={historyVoidPin}
                  onChange={(e) => {
                    setHistoryVoidPin(e.target.value);
                    if (historyVoidPinError) setHistoryVoidPinError('');
                  }}
                  placeholder="Masukkan PIN Owner..."
                  className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {historyVoidPinError && (
                <p className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {historyVoidPinError}
                </p>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                onClick={() => setHistoryVoidTarget(null)}
                className="flex-1 min-h-[44px] bg-[#22252C] border border-white/10 text-zinc-200 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmHistoryVoid}
                disabled={isHistoryVoiding || !historyVoidReason.trim() || !historyVoidPin.trim()}
                className="flex-1 min-h-[44px] bg-red-600 hover:bg-red-500 text-white font-semibold text-xs rounded-xl cursor-pointer disabled:opacity-50"
              >
                {isHistoryVoiding ? 'Memproses...' : 'Konfirmasi Void'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Post-Checkout Capture link (V2) */}
      <CustomerSelector
        isOpen={isCustomerCaptureOpen}
        onClose={handleSkipCapture}
        captureName={captureName}
        setCaptureName={setCaptureName}
        captureWA={captureWA}
        setCaptureWA={setCaptureWA}
        captureError={captureError}
        handleSkipCapture={handleSkipCapture}
        handleSaveCapture={handleSaveCapture}
      />

      {/* Close Shift Confirmation overlay */}
      {isCloseShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setIsCloseShiftModalOpen(false)} />
          <div className="relative bg-[#181A1F] text-zinc-100 max-w-sm w-full rounded-2xl p-6 shadow-sm border border-white/10 anim-zoom-in">
            <h3 className="text-base font-bold text-zinc-100 mb-2 flex items-center gap-2">
              <Banknote className="w-5 h-5 text-[#D4AF37]" />
              Tutup Shift Harian
            </h3>
            <p className="text-xs text-zinc-300 font-medium mb-5">
              Masukkan jumlah uang tunai fisik riil di dalam laci kasir saat ini untuk mengakhiri sesi.
            </p>

            <div className="space-y-1.5 text-left mb-4">
              <label className="text-xs font-medium text-zinc-300 block">Saldo Fisik Kas Riil</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#D4AF37]">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatRibuanInput(actualCashInput)}
                  onChange={(e) => setActualCashInput(parseRibuanInput(e.target.value))}
                  placeholder="0"
                  className="w-full bg-[#22252C] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs tabular-nums font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#D4AF37] transition-colors"
                />
              </div>
            </div>

            <div className="mb-5 p-3.5 rounded-xl bg-[#22252C] border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Modal Awal:</span>
                <span className="tabular-nums font-semibold text-zinc-200">
                  Rp {(closeShiftSummary?.startingCash ?? (Number(activeShift?.starting_cash) || 0)).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Penjualan Tunai:</span>
                <span className="tabular-nums font-semibold text-zinc-200">
                  + Rp {(closeShiftSummary?.cashSales ?? 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Total Kas Keluar Shift Ini:</span>
                <span className="tabular-nums font-semibold text-rose-400">
                  - Rp {(closeShiftSummary?.pettyCash ?? shiftPettyCashTotal).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="border-t border-white/10 pt-2 flex items-center justify-between">
                <span className="text-zinc-200 font-semibold">Kas yang Diharapkan:</span>
                <span className="tabular-nums font-bold text-[#D4AF37] text-sm">
                  Rp {(closeShiftSummary?.expectedCash ?? ((Number(activeShift?.starting_cash) || 0) - shiftPettyCashTotal)).toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <div className="flex gap-3 font-sans">
              <button
                onClick={() => setIsCloseShiftModalOpen(false)}
                className="flex-1 min-h-[44px] bg-[#22252C] border border-white/10 text-zinc-200 font-semibold text-xs py-2.5 rounded-xl hover:bg-[#2C303A] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleCloseShift}
                disabled={!actualCashInput || isShiftSubmitting}
                className="flex-1 min-h-[44px] bg-red-600 text-white font-semibold text-xs py-2.5 rounded-xl hover:bg-red-500 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isShiftSubmitting ? 'Menutup...' : 'Tutup Shift'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Kas Keluar & Tip Kapster Modal */}
      {isPettyCashModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsPettyCashModalOpen(false)} />
          <div className="relative bg-[#181A1F] text-zinc-100 max-w-lg w-full rounded-2xl p-6 shadow-sm border border-white/10 max-h-[88vh] flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                {opsModalTab === 'petty' ? (
                  <Wallet className="w-5 h-5 text-[#D4AF37]" />
                ) : (
                  <Coins className="w-5 h-5 text-[#D4AF37]" />
                )}
                <div>
                  <h3 className="text-base font-bold text-zinc-100">
                    {opsModalTab === 'petty' ? 'Kas Keluar (Petty Cash)' : 'Catatan Tip Kapster'}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    {opsModalTab === 'petty'
                      ? 'Catat pengeluaran kecil harian dari laci kasir.'
                      : 'Catat uang tip kapster secara terpisah dari omset toko.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsPettyCashModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#22252C] border border-white/10 text-zinc-300 hover:text-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Tab Switcher */}
            <div className="flex bg-[#22252C] p-1 rounded-xl border border-white/10 gap-1">
              <button
                type="button"
                onClick={() => setOpsModalTab('petty')}
                className={`flex-1 min-h-[42px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  opsModalTab === 'petty'
                    ? 'bg-[#D4AF37] text-[#0F1012]'
                    : 'text-zinc-300 hover:text-zinc-100'
                }`}
              >
                Kas Keluar
              </button>
              <button
                type="button"
                onClick={() => setOpsModalTab('tips')}
                className={`flex-1 min-h-[42px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  opsModalTab === 'tips'
                    ? 'bg-[#D4AF37] text-[#0F1012]'
                    : 'text-zinc-300 hover:text-zinc-100'
                }`}
              >
                Tip Kapster
              </button>
            </div>

            {opsModalTab === 'petty' ? (
              <>
                <form onSubmit={handleAddPettyCash} className="bg-[#14161A] border border-white/10 rounded-2xl p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-300 block">
                        Kategori
                      </label>
                      <select
                        value={pettyCategory}
                        onChange={(e) => setPettyCategory(e.target.value as PettyCashCategory)}
                        className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                      >
                        <option value="Operasional">Operasional</option>
                        <option value="Kebersihan">Kebersihan</option>
                        <option value="Perlengkapan">Perlengkapan</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-300 block">
                        Nominal (Rp) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formatRibuanInput(pettyAmount)}
                        onChange={(e) => setPettyAmount(parseRibuanInput(e.target.value))}
                        placeholder="Contoh: 25.000"
                        className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-300 block">
                      Catatan Pengeluaran *
                    </label>
                    <input
                      type="text"
                      required
                      value={pettyNote}
                      onChange={(e) => setPettyNote(e.target.value)}
                      placeholder="Contoh: Beli air galon / tisu barbershop..."
                      className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!pettyAmount || parseFloat(pettyAmount) <= 0 || !pettyNote.trim()}
                    className="w-full min-h-[44px] bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    Simpan Kas Keluar
                  </button>
                </form>

                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-zinc-300">Daftar Kas Keluar Hari Ini</span>
                  <span className="text-xs font-bold tabular-nums text-[#D4AF37]">
                    Total: Rp {todayPettyCashTotal.toLocaleString('id-ID')}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {pettyCashList.length === 0 ? (
                    <div className="py-8 text-center bg-[#14161A] border border-dashed border-white/10 rounded-2xl">
                      <p className="text-xs text-zinc-400">Belum ada catatan kas keluar hari ini.</p>
                    </div>
                  ) : (
                    pettyCashList.map((entry) => {
                      const timeStr = new Date(entry.createdAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={entry.id}
                          className="bg-[#14161A] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="bg-[#22252C] text-zinc-300 border border-white/10 text-[11px] font-medium px-2 py-0.5 rounded-full">
                                {entry.category}
                              </span>
                              <span className="text-[11px] tabular-nums text-zinc-400">
                                {timeStr} · Oleh: {entry.operatorName || 'Kasir'}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-zinc-100 truncate mt-1">{entry.note}</p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs font-bold tabular-nums text-zinc-100">
                              Rp {entry.amount.toLocaleString('id-ID')}
                            </span>
                            {userRole === 'Owner/Manager' && (
                              <button
                                onClick={() => handleDeletePettyCash(entry.id)}
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl status-error border cursor-pointer"
                                title="Hapus entri (khusus Owner/Manager)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <>
                <form onSubmit={handleAddCapsterTip} className="bg-[#14161A] border border-white/10 rounded-2xl p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-300 block">
                        Pilih Kapster
                      </label>
                      <select
                        value={tipCapsterName || activeCapsters[0]?.nama || 'Kapster'}
                        onChange={(e) => setTipCapsterName(e.target.value)}
                        className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                      >
                        {activeCapsters.length > 0 ? (
                          activeCapsters.map((c) => (
                            <option key={c.id} value={c.nama}>
                              {c.nama}
                            </option>
                          ))
                        ) : (
                          <option value="Kapster">Kapster</option>
                        )}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-300 block">
                        Nominal Tip (Rp) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formatRibuanInput(tipAmountInput)}
                        onChange={(e) => setTipAmountInput(parseRibuanInput(e.target.value))}
                        placeholder="Contoh: 20.000"
                        className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-300 block">
                      Catatan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={tipNoteInput}
                      onChange={(e) => setTipNoteInput(e.target.value)}
                      placeholder="Contoh: Tip dari pelanggan..."
                      className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!tipAmountInput || parseFloat(tipAmountInput) <= 0}
                    className="w-full min-h-[44px] bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    Simpan Tip Kapster
                  </button>
                </form>

                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-zinc-300">Daftar Tip Kapster Hari Ini</span>
                  <span className="text-xs font-bold tabular-nums text-[#D4AF37]">
                    Total: Rp {todayTipsTotal.toLocaleString('id-ID')}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {tipsList.length === 0 ? (
                    <div className="py-8 text-center bg-[#14161A] border border-dashed border-white/10 rounded-2xl">
                      <p className="text-xs text-zinc-400">Belum ada catatan tip kapster hari ini.</p>
                    </div>
                  ) : (
                    tipsList.map((entry) => {
                      const timeStr = new Date(entry.createdAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={entry.id}
                          className="bg-[#14161A] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="status-success border text-[11px] font-medium px-2 py-0.5 rounded-full">
                                {entry.capsterName}
                              </span>
                              <span className="text-[11px] tabular-nums text-zinc-400">{timeStr}</span>
                            </div>
                            {entry.note && (
                              <p className="text-xs font-medium text-zinc-200 truncate mt-1">{entry.note}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs font-bold tabular-nums text-[#D4AF37]">
                              Rp {entry.amount.toLocaleString('id-ID')}
                            </span>
                            {userRole === 'Owner/Manager' && (
                              <button
                                onClick={() => handleDeleteCapsterTip(entry.id)}
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl status-error border cursor-pointer"
                                title="Hapus tip (khusus Owner/Manager)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}