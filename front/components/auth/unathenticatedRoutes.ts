export const unauthenticatedRoutes = [
  {
    title: "Home",
    path: "/",
    exact: true,
  },
  {
    // Browsing/searching the catalog is public, exactly like the landing page.
    // Adding to a cart still requires a session — `AddToCartButton` renders a
    // disabled "Sign in to add" affordance for anonymous visitors.
    title: "Search",
    path: "/search",
    exact: true,
  },
  {
    // Product pages (`/products/[slug]`) are part of that same public catalog
    // read, so the prefix match keeps every product URL reachable while signed
    // out — adding to the cart is what requires the session.
    title: "Product",
    path: "/products",
    exact: false,
  },
];
