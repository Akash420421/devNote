/* ── AI Chat Controller ────────────────────────────────────── */
const AiChat = {
    messages: [],
    isStreaming: false,
    currentStreamContent: '',
    activeModel: 'Groq',
    currentProvider: '',
    attachedImage: null,
    currentConversationId: null,
    _chatHistory: [],

    init() {
        this.bindEvents();
        this.setupStreamListeners();
        this._chatHistory = this._getLocalChats();
        
        // Setup marked and highlight.js
        if (window.marked) {
            const renderer = new window.marked.Renderer();
            renderer.code = function(code, lang) {
                const language = lang || 'text';
                let highlighted = code;
                if (window.hljs) {
                    try {
                        highlighted = language === 'text' 
                            ? window.hljs.highlightAuto(code).value
                            : window.hljs.highlight(code, { language }).value;
                    } catch(e) {
                        highlighted = code; // fallback
                    }
                }
                return `<div class="code-block">
                <div class="code-block-header">
                    <span class="code-block-lang">${language}</span>
                    <div class="code-block-actions">
                        <button class="code-block-btn copy-btn" title="Copy"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg> Copy</button>
                    </div>
                </div>
                <pre class="code-block-code hljs">${highlighted}</pre>
            </div>`;
            };
            window.marked.setOptions({ renderer: renderer, breaks: true });
        }
    },

    bindEvents() {
        const sendBtn = document.getElementById('aiSendBtn');
        const input = document.getElementById('aiInput');

        if (sendBtn) sendBtn.addEventListener('click', () => this.send());

        if (input) {
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.send();
                }
            });
            input.addEventListener('input', () => {
                input.style.height = 'auto';
                input.style.height = Math.min(input.scrollHeight, 180) + 'px';
            });
        }

        // Quick actions
        document.querySelectorAll('.ai-quick-action').forEach(btn => {
            btn.addEventListener('click', () => {
                const prompt = btn.dataset.prompt;
                if (prompt && input) {
                    input.value = prompt;
                    input.style.height = 'auto';
                    input.style.height = Math.min(input.scrollHeight, 180) + 'px';
                    this.send();
                }
            });
        });

        // File upload
        const addFileBtn = document.getElementById('aiAddFileBtn');
        const fileInput = document.getElementById('aiFileInput');
        if (addFileBtn) addFileBtn.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            if (fileInput) fileInput.click();
        });
        if (fileInput) fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

        // Drag & Drop
        const inputArea = document.querySelector('.ai-input-area');
        if (inputArea) {
            ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
                inputArea.addEventListener(eventName, preventDefaults, false);
            });
            function preventDefaults(e) {
                e.preventDefault();
                e.stopPropagation();
            }

            inputArea.addEventListener('dragenter', () => inputArea.classList.add('drag-active'));
            inputArea.addEventListener('dragleave', () => inputArea.classList.remove('drag-active'));
            inputArea.addEventListener('drop', (e) => {
                inputArea.classList.remove('drag-active');
                const dt = e.dataTransfer;
                const files = dt.files;
                if (files && files.length > 0) {
                    this.handleFileSelect({ target: { files: files } });
                }
            });
        }

        // Model selection
        const modelBtn = document.getElementById('aiModelBtn');
        if (modelBtn) modelBtn.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            this.togglePopover('modelPopover');
        });

        document.querySelectorAll('.ai-popover-item[data-model]').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                this.selectModel(item.dataset.model);
            });
        });

        // Voice
        const micBtn = document.getElementById('aiMicBtn');
        if (micBtn) micBtn.addEventListener('click', () => this.showToast('Voice input coming soon'));

        // New Chat
        const newChatBtn = document.getElementById('aiNewChatBtn');
        if (newChatBtn) newChatBtn.addEventListener('click', () => this.newChat());

        // Old Chats
        const oldChatsBtn = document.getElementById('aiOldChatsBtn');
        if (oldChatsBtn) oldChatsBtn.addEventListener('click', () => this.toggleChatHistory());

        // Chat history close
        const historyCloseBtn = document.getElementById('aiChatHistoryCloseBtn');
        if (historyCloseBtn) historyCloseBtn.addEventListener('click', () => this.closeChatHistory());

        // Close popovers on outside click
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.ai-model-wrap')) {
                document.querySelectorAll('.ai-popover').forEach(p => p.classList.add('hidden'));
            }
        });
    },

    setupStreamListeners() {
        if (!window.api || !window.api.ai) return;
        window.api.ai.onChunk((chunk) => this.handleChunk(chunk));
        window.api.ai.onDone(() => this.handleStreamDone());
        window.api.ai.onError((error) => this.handleStreamError(error));
        window.api.ai.onProviderInfo((info) => { this.currentProvider = info; });
    },

    // ═══════════════════════════════════════════════════════════
    // SEND MESSAGE
    // ═══════════════════════════════════════════════════════════
    send() {
        const input = document.getElementById('aiInput');
        const sendBtn = document.getElementById('aiSendBtn');
        const text = (input ? input.value.trim() : '');

        if (!text && !this.attachedImage) return;
        if (this.isStreaming) return;

        // Disable input and button while streaming
        if (input) input.disabled = true;
        if (sendBtn) {
            sendBtn.disabled = true;
            sendBtn.classList.add('disabled');
        }

        const welcome = document.getElementById('aiWelcome');
        if (welcome) welcome.style.display = 'none';

        const userMsg = { role: 'user', content: text || 'Analyze this image' };

        let imageData = null;
        if (this.attachedImage) {
            imageData = { base64: this.attachedImage.base64, mime: this.attachedImage.mime };
        }

        this.addMessageToUI('user', text, this.attachedImage ? this.attachedImage.dataUrl : null);
        this.messages.push(userMsg);

        if (input) { input.value = ''; input.style.height = 'auto'; }
        this.clearImagePreview();

        // ── System Prompt ──
        let systemPrompt = `You are devNotes AI, an intelligent assistant inside a developer note-taking app.

IMPORTANT RULES:
- Respond naturally and conversationally. Talk like a helpful friend, not a code generator.
- Do NOT write code unless the user explicitly asks for code. If someone asks "what is React?", explain it in words, don't write a React app.
- When the user DOES ask for code, provide clean, well-commented code with proper syntax highlighting.
- Use Markdown formatting: **bold** for emphasis, bullet lists for clarity, headings for structure.
- Keep responses concise. Don't over-explain simple things.

You can help with:
- Answering any question on any topic
- Software development advice, debugging, architecture
- Project planning, roadmaps, task breakdowns
- Organizing ideas and summarizing content
- Writing emails, docs, and creative content

Be warm, direct, and helpful. Match the user's energy and language.`;

        if (imageData) {
            systemPrompt += '\n\nThe user attached an image. Analyze it: describe contents, extract text (OCR), identify elements, answer questions.';
        }

        const fullMessages = [
            { role: 'system', content: systemPrompt },
            ...this.messages
        ];

        this.isStreaming = true;
        this.currentStreamContent = '';
        this.addTypingIndicator();

        try {
            window.api.ai.stream(fullMessages, this.activeModel, imageData);
        } catch (err) {
            this.handleStreamError(err.message || 'Stream failed');
        }
    },

    // ═══════════════════════════════════════════════════════════
    // STREAMING
    // ═══════════════════════════════════════════════════════════
    handleChunk(chunk) {
        if (!this.isStreaming) return;

        const typing = document.querySelector('.ai-typing-container');
        if (typing) typing.remove();

        this.currentStreamContent += chunk;

        let msgEl = document.getElementById('ai-streaming-msg');
        if (!msgEl) {
            msgEl = this.createMessageElement('assistant', '');
            msgEl.id = 'ai-streaming-msg';
            document.getElementById('aiMessages').appendChild(msgEl);
        }

        const contentEl = msgEl.querySelector('.ai-msg-content');
        if (contentEl) contentEl.innerHTML = this.parseMarkdown(this.currentStreamContent);

        this.autoScroll();
    },

    handleStreamDone() {
        this.isStreaming = false;
        this.enableInput();

        const typing = document.querySelector('.ai-typing-container');
        if (typing) typing.remove();

        const msgEl = document.getElementById('ai-streaming-msg');
        if (msgEl) {
            msgEl.removeAttribute('id');
            const contentEl = msgEl.querySelector('.ai-msg-content');
            if (contentEl) {
                contentEl.innerHTML = this.parseMarkdown(this.currentStreamContent);
                this.attachCodeBlockActions(contentEl);
            }
        }

        if (this.currentStreamContent) {
            this.messages.push({ role: 'assistant', content: this.currentStreamContent });
        }

        // Auto-save after every AI response
        this.saveCurrentChat();

        this.currentStreamContent = '';
        this.autoScroll();
    },

    handleStreamError(error) {
        this.isStreaming = false;
        this.enableInput();

        const typing = document.querySelector('.ai-typing-container');
        if (typing) typing.remove();
        this.addMessageToUI('assistant', `Error: ${error}. Please try again.`);
        this.currentStreamContent = '';
    },

    enableInput() {
        const input = document.getElementById('aiInput');
        const sendBtn = document.getElementById('aiSendBtn');
        if (input) {
            input.disabled = false;
            // Focus back on input
            setTimeout(() => input.focus(), 50);
        }
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.classList.remove('disabled');
        }
    },

    // ═══════════════════════════════════════════════════════════
    // UI HELPERS
    // ═══════════════════════════════════════════════════════════
    addMessageToUI(role, content, imageUrl) {
        const messagesEl = document.getElementById('aiMessages');
        if (!messagesEl) return;
        const msgEl = this.createMessageElement(role, content, imageUrl);
        messagesEl.appendChild(msgEl);
        if (role === 'assistant') this.attachCodeBlockActions(msgEl.querySelector('.ai-msg-content'));
        this.autoScroll();
    },

    createMessageElement(role, content, imageUrl) {
        const div = document.createElement('div');
        div.className = `ai-msg ${role}`;
        let imageHtml = imageUrl ? `<img src="${imageUrl}" class="ai-msg-image" alt="Attached" />` : '';
        div.innerHTML = `
            <div class="ai-msg-avatar">${role === 'assistant' ? 'AI' : 'U'}</div>
            <div class="ai-msg-body">
                ${imageHtml}
                <div class="ai-msg-content">${this.parseMarkdown(content)}</div>
            </div>`;
        return div;
    },

    addTypingIndicator() {
        const messagesEl = document.getElementById('aiMessages');
        if (!messagesEl) return;
        const div = document.createElement('div');
        div.className = 'ai-msg assistant ai-typing-container';
        div.innerHTML = `
            <div class="ai-msg-avatar">AI</div>
            <div class="ai-msg-body">
                <div class="ai-typing">
                    <div class="ai-typing-dot"></div>
                    <div class="ai-typing-dot"></div>
                    <div class="ai-typing-dot"></div>
                </div>
            </div>`;
        messagesEl.appendChild(div);
        this.autoScroll();
    },

    autoScroll() {
        const el = document.getElementById('aiMessages');
        if (!el) return;
        const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
        if (nearBottom || this.isStreaming) {
            el.scrollTop = el.scrollHeight;
        }
    },

    // ═══════════════════════════════════════════════════════════
    // FILE UPLOAD / IMAGE
    // ═══════════════════════════════════════════════════════════
    handleFileSelect(e) {
        const file = e.target.files[0];
        if (!file) return;

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                const dataUrl = ev.target.result;
                this.attachedImage = {
                    base64: dataUrl.split(',')[1],
                    mime: file.type,
                    name: file.name,
                    dataUrl: dataUrl
                };
                this.showImagePreview();
                this.showToast(`Image "${file.name}" attached`);
            };
            reader.readAsDataURL(file);
        } else {
            const reader = new FileReader();
            reader.onload = (ev) => {
                const input = document.getElementById('aiInput');
                if (input) {
                    input.value += `\n--- ${file.name} ---\n${ev.target.result}\n---\n`;
                    input.style.height = 'auto';
                    input.style.height = Math.min(input.scrollHeight, 180) + 'px';
                }
                this.showToast(`File "${file.name}" attached`);
            };
            reader.readAsText(file);
        }
        e.target.value = '';
    },

    showImagePreview() {
        this.clearImagePreview();
        const inputArea = document.querySelector('.ai-input-area');
        if (!inputArea || !this.attachedImage) return;

        const preview = document.createElement('div');
        preview.className = 'ai-image-preview';
        preview.id = 'aiImagePreview';
        preview.innerHTML = `
            <img src="${this.attachedImage.dataUrl}" alt="Preview" />
            <div class="ai-image-preview-info">
                <strong>${this.attachedImage.name}</strong>
                <span>Ready to send</span>
            </div>
            <button class="ai-image-preview-remove" type="button">&times;</button>`;
        preview.querySelector('.ai-image-preview-remove').addEventListener('click', () => this.clearImagePreview());

        const wrapper = inputArea.querySelector('.ai-input-wrapper');
        if (wrapper) inputArea.insertBefore(preview, wrapper);
    },

    clearImagePreview() {
        this.attachedImage = null;
        const p = document.getElementById('aiImagePreview');
        if (p) p.remove();
    },

    // ═══════════════════════════════════════════════════════════
    // MODEL SELECTION
    // ═══════════════════════════════════════════════════════════
    selectModel(model) {
        const names = { 'kimi': 'Kimi', 'groq': 'Groq', 'gemini': 'Gemini' };
        this.activeModel = names[model] || model;

        const el = document.getElementById('currentModelName');
        if (el) el.textContent = this.activeModel;

        document.querySelectorAll('.ai-popover-item[data-model]').forEach(item => {
            item.classList.toggle('active', item.dataset.model === model);
        });

        const input = document.getElementById('aiInput');
        if (input) input.placeholder = `Ask ${this.activeModel}...`;

        document.getElementById('modelPopover')?.classList.add('hidden');
        this.showToast(`Model: ${this.activeModel}`);
    },

    togglePopover(id) {
        const popover = document.getElementById(id);
        if (!popover) return;
        const isHidden = popover.classList.contains('hidden');
        document.querySelectorAll('.ai-popover').forEach(p => p.classList.add('hidden'));
        if (isHidden) popover.classList.remove('hidden');
    },

    // ═══════════════════════════════════════════════════════════
    // NEW CHAT
    // ═══════════════════════════════════════════════════════════
    newChat() {
        // Save current chat before starting new
        if (this.messages.length > 0) {
            this.saveCurrentChat();
        }

        this.messages = [];
        this.currentStreamContent = '';
        this.currentConversationId = null;
        this.isStreaming = false;

        const messagesEl = document.getElementById('aiMessages');
        if (messagesEl) messagesEl.innerHTML = '';

        const welcome = document.getElementById('aiWelcome');
        if (welcome) welcome.style.display = '';

        const input = document.getElementById('aiInput');
        if (input) { input.value = ''; input.style.height = 'auto'; }
        this.clearImagePreview();

        // Refresh old chats panel immediately
        this.loadChatHistory().then(() => this.renderChatHistory());

        this.showToast('New chat started');
    },

    // ═══════════════════════════════════════════════════════════
    // SUPABASE CHAT PERSISTENCE
    // ═══════════════════════════════════════════════════════════
    _getUser() {
        if (typeof supabaseClient === 'undefined') return null;
        return supabaseClient.auth.getUser().then(r => r.data?.user).catch(() => null);
    },

    async saveCurrentChat() {
        if (this.messages.length === 0) return;

        const user = await this._getUser();
        if (!user) {
            // Fallback: save to localStorage if no user
            this._saveToLocalStorage();
            return;
        }

        try {
            const firstUserMsg = this.messages.find(m => m.role === 'user');
            const title = firstUserMsg ? firstUserMsg.content.substring(0, 80) : 'New Chat';
            const now = new Date().toISOString();

            if (this.currentConversationId) {
                // Update existing conversation
                await supabaseClient
                    .from('chat_conversations')
                    .update({ title, updated_at: now })
                    .eq('id', this.currentConversationId);

                // Replace all messages (simpler than diffing)
                await supabaseClient
                    .from('chat_messages')
                    .delete()
                    .eq('conversation_id', this.currentConversationId);
            } else {
                // Create new conversation
                const convId = 'conv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
                const { error } = await supabaseClient
                    .from('chat_conversations')
                    .insert({ id: convId, user_id: user.id, title, created_at: now, updated_at: now });

                if (error) {
                    console.warn('Supabase save failed, using localStorage:', error.message);
                    this._saveToLocalStorage();
                    return;
                }
                this.currentConversationId = convId;
            }

            // Insert all messages
            const rows = this.messages.map((m, i) => ({
                conversation_id: this.currentConversationId,
                role: m.role,
                content: m.content
            }));

            await supabaseClient.from('chat_messages').insert(rows);

            // Refresh history list
            this.loadChatHistory().then(() => this.renderChatHistory());

        } catch (err) {
            console.warn('Supabase error, fallback to localStorage:', err.message);
            this._saveToLocalStorage();
        }
    },

    async loadChatHistory() {
        const user = await this._getUser();
        if (!user) {
            // Load from localStorage if no user
            this._chatHistory = this._getLocalChats();
            return;
        }

        try {
            const { data, error } = await supabaseClient
                .from('chat_conversations')
                .select('id, title, created_at, updated_at')
                .eq('user_id', user.id)
                .order('updated_at', { ascending: false })
                .limit(50);

            if (error) {
                console.warn('Load from Supabase failed:', error.message);
                this._chatHistory = this._getLocalChats();
                return;
            }

            this._chatHistory = data || [];
        } catch (err) {
            console.warn('Load history error:', err.message);
            this._chatHistory = this._getLocalChats();
        }
    },

    async loadConversation(conversationId) {
        this.messages = [];
        const messagesEl = document.getElementById('aiMessages');
        if (messagesEl) messagesEl.innerHTML = '';

        const welcome = document.getElementById('aiWelcome');
        if (welcome) welcome.style.display = 'none';

        this.currentConversationId = conversationId;

        // Try Supabase first
        const user = await this._getUser();
        if (user) {
            try {
                const { data, error } = await supabaseClient
                    .from('chat_messages')
                    .select('role, content')
                    .eq('conversation_id', conversationId)
                    .order('created_at', { ascending: true });

                if (!error && data) {
                    for (const msg of data) {
                        this.messages.push({ role: msg.role, content: msg.content });
                        this.addMessageToUI(msg.role, msg.content);
                    }
                    this.autoScroll();
                    return;
                }
            } catch (err) {
                console.warn('Load conversation from Supabase failed:', err.message);
            }
        }

        // Fallback: load from localStorage
        const local = this._getLocalChats().find(c => c.id === conversationId);
        if (local && local.messages) {
            for (const msg of local.messages) {
                this.messages.push({ role: msg.role, content: msg.content });
                this.addMessageToUI(msg.role, msg.content);
            }
            this.autoScroll();
        }
    },

    async deleteConversation(conversationId) {
        const user = await this._getUser();
        if (user) {
            try {
                await supabaseClient.from('chat_messages').delete().eq('conversation_id', conversationId);
                await supabaseClient.from('chat_conversations').delete().eq('id', conversationId);
            } catch (e) { /* silent */ }
        }
        // Also remove from localStorage
        const local = this._getLocalChats().filter(c => c.id !== conversationId);
        localStorage.setItem('devnotes_chats', JSON.stringify(local));

        if (this.currentConversationId === conversationId) {
            this.newChat();
        }
        this.loadChatHistory().then(() => this.renderChatHistory());
    },

    // ── localStorage fallback ──
    _getLocalChats() {
        try { return JSON.parse(localStorage.getItem('devnotes_chats') || '[]'); }
        catch { return []; }
    },

    _saveToLocalStorage() {
        const firstUserMsg = this.messages.find(m => m.role === 'user');
        const title = firstUserMsg ? firstUserMsg.content.substring(0, 80) : 'New Chat';
        const now = new Date().toISOString();
        let chats = this._getLocalChats();

        if (this.currentConversationId) {
            const idx = chats.findIndex(c => c.id === this.currentConversationId);
            if (idx !== -1) {
                chats[idx].title = title;
                chats[idx].messages = [...this.messages];
                chats[idx].updated_at = now;
            } else {
                chats.unshift({ id: this.currentConversationId, title, messages: [...this.messages], created_at: now, updated_at: now });
            }
        } else {
            this.currentConversationId = 'local_' + Date.now();
            chats.unshift({ id: this.currentConversationId, title, messages: [...this.messages], created_at: now, updated_at: now });
        }

        localStorage.setItem('devnotes_chats', JSON.stringify(chats.slice(0, 50)));
        this._chatHistory = chats.slice(0, 50);
        this.renderChatHistory();
    },

    // ═══════════════════════════════════════════════════════════
    // OLD CHATS PANEL
    // ═══════════════════════════════════════════════════════════
    async toggleChatHistory() {
        const panel = document.getElementById('aiChatHistoryPanel');
        if (!panel) return;

        if (panel.classList.contains('hidden')) {
            await this.loadChatHistory();
            this.renderChatHistory();
            panel.classList.remove('hidden');
        } else {
            panel.classList.add('hidden');
        }
    },

    closeChatHistory() {
        const panel = document.getElementById('aiChatHistoryPanel');
        if (panel) panel.classList.add('hidden');
    },

    renderChatHistory() {
        const list = document.getElementById('aiChatHistoryList');
        if (!list) return;

        if (!this._chatHistory || this._chatHistory.length === 0) {
            list.innerHTML = `
                <div style="padding:32px 20px;text-align:center;">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" stroke-width="1.5" style="margin-bottom:12px;opacity:0.4;">
                        <circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/>
                    </svg>
                    <div style="color:var(--text-tertiary);font-size:13px;line-height:1.5;">No saved chats yet.<br>Your conversations will appear here.</div>
                </div>`;
            return;
        }

        list.innerHTML = '';
        this._chatHistory.forEach(chat => {
            const item = document.createElement('div');
            item.className = 'ai-chat-history-item';
            if (chat.id === this.currentConversationId) item.classList.add('active');

            const d = new Date(chat.updated_at || chat.created_at);
            const time = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) +
                ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

            const title = (chat.title || 'Untitled').substring(0, 55);

            item.innerHTML = `
                <div class="ai-chat-history-row">
                    <div class="ai-chat-history-info">
                        <div class="ai-chat-history-title">${title}</div>
                        <div class="ai-chat-history-time">${time}</div>
                    </div>
                    <button class="ai-chat-history-delete" title="Delete" type="button">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3,6 5,6 21,6"/><path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2v2"/>
                        </svg>
                    </button>
                </div>`;

            // Click on item to load
            item.querySelector('.ai-chat-history-info').addEventListener('click', () => {
                this.loadConversation(chat.id);
                this.closeChatHistory();
            });

            // Click delete
            item.querySelector('.ai-chat-history-delete').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteConversation(chat.id);
            });

            list.appendChild(item);
        });
    },

    // ═══════════════════════════════════════════════════════════
    // MARKDOWN PARSER
    // ═══════════════════════════════════════════════════════════
    parseMarkdown(text) {
        if (!text) return '';
        if (window.marked) {
            // Using marked.parse directly
            return window.marked.parse(text);
        }
        return text;
    },

    attachCodeBlockActions(contentEl) {
        if (!contentEl) return;

        contentEl.querySelectorAll('.copy-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const code = btn.closest('.code-block').querySelector('.code-block-code');
                navigator.clipboard.writeText(code.textContent);
                btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20,6 9,17 4,12"></polyline></svg> Copied';
                setTimeout(() => {
                    btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg> Copy';
                }, 2000);
            });
        });
    },

    // ═══════════════════════════════════════════════════════════
    // TOAST
    // ═══════════════════════════════════════════════════════════
    showToast(message) {
        const existing = document.querySelector('.ai-toast');
        if (existing) existing.remove();
        const toast = document.createElement('div');
        toast.className = 'ai-toast';
        toast.textContent = message;
        document.body.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }
};
