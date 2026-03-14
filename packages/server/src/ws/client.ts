/**
 * Browser-side reconnecting WebSocket client.
 *
 * Provides `createReconnectingWebSocket(url)` for programmatic use and
 * `RECONNECTING_WS_SCRIPT` as a string constant for injection into HTML pages.
 *
 * Features:
 * - Exponential backoff: delay = min(1000 * 2^attempt, 30000) + jitter
 * - Resets attempt counter on successful connection
 * - On message: if event starts with `slide:` or `presentation:`, triggers page reload
 * - Logs connection state changes to console
 */

/**
 * Calculate reconnection delay with exponential backoff and jitter.
 *
 * Exported separately for testability.
 *
 * @param attempt - Current attempt number (0-based)
 * @returns Delay in milliseconds
 */
export function calculateBackoffDelay(attempt: number): number {
  const baseDelay = Math.min(1000 * Math.pow(2, attempt), 30000);
  const jitter = baseDelay * 0.1 * Math.random();
  return baseDelay + jitter;
}

/**
 * Check if a WebSocket message event should trigger a page reload.
 *
 * Exported separately for testability.
 */
export function shouldReload(eventName: string): boolean {
  return eventName.startsWith('slide:') || eventName.startsWith('presentation:');
}

/**
 * Create a reconnecting WebSocket connection.
 *
 * @param url - WebSocket URL to connect to (e.g., 'ws://localhost:3100/ws')
 * @returns Object with `close()` method to stop reconnection
 */
export function createReconnectingWebSocket(url: string) {
  let ws: WebSocket | null = null;
  let attempt = 0;
  let closed = false;

  function connect() {
    if (closed) return;

    ws = new WebSocket(url);

    ws.onopen = () => {
      attempt = 0;
      console.log('[tedify] WebSocket connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event && shouldReload(msg.event)) {
          window.location.reload();
        }
      } catch {
        // Ignore non-JSON messages
      }
    };

    ws.onclose = () => {
      if (closed) return;
      const delay = calculateBackoffDelay(attempt);
      attempt++;
      console.log(`[tedify] Reconnecting in ${Math.round(delay)}ms...`);
      setTimeout(connect, delay);
    };
  }

  connect();

  return {
    close() {
      closed = true;
      ws?.close();
    },
  };
}

/**
 * Self-contained reconnecting WebSocket script as a string constant.
 *
 * Can be injected into HTML pages via a <script> tag or Vite plugin.
 */
export const RECONNECTING_WS_SCRIPT = `
(function() {
  var attempt = 0;
  var maxDelay = 30000;
  var closed = false;
  var ws = null;

  function calculateDelay(att) {
    var baseDelay = Math.min(1000 * Math.pow(2, att), maxDelay);
    var jitter = baseDelay * 0.1 * Math.random();
    return baseDelay + jitter;
  }

  function connect() {
    if (closed) return;
    var protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    var url = protocol + '//' + location.host + '/ws';
    ws = new WebSocket(url);

    ws.onopen = function() {
      attempt = 0;
      console.log('[tedify] WebSocket connected');
    };

    ws.onmessage = function(event) {
      try {
        var msg = JSON.parse(event.data);
        if (msg.event && (msg.event.indexOf('slide:') === 0 || msg.event.indexOf('presentation:') === 0)) {
          window.location.reload();
        }
      } catch(e) {}
    };

    ws.onclose = function() {
      if (closed) return;
      var delay = calculateDelay(attempt);
      attempt++;
      console.log('[tedify] Reconnecting in ' + Math.round(delay) + 'ms...');
      setTimeout(connect, delay);
    };
  }

  connect();
})();
`;
