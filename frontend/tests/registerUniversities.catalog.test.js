import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapFacultiesForSelect,
  mapUniversitiesForSelect,
  specialtyBelongsToFaculty,
} from '../src/constants/universities.js';

describe('registration university catalog mapping', () => {
  const rows = [
    { id: '2', name: 'جامعة مؤتة', name_en: 'Mutah University', short_name: 'MU', code: 'MUTAH' },
    { id: '1', name: 'جامعة الإسراء', name_en: 'Al-Isra University', short_name: 'IU', code: 'ISRA' },
    { id: '3', name: 'جامعة الطفيلة التقنية', name_en: 'Tafila Technical University' },
  ];

  test('shows Arabic names and sorts them for the Arabic interface', () => {
    const mapped = mapUniversitiesForSelect(rows, { locale: 'ar' });
    assert.deepEqual(
      mapped.map((row) => row.name),
      ['جامعة الإسراء', 'جامعة الطفيلة التقنية', 'جامعة مؤتة']
    );
  });

  test('shows English names and sorts them for the English interface', () => {
    const mapped = mapUniversitiesForSelect(rows, { locale: 'en' });
    assert.deepEqual(
      mapped.map((row) => row.name),
      ['Al-Isra University', 'Mutah University', 'Tafila Technical University']
    );
  });

  test('does not drop eligible rows or invent a hardcoded short list', () => {
    const mapped = mapUniversitiesForSelect(rows, { locale: 'ar' });
    assert.equal(mapped.length, rows.length);
    assert.deepEqual(
      mapped.map((row) => row.id).sort(),
      ['1', '2', '3']
    );
  });

  test('derives faculties and filters specialties from university rows', () => {
    const specialties = [
      { id: 's1', collegeNameAr: 'كلية الأعمال', collegeNameEn: 'Faculty of Business' },
      { id: 's2', collegeNameAr: 'كلية تكنولوجيا المعلومات', collegeNameEn: 'Faculty of IT' },
      { id: 's3', collegeNameAr: 'كلية الأعمال', collegeNameEn: 'Faculty of Business' },
    ];
    const faculties = mapFacultiesForSelect(specialties, 'en');
    assert.deepEqual(
      faculties.map((row) => row.name),
      ['Faculty of Business', 'Faculty of IT']
    );
    assert.equal(specialtyBelongsToFaculty(specialties[0], 'كلية الأعمال'), true);
    assert.equal(specialtyBelongsToFaculty(specialties[1], 'كلية الأعمال'), false);
  });
});
