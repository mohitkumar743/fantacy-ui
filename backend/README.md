# Backend

The Express API uses custom PostgreSQL accounts, scrypt password hashes, and HttpOnly session cookies. Signup is a two-step flow: `POST /api/auth/signup/start` stores a pending request, then `POST /api/auth/signup/verify` accepts the demo OTP `123456`, creates the account, and signs in. The fixed OTP is for UI testing only: no email is sent and email ownership is not proven. `POST /api/auth/login`, `GET /api/auth/me`, and `POST /api/auth/logout` manage sessions. Password reset is unavailable until a real email delivery flow is added.

Task posting creates a ₹100 Razorpay order, verifies the Checkout signature and captured payment on the server, then publishes the task in one database transaction. Test mode charges no real money. The API also exposes `/api/health`, `/api/payment-config`, `/api/me`, `/api/me/country`, `/api/helper-profile`, `/api/tasks/recent`, `/api/tasks/mine`, and `POST /api/tasks/:id/accept`. Helper identity numbers are demo inputs; only their last four characters are stored.

Set `DATABASE_URL`, `GROQ_API_KEY`, `RAZORPAY_MODE=test`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET` in `backend/.env`. Run the SQL migrations through `010`, then `npm install` and `npm run dev`. The `.env` file is ignored by Git.

For live payments, use live Razorpay keys and `DATABASE_SSL_CA` from Supabase Database Settings. Add a verified Razorpay webhook and payment recovery before accepting real payments. Replace the fixed OTP with an email delivery provider before public signup.
