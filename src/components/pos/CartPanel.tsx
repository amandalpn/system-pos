import React from 'react';
import { Trash2, FileText, AlertCircle, CloudOff, Camera, CheckCircle, Info, ShoppingBag, Loader2, Plus, Minus } from 'lucide-react';
import { CartItem, Customer, Discount, Therapist, Treatment } from '../../types';
import PaymentSelector from './PaymentSelector';

interface CartPanelProps {
  cart: CartItem[];
  addToCart?: (treatment: Treatment) => void;
  removeFromCart: (treatmentId: string) => void;
  subtotal: number;
  discountAmount: number;
  activeDiscount: Discount | null;
  grandTotal: number;
  activeCustomer: Customer;
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  customers: Customer[];
  CHECKOUT_V2_ENABLED: boolean;
  isCheckoutDisabled: boolean;
  isCheckingOut?: boolean;
  hasPendingClose: boolean;
  hasMissingCapster?: boolean;
  requiresOfflineVerification: boolean;
  offlineVerificationMode: 'sender' | 'photo';
  setOfflineVerificationMode: (mode: 'sender' | 'photo') => void;
  senderName: string;
  setSenderName: (name: string) => void;
  compressedImageMeta: { originalSizeKB: number; sizeKB: number; base64: string } | null;
  isCompressing: boolean;
  triggerFileSelect: () => void;
  handleCheckout: () => void;
  paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
  setPaymentMethod: (method: 'Cash' | 'QRIS' | 'Bank Transfer') => void;
  isOnline: boolean;
  therapists?: Therapist[];
  updateCartItemCapster?: (treatmentId: string, capsterId: string, capsterName: string) => void;
}

export default function CartPanel({
  cart,
  addToCart,
  removeFromCart,
  subtotal,
  discountAmount,
  activeDiscount,
  grandTotal,
  activeCustomer,
  selectedCustomerId,
  setSelectedCustomerId,
  customers,
  CHECKOUT_V2_ENABLED,
  isCheckoutDisabled,
  isCheckingOut = false,
  hasPendingClose,
  hasMissingCapster = false,
  requiresOfflineVerification,
  offlineVerificationMode,
  setOfflineVerificationMode,
  senderName,
  setSenderName,
  compressedImageMeta,
  isCompressing,
  triggerFileSelect,
  handleCheckout,
  paymentMethod,
  setPaymentMethod,
  isOnline,
  therapists = [],
  updateCartItemCapster,
}: CartPanelProps) {
  
  // Get dynamic loyalty tier badge classes (neutral Charcoal Pine & Warm Sand)
  const getTierGradient = (tier: string) => {
    switch (tier) {
      case 'Platinum':
        return 'bg-[#22252C] text-[#D4AF37] border border-[#D4AF37]/40';
      case 'Gold':
        return 'bg-[#22252C] text-zinc-100 border border-white/15';
      case 'Silver':
      default:
        return 'bg-[#14161A] text-zinc-300 border border-white/10';
    }
  };

  return (
    <aside className="w-full flex-shrink-0 flex flex-col h-full min-h-0 bg-[#181A1F] border border-white/10 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden font-sans">
      
      {/* Customer Header Selector */}
      <div className="p-4 border-b border-white/10 bg-[#14161A] space-y-3">
        {CHECKOUT_V2_ENABLED ? (
          <div className="p-3 bg-[#D4AF37]/10 border border-[#D4AF37]/25 rounded-xl flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#D4AF37] mt-0.5 flex-shrink-0" />
            <span className="text-[10px] font-semibold text-zinc-200 leading-relaxed">
              Checkout Cepat Aktif — Data pelanggan dapat ditambahkan setelah transaksi selesai.
            </span>
          </div>
        ) : (
          <div className="flex justify-between items-center">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-zinc-100 truncate">{activeCustomer.name}</h3>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="text-[10px] font-bold bg-[#22252C] px-2.5 py-1.5 rounded-lg border border-white/10 text-zinc-200 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <span className={`mt-1.5 inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md ${getTierGradient(activeCustomer.tier)}`}>
                Member {activeCustomer.tier}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-3.5">
        {cart.length > 0 ? (
          cart.map((item) => (
            <div key={item.treatment.id} className="border-b border-white/10 pb-3 space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0 pr-2">
                  <h4 className="text-xs font-bold text-zinc-100 truncate leading-normal">{item.treatment.nama_layanan}</h4>
                  <p className="text-[11px] text-zinc-400 mt-1 font-semibold">
                    {item.quantity} x Rp {item.treatment.harga_jual.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="text-right flex flex-col items-end flex-shrink-0 ml-2">
                  <span className="text-xs font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
                    Rp {(item.treatment.harga_jual * item.quantity).toLocaleString('id-ID')}
                  </span>
                  <div className="flex items-center gap-1 mt-2">
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.treatment.id)}
                      aria-label={item.quantity > 1 ? 'Kurangi jumlah' : 'Hapus layanan'}
                      className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        item.quantity > 1
                          ? 'bg-[#22252C] border-white/10 text-zinc-200 hover:border-[#D4AF37]'
                          : 'bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/20'
                      }`}
                    >
                      {item.quantity > 1 ? <Minus className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                    <span className="min-w-[24px] text-center text-xs font-bold tabular-nums text-zinc-100">
                      {item.quantity}
                    </span>
                    {addToCart && (
                      <button
                        type="button"
                        onClick={() => addToCart(item.treatment)}
                        aria-label="Tambah jumlah"
                        className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#22252C] border border-white/10 text-zinc-200 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {updateCartItemCapster && (
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-medium text-zinc-400 flex-shrink-0">
                    Kapster:
                  </label>
                  <select
                    value={item.capster_id || ''}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      const found = therapists.find((t) => t.id === selectedId);
                      updateCartItemCapster(item.treatment.id, selectedId, found?.nama || '');
                    }}
                    className="flex-1 min-h-[40px] bg-[#22252C] border border-white/10 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] cursor-pointer"
                  >
                    <option value="">Belum dipilih</option>
                    {therapists.map((capster) => (
                      <option key={capster.id} value={capster.id}>
                        {capster.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#22252C] border border-white/10 flex items-center justify-center text-[#D4AF37]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="max-w-[200px]">
              <span className="font-bold text-zinc-100 block text-xs">Keranjang Kosong</span>
              <span className="text-[11px] text-zinc-400 font-medium block mt-1 leading-relaxed">
                Pilih layanan dari katalog di sebelah kiri untuk menambah ke keranjang.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Pricing Summary */}
      <div className="p-4 bg-[#14161A] border-t border-white/10 space-y-2 text-xs font-semibold">
        <div className="flex justify-between items-center gap-2">
          <span className="text-zinc-400 font-normal truncate">Subtotal</span>
          <span className="font-semibold tabular-nums text-zinc-200 whitespace-nowrap text-right flex-shrink-0">
            Rp {subtotal.toLocaleString('id-ID')}
          </span>
        </div>
        {discountAmount > 0 && activeDiscount && (
          <div className="flex justify-between items-center text-emerald-400 gap-2">
            <span className="font-normal truncate">
              Diskon ({activeDiscount.nama})
            </span>
            <span className="font-semibold tabular-nums whitespace-nowrap text-right flex-shrink-0">
              - Rp {discountAmount.toLocaleString('id-ID')}
            </span>
          </div>
        )}
        <div className="pt-2.5 border-t border-white/10 flex justify-between items-center gap-2">
          <span className="text-sm font-bold text-zinc-100 truncate">Total Akhir</span>
          <span className="text-base font-bold text-[#D4AF37] tabular-nums whitespace-nowrap text-right flex-shrink-0">
            Rp {grandTotal.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* Payment Selection */}
      <PaymentSelector
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
      />

      {/* Offline Verification */}
      {requiresOfflineVerification && (
        <div className="border-t border-white/10 bg-[#181A1F]">
          <div className="flex items-center gap-2 px-4 py-2 status-warning border-b">
            <CloudOff className="w-3.5 h-3.5 flex-shrink-0" />
            <p className="text-[10px] font-bold leading-tight">
              Mode Offline Aktif — Verifikasi pembayaran diperlukan.
            </p>
          </div>

          {/* Verification Option Toggles */}
          <div className="flex border-b border-white/10 bg-[#14161A]">
            <button
              type="button"
              onClick={() => setOfflineVerificationMode('sender')}
              className={`flex-1 min-h-[40px] py-2 text-[11px] font-semibold text-center border-b-2 transition-colors cursor-pointer ${
                offlineVerificationMode === 'sender'
                  ? 'border-[#D4AF37] text-[#D4AF37] bg-[#181A1F]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Opsi A: Nama Pengirim
            </button>
            <button
              type="button"
              onClick={() => setOfflineVerificationMode('photo')}
              className={`flex-1 min-h-[40px] py-2 text-[11px] font-semibold text-center border-b-2 transition-colors cursor-pointer ${
                offlineVerificationMode === 'photo'
                  ? 'border-[#D4AF37] text-[#D4AF37] bg-[#181A1F]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Opsi B: Bukti Transfer
            </button>
          </div>

          <div className="p-4">
            {offlineVerificationMode === 'sender' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Nama Pengirim Rekening
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className={`w-full bg-[#22252C] border rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#D4AF37] transition-all text-zinc-100 placeholder-zinc-500 ${
                    senderName.trim().length === 0 ? 'border-red-400/60' : 'border-white/10'
                  }`}
                  placeholder="Contoh: BCA Dian / Atas Nama Budi..."
                />
                {senderName.trim().length === 0 && (
                  <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Wajib diisi untuk verifikasi offline.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  onClick={triggerFileSelect}
                  className="border-2 border-dashed border-white/15 rounded-xl p-4 text-center cursor-pointer hover:bg-white/5 transition-all flex flex-col items-center justify-center gap-1.5 h-24"
                >
                  {isCompressing ? (
                    <div className="space-y-1 text-center animate-pulse">
                      <span className="text-[11px] font-semibold text-[#D4AF37]">Mengompresi gambar...</span>
                    </div>
                  ) : compressedImageMeta ? (
                    <div className="flex items-center gap-2 text-left w-full">
                      <div className="w-10 h-10 rounded border border-white/10 bg-zinc-800 flex-shrink-0 overflow-hidden">
                        <img src={compressedImageMeta.base64} alt="Compressed preview" className="object-cover w-full h-full" referrerPolicy="no-referrer" />
                      </div>
                      <div className="flex-1 min-w-0 text-[10px]">
                        <span className="font-bold text-zinc-100 truncate block">receipt_800x600.jpg</span>
                        <div className="flex gap-2 text-[9px] text-zinc-400 mt-0.5">
                          <span className="line-through">{(compressedImageMeta.originalSizeKB / 1024).toFixed(1)}MB</span>
                          <span className="text-emerald-400 font-bold">{compressedImageMeta.sizeKB}KB</span>
                        </div>
                      </div>
                      <div className="status-success border px-2 py-0.5 rounded text-[8px] font-bold">
                        &lt;150KB
                      </div>
                    </div>
                  ) : (
                    <>
                      <Camera className="w-5 h-5 text-[#D4AF37]" />
                      <span className="text-xs font-semibold text-zinc-200">Ambil / Unggah Foto Struk</span>
                      <span className="text-[9px] text-zinc-400">Max 800x600px, Auto-kompresi</span>
                    </>
                  )}
                </div>

                {!compressedImageMeta && !isCompressing && (
                  <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Foto bukti transfer wajib diunggah.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cash Offline Notice */}
      {!isOnline && paymentMethod === 'Cash' && (
        <div className="border-t px-4 py-2.5 status-success flex items-center gap-2">
          <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <p className="text-[10px] font-semibold">
            Tunai (Cash) offline tidak membutuhkan verifikasi. Transaksi disimpan ke antrean lokal.
          </p>
        </div>
      )}

      {/* Checkout Execution Button */}
      <div className="p-4 pt-3 bg-[#14161A] border-t border-white/10">
        <button
          onClick={handleCheckout}
          disabled={isCheckoutDisabled || isCheckingOut}
          id="checkout-btn"
          className={`w-full min-h-[48px] py-3.5 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 ${
            isCheckoutDisabled || isCheckingOut
              ? 'bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] border border-[var(--nc-border)] cursor-not-allowed'
              : 'bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] active:scale-[0.99] cursor-pointer'
          }`}
        >
          {isCheckingOut ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              Memproses...
            </>
          ) : (
            <>
              <FileText className="w-4 h-4 flex-shrink-0" />
              Bayar &amp; Cetak Struk
            </>
          )}
        </button>
        {hasPendingClose ? (
          <p className="text-center text-[11px] text-red-400 font-semibold mt-2 flex items-center justify-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 text-red-400" />
            Shift ditutup, menunggu sinkronisasi offline.
          </p>
        ) : hasMissingCapster && cart.length > 0 ? (
          <p className="text-center text-[11px] text-amber-500 font-medium mt-2 flex items-center justify-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            Pilih kapster pada setiap layanan di keranjang terlebih dahulu.
          </p>
        ) : isCheckoutDisabled && cart.length > 0 ? (
          <p className="text-center text-[11px] text-red-400 font-semibold mt-2">
            Isi verifikasi pembayaran offline.
          </p>
        ) : null}
      </div>

    </aside>
  );
}
