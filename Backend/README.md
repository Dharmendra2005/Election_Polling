# 🗳️ Live Election & Poll Results Application (Backend)

## 🚀 Overview

This project is a **scalable real-time election and polling system** built using modern backend technologies. It allows users to register, authenticate, and participate in voting, while enabling real-time result updates and high-performance event processing.

This repository currently focuses on the **authentication system (Phase 1)** of the backend.

---

## 🧠 Features (Current Phase)

### 🔐 Authentication

* User Registration
* User Login
* Password Hashing (bcrypt)
* JWT-based Authentication
* Protected Routes Middleware

---

## 🏗️ Tech Stack

* **Node.js** – Backend runtime
* **Express.js** – Web framework
* **PostgreSQL** – Relational database
* **Prisma ORM** – Database management
* **JWT (jsonwebtoken)** – Authentication
* **bcrypt** – Password hashing
* **dotenv** – Environment variables

---

## 📁 Project Structure

```
src/
 ├── controllers/     # Business logic
 ├── routes/          # API routes
 ├── middleware/      # Auth middleware
 ├── services/        # Reusable logic (future use)
 ├── utils/           # Helper functions
 ├── config/          # DB config (Prisma)
 └── index.js         # Entry point
```

---

## ⚙️ Setup Instructions

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd election-backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Environment Variables

Create a `.env` file in root:

```
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/election_db"
JWT_SECRET="your_secret_key"
```

---

## 🗄️ Database Setup (Prisma)

### Initialize Prisma

```bash
npx prisma init
```

### Run Migration

```bash
npx prisma migrate dev --name init
```

---

## 🔐 API Endpoints

### 📌 Register User

```
POST /api/auth/register
```

**Body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "123456"
}
```

---

### 📌 Login User

```
POST /api/auth/login
```

**Body:**

```json
{
  "email": "john@example.com",
  "password": "123456"
}
```

**Response:**

```json
{
  "token": "JWT_TOKEN"
}
```

---

## 🛡️ Protected Routes

To access protected routes, include token in headers:

```
Authorization: Bearer <your_token>
```

---

## ▶️ Run the Server

```bash
npm run dev
```

Server runs on:

```
http://localhost:5000
```

---

## 🧪 Testing

Use tools like:

* Postman
* Thunder Client (VS Code)

---

## 🛣️ Future Roadmap

### Phase 2

* Election & Candidate Models
* Voting System (1 user = 1 vote)

### Phase 3

* Real-time updates using Socket.IO

### Phase 4

* Kafka integration for scalable event processing

### Phase 5

* Dockerization & Deployment

---

## 💡 Project Goal

To build a **production-level real-time election system** that can:

* Handle high traffic
* Prevent duplicate voting
* Provide instant result updates
* Scale using event-driven architecture

---

## 👨‍💻 Author

Dharmendra2005

---
