// Одна страница A4. Рисуем кириллицу системным шрифтом без внешних сервисов.
function saveInvoice(q,order,id) {
  const page=document.createElement('canvas');
  page.width=1785;
  page.height=2526;
  const ctx=page.getContext('2d');
  ctx.scale(3,3);
  ctx.fillStyle='white';
  ctx.fillRect(0,0,595,842);
  function print(text,x,y,size=10,bold=false,right=false){
    ctx.fillStyle='#132e50';
    ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';
    ctx.textAlign=right?'right':'left';
    ctx.fillText(text,x,y);
  }
  print('Учебный счёт №'+id,30,46,19,true);
  print('Заявка №'+order.number+'    /    Не для реальных платежей',30,68,11);
  print('Поставщик: ООО Учебный поставщик',30,98);
  const p=order.payer;
  print('Плательщик: '+p.name+'    ИНН '+p.inn+'    КПП '+p.kpp,30,116);
  print(p.address+'    '+p.email,30,134);
  print('Артикул и товар',30,167,10,true);
  ['Кол-во','Цена, ₽','Сумма, ₽'].forEach((t,i)=>print(t,[382,465,565][i],167,10,true,true));
  q.ready.forEach((r,i)=>{
    const y=188+55*i;
    ctx.fillStyle='#d5dfeb';
    ctx.fillRect(30,y-13,535,0.6);
    print(r.offer.sku+'   /   '+eta(r.offer),30,y,9,true);
    let line='',top=y+14;
    for(const word of r.offer.name.split(' ')){
      if(ctx.measureText(line+' '+word).width>290){
        print(line,30,top,9);
        line='';
        top+=12;
      }
      line+= (line?' ':'')+word;
    }
    print(line,30,top,9);
    print(r.quantity+' '+r.unit,382,y+12,10,false,true);
    print(money(r.offer.price).slice(0,-2),465,y+12,10,false,true);
    print(money(r.amount).slice(0,-2),565,y+12,10,true,true);
  });
  const y=206+55*q.ready.length;
  const extra=q.ready.length===1;
  print((extra?'Итого за позицию №10':'Итого за 9 позиций')+'   '+money(q.total),565,y,15,true,true);
  print('НДС отдельно не начисляется. Сроки отгрузки указаны после оплаты.',30,y+34);
  print(extra?'Дополнительный счёт. Позиции 1-9 не включены.':'Позиция 10 в этот счёт не включена.',30,y+53);
  print('Вымышленные данные. Учебный документ.',30,y+90,11,true);
  const jpeg=Uint8Array.from(atob(page.toDataURL('image/jpeg',0.95).split(',')[1]),c=>c.charCodeAt(0));
  const blob=pdfFromImage(jpeg,page.width,page.height);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=id+'.pdf';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}

// Записываем изображение в PDF и строим таблицу смещений объектов.
function pdfFromImage(jpeg,width,height) {
  const parts=[],offsets=[];
  let length=0;
  function append(data){
    parts.push(data);
    length+=data.length; // ASCII или Uint8Array
  }
  function object(content){
    offsets.push(length);
    append(offsets.length+' 0 obj\n'+content+'\nendobj\n');
  }
  append('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Photo 5 0 R >> >> /Contents 4 0 R >>');
  const paint='q 595 0 0 842 0 0 cm /Photo Do Q\n';
  object('<< /Length '+paint.length+' >>\nstream\n'+paint+'endstream');
  offsets.push(length);
  append(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  append(jpeg);
  append('\nendstream\nendobj\n');
  const start=length;
  append('xref\n0 6\n0000000000 65535 f \n');
  for(const offset of offsets) append(String(offset).padStart(10,'0')+' 00000 n \n');
  append('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF');
  return new Blob(parts,{type:'application/pdf'});
}
