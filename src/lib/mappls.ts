// Loads MapmyIndia's (Mappls) map SDK once per page. Its maps draw India's official
// border. The key is the web app's static key from the Mappls console; it ends up in
// the page either way, so keep it limited to the site's domains in the console.
export const MAPPLS_KEY: string = import.meta.env.VITE_MAP_KEY || '';

export function mapplsScriptUrl(key: string): string {
  return `https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=${encodeURIComponent(key)}`;
}

let loading: Promise<any> | null = null;

// Resolves with the global `mappls` object; rejects with no key or when the script fails
export function loadMappls(): Promise<any> {
  const w = window as any;
  if (w.mappls?.Map) return Promise.resolve(w.mappls);
  if (!MAPPLS_KEY) return Promise.reject(new Error('No map key set (VITE_MAP_KEY)'));
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = mapplsScriptUrl(MAPPLS_KEY);
    script.async = true;
    script.onload = () => (w.mappls?.Map ? resolve(w.mappls) : reject(new Error('The map did not load')));
    script.onerror = () => reject(new Error('The map did not load'));
    document.head.append(script);
  }).catch((err) => {
    // Let the next map on the page try again
    loading = null;
    throw err;
  });
  return loading;
}
