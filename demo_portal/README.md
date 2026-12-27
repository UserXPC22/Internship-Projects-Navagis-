# 🚀 Demo Portal Matrix

A web dashboard built to centralize, discover, and manage product demos. This application connects directly to a Google Sheet backend via Google Apps Script for real-time data sync.

---

## 📌 Features

- **Split-Pane Layout:** Left-side navigation pane with right-side iframe preview container.
- **Dynamic Accordions & Search:** Filter demos instantly by title, region, or category.
- **Embedded Live Preview:** Interactive iframe viewer to test external demo links directly.
- **Demo Management Drawer:** Modal form allowing users to submit new demos matching the 14-field Google Sheet schema.
- **Serverless Google Sheet Backend:** Uses Google Apps Script REST endpoints (`GET` / `POST`) to manage data without external database hosting.

---

## 📁 Project Structure

```text
demo_portal/
├── public/
├── src/
│   ├── api/          # Apps Script GET & POST fetch services
│   ├── components/   # React UI components
│   ├── constants/    # Category, Region, and Schema definitions
│   ├── hooks/        # Custom React hooks (useDemoData, useDemoFilter)
│   ├── styles/       # Global CSS and layout themes
│   ├── App.jsx       # App shell & layout manager
│   └── main.jsx      # React entry point
└── .env.local        # Local environment variables