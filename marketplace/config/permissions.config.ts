const PERMISSIONS: Record<string, string[]> = {
  curator: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy', 'manageOrders', 'listSupply', 'answerQuestion'],
  admin: ['certifyProduct', 'approveListing', 'listProducts', 'listListings', 'createProduct', 'manageProducts', 'shopBuy', 'manageOrders'],
  farmer: ['createProduct', 'listProducts'],
  merchant: ['createListing', 'listListings', 'viewSales', 'listSupply', 'fulfilSupply'],
  tourist: ['listProducts', 'viewProduct', 'shopBuy', 'askInstructor'],
  apprentice: ['shopBuy', 'askInstructor'],
  botanist: ['shopBuy', 'askInstructor'],
  apprentice_botanist: ['shopBuy', 'askInstructor'],
  caretaker: ['shopBuy', 'requestSupply', 'listSupply', 'askInstructor', 'answerQuestion'],
};
export default PERMISSIONS;
