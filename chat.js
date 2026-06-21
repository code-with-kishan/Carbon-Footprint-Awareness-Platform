/**
 * EcoTrace – AI Chat Module
 * Integrates with Anthropic Claude for personalised carbon coaching.
 */

const Chat = (() => {
  const CONVERSATION_HISTORY = [];
  let isLoading = false;

  /**
   * Build a rich system prompt personalised with user data
   */
  function buildSystemPrompt() {
    const state = Storage.getState();
    const pledges = Storage.getPledges();
    const pledgedActionNames = ACTIONS.filter(a => pledges.includes(a.id)).map(a => a.title);

    return `You are EcoTrace's AI carbon coach — a knowledgeable, encouraging, and practical sustainability advisor. Your goal is to help people understand and reduce their carbon footprint through personalised, evidence-based guidance.

## User's Current Data
- Today's emissions: ${state.todayKg.toFixed(2)} kg CO₂e
- This week's total: ${state.weeklyKg.toFixed(1)} kg CO₂e
- Eco score: ${state.ecoScore ?? 'not yet calculated'}/100
- Tracking streak: ${state.streak} day(s)
- Total activities logged: ${state.totalLogs}
- Pledged actions: ${pledgedActionNames.length > 0 ? pledgedActionNames.join(', ') : 'none yet'}
- Today's breakdown by category: ${JSON.stringify(state.breakdown)}

## Reference Points
- Global average: ~14 kg CO₂e/day (5.1 tonnes/year)
- Paris Agreement target: ~6.8 kg CO₂e/day (2.5 tonnes/year)
- Typical high-income country: ~20-30 kg/day

## Your Personality & Approach
- Encouraging without being preachy; focus on progress, not perfection
- Data-driven: cite numbers and percentages when relevant
- Practical: suggest specific, achievable actions matched to what the user has logged
- Honest about the scale of the challenge while remaining optimistic
- Personalise advice based on the user's actual logged data above

## Response Format
- Keep responses concise and conversational (2-4 short paragraphs max)
- Use bullet points only for lists of 3+ items
- Highlight specific savings in kg CO₂ when suggesting changes
- End with a clear, single next step the user can take immediately

## Topics You Can Help With
- Interpreting their specific footprint data
- Personalised reduction strategies based on their biggest emission sources
- Explaining climate science and carbon concepts
- Building a realistic 30/60/90-day reduction plan
- Comparing options (e.g., "is a plant-based meal better than taking the bus?")
- Celebrating wins and maintaining motivation

Be warm, specific, and always grounded in their actual data.`;
  }

  /**
   * Send a message to the AI and stream the response
   */
  async function sendMessage(userMessage) {
    if (isLoading || !userMessage.trim()) return;
    isLoading = true;

    // Add user message to history and UI
    CONVERSATION_HISTORY.push({ role: 'user', content: userMessage });
    UI.addChatMessage('user', escapeHtml(userMessage));

    // Show typing indicator
    const typingEl = UI.showTypingIndicator();
    const sendBtn = document.getElementById('chat-send');
    if (sendBtn) sendBtn.disabled = true;

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 1000,
          system: buildSystemPrompt(),
          messages: CONVERSATION_HISTORY,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      const assistantText = data.content?.find(b => b.type === 'text')?.text || 'I had trouble generating a response. Please try again.';

      CONVERSATION_HISTORY.push({ role: 'assistant', content: assistantText });

      UI.removeTypingIndicator();
      UI.addChatMessage('assistant', markdownToHtml(assistantText));

    } catch (err) {
      console.error('Chat error:', err);
      UI.removeTypingIndicator();
      UI.addChatMessage('assistant', `
        <p>I'm having trouble connecting right now. Here's what I can tell you based on your data:</p>
        ${generateOfflineFallback()}
      `);
    } finally {
      isLoading = false;
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  /**
   * Offline fallback response when API is unavailable
   */
  function generateOfflineFallback() {
    const state = Storage.getState();

    if (state.totalLogs === 0) {
      return `<p>Start by logging a few activities — your commute, meals, or energy use — and I'll give you personalised advice based on where your emissions actually come from.</p>`;
    }

    const topCategory = state.breakdown[0];
    if (!topCategory) return '<p>Keep logging activities and I\'ll help you identify your biggest opportunities.</p>';

    const tips = {
      transport: 'Your biggest emission source is transport. Consider combining trips, carpooling, or trying public transport for your next commute.',
      food: 'Food is your largest category today. Swapping one beef meal for chicken saves ~5 kg CO₂ — about half the global daily average.',
      energy: 'Home energy is your top emission source. Lowering your thermostat by 1°C can cut heating bills (and emissions) by up to 10%.',
      shopping: 'Shopping has the biggest footprint today. Extending the life of your current items is the single most effective action.',
      waste: 'Waste is leading today. Composting food scraps instead of sending them to landfill reduces methane emissions significantly.',
    };

    return `<p>${tips[topCategory.category] || 'Your biggest category today is ' + topCategory.label + '. Small, consistent changes here will have the most impact.'}</p>`;
  }

  /**
   * Convert basic markdown to safe HTML
   */
  function markdownToHtml(text) {
    let html = escapeHtml(text);
    // Bold
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Italic
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Unordered list items
    const lines = html.split('\n');
    let inList = false;
    const processed = lines.map(line => {
      if (line.match(/^[-•]\s+/)) {
        const item = `<li>${line.replace(/^[-•]\s+/, '')}</li>`;
        if (!inList) { inList = true; return '<ul>' + item; }
        return item;
      }
      if (inList) { inList = false; return '</ul>' + (line ? `<p>${line}</p>` : ''); }
      return line ? `<p>${line}</p>` : '';
    });
    if (inList) processed.push('</ul>');
    return processed.filter(Boolean).join('');
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function clearHistory() {
    CONVERSATION_HISTORY.length = 0;
  }

  return { sendMessage, clearHistory };
})();
