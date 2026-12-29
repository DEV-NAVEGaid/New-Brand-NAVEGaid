import { describe, expect, it } from "vitest";
import { googleConsent, NO_CONSENT, readConsent } from "./consent";

const cookie = (value: string) => `other=1; cookieyes-consent=${value}; last=2`;

describe("cookie consent", () => {
  it("is denied until the visitor chooses", () => {
    expect(readConsent("")).toEqual(NO_CONSENT);
    expect(readConsent(cookie("consentid:x,consent:,action:,necessary:,functional:,analytics:,advertisement:"))).toEqual(NO_CONSENT);
  });

  it("follows each category, also when the cookie is URL-encoded", () => {
    const value = "consentid:x,consent:yes,action:yes,necessary:yes,functional:no,analytics:yes,advertisement:no";
    const expected = { functional: false, analytics: true, advertisement: false };
    expect(readConsent(cookie(value))).toEqual(expected);
    expect(readConsent(cookie(encodeURIComponent(value)))).toEqual(expected);
  });

  it("keeps advertising denied when only analytics is accepted", () => {
    expect(googleConsent({ functional: false, analytics: true, advertisement: false })).toMatchObject({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  });
});
