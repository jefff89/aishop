"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CartsModule = void 0;
const common_1 = require("@nestjs/common");
const carts_controller_1 = require("./carts.controller");
const carts_service_1 = require("./carts.service");
const typeorm_1 = require("@nestjs/typeorm");
const carts_entity_1 = require("./carts.entity");
const cart_item_entity_1 = require("./cart-item.entity");
const product_entity_1 = require("../products/product.entity");
const product_variant_entity_1 = require("../product_variants/product-variant.entity");
let CartsModule = class CartsModule {
};
exports.CartsModule = CartsModule;
exports.CartsModule = CartsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([carts_entity_1.Cart, cart_item_entity_1.CartItem, product_entity_1.Product, product_variant_entity_1.ProductVariant]),
        ],
        controllers: [carts_controller_1.CartsController],
        providers: [carts_service_1.CartsService],
    })
], CartsModule);
//# sourceMappingURL=carts.module.js.map