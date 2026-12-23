import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampSpinPlayerCount,
  computeNextSpin,
  createDefaultSpinPlayers,
  getWinnerIndexAtRotation,
  resizeSpinPlayers,
} from './tableSpinGame';

test('createDefaultSpinPlayers matches table seat count (2 to 8) and uses lead user name first', () => {
  const fourPlayers = createDefaultSpinPlayers(4, 'Rina Rai');
  assert.equal(fourPlayers.length, 4);
  assert.equal(fourPlayers[0].name, 'Rina');
  assert.equal(new Set(fourPlayers.map((p) => p.character.id)).size, 4);

  assert.equal(clampSpinPlayerCount(1), 2);
  assert.equal(clampSpinPlayerCount(12), 8);
});

test('resizeSpinPlayers preserves custom typed names when table size grows or shrinks', () => {
  const initial = createDefaultSpinPlayers(4);
  const customized = initial.map((player, idx) =>
    idx === 1 ? { ...player, name: 'Anisha' } : player,
  );

  const grown = resizeSpinPlayers(customized, 6);
  assert.equal(grown.length, 6);
  assert.equal(grown[1].name, 'Anisha');

  const shrunk = resizeSpinPlayers(grown, 3);
  assert.equal(shrunk.length, 3);
  assert.equal(shrunk[1].name, 'Anisha');
});

test('computeNextSpin always lands strictly inside the announced winner slice under the 12-o-clock pointer', () => {
  const players = createDefaultSpinPlayers(4);
  let rotation = 0;

  for (const seed of [0.02, 0.27, 0.51, 0.78, 0.99]) {
    const outcome = computeNextSpin(rotation, players, seed, 0.5);
    assert.ok(outcome.nextRotationDeg > rotation + 1440);
    assert.equal(
      getWinnerIndexAtRotation(outcome.nextRotationDeg, players.length),
      outcome.winnerIndex,
    );
    assert.equal(outcome.winner.id, players[outcome.winnerIndex].id);
    rotation = outcome.nextRotationDeg;
  }
});

test('getWinnerIndexAtRotation maps exact clockwise rotation angles to top pointer slices', () => {
  // With 4 equal 90° slices:
  // Slice 0: [0°, 90°), Slice 1: [90°, 180°), Slice 2: [180°, 270°), Slice 3: [270°, 360°)
  // Rotating wheel clockwise by 45° brings slice 3 (315°) under 12 o'clock.
  assert.equal(getWinnerIndexAtRotation(0, 4), 0);
  assert.equal(getWinnerIndexAtRotation(45, 4), 3);
  assert.equal(getWinnerIndexAtRotation(135, 4), 2);
  assert.equal(getWinnerIndexAtRotation(225, 4), 1);
  assert.equal(getWinnerIndexAtRotation(315, 4), 0);
});
