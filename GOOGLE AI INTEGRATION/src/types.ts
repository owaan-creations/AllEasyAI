export interface Lead {
  id: string;
  name: string;
  phone: string;
  whatsappUrl: string;
  mapsUrl: string;
  address?: string;
  category: string;
  location: string;
  rating?: string;
  scrapedAt: string;
}

export interface WebPrompt {
  leadId: string;
  businessName: string;
  businessType: string;
  location: string;
  whatsappUrl: string;
  mapsUrl: string;
  phone: string;
  promptText: string;
  createdAt: string;
}

export interface HostedSite {
  id: string; // usually URL slug like 'alex-roofings'
  businessName: string;
  html: string;
  deployedAt: string;
  urlPath: string; // e.g. '/sites/alex-roofings'
}

export interface CallMessage {
  sender: 'user' | 'lead';
  text: string;
  timestamp: string;
}

export interface CallSession {
  leadId: string;
  leadName: string;
  businessName: string;
  isActive: boolean;
  messages: CallMessage[];
}
