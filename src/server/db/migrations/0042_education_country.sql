-- The country of a school outside Japan, for the 履歴書 学歴 rows (issue #177). Additive and
-- nullable: every existing row reads as a school in Japan, and the Worker before it never names it.
ALTER TABLE "educations" ADD COLUMN "country_ja" text;
