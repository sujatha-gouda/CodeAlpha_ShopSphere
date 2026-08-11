require('./config/env');
const express = require('express');
const session = require('express-session');
const path = require('path');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const reviewRoutes = require('./routes/reviews');
const wishlistRoutes = require('./routes/wishlist');
const aiRoutes = require('./routes/ai');
const featureRoutes = require('./routes/features');
const paymentRoutes = require('./routes/payment');
const app = express();
app.disable('x-powered-by');
app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');next();});
app.use(express.json({ limit: '25mb' }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000*60*60*24, httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
}));
app.get('/api/health',(req,res)=>res.json({ok:true,service:'ShopSphere',time:new Date().toISOString()}));
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/features', featureRoutes);
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', (req,res)=>res.status(404).json({error:'API endpoint not found.'}));
app.use((err,req,res,next)=>{console.error('SERVER_ERROR:',err.stack||err);res.status(500).json({error:'Something went wrong on the server.'});});
module.exports = app;
