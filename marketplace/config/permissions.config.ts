const PERMISSIONS: Record<string, string[]> = {
  curator: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy', 'manageOrders'],
  admin: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy', 'manageOrders'],
  farmer: ['createProduct', 'listProducts'],
  merchant: ['createListing', 'listListings', 'viewSales'],
  tourist: ['listProducts', 'viewProduct'],
  apprentice: ['shopBuy'],
  botanist: ['shopBuy'],
  apprentice_botanist: ['shopBuy'],
  caretaker: ['shopBuy'],
};
export default PERMISSIONS;
