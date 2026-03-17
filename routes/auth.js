const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { collection, getDocs, query, where, addDoc, doc, setDoc } = require('firebase/firestore');
const { db } = require('../db/firebase');
const { authenticateToken, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    // Check for existing user
    const usersRef = collection(db, 'users');
    const qUsername = query(usersRef, where('username', '==', username));
    const qEmail = query(usersRef, where('email', '==', email));
    
    const [usernameSnap, emailSnap] = await Promise.all([
      getDocs(qUsername),
      getDocs(qEmail)
    ]);

    if (!usernameSnap.empty || !emailSnap.empty) {
      return res.status(409).json({ error: 'Username or email already exists.' });
    }

    const id = uuidv4();
    const password_hash = await bcrypt.hash(password, 10);

    await setDoc(doc(db, 'users', id), {
      id,
      username,
      email,
      password_hash,
      created_at: new Date().toISOString()
    });

    res.status(201).json({ message: 'Account created successfully!', userId: id });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username/email and password are required.' });
    }

    const usersRef = collection(db, 'users');
    const qUsername = query(usersRef, where('username', '==', username));
    const qEmail = query(usersRef, where('email', '==', username));
    
    const [usernameSnap, emailSnap] = await Promise.all([
      getDocs(qUsername),
      getDocs(qEmail)
    ]);

    let userDoc = null;
    if (!usernameSnap.empty) userDoc = usernameSnap.docs[0];
    else if (!emailSnap.empty) userDoc = emailSnap.docs[0];

    if (!userDoc) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const user = userDoc.data();

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful!',
      token,
      user: { id: user.id, username: user.username, email: user.email }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('id', '==', req.user.id));
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      return res.status(404).json({ error: 'User not found.' });
    }
    
    const user = snapshot.docs[0].data();
    // Don't send password hash back
    delete user.password_hash;
    
    res.json(user);
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Server error retrieving user.' });
  }
});

module.exports = router;
