// После оплаты исходный состав не редактируется. Второй счёт хранится отдельно.
let followup=null;
const extraOffers=[
  {sku:'DEMO-010',name:'Тройник ПВХ DN160/110, 45°',price:120000,min:2,max:3},
  {sku:'DEMO-010-S',name:'Тройник ПВХ DN160/110, 45° · Стандарт',price:105000,min:5,max:7},
  {sku:'DEMO-010-P',name:'Тройник ПВХ DN160/110, 45° · Профи',price:147000,min:1,max:1}
];

function beginFollowup(q,id){
  followup={first:{q,id},state:stage===2?'unavailable':'waiting',index:0,second:null};
  setStage(stage);
  window.scrollTo(0,0);
}

function resetFollowup(target){
  show('Вернуться на предыдущий этап?', '<p>Учебные оплаты и дополнительный счёт будут сброшены. Состав первого счёта сохранится.</p><button class="primary" id="reset">Вернуться</button>');
  $('#reset').onclick=()=>{
    dialog.close();
    followup=null;
    setStage(target);
  };
}

function totals(first,second,state){
  const extra=second?.q.total??0;
  const paid=first.q.total+(state==='settled'?extra:0);
  return {total:first.q.total+extra,paid,due:first.q.total+extra-paid};
}

function renderFollowup(){
  const {first,second,state,index}=followup;
  const item=order.items.find(i=>i.id===10);
  const draft=quote([item],{10:extraOffers[index]});
  const {total,paid,due}=totals(first,second,state);
  const unavailable=state==='unavailable', offered=state==='offered', refused=state==='refused';
  const [title,note,action]={
    unavailable:['9 позиций оплачены','Тройник подобрать не удалось. Ждите отгрузки остальных товаров.',''],
    waiting:['9 позиций оплачены','Менеджер ещё подбирает тройник. Пока ничего делать не нужно.',''],
    offered:['Есть предложение по позиции №10','Выберите вариант или откажитесь. До согласования сумма к оплате не изменится.','Согласовать и получить отдельный счёт'],
    billed:['Согласованы все 10 позиций','Скачайте дополнительный счёт на тройник. Первые 9 товаров уже оплачены.',''],
    settled:['Оба счёта оплачены','Ждите отгрузки. Срок для каждого товара отсчитывается от оплаты его счёта.',''],
    refused:['Подбор завершён','Вы отказались от тройника. В заявке остаются 9 оплаченных позиций.','']
  }[state];
  const options=extraOffers.map((o,i)=>`<button class="variant" data-extra="${i}" aria-pressed="${index===i}"><span class="sku">${o.sku} · ${eta(o)} после оплаты</span>${o.name}
    <strong>${money(o.price)} × ${item.quantity} = ${money(o.price*item.quantity)}</strong>${i===index?'Выбрано':'Выбрать'}</button>`).join('');
  const doc=(bill,caption,isPaid)=>`<div class="bill"><div>${caption} · ${isPaid?'Оплачен':'Не оплачен'}</div>
    <button id="${bill===first?'first':'second'}">${download} №${bill.id} · PDF</button>${money(bill.q.total)}</div>`;
  $('#overview').innerHTML=`<article>${progress(stage)}

    <h2>${title}</h2><p>${note}</p>
    ${offered?`<h3>${item.clientName} · ${item.quantity} шт.</h3><div>Учебные варианты от менеджера</div>${options}`:''}
    ${action?`<button id="advance" class="primary">${action}</button>`:''}
    ${offered?'<button id="refuse">Отказаться от позиции №10</button>':''}
    </article>
    <aside>Осталось оплатить<b>${money(due)}</b>
    <p>Согласовано на ${money(total)}<br>Оплачено ${money(paid)}</p>
    ${doc(first,'Позиции 1–9',true)}
    ${second?doc(second,'Позиция 10',state==='settled'):''}
    <footer>PDF сохраняет данные на момент выставления. Текущая оплата показана выше. Документы учебные.</footer></aside>`;
  $('#first').onclick=()=>{
    if(first.id!==order.invoice.number) return saveInvoice(first.q,order,first.id);
    const link=document.createElement('a');
    link.href='./materials/'+order.invoice.filename;
    link.download=order.invoice.filename;
    link.click();
  };
  if(second) $('#second').onclick=()=>saveInvoice(second.q,order,second.id);
  $('#strategies').innerHTML='';
  $('#filters').innerHTML='';
  const last=second?.q.ready[0]??(offered?draft.ready[0]:first.q.rows.find(r=>r.id===10));
  const badge=offered?'На согласовании':refused?'Отказ покупателя':state==='settled'?'Оплачено':'Отдельный счёт';
  $('tbody').innerHTML=first.q.ready.map(r=>row({...r,badge:'Оплачено'},false,false)).join('')+
    row({...last,badge},false,refused||unavailable).replace('Нет предложения',refused?'Отказ покупателя':'Нет предложения');
  $('#bottom').innerHTML=`<div class="bar">Согласовано · ${second?10:9} позиций<strong>${money(total)}</strong></div><p>НДС отдельно не начисляется. Сроки отгрузки указаны после оплаты соответствующего счёта.</p>`;
  for(const button of document.querySelectorAll('[data-extra]')) button.onclick=()=>{
    followup.index=Number(button.dataset.extra);
    render();
    document.querySelector('[data-extra][aria-pressed=true]').focus({preventScroll:true});
  };
  if(offered) $('#refuse').onclick=()=>{
    show('Отказаться от тройника?', '<p>Первый счёт останется без изменений. Второй счёт не будет выставлен.</p><button class="primary" id="decline">Подтвердить отказ</button>');
    $('#decline').onclick=()=>{dialog.close();followup.state='refused';render();window.scrollTo(0,0)};
  };
  if(action) $('#advance').onclick=()=>{
    if(offered) followup.second={q:draft,id:first.id+'-2'};
    followup.state='billed';
    render();
    window.scrollTo(0,0);
  };
}
