import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Pencil,
  X, 
  AlertCircle,
  Scissors
} from 'lucide-react';
import { Treatment } from '../types';
import { CategoryFilterPopover } from './ui/CategoryFilterPopover';
import { formatRibuanInput, parseRibuanInput } from '../utils/formatCurrencyInput';

interface ServiceCatalogViewProps {
  treatments: Treatment[];
  onAddTreatment: (layanan: Treatment) => Promise<void> | void;
  onUpdateTreatment?: (layanan: Treatment) => Promise<void> | void;
  onDeleteTreatment: (id: string) => void;
  userRole?: string;
}

export default function ServiceCatalogView({ treatments, onAddTreatment, onUpdateTreatment, onDeleteTreatment, userRole }: ServiceCatalogViewProps) {
  const PAGE_SIZE = 24;
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingTreatment, setEditingTreatment] = useState<Treatment | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(['Hair Care', 'Reflexology', 'Body Massage']);
    treatments.forEach((t) => {
      const cat = (t.kategori || '').trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [treatments]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchTerm, activeCategory]);

  // Form states
  const [formData, setFormData] = useState<{
    nama_layanan: string;
    kategori: string;
    harga_jual: number | '';
    duration: number;
    description: string;
  }>({
    nama_layanan: '',
    kategori: 'Hair Care',
    harga_jual: '',
    duration: 60,
    description: ''
  });

  // Handle inputs
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'harga_jual' || name === 'duration' 
        ? (value === '' ? '' : Number(value)) 
        : value
    }));
  };

  // Check validation error
  const isPriceInvalid = formData.harga_jual === '' || Number(formData.harga_jual) <= 0;
  const showPriceError = formData.harga_jual !== '' && Number(formData.harga_jual) <= 0;

  // Search & Filter Memo
  const filteredTreatments = useMemo(() => {
    return treatments.filter(t => {
      const cat = (t.kategori || '').trim();
      const matchesSearch = t.nama_layanan.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            cat.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = activeCategory === 'Semua' || cat === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [treatments, activeCategory, searchTerm]);

  // Form Submit handler (Add or Edit)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPriceInvalid || submitLockRef.current) return;

    submitLockRef.current = true;
    const payload: Treatment = {
      ...(editingTreatment || {}),
      id: editingTreatment ? editingTreatment.id : crypto.randomUUID(),
      nama_layanan: formData.nama_layanan.trim() || 'Signature Layanan',
      kategori: formData.kategori,
      harga_jual: Number(formData.harga_jual),
      duration: Number(formData.duration) || 60,
      description: formData.description.trim() || 'Premium layanan service.',
      availableOffline: editingTreatment?.availableOffline ?? true,
      icon: formData.kategori === 'Hair Care' ? 'content_cut' : formData.kategori === 'Reflexology' ? 'spa' : 'face'
    };

    try {
      setIsSaving(true);
      setSubmitError(null);
      if (editingTreatment && onUpdateTreatment) {
        await onUpdateTreatment(payload);
      } else {
        await onAddTreatment(payload);
      }
      setIsDrawerOpen(false);
      setEditingTreatment(null);
      
      setFormData({
        nama_layanan: '',
        kategori: 'Hair Care',
        harga_jual: '',
        duration: 60,
        description: ''
      });
    } catch (err: any) {
      console.error("Gagal menyimpan layanan ke Supabase:", err);
      setSubmitError(err.message || 'Gagal menyimpan layanan ke server cloud.');
    } finally {
      submitLockRef.current = false;
      setIsSaving(false);
    }
  };

  const handleOpenDrawer = () => {
    setEditingTreatment(null);
    setSubmitError(null);
    setIsSaving(false);
    setFormData({
      nama_layanan: '',
      kategori: 'Hair Care',
      harga_jual: '',
      duration: 60,
      description: ''
    });
    setIsDrawerOpen(true);
  };

  const handleOpenEditDrawer = (layanan: Treatment) => {
    setEditingTreatment(layanan);
    setSubmitError(null);
    setIsSaving(false);
    setFormData({
      nama_layanan: layanan.nama_layanan,
      kategori: (layanan.kategori || '').trim() || 'Hair Care',
      harga_jual: layanan.harga_jual,
      duration: layanan.duration || 60,
      description: layanan.description || ''
    });
    setIsDrawerOpen(true);
  };

  return (
    <div className="space-y-5 font-sans" id="service-catalog-view">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#181A1F] rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] border border-white/10">
        <div>
          <h2 className="text-lg font-bold text-zinc-100 tracking-tight">Katalog Layanan</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Kelola detail layanan, kategori, durasi, dan harga jual.</p>
        </div>

        {userRole !== 'Terapis' ? (
          <button 
            onClick={handleOpenDrawer}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] transition-colors font-semibold rounded-xl text-xs cursor-pointer h-9"
          >
            <Plus className="w-4 h-4" />
            Tambah Layanan
          </button>
        ) : (
          <div className="text-xs bg-[#22252C] text-zinc-400 border border-white/10 px-3 py-2 rounded-xl font-medium opacity-60 self-end">
            Katalog terkunci (Mode Kapster)
          </div>
        )}
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37] w-4 h-4" />
          <input 
            type="text"
            placeholder="Cari layanan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[42px] bg-[#181A1F] border border-white/10 rounded-xl py-2 pl-10 pr-4 text-xs font-medium focus:outline-none focus:border-[#D4AF37] text-zinc-100 placeholder:text-zinc-400"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0">
          <CategoryFilterPopover
            treatments={treatments}
            activeCategory={activeCategory}
            onChange={setActiveCategory}
            align="right"
          />
          <div className="flex items-center gap-2.5 text-xs whitespace-nowrap">
            <span className="font-medium text-zinc-400 tabular-nums">
              {filteredTreatments.length} layanan
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Siap Offline
            </span>
          </div>
        </div>
      </div>

      {/* Grid of Layanan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredTreatments.slice(0, visibleCount).map((layanan) => (
          <div 
            key={layanan.id} 
            className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-[#D4AF37]/40 transition-colors duration-150 relative group flex flex-col justify-between gap-2.5"
          >
            <div className="space-y-1.5">
              <div className="flex justify-between items-center gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] text-[11px] font-medium px-2 py-0.5 rounded-md truncate">
                    {layanan.kategori}
                  </span>
                  {layanan.duration ? (
                    <span className="text-[11px] text-[var(--nc-text-muted)] tabular-nums flex-shrink-0">
                      {layanan.duration} mnt
                    </span>
                  ) : null}
                </div>

                {userRole !== 'Terapis' && (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {onUpdateTreatment && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditDrawer(layanan)}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-zinc-400 hover:text-[#D4AF37] rounded-lg hover:bg-[#22252C] cursor-pointer transition-colors"
                        title="Edit Layanan"
                        aria-label={`Edit ${layanan.nama_layanan}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button 
                      type="button"
                      onClick={() => onDeleteTreatment(layanan.id)}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center text-rose-500 hover:text-white rounded-lg hover:bg-rose-500 cursor-pointer transition-colors"
                      title="Hapus Layanan"
                      aria-label={`Hapus ${layanan.nama_layanan}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <h3 className="text-sm font-bold text-zinc-100 leading-snug line-clamp-2">
                {layanan.nama_layanan}
              </h3>

              {layanan.description ? (
                <p className="text-xs text-[var(--nc-text-muted)] leading-relaxed line-clamp-2">
                  {layanan.description}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-[15px] font-semibold text-[#D4AF37] tabular-nums">
                Rp {layanan.harga_jual.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        ))}

        {filteredTreatments.length === 0 && (
          <div className="col-span-full py-16 text-center text-xs text-zinc-400 font-semibold">
            Tidak ada katalog layanan yang ditemukan untuk kategori "{activeCategory}".
          </div>
        )}
      </div>

      {/* Load More Controls */}
      {visibleCount < filteredTreatments.length && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-white/10">
          <p className="text-xs font-medium text-zinc-400 tabular-nums">
            Menampilkan {Math.min(visibleCount, filteredTreatments.length)} dari {filteredTreatments.length} layanan
          </p>
          <button
            type="button"
            onClick={() => setVisibleCount(filteredTreatments.length)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#181A1F] border border-white/10 text-zinc-200 hover:border-[#D4AF37]/50 hover:text-zinc-100 text-xs font-semibold tabular-nums transition-colors cursor-pointer"
          >
            Tampilkan semua ({filteredTreatments.length - visibleCount} layanan lagi)
          </button>
        </div>
      )}

      {/* Drawer Overlay Modal */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="absolute inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity" 
            onClick={() => setIsDrawerOpen(false)}
          />

          {/* Form Panel */}
          <div className="relative w-full max-w-[460px] h-full bg-[#181A1F] shadow-sm flex flex-col border-l border-white/10 rounded-none md:rounded-l-2xl overflow-hidden anim-slide-in">
            {/* Header */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-[#181A1F]">
              <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Scissors className="w-5 h-5 text-[#D4AF37]" />
                {editingTreatment ? 'Edit Layanan' : 'Tambah Layanan Baru'}
              </h2>
              <button 
                type="button"
                aria-label="Tutup panel layanan"
                onClick={() => setIsDrawerOpen(false)}
                className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-100 transition-colors rounded-xl hover:bg-[#22252C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-xs">
                {submitError && (
                  <div className="status-error border p-3.5 rounded-xl font-semibold flex flex-col gap-1 mt-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <AlertCircle className="w-4 h-4" />
                      Gagal menyimpan
                    </span>
                    <p className="text-xs font-medium leading-relaxed">{submitError}</p>
                  </div>
                )}

                {/* Field: Service Name */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Nama Layanan *</label>
                  <input 
                    type="text"
                    required
                    name="nama_layanan"
                    value={formData.nama_layanan}
                    onChange={handleInputChange}
                    placeholder="Contoh: Signature Haircut"
                    className="w-full bg-[#22252C] border border-white/10 rounded-xl px-4 py-3 font-medium text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                  />
                </div>

                {/* Field: Category */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Kategori *</label>
                  <select 
                    name="kategori"
                    value={formData.kategori}
                    onChange={handleInputChange}
                    className="w-full bg-[#22252C] border border-white/10 rounded-xl px-4 py-3 font-medium text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors cursor-pointer"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Field: Price */}
                <div className="space-y-1.5 relative">
                  <label className={`block text-xs font-medium ${showPriceError ? 'text-red-500' : 'text-zinc-100'}`}>
                    Harga Jual (IDR) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D4AF37] font-bold text-xs">Rp</span>
                    <input 
                      type="text"
                      inputMode="numeric"
                      name="harga_jual"
                      required
                      placeholder="0"
                      value={formatRibuanInput(formData.harga_jual)}
                      onChange={(e) => {
                        const clean = parseRibuanInput(e.target.value);
                        setFormData(prev => ({ ...prev, harga_jual: clean === '' ? '' : Number(clean) }));
                      }}
                      className={`w-full min-h-[44px] rounded-xl pl-10 pr-10 py-2.5 text-xs font-semibold tabular-nums focus:outline-none transition-all ${
                        showPriceError 
                          ? 'bg-red-500/10 border border-red-500/60 text-red-400 focus:ring-2 focus:ring-red-500/20' 
                          : 'bg-[#22252C] focus:bg-[#181A1F] border border-white/10 text-zinc-100 focus:border-[#D4AF37]'
                      }`}
                    />
                    {showPriceError && (
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-red-500">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                  {showPriceError && (
                    <p className="text-xs status-error border p-3 rounded-xl mt-1.5 font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      Harga mustahil: Nilai minus atau nol dilarang oleh aturan katalog.
                    </p>
                  )}
                </div>

                {/* Field: Duration */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Durasi Pengerjaan (Menit)</label>
                  <input 
                    type="number"
                    name="duration"
                    value={formData.duration}
                    onChange={handleInputChange}
                    placeholder="60"
                    className="w-full bg-[#22252C] border border-white/10 rounded-xl px-4 py-3 text-xs font-medium tabular-nums text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                  />
                </div>

                {/* Field: Description */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Deskripsi Layanan</label>
                  <textarea 
                    name="description"
                    rows={3}
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Masukkan deskripsi teknik kerja..."
                    className="w-full bg-[#22252C] border border-white/10 rounded-xl px-4 py-3 text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] resize-none transition-colors"
                  />
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="px-6 py-4 border-t border-white/10 flex justify-end gap-3 bg-[#181A1F]">
                <button 
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs text-zinc-300 border border-white/10 hover:bg-[#22252C] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={isPriceInvalid || isSaving}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors ${
                    isPriceInvalid || isSaving
                      ? 'bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] border border-[var(--nc-border)] cursor-not-allowed' 
                      : 'bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] cursor-pointer'
                  }`}
                >
                  {isSaving ? 'Menyimpan...' : editingTreatment ? 'Simpan Perubahan' : 'Simpan Layanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
