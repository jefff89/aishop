There is one design question we should settle now.

Should every product search go through ranking?

For example:

"Show me laptops under $800."

Yes, ranking is useful.

But:

"Show me the Dell XPS 13."

That's primarily a direct catalog lookup.

And:

"Show me all products in the storage category."

might not need recommendation ranking at all.

For this phase, I'd still run the ranker for product_search, because it gives us a consistent pipeline and lets us test the system.

Later, we can introduce another intent:

product_recommendation

versus:

product_search

That will be even cleaner:

"Show me laptops under $800"
↓
product_search

"Which laptop should I buy for programming?"
↓
product_recommendation
