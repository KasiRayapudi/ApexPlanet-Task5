/**
 * ATS Match and Keyword Scanner Engine.
 * Implements client-side NLP and keyword density checking.
 */

const ATSAnalyzer = {
  // Common stop words to filter out before keyword extraction
  stopWords: new Set([
    'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'arent', 'as', 'at',
    'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'cant', 'cannot', 'could',
    'couldnt', 'did', 'didnt', 'do', 'does', 'doesnt', 'doing', 'dont', 'down', 'during', 'each', 'few', 'for', 'from',
    'further', 'had', 'hadnt', 'has', 'hasnt', 'have', 'havent', 'having', 'he', 'hed', 'hell', 'hes', 'her', 'here',
    'heres', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'hows', 'i', 'id', 'ill', 'im', 'ive', 'if', 'in',
    'into', 'is', 'isnt', 'it', 'its', 'itself', 'lets', 'me', 'more', 'most', 'mustnt', 'my', 'myself', 'no', 'nor',
    'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 'own',
    'same', 'shant', 'shent', 'she', 'shed', 'shell', 'shes', 'should', 'shouldnt', 'so', 'some', 'such', 'than', 'that',
    'thats', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'theres', 'these', 'they', 'theyd',
    'theyll', 'theyre', 'theyve', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was',
    'wasnt', 'we', 'wed', 'well', 'were', 'weve', 'werent', 'what', 'whats', 'when', 'whens', 'where', 'wheres',
    'which', 'while', 'who', 'whos', 'whom', 'why', 'whys', 'with', 'wont', 'would', 'wouldnt', 'you', 'youd',
    'youll', 'youre', 'youve', 'your', 'yours', 'yourself', 'yourselves', 'the', 'will', 'shall', 'using', 'using',
    'skills', 'ability', 'required', 'preferred', 'highly', 'experience', 'years', 'working', 'knowledge'
  ]),

  // Common Action Verbs that ATS scanners look for to evaluate impact
  actionVerbs: [
    'achieved', 'acquired', 'adapted', 'addressed', 'administered', 'advised', 'allocated', 'analyzed',
    'architected', 'assembled', 'assessed', 'audited', 'authored', 'automated', 'balanced', 'budgeted',
    'built', 'calculated', 'cataloged', 'championed', 'clarified', 'classified', 'coached', 'collaborated',
    'compiled', 'composed', 'computed', 'conceptualized', 'conducted', 'consolidated', 'constructed',
    'consulted', 'coordinated', 'created', 'critiqued', 'cultivated', 'customized', 'decreased', 'delegated',
    'delivered', 'designed', 'detected', 'determined', 'developed', 'devised', 'directed', 'distributed',
    'documented', 'doubled', 'drafted', 'edited', 'educated', 'eliminated', 'enabled', 'enacted',
    'encouraged', 'engineered', 'enhanced', 'established', 'evaluated', 'examined', 'executed', 'expanded',
    'expedited', 'facilitated', 'formulated', 'fostered', 'founded', 'generated', 'guided', 'handled',
    'headed', 'identified', 'implemented', 'improved', 'improvised', 'increased', 'influenced', 'informed',
    'initiated', 'innovated', 'inspected', 'inspired', 'installed', 'instituted', 'instructed', 'integrated',
    'introduced', 'invented', 'investigated', 'launched', 'led', 'managed', 'marketed', 'mediated',
    'mentored', 'merged', 'minimized', 'modeled', 'moderated', 'monitored', 'negotiated', 'operated',
    'optimized', 'orchestrated', 'organized', 'originated', 'overhauled', 'oversaw', 'performed',
    'pioneered', 'planned', 'prepared', 'presented', 'prioritized', 'produced', 'programmed', 'projected',
    'promoted', 'proposed', 'publicized', 'published', 'purchased', 'reconciled', 'recorded', 'recruited',
    'redesigned', 'reduced', 'reengineered', 'referred', 'regulated', 'reorganized', 'reported',
    'represented', 'researched', 'resolved', 'restructured', 'retrieved', 'reviewed', 'revised',
    'scheduled', 'screened', 'selected', 'served', 'shaped', 'simplified', 'solved', 'spearheaded',
    'standardized', 'stimulated', 'streamlined', 'strengthened', 'structured', 'supervised', 'supported',
    'surpassed', 'synthesized', 'systematized', 'tabulated', 'targeted', 'taught', 'trained', 'translated',
    'upgraded', 'validated', 'verified', 'wrote'
  ],

  // Cliche/vague phrases to avoid on ATS resumes
  cliches: [
    'team player', 'results-oriented', 'detail-oriented', 'self-starter', 'hard worker',
    'go-getter', 'think outside the box', 'synergy', 'problem solver', 'highly motivated',
    'strong communication skills', 'proven track record', 'dynamic', 'people person'
  ],

  /**
   * Helper to clean, lower-case, and tokenize text
   * @param {string} text 
   * @returns {string[]}
   */
  tokenize(text) {
    if (!text) return [];
    return text.toLowerCase()
      .replace(/[^\w\s-]/g, ' ') // Replace punctuation with space
      .split(/\s+/)
      .filter(token => token.length > 1 && !this.stopWords.has(token));
  },

  /**
   * Generates n-grams (1-word and 2-word combinations) to extract skills like "React JS"
   */
  getNGrams(tokens) {
    const nGrams = [...tokens];
    for (let i = 0; i < tokens.length - 1; i++) {
      nGrams.push(`${tokens[i]} ${tokens[i+1]}`);
    }
    return nGrams;
  },

  /**
   * Extracts keywords from job description using token frequency and a dictionary check
   * @param {string} jdText 
   * @returns {string[]} unique list of keywords
   */
  extractKeywords(jdText) {
    if (!jdText) return [];
    const tokens = this.tokenize(jdText);
    const nGrams = this.getNGrams(tokens);

    // Compute frequencies of words/phrases
    const freqMap = {};
    nGrams.forEach(word => {
      freqMap[word] = (freqMap[word] || 0) + 1;
    });

    // Known Technical / General skills database for high precision extraction
    const skillList = [
      'javascript', 'python', 'java', 'html', 'css', 'react', 'node', 'sql', 'git', 'aws',
      'docker', 'kubernetes', 'typescript', 'c++', 'c#', 'ruby', 'rails', 'php', 'laravel',
      'angular', 'vue', 'svelte', 'mongodb', 'postgresql', 'mysql', 'redis', 'graphql',
      'rest api', 'ci/cd', 'jenkins', 'github actions', 'agile', 'scrum', 'project management',
      'data analysis', 'machine learning', 'deep learning', 'pytorch', 'tensorflow', 'pandas',
      'numpy', 'excel', 'tableau', 'power bi', 'figma', 'ui/ux', 'seo', 'marketing', 'sales',
      'customer support', 'communication', 'leadership', 'teamwork', 'problem solving',
      'product management', 'devops', 'cloud architecture', 'cybersecurity', 'linux', 'unix',
      'microservices', 'bootstrap', 'tailwind', 'sass', 'webpack', 'babel', 'testing', 'qa',
      'unit testing', 'jest', 'cypress', 'selenium', 'jira', 'confluence', 'api integration'
    ];

    const extracted = new Set();
    
    // 1. Add known skills if they appear in the text
    const jdLower = jdText.toLowerCase();
    skillList.forEach(skill => {
      if (jdLower.includes(skill)) {
        extracted.add(skill);
      }
    });

    // 2. Add highly frequent terms (top 20% that are nouns or potential key phrases)
    const sortedTerms = Object.entries(freqMap)
      .filter(([term]) => term.length > 2)
      .sort((a, b) => b[1] - a[1]);

    // Add top frequent items that are capitalized in raw JD (indicating formal terms)
    sortedTerms.slice(0, 30).forEach(([term]) => {
      // Avoid adding very generic words
      if (term.split(' ').every(w => w.length > 2)) {
        extracted.add(term);
      }
    });

    return Array.from(extracted);
  },

  /**
   * Computes the final ATS Match report
   * @param {string} resumeText 
   * @param {string} jdText 
   * @param {object} parsedSections 
   * @returns {object} Report structure
   */
  analyze(resumeText, jdText, parsedSections) {
    const jdKeywords = this.extractKeywords(jdText);
    const resumeLower = (resumeText || '').toLowerCase();
    const jdLower = (jdText || '').toLowerCase();

    // 1. Keyword Overlap scoring
    const matchingKeywords = [];
    const missingKeywords = [];

    jdKeywords.forEach(kw => {
      // Word boundary match to prevent substrings matching (e.g. "go" in "good")
      const escapedKw = kw.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escapedKw}\\b`, 'i');
      if (regex.test(resumeLower)) {
        matchingKeywords.push(kw);
      } else {
        missingKeywords.push(kw);
      }
    });

    const keywordScore = jdKeywords.length > 0 
      ? Math.round((matchingKeywords.length / jdKeywords.length) * 100)
      : 70; // default average if no JD keywords found

    // 2. Section Completeness check
    let sectionScore = 0;
    const sectionsStatus = {
      personal: !!(parsedSections.personal?.email || parsedSections.personal?.phone),
      experience: parsedSections.experience?.length > 0,
      education: parsedSections.education?.length > 0,
      skills: parsedSections.skills?.length > 0,
      projects: parsedSections.projects?.length > 0 || parsedSections.summary?.length > 0
    };

    Object.values(sectionsStatus).forEach(present => {
      if (present) sectionScore += 20;
    });

    // 3. Format Audit (Warnings & Red Flags)
    const warnings = [];
    let formatScore = 100;

    // Checks
    if ((resumeText || '').length > 10000) {
      warnings.push({ type: 'length', text: 'Resume is too long (over 10,000 chars). Keep under 2 A4 pages.' });
      formatScore -= 15;
    }
    if ((resumeText || '').length < 600) {
      warnings.push({ type: 'length', text: 'Resume is too short. Include more detail about your experience and skills.' });
      formatScore -= 20;
    }
    if (!parsedSections.personal?.email) {
      warnings.push({ type: 'contact', text: 'Missing Email address. Contact details are essential.' });
      formatScore -= 20;
    }
    if (!parsedSections.personal?.phone) {
      warnings.push({ type: 'contact', text: 'Missing Phone number. Recruiters cannot reach you easily.' });
      formatScore -= 10;
    }
    // Check for hard-to-parse ATS elements like tables/graphs simulation
    if (resumeLower.includes('table') && resumeLower.includes('row')) {
      warnings.push({ type: 'layout', text: 'Detected table keywords. Tables can scramble older ATS parsers.' });
      formatScore -= 5;
    }

    // 4. Impact Metrics (Action Verbs and Quantifiable Metrics)
    let impactScore = 50; // starts at average
    const resumeTokens = this.tokenize(resumeLower);
    
    // Count Action Verbs
    const foundVerbs = [];
    this.actionVerbs.forEach(verb => {
      if (resumeTokens.includes(verb)) {
        foundVerbs.push(verb);
      }
    });

    // Check for metrics (numbers followed by %, $, or years)
    const metricRegex = /(\b\d+%|\$\d+(?:,\d{3})*(?:\.\d+)?(?:[kmbKMB])?|\b\d+\s+(?:years|months|users|employees|clients|leads|sales)\b)/g;
    const metricsMatched = resumeText.match(metricRegex) || [];
    
    // Add points for action verbs
    impactScore += Math.min(25, foundVerbs.length * 2.5);
    // Add points for metrics
    impactScore += Math.min(25, metricsMatched.length * 5);
    impactScore = Math.min(100, Math.round(impactScore));

    // Check for cliches (deduct impact points)
    const activeCliches = [];
    this.cliches.forEach(cliche => {
      if (resumeLower.includes(cliche)) {
        activeCliches.push(cliche);
        impactScore = Math.max(30, impactScore - 5);
      }
    });

    // 5. Final Overall Weighted Score
    // Keyword matching: 35%, Impact/Verb density: 25%, Format: 20%, Sections: 20%
    const overallScore = Math.round(
      (keywordScore * 0.35) + 
      (impactScore * 0.25) + 
      (formatScore * 0.20) + 
      (sectionScore * 0.20)
    );

    return {
      overallScore,
      scores: {
        keyword: keywordScore,
        impact: impactScore,
        format: formatScore,
        sections: sectionScore
      },
      keywords: {
        matching: matchingKeywords,
        missing: missingKeywords
      },
      sectionsStatus,
      warnings,
      clichesFound: activeCliches,
      metricsCount: metricsMatched.length,
      actionVerbsCount: foundVerbs.length,
      actionVerbsList: foundVerbs.slice(0, 10)
    };
  }
};
window.ATSAnalyzer = ATSAnalyzer;
