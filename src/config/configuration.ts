export default () => ({
  port: parseInt(process.env.PORT, 10) || 3000,
  bitrix24: {
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    domain: process.env.BITRIX24_DOMAIN,
  },
  ngrok: {
    url: process.env.NGROK_URL,
  },
});
