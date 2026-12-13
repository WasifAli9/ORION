import { chatWsUrl, RECONNECT_LIMIT } from '../config/env';

export type ChatStatus = 'connecting' | 'ready' | 'reconnecting' | 'offline';

type Waiter = {
  clientId: string;
  resolve: (event: Record<string, unknown>) => void;
};

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function connectChat({
  conversationId,
  onStatus,
  onSession,
  onEvent,
}: {
  conversationId?: string;
  onStatus: (status: ChatStatus, attempt: number) => void;
  onSession: (id: string) => void;
  onEvent?: (message: Record<string, unknown>) => void;
}) {
  let socket: WebSocket | null = null;
  let attempt = 0;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let currentId = conversationId || '';
  const waiters: Waiter[] = [];

  function settle(event: Record<string, unknown>) {
    const waiter = waiters[0];
    if (!waiter) return;
    if (event.type === 'ack' && event.client_id === waiter.clientId) return;
    if (
      ['answer', 'escalated', 'error', 'closed', 'received', 'resumed', 'callback_saved'].includes(
        String(event.type),
      )
    ) {
      waiters.shift();
      waiter.resolve(event);
    }
  }

  function failWaiters() {
    waiters.splice(0).forEach((waiter) =>
      waiter.resolve({ type: 'error', message: '' }),
    );
  }

  function open() {
    if (stopped) return;
    onStatus(attempt === 0 ? 'connecting' : 'reconnecting', attempt);
    const next = new WebSocket(chatWsUrl(currentId || undefined));
    socket = next;
    next.onmessage = (event) => {
      if (stopped) return;
      const message = JSON.parse(String(event.data)) as Record<string, unknown>;
      if (message.type === 'session' && message.conversation_id) {
        currentId = String(message.conversation_id);
        attempt = 0;
        onStatus('ready', 0);
        onSession(currentId);
      }
      onEvent?.(message);
      settle(message);
    };
    next.onclose = () => {
      if (socket === next) socket = null;
      if (stopped) return;
      failWaiters();
      attempt += 1;
      const delay = Math.min(2000, 400 * attempt);
      if (attempt > RECONNECT_LIMIT) {
        onStatus('offline', attempt);
      } else {
        onStatus('reconnecting', attempt);
        timer = setTimeout(open, delay);
      }
    };
  }

  function send(payload: Record<string, unknown>) {
    return new Promise<Record<string, unknown>>((resolve) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        resolve({ type: 'error', message: '' });
        return;
      }
      waiters.push({ clientId: String(payload.client_id), resolve });
      socket.send(JSON.stringify(payload));
    });
  }

  open();

  return {
    sendMessage(text: string, locale: string) {
      return send({ type: 'message', client_id: newId(), text, locale });
    },
    requestHuman() {
      return send({ type: 'human_request', client_id: newId() });
    },
    resumeAi() {
      return send({ type: 'resume_ai', client_id: newId() });
    },
    requestCallback(phone: string, preferredTime: string, consent: boolean) {
      return send({
        type: 'callback',
        client_id: newId(),
        phone,
        preferred_time: preferredTime,
        consent,
      });
    },
    end() {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'end' }));
      }
    },
    close() {
      stopped = true;
      if (timer) clearTimeout(timer);
      failWaiters();
      socket?.close();
    },
  };
}
