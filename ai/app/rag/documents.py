from langchain_core.documents import Document

from app.rag.hashing import content_hash


def format_attributes(attributes: dict) -> str:
    if not attributes:
        return ""

    lines = []

    for key, value in attributes.items():
        lines.append(f"{key}: {value}")

    return "\n".join(lines)


def products_to_documents(
    products: list[dict],
) -> list[Document]:

    documents = []

    for product in products:
        attributes = product.get("attributes") or {}
        specifications = format_attributes(attributes)

        content = f"""
{product["name"]}

{product.get("description") or ""}

Product specifications:
{specifications}
""".strip()

        documents.append(
            Document(
                page_content=content,
                metadata={
                    "type": "product",
                    "product_id": product["id"],
                    "product_name": product["name"],
                    "brand": attributes.get("brand"),
                    "source": "nestjs_products",
                    "source_id": f"product-{product['id']}",
                    "content_hash": content_hash(content),
                },
            )
        )

    return documents


# from langchain_core.documents import Document


# DOCUMENTS = [
#     Document(
#         page_content="""
# Dell Inspiron 15 Laptop

# The Dell Inspiron 15 is a laptop designed for everyday
# productivity, university work, web browsing, programming,
# and general office applications.

# The laptop supports up to 16 GB of RAM and uses an SSD
# for storage.

# The product is suitable for students and general users.
# """,
#         metadata={
#             "type": "product",
#             "product_name": "Dell Inspiron 15 Laptop",
#             "brand": "Dell",
#             "source_id": "product-dell-inspiron-15",
#         },
#     ),

#     Document(
#         page_content="""
# HP Pavilion Laptop

# The HP Pavilion is designed for everyday computing,
# productivity, studying, browsing, and multimedia use.

# It is available with multiple memory and storage
# configurations depending on the variant.
# """,
#         metadata={
#             "type": "product",
#             "product_name": "HP Pavilion Laptop",
#             "brand": "HP",
#             "source_id": "product-hp-pavilion",
#         },
#     ),

#     Document(
#         page_content="""
# Return Policy

# Customers may return eligible products within 30 days
# of delivery.

# Products must be returned in acceptable condition.
# Certain products or conditions may be excluded from
# the return policy.
# """,
#         metadata={
#             "type": "store_policy",
#             "topic": "returns",
#             "source_id": "policy-returns",
#         },
#     ),
# ]