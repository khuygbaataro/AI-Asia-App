// Апп доторх хөтөч (Messenger, Instagram, Facebook, TikTok, Line, Android WebView) илрүүлэх.
// Google эдгээрт OAuth-ийг хориглодог (disallowed_useragent), тиймээс "хөтчөөр нээ" гэж зааварчилна.

export type InAppBrowser = 'messenger' | 'instagram' | 'facebook' | 'tiktok' | 'line' | 'webview';

/** avatar.json inAppBrowser.textNamed-ийн {app}-д орох нэр. webview → textGeneric. */
export const IN_APP_BROWSER_NAMES: Record<Exclude<InAppBrowser, 'webview'>, string> = {
  messenger: 'Messenger',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  line: 'LINE',
};

export function detectInAppBrowser(userAgent: string | null | undefined): InAppBrowser | null {
  const ua = userAgent ?? '';
  if (!ua) return null;
  if (/Messenger|FB_IAB\/MESSENGER|FBAN\/MessengerForiOS|MessengerLite/i.test(ua)) return 'messenger';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return 'facebook';
  if (/musical_ly|TikTok|BytedanceWebview|trill_|ByteLocale/i.test(ua)) return 'tiktok';
  if (/\bLine\/\d/i.test(ua)) return 'line';
  // Android WebView: "; wv)" тэмдэгтэй.
  if (/Android/i.test(ua) && /;\s?wv\)/i.test(ua)) return 'webview';
  return null;
}

export function currentUserAgent(): string | null {
  const nav = (globalThis as { navigator?: { userAgent?: string } }).navigator;
  return typeof nav?.userAgent === 'string' ? nav.userAgent : null;
}
