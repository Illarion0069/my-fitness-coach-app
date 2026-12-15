import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { TEMPLATES } from "./registry.ts";

// Client letters are records of the client's own training, not a newsletter.
// They must leave without the unsubscribe footer and without bulk-mail marking.
Deno.test("client letters are sent as essential mail", () => {
  assertEquals(TEMPLATES["client-notification"].essential, true);
  assertEquals(TEMPLATES["email-verification-code"].essential, true);
});
