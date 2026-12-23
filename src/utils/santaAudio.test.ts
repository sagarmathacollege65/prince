import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SANTA_AUDIO_DURATION_MS,
  SANTA_CHRISTMAS_MELODY,
  startSantaChristmasAudio,
} from './santaAudio';

test('SANTA_CHRISTMAS_MELODY plays a multi-second Jingle Bells phrase matching Santa flight', () => {
  assert.ok(SANTA_CHRISTMAS_MELODY.length >= 16);
  const lastNote = SANTA_CHRISTMAS_MELODY[SANTA_CHRISTMAS_MELODY.length - 1];
  const endSec = lastNote.startSec + lastNote.durationSec;
  assert.ok(endSec >= 4.5 && endSec <= 6.2, `Expected 4.5s-6.2s melody, got ${endSec}s`);
  assert.ok(SANTA_AUDIO_DURATION_MS >= 5000 && SANTA_AUDIO_DURATION_MS <= 6500);
  for (const note of SANTA_CHRISTMAS_MELODY) {
    assert.ok(note.freq > 200 && note.freq < 2000);
    assert.ok(note.durationSec > 0);
  }
});

test('startSantaChristmasAudio degrades safely in non-browser environments', () => {
  const handle = startSantaChristmasAudio();
  assert.equal(handle.started, false);
  assert.equal(typeof handle.stop, 'function');
  assert.doesNotThrow(() => handle.stop());
});
