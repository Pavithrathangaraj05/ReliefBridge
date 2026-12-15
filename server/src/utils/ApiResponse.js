class ApiResponse {
  constructor(message, data = null, meta = undefined) {
    this.success = true;
    this.message = message;
    this.data = data;
    if (meta !== undefined) {
      this.meta = meta;
    }
  }
}

function sendSuccess(res, statusCode, message, data = null, meta = undefined) {
  return res.status(statusCode).json(new ApiResponse(message, data, meta));
}

module.exports = { ApiResponse, sendSuccess };
