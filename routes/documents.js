const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { collection, getDocs, query, where, addDoc, doc, setDoc, getDoc, updateDoc, deleteDoc } = require('firebase/firestore');
const { db } = require('../db/firebase');
const { authenticateToken } = require('../middleware/auth');
const { summarizeText, extractTasks } = require('../utils/ai');

const router = express.Router();

// Configure multer for file upload
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.txt', '.md', '.csv', '.json', '.doc', '.docx', '.pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('File type not supported. Allowed: txt, md, csv, json, doc, docx, pdf'));
    }
  }
});

// Upload document
router.post('/upload', authenticateToken, upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const id = uuidv4();
    let content = '';

    const ext = path.extname(req.file.originalname).toLowerCase();
    if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
      content = fs.readFileSync(req.file.path, 'utf-8');
    } else {
      content = `[Binary file: ${req.file.originalname}] - Content extraction for this file type requires additional processing.`;
    }

    // Generate AI summary
    const summary = summarizeText(content);

    // Extract tasks from content
    const extractedTasks = extractTasks(content);

    // Save document record to Firebase
    const newDoc = {
      id,
      user_id: req.user.id,
      filename: req.file.filename,
      original_name: req.file.originalname,
      content,
      summary,
      extracted_tasks: extractedTasks,
      uploaded_at: new Date().toISOString()
    };
    
    await setDoc(doc(db, 'documents', id), newDoc);

    // Auto-add extracted tasks to user's task list in Firebase
    const addedTasks = [];
    for (const task of extractedTasks) {
      const taskId = uuidv4();
      const newTask = {
        id: taskId,
        user_id: req.user.id,
        title: task.title,
        description: `Extracted from: ${req.file.originalname}`,
        due_date: task.due_date || null,
        priority: task.priority || 'medium',
        status: 'pending',
        created_at: new Date().toISOString()
      };
      
      await setDoc(doc(db, 'tasks', taskId), newTask);
      addedTasks.push(newTask);
    }

    res.status(201).json({
      id,
      filename: req.file.filename,
      original_name: req.file.originalname,
      summary,
      extracted_tasks: extractedTasks,
      tasks_added: addedTasks.length,
      message: `Document uploaded successfully! Generated summary and extracted ${addedTasks.length} tasks.`
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Failed to process document.' });
  }
});

// Get all documents
router.get('/', authenticateToken, async (req, res) => {
  try {
    const docsRef = collection(db, 'documents');
    const q = query(docsRef, where('user_id', '==', req.user.id));
    const snapshot = await getDocs(q);
    
    let documents = [];
    snapshot.forEach(docSnap => {
      const docData = docSnap.data();
      // Only picking fields as done originally
      documents.push({
        id: docData.id,
        filename: docData.filename,
        original_name: docData.original_name,
        summary: docData.summary,
        extracted_tasks: docData.extracted_tasks || [],
        uploaded_at: docData.uploaded_at
      });
    });
    
    documents.sort((a, b) => new Date(b.uploaded_at) - new Date(a.uploaded_at));

    res.json(documents);
  } catch (err) {
    console.error('Get documents error:', err);
    res.status(500).json({ error: 'Failed to retrieve documents.' });
  }
});

// Get single document
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const docRef = doc(db, 'documents', req.params.id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists() || docSnap.data().user_id !== req.user.id) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const documentData = docSnap.data();
    documentData.extracted_tasks = documentData.extracted_tasks || [];
    
    res.json(documentData);
  } catch (err) {
    console.error('Get document error:', err);
    res.status(500).json({ error: 'Failed to retrieve document.' });
  }
});

// Delete document
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const docRef = doc(db, 'documents', req.params.id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists() || docSnap.data().user_id !== req.user.id) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const documentData = docSnap.data();
    const filePath = path.join(uploadsDir, documentData.filename);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await deleteDoc(docRef);
    res.json({ message: 'Document deleted successfully.' });
  } catch (err) {
    console.error('Delete document error:', err);
    res.status(500).json({ error: 'Failed to delete document.' });
  }
});

module.exports = router;
