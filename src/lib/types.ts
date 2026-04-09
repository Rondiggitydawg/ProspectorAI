export interface Business {
  placeId: string;
  name: string;
  address: string;
  rating: number | null;
  userRatingsTotal: number | null;
}

export interface SiteData {
  url: string;
  title: string;
  description: string;
  hasContact: boolean;
  hasBooking: boolean;
  likelyOutdated: boolean;
  loadFailed: boolean;
}

export interface Analysis {
  score: "hot" | "warm" | "skip";
  scoreReason: string;
  whatTheyDo: string;
  gap: string;
  emailHook: string;
}

export interface Prospect {
  name: string;
  address: string;
  rating: number | null;
  website: string | null;
  score: "hot" | "warm" | "skip";
  scoreReason: string;
  whatTheyDo: string;
  gap: string;
  emailHook: string;
  draftEmail: string;
}
