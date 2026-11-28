const $ = selector => document.querySelector(selector)
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money = value => Number(value.replace(/[^0-9,]/g,'').replace(',','.'))
const format = value => value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
let categories = [], products = []
function stored(key, fallback) {
 try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
let basket = stored('motta-cart', {})
let profile = stored('motta-profile', null)
let pendingProduct = null
let payment = ''
function categoryLink(c,image=false){
 return '<a href="#'+encodeURIComponent(c.name)+'">'+(image?'<img loading="lazy" alt="" src="'+esc(c.img)+'">':'')+esc(c.name)+'</a>'
}
function card(p){
 const discount=p.old&&Math.round(100*(1-money(p.price)/money(p.old)))
 return '<article class="card">'+(discount>0?'<span class="badge">'+discount+'% OFF</span>':'')+'<img loading="lazy" alt="" src="'+esc(p.img)+'"><b>'+esc(p.name)+'</b>'+(p.old?'<del>'+esc(p.old)+'</del>':'')+'<strong>'+esc(p.price)+'</strong><small>'+esc(p.unit)+'</small><button data-add="'+products.findIndex(item=>item.name===p.name)+'">Adicionar</button></article>'
}
function campaign(index){
 const banners=[['super-oferta','Super Oferta','Ofertas'],['economia','Aqui tem economia','Mercearia'],['dia-de-oferta','Dia de Oferta','Ofertas'],['compre-mais','Compre mais, pague menos','Mercearia']]
 const banner=banners[index]
 return banner?'<a class="campaign" href="#'+banner[2]+'"><img loading="lazy" src="'+banner[0]+'.webp" alt="'+banner[1]+'"></a>':''
}
function render(){
 const term=normalize($('#search').value.trim()), selected=categories.find(c=>c.name===decodeURIComponent(location.hash.slice(1)))
 $('.rail').hidden=Boolean(term||selected)
 $('.hero').hidden=Boolean(term||selected)
 $('.hero').style.display=term||selected?'none':'block'
 if(term||selected){
 const items=term?products.filter(p=>normalize(p.name).includes(term)):selected.items
 $('#shelves').innerHTML='<h2>'+esc(term?'Resultados da busca':selected.name)+'</h2>'+(items.length?'<div class="grid">'+items.map(card).join('')+'</div>':'Nenhum produto encontrado.')
 }else{
 $('#shelves').innerHTML=['Ofertas','Hortifrúti','Novidades','Mercearia','Açougue','Vinho e Espumante'].map(name=>categories.find(c=>c.name===name)).filter(Boolean).map((c,index)=>'<div class="title"><h2>'+esc(c.name)+'</h2><a href="#'+encodeURIComponent(c.name)+'">Ver todos</a></div><div class="rail"><div class="row">'+c.items.map(card).join('')+'</div></div>'+campaign(index)).join('')
 }
 document.querySelectorAll('.rail').forEach(rail=>{
  if(rail.querySelector('button.arrow'))return
  const list=rail.firstElementChild
  for(const [direction,label,offset] of [['prev','Anterior',-1],['next','Próximo',1]]){
   const btn=document.createElement('button')
   btn.className='arrow '+direction
   btn.setAttribute('aria-label',label)
   btn.textContent=offset<0?'‹':'›'
   btn.onclick=()=>list.scrollBy({left:offset*list.clientWidth*.85,behavior:'smooth'})
   rail.append(btn)
  }
 })
}
$('#browse').onclick=()=>$('#menu').showModal()
$('#menu').onclick=e=>{if(e.target.closest('a'))$('#menu').close()}
const registration = $('#registration')
const form = $('#profile-form')
function validProfile(p) {
 return p && ['name','address','phone'].every(key=>typeof p[key]==='string' && p[key].trim()) &&
  /^[0-9()+ .-]+$/.test(p.phone) && /^(?:55)?[0-9]{10,11}$/.test(p.phone.replace(/\D/g,''))
}
function editProfile(product=null) {
 pendingProduct=product
 for(const field of ['name','address','phone']) form.elements[field].value=profile?.[field] || ''
 registration.showModal()
}
function addProduct(name) {
 if(!validProfile(profile)){editProfile(name);return}
 basket[name]=(Number(basket[name])||0)+1
 updateCart()
}
form.onsubmit=event=>{
 event.preventDefault()
 const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
 if(!validProfile(data)){
  const field=!data.name?'name':!data.address?'address':'phone'
  const input=form.elements[field]
  input.setCustomValidity(field==='phone'?'Informe o telefone com DDD.':'Preencha este campo.')
  input.reportValidity();input.setCustomValidity('');return
 }
 profile=data
 localStorage.setItem('motta-profile',JSON.stringify(data))
 const name=pendingProduct
 pendingProduct=null
 registration.close()
 if(name)addProduct(name)
 else updateCart()
}
$('#account').onclick=()=>editProfile()
function cartItems() {
 return products.filter(p=>Number.isSafeInteger(basket[p.name]) && basket[p.name]>0).map(p=>{
  const quantity=basket[p.name], cents=Math.round(money(p.price)*100)
  return {name:p.name,quantity,cents,subtotal:cents*quantity}
 })
}
function updateCart(){
 const items=cartItems(), total=items.reduce((sum,i)=>sum+i.subtotal,0)
 const count=items.reduce((sum,i)=>sum+i.quantity,0)
 $('#cart').textContent='Carrinho ('+count+') · '+format(total/100)
 $('#account').textContent=validProfile(profile)?profile.name.split(/\s+/)[0]:'Meu cadastro'
 $('#lines').innerHTML=items.length?items.map(i=>`<div class="basket-line"><b>${esc(i.name)}</b><small>${format(i.cents/100)} por unidade de venda</small><div><button data-remove="${esc(i.name)}" aria-label="Diminuir quantidade">−</button> ${i.quantity} <button data-more="${esc(i.name)}" aria-label="Aumentar quantidade">+</button><strong>${format(i.subtotal/100)}</strong></div></div>`).join('')+
  '<p><b>Total dos produtos</b><strong>'+format(total/100)+'</strong></p><form id="checkout"><small>Escolha Pix ou cartão de crédito no pagamento. O comprovante será liberado após a aprovação.</small><button class="action">Ir para pagamento</button><p role="status"></p></form>':'Seu carrinho está vazio.'
 localStorage.setItem('motta-cart',JSON.stringify(basket))
}
async function verifyPayment(ref) {
 const panel=$('#receipt')
 panel.hidden=false
 const status=panel.querySelector('p')
 status.textContent='Consultando pagamento…'
 try {
  const response=await fetch('/api/checkout?ref='+encodeURIComponent(ref))
  const data=await response.json()
  if(!response.ok)throw Error(data.error||'Tente novamente.')
  if(data.status!=='approved'){
   status.textContent=data.status==='rejected'?'Pagamento recusado. Seu carrinho está salvo.':'Pagamento ainda sem confirmação.'
   return
  }
  const items=Array.isArray(data.items)?data.items:[]
  const details=items.map(i=>i.quantity+' × '+i.name)
  const customer=data.delivery||{}
  const text=['Pedido pago #'+data.id,...details,'Total pago: '+format(data.total),'Pagamento: '+data.method,'Data: '+new Date(data.date).toLocaleString('pt-BR'),customer.name,customer.address,customer.phone].join('\n')
  panel.innerHTML='<h2>Comprovante de pagamento</h2><pre>'+esc(text)+'</pre><button onclick="window.print()">Imprimir comprovante</button> <a target="_blank" rel="noopener" href="https://wa.me/5551998486869?text='+encodeURIComponent(text)+'">Enviar pedido pago à loja</a>'
  if(localStorage.getItem('motta-checkout-ref')===ref){
   if(JSON.stringify(basket)===localStorage.getItem('motta-checkout-basket')){basket={};updateCart()}
   localStorage.removeItem('motta-checkout-ref')
  }
 }catch(error){status.textContent=error.message}
}
const returnRef=new URLSearchParams(location.search).get('compra')||localStorage.getItem('motta-checkout-ref')
if(returnRef){
 $('#receipt button').onclick=()=>verifyPayment(returnRef)
 verifyPayment(returnRef)
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='checkout')return
 e.preventDefault()
 if(!validProfile(profile)){editProfile();return}
 const button=e.target.querySelector('button'), status=e.target.querySelector('[role=status]')
 button.disabled=true
 try{
  const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,items:cartItems().map(({name,quantity})=>({name,quantity}))})})
  const data=await response.json()
  if(!response.ok)throw Error(data.error||'Pagamento indisponível.')
  localStorage.setItem('motta-checkout-ref',data.ref)
  localStorage.setItem('motta-checkout-basket',JSON.stringify(basket))
  location.assign(data.url)
 }catch(error){status.textContent=error.message;button.disabled=false}
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(b?.hasAttribute('data-add'))addProduct(products[Number(b.dataset.add)].name)
 if(b?.hasAttribute('data-more'))addProduct(b.dataset.more)
 if(b?.hasAttribute('data-remove')){if(--basket[b.dataset.remove]<=0)delete basket[b.dataset.remove];updateCart()}
 if(e.target.closest('a[href^="#"]')){$('#search').value='';setTimeout(render)}
})
$('#cart').onclick=()=>$('#order').showModal()
$('#search').oninput=render
window.onhashchange=render
fetch('catalog.json').then(r=>r.json()).then(data=>{
 categories=data.filter(c=>!['Bebê e Infantil','Floricultura'].includes(c.name));products=[...new Map(categories.flatMap(c=>c.items).map(p=>[p.name,p])).values()]
 $('nav').innerHTML=categories.map(c=>categoryLink(c)).join('')
 $('.cats').innerHTML=categories.map(c=>categoryLink(c,true)).join('')
 $('#menu div').innerHTML=categories.map(c=>categoryLink(c)).join('')
 render();updateCart()
}).catch(()=>$('#shelves').textContent='Não foi possível carregar os produtos. Atualize a página.')
