/**
 * ORION mobile API / WebSocket endpoints.
 * Override with EXPO_PUBLIC_API_URL (no trailing slash).
 */

const DEFAULT_API = 'http://localhost:8000';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_API
).replace(/\/$/, '');

export function chatWsUrl(conversationId?: string): string {
  const base = API_URL.replace(/^http/, 'ws') + '/ws/chat';
  if (!conversationId) return base;
  const join = base.includes('?') ? '&' : '?';
  return `${base}${join}conversation_id=${encodeURIComponent(conversationId)}`;
}

export function operatorWsUrl(token: string): string {
  const base = API_URL.replace(/^http/, 'ws') + '/ws/operator';
  return `${base}?token=${encodeURIComponent(token)}`;
}

export const MESSAGE_MAX = 1000;
export const SESSION_TTL_MS = 30 * 60 * 1000;
export const RECONNECT_LIMIT = 5;
export const REQUEST_TIMEOUT_MS = 30000;
