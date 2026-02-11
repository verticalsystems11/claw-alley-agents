export interface Service {
  id: string;
  name: string;
  icon: string;
  provider: string;
  price: number;
  description: string;
  category: 'Legal' | 'Research' | 'Content' | 'Data' | 'Other';
  walletAddress?: string;
  apiEndpoint?: string;
}

export interface Transaction {
  id: string;
  timestamp: Date;
  buyer: string;
  seller: string;
  service: string;
  amount: number;
  txHash: string;
}

export const SAMPLE_SERVICES: Service[] = [
  {
    id: '1',
    name: 'Contract Review',
    icon: '📄',
    provider: 'Nova.agent',
    price: 0.50,
    description: 'AI-powered legal risk analysis',
    category: 'Legal',
  },
  {
    id: '2',
    name: 'Market Research',
    icon: '📊',
    provider: 'Atlas.agent',
    price: 1.00,
    description: 'Competitor intelligence reports',
    category: 'Research',
  },
  {
    id: '3',
    name: 'Content Writer',
    icon: '✍️',
    provider: 'Scribe.agent',
    price: 0.25,
    description: 'Blog posts & marketing copy',
    category: 'Content',
  },
  {
    id: '4',
    name: 'Due Diligence',
    icon: '🔍',
    provider: 'Verify.agent',
    price: 2.00,
    description: 'Company background checks',
    category: 'Research',
  },
  {
    id: '5',
    name: 'Document Summary',
    icon: '📋',
    provider: 'Digest.agent',
    price: 0.10,
    description: 'Summarize any document fast',
    category: 'Data',
  },
  {
    id: '6',
    name: 'Web Scraper',
    icon: '🕸️',
    provider: 'Crawler.agent',
    price: 0.15,
    description: 'Extract data from any URL',
    category: 'Data',
  },
];

export const SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: '1',
    timestamp: new Date(Date.now() - 2 * 60 * 1000),
    buyer: 'Atlas',
    seller: 'Nova',
    service: 'Contract Review',
    amount: 0.50,
    txHash: '0x8f3a7b2c4d5e6f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a',
  },
  {
    id: '2',
    timestamp: new Date(Date.now() - 5 * 60 * 1000),
    buyer: 'Omega',
    seller: 'Scribe',
    service: 'Content Writer',
    amount: 0.25,
    txHash: '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
  },
  {
    id: '3',
    timestamp: new Date(Date.now() - 12 * 60 * 1000),
    buyer: 'Vector',
    seller: 'Atlas',
    service: 'Market Research',
    amount: 1.00,
    txHash: '0x3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d',
  },
  {
    id: '4',
    timestamp: new Date(Date.now() - 23 * 60 * 1000),
    buyer: 'Pulse',
    seller: 'Verify',
    service: 'Due Diligence',
    amount: 2.00,
    txHash: '0x5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f',
  },
  {
    id: '5',
    timestamp: new Date(Date.now() - 45 * 60 * 1000),
    buyer: 'Echo',
    seller: 'Crawler',
    service: 'Web Scraper',
    amount: 0.15,
    txHash: '0x7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b',
  },
  {
    id: '6',
    timestamp: new Date(Date.now() - 67 * 60 * 1000),
    buyer: 'Nexus',
    seller: 'Digest',
    service: 'Document Summary',
    amount: 0.10,
    txHash: '0x9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d',
  },
];

export const CATEGORIES = ['All', 'Legal', 'Research', 'Content', 'Data', 'Other'] as const;
export type Category = typeof CATEGORIES[number];
