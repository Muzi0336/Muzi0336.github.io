import { onMounted, onUnmounted, ref } from 'vue';

// The head script resolves the initial palette before the first paint. Only
// subscribe after hydration so server-rendered controls never assume a device theme.
export function useTheme() {
  const dark = ref(false);
  const preference = ref('system');
  const key = 'zyyc.theme';
  let system: MediaQueryList;

  function sync() {
    const root = document.documentElement;
    preference.value = root.dataset.preference || 'system';
    dark.value = preference.value === 'system' ? system.matches : preference.value === 'dark';
    root.dataset.theme = dark.value ? 'dark' : 'light';
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', dark.value ? '#111827' : '#f8f4e9');
  }
  function apply(value: string | null) {
    document.documentElement.dataset.preference = value === 'dark' || value === 'light' ? value : 'system';
    window.dispatchEvent(new Event('site-theme-change'));
  }
  function choose(value: string) {
    apply(value);
    try {
      if (value === 'system') localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch { /* The current page still works when storage is disabled. */ }
  }
  function storage(event: StorageEvent) {
    if (event.key === key || event.key === null) apply(event.newValue);
  }
  onMounted(() => {
    system = matchMedia('(prefers-color-scheme: dark)');
    sync();
    system.addEventListener('change', sync);
    window.addEventListener('storage', storage);
    window.addEventListener('site-theme-change', sync);
  });
  onUnmounted(() => {
    system.removeEventListener('change', sync);
    window.removeEventListener('storage', storage);
    window.removeEventListener('site-theme-change', sync);
  });
  return { dark, preference, choose };
}
