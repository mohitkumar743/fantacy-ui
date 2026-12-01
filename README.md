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
