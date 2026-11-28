const { randomUUID } = require('node:crypto')
const catalog = require('../catalog.json')
const prices = new Map(catalog.flatMap(c => c.items).map(p => [
  p.name, Number(p.price.replace(/[^\d,]/g, '').replace(',', '.'))
]))
const origin = 'https://motta-e-lima.vercel.app'
module.exports = async function checkout(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (!['GET','POST'].includes(req.method)) return res.status(405).end()
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN
  if (!token) return res.status(503).json({error:'Pagamento online em ativação. Seu carrinho está salvo.'})
  const headers = {Authorization:'Bearer '+token,'Content-Type':'application/json'}
  try {
    if (req.method === 'GET') {
      const ref = req.query.ref
      if (typeof ref !== 'string' || !/^[a-f0-9-]{36}$/.test(ref)) return res.status(400).end()
      const reply = await fetch('https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&external_reference='+ref,{headers})
      if (!reply.ok) throw Error()
      const {results} = await reply.json()
      const paid = results.find(p => p.external_reference===ref && p.status==='approved' && p.currency_id==='BRL' && p.live_mode===true && !p.transaction_amount_refunded && p.metadata?.store==='motta-lima' && Number(p.metadata.total_cents)===Math.round(p.transaction_amount*100))
      if (!paid) return res.json({status:results[0]?.status==='rejected'?'rejected':'pending'})
      return res.json({status:'approved',id:String(paid.id),date:paid.date_approved,total:paid.transaction_amount,method:paid.payment_method_id,delivery:paid.metadata.delivery,items:paid.metadata.order_items})
    }
    const {items,profile} = req.body || {}
    if (!Array.isArray(items) || !items.length || items.length>100 || !profile || !['name','phone','address'].every(k=>typeof profile[k]==='string' && profile[k].trim() && profile[k].length<=400)) return res.status(400).json({error:'Confira seu cadastro e carrinho.'})
    if (!items.every(i=>i && prices.has(i.name) && Number.isSafeInteger(i.quantity) && i.quantity>=1 && i.quantity<=999)) return res.status(400).json({error:'Confira as quantidades do pedido.'})
    const lines=items.map(i=>({title:i.name,quantity:i.quantity,unit_price:prices.get(i.name),currency_id:'BRL'}))
    const total=lines.reduce((s,i)=>s+Math.round(i.unit_price*100)*i.quantity,0)
    const ref=randomUUID()
    const back=origin+'/?compra='+ref
    const reply=await fetch('https://api.mercadopago.com/checkout/preferences',{method:'POST',headers,body:JSON.stringify({
      external_reference:ref,items:lines,metadata:{store:'motta-lima',total_cents:total,delivery:{name:profile.name,address:profile.address,phone:profile.phone},order_items:lines.map(i=>({name:i.title,quantity:i.quantity}))},
      back_urls:{success:back,pending:back,failure:back},auto_return:'approved',
      payment_methods:{excluded_payment_types:[{id:'ticket'},{id:'debit_card'},{id:'prepaid_card'},{id:'atm'}]}
    })})
    if(!reply.ok) throw Error()
    const preference=await reply.json()
    return res.json({ref,url:preference.init_point})
  } catch {
    return res.status(502).json({error:'Não foi possível consultar o pagamento. Tente novamente.'})
  }
}
