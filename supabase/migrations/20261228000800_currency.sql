alter table public.transactions
  add column original_amount numeric(14,2),
  add column original_currency text,
  add column conversion_rate numeric,
  add constraint conversion_fields check (
    (original_amount is null and original_currency is null and conversion_rate is null) or
    (original_amount is not null and original_currency is not null and conversion_rate is not null
     and original_amount>0 and original_currency ~ '^[A-Z]{3}$' and conversion_rate>0
     and amount=round(original_amount * conversion_rate,2))
  );
