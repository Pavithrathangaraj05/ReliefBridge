const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const deliveryService = require('./delivery.service');

const createDelivery = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.createDelivery(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 201, 'Delivery record created', delivery);
});

const listDeliveries = asyncHandler(async (req, res) => {
  const { items, meta } = await deliveryService.listDeliveries(req.query);
  return sendSuccess(res, 200, 'Deliveries retrieved', items, meta);
});

const getDelivery = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.getDeliveryById(req.params.id);
  return sendSuccess(res, 200, 'Delivery details retrieved', delivery);
});

const dispatchDelivery = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.dispatchDelivery(
    req.params.id,
    req.body,
    req.files,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Delivery marked as dispatched', delivery);
});

const receiveDelivery = asyncHandler(async (req, res) => {
  const result = await deliveryService.receiveDelivery(
    req.params.id,
    req.body,
    req.files,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Delivery receipt recorded', result);
});

const failDelivery = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.failDelivery(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Delivery failure recorded', delivery);
});

module.exports = {
  createDelivery,
  listDeliveries,
  getDelivery,
  dispatchDelivery,
  receiveDelivery,
  failDelivery,
};
