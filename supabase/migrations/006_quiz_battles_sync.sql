-- ====================================================================
-- GHALE VAJEGAN - MIGRATION 006: CROSS-DEVICE 2-PLAYER DUEL SYNC
-- Architecture: Dedicated quiz_battles table + RLS + SECURITY DEFINER RPCs
-- Note: Matches custom phone-code + pin_hash auth (no Supabase Auth JWT)
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.quiz_battles (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  grade TEXT NOT NULL DEFAULT '10',
  question_count INT NOT NULL DEFAULT 10,
  seed BIGINT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  player1_code TEXT NOT NULL,
  player2_code TEXT,
  player1 JSONB NOT NULL,
  player2 JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_bot BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  winner TEXT,
  xp_awarded BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days')
);

CREATE INDEX IF NOT EXISTS idx_quiz_battles_code ON public.quiz_battles (code);
CREATE INDEX IF NOT EXISTS idx_quiz_battles_p1 ON public.quiz_battles (player1_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_battles_p2 ON public.quiz_battles (player2_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_battles_expires_at ON public.quiz_battles (expires_at);

-- Lock down direct REST table reads/writes; expose controlled access via SECURITY DEFINER RPCs
ALTER TABLE public.quiz_battles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.quiz_battles FROM anon, authenticated;
DROP POLICY IF EXISTS quiz_battles_select_policy ON public.quiz_battles;
DROP POLICY IF EXISTS quiz_battles_insert_policy ON public.quiz_battles;
DROP POLICY IF EXISTS quiz_battles_update_policy ON public.quiz_battles;
DROP POLICY IF EXISTS quiz_battles_delete_policy ON public.quiz_battles;

-- Convert database row back into canonical client battle JSON shape
CREATE OR REPLACE FUNCTION public.qb_row_to_json(row_rec public.quiz_battles)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', row_rec.id,
    'code', row_rec.code,
    'grade', row_rec.grade,
    'questionCount', row_rec.question_count,
    'seed', row_rec.seed,
    'questions', row_rec.questions,
    'isBot', row_rec.is_bot,
    'status', row_rec.status,
    'winner', row_rec.winner,
    'xpAwarded', row_rec.xp_awarded,
    'createdAt', row_rec.created_at,
    'updatedAt', row_rec.updated_at,
    'expiresAt', row_rec.expires_at,
    'player1', row_rec.player1,
    'player2', row_rec.player2
  );
$$;

-- Purge expired duel rows
CREATE OR REPLACE FUNCTION public.qb_cleanup_expired_battles()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INT := 0;
BEGIN
  DELETE FROM public.quiz_battles
  WHERE expires_at < now();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- Normalize lookup codes (strip optional B prefix, uppercase)
CREATE OR REPLACE FUNCTION public.qb_normalize_code(p_code TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT UPPER(TRIM(COALESCE(p_code, '')));
$$;

-- RPC 1: Create (or idempotently return existing) duel battle
CREATE OR REPLACE FUNCTION public.qb_create_battle(
  p_battle JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id TEXT;
  v_code TEXT;
  v_p1 JSONB;
  v_p2 JSONB;
  v_p1_code TEXT;
  v_p2_code TEXT;
  v_is_bot BOOLEAN;
  v_status TEXT;
  v_res public.quiz_battles%ROWTYPE;
BEGIN
  PERFORM public.qb_cleanup_expired_battles();

  IF p_battle IS NULL THEN
    RAISE EXCEPTION 'اطلاعات دوئل نامعتبر است.';
  END IF;

  v_id := NULLIF(TRIM(p_battle->>'id'), '');
  v_code := public.qb_normalize_code(p_battle->>'code');
  v_p1 := COALESCE(p_battle->'player1', '{}'::jsonb);
  v_p2 := COALESCE(p_battle->'player2', '{}'::jsonb);
  v_p1_code := NULLIF(TRIM(v_p1->>'code'), '');
  v_p2_code := NULLIF(TRIM(v_p2->>'code'), '');
  v_is_bot := COALESCE((p_battle->>'isBot')::boolean, false);
  v_status := CASE WHEN (p_battle->>'status') = 'completed' THEN 'completed' ELSE 'pending' END;

  IF v_id IS NULL OR v_code = '' OR v_p1_code IS NULL THEN
    RAISE EXCEPTION 'شناسه دوئل، کد دوئل و کد سازنده الزامی هستند.';
  END IF;

  INSERT INTO public.quiz_battles (
    id,
    code,
    grade,
    question_count,
    seed,
    questions,
    player1_code,
    player2_code,
    player1,
    player2,
    is_bot,
    status,
    winner,
    xp_awarded,
    created_at,
    updated_at,
    expires_at
  )
  VALUES (
    v_id,
    v_code,
    COALESCE(NULLIF(p_battle->>'grade', ''), '10'),
    GREATEST(1, COALESCE((p_battle->>'questionCount')::int, 10)),
    COALESCE((p_battle->>'seed')::bigint, 1),
    COALESCE(p_battle->'questions', '[]'::jsonb),
    v_p1_code,
    v_p2_code,
    v_p1,
    v_p2,
    v_is_bot,
    v_status,
    NULLIF(p_battle->>'winner', ''),
    COALESCE((p_battle->>'xpAwarded')::boolean, false),
    COALESCE((p_battle->>'createdAt')::timestamptz, now()),
    now(),
    CASE
      WHEN v_status = 'completed' THEN now() + interval '30 days'
      ELSE now() + interval '7 days'
    END
  )
  ON CONFLICT (id) DO NOTHING
  RETURNING * INTO v_res;

  IF NOT FOUND THEN
    SELECT * INTO v_res FROM public.quiz_battles WHERE id = v_id OR code = v_code LIMIT 1;
  END IF;

  RETURN public.qb_row_to_json(v_res);
END;
$$;

-- RPC 2: Lookup non-expired battle by duel code (supports with or without B prefix)
CREATE OR REPLACE FUNCTION public.qb_get_battle_by_code(
  p_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm TEXT;
  v_stripped TEXT;
  v_row public.quiz_battles%ROWTYPE;
BEGIN
  v_norm := public.qb_normalize_code(p_code);
  IF v_norm = '' THEN
    RETURN NULL;
  END IF;
  v_stripped := regexp_replace(v_norm, '^B', '');

  SELECT *
  INTO v_row
  FROM public.quiz_battles
  WHERE expires_at > now()
    AND (
      code = v_norm
      OR regexp_replace(code, '^B', '') = v_stripped
    )
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN public.qb_row_to_json(v_row);
END;
$$;

-- RPC 3: Join an existing non-expired open battle by code
CREATE OR REPLACE FUNCTION public.qb_join_battle(
  p_code TEXT,
  p_player2 JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm TEXT;
  v_stripped TEXT;
  v_joiner_code TEXT;
  v_row public.quiz_battles%ROWTYPE;
  v_next_p2 JSONB;
BEGIN
  PERFORM public.qb_cleanup_expired_battles();

  v_norm := public.qb_normalize_code(p_code);
  v_stripped := regexp_replace(v_norm, '^B', '');
  v_joiner_code := NULLIF(TRIM(COALESCE(p_player2->>'code', '')), '');

  IF v_norm = '' OR v_joiner_code IS NULL THEN
    RAISE EXCEPTION 'کد دوئل یا شناسه بازیکن نامعتبر است.';
  END IF;

  SELECT *
  INTO v_row
  FROM public.quiz_battles
  WHERE expires_at > now()
    AND (code = v_norm OR regexp_replace(code, '^B', '') = v_stripped)
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'دوئلی با این کد یافت نشد یا منقضی شده است.';
  END IF;

  -- Creator or already-joined participant can resume seamlessly
  IF v_row.player1_code = v_joiner_code OR v_row.player2_code = v_joiner_code THEN
    RETURN public.qb_row_to_json(v_row);
  END IF;

  -- Prevent overwriting another human opponent or bot slot
  IF v_row.player2_code IS NOT NULL AND v_row.player2_code <> '' AND v_row.player2_code <> 'bot_ai_opponent' THEN
    RAISE EXCEPTION 'ظرفیت این دوئل تکمیل شده است.';
  END IF;
  IF v_row.is_bot THEN
    RAISE EXCEPTION 'این دوئل با ربات است و امکان پیوستن حریف دیگر وجود ندارد.';
  END IF;

  v_next_p2 := COALESCE(v_row.player2, '{}'::jsonb) || jsonb_build_object(
    'code', v_joiner_code,
    'name', COALESCE(NULLIF(TRIM(p_player2->>'name'), ''), 'حریف'),
    'knightId', COALESCE(NULLIF(TRIM(p_player2->>'knightId'), ''), 'knight_squire')
  );

  UPDATE public.quiz_battles
  SET
    player2_code = v_joiner_code,
    player2 = v_next_p2,
    updated_at = now()
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN public.qb_row_to_json(v_row);
END;
$$;

-- RPC 4: Submit one player's result atomically without overwriting the other player
CREATE OR REPLACE FUNCTION public.qb_submit_battle_result(
  p_battle_id TEXT,
  p_player_code TEXT,
  p_player_state JSONB,
  p_xp_awarded BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.quiz_battles%ROWTYPE;
  v_p1 JSONB;
  v_p2 JSONB;
  v_p1_done BOOLEAN;
  v_p2_done BOOLEAN;
  v_s1 INT;
  v_s2 INT;
  v_t1 INT;
  v_t2 INT;
  v_status TEXT := 'pending';
  v_winner TEXT := NULL;
  v_next_xp_awarded BOOLEAN;
  v_clean_code TEXT;
BEGIN
  v_clean_code := NULLIF(TRIM(COALESCE(p_player_code, '')), '');
  IF p_battle_id IS NULL OR v_clean_code IS NULL OR p_player_state IS NULL THEN
    RAISE EXCEPTION 'اطلاعات ثبت نتیجه دوئل ناقص است.';
  END IF;

  SELECT *
  INTO v_row
  FROM public.quiz_battles
  WHERE id = p_battle_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'دوئل مورد نظر در سرور یافت نشد.';
  END IF;

  v_p1 := v_row.player1;
  v_p2 := COALESCE(v_row.player2, '{}'::jsonb);

  IF v_row.player1_code = v_clean_code THEN
    v_p1 := v_p1 || p_player_state;
  ELSIF v_row.player2_code IS NULL OR v_row.player2_code = '' OR v_row.player2_code = v_clean_code THEN
    v_row.player2_code := v_clean_code;
    v_p2 := v_p2 || p_player_state || jsonb_build_object('code', v_clean_code);
  ELSE
    RAISE EXCEPTION 'کد بازیکن در این دوئل مجاز نیست.';
  END IF;

  v_p1_done := COALESCE((v_p1->>'completed')::boolean, false);
  v_p2_done := COALESCE((v_p2->>'completed')::boolean, false);

  IF v_p1_done AND v_p2_done THEN
    v_status := 'completed';
    v_s1 := COALESCE((v_p1->>'score')::int, 0);
    v_s2 := COALESCE((v_p2->>'score')::int, 0);
    v_t1 := COALESCE((v_p1->>'timeSpentSec')::int, 9999);
    v_t2 := COALESCE((v_p2->>'timeSpentSec')::int, 9999);

    IF v_s1 > v_s2 THEN
      v_winner := 'player1';
    ELSIF v_s2 > v_s1 THEN
      v_winner := 'player2';
    ELSIF v_t1 < v_t2 THEN
      v_winner := 'player1';
    ELSIF v_t2 < v_t1 THEN
      v_winner := 'player2';
    ELSE
      v_winner := 'tie';
    END IF;
  END IF;

  v_next_xp_awarded := COALESCE(v_row.xp_awarded, false) OR COALESCE(p_xp_awarded, false);

  UPDATE public.quiz_battles
  SET
    player1 = v_p1,
    player2 = v_p2,
    player2_code = v_row.player2_code,
    status = v_status,
    winner = v_winner,
    xp_awarded = v_next_xp_awarded,
    updated_at = now(),
    expires_at = CASE
      WHEN v_status = 'completed' THEN GREATEST(expires_at, now() + interval '30 days')
      ELSE expires_at
    END
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN public.qb_row_to_json(v_row);
END;
$$;

-- RPC 5: Fetch user's recent non-expired battles
CREATE OR REPLACE FUNCTION public.qb_get_user_battles(
  p_student_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_code TEXT;
  v_res JSONB;
BEGIN
  PERFORM public.qb_cleanup_expired_battles();
  v_clean_code := NULLIF(TRIM(COALESCE(p_student_code, '')), '');
  IF v_clean_code IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(public.qb_row_to_json(b)), '[]'::jsonb)
  INTO v_res
  FROM (
    SELECT *
    FROM public.quiz_battles
    WHERE expires_at > now()
      AND (player1_code = v_clean_code OR player2_code = v_clean_code)
    ORDER BY created_at DESC
    LIMIT 50
  ) b;

  RETURN v_res;
END;
$$;

-- RPC 6: Delete battle if caller is participant
CREATE OR REPLACE FUNCTION public.qb_delete_battle(
  p_battle_id TEXT,
  p_student_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_code TEXT;
  v_norm_id TEXT;
  v_deleted INT := 0;
BEGIN
  v_clean_code := NULLIF(TRIM(COALESCE(p_student_code, '')), '');
  v_norm_id := UPPER(TRIM(COALESCE(p_battle_id, '')));
  IF v_norm_id = '' OR v_clean_code IS NULL THEN
    RETURN false;
  END IF;

  DELETE FROM public.quiz_battles
  WHERE (id = p_battle_id OR UPPER(code) = v_norm_id)
    AND (player1_code = v_clean_code OR player2_code = v_clean_code);

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.qb_cleanup_expired_battles() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qb_create_battle(JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qb_get_battle_by_code(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qb_join_battle(TEXT, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qb_submit_battle_result(TEXT, TEXT, JSONB, BOOLEAN) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qb_get_user_battles(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.qb_delete_battle(TEXT, TEXT) TO anon, authenticated, service_role;
