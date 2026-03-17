const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { collection, getDocs, query, where, addDoc, doc, setDoc, getDoc, updateDoc, deleteDoc } = require('firebase/firestore');
const { db } = require('../db/firebase');
const { authenticateToken } = require('../middleware/auth');
const { summarizeText } = require('../utils/ai');

const router = express.Router();

// Get all notes
router.get('/', authenticateToken, async (req, res) => {
  try {
    const notesRef = collection(db, 'notes');
    const q = query(notesRef, where('user_id', '==', req.user.id));
    const snapshot = await getDocs(q);
    
    let notes = [];
    snapshot.forEach(doc => {
      notes.push(doc.data());
    });
    
    notes.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

    res.json(notes);
  } catch (err) {
    console.error('Get notes error:', err);
    res.status(500).json({ error: 'Failed to retrieve notes.' });
  }
});

// Create note with auto-summarization
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, content } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    const id = uuidv4();
    const summary = summarizeText(content);
    
    const newNote = {
      id,
      user_id: req.user.id,
      title,
      content,
      summary,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await setDoc(doc(db, 'notes', id), newNote);

    res.status(201).json(newNote);
  } catch (err) {
    console.error('Create note error:', err);
    res.status(500).json({ error: 'Failed to create note.' });
  }
});

// Update note
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { title, content } = req.body;
    
    const noteRef = doc(db, 'notes', req.params.id);
    const noteSnap = await getDoc(noteRef);

    if (!noteSnap.exists() || noteSnap.data().user_id !== req.user.id) {
      return res.status(404).json({ error: 'Note not found.' });
    }

    const note = noteSnap.data();
    const newContent = content || note.content;
    const summary = content ? summarizeText(newContent) : note.summary;

    const updates = {
      title: title || note.title,
      content: newContent,
      summary,
      updated_at: new Date().toISOString()
    };

    await updateDoc(noteRef, updates);

    res.json({ ...note, ...updates });
  } catch (err) {
    console.error('Update note error:', err);
    res.status(500).json({ error: 'Failed to update note.' });
  }
});

// Delete note
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const noteRef = doc(db, 'notes', req.params.id);
    const noteSnap = await getDoc(noteRef);

    if (!noteSnap.exists() || noteSnap.data().user_id !== req.user.id) {
      return res.status(404).json({ error: 'Note not found.' });
    }

    await deleteDoc(noteRef);
    res.json({ message: 'Note deleted successfully.' });
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

module.exports = router;
