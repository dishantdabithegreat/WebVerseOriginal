import crypto from 'node:crypto';
import { Router, type NextFunction, type Response } from 'express';
import { z } from 'zod';
import type { WebsiteManifest } from '../../shared/types.ts';
import {
  type AuthedRequest,
  hmacSha256Hex,
  isPublicWebhookTarget,
  optionalAuth,
  requireAuth,
  sha256Hex,
} from '../security.ts';
import { makeId, store } from '../store.ts';

interface TenantRequest extends AuthedRequest {
  instance?: WebsiteManifest;
}

function resolveInstance(req: TenantRequest, res: Response, next: NextFunction) {
  const inst = store.findInstanceBySlug(req.params.slug);
  if (!inst) {
    return res.status(404).json({
      success: false,
      error: { code: 'INSTANCE_NOT_FOUND', message: 'Website instance not found.', requestId: req.requestId },
    });
  }
  const isOwnerOrAdmin = req.user && (req.user.platformRole === 'admin' || inst.ownerId === req.user.sub);
  if (inst.status !== 'published' && !isOwnerOrAdmin) {
    return res.status(403).json({
      success: false,
      error: { code: 'INSTANCE_PRIVATE', message: 'This website is currently unpublished (draft).', requestId: req.requestId },
    });
  }
  req.instance = inst;
  next();
}

function getActorId(req: TenantRequest): string {
  if (req.user?.sub) return req.user.sub;
  const guestSession = String(req.headers['x-guest-session'] || '').trim();
  return guestSession ? `guest_${guestSession.slice(0, 24)}` : 'guest_anonymous';
}

export function createEnginesRouter() {
  const router = Router();
  router.use('/instances/:slug', optionalAuth, resolveInstance);

  // ============================================================================
  // 1. COMMERCE & AUCTION ENGINE
  // ============================================================================
  router.get('/instances/:slug/commerce/products', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const list = store.state.products.filter((p) => {
      if (p.instanceId !== inst.id) return false;
      if (category && category !== 'all' && p.category !== category) return false;
      if (q && !`${p.title} ${p.description} ${p.sku}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const bids = store.state.bids.filter((b) => b.instanceId === inst.id).slice(0, 30);
    res.json({ success: true, data: { products: list, recentBids: bids } });
  });

  router.post('/instances/:slug/commerce/products', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      title: z.string().trim().min(2).max(120),
      category: z.string().trim().min(2).max(60),
      priceCents: z.number().int().min(100).max(50_000_000),
      stock: z.number().int().min(1).max(10000),
      description: z.string().trim().min(4).max(600),
      variants: z.array(z.string().trim().min(1).max(40)).min(1).max(6).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid product listing details.', details: parsed.error.issues } });
    }
    const isAuction = inst.engineMode === 'auction';
    const prod = {
      id: makeId('prod'),
      instanceId: inst.id,
      title: parsed.data.title,
      sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
      category: parsed.data.category,
      priceCents: parsed.data.priceCents,
      stock: isAuction ? 1 : parsed.data.stock,
      sellerName: req.user?.name || 'Verified Seller',
      description: parsed.data.description,
      variants: parsed.data.variants || ['Standard'],
      isAuction,
      currentBidCents: isAuction ? parsed.data.priceCents : undefined,
      minIncrementCents: isAuction ? 2500 : undefined,
      highestBidder: isAuction ? 'Opening Reserve' : undefined,
      bidCount: isAuction ? 0 : undefined,
      endsAt: isAuction ? new Date(Date.now() + 86400000).toISOString() : undefined,
      createdAt: new Date().toISOString(),
    };
    store.state.products.unshift(prod);
    store.save();
    res.status(201).json({ success: true, data: prod });
  });

  router.post('/instances/:slug/commerce/bids', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      productId: z.string().trim().min(1),
      amountCents: z.number().int().positive(),
      bidderName: z.string().trim().min(2).max(60).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide a valid lot and bid amount.' } });
    }
    const lot = store.state.products.find((p) => p.id === parsed.data.productId && p.instanceId === inst.id);
    if (!lot || !lot.isAuction) {
      return res.status(404).json({ success: false, error: { code: 'LOT_NOT_FOUND', message: 'Auction lot not found.' } });
    }
    const minRequired = (lot.currentBidCents || lot.priceCents) + (lot.minIncrementCents || 1000);
    if (parsed.data.amountCents < minRequired) {
      return res.status(400).json({
        success: false,
        error: { code: 'BID_TOO_LOW', message: `Minimum next bid is $${(minRequired / 100).toFixed(2)}.` },
      });
    }
    const bidderName = req.user?.name || parsed.data.bidderName || 'Verified Bidder';
    lot.currentBidCents = parsed.data.amountCents;
    lot.highestBidder = bidderName;
    lot.bidCount = (lot.bidCount || 0) + 1;

    const bid = {
      id: makeId('bid'),
      instanceId: inst.id,
      productId: lot.id,
      bidderId: getActorId(req),
      bidderName,
      amountCents: parsed.data.amountCents,
      createdAt: new Date().toISOString(),
    };
    store.state.bids.unshift(bid);
    store.save();
    res.status(201).json({ success: true, data: { lot, bid } });
  });

  router.post('/instances/:slug/commerce/checkout', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const idempHeader = String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim();
    if (idempHeader) {
      const cacheKey = `checkout:${inst.id}:${idempHeader}`;
      if (store.state.idempotencyResponses[cacheKey]) {
        return res.json({ success: true, data: store.state.idempotencyResponses[cacheKey], idempotentReplay: true });
      }
    }

    const schema = z.object({
      customerName: z.string().trim().min(2).max(80),
      customerEmail: z.string().trim().email(),
      shippingAddress: z.string().trim().min(5).max(200),
      couponCode: z.string().trim().max(24).optional(),
      items: z
        .array(
          z.object({
            productId: z.string().trim().min(1),
            variant: z.string().trim().min(1).max(60),
            quantity: z.number().int().min(1).max(50),
          })
        )
        .min(1)
        .max(25),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid checkout details.', details: parsed.error.issues } });
    }

    // Verify all products & stock before decrementing
    const lineItems: Array<{ productId: string; title: string; variant: string; quantity: number; unitPriceCents: number }> = [];
    for (const item of parsed.data.items) {
      const prod = store.state.products.find((p) => p.id === item.productId && p.instanceId === inst.id);
      if (!prod) {
        return res.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: `Product ${item.productId} not found.` } });
      }
      if (prod.stock < item.quantity) {
        return res.status(409).json({
          success: false,
          error: { code: 'INSUFFICIENT_STOCK', message: `Only ${prod.stock} unit(s) left for "${prod.title}".` },
        });
      }
      lineItems.push({
        productId: prod.id,
        title: prod.title,
        variant: item.variant,
        quantity: item.quantity,
        unitPriceCents: prod.isAuction && prod.currentBidCents ? prod.currentBidCents : prod.priceCents,
      });
    }

    // Atomic stock decrement
    for (const item of parsed.data.items) {
      const prod = store.state.products.find((p) => p.id === item.productId && p.instanceId === inst.id)!;
      prod.stock -= item.quantity;
    }

    const subtotalCents = lineItems.reduce((sum, li) => sum + li.unitPriceCents * li.quantity, 0);
    const code = (parsed.data.couponCode || '').toUpperCase();
    let discountCents = 0;
    if (code === 'SAVE15') discountCents = Math.round(subtotalCents * 0.15);
    else if (code === 'WELCOME10') discountCents = Math.round(subtotalCents * 0.1);

    const order = {
      id: `ORD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      instanceId: inst.id,
      userId: getActorId(req),
      customerEmail: parsed.data.customerEmail,
      customerName: parsed.data.customerName,
      shippingAddress: parsed.data.shippingAddress,
      items: lineItems,
      couponCode: discountCents > 0 ? code : undefined,
      discountCents,
      subtotalCents,
      totalCents: Math.max(0, subtotalCents - discountCents),
      status: 'confirmed' as const,
      idempotencyKey: idempHeader || undefined,
      escrowReleased: inst.categorySlug === 'marketplace-classifieds' ? false : undefined,
      createdAt: new Date().toISOString(),
    };

    store.state.orders.unshift(order);
    if (idempHeader) {
      store.state.idempotencyResponses[`checkout:${inst.id}:${idempHeader}`] = order;
    }
    store.save();
    res.status(201).json({ success: true, data: order });
  });

  router.get('/instances/:slug/commerce/orders', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const orders = store.state.orders.filter((o) => o.instanceId === inst.id);
    res.json({ success: true, data: orders });
  });

  router.patch('/instances/:slug/commerce/orders/:orderId/status', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ status: z.enum(['processing', 'shipped', 'delivered']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid order status.' } });
    }
    const order = store.state.orders.find((o) => o.id === req.params.orderId && o.instanceId === inst.id);
    if (!order || order.status === 'refunded') {
      return res.status(404).json({ success: false, error: { code: 'ORDER_NOT_ELIGIBLE', message: 'Order not found or already refunded.' } });
    }
    order.status = parsed.data.status;
    if (parsed.data.status === 'delivered' && order.escrowReleased === false) {
      order.escrowReleased = true;
    }
    store.save();
    res.json({ success: true, data: order });
  });

  router.post('/instances/:slug/commerce/orders/:orderId/refund', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const order = store.state.orders.find((o) => o.id === req.params.orderId && o.instanceId === inst.id);
    if (!order) {
      return res.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' } });
    }
    if (order.status === 'refunded') {
      return res.status(409).json({ success: false, error: { code: 'ALREADY_REFUNDED', message: 'Order was already refunded.' } });
    }
    // Restore inventory
    for (const item of order.items) {
      const prod = store.state.products.find((p) => p.id === item.productId && p.instanceId === inst.id);
      if (prod) prod.stock += item.quantity;
    }
    order.status = 'refunded';
    store.save();
    res.json({ success: true, data: order });
  });

  // ============================================================================
  // 2. BOOKING, TRAVEL, HOSPITALITY & TICKETING ENGINE
  // ============================================================================
  router.get('/instances/:slug/booking/resources', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    const resources = store.state.bookingResources.filter((r) => r.instanceId === inst.id);
    const reservations = store.state.reservations.filter((r) => r.instanceId === inst.id);

    const enriched = resources.map((resItem) => {
      const slotUsage: Record<string, number> = {};
      for (const s of resItem.slots) {
        const booked = reservations
          .filter((b) => b.resourceId === resItem.id && b.date === date && b.slot === s && b.status !== 'cancelled')
          .reduce((sum, b) => sum + b.partySize, 0);
        slotUsage[s] = Math.max(0, resItem.capacityPerSlot - booked);
      }
      return { ...resItem, remainingBySlot: slotUsage };
    });

    res.json({ success: true, data: { date, resources: enriched, reservations } });
  });

  router.post('/instances/:slug/booking/reservations', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      resourceId: z.string().trim().min(1),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      slot: z.string().trim().min(3).max(20),
      partySize: z.number().int().min(1).max(20),
      guestName: z.string().trim().min(2).max(80),
      guestEmail: z.string().trim().email(),
      notes: z.string().trim().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid reservation fields.', details: parsed.error.issues } });
    }

    const resource = store.state.bookingResources.find((r) => r.id === parsed.data.resourceId && r.instanceId === inst.id);
    if (!resource) {
      return res.status(404).json({ success: false, error: { code: 'RESOURCE_NOT_FOUND', message: 'Bookable resource not found.' } });
    }
    if (!resource.slots.includes(parsed.data.slot)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_SLOT', message: 'Selected time slot is unavailable.' } });
    }

    const alreadyBooked = store.state.reservations
      .filter(
        (b) =>
          b.instanceId === inst.id &&
          b.resourceId === resource.id &&
          b.date === parsed.data.date &&
          b.slot === parsed.data.slot &&
          b.status !== 'cancelled'
      )
      .reduce((sum, b) => sum + b.partySize, 0);

    if (alreadyBooked + parsed.data.partySize > resource.capacityPerSlot) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SLOT_CAPACITY_EXCEEDED',
          message: `Only ${Math.max(0, resource.capacityPerSlot - alreadyBooked)} spot(s) left for ${parsed.data.slot}.`,
        },
      });
    }

    const reservation = {
      id: makeId('bkg'),
      instanceId: inst.id,
      resourceId: resource.id,
      resourceName: resource.name,
      userId: getActorId(req),
      guestName: parsed.data.guestName,
      guestEmail: parsed.data.guestEmail,
      date: parsed.data.date,
      slot: parsed.data.slot,
      partySize: parsed.data.partySize,
      notes: parsed.data.notes,
      ticketCode: `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      checkedIn: false,
      status: 'confirmed' as const,
      createdAt: new Date().toISOString(),
    };
    store.state.reservations.unshift(reservation);
    store.save();
    res.status(201).json({ success: true, data: reservation });
  });

  router.patch('/instances/:slug/booking/reservations/:resId/status', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ status: z.enum(['confirmed', 'checked_in', 'completed', 'cancelled']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid reservation status.' } });
    }
    const booking = store.state.reservations.find((b) => b.id === req.params.resId && b.instanceId === inst.id);
    if (!booking) {
      return res.status(404).json({ success: false, error: { code: 'BOOKING_NOT_FOUND', message: 'Reservation not found.' } });
    }
    booking.status = parsed.data.status;
    if (parsed.data.status === 'checked_in') booking.checkedIn = true;
    store.save();
    res.json({ success: true, data: booking });
  });

  router.post('/instances/:slug/booking/tickets/checkin', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ ticketCode: z.string().trim().min(4).max(32) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Ticket code required.' } });
    }
    const booking = store.state.reservations.find(
      (b) => b.instanceId === inst.id && b.ticketCode.toUpperCase() === parsed.data.ticketCode.toUpperCase()
    );
    if (!booking) {
      return res.status(404).json({ success: false, error: { code: 'TICKET_INVALID', message: 'Ticket code not recognized for this event.' } });
    }
    if (booking.status === 'cancelled') {
      return res.status(409).json({ success: false, error: { code: 'TICKET_CANCELLED', message: 'This ticket was cancelled.' } });
    }
    if (booking.checkedIn) {
      return res.status(409).json({ success: false, error: { code: 'TICKET_ALREADY_REDEEMED', message: 'Ticket already checked in (single-use check enforced).' } });
    }
    booking.checkedIn = true;
    booking.status = 'checked_in';
    store.save();
    res.json({ success: true, data: booking });
  });

  // ============================================================================
  // 3. CONTENT, WIKI REVISIONS, RECIPES & PUBLISHING ENGINE
  // ============================================================================
  router.get('/instances/:slug/content/items', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const includeDrafts = Boolean(req.query.includeDrafts === 'true');
    const items = store.state.contentItems.filter((c) => {
      if (c.instanceId !== inst.id) return false;
      if (!includeDrafts && c.status !== 'published') return false;
      return true;
    });
    res.json({ success: true, data: items });
  });

  router.post('/instances/:slug/content/items', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      title: z.string().trim().min(3).max(140),
      category: z.string().trim().min(2).max(50),
      body: z.string().trim().min(10).max(8000),
      tags: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
      status: z.enum(['draft', 'published']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Title, category, and body (10+ chars) are required.' } });
    }
    const now = new Date().toISOString();
    const authorName = req.user?.name || 'Contributor';
    const item = {
      id: makeId('cnt'),
      instanceId: inst.id,
      slug: parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
      title: parsed.data.title,
      category: parsed.data.category,
      tags: parsed.data.tags || ['New'],
      body: parsed.data.body,
      status: parsed.data.status || 'published',
      authorName,
      revisions: [
        {
          version: 1,
          title: parsed.data.title,
          body: parsed.data.body,
          editorName: authorName,
          summary: 'Created entry',
          createdAt: now,
        },
      ],
      comments: [],
      createdAt: now,
      updatedAt: now,
    };
    store.state.contentItems.unshift(item);
    store.save();
    res.status(201).json({ success: true, data: item });
  });

  router.put('/instances/:slug/content/items/:itemId', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      title: z.string().trim().min(3).max(140),
      body: z.string().trim().min(10).max(8000),
      summary: z.string().trim().min(2).max(120).optional(),
      status: z.enum(['draft', 'published']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid content edit.' } });
    }
    const item = store.state.contentItems.find((c) => c.id === req.params.itemId && c.instanceId === inst.id);
    if (!item) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Content item not found.' } });
    }
    const nextVersion = (item.revisions[0]?.version || item.revisions.length) + 1;
    const now = new Date().toISOString();
    item.title = parsed.data.title;
    item.body = parsed.data.body;
    if (parsed.data.status) item.status = parsed.data.status;
    item.updatedAt = now;
    item.revisions.unshift({
      version: nextVersion,
      title: parsed.data.title,
      body: parsed.data.body,
      editorName: req.user?.name || 'Editor',
      summary: parsed.data.summary || `Edited v${nextVersion}`,
      createdAt: now,
    });
    store.save();
    res.json({ success: true, data: item });
  });

  router.post('/instances/:slug/content/items/:itemId/rollback', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ version: z.number().int().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Target revision version required.' } });
    }
    const item = store.state.contentItems.find((c) => c.id === req.params.itemId && c.instanceId === inst.id);
    if (!item) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Content item not found.' } });
    }
    const targetRev = item.revisions.find((r) => r.version === parsed.data.version);
    if (!targetRev) {
      return res.status(404).json({ success: false, error: { code: 'REVISION_NOT_FOUND', message: 'Revision version not found.' } });
    }
    const nextVersion = (item.revisions[0]?.version || item.revisions.length) + 1;
    const now = new Date().toISOString();
    item.title = targetRev.title;
    item.body = targetRev.body;
    item.updatedAt = now;
    item.revisions.unshift({
      version: nextVersion,
      title: targetRev.title,
      body: targetRev.body,
      editorName: req.user?.name || 'Editor',
      summary: `Rolled back to v${targetRev.version}`,
      createdAt: now,
    });
    store.save();
    res.json({ success: true, data: item });
  });

  router.post('/instances/:slug/content/items/:itemId/comments', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      body: z.string().trim().min(2).max(1000),
      authorName: z.string().trim().min(2).max(60).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Comment body required.' } });
    }
    const item = store.state.contentItems.find((c) => c.id === req.params.itemId && c.instanceId === inst.id);
    if (!item) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Content item not found.' } });
    }
    const comment = {
      id: makeId('cmt'),
      authorId: getActorId(req),
      authorName: req.user?.name || parsed.data.authorName || 'Reader',
      body: parsed.data.body,
      createdAt: new Date().toISOString(),
    };
    item.comments.push(comment);
    store.save();
    res.status(201).json({ success: true, data: comment });
  });

  // ============================================================================
  // 4. COMMUNITY, FORUMS, REVIEWS & MODERATION ENGINE
  // ============================================================================
  router.get('/instances/:slug/community/posts', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const posts = store.state.communityPosts.filter((p) => p.instanceId === inst.id);
    const reports = store.state.moderationReports.filter((r) => r.instanceId === inst.id);
    res.json({ success: true, data: { posts, reports } });
  });

  router.post('/instances/:slug/community/posts', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      title: z.string().trim().min(3).max(140),
      body: z.string().trim().min(6).max(3000),
      topic: z.string().trim().min(2).max(50),
      ratingScore: z.number().min(1).max(10).optional(),
      authorName: z.string().trim().min(2).max(60).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid post fields.' } });
    }
    const post = {
      id: makeId('pst'),
      instanceId: inst.id,
      authorId: getActorId(req),
      authorName: req.user?.name || parsed.data.authorName || 'Community Member',
      title: parsed.data.title,
      body: parsed.data.body,
      topic: parsed.data.topic,
      ratingScore: parsed.data.ratingScore,
      upvotes: 1,
      voterIds: [getActorId(req)],
      replies: [],
      createdAt: new Date().toISOString(),
    };
    store.state.communityPosts.unshift(post);
    store.save();
    res.status(201).json({ success: true, data: post });
  });

  router.post('/instances/:slug/community/posts/:postId/vote', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const post = store.state.communityPosts.find((p) => p.id === req.params.postId && p.instanceId === inst.id);
    if (!post) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found.' } });
    }
    const actor = getActorId(req);
    if (post.voterIds.includes(actor)) {
      post.voterIds = post.voterIds.filter((v) => v !== actor);
      post.upvotes = Math.max(0, post.upvotes - 1);
    } else {
      post.voterIds.push(actor);
      post.upvotes += 1;
    }
    store.save();
    res.json({ success: true, data: post });
  });

  router.post('/instances/:slug/community/posts/:postId/replies', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      body: z.string().trim().min(2).max(1500),
      authorName: z.string().trim().min(2).max(60).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Reply body required.' } });
    }
    const post = store.state.communityPosts.find((p) => p.id === req.params.postId && p.instanceId === inst.id);
    if (!post) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found.' } });
    }
    const reply = {
      id: makeId('rpl'),
      authorId: getActorId(req),
      authorName: req.user?.name || parsed.data.authorName || 'Member',
      body: parsed.data.body,
      upvotes: 0,
      isAccepted: false,
      createdAt: new Date().toISOString(),
    };
    post.replies.push(reply);
    store.save();
    res.status(201).json({ success: true, data: reply });
  });

  router.post('/instances/:slug/community/posts/:postId/accept', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ replyId: z.string().trim().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Reply ID required.' } });
    }
    const post = store.state.communityPosts.find((p) => p.id === req.params.postId && p.instanceId === inst.id);
    if (!post) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found.' } });
    }
    const target = post.replies.find((r) => r.id === parsed.data.replyId);
    if (!target) {
      return res.status(404).json({ success: false, error: { code: 'REPLY_NOT_FOUND', message: 'Reply not found.' } });
    }
    post.replies.forEach((r) => {
      r.isAccepted = r.id === target.id;
    });
    post.acceptedReplyId = target.id;
    store.save();
    res.json({ success: true, data: post });
  });

  router.post('/instances/:slug/community/reports', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      postId: z.string().trim().min(1),
      reason: z.string().trim().min(4).max(300),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide a valid reason (4+ chars).' } });
    }
    const post = store.state.communityPosts.find((p) => p.id === req.params.postId || p.id === parsed.data.postId);
    const report = {
      id: makeId('rpt'),
      instanceId: inst.id,
      postId: parsed.data.postId,
      postTitle: post?.title || 'Reported Item',
      reporterName: req.user?.name || 'Member',
      reason: parsed.data.reason,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    store.state.moderationReports.unshift(report);
    store.save();
    res.status(201).json({ success: true, data: report });
  });

  // ============================================================================
  // 5. EDUCATION & ASSESSMENT LMS ENGINE (Strips answer keys from client!)
  // ============================================================================
  router.get('/instances/:slug/education/courses', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const actor = getActorId(req);
    const courses = store.state.courses
      .filter((c) => c.instanceId === inst.id)
      .map((c) => ({
        ...c,
        // Never leak quiz answer keys to clients
        quiz: c.quiz.map(({ id, prompt, options }) => ({ id, prompt, options })),
      }));
    const enrollments = store.state.enrollments.filter((e) => e.instanceId === inst.id && e.userId === actor);
    res.json({ success: true, data: { courses, enrollments } });
  });

  router.post('/instances/:slug/education/enroll', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ courseId: z.string().trim().min(1), learnerName: z.string().trim().min(2).max(60).optional() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Course ID required.' } });
    }
    const course = store.state.courses.find((c) => c.id === parsed.data.courseId && c.instanceId === inst.id);
    if (!course) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Course not found.' } });
    }
    const actor = getActorId(req);
    let enrollment = store.state.enrollments.find((e) => e.courseId === course.id && e.userId === actor);
    if (!enrollment) {
      enrollment = {
        id: makeId('enr'),
        instanceId: inst.id,
        courseId: course.id,
        userId: actor,
        learnerName: req.user?.name || parsed.data.learnerName || 'Learner',
        completedLessonIds: [],
        passed: false,
        enrolledAt: new Date().toISOString(),
      };
      store.state.enrollments.push(enrollment);
      store.save();
    }
    res.status(201).json({ success: true, data: enrollment });
  });

  router.post('/instances/:slug/education/lessons/complete', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ courseId: z.string().trim().min(1), lessonId: z.string().trim().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Course and lesson ID required.' } });
    }
    const actor = getActorId(req);
    const enrollment = store.state.enrollments.find(
      (e) => e.instanceId === inst.id && e.courseId === parsed.data.courseId && e.userId === actor
    );
    if (!enrollment) {
      return res.status(403).json({ success: false, error: { code: 'NOT_ENROLLED', message: 'Enroll in the course first.' } });
    }
    if (!enrollment.completedLessonIds.includes(parsed.data.lessonId)) {
      enrollment.completedLessonIds.push(parsed.data.lessonId);
      store.save();
    }
    res.json({ success: true, data: enrollment });
  });

  router.post('/instances/:slug/education/quiz/submit', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      courseId: z.string().trim().min(1),
      answers: z.record(z.string(), z.number().int().min(0).max(10)),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid quiz submission.' } });
    }
    const course = store.state.courses.find((c) => c.id === parsed.data.courseId && c.instanceId === inst.id);
    if (!course) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Course not found.' } });
    }
    const actor = getActorId(req);
    const enrollment = store.state.enrollments.find(
      (e) => e.instanceId === inst.id && e.courseId === course.id && e.userId === actor
    );
    if (!enrollment) {
      return res.status(403).json({ success: false, error: { code: 'NOT_ENROLLED', message: 'Enroll in the course before taking the quiz.' } });
    }
    let correct = 0;
    for (const q of course.quiz) {
      if (parsed.data.answers[q.id] === q.correctIndex) correct += 1;
    }
    const scorePercent = Math.round((correct / course.quiz.length) * 100);
    const passed = scorePercent >= course.passingScorePercent;
    enrollment.bestScorePercent = Math.max(enrollment.bestScorePercent || 0, scorePercent);
    if (passed) {
      enrollment.passed = true;
      if (!enrollment.certificateCode) {
        enrollment.certificateCode = `CERT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      }
    }
    store.save();
    res.json({
      success: true,
      data: {
        scorePercent,
        correct,
        totalQuestions: course.quiz.length,
        passed,
        certificateCode: enrollment.certificateCode,
        enrollment,
      },
    });
  });

  // ============================================================================
  // 6. FINANCE, INSURANCE & SUSTAINABILITY SIMULATION ENGINE
  // ============================================================================
  router.get('/instances/:slug/finance/accounts', (req: TenantRequest, res) => {
    const inst = req.instance!;
    res.json({
      success: true,
      data: {
        accounts: store.state.financeAccounts.filter((a) => a.instanceId === inst.id),
        ledger: store.state.financeLedger.filter((l) => l.instanceId === inst.id),
        budgets: store.state.financeBudgets.filter((b) => b.instanceId === inst.id),
        claims: store.state.insuranceClaims.filter((c) => c.instanceId === inst.id),
        carbonRetirements: store.state.carbonRetirements.filter((r) => r.instanceId === inst.id),
      },
    });
  });

  router.post('/instances/:slug/finance/transfer', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const idemp = String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '').trim();
    if (idemp && store.state.idempotencyResponses[`tx:${inst.id}:${idemp}`]) {
      return res.json({ success: true, data: store.state.idempotencyResponses[`tx:${inst.id}:${idemp}`], idempotentReplay: true });
    }

    const schema = z.object({
      fromAccountId: z.string().trim().min(1),
      toAccountId: z.string().trim().min(1),
      amountCents: z.number().int().min(100).max(10_000_000),
      memo: z.string().trim().min(2).max(120),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid source, destination, positive amount, and memo required.' } });
    }
    if (parsed.data.fromAccountId === parsed.data.toAccountId) {
      return res.status(400).json({ success: false, error: { code: 'SAME_ACCOUNT', message: 'Source and destination accounts must differ.' } });
    }
    const fromAcc = store.state.financeAccounts.find((a) => a.id === parsed.data.fromAccountId && a.instanceId === inst.id);
    const toAcc = store.state.financeAccounts.find((a) => a.id === parsed.data.toAccountId && a.instanceId === inst.id);
    if (!fromAcc || !toAcc) {
      return res.status(404).json({ success: false, error: { code: 'ACCOUNT_NOT_FOUND', message: 'Account not found.' } });
    }
    if (fromAcc.balanceCents < parsed.data.amountCents) {
      return res.status(409).json({ success: false, error: { code: 'INSUFFICIENT_FUNDS', message: 'Transfer rejected: insufficient balance (overdraft guard).' } });
    }

    // Atomic double-entry adjustment
    fromAcc.balanceCents -= parsed.data.amountCents;
    toAcc.balanceCents += parsed.data.amountCents;

    const entry = {
      id: makeId('ldg'),
      instanceId: inst.id,
      fromAccountId: fromAcc.id,
      fromLabel: fromAcc.label,
      toAccountId: toAcc.id,
      toLabel: toAcc.label,
      amountCents: parsed.data.amountCents,
      memo: parsed.data.memo,
      idempotencyKey: idemp || undefined,
      createdAt: new Date().toISOString(),
    };
    store.state.financeLedger.unshift(entry);
    if (idemp) store.state.idempotencyResponses[`tx:${inst.id}:${idemp}`] = entry;
    store.save();
    res.status(201).json({ success: true, data: entry });
  });

  router.post('/instances/:slug/finance/insurance/quote', (req: TenantRequest, res) => {
    const schema = z.object({
      assetValueUsd: z.number().min(1000).max(5_000_000),
      riskTier: z.enum(['low', 'standard', 'elevated']),
      deductibleUsd: z.number().min(250).max(10000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide valid asset value, risk tier, and deductible.' } });
    }
    const mult = parsed.data.riskTier === 'low' ? 0.012 : parsed.data.riskTier === 'standard' ? 0.018 : 0.027;
    const deductibleCredit = Math.min(0.35, parsed.data.deductibleUsd / 20000);
    const annualUsd = Math.round(parsed.data.assetValueUsd * mult * (1 - deductibleCredit));
    res.json({
      success: true,
      data: {
        annualPremiumUsd: annualUsd,
        monthlyPremiumUsd: Number((annualUsd / 12).toFixed(2)),
        coverageLimitUsd: parsed.data.assetValueUsd,
        deductibleUsd: parsed.data.deductibleUsd,
        simulationNote: 'Educational underwriting estimate only.',
      },
    });
  });

  router.post('/instances/:slug/finance/claims', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      policyNumber: z.string().trim().min(4).max(30),
      claimantName: z.string().trim().min(2).max(80),
      incidentType: z.string().trim().min(3).max(80),
      amountCents: z.number().int().min(100).max(10_000_000),
      description: z.string().trim().min(6).max(500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid claim fields.' } });
    }
    const claim = {
      id: makeId('clm'),
      instanceId: inst.id,
      ...parsed.data,
      status: 'submitted' as const,
      createdAt: new Date().toISOString(),
    };
    store.state.insuranceClaims.unshift(claim);
    store.save();
    res.status(201).json({ success: true, data: claim });
  });

  router.patch('/instances/:slug/finance/claims/:claimId', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({ status: z.enum(['under_review', 'approved', 'denied']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid claim decision.' } });
    }
    const claim = store.state.insuranceClaims.find((c) => c.id === req.params.claimId && c.instanceId === inst.id);
    if (!claim) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
    }
    claim.status = parsed.data.status;
    store.save();
    res.json({ success: true, data: claim });
  });

  router.post('/instances/:slug/finance/carbon/calculate', (req: TenantRequest, res) => {
    const schema = z.object({
      electricityKwh: z.number().min(0).max(1_000_000),
      flightHours: z.number().min(0).max(5000),
      commuteKm: z.number().min(0).max(500_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid activity metrics.' } });
    }
    const electricityTonnes = parsed.data.electricityKwh * 0.000385;
    const flightTonnes = parsed.data.flightHours * 0.25;
    const commuteTonnes = parsed.data.commuteKm * 0.00017;
    const totalTonnesCo2e = Number((electricityTonnes + flightTonnes + commuteTonnes).toFixed(2));
    res.json({
      success: true,
      data: {
        totalTonnesCo2e,
        breakdown: {
          electricityTonnes: Number(electricityTonnes.toFixed(2)),
          flightTonnes: Number(flightTonnes.toFixed(2)),
          commuteTonnes: Number(commuteTonnes.toFixed(2)),
        },
        estimatedOffsetUsd: Math.round(totalTonnesCo2e * 18),
      },
    });
  });

  router.post('/instances/:slug/finance/carbon/retire', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      projectName: z.string().trim().min(3).max(120),
      tonnesCo2e: z.number().min(0.5).max(10000),
      beneficiaryName: z.string().trim().min(2).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid retirement details.' } });
    }
    const retirement = {
      id: makeId('crb'),
      instanceId: inst.id,
      serialCode: `VCS-SIM-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      projectName: parsed.data.projectName,
      tonnesCo2e: parsed.data.tonnesCo2e,
      beneficiaryName: parsed.data.beneficiaryName,
      createdAt: new Date().toISOString(),
    };
    store.state.carbonRetirements.unshift(retirement);
    store.save();
    res.status(201).json({ success: true, data: retirement });
  });

  // ============================================================================
  // 7. OPERATIONS PIPELINE (CRM, ATS, 311, HR, LOGISTICS, CLINICAL/LEGAL SIM, WAITLIST)
  // ============================================================================
  router.get('/instances/:slug/ops/items', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const items = store.state.opsItems.filter((i) => i.instanceId === inst.id);
    const waitlist = store.state.waitlist.filter((w) => w.instanceId === inst.id);
    res.json({ success: true, data: { items, waitlist } });
  });

  router.post('/instances/:slug/ops/items', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      title: z.string().trim().min(3).max(140),
      category: z.string().trim().min(2).max(80),
      priority: z.enum(['low', 'medium', 'high', 'urgent']),
      requesterName: z.string().trim().min(2).max(80),
      requesterEmail: z.string().trim().email(),
      details: z.string().trim().min(5).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Please complete all workflow fields.' } });
    }
    const now = new Date().toISOString();
    const item = {
      id: makeId('ops'),
      instanceId: inst.id,
      referenceCode: `${inst.categorySlug.slice(0, 3).toUpperCase()}-${Math.floor(3000 + Math.random() * 6999)}`,
      ...parsed.data,
      status: 'new' as const,
      assignee: 'Queue Triage',
      createdAt: now,
      updatedAt: now,
    };
    store.state.opsItems.unshift(item);
    store.save();
    res.status(201).json({ success: true, data: item });
  });

  router.patch('/instances/:slug/ops/items/:itemId/status', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      status: z.enum(['new', 'in_review', 'approved', 'in_progress', 'completed', 'rejected']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid workflow status.' } });
    }
    const item = store.state.opsItems.find((i) => i.id === req.params.itemId && i.instanceId === inst.id);
    if (!item) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Workflow item not found.' } });
    }
    item.status = parsed.data.status;
    item.updatedAt = new Date().toISOString();
    store.save();
    res.json({ success: true, data: item });
  });

  router.post('/instances/:slug/ops/waitlist', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email(),
      referredByCode: z.string().trim().max(24).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Name and valid email required.' } });
    }
    const email = parsed.data.email.toLowerCase();
    const existing = store.state.waitlist.find((w) => w.instanceId === inst.id && w.email === email);
    if (existing) {
      return res.status(409).json({ success: false, error: { code: 'ALREADY_JOINED', message: 'This email is already on the waitlist.' } });
    }
    const refCode = `WV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (parsed.data.referredByCode) {
      const referrer = store.state.waitlist.find(
        (w) => w.instanceId === inst.id && w.referralCode.toUpperCase() === parsed.data.referredByCode!.toUpperCase()
      );
      if (referrer) {
        referrer.referralCount += 1;
      }
    }
    const sub = {
      id: makeId('wl'),
      instanceId: inst.id,
      email,
      name: parsed.data.name,
      referralCode: refCode,
      referredByCode: parsed.data.referredByCode || undefined,
      referralCount: 0,
      createdAt: new Date().toISOString(),
    };
    store.state.waitlist.push(sub);
    store.save();

    // Compute rank sorted by referrals desc, then createdAt asc
    const ranked = store.state.waitlist
      .filter((w) => w.instanceId === inst.id)
      .sort((a, b) => b.referralCount - a.referralCount || a.createdAt.localeCompare(b.createdAt));
    const position = ranked.findIndex((w) => w.id === sub.id) + 1;
    res.status(201).json({ success: true, data: { subscriber: sub, queuePosition: position } });
  });

  // ============================================================================
  // 8. TECHNICAL PLATFORMS (API Keys, Webhooks, Cloud Drive, Utilities, Geo, Web3)
  // ============================================================================
  router.get('/instances/:slug/tech/overview', (req: TenantRequest, res) => {
    const inst = req.instance!;
    res.json({
      success: true,
      data: {
        apiKeys: store.state.apiKeys
          .filter((k) => k.instanceId === inst.id)
          .map(({ id, name, prefix, scopes, revoked, createdAt }) => ({ id, name, prefix, scopes, revoked, createdAt })),
        webhookLogs: store.state.webhookLogs.filter((w) => w.instanceId === inst.id),
        driveFiles: store.state.driveFiles.filter((f) => f.instanceId === inst.id),
        utilityPresets: store.state.utilityPresets.filter((p) => p.instanceId === inst.id),
        geoFeatures: store.state.geoFeatures.filter((g) => g.instanceId === inst.id),
        chainBlocks: store.state.chainBlocks.filter((b) => b.instanceId === inst.id),
        daoProposals: store.state.daoProposals.filter((d) => d.instanceId === inst.id),
      },
    });
  });

  router.post('/instances/:slug/tech/keys', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      scopes: z.array(z.string().trim().min(2).max(40)).min(1).max(6),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Key name and at least one scope required.' } });
    }
    const rawSecret = `wv_live_${crypto.randomBytes(16).toString('hex')}`;
    const record = {
      id: makeId('key'),
      instanceId: inst.id,
      name: parsed.data.name,
      prefix: rawSecret.slice(0, 12),
      keyHash: sha256Hex(rawSecret),
      scopes: parsed.data.scopes,
      revoked: false,
      createdAt: new Date().toISOString(),
    };
    store.state.apiKeys.unshift(record);
    store.save();
    res.status(201).json({
      success: true,
      data: {
        key: { id: record.id, name: record.name, prefix: record.prefix, scopes: record.scopes, revoked: record.revoked, createdAt: record.createdAt },
        rawSecretOnce: rawSecret,
      },
    });
  });

  router.delete('/instances/:slug/tech/keys/:keyId', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const key = store.state.apiKeys.find((k) => k.id === req.params.keyId && k.instanceId === inst.id);
    if (!key) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'API key not found.' } });
    }
    key.revoked = true;
    store.save();
    res.json({ success: true, data: { id: key.id, revoked: true } });
  });

  router.post('/instances/:slug/tech/webhooks/test', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      event: z.string().trim().min(3).max(60),
      targetUrl: z.string().trim().url().max(240),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid event and target HTTPS URL required.' } });
    }
    if (!isPublicWebhookTarget(parsed.data.targetUrl)) {
      return res.status(400).json({
        success: false,
        error: { code: 'BLOCKED_TARGET', message: 'Private, loopback, and link-local addresses are blocked by SSRF policy.' },
      });
    }
    const payload = JSON.stringify({ event: parsed.data.event, instance: inst.slug, timestamp: new Date().toISOString() });
    const sig = hmacSha256Hex('webverse_webhook_sim_secret', payload).slice(0, 32);
    const log = {
      id: makeId('whk'),
      instanceId: inst.id,
      event: parsed.data.event,
      targetUrl: parsed.data.targetUrl,
      signature: sig,
      statusCode: 200,
      createdAt: new Date().toISOString(),
    };
    store.state.webhookLogs.unshift(log);
    store.save();
    res.status(201).json({ success: true, data: log });
  });

  router.post('/instances/:slug/tech/drive/files', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      folder: z.string().trim().min(1).max(60),
      mimeType: z.string().trim().min(3).max(80),
      sizeKb: z.number().int().min(1).max(500_000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid file metadata.' } });
    }
    if (parsed.data.name.includes('..') || parsed.data.folder.includes('..')) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_PATH', message: 'Path traversal segments are rejected.' } });
    }
    const usedKb = store.state.driveFiles
      .filter((f) => f.instanceId === inst.id && !f.trashed)
      .reduce((sum, f) => sum + f.sizeKb, 0);
    const quotaKb = 1024 * 100; // 100 MB workspace quota
    if (usedKb + parsed.data.sizeKb > quotaKb) {
      return res.status(413).json({ success: false, error: { code: 'QUOTA_EXCEEDED', message: 'Workspace 100 MB storage quota exceeded.' } });
    }
    const file = {
      id: makeId('drv'),
      instanceId: inst.id,
      name: parsed.data.name,
      folder: parsed.data.folder.startsWith('/') ? parsed.data.folder : `/${parsed.data.folder}`,
      mimeType: parsed.data.mimeType,
      sizeKb: parsed.data.sizeKb,
      trashed: false,
      createdAt: new Date().toISOString(),
    };
    store.state.driveFiles.unshift(file);
    store.save();
    res.status(201).json({ success: true, data: file });
  });

  router.post('/instances/:slug/tech/drive/files/:fileId/share', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const file = store.state.driveFiles.find((f) => f.id === req.params.fileId && f.instanceId === inst.id);
    if (!file || file.trashed) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Active file not found.' } });
    }
    file.shareToken = `shr_${crypto.randomBytes(6).toString('hex')}`;
    file.shareExpiresAt = new Date(Date.now() + 86400000 * 7).toISOString();
    store.save();
    res.json({ success: true, data: file });
  });

  router.post('/instances/:slug/tech/drive/files/:fileId/toggle-trash', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const file = store.state.driveFiles.find((f) => f.id === req.params.fileId && f.instanceId === inst.id);
    if (!file) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found.' } });
    }
    file.trashed = !file.trashed;
    store.save();
    res.json({ success: true, data: file });
  });

  router.post('/instances/:slug/tech/utilities/run', (req: TenantRequest, res) => {
    const schema = z.object({
      toolSlug: z.enum(['compound-roi', 'json-format', 'sha256-hash', 'unit-convert', 'password-entropy']),
      payload: z.record(z.string(), z.unknown()),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Unknown utility tool or payload.' } });
    }
    const { toolSlug, payload } = parsed.data;
    if (toolSlug === 'compound-roi') {
      const principal = Number(payload.principal || 0);
      const rate = Number(payload.annualRatePct || 0);
      const years = Number(payload.years || 0);
      if (principal < 0 || rate < 0 || years < 0 || years > 100) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'Inputs out of bounds.' } });
      }
      const futureValue = Number((principal * Math.pow(1 + rate / 100, years)).toFixed(2));
      const gain = Number((futureValue - principal).toFixed(2));
      return res.json({ success: true, data: { futureValue, totalGain: gain, summary: `Future Value: $${futureValue.toLocaleString()} (+$${gain.toLocaleString()})` } });
    }
    if (toolSlug === 'json-format') {
      try {
        const obj = JSON.parse(String(payload.raw || ''));
        const formatted = JSON.stringify(obj, null, 2);
        return res.json({ success: true, data: { formatted, keys: Object.keys(obj || {}).length, summary: `Valid JSON (${formatted.length} chars)` } });
      } catch (err) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_JSON', message: (err as Error).message } });
      }
    }
    if (toolSlug === 'sha256-hash') {
      const text = String(payload.text || '');
      const digest = sha256Hex(text);
      return res.json({ success: true, data: { digest, base64: Buffer.from(text, 'utf8').toString('base64'), summary: `SHA-256: ${digest.slice(0, 20)}...` } });
    }
    if (toolSlug === 'unit-convert') {
      const km = Number(payload.km || 0);
      const miles = Number((km * 0.621371).toFixed(4));
      const meters = Math.round(km * 1000);
      return res.json({ success: true, data: { km, miles, meters, summary: `${km} km = ${miles} mi (${meters} m)` } });
    }
    // password-entropy
    const candidate = String(payload.password || '');
    let pool = 0;
    if (/[a-z]/.test(candidate)) pool += 26;
    if (/[A-Z]/.test(candidate)) pool += 26;
    if (/[0-9]/.test(candidate)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(candidate)) pool += 32;
    const entropyBits = pool > 0 ? Math.round(candidate.length * Math.log2(pool)) : 0;
    const rating = entropyBits >= 72 ? 'Strong' : entropyBits >= 48 ? 'Moderate' : 'Weak';
    return res.json({ success: true, data: { entropyBits, rating, length: candidate.length, summary: `${entropyBits} bits (${rating})` } });
  });

  router.post('/instances/:slug/tech/utilities/presets', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      toolSlug: z.string().trim().min(2).max(40),
      name: z.string().trim().min(2).max(80),
      inputJson: z.string().trim().min(2).max(2000),
      outputSummary: z.string().trim().min(2).max(200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid preset.' } });
    }
    const preset = {
      id: makeId('prs'),
      instanceId: inst.id,
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    store.state.utilityPresets.unshift(preset);
    store.save();
    res.status(201).json({ success: true, data: preset });
  });

  router.post('/instances/:slug/tech/geo/features', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      kind: z.enum(['station', 'waypoint', 'facility']),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      tempC: z.number().min(-60).max(60).optional(),
      aqi: z.number().int().min(0).max(500).optional(),
      notes: z.string().trim().min(2).max(200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid coordinates (-90..90, -180..180) and details required.' } });
    }
    const feature = { id: makeId('geo'), instanceId: inst.id, ...parsed.data };
    store.state.geoFeatures.push(feature);
    store.save();
    res.status(201).json({ success: true, data: feature });
  });

  router.post('/instances/:slug/tech/web3/tx', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      from: z.string().trim().min(3).max(48),
      to: z.string().trim().min(3).max(48),
      amount: z.number().positive().max(1_000_000),
      memo: z.string().trim().min(2).max(120),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid simulated transaction.' } });
    }
    const existing = store.state.chainBlocks.filter((b) => b.instanceId === inst.id);
    const prevBlock = existing[existing.length - 1];
    const index = prevBlock ? prevBlock.index + 1 : 0;
    const prevHash = prevBlock ? prevBlock.hash : '0'.repeat(64);
    const txs = [{ id: makeId('tx'), ...parsed.data }];
    const hash = sha256Hex(JSON.stringify({ index, prevHash, transactions: txs }));
    const block = {
      index,
      instanceId: inst.id,
      timestamp: new Date().toISOString(),
      prevHash,
      hash,
      transactions: txs,
    };
    store.state.chainBlocks.push(block);
    store.save();
    res.status(201).json({ success: true, data: block });
  });

  router.post('/instances/:slug/tech/web3/dao/vote', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      proposalId: z.string().trim().min(1),
      choice: z.enum(['for', 'against']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Proposal ID and vote choice required.' } });
    }
    const prop = store.state.daoProposals.find((d) => d.id === parsed.data.proposalId && d.instanceId === inst.id);
    if (!prop) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'DAO proposal not found.' } });
    }
    const voter = getActorId(req);
    if (prop.voterIds.includes(voter)) {
      return res.status(409).json({ success: false, error: { code: 'ALREADY_VOTED', message: 'Each participant can vote once per proposal.' } });
    }
    prop.voterIds.push(voter);
    if (parsed.data.choice === 'for') prop.votesFor += 1;
    else prop.votesAgainst += 1;
    if (prop.votesFor + prop.votesAgainst >= prop.quorum) {
      prop.status = prop.votesFor > prop.votesAgainst ? 'passed' : 'rejected';
    }
    store.save();
    res.json({ success: true, data: prop });
  });

  // ============================================================================
  // 9. INTERACTIVE WORKSPACE RECORDS (Builder, Matches, Channels, Flags, Pledges)
  // ============================================================================
  router.get('/instances/:slug/workspace/records', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const kind = String(req.query.kind || '').trim();
    const list = store.state.workspaceRecords.filter((r) => {
      if (r.instanceId !== inst.id) return false;
      if (kind && r.kind !== kind) return false;
      return true;
    });
    res.json({ success: true, data: list });
  });

  router.post('/instances/:slug/workspace/records', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      kind: z.string().trim().min(2).max(40),
      title: z.string().trim().min(1).max(160),
      payload: z.record(z.string(), z.unknown()),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid kind, title, and payload required.' } });
    }
    const now = new Date().toISOString();
    const rec = {
      id: makeId('wrk'),
      instanceId: inst.id,
      kind: parsed.data.kind,
      title: parsed.data.title,
      payload: parsed.data.payload,
      createdAt: now,
      updatedAt: now,
    };
    store.state.workspaceRecords.unshift(rec);
    store.save();
    res.status(201).json({ success: true, data: rec });
  });

  router.patch('/instances/:slug/workspace/records/:recordId', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const schema = z.object({
      title: z.string().trim().min(1).max(160).optional(),
      payload: z.record(z.string(), z.unknown()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid workspace update.' } });
    }
    const rec = store.state.workspaceRecords.find((r) => r.id === req.params.recordId && r.instanceId === inst.id);
    if (!rec) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Workspace record not found.' } });
    }
    if (parsed.data.title) rec.title = parsed.data.title;
    if (parsed.data.payload) rec.payload = { ...rec.payload, ...parsed.data.payload };
    rec.updatedAt = new Date().toISOString();
    store.save();
    res.json({ success: true, data: rec });
  });

  router.delete('/instances/:slug/workspace/records/:recordId', (req: TenantRequest, res) => {
    const inst = req.instance!;
    const idx = store.state.workspaceRecords.findIndex((r) => r.id === req.params.recordId && r.instanceId === inst.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Workspace record not found.' } });
    }
    store.state.workspaceRecords.splice(idx, 1);
    store.save();
    res.json({ success: true, data: { deletedId: req.params.recordId } });
  });

  return router;
}
