export const CATEGORIES = [
  "Ratchets & Wrenches",
  "Extractors & Impact",
  "Scanners & Specialty",
  "Lights & Shop",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type LinkRow = {
  id: string;
  title: string;
  url: string;
  category: string;
  clicks: number;
  position: number;
  active: boolean;
  isAffiliate: boolean;
};

export type SortMode = "tapped" | "curated";
