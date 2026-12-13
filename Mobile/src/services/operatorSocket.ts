import { operatorWsUrl } from '../config/env';

export function connectOperator({
  token,
  onEvent,
  onStatus,
}: {
  token: string;
  onEvent: (message: Record<string, unknown>) => void;
  onStatus?: (status: 'open' | 'closed' | 'error') => void;
}) {
  let socket: WebSocket | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  function open() {
    if (stopped) return;
    const next = new WebSocket(operatorWsUrl(token));
    socket = next;
    next.onopen = () => {
      attempt = 0;
      onStatus?.('open');
    };
    next.onmessage = (event) => {
      if (stopped) return;
      try {
        onEvent(JSON.parse(String(event.data)) as Record<string, unknown>);
      } catch {
        /* ignore malformed */
      }
    };
    next.onerror = () => onStatus?.('error');
    next.onclose = () => {
      if (socket === next) socket = null;
      onStatus?.('closed');
      if (stopped) return;
      attempt += 1;
      timer = setTimeout(open, Math.min(4000, 500 * attempt));
    };
  }

  open();

  return {
    send(payload: Record<string, unknown>) {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(payload));
        return true;
      }
      return false;
    },
    close() {
      stopped = true;
      if (timer) clearTimeout(timer);
      socket?.close();
    },
  };
}
