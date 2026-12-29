import { loanSchedule } from '../loan';
import { expect, test } from 'bun:test';
import { allRows, forecast } from '../ledger';
import { buildTransactionsCsv } from '../csv';

test('pagination honors smaller server caps', async () => {
  const rows = Array.from({length: 1201}, (_, id) => id);
  expect(await allRows(async start => ({
    data: rows.slice(start, start + 300), count: rows.length, error: null,
  }))).toEqual(rows);
});

test('never export silently truncated pages', async () => {
  await expect(allRows(async () => ({data: [], count: 1, error: null}))).rejects.toThrow();
});

test('daily budget includes today and respects leap years', () => {
  expect(forecast(100, 200, new Date(2024, 1, 29))).toEqual({daily: 100, projected: 100});
  expect(forecast(0, 290, new Date(2024, 1, 1))?.daily).toBe(10);
  expect(forecast(100, 50, new Date())?.daily).toBe(0);
  expect(forecast(100, 0, new Date())).toBeNull();
});

test('CSV preserves multiline notes and protects merchant fields', () => {
  const csv = buildTransactionsCsv([{date:'2026-01-01', type:'expense', amount:2,
    note:'Milk, "tea"\ncoffee', merchant:'=1+1', tags:['a', 'b']}]);
  expect(csv).toContain('Milk, ""tea""\ncoffee');
  expect(csv).toContain("'=1+1");
});

test('loan payments settle rounded principal exactly', () => {
  expect(loanSchedule(100,0,3).map(row=>row.principal)).toEqual([33.33,33.33,33.34]);
  expect(loanSchedule(10000,12,12).at(-1)?.balance).toBe(0);
});
