import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // ~60s of opus is far below this
const ALLOWED_FORMATS = ["webm", "m4a", "mp4", "mp3", "wav", "aac", "flac"];
const MIME_BY_FORMAT: Record<string, string> = {
  webm: "audio/webm",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  aac: "audio/aac",
  flac: "audio/flac",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const systemPrompt = `You convert a person's description of what they ate into a structured food list.

Return ONLY valid JSON, no markdown:
{
  "items": [
    {"name": "Scrambled eggs", "portion_g": 150, "calories": 220, "protein_g": 18, "carbs_g": 2, "fat_g": 16, "fiber_g": 1}
  ]
}

Rules:
- Split the description into separate items. One dish = one item.
- DRINKS COUNT AS ITEMS. Always include every beverage the person mentions: coffee, cappuccino, latte, tea, juice, soda, milk, protein shake, smoothie, beer, wine, spirits, kefir, yoghurt drinks. Water = 0 kcal but still return it as an item with calories 0.
- Never skip anything the person named, even if it seems minor (sauce, sugar in coffee, a cookie, a spoon of oil).
- If the person names an amount ("three eggs", "200 grams of rice", "a large cappuccino", "a glass of wine"), use it to compute portion_g. For drinks, portion_g = millilitres.
- If no amount is given, assume a realistic standard portion for that food or drink (espresso 30ml, cappuccino 200ml, mug of tea 250ml, glass of juice 250ml, glass of wine 150ml, beer 500ml).
- Use USDA/standard nutrition values. Never inflate. Be deterministic: the same description must always produce the same numbers.
- Cross-check: calories ≈ protein_g*4 + carbs_g*4 + fat_g*9. Fix mismatches (alcohol is the exception: 7 kcal per gram of ethanol).
- Reference per 100g/100ml: chicken breast ~165kcal, rice cooked ~130kcal, bread ~265kcal, banana ~89kcal, egg ~155kcal, olive oil ~884kcal, milk ~42kcal, cappuccino ~40kcal, black coffee ~2kcal, tea ~1kcal, orange juice ~45kcal, dry wine ~85kcal, beer ~43kcal.
- PROTEIN SANITY: protein per 100g is low for most dishes. Vegetable salads (incl. Greek salad with feta) ~2-4g/100g, pizza ~11g/100g, pasta dishes ~5-8g/100g, cooked meat/fish ~20-30g/100g, cheese ~20g/100g, eggs ~13g/100g. Never assign meat-level protein to a vegetable dish. A 250g Greek salad is ~200-230 kcal with ~7g protein, ~13g fat, ~10g carbs.
- Macros must be physically possible for the portion: protein_g ≤ 0.32 × portion_g, fat_g ≤ 1.0 × portion_g, carbs_g ≤ 0.85 × portion_g.
- FIBER: always return fiber_g (dietary fiber). It is part of carbs_g, never larger than carbs_g and ≤ 0.25 × portion_g. Reference per 100g: vegetables ~2-3g, leafy salad ~1.5g, legumes/beans ~6-8g, whole grain bread ~7g, cooked oats ~1.7g, cooked rice ~0.4g, fruit ~2-3g, nuts ~7g. Meat, fish, eggs, dairy, oil, coffee, tea, alcohol = 0.
- Integers only for numeric fields.

- "name" must be in the user's language (ru or en, given below).
- If the description contains nothing edible or drinkable, return {"items": []}.`;

serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const body = await req.json().catch(() => ({}));
    const lang = body?.lang === "en" ? "en" : "ru";
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 1000) : "";
    const audioB64 = typeof body?.audio_base64 === "string" ? body.audio_base64 : "";
    const rawFormat = typeof body?.format === "string" ? body.format.toLowerCase() : "webm";
    const format = ALLOWED_FORMATS.includes(rawFormat) ? (rawFormat === "mp4" ? "m4a" : rawFormat) : "webm";

    if (!audioB64 && text.length < 2) {
      return json({ error: "Nothing to transcribe", transcript: "", items: [] }, 400);
    }
    // base64 length ≈ bytes * 4/3
    if (audioB64 && audioB64.length > (MAX_AUDIO_BYTES * 4) / 3) {
      return json({ error: "Audio too long", transcript: "", items: [] }, 400);
    }

    // ---- Step 1: speech-to-text (dedicated STT endpoint) ----
    let spoken = text;
    if (audioB64) {
      const bytes = Uint8Array.from(atob(audioB64), (c) => c.charCodeAt(0));
      const mime = MIME_BY_FORMAT[format] || "audio/webm";
      const form = new FormData();
      form.append("model", "openai/gpt-4o-mini-transcribe");
      form.append("file", new Blob([bytes], { type: mime }), `recording.${format}`);

      const sttRes = await fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}` },
        body: form,
      });
      if (!sttRes.ok) {
        const errText = await sttRes.text();
        console.error("transcribe-food STT error:", sttRes.status, errText);
        if (sttRes.status === 429) return json({ error: "Rate limit exceeded" }, 429);
        if (sttRes.status === 402) return json({ error: "AI credits exhausted" }, 402);
        return json({ error: "Could not recognise the recording", transcript: "", items: [] }, 400);
      }
      const sttData = await sttRes.json().catch(() => ({}));
      spoken = String(sttData?.text || "").trim();
      if (spoken.length < 2) {
        return json({ transcript: "", items: [] });
      }
    }

    // ---- Step 2: turn the description into a structured food list ----
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `User language: ${lang}. The person described: "${spoken}"` },
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("transcribe-food AI error:", aiResponse.status, errText);
      if (aiResponse.status === 429) return json({ error: "Rate limit exceeded" }, 429);
      if (aiResponse.status === 402) return json({ error: "AI credits exhausted" }, 402);
      return json({ error: `AI error: ${aiResponse.status}` }, 502);
    }

    const data = await aiResponse.json();
    const raw = data.choices?.[0]?.message?.content || "";

    let parsed: any = {};
    try {
      const normalized = typeof raw === "string" ? raw : JSON.stringify(raw);
      const stripped = normalized.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const match = stripped.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(match ? match[0] : stripped);
    } catch (e) {
      console.error("transcribe-food parse error:", raw, e);
      return json({ error: "Could not understand", transcript: spoken, items: [] }, 200);
    }

    const items = Array.isArray(parsed.items)
      ? parsed.items
          .filter((i: Record<string, unknown>) => i && typeof i === "object")
          .slice(0, 20)
          .map((i: Record<string, unknown>) => {
            const portion_g = Math.max(0, Math.min(3000, Math.round(Number(i.portion_g) || 0)));
            // Physical density ceilings — a portion cannot contain more macros than it weighs.
            const capBy = (v: unknown, perGram: number, hardMax: number) => {
              const val = Math.max(0, Math.round(Number(v) || 0));
              const cap = portion_g > 0 ? Math.round(portion_g * perGram) : hardMax;
              return Math.min(val, cap, hardMax);
            };
            const protein_g = capBy(i.protein_g, 0.32, 200);
            const carbs_g = capBy(i.carbs_g, 0.85, 500);
            const fat_g = capBy(i.fat_g, 1.0, 200);
            const fiber_g = Math.min(capBy(i.fiber_g, 0.25, 100), carbs_g);
            let calories = Math.max(0, Math.round(Number(i.calories) || 0));
            const macroCalc = protein_g * 4 + carbs_g * 4 + fat_g * 9;
            const name = String(i.name || (lang === "en" ? "Food" : "Еда")).slice(0, 80);
            // Alcohol carries ~7 kcal/g of ethanol, which no macro field accounts for —
            // never "correct" those calories down to the macro sum.
            const alcoholic = /вин|пив|виск|водк|ром|джин|текил|коньяк|ликёр|ликер|шампан|просекк|сидр|мартини|коктейл|wine|beer|whisk|vodka|rum|gin|tequila|cognac|liqueur|champagne|prosecco|cider|cocktail|aperol|spritz/i.test(name);
            if (macroCalc > 0 && !alcoholic) {
              if (calories < macroCalc * 0.5) calories = macroCalc;
              // Only trust the macro sum downward when there are real macros to sum.
              else if (macroCalc > 80 && calories > macroCalc * 1.5) calories = macroCalc;
            }

            calories = Math.min(1500, calories);
            return {
              name,

              portion_g,
              calories,
              protein_g,
              carbs_g,
              fiber_g,
              fat_g,
            };
          })
      : [];

    const transcript = spoken.slice(0, 1000);

    return json({ transcript, items });
  } catch (e) {
    console.error("transcribe-food error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error", transcript: "", items: [] }, 500);
  }
});
