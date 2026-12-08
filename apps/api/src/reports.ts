import ExcelJS from 'exceljs';
import { renderPdf, wrapLine, type Line } from './pdf';
import type { Category, PaymentMethod, Transaction } from '@estacion/types';
import { money, totals } from '@estacion/shared';

export async function makeReport(items:Transaction[], categories:Category[], methods:PaymentMethod[], format:'xlsx'|'pdf') {
  const headers = ['Fecha','Hora','Tipo','Categoría','Descripción','Método','Importe (PEN)'];
  const rows = items.map(item=>[item.date,item.time,item.type==='income'?'Ingreso':'Gasto',categories.find(c=>c.id===item.categoryId)?.name??'',item.description,methods.find(m=>m.id===item.paymentId)?.name??'',item.amount] as const);
  const summary = totals(items);
  if (format==='xlsx') {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Movimientos');
    sheet.columns = [14,10,13,24,42,25,19].map(width=>({width}));
    sheet.addRow(headers);
    sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
    sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF303319'}};
    for (const row of rows) sheet.addRow([...row]);
    sheet.getColumn(7).numFmt='"S/ " #,##0.00';
    sheet.views=[{state:'frozen',ySplit:1}];
    sheet.autoFilter={from:'A1',to:'G1'};
    const overview=workbook.addWorksheet('Resumen');
    overview.addRows([['Ingresos',summary.income],['Gastos',summary.expense],['Saldo neto',summary.net],['Movimientos',summary.count]]);
    overview.getColumn(1).width=20;
    overview.getColumn(2).width=18;
    for(let i=1;i<=3;i++) overview.getCell('B'+i).numFmt='"S/ " #,##0.00';
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
  const headersPdf:Line[]=[{text:'Reporte de movimientos',bold:true,size:22},{text:'Estación D’delirious'},
    {text:'Ingresos: '+money(summary.income)+'   Gastos: '+money(summary.expense)+'   Saldo: '+money(summary.net)},
    {text:''}];
  const pages=[headersPdf.slice()];
  let page=pages[0];
  if (!rows.length) page.push({text:'Sin movimientos para los filtros seleccionados.'});
  for (const [date,time,type,category,description,method,amount] of rows) {
    const detail=wrapLine(description).map(text=>({text}));
    if(page.length+detail.length+3>42) {
      page=headersPdf.slice();
      pages.push(page);
    }
    page.push({text:date+' '+time+'   '+type+'   '+money(amount),bold:true},
      {text:category+' · '+method},...detail,{text:''});
  }
  return renderPdf(pages);
}
