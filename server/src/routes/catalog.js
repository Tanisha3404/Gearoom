import { Router } from 'express';
import { listVehicleOptions } from '../controllers/vehicleController.js';
import {
  listCategories, listBrands, listProducts, featuredProducts, getProduct, productFits,
} from '../controllers/catalogController.js';

const router = Router();

router.get('/categories', listCategories);
router.get('/brands', listBrands);
router.get('/products', listProducts);
router.get('/products/featured', featuredProducts); // must stay above /products/:slug
router.get('/products/:slug', getProduct);
router.get('/products/:slug/fits', productFits);
router.get('/vehicles', listVehicleOptions);

export default router;