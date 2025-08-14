// Test script sau khi cài đặt app
const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const DOMAIN = 'hienpro.bitrix24.vn';

async function testAfterInstall() {
  console.log('🧪 Testing after Bitrix24 app installation...\n');

  try {
    // Test 1: Check installation status
    console.log('1. Checking installation status...');
    const statusResponse = await axios.get(`${BASE_URL}/auth/status/${DOMAIN}`);
    console.log('✅ Installation found:', statusResponse.data);

    // Test 2: Test connection
    console.log('\n2. Testing Bitrix24 connection...');
    const connectionResponse = await axios.get(`${BASE_URL}/auth/test-connection/${DOMAIN}`);
    console.log('✅ Connection successful!');

    // Test 3: Get contacts
    console.log('\n3. Getting contact list...');
    const contactsResponse = await axios.get(`${BASE_URL}/auth/contacts/${DOMAIN}`);
    console.log('✅ Contacts retrieved:', {
      total: contactsResponse.data.total,
      count: contactsResponse.data.contacts.length
    });

    console.log('\n🎉 All tests passed! OAuth integration working correctly!');

  } catch (error) {
    if (error.response?.status === 404) {
      console.log('❌ App not installed yet. Please install the app on Bitrix24 first.');
      console.log('📝 Steps:');
      console.log('   1. Go to https://hienpro.bitrix24.vn/marketplace/');
      console.log('   2. Find your Local Application');
      console.log('   3. Click "Install"');
      console.log('   4. Run this test again');
    } else {
      console.log('❌ Error:', error.response?.data || error.message);
    }
  }
}

testAfterInstall();
