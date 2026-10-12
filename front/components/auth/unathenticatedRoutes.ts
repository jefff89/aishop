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
    // Account creation has to be reachable while signed out — it is the whole
    // point of the page. `SignUpForm` sends the new session cookie and lands
    // the shopper back on the storefront.
    title: "Sign up",
    path: "/signup",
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
  {
    // The about page is static marketing copy — no session required.
    title: "About",
    path: "/about",
    exact: true,
  },
];
