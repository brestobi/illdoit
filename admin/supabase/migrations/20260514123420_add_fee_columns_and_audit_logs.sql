-- Add missing fee columns to orders and transactions
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS fee NUMERIC DEFAULT 0;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS fee NUMERIC DEFAULT 0;

-- Ensure admin_audit_logs table exists (from README)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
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

-- Enable RLS on admin_audit_logs if not already enabled
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policy if it exists to avoid errors, then recreate
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'admin_audit_logs' 
        AND policyname = 'Admin manage audit logs'
    ) THEN
        CREATE POLICY "Admin manage audit logs" ON public.admin_audit_logs
        FOR ALL USING (
            (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
            OR 
            EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
        );
    END IF;
END
$$;
