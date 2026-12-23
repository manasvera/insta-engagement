const test = require('node:test');
const assert = require('node:assert');
const { classify } = require('../src/classifier');

test('drops emoji and praise noise', () => {
  assert.equal(classify('❤️❤️❤️'), null);
  assert.equal(classify('Beautiful'), null);
  assert.equal(classify('Super'), null);
});

test('queues genuine insurance intent', () => {
  assert.equal(classify('Aapka number bhejo insurance karna hai').category, 'hot');
  assert.equal(classify('Insurance Renu karana hai').category, 'hot');
  assert.equal(classify('First party insurance ho jayegi?').category, 'hot');
});

test('flags publicly posted phone numbers', () => {
  const verdict = classify('Mera number 9876543210 hai, insurance karwado');
  assert.ok(verdict.flags.includes('contains_phone_number'));
});
