import { z } from 'zod';
import { STORE_PAYMENT_METHODS } from '../domain/enums';
import { calendarDateSchema, idSchema, nameSchema, positiveGuaraniAmountSchema } from './common';

/** A product the box sells at the counter: water, protein, a T-shirt… */
export const storeProductSchema = z.object({
  name: nameSchema,
  description: z.string().trim().max(300).nullable().default(null),
  priceGs: positiveGuaraniAmountSchema,
  /** Units on the shelf. The counter cannot sell more than this. */
  stockQuantity: z.number().int().min(0).max(100_000),
  isActive: z.boolean().default(true),
});

/** Most items a single counter sale can have; a long ticket is a typing mistake. */
export const STORE_SALE_MAX_LINES = 20;

export const storeSaleItemSchema = z.object({
  productId: idSchema,
  quantity: z.number().int().min(1).max(100),
});

export const storeSaleSchema = z
  .object({
    /** Optional for cash or transfer (someone off the street); required to charge a member. */
    memberId: idSchema.nullable().default(null),
    paymentMethod: z.enum(STORE_PAYMENT_METHODS),
    /** Bank operation number of a transfer, when there is one. */
    reference: z.string().trim().max(120).nullable().default(null),
    items: z
      .array(storeSaleItemSchema)
      .min(1)
      .max(STORE_SALE_MAX_LINES)
      .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
        error: 'Each product goes once, with its quantity',
      }),
  })
  .refine((sale) => sale.paymentMethod !== 'member_charge' || sale.memberId !== null, {
    error: 'Charging to the fee needs a member',
    path: ['memberId'],
  });

/** Box-local dates, both included. */
export const listStoreSalesQuerySchema = z.object({
  from: calendarDateSchema,
  to: calendarDateSchema,
});

/** Photos are shown in the panel (and later the member app), so images only. */
export const STORE_PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** The panel shrinks photos before uploading; this only stops a raw camera file. */
export const STORE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export type StoreProductInput = z.input<typeof storeProductSchema>;
export type StoreSaleInput = z.input<typeof storeSaleSchema>;
