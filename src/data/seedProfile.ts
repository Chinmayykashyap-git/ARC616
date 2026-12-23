import { ActivityLevel, UserProfile } from '../types';
import { generateUUID } from '../db/database';

export interface OnboardingPayload {
  athleteName: string;
  avatarInitials?: string;
  avatarDataUrl?: string;
  defaultUnit: 'kg' | 'lb';
  age: number;
  sex: 'Male' | 'Female';
  activityLevel: ActivityLevel;
  startingWeightKg: number;
  targetWeightKg: number;
  heightCm: number;
  targetDate: string;
  dailyCalorieTarget: number;
  proteinTargetMin: number;
  weekdayStepTarget: number;
  weekendStepTarget: number;
}

/**
 * Derives initials strictly from the user's own entered name.
 * Returns empty string when empty so UI renders a neutral user silhouette icon.
 */
export function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function createEmptyUserProfile(): UserProfile {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  return {
    id: 'profile-primary',
    version: 0,
    updatedAt: now,
    athleteName: '',
    avatarInitials: '',
    onboardingCompleted: false,
    age: 0,
    sex: 'Male',
    activityLevel: 'moderate',
    heightCm: 0,
    startingWeightKg: 0,
    targetWeightKg: 0,
    startDate: today,
    targetDate: '',
    dailyCalorieTarget: 0,
    autoAdjustCalories: true,
    proteinTargetMin: 0,
    proteinTargetMax: 0,
    weekdayStepTarget: 0,
    weekendStepTarget: 0,
    stepModeOverride: 'auto',
    plateauStepBonus: 0,
    currentCycleNumber: 1,
    currentCycleDay: 1,
    barbellWeightKg: 20,
    defaultUnit: 'kg',
    dietTemplate: [],
    dietSwaps: [],
    appsScriptUrl: '',
    appsScriptToken: '',
  };
}

export function buildProfileFromOnboarding(input: OnboardingPayload): UserProfile {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const cleanName = input.athleteName.trim() || 'Athlete';

  return {
    id: generateUUID(),
    version: 1,
    updatedAt: now,
    athleteName: cleanName,
    avatarInitials: (input.avatarInitials || deriveInitials(cleanName)).slice(0, 2).toUpperCase(),
    avatarDataUrl: input.avatarDataUrl,
    onboardingCompleted: true,
    age: input.age,
    sex: input.sex,
    activityLevel: input.activityLevel,
    heightCm: input.heightCm,
    startingWeightKg: input.startingWeightKg,
    targetWeightKg: input.targetWeightKg,
    startDate: today,
    targetDate: input.targetDate,
    dailyCalorieTarget: input.dailyCalorieTarget,
    autoAdjustCalories: true,
    proteinTargetMin: input.proteinTargetMin,
    proteinTargetMax: Math.round(input.proteinTargetMin * 1.1),
    weekdayStepTarget: input.weekdayStepTarget,
    weekendStepTarget: input.weekendStepTarget,
    stepModeOverride: 'auto',
    plateauStepBonus: 0,
    currentCycleNumber: 1,
    currentCycleDay: 1,
    barbellWeightKg: 20,
    defaultUnit: input.defaultUnit,
    dietTemplate: [],
    dietSwaps: [],
    appsScriptUrl: '',
    appsScriptToken: '',
  };
}
