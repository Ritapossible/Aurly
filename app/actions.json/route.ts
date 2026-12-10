/** /actions.json — maps the site's /buy path to the Aurly buy Action (Solana Actions spec). */
import { ACTIONS_CORS_HEADERS, ACTIONS_JSON, actionOptions } from "@/lib/actions";

export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(ACTIONS_JSON), {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600", ...ACTIONS_CORS_HEADERS },
  });
}

export function OPTIONS() {
  return actionOptions();
}
