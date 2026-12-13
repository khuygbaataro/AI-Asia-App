// Тестийн эрсдэлтэй хариулт/үр дүн → crisis гэж тэмдэглэнэ (useAccount.markCrisis).
// Үүний дараа QUIET_AFTER_CRISIS_MS хугацаанд эрдэнийн гялбаа, AI санал унтарна.
// Зөвхөн цаг тэмдэглэнэ: хариулт, оноо хаашаа ч явахгүй.
import { useAccount } from './account';

export function signalCrisisIf(risky: boolean, mark: () => void = () => useAccount.getState().markCrisis()): boolean {
  if (!risky) return false;
  try {
    mark();
  } catch {
    // тэмдэглэж чадаагүй ч SupportCard гарсан хэвээр
  }
  return true;
}
