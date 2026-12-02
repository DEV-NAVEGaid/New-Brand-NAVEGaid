"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import type { PlatformId } from "@/lib/data/pricing-wizard";
import {
  CALCULATOR_CONFIG,
  ADDON_OPTIONS,
  WIX_TIERS,
} from "@/lib/data/pricing-wizard";

const VALID_PLATFORMS: ReadonlySet<PlatformId> = new Set([
  "shopify",
  "wordpress",
  "wix",
  "custom",
]);

interface WizardState {
  selectedPlatform: PlatformId | null;
  // Wix
  wixTier: string;
  // Calculator
  additionalPages: string[];
  productImportCount: number;
  pluginSetupCount: number;
  selectedAddons: string[];
}

export function usePricingWizard() {
  const [state, setState] = useState<WizardState>({
    selectedPlatform: null,
    wixTier: "standard",
    additionalPages: [],
    productImportCount: 0,
    pluginSetupCount: 0,
    selectedAddons: [],
  });

  const selectPlatform = useCallback((id: PlatformId) => {
    setState((prev) => ({
      ...prev,
      selectedPlatform: id,
      // Reset calculator state on platform change
      additionalPages: [],
      productImportCount: 0,
      pluginSetupCount: 0,
      selectedAddons: [],
      wixTier: "standard",
    }));
  }, []);

  // Pre-select platform from `?platform=` query param so deep links from the
  // chatbot land on the right step. Mount-only — later URL changes don't reset
  // a user's in-progress configuration.
  const searchParams = useSearchParams();
  useEffect(() => {
    const param = searchParams?.get("platform");
    if (param && VALID_PLATFORMS.has(param as PlatformId)) {
      selectPlatform(param as PlatformId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectWixTier = useCallback((tierId: string) => {
    setState((prev) => ({ ...prev, wixTier: tierId }));
  }, []);

  const toggleAdditionalPage = useCallback((pageId: string) => {
    setState((prev) => ({
      ...prev,
      additionalPages: prev.additionalPages.includes(pageId)
        ? prev.additionalPages.filter((id) => id !== pageId)
        : [...prev.additionalPages, pageId],
    }));
  }, []);

  const setProductImportCount = useCallback((count: number) => {
    setState((prev) => ({ ...prev, productImportCount: count }));
  }, []);

  const setPluginSetupCount = useCallback((count: number) => {
    setState((prev) => ({ ...prev, pluginSetupCount: count }));
  }, []);

  const toggleAddon = useCallback((addonId: string) => {
    setState((prev) => ({
      ...prev,
      selectedAddons: prev.selectedAddons.includes(addonId)
        ? prev.selectedAddons.filter((id) => id !== addonId)
        : [...prev.selectedAddons, addonId],
    }));
  }, []);

  const reset = useCallback(() => {
    setState({
      selectedPlatform: null,
      wixTier: "standard",
      additionalPages: [],
      productImportCount: 0,
      pluginSetupCount: 0,
      selectedAddons: [],
    });
  }, []);

  const applySnapshot = useCallback((snapshot: WizardState) => {
    setState(snapshot);
  }, []);

  const estimatedPrice = useMemo(() => {
    const { selectedPlatform } = state;
    if (!selectedPlatform) return 0;

    // Wix: just tier price
    if (selectedPlatform === "wix") {
      const tier = WIX_TIERS.find((t) => t.id === state.wixTier);
      return tier?.price ?? 300;
    }

    // Custom: no calculator
    if (selectedPlatform === "custom") return 0;

    // Shopify/WordPress: full calculator
    const config = CALCULATOR_CONFIG[selectedPlatform];
    let total = config.basePrice;

    // Additional pages
    total += state.additionalPages.length * config.additionalPagePrice;

    // Product import
    if (state.productImportCount > 0) {
      const tier = config.productImportTiers.find(
        (t) => state.productImportCount <= t.maxProducts,
      );
      if (tier) total += tier.price;
    }

    // Plugin setup
    total += state.pluginSetupCount * config.pluginPrice;

    // Add-ons
    state.selectedAddons.forEach((addonId) => {
      const addon = ADDON_OPTIONS.find((a) => a.id === addonId);
      if (addon) total += addon.price;
    });

    return total;
  }, [state]);

  // Determine which steps are visible
  const hasCalculator =
    state.selectedPlatform === "shopify" ||
    state.selectedPlatform === "wordpress";

  return {
    ...state,
    selectPlatform,
    selectWixTier,
    toggleAdditionalPage,
    setProductImportCount,
    setPluginSetupCount,
    toggleAddon,
    reset,
    applySnapshot,
    estimatedPrice,
    hasCalculator,
  };
}
