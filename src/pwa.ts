// Интернэтгүй ажиллагаа: dist/sw.js-ийг (scripts/make-sw.mjs үүсгэдэг) бүртгэнэ.
// Зөвхөн production вэб. Шинэ хувилбар татагдсан бол дараагийн нээлтэд, хэрэглэгч юм хийж эхлэхээс өмнө солигдоно.
import { Platform } from 'react-native';

export function registerOffline(): void {
  if (__DEV__ || Platform.OS !== 'web' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  let reloaded = false;
  void sw
    .getRegistration()
    .then((old) => {
      if (old?.waiting && sw.controller) {
        sw.addEventListener('controllerchange', () => {
          if (reloaded) return;
          reloaded = true;
          window.location.reload();
        });
        old.waiting.postMessage('amar-activate');
      }
      return sw.register('/sw.js');
    })
    .catch(() => {
      // Дэмждэггүй хөтөч, нууц горим: апп интернэттэй үед хэвийн ажиллана.
    });
}

/** Интернэт байхгүй нь тодорхой үед true (мэдэхгүй бол false). */
export function isOffline(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
}
