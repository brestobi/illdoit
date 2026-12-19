# I'll Do It — Admin Console v2

Production admin dashboard built directly against the real app database schema.

## Quick Start

```bash
unzip ill-do-it-admin.zip
cd ill-do-it-admin
cp .env.example .env        # fill in Supabase URL + anon key
npm install
npm run dev
```

---

## .env Setup

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Both values are in your Supabase project → **Settings → API**.

---

## Deploy to Vercel

### 1. Simple Deployment
Push this project to a GitHub/GitLab/Bitbucket repository and connect it to Vercel.

### 2. Environment Variables
In the Vercel project settings, add the following environment variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### 3. Build Settings
Vercel should automatically detect the Vite configuration:
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

---

## Required SQL (run once in Supabase SQL Editor)

### 1. Create admin audit log table

```sql
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast queries
CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx
  ON admin_audit_logs(created_at DESC);
```

### 2. Grant your user admin access

```sql
-- Step 1: find your auth user ID
SELECT id, email FROM auth.users WHERE email = 'your@email.com';

-- Step 2: make sure a users row exists
INSERT INTO users (id, display_name, user_type, verification_status)
SELECT id, email, 'client', 'unverified'
FROM auth.users
WHERE email = 'your@email.com'
ON CONFLICT (id) DO NOTHING;

-- Step 3: set admin flag in user_metadata (this is what the dashboard checks)
UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data || '{"is_admin": true}'
WHERE email = 'your@email.com';
```

### 3. RLS Policies — allow admin to read all tables

Run for each table you need admin access to:

```sql
-- Users table
CREATE POLICY "Admin manage all users" ON users
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Withdrawal requests
CREATE POLICY "Admin read withdrawals" ON withdrawal_requests
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Disputes
CREATE POLICY "Admin read disputes" ON disputes
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Orders
CREATE POLICY "Admin read orders" ON orders
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Jobs
CREATE POLICY "Admin manage jobs" ON jobs
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Services
CREATE POLICY "Admin manage services" ON services
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Transactions
CREATE POLICY "Admin read transactions" ON transactions
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );

-- Audit logs
CREATE POLICY "Admin manage audit logs" ON admin_audit_logs
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
  );
```

---

## Pages

| Route | Description |
|---|---|
| `/` | Dashboard with live stats from real DB |
| `/verification` | KYC queue — view selfie/ID docs, approve/reject/resubmit |
| `/withdrawals` | Process payouts — mark paid, reject with reason |
| `/disputes` | Resolve conflicts — release funds or refund |
| `/orders` | All platform orders with buyer/seller info |
| `/users` | Full user management with filters |
| `/jobs` | Job listings — hide or delete |
| `/services` | Service listings — hide or delete |
| `/audit` | Full admin action history |

---

## How Admin Auth Works

The dashboard checks `user_metadata.is_admin === true` on the Supabase session JWT. This is set via the SQL above and is verified server-side on every request via RLS policies.

If login shows "Access Denied", make sure you ran the `UPDATE auth.users` SQL above.

---

## Verification Documents

Documents are stored as full public URLs in `users.verification_metadata`:
- `selfie_url` — liveness selfie
- `id_front_url` — front of ID / passport
- `id_back_url` — back of smart card (optional)

These display inline in the verification drawer. Click to open full size.
