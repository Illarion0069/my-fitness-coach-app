import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { ownedFoodPhotoPath } from "./foodPhotoAccess.ts";

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

Deno.test("accepts a legacy public URL owned by the client", () => {
  const url = `https://example.test/storage/v1/object/public/food-photos/${OWNER}/2026-12-14_breakfast.jpg?old=1`;
  assertEquals(ownedFoodPhotoPath(url, OWNER), `${OWNER}/2026-12-14_breakfast.jpg`);
});

Deno.test("accepts a signed URL and a bare upload path owned by the client", () => {
  const path = `${OWNER}/2026-12-14_dinner photo.webp`;
  const signed = `https://example.test/storage/v1/object/sign/food-photos/${encodeURIComponent(path)}?token=private`;
  assertEquals(ownedFoodPhotoPath(signed, OWNER), path);
  assertEquals(ownedFoodPhotoPath(path, OWNER), path);
});

Deno.test("rejects another client's photo URL", () => {
  const url = `https://example.test/storage/v1/object/public/food-photos/${OTHER}/private.jpg`;
  assertEquals(ownedFoodPhotoPath(url, OWNER), null);
});

Deno.test("rejects another client's bare path", () => {
  assertEquals(ownedFoodPhotoPath(`${OTHER}/private.jpg`, OWNER), null);
});

Deno.test("rejects plain and encoded parent-directory traversal", () => {
  assertEquals(ownedFoodPhotoPath(`${OWNER}/../${OTHER}/private.jpg`, OWNER), null);
  assertEquals(ownedFoodPhotoPath(`${OWNER}/%2E%2E/${OTHER}/private.jpg`, OWNER), null);
});

Deno.test("rejects paths outside food-photos and malformed values", () => {
  assertEquals(ownedFoodPhotoPath("https://example.test/storage/v1/object/public/avatars/photo.jpg", OWNER), null);
  assertEquals(ownedFoodPhotoPath(`${OWNER}/%ZZ.jpg`, OWNER), null);
  assertEquals(ownedFoodPhotoPath("", OWNER), null);
  assertEquals(ownedFoodPhotoPath(null, OWNER), null);
});
