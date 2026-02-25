/**
 * Environment & Database Connection Checker
 * 
 * Run this on your cPanel server to diagnose connection issues:
 * node check-env.js
 */

require('dotenv').config();
const mysql = require('mysql2/promise');

console.log('🔍 DSaver API - Environment & Connection Checker\n');
console.log('=' .repeat(60));

// Check Environment Variables
console.log('\n📋 Environment Variables:\n');
console.log(`NODE_ENV:     ${process.env.NODE_ENV || '(not set)'}`);
console.log(`PORT:         ${process.env.PORT || '(not set)'}`);
console.log(`DB_HOST:      ${process.env.DB_HOST || '(not set)'}`);
console.log(`DB_USER:      ${process.env.DB_USER || '(not set)'}`);
console.log(`DB_PASSWORD:  ${process.env.DB_PASSWORD ? '***set***' : '(not set)'}`);
console.log(`DB_NAME:      ${process.env.DB_NAME || '(not set)'}`);
console.log(`DB_PORT:      ${process.env.DB_PORT || '3306'}`);
console.log(`JWT_SECRET:   ${process.env.JWT_SECRET ? '***set***' : '(not set)'}`);

console.log('\n' + '=' .repeat(60));

// Check required variables
const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter(key => !process.env[key]);

if (missing.length > 0) {
  console.log('\n❌ MISSING REQUIRED VARIABLES:');
  missing.forEach(key => console.log(`   - ${key}`));
  console.log('\n💡 Add these to your .env file\n');
  process.exit(1);
}

console.log('\n✅ All required environment variables are set\n');
console.log('=' .repeat(60));

// Test Database Connection
async function testDatabaseConnection() {
  console.log('\n🔌 Testing Database Connection...\n');
  
  const config = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 3306,
  };

  console.log(`Attempting to connect to:`);
  console.log(`  Host:     ${config.host}`);
  console.log(`  Port:     ${config.port}`);
  console.log(`  User:     ${config.user}`);
  console.log(`  Database: ${config.database}\n`);

  let connection;
  
  try {
    // Try to connect
    connection = await mysql.createConnection(config);
    console.log('✅ Database connection SUCCESSFUL!\n');

    // Test query
    const [rows] = await connection.query('SELECT 1 + 1 AS result');
    console.log(`✅ Test query successful: ${rows[0].result}\n`);

    // Check if tables exist
    const [tables] = await connection.query('SHOW TABLES');
    
    if (tables.length === 0) {
      console.log('⚠️  WARNING: Database is EMPTY (no tables)');
      console.log('💡 Run: node src/init-db.js to initialize\n');
    } else {
      console.log(`✅ Found ${tables.length} tables:`);
      tables.forEach(table => {
        const tableName = Object.values(table)[0];
        console.log(`   - ${tableName}`);
      });
      console.log();
    }

    // Check for admin user
    try {
      const [users] = await connection.query('SELECT COUNT(*) as count FROM users WHERE role = "admin"');
      if (users[0].count === 0) {
        console.log('⚠️  WARNING: No admin users found');
        console.log('💡 Run: node src/init-db.js to create default admin\n');
      } else {
        console.log(`✅ Found ${users[0].count} admin user(s)\n`);
      }
    } catch (err) {
      console.log('⚠️  Could not check users table (might not exist yet)\n');
    }

    console.log('=' .repeat(60));
    console.log('\n🎉 ALL CHECKS PASSED!\n');
    console.log('Your database connection is working correctly.');
    console.log('You can now start the server with: npm start\n');

  } catch (error) {
    console.log('❌ DATABASE CONNECTION FAILED!\n');
    console.log('Error details:');
    console.log(`  Code:    ${error.code || 'N/A'}`);
    console.log(`  Message: ${error.message}\n`);

    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('💡 Fix: Check your DB_USER and DB_PASSWORD in .env');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.log('💡 Fix: Database does not exist. Create it in cPanel → MySQL Databases');
    } else if (error.code === 'ENOTFOUND') {
      console.log('💡 Fix: Check DB_HOST in .env (usually "localhost")');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('💡 Fix: MySQL server is not running or wrong DB_PORT');
    } else {
      console.log('💡 Fix: Verify all database credentials in .env file');
    }
    
    console.log('\n=' .repeat(60) + '\n');
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run the test
testDatabaseConnection();
