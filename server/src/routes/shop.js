import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getCart, addItem, updateItem, removeItem } from '../controllers/cartController.js';
import { getGarage, addToGarage, setActiveVehicle, removeFromGarage } from '../controllers/vehicleController.js';
import { getMyReview, saveReview, deleteReview } from '../controllers/reviewController.js';
import { listAddresses, createAddress, updateAddress, deleteAddress } from '../controllers/addressController.js';
import { checkout, confirmPayment, getOrder, listMyOrders, cancel, returnOrder, validateCoupon, downloadInvoice } from '../controllers/orderController.js';
import { getWishlist, addToWishlist, removeFromWishlist } from '../controllers/wishlistController.js';

// everything here needs a logged-in user
const router = Router();
router.use(['/cart', '/addresses', '/orders', '/reviews', '/garage', '/wishlist', '/coupons'], requireAuth);

router.get('/cart', getCart);
router.post('/cart/items', addItem);
router.patch('/cart/items/:productId', updateItem);
router.delete('/cart/items/:productId', removeItem);

router.get('/addresses', listAddresses);
router.post('/addresses', createAddress);
router.put('/addresses/:id', updateAddress);
router.delete('/addresses/:id', deleteAddress);

router.post('/orders/checkout', checkout);
router.get('/orders', listMyOrders);
router.get('/orders/:id', getOrder);
router.get('/orders/:id/invoice', downloadInvoice);
router.post('/orders/:id/confirm', confirmPayment);
router.post('/orders/:id/cancel', cancel);
router.post('/orders/:id/return', returnOrder);

router.post('/coupons/validate', validateCoupon);

router.get('/wishlist', getWishlist);
router.put('/wishlist/:productId', addToWishlist);
router.delete('/wishlist/:productId', removeFromWishlist);

router.get('/garage', getGarage);
router.post('/garage', addToGarage);
router.patch('/garage/:vehicleId/active', setActiveVehicle);
router.delete('/garage/:vehicleId', removeFromGarage);

router.get('/reviews/product/:productId', getMyReview);
router.put('/reviews/product/:productId', saveReview);
router.delete('/reviews/product/:productId', deleteReview);

export default router;