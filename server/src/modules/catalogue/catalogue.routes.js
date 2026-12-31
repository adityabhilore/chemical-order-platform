// Admin catalogue API, mounted at /api/v1/admin (ADMIN-only guard applied there).
import { Router } from 'express';
import {
  documentMetaSchema,
  documentUpdateSchema,
  imageMetaSchema,
  productSchema,
  productStatusSchema,
  productUpdateSchema,
  reorderSchema,
  specificationsSchema,
  supplierOfferSchema,
  supplierOfferUpdateSchema,
  variantSchema,
  variantUpdateSchema,
} from '@bhilore/shared/schemas/catalogue';
import { assertFileStorageReady } from '../../lib/fileStorage.js';
import { uploadSingleFile } from '../../middleware/upload.js';
import { checkUuidParam, validateBody } from '../../middleware/validate.js';
import * as controller from './catalogue.controller.js';
import { createMasterService, MASTERS } from './masters.service.js';

const router = Router();
router.param('id', checkUuidParam);

/** Refuse uploads before reading the file when Cloudinary is not set up. */
const requireFileStorage = (_req, _res, next) => {
  assertFileStorageReady();
  next();
};
const imageUpload = [requireFileStorage, uploadSingleFile('image')];
const documentUpload = [requireFileStorage, uploadSingleFile('document')];

// Dropdown choices for the product form
router.get('/options', controller.options);

// Masters: /categories, /brands, /manufacturers, /grades, /suppliers, /sellers
for (const key of Object.keys(MASTERS)) {
  const service = createMasterService(key);
  const handle = controller.masterHandlers(service);
  const { schema, media } = service.config;

  router.get(`/${key}`, handle.list);
  router.post(`/${key}`, validateBody(schema), handle.create);
  router.get(`/${key}/:id`, handle.get);
  router.patch(`/${key}/:id`, validateBody(schema.partial()), handle.update);
  router.delete(`/${key}/:id`, handle.remove);
  if (media) {
    // /categories/:id/image and /brands/:id/logo
    router.post(`/${key}/:id/${media.route}`, imageUpload, handle.setImage);
    router.delete(`/${key}/:id/${media.route}`, handle.removeImage);
  }
}

// Products
router.get('/products', controller.listProducts);
router.post('/products', validateBody(productSchema), controller.createProduct);
router.get('/products/:id', controller.getProduct);
router.patch('/products/:id', validateBody(productUpdateSchema), controller.updateProduct);
router.delete('/products/:id', controller.deleteProduct);
router.post('/products/:id/status', validateBody(productStatusSchema), controller.setProductStatus);
router.put(
  '/products/:id/specifications',
  validateBody(specificationsSchema),
  controller.replaceSpecifications,
);

// Variants and their private supplier offers
router.post('/products/:id/variants', validateBody(variantSchema), controller.createVariant);
router.patch('/variants/:id', validateBody(variantUpdateSchema), controller.updateVariant);
router.delete('/variants/:id', controller.deleteVariant);
router.post(
  '/variants/:id/offers',
  validateBody(supplierOfferSchema),
  controller.createSupplierOffer,
);
router.patch(
  '/offers/:id',
  validateBody(supplierOfferUpdateSchema),
  controller.updateSupplierOffer,
);
router.delete('/offers/:id', controller.deleteSupplierOffer);

// Images (JPG/PNG/WebP up to 5 MB) and documents (PDF up to 10 MB)
router.post(
  '/products/:id/images',
  imageUpload,
  validateBody(imageMetaSchema),
  controller.addImage,
);
router.put('/products/:id/images/order', validateBody(reorderSchema), controller.reorderImages);
router.patch('/images/:id', validateBody(imageMetaSchema), controller.updateImage);
router.delete('/images/:id', controller.deleteImage);
router.post(
  '/products/:id/documents',
  documentUpload,
  validateBody(documentMetaSchema),
  controller.addDocument,
);
router.patch('/documents/:id', validateBody(documentUpdateSchema), controller.updateDocument);
router.delete('/documents/:id', controller.deleteDocument);

export default router;
