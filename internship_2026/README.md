# 🚚 JeepGo — Setup & Getting Started Guide

Welcome to **JeepGo**! Follow this guide to set up your local development environment and run both the backend and frontend.

---

## 🛠️ Prerequisites

Before starting, make sure you have installed:
* **Node.js** (v18 or higher)
* **Python** (v3.10 or higher)
* **PostgreSQL** with **PostGIS** extension enabled

---

## ⚙️ 1. Backend Setup (FastAPI & PostGIS)

### **A. Open Terminal & Navigate to Backend**
```bash
cd backend
```

### **B. Create & Activate Virtual Environment**
* **Mac / Linux:**
  ```bash
  python3 -m venv venv
  source venv/bin/activate
  ```
* **Windows (Command Prompt):**
  ```cmd
  python -m venv venv
  venv\Scripts\activate
  ```

### **C. Install Python Packages**
Install all required Python dependencies from `requirements.txt`:
```bash
pip install -r requirements.txt
```
*(If installing manually: `pip install fastapi "uvicorn[standard]" sqlalchemy asyncpg psycopg2-binary`)*

### **D. Set Up Environment Variables**
Copy `.env.example` to `.env` and fill in your local PostgreSQL database credentials:
```bash
cp .env.example .env
```

### **E. Start the FastAPI Backend**
Run the server using Uvicorn:
```bash
uvicorn main:app --reload
```
* **Backend URL:** `http://localhost:8000`
* **Interactive API Docs (Swagger):** `http://localhost:8000/docs`

---

## 📱 2. Frontend Setup (React Native / Expo Web)

Open a **new terminal window/tab** for the frontend.

### **A. Navigate to Frontend**
```bash
cd frontend
```

### **B. Install Dependencies**
Run the following commands to install Node packages, Expo, Web support, and UI icons:
```bash
# 1. Base dependencies
npm install

# 2. Expo & Web dependencies
npm install expo react-native-web

# 3. Icons & Map UI libraries
npx expo install react-native-svg react-native-webview
npm install lucide-react-native
```

### **C. Start the Expo App**
```bash
npm start
```

### **D. Open in Browser**
Once the Expo terminal menu loads, press **`w`** on your keyboard to open the web version in your browser (`http://localhost:8081`).

---

## 🚀 How to Test & Get Routes

1. Ensure **both** terminal processes are running:
   * **Terminal 1:** FastAPI backend on `http://localhost:8000`
   * **Terminal 2:** Expo web app on `http://localhost:8081`
2. Open the app in your browser (`http://localhost:8081`).
3. Enter a starting location and destination (e.g., **USC Talamban Campus** → **Ayala Center Cebu**).
4. The sidebar will load matching direct jeepney routes (e.g., **13C**), and the map will highlight the route path.

---

## 📂 Project Directory Overview

```text
jeepgo/
├── backend/                  # Python FastAPI Backend
│   ├── app/
│   │   ├── api/              # API Endpoints (routes, stops, bookmarks)
│   │   ├── core/             # Config & database connection
│   │   ├── models/           # SQLAlchemy / Pydantic models
│   │   └── services/         # Routing & fare calculation logic
│   ├── .env.example          # Sample environment variables
│   ├── main.py               # FastAPI entry point
│   └── requirements.txt      # Python dependencies
│
├── frontend/                 # React Native App (Web & Mobile)
│   ├── src/
│   │   ├── components/       # Reusable UI components (Sidebar, Search Box, Maps)
│   │   ├── screens/          # Main views (Home, Direct Route, Multi-leg, Favorites)
│   │   └── services/         # API fetch calls to FastAPI
│   ├── App.js                # Main application entry point
│   └── package.json          # Node dependencies
│
├── database/                 # SQL Scripts & Seed Data
│   ├── schema.sql            # Core database tables & PostGIS setup
│   └── seed_data.sql         # Sample Cebu jeepney routes & landmarks
│
├── .gitignore                # Files to ignore (e.g., node_modules, venv, .env)
└── README.md                 # Setup & project documentation
```