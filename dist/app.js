const $ = selector => document.querySelector(selector);
const money = value => (value / 100).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2}) + ' ₽';
const demo = $('#demo');
const icon = path => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const check = icon('M5 12l5 5L19 7');
const download = icon('M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5');

const dialog = $('dialog');

const strategies = {base:'Рекомендованный',price:'Экономичный',time:'Ускоренный'};
const eta = o => o.min===o.max ? (o.max===1?'1 раб. день':o.max+' раб. дн.') : o.min+'–'+o.max+' раб. дн.';
let order, lists, plans, chosen, stage=1, expanded=false, filter=0, revision=0;

const selection = key => Object.fromEntries(order.items.map(i=>[i.id,best(lists[i.id],key)]));
let issued;
const current = () => quote(order.items,stage>0 ? chosen : {});
function issue(selection,previous=null) {
  const id=previous?order.invoice.number+'-V'+(++revision):order.invoice.number;
  return {id,previous,selection:{...selection},q:quote(order.items,selection)};
}
const changed = () => order.items.some(i=>chosen[i.id]!==issued.selection[i.id]);

function progress(step) {
  const steps=['Заявка получена','Подбор товаров','Подбор завершён'];
  return '<ol>'+steps.map((text,i)=>
    `<li class="${i<step?'done':''}" ${i===step?'aria-current="step"':''}><i>${i<step?check:i+1}</i>${text}</li>`).join('')+'</ol>';
}
const delta = n => !n ? 'Базовая сумма' : (n<0?'Экономия ':'Дороже на ')+money(Math.abs(n));

function render() {
  renderPanel();
  if(followup) return renderFollowup();
  const q=current();
  const editable=stage>0;
  const draft=editable && changed();
  const pending=order.items.find(i=>!lists[i.id].length).clientName;
  const [title,note]= !stage ? ['Заявка получена','Менеджер проверит список и подберёт товары. Пока ничего делать не нужно.']
    : draft ? [`Новый расчёт · ${money(q.total)}`,`${delta(q.total-issued.q.total)} по сравнению с действующим счётом. Изменения пока не применены. Позиция №10 в расчёт не входит.`]
    : stage===2 ? ['Подобрано 9 из 10 позиций',`По позиции «${pending}» нет предложения. В счёт вошли остальные 9 позиций. Скачайте его для проверки.`]
    : ['Подобрано 9 из 10 позиций',`Счёт на 9 позиций готов. «${pending}» ещё подбираем. В счёте его нет, поэтому общая стоимость заявки может измениться.`];
  const pdf=issued.previous?`<button class="primary" id="pdf">${download}Скачать счёт · PDF</button>`:
    `<a id="pdf" download="${order.invoice.filename}" href="./materials/${order.invoice.filename}">${download}Скачать счёт · PDF</a>`;
  $('#overview').innerHTML=`<article>${progress(stage)}<h2>${title}</h2><p>${note}</p>
    ${editable?`<div class="eta">Отгрузка 9 позиций <strong>до ${q.days} раб. дн. после оплаты</strong></div>`:''}
    ${draft?'<div class="actions"><button class="primary" id="approve">Подтвердить изменения</button><button id="restore">Отменить изменения</button></div>':''}
    </article><aside>
    ${editable?`<div class="bar">Счёт №${issued.id}<small>Не оплачен</small></div>
    <b>${money(issued.q.total)}</b>
    <p>${draft?'Действующий счёт без выбранных замен.':'За 9 позиций. НДС отдельно не начисляется.'}</p>
    ${issued.previous?`<p class="history">Счёт №${issued.previous} аннулирован</p>`:''}
    ${pdf}<footer>Учебный счёт. Не для оплаты.</footer>
`:'<b>Ждём расчёта</b><p>Счёт не выставлен</p>'}
    </aside>`;
  if(draft){
    $('#approve').onclick=review;
    $('#restore').onclick=()=>{chosen={...issued.selection};render()};
  }
  if(editable){
    if(issued.previous) $('#pdf').onclick=()=>saveInvoice(issued.q,order,issued.id);

  }
  $('#strategies').innerHTML=editable ? `<button id="toggle" aria-expanded="${expanded}"><span>Варианты комплектации <small>5 позиций с альтернативами</small></span><span>${expanded?'Свернуть −':'Сравнить цены и сроки +'}</span></button>
    ${expanded?`<p>Менеджер предложил замены для 5 позиций. В остальных строках товар останется прежним. Выбор комплектации заменит ручные настройки.</p>
    <div class="plans">${Object.entries(strategies).map(([key,name])=>{
      const plan=quote(order.items,plans[key]);
      const active=plan.ready.every(r=>chosen[r.id]===r.offer);
      return `<button data-plan="${key}" aria-pressed="${active}"><span>${name}</span><b>${money(plan.total)}</b>До ${plan.days} раб. дн. после оплаты<div>${key==='base'?'Предложение менеджера':delta(plan.total-order.totalKopecks)}</div></button>`;
    }).join('')}</div>
    <p>Экономичный вариант учитывает минимальную цену по каждой позиции, ускоренный - ближайший крайний срок отгрузки. При равном сроке выбираем меньшую цену.</p>`:''}`:'';
  if(editable) $('#toggle').onclick=()=>{expanded=!expanded;render();$('#toggle').focus({preventScroll:true})};
  for(const button of document.querySelectorAll('[data-plan]')) button.onclick=()=>{
    chosen={...plans[button.dataset.plan]};
    render();
    $('[data-plan="'+button.dataset.plan+'"]').focus({preventScroll:true});
  };
  const names=['Все 10','Подобраны 9',stage===2?'Без предложения 1':'В подборе 1'];
  $('#filters').innerHTML=editable?names.map((name,i)=>`<button aria-pressed="${filter===i}">${name}</button>`).join(''):'';
  [...$('#filters').children].forEach((btn,i)=>btn.onclick=()=>{filter=i;render();$('#filters').children[i].focus({preventScroll:true})});
  const visible=q.rows.filter(r=>!filter || (filter===1?!!r.offer:!r.offer));
  $('tbody').innerHTML=visible.map(r=>row(r,editable,stage===2)).join('');
  for(const b of document.querySelectorAll('[data-item]')) b.onclick=()=>compare(+b.dataset.item);
  $('#bottom').innerHTML=editable?`<div class="bar"><span>${draft?'Предварительно за 9 позиций':'Итого за 9 позиций'}</span><strong>${money(q.total)}</strong></div>
    <p>НДС отдельно не начисляется. Сроки отгрузки указаны в рабочих днях после оплаты.</p>
    ${draft?'<button class="primary">Подтвердить изменения</button>':''}`:'';
  if(draft) $('#bottom button').onclick=review;
}

function row(r,editable,closed) {
  const o=r.offer;
  return `<tr><td>${r.id}</td><td data-label="Ваша заявка">${r.clientName}</td>
    <td data-label="Предложенный товар">${o?`<div class="sku">${o.sku}</div>${o.name}${r.badge?`<div class="badge">${r.badge}</div>`:""}
    ${editable && lists[r.id].length>1?`<button class="options" data-item="${r.id}">Сравнить варианты (${lists[r.id].length})</button>`:''}`:
    `<mark>${closed?'Нет предложения':'Ожидает подбора'}</mark>`}</td>
    <td data-label="Количество">${r.quantity} ${r.unit}</td>
    <td data-label="Цена">${o?money(o.price):'—'}</td>
    <td data-label="Сумма">${o?money(r.amount):'—'}</td>
    <td data-label="Отгрузка после оплаты">${o?eta(o):'—'}</td></tr>`;
}

function show(title,html) {
  dialog.innerHTML=`<div class="bar"><h2 id="modalTitle">${title}</h2><button aria-label="Закрыть" id="close">×</button></div>${html}`;
  $('#close').onclick=()=>dialog.close();
  dialog.showModal();
  dialog.scrollTop=0;
}

function compare(id) {
  const item=order.items.find(i=>i.id===id);
  show('Варианты для позиции №'+id,`<p>${item.clientName} · ${item.quantity} ${item.unit}</p>
    <p>Варианты предложены менеджером. Названия производителей аналогов, цены и сроки условные. Отгрузка после оплаты.</p>
    ${lists[id].map((o,i)=>{
      const diff=(o.price-chosen[id].price)*item.quantity;
      return `<button class="variant" aria-pressed="${o===chosen[id]}"><span class="sku">${o.sku} · ${i?'Аналог':'Основной товар'}</span>${o.name}<div>Бренд · ${o.brand||'не указан'}</div>
       <strong>${money(o.price)} × ${item.quantity} = ${money(o.price*item.quantity)}</strong>
       ${eta(o)} · ${diff?delta(diff):'Выбрано'}</button>`;
    }).join('')}`);
  document.querySelectorAll('.variant').forEach((button,index)=>button.onclick=()=>{
    chosen[id]=lists[id][index];
    dialog.close();
    render();
    $('[data-item="'+id+'"]').focus({preventScroll:true});
  });
}

function review() {
  if(!changed()) return;
  const q=current();
  const replacements=q.ready.filter(r=>r.offer!==issued.selection[r.id]);
  show('Заменить действующий счёт?',`
    <div class="warning"><strong>Проверьте, не отправлен ли платёж</strong>
    Если счёт №${issued.id} уже у бухгалтера, попросите приостановить оплату. Если платёж уже отправлен, не заменяйте счёт. Свяжитесь с менеджером.</div>
    <p>После подтверждения счёт №${issued.id} на ${money(issued.q.total)} будет аннулирован. Ранее скачанный PDF останется у вас. Передайте бухгалтеру новый счёт.</p>
    <h3>Замены в заявке</h3>
    ${replacements.map(r=>`<div class="review"><div><span class="sku">${issued.selection[r.id].sku} → ${r.offer.sku}</span>${r.offer.name}</div>
    <div>${r.quantity} ${r.unit} · ${eta(r.offer)}<strong>${money(r.amount)}</strong></div></div>`).join('')}
    <h3>Новый счёт за 9 позиций · ${money(q.total)}</h3>
    <p>Позиция №10 в сумму не входит. В демо платежи и отправка документов не выполняются.</p>
    <button class="primary" id="confirm">Аннулировать старый и выписать новый</button><button id="back">Вернуться без замены</button>`);
  $('#back').onclick=()=>dialog.close();
  $('#confirm').onclick=()=>{
    issued=issue(chosen,issued.id);
    dialog.close();
    setStage(stage);
    window.scrollTo(0,0);
    $('#pdf').focus({preventScroll:true});
  };
}

function renderPanel(){
  demo.selectedIndex=stage;
  const event=$('#event');
  const next=followup ? {waiting:'Менеджер подобрал позицию №10',billed:'Второй счёт оплачен'}[followup.state]
    : stage ? 'Оплата получена' : 'Начать подбор';
  event.hidden=!next;
  event.textContent=next||'';
  event.onclick=()=>{
    if(!stage) return setStage(1);
    if(!followup) return requestStage('paid');
    if(followup.state==='waiting'){
      followup.state='offered';
      setStage(2);
    } else if(followup.state==='billed'){
      followup.state='settled';
      render();
    }
  };
  $('#restart').onclick=()=>{
    if(!followup && !changed() && !issued.previous) return setStage(0);
    show('Начать демо заново?', '<p>Выбор товаров, замены счетов и учебные оплаты будут сброшены.</p><button class="primary" id="reset">Сбросить демо</button>');
    $('#reset').onclick=()=>{
      dialog.close();
      followup=null;
      chosen={...plans.base};
      issued=issue(chosen);
      setStage(0);
    };
  };
}

function requestStage(target){
  if(followup?.state==='waiting' && target===2){
    followup.state='offered';
    return setStage(2);
  }
  if(followup) return resetFollowup(target);
  const proceed=()=>{
    chosen={...issued.selection};
    if(target==='paid') return beginFollowup(issued.q,issued.id);
    setStage(target);
  };
  if(!changed()) return proceed();
  show(target==='paid'?'Показать оплату действующего счёта?':'Отменить изменения?',
    `<p>Несохранённые замены будут сброшены. ${target==='paid'?'В демо будет оплачен счёт №'+issued.id+' на '+money(issued.q.total)+'.':''}</p>
     <button class="primary" id="continue">Продолжить без замен</button><button id="back">Вернуться</button>`);
  $('#back').onclick=()=>dialog.close();
  $('#continue').onclick=()=>{dialog.close();proceed()};
}

function setStage(target) {
  stage=target;
  expanded=false;
  filter=0;
  render();
}

async function start(){
  const response=await fetch('./materials/order.json');
  if(!response.ok) throw Error('Order unavailable');
  order=await response.json();
  lists=Object.fromEntries(order.items.map(i=>[i.id,offersFor(i)]));
  plans=Object.fromEntries(Object.keys(strategies).map(key=>[key,selection(key)]));
  chosen={...plans.base};
  issued=issue(chosen);
  const p=order.payer;
  $('#title').textContent='Заявка №'+order.number;
  $('#company').textContent=p.name+' · Реквизиты';
  $('#payer').textContent=`ИНН ${p.inn}  ·  КПП ${p.kpp}  ·  ${p.address}  ·  ${p.email}`;
  demo.onchange=()=>{
    const target=demo.selectedIndex;
    demo.selectedIndex=stage;
    requestStage(target);
  };
  render();
}
start().catch(()=>{
  $('main').innerHTML='<h1>Не удалось загрузить заявку</h1><a href="">Повторить загрузку</a>';
});
