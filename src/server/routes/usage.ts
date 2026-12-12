/**
 * What the app's own model calls have cost (issue #220), for Account.
 *
 * `GET /api/usage?month=YYYY-MM`, the current Tokyo month when left out:
 * calls and estimated dollars by kind, at the rates `src/pipeline/cost.ts`
 * read off the pricing page. Counts and money only.
 */
import type { Hono } from "hono";
import { validationFailed } from "../http/errors";
import { routes } from "../http/registry";
import type { AppEnv } from "../env";
import { monthUsage, tokyoMonth } from "../services/model-calls";

export function registerUsageRoutes(app: Hono<AppEnv>) {
  const api = routes(app);

  api.get("/api/usage", async (c) => {
    const user = c.get("user");
    const month = c.req.query("month") ?? tokyoMonth(new Date());
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw validationFailed("A month is YYYY-MM.", ["month"]);
    return c.json(await monthUsage(c.get("db"), user.id, month));
  });
}
