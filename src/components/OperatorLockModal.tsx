import React, { useEffect, useState } from 'react';
import { Lock, UserCheck, Delete, AlertCircle, Loader2, X, LogOut, Shield, Eye, EyeOff, Clock, HelpCircle } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { generateSalt, hashPassword } from '../utils/crypto';

export interface ActiveOperator {
  id: string;
  username: string;
  nama_lengkap: string;
  role: 'Owner/Manager' | 'Kasir/Front Desk' | 'Terapis' | string;
  has_pin?: boolean;
}

const CACHED_OPERATORS_KEY = 'noircut_cached_operators_v1';
const OFFLINE_PIN_PREFIX = 'noircut_offline_pin_';
const ATTEMPTS_KEY = 'noircut_pin_failed_attempts';
const COOLDOWN_KEY = 'noircut_pin_cooldown_until';
const COOLDOWN_SECONDS = 30;
const MAX_ATTEMPTS_BEFORE_COOLDOWN = 5;

async function saveOfflineOperatorPin(operatorId: string, pin: string): Promise<void> {
  try {
    const salt = generateSalt(16);
    const hash = await hashPassword(pin, salt);
    localStorage.setItem(`${OFFLINE_PIN_PREFIX}${operatorId}`, JSON.stringify({ salt, hash }));
  } catch {
    // Non-blocking
  }
}

async function verifyOfflineOperatorPin(operatorId: string, pin: string): Promise<boolean> {
  try {
    const raw = localStorage.getItem(`${OFFLINE_PIN_PREFIX}${operatorId}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { salt?: string; hash?: string };
    if (!parsed?.salt || !parsed?.hash) return false;
    const computed = await hashPassword(pin, parsed.salt);
    return computed === parsed.hash;
  } catch {
    return false;
  }
}

interface OperatorLockModalProps {
  isOpen: boolean;
  mode: 'lock' | 'switch';
  currentOperatorId?: string;
  currentOperatorName?: string;
  currentOperatorRole?: string;
  currentOperatorUsername?: string;
  isOnline: boolean;
  onUnlockSuccess: (operator: ActiveOperator) => void;
  onClose?: () => void;
  onFullLogout?: () => void;
}

export default function OperatorLockModal({
  isOpen,
  mode,
  currentOperatorId,
  currentOperatorName,
  currentOperatorRole,
  currentOperatorUsername,
  isOnline,
  onUnlockSuccess,
  onClose,
  onFullLogout
}: OperatorLockModalProps) {
  const [operators, setOperators] = useState<ActiveOperator[]>([]);
  const [selectedOperatorId, setSelectedOperatorId] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [isLoadingOperators, setIsLoadingOperators] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState<number>(() => {
    const saved = Number(sessionStorage.getItem(ATTEMPTS_KEY) || '0');
    return Number.isFinite(saved) ? saved : 0;
  });
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(() => {
    const until = Number(sessionStorage.getItem(COOLDOWN_KEY) || '0');
    const diff = Math.ceil((until - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  });

  // Countdown timer for PIN cooldown
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = window.setInterval(() => {
      const until = Number(sessionStorage.getItem(COOLDOWN_KEY) || '0');
      const diff = Math.ceil((until - Date.now()) / 1000);
      if (diff <= 0) {
        setCooldownRemaining(0);
        setFailedAttempts(0);
        sessionStorage.removeItem(COOLDOWN_KEY);
        sessionStorage.removeItem(ATTEMPTS_KEY);
        setErrorMsg(null);
      } else {
        setCooldownRemaining(diff);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownRemaining]);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setShowPin(false);
    setErrorMsg(null);

    if (mode === 'lock') {
      setOperators([]);
      setSelectedOperatorId(currentOperatorId || '');
      setIsLoadingOperators(false);
      return;
    }

    let active = true;
    const fetchOperators = async () => {
      setIsLoadingOperators(true);
      try {
        if (!isOnline) {
          const cachedRaw = localStorage.getItem(CACHED_OPERATORS_KEY);
          const cached = cachedRaw ? (JSON.parse(cachedRaw) as ActiveOperator[]) : [];
          if (!active) return;
          setOperators(cached);
          if (cached.length > 0) {
            const preferred = cached.find((op) => op.id !== currentOperatorId) || cached[0];
            setSelectedOperatorId(preferred.id);
          } else {
            setErrorMsg('Mode offline: daftar operator belum pernah tersimpan di perangkat ini.');
          }
          return;
        }

        const { data, error } = await supabase.rpc('list_active_operators');
        if (error) throw error;
        if (!active) return;
        const list = (data || []) as ActiveOperator[];
        setOperators(list);
        try {
          localStorage.setItem(CACHED_OPERATORS_KEY, JSON.stringify(list));
        } catch {
          // Ignore storage quota errors
        }
        if (list.length > 0) {
          const preferred = list.find((op) => op.id !== currentOperatorId) || list[0];
          setSelectedOperatorId(preferred.id);
        }
      } catch {
        if (!active) return;
        try {
          const cachedRaw = localStorage.getItem(CACHED_OPERATORS_KEY);
          const cached = cachedRaw ? (JSON.parse(cachedRaw) as ActiveOperator[]) : [];
          if (cached.length > 0) {
            setOperators(cached);
            const preferred = cached.find((op) => op.id !== currentOperatorId) || cached[0];
            setSelectedOperatorId(preferred.id);
            return;
          }
        } catch {
          // Ignore cache error
        }
        setErrorMsg('Gagal memuat daftar kasir dari server.');
      } finally {
        if (active) setIsLoadingOperators(false);
      }
    };

    fetchOperators();
    return () => {
      active = false;
    };
  }, [isOpen, mode, currentOperatorId, isOnline]);

  const recordFailedAttempt = (baseMessage: string) => {
    const next = failedAttempts + 1;
    setFailedAttempts(next);
    sessionStorage.setItem(ATTEMPTS_KEY, String(next));

    if (next >= MAX_ATTEMPTS_BEFORE_COOLDOWN) {
      const until = Date.now() + COOLDOWN_SECONDS * 1000;
      sessionStorage.setItem(COOLDOWN_KEY, String(until));
      setCooldownRemaining(COOLDOWN_SECONDS);
      setErrorMsg(`Terlalu banyak percobaan salah. Coba lagi dalam ${COOLDOWN_SECONDS} detik.`);
    } else {
      setErrorMsg(`${baseMessage} (Percobaan salah ${next}/${MAX_ATTEMPTS_BEFORE_COOLDOWN})`);
    }
  };

  const resetFailedAttempts = () => {
    setFailedAttempts(0);
    setCooldownRemaining(0);
    sessionStorage.removeItem(ATTEMPTS_KEY);
    sessionStorage.removeItem(COOLDOWN_KEY);
  };

  const handleDigit = (digit: string) => {
    if (isVerifying || cooldownRemaining > 0) return;
    setErrorMsg(null);
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
  };

  const handleBackspace = () => {
    if (isVerifying || cooldownRemaining > 0) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (isVerifying || cooldownRemaining > 0) return;
    setErrorMsg(null);
    setPin('');
  };

  const handleVerify = async () => {
    if (isVerifying || cooldownRemaining > 0) return;
    const targetId = mode === 'lock' ? (currentOperatorId || selectedOperatorId) : selectedOperatorId;
    if (!targetId) {
      setErrorMsg('Pilih operator terlebih dahulu.');
      return;
    }
    if (pin.length !== 6) {
      setErrorMsg('Masukkan tepat 6 digit PIN.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg(null);
    try {
      if (!isOnline) {
        const validOffline = await verifyOfflineOperatorPin(targetId, pin);
        if (!validOffline) {
          recordFailedAttempt('PIN offline tidak cocok atau perangkat belum pernah sinkron PIN saat online.');
          setPin('');
          return;
        }
        const matchedOp: ActiveOperator =
          mode === 'lock'
            ? {
                id: targetId,
                username: currentOperatorUsername || '',
                nama_lengkap: currentOperatorName || 'Kasir',
                role: currentOperatorRole || 'Kasir/Front Desk'
              }
            : operators.find((op) => op.id === targetId) || {
                id: targetId,
                username: '',
                nama_lengkap: 'Kasir',
                role: 'Kasir/Front Desk'
              };
        resetFailedAttempts();
        onUnlockSuccess(matchedOp);
        setPin('');
        return;
      }

      const { data, error } = await supabase.rpc('verify_operator_pin', {
        p_operator_id: targetId,
        p_pin: pin
      });

      if (error) throw error;

      if (!data?.valid || !data?.operator) {
        recordFailedAttempt(data?.message || 'PIN salah. Silakan coba lagi.');
        setPin('');
        return;
      }

      await saveOfflineOperatorPin(data.operator.id, pin);
      resetFailedAttempts();
      onUnlockSuccess(data.operator as ActiveOperator);
      setPin('');
    } catch (err: any) {
      // Fallback ke verifier offline jika jaringan mendadak putus saat request
      const validOffline = await verifyOfflineOperatorPin(targetId, pin);
      if (validOffline) {
        const matchedOp: ActiveOperator =
          mode === 'lock'
            ? {
                id: targetId,
                username: currentOperatorUsername || '',
                nama_lengkap: currentOperatorName || 'Kasir',
                role: currentOperatorRole || 'Kasir/Front Desk'
              }
            : operators.find((op) => op.id === targetId) || {
                id: targetId,
                username: '',
                nama_lengkap: 'Kasir',
                role: 'Kasir/Front Desk'
              };
        resetFailedAttempts();
        onUnlockSuccess(matchedOp);
        setPin('');
        return;
      }
      recordFailedAttempt(err?.message || 'Gagal memverifikasi PIN.');
      setPin('');
    } finally {
      setIsVerifying(false);
    }
  };

  // Keyboard support for desktop/external keyboard
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length === 6) {
        e.preventDefault();
        handleVerify();
      } else if (e.key === 'Escape' && mode === 'switch' && onClose) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!isOpen) return null;

  const selectedOperator = operators.find((op) => op.id === selectedOperatorId);
  const isCooldown = cooldownRemaining > 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'lock' ? 'Layar Kasir Terkunci' : 'Ganti Kasir Cepat'}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#181A1F] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#181A1F]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              {mode === 'lock' ? <Lock className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-100">
                {mode === 'lock' ? 'Layar Kasir Terkunci' : 'Ganti Kasir Cepat'}
              </h2>
              <p className="text-xs text-zinc-400">
                {mode === 'lock'
                  ? `Operator sebelumnya: ${currentOperatorName || 'Kasir'}`
                  : 'Pilih operator dan masukkan PIN 6 digit'}
              </p>
            </div>
          </div>
          {mode === 'switch' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-200 hover:bg-white/5 cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          {/* Operator Display (Lock) or Selector (Switch) */}
          {mode === 'lock' ? (
            <div className="p-3.5 rounded-2xl bg-[#0F1012] border border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] font-bold text-sm flex-shrink-0">
                {(currentOperatorName || 'K').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-zinc-400">Terkunci oleh operator aktif</p>
                <p className="text-sm font-bold text-zinc-100 truncate">
                  {currentOperatorName || 'Kasir'}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-2">
                Pilih Operator
              </label>
              {isLoadingOperators ? (
                <div className="h-12 rounded-xl bg-[#0F1012] border border-white/10 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                  Memuat daftar operator...
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                  {operators.map((op) => {
                    const isSelected = op.id === selectedOperatorId;
                    const isOwner = op.role === 'Owner/Manager';
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => {
                          setSelectedOperatorId(op.id);
                          setErrorMsg(null);
                        }}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-center ${
                          isSelected
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-zinc-100'
                            : 'bg-[#0F1012] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <span className="text-xs font-semibold truncate">{op.nama_lengkap}</span>
                        <span className="text-[10px] text-zinc-400 flex items-center gap-1 mt-0.5">
                          {isOwner && <Shield className="w-3 h-3 text-[#D4AF37]" />}
                          {isOwner ? 'Pemilik / Manajer' : 'Kasir'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* PIN Dots / Digits Display */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-zinc-300">
                PIN {mode === 'lock' ? (currentOperatorName || 'Operator') : (selectedOperator ? selectedOperator.nama_lengkap : 'Operator')}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-[#D4AF37] tabular-nums">
                  {pin.length}/6 digit
                </span>
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/5 cursor-pointer"
                  title={showPin ? 'Sembunyikan angka PIN' : 'Lihat angka PIN'}
                  aria-label={showPin ? 'Sembunyikan angka PIN' : 'Lihat angka PIN'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="h-14 rounded-2xl bg-[#0F1012] border border-white/10 flex items-center justify-center gap-3 px-4">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const digitChar = pin[idx];
                const filled = idx < pin.length;
                if (showPin) {
                  return (
                    <span
                      key={idx}
                      className={`w-7 h-9 rounded-lg border flex items-center justify-center font-mono text-base font-bold transition-all ${
                        filled
                          ? 'border-[#D4AF37]/60 bg-[#D4AF37]/10 text-zinc-100'
                          : 'border-white/10 text-zinc-600'
                      }`}
                    >
                      {filled ? digitChar : '•'}
                    </span>
                  );
                }
                return (
                  <span
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full transition-all ${
                      filled
                        ? 'bg-[#D4AF37] scale-110 shadow-[0_0_8px_rgba(212,175,55,0.6)]'
                        : 'bg-zinc-700'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {isCooldown ? (
            <div className="p-3 rounded-xl border status-warning text-xs font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 flex-shrink-0" />
              <span>Terlalu banyak percobaan salah. Tunggu <strong>{cooldownRemaining} detik</strong> sebelum mencoba lagi.</span>
            </div>
          ) : errorMsg ? (
            <div className="p-3 rounded-xl border status-error text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {failedAttempts >= 3 && (
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-zinc-300 flex items-start gap-2">
              <HelpCircle className="w-4 h-4 flex-shrink-0 text-[#D4AF37] mt-0.5" />
              <span>
                {mode === 'lock'
                  ? 'Lupa PIN? Hubungi Owner untuk reset PIN, atau gunakan Keluar Sistem.'
                  : 'Lupa PIN? Hubungi Owner untuk reset PIN akun Anda.'}
              </span>
            </div>
          )}

          {/* Tablet-friendly Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                disabled={isVerifying || isCooldown}
                className="min-h-[52px] rounded-2xl bg-[#0F1012] border border-white/10 text-lg font-bold text-zinc-100 hover:bg-[#22252C] active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              disabled={isVerifying || isCooldown}
              className="min-h-[52px] rounded-2xl bg-[#0F1012] border border-white/10 text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-[#22252C] active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              disabled={isVerifying || isCooldown}
              className="min-h-[52px] rounded-2xl bg-[#0F1012] border border-white/10 text-lg font-bold text-zinc-100 hover:bg-[#22252C] active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              disabled={isVerifying || isCooldown || pin.length === 0}
              aria-label="Hapus 1 digit"
              className="min-h-[52px] rounded-2xl bg-[#0F1012] border border-white/10 flex items-center justify-center text-zinc-300 hover:bg-[#22252C] active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleVerify}
              disabled={isVerifying || isCooldown || pin.length !== 6 || (mode === 'switch' && !selectedOperatorId)}
              className="w-full min-h-[48px] rounded-2xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-50 text-[#0F1012] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memverifikasi PIN...
                </>
              ) : isCooldown ? (
                `Tunggu ${cooldownRemaining} detik...`
              ) : mode === 'lock' ? (
                'Buka Kunci Layar'
              ) : (
                'Aktifkan Operator'
              )}
            </button>

            {mode === 'lock' && onFullLogout && (
              <button
                type="button"
                onClick={onFullLogout}
                className="w-full min-h-[40px] rounded-xl text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Sistem (Logout Penuh)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
