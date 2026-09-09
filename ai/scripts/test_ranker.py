from app.services.ranking import rank_products


products = [
    {
        "id": "1",
        "name": "Laptop A",
        "price": "700",
        "rating": "4.8",
        "reviewCount": 500,
    },
    {
        "id": "2",
        "name": "Laptop B",
        "price": "600",
        "rating": "4.5",
        "reviewCount": 100,
    },
    {
        "id": "3",
        "name": "Laptop C",
        "price": "750",
        "rating": "4.9",
        "reviewCount": 800,
    },
]


ranked = rank_products(products)


for product in ranked:
    print(
        product["name"],
        "price=", product["price"],
        "rating=", product["rating"],
        "reviews=", product["reviewCount"],
        "score=", product["ranking_score"],
    )