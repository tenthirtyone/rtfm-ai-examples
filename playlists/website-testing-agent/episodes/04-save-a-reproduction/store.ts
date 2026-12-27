import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
export type Config={version:'broken'|'fixed';layout:'original'|'changed';session:'new'|'existing'|'contaminated';stock:boolean};
export const defaults:Config={version:'fixed',layout:'original',session:'new',stock:true};
export async function startStore(config:Config){
 const orders:{id:string;email:string;postal:string;sku:string}[]=[];
 const server=createServer(async(req,res)=>{
  const json=(code:number,value:unknown)=>{res.writeHead(code,{'content-type':'application/json'});res.end(JSON.stringify(value));};
  if(req.url==='/api/state'){json(200,{orders,stock:config.stock});return;}
  if(req.url==='/api/checkout'&&req.method==='POST'){
   let body='';for await(const chunk of req)body+=chunk;
   const data=JSON.parse(body),postal=config.version==='fixed'?String(data.postal??'').replaceAll(' ',''):data.postal;
   if(!config.stock){json(409,{error:'Demo item is unavailable'});return;}
   if(data.sku!=='book-1'){json(409,{error:'Cart belongs to an old catalog; reset the session'});return;}
   if(!/^\d{5}$/.test(postal)){json(422,{error:'Postal code must contain five digits'});return;}
   if(!data.email||config.layout==='changed'&&!data.phone){json(422,{error:'Required contact field missing'});return;}
   const order={id:randomUUID(),email:data.email,postal,sku:data.sku};orders.push(order);json(201,order);return;
  }
  if(req.url!=='/'){res.writeHead(404);res.end('Not found');return;}
  res.writeHead(200,{'content-type':'text/html'});res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Demo checkout</title><style>body{font:18px system-ui;max-width:720px;margin:48px auto;background:#f5f8ff;color:#14243b}label{display:block;margin:16px 0}input,button{font:inherit;padding:10px}button{background:#225ed2;color:white;border:0;border-radius:5px}aside{padding:14px;background:#dce9ff}#receipt{border:2px solid #225ed2;padding:20px}</style><h1>Demo store</h1>${config.layout==='changed'?'<aside>Contact details now include a phone number.</aside>':''}<p>Notebook · $12.00</p><p id="stock">${config.stock?'In stock':'Unavailable test inventory'}</p><button id="add" ${config.stock?'':'disabled'}>Add notebook</button><p id="cart">Cart: 0</p><form id="checkout" hidden><h2>Checkout</h2>${config.layout==='changed'?'<label>Phone <input name="phone" required></label>':''}<label>Email <input name="email" type="email" required></label><label>Postal code <input name="postal" required></label><button>Place order</button></form><p role="alert" id="error"></p><section id="receipt" hidden></section><script>
console.warn('Analytics fixture is disabled; checkout is unaffected');
const form=document.querySelector('form');let sku=localStorage.getItem('cart')||'';
function showCart(){document.querySelector('#cart').textContent='Cart: '+(sku?'1':'0');form.hidden=!sku;}
document.querySelector('#add').onclick=()=>{sku='book-1';localStorage.setItem('cart',sku);showCart();};
form.onsubmit=async event=>{event.preventDefault();const fields=Object.fromEntries(new FormData(form));const response=await fetch('/api/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...fields,sku})});const data=await response.json();document.querySelector('#error').textContent=response.ok?'':data.error;if(response.ok){const receipt=document.querySelector('#receipt');receipt.hidden=false;receipt.textContent='Order confirmed: '+data.id+' for '+data.email;form.hidden=true;sku='';localStorage.removeItem('cart');showCart();}};
showCart();if(localStorage.getItem('email'))form.elements.email.value=localStorage.getItem('email');
</script></html>`);
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string')throw Error('No local port');
 return {origin:`http://127.0.0.1:${address.port}`,state:()=>structuredClone(orders),close:()=>new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()))};
}
