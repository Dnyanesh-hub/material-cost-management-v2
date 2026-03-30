# 🏗️ Centralized Multi-Year Material Cost Management System

A production-ready MERN stack application for managing construction project costs across multiple years, comparing against tender amounts, and analyzing escalation.

---

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Setup Guide](#setup-guide)
- [API Reference](#api-reference)
- [Cost Calculation Logic](#cost-calculation-logic)
- [Role Permissions](#role-permissions)
- [CSV Upload Format](#csv-upload-format)

---

## ✨ Features

| Feature | Description |
|---|---|
| **Multi-role Auth** | Super Admin, Dept Admin, Engineer with JWT |
| **Material Catalogue** | CRUD with category, unit, search/filter |
| **Year-wise Rates** | Per-department, per-year rate management |
| **CSV Bulk Upload** | Upload rate books in CSV format |
| **Project Cost Sheet** | Auto-calculate cost using rate × quantity |
| **Escalation Analysis** | Compare actual vs tender, show % deviation |
| **Analytics Dashboard** | Charts: yearly spend, dept breakdown, trends |
| **PDF/CSV Export** | Downloadable cost sheets |
| **Audit Logs** | Track all create/update/delete actions |
| **Soft Delete** | All deletions are non-destructive |
| **Pagination** | All listing endpoints paginated |

---

## 🛠️ Tech Stack

```
Frontend:  React 18 + Vite + Tailwind CSS + Recharts
Backend:   Node.js + Express.js
Database:  MongoDB + Mongoose ODM
Auth:      JWT (jsonwebtoken + bcryptjs)
Upload:    Multer (CSV parsing with csv-parser)
PDF:       jsPDF + jspdf-autotable
State:     React Context API
```

---

## 📁 Project Structure

```
mern-material-cost/
├── server/
│   ├── config/
│   │   └── db.js                  # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js      # Register, login, users
│   │   ├── departmentController.js
│   │   ├── materialController.js
│   │   ├── rateController.js      # Rates + CSV upload
│   │   ├── projectController.js   # Projects + yearly breakdown
│   │   ├── usageController.js     # Cost sheet entries (CORE)
│   │   └── analyticsController.js # Dashboard & reports
│   ├── middleware/
│   │   ├── auth.js                # JWT protect + authorize
│   │   ├── errorHandler.js        # Central error handling
│   │   └── auditLog.js            # Audit trail middleware
│   ├── models/
│   │   ├── User.js
│   │   ├── Department.js
│   │   ├── Material.js
│   │   ├── MaterialRate.js        # Compound unique index
│   │   ├── Project.js
│   │   ├── ProjectMaterialUsage.js # Cost records
│   │   └── AuditLog.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── departments.js
│   │   ├── materials.js
│   │   ├── rates.js
│   │   ├── projects.js
│   │   ├── usage.js
│   │   └── analytics.js
│   ├── utils/
│   │   ├── logger.js              # Winston logger
│   │   └── seed.js                # Sample data seeder
│   ├── .env.example
│   ├── package.json
│   └── server.js                  # Express entry point
│
└── client/
    ├── src/
    │   ├── context/
    │   │   └── AuthContext.jsx     # Global auth state
    │   ├── layouts/
    │   │   └── MainLayout.jsx      # Sidebar + Navbar
    │   ├── pages/
    │   │   ├── Login.jsx
    │   │   ├── Dashboard.jsx       # Analytics overview
    │   │   ├── Materials.jsx       # Material CRUD
    │   │   ├── Rates.jsx           # Rate management + CSV
    │   │   ├── Projects.jsx        # Project listing
    │   │   ├── ProjectDetail.jsx   # Project summary + charts
    │   │   ├── CostSheet.jsx       # Core cost entry + PDF
    │   │   ├── Reports.jsx         # Full analytics
    │   │   ├── Departments.jsx
    │   │   └── Users.jsx
    │   ├── services/
    │   │   └── api.js              # Axios instance
    │   ├── utils/
    │   │   └── format.js           # Currency, date formatters
    │   ├── App.jsx                 # Routes
    │   └── main.jsx
    ├── vite.config.js
    ├── tailwind.config.js
    └── package.json
```

---

## 🚀 Setup Guide

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)
- npm or yarn

### 1. Clone & Install

```bash
# Install server dependencies
cd server
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Configure Environment

Edit `server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/material_cost_db
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRE=7d
NODE_ENV=development
```

### 3. Seed Sample Data

```bash
cd server
npm run seed
```

This creates:
- 3 Departments (PWD, Irrigation, Urban Dev)
- 3 Users (Super Admin, Dept Admin, Engineer)
- 8 Materials (Cement, Steel, Aggregate, etc.)
- Year-wise rates for 2021–2024
- 3 Sample projects

**Login Credentials:**
| Role | Email | Password |
|---|---|---|
| Super Admin | superadmin@gov.in | Admin@123 |
| Dept Admin | pwdadmin@gov.in | Admin@123 |
| Engineer | engineer@gov.in | Admin@123 |

### 4. Run Development Servers

```bash
# Terminal 1 - Backend
cd server && npm run dev

# Terminal 2 - Frontend
cd client && npm run dev
```

- Backend: http://localhost:5000
- Frontend: http://localhost:5173

---

## 🔌 API Reference

### Authentication
```
POST   /api/auth/login          Public
POST   /api/auth/register       Admin only
GET    /api/auth/me             Protected
GET    /api/auth/users          Admin only
DELETE /api/auth/users/:id      Superadmin
```

### Materials
```
GET    /api/materials           All roles (search, category, pagination)
POST   /api/materials           Admin only
PUT    /api/materials/:id       Admin only
DELETE /api/materials/:id       Superadmin
```

### Rates
```
GET    /api/rates               All roles (filter by year, material, dept)
POST   /api/rates               Admin only
POST   /api/rates/upload-csv    Admin only (CSV bulk upload)
GET    /api/rates/trends/:id    All roles
PUT    /api/rates/:id           Admin only
DELETE /api/rates/:id           Admin only
```

### Projects
```
GET    /api/projects            Role-filtered
POST   /api/projects            Admin only
GET    /api/projects/:id        All roles (includes cost summary)
GET    /api/projects/:id/yearly-breakdown
PUT    /api/projects/:id        Admin only
DELETE /api/projects/:id        Superadmin
```

### Cost Sheet (Usage)
```
GET    /api/usage/project/:id   All roles (paginated)
POST   /api/usage               All roles (auto-calculates rate)
PUT    /api/usage/:id           All roles
DELETE /api/usage/:id           All roles
```

### Analytics
```
GET    /api/analytics/summary
GET    /api/analytics/yearly-expenditure
GET    /api/analytics/dept-expenditure   Superadmin only
GET    /api/analytics/material-trend     ?materialIds=id1,id2
GET    /api/analytics/escalation
```

---

## 🧮 Cost Calculation Logic

The core calculation happens in `usageController.js`:

```javascript
// 1. User provides: projectId, materialId, yearUsed, quantity
// 2. System fetches project to get departmentId
// 3. System looks up rate: MaterialRate.findOne({ materialId, year: yearUsed, departmentId })
// 4. calculatedRate = rateDoc.rate
// 5. totalCost = quantity × calculatedRate
// 6. Both calculatedRate and totalCost are stored for audit trail

// Escalation calculation:
// totalActualCost = SUM(all ProjectMaterialUsage.totalCost for project)
// escalation = totalActualCost - project.tenderAmount
// escalationPercent = (escalation / tenderAmount) × 100
```

**Why store calculatedRate?** Rate books change every year. Storing the rate at time of entry ensures historical data remains accurate even if rates are updated later.

---

## 👥 Role Permissions

| Action | Superadmin | Dept Admin | Engineer |
|---|---|---|---|
| Create department | ✅ | ❌ | ❌ |
| Create material | ✅ | ✅ | ❌ |
| Add/edit rates | ✅ | ✅ (own dept) | ❌ |
| Create project | ✅ | ✅ (own dept) | ❌ |
| Add cost entries | ✅ | ✅ | ✅ (own dept) |
| View all depts | ✅ | ❌ | ❌ |
| Manage users | ✅ | ✅ (engineers only) | ❌ |
| View analytics | ✅ | ✅ (own dept) | ✅ (own dept) |

---

## 📄 CSV Upload Format

To bulk upload material rates, use this CSV structure:

```csv
material_name,year,rate
Cement (OPC 53 Grade),2024,420
Steel TMT Bar (Fe 500),2024,65000
Coarse Aggregate (20mm),2024,1100
Fine Aggregate (Sand),2024,850
```

- `material_name` must **exactly match** the material name in the database (case-insensitive)
- `year` must be a 4-digit year
- `rate` is the rate per unit in INR
- Duplicate entries (same material + year + department) are **skipped**
- Download the template from the Rates page → "CSV Template" button

---

## 🔒 Security Features

- Passwords hashed with bcrypt (salt rounds: 12)
- JWT tokens expire in 7 days
- Role-based route protection on both frontend and backend
- Soft delete (no hard data loss)
- Input validation with express-validator
- CORS configured for frontend origin only
- Audit logging on all mutations

---

## 📊 Database Indexes

```javascript
// Prevents duplicate rates for same material/year/dept combination
materialRateSchema.index({ materialId: 1, year: 1, departmentId: 1 }, { unique: true })

// User email uniqueness
userSchema: email unique: true

// Department name and code uniqueness
departmentSchema: name unique, code unique
```

---

## 🚢 Production Deployment

### Backend (e.g., Railway, Render)
1. Set environment variables
2. Change `NODE_ENV=production`
3. Use MongoDB Atlas connection string
4. `npm start`

### Frontend (e.g., Vercel, Netlify)
1. Update `vite.config.js` proxy or set `VITE_API_URL`
2. `npm run build`
3. Deploy `dist/` folder

---

## 📝 License

MIT License — Built for Government Construction Project Management
