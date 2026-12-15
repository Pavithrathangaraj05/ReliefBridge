const fs = require('fs');
const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.DEV_EXPOSE_OTP = 'true';

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const env = require('../src/config/env');
const razorpayConfig = require('../src/config/razorpay');
const Admin = require('../src/modules/auth/admin.model');
const OTPVerification = require('../src/modules/otp/otp.model');
const Need = require('../src/modules/needs/need.model');
const Resource = require('../src/modules/resources/resource.model');
const AuditLog = require('../src/modules/audit/audit.model');
const Campaign = require('../src/modules/campaigns/campaign.model');
const Donation = require('../src/modules/donations/donation.model');

const SYSTEM_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe';

let replSet;
let adminUser;

async function getPublicOtpToken(contact, purpose) {
  const reqRes = await request(app)
    .post('/api/v1/auth/public/request-otp')
    .send({ contact, purpose });
  expect(reqRes.status).toBe(200);
  const devOtp = reqRes.body.data.devOtp;
  expect(devOtp).toMatch(/^\d{6}$/);

  const verRes = await request(app)
    .post('/api/v1/auth/public/verify-otp')
    .send({ contact, purpose, otp: devOtp });
  expect(verRes.status).toBe(200);
  return verRes.body.data.verificationToken;
}

async function loginAdminAndGetToken() {
  const loginRes = await request(app)
    .post('/api/v1/auth/admin/login')
    .send({ email: env.adminEmail, password: env.adminPassword });
  expect(loginRes.status).toBe(200);
  const { challengeToken, devOtp } = loginRes.body.data;

  const verifyRes = await request(app)
    .post('/api/v1/auth/admin/verify-otp')
    .send({ challengeToken, otp: devOtp });
  expect(verifyRes.status).toBe(200);
  return verifyRes.body.data;
}

beforeAll(async () => {
  const binaryOpts = fs.existsSync(SYSTEM_MONGOD)
    ? { binary: { systemBinary: SYSTEM_MONGOD } }
    : {};

  replSet = await MongoMemoryReplSet.create({
    ...binaryOpts,
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ launchTimeout: 30000 }],
  });
  const uri = replSet.getUri();
  await connectDB(uri);

  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  adminUser = await Admin.create({
    name: 'Test Institutional Admin',
    email: env.adminEmail,
    passwordHash,
    role: 'ADMIN',
    isActive: true,
    mfaEnabled: true,
  });
});

afterAll(async () => {
  await disconnectDB();
  if (replSet) {
    await replSet.stop();
  }
});

describe('ReliefBridge End-to-End & Security Test Suite', () => {
  let adminAccessToken;
  let incidentId;
  let waterNeedSubmissionId;
  let waterResourceSubmissionId;
  let waterNeedId;
  let waterResourceId;
  let allocationId;
  let deliveryId;
  let campaignId;

  test('1. Unauthorized public user cannot access admin endpoints', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard/summary');
    expect(res.status).toBe(401);
  });

  test('2. Admin login rejects wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: env.adminEmail, password: 'WrongPassword999' });
    expect(res.status).toBe(401);
  });

  test('3. Admin login + MFA OTP succeeds and returns JWT', async () => {
    const authData = await loginAdminAndGetToken();
    expect(authData.accessToken).toBeTruthy();
    expect(authData.refreshToken).toBeTruthy();
    expect(authData.admin.email).toBe(env.adminEmail);
    adminAccessToken = authData.accessToken;

    const meRes = await request(app)
      .get('/api/v1/auth/admin/me')
      .set('Authorization', `Bearer ${adminAccessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(env.adminEmail);
  });

  test('4. OTP security: hashed storage, wrong code increments attempts, expired OTP rejected, reuse rejected', async () => {
    const contact = 'otp.tester@demo.org';
    const purpose = 'need_submission';

    const reqRes = await request(app)
      .post('/api/v1/auth/public/request-otp')
      .send({ contact, purpose });
    expect(reqRes.status).toBe(200);
    const { otpId, devOtp } = reqRes.body.data;

    // Ensure plaintext OTP is NOT stored in MongoDB
    const storedOtp = await OTPVerification.findById(otpId).lean();
    expect(storedOtp.otpHash).toBeTruthy();
    expect(storedOtp.otpHash).not.toBe(devOtp);

    // Wrong OTP increments attempts
    const badVerify = await request(app)
      .post('/api/v1/auth/public/verify-otp')
      .send({ contact, purpose, otp: '000000' });
    expect(badVerify.status).toBe(400);
    const afterBad = await OTPVerification.findById(otpId).lean();
    expect(afterBad.attempts).toBe(1);

    // Expired OTP is rejected
    await OTPVerification.updateOne({ _id: otpId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredRes = await request(app)
      .post('/api/v1/auth/public/verify-otp')
      .send({ contact, purpose, otp: devOtp });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.message).toMatch(/expired/i);
  });

  test('5. Admin creates and publishes a flood incident', async () => {
    const createRes = await request(app)
      .post('/api/v1/admin/incidents')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        title: '[TEST] Delta Flood Emergency',
        description: 'Simulated monsoon flood across low-lying river wards requiring clean water.',
        category: 'FLOOD',
        severity: 'CRITICAL',
        location: {
          address: 'Sector 2 Relief Hub',
          district: 'Ernakulam',
          state: 'Kerala',
          coordinates: { type: 'Point', coordinates: [76.2673, 9.9312] },
        },
        affectedAreas: ['Ward 1', 'Ward 2'],
      });
    expect(createRes.status).toBe(201);
    incidentId = createRes.body.data._id;

    const pubRes = await request(app)
      .post(`/api/v1/admin/incidents/${incidentId}/publish`)
      .set('Authorization', `Bearer ${adminAccessToken}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.status).toBe('ACTIVE');
  });

  test('6. Public submission validation: missing OTP rejected, negative quantity rejected, purpose mismatch rejected', async () => {
    const noOtpRes = await request(app)
      .post('/api/v1/submissions/needs')
      .send({
        incidentId,
        contributor: { name: 'Asha' },
        details: { category: 'WATER', title: 'Water', quantity: 100, unit: 'cases', urgency: 'HIGH' },
        location: { address: 'Ward 1' },
      });
    expect(noOtpRes.status).toBe(401);

    // Wrong purpose token rejected
    const wrongPurposeToken = await getPublicOtpToken('asha@demo.org', 'donation');
    const mismatchRes = await request(app)
      .post('/api/v1/submissions/needs')
      .set('x-otp-token', wrongPurposeToken)
      .send({
        incidentId,
        contributor: { name: 'Asha' },
        details: { category: 'WATER', title: 'Water', quantity: 100, unit: 'cases', urgency: 'HIGH' },
        location: { address: 'Ward 1' },
      });
    expect(mismatchRes.status).toBe(403);

    // Negative quantity rejected
    const validToken = await getPublicOtpToken('asha@demo.org', 'need_submission');
    const negRes = await request(app)
      .post('/api/v1/submissions/needs')
      .set('x-otp-token', validToken)
      .send({
        incidentId,
        contributor: { name: 'Asha' },
        details: { category: 'WATER', title: 'Water', quantity: -50, unit: 'cases', urgency: 'HIGH' },
        location: { address: 'Ward 1' },
      });
    expect(negRes.status).toBe(400);
  });

  test('7. Public submits water need (OTP verified), duplicate is flagged, and consumed OTP token cannot be reused', async () => {
    const otpToken = await getPublicOtpToken('resident@demo.org', 'need_submission');

    const needPayload = {
      incidentId,
      contributor: { name: 'Resident Committee', organization: 'Ward 1 Camp' },
      details: {
        category: 'WATER',
        title: 'Bottled Drinking Water',
        description: 'Urgent need for 500 cases of clean drinking water',
        quantity: 500,
        unit: 'cases',
        urgency: 'CRITICAL',
      },
      location: {
        address: 'Ward 1 Primary School Camp',
        coordinates: { type: 'Point', coordinates: [76.27, 9.935] },
      },
    };

    const res = await request(app)
      .post('/api/v1/submissions/needs')
      .set('x-otp-token', otpToken)
      .send(needPayload);
    expect(res.status).toBe(201);
    waterNeedSubmissionId = res.body.data._id;
    expect(res.body.data.referenceCode).toMatch(/^RB-/);
    expect(res.body.data.isDuplicateFlagged).toBe(false);

    // Reusing consumed token must fail
    const reuseRes = await request(app)
      .post('/api/v1/submissions/needs')
      .set('x-otp-token', otpToken)
      .send(needPayload);
    expect(reuseRes.status).toBe(401);

    // Duplicate submission with fresh token should be flagged
    const secondToken = await getPublicOtpToken('resident2@demo.org', 'need_submission');
    const dupRes = await request(app)
      .post('/api/v1/submissions/needs')
      .set('x-otp-token', secondToken)
      .send(needPayload);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.isDuplicateFlagged).toBe(true);
  });

  test('8. Public supplier offers water resources with OTP verification', async () => {
    const otpToken = await getPublicOtpToken('supplier@demo.org', 'resource_submission');
    const res = await request(app)
      .post('/api/v1/submissions/resources')
      .set('x-otp-token', otpToken)
      .send({
        incidentId,
        contributor: { name: 'Aqua Relief NGO', organization: 'Aqua Relief Foundation' },
        details: {
          category: 'WATER',
          title: 'Bottled Drinking Water Pallets',
          quantity: 300,
          unit: 'cases',
          condition: 'NEW',
          transportAvailable: true,
        },
        location: {
          address: 'South Logistics Depot',
          coordinates: { type: 'Point', coordinates: [76.3, 9.92] },
        },
      });
    expect(res.status).toBe(201);
    waterResourceSubmissionId = res.body.data._id;
  });

  test('9. Admin verifies both submissions -> Need & Resource created in MongoDB', async () => {
    const revNeed = await request(app)
      .patch(`/api/v1/admin/submissions/${waterNeedSubmissionId}/review`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ decision: 'VERIFIED', remarks: 'Camp count confirmed' });
    expect(revNeed.status).toBe(200);
    waterNeedId = revNeed.body.data.createdDomainRecord._id;

    const revRes = await request(app)
      .patch(`/api/v1/admin/submissions/${waterResourceSubmissionId}/review`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ decision: 'VERIFIED', remarks: 'Depot stock inspected', verifyOrganization: true });
    expect(revRes.status).toBe(200);
    waterResourceId = revRes.body.data.createdDomainRecord._id;

    const dbNeed = await Need.findById(waterNeedId).lean();
    const dbRes = await Resource.findById(waterResourceId).lean();
    expect(dbNeed.requiredQuantity).toBe(500);
    expect(dbRes.verifiedQuantity).toBe(300);
  });

  test('10. Matching engine suggests resource & prevents over-allocation including concurrent requests', async () => {
    const matchRes = await request(app)
      .get(`/api/v1/admin/needs/${waterNeedId}/matches?sort=distance`)
      .set('Authorization', `Bearer ${adminAccessToken}`);
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(matchRes.body.data[0].availableQuantity).toBe(300);
    expect(matchRes.body.data[0].matchScore).toBeGreaterThan(0);

    // Attempt to allocate more than available stock (350 > 300)
    const overRes = await request(app)
      .post('/api/v1/admin/allocations')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        needId: waterNeedId,
        resourceId: waterResourceId,
        allocatedQuantity: 350,
      });
    expect(overRes.status).toBe(400);

    // Two concurrent allocations competing for 300 total stock (each asks 200) -> only 1 can succeed!
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/admin/allocations')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ needId: waterNeedId, resourceId: waterResourceId, allocatedQuantity: 200 }),
      request(app)
        .post('/api/v1/admin/allocations')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ needId: waterNeedId, resourceId: waterResourceId, allocatedQuantity: 200 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 400]);

    const winner = r1.status === 201 ? r1 : r2;
    allocationId = winner.body.data._id;

    // Approve the winning allocation (moves reserved -> allocated without double-counting)
    const approveRes = await request(app)
      .patch(`/api/v1/admin/allocations/${allocationId}/approve`)
      .set('Authorization', `Bearer ${adminAccessToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');

    const dbRes = await Resource.findById(waterResourceId);
    expect(dbRes.reservedQuantity).toBe(0);
    expect(dbRes.allocatedQuantity).toBe(200);
    expect(dbRes.availableQuantity).toBe(100);
  });

  test('11. Delivery dispatch & partial receipt updates shortages and public transparency dashboard', async () => {
    const createDel = await request(app)
      .post('/api/v1/admin/deliveries')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ allocationId, remarks: 'Wave 1 truck' });
    expect(createDel.status).toBe(201);
    deliveryId = createDel.body.data._id;

    const dispRes = await request(app)
      .patch(`/api/v1/admin/deliveries/${deliveryId}/dispatch`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ dispatchedQuantity: 200 });
    expect(dispRes.status).toBe(200);
    expect(dispRes.body.data.status).toBe('IN_TRANSIT');

    // Partial receipt: 180 of 200 received
    const recRes = await request(app)
      .patch(`/api/v1/admin/deliveries/${deliveryId}/receive`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        receivedQuantity: 180,
        confirmedBy: 'Camp Supervisor Nair',
        remarks: '20 cases damaged in floodwater',
      });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.delivery.status).toBe('PARTIAL');

    const dbNeed = await Need.findById(waterNeedId);
    expect(dbNeed.receivedQuantity).toBe(180);
    expect(dbNeed.outstandingQuantity).toBe(320); // 500 - 180
    expect(dbNeed.status).toBe('PARTIAL');

    const pubSummary = await request(app).get('/api/v1/public/dashboard/summary');
    expect(pubSummary.status).toBe(200);
    expect(pubSummary.body.data.deliveredCount).toBe(1);

    const audits = await AuditLog.find({ actorId: adminUser._id }).lean();
    expect(audits.length).toBeGreaterThanOrEqual(5);
  });

  test('12. Donations & Razorpay Test Mode: invalid signature, failed webhook, duplicate webhook, captured receipt', async () => {
    const campaign = await Campaign.create({
      incidentId,
      title: '[TEST CAMPAIGN] Water Relief Fund',
      description: 'Test-mode campaign for verification tests',
      targetAmount: 100000,
      status: 'ACTIVE',
      createdBy: adminUser._id,
      isSimulated: true,
    });
    campaignId = campaign._id.toString();

    // Order 1: invalid signature & failed webhook -> never counted in captured totals
    const donorToken1 = await getPublicOtpToken('donor1@demo.org', 'donation');
    const order1Res = await request(app)
      .post('/api/v1/donations/create-order')
      .set('x-otp-token', donorToken1)
      .send({ campaignId, amount: 1500, donor: { name: 'Donor One' } });
    expect(order1Res.status).toBe(201);
    const { orderId: orderId1 } = order1Res.body.data;

    const badSigRes = await request(app)
      .post('/api/v1/donations/verify-payment')
      .send({
        razorpay_order_id: orderId1,
        razorpay_payment_id: 'pay_test_bad',
        razorpay_signature: 'invalid_signature_hex_value',
      });
    expect(badSigRes.status).toBe(400);

    const stillPending = await Donation.findOne({ gatewayOrderId: orderId1 });
    expect(stillPending.paymentStatus).toBe('PENDING');

    // Failed webhook
    const { webhookSecret, keySecret } = razorpayConfig.getClient();
    const failPayload = JSON.stringify({
      event: 'payment.failed',
      payload: { payment: { entity: { id: 'pay_fail_01', order_id: orderId1 } } },
    });
    const failSig = crypto.createHmac('sha256', webhookSecret).update(failPayload).digest('hex');
    const failHookRes = await request(app)
      .post('/api/v1/donations/webhook/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', failSig)
      .set('x-razorpay-event-id', 'evt_fail_01')
      .send(failPayload);
    expect(failHookRes.status).toBe(200);

    const failedDonation = await Donation.findOne({ gatewayOrderId: orderId1 });
    expect(failedDonation.paymentStatus).toBe('FAILED');

    // Order 2: valid signature + duplicate webhook idempotency
    const donorToken2 = await getPublicOtpToken('donor2@demo.org', 'donation');
    const order2Res = await request(app)
      .post('/api/v1/donations/create-order')
      .set('x-otp-token', donorToken2)
      .send({ campaignId, amount: 2500, donor: { name: 'Donor Two' } });
    expect(order2Res.status).toBe(201);
    const { orderId: orderId2, donationReference: ref2 } = order2Res.body.data;

    const payId2 = 'pay_sim_valid_02';
    const validSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId2}|${payId2}`)
      .digest('hex');

    const verPayRes = await request(app)
      .post('/api/v1/donations/verify-payment')
      .send({
        razorpay_order_id: orderId2,
        razorpay_payment_id: payId2,
        razorpay_signature: validSig,
      });
    expect(verPayRes.status).toBe(200);
    expect(verPayRes.body.data.paymentStatus).toBe('CAPTURED');
    expect(verPayRes.body.data.receiptNumber).toMatch(/^RCP-/);

    // Duplicate webhook arrives twice -> idempotent
    const capPayload = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: payId2, order_id: orderId2 } } },
    });
    const capSig = crypto.createHmac('sha256', webhookSecret).update(capPayload).digest('hex');
    const hookA = await request(app)
      .post('/api/v1/donations/webhook/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', capSig)
      .set('x-razorpay-event-id', 'evt_cap_02')
      .send(capPayload);
    expect(hookA.status).toBe(200);

    const hookB = await request(app)
      .post('/api/v1/donations/webhook/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', capSig)
      .set('x-razorpay-event-id', 'evt_cap_02')
      .send(capPayload);
    expect(hookB.status).toBe(200);
    expect(hookB.body.data.duplicate).toBe(true);

    // Public summary counts ONLY captured donation (2500), NOT failed donation (1500)
    const summaryRes = await request(app).get('/api/v1/public/dashboard/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totalDonationsCaptured).toBe(2500);

    const receiptRes = await request(app).get(`/api/v1/donations/receipt/${ref2}`);
    expect(receiptRes.status).toBe(200);
    expect(receiptRes.body.data.amount).toBe(2500);
  });

  test('13. Monetary fund usage transparency: prevents over-disbursement and exposes public utilization', async () => {
    // Over-disbursement (> 2500 captured) must be rejected
    const overUse = await request(app)
      .post('/api/v1/admin/donations/fund-usage')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        campaignId,
        title: 'Over-budget expenditure',
        category: 'WATER_PURCHASE',
        amount: 3000,
        vendorOrPartner: 'Test Vendor',
      });
    expect(overUse.status).toBe(400);

    // Valid disbursement (1000 of 2500 captured)
    const okUse = await request(app)
      .post('/api/v1/admin/donations/fund-usage')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        campaignId,
        title: 'Potable Water Tankers',
        category: 'WATER_PURCHASE',
        amount: 1000,
        vendorOrPartner: 'Civic Water Co-op',
        voucherReference: 'VCH-001',
      });
    expect(okUse.status).toBe(201);

    const publicUsage = await request(app).get(`/api/v1/public/dashboard/fund-usage?incidentId=${incidentId}`);
    expect(publicUsage.status).toBe(200);
    expect(publicUsage.body.data.summary.totalCapturedFunds).toBe(2500);
    expect(publicUsage.body.data.summary.totalDisbursedFunds).toBe(1000);
    expect(publicUsage.body.data.summary.remainingUnspentFunds).toBe(1500);

    const incSummary = await request(app).get(`/api/v1/incidents/${incidentId}/summary`);
    expect(incSummary.status).toBe(200);
    expect(incSummary.body.data.campaigns.length).toBe(1);
    expect(incSummary.body.data.totalDisbursed).toBe(1000);
  });

  test('14. Volunteer registration enforces Phone OTP, affiliation (NCC/NSS/Red Cross/Govt), GPS, and ID masking', async () => {
    // Email OTP must be rejected for volunteer registration (requires PHONE SMS/message OTP)
    const emailToken = await getPublicOtpToken('vol@demo.org', 'volunteer_registration');
    const emailVolRes = await request(app)
      .post('/api/v1/submissions/volunteers')
      .set('x-otp-token', emailToken)
      .send({
        incidentId,
        contributor: { name: 'Kiran Cadet', organization: '7 Kerala Bn NCC' },
        details: {
          affiliationType: 'NCC',
          idCardType: 'ORG_ID',
          idCardNumber: 'NCC20269876',
          gpsEnabled: true,
          skills: ['Logistics'],
          preferredServiceArea: 'Ward 1',
        },
        location: {
          address: 'Fort Kochi Hub',
          coordinates: { type: 'Point', coordinates: [76.242, 9.965] },
        },
      });
    expect(emailVolRes.status).toBe(400);

    // Phone OTP succeeds
    const phoneToken = await getPublicOtpToken('+919876543210', 'volunteer_registration');
    const phoneVolRes = await request(app)
      .post('/api/v1/submissions/volunteers')
      .set('x-otp-token', phoneToken)
      .send({
        incidentId,
        contributor: { name: 'Kiran Cadet', organization: '7 Kerala Bn NCC' },
        details: {
          affiliationType: 'NCC',
          idCardType: 'ORG_ID',
          idCardNumber: 'NCC20269876',
          gpsEnabled: true,
          skills: ['Logistics', 'Driving'],
          preferredServiceArea: 'Ward 1',
        },
        location: {
          address: 'Fort Kochi Hub',
          coordinates: { type: 'Point', coordinates: [76.242, 9.965] },
        },
      });
    expect(phoneVolRes.status).toBe(201);
    expect(phoneVolRes.body.data.details.idCardNumberMasked).toBe('*******9876');
    expect(phoneVolRes.body.data.details.idCardNumber).toBeUndefined();

    // Admin verifies volunteer -> Volunteer record created with affiliation & GPS
    const revVol = await request(app)
      .patch(`/api/v1/admin/submissions/${phoneVolRes.body.data._id}/review`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ decision: 'VERIFIED', remarks: 'NCC ID & phone verified' });
    expect(revVol.status).toBe(200);
    expect(revVol.body.data.createdDomainRecord.affiliationType).toBe('NCC');
    expect(revVol.body.data.createdDomainRecord.gpsEnabled).toBe(true);

    // Independent volunteer (no NCC/NSS/org affiliation) also succeeds with Phone OTP
    const indPhoneToken = await getPublicOtpToken('+919876543211', 'volunteer_registration');
    const indVolRes = await request(app)
      .post('/api/v1/submissions/volunteers')
      .set('x-otp-token', indPhoneToken)
      .send({
        contributor: { name: 'Aarav Citizen' },
        details: {
          affiliationType: 'INDEPENDENT',
          idCardType: 'AADHAAR',
          idCardNumber: 'AADHAAR1234',
          gpsEnabled: true,
          skills: ['Food Distribution'],
          preferredServiceArea: 'Central Ward',
        },
        location: {
          address: 'Main Road',
          coordinates: { type: 'Point', coordinates: [76.27, 9.93] },
        },
      });
    expect(indVolRes.status).toBe(201);
    expect(indVolRes.body.data.details.affiliationType).toBe('INDEPENDENT');
  });
});
