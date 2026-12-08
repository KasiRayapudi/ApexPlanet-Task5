/**
 * Main Web App Controller & SPA Orchestrator.
 * Connects the UI, state, parser, analyzer, and builder modules.
 */

// Application State Store
const AppState = {
  activeTab: 'dashboard',
  currentResume: {
    rawText: '',
    sections: {
      personal: { name: '', title: '', email: '', phone: '', address: '', website: '', linkedin: '', github: '' },
      summary: '',
      experience: [{ company: '', role: '', duration: '', description: '' }],
      education: [{ school: '', degree: '', duration: '', description: '' }],
      skills: [],
      projects: [{ title: '', technologies: '', description: '' }]
    }
  },
  history: [],
  targetJobDescription: '',
  geminiApiKey: '',
  analysisReport: null,
  activeTemplate: 'modern',
  charts: {
    radar: null,
    bar: null
  }
};

document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  // Load State from LocalStorage
  loadStateFromStorage();

  // Set initial view state
  switchTab(AppState.activeTab);

  // Setup DOM Event Listeners
  setupNavigation();
  setupUploadArea();
  setupAnalyzerActions();
  setupResumeBuilder();
  setupChatbot();
  setupSettings();
  
  // Render history list initially
  renderHistory();
  
  // Trigger initial parser worker loading
  ResumeParser.init();
}

/* ==========================================================================
   State & LocalStorage Management
   ========================================================================== */
function saveStateToStorage() {
  localStorage.setItem('ats_api_key', AppState.geminiApiKey || '');
  localStorage.setItem('ats_history', JSON.stringify(AppState.history));
  localStorage.setItem('ats_target_jd', AppState.targetJobDescription);
  localStorage.setItem('ats_current_resume', JSON.stringify(AppState.currentResume));
  localStorage.setItem('ats_active_template', AppState.activeTemplate);
}

function loadStateFromStorage() {
  AppState.geminiApiKey = localStorage.getItem('ats_api_key') || '';
  AppState.targetJobDescription = localStorage.getItem('ats_target_jd') || '';
  AppState.activeTemplate = localStorage.getItem('ats_active_template') || 'modern';
  
  const savedHistory = localStorage.getItem('ats_history');
  if (savedHistory) {
    try { AppState.history = JSON.parse(savedHistory); } catch (e) { AppState.history = []; }
  }

  const savedResume = localStorage.getItem('ats_current_resume');
  if (savedResume) {
    try { AppState.currentResume = JSON.parse(savedResume); } catch (e) { resetCurrentResume(); }
  } else {
    resetCurrentResume();
  }

  // Populate persistent inputs
  document.getElementById('jd-input').value = AppState.targetJobDescription;
  document.getElementById('api-key-input').value = AppState.geminiApiKey;
}

function resetCurrentResume() {
  AppState.currentResume = {
    rawText: '',
    sections: {
      personal: { name: 'John Doe', title: 'Software Engineer', email: 'john.doe@example.com', phone: '(123) 456-7890', address: 'San Francisco, CA', website: 'johndoe.dev', linkedin: 'linkedin.com/in/johndoe', github: 'github.com/johndoe' },
      summary: 'Passionate and detail-oriented full-stack developer with 3+ years of experience building secure, high-performance web applications using Javascript and React.',
      experience: [
        { company: 'Tech Solutions Inc.', role: 'Web Developer', duration: '2023 - Present', description: 'Developed core customer-facing dashboard features using React and Node.js.\nCollaborated with UI designers to build mobile-responsive screens.' }
      ],
      education: [
        { school: 'University of Science', degree: 'B.S. Computer Science', duration: '2019 - 2023', description: 'Graduated with Honors. Focus on Web Technologies and Algorithms.' }
      ],
      skills: ['JavaScript', 'React', 'HTML/CSS', 'Node.js', 'SQL', 'Git'],
      projects: [
        { title: 'Personal E-Commerce Site', technologies: 'React, Firebase', description: 'Created an online store web application supporting dynamic shopping carts and checkout modules.' }
      ]
    }
  };
}

/* ==========================================================================
   Navigation (SPA Tab Routing)
   ========================================================================== */
function setupNavigation() {
  const tabs = ['dashboard', 'analyzer', 'builder', 'chatbot'];
  tabs.forEach(tab => {
    const btn = document.getElementById(`tab-btn-${tab}`);
    if (btn) {
      btn.addEventListener('click', () => switchTab(tab));
    }
  });
}

function switchTab(tabName) {
  AppState.activeTab = tabName;
  
  // Update nav buttons
  const tabs = ['dashboard', 'analyzer', 'builder', 'chatbot'];
  tabs.forEach(tab => {
    const btn = document.getElementById(`tab-btn-${tab}`);
    const page = document.getElementById(`page-${tab}`);
    
    if (btn) {
      if (tab === tabName) {
        btn.classList.add('bg-indigo-600', 'text-white');
        btn.classList.remove('text-gray-600', 'hover:bg-gray-100');
      } else {
        btn.classList.remove('bg-indigo-600', 'text-white');
        btn.classList.add('text-gray-600', 'hover:bg-gray-100');
      }
    }
    
    if (page) {
      if (tab === tabName) {
        page.classList.remove('hidden');
      } else {
        page.classList.add('hidden');
      }
    }
  });

  // Action on tab activation
  if (tabName === 'builder') {
    populateBuilderForm();
    updateLivePreview();
  }
}

/* ==========================================================================
   Upload Area Logic
   ========================================================================== */
function setupUploadArea() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-upload');
  const uploadStatus = document.getElementById('upload-status');

  if (!dropZone || !fileInput) return;

  // Handle Drag Events
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.add('border-indigo-500', 'bg-indigo-50');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.remove('border-indigo-500', 'bg-indigo-50');
    }, false);
  });

  dropZone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    handleUploadedFile(file);
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    handleUploadedFile(file);
  });
}

async function handleUploadedFile(file) {
  if (!file) return;
  const statusEl = document.getElementById('upload-status');
  statusEl.innerHTML = `<span class="text-indigo-600 pulse-animation">Parsing file: ${file.name}...</span>`;
  
  try {
    const parseResult = await ResumeParser.parseFile(file);
    AppState.currentResume.rawText = parseResult.text;
    
    // Map parsed sections to AppState
    if (parseResult.sections) {
      const ps = parseResult.sections;
      
      AppState.currentResume.sections.personal = {
        name: ps.personal?.name || AppState.currentResume.sections.personal.name || 'John Doe',
        title: AppState.currentResume.sections.personal.title || 'Software Engineer',
        email: ps.personal?.email || '',
        phone: ps.personal?.phone || '',
        address: '',
        website: ps.personal?.links?.find(l => !l.includes('linkedin') && !l.includes('github')) || '',
        linkedin: ps.personal?.links?.find(l => l.includes('linkedin')) || '',
        github: ps.personal?.links?.find(l => l.includes('github')) || ''
      };

      AppState.currentResume.sections.summary = ps.summary || '';
      AppState.currentResume.sections.skills = ps.skills || [];

      // Convert raw sections list to builder structures
      if (ps.experience && ps.experience.length > 0) {
        AppState.currentResume.sections.experience = ps.experience.map(exp => ({
          company: exp.split('\n')[0]?.split('-')[1]?.trim() || '',
          role: exp.split('\n')[0]?.split('-')[0]?.trim() || 'Software Engineer',
          duration: exp.match(/\b\d{4}\b/g)?.join(' - ') || '',
          description: exp
        }));
      }

      if (ps.education && ps.education.length > 0) {
        AppState.currentResume.sections.education = ps.education.map(edu => ({
          school: edu.split('\n')[0]?.split('-')[1]?.trim() || '',
          degree: edu.split('\n')[0]?.split('-')[0]?.trim() || 'B.S. degree',
          duration: edu.match(/\b\d{4}\b/g)?.join(' - ') || '',
          description: edu
        }));
      }

      if (ps.projects && ps.projects.length > 0) {
        AppState.currentResume.sections.projects = ps.projects.map(proj => ({
          title: proj.split('\n')[0] || '',
          technologies: '',
          description: proj
        }));
      }
    }

    saveStateToStorage();
    statusEl.innerHTML = `<span class="text-green-600 font-medium">Successfully parsed: ${file.name}</span>`;
    showNotification('Resume uploaded and parsed successfully!', 'success');
  } catch (err) {
    statusEl.innerHTML = `<span class="text-red-600">Error: ${err.message}</span>`;
    showNotification('Parsing failed: ' + err.message, 'error');
  }
}

/* ==========================================================================
   ATS Scan & Analysis Panel
   ========================================================================== */
function setupAnalyzerActions() {
  const scanBtn = document.getElementById('run-scan-btn');
  const jdInput = document.getElementById('jd-input');

  if (scanBtn) {
    scanBtn.addEventListener('click', () => {
      const jdText = jdInput.value.trim();
      AppState.targetJobDescription = jdText;
      saveStateToStorage();

      if (!AppState.currentResume.rawText) {
        showNotification('Please upload a resume first!', 'warning');
        return;
      }

      if (!jdText) {
        showNotification('Please enter a job description to match against.', 'warning');
        return;
      }

      performScan(AppState.currentResume.rawText, jdText);
    });
  }
}

function performScan(resumeText, jdText) {
  // Show spinner
  const resultsArea = document.getElementById('analysis-results-section');
  resultsArea.classList.remove('hidden');
  resultsArea.innerHTML = `
    <div class="flex flex-col items-center justify-center py-12">
      <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mb-4"></div>
      <p class="text-gray-600 font-medium pulse-animation">Analyzing keyword alignment & format checks...</p>
    </div>
  `;

  // Run ATS logic
  setTimeout(() => {
    const report = ATSAnalyzer.analyze(resumeText, jdText, AppState.currentResume.sections);
    AppState.analysisReport = report;

    // Save to history
    const historyItem = {
      id: Date.now().toString(),
      timestamp: new Date().toLocaleDateString(),
      fileName: AppState.currentResume.sections.personal.name || 'Resume Document',
      overallScore: report.overallScore,
      scores: report.scores
    };

    AppState.history.unshift(historyItem);
    // Limit history count to 10
    if (AppState.history.length > 10) AppState.history.pop();
    saveStateToStorage();
    renderHistory();

    // Render detailed report
    renderReport(report);
    switchTab('analyzer');
    showNotification('Analysis Complete! Score: ' + report.overallScore + '%', 'success');
  }, 1200);
}

function renderReport(report) {
  const resultsArea = document.getElementById('analysis-results-section');
  if (!resultsArea) return;

  const colorClass = report.overallScore >= 80 ? 'text-green-600' : (report.overallScore >= 50 ? 'text-yellow-600' : 'text-red-600');
  const missingKeywordsHTML = report.keywords.missing.length > 0 
    ? report.keywords.missing.map(kw => `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">${kw}</span>`).join(' ')
    : '<span class="text-green-600 text-sm">Perfect! No missing keywords identified.</span>';

  const matchingKeywordsHTML = report.keywords.matching.length > 0 
    ? report.keywords.matching.map(kw => `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">${kw}</span>`).join(' ')
    : '<span class="text-gray-500 text-sm">No matching keywords. Check JD alignment.</span>';

  const warningsHTML = report.warnings.length > 0
    ? report.warnings.map(w => `
        <div class="flex items-start bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-2">
          <div class="flex-shrink-0">
            <svg class="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
            </svg>
          </div>
          <div class="ml-3">
            <p class="text-sm text-yellow-700 font-medium">${w.text}</p>
          </div>
        </div>
      `).join('')
    : '<div class="text-green-600 text-sm font-medium flex items-center gap-2"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg> Zero Formatting Warnings! Your file is highly scan-ready.</div>';

  resultsArea.innerHTML = `
    <div class="bg-white shadow rounded-lg p-6 mb-8">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <!-- Circular Progress Chart -->
        <div class="flex flex-col items-center justify-center border-r border-gray-100 pb-4 md:pb-0">
          <div class="relative w-36 h-36">
            <svg class="w-full h-full" viewBox="0 0 100 100">
              <circle class="text-gray-200 stroke-current" stroke-width="8" fill="transparent" r="40" cx="50" cy="50"/>
              <circle class="progress-ring__circle ${colorClass.split(' ')[0]} stroke-current" stroke-width="8" stroke-linecap="round" fill="transparent" r="40" cx="50" cy="50" stroke-dasharray="251.2" stroke-dashoffset="${251.2 - (251.2 * report.overallScore / 100)}"/>
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center">
              <span class="text-4xl font-extrabold ${colorClass}">${report.overallScore}%</span>
              <span class="text-xs text-gray-500 font-bold uppercase tracking-wider">ATS Score</span>
            </div>
          </div>
          <div class="mt-4 text-center">
            <p class="font-bold text-gray-800 text-base">Match Level: ${report.overallScore >= 80 ? 'Excellent' : (report.overallScore >= 60 ? 'Competitive' : 'Needs Optimization')}</p>
            <p class="text-xs text-gray-500 mt-1">Weighted metric calculation</p>
          </div>
        </div>

        <!-- Scores Breakdown -->
        <div class="col-span-2 space-y-4">
          <h3 class="text-lg font-semibold text-gray-900 border-b pb-2">ATS Parameter Breakdown</h3>
          
          <div>
            <div class="flex justify-between text-sm font-medium text-gray-700 mb-1">
              <span>Keyword Fit (35% weight)</span>
              <span>${report.scores.keyword}%</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2">
              <div class="bg-blue-600 h-2 rounded-full" style="width: ${report.scores.keyword}%"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-sm font-medium text-gray-700 mb-1">
              <span>Impact & Action Verbs (25% weight)</span>
              <span>${report.scores.impact}%</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2">
              <div class="bg-purple-600 h-2 rounded-full" style="width: ${report.scores.impact}%"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-sm font-medium text-gray-700 mb-1">
              <span>Format Checks (20% weight)</span>
              <span>${report.scores.format}%</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2">
              <div class="bg-yellow-500 h-2 rounded-full" style="width: ${report.scores.format}%"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-sm font-medium text-gray-700 mb-1">
              <span>Section Verification (20% weight)</span>
              <span>${report.scores.sections}%</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2">
              <div class="bg-green-600 h-2 rounded-full" style="width: ${report.scores.sections}%"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Keyword Audit & Warnings Tabs -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <!-- Keywords Gaps -->
      <div class="bg-white shadow rounded-lg p-6">
        <h3 class="text-base font-bold text-gray-900 border-b pb-3 mb-4 flex items-center gap-2">
          <svg class="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
          Missing Target Keywords
        </h3>
        <p class="text-xs text-gray-500 mb-3">These critical phrases were found in the job description but not in your resume. Integrate them naturally.</p>
        <div class="flex flex-wrap gap-2 mb-6">
          ${missingKeywordsHTML}
        </div>

        <h3 class="text-base font-bold text-gray-900 border-b pb-3 mb-4 flex items-center gap-2">
          <svg class="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          Matching Keywords
        </h3>
        <div class="flex flex-wrap gap-2">
          ${matchingKeywordsHTML}
        </div>
      </div>

      <!-- Layout & Formatting warnings -->
      <div class="bg-white shadow rounded-lg p-6">
        <h3 class="text-base font-bold text-gray-900 border-b pb-3 mb-4 flex items-center gap-2">
          <svg class="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path></svg>
          ATS Compliance Format Report
        </h3>
        <div class="space-y-4">
          <div class="mb-4">
            <h4 class="text-sm font-semibold text-gray-700 mb-2">Structure & File Diagnostics</h4>
            ${warningsHTML}
          </div>
          <div>
            <h4 class="text-sm font-semibold text-gray-700 mb-2">Linguistic Impact</h4>
            <ul class="list-disc pl-5 text-sm text-gray-600 space-y-2">
              <li>Found <strong>${report.actionVerbsCount}</strong> active verbs. (e.g. ${report.actionVerbsList.join(', ')}...)</li>
              <li>Found <strong>${report.metricsCount}</strong> quantitative results (percentages, revenue, hours).</li>
              <li>Cliches detected: ${report.clichesFound.length > 0 ? `<span class="text-red-600 font-semibold">${report.clichesFound.join(', ')}</span>` : '<span class="text-green-600 font-semibold">None! Strong vocabulary.</span>'}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;

  // Draw Charts
  renderCharts(report);
}

function renderCharts(report) {
  const ctx = document.getElementById('radarChart');
  if (!ctx) return;

  // Clean old instance
  if (AppState.charts.radar) {
    AppState.charts.radar.destroy();
  }

  // Draw Radar Chart
  AppState.charts.radar = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['Keyword Match', 'Quantitative Metrics', 'Structure Quality', 'Sections Present'],
      datasets: [{
        label: 'My Resume',
        data: [report.scores.keyword, report.scores.impact, report.scores.format, report.scores.sections],
        backgroundColor: 'rgba(79, 70, 229, 0.2)',
        borderColor: 'rgba(79, 70, 229, 1)',
        pointBackgroundColor: 'rgba(79, 70, 229, 1)',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: 'rgba(79, 70, 229, 1)'
      }, {
        label: 'Target Benchmark',
        data: [85, 80, 95, 100],
        backgroundColor: 'rgba(156, 163, 175, 0.1)',
        borderColor: 'rgba(156, 163, 175, 0.5)',
        pointBackgroundColor: 'rgba(156, 163, 175, 1)'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          angleLines: { display: true },
          suggestedMin: 0,
          suggestedMax: 100
        }
      }
    }
  });
}

function renderHistory() {
  const historyList = document.getElementById('history-list');
  if (!historyList) return;

  if (AppState.history.length === 0) {
    historyList.innerHTML = `
      <div class="text-center py-6 text-gray-500 text-sm">
        No scan history available. Scan a resume to see past reports.
      </div>
    `;
    return;
  }

  historyList.innerHTML = AppState.history.map(item => `
    <div class="flex items-center justify-between p-3 border-b hover:bg-gray-50 transition duration-150">
      <div>
        <h4 class="text-sm font-semibold text-gray-800">${item.fileName}</h4>
        <span class="text-xs text-gray-500">${item.timestamp}</span>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-sm font-bold ${item.overallScore >= 80 ? 'text-green-600' : (item.overallScore >= 50 ? 'text-yellow-600' : 'text-red-600')}">${item.overallScore}%</span>
        <button onclick="loadHistoricalScan('${item.id}')" class="text-xs text-indigo-600 hover:text-indigo-900 font-medium">View</button>
      </div>
    </div>
  `).join('');
}

window.loadHistoricalScan = function(id) {
  const item = AppState.history.find(h => h.id === id);
  if (item && AppState.analysisReport && AppState.analysisReport.overallScore === item.overallScore) {
    switchTab('analyzer');
  } else {
    // If not matching current, warn or re-run
    showNotification('Recalculating ATS stats for historical view...', 'info');
    performScan(AppState.currentResume.rawText, AppState.targetJobDescription);
  }
};

/* ==========================================================================
   Interactive Resume Builder Form
   ========================================================================== */
function setupResumeBuilder() {
  const templateSelect = document.getElementById('template-select');
  const printBtn = document.getElementById('print-resume-btn');

  if (templateSelect) {
    templateSelect.value = AppState.activeTemplate;
    templateSelect.addEventListener('change', (e) => {
      AppState.activeTemplate = e.target.value;
      saveStateToStorage();
      updateLivePreview();
    });
  }

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      window.print();
    });
  }

  // Dynamic Add Buttons
  document.getElementById('add-exp-btn')?.addEventListener('click', () => {
    AppState.currentResume.sections.experience.push({ company: '', role: '', duration: '', description: '' });
    renderExperienceFields();
    updateLivePreview();
  });

  document.getElementById('add-edu-btn')?.addEventListener('click', () => {
    AppState.currentResume.sections.education.push({ school: '', degree: '', duration: '', description: '' });
    renderEducationFields();
    updateLivePreview();
  });

  document.getElementById('add-proj-btn')?.addEventListener('click', () => {
    AppState.currentResume.sections.projects.push({ title: '', technologies: '', description: '' });
    renderProjectFields();
    updateLivePreview();
  });
}

function populateBuilderForm() {
  const p = AppState.currentResume.sections.personal;
  document.getElementById('form-name').value = p.name || '';
  document.getElementById('form-title').value = p.title || '';
  document.getElementById('form-email').value = p.email || '';
  document.getElementById('form-phone').value = p.phone || '';
  document.getElementById('form-address').value = p.address || '';
  document.getElementById('form-website').value = p.website || '';
  document.getElementById('form-linkedin').value = p.linkedin || '';
  document.getElementById('form-github').value = p.github || '';
  document.getElementById('form-summary').value = AppState.currentResume.sections.summary || '';
  document.getElementById('form-skills').value = (AppState.currentResume.sections.skills || []).join(', ');

  // Bind change handlers on basic info
  const fields = ['name', 'title', 'email', 'phone', 'address', 'website', 'linkedin', 'github'];
  fields.forEach(f => {
    const el = document.getElementById(`form-${f}`);
    el.oninput = () => {
      AppState.currentResume.sections.personal[f] = el.value;
      updateLivePreview();
      debounceSave();
    };
  });

  document.getElementById('form-summary').oninput = (e) => {
    AppState.currentResume.sections.summary = e.target.value;
    updateLivePreview();
    debounceSave();
  };

  document.getElementById('form-skills').oninput = (e) => {
    AppState.currentResume.sections.skills = e.target.value.split(',').map(s => s.trim()).filter(s => s.length > 0);
    updateLivePreview();
    debounceSave();
  };

  renderExperienceFields();
  renderEducationFields();
  renderProjectFields();
}

function renderExperienceFields() {
  const container = document.getElementById('experience-fields-container');
  if (!container) return;

  container.innerHTML = AppState.currentResume.sections.experience.map((exp, idx) => `
    <div class="p-4 border rounded bg-gray-50 space-y-3 relative mb-4">
      <button onclick="removeSectionItem('experience', ${idx})" class="absolute top-2 right-2 text-gray-400 hover:text-red-500">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
      </button>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Company</label>
          <input type="text" value="${exp.company}" oninput="updateSectionItem('experience', ${idx}, 'company', this.value)" class="w-full border rounded p-1.5 text-sm">
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Role</label>
          <input type="text" value="${exp.role}" oninput="updateSectionItem('experience', ${idx}, 'role', this.value)" class="w-full border rounded p-1.5 text-sm">
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Duration</label>
          <input type="text" value="${exp.duration}" oninput="updateSectionItem('experience', ${idx}, 'duration', this.value)" placeholder="e.g. 2023 - Present" class="w-full border rounded p-1.5 text-sm">
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-gray-500 uppercase">Description (Bullet points, separate with lines)</label>
        <textarea oninput="updateSectionItem('experience', ${idx}, 'description', this.value)" rows="3" class="w-full border rounded p-1.5 text-sm font-sans">${exp.description}</textarea>
      </div>
    </div>
  `).join('');
}

function renderEducationFields() {
  const container = document.getElementById('education-fields-container');
  if (!container) return;

  container.innerHTML = AppState.currentResume.sections.education.map((edu, idx) => `
    <div class="p-4 border rounded bg-gray-50 space-y-3 relative mb-4">
      <button onclick="removeSectionItem('education', ${idx})" class="absolute top-2 right-2 text-gray-400 hover:text-red-500">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
      </button>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Institution / School</label>
          <input type="text" value="${edu.school}" oninput="updateSectionItem('education', ${idx}, 'school', this.value)" class="w-full border rounded p-1.5 text-sm">
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Degree</label>
          <input type="text" value="${edu.degree}" oninput="updateSectionItem('education', ${idx}, 'degree', this.value)" class="w-full border rounded p-1.5 text-sm">
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-gray-500 uppercase">Duration</label>
        <input type="text" value="${edu.duration}" oninput="updateSectionItem('education', ${idx}, 'duration', this.value)" class="w-full border rounded p-1.5 text-sm">
      </div>
    </div>
  `).join('');
}

function renderProjectFields() {
  const container = document.getElementById('project-fields-container');
  if (!container) return;

  container.innerHTML = AppState.currentResume.sections.projects.map((proj, idx) => `
    <div class="p-4 border rounded bg-gray-50 space-y-3 relative mb-4">
      <button onclick="removeSectionItem('projects', ${idx})" class="absolute top-2 right-2 text-gray-400 hover:text-red-500">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
      </button>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Project Title</label>
          <input type="text" value="${proj.title}" oninput="updateSectionItem('projects', ${idx}, 'title', this.value)" class="w-full border rounded p-1.5 text-sm">
        </div>
        <div>
          <label class="block text-xs font-semibold text-gray-500 uppercase">Technologies Used</label>
          <input type="text" value="${proj.technologies}" oninput="updateSectionItem('projects', ${idx}, 'technologies', this.value)" class="w-full border rounded p-1.5 text-sm">
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-gray-500 uppercase">Description</label>
        <textarea oninput="updateSectionItem('projects', ${idx}, 'description', this.value)" rows="2" class="w-full border rounded p-1.5 text-sm">${proj.description}</textarea>
      </div>
    </div>
  `).join('');
}

window.updateSectionItem = function(section, index, field, value) {
  AppState.currentResume.sections[section][index][field] = value;
  updateLivePreview();
  debounceSave();
};

window.removeSectionItem = function(section, index) {
  AppState.currentResume.sections[section].splice(index, 1);
  if (section === 'experience') renderExperienceFields();
  if (section === 'education') renderEducationFields();
  if (section === 'projects') renderProjectFields();
  updateLivePreview();
  saveStateToStorage();
};

let saveTimeout = null;
function debounceSave() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    // Generate fresh rawText representing current builder form to parse later
    AppState.currentResume.rawText = ResumeParser.convertJSONToText(AppState.currentResume.sections);
    saveStateToStorage();
  }, 1000);
}

/* ==========================================================================
   Live Resume Preview Rendering (Dynamic Template Styles)
   ========================================================================== */
function updateLivePreview() {
  const container = document.getElementById('resume-preview-sheet');
  if (!container) return;

  const data = AppState.currentResume.sections;
  const p = data.personal;

  // Handle template selection layout classes
  container.className = "resume-preview-sheet bg-white p-8 shadow-lg max-w-[21cm] min-h-[29.7cm] mx-auto " + getTemplateClasses();

  // Construct contact details line
  const contacts = [
    p.email ? `<a href="mailto:${p.email}" class="hover:underline">${p.email}</a>` : '',
    p.phone ? `<span>${p.phone}</span>` : '',
    p.address ? `<span>${p.address}</span>` : '',
    p.website ? `<a href="https://${p.website}" target="_blank" class="hover:underline">${p.website}</a>` : '',
    p.linkedin ? `<a href="https://${p.linkedin}" target="_blank" class="hover:underline">LinkedIn</a>` : '',
    p.github ? `<a href="https://${p.github}" target="_blank" class="hover:underline">GitHub</a>` : ''
  ].filter(c => c !== '').join(' | ');

  // Compile sections HTML
  const summaryHTML = data.summary 
    ? `<section class="resume-section mb-6">
        <h2 class="text-sm font-bold border-b border-gray-300 pb-1 mb-2 tracking-wider">Professional Summary</h2>
        <p class="text-xs text-gray-700 text-justify leading-relaxed">${data.summary}</p>
       </section>`
    : '';

  const experienceHTML = data.experience && data.experience.length > 0
    ? `<section class="resume-section mb-6">
        <h2 class="text-sm font-bold border-b border-gray-300 pb-1 mb-2 tracking-wider">Professional Experience</h2>
        ${data.experience.map(exp => `
          <div class="resume-section-item mb-4">
            <div class="flex justify-between font-semibold text-xs text-gray-900">
              <span>${exp.role || 'Role'} @ <span class="font-bold">${exp.company || 'Company'}</span></span>
              <span class="text-gray-500 font-normal">${exp.duration || 'Dates'}</span>
            </div>
            <ul class="list-disc pl-4 text-[11px] text-gray-700 mt-1.5 space-y-1">
              ${(exp.description || '').split('\n').map(bullet => bullet.trim().startsWith('•') ? `<li>${bullet.substring(1).trim()}</li>` : `<li>${bullet.trim()}</li>`).join('')}
            </ul>
          </div>
        `).join('')}
       </section>`
    : '';

  const educationHTML = data.education && data.education.length > 0
    ? `<section class="resume-section mb-6">
        <h2 class="text-sm font-bold border-b border-gray-300 pb-1 mb-2 tracking-wider">Education</h2>
        ${data.education.map(edu => `
          <div class="resume-section-item mb-2">
            <div class="flex justify-between font-semibold text-xs text-gray-900">
              <span>${edu.degree || 'Degree'} - <span class="font-bold">${edu.school || 'School'}</span></span>
              <span class="text-gray-500 font-normal">${edu.duration || 'Dates'}</span>
            </div>
          </div>
        `).join('')}
       </section>`
    : '';

  const projectsHTML = data.projects && data.projects.length > 0
    ? `<section class="resume-section mb-6">
        <h2 class="text-sm font-bold border-b border-gray-300 pb-1 mb-2 tracking-wider">Projects</h2>
        ${data.projects.map(proj => `
          <div class="resume-section-item mb-3">
            <div class="flex justify-between font-semibold text-xs text-gray-900">
              <span><span class="font-bold">${proj.title || 'Project'}</span> ${proj.technologies ? `(${proj.technologies})` : ''}</span>
            </div>
            <p class="text-[11px] text-gray-700 mt-1">${proj.description || ''}</p>
          </div>
        `).join('')}
       </section>`
    : '';

  const skillsHTML = data.skills && data.skills.length > 0
    ? `<section class="resume-section mb-6">
        <h2 class="text-sm font-bold border-b border-gray-300 pb-1 mb-2 tracking-wider">Skills</h2>
        <p class="text-xs text-gray-700 leading-relaxed"><span class="font-semibold">Core Capabilities:</span> ${data.skills.join(', ')}</p>
       </section>`
    : '';

  // Inject content into Preview DOM
  container.innerHTML = `
    <div class="text-center mb-6">
      <h1 class="text-2xl font-bold tracking-tight text-gray-900">${p.name || 'Your Name'}</h1>
      <p class="text-xs text-indigo-600 font-medium tracking-wide mt-1 uppercase">${p.title || 'Profession'}</p>
      <div class="text-[10px] text-gray-500 mt-2 space-y-1">
        <div>${contacts}</div>
      </div>
    </div>
    ${summaryHTML}
    ${experienceHTML}
    ${skillsHTML}
    ${projectsHTML}
    ${educationHTML}
  `;
}

function getTemplateClasses() {
  switch (AppState.activeTemplate) {
    case 'minimal':
      return 'font-serif text-gray-800 leading-relaxed';
    case 'elegant':
      return 'font-mono tracking-tight text-gray-900 bg-slate-50 border-t-8 border-indigo-700';
    case 'modern':
    default:
      return 'font-sans text-gray-900';
  }
}

/* ==========================================================================
   Career Consultant Chatbot Panel
   ========================================================================== */
function setupChatbot() {
  const sendBtn = document.getElementById('chat-send-btn');
  const chatInput = document.getElementById('chat-input');
  
  if (sendBtn && chatInput) {
    const handleSend = async () => {
      const text = chatInput.value.trim();
      if (!text) return;
      
      chatInput.value = '';
      appendMessage('user', text);
      
      const responseEl = appendMessage('assistant', '<span class="pulse-animation">Typing consulting recommendation...</span>');

      try {
        let aiRespText = '';
        if (AppState.geminiApiKey) {
          // Construct rich context prompt for Gemini API
          const fullPrompt = `You are a professional Executive Resume Consultant.
The user is asking: "${text}"

Context information:
Resume content:
"""
${AppState.currentResume.rawText || '(No resume uploaded yet)'}
"""

Target Job Description:
"""
${AppState.targetJobDescription || '(No job description provided yet)'}
"""

Provide a helpful, precise answer in Markdown format. Keep your response practical and action-oriented. Suggest exact words or formatting strategies.`;
          
          aiRespText = await AIEngine.askGemini(AppState.geminiApiKey, fullPrompt);
        } else {
          // Run local rule engine
          aiRespText = AIEngine.generateLocalResponse(text, AppState.currentResume.rawText, AppState.targetJobDescription);
        }
        
        responseEl.innerHTML = marked.parse ? marked.parse(aiRespText) : aiRespText.replace(/\n/g, '<br>');
      } catch (err) {
        responseEl.innerHTML = `<span class="text-red-500">Error: ${err.message}. Ensure your API key is correct or disable it in settings to use offline mode.</span>`;
      }
    };

    sendBtn.addEventListener('click', handleSend);
    chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleSend();
    });
  }
  
  // Interactive optimization wizards inside chat
  document.getElementById('wizard-xyz-btn')?.addEventListener('click', () => {
    appendMessage('assistant', "### Google X-Y-Z Bullet Optimizer\nEnter a weak bullet point below starting with `optimize:`. For example:\n`optimize: did database querying and bug fixing`.");
  });

  document.getElementById('wizard-audit-btn')?.addEventListener('click', async () => {
    if (!AppState.currentResume.rawText || !AppState.targetJobDescription) {
      appendMessage('assistant', "Please ensure you have both uploaded your Resume and entered a Job Description in the Analyzer tab to run a gap analysis audit.");
      return;
    }
    
    appendMessage('user', "Generate deep LLM match audit.");
    const respEl = appendMessage('assistant', '<span class="pulse-animation">AI Consultant is reading resume and job description profiles...</span>');
    
    if (AppState.geminiApiKey) {
      try {
        const auditText = await AIEngine.analyzeWithAI(AppState.geminiApiKey, AppState.currentResume.rawText, AppState.targetJobDescription);
        respEl.innerHTML = marked.parse(auditText);
      } catch (err) {
        respEl.innerHTML = `<span class="text-red-500">LLM Audit Failed: ${err.message}</span>`;
      }
    } else {
      respEl.innerHTML = `### ATS Gap Analysis (Local Run)\n\n` + 
        `* Missing Skills count: **${AppState.analysisReport?.keywords.missing.length || 0}**\n` +
        `* Match Score: **${AppState.analysisReport?.overallScore || 0}%**\n\n` +
        `*Add your Gemini API Key in the settings sidebar to generate deep human-like rewrites and custom bullet templates!*`;
    }
  });
}

function appendMessage(sender, text) {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = `flex ${sender === 'user' ? 'justify-end' : 'justify-start'} mb-4`;
  
  const innerDiv = document.createElement('div');
  innerDiv.className = `max-w-xl rounded-lg p-3 text-sm shadow ${sender === 'user' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-800'}`;
  innerDiv.innerHTML = text;
  
  msgDiv.appendChild(innerDiv);
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
  
  return innerDiv;
}

/* ==========================================================================
   Settings Panel (API Key Management)
   ========================================================================== */
function setupSettings() {
  const keyInput = document.getElementById('api-key-input');
  const saveKeyBtn = document.getElementById('save-key-btn');

  if (saveKeyBtn && keyInput) {
    saveKeyBtn.addEventListener('click', () => {
      AppState.geminiApiKey = keyInput.value.trim();
      saveStateToStorage();
      showNotification('Gemini API key updated successfully.', 'success');
      
      const connectionStatus = document.getElementById('api-status-label');
      if (connectionStatus) {
        if (AppState.geminiApiKey) {
          connectionStatus.innerHTML = '<span class="text-green-600 font-semibold flex items-center gap-1"><span class="h-2 w-2 bg-green-500 rounded-full inline-block"></span> AI Mode Connected</span>';
        } else {
          connectionStatus.innerHTML = '<span class="text-gray-500 flex items-center gap-1"><span class="h-2 w-2 bg-gray-400 rounded-full inline-block"></span> Offline Rule Engine</span>';
        }
      }
    });
  }
}

/* ==========================================================================
   UI Toast Notification System
   ========================================================================== */
function showNotification(message, type = 'success') {
  const container = document.getElementById('toast-container') || createToastContainer();
  const toast = document.createElement('div');
  
  const bg = type === 'success' ? 'bg-green-500' : (type === 'error' ? 'bg-red-500' : 'bg-indigo-500');
  toast.className = `text-white px-4 py-2.5 rounded shadow-lg text-sm font-semibold transition-all duration-300 transform translate-y-2 opacity-0 flex items-center gap-2 ${bg}`;
  toast.innerHTML = message;
  
  container.appendChild(toast);
  
  // Animate in
  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 50);

  // Animate out
  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}

function createToastContainer() {
  const container = document.createElement('div');
  container.id = 'toast-container';
  container.className = 'fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none no-print';
  document.body.appendChild(container);
  return container;
}
