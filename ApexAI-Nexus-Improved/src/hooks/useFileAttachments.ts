// src/hooks/useFileAttachments.ts
import { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { get, set } from 'idb-keyval';
import type { Attachment } from '../types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

function compressImage(base64: string, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = `data:${mimeType};base64,${base64}`;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      const maxDim = 1024;

      if (width > height) {
        if (width > maxDim) {
          height *= maxDim / width;
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width *= maxDim / height;
          height = maxDim;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
      resolve(compressedBase64);
    };
    img.onerror = () => resolve(base64);
  });
}

const MIME_TYPE_MAP: Record<string, string> = {
  js: 'text/javascript',
  jsx: 'text/javascript',
  ts: 'text/javascript',
  tsx: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  json: 'application/json',
  md: 'text/markdown',
  py: 'text/x-python',
  java: 'text/x-java',
  c: 'text/x-c',
  cpp: 'text/x-c',
  h: 'text/x-c',
  hpp: 'text/x-c',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
};

function getMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_TYPE_MAP[ext] || 'text/plain';
}

export function useFileAttachments() {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isAttachmentsLoaded, setIsAttachmentsLoaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load unsent attachments from IndexedDB
  useEffect(() => {
    get('nexus-unsent-attachments').then((val) => {
      if (val) setAttachments(val);
      setIsAttachmentsLoaded(true);
    }).catch(console.error);
  }, []);

  // Persist unsent attachments
  useEffect(() => {
    if (isAttachmentsLoaded) {
      set('nexus-unsent-attachments', attachments).catch(err =>
        console.error('Failed to save attachments to IndexedDB', err)
      );
    }
  }, [attachments, isAttachmentsLoaded]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newAttachments: Attachment[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (file.size > 20 * 1024 * 1024) {
        alert(`File ${file.name} is too large (>20MB).`);
        continue;
      }

      if (
        file.name.toLowerCase().endsWith('.zip') ||
        file.type === 'application/zip' ||
        file.type === 'application/x-zip-compressed'
      ) {
        try {
          const zip = new JSZip();
          const zipContent = await zip.loadAsync(file);

          for (const [filename, zipEntry] of Object.entries(zipContent.files)) {
            if (!zipEntry.dir) {
              const content = await zipEntry.async('base64');
              newAttachments.push({
                id: generateId(),
                name: filename,
                mimeType: getMimeType(filename),
                data: content,
              });
            }
          }
        } catch (error) {
          console.error('Error unzipping file:', error);
          alert(`Failed to extract ${file.name}. It might be corrupted or unsupported.`);
        }
        continue;
      }

      const reader = new FileReader();
      let data = await new Promise<string>((resolve) => {
        reader.onload = () => {
          const result = reader.result as string;
          const base64 = result.split(',')[1];
          resolve(base64);
        };
        reader.readAsDataURL(file);
      });

      let mimeType = file.type;
      if (file.type.startsWith('image/')) {
        data = await compressImage(data, file.type);
        mimeType = 'image/jpeg';
      }

      newAttachments.push({
        id: generateId(),
        name: file.name,
        mimeType,
        data,
      });
    }

    setAttachments(prev => [...prev, ...newAttachments]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clearAttachments = () => setAttachments([]);

  return {
    attachments,
    setAttachments,
    fileInputRef,
    handleFileSelect,
    clearAttachments,
  };
}
