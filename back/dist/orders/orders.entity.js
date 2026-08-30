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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderLineItem = exports.Order = void 0;
const typeorm_1 = require("typeorm");
const addresses_entity_1 = require("../addresses/addresses.entity");
const decimalTransformer = {
    to: (value) => (value === null ? null : value),
    from: (value) => (value === null ? null : parseFloat(value)),
};
let Order = class Order {
    id;
    userId;
    user;
    totalAmount;
    status;
    shippingAddress;
    trackingNumber;
    lineItems;
    billingAddress;
    shippingAddressSnapshot;
    createdAt;
    updatedAt;
};
exports.Order = Order;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], Order.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], Order.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)('User', { onDelete: 'SET NULL' }),
    (0, typeorm_1.JoinColumn)({ name: 'userId' }),
    __metadata("design:type", Object)
], Order.prototype, "user", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'decimal',
        precision: 10,
        scale: 2,
        name: 'total_amount',
        transformer: decimalTransformer,
    }),
    __metadata("design:type", Number)
], Order.prototype, "totalAmount", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 20 }),
    __metadata("design:type", String)
], Order.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'json' }),
    __metadata("design:type", Object)
], Order.prototype, "shippingAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', nullable: true }),
    __metadata("design:type", String)
], Order.prototype, "trackingNumber", void 0);
__decorate([
    (0, typeorm_1.OneToMany)('OrderLineItem', (lineItem) => lineItem.order, {
        cascade: true,
    }),
    __metadata("design:type", Array)
], Order.prototype, "lineItems", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)('Address'),
    (0, typeorm_1.JoinColumn)({ name: 'billing_address_id' }),
    __metadata("design:type", addresses_entity_1.Address)
], Order.prototype, "billingAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'json', nullable: true }),
    __metadata("design:type", Object)
], Order.prototype, "shippingAddressSnapshot", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], Order.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)(),
    __metadata("design:type", Date)
], Order.prototype, "updatedAt", void 0);
exports.Order = Order = __decorate([
    (0, typeorm_1.Entity)(),
    (0, typeorm_1.Index)(['userId', 'status']),
    (0, typeorm_1.Check)('CHK_order_total_non_negative', 'total_amount >= 0')
], Order);
let OrderLineItem = class OrderLineItem {
    id;
    order;
    productId;
    product;
    variantId;
    variant;
    quantity;
    unitPrice;
    totalPrice;
    createdAt;
    updatedAt;
};
exports.OrderLineItem = OrderLineItem;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], OrderLineItem.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Order, (order) => order.lineItems, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'order_id' }),
    __metadata("design:type", Order)
], OrderLineItem.prototype, "order", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], OrderLineItem.prototype, "productId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)('Product', { onDelete: 'RESTRICT' }),
    (0, typeorm_1.JoinColumn)({ name: 'productId' }),
    __metadata("design:type", Function)
], OrderLineItem.prototype, "product", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], OrderLineItem.prototype, "variantId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)('ProductVariant', { onDelete: 'RESTRICT' }),
    (0, typeorm_1.JoinColumn)({ name: 'variantId' }),
    __metadata("design:type", Object)
], OrderLineItem.prototype, "variant", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], OrderLineItem.prototype, "quantity", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'decimal',
        precision: 10,
        scale: 2,
        transformer: decimalTransformer,
    }),
    __metadata("design:type", Number)
], OrderLineItem.prototype, "unitPrice", void 0);
__decorate([
    (0, typeorm_1.Column)({
        type: 'decimal',
        precision: 10,
        scale: 2,
        transformer: decimalTransformer,
    }),
    __metadata("design:type", Number)
], OrderLineItem.prototype, "totalPrice", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], OrderLineItem.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)(),
    __metadata("design:type", Date)
], OrderLineItem.prototype, "updatedAt", void 0);
exports.OrderLineItem = OrderLineItem = __decorate([
    (0, typeorm_1.Entity)(),
    (0, typeorm_1.Check)('CHK_orderline_quantity_positive', 'quantity > 0'),
    (0, typeorm_1.Index)(['order']),
    (0, typeorm_1.Index)(['productId']),
    (0, typeorm_1.Index)(['variantId'])
], OrderLineItem);
//# sourceMappingURL=orders.entity.js.map