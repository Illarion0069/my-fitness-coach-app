import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isRealEmail, notificationToLines, notifyClient } from "./clientNotify.ts";

Deno.test("phone alias address is not a real email", () => {
  assertEquals(isRealEmail("35799000000@phone.fitness.local"), false);
  assertEquals(isRealEmail(null), false);
  assertEquals(isRealEmail("client@gmail.com"), true);
});

Deno.test("legacy formatting is stripped for email", () => {
  assertEquals(notificationToLines("✅ *Запись*\n\n<b>10:00</b> &amp; ok"), ["✅ Запись", "10:00 & ok"]);
});

Deno.test("payment links remain visible as plain email text", () => {
  assertEquals(
    notificationToLines('💳 <a href="https://revolut.me/illarion">Оплатить в Revolut</a>'),
    ["💳 Оплатить в Revolut: https://revolut.me/illarion"],
  );
});

const adminWithProfile = (email: string | null, preferred_language: string | null = null) => ({
  from: (table: string) => {
    assertEquals(table, "profiles");
    return {
      select: (columns: string) => {
        assertEquals(columns, "email, preferred_language");
        return {
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: { email, preferred_language } }),
          }),
        };
      },
    };
  },
});

Deno.test("confirmed email is used for the client notification", async () => {
  let recipient = "";
  const result = await notifyClient(
    adminWithProfile("client@gmail.com"),
    "client-id",
    { message: "✅ <b>Запись</b>\n10:00", idempotencyKey: "booking-1" },
    (_template, to) => {
      recipient = to;
      return Promise.resolve({ sent: true as const });
    },
  );
  assertEquals(result, "email");
  assertEquals(recipient, "client@gmail.com");
});

Deno.test("legacy Telegram never replaces a missing client email", async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  let emailCalls = 0;
  globalThis.fetch = (() => {
    networkCalls++;
    return Promise.reject(new Error("Network must not be used"));
  }) as typeof fetch;
  try {
    const result = await notifyClient(
      adminWithProfile(null),
      "client-with-legacy-telegram",
      { message: "Не отправлять в Telegram", idempotencyKey: "notice-1" },
      () => {
        emailCalls++;
        return Promise.resolve({ sent: true as const });
      },
    );
    assertEquals(result, null);
    assertEquals(emailCalls, 0);
    assertEquals(networkCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

for (const lang of ['ru', 'en'] as const) {
  Deno.test(`recipient ${lang} wins over the trainer's opposite language`, async () => {
    let sent: any;
    await notifyClient(adminWithProfile('client@example.test', lang), 'client-id', {
      message: 'wrong caller text', messages: { ru: 'Запись подтверждена\nДо встречи', en: 'Booking confirmed\nSee you' },
      lang: lang === 'ru' ? 'en' : 'ru', idempotencyKey: 'test-language',
    }, (_template, _to, options) => {
      sent = options?.templateData;
      return Promise.resolve({ sent: true as const });
    });
    assertEquals(sent.lang, lang);
    assertEquals(sent.heading, lang === 'ru' ? 'Запись подтверждена' : 'Booking confirmed');
    assertEquals(sent.lines, [lang === 'ru' ? 'До встречи' : 'See you']);
  });
}
