const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const order=require('../dist/materials/order.json');
const code=['offers','followup'].map(file=>fs.readFileSync(__dirname+'/../dist/'+file+'.js','utf8')).join('\n');
const {best,offersFor,quote,totals,extraOffers}=vm.runInNewContext(code+'\n({best,offersFor,quote,totals,extraOffers})');
assert.deepEqual(order.items.map(i=>offersFor(i).length),[3,2,1,1,2,1,1,3,2,0]);
for (const [strategy,total,days] of [['base',13178600,7],['time',13784000,3],['price',12560200,10]]) {
  const selection=Object.fromEntries(order.items.map(i=>[i.id,best(offersFor(i),strategy)]));
  const q=quote(order.items,selection);
  assert.equal(q.total,total);
  assert.equal(q.days,days);
  assert.equal(q.ready.length,9);
  assert.equal(q.rows[9].amount,null);
  for (const state of ['waiting','offered','refused']) {
    assert.equal(totals({q},null,state).due,0);
  }
  for(const offer of extraOffers){
    const second={q:quote([order.items[9]],{10:offer})};
    const open=totals({q},second,'billed');
    assert.equal(open.due,4*offer.price);
    assert.equal(open.total,total+open.due);
    assert.equal(open.paid,total);
    assert.equal(totals({q},second,'settled').due,0);
    assert.equal(q.total,total);
  }
}
console.log('OK');
