/**
 * PDF parser and text segmenter using PDF.js.
 * Runs completely on the client side.
 */

const ResumeParser = {
  // Initialize PDF.js worker
  init() {
    if (window.pdfjsLib) {
      // Set worker source using CDN to offload processing to web worker
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
  },

  /**
   * Reads a file object (PDF or Text) and returns normalized text and structured sections
   * @param {File} file 
   * @returns {Promise<{text: string, sections: object}>}
   */
  async parseFile(file) {
    if (file.type === 'application/pdf') {
      return this.parsePDF(file);
    } else if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
      return this.parseTextFile(file);
    } else if (file.name.endsWith('.json')) {
      return this.parseJSONFile(file);
    } else {
      throw new Error('Unsupported file format. Please upload PDF, TXT, or JSON.');
    }
  },

  /**
   * Read raw text file
   */
  parseTextFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        resolve({
          text: text,
          sections: this.segmentText(text)
        });
      };
      reader.onerror = () => reject(new Error('Failed to read text file.'));
      reader.readAsText(file);
    });
  },

  /**
   * Read JSON resume file
   */
  parseJSONFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          // Convert JSON structure back to flat text for scanner compatibility
          const text = this.convertJSONToText(data);
          resolve({
            text: text,
            sections: data // JSON files can directly provide structured data
          });
        } catch (err) {
          reject(new Error('Invalid JSON format. Please ensure it is valid JSON.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read JSON file.'));
      reader.readAsText(file);
    });
  },

  /**
   * Parses PDF file using PDF.js
   */
  async parsePDF(file) {
    this.init();
    if (!window.pdfjsLib) {
      throw new Error('PDF.js library failed to load. Check your internet connection.');
    }

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    
    let rawText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      
      // Merge strings with page lines reconstructed
      let lastY = -1;
      let pageText = '';
      
      for (const item of textContent.items) {
        // Simple heuristic for newline: check if vertical position changes significantly
        if (lastY !== -1 && Math.abs(item.transform[5] - lastY) > 8) {
          pageText += '\n';
        } else if (pageText.length > 0 && !pageText.endsWith('\n') && !pageText.endsWith(' ')) {
          pageText += ' ';
        }
        pageText += item.str;
        lastY = item.transform[5];
      }
      rawText += pageText + '\n';
    }

    return {
      text: rawText,
      sections: this.segmentText(rawText)
    };
  },

  /**
   * Extracts sections based on common headings
   * @param {string} text 
   * @returns {object} structured sections
   */
  segmentText(text) {
    const lines = text.split('\n');
    const sections = {
      personal: { name: '', email: '', phone: '', links: [] },
      education: [],
      experience: [],
      skills: [],
      projects: [],
      summary: ''
    };

    // 1. Extract contact details via Regex
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
    const linkRegex = /(https?:\/\/[^\s]+)/g;

    const emails = text.match(emailRegex) || [];
    const phones = text.match(phoneRegex) || [];
    const links = text.match(linkRegex) || [];

    if (emails.length > 0) sections.personal.email = emails[0];
    if (phones.length > 0) sections.personal.phone = phones[0];
    sections.personal.links = links.filter(l => l.includes('linkedin.com') || l.includes('github.com') || l.includes('portfolio'));

    // Extract Name: Usually the first non-empty line of the resume
    for (const line of lines) {
      const cleanLine = line.trim();
      if (cleanLine.length > 2 && !cleanLine.match(emailRegex) && !cleanLine.match(phoneRegex) && !cleanLine.includes('http')) {
        sections.personal.name = cleanLine;
        break;
      }
    }

    // Section classification markers
    const markers = {
      summary: /summary|profile|about\s+me|objective/i,
      experience: /experience|work\s+history|employment|professional\s+background/i,
      education: /education|academic/i,
      skills: /skills|technologies|technical\s+expertise|competencies/i,
      projects: /projects|personal\s+projects|academic\s+projects/i
    };

    let currentSection = null;
    let sectionAccumulator = [];

    const flushSection = () => {
      if (currentSection && sectionAccumulator.length > 0) {
        const joined = sectionAccumulator.join('\n').trim();
        if (currentSection === 'summary') {
          sections.summary = joined;
        } else if (currentSection === 'skills') {
          // Attempt to split skills by commas, bullet points, or newlines
          sections.skills = joined
            .split(/[\n,;•·|]/)
            .map(s => s.trim())
            .filter(s => s.length > 1 && s.length < 50);
        } else {
          // Split by typical list items or paragraphs for experience, education, projects
          sections[currentSection] = joined
            .split(/(?=\n•|\n\d{4}|\n[A-Z][a-z]+ \d{4})/)
            .map(item => item.trim())
            .filter(item => item.length > 0);
        }
      }
      sectionAccumulator = [];
    };

    for (const line of lines) {
      const cleanLine = line.trim();
      if (cleanLine === '') continue;

      // Check if line matches a header marker
      let headerMatched = false;
      if (cleanLine.length < 40) {
        for (const [sectionKey, regex] of Object.entries(markers)) {
          if (regex.test(cleanLine)) {
            flushSection();
            currentSection = sectionKey;
            headerMatched = true;
            break;
          }
        }
      }

      if (!headerMatched) {
        if (currentSection) {
          sectionAccumulator.push(line);
        } else {
          // If no section found yet, treat first lines as part of name/contact summary
          if (sections.summary === '') {
            sections.summary = cleanLine;
          } else {
            sections.summary += '\n' + cleanLine;
          }
        }
      }
    }
    // Flush the final section
    flushSection();

    // Fallbacks if segmentation yielded empty categories
    if (sections.skills.length === 0) {
      // Look for a paragraph of keywords in the raw text
      const commonTech = ['javascript', 'python', 'java', 'html', 'css', 'react', 'node', 'sql', 'git', 'aws', 'docker', 'kubernetes', 'typescript', 'c++', 'c#'];
      const textLower = text.toLowerCase();
      commonTech.forEach(tech => {
        if (textLower.includes(tech)) {
          // Map to formal names
          const match = text.match(new RegExp(tech, 'i'));
          if (match && !sections.skills.includes(match[0])) {
            sections.skills.push(match[0]);
          }
        }
      });
    }

    return sections;
  },

  /**
   * Helper to serialize JSON objects to text
   */
  convertJSONToText(data) {
    let output = '';
    if (data.personal) {
      output += `${data.personal.name || ''}\n${data.personal.email || ''} | ${data.personal.phone || ''}\n\n`;
    }
    if (data.summary) {
      output += `SUMMARY\n${data.summary}\n\n`;
    }
    if (data.experience && Array.isArray(data.experience)) {
      output += `EXPERIENCE\n`;
      data.experience.forEach(exp => {
        output += typeof exp === 'string' ? `${exp}\n` : `${exp.role || ''} - ${exp.company || ''}\n${exp.description || ''}\n`;
      });
      output += '\n';
    }
    if (data.skills) {
      output += `SKILLS\n${Array.isArray(data.skills) ? data.skills.join(', ') : data.skills}\n\n`;
    }
    if (data.education && Array.isArray(data.education)) {
      output += `EDUCATION\n`;
      data.education.forEach(edu => {
        output += typeof edu === 'string' ? `${edu}\n` : `${edu.degree || ''} - ${edu.school || ''}\n`;
      });
    }
    return output;
  }
};
window.ResumeParser = ResumeParser;
