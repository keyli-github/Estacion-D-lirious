// Standard PDF fonts use Windows-1252. Hex strings keep user input out of PDF syntax.
const extensions = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
export interface Line { text:string; bold?:boolean; size?:number }
function encode(text:string) {
  return Buffer.from(Array.from(text.normalize('NFC'),character=>{
    const point=character.codePointAt(0)??32;
    if ((point>=32&&point<=126)||(point>=160&&point<=255)) return point;
    if (point<32) return 32;
    const slot=extensions.indexOf(character);
    return slot<0 ? 63 : slot+128;
  })).toString('hex');
}
export function wrapLine(text:string, length=79) {
  const clean=text.replace(/\s+/g,' ').trim();
  const output:string[]=[];
  let start=0;
  while (start<clean.length) {
    let end=Math.min(start+length,clean.length);
    if(end<clean.length && clean[end]!==' ') {
      const space=clean.lastIndexOf(' ',end);
      if(space>start)end=space;
    }
    output.push(clean.slice(start,end));
    start=end+(clean[end]===' '?1:0);
  }
  return output;
}
export function renderPdf(pages:Line[][]):Buffer {
  const objects:string[]=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  const kids:string[]=[];
  for(const lines of pages) {
    const page=objects.length+1, content=page+1;
    kids.push(page+' 0 R');
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+content+' 0 R >>');
    let y=785;
    const stream=lines.map(line=>{
      const size=line.size??11;
      const output='BT /F'+(line.bold?2:1)+' '+size+' Tf 46 '+y+' Td <'+encode(line.text)+'> Tj ET';
      y-=size+5;
      return output;
    }).join('\n')+'\n';
    objects.push('<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'endstream');
  }
  objects[1]='<< /Type /Pages /Count '+pages.length+' /Kids ['+kids.join(' ')+'] >>';
  let output='%PDF-1.4\n';
  const offsets=[0];
  for(const [index,object] of objects.entries()) {
    offsets.push(output.length);
    output+=(index+1)+' 0 obj\n'+object+'\nendobj\n';
  }
  const xref=output.length;
  output+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n';
  for(const offset of offsets.slice(1)) output+=String(offset).padStart(10,'0')+' 00000 n \n';
  output+='trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return Buffer.from(output);
}
