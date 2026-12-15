-- IftarLink Production PostgreSQL & Supabase Row-Level Security Schema
-- Aligned with PRD v3.1 Sections 9, 11, 12, and 21.9

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Core Organisations & Identity Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  address text DEFAULT '',
  city text NOT NULL DEFAULT 'Lagos',
  country text NOT NULL DEFAULT 'Nigeria',
  phone text DEFAULT '',
  email text NOT NULL,
  timezone text NOT NULL DEFAULT 'Africa/Lagos',
  currency text NOT NULL DEFAULT 'NGN',
  locale text NOT NULL DEFAULT 'en-NG',
  plan_tier text NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pro', 'enterprise')),
  plan_status text NOT NULL DEFAULT 'active' CHECK (plan_status IN ('active', 'trial', 'sponsored')),
  sponsored_by text,
  verification_status text NOT NULL DEFAULT 'in_review' CHECK (verification_status IN ('unverified', 'in_review', 'verified')),
  bank_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY, -- references auth.users(id) in Supabase
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organisation_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  name text DEFAULT '',
  email text NOT NULL,
  role_key text NOT NULL DEFAULT 'member',
  role_name text NOT NULL DEFAULT 'Committee member',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  modules text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('active', 'invited', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organisation_id, email)
);

-- ============================================================================
-- 2. Programmes, Events & Food Requirements
-- ============================================================================

CREATE TABLE IF NOT EXISTS ramadan_programmes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name text NOT NULL,
  season text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'completed')),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS iftar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  programme_id uuid NOT NULL REFERENCES ramadan_programmes(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  day_number integer NOT NULL,
  event_date date NOT NULL,
  serve_time text NOT NULL DEFAULT '7:05 PM',
  venue text NOT NULL,
  expected_guests integer NOT NULL DEFAULT 100 CHECK (expected_guests >= 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft', 'completed')),
  deadline date,
  contact text DEFAULT '',
  notes text DEFAULT '',
  pattern text NOT NULL DEFAULT 'alternate' CHECK (pattern IN ('alternate', 'daily', 'selected', 'custom')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS food_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
  item text NOT NULL,
  category text NOT NULL DEFAULT 'Staples',
  required_qty numeric(12, 2) NOT NULL CHECK (required_qty > 0),
  unit text NOT NULL,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. Contributions, Financial Records & Fulfilment Deliveries
-- ============================================================================

CREATE TABLE IF NOT EXISTS contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  requirement_id uuid REFERENCES food_requirements(id) ON DELETE CASCADE,
  event_id uuid REFERENCES iftar_events(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'item' CHECK (kind IN ('item', 'financial', 'recurring_sponsorship')),
  contributor_name text NOT NULL,
  contributor_phone text DEFAULT '',
  contributor_email text DEFAULT '',
  pledged_qty numeric(12, 2) NOT NULL DEFAULT 0 CHECK (pledged_qty >= 0),
  received_qty numeric(12, 2) NOT NULL DEFAULT 0 CHECK (received_qty >= 0),
  amount_ngn numeric(14, 2) NOT NULL DEFAULT 0 CHECK (amount_ngn >= 0),
  payment_method text CHECK (payment_method IN ('bank', 'cash', 'in_kind')),
  reference_code text DEFAULT '',
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'confirmed', 'changed', 'withdrawn', 'cancelled', 'expected', 'received', 'adjusted')),
  source text NOT NULL DEFAULT 'public' CHECK (source IN ('public', 'organiser')),
  delivery_preference text DEFAULT 'Drop-off at the centre',
  is_anonymous boolean NOT NULL DEFAULT false,
  manage_token text NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contribution_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  contribution_id uuid NOT NULL REFERENCES contributions(id) ON DELETE CASCADE,
  event_id uuid REFERENCES iftar_events(id) ON DELETE SET NULL,
  scheduled_date date NOT NULL,
  actual_date date,
  expected_qty numeric(12, 2) NOT NULL CHECK (expected_qty >= 0),
  actual_qty numeric(12, 2),
  batch_key text DEFAULT '',
  receipt_status text NOT NULL DEFAULT 'expected' CHECK (receipt_status IN ('expected', 'partial', 'received', 'missed', 'cancelled')),
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. Volunteer Roles, Sign-ups & Light Logistics Tasks
-- ============================================================================

CREATE TABLE IF NOT EXISTS volunteer_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  shift_window text NOT NULL,
  required_headcount integer NOT NULL DEFAULT 1 CHECK (required_headcount > 0),
  location text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS volunteer_signups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES volunteer_roles(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  volunteer_name text NOT NULL,
  volunteer_phone text NOT NULL,
  volunteer_email text DEFAULT '',
  area text DEFAULT '',
  availability text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'confirmed', 'waitlisted', 'declined', 'cancelled', 'attended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS logistics_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES iftar_events(id) ON DELETE CASCADE,
  contribution_id uuid REFERENCES contributions(id) ON DELETE SET NULL,
  items_summary text NOT NULL,
  collection_point text NOT NULL,
  destination_point text NOT NULL,
  assignee_name text DEFAULT '',
  due_at timestamptz,
  status text NOT NULL DEFAULT 'unassigned' CHECK (status IN ('unassigned', 'assigned', 'collection', 'collected', 'transit', 'delivered', 'cancelled')),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. Notifications & Immutable Audit Logs
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  recipient_contact text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email', 'in_app')),
  event_id uuid REFERENCES iftar_events(id) ON DELETE SET NULL,
  delivery_state text NOT NULL DEFAULT 'queued' CHECK (delivery_state IN ('queued', 'sent', 'failed', 'opted_out')),
  consent_verified boolean NOT NULL DEFAULT false,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('pledge', 'receipt', 'volunteer', 'logistics', 'team', 'event', 'money')),
  action_summary text NOT NULL,
  affected_record_type text DEFAULT '',
  affected_record_id text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 6. Server-Side RBAC Helpers & Atomic Pledge Function
-- ============================================================================

CREATE OR REPLACE FUNCTION is_org_member(target_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM organisation_members om
    WHERE om.organisation_id = target_org
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION has_module_permission(target_org uuid, module_name text, required_level text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM organisation_members om
    WHERE om.organisation_id = target_org
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND (
        om.role_key = 'owner'
        OR (required_level = 'view' AND (om.permissions ->> module_name) IN ('view', 'manage'))
        OR (required_level = 'manage' AND (om.permissions ->> module_name) = 'manage')
      )
  );
$$;

-- Atomic server-side pledge insertion with row lock to prevent concurrent drift
CREATE OR REPLACE FUNCTION submit_public_pledge(
  p_requirement_id uuid,
  p_who text,
  p_phone text,
  p_qty numeric,
  p_delivery text DEFAULT 'Drop-off at the centre',
  p_anonymous boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_req food_requirements%ROWTYPE;
  v_ev iftar_events%ROWTYPE;
  v_pledged numeric;
  v_contrib_id uuid;
  v_manage_token text;
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RAISE EXCEPTION 'Pledge quantity must be greater than zero';
  END IF;

  SELECT * INTO v_req FROM food_requirements WHERE id = p_requirement_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Requirement not found';
  END IF;

  SELECT * INTO v_ev FROM iftar_events WHERE id = v_req.event_id;
  IF v_ev.status <> 'published' THEN
    RAISE EXCEPTION 'Event is not open for public pledges';
  END IF;

  SELECT COALESCE(SUM(pledged_qty), 0) INTO v_pledged
  FROM contributions
  WHERE requirement_id = p_requirement_id AND status NOT IN ('withdrawn', 'cancelled');

  INSERT INTO contributions (
    organisation_id, requirement_id, event_id, kind,
    contributor_name, contributor_phone, pledged_qty, received_qty,
    status, source, delivery_preference, is_anonymous
  )
  VALUES (
    v_req.organisation_id, p_requirement_id, v_req.event_id, 'item',
    CASE WHEN p_anonymous THEN 'Anonymous contributor' ELSE trim(p_who) END,
    trim(p_phone), p_qty, 0,
    'submitted', 'public', COALESCE(p_delivery, 'Drop-off at the centre'), p_anonymous
  )
  RETURNING id, manage_token INTO v_contrib_id, v_manage_token;

  INSERT INTO activity_logs (organisation_id, kind, action_summary, affected_record_type, affected_record_id)
  VALUES (
    v_req.organisation_id, 'pledge',
    format('New public pledge: %s %s of %s for %s', p_qty, v_req.unit, v_req.item, v_ev.name),
    'contribution', v_contrib_id::text
  );

  RETURN jsonb_build_object(
    'contribution_id', v_contrib_id,
    'manage_token', v_manage_token,
    'surplus_flagged', (v_pledged + p_qty) > v_req.required_qty
  );
END;
$$;

CREATE OR REPLACE FUNCTION accept_pending_invitations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_updated integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN 0;
  END IF;

  SELECT email, COALESCE(NULLIF(trim(raw_user_meta_data ->> 'full_name'), ''), split_part(email, '@', 1))
  INTO v_email, v_name
  FROM auth.users
  WHERE id = v_uid;

  IF v_email IS NULL OR trim(v_email) = '' THEN
    RETURN 0;
  END IF;

  INSERT INTO public.profiles (id, full_name, email)
  VALUES (v_uid, v_name, lower(trim(v_email)))
  ON CONFLICT DO NOTHING;

  UPDATE public.organisation_members
  SET user_id = v_uid,
      status = 'active'
  WHERE lower(trim(email)) = lower(trim(v_email))
    AND status = 'invited'
    AND (user_id IS NULL OR user_id = v_uid);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

-- ============================================================================
-- 7. Row-Level Security (Privacy by Default)
-- ============================================================================

ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE ramadan_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE iftar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE contribution_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_signups ENABLE ROW LEVEL SECURITY;
ALTER TABLE logistics_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Public read access is strictly limited to published event shells, aggregate requirements, and open roles.
DROP POLICY IF EXISTS "Public can read basic verified or published org header" ON organisations;
CREATE POLICY "Public can read basic verified or published org header"
  ON organisations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM iftar_events ie
      WHERE ie.organisation_id = organisations.id AND ie.status = 'published'
    )
    OR is_org_member(id)
  );

DROP POLICY IF EXISTS "Authenticated users can create an organisation" ON organisations;
CREATE POLICY "Authenticated users can create an organisation"
  ON organisations FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Members can update own org with settings permission" ON organisations;
CREATE POLICY "Members can update own org with settings permission"
  ON organisations FOR UPDATE
  USING (has_module_permission(id, 'Organisation settings', 'manage'));

-- Prevent non-service-role clients from self-verifying or changing plan tier
CREATE OR REPLACE FUNCTION guard_organisation_privileged_cols()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres', 'supabase_admin')
     AND coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status AND NEW.verification_status <> 'in_review' THEN
      RAISE EXCEPTION 'Only platform administrators can verify an organisation';
    END IF;
    NEW.plan_tier := OLD.plan_tier;
    NEW.plan_status := OLD.plan_status;
    NEW.sponsored_by := OLD.sponsored_by;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_org_privileged_cols ON organisations;
CREATE TRIGGER trg_guard_org_privileged_cols
  BEFORE UPDATE ON organisations
  FOR EACH ROW EXECUTE FUNCTION guard_organisation_privileged_cols();

DROP POLICY IF EXISTS "Users manage own profile" ON profiles;
CREATE POLICY "Users manage own profile"
  ON profiles FOR ALL
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Users can join as initial organisation owner" ON organisation_members;
CREATE POLICY "Users can join as initial organisation owner"
  ON organisation_members FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND role_key = 'owner'
    AND NOT EXISTS (
      SELECT 1 FROM organisation_members existing
      WHERE existing.organisation_id = organisation_members.organisation_id
    )
  );

DROP POLICY IF EXISTS "Org members can read team list" ON organisation_members;
CREATE POLICY "Org members can read team list"
  ON organisation_members FOR SELECT
  USING (is_org_member(organisation_id));

DROP POLICY IF EXISTS "Settings managers can manage team" ON organisation_members;
CREATE POLICY "Settings managers can manage team"
  ON organisation_members FOR ALL
  USING (has_module_permission(organisation_id, 'Organisation settings', 'manage'));

DROP POLICY IF EXISTS "Org members can read programmes" ON ramadan_programmes;
CREATE POLICY "Org members can read programmes"
  ON ramadan_programmes FOR SELECT
  USING (is_org_member(organisation_id));

DROP POLICY IF EXISTS "Programme managers can write programmes" ON ramadan_programmes;
CREATE POLICY "Programme managers can write programmes"
  ON ramadan_programmes FOR ALL
  USING (has_module_permission(organisation_id, 'Programmes & events', 'manage'));

DROP POLICY IF EXISTS "Published events are readable publicly; all events readable by members" ON iftar_events;
CREATE POLICY "Published events are readable publicly; all events readable by members"
  ON iftar_events FOR SELECT
  USING (status = 'published' OR is_org_member(organisation_id));

DROP POLICY IF EXISTS "Event managers can write events" ON iftar_events;
CREATE POLICY "Event managers can write events"
  ON iftar_events FOR ALL
  USING (has_module_permission(organisation_id, 'Programmes & events', 'manage'));

DROP POLICY IF EXISTS "Published event requirements are readable publicly" ON food_requirements;
CREATE POLICY "Published event requirements are readable publicly"
  ON food_requirements FOR SELECT
  USING (
    is_org_member(organisation_id)
    OR EXISTS (
      SELECT 1 FROM iftar_events ie WHERE ie.id = food_requirements.event_id AND ie.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Event or contribution managers can write requirements" ON food_requirements;
CREATE POLICY "Event or contribution managers can write requirements"
  ON food_requirements FOR ALL
  USING (
    has_module_permission(organisation_id, 'Programmes & events', 'manage')
    OR has_module_permission(organisation_id, 'Contributions', 'manage')
  );

-- Private records: NEVER readable by public/anon
DROP POLICY IF EXISTS "Only authorised org members read contributions" ON contributions;
CREATE POLICY "Only authorised org members read contributions"
  ON contributions FOR SELECT
  USING (
    (kind = 'financial' AND has_module_permission(organisation_id, 'Financial records', 'view'))
    OR (kind <> 'financial' AND has_module_permission(organisation_id, 'Contributions', 'view'))
  );

DROP POLICY IF EXISTS "Authorised org members manage contributions" ON contributions;
CREATE POLICY "Authorised org members manage contributions"
  ON contributions FOR ALL
  USING (
    (kind = 'financial' AND has_module_permission(organisation_id, 'Financial records', 'manage'))
    OR (kind <> 'financial' AND has_module_permission(organisation_id, 'Contributions', 'manage'))
  );

DROP POLICY IF EXISTS "Authorised org members read deliveries" ON contribution_deliveries;
CREATE POLICY "Authorised org members read deliveries"
  ON contribution_deliveries FOR SELECT
  USING (has_module_permission(organisation_id, 'Sponsorships', 'view'));

DROP POLICY IF EXISTS "Authorised org members manage deliveries" ON contribution_deliveries;
CREATE POLICY "Authorised org members manage deliveries"
  ON contribution_deliveries FOR ALL
  USING (has_module_permission(organisation_id, 'Sponsorships', 'manage'))
  WITH CHECK (has_module_permission(organisation_id, 'Sponsorships', 'manage'));

DROP POLICY IF EXISTS "Published event volunteer roles readable publicly" ON volunteer_roles;
CREATE POLICY "Published event volunteer roles readable publicly"
  ON volunteer_roles FOR SELECT
  USING (
    is_org_member(organisation_id)
    OR EXISTS (
      SELECT 1 FROM iftar_events ie WHERE ie.id = volunteer_roles.event_id AND ie.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Volunteer managers manage roles" ON volunteer_roles;
CREATE POLICY "Volunteer managers manage roles"
  ON volunteer_roles FOR ALL
  USING (has_module_permission(organisation_id, 'Volunteers', 'manage'));

-- Volunteer PII stays private to volunteer coordinators
DROP POLICY IF EXISTS "Volunteer coordinators read signups" ON volunteer_signups;
CREATE POLICY "Volunteer coordinators read signups"
  ON volunteer_signups FOR SELECT
  USING (has_module_permission(organisation_id, 'Volunteers', 'view'));

DROP POLICY IF EXISTS "Public can submit volunteer signup for published event" ON volunteer_signups;
CREATE POLICY "Public can submit volunteer signup for published event"
  ON volunteer_signups FOR INSERT
  WITH CHECK (
    status = 'submitted'
    AND EXISTS (
      SELECT 1 FROM volunteer_roles vr
      JOIN iftar_events ie ON ie.id = vr.event_id
      WHERE vr.id = volunteer_signups.role_id
        AND vr.organisation_id = volunteer_signups.organisation_id
        AND ie.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Volunteer coordinators update signups" ON volunteer_signups;
CREATE POLICY "Volunteer coordinators update signups"
  ON volunteer_signups FOR UPDATE
  USING (has_module_permission(organisation_id, 'Volunteers', 'manage'));

DROP POLICY IF EXISTS "Logistics coordinators read tasks" ON logistics_tasks;
CREATE POLICY "Logistics coordinators read tasks"
  ON logistics_tasks FOR SELECT
  USING (has_module_permission(organisation_id, 'Logistics', 'view'));

DROP POLICY IF EXISTS "Logistics coordinators manage tasks" ON logistics_tasks;
CREATE POLICY "Logistics coordinators manage tasks"
  ON logistics_tasks FOR ALL
  USING (has_module_permission(organisation_id, 'Logistics', 'manage'))
  WITH CHECK (has_module_permission(organisation_id, 'Logistics', 'manage'));

DROP POLICY IF EXISTS "Members read own org notifications and activity logs" ON notifications;
CREATE POLICY "Members read own org notifications and activity logs"
  ON notifications FOR SELECT
  USING (is_org_member(organisation_id));

DROP POLICY IF EXISTS "Members read own org activity logs" ON activity_logs;
CREATE POLICY "Members read own org activity logs"
  ON activity_logs FOR SELECT
  USING (is_org_member(organisation_id));

DROP POLICY IF EXISTS "Members insert own org activity logs" ON activity_logs;
CREATE POLICY "Members insert own org activity logs"
  ON activity_logs FOR INSERT
  WITH CHECK (is_org_member(organisation_id));

-- Grant schema, table, sequence, and function privileges for Supabase API roles
GRANT USAGE ON SCHEMA public TO service_role, authenticated, anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION accept_pending_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION submit_public_pledge(uuid, text, text, numeric, text, boolean) TO anon, authenticated, service_role;

-- ============================================================================
-- 8. Supabase Storage Buckets & Policies (Logos, Flyers & Private Proof Docs)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('public-assets', 'public-assets', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('verification-docs', 'verification-docs', false, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read public-assets" ON storage.objects;
CREATE POLICY "Public read public-assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "Org members manage public-assets" ON storage.objects;
CREATE POLICY "Org members manage public-assets"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'public-assets'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id = 'public-assets'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "Org members manage verification-docs" ON storage.objects;
CREATE POLICY "Org members manage verification-docs"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id = 'verification-docs'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

-- ============================================================================
-- 9. Web Push Notification Subscriptions (Organisers, Community & Admin)
-- ============================================================================

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  audience text NOT NULL DEFAULT 'organiser' CHECK (audience IN ('organiser', 'community', 'admin')),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  organisation_id uuid REFERENCES organisations(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'organiser';
ALTER TABLE push_subscriptions ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE push_subscriptions ALTER COLUMN organisation_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_audience ON push_subscriptions (audience);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_org ON push_subscriptions (organisation_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions (user_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own push subscriptions" ON push_subscriptions;
CREATE POLICY "Users manage own push subscriptions"
  ON push_subscriptions FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND (organisation_id IS NULL OR is_org_member(organisation_id))
  );

GRANT ALL ON push_subscriptions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions TO authenticated;
