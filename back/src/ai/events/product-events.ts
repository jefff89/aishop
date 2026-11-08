export const PRODUCT_CREATED_EVENT = 'product.created';
export const PRODUCT_UPDATED_EVENT = 'product.updated';

export type ProductCreatedEvent = {
  id: string;
  primaryImageUrl: string | null;
};

export type ProductUpdatedEvent = {
  id: string;
  primaryImageUrl: string | null;
  previousPrimaryImageUrl: string | null;
};
