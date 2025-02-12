// This file provides the language model helper function.
// In real usage, you would use your LLM endpoint.
export async function getAIResponse(commentContext) {
  try {
    const response = await fetch('/api/ai_completion', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        prompt: `Expand on this comment:\n\n"${commentContext}"\n\nRespond with a detailed expansion of the idea.`,
        data: commentContext
      })
    });
    const data = await response.json();
    // Suppose the response is: { expanded: "..." }
    return data.expanded || commentContext;
  } catch (error) {
    console.error('LLM error:', error);
    return commentContext;
  }
}