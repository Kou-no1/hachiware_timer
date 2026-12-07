// Run with: node tests/ui.test.cjs
// Deterministic DOM simulation, not an actual browser or accessibility audit.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const engine=html.match(/<script id="timer-engine">([\s\S]*?)<\/script>/)[1],ui=html.match(/<script id="timer-ui">([\s\S]*?)<\/script>/)[1];
const factory=vm.runInNewContext(engine+"\ncreateTimer");
function runUI(html,ui,factory,assert){
  let time=1000,interval=null,active=null,modalCount=0,clears=0;
  class El{
    constructor(id){this.id=id;this.textContent="";this.value="";this.disabled=false;this.open=false;this.dataset={};this.style={};this.attributes={};this.events={};const set=new Set();this.classList={toggle:(v,b)=>{const on=b===undefined?!set.has(v):b;if(on)set.add(v);else set.delete(v);return on},contains:v=>set.has(v)}}
    addEventListener(n,f){this.events[n]=f}
    setAttribute(k,v){this.attributes[k]=v;if(k==="open")this.open=true}
    getAttribute(k){return this.attributes[k]??null}
    removeAttribute(k){delete this.attributes[k];if(k==="open")this.open=false}
    focus(){active=this.id}
    showModal(){this.open=true;modalCount++}
    close(){this.open=false}
    click(){if(!this.disabled)this.events.click?.({preventDefault(){}})}
  }
  const els=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new El(m[1])]));
  const presets=[...html.matchAll(/data-preset="(\d+)"/g)].map(m=>{const e=new El("preset-"+m[1]);e.dataset.preset=m[1];return e});
  const adjust=[...html.matchAll(/data-adjust="([^"]+)"/g)].map(m=>{const e=new El("adjust-"+m[1]);e.dataset.adjust=m[1];return e});
  const storage=new Map(),events={};
  const doc={getElementById:id=>els[id],querySelectorAll:s=>s==="[data-preset]"?presets:adjust,body:new El("body"),visibilityState:"visible",fullscreenEnabled:false,addEventListener(n,f){events[n]=f},documentElement:new El("html")};
  const win={addEventListener(n,f){events[n]=f}};
  const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  new Function("document","window","navigator","localStorage","setInterval","clearInterval","createTimer",ui)(doc,win,{},store,f=>{if(interval)throw Error("duplicate interval");interval=f;return 1},()=>{clears++;interval=null},()=>factory(()=>time));
  const b=id=>els[id],preset=n=>presets.find(e=>e.dataset.preset===String(n)),a=(ok,name)=>assert(ok,name);
  a(b("start-btn").disabled,"initial zero");
  b("sound-btn").click();a(b("sound-test").disabled&&b("sound-btn").textContent==="音：なし","mute");
  preset(30).click();a(b("num-s").textContent==="30"&&!b("start-btn").disabled,"preset");
  b("start-btn").click();a(b("start-btn").disabled&&presets.every(e=>e.disabled)&&active==="pause-btn"&&interval,"start UI");
  b("start-btn").click();time+=1250;interval();a(b("num-s").textContent==="29","tick");
  a(b("accessible-time").textContent==="残り29秒","accessible timer text");
  b("pause-btn").click();a(!interval&&active==="start-btn"&&b("start-btn").textContent==="さいかい","pause UI");
  time+=30000;b("start-btn").click();time+=28750;interval();a(b("done").open&&modalCount===1&&active==="dismiss-btn"&&!interval,"completion UI");
  events.visibilitychange();a(modalCount===1,"background resume not duplicate");
  b("dismiss-btn").click();a(!b("done").open&&active==="start-btn"&&b("start-btn").textContent==="もう一度","dismiss repeat");
  b("start-btn").click();a(b("num-s").textContent==="30"&&interval,"repeat");
  b("reset-btn").click();a(!interval&&b("num-s").textContent==="30"&&active==="start-btn","reset and focus");
  b("focus-btn").click();a(doc.body.classList.contains("focus-mode"),"focus mode");
  b("simple-btn").click();a(doc.body.classList.contains("simple"),"hide cat");
  b("clear-btn").click();a(b("start-btn").disabled&&b("num-s").textContent==="00","clear");
  const settings=JSON.parse([...storage.values()][0]);a(settings.duration===0&&settings.sound===false&&settings.simple===true,"persist settings");
  b("custom-input").value="7.5";b("custom-form").events.submit({preventDefault(){}});a(b("num-m").textContent==="07"&&b("num-s").textContent==="30","custom");
  b("custom-input").value="999";b("custom-form").events.submit({preventDefault(){}});a(b("num-m").textContent==="07"&&b("message").textContent.length>0,"reject invalid");
  preset(120).click();b("start-btn").click();time+=60000;interval();a(b("status").textContent==="のこり1分以内"&&b("status").classList.contains("near-end"),"near end text");
  time+=60000;events.visibilitychange();a(b("done").open&&modalCount===2&&!interval,"catch up on visible");
  b("dismiss-btn").click();b("reset-btn").click();a(!b("status").classList.contains("near-end"),"reset near end");
  preset(45*60).click();a(b("num-m").textContent==="45","lesson preset");
  a(preset(45*60).getAttribute("aria-pressed")==="true","preset pressed state");
}
let count=0;runUI(html,ui,factory,(ok,name)=>{assert.ok(ok,name);count++});
console.log(count+" simulated UI checks passed.");
