import type { MenuItem } from '../data/restaurantData';
import type { TastingTray } from '../utils/menu';
import {
  detectUserMood,
  generateMikasaReply,
  type MikasaActionType,
  type MikasaChatMessage,
  type MikasaQuickAction,
  type UserMood,
} from '../utils/mikasaBot';

/**
 * ============================================================================
 * MIKASA CHATBOT API INTEGRATION SPACE
 * ============================================================================
 * Connect Mikasa to your own backend or AI proxy endpoint by setting:
 *   VITE_MIKASA_API_URL="/api/mikasa-chat"   (in your .env file)
 *
 * Keep private API keys (OpenAI, Gemini, Anthropic, etc.) strictly on your
 * server—never put secret keys in client-side VITE_* environment variables.
 *
 * Expected POST JSON Request Body:
 * {
 *   "message": "Recommend something spicy",
 *   "persona": "mikasa-ackerman",
 *   "history": [{ "role": "user" | "assistant", "content": "..." }],
 *   "cart": [{ "dishId": "calabrian-diavola-pizza", "name": "...", "quantity": 1, "price": 21 }],
 *   "menu": [{ "id": "...", "name": "...", "category": "...", "dietaryTag": "...", "price": 21 }]
 * }
 *
 * Expected JSON Response Body:
 * {
 *   "reply": "Try our Calabrian Chili & Hot Honey Diavola...",
 *   "actions": [
 *     { "label": "Toss Diavola Pizza", "type": "add-dish", "dishId": "calabrian-diavola-pizza" }
 *   ]
 * }
 * ============================================================================
 */

export interface MikasaApiHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface MikasaApiRequestPayload {
  message: string;
  persona: 'mikasa-ackerman';
  conversationStyle: 'engaging-companion';
  detectedMood: UserMood;
  webAndFoodOnlyWhenRelevant: true;
  history: MikasaApiHistoryTurn[];
  cart: Array<{
    dishId: string;
    name: string;
    quantity: number;
    price: number;
  }>;
  menu: Array<{
    id: string;
    name: string;
    category: string;
    dietaryTag: string;
    price: number;
  }>;
}

export interface MikasaApiResponse {
  text: string;
  actions: MikasaQuickAction[];
  source: 'api' | 'local';
}

export interface MikasaApiOptions {
  /** Override endpoint URL (defaults to import.meta.env.VITE_MIKASA_API_URL). */
  endpointUrl?: string;
  /** Request timeout in milliseconds before falling back cleanly. */
  timeoutMs?: number;
  /** Optional custom fetch implementation (useful for unit testing). */
  fetchImpl?: typeof fetch;
}

const VALID_ACTION_TYPES: ReadonlySet<MikasaActionType> = new Set([
  'add-dish',
  'open-cart',
  'open-booking',
  'open-catering',
  'chat-prompt',
]);

/**
 * Reads the configured Mikasa backend endpoint from Vite env vars safely.
 */
export function getConfiguredMikasaApiUrl(): string {
  try {
    const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
    return (metaEnv?.VITE_MIKASA_API_URL ?? '').trim();
  } catch {
    return '';
  }
}

/**
 * Ensures the configured endpoint is an actual HTTP(S) URL or root-relative API path
 * (e.g. "/api/mikasa-chat" or "https://api.example.com/mikasa") rather than a raw shell snippet.
 */
export function isValidMikasaApiEndpoint(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (trimmed.startsWith('/')) {
    return trimmed.length > 1 && !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Builds the standardized JSON payload sent to your Mikasa API endpoint.
 */
export function buildMikasaApiPayload(
  message: string,
  history: MikasaChatMessage[],
  menuItems: MenuItem[],
  tray: TastingTray,
): MikasaApiRequestPayload {
  const recentHistory: MikasaApiHistoryTurn[] = history.slice(-10).map((msg) => ({
    role: msg.sender === 'user' ? 'user' : 'assistant',
    content: msg.text,
  }));

  const cart = menuItems
    .filter((item) => (tray[item.id] ?? 0) > 0)
    .map((item) => ({
      dishId: item.id,
      name: item.name,
      quantity: tray[item.id] ?? 0,
      price: item.price,
    }));

  const menu = menuItems.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    dietaryTag: item.dietaryTag,
    price: item.price,
  }));

  return {
    message: message.trim(),
    persona: 'mikasa-ackerman',
    conversationStyle: 'engaging-companion',
    detectedMood: detectUserMood(message),
    webAndFoodOnlyWhenRelevant: true,
    history: recentHistory,
    cart,
    menu,
  };
}

function sanitizeApiActions(rawActions: unknown): MikasaQuickAction[] {
  if (!Array.isArray(rawActions)) return [];
  const parsed: MikasaQuickAction[] = [];

  for (const entry of rawActions) {
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as Record<string, unknown>;
    const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
    const type = candidate.type as MikasaActionType;
    if (!label || !VALID_ACTION_TYPES.has(type)) continue;

    parsed.push({
      label,
      type,
      dishId: typeof candidate.dishId === 'string' ? candidate.dishId : undefined,
      prompt: typeof candidate.prompt === 'string' ? candidate.prompt : undefined,
    });
  }

  return parsed.slice(0, 3);
}

/**
 * Sends a user message to the configured Mikasa API endpoint if available.
 * If no endpoint URL is set yet (or if the remote server is unreachable),
 * seamlessly falls back to the built-in menu-aware Mikasa engine.
 */
export async function requestMikasaReply(
  message: string,
  history: MikasaChatMessage[],
  menuItems: MenuItem[],
  tray: TastingTray,
  options: MikasaApiOptions = {},
): Promise<MikasaApiResponse> {
  const endpointUrl = (options.endpointUrl ?? getConfiguredMikasaApiUrl()).trim();
  const timeoutMs = options.timeoutMs ?? 12000;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  if (!isValidMikasaApiEndpoint(endpointUrl)) {
    const localReply = generateMikasaReply(message, menuItems, tray);
    return {
      text: localReply.text,
      actions: localReply.actions,
      source: 'local',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const payload = buildMikasaApiPayload(message, history, menuItems, tray);

    // Plug custom server-side proxy headers (e.g. session CSRF header) here if needed
    const response = await fetchFn(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Mikasa API responded with status ${response.status}`);
    }

    const data = (await response.json()) as Record<string, unknown>;
    const replyText =
      typeof data.reply === 'string'
        ? data.reply.trim()
        : typeof data.text === 'string'
          ? data.text.trim()
          : '';

    if (!replyText) {
      throw new Error('Mikasa API returned an empty reply');
    }

    return {
      text: replyText,
      actions: sanitizeApiActions(data.actions),
      source: 'api',
    };
  } catch {
    const fallback = generateMikasaReply(message, menuItems, tray);
    return {
      text: fallback.text,
      actions: fallback.actions,
      source: 'local',
    };
  } finally {
    clearTimeout(timer);
  }
}
