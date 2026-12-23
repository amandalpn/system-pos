export type PettyCashCategory = 'Operasional' | 'Kebersihan' | 'Perlengkapan' | 'Lainnya';

export interface PettyCashEntry {
  id: string;
  shiftId?: string;
  createdAt: string;
  category: PettyCashCategory;
  note: string;
  amount: number;
  operatorName: string;
}

export interface CapsterTipEntry {
  id: string;
  createdAt: string;
  capsterName: string;
  transactionId?: string;
  amount: number;
  note?: string;
}

const PETTY_CASH_KEY = 'noircut_petty_cash_v1';
const CAPSTER_TIPS_KEY = 'noircut_capster_tips_v1';
export const BARBERSHOP_OPS_EVENT = 'barbershop-ops-updated';

export function getLocalDateKey(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function readDailyArray<T>(storageKey: string): T[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === getLocalDateKey() && Array.isArray(parsed.items)) {
      return parsed.items;
    }
  } catch {
    // Ignore parse errors
  }
  return [];
}

function writeDailyArray<T>(storageKey: string, items: T[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        date: getLocalDateKey(),
        items,
      })
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(BARBERSHOP_OPS_EVENT));
    }
  } catch {
    // Ignore quota errors
  }
}

// ── Petty Cash (Kas Keluar) ──

export function getTodayPettyCashList(): PettyCashEntry[] {
  return readDailyArray<PettyCashEntry>(PETTY_CASH_KEY);
}

export function addPettyCashEntry(input: Omit<PettyCashEntry, 'id' | 'createdAt'>): PettyCashEntry | null {
  const amount = Number(input.amount);
  const note = input.note.trim();
  if (!note || isNaN(amount) || amount <= 0) return null;

  const entry: PettyCashEntry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    shiftId: input.shiftId,
    category: input.category,
    note,
    amount,
    operatorName: input.operatorName || 'Kasir',
  };

  const current = getTodayPettyCashList();
  writeDailyArray(PETTY_CASH_KEY, [entry, ...current]);
  return entry;
}

export function deletePettyCashEntry(id: string): void {
  const current = getTodayPettyCashList();
  writeDailyArray(
    PETTY_CASH_KEY,
    current.filter((item) => item.id !== id)
  );
}

export function getTodayPettyCashTotal(): number {
  return getTodayPettyCashList().reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

// ── Capster Tips (Tip Kapster) ──

export function getTodayTipsList(): CapsterTipEntry[] {
  return readDailyArray<CapsterTipEntry>(CAPSTER_TIPS_KEY);
}

export function addCapsterTipEntry(input: Omit<CapsterTipEntry, 'id' | 'createdAt'>): CapsterTipEntry | null {
  const amount = Number(input.amount);
  const capsterName = input.capsterName.trim() || 'Kapster';
  if (isNaN(amount) || amount <= 0) return null;

  const entry: CapsterTipEntry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    capsterName,
    transactionId: input.transactionId,
    amount,
    note: input.note?.trim() || undefined,
  };

  const current = getTodayTipsList();
  writeDailyArray(CAPSTER_TIPS_KEY, [entry, ...current]);
  return entry;
}

export function getTodayTipsTotal(): number {
  return getTodayTipsList().reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}
