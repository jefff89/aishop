"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const typeorm_1 = require("@nestjs/typeorm");
const config_1 = require("@nestjs/config");
const throttler_1 = require("@nestjs/throttler");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const users_module_1 = require("./users/users.module");
const user_entity_1 = require("./users/user.entity");
const reports_module_1 = require("./reports/reports.module");
const report_entity_1 = require("./reports/report.entity");
const roles_module_1 = require("./roles/roles.module");
const role_entity_1 = require("./roles/role.entity");
const products_module_1 = require("./products/products.module");
const product_variants_module_1 = require("./product_variants/product_variants.module");
const categories_module_1 = require("./categories/categories.module");
const carts_module_1 = require("./carts/carts.module");
const orders_module_1 = require("./orders/orders.module");
const addresses_module_1 = require("./addresses/addresses.module");
const addresses_entity_1 = require("./addresses/addresses.entity");
const orders_entity_1 = require("./orders/orders.entity");
const product_entity_1 = require("./products/product.entity");
const product_variant_entity_1 = require("./product_variants/product-variant.entity");
const categories_entity_1 = require("./categories/categories.entity");
const carts_entity_1 = require("./carts/carts.entity");
const cart_item_entity_1 = require("./carts/cart-item.entity");
const tags_module_1 = require("./tags/tags.module");
const tags_entity_1 = require("./tags/tags.entity");
const ai_module_1 = require("./ai/ai.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({ isGlobal: true }),
            throttler_1.ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
            typeorm_1.TypeOrmModule.forRootAsync({
                inject: [config_1.ConfigService],
                useFactory: (config) => ({
                    type: 'postgres',
                    host: config.getOrThrow('DB_HOST'),
                    port: config.getOrThrow('DB_PORT'),
                    username: config.getOrThrow('DB_USER'),
                    password: config.getOrThrow('DB_PASS'),
                    database: config.getOrThrow('DB_NAME'),
                    entities: [
                        user_entity_1.User,
                        report_entity_1.Report,
                        role_entity_1.Role,
                        addresses_entity_1.Address,
                        orders_entity_1.Order,
                        orders_entity_1.OrderLineItem,
                        product_entity_1.Product,
                        product_variant_entity_1.ProductVariant,
                        categories_entity_1.Category,
                        tags_entity_1.Tag,
                        carts_entity_1.Cart,
                        cart_item_entity_1.CartItem,
                    ],
                    synchronize: true,
                }),
            }),
            users_module_1.UsersModule,
            reports_module_1.ReportsModule,
            roles_module_1.RolesModule,
            products_module_1.ProductsModule,
            product_variants_module_1.ProductVariantsModule,
            categories_module_1.CategoriesModule,
            carts_module_1.CartsModule,
            orders_module_1.OrdersModule,
            addresses_module_1.AddressesModule,
            tags_module_1.TagsModule,
            ai_module_1.AiModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [
            app_service_1.AppService,
            { provide: core_1.APP_GUARD, useClass: throttler_1.ThrottlerGuard },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map