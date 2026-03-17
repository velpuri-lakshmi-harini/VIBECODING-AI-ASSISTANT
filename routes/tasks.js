const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { collection, getDocs, query, where, addDoc, doc, setDoc, getDoc, updateDoc, deleteDoc, orderBy } = require('firebase/firestore');
const { db } = require('../db/firebase');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all tasks for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, priority, sort } = req.query;
    const tasksRef = collection(db, 'tasks');
    
    // Base query: get tasks for the user
    let qConstraints = [where('user_id', '==', req.user.id)];
    
    if (status) {
      qConstraints.push(where('status', '==', status));
    }
    if (priority) {
      qConstraints.push(where('priority', '==', priority));
    }
    
    // Note: In Firestore, to order by a field that is different from the inequality filter, 
    // it requires a composite index. For simplicity, we'll fetch and sort in memory.
    const q = query(tasksRef, ...qConstraints);
    const snapshot = await getDocs(q);
    
    let tasks = [];
    snapshot.forEach(doc => {
      tasks.push(doc.data());
    });
    
    if (sort === 'due_date') {
      tasks.sort((a, b) => {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date) - new Date(b.due_date);
      });
    } else {
      tasks.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    res.json(tasks);
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ error: 'Failed to retrieve tasks.' });
  }
});

// Create task
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, description, due_date, priority } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    const id = uuidv4();
    const newTask = {
      id,
      user_id: req.user.id,
      title,
      description: description || '',
      due_date: due_date || null,
      priority: priority || 'medium',
      status: 'pending',
      created_at: new Date().toISOString()
    };

    await setDoc(doc(db, 'tasks', id), newTask);
    res.status(201).json(newTask);
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

// Update task
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { title, description, due_date, priority, status } = req.body;
    
    const taskRef = doc(db, 'tasks', req.params.id);
    const taskSnap = await getDoc(taskRef);

    if (!taskSnap.exists() || taskSnap.data().user_id !== req.user.id) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const task = taskSnap.data();
    const updates = {
      title: title || task.title,
      description: description !== undefined ? description : task.description,
      due_date: due_date !== undefined ? due_date : task.due_date,
      priority: priority || task.priority,
      status: status || task.status
    };

    await updateDoc(taskRef, updates);

    res.json({ ...task, ...updates });
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

// Delete task
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const taskRef = doc(db, 'tasks', req.params.id);
    const taskSnap = await getDoc(taskRef);

    if (!taskSnap.exists() || taskSnap.data().user_id !== req.user.id) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    await deleteDoc(taskRef);
    res.json({ message: 'Task deleted successfully.' });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

module.exports = router;
