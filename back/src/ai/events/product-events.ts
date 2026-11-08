export const PRODUCT_CREATED_EVENT = 'product.created';
export const PRODUCT_UPDATED_EVENT = 'product.updated';
export const PRODUCT_ACTIVATED_EVENT = 'product.activated';
export const PRODUCT_DEACTIVATED_EVENT = 'product.deactivated';
export const PRODUCT_DELETED_EVENT = 'product.deleted';

export type ProductCreatedEvent = {
  id: string;
  primaryImageUrl: string | null;
};

export type ProductUpdatedEvent = {
  id: string;
  primaryImageUrl: string | null;
  previousPrimaryImageUrl: string | null;
};

export type ProductStatusEvent = {
  id: string;
  primaryImageUrl: string | null;
};
