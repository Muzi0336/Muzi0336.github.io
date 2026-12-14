import { onMounted, onUnmounted, ref } from 'vue';
import { palettes } from '../data/palettes';

// The head script resolves the initial palette before the first paint. Only
// subscribe after hydration so server-rendered controls never assume a device theme.
export function useTheme() {
  const dark = ref(false);
  const preference = ref('system');
  const palette = ref<(typeof palettes)[number]>(palettes[0]);
  const textTone = ref('soft');
  const key = 'zyyc.theme';
  const paletteKey = 'zyyc.darkPalette';
  const toneKey = 'zyyc.darkText';
  let system: MediaQueryList;

  function sync() {
    const root = document.documentElement;
    palette.value = palettes.find(p => p.id === root.dataset.palette) ?? palettes[0];
    preference.value = root.dataset.preference || 'system';
    textTone.value = root.dataset.textTone || 'soft';
    dark.value = preference.value === 'system' ? system.matches : preference.value === 'dark';
    root.dataset.theme = dark.value ? 'dark' : 'light';
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', dark.value ? palette.value.ground : '#f8f4e9');
  }
  function apply(setting: string | null, value: string | null) {
    const root = document.documentElement;
    if (setting === key || setting === null) {
      root.dataset.preference = value === 'dark' || value === 'light' ? value : 'system';
    }
    if (setting === paletteKey || setting === null) {
      const selected = palettes.find(p => p.id === value) ?? palettes[0];
      root.dataset.palette = selected.id;
      root.style.setProperty('--night-ground', selected.ground);
    }
    if (setting === toneKey || setting === null) {
      root.dataset.textTone = value === 'dim' || value === 'bright' ? value : 'soft';
    }
    window.dispatchEvent(new Event('site-theme-change'));
  }
  function save(setting: string, value: string) {
    apply(setting, value);
    try {
      if (value === 'system') localStorage.removeItem(setting);
      else localStorage.setItem(setting, value);
    } catch { /* The current page still works when storage is disabled. */ }
  }
  function storage(event: StorageEvent) {
    if (event.key === null || [key, paletteKey, toneKey].includes(event.key)) apply(event.key, event.newValue);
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
  return {
    dark, preference, palette, textTone,
    choose: (value: string) => save(key, value),
    choosePalette: (id: string) => save(paletteKey, id),
    chooseTextTone: (tone: string) => save(toneKey, tone),
  };
}
