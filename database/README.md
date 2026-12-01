# Database

Apply migrations in numeric order to the Supabase PostgreSQL database. Migrations `001`–`009` created the original profiles, tasks, helper flow, and Razorpay test payment tables.

Migration `010` adds custom accounts, pending signups, and session tables. It removes the profile foreign key to `auth.users`, disables the old Supabase Auth trigger and RPC write paths, and leaves historical profiles and tasks intact. New custom accounts use new IDs and do not inherit historical task ownership.
