import React, { useState, useEffect, useMemo } from 'react';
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
import { Treatment, Therapist } from '../types';

export type WalkInStatus = 'Menunggu' | 'Sedang Dilayani' | 'Selesai' | 'Batal';

export interface WalkInQueueItem {
  id: string;
  queueNumber: string;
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
  userRole: string;
  onGoToPOS: () => void;
}

const STORAGE_KEY = 'noircut_walkin_queue_v1';
const DEFAULT_CHAIRS = [1, 2, 3];

function getTodayDateKey() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

export default function QueueView({
  treatments,
  therapists,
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

  const [customerName, setCustomerName] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedCapsterId, setSelectedCapsterId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Aktif' | 'Semua'>('Aktif');

  // Chair selection modal state when calling a customer
  const [callingItem, setCallingItem] = useState<WalkInQueueItem | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          date: getTodayDateKey(),
          items: queueItems,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [queueItems]);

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
      customerName: trimmedName,
      serviceId: chosenService?.id || undefined,
      serviceName: chosenService?.nama_layanan || undefined,
      capsterId: chosenCapster?.id || undefined,
      capsterName: chosenCapster?.nama || 'Siapa saja',
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
    };

    setQueueItems((prev) => [...prev, newItem]);
    setCustomerName('');
    setSelectedServiceId('');
    setSelectedCapsterId('');
  };

  const handleAssignChair = (itemId: string, chairNumber: number) => {
    setQueueItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, status: 'Sedang Dilayani', chairNumber }
          : item
      )
    );
    setCallingItem(null);
  };

  const handleUpdateStatus = (itemId: string, nextStatus: WalkInStatus) => {
    setQueueItems((prev) =>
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
    setQueueItems((prev) =>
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
        return 'status-warning';
      case 'Sedang Dilayani':
        return 'status-info';
      case 'Selesai':
        return 'status-success';
      case 'Batal':
        return 'status-error';
    }
  };

  return (
    <div className="space-y-6 font-sans" id="walkin-queue-view">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-100 tracking-tight flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-[#D4AF37]" />
            Papan Antrean Walk-in &amp; Status Kursi
          </h2>
          <p className="text-xs text-zinc-400 font-medium mt-0.5">
            Pantau antrean pelanggan datang langsung dan ketersediaan kursi barbershop secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="status-warning border text-[11px] font-bold px-3 py-1.5 rounded-full font-mono">
            {waitingCount} Menunggu
          </span>
          <span className="status-info border text-[11px] font-bold px-3 py-1.5 rounded-full font-mono">
            {servingCount} Dilayani
          </span>
        </div>
      </div>

      {/* ── 1. Chair Status Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {chairStatusList.map((chair) => (
          <div
            key={chair.chairNumber}
            className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 shadow-md flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center border flex-shrink-0 ${
                  chair.isOccupied ? 'status-warning' : 'status-success'
                }`}
              >
                <Armchair className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-100">Kursi {chair.chairNumber}</h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                      chair.isOccupied ? 'status-warning' : 'status-success'
                    }`}
                  >
                    {chair.isOccupied ? 'Terisi' : 'Kosong'}
                  </span>
                </div>
                {chair.occupant ? (
                  <p className="text-xs text-zinc-300 font-medium truncate mt-1">
                    {chair.occupant.queueNumber} · {chair.occupant.customerName}
                    {chair.occupant.capsterName ? ` (${chair.occupant.capsterName})` : ''}
                  </p>
                ) : (
                  <p className="text-[11px] text-zinc-400 mt-1">Siap melayani pelanggan berikutnya</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── 2. Form Tambah Walk-in + Daftar Antrean ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Add Walk-in Form */}
        <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 shadow-md h-fit">
          <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-wider flex items-center gap-2 pb-3 border-b border-white/10 mb-4">
            <Plus className="w-4 h-4 text-[#D4AF37]" />
            Tambah Antrean Walk-in
          </h3>

          <form onSubmit={handleAddWalkIn} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                Nomor Antrean Berikutnya
              </label>
              <div className="bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-[#D4AF37]">
                {nextQueueNumber}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                Nama Pelanggan <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Budi / Tamu Walk-in..."
                className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                Layanan (Opsional)
              </label>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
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
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                Pilihan Kapster (Opsional)
              </label>
              <select
                value={selectedCapsterId}
                onChange={(e) => setSelectedCapsterId(e.target.value)}
                className="w-full min-h-[44px] bg-[#22252C] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
              >
                <option value="">Siapa saja (Tersedia)</option>
                {activeCapsters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={!customerName.trim()}
              className="w-full min-h-[48px] bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] font-bold uppercase tracking-wider text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-md"
            >
              <Plus className="w-4 h-4" />
              Masukkan ke Antrean
            </button>
          </form>
        </div>

        {/* Right: Queue Board */}
        <div className="lg:col-span-2 bg-[#181A1F] border border-white/10 rounded-2xl p-5 shadow-md flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-wider flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#D4AF37]" />
              Daftar Antrean Hari Ini
            </h3>

            <div className="flex items-center gap-2">
              <div className="flex bg-[#22252C] p-1 rounded-xl border border-white/10">
                {(['Aktif', 'Semua'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                      statusFilter === tab
                        ? 'bg-[#D4AF37] text-[#0F1012]'
                        : 'text-zinc-300 hover:text-zinc-100'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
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
                        <span className="text-xs font-extrabold font-mono text-[#D4AF37]">
                          {item.queueNumber}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-zinc-100 truncate">
                            {item.customerName}
                          </h4>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${getStatusBadgeClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                          {item.chairNumber && item.status === 'Sedang Dilayani' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#22252C] border border-white/10 text-zinc-200 font-mono">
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
                            className="min-h-[44px] px-3.5 py-2 rounded-xl status-success border font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Selesai
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(item.id, 'Batal')}
                            className="min-h-[44px] px-3 py-2 rounded-xl status-error border font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            Batal
                          </button>
                        </>
                      )}

                      {(item.status === 'Sedang Dilayani' || item.status === 'Selesai') &&
                        userRole !== 'Terapis' && (
                          <button
                            onClick={onGoToPOS}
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
          <div className="relative bg-[#181A1F] border border-white/10 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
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
                    className={`text-[10px] px-2.5 py-0.5 rounded-full border ${
                      chair.isOccupied ? 'status-warning' : 'status-success'
                    }`}
                  >
                    {chair.isOccupied ? `Terisi (${chair.occupant?.customerName})` : 'Kosong — Pilih'}
                  </span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setCallingItem(null)}
              className="w-full min-h-[44px] bg-[#22252C] border border-white/10 text-zinc-200 font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
