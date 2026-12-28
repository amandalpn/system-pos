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

export function getTodayPettyCashTotal(shiftId?: string): number {
  return getTodayPettyCashList()
    .filter((item) => (shiftId ? item.shiftId === shiftId : true))
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

/**
 * Fetch today's petty cash entries from Supabase and sync local cache so cross-browser views stay consistent.
 */
export async function fetchTodayPettyCashFromCloud(): Promise<PettyCashEntry[]> {
  const localItems = getTodayPettyCashList();
  try {
    const { supabase } = await import('../lib/supabaseClient');
    const startOfTodayJakarta = new Date(`${getLocalDateKey()}T00:00:00+07:00`).toISOString();

    const { data, error } = await supabase
      .from('petty_cash_entries')
      .select('id, shift_id, category, note, amount, operator_name, created_at')
      .gte('created_at', startOfTodayJakarta)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) {
      return localItems;
    }

    const cloudItems: PettyCashEntry[] = data.map((row: any) => ({
      id: row.id,
      shiftId: row.shift_id || undefined,
      createdAt: row.created_at,
      category: row.category as PettyCashCategory,
      note: row.note,
      amount: Number(row.amount) || 0,
      operatorName: row.operator_name || 'Kasir',
    }));

    // Merge local-only entries that haven't been synced to cloud yet
    const cloudIds = new Set(cloudItems.map((item) => item.id));
    const localOnly = localItems.filter((item) => !cloudIds.has(item.id));
    const merged = [...localOnly, ...cloudItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (
      merged.length !== localItems.length ||
      merged.some((item, idx) => item.id !== localItems[idx]?.id)
    ) {
      writeDailyArray(PETTY_CASH_KEY, merged);
    }

    return merged;
  } catch {
    return localItems;
  }
}

export async function syncPettyCashEntryToCloud(entry: PettyCashEntry): Promise<void> {
  try {
    const { supabase } = await import('../lib/supabaseClient');
    const { error } = await supabase.from('petty_cash_entries').insert({
      id: entry.id,
      shift_id: entry.shiftId || null,
      category: entry.category,
      note: entry.note,
      amount: entry.amount,
      operator_name: entry.operatorName,
      created_at: entry.createdAt,
    });
    if (error) {
      console.warn('Failed to sync petty cash entry to Supabase:', error.message);
    }
  } catch (err) {
    console.warn('Failed to sync petty cash entry to Supabase:', err);
  }
}

export async function deletePettyCashEntryFromCloud(id: string): Promise<void> {
  try {
    const { supabase } = await import('../lib/supabaseClient');
    const { error } = await supabase.from('petty_cash_entries').delete().eq('id', id);
    if (error) {
      console.warn('Failed to delete petty cash entry from Supabase:', error.message);
    }
  } catch (err) {
    console.warn('Failed to delete petty cash entry from Supabase:', err);
  }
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

export function deleteCapsterTipEntry(id: string): void {
  const current = getTodayTipsList();
  writeDailyArray(
    CAPSTER_TIPS_KEY,
    current.filter((item) => item.id !== id)
  );
}

export async function deleteCapsterTipEntryFromCloud(id: string): Promise<void> {
  try {
    const { supabase } = await import('../lib/supabaseClient');
    const { error } = await supabase.from('capster_tips').delete().eq('id', id);
    if (error) {
      console.warn('Failed to delete capster tip from Supabase:', error.message);
    }
  } catch (err) {
    console.warn('Failed to delete capster tip from Supabase:', err);
  }
}

/**
 * Fetch today's capster tips from Supabase and merge with local cache for cross-browser consistency.
 */
export async function fetchTodayTipsFromCloud(): Promise<CapsterTipEntry[]> {
  const localItems = getTodayTipsList();
  try {
    const { supabase } = await import('../lib/supabaseClient');
    const startOfTodayJakarta = new Date(`${getLocalDateKey()}T00:00:00+07:00`).toISOString();

    const { data, error } = await supabase
      .from('capster_tips')
      .select('id, capster_name, transaction_id, amount, note, created_at')
      .gte('created_at', startOfTodayJakarta)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) {
      return localItems;
    }

    const cloudItems: CapsterTipEntry[] = data.map((row: any) => ({
      id: row.id,
      createdAt: row.created_at,
      capsterName: row.capster_name || 'Kapster',
      transactionId: row.transaction_id || undefined,
      amount: Number(row.amount) || 0,
      note: row.note || undefined,
    }));

    const cloudIds = new Set(cloudItems.map((item) => item.id));
    const localOnly = localItems.filter((item) => !cloudIds.has(item.id));
    const merged = [...localOnly, ...cloudItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (
      merged.length !== localItems.length ||
      merged.some((item, idx) => item.id !== localItems[idx]?.id)
    ) {
      writeDailyArray(CAPSTER_TIPS_KEY, merged);
    }

    return merged;
  } catch {
    return localItems;
  }
}

export async function syncCapsterTipToCloud(entry: CapsterTipEntry): Promise<void> {
  try {
    const { supabase } = await import('../lib/supabaseClient');
    const { error } = await supabase.from('capster_tips').insert({
      id: entry.id,
      capster_name: entry.capsterName,
      transaction_id: entry.transactionId || null,
      amount: entry.amount,
      note: entry.note || null,
      created_at: entry.createdAt,
    });
    if (error) {
      console.warn('Failed to sync capster tip to Supabase:', error.message);
    }
  } catch (err) {
    console.warn('Failed to sync capster tip to Supabase:', err);
  }
}
