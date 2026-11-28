const $ = selector => document.querySelector(selector)
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money = value => Number(value.replace(/[^0-9,]/g,'').replace(',','.'))
const format = value => value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
let categories = [], products = []
let basket = JSON.parse(localStorage.getItem('motta-cart') || '{}')
function categoryLink(c,image=false){
 return '<a href="#'+encodeURIComponent(c.name)+'">'+(image?'<img loading="lazy" alt="" src="'+esc(c.img)+'">':'')+esc(c.name)+'</a>'
}
function card(p){
 const discount=p.old&&Math.round(100*(1-money(p.price)/money(p.old)))
 return '<article class="card">'+(discount>0?'<span class="badge">'+discount+'% OFF</span>':'')+'<img loading="lazy" alt="" src="'+esc(p.img)+'"><b>'+esc(p.name)+'</b>'+(p.old?'<del>'+esc(p.old)+'</del>':'')+'<strong>'+esc(p.price)+'</strong><small>'+esc(p.unit)+'</small><button data-add="'+products.indexOf(p)+'">Adicionar</button></article>'
}
function render(){
 const term=normalize($('#search').value.trim()), selected=categories.find(c=>c.name===decodeURIComponent(location.hash.slice(1)))
 $('.hero').hidden=Boolean(term||selected)
 $('.hero').style.display=term||selected?'none':'block'
 if(term||selected){
 const items=term?products.filter(p=>normalize(p.name).includes(term)):selected.items
 $('#shelves').innerHTML='<h2>'+esc(term?'Resultados da busca':selected.name)+'</h2>'+(items.length?'<div class="grid">'+items.map(card).join('')+'</div>':'Nenhum produto encontrado.')
 }else{
 $('#shelves').innerHTML=['Ofertas','Hortifrúti','Novidades','Mercearia','Açougue','Vinho e Espumante'].map(name=>categories.find(c=>c.name===name)).filter(Boolean).map(c=>'<div class="title"><h2>'+esc(c.name)+'</h2><a href="#'+encodeURIComponent(c.name)+'">Ver todos</a></div><div class="row">'+c.items.map(card).join('')+'</div>').join('')
 }
}
function updateCart(){
 const entries=Object.entries(basket).filter(([name,n])=>n>0&&products.some(p=>p.name===name))
 const order=entries.map(([name,n])=>n+' × '+name).join('\n')
 $('#cart').textContent='Carrinho ('+entries.reduce((sum,e)=>sum+e[1],0)+')'
 $('#lines').innerHTML=entries.length?entries.map(([name,n])=>'<p><span>'+n+' × '+esc(name)+'</span><button data-remove="'+esc(name)+'" aria-label="Remover uma unidade">−</button></p>').join('')+'<a class="action" href="https://wa.me/5551998486869?text='+encodeURIComponent('Olá! Gostaria de confirmar disponibilidade, valores e entrega para este pedido:\n'+order)+'">Consultar pedido no WhatsApp</a>':'Seu carrinho está vazio.'
 localStorage.setItem('motta-cart',JSON.stringify(basket))
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(b?.hasAttribute('data-add')){const name=products[Number(b.dataset.add)].name;basket[name]=(basket[name]||0)+1;updateCart();b.textContent='Adicionado ✓';setTimeout(()=>b.textContent='Adicionar',1000)}
 if(b?.hasAttribute('data-remove')){if(--basket[b.dataset.remove]<=0)delete basket[b.dataset.remove];updateCart()}
 if(e.target.closest('a[href^="#"]')){$('#search').value='';setTimeout(render)}
})
$('#cart').onclick=()=>$('dialog').showModal()
$('#search').oninput=render
window.onhashchange=render
fetch('catalog.json').then(r=>r.json()).then(data=>{
 categories=data;products=[...new Map(data.flatMap(c=>c.items).map(p=>[p.name,p])).values()]
 $('nav').innerHTML=categories.map(c=>categoryLink(c)).join('')
 $('.cats').innerHTML=categories.map(c=>categoryLink(c,true)).join('')
 render();updateCart()
}).catch(()=>$('#shelves').textContent='Não foi possível carregar os produtos. Atualize a página.')
