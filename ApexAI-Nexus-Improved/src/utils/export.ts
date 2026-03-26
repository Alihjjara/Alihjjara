// src/utils/export.ts
import type { ChatSession } from '../types';
import { marked } from 'marked';
import { isRTL } from './markdown';

export function exportToJSON(session: ChatSession): void {
  const blob = new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nexus-chat-${session.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToPDF(session: ChatSession): void {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to export to PDF.');
    return;
  }

  const messagesHtml = session.messages
    .filter(m => m.role !== 'system')
    .map(msg => {
      const rtl = isRTL(msg.content);
      const renderedContent = marked.parse(msg.content);
      return `
        <div class="message ${msg.role} ${rtl ? 'rtl' : ''}" dir="${rtl ? 'rtl' : 'ltr'}">
          <div class="role">${msg.role === 'user' ? '👤 You' : '🤖 ApexAI Nexus'}</div>
          <div class="content markdown-body">${renderedContent}</div>
        </div>
      `;
    })
    .join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${session.title} - Export</title>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.2.0/github-markdown-dark.min.css">
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Noto+Sans+Arabic:wght@400;700&display=swap');
        
        body {
          font-family: 'Inter', 'Noto Sans Arabic', system-ui, -apple-system, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 900px;
          margin: 0 auto;
          padding: 40px 20px;
          background-color: #fff;
        }
        .header {
          border-bottom: 2px solid #f0f0f0;
          padding-bottom: 20px;
          margin-bottom: 30px;
          text-align: center;
        }
        .header h1 {
          margin: 0 0 10px 0;
          font-size: 28px;
          color: #1a1a1a;
        }
        .header p {
          margin: 0;
          color: #666;
          font-size: 14px;
        }
        .message {
          margin-bottom: 30px;
          padding: 20px;
          border-radius: 12px;
          border: 1px solid #f0f0f0;
        }
        .message.user {
          background-color: #f8fbff;
          border-left: 5px solid #3b82f6;
        }
        .message.assistant {
          background-color: #f9fafb;
          border-left: 5px solid #10b981;
        }
        .message.rtl {
          border-left: none;
          border-right: 5px solid;
        }
        .message.user.rtl { border-right-color: #3b82f6; }
        .message.assistant.rtl { border-right-color: #10b981; }
        
        .role {
          font-weight: bold;
          margin-bottom: 12px;
          font-size: 14px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .user .role { color: #2563eb; }
        .assistant .role { color: #059669; }
        
        .content {
          font-size: 15px;
        }
        
        /* Override github-markdown-css for print */
        .markdown-body {
          background-color: transparent !important;
          color: inherit !important;
          font-size: 15px !important;
        }
        .markdown-body pre {
          background-color: #f6f8fa !important;
          border: 1px solid #e1e4e8 !important;
        }
        .markdown-body code {
          background-color: rgba(175, 184, 193, 0.2) !important;
        }
        
        @media print {
          body { padding: 0; }
          .message { page-break-inside: avoid; }
          .header { border-bottom-color: #000; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${session.title}</h1>
        <p>Exported from ApexAI Nexus Hub • ${new Date().toLocaleString()}</p>
      </div>
      ${messagesHtml}
      <script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
            setTimeout(() => window.close(), 500);
          }, 500);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}

export function exportToMarkdown(session: ChatSession): void {
  let markdown = `# ${session.title}\n\n`;
  markdown += `*Exported: ${new Date().toLocaleString()}*\n\n---\n\n`;

  for (const msg of session.messages) {
    if (msg.role === 'system') continue;
    
    const roleName = msg.role === 'user' ? '👤 **You**' : '🤖 **ApexAI Nexus**';
    markdown += `### ${roleName}\n\n`;
    markdown += `${msg.content}\n\n`;
    markdown += `---\n\n`;
  }

  const blob = new Blob([markdown], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nexus-chat-${session.id}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importFromJSON(file: File): Promise<ChatSession> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const session = JSON.parse(e.target?.result as string);
        resolve(session);
      } catch {
        reject(new Error('Invalid JSON file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
