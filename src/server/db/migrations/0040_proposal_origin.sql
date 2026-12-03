-- Who wrote a proposal: the app's own model call or Claude through the MCP server's
-- save_render. Additive: a new type and a defaulted column, so the Worker before it
-- keeps inserting without naming the column. Every existing row reads 'generated'.
CREATE TYPE "public"."proposal_origin" AS ENUM('generated', 'mcp');--> statement-breakpoint
ALTER TABLE "render_proposals" ADD COLUMN "origin" "proposal_origin" DEFAULT 'generated' NOT NULL;