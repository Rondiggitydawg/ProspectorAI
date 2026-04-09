import axios from "axios";
import * as cheerio from "cheerio";
import Anthropic from "@anthropic-ai/sdk";
import type { Business, SiteData, Analysis, Prospect } from "./types";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
const GOOGLE_API_KEY = process.env.GOOGLE_PLACES_API_KEY!;

export async function findBusinesses(
  type: string,
  location: string
): Promise<Business[]> {
  const query = `${type} in ${location}`;
  const res = await axios.get(
    "https://maps.googleapis.com/maps/api/place/textsearch/json",
    { params: { query, key: GOOGLE_API_KEY } }
  );

  if (!res.data.results) return [];

  return res.data.results.slice(0, 20).map((place: Record<string, unknown>) => ({
    placeId: place.place_id as string,
    name: place.name as string,
    address: place.formatted_address as string,
    rating: (place.rating as number) ?? null,
    userRatingsTotal: (place.user_ratings_total as number) ?? null,
  }));
}

export async function getWebsite(placeId: string): Promise<string | null> {
  const res = await axios.get(
    "https://maps.googleapis.com/maps/api/place/details/json",
    { params: { place_id: placeId, fields: "website", key: GOOGLE_API_KEY } }
  );
  return res.data.result?.website ?? null;
}

export async function scrapeWebsite(url: string): Promise<SiteData> {
  try {
    const res = await axios.get(url, {
      timeout: 8000,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Prospector/1.0)" },
      maxRedirects: 3,
    });

    const $ = cheerio.load(res.data);
    const title = $("title").text().trim();
    const description =
      $('meta[name="description"]').attr("content")?.trim() ?? "";
    const bodyText = $("body").text().toLowerCase();

    const hasContact =
      bodyText.includes("contact") ||
      bodyText.includes("phone") ||
      bodyText.includes("email us");
    const hasBooking =
      bodyText.includes("book now") ||
      bodyText.includes("booking") ||
      bodyText.includes("schedule") ||
      bodyText.includes("appointment");

    const copyrightMatch = bodyText.match(/©\s*(\d{4})/);
    const currentYear = new Date().getFullYear();
    const likelyOutdated = copyrightMatch
      ? parseInt(copyrightMatch[1]) < currentYear - 1
      : false;

    return {
      url,
      title,
      description,
      hasContact,
      hasBooking,
      likelyOutdated,
      loadFailed: false,
    };
  } catch {
    return {
      url,
      title: "",
      description: "",
      hasContact: false,
      hasBooking: false,
      likelyOutdated: false,
      loadFailed: true,
    };
  }
}

export async function analyseBusiness(
  business: Business,
  siteData: SiteData | null
): Promise<Analysis> {
  // No website at all — hot lead
  if (!siteData) {
    return {
      score: "hot",
      scoreReason: "No website found at all",
      whatTheyDo: `${business.name} is a local business found via Google Places`,
      gap: "They have no online presence beyond their Google listing",
      emailHook: "help them get found online with a professional website",
    };
  }

  // Website failed to load — hot lead
  if (siteData.loadFailed) {
    return {
      score: "hot",
      scoreReason: "Website exists but fails to load",
      whatTheyDo: `${business.name} is a local business with a broken website`,
      gap: "Their website is down or broken, costing them potential customers",
      emailHook:
        "fix their broken website so customers can actually find them",
    };
  }

  // Use Claude to analyse the website
  const msg = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: `You are analysing a local business website to determine if they need web development or digital marketing help.

Business: ${business.name}
Address: ${business.address}
Rating: ${business.rating ?? "N/A"} (${business.userRatingsTotal ?? 0} reviews)

Website URL: ${siteData.url}
Page title: ${siteData.title}
Meta description: ${siteData.description}
Has contact info: ${siteData.hasContact}
Has online booking: ${siteData.hasBooking}
Likely outdated: ${siteData.likelyOutdated}

Score this business as one of:
- "hot": clearly needs help (outdated site, no booking, poor setup)
- "warm": could benefit from improvements
- "skip": their site is solid, not worth reaching out

Respond with ONLY valid JSON, no markdown:
{
  "score": "hot" | "warm" | "skip",
  "scoreReason": "brief reason for score",
  "whatTheyDo": "one line about what this business does",
  "gap": "the specific gap or problem with their web presence",
  "emailHook": "a hook for a cold email based on the gap"
}`,
      },
    ],
  });

  try {
    const text =
      msg.content[0].type === "text" ? msg.content[0].text : "";
    return JSON.parse(text) as Analysis;
  } catch {
    return {
      score: "warm",
      scoreReason: "Could not fully analyse website",
      whatTheyDo: `${business.name} — ${siteData.title || "local business"}`,
      gap: "Website may need improvements",
      emailHook: "help improve their online presence",
    };
  }
}

export async function generateEmail(
  business: Business,
  analysis: Analysis
): Promise<string> {
  const msg = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 300,
    messages: [
      {
        role: "user",
        content: `Write a short, personalised cold email (under 100 words) to ${business.name}.

What they do: ${analysis.whatTheyDo}
The gap: ${analysis.gap}
Hook: ${analysis.emailHook}

Rules:
- Friendly, not salesy
- Mention something specific about their business
- Offer to help with the specific gap
- End with a soft CTA
- No subject line, just the email body
- Sign off as "— [Your Name]"`,
      },
    ],
  });

  return msg.content[0].type === "text"
    ? msg.content[0].text.trim()
    : "Could not generate email.";
}

const scoreOrder: Record<string, number> = { hot: 0, warm: 1, skip: 2 };

export async function runProspector(
  type: string,
  location: string
): Promise<Prospect[]> {
  const businesses = await findBusinesses(type, location);

  const prospects: Prospect[] = [];

  // Process in batches of 5 to avoid rate limits
  for (let i = 0; i < businesses.length; i += 5) {
    const batch = businesses.slice(i, i + 5);

    const batchResults = await Promise.all(
      batch.map(async (biz) => {
        const website = await getWebsite(biz.placeId);
        const siteData = website ? await scrapeWebsite(website) : null;
        const analysis = await analyseBusiness(biz, siteData);
        const draftEmail = await generateEmail(biz, analysis);

        return {
          name: biz.name,
          address: biz.address,
          rating: biz.rating,
          website,
          score: analysis.score,
          scoreReason: analysis.scoreReason,
          whatTheyDo: analysis.whatTheyDo,
          gap: analysis.gap,
          emailHook: analysis.emailHook,
          draftEmail,
        } satisfies Prospect;
      })
    );

    prospects.push(...batchResults);
  }

  // Sort: hot > warm > skip
  prospects.sort(
    (a, b) => (scoreOrder[a.score] ?? 2) - (scoreOrder[b.score] ?? 2)
  );

  return prospects;
}
