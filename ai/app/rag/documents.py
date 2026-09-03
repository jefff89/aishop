from langchain_core.documents import Document


DOCUMENTS = [
    Document(
        page_content="""
Dell Inspiron 15 Laptop

The Dell Inspiron 15 is a laptop designed for everyday
productivity, university work, web browsing, programming,
and general office applications.

The laptop supports up to 16 GB of RAM and uses an SSD
for storage.

The product is suitable for students and general users.
""",
        metadata={
            "type": "product",
            "product_name": "Dell Inspiron 15 Laptop",
            "brand": "Dell",
            "source_id": "product-dell-inspiron-15",
        },
    ),

    Document(
        page_content="""
HP Pavilion Laptop

The HP Pavilion is designed for everyday computing,
productivity, studying, browsing, and multimedia use.

It is available with multiple memory and storage
configurations depending on the variant.
""",
        metadata={
            "type": "product",
            "product_name": "HP Pavilion Laptop",
            "brand": "HP",
            "source_id": "product-hp-pavilion",
        },
    ),

    Document(
        page_content="""
Return Policy

Customers may return eligible products within 30 days
of delivery.

Products must be returned in acceptable condition.
Certain products or conditions may be excluded from
the return policy.
""",
        metadata={
            "type": "store_policy",
            "topic": "returns",
            "source_id": "policy-returns",
        },
    ),
]