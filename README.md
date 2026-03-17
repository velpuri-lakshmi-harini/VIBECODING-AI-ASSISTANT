# Smart Productivity Assistant

An AI-powered web application designed to help you manage your tasks, documents, and notes effortlessly. It features an intelligent dashboard, automatic document summarization, task extraction, and a chat assistant.

## Features

- **Authentication:** Secure user registration and login.
- **Task Manager:** Create, update, complete, and track tasks by priority and deadlines.
- **Documents Hub:** Upload documents to get them automatically summarized with actionable tasks extracted by AI.
- **Notes Manager:** Write rich notes that are instantly summarized.
- **Chat Assistant:** An integrated AI helper that understands your current workload (tasks, notes, docs) and provides contextual assistance.
- **Dashboard:** A dynamic birds-eye view of your immediate priorities, latest uploads, and deadlines.

## Technology Stack

- **Backend:** Node.js, Express.js
- **Database:** Firebase Firestore (previously SQLite)
- **Frontend:** Vanilla HTML, CSS, JavaScript
- **Security:** JWT Authentication, bcryptjs password hashing

## Getting Started

### Prerequisites
- Node.js installed on your machine.

### Installation & Setup

1. **Clone the repository** (if applicable):
   ```bash
   git clone <repository_url>
   cd "ai hackathon"
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```
   *(Note: This project uses `express`, `firebase`, `jsonwebtoken`, `bcryptjs`, `multer`, and `uuid`)*

3. **Firebase Setup**:
   The backend uses Firebase Firestore for data storage. The configuration is located in `db/firebase.js`. It utilizes the Firebase Client SDK. Ensure your project's Firestore database rules allow read/write access during development.

4. **Start the server**:
   ```bash
   npm start
   # or
   node server.js
   ```

5. **Open the Application**:
   Navigate your web browser to:
   - `http://localhost:3000` (Main App/Dashboard)
   - `http://localhost:3000/login.html` (Login Page)

## Project Structure

- `/public`: Frontend static assets (HTML, CSS, JS)
- `/routes`: Express API endpoints (auth, tasks, documents, notes, chat)
- `/db`: Database configuration files (Firebase integration)
- `/middleware`: Authentication guards and JWT verification
- `/utils`: AI helper utilities (summarization, task extraction, chat logic)
- `/uploads`: Storage directory for user-uploaded documents
- `server.js`: The main backend application entry point

## Future Roadmap

- Further enrich the AI `chat.js` logic to accept specific prompts based on document contexts.
- Implement more extensive file-type reading (like PDFs and Word documents).
- Add collaborative/team-sharing capabilities.
