import React, { useState, useEffect } from 'react';

export const safeNum = (val: number | string): number => {
  if (typeof val === 'number') return val;
  const parsed = parseFloat(val);
  return isNaN(parsed) ? 0 : parsed;
};

export const downloadCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const formatScientific = (num: number, decimals = 2): string => {
  if (num === 0) return '0';
  // Below 0.01, fixed notation with two decimals would print a real value as "0.00";
  // between 0.01 and 1 it would keep only one or two significant figures.
  const abs = Math.abs(num);
  if (abs < 0.01 || abs >= 10000) return num.toExponential(decimals);
  if (abs < 1) return String(parseFloat(num.toPrecision(Math.max(3, decimals + 1))));
  return num.toFixed(decimals);
};

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// A stored value from an older build may have a different shape. Keep it only where its
// type matches the default; for objects, start from the defaults and take each stored key
// whose type matches, so a missing key falls back to its default instead of undefined and
// keys the current code doesn't know are dropped. A number field may legitimately hold ''.
export function reconcileStored<T>(stored: unknown, initialValue: T): T {
  if (isPlainObject(initialValue)) {
    if (!isPlainObject(stored)) return initialValue;
    const merged: Record<string, unknown> = { ...initialValue };
    for (const k of Object.keys(initialValue)) {
      if (k in stored) merged[k] = reconcileStored(stored[k], (initialValue as Record<string, unknown>)[k]);
    }
    return merged as T;
  }
  if (Array.isArray(initialValue)) return (Array.isArray(stored) ? stored : initialValue) as T;
  if (initialValue === null || initialValue === undefined) return stored as T;
  if (typeof initialValue === 'number') {
    return ((typeof stored === 'number' && Number.isFinite(stored)) || stored === '' ? stored : initialValue) as T;
  }
  if (initialValue === '' && typeof stored === 'number' && Number.isFinite(stored)) return stored as T;
  return (typeof stored === typeof initialValue ? stored : initialValue) as T;
}

// Simple Hook for local storage persistence
export function usePersistedState<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (!item) return initialValue;
      return reconcileStored(JSON.parse(item), initialValue);
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.warn(`Error writing localStorage key "${key}":`, error);
    }
  }, [key, state]);

  return [state, setState];
}

export const UNITS = {
  mass: {
    g: 1,
    mg: 1e-3,
    µg: 1e-6,
    kg: 1e3
  },
  volume: {
    L: 1,
    mL: 1e-3,
    µL: 1e-6
  },
  concentration: {
    M: 1,
    mM: 1e-3,
    µM: 1e-6,
    nM: 1e-9
  }
};