// Google-ээр нэвтрэх товчны үйлдэл. Товчны дэргэдэх тайлбарыг (signin.consentLine) уншаад дарснаар
// үүлэнд хадгалах, гадаадад дамжуулах хоёр зөвшөөрлийг өгнө; хоёуланг нь цагтай нь тэмдэглэнэ.
import { useState } from 'react';

import { useAccount } from '../state/account';
import { clearCloudConsent, saveCloudConsent } from './consentStore';

export function useGoogleSignIn() {
  const signIn = useAccount((s) => s.signInWithGoogle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'cancelled' | 'error' | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    saveCloudConsent(true, true, new Date());
    const res = await signIn({ cloud: true, abroad: true });
    setBusy(false);
    if (!res.ok) {
      clearCloudConsent();
      setError(res.error === 'cancelled' ? 'cancelled' : 'error');
    }
  };

  return { start, busy, error };
}
