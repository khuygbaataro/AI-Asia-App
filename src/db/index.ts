import { createLocalStorageRepository } from './localStorage';
import type { Repository } from './types';

export * from './types';
export { createLocalStorageRepository, memoryStore, STORAGE_KEY } from './localStorage';

/** Аппын нэг хадгалалт. sqlite руу шилжихэд зөвхөн энэ мөрийг солино. */
export const db: Repository = createLocalStorageRepository();

let counter = 0;
export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
