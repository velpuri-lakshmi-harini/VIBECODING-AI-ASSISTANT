/**
 * AI Utility Functions
 * Provides text summarization, task extraction, and chat responses
 * Uses extractive summarization (no external API needed)
 */

/**
 * Summarize text by extracting the most important sentences
 */
function summarizeText(text) {
  if (!text || text.trim().length === 0) {
    return 'No content to summarize.';
  }

  // Clean and split into sentences
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g) || [cleaned];

  if (sentences.length <= 3) {
    return cleaned;
  }

  // Score sentences based on importance signals
  const wordFreq = {};
  const words = cleaned.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
  
  // Common stop words to ignore
  const stopWords = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her',
    'was', 'one', 'our', 'out', 'has', 'have', 'had', 'this', 'that', 'with',
    'they', 'been', 'from', 'will', 'would', 'could', 'should', 'into',
    'more', 'some', 'than', 'them', 'very', 'just', 'about', 'also',
    'which', 'their', 'what', 'when', 'make', 'like', 'each', 'does'
  ]);

  words.forEach(word => {
    if (!stopWords.has(word)) {
      wordFreq[word] = (wordFreq[word] || 0) + 1;
    }
  });

  // Score each sentence
  const scored = sentences.map((sentence, index) => {
    const sentenceWords = sentence.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
    let score = 0;

    sentenceWords.forEach(word => {
      score += wordFreq[word] || 0;
    });

    // Normalize by sentence length
    score = sentenceWords.length > 0 ? score / sentenceWords.length : 0;

    // Boost first and last sentences (often more important)
    if (index === 0) score *= 1.5;
    if (index === sentences.length - 1) score *= 1.2;

    // Boost sentences with key phrases
    const keyPhrases = ['important', 'key', 'summary', 'conclusion', 'result',
      'therefore', 'main', 'primary', 'essential', 'critical', 'deadline',
      'task', 'complete', 'submit', 'due', 'required', 'must', 'need'];
    keyPhrases.forEach(phrase => {
      if (sentence.toLowerCase().includes(phrase)) score *= 1.3;
    });

    return { sentence: sentence.trim(), score, index };
  });

  // Take top sentences (up to 4, or 30% of total)
  const numSentences = Math.min(4, Math.max(2, Math.ceil(sentences.length * 0.3)));
  const topSentences = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, numSentences)
    .sort((a, b) => a.index - b.index)
    .map(s => s.sentence);

  return topSentences.join(' ');
}

/**
 * Extract potential tasks from text
 */
function extractTasks(text) {
  if (!text || text.trim().length === 0) {
    return [];
  }

  const tasks = [];
  const lines = text.split(/\n/);

  // Patterns that indicate tasks
  const taskPatterns = [
    /(?:TODO|TASK|ACTION|DEADLINE):\s*(.+)/i,
    /(?:need to|must|should|have to|required to)\s+(.+?)(?:\.|$)/i,
    /(?:complete|finish|submit|prepare|review|create|write|send|schedule|organize)\s+(.+?)(?:\.|$)/i,
    /(?:due|deadline|by)\s+(.+?)(?:\.|$)/i,
    /^\s*[-*•]\s+(.+)/,
    /^\s*\d+[.)]\s+(.+)/,
  ];

  lines.forEach(line => {
    const trimmed = line.trim();
    if (trimmed.length < 5 || trimmed.length > 200) return;

    for (const pattern of taskPatterns) {
      const match = trimmed.match(pattern);
      if (match) {
        const taskText = (match[1] || match[0]).trim();
        if (taskText.length >= 5 && taskText.length <= 200) {
          // Try to extract a due date
          const dateMatch = taskText.match(
            /(?:by|due|before|until)\s+(\w+\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)/i
          );

          tasks.push({
            title: taskText.replace(/[.!?]+$/, '').trim(),
            due_date: dateMatch ? dateMatch[1] : null,
            priority: determinePriority(taskText)
          });
        }
        break;
      }
    }
  });

  // Deduplicate
  const unique = [];
  const seen = new Set();
  tasks.forEach(task => {
    const key = task.title.toLowerCase().substring(0, 50);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(task);
    }
  });

  return unique.slice(0, 20); // Max 20 tasks
}

function determinePriority(text) {
  const highWords = ['urgent', 'asap', 'immediately', 'critical', 'important', 'deadline'];
  const lowWords = ['optional', 'later', 'whenever', 'maybe', 'consider'];

  const lower = text.toLowerCase();
  if (highWords.some(w => lower.includes(w))) return 'high';
  if (lowWords.some(w => lower.includes(w))) return 'low';
  return 'medium';
}

/**
 * Generate chat assistant response
 */
function chatResponse(message, context = {}) {
  const lower = message.toLowerCase().trim();
  const { taskCount = 0, docCount = 0, noteCount = 0, upcomingTasks = [] } = context;

  // Greeting
  if (/^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening))/.test(lower)) {
    const greetings = [
      `Hello! 👋 I'm your productivity assistant. You have ${taskCount} tasks, ${docCount} documents, and ${noteCount} notes. How can I help you today?`,
      `Hey there! 🚀 Ready to be productive? You currently have ${taskCount} tasks to manage. What would you like to work on?`,
      `Hi! 😊 Welcome back! Let me know if you need help with tasks, documents, or notes.`
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }

  // Task-related queries
  if (/task|todo|to-do|to do/.test(lower)) {
    if (/how many|count|total/.test(lower)) {
      return `📋 You currently have **${taskCount} tasks** in your task manager. Would you like to view them or add a new one?`;
    }
    if (/add|create|new/.test(lower)) {
      return `✅ To add a new task, go to the **Task Manager** section in your dashboard. You can set a title, description, due date, and priority level!`;
    }
    if (/upcoming|due|deadline/.test(lower)) {
      if (upcomingTasks.length === 0) {
        return `🎉 Great news! You don't have any upcoming deadlines. Time to plan ahead!`;
      }
      const taskList = upcomingTasks.slice(0, 5).map(t => `• **${t.title}** — due ${t.due_date}`).join('\n');
      return `📅 Here are your upcoming tasks:\n${taskList}`;
    }
    return `📋 I can help with tasks! Try asking me:\n• "How many tasks do I have?"\n• "What are my upcoming deadlines?"\n• "How to add a new task?"`;
  }

  // Document-related
  if (/document|doc|file|upload|pdf/.test(lower)) {
    if (/upload|add|new/.test(lower)) {
      return `📄 To upload a document, go to the **Documents** section and use the upload area. I'll automatically generate a summary and extract any tasks from it!`;
    }
    if (/summary|summarize/.test(lower)) {
      return `📝 I automatically summarize every document you upload! Just head to the **Documents** section to see summaries of your ${docCount} uploaded documents.`;
    }
    return `📄 You have **${docCount} documents** uploaded. I can summarize them and extract tasks automatically. Would you like to upload a new one?`;
  }

  // Notes-related
  if (/note/.test(lower)) {
    return `📒 You have **${noteCount} notes**. I automatically generate summaries for each note. Head to the **Notes** section to create or view notes!`;
  }

  // Productivity tips
  if (/tip|advice|productive|productivity|help me focus/.test(lower)) {
    const tips = [
      `💡 **Productivity Tip**: Try the Pomodoro Technique — work for 25 minutes, then take a 5-minute break. After 4 cycles, take a longer break!`,
      `💡 **Productivity Tip**: Start your day by identifying your top 3 most important tasks. Focus on completing those first!`,
      `💡 **Productivity Tip**: Break large tasks into smaller, actionable subtasks. It makes them less overwhelming and easier to track!`,
      `💡 **Productivity Tip**: Use the 2-minute rule — if a task takes less than 2 minutes, do it right now instead of adding it to your list!`,
      `💡 **Productivity Tip**: Review your task list at the end of each day and plan tomorrow's priorities. You'll sleep better and start faster!`
    ];
    return tips[Math.floor(Math.random() * tips.length)];
  }

  // Summary / overview
  if (/summary|overview|status|dashboard/.test(lower)) {
    return `📊 **Your Productivity Overview**:\n• 📋 **${taskCount}** tasks\n• 📄 **${docCount}** documents\n• 📒 **${noteCount}** notes\n\nKeep up the great work! 💪`;
  }

  // Fallback
  const fallbacks = [
    `🤔 I can help you with:\n• **Tasks** — manage, view, and track your tasks\n• **Documents** — upload and get AI summaries\n• **Notes** — create notes with auto-summaries\n• **Tips** — get productivity advice\n\nWhat would you like to do?`,
    `I'm your AI productivity assistant! Ask me about your tasks, documents, notes, or request productivity tips. 🚀`,
    `Not sure what you mean, but I'm here to help! Try asking about your tasks, documents, or notes. You can also ask for productivity tips! 😊`
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

module.exports = { summarizeText, extractTasks, chatResponse };
