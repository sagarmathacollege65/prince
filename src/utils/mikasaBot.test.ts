import assert from 'node:assert/strict';
import test from 'node:test';
import { MENU_ITEMS } from '../data/restaurantData';
import {
  clampBotPosition,
  computeChatPopoverPlacement,
  computeGrabAndThrowArcs,
  evaluateQuadraticBezier,
  generateMikasaReply,
  getDefaultBotPosition,
} from './mikasaBot';

test('clampBotPosition keeps Mikasa safely inside desktop and mobile viewports', () => {
  const desktop = { width: 1440, height: 900 };
  const botSize = { width: 92, height: 112 };

  const topLeft = clampBotPosition({ x: -120, y: -50 }, desktop, botSize);
  assert.equal(topLeft.x, 14);
  assert.equal(topLeft.y, 76);

  const bottomRight = clampBotPosition({ x: 2000, y: 1500 }, desktop, botSize);
  assert.equal(bottomRight.x, 1440 - 92 - 14);
  assert.equal(bottomRight.y, 900 - 112 - 14);

  const mobileDefault = getDefaultBotPosition({ width: 390, height: 844 }, botSize);
  assert.ok(mobileDefault.x >= 14 && mobileDefault.x + botSize.width <= 390);
  assert.ok(mobileDefault.y >= 76 && mobileDefault.y + botSize.height <= 844);
});

test('computeGrabAndThrowArcs produces continuous lifted parabolic trajectories from dish -> Mikasa -> cart', () => {
  const source = { x: 320, y: 420 };
  const mikasaHands = { x: 1320, y: 620 };
  const cartTarget = { x: 1340, y: 830 };

  const { grabCurve, throwCurve } = computeGrabAndThrowArcs(source, mikasaHands, cartTarget);

  // Endpoints match accurately
  assert.deepEqual(evaluateQuadraticBezier(grabCurve, 0), source);
  assert.deepEqual(evaluateQuadraticBezier(grabCurve, 1), mikasaHands);
  assert.deepEqual(evaluateQuadraticBezier(throwCurve, 0), mikasaHands);
  assert.deepEqual(evaluateQuadraticBezier(throwCurve, 1), cartTarget);

  // Midpoint arches higher (smaller y) than straight-line midpoint for natural throw physics
  const throwMid = evaluateQuadraticBezier(throwCurve, 0.5);
  const straightMidY = (mikasaHands.y + cartTarget.y) / 2;
  assert.ok(throwMid.y < straightMidY, 'Throw arc should peak above straight line');
});

test('computeChatPopoverPlacement opens left when Mikasa is on right side and right when dragged left', () => {
  const viewport = { width: 1440, height: 900 };
  const botSize = { width: 92, height: 112 };

  const rightSidePopover = computeChatPopoverPlacement({ x: 1300, y: 600 }, botSize, viewport);
  assert.ok(rightSidePopover.x < 1300, 'Popover should open to the left of Mikasa on right edge');

  const leftSidePopover = computeChatPopoverPlacement({ x: 40, y: 600 }, botSize, viewport);
  assert.ok(leftSidePopover.x > 40 + botSize.width, 'Popover should open to the right of Mikasa on left edge');
});

test('generateMikasaReply responds accurately to spicy, cart, payment, and direct dish prompts', () => {
  const spicy = generateMikasaReply('Can you recommend something spicy?', MENU_ITEMS, {});
  assert.match(spicy.text, /Laphing|Sekuwa|Wai Wai|Calabrian Chili|Lamb Chops/i);
  assert.ok(spicy.actions.some((a) => a.type === 'add-dish'));

  const directAdd = generateMikasaReply('Please add tiramisu to my cart', MENU_ITEMS, {});
  assert.match(directAdd.text, /Tiramisu/i);
  assert.equal(directAdd.actions[0]?.dishId, 'espresso-tiramisu');

  const populatedCart = generateMikasaReply('What is in my cart?', MENU_ITEMS, {
    'calabrian-diavola-pizza': 2,
  });
  assert.match(populatedCart.text, /2 items/i);
  assert.match(populatedCart.text, /Rs\.\s*3,700/);
  assert.equal(populatedCart.actions[0]?.type, 'open-cart');

  const payment = generateMikasaReply('Do you take Khalti or eSewa?', MENU_ITEMS, {});
  assert.match(payment.text, /eSewa/i);
  assert.match(payment.text, /Khalti/i);
});

test('getThrowCatchLine strips trailing ampersands cleanly', async () => {
  const { getThrowCatchLine } = await import('./mikasaBot');
  const line = getThrowCatchLine('Heirloom Burrata & Charred Sourdough', 2);
  assert.doesNotMatch(line, /&\s/);
  assert.match(line, /Heirloom Burrata/);
});

test('computeMikasa3DTilt tilts gently toward nearby pointer and resets when far away', async () => {
  const { computeMikasa3DTilt } = await import('./mikasaBot');
  const center = { x: 1300, y: 700 };

  const rightTilt = computeMikasa3DTilt({ x: 1420, y: 620 }, center);
  assert.ok(rightTilt.rotateY > 0, 'Pointer to the right should produce positive rotateY');
  assert.ok(rightTilt.rotateX > 0, 'Pointer above center should produce positive rotateX');
  assert.ok(Math.abs(rightTilt.rotateY) <= 16);

  const farAway = computeMikasa3DTilt({ x: 100, y: 100 }, center);
  assert.equal(farAway.rotateX, 0);
  assert.equal(farAway.rotateY, 0);
});

test('detectUserMood identifies emotional states and matches food recommendations only when relevant', async () => {
  const { detectUserMood } = await import('./mikasaBot');

  assert.equal(detectUserMood('I had a really long, stressful day at work'), 'stressed');
  assert.equal(detectUserMood("I'm super excited and celebrating my promotion!"), 'celebrating');
  assert.equal(detectUserMood('Feeling a bit sad and lonely tonight'), 'sad');
  assert.equal(detectUserMood('Hey Mikasa, tell me a joke'), 'neutral');

  // General non-food chat should NOT dump website info like eSewa/Khalti/table booking
  const casual = generateMikasaReply('Tell me a clever joke', MENU_ITEMS, {});
  assert.doesNotMatch(casual.text, /eSewa|Khalti|418 Alder Grove|floorplan/i);
  assert.ok(casual.actions.every((a) => a.type === 'chat-prompt'));

  // Mood-based prompt recommends comforting dishes matched to stressed/tired mood
  const stressedReply = generateMikasaReply('I am exhausted and stressed today', MENU_ITEMS, {});
  assert.match(stressedReply.text, /Risotto|Burrata/i);
  assert.ok(stressedReply.actions.some((a) => a.type === 'add-dish'));

  // Website-related query gives website details cleanly
  const webReply = generateMikasaReply('Tell me about this website and restaurant hours', MENU_ITEMS, {});
  assert.match(webReply.text, /Saffron & Hearth/i);
  assert.match(webReply.text, /418 Alder Grove/i);
});
