
# FixMate Server
### Backend API for FixMate

Live API: https://fixmate-server-21od.onrender.com

## About

FixMate Server is the backend API for the FixMate repair service platform. It handles authentication verification, services, bookings, payments, and administrative operations.

## Key Features

- REST API built with Express.js.
- MongoDB database integration.
- JWT authentication and role-based authorization.
- Customer, Technician, and Admin access control.
- Service creation and approval management.
- Repair booking and status management.
- Stripe Checkout payment integration.
- Stripe webhook payment verification.
- Duplicate payment prevention.
- Protected API routes.

## Technology Stack

- Node.js
- Express.js
- MongoDB
- Better Auth JWT
- Jose
- Stripe
- JSON Web Tokens
- CORS
- dotenv

## Installation and Setup

1. Clone the backend repository.

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root and configure the required environment variables.

4. Start the development server:

   ```bash
   npm run dev
   ```

The backend runs on port 5000 by default.

## API Base URL

https://fixmate-server-21od.onrender.com


