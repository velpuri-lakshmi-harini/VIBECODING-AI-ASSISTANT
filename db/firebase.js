const { initializeApp } = require("firebase/app");
const { getFirestore } = require("firebase/firestore");
// const { getAnalytics } = require("firebase/analytics"); // Analytics is typically only for the browser frontend

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDgPZpHwucTq7jFrhPhxoUHDl7VhX8Kpos",
  authDomain: "ai-assistant-8473f.firebaseapp.com",
  projectId: "ai-assistant-8473f",
  storageBucket: "ai-assistant-8473f.firebasestorage.app",
  messagingSenderId: "123677525450",
  appId: "1:123677525450:web:4de8b7a144ad8784a47b33",
  measurementId: "G-3W01KHX1W5"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

module.exports = { db };
