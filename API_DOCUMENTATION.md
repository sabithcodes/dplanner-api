# DSaver API Documentation

Base URL: `http://localhost:3000/api`

## Authentication

All endpoints except `/auth/register` and `/auth/login` require JWT authentication.

Include the token in the `Authorization` header:
```
Authorization: Bearer <your_jwt_token>
```

---

## 1. Authentication Endpoints

### 1.1 Register User
**POST** `/auth/register`

Register a new user account.

**Request Body:**
```json
{
  "username": "john_doe",
  "email": "john@example.com",
  "mobile": "1234567890",
  "password": "password123",
  "role": "user",
  "preferredCurrency": "INR"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "token": "eyJhbGc...",
  "user": {
    "id": 1,
    "username": "john_doe",
    "email": "john@example.com",
    "mobile": "1234567890",
    "role": "user",
    "preferredCurrency": "INR"
  }
}
```

### 1.2 Login
**POST** `/auth/login`

Login with username/email and password.

**Request Body:**
```json
{
  "username": "john_doe",
  "password": "password123"
}
```

**Response:**
```json
{
  "message": "Login successful",
  "token": "eyJhbGc...",
  "user": {
    "id": 1,
    "username": "john_doe",
    "role": "user",
    "preferredCurrency": "INR"
  }
}
```

### 1.3 Get Profile
**GET** `/auth/profile`

Get current user's profile.

**Response:**
```json
{
  "user": {
    "id": 1,
    "username": "john_doe",
    "email": "john@example.com",
    "mobile": "1234567890",
    "role": "user",
    "preferred_currency": "INR"
  }
}
```

### 1.4 Update Profile
**PUT** `/auth/profile`

Update user profile.

**Request Body:**
```json
{
  "email": "newemail@example.com",
  "mobile": "9876543210",
  "preferredCurrency": "AED"
}
```

### 1.5 Change Password
**POST** `/auth/change-password`

Change user password.

**Request Body:**
```json
{
  "currentPassword": "oldpassword",
  "newPassword": "newpassword123"
}
```

---

## 2. Budget Endpoints

### 2.1 Create Budget
**POST** `/budgets`

Create a new budget.

**Request Body:**
```json
{
  "category": "Food & Dining",
  "amount": 10000,
  "currency": "INR",
  "period": "monthly",
  "startDate": "2025-01-01",
  "endDate": "2025-12-31"
}
```

### 2.2 Get All Budgets
**GET** `/budgets`

Get all budgets for the authenticated user.

**Query Parameters:**
- `userId` (admin only) - Get budgets for specific user

**Response:**
```json
{
  "budgets": [
    {
      "id": 1,
      "user_id": 1,
      "category": "Food & Dining",
      "amount": 10000,
      "currency": "INR",
      "period": "monthly",
      "amountInINR": 10000,
      "amountInAED": 444.44,
      "conversionRate": 0.0444
    }
  ]
}
```

### 2.3 Get Budget Summary
**GET** `/budgets/summary`

Get budget summary with spending analysis.

**Query Parameters:**
- `period` - daily | weekly | monthly | yearly (default: monthly)

### 2.4 Get Budget by ID
**GET** `/budgets/:id`

Get a specific budget.

### 2.5 Update Budget
**PUT** `/budgets/:id`

Update a budget.

### 2.6 Delete Budget
**DELETE** `/budgets/:id`

Delete a budget.

---

## 3. Expense Endpoints

### 3.1 Create Expense
**POST** `/expenses`

Create a new expense.

**Request Body:**
```json
{
  "title": "Grocery Shopping",
  "description": "Weekly groceries",
  "amount": 2500,
  "currency": "INR",
  "category": "Food & Dining",
  "paymentMethod": "Credit Card",
  "date": "2025-01-15",
  "isRecurring": false
}
```

### 3.2 Get All Expenses
**GET** `/expenses`

Get all expenses for the authenticated user.

**Query Parameters:**
- `category` - Filter by category
- `startDate` - Filter from date (YYYY-MM-DD)
- `endDate` - Filter to date (YYYY-MM-DD)
- `limit` - Number of results (default: 100)
- `userId` (admin only) - Get expenses for specific user

### 3.3 Get Expense Statistics
**GET** `/expenses/statistics`

Get expense statistics and trends.

**Query Parameters:**
- `period` - week | month | year (default: month)

**Response:**
```json
{
  "period": "month",
  "totalInINR": 25000,
  "totals": [
    {
      "currency": "INR",
      "total": 25000,
      "count": 15
    }
  ],
  "byCategory": [
    {
      "category": "Food & Dining",
      "currency": "INR",
      "total": 10000,
      "count": 5
    }
  ]
}
```

### 3.4 Update Expense
**PUT** `/expenses/:id`

Update an expense.

### 3.5 Delete Expense
**DELETE** `/expenses/:id`

Delete an expense.

---

## 4. Loan Endpoints

### 4.1 EMI Endpoints

#### Create EMI
**POST** `/loans/emis`

**Request Body:**
```json
{
  "name": "Car Loan",
  "totalAmount": 500000,
  "currency": "INR",
  "interestRate": 8.5,
  "tenureMonths": 60,
  "startDate": "2025-01-01",
  "paidMonths": 0
}
```

**Response includes calculated monthly EMI**

#### Get All EMIs
**GET** `/loans/emis`

**Query Parameters:**
- `status` - active | completed | closed

#### Update EMI Payment
**PUT** `/loans/emis/:id/payment`

**Request Body:**
```json
{
  "paidMonths": 12
}
```

#### Delete EMI
**DELETE** `/loans/emis/:id`

### 4.2 Bank Loan Endpoints

#### Create Bank Loan
**POST** `/loans/bank-loans`

**Request Body:**
```json
{
  "bankName": "ABC Bank",
  "loanType": "Home Loan",
  "principalAmount": 2000000,
  "currency": "INR",
  "interestRate": 7.5,
  "tenureMonths": 240,
  "startDate": "2025-01-01"
}
```

#### Get All Bank Loans
**GET** `/loans/bank-loans`

**Query Parameters:**
- `status` - active | completed | closed
- `loanType` - Home Loan | Car Loan | etc.

#### Update Bank Loan Payment
**PUT** `/loans/bank-loans/:id/payment`

#### Delete Bank Loan
**DELETE** `/loans/bank-loans/:id`

### 4.3 Personal Debt Endpoints

#### Create Personal Debt
**POST** `/loans/debts`

**Request Body:**
```json
{
  "creditorName": "Friend Name",
  "amount": 50000,
  "currency": "INR",
  "dueDate": "2025-06-30",
  "priority": "high",
  "notes": "Borrowed for emergency",
  "paidAmount": 0
}
```

#### Get All Personal Debts
**GET** `/loans/debts`

**Query Parameters:**
- `status` - pending | partial | paid
- `priority` - low | medium | high

#### Update Debt Payment
**PUT** `/loans/debts/:id/payment`

**Request Body:**
```json
{
  "paidAmount": 25000
}
```

#### Delete Debt
**DELETE** `/loans/debts/:id`

---

## 5. Currency Endpoints

### 5.1 Get All Rates
**GET** `/currency/rates`

Get all currency conversion rates.

**Response:**
```json
{
  "rates": [
    {
      "id": 1,
      "from_currency": "AED",
      "to_currency": "INR",
      "rate": 22.50,
      "updated_at": "2025-01-15T10:00:00Z"
    }
  ]
}
```

### 5.2 Convert Amount
**GET** `/currency/convert`

Convert amount between currencies.

**Query Parameters:**
- `amount` - Amount to convert
- `fromCurrency` - Source currency (INR/AED)
- `toCurrency` - Target currency (INR/AED)

**Response:**
```json
{
  "originalAmount": 1000,
  "originalCurrency": "AED",
  "convertedAmount": 22500,
  "convertedCurrency": "INR",
  "rate": 22.50
}
```

### 5.3 Update Rate (Admin Only)
**PUT** `/currency/rates`

Update currency conversion rate.

**Request Body:**
```json
{
  "fromCurrency": "AED",
  "toCurrency": "INR",
  "rate": 23.00
}
```

### 5.4 Refresh Rates (Admin Only)
**POST** `/currency/refresh`

Fetch and update rates from live API.

### 5.5 Get Rate History
**GET** `/currency/history`

Get historical rate changes.

**Query Parameters:**
- `fromCurrency` - Source currency
- `toCurrency` - Target currency

---

## 6. Admin Endpoints

All admin endpoints require `admin` role.

### 6.1 Get All Users
**GET** `/admin/users`

Get list of all users.

**Query Parameters:**
- `role` - Filter by role (user/admin)
- `search` - Search by username, email, or mobile
- `limit` - Number of results (default: 100)
- `offset` - Pagination offset (default: 0)

**Response:**
```json
{
  "users": [
    {
      "id": 1,
      "username": "john_doe",
      "email": "john@example.com",
      "mobile": "1234567890",
      "role": "user",
      "created_at": "2025-01-01T00:00:00Z"
    }
  ],
  "total": 150,
  "limit": 100,
  "offset": 0
}
```

### 6.2 Get User by ID
**GET** `/admin/users/:id`

Get detailed user information with statistics.

### 6.3 Update User Role
**PUT** `/admin/users/:id/role`

Change user's role.

**Request Body:**
```json
{
  "role": "admin"
}
```

### 6.4 Delete User
**DELETE** `/admin/users/:id`

Delete a user account.

### 6.5 Get System Statistics
**GET** `/admin/statistics`

Get overall system statistics.

**Response:**
```json
{
  "users": {
    "total": 150,
    "admins": 2,
    "users": 148
  },
  "budgets": 450,
  "expenses": {
    "count": 3200,
    "total": 5400000
  },
  "emis": 89,
  "loans": 67,
  "debts": 123,
  "recentUsers": 15
}
```

### 6.6 Get User Activity Report
**GET** `/admin/reports/activity`

Get user activity report.

**Query Parameters:**
- `startDate` - Report start date
- `endDate` - Report end date

---

## Error Responses

### 400 Bad Request
```json
{
  "error": "Validation error message"
}
```

### 401 Unauthorized
```json
{
  "error": "Access token required"
}
```

### 403 Forbidden
```json
{
  "error": "Admin access required"
}
```

### 404 Not Found
```json
{
  "error": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "error": "Server error"
}
```

---

## Currency Support

The API supports dual currency display for all monetary values:
- **INR** (Indian Rupee)
- **AED** (UAE Dirham)

All responses include both currency values:
- `amountInINR` - Amount in Indian Rupees
- `amountInAED` - Amount in UAE Dirhams
- `conversionRate` - Current conversion rate used

---

## Notes

1. All dates should be in `YYYY-MM-DD` format
2. All amounts are in decimal format (e.g., 1000.50)
3. JWT tokens expire after 7 days
4. Live currency rates are cached for 1 hour
5. EMI/Loan calculations use standard formula: `P * r * (1+r)^n / ((1+r)^n - 1)`

---

## Testing with cURL

### Login as Admin
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

### Create Budget
```bash
curl -X POST http://localhost:3000/api/budgets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "category": "Food & Dining",
    "amount": 10000,
    "currency": "INR",
    "period": "monthly",
    "startDate": "2025-01-01"
  }'
```

### Convert Currency
```bash
curl "http://localhost:3000/api/currency/convert?amount=1000&fromCurrency=AED&toCurrency=INR" \
  -H "Authorization: Bearer YOUR_TOKEN"
```
