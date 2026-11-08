import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Patch,
  Query,
  UseGuards,
  Delete,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dtos/create-product.dto';
import { CatalogQueryDto } from './dtos/catalog-query.dto';
import { UpdateProductDto } from './dtos/update-product.dto';
import { JwtAuthGuard } from 'src/users/auth/guards/jwt-auth.guard';
import { AdminGuard } from 'src/guards/admin.gurad';
import { InvalidCursorError } from '@shared/contract';
import { ProductSearchQueryDto } from './dtos/product-search-query.dto';
import { UpdateProductStatusDto } from './dtos/update-product-status.dto';

@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  // Public catalog read (Security V2 — no guard). A tampered/garbage cursor
  // surfaces as a 400, not a malformed query or an empty 200 (T-06-01).
  // NOTE: the parameterised detail route (GET /products/:slug) is declared LAST,
  // after every static segment below, so it can never shadow them.
  @Get()
  async list(@Query() query: CatalogQueryDto) {
    try {
      return await this.productsService.findCatalogPage(query);
    } catch (err) {
      if (err instanceof InvalidCursorError) {
        throw new BadRequestException('invalid cursor');
      }
      throw err;
    }
  }

  // Public feed-rail reads (Security V2 — no guard). Static path segments, so
  // they do NOT collide with the parameter-less base @Get() list above. Each
  // returns a plain, bounded array structurally separate from the cursor stream
  // (CAT-04). The global ThrottlerGuard rate-limits these (T-06-05). The `limit`
  // query param is re-clamped inside the service via boundRailLimit.
  @Get('featured')
  async featured(@Query('limit') limit?: string) {
    return this.productsService.findFeaturedProducts({
      limit: limit != null ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('trending')
  async trending(@Query('limit') limit?: string) {
    return this.productsService.findTrendingProducts({
      limit: limit != null ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('categories')
  async categories() {
    return this.productsService.findCategories();
  }

  @Post()
  @UseGuards(JwtAuthGuard, AdminGuard)
  async createProduct(@Body() body: CreateProductDto) {
    await this.productsService.create(body);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto);
  }

  @Patch(':id/status')
  async updateProductStatus(
    @Param('id') id: string,
    @Body() dto: UpdateProductStatusDto,
  ) {
    return this.productsService.setProductActive(id, dto.isActive);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }

  @Get('search')
  async search(@Query() query: ProductSearchQueryDto) {
    return this.productsService.searchProducts(query);
  }

  @Get('knowledge')
  async knowledge() {
    return this.productsService.findKnowledgeDocuments();
  }

  @Get('visual-index-catalog')
  async getVisualIndexCatalog() {
    return this.productsService.findVisualIndexCatalog();
  }

  // Public product detail (Security V2 — no guard) behind the product page.
  // Declared LAST on purpose: Nest registers routes in declaration order, so
  // every static segment above ('featured' / 'trending' / 'categories' /
  // 'search' / 'knowledge') is matched first and this :slug param can never
  // shadow one of them. An unknown, inactive, or price-less slug is a 404 —
  // never a malformed or empty 200.
  @Get(':slug')
  async detail(@Param('slug') slug: string) {
    return this.productsService.findProductDetail(slug);
  }
}
