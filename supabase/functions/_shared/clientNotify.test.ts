import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isRealEmail, telegramToLines } from "./clientNotify.ts";

Deno.test("phone alias address is not a real email", () => {
  assertEquals(isRealEmail("35799000000@phone.fitness.local"), false);
  assertEquals(isRealEmail(null), false);
  assertEquals(isRealEmail("client@gmail.com"), true);
});

Deno.test("telegram formatting is stripped for email", () => {
  assertEquals(telegramToLines("✅ *Запись*\n\n<b>10:00</b> &amp; ok"), ["✅ Запись", "10:00 & ok"]);
});
