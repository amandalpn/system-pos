import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Shield, 
  UserCheck, 
  UserX, 
  Loader2, 
  AlertCircle, 
  CheckCircle,
  X,
  Edit2,
  KeyRound,
  MoreVertical
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { UserTableRowsSkeleton } from './Skeletons';
import { generateSalt, hashPassword } from '../utils/crypto';
import { SystemUser, Therapist } from '../types';

interface UserManagementViewProps {
  therapists?: Therapist[];
  onAddTherapist: (therapist: Therapist) => Promise<void>;
  onUpdateTherapist: (id: string, updates: Partial<Therapist>) => Promise<void>;
  isOnline: boolean;
  currentUserId?: string;
}

export default function UserManagementView({
  therapists = [],
  onAddTherapist,
  onUpdateTherapist,
  isOnline,
  currentUserId
}: UserManagementViewProps) {
  const [activeTab, setActiveTab] = useState<'staff' | 'therapists'>('staff');
  
  // Staff account states
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Staff Form states
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    nama_lengkap: '',
    role: 'Kasir/Front Desk' as SystemUser['role'],
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);

  // Therapist states
  const [therapistSearchTerm, setTherapistSearchTerm] = useState('');
  const [isTherapistDrawerOpen, setIsTherapistDrawerOpen] = useState(false);
  const [editingTherapist, setEditingTherapist] = useState<Therapist | null>(null);
  const [therapistNameInput, setTherapistNameInput] = useState('');

  // Operator PIN states
  const [pinTargetUser, setPinTargetUser] = useState<SystemUser | null>(null);
  const [newPinInput, setNewPinInput] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [pinModalError, setPinModalError] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!openActionMenuId) return;
    const handleClose = () => setOpenActionMenuId(null);
    window.addEventListener('click', handleClose);
    return () => window.removeEventListener('click', handleClose);
  }, [openActionMenuId]);

  const fetchUsers = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, email, username, nama_lengkap, role, is_active, created_at, updated_at')
        .order('role', { ascending: true })
        .order('nama_lengkap', { ascending: true });

      if (error) throw error;
      setUsers(data || []);
    } catch (err: any) {
      console.error('[UserManagement] Failed to fetch users:', err);
      setErrorMsg('Gagal memuat daftar pengguna dari server.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    if (actionLoading) return;
    setActionLoading(userId);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { error } = await supabase
        .from('users')
        .update({ is_active: !currentStatus })
        .eq('id', userId);

      if (error) throw error;
      
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_active: !currentStatus } : u));
      setSuccessMsg(`Status pengguna berhasil ${!currentStatus ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err: any) {
      console.error('[UserManagement] Failed to update status:', err);
      setErrorMsg('Gagal memperbarui status aktif pengguna.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUsername = formData.username.trim().toLowerCase();
    const cleanEmail = formData.email.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setErrorMsg('Username hanya boleh huruf kecil, angka, underscore, dan minimal 3-20 karakter.');
      return;
    }

    if (formData.password.length < 6) {
      setErrorMsg('Password minimal harus 6 karakter.');
      return;
    }

    setActionLoading('submit');

    try {
      const salt = generateSalt();
      const hash = await hashPassword(formData.password, salt);

      const newUser = {
        id: crypto.randomUUID(),
        username: cleanUsername,
        email: cleanEmail,
        nama_lengkap: formData.nama_lengkap.trim(),
        role: formData.role,
        password_salt: salt,
        password_hash: hash,
        is_active: true
      };

      const { error } = await supabase
        .from('users')
        .insert(newUser);

      if (error) {
        if (error.message.includes('unique') || error.code === '23505') {
          throw new Error('Username atau Email sudah terdaftar di sistem.');
        }
        throw error;
      }

      setSuccessMsg(`Akun staff baru "${formData.nama_lengkap}" berhasil terdaftar.`);
      setIsDrawerOpen(false);
      
      setFormData({
        username: '',
        email: '',
        nama_lengkap: '',
        role: 'Kasir/Front Desk',
        password: ''
      });
      setShowPassword(false);
      
      fetchUsers();
    } catch (err: any) {
      console.error('[UserManagement] Registration failed:', err);
      setErrorMsg(err.message || 'Gagal mendaftarkan staff baru. Periksa koneksi internet Anda.');
    } finally {
      setActionLoading(null);
    }
  };

  // Therapist event handlers
  const handleTherapistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const name = therapistNameInput.trim();
    if (name.length < 2) {
      setErrorMsg('Nama kapster minimal 2 karakter.');
      return;
    }

    setActionLoading('therapist-submit');
    try {
      if (editingTherapist) {
        await onUpdateTherapist(editingTherapist.id, { nama: name });
        setSuccessMsg(`Nama kapster berhasil diperbarui menjadi "${name}".`);
      } else {
        const newTherapist: Therapist = {
          id: crypto.randomUUID(),
          nama: name,
          is_active: true
        };
        await onAddTherapist(newTherapist);
        setSuccessMsg(`Kapster baru "${name}" berhasil didaftarkan.`);
      }
      setIsTherapistDrawerOpen(false);
      setTherapistNameInput('');
      setEditingTherapist(null);
    } catch (err: any) {
      console.error('[UserManagement] Therapist submit failed:', err);
      setErrorMsg(err.message || 'Gagal menyimpan data kapster.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleTherapistActive = async (therapist: Therapist) => {
    if (actionLoading) return;
    setActionLoading(therapist.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const nextStatus = !therapist.is_active;
      await onUpdateTherapist(therapist.id, { is_active: nextStatus });
      setSuccessMsg(`Status kapster "${therapist.nama}" berhasil ${nextStatus ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err: any) {
      console.error('[UserManagement] Failed to update therapist status:', err);
      setErrorMsg('Gagal memperbarui status aktif kapster.');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = users.filter(u => {
    const searchLower = searchTerm.toLowerCase();
    return (
      u.nama_lengkap.toLowerCase().includes(searchLower) ||
      (u.username && u.username.toLowerCase().includes(searchLower)) ||
      u.email.toLowerCase().includes(searchLower)
    );
  });

  const filteredTherapists = therapists.filter(t =>
    t.nama.toLowerCase().includes(therapistSearchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5 font-sans" id="user-management-view">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#181A1F] rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] border border-white/10">
        <div>
          <h2 className="text-lg font-bold text-zinc-100 tracking-tight">Manajemen Pengguna &amp; Peran</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Kelola akun staf, atur izin akses RBAC, dan daftar kapster barbershop.</p>
        </div>
        <button 
          onClick={() => {
            setErrorMsg(null);
            setSuccessMsg(null);
            if (activeTab === 'staff') {
              setIsDrawerOpen(true);
            } else {
              setEditingTherapist(null);
              setTherapistNameInput('');
              setIsTherapistDrawerOpen(true);
            }
          }}
          className="bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] transition-colors font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 text-xs cursor-pointer min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          {activeTab === 'staff' ? 'Tambah Akun Staf' : 'Tambah Kapster'}
        </button>
      </div>

      {/* Tabs selection */}
      <div className="flex gap-2 border-b border-white/10 pb-px">
        <button
          onClick={() => {
            setErrorMsg(null);
            setSuccessMsg(null);
            setActiveTab('staff');
          }}
          className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'staff'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-zinc-300 hover:text-zinc-100'
          }`}
        >
          Akun Staf Sistem
        </button>
        <button
          onClick={() => {
            setErrorMsg(null);
            setSuccessMsg(null);
            setActiveTab('therapists');
          }}
          className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'therapists'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-zinc-300 hover:text-zinc-100'
          }`}
        >
          Daftar Kapster Barbershop
        </button>
      </div>

      {/* Success/Error Alerts */}
      {successMsg && (
        <div className="status-success border rounded-xl p-4 flex items-start gap-3 text-xs font-medium animate-fade-in">
          <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p>{successMsg}</p>
        </div>
      )}

      {errorMsg && (
        <div className="status-error border rounded-xl p-4 flex items-start gap-3 text-xs font-medium animate-fade-in">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        {activeTab === 'staff' ? (
          <>
            {/* Search Toolbar */}
            <div className="p-4 border-b border-white/10 bg-[#14161A] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37]">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input 
                  type="text"
                  placeholder="Cari staf berdasarkan nama, username, email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-[#181A1F] border border-white/10 rounded-xl py-2 pl-9 pr-4 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] placeholder:text-zinc-400"
                />
              </div>
              <span className="text-xs font-medium text-zinc-300 tabular-nums bg-[#22252C] px-3 py-1.5 rounded-xl border border-white/10 flex-shrink-0">
                Total: {filteredUsers.length} staf
              </span>
            </div>

            {/* Table list */}
            <div className="overflow-x-auto">
              {isLoading ? (
                <UserTableRowsSkeleton />
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#14161A] border-b border-white/10 text-zinc-400">
                      <th className="py-3.5 px-6 text-xs font-semibold">Nama Lengkap</th>
                      <th className="py-3.5 px-6 text-xs font-semibold">Username</th>
                      <th className="py-3.5 px-6 text-xs font-semibold">Alamat Email</th>
                      <th className="py-3.5 px-6 text-xs font-semibold">Peran RBAC</th>
                      <th className="py-3.5 px-6 text-xs font-semibold">Status</th>
                      <th className="py-3.5 px-6 text-xs font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredUsers.length > 0 ? (
                      filteredUsers.map((user) => (
                        <tr key={user.id} className="nc-row-hover transition-colors">
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${
                                user.role === 'Owner/Manager' ? 'bg-[#261C1D] text-white border border-black/10' : 'bg-[#22252C] text-[#D4AF37] border border-white/10'
                              }`}>
                                {user.nama_lengkap.charAt(0)}
                              </div>
                              <div>
                                <p className="text-xs font-bold text-zinc-100">{user.nama_lengkap}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-xs font-medium text-zinc-300">
                            @{user.username || 'n/a'}
                          </td>
                          <td className="py-4 px-6 text-xs font-medium text-zinc-300">
                            {user.email}
                          </td>
                          <td className="py-4 px-6">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                              user.role === 'Owner/Manager' 
                                ? 'bg-[#261C1D] text-white border-transparent' 
                                : 'text-zinc-300 border-white/10 bg-[#22252C]'
                            }`}>
                              <Shield className="w-3 h-3" />
                              {user.role}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                              user.is_active ? 'status-success' : 'status-error'
                            }`}>
                              {user.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div
                              className="relative inline-block text-left"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenActionMenuId((prev) => (prev === user.id ? null : user.id))
                                }
                                disabled={actionLoading !== null}
                                aria-label={`Aksi untuk ${user.nama_lengkap}`}
                                aria-expanded={openActionMenuId === user.id}
                                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-[#D4AF37] transition-colors cursor-pointer"
                              >
                                {actionLoading === user.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <MoreVertical className="w-4 h-4" />
                                )}
                              </button>

                              {openActionMenuId === user.id && (
                                <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-white/10 bg-[#181A1F] shadow-2xl py-1.5 z-30">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      setPinTargetUser(user);
                                      setNewPinInput('');
                                      setPinModalError(null);
                                    }}
                                    className="w-full min-h-[40px] px-3.5 py-2 text-left text-xs font-semibold text-zinc-200 hover:bg-white/5 hover:text-[#D4AF37] flex items-center gap-2.5 cursor-pointer"
                                  >
                                    <KeyRound className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    Atur PIN
                                  </button>

                                  {user.id === 'e0000000-0000-0000-0000-000000000001' ? (
                                    <div className="px-3.5 py-2 text-[11px] text-zinc-500 italic border-t border-white/5">
                                      Akun Utama Terkunci
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        handleToggleActive(user.id, user.is_active);
                                      }}
                                      className={`w-full min-h-[40px] px-3.5 py-2 text-left text-xs font-semibold hover:bg-white/5 flex items-center gap-2.5 cursor-pointer border-t border-white/5 ${
                                        user.is_active
                                          ? 'text-rose-400 hover:text-rose-300'
                                          : 'text-emerald-400 hover:text-emerald-300'
                                      }`}
                                    >
                                      {user.is_active ? (
                                        <>
                                          <UserX className="w-3.5 h-3.5" />
                                          Nonaktifkan
                                        </>
                                      ) : (
                                        <>
                                          <UserCheck className="w-3.5 h-3.5" />
                                          Aktifkan
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-zinc-400 font-medium">
                          Tidak ditemukan hasil yang cocok dengan pencarian.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Therapist Search Toolbar */}
            <div className="p-4 border-b border-white/10 bg-[#14161A] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37]">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input 
                  type="text"
                  placeholder="Cari kapster berdasarkan nama..."
                  value={therapistSearchTerm}
                  onChange={(e) => setTherapistSearchTerm(e.target.value)}
                  className="w-full bg-[#181A1F] border border-white/10 rounded-xl py-2 pl-9 pr-4 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] placeholder:text-zinc-400"
                />
              </div>
              <span className="text-xs font-medium text-zinc-300 tabular-nums bg-[#22252C] px-3 py-1.5 rounded-xl border border-white/10 flex-shrink-0">
                Total: {filteredTherapists.length} kapster
              </span>
            </div>

            {/* Therapist Table list */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#14161A] border-b border-white/10 text-zinc-400">
                    <th className="py-3.5 px-6 text-xs font-semibold">Nama Kapster</th>
                    <th className="py-3.5 px-6 text-xs font-semibold">Status Agenda</th>
                    <th className="py-3.5 px-6 text-xs font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredTherapists.length > 0 ? (
                    filteredTherapists.map((therapist) => (
                      <tr key={therapist.id} className="nc-row-hover transition-colors">
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#14161A] text-[#D4AF37] border border-white/10 flex items-center justify-center text-xs font-bold">
                              {therapist.nama.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-zinc-100">{therapist.nama}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            therapist.is_active ? 'status-success' : 'status-error'
                          }`}>
                            {therapist.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-3.5">
                            <button
                              onClick={() => {
                                setEditingTherapist(therapist);
                                setTherapistNameInput(therapist.nama);
                                setErrorMsg(null);
                                setSuccessMsg(null);
                                setIsTherapistDrawerOpen(true);
                              }}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 flex items-center gap-1.5 text-xs font-semibold bg-transparent border-none cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit Nama
                            </button>
                            <button
                              onClick={() => handleToggleTherapistActive(therapist)}
                              disabled={actionLoading !== null}
                              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:underline cursor-pointer flex items-center gap-1.5 bg-transparent border-none ${
                                therapist.is_active
                                  ? 'text-rose-600 hover:text-[#C85C5C]'
                                  : 'text-emerald-600 hover:text-emerald-800'
                              }`}
                            >
                              {actionLoading === therapist.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : therapist.is_active ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  Nonaktifkan
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  Aktifkan
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-xs text-zinc-400 font-medium">
                        Tidak ditemukan hasil kapster yang cocok dengan pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Staff Register Side-Drawer Overlay */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="absolute inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity" 
            onClick={() => setIsDrawerOpen(false)}
          />

          <div className="relative w-full max-w-[460px] h-full bg-[#181A1F] shadow-sm flex flex-col border-l border-white/10 rounded-none md:rounded-l-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center bg-[#181A1F]">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <User className="w-5 h-5 text-[#D4AF37]" />
                Daftarkan Akun Staf
              </h3>
              <button 
                type="button"
                aria-label="Tutup panel staf"
                onClick={() => setIsDrawerOpen(false)}
                className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-100 rounded-xl hover:bg-[#22252C] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-6 py-5 overflow-y-auto space-y-4 flex-1 text-xs">
                <p className="text-xs font-medium text-zinc-400 leading-relaxed">
                  Tambahkan akun staf baru untuk akses sistem kasir dan manajemen barbershop.
                </p>

                {/* Nama Lengkap */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Nama Lengkap Staf *</label>
                  <input 
                    type="text" 
                    name="nama_lengkap"
                    required
                    value={formData.nama_lengkap}
                    onChange={handleInputChange}
                    placeholder="Contoh: Aiko Tanaka"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                  />
                </div>

                {/* Username */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Username Login *</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-xs font-semibold">@</span>
                    <input 
                      type="text" 
                      name="username"
                      required
                      value={formData.username}
                      onChange={handleInputChange}
                      placeholder="aikotanaka"
                      className="w-full min-h-[44px] pl-8 pr-4 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                    />
                  </div>
                  <span className="text-[11px] text-zinc-400 font-normal block mt-1">Gunakan huruf kecil, angka, dan underscore saja.</span>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Alamat Email *</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37]">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                    <input 
                      type="email" 
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="staf@noircut.com"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                    />
                  </div>
                </div>

                {/* RBAC Role Selection */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Peran Otorisasi (RBAC) *</label>
                  <select 
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors cursor-pointer"
                  >
                    <option value="Kasir/Front Desk">Kasir/Front Desk (Operasional POS)</option>
                    <option value="Owner/Manager">Owner/Manager (Full Analytics &amp; Admin)</option>
                  </select>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Kata Sandi *</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                      <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                    </span>
                    <input 
                      type={showPassword ? 'text' : 'password'} 
                      name="password"
                      required
                      value={formData.password}
                      onChange={handleInputChange}
                      placeholder="Minimal 6 karakter..."
                      className="w-full min-h-[44px] pl-10 pr-10 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-white/10 bg-[#181A1F] flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs text-zinc-300 border border-white/10 hover:bg-[#22252C] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={actionLoading === 'submit'}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs text-[#0F1012] transition-colors cursor-pointer bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {actionLoading === 'submit' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Mendaftarkan...
                    </>
                  ) : (
                    'Daftarkan Staf'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Therapist Side-Drawer Overlay */}
      {isTherapistDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div 
            className="absolute inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity" 
            onClick={() => setIsTherapistDrawerOpen(false)}
          />

          <div className="relative w-full max-w-[460px] h-full bg-[#181A1F] shadow-sm flex flex-col border-l border-white/10 rounded-none md:rounded-l-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center bg-[#181A1F]">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <User className="w-5 h-5 text-[#D4AF37]" />
                {editingTherapist ? 'Ubah Nama Kapster' : 'Daftarkan Kapster'}
              </h3>
              <button 
                type="button"
                aria-label="Tutup panel kapster"
                onClick={() => setIsTherapistDrawerOpen(false)}
                className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-100 rounded-xl hover:bg-[#22252C] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleTherapistSubmit} className="flex-grow flex flex-col justify-between overflow-hidden">
              <div className="px-6 py-5 overflow-y-auto space-y-4 flex-1 text-xs">
                <p className="text-xs font-medium text-zinc-400 leading-relaxed">
                  {editingTherapist 
                    ? 'Ubah nama kapster untuk ditampilkan pada jadwal booking dan struk thermal.' 
                    : 'Daftarkan kapster baru untuk penjadwalan layanan barbershop.'}
                </p>

                {/* Nama Lengkap */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-100">Nama Kapster *</label>
                  <input 
                    type="text" 
                    required
                    value={therapistNameInput}
                    onChange={(e) => setTherapistNameInput(e.target.value)}
                    placeholder="Contoh: Aiko"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#22252C] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-colors"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-white/10 bg-[#181A1F] flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setIsTherapistDrawerOpen(false)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs text-zinc-300 border border-white/10 hover:bg-[#22252C] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={actionLoading === 'therapist-submit'}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-xs text-[#0F1012] transition-colors cursor-pointer bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {actionLoading === 'therapist-submit' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    'Simpan Kapster'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Atur PIN Operator */}
      {pinTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#181A1F] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-100">Atur PIN Operator</h3>
                  <p className="text-xs text-zinc-400">{pinTargetUser.nama_lengkap}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinTargetUser(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-200 hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!/^\d{6}$/.test(newPinInput)) {
                  setPinModalError('PIN harus terdiri dari tepat 6 digit angka.');
                  return;
                }
                if (!isOnline) {
                  setPinModalError('Pengaturan PIN membutuhkan koneksi internet aktif.');
                  return;
                }
                setActionLoading('pin-submit');
                setPinModalError(null);
                try {
                  const { data, error } = await supabase.rpc('set_operator_pin', {
                    p_operator_id: pinTargetUser.id,
                    p_new_pin: newPinInput,
                    p_caller_id: currentUserId || null
                  });
                  if (error) throw error;
                  if (data && data.success === false) {
                    setPinModalError(data.message || 'Gagal memperbarui PIN.');
                    return;
                  }
                  setSuccessMsg(`PIN untuk ${pinTargetUser.nama_lengkap} berhasil diperbarui.`);
                  setPinTargetUser(null);
                  setNewPinInput('');
                  setShowNewPin(false);
                } catch (err: any) {
                  setPinModalError(err.message || 'Gagal menyimpan PIN operator.');
                } finally {
                  setActionLoading(null);
                }
              }}
              className="p-6 space-y-4"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-zinc-300">
                    PIN Baru (6 Digit Angka)
                  </label>
                  <span className="text-[11px] font-semibold text-[#D4AF37] tabular-nums">
                    {newPinInput.length}/6 digit
                  </span>
                </div>
                <div className="relative">
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={newPinInput}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setNewPinInput(digits);
                      if (pinModalError) setPinModalError(null);
                    }}
                    placeholder="Contoh: 482910"
                    className="w-full min-h-[46px] pl-4 pr-11 py-2.5 rounded-xl bg-[#0F1012] border border-white/10 text-zinc-100 text-center text-lg tracking-[0.4em] font-mono focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPin((prev) => !prev)}
                    aria-label={showNewPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/5 cursor-pointer"
                  >
                    {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1.5">
                  PIN ini dipakai untuk Kunci Layar dan Ganti Kasir Cepat di tablet.
                </p>
              </div>

              {pinModalError && (
                <div className="p-3 rounded-xl border status-error text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{pinModalError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPinTargetUser(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 border border-white/10 hover:bg-[#22252C] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={actionLoading === 'pin-submit' || newPinInput.length !== 6}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#0F1012] bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {actionLoading === 'pin-submit' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    'Simpan PIN'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
