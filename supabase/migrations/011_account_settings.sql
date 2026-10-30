-- ==============================================================================
-- 011_account_settings.sql
-- Adaugare functii necesare pentru gestionarea contului (Setari)
-- ==============================================================================

-- ────────────────────────────────────────────────────────────
-- 1. STERGERE CONT (RPC SECURITY DEFINER)
-- ────────────────────────────────────────────────────────────
-- Deoarece utilizatorii nu pot sterge din auth.users direct prin API-ul de client
-- din motive de securitate, le oferim un RPC cu SECURITY DEFINER care sterge
-- strict contul celui autentificat. Stergerea din auth.users va declansa 
-- ON DELETE CASCADE in tabela public.profiles si in tot restul sistemului.

CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 1. Verificam daca utilizatorul este autentificat
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Securitate: Nu esti autentificat.';
  END IF;

  -- 2. Stergem utlizatorul din auth.users. 
  -- Cascade-ul se ocupa de restul tabelelor.
  DELETE FROM auth.users WHERE id = auth.uid();

  -- Nu returnam nimic (void)
END;
$$;
