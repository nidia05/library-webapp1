export async function askLibrarianAgent(message) {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.REACT_APP_OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: 'You are a helpful librarian AI agent.' },
          { role: 'user', content: message }
        ],
        max_tokens: 256,
      }),
    });
    console.log('OpenAI response status:', response.status);
    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI error:', errorText);
      throw new Error('API error');
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content || "Sorry, I couldn't answer that.";
  } catch (err) {
    console.error('Fetch error:', err);
    throw err;
  }
}
