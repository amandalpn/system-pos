import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  History,
  Search,
  RefreshCw,
  FileText,
  Ban,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { Treatment, Therapist, CartItem } from '../types';
import { verifyOwnerVoidPin } from '../utils/voidPin';
import ReceiptModal from './pos/ReceiptModal';
import { Skeleton } from './Skeletons';

interface HistoryItem {
  id: string;
  createdAt: string;
  customerName: string;
  paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
  totalAmount: number;
  discountAmount: number;
  status: string;
  items: CartItem[];
  isOfflineOnly?: boolean;
}

interface TransactionHistoryViewProps {
  treatments: Treatment[];
  therapists: Therapist[];
  offlineQueue?: any[];
  isOnline: boolean;
  userRole: string;
  currentUser?: {
    id?: string;
    email?: string;
    nama_lengkap?: string;
  };
}

function getTodayJakartaDate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

export default function TransactionHistoryView({
  treatments,
  therapists,
  offlineQueue = [],
  isOnline,
  userRole,
  currentUser,
}: TransactionHistoryViewProps) {
  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('today');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Lunas' | 'Void'>('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [reprintTx, setReprintTx] = useState<{
    id: string;
    createdAt: string;
    customerName: string;
    paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
    subtotal: number;
    discountAmount: number;
    grandTotal: number;
    cart: CartItem[];
  } | null>(null);

  const [voidTarget, setVoidTarget] = useState<{
    id: string;
    shortId: string;
    customerName: string;
  } | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidPin, setVoidPin] = useState('');
  const [voidPinError, setVoidPinError] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const todayKey = getTodayJakartaDate();
      const startOfDayIso = `${todayKey}T00:00:00+07:00`;
      const startOfDayMs = new Date(startOfDayIso).getTime();

      const treatmentMap = new Map(treatments.map((t) => [t.id, t]));
      const therapistMap = new Map(therapists.map((t) => [t.id, t.nama]));
      const onlineIds = new Set<string>();
      const combined: HistoryItem[] = [];

      if (isOnline) {
        try {
          const { supabase } = await import('../lib/supabaseClient');
          let query = supabase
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
            .order('created_at', { ascending: false })
            .limit(100);

          if (dateFilter === 'today') {
            query = query.gte('created_at', startOfDayIso);
          }

          const { data: onlineTxs, error } = await query;

          if (!error && Array.isArray(onlineTxs)) {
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
                // Ignore safely if capster_id is unavailable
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
          console.warn('Failed to fetch transaction history from Supabase:', err);
        }
      }

      // Include unsynced offline transactions from offlineQueue prop
      if (Array.isArray(offlineQueue)) {
        offlineQueue.forEach((qItem: any) => {
          if (qItem.type !== 'CREATE_TRANSACTION' || onlineIds.has(qItem.id)) return;
          const qTime = qItem.created_at ? new Date(qItem.created_at).getTime() : Date.now();
          if (dateFilter === 'today' && qTime < startOfDayMs) return;

          const createdAt = qItem.created_at || new Date(qTime).toISOString();
          const mappedItems: CartItem[] = (qItem.metadata?.cart_items || qItem.payload?.items || []).map((ci: any) => {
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
            createdAt,
            customerName: qItem.metadata?.customer_name || qItem.payload?.customer_name || 'Walk-in Guest',
            paymentMethod: qItem.payload?.payment_method || 'Cash',
            totalAmount: Number(qItem.payload?.total_amount) || 0,
            discountAmount: Number(qItem.payload?.discount_amount) || 0,
            status: qItem.payload?.status || 'Done',
            items: mappedItems,
            isOfflineOnly: true,
          });
        });
      }

      combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setHistoryList(combined);
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, isOnline, offlineQueue, therapists, treatments]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleConfirmVoid = async () => {
    if (!voidTarget || !voidReason.trim()) return;
    if (!verifyOwnerVoidPin(voidPin)) {
      setVoidPinError('PIN Owner salah. Void dibatalkan.');
      return;
    }

    setIsVoiding(true);
    try {
      if (isOnline) {
        const { supabase } = await import('../lib/supabaseClient');
        const { error } = await supabase
          .from('transactions')
          .update({
            status: 'Voided',
            voided_by: currentUser?.id || 'd0000000-0000-0000-0000-000000000001',
            voided_at: new Date().toISOString(),
            void_reason: voidReason.trim(),
          })
          .eq('id', voidTarget.id);

        if (error) throw error;
        setVoidTarget(null);
        setVoidReason('');
        setVoidPin('');
        setVoidPinError('');
        await loadHistory();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('pos-queue-updated'));
        }
      } else {
        setVoidPinError('Anda sedang offline. Void hanya dapat dilakukan saat online.');
      }
    } catch (err) {
      console.error('Failed to void transaction:', err);
      setVoidPinError('Gagal melakukan void transaksi.');
    } finally {
      setIsVoiding(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return historyList.filter((tx) => {
      const isVoided = tx.status === 'Voided';
      if (statusFilter === 'Lunas' && isVoided) return false;
      if (statusFilter === 'Void' && !isVoided) return false;

      if (!q) return true;
      const shortId = `#${tx.id.slice(0, 8)}`.toLowerCase();
      const itemNames = tx.items.map((i) => i.treatment.nama_layanan).join(' ').toLowerCase();
      const capsterNames = tx.items.map((i) => i.capster_name || '').join(' ').toLowerCase();
      return (
        tx.customerName.toLowerCase().includes(q) ||
        shortId.includes(q) ||
        itemNames.includes(q) ||
        capsterNames.includes(q)
      );
    });
  }, [historyList, searchTerm, statusFilter]);

  const filteredSummary = useMemo(() => {
    let paidCount = 0;
    let paidTotal = 0;
    let voidCount = 0;
    let voidTotal = 0;

    for (const tx of filteredHistory) {
      if (tx.status === 'Voided') {
        voidCount += 1;
        voidTotal += tx.totalAmount;
      } else {
        paidCount += 1;
        paidTotal += tx.totalAmount;
      }
    }

    return { paidCount, paidTotal, voidCount, voidTotal };
  }, [filteredHistory]);

  return (
    <div className="space-y-5 font-sans" id="transaction-history-view">
      {/* Header */}
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-zinc-100 tracking-tight flex items-center gap-2">
            <History className="w-5 h-5 text-[#D4AF37] flex-shrink-0" />
            Riwayat Transaksi
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Cek nota transaksi, cetak ulang struk, atau lakukan Void ber-PIN Owner kapan saja.
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-start lg:justify-end gap-2 flex-shrink-0">
          <div className="flex bg-[#22252C] p-1 rounded-xl border border-white/10 flex-shrink-0">
            <button
              type="button"
              onClick={() => setDateFilter('today')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                dateFilter === 'today' ? 'bg-[#D4AF37] text-[#0F1012]' : 'text-zinc-300 hover:text-zinc-100'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('all')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                dateFilter === 'all' ? 'bg-[#D4AF37] text-[#0F1012]' : 'text-zinc-300 hover:text-zinc-100'
              }`}
            >
              Semua Terbaru
            </button>
          </div>

          <button
            type="button"
            onClick={loadHistory}
            disabled={isLoading}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-200 hover:border-[#D4AF37]/40 hover:text-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap flex-shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 flex-shrink-0 ${isLoading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#D4AF37]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari pelanggan, #ID struk, layanan, atau kapster..."
            className="w-full min-h-[42px] bg-[#181A1F] border border-white/10 rounded-xl py-2 pl-10 pr-4 text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-shrink-0">
          <div className="flex bg-[#181A1F] p-1 rounded-xl border border-white/10">
            {(['Semua', 'Lunas', 'Void'] as const).map((tab) => (
              <button
                type="button"
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  statusFilter === tab ? 'bg-[#D4AF37] text-[#0F1012]' : 'text-zinc-300 hover:text-zinc-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-zinc-400 tabular-nums whitespace-nowrap">
            {filteredHistory.length} transaksi
          </span>
        </div>
      </div>

      {/* Contextual Filter Summary Strip */}
      {!isLoading && filteredHistory.length > 0 && (
        <div className="bg-[#181A1F] border border-white/10 rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="text-zinc-400 font-medium">
            Ringkasan hasil filter ({dateFilter === 'today' ? 'Hari ini' : 'Semua terbaru'})
          </span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <div className="flex items-center gap-1.5 text-zinc-200 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
              <span>{filteredSummary.paidCount} Lunas</span>
              <span className="text-zinc-400 font-normal">·</span>
              <span className="text-[#D4AF37]">Rp {filteredSummary.paidTotal.toLocaleString('id-ID')}</span>
            </div>
            <div className="h-3.5 w-px bg-white/10 hidden sm:block" />
            <div className="flex items-center gap-1.5 text-zinc-300 font-medium">
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${filteredSummary.voidCount > 0 ? 'bg-red-400' : 'bg-zinc-500'}`} />
              <span>{filteredSummary.voidCount} Void</span>
              <span className="text-zinc-400">·</span>
              <span>Rp {filteredSummary.voidTotal.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Transaction List */}
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-[#14161A] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex gap-2">
                    <Skeleton className="w-20 h-4" />
                    <Skeleton className="w-14 h-4" />
                    <Skeleton className="w-32 h-4" />
                  </div>
                  <Skeleton className="w-2/3 h-3" />
                  <Skeleton className="w-28 h-3.5" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="w-20 h-10 rounded-xl" />
                  <Skeleton className="w-16 h-10 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="py-12 text-center bg-[#14161A] border border-dashed border-white/10 rounded-2xl space-y-1.5">
            <History className="w-7 h-7 text-zinc-400 mx-auto" />
            <p className="text-xs font-semibold text-zinc-200">
              {dateFilter === 'today' ? 'Belum ada transaksi hari ini' : 'Tidak ada transaksi ditemukan'}
            </p>
            <p className="text-xs text-zinc-400">
              Transaksi yang sudah diproses di Terminal POS akan muncul di sini.
            </p>
          </div>
        ) : (
          filteredHistory.map((tx) => {
            const dateTimeStr = new Date(tx.createdAt).toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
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
                    <span className="text-xs tabular-nums text-zinc-400">{dateTimeStr}</span>
                    <span className="text-xs font-bold text-zinc-100 truncate">{tx.customerName}</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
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
                  <p className="text-xs text-zinc-400 truncate">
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
                    Rp {tx.totalAmount.toLocaleString('id-ID')} ·{' '}
                    <span className="text-zinc-400 font-medium">{tx.paymentMethod}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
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
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-100 hover:border-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Struk
                  </button>

                  {!isVoided && !tx.isOfflineOnly && userRole !== 'Terapis' && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoidTarget({
                          id: tx.id,
                          shortId,
                          customerName: tx.customerName,
                        });
                        setVoidReason('');
                        setVoidPin('');
                        setVoidPinError('');
                      }}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-200 hover:border-rose-500/50 hover:text-rose-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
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

      {/* Receipt Preview / Reprint Modal */}
      {reprintTx && (
        <ReceiptModal
          isOpen={Boolean(reprintTx)}
          onClose={() => setReprintTx(null)}
          activeShift={{
            id: 'reprint-view',
            cashier_id: currentUser?.id || 'd0000000-0000-0000-0000-000000000001',
            operator_name: currentUser?.nama_lengkap || 'Kasir',
            starting_cash: 0,
            expected_cash: 0,
            status: 'Open',
          }}
          capturedCustomerName={reprintTx.customerName}
          activeCustomer={{
            id: '00000000-0000-0000-0000-000000000000',
            name: reprintTx.customerName,
            phone: '000000000000',
            tier: 'Silver',
            totalVisits: 0,
            totalOmset: 0,
            joinDate: '',
          }}
          CHECKOUT_V2_ENABLED={true}
          paymentMethod={reprintTx.paymentMethod}
          isOnline={isOnline}
          offlineVerificationMode="sender"
          senderName=""
          cart={reprintTx.cart}
          subtotal={reprintTx.subtotal}
          discountAmount={reprintTx.discountAmount}
          activeDiscount={null}
          grandTotal={reprintTx.grandTotal}
          transactionId={reprintTx.id}
          isReprint={true}
          transactionDate={reprintTx.createdAt}
          allowVoid={false}
          showVoidInput={false}
          setShowVoidInput={() => {}}
          voidReason=""
          setVoidReason={() => {}}
          handleVoidTransaction={() => {}}
          isVoiding={false}
        />
      )}

      {/* Owner PIN Void Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setVoidTarget(null)} />
          <div className="relative bg-[#181A1F] text-zinc-100 max-w-sm w-full rounded-2xl p-6 shadow-sm border border-white/10 space-y-4">
            <div>
              <h3 className="text-base font-bold text-red-400 flex items-center gap-2">
                <Ban className="w-5 h-5" />
                Void Transaksi {voidTarget.shortId}
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Pelanggan: <strong className="text-zinc-200">{voidTarget.customerName}</strong>. Masukkan alasan dan PIN Owner untuk melanjutkan.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300 block">Alasan Void *</label>
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Contoh: Salah input item / Batal..."
                  className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300 block">PIN Owner * (Default: 123456)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={voidPin}
                  onChange={(e) => {
                    setVoidPin(e.target.value);
                    if (voidPinError) setVoidPinError('');
                  }}
                  placeholder="Masukkan PIN Owner..."
                  className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {voidPinError && (
                <p className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {voidPinError}
                </p>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="flex-1 min-h-[44px] bg-[#22252C] border border-white/10 text-zinc-200 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmVoid}
                disabled={isVoiding || !voidReason.trim() || !voidPin.trim()}
                className="flex-1 min-h-[44px] bg-red-600 hover:bg-red-500 text-white font-semibold text-xs rounded-xl cursor-pointer disabled:opacity-50"
              >
                {isVoiding ? 'Memproses...' : 'Konfirmasi Void'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
