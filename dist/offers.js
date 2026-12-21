// Учебные цены за единицу в рублях и сроки в рабочих днях.
// Для части товаров менеджер не предусмотрел замен.
const examples = {
  1: [[1850,7,10],[2150,1,1]],
  2: [[850,5,7]],
  5: [[910,4,5]],
  8: [[4620,8,10],[5290,2,3]],
  9: [[9100,2,3]]
};

function offersFor(item) {
  if (item.status !== 'matched') return [];
  const [min,max] = item.shippingEta.match(/\d+/g).map(Number);
  const original = {brand:item.id===1?'Sinikon':null, name:item.supplierName, sku:item.supplierSku, price:item.unitPriceKopecks, min,max};
  const variants = (examples[item.id]||[]).map(([rub,min,max]) => {
    const fast=max<original.max;
    return {
    brand:fast?'Поток':'Исток',
    name:item.clientName+' · '+(fast ? 'Серия «Профи»' : 'Серия «Стандарт»'),
    sku:item.supplierSku+(fast ? '-P' : '-S'), price:rub*100, min,max
  }});
  return [original,...variants];
}

function best(offers, strategy) {
  if (!offers.length || strategy === 'base') return offers[0];
  return [...offers].sort((a,b) => strategy === 'price'
    ? a.price-b.price || a.max-b.max
    : a.max-b.max || a.price-b.price)[0];
}

function quote(items, selection) {
  const rows = items.map(i => {
    const offer = selection[i.id];
    return {...i,offer,amount:offer ? offer.price*i.quantity : null};
  });
  const ready = rows.filter(r => r.offer);
  return {rows,ready,total:ready.reduce((sum,r) => sum+r.amount,0),
    days:Math.max(0,...ready.map(r=>r.offer.max))};
}
