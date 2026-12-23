export const OWNER_VOID_PIN_KEY = 'noircut_owner_void_pin';
export const DEFAULT_OWNER_VOID_PIN = '123456';

export function getOwnerVoidPin(): string {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(OWNER_VOID_PIN_KEY);
    if (saved && saved.trim().length > 0) return saved.trim();
  }
  return DEFAULT_OWNER_VOID_PIN;
}

export function verifyOwnerVoidPin(inputPin: string): boolean {
  return inputPin.trim() === getOwnerVoidPin();
}
