import { getAIResponse } from './llm.js'; // language model helper

// Simulated database methods using the Websim API collections
async function storeComment(record) {
  // Use the collection 'comment' to store the record.
  // In production, replace with the actual room.collection('comment').create(...)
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

// Instead of a UI form, we fetch comments from metadata.
// Assume that window.metadataComments is available containing an array of comment texts.
async function loadMetadataComments() {
  // In a production scenario, this metadata might be provided via window.websim or similar.
  const metadataComments = window.metadataComments || [];
  const commentsContainer = document.getElementById('comments-container');
  
  // For each comment in the metadata, process if not already stored.
  // For demonstration, assume each metadata entry is just a string.
  for (const commentText of metadataComments) {
    // Retrieve the author from websim metadata (or fallback to 'anonymous')
    const author = window.websim && window.websim.getCreatedBy 
      ? (await window.websim.getCreatedBy()).username
      : 'anonymous';
    const record = await processComment(commentText, author);
    const commentEl = renderComment(record);
    commentsContainer.appendChild(commentEl);
    
    // Small delay for smooth rendering
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

// Pagination code for live comment updates (if needed)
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
        
        // Small delay for smooth appearance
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

// Inject the bouncing arrow in the top right corner
function injectBouncingArrow() {
  const arrow = document.createElement('img');
  arrow.id = 'bouncing-arrow';
  arrow.src = '/blue_up_arrow.png';
  arrow.alt = 'Up Arrow';
  document.body.appendChild(arrow);
}

async function getCurrentProject() {
  const project = await window.websim.getCurrentProject();
  return project.id;
}

async function init() {
  try {
    const projectId = await getCurrentProject();
    const avatarSpace = document.getElementById('avatar-space');
    
    // Initialize audio (if these elements are present in the DOM)
    if (document.getElementById('background-music')) {
      setupAudio();
    }
    
    // Load metadata comments and process via LLM
    await loadMetadataComments();
    
    // Initial load of commenters via comments pagination
    await loadInitialCommenters(projectId, avatarSpace);
      
    // Poll for new comments every 3 seconds
    setInterval(() => {
      updateCommenters(projectId, avatarSpace);
    }, 3000);
    
    // Inject the bouncing arrow
    injectBouncingArrow();
    
  } catch (error) {
    console.error('Error:', error);
  }
}

init();

// Add resize listener to handle switching modes (for thumbnail view)
window.addEventListener('resize', () => {
  const isThumbnail = window.innerWidth === window.innerHeight;
  const wasAlreadyThumbnail = document.body.classList.contains('thumbnail-mode');
  
  if (isThumbnail && !wasAlreadyThumbnail) {
    document.body.classList.add('thumbnail-mode');
    const avatarSpace = document.getElementById('avatar-space');
    avatarSpace.innerHTML = '';
    const containerWidth = window.innerWidth;
    const containerHeight = window.innerHeight;
    const thumbnailUsers = [
      'maxbittker', 'rob', 'kat', 'sean', 
      'astoundingbutterfly24227262', 'OneshotFan123', 'cidy'
    ];
    thumbnailUsers.forEach((username, index) => {
      const avatarLink = createAvatarElement(username, index);
      const size = Math.random() * (320 - 120) + 120;
      const avatarImg = avatarLink.querySelector('img');
      avatarImg.style.position = 'absolute';
      avatarImg.style.left = `${Math.random() * (containerWidth - size)}px`;
      avatarImg.style.top = `${Math.random() * (containerHeight - size)}px`;
      avatarImg.style.width = `${size}px`;
      avatarImg.style.height = `${size}px`;
      avatarSpace.appendChild(avatarLink);
    });
  } else if (!isThumbnail && wasAlreadyThumbnail) {
    document.body.classList.remove('thumbnail-mode');
    init();
  }
});