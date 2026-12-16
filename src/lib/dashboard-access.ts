import "server-only";

// Production is intentionally disabled until explicitly enabled.
// This is not authentication; use Vercel Deployment Protection for restricted access.
export function isDashboardEnabled() {
  return process.env.NODE_ENV === "development" ||
    process.env.DASHBOARD_ENABLE_PRODUCTION === "true";
}
