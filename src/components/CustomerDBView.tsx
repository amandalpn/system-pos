import React, { useState, useMemo, useRef } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Phone, 
  Mail, 
  FileText,
  User,
  MoreVertical,
  Check,
  AlertCircle,
  Sparkles,
  TrendingUp,
  Award,
  Coins,
  Trash2
} from 'lucide-react';
import { Customer } from '../types';

interface CustomerDBViewProps {
  customers: Customer[];
  onAddCustomer: (customer: Customer) => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer?: (customerId: string) => void;
  userRole?: string;
}

export default function CustomerDBView({ customers, onAddCustomer, onEditCustomer, onDeleteCustomer, userRole }: CustomerDBViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTier, setSelectedTier] = useState('All Tiers');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editCustomerId, setEditCustomerId] = useState<string | null>(null);
  const [activeMenuCustomerId, setActiveMenuCustomerId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);

  // RBAC logic to determine edit/registration privileges based on allowlist
  const canEditCustomer = userRole === 'Owner/Manager' || userRole === 'Kasir/Front Desk';

  // Form states
  const [formData, setFormData] = useState<{
    name: string;
    phone: string;
    email: string;
    notes: string;
    tier: 'Silver' | 'Gold' | 'Platinum';
  }>({
    name: '',
    phone: '',
    email: '',
    notes: '',
    tier: 'Silver'
  });

  const [formSubmitted, setFormSubmitted] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);

  // Stats calculation
  const stats = useMemo(() => {
    const total = customers.length;
    const platinum = customers.filter(c => c.tier === 'Platinum').length;
    const gold = customers.filter(c => c.tier === 'Gold').length;
    const silver = customers.filter(c => c.tier === 'Silver').length;
    const totalVisits = customers.reduce((sum, c) => sum + (c.totalVisits || 0), 0);
    const avgVisits = total > 0 ? (totalVisits / total).toFixed(1) : '0';
    const totalOmset = customers.reduce((sum, c) => sum + (c.totalOmset || 0), 0);
    
    return { total, platinum, gold, silver, avgVisits, totalOmset };
  }, [customers]);

  // Search & Filter Memo
  const filteredCustomers = useMemo(() => {
    return customers.filter(c => {
      const matchesSearch = 
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.phone.includes(searchTerm) ||
        (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesTier = selectedTier === 'All Tiers' || c.tier === selectedTier;
      
      return matchesSearch && matchesTier;
    });
  }, [customers, searchTerm, selectedTier]);

  // Check if phone number is already registered under another customer
  const duplicateCustomer = useMemo(() => {
    if (!formData.phone.trim()) return null;
    const cleanPhone = formData.phone.trim().replace(/\D/g, '');
    
    return customers.find(c => {
      if (editCustomerId && c.id === editCustomerId) return false;
      const existingClean = c.phone.replace(/\D/g, '');
      return existingClean === cleanPhone;
    });
  }, [formData.phone, customers, editCustomerId]);

  // Check if name is already registered (case-insensitive)
  const duplicateNameCustomer = useMemo(() => {
    if (!formData.name.trim()) return null;
    return customers.find(c => {
      if (editCustomerId && c.id === editCustomerId) return false;
      return c.name.toLowerCase().trim() === formData.name.toLowerCase().trim();
    });
  }, [formData.name, customers, editCustomerId]);

  // Advanced Regex Phone validation: starts with '08' and is 10-14 digits
  const isPhoneValid = useMemo(() => {
    const cleanPhone = formData.phone.trim().replace(/\D/g, '');
    return /^08\d{8,12}$/.test(cleanPhone);
  }, [formData.phone]);

  const hasValidationError = !!duplicateCustomer || !isPhoneValid;
  const phoneShowError = phoneTouched && !isPhoneValid && formData.phone.trim().length > 0;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const customerLockRef = useRef(false);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customerLockRef.current || hasValidationError) return;

    customerLockRef.current = true;
    try {
      if (editCustomerId) {
        const existing = customers.find(c => c.id === editCustomerId);
        if (!existing) {
          console.error('Customer not found');
          return;
        }

        const updatedCustomer: Customer = {
          ...existing,
          id: editCustomerId,
          name: formData.name,
          phone: formData.phone.trim().replace(/\D/g, ''),
          tier: formData.tier,
          email: formData.email || undefined,
          notes: formData.notes || undefined,
          totalVisits: existing.totalVisits
        };
        onEditCustomer(updatedCustomer);
      } else {
        const newCustomer: Customer = {
          id: crypto.randomUUID(),
          name: formData.name,
          phone: formData.phone.trim().replace(/\D/g, ''),
          totalVisits: 0,
          joinDate: new Date().toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }),
          tier: formData.tier,
          email: formData.email || undefined,
          notes: formData.notes || undefined
        };
        onAddCustomer(newCustomer);
      }

      setIsDrawerOpen(false);
      setEditCustomerId(null);
      setPhoneTouched(false);
      
      setFormData({
        name: '',
        phone: '',
        email: '',
        notes: '',
        tier: 'Silver'
      });
    } finally {
      customerLockRef.current = false;
    }
  };

  const openNewCustomerDrawer = () => {
    setEditCustomerId(null);
    setPhoneTouched(false);
    setFormData({
      name: '',
      phone: '',
      email: '',
      notes: '',
      tier: 'Silver'
    });
    setIsDrawerOpen(true);
  };

  const openEditCustomerDrawer = (customer: Customer) => {
    setEditCustomerId(customer.id);
    setPhoneTouched(true);
    setFormData({
      name: customer.name,
      phone: customer.phone,
      email: customer.email || '',
      notes: customer.notes || '',
      tier: customer.tier
    });
    setIsDrawerOpen(true);
  };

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
    <div className="space-y-5 font-sans" id="customer-db-view">
      {/* Utility Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#181A1F] rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] border border-white/10">
        <div>
          <h2 className="text-lg font-bold text-zinc-100 tracking-tight">Basis Data Pelanggan &amp; Loyalitas</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Kelola data pelanggan, pantau kunjungan, dan tingkat keanggotaan.</p>
        </div>
        <div className="flex gap-3 w-full sm:w-auto justify-end">
          {canEditCustomer ? (
            <button 
              onClick={openNewCustomerDrawer}
              className="bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] transition-colors font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Pelanggan
            </button>
          ) : (
            <div className="bg-[#22252C] text-zinc-400 border border-white/10 px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 select-none opacity-60">
              <Plus className="w-4 h-4 line-through" />
              Pendaftaran Terbatas (Mode Kapster)
            </div>
          )}
        </div>
      </div>

      {/* Analytics widgets row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Customers */}
        <div className="bg-[#181A1F] p-5 rounded-2xl border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#22252C] flex items-center justify-center text-[#D4AF37]">
            <User className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-zinc-400 block">Total Pelanggan</span>
            <span className="text-lg font-bold text-zinc-100 block tabular-nums">{stats.total}</span>
          </div>
        </div>

        {/* VIP Tier Members */}
        <div className="bg-[#181A1F] p-5 rounded-2xl border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#22252C] flex items-center justify-center text-[#D4AF37]">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-zinc-400 block">Member VIP</span>
            <span className="text-sm font-bold text-zinc-100 block tabular-nums">
              {stats.platinum} Platinum · {stats.gold} Gold
            </span>
          </div>
        </div>

        {/* Average visits */}
        <div className="bg-[#181A1F] p-5 rounded-2xl border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#22252C] flex items-center justify-center text-[#D4AF37]">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-zinc-400 block">Rata-rata Kunjungan</span>
            <span className="text-lg font-bold text-zinc-100 block tabular-nums">{stats.avgVisits}</span>
          </div>
        </div>

        {/* Total Revenue Tracked */}
        <div className="bg-[#181A1F] p-5 rounded-2xl border border-white/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#22252C] flex items-center justify-center text-[#D4AF37]">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-medium text-zinc-400 block">Total Belanja</span>
            <span className="text-xs font-bold text-zinc-100 block tabular-nums truncate max-w-[130px]">
              Rp {stats.totalOmset.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        {/* Table Head — Search & Tier Filter */}
        <div className="p-4 border-b border-white/10 bg-[#14161A] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Tier filter */}
            <div className="relative flex-shrink-0">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
                <Filter className="w-3.5 h-3.5" />
              </span>
              <select 
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value)}
                className="pl-8 pr-8 py-2 bg-[#181A1F] border border-white/10 rounded-xl text-xs focus:outline-none focus:border-[#D4AF37] appearance-none cursor-pointer text-zinc-100 font-semibold min-w-[130px]"
              >
                <option value="All Tiers">Semua Tier</option>
                <option>Platinum</option>
                <option>Gold</option>
                <option>Silver</option>
              </select>
            </div>
            {/* Search */}
            <div className="relative flex-1 max-w-sm min-w-[200px]">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37]">
                <Search className="w-3.5 h-3.5" />
              </span>
              <input 
                type="text"
                placeholder="Cari pelanggan berdasarkan nama, telepon..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#181A1F] border border-white/10 rounded-xl py-2 pl-9 pr-4 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] placeholder:text-zinc-400"
              />
            </div>
          </div>
          <span className="text-xs font-medium text-zinc-300 tabular-nums bg-[#22252C] px-3 py-1.5 rounded-xl border border-white/10 flex-shrink-0">
            Total: {filteredCustomers.length} data
          </span>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#14161A] border-b border-white/10 text-zinc-400">
                <th className="py-3.5 px-6 text-xs font-semibold">Nama Pelanggan</th>
                <th className="py-3.5 px-6 text-xs font-semibold">Nomor Telepon</th>
                <th className="py-3.5 px-6 text-xs font-semibold">Total Kunjungan</th>
                <th className="py-3.5 px-6 text-xs font-semibold">Tier Loyalitas</th>
                <th className="py-3.5 px-6 text-xs font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="nc-row-hover transition-colors group">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${
                          customer.tier === 'Platinum' ? 'bg-[#261C1D] text-white border border-black/10' :
                          customer.tier === 'Gold' ? 'bg-[#22252C] text-[#D4AF37] border border-white/10' : 
                          'bg-[#22252C] text-zinc-200 border border-white/10'
                        }`}>
                          {customer.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-zinc-100">{customer.name}</p>
                          <p className="text-[11px] text-zinc-400 mt-0.5">Bergabung {customer.joinDate}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-xs font-medium text-zinc-300 tabular-nums">
                      {customer.phone}
                    </td>
                    <td className="py-4 px-6 text-xs font-semibold text-zinc-100 tabular-nums">
                      {customer.totalVisits} kunjungan
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${getTierGradient(customer.tier)}`}>
                        {customer.tier}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right relative">
                      {canEditCustomer ? (
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (activeMenuCustomerId === customer.id) {
                              setActiveMenuCustomerId(null);
                              setMenuPosition(null);
                            } else {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setMenuPosition({
                                top: rect.bottom + 6,
                                right: Math.max(16, window.innerWidth - rect.right),
                              });
                              setActiveMenuCustomerId(customer.id);
                            }
                          }}
                          aria-label={`Aksi untuk ${customer.name}`}
                          className="text-[#D4AF37] hover:text-zinc-100 transition-colors p-2 rounded-xl hover:bg-[#14161A] cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-400 font-medium select-none italic">Terbatas</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-zinc-400 font-semibold">
                    Tidak ditemukan hasil yang cocok dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination bar */}
        <div className="px-6 py-3.5 bg-[#14161A] border-t border-white/10 flex justify-between items-center text-xs text-zinc-300 font-semibold">
          <p>Menampilkan 1-{filteredCustomers.length} dari {customers.length} pelanggan</p>
          <div className="flex gap-2">
            <button className="p-1 rounded-lg text-zinc-300 hover:bg-[#14161A] disabled:opacity-30 cursor-pointer" disabled>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button className="p-1 rounded-lg text-zinc-300 hover:bg-[#14161A] cursor-pointer">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Floating Action Menu (outside overflow-hidden table) */}
      {activeMenuCustomerId && menuPosition && (() => {
        const selectedCustomer = customers.find((c) => c.id === activeMenuCustomerId);
        if (!selectedCustomer) return null;
        return (
          <>
            <div
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => {
                setActiveMenuCustomerId(null);
                setMenuPosition(null);
              }}
            />
            <div
              style={{ top: menuPosition.top, right: menuPosition.right }}
              className="fixed w-40 bg-[#181A1F] border border-white/10 rounded-xl shadow-sm py-1 z-50 text-left overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  openEditCustomerDrawer(selectedCustomer);
                  setActiveMenuCustomerId(null);
                  setMenuPosition(null);
                }}
                className="w-full px-4 py-2.5 text-xs font-semibold text-zinc-100 hover:bg-[#22252C] hover:text-[#D4AF37] transition-colors flex items-center gap-2 cursor-pointer border-none text-left"
              >
                Edit Pelanggan
              </button>
              {onDeleteCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveMenuCustomerId(null);
                    setMenuPosition(null);
                    if (window.confirm(`Apakah Anda yakin ingin menghapus pelanggan "${selectedCustomer.name}"?`)) {
                      onDeleteCustomer(selectedCustomer.id);
                    }
                  }}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-[#C85C5C] hover:bg-red-500/10 transition-colors flex items-center gap-2 cursor-pointer border-none text-left border-t border-white/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Pelanggan
                </button>
              )}
            </div>
          </>
        );
      })()}

      {/* Side-Drawer Form Overlay */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="absolute inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity" 
            onClick={() => {
              setIsDrawerOpen(false);
              setEditCustomerId(null);
            }}
          />

          {/* Drawer Panel */}
          <div className="relative w-full md:max-w-[460px] h-full bg-[#181A1F] shadow-sm flex flex-col border-l border-white/10 z-10 rounded-none md:rounded-l-2xl overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center bg-[#181A1F]">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <User className="w-5 h-5 text-[#D4AF37]" />
                {editCustomerId ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
              </h3>
              <button 
                type="button"
                aria-label="Tutup panel pelanggan"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setEditCustomerId(null);
                }}
                className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-100 rounded-xl hover:bg-[#22252C] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body / Form */}
            <form onSubmit={handleFormSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-6 py-5 overflow-y-auto space-y-4 flex-1 text-xs">
                <p className="text-xs font-medium text-zinc-400">
                  Isi informasi lengkap pelanggan di bawah ini untuk didaftarkan ke dalam database manajemen.
                </p>

                {/* Field: Nama Pelanggan */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Nama Pelanggan *</label>
                  <input 
                    type="text" 
                    name="name"
                    required
                    placeholder="Contoh: Budi Santoso"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                  />
                  {duplicateNameCustomer && (
                    <p className="text-xs status-warning border p-3 rounded-xl mt-1.5 font-medium flex items-start gap-1.5 leading-snug">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>Peringatan: Nama &quot;{formData.name}&quot; sudah terdaftar sebagai Member ({duplicateNameCustomer.tier}). Input diperbolehkan, namun disarankan verifikasi ganda nomor HP.</span>
                    </p>
                  )}
                </div>

                {/* Field: Nomor Telepon */}
                <div className="space-y-1.5">
                  <label className={`block text-xs font-medium ${phoneShowError || !!duplicateCustomer ? 'text-red-500' : 'text-zinc-100'}`}>
                    Nomor Telepon *
                  </label>
                  <div className="relative">
                    <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${phoneShowError || !!duplicateCustomer ? 'text-red-500' : 'text-[#D4AF37]'}`}>
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <input 
                      type="tel" 
                      name="phone"
                      required
                      placeholder="081234567890"
                      value={formData.phone}
                      onChange={handleInputChange}
                      onBlur={() => setPhoneTouched(true)}
                      className={`w-full min-h-[44px] pl-9 pr-9 py-2.5 text-xs font-semibold tabular-nums rounded-xl placeholder:text-zinc-400 focus:outline-none transition-all ${
                        phoneShowError || !!duplicateCustomer
                          ? 'bg-red-500/10 border border-red-500/60 text-red-400 focus:ring-2 focus:ring-red-500/20' 
                          : 'bg-[#22252C] focus:bg-[#181A1F] border border-white/10 text-zinc-100 focus:border-[#D4AF37]'
                      }`}
                    />
                    {(phoneShowError || !!duplicateCustomer) && (
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-red-500">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  {phoneShowError && (
                    <p className="text-xs status-error border p-3 rounded-xl mt-1.5 flex items-start gap-1.5 font-medium leading-relaxed">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>Format HP Salah: Harus diawali &quot;08&quot; dan berisi total 10 sampai 14 digit angka saja.</span>
                    </p>
                  )}

                  {duplicateCustomer && (
                    <p className="text-xs status-error border p-3 rounded-xl mt-1.5 flex items-start gap-1.5 font-medium leading-relaxed">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>Bentrok Database: Nomor sudah terdaftar atas nama {duplicateCustomer.name} ({duplicateCustomer.tier}).</span>
                    </p>
                  )}
                </div>

                {/* Field: Email Optional */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Email (Opsional)</label>
                  <input 
                    type="email" 
                    name="email"
                    placeholder="contoh@email.com"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors placeholder:text-zinc-400"
                  />
                </div>

                {/* Field: Loyalty Tier Selection */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Tier Loyalitas</label>
                  <select 
                    name="tier"
                    value={formData.tier}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                  >
                    <option value="Silver">Silver</option>
                    <option value="Gold">Gold</option>
                    <option value="Platinum">Platinum</option>
                  </select>
                </div>

                {/* Field: Catatan Internal */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Catatan Internal</label>
                  <textarea 
                    name="notes"
                    rows={3}
                    value={formData.notes}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors resize-none placeholder:text-zinc-400"
                    placeholder="Masukkan catatan riwayat atau preferensi pelanggan..."
                  />
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="px-6 py-4 border-t border-white/10 bg-[#181A1F] flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    setEditCustomerId(null);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs text-zinc-300 border border-white/10 hover:bg-[#22252C] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={hasValidationError}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors ${
                    hasValidationError 
                      ? 'bg-[var(--nc-elevated)] text-[var(--nc-text-muted)] border border-[var(--nc-border)] cursor-not-allowed' 
                      : 'bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] cursor-pointer'
                  }`}
                >
                  {editCustomerId ? 'Simpan Perubahan' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
