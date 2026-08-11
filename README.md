# 🛍️ ShopSphere — AI-Powered E-Commerce Platform

A modern, full-stack e-commerce platform built to provide a complete online shopping experience with advanced product discovery, AI-assisted recommendations, customer reviews, secure authentication, order management and an administrative dashboard.

## 🌐 Live Demo

> Coming soon

## 📂 GitHub Repository

https://github.com/sujatha-gouda/CodeAlpha_ShopSphere

---

## ✨ Features

### 🛒 Shopping Experience

- Product browsing
- Advanced search
- Category filtering
- Price filtering
- Rating filtering
- Product sorting
- Product details
- Shopping cart
- Wishlist
- Recently viewed products
- Related products
- Smart product recommendations

### 🤖 AI-Powered Shopping

- AI shopping assistant
- Natural-language product discovery
- Personalized product recommendations
- Smart product suggestions
- Conversational shopping experience

### ⭐ Customer Reviews

- Star ratings
- Customer comments
- Customer photo reviews
- Verified-purchase support
- Helpful review interactions
- Product questions and answers

### 👤 Authentication

- User registration
- Secure login
- Session-based authentication
- Protected customer routes
- Admin authentication

### 💳 Checkout & Payments

- Shopping cart checkout
- Cash on Delivery
- Razorpay payment architecture
- Server-side payment verification
- Coupon support
- Gift-card support
- Order creation and validation

### 📦 Order Management

- Order history
- Order details
- Order status
- Order tracking
- Order cancellation
- Inventory updates
- Payment status

### 👨‍💼 Admin Dashboard

- Product management
- Inventory management
- Order management
- Customer management
- Reviews and Q&A management
- Promotions
- Dashboard analytics

### 🔐 Security & Reliability

- Password hashing
- Protected routes
- Session security
- Environment-variable configuration
- Input validation
- Server-side order validation
- Centralized error handling
- Payment verification
- SQLite database protection

---

## 🛠️ Tech Stack

### Frontend

- HTML5
- CSS3
- JavaScript
- Responsive design

### Backend

- Node.js
- Express.js

### Database

- SQLite
- better-sqlite3

### Authentication

- Express Session
- bcrypt

### Payments

- Razorpay integration architecture

### Development

- Git
- GitHub
- npm

---

## 🏗️ Project Architecture

```text
                    ┌──────────────────────┐
                    │      Customer        │
                    │   Web Browser        │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │      Frontend        │
                    │ HTML / CSS / JS      │
                    └──────────┬───────────┘
                               │
                         REST API Requests
                               │
                               ▼
                    ┌──────────────────────┐
                    │   Node.js + Express  │
                    │      Backend         │
                    └──────────┬───────────┘
                               │
              ┌────────────────┼────────────────┐
              │                │                │
              ▼                ▼                ▼
        Authentication     Product APIs     Order APIs
              │                │                │
              └────────────────┼────────────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │       SQLite         │
                    │      Database        │
                    └──────────────────────┘
                               │
                    ┌──────────┴───────────┐
                    │                      │
                    ▼                      ▼
             AI Recommendations       Payments
                                      Razorpay


## 🏗️ Project Structure

The application follows a modular Express architecture, separating API routes, business logic, database operations, authentication middleware, frontend assets, and tests.

ecommerce-app/
├── config/          # Environment/configuration
├── db/              # Database setup, seed and admin utilities
├── middleware/      # Authentication middleware
├── public/          # Frontend HTML, CSS and JavaScript
├── routes/          # Backend API routes
├── services/        # Business logic
├── tests/            # API tests
├── utils/            # Validation/helpers
├── app.js            # Express application setup
├── server.js         # Server entry point
├── package.json      # Dependencies and scripts
└── README.md