-- Hand-written (Phase 6, decision D-050): a customer has at most ONE default address.
-- A partial unique index: only rows with "isDefault" = true are checked.
CREATE UNIQUE INDEX "Address_one_default_per_user_key" ON "Address"("userId") WHERE "isDefault";
