import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Plus, ShoppingBag, Lock, History, Wallet, ChevronDown } from 'lucide-react';
import { Treatment, CartItem } from '../../types';
import { CategoryFilterPopover } from '../ui/CategoryFilterPopover';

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
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [isShiftMenuOpen, setIsShiftMenuOpen] = useState(false);
  const shiftMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isShiftMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (shiftMenuRef.current && !shiftMenuRef.current.contains(e.target as Node)) {
        setIsShiftMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsShiftMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isShiftMenuOpen]);

  const visibleTreatments = useMemo(() => {
    if (activeCategory === 'Semua') return filteredTreatments;
    return filteredTreatments.filter((t) => (t.kategori || '').trim() === activeCategory);
  }, [filteredTreatments, activeCategory]);

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto pr-1 font-sans">
      
      {/* Search & Category Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 mb-4">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37] w-4 h-4" />
          <input
            type="text"
            placeholder="Cari layanan atau kategori di katalog..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[42px] bg-[#181A1F] border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-xs font-medium text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[rgba(212,175,55,0.18)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors duration-150"
          />
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-2.5 flex-shrink-0">
          <CategoryFilterPopover
            treatments={filteredTreatments}
            activeCategory={activeCategory}
            onChange={setActiveCategory}
          />
          <span className="text-xs font-medium text-zinc-400 tabular-nums whitespace-nowrap">
            {visibleTreatments.length} layanan
          </span>
        </div>
      </div>

      <div className="space-y-3.5">
        {/* Compact Catalog Header + Single Shift Actions Dropdown */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-4 h-4 text-[#D4AF37] flex-shrink-0" />
            <h2 className="text-sm font-bold text-zinc-100 truncate relative">
              Katalog Layanan
              <span className="absolute text-[0.1px] opacity-1 text-transparent select-none pointer-events-none" style={{ fontSize: '0.1px', color: 'transparent' }}>Select Treatment Catalog</span>
            </h2>
          </div>

          <div className="relative flex-shrink-0" ref={shiftMenuRef}>
            <button
              type="button"
              onClick={() => setIsShiftMenuOpen((prev) => !prev)}
              aria-expanded={isShiftMenuOpen}
              className="min-h-[40px] bg-[#22252C] text-zinc-200 border border-white/10 hover:border-[#D4AF37] hover:text-[#D4AF37] font-semibold px-3.5 py-2 rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Kelola Shift</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isShiftMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isShiftMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 bg-[#181A1F] border border-white/10 rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.18)] p-1.5 z-30 space-y-0.5">
                {onOpenPettyCash && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsShiftMenuOpen(false);
                      onOpenPettyCash();
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg text-left text-xs font-medium text-zinc-200 hover:bg-[#22252C] hover:text-[#D4AF37] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <Wallet className="w-4 h-4 text-[#D4AF37] flex-shrink-0" />
                    <span>Catat Kas Keluar / Tip</span>
                  </button>
                )}
                {onOpenTodayHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsShiftMenuOpen(false);
                      onOpenTodayHistory();
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg text-left text-xs font-medium text-zinc-200 hover:bg-[#22252C] hover:text-[#D4AF37] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <History className="w-4 h-4 text-[#D4AF37] flex-shrink-0" />
                    <span>Riwayat Hari Ini</span>
                  </button>
                )}
                <div className="h-px bg-white/10 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setIsShiftMenuOpen(false);
                    onOpenCloseShift();
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Lock className="w-4 h-4 flex-shrink-0" />
                  <span>Tutup Shift</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Treatments Grid */}
        {visibleTreatments.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 bg-[#181A1F] border border-white/10 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4 min-h-[300px] mt-2">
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
            {visibleTreatments.map((treatment) => {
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
                  className={`relative bg-[#181A1F] border rounded-2xl p-4 flex flex-col justify-between min-h-[164px] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors duration-150 ${
                    treatment.availableOffline
                      ? inCart
                        ? 'border-[#D4AF37]/60 cursor-pointer'
                        : 'border-white/10 hover:border-[#D4AF37]/40 cursor-pointer'
                      : 'border-white/5 select-none opacity-60 shadow-none'
                  }`}
                >
                  <div className={treatment.availableOffline ? '' : 'opacity-40'}>
                    <div className="flex justify-between items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-xl bg-[#22252C] border border-white/10 text-[#D4AF37] flex items-center justify-center font-bold text-xs flex-shrink-0">
                        {monogram}
                      </div>
                      <span className="text-[11px] font-medium text-[var(--nc-text-muted)] truncate text-right">
                        {treatment.kategori}
                      </span>
                    </div>
                    
                    <h3 className="text-xs font-bold text-zinc-100 line-clamp-1">{treatment.nama_layanan}</h3>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 mt-1 leading-normal font-medium">{treatment.description}</p>
                  </div>

                  <div className={`flex items-center justify-between mt-auto pt-2 ${treatment.availableOffline ? '' : 'opacity-40'}`}>
                    <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                      Rp {treatment.harga_jual.toLocaleString('id-ID')}
                    </span>
                    
                    {treatment.availableOffline ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); addToCart(treatment); }}
                        className={`min-w-[38px] min-h-[38px] px-2.5 rounded-xl flex items-center justify-center transition-colors duration-150 cursor-pointer font-bold text-xs tabular-nums ${
                          inCart
                            ? 'bg-[#D4AF37] text-[#0F1012]'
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
                        <span className="text-[11px] font-semibold text-[#D4AF37] leading-none">Offline Terkunci</span>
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
