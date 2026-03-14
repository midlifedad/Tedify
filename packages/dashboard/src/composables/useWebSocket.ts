import { onMounted } from 'vue';

export interface WsMessage {
  event: string;
  data?: unknown;
  timestamp: number;
}

type Listener = (msg: WsMessage) => void;

const listeners = new Set<Listener>();
let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let attempt = 0;

function getWsUrl(): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

function connect() {
  ws = new WebSocket(getWsUrl());

  ws.onopen = () => {
    attempt = 0;
  };

  ws.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data) as WsMessage;
      for (const fn of listeners) fn(data);
    } catch {
      // Ignore malformed messages
    }
  };

  ws.onclose = () => {
    const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
    attempt++;
    reconnectTimer = setTimeout(connect, delay);
  };
}

export function useWebSocket() {
  function on(fn: Listener) {
    listeners.add(fn);
  }

  function off(fn: Listener) {
    listeners.delete(fn);
  }

  onMounted(() => {
    if (!ws || ws.readyState === WebSocket.CLOSED) {
      connect();
    }
  });

  return { on, off };
}
