import {chromium,type Page,type Browser} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {startStore,type Config} from './store.ts';
export type Control={ref:string;kind:'input'|'button';name:string;required:boolean;value:string;disabled:boolean};
export type Observation={revision:number;text:string;controls:Control[]};
export type Step={action:'fill'|'click';name:string;value?:string};
export async function openJourney(config:Config,output:string){
 await mkdir(output,{recursive:true});const store=await startStore(config);let browser:Browser;
 try{browser=await chromium.launch({headless:true});}catch(e){await store.close();throw e;}
 const context=await browser.newContext();
 if(config.session!=='new')await context.addInitScript(({bad})=>{localStorage.setItem('cart',bad?'retired-sku':'book-1');localStorage.setItem('email','viewer@example.test');},{bad:config.session==='contaminated'});
 const page:Page=await context.newPage();page.setDefaultTimeout(4000);
 const consoleMessages:{type:string;text:string}[]=[],requests:{method:string;path:string;status:number;request:unknown;response:unknown}[]=[];
 const pending:Promise<void>[]=[];
 page.on('console',m=>consoleMessages.push({type:m.type(),text:m.text()}));
 page.on('response',r=>{if(new URL(r.url()).pathname==='/api/checkout')pending.push((async()=>{requests.push({method:r.request().method(),path:'/api/checkout',status:r.status(),request:r.request().postDataJSON(),response:await r.json()});})());});
 let revision=0,current:Observation|undefined;const steps:Step[]=[];
 try{await page.goto(store.origin);}catch(e){await browser.close();await store.close();throw e;}
 async function observe(){
  revision++;
  const result=await page.evaluate((revision)=>{
   const nodes=[...document.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button')].filter(e=>e.getClientRects().length>0);
   const controls=nodes.map((e,i)=>{const ref=`r${revision}-${i}`;e.setAttribute('data-observed-ref',ref);return {ref,kind:e.tagName.toLowerCase() as 'input'|'button',name:e instanceof HTMLInputElement?(e.labels?.[0]?.textContent??'').trim():(e.textContent??'').trim(),required:e instanceof HTMLInputElement&&e.required,value:e instanceof HTMLInputElement?e.value:'',disabled:e.disabled};});return {revision,text:document.body.innerText,controls};
  },revision);current=result;return result;
 }
 async function act(action:'click'|'fill',ref:string,value?:string){
  const control=current?.controls.find(c=>c.ref===ref);if(!control||control.disabled)throw Error('Control must be enabled and observed in the current page snapshot');
  if(action==='fill'&&control.kind!=='input'||action==='click'&&control.kind!=='button')throw Error('Action does not match observed control');
  const locator=page.locator(`[data-observed-ref="${control.ref}"]`);current=undefined;
  if(action==='fill'){if(typeof value!=='string')throw Error('Fill requires text');await locator.fill(value);steps.push({action,name:control.name,value});}
  else{if(control.name==='Place order')await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/checkout'),locator.click()]);else await locator.click();if(control.name==='Place order')await page.waitForFunction(()=>Boolean(document.querySelector('#error')?.textContent)||document.querySelector<HTMLElement>('#receipt')?.hidden===false);steps.push({action,name:control.name});}
  return observe();
 }
 async function evidence(){await Promise.all(pending);await page.screenshot({path:join(output,'page.png'),fullPage:true});const visible=await page.locator('body').innerText(),orders=store.state();return {pageText:visible,requests:structuredClone(requests),console:structuredClone(consoleMessages),orders,passed:orders.length===1&&orders[0].sku==='book-1'&&visible.includes(orders[0].id)&&visible.includes('Order confirmed'),screenshot:'page.png'};}
 return {observe,act,evidence,steps,close:async()=>{await browser.close();await store.close();}};
}
