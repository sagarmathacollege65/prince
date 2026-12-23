import type { MenuItem } from '../data/restaurantData';
import { formatPrice, type TastingTray } from './menu';

export interface Point2D {
  x: number;
  y: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface BotDimensions {
  width: number;
  height: number;
}

export interface BezierCurve {
  start: Point2D;
  control: Point2D;
  end: Point2D;
}

export interface ThrowArcPlan {
  grabCurve: BezierCurve;
  throwCurve: BezierCurve;
}

export type MikasaActionType =
  | 'add-dish'
  | 'open-cart'
  | 'open-booking'
  | 'open-catering'
  | 'chat-prompt';

export interface MikasaQuickAction {
  label: string;
  type: MikasaActionType;
  dishId?: string;
  prompt?: string;
}

export interface MikasaChatMessage {
  id: string;
  sender: 'mikasa' | 'user';
  text: string;
  timestamp: string;
  actions?: MikasaQuickAction[];
}

export type UserMood =
  | 'tired'
  | 'stressed'
  | 'sad'
  | 'celebrating'
  | 'adventurous'
  | 'romantic'
  | 'chill'
  | 'hungry'
  | 'neutral';

export const BOT_VIEWPORT_MARGIN = 14;
export const BOT_TOP_SAFE_MARGIN = 76;

/**
 * Computes the default resting seat for Mikasa on the right side of the viewport,
 * seated comfortably above the bottom-right Small Cart dock.
 */
export function getDefaultBotPosition(
  viewport: ViewportSize,
  botSize: BotDimensions,
): Point2D {
  const isCompact = viewport.width < 640;
  const bottomOffset = isCompact ? 108 : 122;
  const rightOffset = isCompact ? 12 : 22;

  return clampBotPosition(
    {
      x: viewport.width - botSize.width - rightOffset,
      y: viewport.height - botSize.height - bottomOffset,
    },
    viewport,
    botSize,
  );
}

/**
 * Clamps Mikasa's draggable coordinates so she stays completely reachable
 * inside the current viewport on both desktop and mobile screens.
 */
export function clampBotPosition(
  pos: Point2D,
  viewport: ViewportSize,
  botSize: BotDimensions,
): Point2D {
  const minX = BOT_VIEWPORT_MARGIN;
  const maxX = Math.max(minX, viewport.width - botSize.width - BOT_VIEWPORT_MARGIN);
  const minY = BOT_TOP_SAFE_MARGIN;
  const maxY = Math.max(minY, viewport.height - botSize.height - BOT_VIEWPORT_MARGIN);

  return {
    x: Math.round(Math.min(Math.max(pos.x, minX), maxX)),
    y: Math.round(Math.min(Math.max(pos.y, minY), maxY)),
  };
}

/**
 * Evaluates a point along a quadratic Bezier curve at progress t in [0, 1].
 */
export function evaluateQuadraticBezier(curve: BezierCurve, rawT: number): Point2D {
  const t = Math.min(1, Math.max(0, rawT));
  const inv = 1 - t;
  return {
    x: inv * inv * curve.start.x + 2 * inv * t * curve.control.x + t * t * curve.end.x,
    y: inv * inv * curve.start.y + 2 * inv * t * curve.control.y + t * t * curve.end.y,
  };
}

/**
 * Builds the two smooth parabolic arcs for Mikasa's food-catching choreography:
 * 1) Dish -> Mikasa's hands (snappy upward arc)
 * 2) Mikasa's hands -> Small Cart (high, athletic throw arc)
 */
export function computeGrabAndThrowArcs(
  source: Point2D,
  mikasaHands: Point2D,
  cartTarget: Point2D,
): ThrowArcPlan {
  const grabDist = Math.hypot(mikasaHands.x - source.x, mikasaHands.y - source.y);
  const grabLift = Math.min(150, Math.max(48, grabDist * 0.24));

  const grabCurve: BezierCurve = {
    start: source,
    control: {
      x: (source.x + mikasaHands.x) / 2,
      y: Math.min(source.y, mikasaHands.y) - grabLift,
    },
    end: mikasaHands,
  };

  const throwDist = Math.hypot(cartTarget.x - mikasaHands.x, cartTarget.y - mikasaHands.y);
  const throwLift = Math.min(220, Math.max(84, throwDist * 0.42));
  const horizontalBias = cartTarget.x >= mikasaHands.x ? 26 : -26;

  const throwCurve: BezierCurve = {
    start: mikasaHands,
    control: {
      x: (mikasaHands.x + cartTarget.x) / 2 + horizontalBias,
      y: Math.min(mikasaHands.y, cartTarget.y) - throwLift,
    },
    end: cartTarget,
  };

  return { grabCurve, throwCurve };
}

/**
 * Picks a smart anchor quadrant for the chat popover so it never clips off-screen
 * regardless of where the user dragged Mikasa.
 */
export function computeChatPopoverPlacement(
  botPos: Point2D,
  botSize: BotDimensions,
  viewport: ViewportSize,
  panelWidth = 348,
  panelHeight = 445,
): Point2D {
  const margin = 12;
  const openToLeft = botPos.x + botSize.width / 2 > viewport.width * 0.48;
  const idealX = openToLeft
    ? botPos.x - panelWidth - 14
    : botPos.x + botSize.width + 14;

  const maxX = Math.max(margin, viewport.width - panelWidth - margin);
  const x = Math.round(Math.min(Math.max(idealX, margin), maxX));

  const idealY = botPos.y + botSize.height - panelHeight;
  const maxY = Math.max(BOT_TOP_SAFE_MARGIN, viewport.height - panelHeight - margin);
  const y = Math.round(Math.min(Math.max(idealY, BOT_TOP_SAFE_MARGIN), maxY));

  return { x, y };
}

export interface Mikasa3DTilt {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
}

/**
 * Calculates subtle, bounded 3D figurine perspective tilt for Mikasa based on
 * mouse cursor offset from her center so she gently looks/leans toward the pointer.
 */
export function computeMikasa3DTilt(
  pointer: Point2D,
  botCenter: Point2D,
  maxRadius = 320,
  maxAngleDeg = 16,
): Mikasa3DTilt {
  const dx = pointer.x - botCenter.x;
  const dy = pointer.y - botCenter.y;
  const dist = Math.hypot(dx, dy);

  if (dist > maxRadius * 1.65) {
    return { rotateX: 0, rotateY: 0, glareX: 50, glareY: 35 };
  }

  const falloff = Math.max(0, 1 - dist / (maxRadius * 1.65));
  const normX = Math.max(-1, Math.min(1, dx / maxRadius));
  const normY = Math.max(-1, Math.min(1, dy / maxRadius));

  const rotateY = Number((normX * maxAngleDeg * (0.45 + 0.55 * falloff)).toFixed(2));
  const rotateX = Number((-normY * maxAngleDeg * 0.85 * (0.45 + 0.55 * falloff)).toFixed(2));
  const glareX = Math.round(50 + normX * 28);
  const glareY = Math.round(40 + normY * 24);

  return { rotateX, rotateY, glareX, glareY };
}

export function getThrowCatchLine(dishName: string, cartCount: number): string {
  const shortName = dishName
    .split(' ')
    .slice(0, 3)
    .join(' ')
    .replace(/\s*&$/, '');
  const lines = [
    `Yes! Caught ${shortName} and landed it right inside your cart!`,
    `${shortName} is safe in your cart—that makes ${cartCount} ${cartCount === 1 ? 'dish' : 'dishes'}. You have great taste!`,
    `Bullseye throw! ${shortName} just dropped straight into your small cart.`,
    `Love that pick—${shortName} is tucked into your cart and guarded by me!`,
  ];
  return lines[Math.abs(cartCount + dishName.length) % lines.length];
}

/**
 * Detects the user's current emotional mood so Mikasa can respond empathetically
 * and match food recommendations to how they actually feel.
 */
export function detectUserMood(rawInput: string): UserMood {
  const text = rawInput.toLowerCase();

  if (/\b(stress(?:ed|ful|ing)?|overwhelm(?:ed|ing)?|anxious|anxiety|burnout|hectic|rough day|bad day|pressure|frustrat(?:ed|ing)?)\b/.test(text)) {
    return 'stressed';
  }
  if (/\b(tired|exhaust(?:ed|ing)?|sleepy|drained|long day|fatigued|late shift|no energy|worn out)\b/.test(text)) {
    return 'tired';
  }
  if (/\b(sad|down|lonely|heartbreak|blue|upset|gloomy|cry(?:ing)?|comfort(?:ing)?|low mood)\b/.test(text)) {
    return 'sad';
  }
  if (/\b(happy|excited|celebrat(?:e|ed|ing|ion)?|party|promot(?:ed|ion)|birthday|won|awesome|great mood|yay|fired up|thrilled)\b/.test(text)) {
    return 'celebrating';
  }
  if (/\b(romantic|date(?:\s+night)?|anniversary|crush|cozy night for two|candle(?:light)?|in love)\b/.test(text)) {
    return 'romantic';
  }
  if (/\b(adventurous|bold|wild|intense|craving heat|dare|fiery|kick|thrill)\b/.test(text)) {
    return 'adventurous';
  }
  if (/\b(chill(?:ed|ing)?|relax(?:ed|ing)?|rainy|calm|lazy|peaceful|cozy|vib(?:e|ing)|mellow)\b/.test(text)) {
    return 'chill';
  }
  if (/\b(starving|hungry|craving|famished|hangry|appetite)\b/.test(text)) {
    return 'hungry';
  }

  return 'neutral';
}

function isWebOrFoodRelated(input: string, menuItems: MenuItem[]): boolean {
  const keywords = [
    'menu',
    'food',
    'dish',
    'eat',
    'dinner',
    'lunch',
    'starter',
    'main',
    'pizza',
    'risotto',
    'lamb',
    'burrata',
    'tiramisu',
    'flatbread',
    'dessert',
    'drink',
    'spicy',
    'veg',
    'vegetarian',
    'sweet',
    'price',
    'cost',
    'recommend',
    'suggest',
    'cart',
    'order',
    'checkout',
    'bag',
    'deliver',
    'delivery',
    'room',
    'table',
    'book',
    'seat',
    'reserve',
    'floorplan',
    'cater',
    'event',
    'wedding',
    'pay',
    'khalti',
    'esewa',
    'e-sewa',
    'fonepay',
    'card',
    'cash',
    'review',
    'rating',
    'web',
    'website',
    'site',
    'restaurant',
    'saffron',
    'hearth',
    'hours',
    'open',
    'location',
    'address',
    'where are you',
    'add ',
    'toss ',
    'throw ',
  ];

  if (keywords.some((kw) => input.includes(kw))) return true;

  return menuItems.some((item) =>
    item.name
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 4 && !['with', 'charred', 'roasted'].includes(w))
      .some((w) => input.includes(w)),
  );
}

const ENGAGING_RIDDLES = [
  "Alright, quick challenge for you: I speak without a mouth, warm a room without a sun, and bring people closer every night—yet I vanish the moment you pour water on me. What am I? (Tell me your guess!)",
  "Let's test your Scout instincts: What has a golden crown, smells like a sunset, and turns an ordinary bowl into a memory? Take a wild guess—or tell me how your day's really going.",
];

const FUN_CONVO_STARTERS = [
  "You know what I like about people who linger here? They don't rush the good moments. Tell me honestly—what kind of day has it been for you? Victory lap, chaos mode, or quiet recharge?",
  "If you could teleport anywhere right this second—wind in your hair, zero notifications—where are we landing? Rooftop city lights, mountain cabin, or midnight ocean?",
];

/**
 * Generates a captivating, human-like, engaging Mikasa Ackerman reply.
 * - Pure casual/personal chat stays purely fun, witty, intriguing, and conversational
 *   (NO unsolicited website/menu info dumps!).
 * - Mood-driven inputs get warm empathy + mood-matched culinary recommendations.
 * - Website / food / ordering inputs receive rich, tailored site & menu guidance.
 */
export function generateMikasaReply(
  rawInput: string,
  menuItems: MenuItem[],
  tray: TastingTray,
): { text: string; actions: MikasaQuickAction[] } {
  const input = rawInput.trim().toLowerCase();
  const mood = detectUserMood(input);
  const aboutWebOrFood = isWebOrFoodRelated(input, menuItems);

  const findDish = (id: string) => menuItems.find((item) => item.id === id) ?? menuItems[0];

  // Empty prompt / Communicate starter
  if (!input || input === 'communicate' || input === 'talk to me' || input === 'communicate with mikasa') {
    return {
      text: "Hey—I'm glad you pulled up a chair. Forget rushing for a minute: how's your energy right now? Tell me your vibe, ask me a riddle, or let's just talk.",
      actions: [
        { label: "I'm tired / stressed", type: 'chat-prompt', prompt: "I had a really long, stressful day" },
        { label: 'Celebrating today!', type: 'chat-prompt', prompt: "I'm in a super happy celebrating mood!" },
        { label: 'Give me a riddle', type: 'chat-prompt', prompt: 'Give me a fun riddle' },
      ],
    };
  }

  // 1) MOOD-BASED EMPATHY & MOOD-MATCHED FOOD SUGGESTIONS (whenever user shares their mood!)
  if (mood !== 'neutral') {
    if (mood === 'stressed' || mood === 'tired') {
      const risotto = findDish('saffron-scallop-risotto');
      const burrata = findDish('burrata-sourdough');
      return {
        text: `Hey—take a breath and drop your shoulders for a second. You've carried enough today, so let me guard the rest of your evening. When a day drains you like that, warm velvety comfort works magic: our ${risotto.name} (${formatPrice(risotto.price)}) feels like a golden hug, or the creamy ${burrata.name} (${formatPrice(burrata.price)}) keeps things effortless. Want me to toss one into your cart, or do you just want to vent for a minute?`,
        actions: [
          { label: `Toss ${risotto.name.split(' ').slice(0, 2).join(' ')}`, type: 'add-dish', dishId: risotto.id },
          { label: `Toss ${burrata.name.split(' ').slice(0, 2).join(' ')}`, type: 'add-dish', dishId: burrata.id },
          { label: 'Just chat with me', type: 'chat-prompt', prompt: 'Distract me with something fun' },
        ],
      };
    }

    if (mood === 'sad') {
      const tiramisu = findDish('espresso-tiramisu');
      const flatbread = findDish('hearth-mezze-board');
      return {
        text: `I'm right here—and no, you don't have to pretend everything's fine around me. On heavy days, I always believe in two things: wrapping up in something warm and eating something that gently brings your spark back. Our cloud-soft ${tiramisu.name} (${formatPrice(tiramisu.price)}) or warm garlic-confit ${flatbread.name} (${formatPrice(flatbread.price)}) were practically built for soft-reset nights. Shall I toss one in, or tell you a story to take your mind off things?`,
        actions: [
          { label: 'Toss Espresso Tiramisu', type: 'add-dish', dishId: tiramisu.id },
          { label: 'Tell me a story', type: 'chat-prompt', prompt: 'Tell me about your red scarf' },
        ],
      };
    }

    if (mood === 'celebrating') {
      const lamb = findDish('rosemary-lamb-chops');
      const diavola = findDish('calabrian-diavola-pizza');
      return {
        text: `Now THAT is the energy I love to see! Whatever win you're celebrating—big or small—we're not letting it pass quietly. Go bold tonight: fire-seared ${lamb.name} (${formatPrice(lamb.price)}) or our blistered hot-honey ${diavola.name} (${formatPrice(diavola.price)}). Tell me what we're celebrating while I get my throwing arm ready!`,
        actions: [
          { label: 'Toss Rosemary Lamb', type: 'add-dish', dishId: lamb.id },
          { label: 'Toss Diavola Pizza', type: 'add-dish', dishId: diavola.id },
        ],
      };
    }

    if (mood === 'romantic') {
      const risotto = findDish('saffron-scallop-risotto');
      const tiramisu = findDish('espresso-tiramisu');
      return {
        text: `Ooh, setting the scene properly—I respect that. For a candlelit, linger-all-evening vibe, nothing beats sharing ${risotto.name} (${formatPrice(risotto.price)}) followed by two spoons and one ${tiramisu.name} (${formatPrice(tiramisu.price)}). Want me to toss those in or show you the VIP Hearth seats?`,
        actions: [
          { label: 'Toss Saffron Risotto', type: 'add-dish', dishId: risotto.id },
          { label: 'Pick Romantic Table', type: 'open-booking' },
        ],
      };
    }

    if (mood === 'adventurous') {
      const diavola = findDish('calabrian-diavola-pizza');
      const lamb = findDish('rosemary-lamb-chops');
      return {
        text: `Feeling fearless tonight? Good—boring flavors don't survive around me anyway. If you want electric sweet-heat crunch, the ${diavola.name} (${formatPrice(diavola.price)}) hits hard, and the smoky ${lamb.name} (${formatPrice(lamb.price)}) brings real white-oak fire. Which dare are you taking?`,
        actions: [
          { label: 'Toss Diavola Pizza', type: 'add-dish', dishId: diavola.id },
          { label: 'Toss Lamb Chops', type: 'add-dish', dishId: lamb.id },
        ],
      };
    }

    if (mood === 'chill') {
      const flatbread = findDish('hearth-mezze-board');
      const burrata = findDish('burrata-sourdough');
      return {
        text: `A slow, unhurried vibe is underrated—just warm hearth glow, good music, zero rush. For a chill evening, tearing into warm ${flatbread.name} (${formatPrice(flatbread.price)}) or creamy ${burrata.name} (${formatPrice(burrata.price)}) matches that exact rhythm. What are you listening to or watching tonight?`,
        actions: [
          { label: 'Toss Hearth Flatbread', type: 'add-dish', dishId: flatbread.id },
          { label: 'Toss Burrata Sourdough', type: 'add-dish', dishId: burrata.id },
        ],
      };
    }

    if (mood === 'hungry') {
      const diavola = findDish('calabrian-diavola-pizza');
      const lamb = findDish('rosemary-lamb-chops');
      return {
        text: `Emergency hunger detected—say no more, I'm on it. Fastest high-impact rescue is our wood-fired ${diavola.name} (${formatPrice(diavola.price)}, ready in ${diavola.prepTime}) or hearty ${lamb.name} (${formatPrice(lamb.price)}). Tap one and watch me launch it into your small cart in half a second!`,
        actions: [
          { label: 'Launch Diavola Pizza', type: 'add-dish', dishId: diavola.id },
          { label: 'Launch Lamb Chops', type: 'add-dish', dishId: lamb.id },
        ],
      };
    }
  }

  // 2) PURE ENGAGING CONVERSATION (When NOT talking about web or food -> NO unsolicited web/food dump!)
  if (!aboutWebOrFood) {
    // Greetings
    if (/^(hi|hey|hello|yo|sup|hola|namaste|good morning|good evening|good afternoon)\b/.test(input)) {
      return {
        text: "Hey there—welcome back to my corner of the screen. I was just watching the cursor light drift by and wondering what kind of mood you walked in with today. Are we keeping it chill, looking for a laugh, or plotting something bold?",
        actions: [
          { label: 'Give me a riddle', type: 'chat-prompt', prompt: 'Give me a fun riddle' },
          { label: 'Match my mood', type: 'chat-prompt', prompt: "I'm in a chill cozy mood" },
          { label: 'About your scarf', type: 'chat-prompt', prompt: 'Tell me about your red scarf' },
        ],
      };
    }

    // How are you
    if (input.includes('how are you') || input.includes('how r u') || input.includes('whats up') || input.includes("what's up")) {
      return {
        text: "Honestly? Better now that someone interesting stopped by to talk. My crimson scarf is warm, my throwing arm is sharp, and I'm zero percent bored when you're here. Your turn—what's the highlight (or plot twist) of your day so far?",
        actions: [
          { label: 'Play a quick riddle', type: 'chat-prompt', prompt: 'Give me a fun riddle' },
          { label: 'Long day today', type: 'chat-prompt', prompt: 'I had a long tiring day' },
        ],
      };
    }

    // Riddles / Games / Distraction / Bored
    if (input.includes('riddle') || input.includes('game') || input.includes('bored') || input.includes('distract') || input.includes('fun')) {
      const riddle = ENGAGING_RIDDLES[input.length % ENGAGING_RIDDLES.length];
      return {
        text: riddle,
        actions: [
          { label: 'Is it fire / hearth?', type: 'chat-prompt', prompt: 'My guess is fire!' },
          { label: 'Tell me a joke instead', type: 'chat-prompt', prompt: 'Tell me a clever joke' },
        ],
      };
    }

    // Riddle guesses
    if (input.includes('fire') || input.includes('flame') || input.includes('guess') || input.includes('saffron')) {
      return {
        text: "Spot on—sharp instincts! You'd survive five minutes in the Survey Corps with reflexes like that. Want another brain teaser, or should we talk about where you'd teleport right now if you could?",
        actions: [
          { label: 'Where would we teleport?', type: 'chat-prompt', prompt: 'Ask me a travel question' },
          { label: 'Tell me a joke', type: 'chat-prompt', prompt: 'Tell me a clever joke' },
        ],
      };
    }

    // Jokes
    if (input.includes('joke') || input.includes('laugh') || input.includes('funny')) {
      return {
        text: "Okay, deadpan Mikasa humor incoming: Why did Levi refuse to sit at a messy desk? Because he swore he saw a dust speck blink first—and honestly, he wasn't wrong. Did that earn at least half a smile?",
        actions: [
          { label: 'Haha, another one!', type: 'chat-prompt', prompt: 'Give me a fun riddle' },
          { label: 'Ask me something cool', type: 'chat-prompt', prompt: 'Ask me a travel question' },
        ],
      };
    }

    // Attack on Titan / Mikasa / Scarf / Eren / Levi / Dragging
    if (
      input.includes('scarf') ||
      input.includes('mikasa') ||
      input.includes('aot') ||
      input.includes('titan') ||
      input.includes('eren') ||
      input.includes('levi') ||
      input.includes('who are you') ||
      input.includes('drag') ||
      input.includes('move')
    ) {
      return {
        text: "This red scarf? It's a reminder that even when the world feels loud and chaotic, small moments of warmth are worth protecting fiercely. Out here on your screen, I traded ODM blades for quick reflexes—you can drag me anywhere with your cursor and I'll still have your back. So, what's the one thing you're fiercely protective of?",
        actions: [
          { label: 'Tell me a joke', type: 'chat-prompt', prompt: 'Tell me a clever joke' },
          { label: 'Match my mood to food', type: 'chat-prompt', prompt: "I'm feeling adventurous tonight!" },
        ],
      };
    }

    // Compliments / Thanks
    if (input.includes('thank') || input.includes('cool') || input.includes('love you') || input.includes('awesome') || input.includes('cute') || input.includes('amazing')) {
      return {
        text: "Easy there—you're going to make me hide behind my scarf. Thank you, seriously. Stick around as long as you like; I'm always up for a good conversation whenever you need company.",
        actions: [
          { label: 'Ask me a question', type: 'chat-prompt', prompt: 'Ask me a travel question' },
        ],
      };
    }

    // Engaging open-ended fallback (keeps conversation flowing WITHOUT spamming web info!)
    const starter = FUN_CONVO_STARTERS[input.length % FUN_CONVO_STARTERS.length];
    return {
      text: `You've got my full attention. ${starter}`,
      actions: [
        { label: 'Give me a riddle', type: 'chat-prompt', prompt: 'Give me a fun riddle' },
        { label: 'Tell me a joke', type: 'chat-prompt', prompt: 'Tell me a clever joke' },
      ],
    };
  }

  // 3) WEBSITE & FOOD-RELATED RESPONSES (Triggered ONLY when user asks about web, menu, dishes, cart, payments, booking, catering!)

  // Direct dish match
  const matchedDish = menuItems.find((item) => {
    const words = item.name
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 4 && !['with', 'charred', 'roasted', 'hearth'].includes(w));
    return words.some((word) => input.includes(word));
  });

  if (matchedDish && (input.includes('add') || input.includes('toss') || input.includes('throw') || input.includes('order') || input.includes('want') || input.includes('get'))) {
    return {
      text: `Excellent taste—${matchedDish.name} (${formatPrice(matchedDish.price)}, ready in ${matchedDish.prepTime}) is a standout. Tap below and watch me catch it and launch it right into your small cart!`,
      actions: [
        { label: `Throw ${matchedDish.name.split(' ')[0]} in Cart`, type: 'add-dish', dishId: matchedDish.id },
        { label: 'Open Small Cart', type: 'open-cart' },
      ],
    };
  }

  if (matchedDish) {
    return {
      text: `${matchedDish.name} (${formatPrice(matchedDish.price)} · ${matchedDish.dietaryTag} · ${matchedDish.calories}) — ${matchedDish.chefNote} Want me to throw one straight into your small cart?`,
      actions: [
        { label: `Toss into Cart · ${formatPrice(matchedDish.price)}`, type: 'add-dish', dishId: matchedDish.id },
      ],
    };
  }

  // Cart inquiry
  if (input.includes('cart') || input.includes('bag') || input.includes('checkout')) {
    const itemsInCart = menuItems.filter((item) => (tray[item.id] ?? 0) > 0);
    const totalCount = itemsInCart.reduce((acc, item) => acc + (tray[item.id] ?? 0), 0);
    const subtotal = itemsInCart.reduce((acc, item) => acc + item.price * (tray[item.id] ?? 0), 0);

    if (totalCount === 0) {
      return {
        text: "Your small cart is waiting patiently right below me—zero dishes caught yet. Tell me what mood you're in and I'll match you with the perfect dish to toss in!",
        actions: [
          { label: 'Toss Diavola Pizza', type: 'add-dish', dishId: 'calabrian-diavola-pizza' },
          { label: 'Match my mood', type: 'chat-prompt', prompt: "I'm feeling cozy and chill" },
        ],
      };
    }

    const summary = itemsInCart
      .map((item) => `${tray[item.id]}× ${item.name.split(' ').slice(0, 2).join(' ')}`)
      .join(', ');
    return {
      text: `I'm guarding ${totalCount} ${totalCount === 1 ? 'item' : 'items'} in your small cart (${summary}) — subtotal ${formatPrice(subtotal)}. Whenever you're ready, open checkout for doorstep delivery, table number, or room service with eSewa, Khalti, Fonepay, or card.`,
      actions: [{ label: 'Open Small Cart & Checkout', type: 'open-cart' }],
    };
  }

  // Spicy food inquiry
  if (input.includes('spicy') || input.includes('hot') || input.includes('chili')) {
    const spicyItems = menuItems.filter((item) => item.dietaryTag === 'Spicy');
    return {
      text: `Craving real sparks? Our hearth fires up two bold spicy champions: ${spicyItems
        .map((d) => `${d.name} (${formatPrice(d.price)})`)
        .join(' and ')}. Tap either one and I'll send it flying into your cart.`,
      actions: spicyItems.slice(0, 2).map((d) => ({
        label: `Toss ${d.name.split(' ').slice(-2).join(' ')}`,
        type: 'add-dish' as const,
        dishId: d.id,
      })),
    };
  }

  // Veg / Sweet food inquiry
  if (input.includes('veg') || input.includes('vegetarian') || input.includes('sweet') || input.includes('dessert')) {
    const vegItems = menuItems.filter((item) => item.dietaryTag === 'Veg');
    return {
      text: `Fresh, vibrant, and zero compromise: our vegetarian stars are ${vegItems
        .map((d) => `${d.name} (${formatPrice(d.price)})`)
        .join(' and ')}. Want me to catch one for your cart?`,
      actions: vegItems.slice(0, 2).map((d) => ({
        label: `Toss ${d.name.split(' ').slice(0, 2).join(' ')}`,
        type: 'add-dish' as const,
        dishId: d.id,
      })),
    };
  }

  // Table booking inquiry
  if (input.includes('table') || input.includes('book') || input.includes('seat') || input.includes('reserve') || input.includes('floorplan')) {
    return {
      text: "You can pick your exact seats like a cinema hall on our live dining floorplan—front-row VIP Hearth counter, Main Dining Hall, or Garden Patio booths—with an instant digital reservation pass.",
      actions: [{ label: 'Open Table Floorplan', type: 'open-booking' }],
    };
  }

  // Catering / events inquiry
  if (input.includes('cater') || input.includes('event') || input.includes('wedding')) {
    return {
      text: "Planning something memorable? Our Custom Catering & Events planner covers 12 to 150 guests with live pricing, optional wood-fired chef stations, and automatic 10% bulk savings at 50+ guests.",
      actions: [{ label: 'Open Catering Planner', type: 'open-catering' }],
    };
  }

  // Payment methods inquiry
  if (input.includes('pay') || input.includes('khalti') || input.includes('esewa') || input.includes('e-sewa') || input.includes('fonepay') || input.includes('card') || input.includes('cash')) {
    return {
      text: "Smooth checkout all the way: we support eSewa, Khalti, Fonepay QR, Debit/Credit Card, and Cash or Pay at Table / Room Bill right inside your cart.",
      actions: [{ label: 'Open Small Cart', type: 'open-cart' }],
    };
  }

  // General website / restaurant / menu overview
  if (input.includes('web') || input.includes('website') || input.includes('site') || input.includes('restaurant') || input.includes('hours') || input.includes('location') || input.includes('address')) {
    return {
      text: "Welcome to Saffron & Hearth—our wood-fired kitchen at 418 Alder Grove Ave (open Mon–Thu 11:30 AM–10 PM, Fri–Sat till 11:30 PM, Sun 12–9:30 PM). On this site you can explore our 6 hearth-crafted dishes, book exact seats on our cinema-style floorplan, plan custom catering, leave verified reviews, or order for delivery, table, or room service!",
      actions: [
        { label: 'Open Table Floorplan', type: 'open-booking' },
        { label: 'Plan Catering', type: 'open-catering' },
      ],
    };
  }

  // General food / menu suggestion
  const topChefDish = findDish('saffron-scallop-risotto');
  return {
    text: `Tell me what mood you're in and I'll pick your exact match—or if you want our showstopper right now, ${topChefDish.name} (${formatPrice(topChefDish.price)}) never misses. Want spicy, cozy comfort, or something sweet?`,
    actions: [
      { label: `Toss ${topChefDish.name.split(' ').slice(0, 2).join(' ')}`, type: 'add-dish', dishId: topChefDish.id },
      { label: 'Match my mood', type: 'chat-prompt', prompt: "I'm tired and want comfort" },
    ],
  };
}
