import React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, FileText, Phone, Instagram, MapPin, MessageCircle, AlertCircle, Receipt, X } from 'lucide-react';
import { CartItem, Customer, Discount, CashShift } from '../../types';
import { verifyOwnerVoidPin } from '../../utils/voidPin';
import { formatRibuanInput, parseRibuanInput } from '../../utils/formatCurrencyInput';

function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeShift: CashShift | null;
  capturedCustomerName: string;
  activeCustomer: Customer;
  CHECKOUT_V2_ENABLED: boolean;
  paymentMethod: 'Cash' | 'QRIS' | 'Bank Transfer';
  isOnline: boolean;
  offlineVerificationMode: 'sender' | 'photo';
  senderName: string;
  cart: CartItem[];
  subtotal: number;
  discountAmount: number;
  activeDiscount: Discount | null;
  grandTotal: number;
  showVoidInput: boolean;
  setShowVoidInput: (show: boolean) => void;
  voidReason: string;
  setVoidReason: (reason: string) => void;
  handleVoidTransaction: () => void;
  isVoiding: boolean;
  transactionId?: string | null;
  defaultWhatsApp?: string;
  isReprint?: boolean;
  transactionDate?: string | null;
  allowVoid?: boolean;
}

export default function ReceiptModal({
  isOpen,
  onClose,
  activeShift,
  capturedCustomerName,
  activeCustomer,
  CHECKOUT_V2_ENABLED,
  paymentMethod,
  isOnline,
  offlineVerificationMode,
  senderName,
  cart,
  subtotal,
  discountAmount,
  activeDiscount,
  grandTotal,
  showVoidInput,
  setShowVoidInput,
  voidReason,
  setVoidReason,
  handleVoidTransaction,
  isVoiding,
  transactionId = null,
  defaultWhatsApp = '',
  isReprint = false,
  transactionDate = null,
  allowVoid,
}: ReceiptModalProps) {
  // State to capture actual cash received from customer, optional WhatsApp, & receipt paper size
  const [customCashPaid, setCustomCashPaid] = React.useState<string>('');
  const [whatsappNumber, setWhatsappNumber] = React.useState<string>('');
  const [ownerPin, setOwnerPin] = React.useState<string>('');
  const [pinError, setPinError] = React.useState<string>('');
  const [paperSize, setPaperSize] = React.useState<'58mm' | '80mm'>(() => {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('noircut_receipt_paper_size');
      if (saved === '80mm' || saved === '58mm') return saved;
    }
    return '58mm';
  });

  const handlePaperSizeChange = (size: '58mm' | '80mm') => {
    setPaperSize(size);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('noircut_receipt_paper_size', size);
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      const initialPhone =
        defaultWhatsApp ||
        (activeCustomer?.phone && activeCustomer.phone !== '000000000000'
          ? activeCustomer.phone
          : '');
      setWhatsappNumber(initialPhone);
      setCustomCashPaid('');
      setOwnerPin('');
      setPinError('');
    }
  }, [isOpen, defaultWhatsApp, activeCustomer?.phone]);

  if (!isOpen) return null;

  const currentCustomerName = CHECKOUT_V2_ENABLED ? capturedCustomerName : activeCustomer.name;
  const kasirName = (activeShift?.operator_name || 'Front Desk').toUpperCase();
  const parsedTxDate = transactionDate ? new Date(transactionDate) : new Date();
  const effectiveDate = !isNaN(parsedTxDate.getTime()) ? parsedTxDate : new Date();
  const formattedDate = effectiveDate.toLocaleString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const formattedTime = effectiveDate.toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
  const receiptNo = transactionId
    ? `#${transactionId.slice(0, 8).toUpperCase()}`
    : `10${activeShift?.id || 245}`;
  const paymentLabel =
    paymentMethod === 'Cash'
      ? 'Tunai'
      : paymentMethod === 'Bank Transfer'
        ? 'Transfer Bank'
        : 'QRIS';
  const canShowVoid = allowVoid ?? !isReprint;
  
  // Calculate cash & change dynamically based on input, default to grandTotal if empty or non-cash
  const cashPaidVal = !isReprint && customCashPaid ? parseFloat(customCashPaid) : grandTotal;
  const cashPaid = paymentMethod === 'Cash' ? (isNaN(cashPaidVal) ? grandTotal : cashPaidVal) : grandTotal;
  const changeAmount = Math.max(0, cashPaid - grandTotal);

  const handleSendWhatsApp = () => {
    const lines: string[] = [
      '*NOIR CUT BARBERSHOP*',
      `Tanggal: ${formattedDate} ${formattedTime}`,
    ];
    if (transactionId) {
      lines.push(`No. Transaksi: #${transactionId.slice(0, 8).toUpperCase()}`);
    }
    if (currentCustomerName) {
      lines.push(`Pelanggan: ${currentCustomerName}`);
    }
    lines.push(`Kasir: ${kasirName}`);
    lines.push('--------------------------------');

    cart.forEach((item) => {
      const itemTotal = (item.treatment.harga_jual * item.quantity).toLocaleString('id-ID');
      const capsterLabel = item.capster_name ? ` (Kapster: ${item.capster_name})` : '';
      lines.push(`- ${item.treatment.nama_layanan} x${item.quantity}${capsterLabel}: Rp ${itemTotal}`);
    });

    lines.push('--------------------------------');
    if (discountAmount > 0 && activeDiscount) {
      lines.push(`Diskon (${activeDiscount.nama}): -Rp ${discountAmount.toLocaleString('id-ID')}`);
    }
    lines.push(`*Total: Rp ${grandTotal.toLocaleString('id-ID')}*`);
    lines.push(`Metode: ${paymentLabel}`);
    if (paymentMethod === 'Cash') {
      lines.push(`Bayar: Rp ${cashPaid.toLocaleString('id-ID')}`);
      lines.push(`Kembalian: Rp ${changeAmount.toLocaleString('id-ID')}`);
    }
    lines.push('');
    lines.push('Terima kasih atas kunjungan Anda!');

    const normalizedPhone = normalizeWhatsAppNumber(whatsappNumber);
    const encodedText = encodeURIComponent(lines.join('\n'));
    const waUrl = normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;

    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const modalContent = (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 font-sans">
      {/* Backdrop (click outside disabled so cashier does not lose receipt before printing/WA) */}
      <div className="absolute inset-0 bg-black/75 backdrop-blur-md" />
      
      {/* Modal Container */}
      <div className="relative bg-[#181A1F] text-zinc-100 max-w-md md:max-w-3xl w-full rounded-2xl p-4 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.22)] border border-white/10 max-h-[92vh] overflow-y-auto anim-zoom-in">
        
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
              isReprint
                ? 'bg-[#22252C] border-white/10 text-[#D4AF37]'
                : 'status-success'
            }`}>
              {isReprint ? (
                <Receipt className="w-5 h-5" />
              ) : (
                <CheckCircle className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-zinc-100 leading-tight">
                {isReprint ? 'Detail & Cetak Ulang Struk' : 'Transaksi Sukses!'}
              </h3>
              <p className="text-xs text-zinc-400 font-medium mt-0.5">
                {isReprint
                  ? `Nota ${receiptNo} siap dicetak ulang atau dikirim via WhatsApp.`
                  : isOnline
                    ? 'Struk siap dicetak dan data tersinkron ke cloud.'
                    : 'Struk siap dicetak dan data disimpan ke antrean lokal.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal struk"
            className="w-9 h-9 rounded-xl bg-[#22252C] border border-white/10 text-zinc-300 hover:text-zinc-100 flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Print Paper Width Rule */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              @media print {
                #thermal-receipt-area {
                  width: ${paperSize} !important;
                }
                @page {
                  size: ${paperSize} auto;
                  margin: 0;
                }
              }
            `,
          }}
        />

        {/* Two-Column Tablet/Desktop Layout */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-start">

          {/* Left Column: Paper Width Toggle + Thermal Preview */}
          <div className="flex flex-col items-center gap-3 min-w-0 w-full">
            {/* Paper Width Toggle (58mm / 80mm) */}
            <div className="w-full flex items-center justify-between bg-[#22252C] border border-white/10 rounded-xl px-3 py-2 no-print">
              <span className="text-xs font-medium text-zinc-300">
                Lebar Kertas
              </span>
              <div className="flex gap-1 bg-[#181A1F] p-0.5 rounded-lg border border-white/10">
                {(['58mm', '80mm'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handlePaperSizeChange(size)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                      paperSize === size
                        ? 'bg-[#D4AF37] text-[#0F1012]'
                        : 'text-zinc-300 hover:text-zinc-100'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Thermal Simulation (Pure Black & White) */}
            <div className="w-full flex justify-center bg-[#14161A]/50 border border-white/10 rounded-xl p-3 overflow-x-auto">
              <div
                id="thermal-receipt-area"
                className={`${
                  paperSize === '80mm' ? 'w-[300px]' : 'w-[240px]'
                } bg-white border border-zinc-200 rounded-lg text-zinc-950 p-3 select-all relative overflow-hidden transition-all shrink-0`}
                style={{ 
                  boxShadow: 'inset 0 0 0 1px #E4E4E7',
                  fontFamily: 'Georgia, serif' 
                }}
              >
                {/* Header */}
                <div className="flex flex-col items-center mb-2">
                  <h1 className="text-[12px] font-bold text-center uppercase tracking-[0.08em] text-zinc-900 font-serif leading-tight mt-1">
                    NOIR CUT BARBERSHOP
                  </h1>
                  
                  {/* Divider Line */}
                  <div className="w-full h-[0.5px] bg-zinc-900 my-1.5 opacity-70" />

                  {/* Contact Info */}
                  <div className="w-full text-[7.5px] text-zinc-700 leading-relaxed text-center space-y-0.5">
                    <div className="flex items-center justify-center gap-1">
                      <Phone className="w-2.5 h-2.5 shrink-0 text-zinc-800" />
                      <span>+62 812 8114 7726</span>
                    </div>
                    <div className="flex items-center justify-center gap-1">
                      <Instagram className="w-2.5 h-2.5 shrink-0 text-zinc-800" />
                      <span>@noircut.barbershop</span>
                    </div>
                    <div className="flex items-center justify-center gap-0.5 px-1 mt-0.5">
                      <MapPin className="w-2.5 h-2.5 shrink-0 text-zinc-800 mt-0.5 self-start" />
                      <span className="leading-tight text-zinc-600">
                        Jalan Hollywood Boulevard Ruko, Jl. Rodeo Drive No.27 Blok B6, Mekarmukti, Cikarang Utara, Bekasi 17530
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-[0.5px] bg-zinc-900 my-2 opacity-60" />
                  <p className="text-[9px] font-bold tracking-[0.2em] text-zinc-900 font-serif my-0.5">
                    NOTA KASIR
                  </p>
                </div>

                {/* Metadata Section */}
                <div className="w-full border-t border-b border-zinc-900 py-1.5 my-2 space-y-0.5 text-[8.5px] font-mono text-zinc-900">
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>No. Nota</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span className="font-bold">{receiptNo}</span>
                  </div>
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Tanggal</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span>{formattedDate}</span>
                  </div>
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Jam</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span>{formattedTime}</span>
                  </div>
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Kasir</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span className="font-bold">{kasirName}</span>
                  </div>
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Pelanggan</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span className="font-bold break-words" style={{ maxWidth: '142px' }}>{currentCustomerName}</span>
                  </div>
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Status</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span className="font-bold">
                      {isOnline ? 'Tersinkron Cloud' : 'Antrean Lokal'}
                    </span>
                  </div>
                  <div className="flex w-full">
                    <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Metode</span>
                    <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                    <span className="font-bold">{paymentLabel}</span>
                  </div>
                  {!isOnline && paymentMethod !== 'Cash' && (
                    <div className="flex w-full">
                      <span className="inline-block" style={{ width: '68px', flexShrink: 0 }}>Verif.</span>
                      <span className="inline-block text-center" style={{ width: '10px', flexShrink: 0 }}>:</span>
                      <span className="font-medium">
                        {offlineVerificationMode === 'photo' ? 'Bukti Foto' : senderName}
                      </span>
                    </div>
                  )}
                </div>

                {/* Items Table */}
                <table className="w-full border-collapse font-mono text-[8px] text-zinc-900 mt-2">
                  <thead>
                    <tr className="border-t border-b border-zinc-900 font-bold">
                      <th className="text-left py-1 font-bold" style={{ paddingLeft: '1px' }}>LAYANAN</th>
                      <th className="border-l border-zinc-300 border-dotted text-center py-1 font-bold" style={{ width: '24px' }}>QTY</th>
                      <th className="border-l border-zinc-300 border-dotted text-right py-1 pr-1 font-bold" style={{ width: '44px' }}>HARGA</th>
                      <th className="border-l border-zinc-300 border-dotted text-right py-1 pr-1 font-bold" style={{ width: '50px' }}>SUBTOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {cart.map((item, idx) => (
                      <tr key={`${item.treatment.id}-${idx}`} className={idx % 2 === 1 ? 'bg-zinc-50' : ''}>
                        <td className="py-1 text-left align-top pr-1" style={{ paddingLeft: '1px' }}>
                          <div className="leading-tight break-words font-medium">{item.treatment.nama_layanan}</div>
                          {item.capster_name && (
                            <div className="text-[7px] text-zinc-600 leading-tight mt-0.5">
                              Kapster: {item.capster_name}
                            </div>
                          )}
                        </td>
                        <td className="border-l border-zinc-300 border-dotted text-center align-middle font-bold" style={{ width: '24px' }}>
                          {item.quantity}
                        </td>
                        <td className="border-l border-zinc-300 border-dotted text-right pr-1 align-middle text-zinc-700" style={{ width: '44px' }}>
                          {item.treatment.harga_jual.toLocaleString('id-ID')}
                        </td>
                        <td className="border-l border-zinc-300 border-dotted text-right pr-1 align-middle font-bold" style={{ width: '50px' }}>
                          {(item.treatment.harga_jual * item.quantity).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Totals Section */}
                <div className="border-t border-zinc-900 mt-1 pt-1.5 space-y-1 text-[8.5px] font-mono">
                  <div className="flex justify-between items-center text-zinc-700">
                    <span>SUBTOTAL</span>
                    <span className="font-medium text-zinc-900">Rp {subtotal.toLocaleString('id-ID')}</span>
                  </div>
                  {discountAmount > 0 && activeDiscount && (
                    <div className="flex justify-between items-center text-zinc-700">
                      <span>DISKON ({activeDiscount.nama})</span>
                      <span className="font-bold text-zinc-950">- Rp {discountAmount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  
                  <div className="border-t border-zinc-900 border-double pt-1.5 mt-1 text-[10px] font-bold flex justify-between items-center text-zinc-950 font-serif">
                    <span>TOTAL</span>
                    <span>Rp {grandTotal.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                {/* Payment Info details */}
                <div className="border-t border-zinc-900 border-dotted mt-2 pt-1.5 space-y-1 text-[8.5px] font-mono text-zinc-700">
                  <div className="flex justify-between items-center">
                    <span>{paymentLabel}</span>
                    <span className="font-medium text-zinc-900">Rp {cashPaid.toLocaleString('id-ID')}</span>
                  </div>
                  {paymentMethod === 'Cash' && (
                    <div className="flex justify-between items-center">
                      <span>Kembalian</span>
                      <span className="font-bold text-zinc-950">Rp {changeAmount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </div>

                {/* Footer Branding & Greetings */}
                <div className="border-t border-zinc-900 border-dotted mt-3 pt-2 text-center text-[7.5px] text-zinc-600 space-y-1.5">
                  <div className="flex flex-col items-center">
                    <p className="font-serif italic text-[10px] font-bold text-zinc-900 leading-none">Terima Kasih</p>
                    <p className="text-[8px] font-semibold text-zinc-700 leading-tight mt-0.5">Atas Kunjungan Anda!</p>
                  </div>
                  <div className="text-[7.5px] leading-tight space-y-0.5 pt-1 border-t border-zinc-200 border-dotted font-serif">
                    <p className="font-medium text-zinc-800">Instagram: @noircut.barbershop</p>
                    <p className="font-medium text-zinc-800">Layanan Pelanggan: 0812-8114-7726</p>
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* Right Column: Actions & Inputs */}
          <div className="flex flex-col gap-3 min-w-0 no-print font-sans">
            {/* Uang Diterima Input for Cash Checkout (hidden in reprint mode) */}
            {!isReprint && paymentMethod === 'Cash' && (
              <div className="bg-[#22252C] border border-white/10 rounded-2xl p-3.5 space-y-2.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-zinc-300 block">
                    Jumlah uang diterima
                  </label>
                  <span className="text-xs font-semibold tabular-nums text-[#D4AF37]">
                    Kembali: Rp {changeAmount.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#D4AF37]">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatRibuanInput(customCashPaid)}
                    onChange={(e) => setCustomCashPaid(parseRibuanInput(e.target.value))}
                    placeholder={formatRibuanInput(grandTotal)}
                    className="w-full min-h-[44px] text-xs py-2.5 pl-8 pr-3 rounded-xl border border-white/10 bg-[#181A1F] focus:outline-none focus:border-[#D4AF37] text-zinc-100 font-semibold tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setCustomCashPaid(grandTotal.toString())}
                    className="min-h-[40px] px-2 py-1.5 text-xs font-semibold bg-[#D4AF37] text-[#0F1012] rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
                  >
                    Uang Pas
                  </button>
                  {[50000, 100000, 200000].map((nominal) => (
                    <button
                      key={nominal}
                      type="button"
                      onClick={() => setCustomCashPaid(nominal.toString())}
                      className="min-h-[40px] px-2 py-1.5 text-xs font-semibold tabular-nums bg-[#181A1F] border border-white/10 text-zinc-200 rounded-xl hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
                    >
                      Rp {(nominal / 1000).toFixed(0)}rb
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input WhatsApp Pelanggan (Opsional) */}
            <div className="bg-[#22252C] border border-white/10 rounded-2xl p-3.5 space-y-1.5 text-left">
              <label htmlFor="receipt-whatsapp-input" className="text-xs font-medium text-zinc-300 block">
                Nomor WhatsApp pelanggan (opsional)
              </label>
              <input
                id="receipt-whatsapp-input"
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="081234567890"
                className="w-full min-h-[44px] text-xs py-2.5 px-3 rounded-xl border border-white/10 bg-[#181A1F] focus:outline-none focus:border-[#D4AF37] text-zinc-100 font-medium tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full min-h-[48px] bg-[#D4AF37] text-[#0F1012] font-semibold text-xs py-3 px-3 rounded-xl hover:bg-[#E5C158] cursor-pointer flex justify-center items-center gap-2 transition-colors"
              >
                <FileText className="w-4 h-4 flex-shrink-0" />
                Cetak Struk
              </button>

              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="w-full min-h-[48px] status-success border font-semibold text-xs py-3 px-3 rounded-xl cursor-pointer flex justify-center items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 flex-shrink-0" />
                Kirim via WhatsApp
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] bg-[#22252C] text-zinc-100 border border-white/10 font-semibold text-xs py-3 rounded-xl hover:bg-[#2C303A] cursor-pointer transition-colors"
            >
              {isReprint ? 'Tutup' : 'Tutup & Transaksi Baru'}
            </button>

            {canShowVoid && (
              !showVoidInput ? (
                <button
                  type="button"
                  onClick={() => setShowVoidInput(true)}
                  className="w-full min-h-[44px] bg-red-500/10 text-red-400 font-semibold text-xs py-2.5 rounded-xl hover:bg-red-500/20 transition-colors border border-red-500/25 cursor-pointer"
                >
                  Void Transaksi (Pembatalan)
                </button>
              ) : (
                <div className="bg-[#22252C] border border-white/10 rounded-2xl p-3.5 space-y-3 mt-1 text-left">
                  <p className="text-xs font-semibold text-red-400">
                    Void Transaksi (Wajib PIN Owner)
                  </p>
                  <input
                    type="text"
                    value={voidReason}
                    onChange={(e) => setVoidReason(e.target.value)}
                    placeholder="Alasan void (misal: Salah input item)..."
                    className="w-full min-h-[44px] text-xs p-2.5 rounded-xl border border-white/10 bg-[#181A1F] focus:outline-none focus:border-[#D4AF37] text-zinc-100 font-medium"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={ownerPin}
                    onChange={(e) => {
                      setOwnerPin(e.target.value);
                      if (pinError) setPinError('');
                    }}
                    placeholder="PIN Owner (default: 123456)"
                    className="w-full min-h-[44px] text-xs p-2.5 rounded-xl border border-white/10 bg-[#181A1F] focus:outline-none focus:border-[#D4AF37] text-zinc-100 font-medium tabular-nums"
                  />
                  {pinError && (
                    <p className="text-xs font-semibold text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      {pinError}
                    </p>
                  )}
                  <div className="flex gap-2 font-sans">
                    <button
                      type="button"
                      onClick={() => {
                        setShowVoidInput(false);
                        setOwnerPin('');
                        setPinError('');
                      }}
                      className="flex-1 min-h-[44px] bg-[#181A1F] border border-white/10 text-zinc-200 font-semibold text-xs py-2 rounded-xl cursor-pointer hover:bg-white/5"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!verifyOwnerVoidPin(ownerPin)) {
                          setPinError('PIN Owner salah. Void dibatalkan.');
                          return;
                        }
                        setPinError('');
                        handleVoidTransaction();
                      }}
                      disabled={isVoiding || !voidReason.trim() || !ownerPin.trim()}
                      className="flex-1 min-h-[44px] bg-red-600 text-white font-semibold text-xs py-2 rounded-xl cursor-pointer hover:bg-red-500 disabled:opacity-50"
                    >
                      {isVoiding ? 'Memproses...' : 'Konfirmasi Void'}
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </div>

      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
