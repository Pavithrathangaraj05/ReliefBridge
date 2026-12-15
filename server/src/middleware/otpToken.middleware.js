const otpService = require('../modules/otp/otp.service');
const ApiError = require('../utils/ApiError');

function requireOtpVerification(expectedPurpose, { singleUse = true } = {}) {
  return async (req, _res, next) => {
    try {
      const token =
        req.headers['x-otp-token'] ||
        req.body?.otpToken ||
        req.body?.verificationToken ||
        req.query?.otpToken;

      if (!token) {
        return next(new ApiError(401, 'Contact OTP verification token is required'));
      }

      const verifiedContact = await otpService.consumeVerificationToken(
        String(token),
        expectedPurpose,
        { singleUse }
      );

      req.verifiedContact = verifiedContact;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { requireOtpVerification };
