import React, { useState } from 'react';
import { 
  Lock, 
  Mail, 
  ArrowRight, 
  AlertCircle,
  Eye,
  EyeOff,
  WifiOff,
  Loader2
} from 'lucide-react';
import NoirCutLogo from './NoirCutLogo';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
}

export default function LoginView({ onLogin }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Detect offline connection status for offline banner
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const result = await onLogin(email.trim(), password);
      if (!result.success) {
        setErrorMessage(result.error || 'Login gagal. Coba lagi.');
      }
    } catch (err) {
      setErrorMessage('Terjadi kesalahan tidak terduga. Silakan coba lagi.');
      console.error('[LoginView] Unhandled error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 sm:p-6 antialiased font-sans relative overflow-hidden bg-[#0F1012]" 
      id="login-view"
    >
      {/* Split Card Container */}
      <div className="w-full max-w-[820px] bg-[#181A1F] rounded-3xl shadow-[0_1px_3px_rgba(0,0,0,0.06)] border border-white/10 flex flex-col lg:grid lg:grid-cols-[1.12fr_0.88fr] relative overflow-hidden z-10 anim-zoom-in">
        
        {/* Left Side: Login Form */}
        <div className="p-7 sm:p-10 md:p-12 flex flex-col justify-center">
          
          {/* Branding Header */}
          <div className="flex flex-col items-start mb-7 text-left">
            <div className="lg:hidden w-10 h-10 rounded-xl bg-[#161B1A] border border-[#D8BFA0]/30 flex items-center justify-center mb-4">
              <NoirCutLogo className="w-6 h-6 text-[#D8BFA0]" />
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-bold text-zinc-100 tracking-tight leading-none">Noir Cut</h1>
            <p className="text-xs font-medium text-[#D4AF37] mt-1.5">
              Barbershop &amp; Grooming POS
            </p>
          </div>

          {/* Offline Banner */}
          {isOffline && (
            <div className="mb-5 status-warning border rounded-xl p-3 flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div className="text-left">
                <p className="text-xs font-semibold">Mode Offline Terdeteksi</p>
                <p className="text-[11px] opacity-85 leading-relaxed mt-0.5">
                  Login diverifikasi secara lokal menggunakan data yang tersimpan di perangkat ini.
                </p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            
            {/* Email Input */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-medium text-zinc-300" htmlFor="login-email">
                Alamat Email
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input 
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setErrorMessage(null); }}
                  placeholder="owner@fenina.com"
                  disabled={isLoading}
                  className="w-full min-h-[46px] bg-[#22252C] border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-medium text-zinc-300" htmlFor="login-password">
                Kata Sandi
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input 
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErrorMessage(null); }}
                  placeholder="••••••••••••"
                  disabled={isLoading}
                  className="w-full min-h-[46px] bg-[#22252C] border border-white/10 rounded-xl py-2.5 pl-10 pr-10 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[#D4AF37] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="status-error border rounded-xl p-3 flex items-start gap-2.5 text-left">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p className="text-xs font-medium leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {/* Submit Button */}
            <button 
              id="login-submit-btn"
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full min-h-[46px] bg-[#D4AF37] text-[#0F1012] font-semibold text-xs rounded-xl hover:bg-[#E5C158] transition-colors flex justify-center items-center gap-2 mt-1.5 cursor-pointer disabled:bg-[var(--nc-elevated)] disabled:text-[var(--nc-text-muted)] disabled:border disabled:border-white/10 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isOffline ? 'Memverifikasi Offline...' : 'Memverifikasi...'}
                </>
              ) : (
                <>
                  Masuk
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Security note */}
          <div className="flex items-center justify-center gap-1.5 mt-7 select-none text-zinc-400 text-[11px] font-normal">
            <Lock className="w-3 h-3 text-zinc-400 flex-shrink-0" />
            <span>Dilindungi Supabase Auth &amp; enkripsi offline AES-GCM</span>
          </div>
        </div>

        {/* Right Side: Minimalist Monogram Panel (Desktop) */}
        <div className="hidden lg:flex flex-col items-center justify-between p-10 bg-[#161B1A] border-l border-white/10 relative select-none">
          <div />

          <div className="flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-2xl border border-[#D8BFA0]/25 bg-[#1F2725] flex items-center justify-center">
              <NoirCutLogo className="w-12 h-12 text-[#D8BFA0]" />
            </div>
            <div className="text-center space-y-1">
              <span className="text-xs font-semibold tracking-[0.22em] text-[#D8BFA0] block">
                NOIR CUT
              </span>
              <span className="text-[11px] text-[#A8B2AF] block">
                Sistem Kasir Barbershop
              </span>
            </div>
          </div>

          <span className="text-[11px] tracking-widest text-[#A8B2AF]/60">
            Est. 2026
          </span>
        </div>

      </div>
    </div>
  );
}
