import React from 'react';
import { usePWAUpdate } from '../hooks/usePWAUpdate';
import { RefreshCw, X } from 'lucide-react';

export default function UpdateNotificationBanner() {
  const { needRefresh, triggerUpdate, closeUpdate } = usePWAUpdate();

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-[#181A1F] border border-white/10 text-zinc-100 px-6 py-4 rounded-xl shadow-2xl flex items-center gap-4 z-[9999] max-w-[90vw] animate-in slide-in-from-bottom-5">
      <div className="flex-1 text-sm font-medium">
        <span className="font-semibold flex items-center gap-2 mb-1 text-[#D4AF37]">
          <RefreshCw className="w-4 h-4 animate-spin-slow" />
          Versi aplikasi baru tersedia
        </span>
        Selesaikan transaksi Anda terlebih dahulu, lalu klik [Perbarui Aplikasi] untuk menerapkan.
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={triggerUpdate}
          className="min-h-[44px] bg-[#D4AF37] hover:bg-[#E5C158] text-[#0F1012] px-4 py-2 rounded-lg text-sm font-bold shadow-md transition-colors whitespace-nowrap cursor-pointer"
        >
          Perbarui Aplikasi
        </button>
        <button
          onClick={closeUpdate}
          className="p-2 hover:bg-white/10 rounded-full transition-colors text-zinc-300 cursor-pointer"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
