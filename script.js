import { getAIResponse } from './llm.js'; // language model helper

// Simulated database methods using the Websim API collections
async function storeComment(record) {
  // Use the collection 'comment' to store the record.
  // This is a simulation; in production replace with the actual room.collection('comment').create(...)
  const response = await fetch('/api/v1/projects/placeholder/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record)
  });
  return response.json();
}

function createProfileIcon(username) {
  const img = document.createElement('img');
  img.className = 'profile-icon';
  img.src = `https://images.websim.ai/avatar/${username}`;
  img.alt = username;
  return img;
}

function renderComment(commentRecord) {
  // commentRecord: {author: string, original: string, expanded: string}
  const commentEl = document.createElement('div');
  commentEl.className = 'comment';
  
  const profileIcon = createProfileIcon(commentRecord.author);
  commentEl.appendChild(profileIcon);
  
  const bodyDiv = document.createElement('div');
  bodyDiv.className = 'comment-body';
  
  const originalDiv = document.createElement('div');
  originalDiv.className = 'original';
  originalDiv.textContent = commentRecord.original;
  
  const expandedDiv = document.createElement('div');
  expandedDiv.className = 'llm-expanded';
  expandedDiv.textContent = commentRecord.expanded;
  
  bodyDiv.appendChild(originalDiv);
  bodyDiv.appendChild(expandedDiv);
  
  commentEl.appendChild(bodyDiv);
  
  return commentEl;
}

async function processComment(commentText, author) {
  // Call LLM to expand the comment using the comment text as context.
  // The LLM should respond with the expanded version.
  const llmResponse = await getAIResponse(commentText);
  const record = {
    author: author,
    original: commentText,
    expanded: llmResponse
  };
  // Store comment in the database
  await storeComment(record);
  return record;
}

async function handleSubmitComment() {
  const commentInput = document.getElementById('comment-input');
  const commentText = commentInput.value.trim();
  if (!commentText) return;
  
  // For this example, we'll use a dummy username.
  const author = window.websim && window.websim.getCreatedBy 
    ? (await window.websim.getCreatedBy()).username 
    : 'anonymous';
  
  // Indicate processing (could disable UI here)
  const record = await processComment(commentText, author);
  
  // Render comment on page
  const commentsContainer = document.getElementById('comments-container');
  const commentEl = renderComment(record);
  commentsContainer.appendChild(commentEl);
  
  commentInput.value = '';
  commentInput.focus();
}

// Setup event listeners on DOM load
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('submit-comment').addEventListener('click', handleSubmitComment);
});

async function getCurrentProject() {
  const project = await window.websim.getCurrentProject();
  return project.id;
}

async function fetchCommentPage(projectId, cursor = null) {
  const params = new URLSearchParams();
  if (cursor) params.set('after', cursor);
  params.set('first', '100');
  
  const response = await fetch(`/api/v1/projects/${projectId}/comments?${params}`);
  const data = await response.json();
  return data.comments;
}

async function* commentPaginator(projectId) {
  let hasNextPage = true;
  let cursor = null;
  
  while (hasNextPage) {
    const page = await fetchCommentPage(projectId, cursor);
    yield page.data;
    
    hasNextPage = page.meta.has_next_page;
    cursor = page.meta.end_cursor;
  }
}

function createAvatarElement(username, index) {
  const avatar = document.createElement('img');
  avatar.className = 'floating-avatar';
  avatar.src = `https://images.websim.ai/avatar/${username}`;
  avatar.alt = username;
  avatar.title = `@${username}`;
  
  // Use negative animation delay based on index
  avatar.style.animationDelay = `${index * -0.3}s`;
  
  const link = document.createElement('a');
  link.href = `https://websim.ai/@${username}`;
  link.appendChild(avatar);
  
  return link;
}

async function loadInitialCommenters(projectId, avatarSpace) {
  // Track unique commenters we've already added
  const addedUsernames = new Set();
  let currentIndex = 0;
  
  for await (const comments of commentPaginator(projectId)) {
    // Sort comments by creation date (oldest first)
    const sortedComments = comments.sort((a, b) => 
      new Date(a.comment.created_at) - new Date(b.comment.created_at)
    );
    
    // Add new unique commenters
    for (const {comment} of sortedComments) {
      if (comment.author && comment.author.username && !addedUsernames.has(comment.author.username)) {
        addedUsernames.add(comment.author.username);
        const avatarLink = createAvatarElement(comment.author.username, currentIndex++);
        avatarSpace.appendChild(avatarLink);
        
        // Small delay to make the appearance smoother
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }
}

async function updateCommenters(projectId, avatarSpace) {
  const comments = await fetchCommentPage(projectId);
  
  // Get current usernames displayed
  const currentUsernames = new Set(
    Array.from(avatarSpace.children).map(link => 
      link.querySelector('img').alt
    )
  );
  
  // Add only new commenters
  const currentIndex = currentUsernames.size;
  for (const {comment} of comments.data) {
    if (comment.author && comment.author.username && !currentUsernames.has(comment.author.username)) {
      currentUsernames.add(comment.author.username);
      const avatarLink = createAvatarElement(comment.author.username, currentIndex + currentUsernames.size);
      avatarSpace.appendChild(avatarLink);
    }
  }
}

function setupAudio() {
  const music = document.getElementById('background-music');
  const muteButton = document.getElementById('mute-button');
  const startButton = document.getElementById('start-button');
  let isPlaying = false;

  startButton.addEventListener('click', () => {
    if (!isPlaying) {
      music.play();
      isPlaying = true;
      startButton.textContent = 'Playing...';
      startButton.disabled = true;
    }
  });

  muteButton.addEventListener('click', () => {
    if (music.muted) {
      music.muted = false;
      muteButton.textContent = '';
    } else {
      music.muted = true;
      muteButton.textContent = '';
    }
  });

  // Click anywhere to play
  document.addEventListener('click', () => {
    if (!isPlaying) {
      music.play();
      isPlaying = true;
      startButton.textContent = 'Playing...';
      startButton.disabled = true;
    }
  });

  // Handle audio loaded
  music.addEventListener('canplaythrough', () => {
    startButton.disabled = false;
  });
}

function getRandomPosition(containerWidth, itemSize) {
  return Math.random() * (containerWidth - itemSize);
}

function getRandomSize() {
  // Double the size range from 60-160
  return Math.random() * (160 - 60) + 60;
}

function setupThumbnailMode() {
  const thumbnailUsers = [
    'maxbittker', 'rob', 'kat', 'sean', 
    'astoundingbutterfly24227262', 'OneshotFan123', 'cidy'
  ];
  
  document.body.classList.add('thumbnail-mode');
  const avatarSpace = document.getElementById('avatar-space');
  avatarSpace.innerHTML = '';

  const containerWidth = window.innerWidth;
  const containerHeight = window.innerHeight;

  thumbnailUsers.forEach((username, index) => {
    const avatarLink = createAvatarElement(username, index);
    const size = getRandomSize();
    
    // Position randomly with absolute positioning
    const avatarImg = avatarLink.querySelector('img');
    avatarImg.style.position = 'absolute';
    
    // Random horizontal position
    avatarImg.style.left = `${getRandomPosition(containerWidth, size)}px`;
    
    // Random vertical position
    avatarImg.style.top = `${getRandomPosition(containerHeight, size)}px`;
    
    // Random size
    avatarImg.style.width = `${size}px`;
    avatarImg.style.height = `${size}px`;
    
    avatarSpace.appendChild(avatarLink);
  });
}

async function init() {
  try {
    const isThumbnail = window.innerWidth === window.innerHeight;
    
    if (isThumbnail) {
      setupThumbnailMode();
    } else {
      const projectId = await getCurrentProject();
      const avatarSpace = document.getElementById('avatar-space');
      
      // Initialize audio
      setupAudio();
      
      // Initial load - paginate through all results
      await loadInitialCommenters(projectId, avatarSpace);
      
      // Poll for new comments every 3 seconds
      setInterval(() => {
        updateCommenters(projectId, avatarSpace);
      }, 3000);
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

// LLM helper function calling the language model API
// This function will send the comment to the LLM and return the expanded commentary
// Update this with your actual endpoint or logic if needed.
export async function getAIResponse(commentContext) {
  try {
    const response = await fetch('/api/ai_completion', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ 
        prompt: `Expand on this comment:\n\n"${commentContext}"\n\nProvide an expanded version of the idea.`,
        data: commentContext
      })
    });
    const data = await response.json();
    // Expecting data to have a field "expanded"
    return data.expanded || commentContext;
  } catch (error) {
    console.error('Error fetching AI response:', error);
    return commentContext;
  }
}

init();

// Add resize listener to handle switching modes
window.addEventListener('resize', () => {
  const isThumbnail = window.innerWidth === window.innerHeight;
  const wasAlreadyThumbnail = document.body.classList.contains('thumbnail-mode');
  
  if (isThumbnail && !wasAlreadyThumbnail) {
    setupThumbnailMode();
  } else if (!isThumbnail && wasAlreadyThumbnail) {
    document.body.classList.remove('thumbnail-mode');
    init();
  }
});