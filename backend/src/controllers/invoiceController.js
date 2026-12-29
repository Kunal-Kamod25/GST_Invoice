import { calcInvoice } from '../utils/money.js';
import {
  fail,
  parseInvoiceId,
  validateInvoicePayload,
  validatePaymentPayload,
} from '../utils/validation.js';
import { formatInvoice, formatInvoiceList } from '../views/invoiceView.js';

export function createInvoiceController(invoiceModel) {
  return {
    async listInvoices(req, res) {
      const records = await invoiceModel.findAll();
      res.json(formatInvoiceList(records));
    },

    async getInvoice(req, res) {
      const id = parseInvoiceId(req.params.id);
      const record = await invoiceModel.findById(id);
      if (!record) throw fail('Invoice not found.', 404);
      res.json(formatInvoice(record));
    },

    async createInvoice(req, res) {
      const data = validateInvoicePayload(req.body);
      if (calcInvoice(data.items, data.state).totals.total === 0) {
        throw fail('Invoice total cannot be 0.');
      }
      const record = await invoiceModel.create(data);
      res.status(201).json(formatInvoice(record));
    },

    async addPayment(req, res) {
      const id = parseInvoiceId(req.params.id);
      const { amount } = validatePaymentPayload(req.body);
      const record = await invoiceModel.recordPayment(id, amount);
      res.status(201).json(formatInvoice(record));
    },

    async deleteInvoice(req, res) {
      const id = parseInvoiceId(req.params.id);
      const deleted = await invoiceModel.remove(id);
      if (!deleted) throw fail('Invoice not found.', 404);
      res.json({ deleted: true, id });
    },
  };
}
