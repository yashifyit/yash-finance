import { test, expect } from 'bun:test';
import { quickEntry } from '../quickEntry';

test('quick entry handles month boundaries and grouped amounts', () => {
  expect(quickEntry('spent 2,500 on dinner yesterday', new Date(2026, 0, 1))).toMatchObject({
    amount: 2500, date: '2025-12-31', type: 'expense',
  });
});

test('payment texts stay out of notes and ambiguous directions require review', () => {
  expect(quickEntry('INR 250.50 debited from bank', new Date())?.note).toBe('');
  expect(quickEntry('spent 20 and received 10', new Date())).toBeNull();
});

test('extracts a merchant and payment date while excluding the available balance', () => {
  expect(quickEntry('INR 499 debited at Cafe on 25/12/2026. Avl Bal INR 1500', new Date()))
    .toMatchObject({merchant:'Cafe',amount:499,date:'2026-12-25',note:''});
});

test('multiple payments, invalid dates and spending questions require review', () => {
  expect(quickEntry('spent 250 and paid 30', new Date())).toBeNull();
  expect(quickEntry('paid 30 on 31/02/2026', new Date())).toBeNull();
  expect(quickEntry('Have I spent 250?', new Date())).toBeNull();
});
