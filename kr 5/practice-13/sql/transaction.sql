\set ON_ERROR_STOP on
\set VERBOSITY terse

BEGIN;
INSERT INTO public.categories (id, name) VALUES (950001, 'KR5 rollback check');

\set ON_ERROR_STOP off
INSERT INTO public.categories (id, name) VALUES (950002, 'KR5 rollback check');
\set second_sqlstate :SQLSTATE
ROLLBACK;
\set ON_ERROR_STOP on

SELECT count(*) AS rows_after_rollback
FROM public.categories
WHERE id IN (950001, 950002);

SELECT :'second_sqlstate' = '23505'
  AND NOT EXISTS (SELECT 1 FROM public.categories WHERE id IN (950001, 950002))
  AS rollback_confirmed
\gset
\echo SQLSTATE :second_sqlstate
\echo Rollback confirmed: :rollback_confirmed

\if :rollback_confirmed
\else
  DO $$ BEGIN RAISE EXCEPTION 'Rollback verification failed'; END $$;
\endif
