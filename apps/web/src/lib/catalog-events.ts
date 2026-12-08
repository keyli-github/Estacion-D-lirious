export const catalogChannel='estacion-catalog';
export const catalogEvent='updated';
export const catalogStorageKey='estacion-catalog-updated';

export function announceCatalogChange() {
  try {
    localStorage.setItem(catalogStorageKey,crypto.randomUUID());
  } catch { /* Supabase Realtime also notifies visitors. */ }
}
