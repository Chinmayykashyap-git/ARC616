export const FESTIVAL_END_TIMESTAMP = new Date('2027-01-02T00:05:00').getTime();
export const NEW_YEAR_2027_TIMESTAMP = new Date('2027-01-01T00:00:00').getTime();
export const FESTIVAL_SNOW_STORAGE_KEY = 'arc616_festival_snow';
export const FESTIVAL_SNOW_EVENT = 'arc616:festival-snow-change';

export const HOLIDAY_CHEER_MESSAGES = [
  'Keep moving into 2027! ✨',
  'Holiday energy in the bank! 🎄',
  'Joyful consistency! 🎁',
  'Step by step toward 2027! 🌟',
  'Warm lights, strong momentum! 🔔',
  'Finish the year proud, enter 2027 unstoppable! ❄️',
] as const;

/**
 * Holiday Festival window: active from Dec 25, 2026 through Jan 2, 2027 at 00:05 AM.
 */
export function isHolidayFestivalActive(nowMs = Date.now()): boolean {
  return nowMs < FESTIVAL_END_TIMESTAMP;
}

export interface HolidayCountdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isNewYearReached: boolean;
}

export function getHolidayCountdown(nowMs = Date.now()): HolidayCountdown {
  const isNewYearReached = nowMs >= NEW_YEAR_2027_TIMESTAMP;
  const targetMs = isNewYearReached ? FESTIVAL_END_TIMESTAMP : NEW_YEAR_2027_TIMESTAMP;
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  return { days, hours, minutes, seconds, isNewYearReached };
}

export function getStoredSnowEnabled(): boolean {
  try {
    const val = localStorage.getItem(FESTIVAL_SNOW_STORAGE_KEY);
    if (val === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setStoredSnowEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(FESTIVAL_SNOW_STORAGE_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent(FESTIVAL_SNOW_EVENT, { detail: enabled }));
  } catch {
    // ignore storage errors
  }
}
