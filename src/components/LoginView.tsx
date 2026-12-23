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
      style={{ backgroundImage: 'radial-gradient(circle at top right, var(--nc-accent-soft), transparent 55%)' }}
    >
      {/* Split Card Container */}
      <div className="w-full max-w-[860px] bg-[#181A1F] rounded-[28px] shadow-[0_24px_60px_rgba(0,0,0,0.32)] border border-white/10 flex flex-col lg:grid lg:grid-cols-[1.1fr_0.9fr] relative overflow-hidden z-10 anim-zoom-in">
        
        {/* Left Side: Login Form */}
        <div className="p-7 sm:p-10 md:p-12 flex flex-col justify-center">
          
          {/* Branding Header */}
          <div className="flex flex-col items-start mb-8 text-left">
            <div className="lg:hidden w-10 h-10 rounded-2xl bg-[#161B1A] border border-[#D8BFA0]/30 flex items-center justify-center mb-4">
              <NoirCutLogo className="w-7 h-7 text-[#D8BFA0]" />
            </div>
            
            <h1 className="text-3xl font-extrabold text-zinc-100 tracking-tight leading-none">Noir Cut</h1>
            <p className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest mt-2">
              Barbershop &amp; Grooming
            </p>
          </div>

          {/* Offline Banner */}
          {isOffline && (
            <div className="mb-6 status-warning border rounded-xl p-3 flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div className="text-left">
                <p className="text-xs font-semibold">Mode Offline Terdeteksi</p>
                <p className="text-[10px] opacity-85 leading-relaxed mt-0.5">
                  Login diverifikasi secara lokal menggunakan data yang tersimpan di perangkat ini.
                </p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            
            {/* Email Input */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider" htmlFor="login-email">
                Email Address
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
                  placeholder="owner@noircut.com"
                  disabled={isLoading}
                  className="w-full min-h-[48px] bg-[#22252C] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider" htmlFor="login-password">
                Password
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
                  className="w-full min-h-[48px] bg-[#22252C] border border-white/10 rounded-xl py-3 pl-10 pr-10 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="status-error border rounded-xl p-3.5 flex items-start gap-2.5 text-left">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p className="text-xs font-semibold leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {/* Submit Button */}
            <button 
              id="login-submit-btn"
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full min-h-[48px] bg-[#D4AF37] text-[#0F1012] font-bold text-xs h-12 rounded-xl hover:bg-[#E5C158] transition-colors shadow-md flex justify-center items-center gap-2 mt-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none uppercase tracking-widest"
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
          <div className="flex items-center justify-center gap-1.5 mt-8 select-none text-zinc-400 text-[10px] font-medium font-sans">
            <Lock className="w-3 h-3 text-zinc-400 flex-shrink-0" />
            <span>Dilindungi Supabase Auth + AES-GCM Offline Encryption</span>
          </div>
        </div>

        {/* Right Side: Minimalist Monogram Panel (Desktop) */}
        <div className="hidden lg:flex flex-col items-center justify-between p-10 bg-[#161B1A] border-l border-white/10 relative select-none">
          <div />

          <div className="flex flex-col items-center gap-5">
            <NoirCutLogo className="w-24 h-24 text-[#D8BFA0]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#D8BFA0]/80">
              NOIR CUT
            </span>
          </div>

          <span className="text-[10px] font-mono tracking-[0.25em] text-[#A8B2AF]/45">
            EST. 2026
          </span>
        </div>

      </div>
    </div>
  );
}
