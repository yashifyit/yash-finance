import { expect, test } from 'bun:test';
import { parseRow } from '../statement';

test('import rejects conflicting debit and credit', () => {
  expect(() => parseRow({d:'2026-03-04',a:'4',b:'5'}, {Date:'d',Debit:'a',Credit:'b'})).toThrow();
});
test('import accepts exported fields', () => {
  expect(parseRow({Date:'2026-03-04',Amount:'4',Type:'income'}, {Date:'Date',Amount:'Amount',Type:'Type'}))
    .toMatchObject({date:'2026-03-04',amount:4,type:'income'});
});
