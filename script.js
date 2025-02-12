import { getAIResponse } from './llm.js'; // language model helper

// Simulated database method using the Websim API collections
async function storeComment(record, projectId) {
  // Using persistent storage (via Websim API collections) to store the comment record.
  const response = await fetch(`/api/v1/projects/${projectId}/comments`, {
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

async function processComment(commentText, author, projectId) {
  // Send comment to LLM to get expanded idea and store the persistent record.
  const llmResponse = await getAIResponse(commentText);
  const record = {
    author: author,
    original: commentText,
    expanded: llmResponse
  };
  // Persist the comment record into our database
  await storeComment(record, projectId);
  return record;
}

// Load metadata comments, process each through the LLM and render/store persistently.
async function loadMetadataComments(projectId) {
  // In production, metadata might come from window.websim or similar.
  const metadataComments = window.metadataComments || [];
  const commentsContainer = document.getElementById('comments-container');
  
  // Fetch existing comments from the database for the current project.
  const response = await fetch(`/api/v1/projects/${projectId}/comments?first=100`);
  const page = await response.json();
  const existingOriginals = new Set();
  if (page.comments && page.comments.data) {
    for (const { comment } of page.comments.data) {
      if (comment.original) {
        existingOriginals.add(comment.original);
      }
    }
  }
  
  // Process each metadata comment if not already stored.
  for (const commentText of metadataComments) {
    if (existingOriginals.has(commentText)) {
      continue;
    }
    // Retrieve the author (fallback: 'anonymous')
    const author = window.websim && window.websim.getCreatedBy 
      ? (await window.websim.getCreatedBy()).username
      : 'anonymous';
    const record = await processComment(commentText, author, projectId);
    existingOriginals.add(commentText);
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
  
  // Apply negative animation delay based on index for varied animation start times.
  avatar.style.animationDelay = `${index * -0.3}s`;
  
  const link = document.createElement('a');
  link.href = `https://websim.ai/@${username}`;
  link.appendChild(avatar);
  
  return link;
}

async function loadInitialCommenters(projectId, avatarSpace) {
  // Track unique commenters already added
  const addedUsernames = new Set();
  let currentIndex = 0;
  
  for await (const comments of commentPaginator(projectId)) {
    // Sort comments by creation date (oldest first)
    const sortedComments = comments.sort((a, b) => 
      new Date(a.comment.created_at) - new Date(b.comment.created_at)
    );
    
    // Append new unique commenters to the avatar space.
    for (const { comment } of sortedComments) {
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
  
  // Get current usernames displayed in the avatar space.
  const currentUsernames = new Set(
    Array.from(avatarSpace.children).map(link => link.querySelector('img').alt)
  );
  
  const currentIndex = currentUsernames.size;
  for (const { comment } of comments.data) {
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

  // Click anywhere to trigger audio play if not started.
  document.addEventListener('click', () => {
    if (!isPlaying) {
      music.play();
      isPlaying = true;
      startButton.textContent = 'Playing...';
      startButton.disabled = true;
    }
  });

  music.addEventListener('canplaythrough', () => {
    startButton.disabled = false;
  });
}

// Inject bouncing arrow near the right side with new file name.
function injectBouncingArrow() {
  const arrow = document.createElement('img');
  arrow.id = 'bouncing-arrow';
  // Updated file name below:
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
    
    if (document.getElementById('background-music')) {
      setupAudio();
    }
    
    // Process metadata comments: For each comment without a database entry,
    // send the comment text to the LLM, receive an expanded comment,
    // store it into the database, and render it on the page.
    await loadMetadataComments(projectId);
    
    // Load initial commenters from the live comments pagination
    await loadInitialCommenters(projectId, avatarSpace);
      
    // Poll for new comments every 3 seconds for live update of avatars
    setInterval(() => {
      updateCommenters(projectId, avatarSpace);
    }, 3000);
    
    // Inject the bouncing arrow element
    injectBouncingArrow();
    
  } catch (error) {
    console.error('Error:', error);
  }
}

init();

// Resize listener to switch to a thumbnail view with improved layout.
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
      // Increase size 2x, and randomize left/right positions.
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