"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CartsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const carts_entity_1 = require("./carts.entity");
const cart_item_entity_1 = require("./cart-item.entity");
const product_entity_1 = require("../products/product.entity");
const product_variant_entity_1 = require("../product_variants/product-variant.entity");
const contract_1 = require("@shared/contract");
const round2 = (n) => Math.round(n * 100) / 100;
const toNumber = (value) => value == null ? 0 : Number(value);
let CartsService = class CartsService {
    cartRepo;
    cartItemRepo;
    productRepo;
    variantRepo;
    constructor(cartRepo, cartItemRepo, productRepo, variantRepo) {
        this.cartRepo = cartRepo;
        this.cartItemRepo = cartItemRepo;
        this.productRepo = productRepo;
        this.variantRepo = variantRepo;
    }
    async getCart(userId) {
        const cart = await this.findCart(userId);
        if (!cart) {
            return (0, contract_1.emptyCart)();
        }
        return this.toContract(cart);
    }
    async addItem(userId, dto) {
        const product = await this.productRepo.findOneBy({
            id: dto.productId,
            isActive: true,
        });
        if (!product) {
            throw new common_1.NotFoundException('product not found');
        }
        let variant = null;
        if (dto.variantId) {
            variant = await this.variantRepo.findOne({
                where: { id: dto.variantId, isActive: true },
                relations: { product: true },
            });
            if (!variant || variant.product?.id !== product.id) {
                throw new common_1.NotFoundException('variant not found for product');
            }
        }
        const unitPrice = await this.resolveUnitPrice(product, variant);
        const cart = await this.getOrCreateCart(userId);
        const existing = await this.cartItemRepo.findOneBy({
            cartId: cart.id,
            productId: product.id,
            variantId: variant ? variant.id : (0, typeorm_2.IsNull)(),
        });
        if (existing) {
            existing.quantity += dto.quantity;
            await this.cartItemRepo.save(existing);
        }
        else {
            await this.cartItemRepo.save(this.cartItemRepo.create({
                cartId: cart.id,
                productId: product.id,
                variantId: variant ? variant.id : null,
                quantity: dto.quantity,
                unitPrice,
                discountPrice: null,
            }));
        }
        return this.getCart(userId);
    }
    async updateItemQuantity(userId, itemId, quantity) {
        const item = await this.findOwnedItem(userId, itemId);
        item.quantity = quantity;
        await this.cartItemRepo.save(item);
        return this.getCart(userId);
    }
    async removeItem(userId, itemId) {
        const item = await this.findOwnedItem(userId, itemId);
        await this.cartItemRepo.remove(item);
        return this.getCart(userId);
    }
    async clearCart(userId) {
        const cart = await this.findCart(userId);
        if (!cart) {
            return (0, contract_1.emptyCart)();
        }
        await this.cartItemRepo.delete({ cartId: cart.id });
        return this.getCart(userId);
    }
    async findCart(userId) {
        return this.cartRepo.findOne({
            where: { userId },
            relations: { items: { product: true, variant: true } },
        });
    }
    async getOrCreateCart(userId) {
        const cart = await this.findCart(userId);
        if (cart) {
            return cart;
        }
        return this.cartRepo.save(this.cartRepo.create({ userId }));
    }
    async findOwnedItem(userId, itemId) {
        const cart = await this.findCart(userId);
        if (!cart) {
            throw new common_1.NotFoundException('cart item not found');
        }
        const item = await this.cartItemRepo.findOneBy({
            id: itemId,
            cartId: cart.id,
        });
        if (!item) {
            throw new common_1.NotFoundException('cart item not found');
        }
        return item;
    }
    async resolveUnitPrice(product, variant) {
        if (variant) {
            return round2(toNumber(variant.price));
        }
        if (product.basePrice != null) {
            return round2(toNumber(product.basePrice));
        }
        const variants = await this.variantRepo.find({
            where: { product: { id: product.id }, isActive: true },
            select: { price: true },
        });
        if (variants.length === 0) {
            throw new common_1.BadRequestException('product has no purchasable price');
        }
        return round2(Math.min(...variants.map((candidate) => toNumber(candidate.price))));
    }
    toContract(cart) {
        const items = (cart.items ?? []).map((item) => {
            const unitPrice = round2(toNumber(item.unitPrice));
            const discountPrice = item.discountPrice == null
                ? null
                : round2(toNumber(item.discountPrice));
            const effective = discountPrice ?? unitPrice;
            return {
                id: item.id,
                productId: item.productId,
                variantId: item.variantId ?? null,
                name: item.product?.name ?? '',
                slug: item.product?.slug ?? '',
                imageUrl: item.product?.primaryImageUrl ?? null,
                unitPrice,
                discountPrice,
                quantity: item.quantity,
                lineTotal: round2(effective * item.quantity),
                stock: item.variant?.stock ?? item.product?.totalStock ?? null,
            };
        });
        const subtotal = round2(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
        const total = round2(items.reduce((sum, item) => sum + item.lineTotal, 0));
        const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
        return contract_1.CartSchema.parse({
            id: cart.id,
            items,
            itemCount,
            subtotal,
            total,
        });
    }
};
exports.CartsService = CartsService;
exports.CartsService = CartsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(carts_entity_1.Cart)),
    __param(1, (0, typeorm_1.InjectRepository)(cart_item_entity_1.CartItem)),
    __param(2, (0, typeorm_1.InjectRepository)(product_entity_1.Product)),
    __param(3, (0, typeorm_1.InjectRepository)(product_variant_entity_1.ProductVariant)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], CartsService);
//# sourceMappingURL=carts.service.js.map