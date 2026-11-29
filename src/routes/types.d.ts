import BrowsersHelper from "../browser.ts";
import { BrowserName, Browsers, CompatData, CompatResult, SimpleSupportStatement, ValidFeatures } from "../types.d.ts";

export type { CompatData };

export type FeatureConfig = { [K in ValidFeatures]: { name: string } };

export type ResponseType = 'csv' | 'html' | 'rss' | 'xml';

export type BrowserStateEntry = Partial<SimpleSupportStatement> & {
  date_added?: string;
  date_removed?: string;
  name?: string;
};

export type BrowserState = Partial<Record<BrowserName, BrowserStateEntry>>;

export type WhenRender = {
  bcd: CompatData,
  browsers: Browsers,
  helper: BrowsersHelper,
  browserList: string,
  selectedBrowsers: Set<BrowserName>,
  selectedFeatures: Set<ValidFeatures> | null,
  features: CompatResult[],
  all?: BrowserState,
  featureConfig: FeatureConfig,
  warnings: string[],
  submitted: boolean | null
};
