import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { ProductsModule } from 'src/products/products.module';
import { ProductVisualIndexListener } from './listeners/product-visual-index.listener';

@Module({
  imports: [ProductsModule],
  controllers: [AiController],
  providers: [AiService, ProductVisualIndexListener],
})
export class AiModule {}
