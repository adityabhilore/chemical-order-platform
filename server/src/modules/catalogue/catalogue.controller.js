// Thin request handlers: read the validated input, call the service, send JSON.
// Response shapes:
//   lists:          { success, data: { items, total, page, pageSize, totalPages } }
//   one master:     { success, data: { item } }
//   one product:    { success, data: { product } }   (every product sub-change returns it)
import { listQuerySchema } from '../../lib/listQuery.js';
import { getCatalogueOptions } from './masters.service.js';
import * as media from './media.service.js';
import * as products from './products.service.js';
import * as variants from './variants.service.js';

const send = (res, data, status = 200) => res.status(status).json({ success: true, data });

/** Handlers for one master (categories, brands…), built from its service. */
export function masterHandlers(service) {
  return {
    async list(req, res) {
      send(res, await service.list(listQuerySchema.parse(req.query)));
    },
    async get(req, res) {
      send(res, { item: await service.get(req.params.id) });
    },
    async create(req, res) {
      send(res, { item: await service.create(req.body) }, 201);
    },
    async update(req, res) {
      send(res, { item: await service.update(req.params.id, req.body) });
    },
    async remove(req, res) {
      await service.remove(req.params.id);
      send(res, { deleted: true });
    },
    async setImage(req, res) {
      send(res, { item: await service.setImage(req.params.id, req.file) });
    },
    async removeImage(req, res) {
      send(res, { item: await service.removeImage(req.params.id) });
    },
  };
}

export async function options(_req, res) {
  send(res, await getCatalogueOptions());
}

// --- Products ---------------------------------------------------------------

export async function listProducts(req, res) {
  send(res, await products.listProducts(products.productListQuerySchema.parse(req.query)));
}

export async function getProduct(req, res) {
  const [product, publishProblems] = await Promise.all([
    products.getProduct(req.params.id),
    products.publishProblems(req.params.id),
  ]);
  send(res, { product, publishProblems });
}

export async function createProduct(req, res) {
  send(res, { product: await products.createProduct(req.body) }, 201);
}

export async function updateProduct(req, res) {
  send(res, { product: await products.updateProduct(req.params.id, req.body) });
}

export async function setProductStatus(req, res) {
  send(res, { product: await products.setProductStatus(req.params.id, req.body.status) });
}

export async function replaceSpecifications(req, res) {
  const items = await products.replaceSpecifications(req.params.id, req.body.items);
  send(res, { specifications: items });
}

export async function deleteProduct(req, res) {
  await products.deleteProduct(req.params.id);
  send(res, { deleted: true });
}

// --- Variants and supplier offers -------------------------------------------

export async function createVariant(req, res) {
  send(res, { product: await variants.createVariant(req.params.id, req.body) }, 201);
}

export async function updateVariant(req, res) {
  send(res, { product: await variants.updateVariant(req.params.id, req.body) });
}

export async function deleteVariant(req, res) {
  send(res, { product: await variants.deleteVariant(req.params.id) });
}

export async function createSupplierOffer(req, res) {
  send(res, { product: await variants.createSupplierOffer(req.params.id, req.body) }, 201);
}

export async function updateSupplierOffer(req, res) {
  send(res, { product: await variants.updateSupplierOffer(req.params.id, req.body) });
}

export async function deleteSupplierOffer(req, res) {
  send(res, { product: await variants.deleteSupplierOffer(req.params.id) });
}

// --- Images and documents ---------------------------------------------------

export async function addImage(req, res) {
  send(res, { product: await media.addProductImage(req.params.id, req.file, req.body) }, 201);
}

export async function updateImage(req, res) {
  send(res, { product: await media.updateProductImage(req.params.id, req.body) });
}

export async function reorderImages(req, res) {
  send(res, { product: await media.reorderProductImages(req.params.id, req.body.ids) });
}

export async function deleteImage(req, res) {
  send(res, { product: await media.deleteProductImage(req.params.id) });
}

export async function addDocument(req, res) {
  send(res, { product: await media.addProductDocument(req.params.id, req.file, req.body) }, 201);
}

export async function updateDocument(req, res) {
  send(res, { product: await media.updateProductDocument(req.params.id, req.body) });
}

export async function deleteDocument(req, res) {
  send(res, { product: await media.deleteProductDocument(req.params.id) });
}
