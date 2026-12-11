// Бүртгэлийн хадгалалтын нэг интерфэйс: үүл (Supabase) ба локал ("нэвтрэхгүйгээр турших").
// Энд зөвхөн дүр, нэр, эрдэнэ, хувцас. Mood, тест, тэмдэглэл, нойр/стресс хэзээ ч энд орохгүй.

import type { AvatarConfig, Equipped, Slot } from '../avatar/types';
import type { LedgerKind, StepNumber } from '../economy/rules';

export type AccountMode = 'local' | 'cloud';

export interface AccountSnapshot {
  mode: AccountMode;
  displayName: string | null;
  avatar: AvatarConfig | null;
  balance: number;
  owned: string[];
  equipped: Equipped;
  welcomeClaimed: boolean;
  /** Алхам хийсэн нийт өдөр (эрдэнийн шатанд). */
  totalDays: number;
}

export interface Gain {
  kind: LedgerKind;
  ref: string;
  amount: number;
}

export type AccountError =
  | 'not_found'
  | 'owned'
  | 'insufficient'
  | 'not_owned'
  | 'wrong_slot'
  | 'invalid'
  | 'disabled'
  | 'auth'
  | 'network'
  | 'unknown';

export type RepoResult = { ok: true; gained: Gain[]; snapshot: AccountSnapshot } | { ok: false; error: AccountError };

export interface AccountRepo {
  readonly mode: AccountMode;
  load(): Promise<AccountSnapshot | null>;
  /** Нэр урьдчилан validateAvatarName-ээр шалгагдсан байх ёстой. */
  saveProfile(name: string, avatar: AvatarConfig): Promise<RepoResult>;
  claimWelcome(): Promise<RepoResult>;
  /** Зөвхөн алхмын дугаар. Агуулга (мэдрэмж, бичвэр, үнэлгээ) хэзээ ч дамжуулахгүй. */
  claimStep(step: StepNumber): Promise<RepoResult>;
  buyItem(itemId: string): Promise<RepoResult>;
  equip(slot: Slot, itemId: string | null): Promise<RepoResult>;
  /** Туршилтын +200. Туршилтын горим унтраалттай бол 'disabled'. */
  testGrant(): Promise<RepoResult>;
  /** Энэ бүртгэлийн бүх өгөгдлийг устгана (үүлэнд: auth.users мөр хүртэл). */
  deleteAll(): Promise<{ ok: true } | { ok: false; error: AccountError }>;
}
