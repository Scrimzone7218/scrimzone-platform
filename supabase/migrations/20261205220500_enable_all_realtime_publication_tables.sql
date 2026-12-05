-- Enable ALL base tables in public schema on supabase_realtime publication per owner policy.

DO $$
DECLARE
  v_rec record;
BEGIN
  FOR v_rec IN
    SELECT c.relname AS tbl
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables pt
        WHERE pt.pubname = 'supabase_realtime'
          AND pt.schemaname = 'public'
          AND pt.tablename = c.relname
      )
    ORDER BY c.relname
  LOOP
    EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_rec.tbl);
  END LOOP;
END $$;
