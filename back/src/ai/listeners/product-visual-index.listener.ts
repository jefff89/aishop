// This listener:
// - Reacts to product.created.
// - Skips products without a primary image.
// - Calls your existing AiService.indexProductImage().
// - Logs indexing failures without undoing successful product creation.

import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import { AiService } from '../ai.service';

import {
  PRODUCT_CREATED_EVENT,
  PRODUCT_UPDATED_EVENT,
  PRODUCT_ACTIVATED_EVENT,
  PRODUCT_DEACTIVATED_EVENT,
  PRODUCT_DELETED_EVENT,
  type ProductCreatedEvent,
  type ProductUpdatedEvent,
  type ProductStatusEvent,
} from '../events/product-events';

@Injectable()
export class ProductVisualIndexListener {
  private readonly logger = new Logger(ProductVisualIndexListener.name);

  constructor(private readonly aiService: AiService) {}

  @OnEvent(PRODUCT_CREATED_EVENT, { async: true })
  async handleProductCreated(event: ProductCreatedEvent): Promise<void> {
    if (!event.primaryImageUrl) {
      return;
    }

    try {
      await this.aiService.indexProductImage({
        product_id: event.id,
        image_url: event.primaryImageUrl,
        is_primary: true,
      });

      this.logger.log(`Visual image indexed for product ${event.id}`);
    } catch (error) {
      this.logger.error(
        `Failed to index visual image for product ${event.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  @OnEvent(PRODUCT_UPDATED_EVENT, { async: true })
  async handleProductUpdated(event: ProductUpdatedEvent): Promise<void> {
    try {
      // If the primary image was removed, delete its visual index.
      if (!event.primaryImageUrl) {
        await this.aiService.deleteProductImageIndex(event.id);

        this.logger.log(`Visual image index deleted for product ${event.id}`);

        return;
      }

      // Index the new primary image.
      await this.aiService.indexProductImage({
        product_id: event.id,
        image_url: event.primaryImageUrl,
        is_primary: true,
      });

      this.logger.log(`Visual image re-indexed for product ${event.id}`);
    } catch (error) {
      this.logger.error(
        `Failed to update visual image index for product ${event.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  @OnEvent(PRODUCT_ACTIVATED_EVENT, { async: true })
  async handleProductActivated(event: ProductStatusEvent): Promise<void> {
    if (!event.primaryImageUrl) {
      return;
    }

    try {
      await this.aiService.indexProductImage({
        product_id: event.id,
        image_url: event.primaryImageUrl,
        is_primary: true,
      });

      this.logger.log(`Visual image indexed for activated product ${event.id}`);
    } catch (error) {
      this.logger.error(
        `Failed to index activated product ${event.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  @OnEvent(PRODUCT_DEACTIVATED_EVENT, { async: true })
  async handleProductDeactivated(event: ProductStatusEvent): Promise<void> {
    try {
      await this.aiService.deleteProductImageIndex(event.id);

      this.logger.log(
        `Visual image index deleted for deactivated product ${event.id}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to delete visual index for deactivated product ${event.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  @OnEvent(PRODUCT_DELETED_EVENT, { async: true })
  async handleProductDeleted(event: { id: string }): Promise<void> {
    try {
      await this.aiService.deleteProductImageIndex(event.id);

      this.logger.log(
        `Visual image index deleted for removed product ${event.id}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to delete visual index for removed product ${event?.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
