import { fill, OUTREACH_COPY, outreachLanguage, type OutreachLanguage } from "@/lib/email-templates/outreachCopy";
import type { Lead } from "./leads";

// No server imports: the admin's email preview (OutreachPanel) uses these in the browser.

/**
 * "4.8 stars from 120 reviews" from the lead's Google rating, in the email's language ("4,8 Sternen aus 120
 * Bewertungen"), or null when the sheet has no rating.
 */
export function ratingLine(lead: Lead, language: OutreachLanguage = outreachLanguage(lead)): string | null {
  const rating = lead.rating?.trim().replace(",", ".");
  if (!rating || !Number.isFinite(Number(rating))) return null;
  const copy = OUTREACH_COPY[language];
  const stars = copy.decimalComma ? rating.replace(".", ",") : rating;
  const reviews = Number(lead.reviews_count?.trim().replace(/[.,\s]/g, ""));
  return reviews > 0 ? fill(copy.starsReviews, { stars, reviews: String(reviews) }) : fill(copy.stars, { stars });
}

/**
 * The aside in the HTML email's "We came across {business} on Google {personal line} but couldn't find a website
 * for you" (Saleshandy's "Personal Line 1" field), dashes included: "— rated 4.8 stars from 120 reviews —", or
 * "" without a rating. An empty field leaves two spaces, which HTML shows as one: "on Google but couldn't…".
 * In the lead's language, like the sequence step it is sent with. No < or >: Saleshandy empties every field of a
 * prospect when one has HTML.
 */
export function personalLine(lead: Lead, language: OutreachLanguage = outreachLanguage(lead)): string {
  const rating = ratingLine(lead, language);
  return rating ? fill(OUTREACH_COPY[language].rated, { rating: rating.replace(/[<>]/g, "") }) : "";
}
