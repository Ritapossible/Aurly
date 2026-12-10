/**
 * /buy is the shareable Blink link: Blink clients read /actions.json and show the buy in place.
 * A plain browser lands here and goes on to the app.
 */
import { redirect } from "next/navigation";

export default function BuyPage(): never {
  redirect("/app");
}
