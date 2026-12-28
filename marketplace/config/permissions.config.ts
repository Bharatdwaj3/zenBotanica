const PERMISSIONS: Record<string, string[]> = {
  curator: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy', 'manageOrders', 'listSupply'],
  admin: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy', 'manageOrders'],
  farmer: ['createProduct', 'listProducts'],
  merchant: ['createListing', 'listListings', 'viewSales', 'listSupply', 'fulfilSupply'],
  tourist: ['listProducts', 'viewProduct', 'shopBuy'],
  apprentice: ['shopBuy'],
  botanist: ['shopBuy'],
  apprentice_botanist: ['shopBuy'],
  caretaker: ['shopBuy', 'requestSupply', 'listSupply'],
};
export default PERMISSIONS;
