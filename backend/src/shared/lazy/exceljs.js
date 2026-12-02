'use strict';

/**
 * Lazy ExcelJS loader — avoids loading the heavy workbook stack at process boot
 * when only auth/dashboard routes are exercised.
 * @returns {typeof import('exceljs')}
 */
function getExcelJS() {
  // eslint-disable-next-line global-require
  return require('exceljs');
}

module.exports = { getExcelJS };
