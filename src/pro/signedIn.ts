import { useAccount } from '../state/account';

/** Pro горим зөвхөн Google-ээр нэвтэрсэн (үүлэн) горимд. */
export function useProAccess(): 'loading' | 'ok' | 'notSignedIn' {
  const ready = useAccount((s) => s.ready);
  const mode = useAccount((s) => s.mode);
  if (!ready) return 'loading';
  return mode === 'cloud' ? 'ok' : 'notSignedIn';
}
