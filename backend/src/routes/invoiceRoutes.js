import { Router } from 'express';

// Express 4 does not catch rejected promises automatically; wrap async handlers.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function createInvoiceRouter(controller) {
  const router = Router();

  router.get('/', asyncHandler(controller.listInvoices));
  router.get('/:id', asyncHandler(controller.getInvoice));
  router.post('/', asyncHandler(controller.createInvoice));
  router.post('/:id/payments', asyncHandler(controller.addPayment));
  router.delete('/:id', asyncHandler(controller.deleteInvoice));

  return router;
}
