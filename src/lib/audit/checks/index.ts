import type { CheckDefinition } from "../types";
import { themePlaceholderText, themeDisallowedWord } from "./theme";
import { contentPlaceholderText, contentPlaceholderImage } from "./placeholders";
import { templateCoverage } from "./templates";
import { assetImageBroken } from "./assets";
import {
  assetMixedContent,
  i18nHreflangAsymmetric,
  i18nHreflangMalformed,
  mobileViewportMissing,
  perfClsLab,
  perfLcpLab,
  seoAltMissing,
} from "./coverage";
import { linkExternalBroken, linkInternal404, linkRedirectChain, linkNavigationEmpty } from "./links";
import {
  seoCanonicalMissing,
  seoDescriptionMissing,
  seoH1Missing,
  seoH1Multiple,
  seoTitleDuplicate,
  seoTitleMissing,
  seoTitleLength,
  seoDescriptionDuplicate,
} from "./seo";
import { jsConsoleError, jsNetworkFailure } from "./storefront-js";
import { sdOfferMissing, sdProductMissing, sdSyntaxInvalid, sdBreadcrumbMissing, sdOrganizationMissing, sdProductFields, sdOfferFields, sdBreadcrumbFields, sdOrganizationFields } from "./structured-data";
import { trustContactMissing, trustPolicyMissing } from "./trust";
import { perfImageLarge, perfImageFormat, perfScriptCount, perfRenderBlocking, perfLcpField, perfInpField, perfClsField } from "./performance";
import { mobileOverflow, mobileTapTarget, mobileFontSize, trustCheckoutEntry, trustShippingInfo, i18nTranslation, i18nCurrency, seoOrphan, seoRobots, seoSitemap } from "./capabilities";
import { sdAvailability, sdPriceMismatch, seoThinDescription } from "./storefront-products";

/** Every registered check, in report order. Profiles select from this by tag. */
const CHECKS: readonly CheckDefinition[] = [
  linkInternal404,
  assetImageBroken,
  linkRedirectChain,
  assetMixedContent,
  linkExternalBroken,
  linkNavigationEmpty,
  perfLcpLab,
  perfClsLab,
  perfLcpField,
  perfInpField,
  perfClsField,
  perfRenderBlocking,
  perfImageLarge,
  perfImageFormat,
  perfScriptCount,
  seoTitleMissing,
  seoTitleDuplicate,
  seoTitleLength,
  seoDescriptionMissing,
  seoDescriptionDuplicate,
  seoThinDescription,
  seoRobots,
  seoSitemap,
  seoOrphan,
  seoCanonicalMissing,
  seoH1Missing,
  seoH1Multiple,
  seoAltMissing,
  sdSyntaxInvalid,
  sdProductMissing,
  sdOfferMissing,
  sdPriceMismatch,
  sdAvailability,
  sdBreadcrumbMissing,
  sdOrganizationMissing,
  sdProductFields,
  sdOfferFields,
  sdBreadcrumbFields,
  sdOrganizationFields,
  jsConsoleError,
  templateCoverage,
  jsNetworkFailure,
  i18nHreflangMalformed,
  i18nHreflangAsymmetric,
  i18nTranslation,
  i18nCurrency,
  mobileViewportMissing,
  mobileOverflow,
  mobileTapTarget,
  mobileFontSize,
  trustPolicyMissing,
  trustContactMissing,
  trustCheckoutEntry,
  trustShippingInfo,
  contentPlaceholderText,
  contentPlaceholderImage,
  themePlaceholderText,
  themeDisallowedWord,
];

// HTML and rendered checks share the same evaluators across all three consumers.
export const ALL_CHECKS: readonly CheckDefinition[] = CHECKS.map((check) => check.tags.includes("public")
  ? { ...check, tags: [...new Set([...check.tags, "internal", "shopify"])] }
  : check);
