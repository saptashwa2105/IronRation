import React from 'react';

/**
 * Clean, XSS-safe Markdown renderer for RationAI responses.
 * Renders headings, bullet lists, numbered lists, inline bold, italic, and code
 * as native React elements without leaving raw markdown symbols visible.
 */

function stripDanglingTokens(segment) {
  return segment
    .replace(/\*\*/g, '')
    .replace(/__/g, '');
}

function renderInline(text, keyPrefix = 'inl') {
  if (!text) return null;

  // Tokenize inline code (`...`), bold (**...** or __...__), and italic (*...*)
  const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g;
  const nodes = [];
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(stripDanglingTokens(text.slice(lastIndex, match.index)));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1 py-0.5 rounded bg-surface-container-high dark:bg-[#232a1f] text-on-surface dark:text-[#d7f3b5] font-mono text-[11.5px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-on-surface dark:text-[#f7faf2]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {stripDanglingTokens(token.slice(1, -1))}
        </em>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(stripDanglingTokens(text.slice(lastIndex)));
  }

  return nodes;
}

export default function ChatMarkdown({ text }) {
  if (!text || typeof text !== 'string') return null;

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Bullet list block (-, *, or •)
    if (/^(?:[-*•])\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^(?:[-*•])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^(?:[-*•])\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Numbered list block (1. item, 2) item)
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Markdown heading (# Heading)
    if (/^#{1,4}\s+/.test(trimmed)) {
      blocks.push({
        type: 'heading',
        text: trimmed.replace(/^#{1,4}\s+/, ''),
      });
      i += 1;
      continue;
    }

    // Standard paragraph (collect consecutive non-list/non-heading lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(?:[-*•])\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim()) &&
      !/^#{1,4}\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'p', text: paraLines.join(' ') });
  }

  return (
    <div className="space-y-2.5 break-words leading-relaxed text-[13.5px]">
      {blocks.map((block, bIdx) => {
        if (block.type === 'heading') {
          return (
            <h4 key={bIdx} className="font-headline-sm text-[13.5px] font-bold text-on-surface dark:text-[#f5f8ef] pt-1 tracking-tight">
              {renderInline(block.text, `h-${bIdx}`)}
            </h4>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={bIdx} className="list-disc pl-4 space-y-1.5 my-1 marker:text-primary dark:marker:text-[#94ce60]">
              {block.items.map((item, idx) => (
                <li key={idx} className="pl-0.5 leading-relaxed">
                  {renderInline(item, `ul-${bIdx}-${idx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={bIdx} className="list-decimal pl-4 space-y-1.5 my-1 marker:text-primary dark:marker:text-[#94ce60] marker:font-semibold">
              {block.items.map((item, idx) => (
                <li key={idx} className="pl-0.5 leading-relaxed">
                  {renderInline(item, `ol-${bIdx}-${idx}`)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bIdx} className="m-0 leading-relaxed">
            {renderInline(block.text, `p-${bIdx}`)}
          </p>
        );
      })}
    </div>
  );
}
