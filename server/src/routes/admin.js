import { Router } from 'express';
import { requireAuth, adminOnly } from '../middleware/auth.js';
import * as c from '../controllers/adminController.js';
import { uploadImages } from '../controllers/uploadController.js';

// admin routes (require authentication and admin role)
const router = Router();
router.use(requireAuth, adminOnly);

router.post('/uploads', uploadImages);

router.get('/stats', c.stats);
router.get('/stats/sales', c.salesStats);

router.get('/products', c.listProducts);
router.post('/products', c.createProduct);
router.get('/products/:id', c.getProduct);
router.put('/products/:id', c.updateProduct);
router.delete('/products/:id', c.deleteProduct);

router.get('/products/:id/fitment', c.getFitment);
router.put('/products/:id/fitment', c.setFitment);

router.get('/vehicles', c.listVehicles);
router.post('/vehicles', c.createVehicles);
router.delete('/vehicles', c.deleteVehicleModel);
router.delete('/vehicles/:id', c.deleteVehicle);

router.get('/categories', c.listCategories);
router.post('/categories', c.createCategory);
router.put('/categories/:id', c.updateCategory);
router.delete('/categories/:id', c.deleteCategory);

router.get('/brands', c.listBrands);
router.post('/brands', c.createBrand);
router.put('/brands/:id', c.updateBrand);
router.delete('/brands/:id', c.deleteBrand);

router.get('/orders', c.listOrders);
router.get('/orders/:id', c.getOrder);
router.get('/orders/:id/invoice', c.downloadInvoice);
router.patch('/orders/:id/status', c.setOrderStatus);

router.get('/coupons', c.listCoupons);
router.post('/coupons', c.createCoupon);
router.put('/coupons/:id', c.updateCoupon);
router.delete('/coupons/:id', c.deleteCoupon);

router.get('/customers', c.listCustomers);

router.get('/reviews', c.listReviews);
router.delete('/reviews/:id', c.deleteReview);

export default router;