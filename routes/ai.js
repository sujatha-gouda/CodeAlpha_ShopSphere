
const express = require('express');
const db = require('../db/database');
const router = express.Router();

function parseBudget(text) {
  const m = String(text).match(/(?:under|below|less than|within|budget(?:\s+of)?)\s*(?:₹|rs\.?|inr|\$)?\s*([0-9,]+)/i);
  return m ? Number(m[1].replace(/,/g,'')) : null;
}

router.post('/recommend', (req,res) => {
  const message=String(req.body.message||'').trim().toLowerCase();
  if (!message) return res.status(400).json({error:'Tell me what you are shopping for.'});

  const budget=parseBudget(message);
  const categoryMap=[
    ['electronics',['phone','laptop','headphone','earbud','keyboard','mouse','camera','watch','electronic']],
    ['Apparel',['shirt','dress','jeans','fashion','clothing','top','hoodie','jacket']],
    ['Home',['home','lamp','chair','kitchen','decor','furniture']],
    ['Fitness',['gym','fitness','workout','yoga','dumbbell','running']],
    ['Stationery',['book','pen','notebook','stationery','study']]
  ];
  let category=null;
  for (const [cat,words] of categoryMap) if(words.some(w=>message.includes(w))) { category=cat; break; }

  let products=db.prepare(`
    SELECT p.*, COALESCE(AVG(r.rating),0) rating
    FROM products p LEFT JOIN reviews r ON r.product_id=p.id
    WHERE p.stock>0 GROUP BY p.id
  `).all();

  if(category) products=products.filter(p=>String(p.category).toLowerCase()===category.toLowerCase());
  if(budget) products=products.filter(p=>p.price<=budget);
  const expensive=message.includes('cheap')||message.includes('budget')||message.includes('affordable');
  products.sort((a,b)=>expensive ? a.price-b.price : (b.rating-a.rating)||(b.id-a.id));
  products=products.slice(0,4);

  let reply=category ? `I found some ${category.toLowerCase()} picks` : 'Here are some strong matches';
  if(budget) reply += ` within your budget`;
  if(!products.length) reply='I could not find an exact match. Try a higher budget or another category.';
  else reply += '. I prioritized availability and ratings.';

  res.json({reply, products, intent:{category,budget}});
});

router.get('/picks', (req,res) => {
  const products=db.prepare(`
    SELECT p.*, COALESCE(AVG(r.rating),0) rating
    FROM products p LEFT JOIN reviews r ON r.product_id=p.id
    WHERE p.stock>0 GROUP BY p.id ORDER BY rating DESC, p.id DESC LIMIT 4
  `).all();
  res.json(products);
});
module.exports=router;
