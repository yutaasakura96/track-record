-- Issue #177. Two nullable columns, additive: the Worker before them never names either.
-- employers.business_line_ja: 事業内容 as the 職務経歴書 prints it, one line the author confirms.
-- projects.client_names: the client's name and other spellings, refused in a document unless named.
ALTER TABLE "employers" ADD COLUMN "business_line_ja" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "client_names" text;
