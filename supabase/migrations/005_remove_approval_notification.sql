-- ====================================================================
-- GHALE VAJEGAN - MIGRATION 005: REMOVE APPROVAL NOTIFICATION
-- Version: v4.5
-- Completely removes student approval in-app notifications
-- ====================================================================

CREATE OR REPLACE FUNCTION teacher_review_student(
  p_admin_pass TEXT,
  p_student_phone TEXT,
  p_action TEXT, -- 'approved' or 'rejected'
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_student gv_students%ROWTYPE;
  v_updated gv_students%ROWTYPE;
BEGIN
  -- 1. Verify Teacher Admin Password
  IF p_admin_pass IS DISTINCT FROM '431380' THEN
    RAISE EXCEPTION 'دسترسی غیرمجاز: رمز عبور دبیر اشتباه است.';
  END IF;

  -- 2. Validate Action
  IF p_action NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'عملیات نامعتبر است. وضعیت باید approved یا rejected باشد.';
  END IF;

  -- 3. If rejecting, reason is mandatory
  IF p_action = 'rejected' AND (p_reason IS NULL OR trim(p_reason) = '') THEN
    RAISE EXCEPTION 'ذکر دلیل رد درخواست الزامی است.';
  END IF;

  -- 4. Check if student exists
  SELECT * INTO v_student
  FROM gv_students
  WHERE code = p_student_phone;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'دانش‌آموزی با این شماره تلفن یافت نشد.';
  END IF;

  -- 5. Check current status
  IF v_student.account_status != 'pending' THEN
    RAISE EXCEPTION 'تنها حساب‌های با وضعیت در انتظار تأیید قابل بررسی هستند.';
  END IF;

  -- 6. Perform status update
  UPDATE gv_students
  SET
    account_status = p_action,
    rejection_reason = CASE WHEN p_action = 'rejected' THEN trim(p_reason) ELSE NULL END,
    reviewed_at = now()
  WHERE code = p_student_phone
  RETURNING * INTO v_updated;

  -- 7. Create in-app notification for the student (only for rejected)
  IF p_action = 'rejected' THEN
    INSERT INTO gv_notifications (
      recipient_type,
      student_phone,
      title,
      message
    ) VALUES (
      'student',
      p_student_phone,
      'رد درخواست ثبت‌نام',
      'درخواست ثبت‌نام شما مورد تأیید قرار نگرفت. دلیل دبیر: ' || trim(p_reason)
    );
  END IF;

  -- Clean up legacy approval notifications
  DELETE FROM gv_notifications
  WHERE student_phone = p_student_phone AND title = 'تأیید حساب کاربری';

  RETURN jsonb_build_object(
    'success', true,
    'code', v_updated.code,
    'name', v_updated.name,
    'account_status', v_updated.account_status,
    'rejection_reason', v_updated.rejection_reason,
    'reviewed_at', v_updated.reviewed_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION teacher_review_student(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;

-- Clean up any existing approval notifications in database
DELETE FROM gv_notifications WHERE title = 'تأیید حساب کاربری';
