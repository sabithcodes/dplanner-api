# React Native Integration Guide

## Quick Start: Connecting DSaver Mobile App to Backend API

---

## 🎯 Overview

This guide will help you integrate the React Native DSaver app with the newly created backend API.

---

## 📋 Prerequisites

✅ Backend API running on `http://localhost:3000`
✅ React Native project at `/Users/mac/Projects/DSaver/DSaver`
✅ Node.js v22.20.0 installed
✅ Android device/emulator connected

---

## 🔧 Step 1: Install Required Dependencies

Navigate to the React Native project and install axios for API calls:

```bash
cd /Users/mac/Projects/DSaver/DSaver
npm install axios @react-native-async-storage/async-storage
```

---

## 📁 Step 2: Create API Service Layer

Create `/src/services/api.ts`:

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

// API Configuration
const API_BASE_URL = 'http://localhost:3000/api'; // For Android emulator use: http://10.0.2.2:3000/api
const TOKEN_KEY = 'auth_token';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      await AsyncStorage.removeItem(TOKEN_KEY);
      // Navigate to login screen
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (username: string, password: string) => {
    const response = await api.post('/auth/login', { username, password });
    if (response.data.token) {
      await AsyncStorage.setItem(TOKEN_KEY, response.data.token);
      await AsyncStorage.setItem('user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  register: async (data: {
    username: string;
    email: string;
    mobile: string;
    password: string;
    preferredCurrency?: string;
  }) => {
    const response = await api.post('/auth/register', data);
    if (response.data.token) {
      await AsyncStorage.setItem(TOKEN_KEY, response.data.token);
      await AsyncStorage.setItem('user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  logout: async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem('user');
  },

  getProfile: async () => {
    const response = await api.get('/auth/profile');
    return response.data;
  },
};

// Budget API
export const budgetAPI = {
  getAll: async () => {
    const response = await api.get('/budgets');
    return response.data.budgets;
  },

  create: async (budget: any) => {
    const response = await api.post('/budgets', budget);
    return response.data.budget;
  },

  update: async (id: number, budget: any) => {
    const response = await api.put(`/budgets/${id}`, budget);
    return response.data.budget;
  },

  delete: async (id: number) => {
    const response = await api.delete(`/budgets/${id}`);
    return response.data;
  },

  getSummary: async () => {
    const response = await api.get('/budgets/summary');
    return response.data.budgets;
  },
};

// Expense API
export const expenseAPI = {
  getAll: async (filters?: { category?: string; startDate?: string; endDate?: string }) => {
    const response = await api.get('/expenses', { params: filters });
    return response.data.expenses;
  },

  create: async (expense: any) => {
    const response = await api.post('/expenses', expense);
    return response.data.expense;
  },

  update: async (id: number, expense: any) => {
    const response = await api.put(`/expenses/${id}`, expense);
    return response.data.expense;
  },

  delete: async (id: number) => {
    const response = await api.delete(`/expenses/${id}`);
    return response.data;
  },

  getStatistics: async (period: 'week' | 'month' | 'year' = 'month') => {
    const response = await api.get('/expenses/statistics', { params: { period } });
    return response.data;
  },
};

// Loan/EMI API
export const loanAPI = {
  // EMIs
  getAllEMIs: async () => {
    const response = await api.get('/loans/emis');
    return response.data.emis;
  },

  createEMI: async (emi: any) => {
    const response = await api.post('/loans/emis', emi);
    return response.data.emi;
  },

  updateEMIPayment: async (id: number, paidMonths: number) => {
    const response = await api.put(`/loans/emis/${id}/payment`, { paidMonths });
    return response.data.emi;
  },

  deleteEMI: async (id: number) => {
    const response = await api.delete(`/loans/emis/${id}`);
    return response.data;
  },

  // Bank Loans
  getAllBankLoans: async () => {
    const response = await api.get('/loans/bank-loans');
    return response.data.loans;
  },

  createBankLoan: async (loan: any) => {
    const response = await api.post('/loans/bank-loans', loan);
    return response.data.loan;
  },

  updateBankLoanPayment: async (id: number, paidMonths: number) => {
    const response = await api.put(`/loans/bank-loans/${id}/payment`, { paidMonths });
    return response.data.loan;
  },

  deleteBankLoan: async (id: number) => {
    const response = await api.delete(`/loans/bank-loans/${id}`);
    return response.data;
  },

  // Personal Debts
  getAllDebts: async () => {
    const response = await api.get('/loans/debts');
    return response.data.debts;
  },

  createDebt: async (debt: any) => {
    const response = await api.post('/loans/debts', debt);
    return response.data.debt;
  },

  updateDebtPayment: async (id: number, paidAmount: number) => {
    const response = await api.put(`/loans/debts/${id}/payment`, { paidAmount });
    return response.data.debt;
  },

  deleteDebt: async (id: number) => {
    const response = await api.delete(`/loans/debts/${id}`);
    return response.data;
  },
};

// Currency API
export const currencyAPI = {
  getRates: async () => {
    const response = await api.get('/currency/rates');
    return response.data.rates;
  },

  convert: async (amount: number, fromCurrency: string, toCurrency: string) => {
    const response = await api.get('/currency/convert', {
      params: { amount, fromCurrency, toCurrency },
    });
    return response.data;
  },

  updateRate: async (fromCurrency: string, toCurrency: string, rate: number) => {
    const response = await api.put('/currency/rates', { fromCurrency, toCurrency, rate });
    return response.data;
  },

  refreshRates: async () => {
    const response = await api.post('/currency/refresh');
    return response.data;
  },
};

// Admin API
export const adminAPI = {
  getAllUsers: async (params?: { role?: string; search?: string; limit?: number; offset?: number }) => {
    const response = await api.get('/admin/users', { params });
    return response.data;
  },

  getUserById: async (id: number) => {
    const response = await api.get(`/admin/users/${id}`);
    return response.data;
  },

  updateUserRole: async (id: number, role: 'user' | 'admin') => {
    const response = await api.put(`/admin/users/${id}/role`, { role });
    return response.data;
  },

  deleteUser: async (id: number) => {
    const response = await api.delete(`/admin/users/${id}`);
    return response.data;
  },

  getStatistics: async () => {
    const response = await api.get('/admin/statistics');
    return response.data;
  },

  getActivityReport: async (startDate?: string, endDate?: string) => {
    const response = await api.get('/admin/reports/activity', { params: { startDate, endDate } });
    return response.data.report;
  },
};

export default api;
```

---

## 🔐 Step 3: Create Auth Context

Create `/src/contexts/AuthContext.tsx`:

```typescript
import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authAPI } from '../services/api';

interface User {
  id: number;
  username: string;
  email: string;
  role: 'user' | 'admin';
  preferredCurrency: 'INR' | 'AED';
}

interface AuthContextData {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        setUser(JSON.parse(userStr));
      }
    } catch (error) {
      console.error('Failed to load user:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    const response = await authAPI.login(username, password);
    setUser(response.user);
  };

  const register = async (data: any) => {
    const response = await authAPI.register(data);
    setUser(response.user);
  };

  const logout = async () => {
    await authAPI.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        isAdmin: user?.role === 'admin',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
```

---

## 🎨 Step 4: Create Login Screen

Create `/src/screens/LoginScreen.tsx`:

```typescript
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { COLORS } from '../constants/colors';

const LoginScreen = ({ navigation }: any) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!username || !password) {
      Alert.alert('Error', 'Please enter username and password');
      return;
    }

    setLoading(true);
    try {
      await login(username, password);
      // Navigation will be handled by App.tsx based on auth state
    } catch (error: any) {
      Alert.alert('Login Failed', error.response?.data?.error || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>DSaver</Text>
      <Text style={styles.subtitle}>Personal Budget Manager</Text>

      <TextInput
        style={styles.input}
        placeholder="Username or Email"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleLogin}
        disabled={loading}
      >
        <Text style={styles.buttonText}>{loading ? 'Logging in...' : 'Login'}</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Register')}>
        <Text style={styles.link}>Don't have an account? Register</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.primary,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 40,
  },
  input: {
    backgroundColor: COLORS.surface,
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  button: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  link: {
    color: COLORS.primary,
    textAlign: 'center',
    marginTop: 20,
    fontSize: 14,
  },
});

export default LoginScreen;
```

---

## 📱 Step 5: Network Configuration for Android

### For Android Emulator:
Replace `localhost` with `10.0.2.2` in api.ts:
```typescript
const API_BASE_URL = 'http://10.0.2.2:3000/api';
```

### For Physical Device:
Use your computer's local IP address:
```typescript
const API_BASE_URL = 'http://192.168.x.x:3000/api';
```

Find your IP:
```bash
# macOS/Linux
ifconfig | grep "inet "

# Windows
ipconfig
```

---

## 🔧 Step 6: Update App.tsx

Wrap your app with AuthProvider:

```typescript
import { AuthProvider } from './src/contexts/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';

const App = () => {
  return (
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
  );
};

export default App;
```

---

## 🧪 Step 7: Testing

### Test Login:
1. Make sure backend is running: `cd DsaverAPI && npm run dev`
2. Start React Native Metro: `cd DSaver && npm start`
3. Run Android app: `npm run android`
4. Login with:
   - Username: `admin`
   - Password: `admin123`

---

## 📝 Next Steps

1. ✅ Create Registration Screen
2. ✅ Update Storage Service to use API
3. ✅ Create Currency Selector Component
4. ✅ Update all screens to use API calls
5. ✅ Implement role-based navigation
6. ✅ Create Admin Dashboard

---

## ⚠️ Common Issues & Solutions

### Issue: Network Error
**Solution:** Check if backend is running and accessible from device

### Issue: CORS Error
**Solution:** CORS is already configured in backend

### Issue: Timeout
**Solution:** Increase timeout in axios config or check network connection

### Issue: 401 Unauthorized
**Solution:** Token expired, logout and login again

---

## 🎯 Ready for Integration!

Your backend is ready. Follow this guide to connect the React Native app to the API and enable all the new features!
