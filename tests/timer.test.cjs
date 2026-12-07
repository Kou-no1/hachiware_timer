// Run with: node tests/timer.test.cjs
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const src=html.match(/<script id="timer-engine">([\s\S]*?)<\/script>/)[1];
const ui=html.match(/<script id="timer-ui">([\s\S]*?)<\/script>/)[1];
new vm.Script(ui);
const factory=vm.runInNewContext(src+"\ncreateTimer");
function checks(factory,assert){
  let clock=100000;const t=factory(()=>clock);
  assert(!t.start(),"zero cannot start");
  assert(t.set(60)&&t.start(),"set and start");
  assert(!t.start(),"double start prevented");
  assert(!t.set(100),"running edit prevented");
  clock+=1250;assert(t.sync().remainingMs===58750&&t.snapshot().seconds===59,"fractional accuracy");
  clock+=20000;assert(t.sync().seconds===39,"background catch-up");
  assert(t.pause(),"pause");clock+=90000;assert(t.sync().remainingMs===38750,"paused time frozen");
  assert(t.start(),"resume");clock+=38749;assert(t.sync().seconds===1,"never finish early");
  clock+=1;assert(t.sync().phase==="finished"&&t.snapshot().seconds===0&&t.snapshot().ratio===0,"exact completion");
  clock+=5000;assert(t.sync().phase==="finished","completion stable");
  assert(t.start()&&t.snapshot().seconds===60,"repeat");
  assert(t.reset().seconds===60&&t.snapshot().phase==="idle","reset running");
  assert(t.set(99999)&&t.snapshot().seconds===35999,"upper bound");
  assert(t.set(-1)&&t.snapshot().seconds===0,"lower bound");
  assert(!t.set(NaN)&&!t.set(Infinity),"invalid number");
  t.set(1);t.start();clock+=1500;assert(!t.pause()&&t.snapshot().phase==="finished","pause after deadline");
  t.start();t.clear();assert(t.snapshot().duration===0&&t.snapshot().phase==="idle"&&!t.start(),"clear running");
  t.set(60);t.start();clock+=1000;t.sync();clock-=500;assert(t.sync().seconds===59,"backward clock cannot increase remaining");
  clock+=1000;assert(t.sync().remainingMs===58000,"backward clock rebases deadline");
  clock+=58000;assert(t.sync().phase==="finished","backward adjustment still completes on time");
  t.set(2);t.start();clock+=2000;assert(t.sync().phase==="finished","short duration reaches deadline");
  t.set(3600);assert(t.snapshot().seconds===3600&&t.snapshot().ratio===1,"hour conversion");
}
let count=0;checks(factory,(ok,name)=>{assert.ok(ok,name);count++});
assert.ok(html.includes('data:image/png;base64,'),"original cat is embedded");
assert.ok(!html.includes("fonts.googleapis.com"),"no external fonts");
console.log(count+" timer checks passed; UI syntax and inline asset verified.");
