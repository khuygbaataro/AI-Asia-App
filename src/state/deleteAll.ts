// "Бүх өгөгдлөө устгах": үүлэн бүртгэл (нэвтэрсэн бол delete_my_account) + утсан дээрх бүх зүйл.
// Үүлэн устгалт амжилтгүй бол (интернэтгүй г.м.) юуг ч устгахгүй: хэрэглэгч дахин оролдох боломжтой хэвээр.

import { clearCloudConsent } from '../account/consentStore';
import { useAccount } from './account';
import type { DeleteResult } from './account';
import { useApp } from './store';

export interface Deleters {
  deleteAccount: () => Promise<DeleteResult>;
  clearLocal: () => Promise<void>;
}

export async function deleteAllMyDataWith(d: Deleters): Promise<DeleteResult> {
  const res = await d.deleteAccount();
  if (res !== 'deleted') return res;
  await d.clearLocal();
  return 'deleted';
}

export function deleteAllMyData(): Promise<DeleteResult> {
  return deleteAllMyDataWith({
    deleteAccount: () => useAccount.getState().deleteAccount(),
    clearLocal: async () => {
      clearCloudConsent();
      await useApp.getState().clearAll();
    },
  });
}
