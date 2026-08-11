# ShopSphere — Apple Premium V4

A polished full-stack e-commerce project built with Express, SQLite, vanilla HTML/CSS/JS and optional Razorpay test payments.

## Highlights
- Apple-inspired responsive storefront
- Global product search, filters and sorting
- Product detail pages with matching product photography
- Wishlist, recently viewed and recommendations
- AI-style local shopping assistant
- Customer reviews, photo reviews and product Q&A
- Cart, coupons, gift cards and saved addresses
- Cash on Delivery checkout
- Optional Razorpay Standard Checkout in TEST mode
- Server-side payment signature verification
- Order history, tracking and cancellation
- Admin analytics and catalog management
- Session hardening, API health check and safer HTTP headers
- Compare feature removed

## Run locally
```powershell
npm install
npm run seed
npm start
```
Open http://localhost:3000

## Optional Razorpay TEST payments
Razorpay is optional. Cash on Delivery works without it.

1. Create/login to a Razorpay account and use TEST mode.
2. Generate TEST API keys.
3. Put them in `.env`:

```env
RAZORPAY_KEY_ID=rzp_test_your_key
RAZORPAY_KEY_SECRET=your_test_secret
```

4. Restart the server.
5. Checkout with UPI/card/netbanking/wallet. The browser opens Razorpay Standard Checkout.

The server creates the gateway order, receives the payment response, and verifies the Razorpay signature before creating the ShopSphere order. Do not expose `RAZORPAY_KEY_SECRET` in frontend code or commit `.env`.

## Important production notes
- Use HTTPS and a strong random `SESSION_SECRET`.
- Keep Razorpay keys in hosting environment variables/secrets.
- Use PostgreSQL/MySQL instead of SQLite for a high-traffic deployment.
- Store customer-uploaded review images outside the web root or in managed object storage and validate file type/size.
- Configure Razorpay webhooks before accepting live payments.
- Run end-to-end tests before deploying.
