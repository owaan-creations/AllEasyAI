export interface Lead {
  id: string;
  name: string;
  phone: string;
  address: string;
  category: string;
  rating: number;
  reviews: number;
  mapsUrl: string;
  website?: string;
  whatsappUrl?: string;
  exactMapsUrl?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  plan: string;
  apiKey?: string;
  createdAt: number;
}

export interface UserUsage {
  leadsSearched: number;
  leadsResetAt: string;
  sitesCreated: number;
  sitesResetAt: string;
  callMinutesToday: number;
  callsResetAt: string;
}

export interface GeneratedSite {
  id: string;
  name: string;
  slug: string;
  phone: string;
  category: string;
  location: string;
  url: string;
  html: string;
  createdAt: number;
  editsUsed: number;
}

export interface PublicSite {
  id: string;
  name: string;
  html: string;
  ownerUid: string;
  createdAt: number;
}

export type AppStep =
  | 'dashboard'
  | 'leads'
  | 'pick'
  | 'brief'
  | 'build'
  | 'host'
  | 'practice'
  | 'edit'
  | 'settings';
