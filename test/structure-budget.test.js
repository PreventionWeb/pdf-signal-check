import { expect, test } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import { inspectStructure, unsupportedFeatures } from '../src/engine/structure.js';

test('larger structure walks still report malformed trees and stop on excessive breadth or depth', async () => {
  const doc = await PDFDocument.create();
  const root = doc.context.obj({ Type: 'StructTreeRoot' });
  doc.catalog.set(PDFName.of('StructTreeRoot'), root);
  const children = PDFName.of('K');
  // Empty branches exercise traversal without allocating thousands of pages.
  root.set(children, doc.context.obj(Array.from({ length: 79_000 }, () => [])));
  expect(inspectStructure(doc).errors.length).toBeGreaterThan(0);
  root.set(children, doc.context.obj(Array.from({ length: 101_000 }, () => [])));
  expect(() => inspectStructure(doc)).toThrow(/traversal limit/);
  let branch = [];
  for (let i = 0; i < 105; i++) branch = [branch];
  root.set(children, doc.context.obj(branch));
  expect(() => inspectStructure(doc)).toThrow(/traversal limit/);
});

test('inspects features at the end of long indirect chains while limiting direct nesting', async () => {
  const doc = await PDFDocument.create();
  let child = doc.context.register(doc.context.obj({ Subtype: 'Form' }));
  for (let i=0; i<130; i++) child = doc.context.register(doc.context.obj({ Next: child }));
  doc.catalog.set(PDFName.of('Extra'), child);
  expect(unsupportedFeatures(doc).join(' ')).toContain('Form XObjects');
  let deep = [];
  for (let i=0; i<105; i++) deep = [deep];
  doc.catalog.set(PDFName.of('Deep'), doc.context.obj(deep));
  expect(() => unsupportedFeatures(doc)).toThrow(/traversal limit/);
});
