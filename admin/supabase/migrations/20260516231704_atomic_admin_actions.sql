-- RPC to approve withdrawal atomically
CREATE OR REPLACE FUNCTION approve_withdrawal_v1(
  p_withdrawal_id UUID,
  p_admin_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_amount NUMERIC;
BEGIN
  -- 1. Check if withdrawal exists and is pending
  SELECT user_id, amount INTO v_user_id, v_amount
  FROM withdrawal_requests
  WHERE id = p_withdrawal_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal request not found or not pending';
  END IF;

  -- 2. Mark withdrawal as processed
  UPDATE withdrawal_requests
  SET status = 'processed', updated_at = NOW()
  WHERE id = p_withdrawal_id;

  -- 3. Create completed withdrawal transaction
  -- This should trigger the user's balance update via existing database triggers if they exist,
  -- or we could manually update it here if they don't.
  -- Based on withdrawalSvc.approve, it expects a transaction record.
  INSERT INTO transactions (
    sender_id,
    receiver_id,
    amount,
    fee,
    type,
    status,
    reference,
    created_at,
    updated_at
  ) VALUES (
    v_user_id,
    v_user_id,
    v_amount,
    0,
    'withdrawal',
    'completed',
    'WD-' || p_withdrawal_id,
    NOW(),
    NOW()
  );

  -- 4. Log the action
  INSERT INTO admin_audit_logs (
    admin_id,
    action,
    target_id,
    metadata
  ) VALUES (
    p_admin_id,
    'withdrawal.approved',
    p_withdrawal_id::TEXT,
    jsonb_build_object('user_id', v_user_id, 'amount', v_amount)
  );
END;
$$;

-- RPC to release funds to seller atomically
CREATE OR REPLACE FUNCTION resolve_dispute_release_v1(
  p_dispute_id UUID,
  p_admin_id UUID,
  p_resolution TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order_id UUID;
  v_buyer_id UUID;
  v_seller_id UUID;
  v_amount NUMERIC;
  v_fee NUMERIC;
BEGIN
  -- 1. Get dispute and order details
  SELECT d.order_id, o.buyer_id, o.seller_id, o.amount, o.fee
  INTO v_order_id, v_buyer_id, v_seller_id, v_amount, v_fee
  FROM disputes d
  JOIN orders o ON d.order_id = o.id
  WHERE d.id = p_dispute_id AND d.status != 'resolved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Dispute not found or already resolved';
  END IF;

  -- 2. Create escrow_release transaction
  INSERT INTO transactions (
    sender_id,
    receiver_id,
    amount,
    fee,
    type,
    status,
    reference,
    created_at,
    updated_at
  ) VALUES (
    v_buyer_id,
    v_seller_id,
    v_amount,
    v_fee,
    'escrow_release',
    'completed',
    'DISPUTE-RELEASE-' || p_dispute_id,
    NOW(),
    NOW()
  );

  -- 3. Update order status
  UPDATE orders SET status = 'completed', updated_at = NOW() WHERE id = v_order_id;

  -- 4. Resolve dispute
  UPDATE disputes
  SET 
    status = 'resolved',
    resolution_summary = p_resolution,
    resolved_at = NOW(),
    updated_at = NOW()
  WHERE id = p_dispute_id;

  -- 5. Log the action
  INSERT INTO admin_audit_logs (
    admin_id,
    action,
    target_id,
    metadata
  ) VALUES (
    p_admin_id,
    'dispute.resolved_release',
    p_dispute_id::TEXT,
    jsonb_build_object('order_id', v_order_id, 'resolution', p_resolution)
  );
END;
$$;

-- RPC to refund buyer atomically
CREATE OR REPLACE FUNCTION resolve_dispute_refund_v1(
  p_dispute_id UUID,
  p_admin_id UUID,
  p_resolution TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order_id UUID;
  v_buyer_id UUID;
  v_seller_id UUID;
  v_amount NUMERIC;
BEGIN
  -- 1. Get dispute and order details
  SELECT d.order_id, o.buyer_id, o.seller_id, o.amount
  INTO v_order_id, v_buyer_id, v_seller_id, v_amount
  FROM disputes d
  JOIN orders o ON d.order_id = o.id
  WHERE d.id = p_dispute_id AND d.status != 'resolved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Dispute not found or already resolved';
  END IF;

  -- 2. Create cancelled escrow transaction (refund)
  INSERT INTO transactions (
    sender_id,
    receiver_id,
    amount,
    fee,
    type,
    status,
    reference,
    created_at,
    updated_at
  ) VALUES (
    v_buyer_id,
    v_seller_id,
    v_amount,
    0,
    'escrow',
    'cancelled',
    'DISPUTE-REFUND-' || p_dispute_id,
    NOW(),
    NOW()
  );

  -- 3. Update order status
  UPDATE orders SET status = 'cancelled', updated_at = NOW() WHERE id = v_order_id;

  -- 4. Resolve dispute
  UPDATE disputes
  SET 
    status = 'resolved',
    resolution_summary = p_resolution,
    resolved_at = NOW(),
    updated_at = NOW()
  WHERE id = p_dispute_id;

  -- 5. Log the action
  INSERT INTO admin_audit_logs (
    admin_id,
    action,
    target_id,
    metadata
  ) VALUES (
    p_admin_id,
    'dispute.resolved_refund',
    p_dispute_id::TEXT,
    jsonb_build_object('order_id', v_order_id, 'resolution', p_resolution)
  );
END;
$$;
