-- Comprehensive Row Level Security (RLS) & PostgREST privilege lockdown.
-- All user PII, auth sessions, API keys, billing, and alert tables live exclusively
-- behind the FastAPI backend (service_role / postgres bypasses RLS). Enabling RLS
-- without permissive anon/authenticated policies prevents Supabase PostgREST clients
-- from reading or mutating sensitive tables with the public anon key.

DO $$
DECLARE
    private_tables TEXT[] := ARRAY[
        'api_keys',
        'api_sessions',
        'api_usage',
        'api_users',
        'email_subscriptions',
        'terminal_alert_subscriptions',
        'world_payments',
        'world_promotions',
        'world_plots',
        'world_plot_daily_metrics',
        'world_presence',
        'world_audience_cache',
        'scrape_jobs',
        'predictions',
        'feature_requests',
        'roadmap_votes',
        'research_cache',
        'idea_answer_cache',
        'company_snapshots',
        'company_changes',
        'sync_state',
        'founders',
        'company_founders',
        'founder_enrichment'
    ];
    public_readonly_tables TEXT[] := ARRAY[
        'companies',
        'hiring_companies',
        'hiring_jobs',
        'world_countries',
        'world_cities'
    ];
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY private_tables LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
            EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl);
        END IF;
    END LOOP;

    FOREACH tbl IN ARRAY public_readonly_tables LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
            EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.%I FROM anon, authenticated', tbl);
            EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon, authenticated', tbl);
            EXECUTE format('DROP POLICY IF EXISTS public_read ON public.%I', tbl);
            EXECUTE format('CREATE POLICY public_read ON public.%I FOR SELECT USING (true)', tbl);
        END IF;
    END LOOP;
END $$;
