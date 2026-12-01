# Fantasy marketplace

The repository is split into three folders:

- `frontend/` - the current React, Vite, and Tailwind UI.
- `backend/` - account, helper, and task API.
- `database/` - SQL migrations for profiles, tasks, and access policies.

Email/password login now uses custom PostgreSQL accounts and HttpOnly sessions. Creating an account asks for demo OTP `123456` after the signup form; no email is sent, so this does not yet prove email ownership. Task posting generates details with Groq, then opens Razorpay Checkout for the ₹100 posting fee. The backend verifies the payment before publishing the task. Helpers can add a demo Aadhaar or business certificate number and accept an open task. Only the last four characters of the identity number are stored; real identity verification and Google login remain future work.

## Run the UI

From the repository root:

```sh
npm --prefix frontend install
npm --prefix backend install
npm run dev
```

In a second terminal, run `npm run dev:backend`. The frontend runs at `http://localhost:5173` and proxies `/api` requests to the backend on port `3001`.

Set `DATABASE_URL`, `GROQ_API_KEY`, and Razorpay test values in `backend/.env` using `backend/.env.example`. The frontend needs no auth keys. The real `.env` files are ignored by Git. Apply migrations through `010` in order. Old Supabase Auth profiles and tasks remain in the database, but newly registered custom accounts start fresh.

## Public test deployment on Render (Free)

`render.yaml` runs the React build and Express API in one free Node web service. The site and API share an `onrender.com` origin, so frontend `/api` calls and session cookies need no CORS or separate backend URL.

1. In Supabase **Connect**, copy the **Session pooler** PostgreSQL URL on port `5432`. The direct database URL is IPv6-only on Supabase Free and will not connect from Render. Keep the password out of Git and chat.
2. Push the tested repository to GitHub. In Render, create a **Blueprint** from the repository so it reads `render.yaml`; select the `free` plan.
3. Render prompts for `DATABASE_URL`, `GROQ_API_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`. Paste the Session pooler URL with its password as `DATABASE_URL` and test-mode API keys in the Render dashboard. The URL's pooler username is different from the direct-connection username; copy the full URL from Supabase.
4. After deploy, open the `onrender.com` URL. Check `/api/health`, `/login`, signup with demo OTP `123456`, helper onboarding, task creation, and a Razorpay test payment. Free web services sleep after inactivity, so the first request can take longer.

This is a test deployment only. Demo OTP does not verify email ownership, helper identity is not verified, and Razorpay is in test mode. Use test data, and rotate any API keys previously shared in chat before opening the URL to others.
