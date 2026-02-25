# DSaver API - cPanel Deployment Guide

## 📦 Deployment Steps

### Part 1: Prepare Files for Upload

#### 1. Create Deployment Package
From your local machine:

```bash
cd /Users/mac/Projects/DSaver/DsaverAPI

# Remove node_modules and development files
rm -rf node_modules
rm -rf .git

# Create a zip file
zip -r dsaver-api.zip . -x "node_modules/*" -x ".git/*" -x "*.log"
```

#### 2. Files to Upload
Upload these to cPanel File Manager:
- `src/` folder (all files)
- `database_setup.sql`
- `package.json`
- `.env.production` (rename to `.env` after upload)
- `README.md`
- `API_DOCUMENTATION.md`

---

### Part 2: cPanel Setup

#### Step 1: Access cPanel
1. Login to your cPanel account
2. Navigate to **File Manager**

#### Step 2: Create Directory
1. Go to `public_html` or your desired directory
2. Create new folder: `dsaver-api`
3. Upload `dsaver-api.zip`
4. Extract the zip file
5. Delete the zip file

#### Step 3: Setup Node.js Application
1. In cPanel, find **Setup Node.js App**
2. Click **Create Application**
3. Configure:
   - **Node.js version**: 18.x or higher
   - **Application mode**: Production
   - **Application root**: `/home/yourusername/public_html/dsaver-api`
   - **Application URL**: `dsaver-api` or your subdomain
   - **Application startup file**: `src/server.js`
   - **Environment variables**: Add if needed

4. Click **Create**

#### Step 4: Install Dependencies
1. In the Node.js App interface, click **Run NPM Install**
2. Or use Terminal in cPanel:
```bash
cd ~/public_html/dsaver-api
npm install --production
```

#### Step 5: Setup MySQL Database
1. Go to **MySQL Databases** in cPanel
2. Create new database: `yourusername_dsaver`
3. Create new user: `yourusername_dsaver_user`
4. Set a strong password
5. Add user to database with **ALL PRIVILEGES**
6. Note the database name, username, and password

#### Step 6: Import Database Schema
1. Go to **phpMyAdmin** in cPanel
2. Select your database
3. Click **Import** tab
4. Upload `database_setup.sql`
5. Click **Go**

Or use command line:
```bash
mysql -u yourusername_dsaver_user -p yourusername_dsaver < database_setup.sql
```

#### Step 7: Configure Environment
1. In File Manager, go to `dsaver-api` folder
2. Rename `.env.production` to `.env`
3. Edit `.env` file:

```env
PORT=3000
NODE_ENV=production

# Update these with your actual cPanel MySQL details
DB_HOST=localhost
DB_USER=yourusername_dsaver_user
DB_PASSWORD=your_strong_password
DB_NAME=yourusername_dsaver
DB_PORT=3306

# Generate a random JWT secret (use: openssl rand -base64 32)
JWT_SECRET=your_random_jwt_secret_here

CURRENCY_API_URL=https://api.exchangerate-api.com/v4/latest/AED
DEFAULT_AED_TO_INR=22.5

CORS_ORIGIN=*
```

#### Step 8: Initialize Database
Use cPanel Terminal or SSH:

```bash
cd ~/public_html/dsaver-api
source /home/yourusername/nodevenv/public_html/dsaver-api/18/bin/activate
node src/init-db.js
```

This will create the admin user and default currency rates.

#### Step 9: Start Application
1. In **Setup Node.js App**, click **Restart**
2. Or use Terminal:
```bash
cd ~/public_html/dsaver-api
source /home/yourusername/nodevenv/public_html/dsaver-api/18/bin/activate
npm start
```

---

### Part 3: Configure Domain/Subdomain

#### Option A: Subdomain (Recommended)
1. In cPanel, go to **Subdomains**
2. Create subdomain: `api.yourdomain.com`
3. Document root: `/home/yourusername/public_html/dsaver-api`
4. Wait for DNS propagation (5-30 minutes)

#### Option B: Use Main Domain Path
Access via: `https://yourdomain.com/dsaver-api`

---

### Part 4: Test Deployment

#### Test Health Endpoint
```bash
curl https://api.yourdomain.com/api/health
```

**Expected Response:**
```json
{
  "status": "OK",
  "message": "DSaver API is running",
  "timestamp": "2025-10-18..."
}
```

#### Test Login
```bash
curl -X POST https://api.yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

**Expected:** JSON with token and user data

---

### Part 5: Update React Native App

After successful deployment, update your mobile app:

#### 1. Update API URL
Edit `/Users/mac/Projects/DSaver/DSaver/src/services/api.ts`:

```typescript
// Change this line:
const API_BASE_URL = 'http://10.0.2.2:3000/api';

// To your production URL:
const API_BASE_URL = 'https://api.yourdomain.com/api';
```

#### 2. Rebuild the App
```bash
cd /Users/mac/Projects/DSaver/DSaver
npm start
# In new terminal:
npm run android
```

---

## 🔒 Security Checklist

- [ ] Change JWT_SECRET to a random string
- [ ] Use strong MySQL password
- [ ] Enable HTTPS (SSL certificate)
- [ ] Restrict CORS_ORIGIN to your domain
- [ ] Change default admin password after first login
- [ ] Keep `.env` file secure (not in version control)
- [ ] Enable cPanel security features
- [ ] Regular database backups

---

## 🐛 Troubleshooting

### Issue: "Cannot connect to database"
**Solution:**
- Verify database credentials in `.env`
- Check database user has proper privileges
- Ensure MySQL is running

### Issue: "404 Not Found"
**Solution:**
- Check Application URL in Node.js App settings
- Verify .htaccess configuration
- Check application root path

### Issue: "Internal Server Error"
**Solution:**
- Check error logs in cPanel
- Verify all npm packages installed
- Check file permissions (644 for files, 755 for folders)

### Issue: "CORS Error from Mobile App"
**Solution:**
- Update CORS_ORIGIN in `.env`
- Restart Node.js application

---

## 📊 Monitoring

### Check Application Status
1. cPanel → **Setup Node.js App**
2. View application status (Running/Stopped)
3. Click **View logs** to see errors

### Application Logs
```bash
# Via SSH/Terminal
cd ~/public_html/dsaver-api
tail -f logs/app.log
```

---

## 🔄 Updates & Maintenance

### To Update Code:
1. Upload new files via File Manager
2. Go to **Setup Node.js App**
3. Click **Restart**

### To Update Database:
1. Login to phpMyAdmin
2. Run SQL queries
3. Or use migration scripts

### Backup Strategy:
1. Regular database exports via phpMyAdmin
2. Download application files weekly
3. Use cPanel backup features

---

## 📱 Production API URL Examples

After deployment, your API will be available at:
- `https://api.yourdomain.com/api/health`
- `https://api.yourdomain.com/api/auth/login`
- `https://api.yourdomain.com/api/auth/register`
- `https://api.yourdomain.com/api/budgets`
- `https://api.yourdomain.com/api/expenses`
- etc.

---

## ✅ Deployment Checklist

- [ ] Files uploaded to cPanel
- [ ] Node.js App created and configured
- [ ] npm packages installed
- [ ] MySQL database created
- [ ] Database user created with privileges
- [ ] Database schema imported
- [ ] .env file configured
- [ ] Database initialized (admin user created)
- [ ] Application started successfully
- [ ] Health endpoint responding
- [ ] Login endpoint working
- [ ] SSL certificate configured
- [ ] React Native app updated with production URL
- [ ] App tested with production API

---

## 🎯 Quick Commands Reference

```bash
# Activate Node.js environment
source /home/yourusername/nodevenv/public_html/dsaver-api/18/bin/activate

# Install dependencies
npm install --production

# Initialize database
node src/init-db.js

# Start application
npm start

# Check application status
pm2 status

# View logs
pm2 logs dsaver-api

# Restart application
pm2 restart dsaver-api
```

---

## 📞 Support

If you encounter issues:
1. Check cPanel error logs
2. Review application logs
3. Test API endpoints with curl
4. Verify database connection
5. Contact your hosting support if needed

---

**Ready to deploy! Follow the steps above to get your DSaver API live on cPanel.** 🚀
