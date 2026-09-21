import type { UIDataTypes, UIMessage } from "ai";

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  primaryImageUrl: string;
  rating: string;
  reviewCount: number;
  isFeatured: boolean;
  isTrending: boolean;

  attributes: {
    cpu?: string;
    gpu?: string;
    ram?: string;
    brand?: string;
    color?: string;
    screen?: string;
    weight?: string;
    battery?: string;
    storage?: string;
    category?: string;
    resolution?: string;
  };

  price: string;

  recommendationScore: number;

  scoreBreakdown: Record<string, number>;
  attributeScores: Record<string, number>;
};

export type ChatDataParts = UIDataTypes & {
  products: Product[];
};

export type ChatMessageType = UIMessage<never, ChatDataParts>;
