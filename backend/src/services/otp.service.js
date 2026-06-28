const twilio = require('twilio');
const generateOtp = () => Math.floor(100000 + Math.random() * 900000).toString();
const sendSms = async (to, message) => {
  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  return client.messages.create({ body: message, from: process.env.TWILIO_PHONE_NUMBER, to });
};
module.exports = { generateOtp, sendSms };
