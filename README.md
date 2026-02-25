# DSaver API - Backend Server

Backend API for DSaver Personal Budget Management Application built with Node.js, Express.js, and MySQL.

## Features

- 🔐 User Authentication (JWT-based)
- 👥 Role-based Access Control (Admin & User)
- 💰 Multi-currency Support (INR & AED)
- 💱 Live Currency Conversion with fallback rates
- 📊 Budget, Expense, EMI, Loan, and Debt Management
- 🛡️ Secure Password Hashing (bcrypt)
- ✅ Input Validation
- 🔄 RESTful API Design

## Prerequisites

- Node.js >= 20.0.0
- MySQL Server 5.7+ or 8.0+
- npm or yarn

## Installation

1. Navigate to the API directory:
```bash
cd /Users/mac/Projects/DSaver/DsaverAPI
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
   - Copy `.env` file and update if needed
   - Default MySQL connection: `root@localhost:3306`
   - Default admin password: `admin123`

## Database Setup

1. Make sure MySQL is running on localhost:3306

2. Initialize the database (creates tables and default admin user):
```bash
npm run init-db
```

This will:
- Create `dsaver_db` database
- Create all required tables
- Insert default admin user (username: `admin`, password: `admin123`)
- Set default currency conversion rates (AED ↔ INR)

## Running the Server

### Development mode (with auto-reload):
```bash
npm run dev
```

### Production mode:
```bash
npm start
```

The server will start on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile (requires auth)
- `PUT /api/auth/profile` - Update profile (requires auth)
- `POST /api/auth/change-password` - Change password (requires auth)

### Health Check
- `GET /api/health` - Server health status
- `GET /` - API information

## Default Admin Account

- **Username:** admin
- **Password:** admin123
- **Email:** admin@dsaver.com
- **Role:** admin

**⚠️ Important:** Change the default admin password after first login!

## Environment Variables

Key variables in `.env`:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=dsaver_db
DB_PORT=3306
JWT_SECRET=your_secret_key
DEFAULT_AED_TO_INR=22.5
```

## Currency Conversion

The API supports automatic currency conversion between INR and AED with three-tier fallback:

1. **Live API** - Fetches real-time rates from exchangerate-api.com
2. **Database** - Uses manually configured rates from `currency_rates` table  
3. **Default** - Falls back to DEFAULT_AED_TO_INR environment variable

Admins can manually update conversion rates through the admin panel.

## Project Structure

```
DsaverAPI/
├── src/
│   ├── config/          # Database configuration
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Authentication & validation
│   ├── models/          # Database models
│   ├── routes/          # API routes
│   ├── utils/           # Helper functions & services
│   ├── init-db.js       # Database initialization script
│   └── server.js        # Main server file
├── database_setup.sql   # SQL schema
├── .env                 # Environment variables
└── package.json
```

## Development

### Adding New Endpoints

1. Create controller in `src/controllers/`
2. Define routes in `src/routes/`
3. Register routes in `src/server.js`
4. Add authentication middleware if needed

### Database Migrations

After modifying `database_setup.sql`, re-run:
```bash
npm run init-db
```

## Security Notes

- Passwords are hashed using bcrypt (10 rounds)
- JWT tokens expire after 7 days
- All authenticated routes require valid JWT token
- Role-based access control for admin features
- Input validation using express-validator

## Troubleshooting

### Database Connection Failed
```bash
# Check if MySQL is running
mysql -u root -p

# Verify database exists
SHOW DATABASES LIKE 'dsaver_db';
```

### Port Already in Use
```bash
# Change PORT in .env file
PORT=3001
```

### Admin Login Not Working
```bash
# Re-initialize database
npm run init-db
```

## API Testing

Use tools like:
- Postman
- Thunder Client (VS Code)
- cURL

Example login request:
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

## License

Private - DSaver Budget Management System
