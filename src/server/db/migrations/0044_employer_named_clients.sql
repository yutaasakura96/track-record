-- Issue #177. Clients a document may name, held on the employer. Nullable and additive: the
-- Worker before it never names it.
ALTER TABLE "employers" ADD COLUMN "named_clients" text;
