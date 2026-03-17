const express = require('express');
const { collection, getDocs, query, where, orderBy, limit } = require('firebase/firestore');
const { db } = require('../db/firebase');
const { authenticateToken } = require('../middleware/auth');
const { chatResponse } = require('../utils/ai');

const router = express.Router();

// Chat with AI assistant
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    // Gather user context for smarter responses
    const tasksRef = collection(db, 'tasks');
    const docsRef = collection(db, 'documents');
    const notesRef = collection(db, 'notes');

    const tasksQ = query(tasksRef, where('user_id', '==', req.user.id));
    const docsQ = query(docsRef, where('user_id', '==', req.user.id));
    const notesQ = query(notesRef, where('user_id', '==', req.user.id));

    const [tasksSnap, docsSnap, notesSnap] = await Promise.all([
      getDocs(tasksQ),
      getDocs(docsQ),
      getDocs(notesQ)
    ]);

    const taskCount = tasksSnap.size;
    const docCount = docsSnap.size;
    const noteCount = notesSnap.size;

    const upcomingTasks = [];
    tasksSnap.forEach(docSnap => {
      const task = docSnap.data();
      if (task.status === 'pending' && task.due_date) {
        upcomingTasks.push({ title: task.title, due_date: task.due_date });
      }
    });

    upcomingTasks.sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
    const topUpcomingTasks = upcomingTasks.slice(0, 5);

    const context = { taskCount, docCount, noteCount, upcomingTasks: topUpcomingTasks };
    const response = chatResponse(message, context);

    res.json({
      message: response,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Failed to process chat message.' });
  }
});

module.exports = router;
