import { PDFDocument, PDFName, PDFOperator, PDFHexString, StandardFonts, rgb } from 'pdf-lib';

// No labels or expected decisions enter the PDF. Shuffle evidence independently
// of the summary so reading order cannot identify the corresponding statement.
export async function proof(rows) {
  const pdf = await PDFDocument.create();
  const c = pdf.context;
  const title = 'Readiness review';
  pdf.setTitle(title);
  pdf.setSubject('Preparedness and programme results');
  pdf.setAuthor('Field office');
  pdf.setCreationDate(new Date('2026-01-01'));
  pdf.setModificationDate(new Date('2026-01-01'));
  pdf.catalog.set(PDFName.of('Lang'), PDFHexString.fromText('en'));
  pdf.catalog.set(PDFName.of('MarkInfo'), c.obj({ Marked: true }));
  const root = c.obj({ Type: 'StructTreeRoot' });
  const rootRef = c.register(root);
  pdf.catalog.set(PDFName.of('StructTreeRoot'), rootRef);
  const doc = c.obj({ Type: 'StructElem', S: 'Document', P: rootRef });
  const parent = c.register(doc), children = [], nums = [];
  root.set(PDFName.of('K'), c.obj([parent]));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(.07,.17,.27), teal = rgb(.01,.39,.39);
  for (const i of [0,1]) {
    const page = pdf.addPage([640,800]), refs = [];
    page.node.set(PDFName.of('StructParents'), c.obj(i));
    const mark = (role, draw, alt) => {
      const id = refs.length;
      const element = c.obj({ Type:'StructElem', S:role, P:parent, Pg:page.ref, K:id });
      if (alt) element.set(PDFName.of('Alt'), PDFHexString.fromText(alt));
      const ref = c.register(element);
      children.push(ref);
      refs.push(ref);
      page.pushOperators(PDFOperator.of('BDC',[PDFName.of(role),c.obj({MCID:id})]));
      draw();
      page.pushOperators(PDFOperator.of('EMC'));
    };
    const text = (role, label, y, size, font = regular) => mark(role, () => {
      if (font.widthOfTextAtSize(label, size) > 558) throw Error('Line outside print area');
      page.drawText(label,{x:40,y,font,size,color:role==='H2'?teal:ink});
    });
    text('H1',title,730,26,bold);
    text('H2',i ? 'Results and source notes' : 'Executive summary',681,16,bold);
    const order = i ? [3,0,4,1,5,2] : [0,1,2,3,4,5];
    order.forEach((index,j) => text('P',i ? rows[index].evidence : rows[index].claim,616-j*66,12));
    if (i) {
      const {chartLabel,chartValue} = rows.find(row=>row.chartLabel);
      const maximum = Math.ceil(chartValue/10)*10;
      mark('Figure', () => {
        page.drawText(chartLabel,{x:40,y:193,font:bold,size:14,color:ink});
        page.drawRectangle({x:40,y:145,width:455,height:26,color:rgb(.9,.94,.94)});
        page.drawRectangle({x:40,y:145,width:455*chartValue/maximum,height:26,color:teal});
        page.drawText(String(chartValue),{x:509,y:152,font:bold,size:14,color:ink});
        page.drawText('0',{x:40,y:123,font:regular,size:10,color:ink});
        page.drawText(String(maximum),{x:477,y:123,font:regular,size:10,color:ink});
      },chartLabel+' '+chartValue);
    }
    page.pushOperators(PDFOperator.of('BMC',[PDFName.of('Artifact')]));
    page.drawText('FICTIONAL EDITORIAL PROOF     /     '+(i+1),{x:40,y:38,size:9,font:bold,color:teal});
    page.pushOperators(PDFOperator.of('EMC'));
    nums.push(i,c.obj(refs));
  }
  doc.set(PDFName.of('K'),c.obj(children));
  root.set(PDFName.of('ParentTree'),c.register(c.obj({Nums:nums})));
  return pdf.save({useObjectStreams:false});
}
