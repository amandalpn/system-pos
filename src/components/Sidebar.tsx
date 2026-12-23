import { 
  ShoppingBag, 
  Users, 
  Bookmark, 
  Calendar, 
  Settings, 
  Plus, 
  User, 
  LogOut,
  LayoutDashboard,
  ChevronRight,
  X,
  ListOrdered
} from 'lucide-react';
import NoirCutLogo from './NoirCutLogo';

interface SidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  userRole?: string;
  currentUser?: {
    email: string;
    nama_lengkap: string;
  };
  isDrawerOpen?: boolean;
  onCloseDrawer?: () => void;
}

export default function Sidebar({ 
  currentTab, 
  onTabChange, 
  onLogout, 
  userRole = 'Kasir/Front Desk',
  currentUser,
  isDrawerOpen = false,
  onCloseDrawer
}: SidebarProps) {
  // Navigation tabs - filtered based on RBAC rules!
  const navItems = [
    ...(userRole === 'Owner/Manager' ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    ...(userRole !== 'Terapis' ? [{ id: 'pos', label: 'Terminal POS', icon: ShoppingBag }] : []),
    { id: 'queue', label: 'Antrean Walk-in', icon: ListOrdered },
    { id: 'customers', label: 'Basis Data Pelanggan', icon: Users },
    { id: 'catalog', label: 'Katalog Layanan', icon: Bookmark },
    { id: 'appointments', label: 'Matriks Janji Temu', icon: Calendar },
    ...(userRole === 'Owner/Manager' ? [{ id: 'users', label: 'Manajemen Pengguna', icon: Users }] : []),
    { id: 'settings', label: 'Pengaturan & Sinkronisasi', icon: Settings },
  ];

  // Role display label mapping
  const roleLabel = userRole === 'Owner/Manager' 
    ? 'PEMILIK/MANAJER'
    : userRole === 'Kasir/Front Desk'
    ? 'KASIR/RESEPSIONIS'
    : 'KAPSTER';

  const roleColor = userRole === 'Owner/Manager'
    ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30'
    : userRole === 'Kasir/Front Desk'
    ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
    : 'bg-zinc-800 text-zinc-300 border border-white/10';

  const sidebarContent = (
    <aside className="flex flex-col bg-[#14161A] border-r border-white/10 shadow-[4px_0_24px_rgba(0,0,0,0.45)] h-screen w-[260px] font-sans">
      
      {/* ── HEADER ── */}
      <div className="px-5 pt-6 pb-4 border-b border-white/10">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            {/* Logo Icon */}
            <div className="w-9 h-9 rounded-xl bg-[#161B1A] border border-[#D8BFA0]/30 flex items-center justify-center flex-shrink-0">
              <NoirCutLogo className="w-6 h-6 text-[#D8BFA0]" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-zinc-100 tracking-tight leading-none">Noir Cut</h1>
              <p className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest leading-tight mt-1">
                Barbershop
              </p>
            </div>
          </div>
          {onCloseDrawer && (
            <button
              onClick={onCloseDrawer}
              className="min-[1025px]:hidden p-2 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Tutup Menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── CTA BUTTON ── */}
      <div className="px-4 pt-4 pb-2">
        {userRole !== 'Terapis' ? (
          <button 
            onClick={() => onTabChange('pos')}
            className="w-full min-h-[44px] bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] transition-all duration-200 rounded-xl py-2.5 px-4 flex justify-center items-center gap-2 font-bold cursor-pointer text-xs shadow-[0_4px_16px_rgba(212,175,55,0.25)] hover:shadow-[0_6px_22px_rgba(212,175,55,0.35)] active:scale-[0.99] uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" />
            Pemesanan POS Cepat
          </button>
        ) : (
          <div className="w-full min-h-[44px] bg-zinc-800/70 text-zinc-400 border border-white/10 rounded-xl py-2.5 px-4 flex justify-center items-center gap-2 font-semibold text-xs select-none opacity-70 cursor-not-allowed">
            <Plus className="w-3.5 h-3.5" />
            Menu POS Terkunci
          </div>
        )}
      </div>

      {/* ── NAVIGATION ── */}
      <nav className="flex-1 flex flex-col gap-1 overflow-y-auto px-3 py-2">
        {navItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`
                group flex items-center gap-3 px-3.5 py-2.5 min-h-[42px] rounded-xl font-medium text-[13px] 
                transition-all duration-200 cursor-pointer w-full text-left
                ${isActive 
                  ? 'bg-[#D4AF37]/15 text-[#D4AF37] font-semibold border border-[#D4AF37]/30 shadow-[0_2px_10px_rgba(0,0,0,0.25)]' 
                  : 'text-zinc-300 border border-transparent hover:bg-white/5 hover:text-zinc-100'
                }
              `}
            >
              <IconComponent 
                className={`w-[17px] h-[17px] flex-shrink-0 transition-colors ${
                  isActive ? 'text-[#D4AF37]' : 'text-zinc-400 group-hover:text-[#D4AF37]'
                }`} 
              />
              <span className="flex-1 leading-none">{item.label}</span>
              {isActive && (
                <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37] ml-auto flex-shrink-0" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ── FOOTER / USER SECTION ── */}
      <div className="px-4 pt-3 pb-4 border-t border-white/10">
        {/* User Info Card */}
        <div className="bg-[#181A1F] rounded-2xl px-3 py-3 mb-3 border border-white/10 shadow-sm">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37] flex items-center justify-center flex-shrink-0 shadow-[0_2px_10px_rgba(212,175,55,0.25)]">
              <User className="w-4 h-4 text-[#0F1012]" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-xs font-bold text-zinc-100 block truncate max-w-[140px] leading-tight">
                {currentUser?.nama_lengkap || currentUser?.email || 'Pengguna'}
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-wider mt-1 inline-block px-1.5 py-0.5 rounded-md ${roleColor}`}>
                {roleLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Logout */}
        <button 
          onClick={onLogout}
          className="w-full min-h-[40px] text-[11px] font-semibold tracking-wide text-zinc-300 flex items-center gap-2 hover:text-[#D4AF37] px-2 rounded-xl hover:bg-white/5 cursor-pointer transition-colors group"
        >
          <LogOut className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#D4AF37] transition-colors" />
          Sistem Keluar
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop fixed sidebar (> 1024px) */}
      <div className="hidden min-[1025px]:flex fixed left-0 top-0 z-40">
        {sidebarContent}
      </div>

      {/* Tablet / Mobile collapsible drawer (<= 1024px) */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex min-[1025px]:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseDrawer}
          />
          <div className="relative z-10 h-screen">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
