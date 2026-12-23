import React, { useState } from 'react';
import { 
  Lock, 
  Mail, 
  ArrowRight, 
  AlertCircle,
  Eye,
  EyeOff,
  WifiOff,
  Loader2,
  Scissors
} from 'lucide-react';
import loginIllustration from './login_salon_illustration.png';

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
      className="min-h-screen flex items-center justify-center p-4 antialiased font-sans relative overflow-hidden bg-[#0F1012]" 
      id="login-view"
      style={{ background: 'radial-gradient(circle at top right, #1D2028 0%, #0F1012 55%, #090A0C 100%)' }}
    >
      {/* Background decorative elements */}
      <div className="absolute top-[-100px] right-[-100px] w-[360px] h-[360px] rounded-full opacity-15 pointer-events-none"
           style={{ background: 'radial-gradient(circle, #D4AF37, transparent 70%)' }} />
      <div className="absolute bottom-[-80px] left-[-80px] w-[300px] h-[300px] rounded-full opacity-10 pointer-events-none"
           style={{ background: 'radial-gradient(circle, #94A3B8, transparent 70%)' }} />

      {/* Split Card Container */}
      <div className="w-full max-w-[840px] bg-[#181A1F] rounded-[32px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] border border-white/10 flex flex-col md:grid md:grid-cols-[1.15fr_0.85fr] relative overflow-hidden z-10 anim-zoom-in">
        
        {/* Left Side: Login Form */}
        <div className="p-8 md:p-12 flex flex-col justify-center">
          
          {/* Scissors Icon & Branding Header */}
          <div className="flex flex-col items-start mb-8 text-left">
            <div className="w-11 h-11 rounded-2xl bg-[#D4AF37] shadow-[0_6px_20px_rgba(212,175,55,0.28)] flex items-center justify-center mb-4">
              <Scissors className="text-[#0F1012] w-5 h-5" />
            </div>
            
            <h1 className="text-3xl font-extrabold text-zinc-100 tracking-tight leading-none">Noir Cut</h1>
            <p className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest mt-2">
              Barbershop &amp; Grooming • Unisex
            </p>
          </div>

          {/* Offline Banner */}
          {isOffline && (
            <div className="mb-6 bg-amber-500/15 border border-amber-500/30 rounded-xl p-3 flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-left">
                <p className="text-xs font-semibold text-amber-300">Mode Offline Terdeteksi</p>
                <p className="text-[10px] text-amber-200/80 leading-relaxed mt-0.5">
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
                  className="w-full min-h-[48px] bg-[#22252C] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[rgba(212,175,55,0.18)] transition-all disabled:opacity-60 disabled:cursor-not-allowed placeholder:text-zinc-500"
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
                  className="w-full min-h-[48px] bg-[#22252C] border border-white/10 rounded-xl py-3 pl-10 pr-10 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[rgba(212,175,55,0.18)] transition-all disabled:opacity-60 disabled:cursor-not-allowed placeholder:text-zinc-500"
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
              <div className="bg-red-500/15 border border-red-500/30 rounded-xl p-3.5 flex items-start gap-2.5 text-left">
                <AlertCircle className="text-red-400 w-4 h-4 flex-shrink-0 mt-0.5" />
                <p className="text-red-300 text-xs font-semibold leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {/* Submit Button */}
            <button 
              id="login-submit-btn"
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full min-h-[48px] bg-[#D4AF37] text-[#0F1012] font-bold text-xs h-12 rounded-xl hover:bg-[#E5C158] transition-all shadow-[0_6px_20px_rgba(212,175,55,0.28)] hover:shadow-[0_8px_28px_rgba(212,175,55,0.38)] flex justify-center items-center gap-2 mt-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none active:scale-[0.99] uppercase tracking-widest"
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
          <div className="flex items-center justify-center gap-1 mt-8 select-none text-zinc-400 text-[9px] font-medium font-sans">
            <span>🔒 Dilindungi Supabase Auth + AES-GCM Offline Encryption</span>
          </div>
        </div>

        {/* Right Side: Illustration Area */}
        <div className="hidden md:block relative bg-[#14161A]">
          <img 
            src={loginIllustration} 
            alt="Noir Cut Barbershop Interior"
            className="w-full h-full object-cover opacity-75 grayscale-[30%]"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-transparent via-[#181A1F]/25 to-[#181A1F] pointer-events-none" />
        </div>

      </div>
    </div>
  );
}
