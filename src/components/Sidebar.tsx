import { motion } from 'motion/react';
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
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ListOrdered,
  History,
  Lock,
  UserCheck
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
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onLockScreen?: () => void;
  onSwitchOperator?: () => void;
}

export default function Sidebar({ 
  currentTab, 
  onTabChange, 
  onLogout, 
  userRole = 'Kasir/Front Desk',
  currentUser,
  isDrawerOpen = false,
  onCloseDrawer,
  isCollapsed = false,
  onToggleCollapse,
  onLockScreen,
  onSwitchOperator
}: SidebarProps) {
  // Navigation tabs - filtered based on RBAC rules!
  const navItems = [
    ...(userRole === 'Owner/Manager' ? [{ id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard }] : []),
    ...(userRole !== 'Terapis' ? [{ id: 'pos', label: 'Terminal POS', shortLabel: 'POS', icon: ShoppingBag }] : []),
    { id: 'queue', label: 'Antrean Walk-in', shortLabel: 'Antrean', icon: ListOrdered },
    ...(userRole !== 'Terapis' ? [{ id: 'history', label: 'Riwayat Transaksi', shortLabel: 'Riwayat', icon: History }] : []),
    { id: 'customers', label: 'Basis Data Pelanggan', shortLabel: 'Pelanggan', icon: Users },
    { id: 'catalog', label: 'Katalog Layanan', shortLabel: 'Layanan', icon: Bookmark },
    { id: 'appointments', label: 'Matriks Janji Temu', shortLabel: 'Jadwal', icon: Calendar },
    ...(userRole === 'Owner/Manager' ? [{ id: 'users', label: 'Manajemen Pengguna', shortLabel: 'Pengguna', icon: Users }] : []),
    { id: 'settings', label: 'Pengaturan & Sinkronisasi', shortLabel: 'Atur', icon: Settings },
  ];

  // Role display label mapping
  const roleLabel = userRole === 'Owner/Manager' 
    ? 'Pemilik / Manajer'
    : userRole === 'Kasir/Front Desk'
    ? 'Kasir / Resepsionis'
    : 'Kapster';

  const roleColor = userRole === 'Owner/Manager'
    ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30'
    : userRole === 'Kasir/Front Desk'
    ? 'status-warning border'
    : 'bg-zinc-800 text-zinc-300 border border-white/10';

  const displayName = currentUser?.nama_lengkap || currentUser?.email || 'Pengguna';
  const userInitials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'P';

  const renderSidebarContent = (railMode: boolean, showDrawerClose: boolean) => (
    <aside
      className={`flex flex-col bg-[#14161A] border-r border-white/10 h-screen font-sans transition-[width] duration-200 ${
        railMode ? 'w-[76px]' : 'w-[260px]'
      }`}
    >
      {/* ── HEADER ── */}
      <div className={`${railMode ? 'px-2 pt-4 pb-3' : 'px-5 pt-5 pb-4'} border-b border-white/10`}>
        <div className={`flex items-center ${railMode ? 'flex-col gap-2' : 'justify-between gap-2.5'}`}>
          <div className={`flex items-center ${railMode ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
            {/* Logo Icon */}
            <div className="w-9 h-9 rounded-xl bg-[#161B1A] border border-[#D8BFA0]/30 flex items-center justify-center flex-shrink-0">
              <NoirCutLogo className="w-6 h-6 text-[#D8BFA0]" />
            </div>
            {!railMode && (
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-zinc-100 tracking-tight leading-none truncate">Noir Cut</h1>
                <p className="text-[11px] font-semibold text-[#D4AF37] tracking-wide leading-tight mt-0.5">
                  Barbershop
                </p>
              </div>
            )}
          </div>

          {showDrawerClose && onCloseDrawer ? (
            <button
              type="button"
              onClick={onCloseDrawer}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Tutup Menu Navigasi"
              title="Tutup Menu Navigasi"
            >
              <X className="w-4 h-4" />
            </button>
          ) : onToggleCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`${
                railMode ? 'w-11 h-9' : 'w-9 h-9'
              } flex items-center justify-center rounded-xl text-zinc-400 hover:text-[#D4AF37] hover:bg-white/5 border border-transparent hover:border-white/10 transition-colors cursor-pointer flex-shrink-0`}
              aria-label={railMode ? 'Lebarkan Sidebar' : 'Ciutkan Sidebar'}
              title={railMode ? 'Lebarkan Sidebar' : 'Ciutkan Sidebar'}
            >
              {railMode ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          ) : null}
        </div>
      </div>

      {/* ── CTA BUTTON ── */}
      <div className={railMode ? 'px-2 pt-3 pb-2 flex justify-center' : 'px-4 pt-4 pb-2'}>
        {userRole !== 'Terapis' ? (
          <button 
            type="button"
            onClick={() => onTabChange('pos')}
            title="Pemesanan POS Cepat"
            aria-label="Pemesanan POS Cepat"
            className={`${
              railMode
                ? 'w-11 h-11 rounded-xl p-0 justify-center'
                : 'w-full min-h-[44px] rounded-xl py-2.5 px-4 justify-center gap-2'
            } bg-[#D4AF37] text-[#0F1012] hover:bg-[#E5C158] transition-colors duration-150 flex items-center font-semibold cursor-pointer text-[13px] active:scale-[0.99]`}
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            {!railMode && <span>Pemesanan POS Cepat</span>}
          </button>
        ) : (
          <div
            title="Menu POS Terkunci"
            aria-label="Menu POS Terkunci"
            className={`${
              railMode
                ? 'w-11 h-11 rounded-xl p-0 justify-center'
                : 'w-full min-h-[44px] rounded-xl py-2.5 px-4 justify-center gap-2'
            } bg-zinc-800/70 text-zinc-400 border border-white/10 flex items-center font-semibold text-[13px] select-none opacity-70 cursor-not-allowed`}
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            {!railMode && <span>Menu POS Terkunci</span>}
          </div>
        )}
      </div>

      {/* ── NAVIGATION ── */}
      <nav
        aria-label="Navigasi Utama"
        className={`flex-1 flex flex-col overflow-y-auto overflow-x-hidden ${railMode ? 'px-1.5 py-1.5 items-center gap-0.5' : 'px-3 py-2 gap-1'}`}
      >
        {navItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = currentTab === item.id;

          return (
              <button
                type="button"
                key={item.id}
                onClick={() => onTabChange(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`
                  relative group flex items-center rounded-xl transition-colors duration-150 cursor-pointer border border-transparent flex-shrink-0
                  ${railMode
                    ? 'w-[64px] min-h-[44px] flex-col justify-center gap-1 px-0.5 py-1 text-center'
                    : 'gap-3 px-3.5 py-2.5 min-h-[42px] w-full text-left font-medium text-[13px]'
                  }
                  ${isActive 
                    ? 'text-[#D4AF37] font-semibold' 
                    : 'text-zinc-300 hover:bg-white/5 hover:text-zinc-100'
                  }
                `}
              >
                {isActive && (
                  <motion.div
                    layoutId={showDrawerClose ? 'sidebar-active-pill-drawer' : 'sidebar-active-pill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 pointer-events-none"
                  />
                )}
                <IconComponent 
                  className={`relative z-10 ${railMode ? 'w-[18px] h-[18px]' : 'w-[17px] h-[17px]'} flex-shrink-0 transition-colors ${
                    isActive ? 'text-[#D4AF37]' : 'text-zinc-400 group-hover:text-[#D4AF37]'
                  }`} 
                />
                {railMode ? (
                  <span className="relative z-10 text-[9.5px] tracking-tight leading-none font-medium whitespace-nowrap">
                    {item.shortLabel}
                  </span>
                ) : (
                  <>
                    <span className="relative z-10 flex-1 leading-none">{item.label}</span>
                    {isActive && (
                      <ChevronRight className="relative z-10 w-3.5 h-3.5 text-[#D4AF37] ml-auto flex-shrink-0" />
                    )}
                  </>
                )}
              </button>
          );
        })}
      </nav>

      {/* ── FOOTER / USER SECTION ── */}
      <div className={`${railMode ? 'px-2 pt-2.5 pb-3 flex flex-col items-center gap-2' : 'px-4 pt-3 pb-4'} border-t border-white/10`}>
        {railMode ? (
          <>
            <div
              title={`${displayName} (${roleLabel})`}
              aria-label={`Pengguna aktif: ${displayName}, peran ${roleLabel}`}
              className="w-11 h-11 rounded-xl bg-[#181A1F] border border-white/10 flex items-center justify-center"
            >
              <div className="w-8 h-8 rounded-lg bg-[#D4AF37] flex items-center justify-center text-xs font-bold text-[#0F1012]">
                {userInitials}
              </div>
            </div>
            {onSwitchOperator && (
              <button
                type="button"
                onClick={onSwitchOperator}
                title="Ganti Kasir Cepat (PIN)"
                aria-label="Ganti Kasir Cepat"
                className="w-[60px] min-h-[40px] flex flex-col items-center justify-center gap-1 rounded-xl text-zinc-300 hover:text-[#D4AF37] hover:bg-white/5 cursor-pointer transition-colors group"
              >
                <UserCheck className="w-4 h-4 text-zinc-400 group-hover:text-[#D4AF37] transition-colors" />
                <span className="text-[10px] leading-none font-medium">Ganti</span>
              </button>
            )}
            {onLockScreen && (
              <button
                type="button"
                onClick={onLockScreen}
                title="Kunci Layar"
                aria-label="Kunci Layar"
                className="w-[60px] min-h-[40px] flex flex-col items-center justify-center gap-1 rounded-xl text-zinc-300 hover:text-[#D4AF37] hover:bg-white/5 cursor-pointer transition-colors group"
              >
                <Lock className="w-4 h-4 text-zinc-400 group-hover:text-[#D4AF37] transition-colors" />
                <span className="text-[10px] leading-none font-medium">Kunci</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Keluar Sistem"
              aria-label="Keluar Sistem"
              className="w-[60px] min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl text-zinc-300 hover:text-[#D4AF37] hover:bg-white/5 cursor-pointer transition-colors group"
            >
              <LogOut className="w-4 h-4 text-zinc-400 group-hover:text-[#D4AF37] transition-colors" />
              <span className="text-[10px] leading-none font-medium">Keluar</span>
            </button>
          </>
        ) : (
          <>
            {/* User Info Card */}
            <div className="bg-[#181A1F] rounded-xl px-3 py-2.5 mb-2.5 border border-white/10">
              <div className="flex items-center gap-2.5">
                {/* Avatar */}
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37] flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-[#0F1012]" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-zinc-100 block truncate max-w-[140px] leading-tight">
                    {displayName}
                  </span>
                  <span className={`text-[10px] font-semibold mt-1 inline-block px-1.5 py-0.5 rounded-md ${roleColor}`}>
                    {roleLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Switch & Lock Screen */}
            {(onSwitchOperator || onLockScreen) && (
              <div className="grid grid-cols-2 gap-1.5 mb-2">
                {onSwitchOperator && (
                  <button
                    type="button"
                    onClick={onSwitchOperator}
                    className="min-h-[38px] text-[11px] font-semibold text-zinc-200 flex items-center justify-center gap-1.5 rounded-xl bg-white/5 hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] border border-white/10 cursor-pointer transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Ganti Kasir
                  </button>
                )}
                {onLockScreen && (
                  <button
                    type="button"
                    onClick={onLockScreen}
                    className="min-h-[38px] text-[11px] font-semibold text-zinc-200 flex items-center justify-center gap-1.5 rounded-xl bg-white/5 hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] border border-white/10 cursor-pointer transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Kunci
                  </button>
                )}
              </div>
            )}

            {/* Logout */}
            <button 
              type="button"
              onClick={onLogout}
              className="w-full min-h-[40px] text-xs font-medium text-zinc-300 flex items-center gap-2 hover:text-[#D4AF37] px-2.5 rounded-xl hover:bg-white/5 cursor-pointer transition-colors group"
            >
              <LogOut className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#D4AF37] transition-colors" />
              Keluar Sistem
            </button>
          </>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Tablet & Desktop fixed sidebar (>= 768px): icon rail on tablet or when collapsed */}
      <div className="hidden md:flex fixed left-0 top-0 z-40">
        {renderSidebarContent(isCollapsed, false)}
      </div>

      {/* Mobile collapsible drawer (< 768px) */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseDrawer}
          />
          <div className="relative z-10 h-screen">
            {renderSidebarContent(false, true)}
          </div>
        </div>
      )}
    </>
  );
}
