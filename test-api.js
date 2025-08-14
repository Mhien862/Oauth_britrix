// Script test đơn giản để demo chức năng API
// Chạy sau khi đã setup ngrok và cấu hình ứng dụng Bitrix24

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const DOMAIN = 'hienpro.bitrix24.vn'; // Thay bằng domain thực của bạn

async function testAPI() {
  console.log('🚀 Đang test API tích hợp OAuth Bitrix24\n');

  try {
    // Test 1: Kiểm tra server đang chạy
    console.log('1. Đang kiểm tra kết nối server...');
    const healthCheck = await axios.get(`${BASE_URL}/auth/status/test`).catch(() => null);
    if (healthCheck) {
      console.log('✅ Server đang chạy\n');
    } else {
      console.log('❌ Server có thể chưa chạy. Khởi động bằng: npm run start:dev\n');
      return;
    }

    // Test 2: Check installation status
    console.log('2. Checking installation status...');
    try {
      const statusResponse = await axios.get(`${BASE_URL}/auth/status/${DOMAIN}`);
      console.log('✅ Installation found:', statusResponse.data);
      
      // Test 3: Test connection
      console.log('\n3. Testing Bitrix24 connection...');
      const connectionResponse = await axios.get(`${BASE_URL}/auth/test-connection/${DOMAIN}`);
      console.log('✅ Connection successful:', connectionResponse.data);

      // Test 4: Get contacts
      console.log('\n4. Getting contact list...');
      const contactsResponse = await axios.get(`${BASE_URL}/auth/contacts/${DOMAIN}`);
      console.log('✅ Contacts retrieved:', {
        total: contactsResponse.data.total,
        count: contactsResponse.data.contacts.length,
        first_contact: contactsResponse.data.contacts[0] || 'No contacts found'
      });

      // Test 5: Get specific contact (if any exist)
      if (contactsResponse.data.contacts && contactsResponse.data.contacts.length > 0) {
        const firstContactId = contactsResponse.data.contacts[0].ID;
        console.log(`\n5. Getting contact details for ID: ${firstContactId}...`);
        const contactResponse = await axios.get(`${BASE_URL}/auth/contacts/${DOMAIN}/${firstContactId}`);
        console.log('✅ Contact details retrieved:', {
          name: contactResponse.data.contact?.NAME,
          lastName: contactResponse.data.contact?.LAST_NAME,
          requisites_count: contactResponse.data.requisites?.length || 0
        });
      }

    } catch (error) {
      if (error.response?.status === 404) {
        console.log('⚠️  No installation found for this domain');
        console.log('📝 To install:');
        console.log('   1. Start ngrok: ngrok http 3000');
        console.log('   2. Update your .env file with the ngrok URL');
        console.log('   3. Configure your Bitrix24 Local Application');
        console.log('   4. Install the app from Bitrix24');
      } else {
        console.log('❌ Error:', error.response?.data || error.message);
      }
    }

  } catch (error) {
    console.log('❌ Unexpected error:', error.message);
  }
}

// Instructions
console.log('📋 SETUP INSTRUCTIONS:');
console.log('1. Update DOMAIN variable in this file with your Bitrix24 domain');
console.log('2. Make sure your .env file is configured');
console.log('3. Start the server: npm run start:dev');
console.log('4. Setup ngrok and install the app on Bitrix24');
console.log('5. Run this test: node test-api.js\n');

testAPI();
