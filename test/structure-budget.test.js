import { expect, test } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import { inspectStructure } from '../src/engine/structure.js';

test('larger structure walks still report malformed trees and stop on excessive breadth or depth', async () => {
  const doc = await PDFDocument.create();
  const root = doc.context.obj({ Type: 'StructTreeRoot' });
  doc.catalog.set(PDFName.of('StructTreeRoot'), root);
  const children = PDFName.of('K');
  // Empty branches exercise traversal without allocating thousands of pages.
  root.set(children, doc.context.obj(Array.from({ length: 52_200 }, () => [])));
  expect(inspectStructure(doc).errors.length).toBeGreaterThan(0);
  root.set(children, doc.context.obj(Array.from({ length: 76_000 }, () => [])));
  expect(() => inspectStructure(doc)).toThrow(/traversal limit/);
  let branch = [];
  for (let i = 0; i < 105; i++) branch = [branch];
  root.set(children, doc.context.obj(branch));
  expect(() => inspectStructure(doc)).toThrow(/traversal limit/);
});
