import { useEffect, useState } from 'react';

const MOODS = [
  { id: 'studio', label: 'Studio', color: '#e2e8f0', glow: 0, ambient: 0 },
  { id: 'cinematic', label: 'Cinematic', color: '#f59e0b', glow: 18, ambient: 22 },
  { id: 'ambient', label: 'Soft Ambient', color: '#a7f3d0', glow: 10, ambient: 30 },
  { id: 'neon', label: 'Neon Glow', color: '#22d3ee', glow: 42, ambient: 26 },
  { id: 'warm', label: 'Warm Golden', color: '#fbbf24', glow: 24, ambient: 34 },
  { id: 'cool', label: 'Cool Blue', color: '#60a5fa', glow: 20, ambient: 28 },
  { id: 'dramatic', label: 'Dramatic Shadow', color: '#94a3b8', glow: 6, ambient: 8 },
  { id: 'rgb', label: 'RGB', color: '#e879f9', glow: 36, ambient: 30 },
];

const DEFAULTS = { theme: 'light', mood: 'studio', brightness: 100, glow: 0, shadow: 40, ambient: 0, color: '#e2e8f0' };

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('flowguard-theme') || '{}') };
  } catch {
    return DEFAULTS;
  }
}

export default function ThemeControls() {
  const [settings, setSettings] = useState(load);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('flowguard-theme', JSON.stringify(settings));
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.style.setProperty('--fg-brightness', String(settings.brightness / 100));
    root.style.setProperty('--fg-glow', `${settings.glow}px`);
    root.style.setProperty('--fg-shadow', String(settings.shadow / 100));
    root.style.setProperty('--fg-ambient', String(settings.ambient / 100));
    root.style.setProperty('--fg-light-color', settings.color);
    root.dataset.mood = settings.mood;
  }, [settings]);

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  const applyMood = (mood) =>
    update({ mood: mood.id, color: mood.color, glow: mood.glow, ambient: mood.ambient });

  const slider = (label, key, min, max) => (
    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
      <span className="mb-1 flex justify-between">
        {label}
        <span className="tabular-nums text-slate-400">{settings[key]}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={settings[key]}
        onChange={(e) => update({ [key]: Number(e.target.value) })}
        className="w-full accent-slate-900"
      />
    </label>
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
      >
        {settings.theme === 'dark' ? 'Dark' : 'Light'} · Appearance
      </button>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-72 space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Appearance</p>
            <button
              type="button"
              onClick={() => update({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              className={`relative h-6 w-11 rounded-full transition ${settings.theme === 'dark' ? 'bg-slate-900' : 'bg-slate-300'}`}
              aria-label="Toggle dark mode"
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${settings.theme === 'dark' ? 'left-[22px]' : 'left-0.5'}`}
              />
            </button>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Lighting mood</p>
            <div className="grid grid-cols-2 gap-1.5">
              {MOODS.map((mood) => (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => applyMood(mood)}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs font-medium ${
                    settings.mood === mood.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: mood.color }} />
                  {mood.label}
                </button>
              ))}
            </div>
          </div>
          {slider('Brightness', 'brightness', 70, 115)}
          {slider('Glow intensity', 'glow', 0, 60)}
          {slider('Shadow intensity', 'shadow', 0, 100)}
          {slider('Ambient light', 'ambient', 0, 60)}
          <label className="flex items-center justify-between text-xs font-medium text-slate-600">
            Light colour
            <input
              type="color"
              value={settings.color}
              onChange={(e) => update({ color: e.target.value, mood: 'custom' })}
              className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
            />
          </label>
          <button
            type="button"
            onClick={() => setSettings(DEFAULTS)}
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset appearance
          </button>
        </div>
      ) : null}
    </div>
  );
}
