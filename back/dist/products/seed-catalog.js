"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedCatalog = seedCatalog;
const core_1 = require("@nestjs/core");
const typeorm_1 = require("@nestjs/typeorm");
const app_module_1 = require("../app.module");
const product_entity_1 = require("./product.entity");
const categories_entity_1 = require("../categories/categories.entity");
const PRODUCT_COUNT = 240;
const MIN_ACTIVE_FOR_SKIP = 200;
const CATEGORY_SEED = [
    { name: 'Apparel', slug: 'apparel' },
    { name: 'Electronics', slug: 'electronics' },
    { name: 'Home & Kitchen', slug: 'home-kitchen' },
    { name: 'Outdoors', slug: 'outdoors' },
    { name: 'Beauty', slug: 'beauty' },
    { name: 'Toys & Games', slug: 'toys-games' },
    { name: 'Books', slug: 'books' },
    { name: 'Sports', slug: 'sports' },
];
function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const ADJECTIVES = [
    'Rustic',
    'Sleek',
    'Vintage',
    'Modern',
    'Compact',
    'Premium',
    'Handcrafted',
    'Ergonomic',
    'Lightweight',
    'Durable',
    'Classic',
    'Refined',
    'Portable',
    'Elegant',
    'Bold',
    'Minimal',
];
const MATERIALS = [
    'Cotton',
    'Steel',
    'Bamboo',
    'Leather',
    'Ceramic',
    'Wooden',
    'Glass',
    'Aluminum',
    'Linen',
    'Carbon',
];
const NOUNS = [
    'Chair',
    'Lamp',
    'Mug',
    'Backpack',
    'Headphones',
    'Notebook',
    'Bottle',
    'Jacket',
    'Speaker',
    'Watch',
    'Keyboard',
    'Sneakers',
    'Blanket',
    'Wallet',
    'Planter',
    'Knife',
];
function slugify(value) {
    return value
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
async function ensureCategories(categoryRepo) {
    let created = 0;
    let existing = 0;
    for (const seed of CATEGORY_SEED) {
        const found = await categoryRepo.findOne({ where: { slug: seed.slug } });
        if (found) {
            existing++;
            continue;
        }
        const category = categoryRepo.create({ name: seed.name, slug: seed.slug });
        await categoryRepo.save(category);
        created++;
    }
    return { created, existing };
}
async function backfillProductCategories(productRepo, categoryRepo) {
    const categories = await categoryRepo.find({ order: { slug: 'ASC' } });
    if (categories.length === 0)
        return 0;
    const orphans = (await productRepo.find({ relations: { category: true } }))
        .filter((product) => !product.category)
        .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    orphans.forEach((product, index) => {
        product.category = categories[index % categories.length];
    });
    if (orphans.length > 0) {
        await productRepo.save(orphans, { chunk: 50 });
    }
    return orphans.length;
}
function buildProducts() {
    const rand = mulberry32(20260607);
    const DISTINCT_DAYS = 48;
    const windowEnd = Date.UTC(2026, 5, 1);
    const DAY_MS = 24 * 60 * 60 * 1000;
    const rows = [];
    for (let i = 0; i < PRODUCT_COUNT; i++) {
        const adjective = ADJECTIVES[Math.floor(rand() * ADJECTIVES.length)];
        const material = MATERIALS[Math.floor(rand() * MATERIALS.length)];
        const noun = NOUNS[Math.floor(rand() * NOUNS.length)];
        const name = `${adjective} ${material} ${noun}`;
        const slug = `${slugify(name)}-${String(i + 1).padStart(4, '0')}`;
        const basePrice = Math.round((5 + rand() * 895) * 100) / 100;
        const dayOffset = i % DISTINCT_DAYS;
        const createdAt = new Date(windowEnd - dayOffset * DAY_MS);
        const hasRating = rand() < 0.8;
        const hasReview = rand() < 0.8;
        const hasImage = rand() < 0.9;
        rows.push({
            name,
            slug,
            basePrice,
            isActive: true,
            isFeatured: rand() < 0.2,
            isTrending: rand() < 0.2,
            rating: hasRating ? Math.round((1 + rand() * 4) * 100) / 100 : null,
            reviewCount: hasReview ? Math.floor(rand() * 4000) : null,
            primaryImageUrl: hasImage
                ? `https://picsum.photos/seed/${slug}/600/600`
                : null,
            createdAt,
        });
    }
    return rows;
}
async function seedCatalog() {
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule, {
        logger: ['error', 'warn'],
    });
    try {
        const productRepo = app.get((0, typeorm_1.getRepositoryToken)(product_entity_1.Product));
        const categoryRepo = app.get((0, typeorm_1.getRepositoryToken)(categories_entity_1.Category));
        const categoryResult = await ensureCategories(categoryRepo);
        console.log(`[seed] categories: ${categoryResult.created} created, ${categoryResult.existing} already present`);
        const backfilledExisting = await backfillProductCategories(productRepo, categoryRepo);
        if (backfilledExisting > 0) {
            console.log(`[seed] categories: assigned a category to ${backfilledExisting} existing product(s)`);
        }
        const activeCount = await productRepo.count({ where: { isActive: true } });
        if (activeCount >= MIN_ACTIVE_FOR_SKIP) {
            console.log(`[seed] products: ${activeCount} active rows already present (>= ${MIN_ACTIVE_FOR_SKIP}) — skipping product insert (idempotent).`);
            const distinctDays = await productRepo
                .createQueryBuilder('product')
                .select('COUNT(DISTINCT product.createdAt)', 'distinct')
                .where('product.isActive = :active', { active: true })
                .getRawOne();
            console.log(`[seed] summary: active=${activeCount}, distinctCreatedAt=${distinctDays?.distinct ?? '?'} (collisions exercise the keyset tiebreaker).`);
            return;
        }
        const rows = buildProducts();
        const entities = rows.map((row) => productRepo.create(row));
        await productRepo.save(entities, { chunk: 50 });
        const backfilledNew = await backfillProductCategories(productRepo, categoryRepo);
        const newActive = await productRepo.count({ where: { isActive: true } });
        const featured = await productRepo.count({
            where: { isActive: true, isFeatured: true },
        });
        const trending = await productRepo.count({
            where: { isActive: true, isTrending: true },
        });
        const distinctDays = await productRepo
            .createQueryBuilder('product')
            .select('COUNT(DISTINCT product.createdAt)', 'distinct')
            .where('product.isActive = :active', { active: true })
            .getRawOne();
        console.log(`[seed] products: inserted ${entities.length} rows (category assigned to ${backfilledNew}). summary: active=${newActive}, featured=${featured}, trending=${trending}, distinctCreatedAt=${distinctDays?.distinct ?? '?'}.`);
    }
    finally {
        await app.close();
    }
}
if (typeof require !== 'undefined' && require.main === module) {
    seedCatalog()
        .then(() => {
        console.log('[seed] done.');
        process.exit(0);
    })
        .catch((err) => {
        console.error('[seed] failed:', err);
        process.exit(1);
    });
}
//# sourceMappingURL=seed-catalog.js.map