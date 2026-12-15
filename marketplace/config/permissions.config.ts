const PERMISSIONS: Record<string, string[]> = {
  curator: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy'],
  admin: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy'],
  farmer: ['createProduct', 'listProducts'],
  merchant: ['createListing', 'listListings', 'viewSales'],
  tourist: ['listProducts', 'viewProduct'],
  apprentice: ['shopBuy'],
  botanist: ['shopBuy'],
  caretaker: ['shopBuy'],
};
export default PERMISSIONS;
