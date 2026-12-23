import React from 'react';
import { Search, Plus, ShoppingBag, Lock, History, Wallet } from 'lucide-react';
import { Treatment, CartItem } from '../../types';

interface ProductCatalogProps {
  filteredTreatments: Treatment[];
  cart: CartItem[];
  addToCart: (treatment: Treatment) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onOpenCloseShift: () => void;
  onOpenTodayHistory?: () => void;
  onOpenPettyCash?: () => void;
}

export default function ProductCatalog({
  filteredTreatments,
  cart,
  addToCart,
  searchTerm,
  setSearchTerm,
  onOpenCloseShift,
  onOpenTodayHistory,
  onOpenPettyCash
}: ProductCatalogProps) {
  // Group by category for cleaner browsing
  const categories = Array.from(new Set(filteredTreatments.map(t => t.kategori)));

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto pr-1 font-sans">
      
      {/* Search Input */}
      <div className="relative mb-5">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D4AF37] w-4 h-4" />
        <input
          type="text"
          placeholder="Cari layanan atau kategori di katalog..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full min-h-[48px] bg-[#181A1F] border border-white/10 rounded-xl py-3 pl-11 pr-4 text-xs font-semibold text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[rgba(212,175,55,0.18)] shadow-[0_4px_16px_rgba(0,0,0,0.35)] transition-all duration-150"
        />
      </div>

      <div className="space-y-4">
        {/* Catalog Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-zinc-100 flex items-center gap-2 relative">
              <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
              Katalog Layanan
              <span className="absolute text-[0.1px] opacity-1 text-transparent select-none pointer-events-none" style={{ fontSize: '0.1px', color: 'transparent' }}>Select Treatment Catalog</span>
            </h2>
            <p className="text-[11px] text-zinc-400 font-medium mt-0.5">Pilih layanan dari katalog Noir Cut Barbershop.</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            {onOpenPettyCash && (
              <button
                onClick={onOpenPettyCash}
                className="min-h-[48px] bg-[#22252C] text-zinc-200 border border-white/10 hover:border-[#D4AF37] hover:text-[#D4AF37] font-bold px-3.5 py-2 rounded-xl text-[10px] uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Kas Keluar</span>
              </button>
            )}
            {onOpenTodayHistory && (
              <button
                onClick={onOpenTodayHistory}
                className="min-h-[48px] bg-[#22252C] text-zinc-200 border border-white/10 hover:border-[#D4AF37] hover:text-[#D4AF37] font-bold px-3.5 py-2 rounded-xl text-[10px] uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat</span>
              </button>
            )}
            <button
              onClick={onOpenCloseShift}
              className="min-h-[48px] bg-[#22252C] text-zinc-200 border border-white/10 hover:bg-[#D4AF37] hover:text-[#0F1012] hover:border-[#D4AF37] font-bold px-4 py-2 rounded-xl text-[10px] uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Lock className="w-3.5 h-3.5" />
              Tutup Shift
            </button>
          </div>
        </div>

        {/* Treatments Grid */}
        {filteredTreatments.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 bg-[#181A1F] border border-white/10 rounded-2xl shadow-md space-y-4 min-h-[300px] mt-2">
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="text-center max-w-xs space-y-1">
              <h3 className="text-xs font-bold text-zinc-100">Layanan Tidak Ditemukan</h3>
              <p className="text-[11px] text-zinc-400 leading-relaxed font-medium">
                Tidak ada layanan yang cocok dengan pencarian "{searchTerm}". Coba gunakan kata kunci lainnya.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 pt-2">
            {filteredTreatments.map((treatment) => {
              const inCart = cart.find((item) => item.treatment.id === treatment.id);
              const monogram = treatment.nama_layanan
                .split(' ')
                .map(word => word[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <div
                  key={treatment.id}
                  onClick={() => {
                    if (treatment.availableOffline) {
                      addToCart(treatment);
                    }
                  }}
                  className={`relative bg-[#181A1F] border rounded-2xl p-4 flex flex-col justify-between min-h-[164px] transition-all duration-200 ${
                    treatment.availableOffline
                      ? inCart
                        ? 'border-[#D4AF37]/60 shadow-[0_8px_24px_rgba(212,175,55,0.14)] hover:-translate-y-0.5 cursor-pointer'
                        : 'border-white/10 hover:shadow-[0_10px_28px_rgba(0,0,0,0.45)] hover:border-[#D4AF37]/40 hover:-translate-y-0.5 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.3)]'
                      : 'border-white/5 select-none opacity-60 shadow-none'
                  }`}
                >
                  <div className={treatment.availableOffline ? '' : 'opacity-40'}>
                    <div className="flex justify-between items-start mb-3">
                      <div className="w-8 h-8 rounded-xl bg-[#22252C] border border-white/10 text-[#D4AF37] flex items-center justify-center font-mono font-bold text-xs">
                        {monogram}
                      </div>
                      <span className="text-[9px] font-bold text-[#D4AF37] uppercase tracking-wider bg-[#D4AF37]/15 border border-[#D4AF37]/25 px-2 py-0.5 rounded-full">
                        {treatment.kategori}
                      </span>
                    </div>
                    
                    <h3 className="text-xs font-bold text-zinc-100 line-clamp-1">{treatment.nama_layanan}</h3>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 mt-1 leading-normal font-medium">{treatment.description}</p>
                  </div>

                  <div className={`flex items-center justify-between mt-auto pt-2 ${treatment.availableOffline ? '' : 'opacity-40'}`}>
                    <span className="text-xs font-extrabold text-[#D4AF37] font-mono">
                      Rp {treatment.harga_jual.toLocaleString('id-ID')}
                    </span>
                    
                    {treatment.availableOffline ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); addToCart(treatment); }}
                        className={`min-w-[38px] min-h-[38px] px-2.5 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer font-bold text-xs ${
                          inCart
                            ? 'bg-[#D4AF37] text-[#0F1012] shadow-[0_4px_14px_rgba(212,175,55,0.3)]'
                            : 'bg-[#22252C] border border-white/10 text-zinc-200 hover:bg-[#D4AF37] hover:text-[#0F1012] hover:border-[#D4AF37]'
                        }`}
                      >
                        {inCart ? (
                          <span>+{inCart.quantity}</span>
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </button>
                    ) : <div className="min-h-[38px]" />}
                  </div>

                  {!treatment.availableOffline && (
                    <div className="absolute inset-0 bg-[#0F1012]/70 backdrop-blur-[1px] flex items-center justify-center rounded-2xl p-2 z-10">
                      <div className="bg-[#181A1F] px-3 py-1.5 rounded-full border border-white/10">
                        <span className="text-[9px] font-bold text-[#D4AF37] uppercase tracking-widest leading-none">Offline Terkunci</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
