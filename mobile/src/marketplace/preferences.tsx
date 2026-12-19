import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { nationwide } from './catalog';

const storageKey = 'marketplace.preferences.v1';
type Preferences = { city: string; saved: string[] };
const defaults: Preferences = { city: nationwide, saved: [] };
const Context = createContext<(Preferences & {
  setCity: (city: string) => void;
  toggle: (id: string) => void;
}) | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then(raw => {
      const value = raw && JSON.parse(raw);
      setPrefs(value && typeof value.city === 'string' && Array.isArray(value.saved) ? value : defaults);
    }).catch(() => setPrefs(defaults));
  }, []);

  useEffect(() => {
    if (prefs) {
      AsyncStorage.setItem(storageKey, JSON.stringify(prefs)).catch(() =>
        console.warn('Could not store marketplace preferences.'));
    }
  }, [prefs]);

  if (!prefs) return null;
  return (
    <Context.Provider value={{
      ...prefs,
      setCity: city => setPrefs({ ...prefs, city }),
      toggle: id => setPrefs({
        ...prefs,
        saved: prefs.saved.includes(id) ? prefs.saved.filter(x => x !== id) : [...prefs.saved, id],
      }),
    }}>
      {children}
    </Context.Provider>
  );
}

export function usePreferences() {
  const prefs = useContext(Context);
  if (!prefs) throw new Error('PreferencesProvider is missing');
  return prefs;
}
