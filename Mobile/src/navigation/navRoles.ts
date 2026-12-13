import type { StaffRole } from '../types/staff';

/** Mirrors frontend/src/admin/nav.js — evaluation routes excluded (no API). */
export const STAFF_AREAS = {
  Dashboard: ['operator', 'administrator'],
  Escalations: ['operator', 'administrator'],
  Live: ['operator', 'administrator'],
  Sessions: ['operator', 'administrator'],
  Conversations: ['operator', 'administrator'],
  VoiceShell: ['operator', 'administrator'],
  Knowledge: ['administrator'],
  Analytics: ['administrator'],
  Team: ['administrator'],
  Settings: ['administrator'],
} as const;

export type StaffArea = keyof typeof STAFF_AREAS;

export function canAccess(role: StaffRole | undefined, area: StaffArea): boolean {
  if (!role) return false;
  return (STAFF_AREAS[area] as readonly string[]).includes(role);
}
