# APIWatch

**APIWatch** is a MERN-stack application that helps developers test API endpoints, validate responses, and detect changes in JSON data.

Instead of checking only whether an API is responding, APIWatch checks whether it is responding correctly by validating HTTP status codes, required JSON fields, and response consistency against saved baselines.

> **Project status:** Local development version. Deployment and screenshots are not yet available.

## Table of Contents

- [Problem and Overview](#problem-and-overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [How It Works](#how-it-works)
- [Local Setup](#local-setup)
- [Environment Variables](#environment-variables)
- [Backend API Endpoints](#backend-api-endpoints)
- [Testing and Production Build](#testing-and-production-build)
- [Screenshots](#screenshots)
- [Code0 Usage](#code0-usage)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)

## Problem and Overview

Developers frequently need to verify that an API returns the expected status code and response structure. An API may return HTTP 200 while important fields are missing or their values have changed unexpectedly.

APIWatch addresses this problem by allowing developers to:

- Save API endpoint configurations.
- Execute on-demand API checks.
- Validate HTTP status codes and JSON fields.
- Save successful responses as baselines.
- Compare subsequent responses against saved baselines.
- Identify added, removed, and modified JSON fields.
- Understand common API and network errors.

The application uses React for the frontend, Express and Node.js for the backend, and MongoDB for persistent storage.

## Features

### 1. API Configuration Management
- Create and save API configurations.
- View all saved APIs.
- Update and delete configurations.
- Configure expected HTTP status codes and required JSON fields.

### 2. API Response Testing
- Execute on-demand GET requests.
- Display HTTP status and response time.
- Display formatted JSON response bodies.
- Handle unsuccessful HTTP responses and network errors.

### 3. JSON Response Validation
- Validate required JSON field paths.
- Check expected data types, including:
  - String
  - Number
  - Boolean
  - Object
  - Array
  - Null
- Display validation errors when fields are missing or have incorrect types.

### 4. Baseline Comparison
- Save a baseline from the latest successful API check.
- Compare subsequent JSON response bodies against the saved baseline.
- Identify added, removed, and changed fields.
- Clear the existing baseline and history when the configured API URL changes.

### 5. Error Explanations
- Provide explanations for common HTTP and network errors.
- Display validation failures with understandable messages.

### 6. Dashboard and History
- View saved API configurations.
- View successful and failed check counts.
- See the latest result for each API.
- Retain up to 10 recent test results per API.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Routing | React Router |
| UI Icons | Lucide React |
| Frontend HTTP Client | Axios |
| Backend | Node.js, Express.js |
| Backend HTTP Client | Axios |
| Database | MongoDB |
| ODM | Mongoose |
| Configuration | dotenv |
| Testing | Node.js built-in test runner (`node:test`) |

## Screenshots

### Dashboard
![APIWatch Dashboard](docs/screenshots/dashboard.png)

### Add New API
![Add New API](docs/screenshots/addNewAPI.png)

### API Tester
![API Tester](docs/screenshots/apitester.png)

### API Details
![API Details](docs/screenshots/apidetails.png)

### Response Comparison
![Response Comparison](docs/screenshots/comparison.png)

## Architecture

APIWatch follows a modular client-server architecture.

```text
apiwatch/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppLayout.jsx
│   │   │   ├── EmptyState.jsx
│   │   │   ├── LoadingState.jsx
│   │   │   ├── Notice.jsx
│   │   │   └── StatusBadge.jsx
│   │   │
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── ApiTester.jsx
│   │   │   └── ApiDetails.jsx
│   │   │
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── utils/
│   │   │   └── format.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   │
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── controllers/
│   │   │   └── checkController.js
│   │   ├── middleware/
│   │   │   └── errorMiddleware.js
│   │   ├── models/
│   │   │   └── ApiCheck.js
│   │   ├── routes/
│   │   │   └── checkRoutes.js
│   │   ├── services/
│   │   │   ├── apiTester.js
│   │   │   ├── validator.js
│   │   │   └── responseComparator.js
│   │   ├── utils/
│   │   │   └── errorExplainer.js
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── test/
│   │   └── backend-core.test.js
│   ├── .env.example
│   └── package.json
│
├── docs/
│   └── CODE0_USAGE.md
│
├── .gitignore
└── README.md


## Live Demo

- **Frontend:** [APIWatch Live](https://apiwatch-frontend-beta.vercel.app/)
- **Backend:** [Render API](https://https://apiwatch-backend-rtpm.onrender.com/)
- **Health Check:** [Backend Health](https://https://apiwatch-backend-rtpm.onrender.com/api/health)
- **GitHub Repository:** [APIWatch](https://github.com/Atul-Mor/apiwatch)
