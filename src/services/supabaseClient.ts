import { createClient, SupabaseClient } from '@supabase/supabase-js';

const STORAGE_KEY_URL = 'wma_supabase_url';
const STORAGE_KEY_KEY = 'wma_supabase_anon_key';

export function getSupabaseCredentials(): { url: string; anonKey: string } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string) || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || '';

  const localUrl = localStorage.getItem(STORAGE_KEY_URL) || '';
  const localKey = localStorage.getItem(STORAGE_KEY_KEY) || '';

  return {
    url: localUrl.trim() || envUrl.trim(),
    anonKey: localKey.trim() || envKey.trim(),
  };
}

export function saveSupabaseCredentials(url: string, anonKey: string): void {
  if (url.trim()) {
    localStorage.setItem(STORAGE_KEY_URL, url.trim());
  } else {
    localStorage.removeItem(STORAGE_KEY_URL);
  }

  if (anonKey.trim()) {
    localStorage.setItem(STORAGE_KEY_KEY, anonKey.trim());
  } else {
    localStorage.removeItem(STORAGE_KEY_KEY);
  }
}

let cachedClient: SupabaseClient | null = null;
let lastUsedUrl = '';
let lastUsedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseCredentials();

  if (!url || !anonKey) {
    cachedClient = null;
    return null;
  }

  if (cachedClient && lastUsedUrl === url && lastUsedKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    lastUsedUrl = url;
    lastUsedKey = anonKey;
    return cachedClient;
  } catch (error) {
    console.error('Failed to create Supabase client:', error);
    cachedClient = null;
    return null;
  }
}

export async function testSupabaseConnection(url?: string, anonKey?: string): Promise<{ success: boolean; message: string }> {
  const targetUrl = url !== undefined ? url.trim() : getSupabaseCredentials().url;
  const targetKey = anonKey !== undefined ? anonKey.trim() : getSupabaseCredentials().anonKey;

  if (!targetUrl || !targetKey) {
    return {
      success: false,
      message: 'ยังไม่ได้ระบุ Supabase URL หรือ Anon Public Key ในระบบ',
    };
  }

  try {
    const testClient = createClient(targetUrl, targetKey);
    // Ping a standard endpoint or table
    const { error } = await testClient.from('profiles').select('id').limit(1);
    
    // In Supabase, if the table doesn't exist yet, it returns a 404 or relation error,
    // but connectivity itself succeeded.
    if (error && error.code !== 'PGRST116' && error.code !== '42P01') {
      // If error is unauthorized or invalid API key
      if (error.code === 'PGRST301' || error.message.includes('API key')) {
        return {
          success: false,
          message: `เชื่อมต่อไม่สำเร็จ: รหัส API Key ไม่ถูกต้อง (${error.message})`,
        };
      }
    }

    return {
      success: true,
      message: 'เชื่อมต่อฐานข้อมูล Supabase สำเร็จเรียบร้อย',
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: `เกิดข้อผิดพลาดในการเชื่อมต่อ: ${errorMsg}`,
    };
  }
}
