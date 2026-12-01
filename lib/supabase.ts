export interface SupabaseConfig {
  url: string;
  isConfigured: boolean;
  source: 'env' | 'custom' | 'none';
}

const STORAGE_KEY_URL = 'hideaway_supabase_url';

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  if (envUrl && !envUrl.includes('your-project.supabase.co')) {
    return { url: envUrl, isConfigured: true, source: 'env' };
  }

  const customUrl = typeof localStorage === 'undefined'
    ? ''
    : localStorage.getItem(STORAGE_KEY_URL)?.trim() || '';
  if (customUrl) return { url: customUrl, isConfigured: true, source: 'custom' };

  return { url: envUrl || '', isConfigured: false, source: 'none' };
}
