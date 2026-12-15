import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('python',['-m','http.server','8765','--bind','127.0.0.1','--directory','.'],{stdio:'ignore'});
let browser;
try{
  for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:8765/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{class MockRecognition{start(){this.onstart();this.onresult({results:[Object.assign([{transcript:"xin chào"}],{isFinal:true}),Object.assign([{transcript:"Việt Nam"}],{isFinal:false})]});}stop(){this.onend();}}window.SpeechRecognition=MockRecognition;});
  let converterRequests=0;
  await page.route("**/cvnss-converter.js",route=>{converterRequests++;return route.abort();});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['/', '/docs/']){
  await page.goto('http://127.0.0.1:8765'+path);
  await page.waitForFunction(()=>document.querySelector('#cvn-status').textContent.includes('sẵn sàng'));
  assert.equal(await page.locator('#listen').isEnabled(),true);
  assert.equal(await page.evaluate(()=>globalThis.CVNSSConverter.VERSION),"5.0.0-audit-safe");
  await page.waitForFunction(()=>document.querySelector('#engine-status').textContent.includes('WASM · C99'));
  await page.locator('#calc').click();
  assert.match(await page.locator('#detail').innerText(),/HEX: 64 49/);
  await page.locator('#w').fill('1,2');await page.locator('#x').fill('128,0');await page.locator('#calc').click();
  assert.ok((await page.locator('#error').innerText()).length>0);
  await page.locator('#reset').click();await page.locator('#selftest').click();
  assert.match(await page.locator('#test-status').innerText(),/PASS/);
  await page.locator('#listen').click();
  assert.match(await page.locator('#speech-status').innerText(),/Xác nhận/);
  await page.locator('#browser-consent').check();await page.locator('#listen').click();
  assert.equal(await page.locator('#speech-text').inputValue(),"xin chào Việt Nam");
  assert.equal(await page.locator('#cvn-text').inputValue(),"xin chaol Vidf Nam");
  await page.locator('#stop-listen').click();
  assert.equal(await page.locator('#speech-text').inputValue(),'xin chào');
  assert.equal(await page.locator('#cvn-text').inputValue(),'xin chaol');
  await page.locator('#cvn-text').fill('toiy iwy vidf');
  assert.equal(await page.locator('#speech-text').inputValue(),'xin chào');
  await page.locator('#cvn-clear').click();assert.equal(await page.locator('#cvn-text').inputValue(),'');assert.equal(await page.locator('#speech-text').inputValue(),'xin chào');
  assert.equal(await page.locator('#gateway-send').isDisabled(),true);
  assert.equal(await page.locator('#asr').isDisabled(),true);
  assert.deepEqual(errors,[]);
  assert.equal(converterRequests,0);
  }
  console.log('PASS Chromium UI root and docs (mobile viewport)');
}finally{await browser?.close();server.kill();}
