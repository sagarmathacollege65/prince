import assert from 'node:assert/strict';
import test from 'node:test';
import { MENU_ITEMS } from '../data/restaurantData';
import { buildMikasaApiPayload, requestMikasaReply } from './mikasaApi';

test('buildMikasaApiPayload packages persona, message, history, cart, and menu context cleanly', () => {
  const payload = buildMikasaApiPayload(
    'What spicy food do you have?',
    [
      {
        id: 'm1',
        sender: 'mikasa',
        text: 'Hello',
        timestamp: 'Just now',
      },
    ],
    MENU_ITEMS,
    { 'calabrian-diavola-pizza': 2 },
  );

  assert.equal(payload.persona, 'mikasa-ackerman');
  assert.equal(payload.message, 'What spicy food do you have?');
  assert.equal(payload.history.length, 1);
  assert.equal(payload.history[0].role, 'assistant');
  assert.equal(payload.cart.length, 1);
  assert.equal(payload.cart[0].dishId, 'calabrian-diavola-pizza');
  assert.equal(payload.cart[0].quantity, 2);
  assert.equal(payload.menu.length, MENU_ITEMS.length);
});

test('requestMikasaReply uses local engine when endpoint URL is empty', async () => {
  const res = await requestMikasaReply('Recommend spicy', [], MENU_ITEMS, {}, { endpointUrl: '' });
  assert.equal(res.source, 'local');
  assert.match(res.text, /Calabrian Chili|Lamb Chops/i);
});

test('requestMikasaReply calls custom API endpoint and parses reply + valid actions', async () => {
  let capturedUrl = '';
  let capturedMethod = '';

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedMethod = init?.method ?? '';
    return new Response(
      JSON.stringify({
        reply: 'From your custom API: try the Diavola pizza.',
        actions: [
          { label: 'Toss Diavola', type: 'add-dish', dishId: 'calabrian-diavola-pizza' },
          { label: 'Bad action', type: 'invalid-type' },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  const res = await requestMikasaReply(
    'Recommend pizza',
    [],
    MENU_ITEMS,
    {},
    { endpointUrl: 'https://example.test/api/mikasa', fetchImpl: mockFetch },
  );

  assert.equal(capturedUrl, 'https://example.test/api/mikasa');
  assert.equal(capturedMethod, 'POST');
  assert.equal(res.source, 'api');
  assert.equal(res.text, 'From your custom API: try the Diavola pizza.');
  assert.equal(res.actions.length, 1);
  assert.equal(res.actions[0].dishId, 'calabrian-diavola-pizza');
});

test('requestMikasaReply falls back gracefully to local engine on network failure', async () => {
  const failingFetch = (async () => {
    throw new Error('Network unreachable');
  }) as unknown as typeof fetch;

  const res = await requestMikasaReply(
    'Do you take Khalti?',
    [],
    MENU_ITEMS,
    {},
    { endpointUrl: 'https://example.test/api/mikasa', fetchImpl: failingFetch },
  );

  assert.equal(res.source, 'local');
  assert.match(res.text, /Khalti/i);
});

test('requestMikasaReply ignores malformed or raw curl endpoint strings without calling fetch', async () => {
  let called = false;
  const spyFetch = (async () => {
    called = true;
    throw new Error('Should not be called');
  }) as unknown as typeof fetch;

  const res = await requestMikasaReply(
    'Tell me a joke',
    [],
    MENU_ITEMS,
    {},
    {
      endpointUrl: 'curl "https://example.test/api" -X POST',
      fetchImpl: spyFetch,
    },
  );

  assert.equal(called, false);
  assert.equal(res.source, 'local');
  assert.ok(res.text.length > 10);
});
