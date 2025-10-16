export const config = {
  port: process.env['PORT'] || 3000,
  nodeEnv: process.env['NODE_ENV'] || 'development',
  jwtSecret: process.env['JWT_SECRET'] || 'secret',
  databaseUrl: process.env['DATABASE_URL'] || '',
  redisUrl: process.env['REDIS_URL'] || '',
  twilioAccountSid: process.env['TWILIO_ACCOUNT_SID'] || '',
  twilioAuthToken: process.env['TWILIO_AUTH_TOKEN'] || '',
  twilioPhoneNumber: process.env['TWILIO_PHONE_NUMBER'] || '',
  googleMapsApiKey: process.env['GOOGLE_MAPS_API_KEY'] || ''
};