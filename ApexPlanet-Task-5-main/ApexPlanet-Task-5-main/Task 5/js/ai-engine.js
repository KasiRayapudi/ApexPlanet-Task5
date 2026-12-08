/**
 * AI Consulting Chatbot and Resume Bullet point optimizer.
 * Supports a local rule-based fallback and actual Gemini API integration.
 */

const AIEngine = {
  // Local Google X-Y-Z formula bullet-point rewriting dictionary
  xyzTemplates: [
    {
      keywords: [/style|css|web page|front-end|frontend|ui|user interface/i],
      weak: "responsible for building and styling web pages.",
      suggested: "Redesigned 12+ user interface layouts using Tailwind CSS and HTML5 (Z), resulting in a 24% increase in mobile click-through rate (Y) and resolving critical cross-browser display issues (X)."
    },
    {
      keywords: [/database|sql|query|queries|backend|back-end/i],
      weak: "wrote database queries and managed tables.",
      suggested: "Optimized complex SQL queries and structured database index mappings (Z), reducing database query response times by 35% (Y) and allowing seamless load capacity handling during peak user traffic (X)."
    },
    {
      keywords: [/bug|fix|debug|test|error/i],
      weak: "helped fix bugs in the website.",
      suggested: "Implemented automated end-to-end integration testing using Jest and Cypress (Z), decreasing post-release bug reports by 40% (Y) and streamlining developer release cycles (X)."
    },
    {
      keywords: [/api|backend|node|express|python|django|flask/i],
      weak: "built backend APIs for the system.",
      suggested: "Architected RESTful microservice APIs utilizing Node.js and Express (Z), boosting data transmission efficiency by 30% (Y) and successfully integrating third-party payment gateways (X)."
    },
    {
      keywords: [/marketing|social|seo|traffic/i],
      weak: "posted on social media and did SEO marketing.",
      suggested: "Executed search engine optimization (SEO) techniques and digital campaign strategies (Z), growing monthly organic traffic by 55% (Y) and converting 1,200+ leads (X)."
    },
    {
      keywords: [/manage|lead|project|team/i],
      weak: "managed a project team of developers.",
      suggested: "Spearheaded a team of 6 software engineers using Agile/Scrum methodologies (Z), delivering 3 major software releases 2 weeks ahead of schedule (Y) and reducing product delivery friction by 18% (X)."
    }
  ],

  // Local fallback response generator for the chatbot
  generateLocalResponse(userMessage, resumeText, jdText) {
    const msg = userMessage.toLowerCase();
    
    if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey')) {
      return "Hello! I am your AI Resume Consultant. Paste a bullet point you want optimized, ask me to 'optimize bullet', or ask for career/resume formatting tips.";
    }

    if (msg.includes('format') || msg.includes('template') || msg.includes('ats')) {
      return "### ATS Formatting Tips:\n" +
             "1. **Use standard headings** like 'Experience', 'Education', 'Skills'. Avoid creative terms like 'My Coding Journey'.\n" +
             "2. **Prefer single-column layouts**. Multi-column resumes often get scrambled by older parsers.\n" +
             "3. **Keep fonts standard** (Arial, Times New Roman, Calibri).\n" +
             "4. **Avoid icons or graphics** in sections containing crucial text details.";
    }

    if (msg.includes('optimize') || msg.includes('rewrite') || msg.includes('xyz')) {
      return "Please write `optimize: <your weak bullet point>` and I will transform it into Google's X-Y-Z formula!";
    }

    if (msg.startsWith('optimize:')) {
      const bullet = userMessage.substring(9).trim();
      return this.optimizeBulletLocal(bullet);
    }

    // Try matching key phrases in the message to optimize
    for (const temp of this.xyzTemplates) {
      for (const regex of temp.keywords) {
        if (regex.test(msg)) {
          return `### Weak Bullet Point:\n*"${userMessage}"*\n\n### Optimized (Google X-Y-Z Formula):\n* **${temp.suggested}**\n\n*(Note: Customize the metrics/numbers to match your actual achievements!)*`;
        }
      }
    }

    return "I see you're asking about your career path. To give you the best advice, please upload a resume and input a job description. You can also provide your Google Gemini API Key in the settings panel to unlock advanced, fully context-aware resume rewriting!";
  },

  /**
   * Rewrites a bullet point locally using regex matching templates
   */
  optimizeBulletLocal(bullet) {
    if (!bullet || bullet.length < 5) return "Please write a longer, descriptive bullet point (e.g., 'optimize: led a team of developers').";
    
    const bulletLower = bullet.toLowerCase();
    for (const temp of this.xyzTemplates) {
      for (const regex of temp.keywords) {
        if (regex.test(bulletLower)) {
          return `### Optimized via Google X-Y-Z Template:\n\n* **${temp.suggested}**\n\n*(Modify the highlighted metrics to reflect your actual project scale.)*`;
        }
      }
    }

    // Default general template if no keywords match
    return `### Optimized (Google X-Y-Z Template):\n\n* **Streamlined core features and refactored codebase workflows (Z), resulting in a 20% increase in operational performance (Y) and resolving key structural bottlenecks (X).**\n\n*(Tip: Include specific metrics (%, $) and tools to improve this further!)*`;
  },

  /**
   * Queries the Google Gemini API directly on the client side
   * @param {string} apiKey Gemini API Key
   * @param {string} prompt Prompt content
   * @returns {Promise<string>} AI Text response
   */
  async askGemini(apiKey, prompt) {
    if (!apiKey) throw new Error("API Key is missing.");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          topP: 0.95,
          maxOutputTokens: 1024
        }
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errMsg = errData.error?.message || `HTTP ${response.status}`;
      throw new Error(`Gemini API Error: ${errMsg}`);
    }

    const data = await response.json();
    
    // Parse response
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      return data.candidates[0].content.parts[0].text;
    } else {
      throw new Error("Invalid response structure received from Gemini API.");
    }
  },

  /**
   * Real LLM optimization for bullet points
   */
  async optimizeBulletWithAI(apiKey, bulletPoint, targetJD = "") {
    const prompt = `You are a professional executive resume writer and career consultant.
Rewrite the following weak resume bullet point to make it high-impact, professional, and compliant with Google's X-Y-Z formula: "Accomplished [X] as measured by [Y], by doing [Z]".
Always quantify results with realistic mock metrics (like percentages, dollars saved, hours reduced) if none are provided, and enclose them in brackets [like this] to notify the user to fill them.
${targetJD ? `Tailor the bullet point slightly to align with this job description keywords: "${targetJD}"` : ""}

Weak Bullet Point: "${bulletPoint}"

Return ONLY the optimized bullet point as a markdown list item, with no conversational preamble or postscript.`;

    return this.askGemini(apiKey, prompt);
  },

  /**
   * Real LLM audit based on job description
   */
  async analyzeWithAI(apiKey, resumeText, jdText) {
    const prompt = `You are a strict applicant tracking system (ATS) scanner and recruitment coordinator.
Analyze the following Resume against the Job Description.

Resume:
"""
${resumeText}
"""

Job Description:
"""
${jdText}
"""

Provide a concise audit in Markdown format containing:
1. **Critical Skill Gaps**: What key technologies or capabilities are completely missing from the resume? (Bullet points)
2. **Resume Strengths**: What matches the JD perfectly? (Bullet points)
3. **Draft Rewrite Suggestions**: Suggest three high-impact rewrites for current resume bullet points tailored specifically for this JD.`;

    return this.askGemini(apiKey, prompt);
  }
};
window.AIEngine = AIEngine;
