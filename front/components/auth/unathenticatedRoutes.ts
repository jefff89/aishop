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
];
