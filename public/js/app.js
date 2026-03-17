/**
 * Smart Productivity Assistant — Frontend Application
 * Handles auth, tasks, documents, notes, chat, and dashboard interactions
 */

// ---- Config ---- 
const API_BASE = '';

// ---- Auth Helpers ----
function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getToken()}`
  };
}

async function apiFetch(url, options = {}) {
  options.headers = { ...authHeaders(), ...options.headers };
  const res = await fetch(API_BASE + url, options);
  if (res.status === 401 || res.status === 403) {
    handleLogout();
    throw new Error('Session expired');
  }
  return res;
}

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  if (!getToken()) {
    window.location.href = '/login.html';
    return;
  }

  initUserInfo();
  loadDashboard();

  // Hide loading overlay
  setTimeout(() => {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.style.display = 'none';
  }, 600);
});

function initUserInfo() {
  const user = getUser();
  if (user) {
    document.getElementById('userName').textContent = user.username;
    document.getElementById('userEmail').textContent = user.email;
    document.getElementById('userAvatar').textContent = user.username.charAt(0).toUpperCase();
  }
}

// ---- Logout ----
function handleLogout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login.html';
}

// ---- Navigation ----
let currentSection = 'dashboard';

function showSection(section) {
  currentSection = section;

  // Update nav items
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.section === section);
  });

  // Update sections
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const sectionEl = document.getElementById(`section-${section}`);
  if (sectionEl) sectionEl.classList.add('active');

  // Update page title
  const titles = {
    dashboard: 'Dashboard',
    tasks: 'Task Manager',
    documents: 'Documents',
    notes: 'Notes',
    knowledge: 'Knowledge Hub',
    chat: 'Chat Assistant'
  };
  document.getElementById('pageTitle').textContent = titles[section] || 'Dashboard';

  // Load data for the section
  if (section === 'tasks') loadTasks();
  if (section === 'documents') loadDocuments();
  if (section === 'notes') loadNotes();
  if (section === 'knowledge') loadKnowledge();

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ---- Dashboard ----
async function loadDashboard() {
  try {
    const [tasksRes, docsRes, notesRes] = await Promise.all([
      apiFetch('/api/tasks'),
      apiFetch('/api/documents'),
      apiFetch('/api/notes')
    ]);

    const tasks = await tasksRes.json();
    const docs = await docsRes.json();
    const notes = await notesRes.json();

    // Update stats
    const pendingTasks = tasks.filter(t => t.status !== 'completed');
    const deadlines = tasks.filter(t => t.due_date && t.status !== 'completed');

    document.getElementById('statTasks').textContent = pendingTasks.length;
    document.getElementById('statDocs').textContent = docs.length;
    document.getElementById('statNotes').textContent = notes.length;
    document.getElementById('statDeadlines').textContent = deadlines.length;

    // Update badges
    document.getElementById('taskBadge').textContent = pendingTasks.length;
    document.getElementById('docBadge').textContent = docs.length;
    document.getElementById('noteBadge').textContent = notes.length;

    // Today's tasks
    const today = new Date().toISOString().split('T')[0];
    const todayTasks = tasks.filter(t => t.due_date === today || (!t.due_date && t.status === 'pending'));
    renderTodayTasks(todayTasks.slice(0, 5));

    // Deadlines
    const upcomingDeadlines = tasks
      .filter(t => t.due_date && t.status !== 'completed')
      .sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
    renderDeadlines(upcomingDeadlines.slice(0, 5));

    // Recent docs
    renderRecentDocs(docs.slice(0, 3));

    // Recent notes
    renderRecentNotes(notes.slice(0, 3));
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

function renderTodayTasks(tasks) {
  const container = document.getElementById('todayTasks');
  const countEl = document.getElementById('todayCount');
  countEl.textContent = tasks.length;

  if (tasks.length === 0) {
    container.innerHTML = `
      <li class="empty-state">
        <div class="empty-icon">🎯</div>
        <h4>No tasks for today</h4>
        <p>Add tasks in the Task Manager</p>
      </li>`;
    return;
  }

  container.innerHTML = tasks.map(task => `
    <li class="task-item ${task.status === 'completed' ? 'completed' : ''}">
      <input type="checkbox" class="task-checkbox" ${task.status === 'completed' ? 'checked' : ''}
             onchange="toggleTask('${task.id}', this.checked)">
      <div class="task-info">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          ${task.due_date ? `<span class="task-due">📅 ${formatDate(task.due_date)}</span>` : ''}
          <span class="priority-badge priority-${task.priority}">${task.priority}</span>
        </div>
      </div>
    </li>
  `).join('');
}

function renderDeadlines(tasks) {
  const container = document.getElementById('deadlinesList');

  if (tasks.length === 0) {
    container.innerHTML = `
      <li class="empty-state">
        <div class="empty-icon">🎉</div>
        <h4>No upcoming deadlines</h4>
        <p>You're all caught up!</p>
      </li>`;
    return;
  }

  container.innerHTML = tasks.map(task => {
    const daysLeft = getDaysUntil(task.due_date);
    const urgency = daysLeft <= 1 ? 'color: #ef4444' : daysLeft <= 3 ? 'color: #f59e0b' : '';
    return `
      <li class="task-item">
        <div class="task-info">
          <div class="task-title">${escapeHtml(task.title)}</div>
          <div class="task-meta">
            <span class="task-due" style="${urgency}">📅 ${formatDate(task.due_date)} (${daysLeft <= 0 ? 'Overdue!' : daysLeft + 'd left'})</span>
            <span class="priority-badge priority-${task.priority}">${task.priority}</span>
          </div>
        </div>
      </li>`;
  }).join('');
}

function renderRecentDocs(docs) {
  const container = document.getElementById('recentDocs');

  if (docs.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📂</div>
        <h4>No documents yet</h4>
        <p>Upload your first document</p>
      </div>`;
    return;
  }

  container.innerHTML = docs.map(doc => `
    <div class="doc-card" style="margin-bottom: 12px;">
      <div class="doc-name">📄 ${escapeHtml(doc.original_name)}</div>
      <div class="doc-summary">${escapeHtml(doc.summary || 'No summary available')}</div>
      <div class="doc-meta">
        <span>${formatDate(doc.uploaded_at)}</span>
        <span>${doc.extracted_tasks?.length || 0} tasks extracted</span>
      </div>
    </div>
  `).join('');
}

function renderRecentNotes(notes) {
  const container = document.getElementById('recentNotes');

  if (notes.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✏️</div>
        <h4>No notes yet</h4>
        <p>Create your first note</p>
      </div>`;
    return;
  }

  container.innerHTML = notes.map(note => `
    <div class="note-card" style="margin-bottom: 12px;">
      <div class="note-title">📒 ${escapeHtml(note.title)}</div>
      <div class="note-content">${escapeHtml(note.content)}</div>
      ${note.summary ? `<div class="note-summary">${escapeHtml(note.summary)}</div>` : ''}
    </div>
  `).join('');
}

// ---- Tasks ----
async function loadTasks() {
  try {
    const status = document.getElementById('taskFilter')?.value || '';
    const priority = document.getElementById('priorityFilter')?.value || '';

    let url = '/api/tasks?sort=due_date';
    if (status) url += `&status=${status}`;
    if (priority) url += `&priority=${priority}`;

    const res = await apiFetch(url);
    const tasks = await res.json();
    renderTaskList(tasks);
  } catch (err) {
    console.error('Load tasks error:', err);
  }
}

function renderTaskList(tasks) {
  const container = document.getElementById('taskList');

  if (tasks.length === 0) {
    container.innerHTML = `
      <li class="empty-state">
        <div class="empty-icon">📋</div>
        <h4>No tasks found</h4>
        <p>Create a new task or adjust your filters</p>
      </li>`;
    return;
  }

  container.innerHTML = tasks.map(task => `
    <li class="task-item ${task.status === 'completed' ? 'completed' : ''}">
      <input type="checkbox" class="task-checkbox" ${task.status === 'completed' ? 'checked' : ''}
             onchange="toggleTask('${task.id}', this.checked)">
      <div class="task-info">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          ${task.due_date ? `<span class="task-due">📅 ${formatDate(task.due_date)}</span>` : '<span class="task-due">No due date</span>'}
          <span class="priority-badge priority-${task.priority}">${task.priority}</span>
          ${task.description ? `<span class="task-due" title="${escapeHtml(task.description)}">📝 ${escapeHtml(task.description.substring(0, 40))}${task.description.length > 40 ? '...' : ''}</span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-icon" onclick="editTask('${task.id}')" title="Edit">✏️</button>
        <button class="btn-icon" onclick="deleteTask('${task.id}')" title="Delete">🗑️</button>
      </div>
    </li>
  `).join('');
}

async function toggleTask(id, completed) {
  try {
    await apiFetch(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: completed ? 'completed' : 'pending' })
    });
    loadTasks();
    loadDashboard();
  } catch (err) {
    console.error('Toggle task error:', err);
  }
}

function openTaskModal(task = null) {
  document.getElementById('taskModalTitle').textContent = task ? 'Edit Task' : 'Add New Task';
  document.getElementById('editTaskId').value = task ? task.id : '';
  document.getElementById('taskTitle').value = task ? task.title : '';
  document.getElementById('taskDescription').value = task ? task.description : '';
  document.getElementById('taskDueDate').value = task ? (task.due_date || '') : '';
  document.getElementById('taskPriority').value = task ? task.priority : 'medium';
  document.getElementById('taskModal').classList.add('active');
}

function closeTaskModal() {
  document.getElementById('taskModal').classList.remove('active');
}

async function handleTaskSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('editTaskId').value;
  const data = {
    title: document.getElementById('taskTitle').value,
    description: document.getElementById('taskDescription').value,
    due_date: document.getElementById('taskDueDate').value || null,
    priority: document.getElementById('taskPriority').value
  };

  try {
    if (id) {
      await apiFetch(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    } else {
      await apiFetch('/api/tasks', { method: 'POST', body: JSON.stringify(data) });
    }
    closeTaskModal();
    loadTasks();
    loadDashboard();
  } catch (err) {
    console.error('Save task error:', err);
  }
}

async function editTask(id) {
  try {
    const res = await apiFetch('/api/tasks');
    const tasks = await res.json();
    const task = tasks.find(t => t.id === id);
    if (task) openTaskModal(task);
  } catch (err) {
    console.error('Edit task error:', err);
  }
}

async function deleteTask(id) {
  if (!confirm('Delete this task?')) return;
  try {
    await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
    loadTasks();
    loadDashboard();
  } catch (err) {
    console.error('Delete task error:', err);
  }
}

// ---- Documents ----
async function loadDocuments() {
  try {
    const res = await apiFetch('/api/documents');
    const docs = await res.json();
    renderDocGrid(docs);
  } catch (err) {
    console.error('Load documents error:', err);
  }
}

function renderDocGrid(docs) {
  const container = document.getElementById('docGrid');

  if (docs.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">📂</div>
        <h4>No documents uploaded</h4>
        <p>Upload a document to get AI summaries and task extraction</p>
      </div>`;
    return;
  }

  container.innerHTML = docs.map(doc => `
    <div class="doc-card">
      <div class="doc-icon">${getFileIcon(doc.original_name)}</div>
      <div class="doc-name">${escapeHtml(doc.original_name)}</div>
      <div class="doc-summary">${escapeHtml(doc.summary || 'Processing...')}</div>
      <div class="doc-meta">
        <span>📅 ${formatDate(doc.uploaded_at)}</span>
        <span>📋 ${doc.extracted_tasks?.length || 0} tasks</span>
      </div>
      <div style="margin-top: 12px; display: flex; gap: 8px;">
        <button class="btn btn-secondary btn-sm" onclick="viewDocDetails('${doc.id}')">View Details</button>
        <button class="btn btn-sm" style="background: rgba(239,68,68,0.1); color: #fca5a5; border: 1px solid rgba(239,68,68,0.2);" onclick="deleteDoc('${doc.id}')">Delete</button>
      </div>
    </div>
  `).join('');
}

// Drag and drop support
document.addEventListener('DOMContentLoaded', () => {
  const uploadArea = document.getElementById('uploadArea');
  if (uploadArea) {
    uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadArea.classList.add('dragover');
    });
    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('dragover');
    });
    uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      if (e.dataTransfer.files.length > 0) {
        uploadFile(e.dataTransfer.files[0]);
      }
    });
  }
});

function handleFileUpload(input) {
  if (input.files.length > 0) {
    uploadFile(input.files[0]);
  }
}

async function uploadFile(file) {
  const formData = new FormData();
  formData.append('document', file);

  const uploadArea = document.getElementById('uploadArea');
  const originalContent = uploadArea.innerHTML;
  uploadArea.innerHTML = '<div class="spinner"></div><p style="margin-top: 16px; color: var(--text-secondary);">Processing document with AI...</p>';

  try {
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${getToken()}` },
      body: formData
    });

    const data = await res.json();

    if (!res.ok) throw new Error(data.error);

    // Show success
    uploadArea.innerHTML = `
      <div class="upload-icon">✅</div>
      <h4>Document uploaded successfully!</h4>
      <p>${data.message}</p>
    `;

    setTimeout(() => {
      uploadArea.innerHTML = originalContent;
    }, 3000);

    loadDocuments();
    loadDashboard();
  } catch (err) {
    uploadArea.innerHTML = originalContent;
    alert('Upload failed: ' + err.message);
  }
}

async function viewDocDetails(id) {
  try {
    const res = await apiFetch(`/api/documents/${id}`);
    const doc = await res.json();

    const tasksHtml = doc.extracted_tasks?.length > 0
      ? doc.extracted_tasks.map(t => `<li>• ${escapeHtml(t.title)} <span class="priority-badge priority-${t.priority}">${t.priority}</span></li>`).join('')
      : '<li>No tasks extracted</li>';

    // Create a detail view overlay
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay active';
    overlay.innerHTML = `
      <div class="modal" style="max-width: 600px;">
        <h3>📄 ${escapeHtml(doc.original_name)}</h3>
        <div style="margin-bottom: 16px;">
          <label style="font-size: 12px; color: var(--text-muted); text-transform: uppercase; margin-bottom: 8px; display: block;">AI Summary</label>
          <div class="note-summary" style="margin-bottom: 0;">${escapeHtml(doc.summary)}</div>
        </div>
        <div style="margin-bottom: 16px;">
          <label style="font-size: 12px; color: var(--text-muted); text-transform: uppercase; margin-bottom: 8px; display: block;">Extracted Tasks</label>
          <ul style="list-style: none; padding: 0; font-size: 14px; color: var(--text-secondary);">${tasksHtml}</ul>
        </div>
        <div class="doc-meta">
          <span>Uploaded: ${formatDate(doc.uploaded_at)}</span>
        </div>
        <div class="modal-actions">
          <button class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Close</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  } catch (err) {
    console.error('View doc error:', err);
  }
}

async function deleteDoc(id) {
  if (!confirm('Delete this document?')) return;
  try {
    await apiFetch(`/api/documents/${id}`, { method: 'DELETE' });
    loadDocuments();
    loadDashboard();
  } catch (err) {
    console.error('Delete doc error:', err);
  }
}

// ---- Notes ----
async function loadNotes() {
  try {
    const res = await apiFetch('/api/notes');
    const notes = await res.json();
    renderNoteGrid(notes);
  } catch (err) {
    console.error('Load notes error:', err);
  }
}

function renderNoteGrid(notes) {
  const container = document.getElementById('noteGrid');

  if (notes.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">✏️</div>
        <h4>No notes yet</h4>
        <p>Create your first note and get AI summaries automatically</p>
      </div>`;
    return;
  }

  container.innerHTML = notes.map(note => `
    <div class="note-card">
      <div class="note-title">📒 ${escapeHtml(note.title)}</div>
      <div class="note-content">${escapeHtml(note.content)}</div>
      ${note.summary ? `<div class="note-summary">${escapeHtml(note.summary)}</div>` : ''}
      <div class="note-footer">
        <span>${formatDate(note.created_at)}</span>
        <div style="display: flex; gap: 8px;">
          <button class="btn-icon" onclick="editNote('${note.id}')" title="Edit">✏️</button>
          <button class="btn-icon" onclick="deleteNote('${note.id}')" title="Delete">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function openNoteModal(note = null) {
  document.getElementById('noteModalTitle').textContent = note ? 'Edit Note' : 'Create New Note';
  document.getElementById('editNoteId').value = note ? note.id : '';
  document.getElementById('noteTitle').value = note ? note.title : '';
  document.getElementById('noteContent').value = note ? note.content : '';
  document.getElementById('noteModal').classList.add('active');
}

function closeNoteModal() {
  document.getElementById('noteModal').classList.remove('active');
}

async function handleNoteSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('editNoteId').value;
  const data = {
    title: document.getElementById('noteTitle').value,
    content: document.getElementById('noteContent').value
  };

  try {
    if (id) {
      await apiFetch(`/api/notes/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    } else {
      await apiFetch('/api/notes', { method: 'POST', body: JSON.stringify(data) });
    }
    closeNoteModal();
    loadNotes();
    loadDashboard();
  } catch (err) {
    console.error('Save note error:', err);
  }
}

async function editNote(id) {
  try {
    const res = await apiFetch('/api/notes');
    const notes = await res.json();
    const note = notes.find(n => n.id === id);
    if (note) openNoteModal(note);
  } catch (err) {
    console.error('Edit note error:', err);
  }
}

async function deleteNote(id) {
  if (!confirm('Delete this note?')) return;
  try {
    await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
    loadNotes();
    loadDashboard();
  } catch (err) {
    console.error('Delete note error:', err);
  }
}

// ---- Knowledge Hub ----
async function loadKnowledge() {
  try {
    const [docsRes, notesRes] = await Promise.all([
      apiFetch('/api/documents'),
      apiFetch('/api/notes')
    ]);

    const docs = await docsRes.json();
    const notes = await notesRes.json();

    const items = [
      ...docs.map(d => ({
        type: 'document',
        icon: '📄',
        title: d.original_name,
        summary: d.summary,
        date: d.uploaded_at,
        source: 'Document Upload'
      })),
      ...notes.filter(n => n.summary).map(n => ({
        type: 'note',
        icon: '📒',
        title: n.title,
        summary: n.summary,
        date: n.created_at,
        source: 'Note'
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    window._knowledgeItems = items;
    renderKnowledge(items);
  } catch (err) {
    console.error('Load knowledge error:', err);
  }
}

function renderKnowledge(items) {
  const container = document.getElementById('knowledgeList');

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🧠</div>
        <h4>Your knowledge hub is empty</h4>
        <p>Upload documents and create notes to build your knowledge base</p>
      </div>`;
    return;
  }

  container.innerHTML = items.map(item => `
    <div class="knowledge-item">
      <h4>${item.icon} ${escapeHtml(item.title)}</h4>
      <p>${escapeHtml(item.summary)}</p>
      <div class="source">
        <span>📌 ${item.source}</span>
        <span style="margin-left: 12px;">📅 ${formatDate(item.date)}</span>
      </div>
    </div>
  `).join('');
}

function filterKnowledge(query) {
  const items = window._knowledgeItems || [];
  if (!query) {
    renderKnowledge(items);
    return;
  }
  const lower = query.toLowerCase();
  const filtered = items.filter(item =>
    item.title.toLowerCase().includes(lower) ||
    item.summary.toLowerCase().includes(lower)
  );
  renderKnowledge(filtered);
}

// ---- Chat ----
async function sendChat() {
  const input = document.getElementById('chatInput');
  const message = input.value.trim();
  if (!message) return;

  input.value = '';

  // Add user message
  addChatMessage('user', message);

  // Show typing indicator
  const typingId = addChatMessage('assistant', '<div class="spinner" style="width: 20px; height: 20px;"></div>');

  try {
    const res = await apiFetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message })
    });

    const data = await res.json();

    // Remove typing indicator and add response
    const typingEl = document.getElementById(typingId);
    if (typingEl) typingEl.remove();

    addChatMessage('assistant', formatChatResponse(data.message));
  } catch (err) {
    const typingEl = document.getElementById(typingId);
    if (typingEl) typingEl.remove();
    addChatMessage('assistant', 'Sorry, something went wrong. Please try again.');
  }
}

function addChatMessage(role, content) {
  const container = document.getElementById('chatMessages');
  const id = 'msg-' + Date.now();
  const avatarContent = role === 'assistant' ? '🤖' : '👤';

  const msgDiv = document.createElement('div');
  msgDiv.id = id;
  msgDiv.className = `chat-message ${role}`;
  msgDiv.innerHTML = `
    <div class="chat-avatar">${avatarContent}</div>
    <div class="chat-bubble">${content}</div>
  `;

  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;

  return id;
}

function formatChatResponse(text) {
  // Convert markdown-style formatting to HTML
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>')
    .replace(/•/g, '&bull;');
}

// ---- Global Search ----
function handleGlobalSearch(query) {
  if (!query) {
    showSection(currentSection);
    return;
  }
  // Could implement full search across tasks, docs, notes
  // For now, let's redirect to knowledge hub with the search
  showSection('knowledge');
  document.getElementById('knowledgeSearch').value = query;
  filterKnowledge(query);
}

// ---- Utility Functions ----
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7) return `${diff} days ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
  } catch {
    return dateStr;
  }
}

function getDaysUntil(dateStr) {
  const target = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const icons = {
    txt: '📝',
    md: '📋',
    csv: '📊',
    json: '📦',
    pdf: '📕',
    doc: '📘',
    docx: '📘'
  };
  return icons[ext] || '📄';
}
