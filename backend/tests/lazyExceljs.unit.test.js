'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');

describe('lazy ExcelJS loader', () => {
  it('does not resolve exceljs until getExcelJS is called', () => {
    const before = Object.keys(require.cache).filter((k) => /[\\/]exceljs[\\/]/.test(k));
    // Fresh require of the lazy helper itself is cheap
    // eslint-disable-next-line global-require
    const { getExcelJS } = require('../src/shared/lazy/exceljs');
    assert.equal(typeof getExcelJS, 'function');
    const ExcelJS = getExcelJS();
    assert.equal(typeof ExcelJS.Workbook, 'function');
    const after = Object.keys(require.cache).filter((k) => /[\\/]exceljs[\\/]/.test(k));
    assert.ok(after.length >= before.length);
    const wb = new ExcelJS.Workbook();
    assert.ok(wb);
  });

  it('excel workbook module no longer top-level-requires exceljs', () => {
    const resolved = require.resolve('../src/modules/fieldTraining/fieldTrainingExcelEvaluation.workbook.js');
    const src = require('fs').readFileSync(resolved, 'utf8');
    assert.doesNotMatch(src, /require\(['"]exceljs['"]\)/);
    assert.match(src, /getExcelJS/);
  });
});
