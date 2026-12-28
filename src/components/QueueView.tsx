import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ListOrdered,
  Plus,
  UserCheck,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  Clock,
  Armchair,
  Scissors,
  Trash2
} from 'lucide-react';
import { Treatment, Therapist, Customer } from '../types';

export type WalkInStatus = 'Menunggu' | 'Sedang Dilayani' | 'Selesai' | 'Batal';

export interface WalkInQueueItem {
  id: string;
  queueNumber: string;
  customerId?: string;
  customerName: string;
  serviceId?: string;
  serviceName?: string;
  capsterId?: string;
  capsterName?: string;
  status: WalkInStatus;
  createdAt: string;
  chairNumber?: number;
}

interface QueueViewProps {
  treatments: Treatment[];
  therapists: Therapist[];
  customers?: Customer[];
  userRole: string;
  onGoToPOS: (item?: WalkInQueueItem) => void;
}

const STORAGE_KEY = 'noircut_walkin_queue_v1';
const DEFAULT_CHAIRS = [1, 2, 3];

function getTodayDateKey() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

export default function QueueView({
  treatments,
  therapists,
  customers = [],
  userRole,
  onGoToPOS,
}: QueueViewProps) {
  const [queueItems, setQueueItems] = useState<WalkInQueueItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === getTodayDateKey() && Array.isArray(parsed.items)) {
          return parsed.items;
        }
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedCapsterId, setSelectedCapsterId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Aktif' | 'Semua'>('Aktif');

  // Chair selection modal state when calling a customer
  const [callingItem, setCallingItem] = useState<WalkInQueueItem | null>(null);

  const updateAndPersistQueue = (updater: (prev: WalkInQueueItem[]) => WalkInQueueItem[]) => {
    const next = updater(queueItems);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          date: getTodayDateKey(),
          items: next,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    setQueueItems(next);
  };

  const activeTreatments = useMemo(
    () => (treatments || []).filter((t) => t.is_active !== false),
    [treatments]
  );

  const activeCapsters = useMemo(
    () => (therapists || []).filter((t) => t.is_active !== false),
    [therapists]
  );

  // Derive chair occupancy automatically from items with status === 'Sedang Dilayani'
  const chairStatusList = useMemo(() => {
    return DEFAULT_CHAIRS.map((chairNum) => {
      const occupant = queueItems.find(
        (item) => item.status === 'Sedang Dilayani' && item.chairNumber === chairNum
      );
      return {
        chairNumber: chairNum,
        isOccupied: Boolean(occupant),
        occupant: occupant || null,
      };
    });
  }, [queueItems]);

  const nextQueueNumber = useMemo(() => {
    const nextNum = queueItems.length + 1;
    return `A-${nextNum.toString().padStart(2, '0')}`;
  }, [queueItems.length]);

  const handleAddWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    if (!trimmedName) return;

    const chosenService = activeTreatments.find((t) => t.id === selectedServiceId);
    const chosenCapster = activeCapsters.find((c) => c.id === selectedCapsterId);

    const newItem: WalkInQueueItem = {
      id: crypto.randomUUID(),
      queueNumber: nextQueueNumber,
      customerId: selectedCustomerId || undefined,
      customerName: trimmedName,
      serviceId: chosenService?.id || undefined,
      serviceName: chosenService?.nama_layanan || undefined,
      capsterId: chosenCapster?.id || undefined,
      capsterName: chosenCapster?.nama || 'Siapa saja',
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
    };

    updateAndPersistQueue((prev) => [...prev, newItem]);
    setSelectedCustomerId('');
    setCustomerName('');
    setSelectedServiceId('');
    setSelectedCapsterId('');
  };

  const handleAssignChair = (itemId: string, chairNumber: number) => {
    updateAndPersistQueue((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, status: 'Sedang Dilayani', chairNumber }
          : item
      )
    );
    setCallingItem(null);
  };

  const handleUpdateStatus = (itemId: string, nextStatus: WalkInStatus) => {
    updateAndPersistQueue((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status: nextStatus,
              chairNumber: nextStatus === 'Selesai' || nextStatus === 'Batal' ? undefined : item.chairNumber,
            }
          : item
      )
    );
  };

  const handleClearCompleted = () => {
    updateAndPersistQueue((prev) =>
      prev.filter((item) => item.status === 'Menunggu' || item.status === 'Sedang Dilayani')
    );
  };

  const visibleItems = useMemo(() => {
    if (statusFilter === 'Aktif') {
      return queueItems.filter(
        (item) => item.status === 'Menunggu' || item.status === 'Sedang Dilayani'
      );
    }
    return queueItems;
  }, [queueItems, statusFilter]);

  const waitingCount = queueItems.filter((i) => i.status === 'Menunggu').length;
  const servingCount = queueItems.filter((i) => i.status === 'Sedang Dilayani').length;

  const getStatusBadgeClass = (status: WalkInStatus) => {
    switch (status) {
      case 'Menunggu':
        return 'bg-[var(--nc-elevated)] text-zinc-200 border-white/10';
      case 'Sedang Dilayani':
        return 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/35';
      case 'Selesai':
        return 'status-success';
      case 'Batal':
        return 'status-error';
    }
  };

  return (
    <div className="space-y-5 font-sans" id="walkin-queue-view">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-zinc-100 tracking-tight flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-[#D4AF37]" />
            Papan Antrean Walk-in &amp; Status Kursi
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Pantau antrean pelanggan datang langsung dan ketersediaan kursi barbershop.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="bg-[#181A1F] border border-white/10 text-zinc-200 text-xs font-medium px-3 py-1 rounded-full tabular-nums whitespace-nowrap inline-flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${waitingCount > 0 ? 'bg-amber-500' : 'bg-zinc-400/60'}`} />
            {waitingCount} Menunggu
          </span>
          <span className="bg-[#181A1F] border border-white/10 text-zinc-200 text-xs font-medium px-3 py-1 rounded-full tabular-nums whitespace-nowrap inline-flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${servingCount > 0 ? 'bg-[#D4AF37]' : 'bg-zinc-400/60'}`} />
            {servingCount} Dilayani
          </span>
        </div>
      </div>

      {/* ── 1. Chair Status Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {chairStatusList.map((chair) => (
          <div
            key={chair.chairNumber}
            className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-2.5 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center border flex-shrink-0 ${
                    chair.isOccupied
                      ? 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30'
                      : 'bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] border-white/10'
                  }`}
                >
                  <Armchair className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-zinc-100 whitespace-nowrap">
                  Kursi {chair.chairNumber}
                </h3>
              </div>
              <span
                className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border flex-shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 ${
                  chair.isOccupied
                    ? 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30'
                    : 'bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] border-white/10'
                }`}
              >
                {!chair.isOccupied && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                {chair.isOccupied ? 'Terisi' : 'Kosong'}
              </span>
            </div>

            {chair.occupant ? (
              <p className="text-xs text-zinc-300 font-medium truncate">
                {chair.occupant.queueNumber} · {chair.occupant.customerName}
                {chair.occupant.capsterName ? ` (${chair.occupant.capsterName})` : ''}
              </p>
            ) : (
              <p className="text-xs text-zinc-400 truncate">Siap melayani pelanggan</p>
            )}
          </div>
        ))}
      </div>

      {/* ── 2. Form Tambah Walk-in + Daftar Antrean ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Add Walk-in Form */}
        <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] h-fit">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 mb-4">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              Tambah Antrean Walk-in
            </h3>
            <span className="text-xs font-bold tabular-nums text-[#D4AF37] bg-[#22252C] border border-white/10 px-2.5 py-1 rounded-lg">
              {nextQueueNumber}
            </span>
          </div>

          <form onSubmit={handleAddWalkIn} className="space-y-3.5">
            {customers.some((c) => c.id !== '00000000-0000-0000-0000-000000000000') && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Pelanggan Terdaftar (Opsional)
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedCustomerId(id);
                    const found = customers.find((c) => c.id === id);
                    if (found) {
                      setCustomerName(found.name);
                    } else if (!id) {
                      setCustomerName('');
                    }
                  }}
                  className="w-full min-h-[42px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="">-- Tamu Walk-in / Ketik Manual --</option>
                  {customers
                    .filter((c) => c.id !== '00000000-0000-0000-0000-000000000000')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.tier})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Nama Pelanggan <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  if (selectedCustomerId) setSelectedCustomerId('');
                }}
                placeholder="Contoh: Budi / Tamu Walk-in..."
                className="w-full min-h-[42px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Layanan (Opsional)
                </label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full min-h-[42px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="">Pilih layanan nanti di kasir</option>
                  {activeTreatments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nama_layanan} — Rp {t.harga_jual.toLocaleString('id-ID')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Pilihan Kapster (Opsional)
                </label>
                <select
                  value={selectedCapsterId}
                  onChange={(e) => setSelectedCapsterId(e.target.value)}
                  className="w-full min-h-[42px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  <option value="">Siapa saja (Tersedia)</option>
                  {activeCapsters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={!customerName.trim()}
              className="w-full min-h-[44px] bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:bg-[var(--nc-elevated)] disabled:text-[var(--nc-text-muted)] disabled:border disabled:border-white/10 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              Masukkan ke Antrean
            </button>
          </form>
        </div>

        {/* Right: Queue Board */}
        <div className="lg:col-span-2 bg-[#181A1F] border border-white/10 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#D4AF37]" />
              Daftar Antrean Hari Ini
            </h3>

            <div className="flex items-center gap-2">
              <div className="flex bg-[#22252C] p-1 rounded-xl border border-white/10">
                {(['Aktif', 'Semua'] as const).map((tab) => {
                  const isActive = statusFilter === tab;
                  return (
                    <button
                      type="button"
                      key={tab}
                      onClick={() => setStatusFilter(tab)}
                      className={`relative min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        isActive ? 'text-[#0F1012]' : 'text-zinc-300 hover:text-zinc-100'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="queue-status-pill"
                          transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                          className="absolute inset-0 bg-[#D4AF37] rounded-lg pointer-events-none"
                        />
                      )}
                      <span className="relative z-10">{tab}</span>
                    </button>
                  );
                })}
              </div>

              {queueItems.some((i) => i.status === 'Selesai' || i.status === 'Batal') && (
                <button
                  onClick={handleClearCompleted}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#22252C] border border-white/10 text-zinc-300 hover:text-zinc-100 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  title="Bersihkan antrean selesai/batal"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Bersihkan</span>
                </button>
              )}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-2 bg-[#14161A] border border-dashed border-white/10 rounded-xl">
              <ListOrdered className="w-8 h-8 text-zinc-400" />
              <p className="text-xs font-bold text-zinc-200">Belum ada antrean aktif</p>
              <p className="text-[11px] text-zinc-400 max-w-xs">
                Tambahkan pelanggan walk-in melalui form di samping untuk mulai mengelola antrean dan kursi.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleItems.map((item) => {
                const timeStr = new Date(item.createdAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={item.id}
                    className="bg-[#14161A] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-[#22252C] border border-white/10 flex flex-col items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold tabular-nums text-[#D4AF37]">
                          {item.queueNumber}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-zinc-100 truncate">
                            {item.customerName}
                          </h4>
                          <span
                            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                          {item.chairNumber && item.status === 'Sedang Dilayani' && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#22252C] border border-white/10 text-zinc-200 tabular-nums">
                              Kursi {item.chairNumber}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 flex-wrap text-[11px] text-zinc-400 font-medium">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {timeStr}
                          </span>
                          <span className="flex items-center gap-1">
                            <UserCheck className="w-3 h-3" /> {item.capsterName || 'Siapa saja'}
                          </span>
                          {item.serviceName && (
                            <span className="text-zinc-300 font-semibold">
                              • {item.serviceName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Action Buttons (min 44px touch targets) */}
                    <div className="flex items-center gap-2 flex-wrap sm:justify-end flex-shrink-0">
                      {item.status === 'Menunggu' && (
                        <button
                          onClick={() => setCallingItem(item)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Armchair className="w-4 h-4" />
                          Panggil / Duduk
                        </button>
                      )}

                      {(item.status === 'Menunggu' || item.status === 'Sedang Dilayani') && (
                        <>
                          <button
                            onClick={() => handleUpdateStatus(item.id, 'Selesai')}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-400 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Selesai
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(item.id, 'Batal')}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-300 hover:border-rose-500/50 hover:text-rose-400 font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            Batal
                          </button>
                        </>
                      )}

                      {(item.status === 'Sedang Dilayani' || item.status === 'Selesai') &&
                        userRole !== 'Terapis' && (
                          <button
                            onClick={() => {
                              if (item.status !== 'Selesai') {
                                handleUpdateStatus(item.id, 'Selesai');
                              }
                              onGoToPOS(item);
                            }}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22252C] border border-white/10 text-zinc-100 hover:border-[#D4AF37] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
                            Lanjut ke POS
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Chair Picker Modal ── */}
      {callingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setCallingItem(null)}
          />
          <div className="relative bg-[#181A1F] border border-white/10 rounded-2xl p-6 max-w-sm w-full shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Armchair className="w-5 h-5 text-[#D4AF37]" />
                Pilih Kursi untuk {callingItem.queueNumber}
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Pelanggan: <strong className="text-zinc-200">{callingItem.customerName}</strong>
              </p>
            </div>

            <div className="space-y-2.5">
              {chairStatusList.map((chair) => (
                <button
                  key={chair.chairNumber}
                  onClick={() => handleAssignChair(callingItem.id, chair.chairNumber)}
                  disabled={chair.isOccupied}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-bold transition-colors ${
                    chair.isOccupied
                      ? 'bg-[#22252C] border-white/10 text-zinc-400 opacity-60 cursor-not-allowed'
                      : 'bg-[#22252C] border-white/10 text-zinc-100 hover:border-[#D4AF37] cursor-pointer'
                  }`}
                >
                  <span>Kursi {chair.chairNumber}</span>
                  <span
                    className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                      chair.isOccupied
                        ? 'bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] border-white/10'
                        : 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30'
                    }`}
                  >
                    {chair.isOccupied ? `Terisi (${chair.occupant?.customerName})` : 'Kosong · Pilih'}
                  </span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setCallingItem(null)}
              className="w-full min-h-[44px] bg-[#22252C] border border-white/10 text-zinc-200 font-semibold text-xs rounded-xl cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
