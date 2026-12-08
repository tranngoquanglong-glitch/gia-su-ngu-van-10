/**
 * Shared Google Apps Script client for Gia Sư Ngữ Văn.
 * - Fixed default APPS_SCRIPT_URL pointing to the deployed Google Apps Script Web App.
 * - ALL POST requests strictly use `Content-Type: text/plain;charset=utf-8` to avoid CORS preflight blocking on browsers and mobile.
 */

export const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzrwohl4kzt9sQfIzu7lgGbG0wxASzhcuBwgZmE7Ls6CHTKZOSSquYw4-NoIAbKEAbGXA/exec';
export const DEFAULT_DRIVE_FOLDER_ID = '1l4c8bM-hmtlD-LOrEDA_SrBkKDI5ZfT5';
export const APPS_SCRIPT_STORAGE_KEY = 'giasuvan_apps_script_url';

const LEGACY_URLS = new Set([
  'DÁN_LINK_WEB_APP_URL_CỦA_BẠN_VÀO_ĐÂY',
  'https://script.google.com/macros/s/AKfycbxMGhelu_bTUnCiea_RlF0PQrvNHJmS6czujvgsrNvdB2kSjXueHH2uq6AXpssmq9sy/exec',
]);

export function getSavedAppsScriptUrl(): string {
  try {
    const saved = localStorage.getItem(APPS_SCRIPT_STORAGE_KEY);
    if (saved && saved.trim() && !LEGACY_URLS.has(saved.trim())) {
      return saved.trim();
    }
    if (saved && LEGACY_URLS.has(saved.trim())) {
      localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, APPS_SCRIPT_URL);
    }
  } catch {
    // Ignore storage errors
  }
  return APPS_SCRIPT_URL;
}

export function saveAppsScriptUrl(url: string): string {
  const cleaned =
    url.trim() && !LEGACY_URLS.has(url.trim()) ? url.trim() : APPS_SCRIPT_URL;
  try {
    localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, cleaned);
  } catch {
    // Ignore storage errors
  }
  return cleaned;
}

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/') ||
    trimmed.startsWith('https://script.googleusercontent.com/')
  );
}

export async function postAppsScript<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {},
  overrideUrl?: string,
): Promise<T | null> {
  const targetUrl = (overrideUrl ?? getSavedAppsScriptUrl()).trim();
  if (!isValidAppsScriptUrl(targetUrl)) {
    return null;
  }
  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, ...payload }),
  });
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    if (!res.ok) {
      throw new Error(`Apps Script trả về mã lỗi HTTP ${res.status}.`);
    }
    return null;
  }
}

export async function getAppsScript<T = Record<string, unknown>>(
  action: string,
  params: Record<string, string> = {},
  overrideUrl?: string,
): Promise<T | null> {
  const targetUrl = (overrideUrl ?? getSavedAppsScriptUrl()).trim();
  if (!isValidAppsScriptUrl(targetUrl)) {
    return null;
  }
  const qs = new URLSearchParams({ action, ...params }).toString();
  const sep = targetUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${targetUrl}${sep}${qs}`);
  if (!res.ok) return null;
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
