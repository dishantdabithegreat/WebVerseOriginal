import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';

describe('WEBVERSE Full-Stack Platform Verification', () => {
  const app = createApp({ forTest: true });

  it('exposes health check and all 60 website categories + 60 live demo sites', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.categoriesCount).toBe(60);
    expect(health.body.data.instancesCount).toBe(60);

    const reg = await request(app).get('/api/v1/registry/categories');
    expect(reg.status).toBe(200);
    expect(reg.body.data).toHaveLength(60);
    expect(reg.body.meta.totalSubtypes).toBeGreaterThanOrEqual(180);
  });

  it('enforces authentication, password verification, admin claim, and RBAC', async () => {
    const unauthAdmin = await request(app).get('/api/v1/admin/overview');
    expect(unauthAdmin.status).toBe(401);

    const regUser = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Regular Builder', email: 'builder@example.org', password: 'StrongPassword123!' });
    expect(regUser.status).toBe(201);
    const userToken = regUser.body.data.token as string;

    const badLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'builder@example.org', password: 'WrongPassword' });
    expect(badLogin.status).toBe(401);

    const forbiddenAdmin = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    const claim = await request(app)
      .post('/api/v1/auth/claim-admin')
      .send({ name: 'Lead Admin', email: 'admin@example.org', password: 'AdminPassword123!' });
    expect(claim.status).toBe(201);
    const adminToken = claim.body.data.token as string;

    const okAdmin = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(okAdmin.status).toBe(200);
    expect(okAdmin.body.data.progressTracker).toHaveLength(60);
  });

  it('supports Studio instance creation, draft privacy, and cross-tenant isolation', async () => {
    const u1 = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Owner One', email: 'owner1@example.org', password: 'Password123!' });
    const token1 = u1.body.data.token as string;

    const created = await request(app)
      .post('/api/v1/studio/instances')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Private Draft Store',
        slug: 'private-draft-store',
        tagline: 'Testing draft isolation and Studio launch.',
        categorySlug: 'ecommerce-retail',
        subtypeSlug: 'd2c-brand-store',
        status: 'draft',
      });
    expect(created.status).toBe(201);

    // Public caller cannot access private draft
    const publicRead = await request(app).get('/api/v1/studio/instances/private-draft-store');
    expect(publicRead.status).toBe(403);

    // Owner can publish it
    const pub = await request(app)
      .patch('/api/v1/studio/instances/private-draft-store')
      .set('Authorization', `Bearer ${token1}`)
      .send({ status: 'published' });
    expect(pub.status).toBe(200);

    const nowPublic = await request(app).get('/api/v1/studio/instances/private-draft-store');
    expect(nowPublic.status).toBe(200);
  });

  it('runs commerce checkout with idempotency, stock decrement, refund restoration, and auction bidding', async () => {
    const prods = await request(app).get('/api/v1/instances/demo-ecommerce-retail/commerce/products');
    expect(prods.status).toBe(200);
    const lamp = prods.body.data.products[0];
    const initialStock = lamp.stock as number;

    const chk1 = await request(app)
      .post('/api/v1/instances/demo-ecommerce-retail/commerce/checkout')
      .set('Idempotency-Key', 'test-idem-1')
      .send({
        customerName: 'Sam Buyer',
        customerEmail: 'sam@example.org',
        shippingAddress: '100 Market St, San Francisco',
        couponCode: 'SAVE15',
        items: [{ productId: lamp.id, variant: lamp.variants[0], quantity: 2 }],
      });
    expect(chk1.status).toBe(201);
    const orderId = chk1.body.data.id as string;

    // Idempotent replay should not decrement stock twice
    const chkReplay = await request(app)
      .post('/api/v1/instances/demo-ecommerce-retail/commerce/checkout')
      .set('Idempotency-Key', 'test-idem-1')
      .send({
        customerName: 'Sam Buyer',
        customerEmail: 'sam@example.org',
        shippingAddress: '100 Market St, San Francisco',
        items: [{ productId: lamp.id, variant: lamp.variants[0], quantity: 2 }],
      });
    expect(chkReplay.status).toBe(200);
    expect(chkReplay.body.data.id).toBe(orderId);

    const afterOrder = await request(app).get('/api/v1/instances/demo-ecommerce-retail/commerce/products');
    expect(afterOrder.body.data.products[0].stock).toBe(initialStock - 2);

    // Refund restores stock
    const refund = await request(app).post(`/api/v1/instances/demo-ecommerce-retail/commerce/orders/${orderId}/refund`);
    expect(refund.status).toBe(200);
    expect(refund.body.data.status).toBe('refunded');

    const afterRefund = await request(app).get('/api/v1/instances/demo-ecommerce-retail/commerce/products');
    expect(afterRefund.body.data.products[0].stock).toBe(initialStock);

    // Auction bid validation
    const lots = await request(app).get('/api/v1/instances/demo-auctions-trading/commerce/products');
    const lot = lots.body.data.products[0];
    const lowBid = await request(app)
      .post('/api/v1/instances/demo-auctions-trading/commerce/bids')
      .send({ productId: lot.id, amountCents: lot.currentBidCents + 100 });
    expect(lowBid.status).toBe(400);

    const validBid = await request(app)
      .post('/api/v1/instances/demo-auctions-trading/commerce/bids')
      .send({ productId: lot.id, amountCents: lot.currentBidCents + 10000, bidderName: 'Ada Lovelace' });
    expect(validBid.status).toBe(201);
  });

  it('prevents slot overbooking and enforces single-use event ticket check-in', async () => {
    const resList = await request(app).get('/api/v1/instances/demo-food-hospitality/booking/resources');
    const patio = resList.body.data.resources[1]; // capacity 4
    const today = resList.body.data.date;

    const b1 = await request(app)
      .post('/api/v1/instances/demo-food-hospitality/booking/reservations')
      .send({
        resourceId: patio.id,
        date: today,
        slot: '19:00',
        partySize: 4,
        guestName: 'Party Four',
        guestEmail: 'four@example.org',
      });
    expect(b1.status).toBe(201);
    const ticketCode = b1.body.data.ticketCode as string;

    const b2 = await request(app)
      .post('/api/v1/instances/demo-food-hospitality/booking/reservations')
      .send({
        resourceId: patio.id,
        date: today,
        slot: '19:00',
        partySize: 1,
        guestName: 'Overflow Guest',
        guestEmail: 'overflow@example.org',
      });
    expect(b2.status).toBe(409);

    const checkin1 = await request(app)
      .post('/api/v1/instances/demo-food-hospitality/booking/tickets/checkin')
      .send({ ticketCode });
    expect(checkin1.status).toBe(200);

    const checkinReplay = await request(app)
      .post('/api/v1/instances/demo-food-hospitality/booking/tickets/checkin')
      .send({ ticketCode });
    expect(checkinReplay.status).toBe(409);
  });

  it('handles wiki revision rollback, server-side LMS quiz grading, double-entry finance, and Web3 DAO voting', async () => {
    // Wiki revision & rollback
    const wikiList = await request(app).get('/api/v1/instances/demo-wiki-knowledge-bases/content/items');
    const page = wikiList.body.data[0];
    const originalTitle = page.title;

    await request(app)
      .put(`/api/v1/instances/demo-wiki-knowledge-bases/content/items/${page.id}`)
      .send({ title: 'Edited Title v2', body: 'Updated architecture notes for revision 2.', summary: 'v2 edit' });

    const rollback = await request(app)
      .post(`/api/v1/instances/demo-wiki-knowledge-bases/content/items/${page.id}/rollback`)
      .send({ version: 1 });
    expect(rollback.status).toBe(200);
    expect(rollback.body.data.title).toBe(originalTitle);

    // Education LMS: ensure answer keys are stripped, then enroll & pass quiz
    const coursesRes = await request(app).get('/api/v1/instances/demo-education-elearning/education/courses');
    const course = coursesRes.body.data.courses[0];
    expect(course.quiz[0].correctIndex).toBeUndefined();

    await request(app)
      .post('/api/v1/instances/demo-education-elearning/education/enroll')
      .set('X-Guest-Session', 'lms_tester')
      .send({ courseId: course.id, learnerName: 'Grace Hopper' });

    const quizRes = await request(app)
      .post('/api/v1/instances/demo-education-elearning/education/quiz/submit')
      .set('X-Guest-Session', 'lms_tester')
      .send({
        courseId: course.id,
        answers: {
          [course.quiz[0].id]: 1,
          [course.quiz[1].id]: 0,
          [course.quiz[2].id]: 1,
        },
      });
    expect(quizRes.status).toBe(200);
    expect(quizRes.body.data.passed).toBe(true);
    expect(quizRes.body.data.certificateCode).toMatch(/^CERT-/);

    // Finance overdraft guard & transfer
    const fin = await request(app).get('/api/v1/instances/demo-finance-banking/finance/accounts');
    const [acc1, acc2] = fin.body.data.accounts;
    const overdraft = await request(app)
      .post('/api/v1/instances/demo-finance-banking/finance/transfer')
      .send({ fromAccountId: acc1.id, toAccountId: acc2.id, amountCents: 5_000_000, memo: 'Too large' });
    expect(overdraft.status).toBe(409);

    const okTransfer = await request(app)
      .post('/api/v1/instances/demo-finance-banking/finance/transfer')
      .send({ fromAccountId: acc1.id, toAccountId: acc2.id, amountCents: 25000, memo: 'Reserve funding' });
    expect(okTransfer.status).toBe(201);

    // Web3 block mining & DAO double-vote guard
    const web3 = await request(app).get('/api/v1/instances/demo-blockchain-web3/tech/overview');
    const prevTop = web3.body.data.chainBlocks[web3.body.data.chainBlocks.length - 1];
    const mined = await request(app)
      .post('/api/v1/instances/demo-blockchain-web3/tech/web3/tx')
      .send({ from: '0xALICE', to: '0xBOB', amount: 42, memo: 'Test block' });
    expect(mined.status).toBe(201);
    expect(mined.body.data.prevHash).toBe(prevTop.hash);

    const prop = web3.body.data.daoProposals[0];
    const v1 = await request(app)
      .post('/api/v1/instances/demo-blockchain-web3/tech/web3/dao/vote')
      .set('X-Guest-Session', 'dao_voter_1')
      .send({ proposalId: prop.id, choice: 'for' });
    expect(v1.status).toBe(200);

    const v2 = await request(app)
      .post('/api/v1/instances/demo-blockchain-web3/tech/web3/dao/vote')
      .set('X-Guest-Session', 'dao_voter_1')
      .send({ proposalId: prop.id, choice: 'against' });
    expect(v2.status).toBe(409);
  });

  it('supports operations pipeline, viral waitlist ranking, developer API keys + SSRF protection, and utilities', async () => {
    // Ops ATS workflow
    const opsCreate = await request(app)
      .post('/api/v1/instances/demo-jobs-recruitment/ops/items')
      .send({
        title: 'Staff Distributed Systems Engineer',
        category: 'Engineering',
        priority: 'high',
        requesterName: 'Taylor Hiring',
        requesterEmail: 'taylor@example.org',
        details: 'Lead multi-region consistency architecture.',
      });
    expect(opsCreate.status).toBe(201);
    const opsId = opsCreate.body.data.id as string;

    const opsUpdate = await request(app)
      .patch(`/api/v1/instances/demo-jobs-recruitment/ops/items/${opsId}/status`)
      .send({ status: 'approved' });
    expect(opsUpdate.status).toBe(200);
    expect(opsUpdate.body.data.status).toBe('approved');

    // Landing waitlist referral boost
    const w1 = await request(app)
      .post('/api/v1/instances/demo-landing-pages-microsites/ops/waitlist')
      .send({ name: 'First Early', email: 'first@example.org' });
    expect(w1.status).toBe(201);
    const refCode = w1.body.data.subscriber.referralCode as string;

    const w2 = await request(app)
      .post('/api/v1/instances/demo-landing-pages-microsites/ops/waitlist')
      .send({ name: 'Second Invited', email: 'second@example.org', referredByCode: refCode });
    expect(w2.status).toBe(201);
    expect(w2.body.data.queuePosition).toBeGreaterThanOrEqual(1);

    // Developer platform show-once API key & SSRF webhook guard
    const keyRes = await request(app)
      .post('/api/v1/instances/demo-developer-platforms/tech/keys')
      .send({ name: 'CI Build Key', scopes: ['read:registry', 'write:deployments'] });
    expect(keyRes.status).toBe(201);
    expect(keyRes.body.data.rawSecretOnce).toMatch(/^wv_live_/);

    const ssrfBlocked = await request(app)
      .post('/api/v1/instances/demo-developer-platforms/tech/webhooks/test')
      .send({ event: 'order.created', targetUrl: 'http://127.0.0.1:8080/internal' });
    expect(ssrfBlocked.status).toBe(400);

    const safeWebhook = await request(app)
      .post('/api/v1/instances/demo-developer-platforms/tech/webhooks/test')
      .send({ event: 'order.created', targetUrl: 'https://hooks.example.org/events' });
    expect(safeWebhook.status).toBe(201);
    expect(safeWebhook.body.data.signature).toHaveLength(32);

    // Utilities deterministic ROI & SHA-256
    const roi = await request(app)
      .post('/api/v1/instances/demo-online-utilities-calculators/tech/utilities/run')
      .send({ toolSlug: 'compound-roi', payload: { principal: 1000, annualRatePct: 10, years: 2 } });
    expect(roi.status).toBe(200);
    expect(roi.body.data.futureValue).toBe(1210);
  });

  it('supports live cross-platform search and multi-tenant workspace records CRUD', async () => {
    const searchRes = await request(app).get('/api/v1/search?q=kestrel');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.total).toBeGreaterThanOrEqual(1);

    const createRec = await request(app)
      .post('/api/v1/instances/demo-weddings-personal-events/workspace/records')
      .send({
        kind: 'rsvp',
        title: 'Jordan & Avery',
        payload: { guests: 2, meal: 'Herb-Roasted Salmon', attending: true },
      });
    expect(createRec.status).toBe(201);
    const recId = createRec.body.data.id as string;

    const listOwn = await request(app).get('/api/v1/instances/demo-weddings-personal-events/workspace/records?kind=rsvp');
    expect(listOwn.status).toBe(200);
    expect(listOwn.body.data.some((r: { id: string }) => r.id === recId)).toBe(true);

    // Cross-tenant isolation check
    const listOther = await request(app).get('/api/v1/instances/demo-saas-web-applications/workspace/records');
    expect(listOther.status).toBe(200);
    expect(listOther.body.data.some((r: { id: string }) => r.id === recId)).toBe(false);
  });
});

